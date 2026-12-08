// Mede o qrcode pela ESPEC-ferramentas-v2 (M1 a M7, mais pé, família, ritmo e comportamento) e imprime texto.
// A paridade de funções fica em tools/paridade.mjs.
// Uso: PLAYWRIGHT=<caminho do playwright-core/index.mjs> node tools/medir-layout.mjs [url] [pasta-de-capturas]
// Precisa do Chrome em /usr/bin/google-chrome e da prévia rodando (python3 -m http.server 3328 na raiz).
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright-core');
const URL_BASE = process.argv[2] ?? 'http://127.0.0.1:3328/';
const CAPTURAS = process.argv[3];
const TOL = 0.5;

const LARGURAS = [
  [1280, 800, false],
  [768, 1024, true],
  [390, 844, true],
];
const CASCA = { 1280: 1088, 768: 704, 390: 358 };
const ESTADOS = ['link-nada', 'link-logo', 'link-titulo', 'wifi-titulo', 'wifi-logo', 'planilha'];
const resultados = []; // { m, caso, ok, detalhe }
const erros = [];
const hosts = new Set();
let modelo; // planilha modelo baixada uma vez

function anotar(m, caso, ok, detalhe = '') {
  resultados.push({ m, caso, ok, detalhe });
}

async function preparar(page, estado) {
  await page.fill('#urlInput', 'euoryan.com/cardapio');
  await page.press('#urlInput', 'Enter'); // grava 1 item no histórico
  await page.waitForFunction(() => document.querySelectorAll('#historyList li[data-history-id]').length === 1);
  if (estado === 'link-logo') {
    await page.click('#centroLink [data-centro=logo]');
    await page.setInputFiles('#logoUpload', { name: 'logo.png', mimeType: 'image/png', buffer: await logoPng(page) });
    await page.waitForSelector('#removeLogoBtn:not([hidden])');
  }
  if (estado === 'link-titulo') {
    await page.click('#centroLink [data-centro=titulo]');
    await page.fill('#titleInput', 'EX01');
  }
  if (estado.startsWith('wifi')) {
    await page.click('[data-tipo=wifi]');
    await page.fill('#wifiName', 'Casa');
    await page.fill('#wifiPassword', 'senha123');
    if (estado === 'wifi-logo') await page.click('#wifiCentro [data-centro=logo]');
  }
  if (estado === 'planilha') {
    await page.click('[data-tipo=planilha]');
    if (!modelo) {
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#downloadTemplateBtn')]);
      modelo = fs.readFileSync(await dl.path());
    }
    await page.setInputFiles('#excelFile', { name: 'modelo.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: modelo });
    await page.waitForSelector('#importPreview li');
  }
  await page.waitForTimeout(250);
}

// PNG pequeno gerado no próprio navegador, para não depender de arquivo externo.
async function logoPng(page) {
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#003366';
    x.fillRect(8, 8, 48, 48);
    return c.toDataURL('image/png').split(',')[1];
  });
  return Buffer.from(b64, 'base64');
}

function medir() {
  const vis = (e) => {
    if (!e) return false;
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && !e.closest('[hidden], .sr-only, dialog:not([open])');
  };
  const R = (e) => {
    const r = e.getBoundingClientRect();
    return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height };
  };
  const conteudo = (e) => {
    const r = e.getBoundingClientRect();
    const c = getComputedStyle(e);
    return { l: r.left + parseFloat(c.paddingLeft), r: r.right - parseFloat(c.paddingRight) };
  };
  const nome = (e) => e.id || e.getAttribute('aria-label') || e.className.split(' ')[0] || e.tagName;
  const ferramenta = document.querySelector('section[aria-labelledby=tituloPagina]');
  const historico = document.querySelector('section[aria-labelledby=tituloHistorico]');
  const painel = document.querySelector('[role=tabpanel]:not([hidden])');
  const campos = document.getElementById('painelCampos');
  const previa = document.getElementById('painelPrevia');
  const qr = document.getElementById('palcoAmpliar');
  const blocos = [...painel.querySelectorAll(':scope > .campo-bloco')].filter(vis);

  // Linhas de controle: o controle de cada bloco (campo solto, trilho, caixa de arquivo ou linha dividida).
  const linhas = blocos.map((b) => [...b.children].find((c) => vis(c) && (c.matches('.campo, .abas, .caixa-arquivo, .grid')))).filter(Boolean);
  const rotulos = blocos.map((b) => [...b.children].find((c) => vis(c) && c.matches('.rotulo'))).filter(Boolean);

  // Controles do cartão da ferramenta (menos os de dentro do trilho e da caixa de arquivo, links e a placa do QR).
  const controles = [...ferramenta.querySelectorAll('button, input, select, .abas, .caixa-arquivo')].filter(
    (e) => vis(e) && !e.matches('[type=file], [type=hidden], [type=color], .link, #palcoAmpliar') && !e.parentElement.closest('.abas, .caixa-arquivo') && !e.closest('summary')
  );
  const pe = ferramenta.querySelector('.cartao-pe');
  const botoesPe = [...pe.querySelectorAll('button')].filter(vis);
  const textoSolto = [];
  const andar = document.createTreeWalker(pe, NodeFilter.SHOW_TEXT);
  while (andar.nextNode()) {
    const n = andar.currentNode;
    if (n.textContent.trim() && !n.parentElement.closest('button, [data-pe-info]') && vis(n.parentElement)) textoSolto.push(n.textContent.trim());
  }
  const primeiroRotulo = rotulos[0];
  const cabecalho = document.querySelector('body > header .casca');
  const grade = document.querySelector('.grade-ferramenta');
  const pagina = document.querySelector('main > header');
  const rodape = document.querySelector('footer .casca');
  const tipos = document.getElementById('tipos');
  const centro = painel.querySelector('.abas');
  const estilo = (e) => {
    const c = getComputedStyle(e);
    return [c.backgroundColor, c.borderRadius, c.paddingTop, c.height, c.fontSize, c.fontWeight].join(' ');
  };
  const ativo = (trilho) => {
    const a = trilho.querySelector('[aria-selected=true], [aria-checked=true]');
    const c = getComputedStyle(a);
    return [c.backgroundColor, c.color, c.boxShadow, a.getBoundingClientRect().height].join(' ');
  };
  const entreBlocos = blocos.slice(1).map((b, i) => b.getBoundingClientRect().top - blocos[i].getBoundingClientRect().bottom);
  const rotuloControle = blocos
    .map((b) => {
      const ro = [...b.children].find((c) => vis(c) && c.matches('.rotulo'));
      const co = [...b.children].find((c) => vis(c) && c.matches('.campo, .abas, .caixa-arquivo, .grid'));
      if (!ro || !co) return null;
      return co.getBoundingClientRect().top - ro.getBoundingClientRect().bottom;
    })
    .filter((v) => v !== null);
  // Dentro da linha dividida (Senha | Segurança, Título + cor): rótulo→controle também.
  for (const g of painel.querySelectorAll('.grid > .min-w-0')) {
    if (!vis(g)) continue;
    const ro = g.querySelector('.rotulo');
    const co = g.querySelector('.campo');
    if (ro && co) rotuloControle.push(co.getBoundingClientRect().top - ro.getBoundingClientRect().bottom);
  }
  const itens = [...historico.querySelectorAll('#historyList > li')].filter(vis);
  const acoesItens = itens.map((li) => [...li.querySelectorAll('[data-acao=menu-baixar], [data-acao=mais]')].map((b) => b.getBoundingClientRect().height));
  const nomes = itens.map((li) => li.querySelector('[data-nome]')?.getBoundingClientRect().width).filter(Boolean);
  const duasLinhas = itens.filter((li) => li.querySelector('[data-nome]')).map((li) => {
    const n = li.querySelector('[data-nome]').getBoundingClientRect();
    const u = li.querySelector('[data-link]').getBoundingClientRect();
    return u.height > 0 && u.top >= n.bottom - 0.5 && Math.abs(u.left - n.left) <= 0.5;
  });
  return {
    largura: innerWidth,
    linhas: linhas.map((e) => ({ n: nome(e), ...R(e) })),
    controles: controles.map((e) => ({ n: nome(e), h: e.getBoundingClientRect().height, abas: e.matches('.abas') })),
    toque: matchMedia('(pointer: coarse)').matches,
    acoesItens,
    botoesPe: botoesPe.map((e) => ({ n: nome(e), ...R(e) })),
    textoSolto,
    infoPe: (() => {
      const i = pe.querySelector('[data-pe-info]');
      const dica = document.getElementById('dicaEnter');
      const r = i.getBoundingClientRect();
      return { visivel: vis(i), dica: vis(dica), coarse: matchMedia('(pointer: coarse)').matches, planilha: !!document.getElementById('painel-planilha') && !document.getElementById('painel-planilha').hidden, l: r.left, r: r.right, previa: previa.getBoundingClientRect().left, ferr: ferramenta.getBoundingClientRect().left };
    })(),
    qr: R(qr),
    previa: R(previa),
    campos: R(campos),
    camposConteudo: conteudo(campos),
    primeiroRotulo: primeiroRotulo ? R(primeiroRotulo) : null,
    colunas: {
      cabecalho: conteudo(cabecalho),
      pagina: R(pagina),
      grade: R(grade),
      rodape: conteudo(rodape),
    },
    ferramenta: R(ferramenta),
    historico: R(historico),
    duasLinhas,
    fonteCampos: [...ferramenta.querySelectorAll('.campo')].filter(vis).map((e) => parseFloat(getComputedStyle(e).fontSize)),
    entreCartoes: innerWidth >= 1024 ? historico.getBoundingClientRect().left - ferramenta.getBoundingClientRect().right : historico.getBoundingClientRect().top - ferramenta.getBoundingClientRect().bottom,
    tituloCartao: ferramenta.getBoundingClientRect().top - pagina.getBoundingClientRect().bottom,
    tipos: R(tipos),
    familia: centro ? { trilho: [estilo(tipos), estilo(centro)], ativo: [ativo(tipos), ativo(centro)] } : null,
    entreBlocos,
    rotuloControle,
    faixas: [...document.querySelectorAll('.cartao-cabeca, .cartao-pe')].filter(vis).map((e) => e.getBoundingClientRect().height - (e.querySelector('.abas') && matchMedia('(pointer: coarse)').matches ? 4 : 0)), // com trilho no toque (T3, 36 px) a faixa tem 4 px a mais
    linhasHistorico: itens.map((li) => li.getBoundingClientRect().height),
    nomes,
    rolagem: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
  };
}

const igual = (a, b) => Math.abs(a - b) <= TOL;
const unicos = (vals) => vals.filter((v, i) => vals.findIndex((w) => igual(v, w)) === i);
const n1 = (v) => Math.round(v * 10) / 10;

function avaliar(caso, m, w, estado) {
  // M2 bordas internas: todas as linhas de controle em painel.left + 16 e painel.right - 16.
  const L = unicos(m.linhas.map((x) => x.l));
  const Rr = unicos(m.linhas.map((x) => x.r));
  const bordasCampos = igual(L[0], m.camposConteudo.l) && igual(Rr[0], m.camposConteudo.r) && igual(m.camposConteudo.l - m.campos.l, 16);
  anotar('M2 bordas', caso, L.length === 1 && Rr.length === 1 && bordasCampos, `left ${L.map(n1)} right ${Rr.map(n1)} (${m.linhas.length} linhas)`);
  // M3 alturas: controles 32; ações de linha (R8.8) btn-icone-sm 28 (32 no toque); faixas 57; linha 60 (miniatura 44 + 2 × 8).
  // No toque (T3, como pointer-coarse do Pegasus): trilhos 36, ações de linha 36; botões e campos seguem em 32.
  const fora = m.controles.filter((c) => !igual(c.h, c.abas && m.toque ? 36 : 32));
  const acoesDesiguais = m.acoesItens.filter((hs) => unicos(hs).length !== 1 || !igual(hs[0], m.toque ? 36 : 28));
  const faixas = m.faixas.every((v) => igual(v, 57)) && m.linhasHistorico.every((v) => igual(v, 60));
  anotar('M3 alturas', caso, !fora.length && !acoesDesiguais.length && faixas, fora.length ? `fora de 32: ${fora.map((c) => `${c.n}=${n1(c.h)}`).join(', ')}` : `${m.controles.length} controles em 32; ações ${unicos(m.acoesItens.map((h) => h[0])).map(n1)}; faixas ${unicos(m.faixas).map(n1)}; linhas ${unicos(m.linhasHistorico).map(n1)}`);
  // Pé: botões gêmeos alinhados às bordas do QR (>= 768) ou dos campos (390, 50%/50%).
  const b = m.botoesPe;
  let okPe = b.length > 0 && unicos(b.map((x) => x.t)).length === 1 && unicos(b.map((x) => x.h)).length === 1 && unicos(b.map((x) => x.w)).length === 1 && !m.textoSolto.length;
  const alvo = w >= 768 ? m.qr : m.camposConteudo;
  if (b.length) okPe = okPe && igual(b[0].l, alvo.l) && igual(b[b.length - 1].r, alvo.r);
  anotar('pé', caso, okPe, `${b.map((x) => `${x.n} ${n1(x.w)}×${n1(x.h)}`).join(' + ')} · bordas ${n1(b[0]?.l)}–${n1(b[b.length - 1]?.r)} vs ${w >= 768 ? 'QR' : 'campos'} ${n1(alvo.l)}–${n1(alvo.r)}${m.textoSolto.length ? ' · texto solto: ' + m.textoSolto.join('|') : ''}`);
  // Pé, metade esquerda (Q2): a partir de 768 leva o estado e a dica de teclado (só com ponteiro fino e fora da planilha), na coluna dos campos.
  {
    const i = m.infoPe;
    const esperado = w >= 768;
    const dicaEsperada = esperado && !i.coarse && !i.planilha;
    anotar('pé esquerdo', caso, i.visivel === esperado && i.dica === dicaEsperada && (!esperado || (i.l >= i.ferr && i.r <= i.previa + 0.5)), `info ${i.visivel} dica ${i.dica} (esperado ${esperado}/${dicaEsperada}) ${n1(i.l)}–${n1(i.r)} < prévia ${n1(i.previa)}`);
  }
  // M4 resultado: placa 240 × 240 centrada no painel de 272; topo no 1º rótulo a partir de 768.
  const margens = [m.qr.l - m.previa.l, m.previa.r - m.qr.r];
  let ok4 = igual(m.qr.w, 240) && igual(m.qr.h, 240) && Math.abs(margens[0] - margens[1]) <= 1;
  if (w >= 768 && m.primeiroRotulo) ok4 = ok4 && igual(m.qr.t, m.primeiroRotulo.t) && igual(m.previa.w, 272);
  anotar('M4 resultado', caso, ok4, `QR ${n1(m.qr.w)}×${n1(m.qr.h)}, margens ${margens.map(n1).join('/')}, painel ${n1(m.previa.w)}${w >= 768 ? `, topo QR ${n1(m.qr.t)} = rótulo ${n1(m.primeiroRotulo?.t)}` : ''}`);
  // M1 casca: cabeçalho, título, grade e rodapé com as mesmas bordas; 1088/704/358; gerador 696 + histórico 368 lado a lado em 1280.
  const cols = Object.values(m.colunas);
  const larg = cols[0].r - cols[0].l;
  let ok1 = unicos(cols.map((c) => c.l)).length === 1 && unicos(cols.map((c) => c.r)).length === 1 && igual(larg, CASCA[w]) && igual(m.entreCartoes, 24) && igual(m.tituloCartao, 24);
  if (w >= 1024) ok1 = ok1 && igual(m.ferramenta.w, 696) && igual(m.historico.w, 368) && igual(m.ferramenta.t, m.historico.t);
  else ok1 = ok1 && igual(m.ferramenta.w, larg) && igual(m.historico.w, larg);
  if (w === 768) ok1 = ok1 && igual(m.campos.w, 432);
  if (w < 640) ok1 = ok1 && igual(m.tipos.l, m.camposConteudo.l) && igual(m.tipos.r, m.camposConteudo.r);
  anotar('M1 casca', caso, ok1, `casca ${n1(cols[0].l)}–${n1(cols[0].r)} (${n1(larg)}), gerador ${n1(m.ferramenta.w)}, histórico ${n1(m.historico.w)}, entre cartões ${n1(m.entreCartoes)}, título→grade ${n1(m.tituloCartao)}, campos ${n1(m.campos.w)}`);
  // Histórico: nome >= 96 px, com o link na segunda linha.
  anotar('histórico', caso, m.nomes.every((v) => v >= 96) && m.duasLinhas.every(Boolean) && m.duasLinhas.length > 0, `nomes ${m.nomes.map(n1)}, 2 linhas ${m.duasLinhas}`);
  // Família: trilhos e ativos idênticos.
  if (m.familia) anotar('família', caso, m.familia.trilho[0] === m.familia.trilho[1] && m.familia.ativo[0] === m.familia.ativo[1], m.familia.trilho[0] === m.familia.trilho[1] ? 'trilhos e ativos idênticos' : JSON.stringify(m.familia));
  // Ritmo: 16 entre campos, 8 rótulo→controle.
  anotar('ritmo', caso, m.entreBlocos.every((v) => igual(v, 16)) && m.rotuloControle.every((v) => igual(v, 8)), `entre campos ${unicos(m.entreBlocos).map(n1)}, rótulo→controle ${unicos(m.rotuloControle).map(n1)}`);
  // M5 dobra no celular e sem rolagem lateral; M6 fonte 16 abaixo de 768.
  if (w === 390 && estado === 'link-nada') {
    const base = Math.max(...m.botoesPe.map((x) => x.b));
    anotar('M5 dobra', caso, base <= 780 && m.rolagem[0] === m.rolagem[1], `base dos botões ${n1(base)}, rolagem ${m.rolagem.join('/')}`);
  } else if (m.rolagem[0] !== m.rolagem[1]) anotar('M5 dobra', caso, false, `rolagem ${m.rolagem.join('/')}`);
  if (w < 768) anotar('M6 fonte', caso, m.fonteCampos.every((f) => f === 16), `${unicos(m.fonteCampos)}`);
}

const innerWidthDe = (caso) => Number(caso.split(' ')[0]);

// Comportamento (uma vez por largura e tema, sem movimento reduzido): foco, excluir, tooltip, vazio, sem salto e fluidez.
async function comportamento(page, caso) {
  await page.fill('#urlInput', 'euoryan.com/a');
  await page.press('#urlInput', 'Enter');
  await page.fill('#urlInput', 'euoryan.com/b');
  await page.press('#urlInput', 'Enter');
  await page.waitForFunction(() => document.querySelectorAll('#historyList li[data-history-id]').length === 2);
  // Foco visível em tudo que o Tab alcança.
  await page.focus('body');
  const semAnel = [];
  for (let i = 0; i < 45; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e || e === document.body) return null;
      const alvo = e.matches('input[type=file], input[type=color]') ? e.parentElement : e;
      const cs = getComputedStyle(alvo);
      const anel = (cs.boxShadow !== 'none' && /\d+px/.test(cs.boxShadow)) || (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0);
      return { id: e.id || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 20), anel };
    });
    if (info && !info.anel) semAnel.push(info.id);
  }
  anotar('M6 foco', caso, !semAnel.length, semAnel.join(', ') || '45 tabs com anel');
  // Setas no trilho de tipos.
  await page.focus('#tipo-link');
  await page.keyboard.press('ArrowRight');
  const seta = await page.evaluate(() => document.activeElement.id);
  await page.keyboard.press('Home');
  const casa = await page.evaluate(() => document.activeElement.id);
  anotar('M6 setas', caso, seta === 'tipo-wifi' && casa === 'tipo-link', `${seta} → ${casa}`);
  // Excluir: foco no Desfazer; Esc volta ao excluir vizinho.
  await page.focus('#historyList [data-acao=mais]');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown'); // Editar nome → Excluir
  await page.keyboard.press('Enter');
  const noAviso = await page.evaluate(() => document.activeElement.closest('#aviso') !== null);
  await page.keyboard.press('Escape');
  const volta = await page.evaluate(() => document.activeElement.getAttribute('data-acao') || document.activeElement.id || document.activeElement.tagName);
  anotar('M6 excluir', caso, noAviso && volta === 'mais', `aviso ${noAviso} → ${volta}`);
  // Tooltip no "Mais ações".
  await page.locator('#historyList [data-acao=mais]').first().hover();
  await page.waitForTimeout(550);
  const dica = await page.evaluate(() => {
    const b = document.querySelector('.dica-flutuante');
    if (!b || b.hidden) return null;
    const r = b.getBoundingClientRect();
    return { texto: b.textContent, dentro: r.left >= 0 && r.right <= innerWidth && r.top >= 0 };
  });
  await page.keyboard.press('Escape');
  const fechou = await page.evaluate(() => document.querySelector('.dica-flutuante').hidden);
  anotar('tooltip', caso, dica?.texto === 'Mais ações' && dica.dentro && fechou, `${JSON.stringify(dica)} fecha ${fechou}`);
  await page.mouse.move(0, 0);
  // Sem salto: o cartão do gerador não muda ao trocar entre vazio, link, erro e centros.
  const caixa = () => page.evaluate(() => {
    const r = document.querySelector('section[aria-labelledby=tituloPagina]').getBoundingClientRect();
    const q = document.getElementById('palcoAmpliar').getBoundingClientRect();
    return [r.top, r.left, r.width, q.top, q.left].map((v) => Math.round(v * 10) / 10).join('/');
  });
  await page.fill('#urlInput', '');
  const vazio = await caixa();
  await page.fill('#urlInput', 'euoryan.com/c');
  await page.waitForTimeout(100);
  const cheio = await caixa();
  await page.fill('#urlInput', 'isso nao e link');
  await page.press('#urlInput', 'Enter');
  const erro = await caixa();
  // Em uma coluna (< 768) a linha de erro sob o campo (Field do Pegasus) desce a prévia em até 24 px; nada mais se move.
  const [, , , qv] = vazio.split('/').map(Number);
  const [, , , qe] = erro.split('/').map(Number);
  const desceErro = qe - qv;
  const okErro = innerWidthDe(caso) >= 768 ? erro === vazio : erro.split('/').filter((_, i) => i !== 3).join('/') === vazio.split('/').filter((_, i) => i !== 3).join('/') && desceErro <= 24;
  anotar('sem salto', caso, vazio === cheio && okErro, `vazio ${vazio} · link ${cheio} · erro ${erro} (desce ${n1(desceErro)})`);
  // Q1: com o campo condicional na mesma linha do seletor, o formulário do link tem a mesma altura em Nada, Logo e Título (>= 640).
  if (innerWidthDe(caso) >= 640) {
    const alturas = [];
    for (const centro of ['nada', 'logo', 'titulo']) {
      await page.click(`#centroLink [data-centro=${centro}]`);
      alturas.push(await page.evaluate(() => Math.round(document.getElementById('painel-link').getBoundingClientRect().height * 10) / 10));
    }
    await page.click('#centroLink [data-centro=nada]');
    anotar('altura do formulário', caso, alturas.every((v) => igual(v, alturas[0])), `nada/logo/título ${alturas.join('/')}`);
  }
  // Vazio (Empty) e selo depois de Limpar.
  const antes = await page.textContent('#historicoTotal');
  await page.click('#clearButton');
  await page.click('#confirmarAcao');
  await page.waitForSelector('#historyList .vazio');
  const vz = await page.evaluate(() => ({ titulo: document.querySelector('#historyList .vazio-titulo')?.textContent, selo: getComputedStyle(document.getElementById('historicoTotal')).display }));
  anotar('vazio', caso, antes.trim() !== '' && vz.titulo === 'Nada salvo ainda' && vz.selo === 'none', `selo ${antes.trim()} → ${vz.selo}; ${vz.titulo}`);
  // Transições curtas e nada com movimento reduzido.
  const tempos = await page.evaluate(() => ['#downloadButton', '#urlInput', '#tipo-wifi'].map((s) => getComputedStyle(document.querySelector(s)).transitionDuration));
  const curtas = tempos.every((t) => t.split(',').every((x) => parseFloat(x) >= 0.14 && parseFloat(x) <= 0.2));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const reduzido = await page.evaluate(() => getComputedStyle(document.getElementById('downloadButton')).transitionDuration);
  anotar('fluidez', caso, curtas && reduzido.split(',').every((x) => parseFloat(x) <= 0.001), `${tempos.join(' | ')}; reduzido ${reduzido}`);
}

const navegador = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
for (const [w, h, toque] of LARGURAS) {
  for (const tema of ['light', 'dark']) {
    for (const estado of ESTADOS) {
      const ctx = await navegador.newContext({ viewport: { width: w, height: h }, isMobile: toque, hasTouch: toque, reducedMotion: 'reduce', acceptDownloads: true });
      await ctx.addInitScript((t) => {
        if (!sessionStorage.getItem('medir')) {
          localStorage.clear();
          localStorage.setItem('theme_preference', t);
          sessionStorage.setItem('medir', '1');
        }
      }, tema);
      const page = await ctx.newPage();
      page.on('console', (m) => ['error', 'warning'].includes(m.type()) && erros.push(`${w} ${tema} ${estado}: ${m.text()}`));
      page.on('pageerror', (e) => erros.push(`${w} ${tema} ${estado}: ${e}`));
      page.on('request', (r) => hosts.add(new URL(r.url()).host));
      await page.goto(URL_BASE, { waitUntil: 'networkidle' });
      await preparar(page, estado);
      const m = await page.evaluate(medir);
      avaliar(`${w} ${tema === 'light' ? 'claro' : 'escuro'} ${estado}`, m, w, estado);
      const foto = { '1280-light-link-nada': 1, '768-dark-wifi-titulo': 1, '390-light-link-titulo': 1 }[`${w}-${tema}-${estado}`];
      if (CAPTURAS && foto) {
        fs.mkdirSync(CAPTURAS, { recursive: true });
        await page.screenshot({ path: path.join(CAPTURAS, `${w}-${tema === 'light' ? 'claro' : 'escuro'}-${estado}.png`) });
      }
      await ctx.close();
    }
    const ctx = await navegador.newContext({ viewport: { width: w, height: h }, isMobile: toque, hasTouch: toque, acceptDownloads: true });
    await ctx.addInitScript((t) => {
      if (!sessionStorage.getItem('medir')) {
        localStorage.clear();
        localStorage.setItem('theme_preference', t);
        sessionStorage.setItem('medir', '1');
      }
    }, tema);
    const page = await ctx.newPage();
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && erros.push(`${w} ${tema} comportamento: ${m.text()}`));
    page.on('pageerror', (e) => erros.push(`${w} ${tema} comportamento: ${e}`));
    page.on('request', (r) => hosts.add(new URL(r.url()).host));
    await page.goto(URL_BASE, { waitUntil: 'networkidle' });
    await comportamento(page, `${w} ${tema === 'light' ? 'claro' : 'escuro'}`);
    await ctx.close();
  }
}
await navegador.close();

const porM = {};
for (const r of resultados) (porM[r.m] ??= []).push(r);
for (const [m, rs] of Object.entries(porM).sort()) {
  const falhas = rs.filter((r) => !r.ok);
  console.log(`${m} ${falhas.length ? 'FALHA' : 'ok'} ${rs.length - falhas.length}/${rs.length}`);
  for (const r of falhas.length || process.env.TUDO ? (falhas.length ? falhas : rs) : rs.slice(0, 1)) console.log(`  ${r.ok ? 'ex.' : 'x'} ${r.caso}: ${r.detalhe}`);
}
const externos = [...hosts].filter((x) => !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(x));
console.log(`M7 console ${erros.length ? 'FALHA ' + erros.slice(0, 3).join(' | ') : 'limpo'}; hosts ${[...hosts].join(', ')}${externos.length ? ' FALHA externos' : ' (só local)'}`);
process.exitCode = resultados.some((r) => !r.ok) || erros.length || externos.length ? 1 : 0;

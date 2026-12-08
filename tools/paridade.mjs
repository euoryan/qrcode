// Confere as 34 funções de docs/paridade.md na prévia, decodificando os QR baixados com jsQR.
// Uso: PLAYWRIGHT=<playwright-core/index.mjs> MODULOS=<pasta node_modules com jsqr, pngjs e jszip> node tools/paridade.mjs [url]
// Precisa do Chrome em /usr/bin/google-chrome e da prévia rodando (python3 -m http.server 3328 na raiz).
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright-core');
const MOD = process.env.MODULOS ?? 'node_modules';
const jsQR = (await import(path.join(MOD, 'jsqr/dist/jsQR.js'))).default;
const { PNG } = (await import(path.join(MOD, 'pngjs/lib/png.js'))).default;
const JSZip = (await import(path.join(MOD, 'jszip/lib/index.js'))).default;
const URL_BASE = process.argv[2] ?? 'http://127.0.0.1:3328/';

const itens = [];
const erros = [];
const hosts = new Set();
const anotar = (n, ok, detalhe) => itens.push({ n, ok: Boolean(ok), detalhe });

function lerPng(buffer) {
  const png = PNG.sync.read(buffer);
  const qr = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  return { w: png.width, h: png.height, texto: qr?.data ?? null, png };
}
// O logo de teste é #003366 = rgb(0, 51, 102); o centro da imagem tem de ser ele.
const logoNoCentro = (px) => Math.abs(px[0] - 0) <= 6 && Math.abs(px[1] - 51) <= 6 && Math.abs(px[2] - 102) <= 6;
const pngDoSvg = (svg) => Buffer.from(svg.match(/data:image\/png;base64,([^"]+)/)[1], 'base64');

const navegador = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });

async function abrir({ largura = 1280, altura = 800, tema = 'light', semear } = {}) {
  const ctx = await navegador.newContext({ viewport: { width: largura, height: altura }, acceptDownloads: true, reducedMotion: 'reduce' });
  await ctx.addInitScript(([t, s]) => {
    if (sessionStorage.getItem('paridade')) return;
    localStorage.clear();
    localStorage.setItem('theme_preference', t);
    if (s) for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
    sessionStorage.setItem('paridade', '1');
  }, [tema, semear]);
  const page = await ctx.newPage();
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && erros.push(m.text()));
  page.on('pageerror', (e) => erros.push(String(e)));
  page.on('request', (r) => hosts.add(new URL(r.url()).host));
  await page.goto(URL_BASE, { waitUntil: 'networkidle' });
  return { ctx, page };
}

// Linha do histórico: "Mais ações" (ellipsis) abre o menu; escolhe Editar nome ou Excluir.
async function menuMais(page, linha, acao) {
  await page.click(`#historyList ${linha} [data-acao=mais]`);
  await page.click(`#menuMais [data-acao=${acao}]`);
}

async function baixar(page, seletor) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click(seletor)]);
  return { nome: dl.suggestedFilename(), dados: fs.readFileSync(await dl.path()) };
}

const historico = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('qrcode_history') || '[]'));
const texto = (page, s) => page.evaluate((x) => document.querySelector(x)?.textContent.trim() ?? null, s);

async function pngArquivo(page, nome, cor = '#003366', tamanho = 64) {
  const b64 = await page.evaluate(([c, t]) => {
    const tela = document.createElement('canvas');
    tela.width = tela.height = t;
    const x = tela.getContext('2d');
    x.fillStyle = c;
    x.fillRect(0, 0, t, t);
    return tela.toDataURL('image/png').split(',')[1];
  }, [cor, tamanho]);
  return { name: nome, mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') };
}

// 1, 16, 17, 18, 19: link com nome, PNG e SVG, rótulo "Baixado", ampliar.
{
  const { ctx, page } = await abrir();
  await page.fill('#nameInputField', 'teste');
  await page.fill('#urlInput', 'https://euoryan.com/qrcode/?a=1');
  const png = await baixar(page, '#downloadButton');
  const lido = lerPng(png.dados);
  const rotulo = await texto(page, '#downloadText');
  const h = await historico(page);
  anotar(1, lido.texto === 'https://euoryan.com/qrcode/?a=1' && h[0]?.name === 'teste', `${png.nome} decodifica ${lido.texto}; histórico ${h[0]?.name}`);
  anotar(16, png.nome === 'teste.png' && lido.w === 300 && lido.h === 300, `${png.nome} ${lido.w}×${lido.h}`);
  const svg = await baixar(page, '#downloadSvg');
  const conteudo = svg.dados.toString();
  const doSvg = lerPng(pngDoSvg(conteudo));
  anotar(17, svg.nome === 'teste.svg' && /<image [^>]*width="300" height="300"/.test(conteudo) && doSvg.texto === 'https://euoryan.com/qrcode/?a=1' && (await historico(page)).length === 1,
    `${svg.nome} ${(svg.dados.length / 1024).toFixed(1)} KB, PNG embutido decodifica ${doSvg.texto}, sem duplicar o histórico`);
  await page.waitForTimeout(2100);
  anotar(18, rotulo === 'Baixado' && (await texto(page, '#downloadText')) === 'Baixar PNG', `${rotulo} → ${await texto(page, '#downloadText')}`);
  await page.click('#palcoAmpliar');
  const aberto = await page.evaluate(() => document.getElementById('qrcodeViewerOverlay').open && document.getElementById('qrcodeViewerImage').src.startsWith('data:image/png'));
  await page.click('#qrcodeViewerClose');
  await page.click('#historyList [data-acao=ampliar]');
  const doHistorico = await page.evaluate(() => document.getElementById('qrcodeViewerOverlay').open);
  await page.mouse.click(5, 5);
  const fechado = await page.evaluate(() => !document.getElementById('qrcodeViewerOverlay').open);
  anotar(19, aberto && doHistorico && fechado, `prévia ${aberto}, histórico ${doHistorico}, fecha fora ${fechado}`);
  await ctx.close();
}

// 2, 3, 4, 30: link sem esquema, vazio, nome padrão, Enter gera.
{
  const { ctx, page } = await abrir();
  await page.press('#urlInput', 'Enter');
  const erro = await texto(page, '#urlInputErro');
  const foco = await page.evaluate(() => document.activeElement.id);
  anotar(3, erro === 'Informe o link.' && foco === 'urlInput' && (await historico(page)).length === 0, `"${erro}", foco ${foco}`);
  await page.fill('#urlInput', 'exemplo.com');
  await page.press('#urlInput', 'Enter');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('qrcode_history') || '[]').length === 1);
  const campo = await page.inputValue('#urlInput');
  const png = await baixar(page, '#downloadButton');
  const h = await historico(page);
  anotar(2, campo === 'https://exemplo.com' && lerPng(png.dados).texto === 'https://exemplo.com', `campo ${campo}, QR ${lerPng(png.dados).texto}`);
  anotar(4, h[0]?.name === 'QR Code 1' && png.nome === 'QR Code 1.png', `${h[0]?.name}, ${png.nome}`);
  await page.click('[data-tipo=wifi]');
  await page.fill('#wifiName', 'Casa');
  await page.fill('#wifiPassword', 'senha123');
  await page.press('#wifiPassword', 'Enter');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('qrcode_history') || '[]').length === 2);
  anotar(30, (await historico(page))[0].name === 'Casa', `Enter no link e no Wi-Fi gravou ${(await historico(page)).map((x) => x.name).join(', ')}`);
  await ctx.close();
}

// 5, 6, 7: logo central, logo inválida, remover logo.
{
  const { ctx, page } = await abrir();
  await page.fill('#urlInput', 'https://exemplo.com/logo');
  await page.click('#centroLink [data-centro=logo]');
  await page.setInputFiles('#logoUpload', { name: 'nota.txt', mimeType: 'text/plain', buffer: Buffer.from('nada') });
  const naoPng = await texto(page, '#logoErro');
  await page.setInputFiles('#logoUpload', await pngArquivo(page, 'grande.png', '#336699', 1));
  const grande = Buffer.alloc(600000, 0);
  await page.setInputFiles('#logoUpload', { name: 'grande.png', mimeType: 'image/png', buffer: grande });
  const pesado = await texto(page, '#logoErro');
  const rotuloAntes = await texto(page, '#logoFileLabel');
  anotar(6, naoPng === 'Escolha um arquivo PNG.' && /500 KB/.test(pesado), `"${naoPng}" / "${pesado}"; rótulo ${rotuloAntes}`);
  await page.setInputFiles('#logoUpload', await pngArquivo(page, 'logo.png'));
  await page.waitForSelector('#removeLogoBtn:not([hidden])');
  const png = await baixar(page, '#downloadButton');
  const lido = lerPng(png.dados);
  const meio = lido.png.data.subarray((150 * 300 + 150) * 4, (150 * 300 + 150) * 4 + 3);
  anotar(5, lido.texto === 'https://exemplo.com/logo' && logoNoCentro(meio), `decodifica ${lido.texto}; centro rgb(${[...meio]})`);
  await page.click('#removeLogoBtn');
  anotar(7, (await texto(page, '#logoFileLabel')) === 'Nenhum arquivo selecionado', await texto(page, '#logoFileLabel'));
  await ctx.close();
}

// 8, 9, 10: título no centro, contador, campos faltando.
{
  const { ctx, page } = await abrir();
  await page.click('#centroLink [data-centro=titulo]');
  await page.fill('#urlInput', 'exemplo.com/item1');
  await page.press('#urlInput', 'Enter');
  const semTitulo = await texto(page, '#titleInputErro');
  await page.fill('#urlInput', '');
  await page.fill('#titleInput', 'EX01');
  await page.press('#titleInput', 'Enter');
  const semLink = await texto(page, '#urlInputErro');
  anotar(10, semTitulo === 'Informe o título.' && semLink === 'Informe o link.' && (await historico(page)).length === 0, `"${semTitulo}" / "${semLink}"`);
  anotar(9, (await texto(page, '#charCounter')) === 'Até 5 letras · 4/5', await texto(page, '#charCounter'));
  await page.fill('#urlInput', 'exemplo.com/item1');
  const png = await baixar(page, '#downloadButton');
  const lido = lerPng(png.dados);
  const h = await historico(page);
  anotar(8, lido.texto === 'https://exemplo.com/item1' && png.nome === 'EX01.png' && h[0]?.name === 'EX01', `${png.nome} decodifica ${lido.texto}; histórico ${h[0]?.name}`);
  await ctx.close();
}

// 11 a 15: Wi-Fi WPA, sem senha, WEP, com logo, campos faltando.
{
  const { ctx, page } = await abrir();
  await page.click('[data-tipo=wifi]');
  await page.press('#wifiName', 'Enter');
  const semRede = await texto(page, '#wifiNameErro');
  await page.fill('#wifiName', 'MinhaRede');
  await page.press('#wifiName', 'Enter');
  const semSenha = await texto(page, '#wifiPasswordErro');
  anotar(15, semRede === 'Informe o nome da rede.' && /Informe a senha/.test(semSenha) && (await historico(page)).length === 0, `"${semRede}" / "${semSenha}"`);
  await page.fill('#wifiPassword', 'senha123');
  const wpa = await baixar(page, '#downloadButton');
  anotar(11, lerPng(wpa.dados).texto === 'WIFI:T:WPA;S:MinhaRede;P:senha123;;' && wpa.nome === 'MinhaRede.png', `${wpa.nome} ${lerPng(wpa.dados).texto}`);
  await page.selectOption('#wifiSecurity', 'nopass');
  const aberta = await baixar(page, '#downloadButton');
  anotar(12, lerPng(aberta.dados).texto === 'WIFI:T:nopass;S:MinhaRede;;;', lerPng(aberta.dados).texto);
  await page.selectOption('#wifiSecurity', 'WEP');
  await page.fill('#wifiPassword', 'senha123');
  const wep = await baixar(page, '#downloadButton');
  anotar(13, lerPng(wep.dados).texto === 'WIFI:T:WEP;S:MinhaRede;P:senha123;;', lerPng(wep.dados).texto);
  await page.click('#wifiCentro [data-centro=logo]');
  await page.setInputFiles('#wifiLogoUpload', await pngArquivo(page, 'logo.png'));
  await page.waitForSelector('#removeWifiLogoBtn:not([hidden])');
  const logo = await baixar(page, '#downloadButton');
  const lido = lerPng(logo.dados);
  const meio = lido.png.data.subarray((150 * 300 + 150) * 4, (150 * 300 + 150) * 4 + 3);
  anotar(14, lido.texto === 'WIFI:T:WEP;S:MinhaRede;P:senha123;;' && logoNoCentro(meio), `decodifica ${lido.texto}; centro rgb(${[...meio]})`);
  await ctx.close();
}

// 20 a 23: planilha modelo, importar, inválida, zip.
{
  const { ctx, page } = await abrir();
  await page.click('[data-tipo=planilha]');
  const modelo = await baixar(page, '#downloadTemplateBtn');
  const xlsx = await JSZip.loadAsync(modelo.dados);
  const livro = await xlsx.file('xl/workbook.xml').async('string');
  const textos = await xlsx.file('xl/sharedStrings.xml')?.async('string') ?? '';
  const folha = await xlsx.file('xl/worksheets/sheet1.xml').async('string');
  const temTudo = ['title', 'url', 'addTitle', 'EX01', 'EX02', 'EX03'].every((t) => textos.includes(`>${t}<`) || folha.includes(`>${t}<`));
  anotar(20, modelo.nome === 'template_qrcode.xlsx' && /name="QR Codes"/.test(livro) && temTudo, `${modelo.nome} ${modelo.dados.length} bytes, aba QR Codes ${/name="QR Codes"/.test(livro)}, colunas e EX01–EX03 ${temTudo}`);
  await page.setInputFiles('#excelFile', { name: 'ruim.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('não é planilha') });
  await page.waitForFunction(() => document.getElementById('importPreview').textContent.trim().length > 0);
  const ruim = await texto(page, '#importPreview');
  anotar(22, /title/.test(ruim) && /no máximo 5 caracteres/.test(ruim) && /http:\/\/ ou https:\/\//.test(ruim), ruim.replace(/\s+/g, ' ').slice(0, 120));
  await page.setInputFiles('#excelFile', { name: 'modelo.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: modelo.dados });
  await page.waitForSelector('#importPreview li');
  const linhas = await page.$$eval('#importPreview li', (ls) => ls.map((l) => l.textContent.replace(/\s+/g, ' ').trim()));
  anotar(21, linhas.length === 3 && linhas[0].startsWith('EX01'), linhas.join(' | '));
  const zip = await baixar(page, '#bulkDownload');
  const pacote = await JSZip.loadAsync(zip.dados);
  const nomes = Object.keys(pacote.files).sort();
  const lidos = [];
  for (const n of nomes) lidos.push(lerPng(await pacote.file(n).async('nodebuffer')));
  anotar(23, zip.nome === 'qrcodes.zip' && nomes.join() === 'EX01.png,EX02.png,EX03.png' && lidos.every((l, i) => l.texto === `https://exemplo.com/item${i + 1}` && l.w === 300),
    `${zip.nome}: ${nomes.map((n, i) => `${n} ${lidos[i].w}×${lidos[i].h} ${lidos[i].texto}`).join(', ')}`);
  await ctx.close();
}

// 24 a 28: histórico (limite 20, miniatura, nome, link, PNG/SVG), editar, excluir com Desfazer, limpar, modo privado.
{
  const { ctx, page } = await abrir();
  for (let i = 1; i <= 21; i++) {
    await page.fill('#urlInput', `exemplo.com/${i}`);
    await page.press('#urlInput', 'Enter');
    await page.waitForFunction((n) => JSON.parse(localStorage.getItem('qrcode_history') || '[]')[0]?.url === `https://exemplo.com/${n}`, i);
  }
  const h = await historico(page);
  const lista = await page.$$eval('#historyList li[data-history-id]', (ls) => ls.map((l) => ({
    img: !!l.querySelector('[data-acao=ampliar] img'),
    nome: l.querySelector('[data-nome]').textContent,
    link: l.querySelector('[data-link]').textContent,
    // R8.8: PNG e SVG ficam no menu "Baixar" da linha (um botão por linha, mesmo menu para todas).
    png: !!l.querySelector('[data-acao=menu-baixar]') && !!document.querySelector('#menuBaixar [data-formato=png]'),
    svg: !!l.querySelector('[data-acao=menu-baixar]') && !!document.querySelector('#menuBaixar [data-formato=svg]'),
  })));
  await page.click('#historyList [data-acao=menu-baixar]');
  const baixado = await baixar(page, '#menuBaixar [data-formato=svg]');
  anotar(24, h.length === 20 && h[0].url === 'https://exemplo.com/21' && lista.length === 20 && lista.every((l) => l.img && l.png && l.svg) && lista[0].link === 'exemplo.com/21' && baixado.nome === `${h[0].name}.svg`,
    `${h.length} gravados, topo ${h[0].url}, ${lista.length} linhas com miniatura, nome, link, PNG e SVG; ${baixado.nome}`);
  await menuMais(page, 'li:nth-child(1)', 'editar');
  await page.fill('#historyList input', 'Novo nome');
  await page.press('#historyList input', 'Enter');
  const gravado = (await historico(page))[0].name;
  await menuMais(page, 'li:nth-child(1)', 'editar');
  await page.fill('#historyList input', 'Descartado');
  await page.press('#historyList input', 'Escape');
  anotar(25, gravado === 'Novo nome' && (await historico(page))[0].name === 'Novo nome', `Enter grava "${gravado}", Esc mantém "${(await historico(page))[0].name}"`);
  const alvo = (await historico(page))[1];
  await menuMais(page, 'li:nth-child(2)', 'excluir');
  const aviso = await texto(page, '#aviso');
  const sem = (await historico(page)).some((x) => x.id === alvo.id);
  await page.click('#aviso button');
  const volta = (await historico(page))[1]?.id === alvo.id;
  anotar(26, !sem && /Desfazer/.test(aviso) && volta, `"${aviso}"; removido ${!sem}; desfeito ${volta}`);
  await page.click('#privacyToggle');
  const privado = await page.evaluate(() => ({
    imgs: document.querySelectorAll('#historyList img').length,
    ampliar: document.querySelectorAll('#historyList [data-acao=ampliar]').length,
    link: document.querySelector('#historyList [data-link]').textContent,
    pressionado: document.getElementById('privacyToggle').getAttribute('aria-pressed'),
  }));
  await page.click('#privacyToggle');
  anotar(28, privado.imgs === 0 && privado.ampliar === 0 && privado.link === 'Conteúdo oculto' && privado.pressionado === 'true', JSON.stringify(privado));
  await page.click('#clearButton');
  const titulo = await texto(page, '#confirmarTitulo');
  await page.click('#confirmarAcao');
  await page.waitForSelector('#historyList .vazio');
  anotar(27, (await historico(page)).length === 0 && /Nada salvo ainda/.test(await texto(page, '#historyList')), `"${titulo}" → ${await texto(page, '#historyList .vazio-titulo')}`);
  await ctx.close();
}

// 29, 31, 32: apagar dados salvos, rascunho, tema.
{
  const { ctx, page } = await abrir();
  await page.click('[data-tipo=wifi]');
  await page.fill('#wifiName', 'Rascunho');
  await page.fill('#wifiPassword', 'segredo');
  await page.fill('#wifiTitleInput', 'CASA');
  await page.reload({ waitUntil: 'networkidle' });
  const r = await page.evaluate(() => ({
    aba: document.querySelector('#tipos [aria-selected=true]').dataset.tipo,
    rede: document.getElementById('wifiName').value,
    senha: document.getElementById('wifiPassword').value,
    titulo: document.getElementById('wifiTitleInput').value,
    salvo: JSON.parse(localStorage.getItem('qrcode_autosave')).currentTab,
  }));
  anotar(31, r.aba === 'wifi' && r.rede === 'Rascunho' && r.senha === 'segredo' && r.titulo === 'CASA' && r.salvo === 'wifi', JSON.stringify(r));
  await page.click('#temaBotao');
  await page.click('[data-tema=dark]');
  await page.reload({ waitUntil: 'networkidle' });
  const tema = await page.evaluate(() => [localStorage.getItem('theme_preference'), document.documentElement.dataset.theme]);
  anotar(32, tema[0] === 'dark' && tema[1] === 'dark', tema.join(' / '));
  await page.press('#wifiName', 'Enter');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('qrcode_history') || '[]').length === 1);
  await page.click('#resetButton');
  await Promise.all([page.waitForEvent('load'), page.click('#confirmarAcao')]);
  const depois = await page.evaluate(() => [localStorage.getItem('qrcode_history'), localStorage.getItem('qrcode_autosave'), localStorage.getItem('theme_preference')]);
  anotar(29, depois[0] === null && depois[2] === 'dark' && (depois[1] === null || !JSON.parse(depois[1]).wifi?.ssid), `histórico ${depois[0]}, rascunho ${depois[1] ? 'recriado vazio' : 'null'}, tema ${depois[2]}`);
  await ctx.close();
}

// 33, 34: tipos no celular; rodapé.
{
  const { ctx, page } = await abrir({ largura: 390, altura: 844 });
  const tipos = await page.$$eval('#tipos [role=tab]', (ts) => ts.map((t) => {
    const r = t.getBoundingClientRect();
    return r.left >= 0 && r.right <= innerWidth && r.height > 0;
  }));
  await page.focus('#tipo-link');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('End');
  const fim = await page.evaluate(() => document.querySelector('#tipos [aria-selected=true]').dataset.tipo);
  anotar(33, tipos.length === 3 && tipos.every(Boolean) && fim === 'planilha', `3 tipos visíveis ${tipos.every(Boolean)}; setas e End → ${fim}`);
  const links = await page.$$eval('footer a', (as) => as.map((a) => a.href));
  const ano = await texto(page, '#anoAtual');
  const esperado = ['https://euoryan.com/politica/', 'https://euoryan.com/termos/', 'https://euoryan.com/contato/', 'https://github.com/euoryan/qrcode'];
  anotar(34, esperado.every((u) => links.includes(u)) && ano === String(new Date().getFullYear()), `${links.join(' ')} · ano ${ano}`);
  await ctx.close();
}

// Histórico gravado pela versão no ar aparece igual.
{
  const antigo = JSON.stringify([
    { id: 'v1', name: 'MinhaRede', url: 'WIFI:T:WPA;S:MinhaRede;P:x;;', qrcodeData: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', createdAt: '2026-12-01T10:00:00.000Z' },
    { id: 'v2', name: 'Site', url: 'https://euoryan.com', qrcodeData: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', createdAt: '2026-12-01T09:00:00.000Z' },
  ]);
  const { ctx, page } = await abrir({ semear: { qrcode_history: antigo } });
  const nomes = await page.$$eval('#historyList [data-nome]', (ns) => ns.map((n) => n.textContent));
  anotar('dados', nomes.join() === 'MinhaRede,Site', `histórico antigo: ${nomes.join(', ')}`);
  await ctx.close();
}

await navegador.close();
itens.sort((a, b) => (typeof a.n === 'number' ? a.n : 99) - (typeof b.n === 'number' ? b.n : 99));
for (const i of itens) console.log(`${i.ok ? 'ok   ' : 'FALHA'} ${i.n}: ${i.detalhe}`);
const numerados = itens.filter((i) => typeof i.n === 'number');
console.log(`paridade ${numerados.filter((i) => i.ok).length}/${numerados.length}`);
const externos = [...hosts].filter((x) => !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(x));
console.log(`hosts: ${[...hosts].join(', ')}${externos.length ? ' · EXTERNOS' : ''}`);
console.log(erros.length ? `console: ${erros.join(' | ')}` : 'console limpo');
process.exitCode = itens.some((i) => !i.ok) || erros.length || externos.length ? 1 : 0;

// qrcode_history = [{ id, name, url, qrcodeData, createdAt }], mais novo primeiro, até 20.
import { aviso, confirmar, escaparHtml } from 'molde/ui';
import { baixarQR, descreverConteudo } from 'qr/gerar';

const icones = {
  lapis: '<svg class="lucide lucide-pencil" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>',
  lixeira: '<svg class="lucide lucide-trash-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
  qr: '<svg class="lucide lucide-qr-code" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/></svg>',
  mais: '<svg class="lucide lucide-ellipsis" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>',
  baixar: '<svg class="lucide lucide-download" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/></svg>',
  oculto: '<svg class="lucide lucide-eye-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>',
};

export const CHAVE_HISTORICO = 'qrcode_history';
const MAXIMO = 20;
let modoPrivado = false;
let aoAmpliar = () => {};

export function lerHistorico() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_HISTORICO) || '[]');
    return Array.isArray(salvo) ? salvo : [];
  } catch {
    return [];
  }
}

function gravar(lista) {
  localStorage.setItem(CHAVE_HISTORICO, JSON.stringify(lista));
}

// O localStorage é compartilhado com o domínio inteiro: só aceita PNG/JPEG em base64.
function imagemSegura(dado) {
  return typeof dado === 'string' && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(dado) ? dado : '';
}

function novoId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

let recemChegado = null;

export function adicionarAoHistorico(nome, url, qrcodeData) {
  const lista = lerHistorico();
  recemChegado = novoId();
  lista.unshift({
    id: recemChegado,
    name: nome || `QR Code ${lista.length + 1}`,
    url,
    qrcodeData,
    createdAt: new Date().toISOString(),
  });
  if (lista.length > MAXIMO) lista.splice(MAXIMO);
  try {
    gravar(lista);
  } catch {
    while (lista.length > 1) {
      lista.pop();
      try {
        gravar(lista);
        break;
      } catch {}
    }
  }
  renderizar();
}

export function alternarPrivado() {
  modoPrivado = !modoPrivado;
  renderizar();
  return modoPrivado;
}

export function emModoPrivado() {
  return modoPrivado;
}

function linha(item) {
  const nome = escaparHtml(item.name);
  const miniatura = modoPrivado
    ? `<span class="flex size-11 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground [&>svg]:size-4" aria-label="QR Code oculto">${icones.oculto}</span>`
    : `<button type="button" class="placa-qr size-11 shrink-0 !rounded-md p-1" data-acao="ampliar" aria-label="Ampliar ${nome}"><img src="${imagemSegura(item.qrcodeData)}" alt="" class="pixelado block size-full" loading="lazy"></button>`;
  const legivel = escaparHtml(descreverConteudo(item.url));
  // Sem o esquema: o link inteiro continua no tooltip.
  const conteudo = modoPrivado ? 'Conteúdo oculto' : escaparHtml(descreverConteudo(item.url).replace(/^https?:\/\//, ''));
  return `
    <li class="flex min-h-15 items-center gap-3 px-4${item.id === recemChegado ? ' entra' : ''}" data-history-id="${escaparHtml(item.id)}">
      ${miniatura}
      <div class="grid min-w-0 flex-1" data-info>
        <p class="min-w-0 truncate text-[0.8125rem] font-medium leading-5" data-nome>${nome}</p>
        <p class="min-w-0 truncate font-sans text-xs leading-4 text-muted-foreground" data-link ${modoPrivado ? '' : `data-dica="${legivel}"`}>${conteudo}</p>
      </div>
      <div class="acoes-linha">
        <button type="button" class="btn btn-fantasma btn-icone-sm" data-acao="menu-baixar" aria-haspopup="menu" aria-expanded="false" aria-controls="menuBaixar" aria-label="Baixar ${nome}" data-dica="Baixar">${icones.baixar}</button>
        <button type="button" class="btn btn-fantasma btn-icone-sm" data-acao="mais" aria-haspopup="menu" aria-expanded="false" aria-controls="menuMais" aria-label="Mais ações de ${nome}" data-dica="Mais ações">${icones.mais}</button>
      </div>
    </li>`;
}

function renderizar() {
  const lista = lerHistorico();
  const el = document.getElementById('historyList');
  document.getElementById('historicoTotal').textContent = lista.length ? String(lista.length) : '';
  document.getElementById('clearButton').hidden = lista.length === 0;
  if (!lista.length) {
    el.innerHTML = `<li class="vazio">
      <span class="vazio-icone" aria-hidden="true">${icones.qr}</span>
      <p class="vazio-titulo">Nada salvo ainda</p>
      <p class="vazio-descricao">Ao baixar, o QR Code fica aqui para baixar de novo em PNG ou SVG.</p>
    </li>`;
    return;
  }
  el.innerHTML = lista.map(linha).join('');
  recemChegado = null;
}

function editarNome(li, id) {
  const item = lerHistorico().find((h) => h.id === id);
  if (!item) return;
  const info = li.querySelector('[data-info]');
  const campo = document.createElement('input');
  campo.type = 'text';
  campo.maxLength = 30;
  campo.value = item.name;
  campo.className = 'campo min-w-0 flex-1 font-medium';
  campo.setAttribute('aria-label', 'Nome do QR Code');
  info.replaceWith(campo);
  campo.focus();
  campo.select();
  let feito = false;
  const concluir = (salvar) => {
    if (feito) return;
    feito = true;
    const novo = campo.value.trim();
    if (salvar && novo) {
      const lista = lerHistorico();
      const alvo = lista.find((h) => h.id === id);
      if (alvo) {
        alvo.name = novo;
        gravar(lista);
      }
    }
    renderizar();
    document.querySelector(`[data-history-id="${CSS.escape(id)}"] [data-acao="mais"]`)?.focus();
  };
  campo.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      concluir(true);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      concluir(false);
    }
  });
  campo.addEventListener('blur', () => concluir(true));
}

function focoAposExcluir(indice) {
  return () => {
    const botoes = document.querySelectorAll('#historyList [data-acao="mais"]');
    const alvo = botoes[Math.min(indice, botoes.length - 1)];
    if (alvo) return alvo;
    const titulo = document.getElementById('tituloHistorico');
    titulo.tabIndex = -1;
    return titulo;
  };
}

const botaoMais = (id) => document.querySelector(`[data-history-id="${CSS.escape(id)}"] [data-acao="mais"]`);

// Menus da linha (DropdownMenu do Pegasus): "Baixar" (PNG e SVG) e "Mais ações" (Editar nome, Excluir).
// Dois botões por linha mantêm o nome com espaço e os alvos em 28 px (32 no toque).
let menuDe = null; // { botao, id, menu }

function fecharMenu(devolverFoco = true) {
  if (!menuDe) return;
  const { botao, menu } = menuDe;
  menuDe = null;
  menu.hidden = true;
  botao.setAttribute('aria-expanded', 'false');
  if (devolverFoco && botao.isConnected) botao.focus();
}

function alternarMenu(botao, id, idMenu) {
  if (menuDe?.botao === botao) return fecharMenu();
  fecharMenu(false);
  const menu = document.getElementById(idMenu);
  menuDe = { botao, id, menu };
  botao.setAttribute('aria-expanded', 'true');
  menu.hidden = false;
  const r = botao.getBoundingClientRect();
  const m = menu.getBoundingClientRect();
  const topo = r.bottom + 6 + m.height > innerHeight - 8 ? r.top - 6 - m.height : r.bottom + 6;
  menu.style.top = `${Math.max(8, topo)}px`;
  menu.style.left = `${Math.max(8, Math.min(r.right - m.width, innerWidth - m.width - 8))}px`;
  menu.querySelector('[role=menuitem]').focus();
}

function excluir(id) {
  const lista = lerHistorico();
  const indice = lista.findIndex((h) => h.id === id);
  if (indice < 0) return;
  const [item] = lista.splice(indice, 1);
  gravar(lista);
  renderizar();
  aviso(`"${item.name}" excluído`, {
    acao: 'Desfazer',
    aoAgir() {
      const atual = lerHistorico();
      atual.splice(Math.min(indice, atual.length), 0, item);
      gravar(atual.slice(0, MAXIMO));
      renderizar();
      return botaoMais(item.id);
    },
    voltar: focoAposExcluir(indice),
  });
}

function iniciarMenus() {
  const menus = [...document.querySelectorAll('#menuBaixar, #menuMais')];
  for (const menu of menus) {
    const itens = [...menu.querySelectorAll('[role=menuitem]')];
    menu.addEventListener('click', (e) => {
      const opcao = e.target.closest('[role=menuitem]');
      const atual = menuDe;
      const item = atual && lerHistorico().find((h) => h.id === atual.id);
      if (!opcao || !item) return;
      if (menu.id === 'menuBaixar') {
        baixarQR(imagemSegura(item.qrcodeData), item.name, opcao.getAttribute('data-formato'));
        fecharMenu();
      } else if (opcao.dataset.acao === 'editar') {
        fecharMenu(false);
        editarNome(document.querySelector(`[data-history-id="${CSS.escape(item.id)}"]`), item.id);
      } else if (opcao.dataset.acao === 'excluir') {
        fecharMenu(false);
        excluir(item.id);
      }
    });
    menu.addEventListener('keydown', (e) => {
      const atual = itens.indexOf(document.activeElement);
      const destino = { ArrowDown: atual + 1, ArrowUp: atual - 1, Home: 0, End: itens.length - 1 }[e.key];
      if (destino !== undefined) {
        e.preventDefault();
        itens[(destino + itens.length) % itens.length].focus();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        fecharMenu();
      } else if (e.key === 'Tab') fecharMenu(false);
    });
  }
  document.addEventListener('pointerdown', (e) => {
    if (menuDe && !menuDe.menu.contains(e.target) && !menuDe.botao.contains(e.target)) fecharMenu(false);
  });
  document.getElementById('historicoRolagem').addEventListener('scroll', () => fecharMenu(false), { passive: true });
  addEventListener('resize', () => fecharMenu(false));
}

export function iniciarHistorico({ ampliar }) {
  aoAmpliar = ampliar;
  iniciarMenus();
  const el = document.getElementById('historyList');
  el.addEventListener('click', async (e) => {
    const alvo = e.target.closest('[data-acao]');
    if (!alvo) return;
    const li = alvo.closest('[data-history-id]');
    const id = li?.getAttribute('data-history-id');
    const item = lerHistorico().find((h) => h.id === id);
    if (!item) return;
    const acao = alvo.getAttribute('data-acao');
    if (acao === 'menu-baixar') alternarMenu(alvo, id, 'menuBaixar');
    else if (acao === 'mais') alternarMenu(alvo, id, 'menuMais');
    else if (acao === 'ampliar') aoAmpliar(imagemSegura(item.qrcodeData), item.name, descreverConteudo(item.url));
  });
  document.getElementById('clearButton').addEventListener('click', async () => {
    const total = lerHistorico().length;
    const ok = await confirmar({
      titulo: 'Limpar o histórico?',
      texto: `${total === 1 ? 'O QR Code salvo' : `Os ${total} QR Codes salvos`} neste navegador ${total === 1 ? 'será apagado' : 'serão apagados'}.`,
      acao: 'Limpar tudo',
    });
    if (!ok) return;
    gravar([]);
    renderizar();
  });
  renderizar();
}

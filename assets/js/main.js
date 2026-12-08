import { aviso, confirmar, erroDeCampo, grupoDeOpcoes, iniciarDicas } from 'molde/ui';
import { iniciarTema } from 'molde/tema';
import { iniciarMenuLogo } from 'molde/menu';
import { adicionarAoHistorico, alternarPrivado, emModoPrivado, iniciarHistorico, lerHistorico, CHAVE_HISTORICO } from 'qr/historico';
import { aplicarLogo, aplicarTituloCanvas, baixarQR, desenharComTitulo, desenharQR, descreverConteudo, textoWifi } from 'qr/gerar';
import { iniciarMassa, primeiraLinha, totalLinhas } from 'qr/massa';
import { mostrar, imagemAtual } from 'qr/palco';

const CHAVE_RASCUNHO = 'qrcode_autosave';
const $ = (id) => document.getElementById(id);

// currentTab guarda os nomes das abas da versão anterior.
const TIPO_DA_ABA = { 'url-photo': 'link', 'url-title': 'link', wifi: 'wifi', bulk: 'planilha' };
const PAINEL = { link: 'painel-link', wifi: 'painel-wifi', planilha: 'painel-planilha' };

const estado = {
  tipo: 'link',
  centro: 'nada',
  logo: null,
  logoWifi: null,
  qr: null,
  qrChave: '',
  nome: 'qrcode',
  carregando: false,
};

const abaAtual = () => (estado.tipo === 'wifi' ? 'wifi' : estado.tipo === 'planilha' ? 'bulk' : estado.centro === 'titulo' ? 'url-title' : 'url-photo');

// O link é um campo só e vale para as duas abas antigas (urlPhoto e urlTitle).
function salvarRascunho() {
  if (estado.carregando) return;
  const link = $('urlInput').value;
  const rascunho = {
    currentTab: abaAtual(),
    urlPhoto: { name: $('nameInputField').value, url: link, hasLogo: !!estado.logo },
    urlTitle: { title: $('titleInput').value, url: link, titleColor: $('titleColor').value },
    wifi: {
      ssid: $('wifiName').value,
      password: $('wifiPassword').value,
      security: $('wifiSecurity').value,
      customType: $('wifiCustomType').value,
      wifiTitle: $('wifiTitleInput').value,
      wifiTitleColor: $('wifiTitleColor').value,
      hasWifiLogo: !!estado.logoWifi,
    },
  };
  try {
    localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(rascunho));
  } catch {}
}

function carregarRascunho() {
  let r;
  try {
    r = JSON.parse(localStorage.getItem(CHAVE_RASCUNHO) || 'null');
  } catch {
    return;
  }
  if (!r || typeof r !== 'object') return;
  estado.carregando = true;
  const texto = (v) => (typeof v === 'string' ? v : '');
  const cor = (v, campo) => /^#[0-9a-f]{6}$/i.test(v || '') && ($(campo).value = v);
  const aba = TIPO_DA_ABA[r.currentTab] ? r.currentTab : 'url-photo';
  const link = aba === 'url-title' ? texto(r.urlTitle?.url) || texto(r.urlPhoto?.url) : texto(r.urlPhoto?.url) || texto(r.urlTitle?.url);
  if (link) $('urlInput').value = link;
  if (texto(r.urlPhoto?.name)) $('nameInputField').value = r.urlPhoto.name;
  if (texto(r.urlTitle?.title)) $('titleInput').value = r.urlTitle.title;
  cor(r.urlTitle?.titleColor, 'titleColor');
  if (texto(r.wifi?.ssid)) $('wifiName').value = r.wifi.ssid;
  if (texto(r.wifi?.password)) $('wifiPassword').value = r.wifi.password;
  if (['WPA', 'WEP', 'nopass'].includes(r.wifi?.security)) $('wifiSecurity').value = r.wifi.security;
  if (['title', 'logo'].includes(r.wifi?.customType)) definirCentroWifi(r.wifi.customType);
  if (texto(r.wifi?.wifiTitle)) $('wifiTitleInput').value = r.wifi.wifiTitle;
  cor(r.wifi?.wifiTitleColor, 'wifiTitleColor');
  definirCentro(aba === 'url-title' ? 'titulo' : 'nada');
  trocarTipo(TIPO_DA_ABA[aba]);
  atualizarContador();
  atualizarCores();
  estado.carregando = false;
}

let tipos;
let centroLink;
let centroWifi;
function trocarTipo(tipo) {
  estado.tipo = tipo;
  tipos.marcar(tipo);
  for (const [t, painel] of Object.entries(PAINEL)) $(painel).hidden = t !== tipo;
  $('acoesBaixar').hidden = tipo === 'planilha';
  $('bulkDownload').hidden = tipo !== 'planilha';
  $('dicaEnter').hidden = tipo === 'planilha';
  descartarGerado();
  previa(true);
  salvarRascunho();
}

function definirCentro(valor) {
  estado.centro = valor;
  centroLink.marcar(valor);
  $('centroLogo').hidden = valor !== 'logo';
  $('centroTitulo').hidden = valor !== 'titulo';
  atualizarDicaCentro();
}

// Uma linha de dica sempre reservada sob o seletor do centro: o formulário não muda de altura entre Nada, Logo e Título.
function atualizarDicaCentro() {
  const n = $('titleInput').value.length;
  $('charCounter').textContent = { logo: 'PNG de até 500 KB.', titulo: `Até 5 letras · ${n}/5` }[estado.centro] ?? '';
}

function definirCentroWifi(valor) {
  $('wifiCustomType').value = valor;
  centroWifi.marcar(valor);
  $('wifiTitleOptions').hidden = valor !== 'title';
  $('wifiLogoOptions').hidden = valor !== 'logo';
  $('wifiCentroDica').textContent = valor === 'logo' ? 'PNG de até 500 KB.' : 'Até 5 letras.';
}

// Sem esquema vira https://, mas só se parecer endereço: sem espaço e com ponto.
const pareceEndereco = (u) => !/\s/.test(u) && /^[^/?#]*\.[^/?#.]/.test(u);
const normalizar = (url) => {
  const u = url.trim();
  if (!u) return null;
  try {
    new URL(u);
    return u;
  } catch {
    if (u.startsWith('http://') || u.startsWith('https://') || !pareceEndereco(u)) return null;
    return 'https://' + u;
  }
};

async function montarPrevia() {
  if (estado.tipo === 'link') {
    const url = normalizar($('urlInput').value);
    if (!url) return { fonte: null, conteudo: '', vazio: $('urlInput').value.trim() ? 'Ainda não é um link' : 'Digite um link' };
    const titulo = $('titleInput').value.trim();
    if (estado.centro === 'titulo') {
      const fonte = await desenharComTitulo(url, titulo, $('titleColor').value, { comTitulo: !!titulo, comoCanvas: true });
      return { fonte, conteudo: url };
    }
    const fonte = desenharQR(url, '#1a1a1a');
    if (estado.centro === 'logo') await aplicarLogo(fonte, estado.logo);
    return { fonte, conteudo: url };
  }
  if (estado.tipo === 'wifi') {
    const ssid = $('wifiName').value.trim();
    if (!ssid) return { fonte: null, conteudo: '', vazio: 'Digite o nome da rede' };
    const texto = textoWifi(ssid, $('wifiPassword').value.trim(), $('wifiSecurity').value);
    const fonte = desenharQR(texto, '#1a1a1a');
    if ($('wifiCustomType').value === 'title') await aplicarTituloCanvas(fonte, $('wifiTitleInput').value.trim() || 'WiFi', $('wifiTitleColor').value);
    else await aplicarLogo(fonte, estado.logoWifi);
    return { fonte, conteudo: texto };
  }
  const linha = primeiraLinha();
  if (!linha) return { fonte: null, conteudo: '', vazio: 'Escolha uma planilha' };
  const fonte = await desenharComTitulo(linha.url, linha.title, '#003366', { comTitulo: linha.addTitle, comoCanvas: true });
  const total = totalLinhas();
  return { fonte, conteudo: linha.url, estado: total > 1 ? `1 de ${total}` : '1 de 1' };
}

let ultimaChave = '';
let pedido = 0;
let espera;
function chaveDaPrevia() {
  return JSON.stringify([
    estado.tipo, estado.centro, $('urlInput').value.trim(), $('titleInput').value.trim(), $('titleColor').value,
    estado.centro === 'logo' ? estado.logo?.length : 0, $('wifiName').value.trim(), $('wifiPassword').value.trim(),
    $('wifiSecurity').value, $('wifiCustomType').value, $('wifiTitleInput').value.trim(), $('wifiTitleColor').value,
    estado.logoWifi?.length, primeiraLinha()?.url, primeiraLinha()?.title, totalLinhas(),
  ]);
}

function previa(agora = false) {
  clearTimeout(espera);
  espera = setTimeout(async () => {
    const chave = chaveDaPrevia();
    if (chave === ultimaChave) return;
    ultimaChave = chave;
    const meu = ++pedido;
    let r;
    try {
      r = await montarPrevia();
    } catch (erro) {
      console.error(erro);
      r = { fonte: null, conteudo: '', vazio: 'Não foi possível desenhar este conteúdo' };
    }
    if (meu !== pedido) return;
    mostrar(r.fonte);
    $('palcoVazio').textContent = r.fonte ? '' : r.vazio;
    descreverPalco(r.conteudo);
    $('palcoAmpliar').disabled = !r.fonte;
    if (!estado.qr) $('palcoEstado').textContent = r.estado || '';
  }, agora ? 0 : 110);
}

function descreverPalco(bruto) {
  const conteudo = descreverConteudo(bruto ?? '');
  $('palcoConteudo').textContent = conteudo;
  $('palcoConteudo').setAttribute('data-dica', conteudo);
  $('palco').setAttribute('aria-label', conteudo ? `QR Code de ${conteudo}` : 'QR Code vazio');
}

function descartarGerado() {
  if (!estado.qr) return;
  estado.qr = null;
  estado.qrChave = '';
  $('palcoEstado').textContent = '';
}

async function mostrarGerado(dataUrl, conteudo, nome) {
  estado.qr = dataUrl;
  estado.nome = nome;
  ultimaChave = estado.qrChave = chaveDaPrevia();
  const img = new Image();
  img.src = dataUrl;
  await img.decode().catch(() => {});
  mostrar(img);
  $('palcoVazio').textContent = '';
  descreverPalco(conteudo);
  $('palcoAmpliar').disabled = false;
  $('palcoEstado').textContent = 'Salvo no histórico';
}

async function ocupado(botao, tarefa) {
  botao.disabled = true;
  botao.setAttribute('aria-busy', 'true');
  try {
    return await tarefa();
  } catch (erro) {
    console.error(erro);
    aviso('Não foi possível gerar o QR Code, tente de novo');
    return null;
  } finally {
    botao.disabled = false;
    botao.removeAttribute('aria-busy');
  }
}

function lerLink(campo) {
  const url = campo.value.trim();
  if (!url) {
    erroDeCampo(campo, 'Informe o link.');
    return null;
  }
  try {
    new URL(url);
  } catch {
    if (!url.startsWith('http://') && !url.startsWith('https://') && pareceEndereco(url)) {
      campo.value = 'https://' + url;
    } else {
      erroDeCampo(campo, 'Isso não parece um link. Ex.: exemplo.com');
      return null;
    }
  }
  erroDeCampo(campo, null);
  return campo.value.trim();
}

async function gerarLink() {
  if (estado.centro === 'titulo') return gerarComTitulo();
  const url = lerLink($('urlInput'));
  if (!url) return null;
  const canvas = desenharQR(url, '#1a1a1a');
  if (estado.centro === 'logo') await aplicarLogo(canvas, estado.logo);
  const dataUrl = canvas.toDataURL('image/png');
  const nome = $('nameInputField').value.trim() || `QR Code ${lerHistorico().length + 1}`;
  adicionarAoHistorico(nome, url, dataUrl);
  await mostrarGerado(dataUrl, url, nome);
  return { dataUrl, nome };
}

async function gerarComTitulo() {
  const campoTitulo = $('titleInput');
  const titulo = campoTitulo.value.trim();
  const url = lerLink($('urlInput'));
  if (!titulo) erroDeCampo(campoTitulo, 'Informe o título.');
  else erroDeCampo(campoTitulo, null);
  if (!url) $('urlInput').focus();
  if (!titulo || !url) return null;
  const dataUrl = await desenharComTitulo(url, titulo, $('titleColor').value);
  const nome = $('nameInputField').value.trim() || titulo;
  adicionarAoHistorico(nome, url, dataUrl);
  await mostrarGerado(dataUrl, url, nome);
  return { dataUrl, nome };
}

async function gerarWifi() {
  const campoRede = $('wifiName');
  const campoSenha = $('wifiPassword');
  const ssid = campoRede.value.trim();
  const senha = campoSenha.value.trim();
  const seguranca = $('wifiSecurity').value;
  erroDeCampo(campoRede, null);
  erroDeCampo(campoSenha, null);
  if (!ssid) return erroDeCampo(campoRede, 'Informe o nome da rede.'), null;
  if (seguranca !== 'nopass' && !senha) return erroDeCampo(campoSenha, 'Informe a senha ou escolha Sem senha.'), null;
  const texto = textoWifi(ssid, senha, seguranca);
  const canvas = desenharQR(texto, '#1a1a1a');
  if ($('wifiCustomType').value === 'title') {
    await aplicarTituloCanvas(canvas, $('wifiTitleInput').value.trim() || 'WiFi', $('wifiTitleColor').value);
  } else {
    await aplicarLogo(canvas, estado.logoWifi);
  }
  const dataUrl = canvas.toDataURL('image/png');
  adicionarAoHistorico(ssid, texto, dataUrl);
  await mostrarGerado(dataUrl, texto, ssid);
  return { dataUrl, nome: ssid };
}

// Se nada mudou desde a última gravação, reaproveita a imagem para não duplicar o histórico.
async function gerar(botao) {
  if (estado.qr && estado.qrChave === chaveDaPrevia()) return { dataUrl: estado.qr, nome: estado.nome };
  return ocupado(botao, () => (estado.tipo === 'wifi' ? gerarWifi() : gerarLink()));
}

function ligarLogo({ entrada, rotulo, remover, erro, chave }) {
  const atualizar = () => {
    descartarGerado();
    salvarRascunho();
    previa(true);
  };
  $(entrada).addEventListener('change', (e) => {
    const arquivo = e.target.files[0];
    $(erro).textContent = '';
    if (!arquivo) return;
    if (arquivo.type !== 'image/png') {
      $(erro).textContent = 'Escolha um arquivo PNG.';
      e.target.value = '';
      return;
    }
    if (arquivo.size > 500000) {
      $(erro).textContent = 'Arquivo grande demais. O limite é 500 KB.';
      e.target.value = '';
      return;
    }
    const leitor = new FileReader();
    leitor.onload = () => {
      estado[chave] = leitor.result;
      $(rotulo).textContent = arquivo.name;
      $(remover).hidden = false;
      atualizar();
    };
    leitor.readAsDataURL(arquivo);
  });
  $(remover).addEventListener('click', () => {
    estado[chave] = null;
    $(entrada).value = '';
    $(rotulo).textContent = 'Nenhum arquivo selecionado';
    $(remover).hidden = true;
    $(erro).textContent = '';
    atualizar();
  });
}

function atualizarContador() {
  atualizarDicaCentro();
}

function atualizarCores() {
  for (const amostra of document.querySelectorAll('[data-cor-de]')) {
    amostra.style.background = $(amostra.getAttribute('data-cor-de')).value;
  }
}

async function baixar(botao) {
  const formato = botao.dataset.formato;
  const r = await gerar(botao);
  if (!r) return;
  baixarQR(r.dataUrl, r.nome, formato);
  aviso(`${r.nome}.${formato} baixado`);
  if (formato === 'png') {
    const texto = $('downloadText');
    texto.textContent = 'Baixado';
    setTimeout(() => (texto.textContent = 'Baixar PNG'), 2000);
  }
}

let ampliadoAtual = null;

function nomeDaPrevia() {
  if (estado.tipo === 'wifi') return $('wifiName').value.trim() || 'Wi-Fi';
  if (estado.tipo === 'planilha') return primeiraLinha()?.title || 'Planilha';
  const titulo = estado.centro === 'titulo' ? $('titleInput').value.trim().toUpperCase() : '';
  return $('nameInputField').value.trim() || titulo || estado.nome || 'QR Code';
}

function ampliar(dataUrl, nome = '', url = '') {
  if (!dataUrl || emModoPrivado()) return;
  const titulo = nome || 'QR Code ampliado';
  ampliadoAtual = { dataUrl, nome: nome || 'qrcode' };
  $('qrcodeViewerTitle').textContent = titulo;
  $('qrcodeViewerUrl').textContent = url || '';
  $('qrcodeViewerImage').src = dataUrl;
  $('qrcodeViewerOverlay').showModal();
}

function iniciar() {
  iniciarTema();
  iniciarMenuLogo();
  iniciarDicas();
  $('anoAtual').textContent = String(new Date().getFullYear());

  tipos = grupoDeOpcoes($('tipos'), {
    atributo: 'data-tipo',
    selecionadoAttr: 'aria-selected',
    aoEscolher: (t) => t !== estado.tipo && trocarTipo(t),
  });
  centroLink = grupoDeOpcoes($('centroLink'), {
    atributo: 'data-centro',
    aoEscolher(valor) {
      if (valor === estado.centro) return;
      definirCentro(valor);
      descartarGerado();
      salvarRascunho();
      previa(true);
    },
  });
  centroWifi = grupoDeOpcoes($('wifiCentro'), {
    atributo: 'data-centro',
    aoEscolher(valor) {
      definirCentroWifi(valor);
      descartarGerado();
      salvarRascunho();
      previa(true);
    },
  });
  tipos.marcar('link');
  definirCentro('nada');
  definirCentroWifi('title');

  for (const form of ['painel-link', 'painel-wifi']) {
    $(form).addEventListener('submit', (e) => e.preventDefault());
    $(form).addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.target.tagName !== 'INPUT' || e.target.type === 'file') return;
      e.preventDefault();
      gerar($('downloadButton'));
    });
  }
  $('downloadButton').addEventListener('click', (e) => baixar(e.currentTarget));
  $('downloadSvg').addEventListener('click', (e) => baixar(e.currentTarget));

  ligarLogo({ entrada: 'logoUpload', rotulo: 'logoFileLabel', remover: 'removeLogoBtn', erro: 'logoErro', chave: 'logo' });
  ligarLogo({ entrada: 'wifiLogoUpload', rotulo: 'wifiLogoFileLabel', remover: 'removeWifiLogoBtn', erro: 'wifiLogoErro', chave: 'logoWifi' });

  $('titleInput').addEventListener('input', atualizarContador);
  for (const id of ['titleColor', 'wifiTitleColor']) $(id).addEventListener('input', atualizarCores);

  for (const form of ['painel-link', 'painel-wifi']) {
    $(form).addEventListener('input', (e) => {
      if (e.target.type === 'file') return;
      if (e.target.getAttribute('aria-invalid')) erroDeCampo(e.target, null);
      descartarGerado();
      salvarRascunho();
      previa();
    });
    $(form).addEventListener('change', (e) => {
      if (e.target.type === 'file') return;
      salvarRascunho();
      previa();
    });
  }

  $('palcoAmpliar').addEventListener('click', () => ampliar(estado.qr || imagemAtual(), nomeDaPrevia(), $('palcoConteudo').textContent));
  $('qrcodeViewerOverlay').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) e.currentTarget.close();
  });
  for (const [id, formato] of [['qrcodeViewerSvg', 'svg'], ['qrcodeViewerPng', 'png']]) {
    $(id).addEventListener('click', () => {
      if (!ampliadoAtual) return;
      baixarQR(ampliadoAtual.dataUrl, ampliadoAtual.nome, formato);
      aviso(`${ampliadoAtual.nome}.${formato} baixado`);
    });
  }

  $('privacyToggle').addEventListener('click', () => {
    const privado = alternarPrivado();
    const botao = $('privacyToggle');
    botao.setAttribute('aria-pressed', String(privado));
    const rotulo = privado ? 'Mostrar QR Codes do histórico' : 'Ocultar QR Codes do histórico';
    botao.setAttribute('aria-label', rotulo);
    botao.setAttribute('data-dica', rotulo);
    $('privacyIcon').classList.toggle('hidden', privado);
    $('privacyIconSlash').classList.toggle('hidden', !privado);
  });

  $('resetButton').addEventListener('click', async () => {
    const ok = await confirmar({
      titulo: 'Apagar dados salvos?',
      texto: 'Apaga o histórico e o rascunho deste navegador e recarrega a página. A escolha de tema continua.',
      acao: 'Apagar e recarregar',
    });
    if (!ok) return;
    localStorage.removeItem(CHAVE_HISTORICO);
    localStorage.removeItem(CHAVE_RASCUNHO);
    window.location.reload();
  });

  iniciarHistorico({ ampliar });
  iniciarMassa({ mudou: () => previa(true) });
  carregarRascunho();
  previa(true);
}

iniciar();

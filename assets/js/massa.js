import { carregar } from 'qr/vendor';
import { desenharComTitulo } from 'qr/gerar';
import { aviso, escaparHtml } from 'molde/ui';

let linhas = [];
let aoMudar = () => {};

export function primeiraLinha() {
  return linhas[0] || null;
}

export function totalLinhas() {
  return linhas.length;
}

function valida(linha) {
  if (!linha.title || !linha.url) return false;
  if (linha.title.toString().trim().length > 5) return false;
  try {
    new URL(linha.url.toString());
  } catch {
    return false;
  }
  return true;
}

async function baixarModelo() {
  try {
    const XLSX = await carregar('XLSX');
    const dados = [
      { title: 'EX01', url: 'https://exemplo.com/item1', addTitle: true },
      { title: 'EX02', url: 'https://exemplo.com/item2', addTitle: false },
      { title: 'EX03', url: 'https://exemplo.com/item3', addTitle: true },
    ];
    const folha = XLSX.utils.json_to_sheet(dados);
    const livro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(livro, folha, 'QR Codes');
    XLSX.writeFile(livro, 'template_qrcode.xlsx');
  } catch {
    aviso('Não foi possível criar o modelo, verifique a conexão e tente de novo');
  }
}

async function importar(arquivo) {
  if (!arquivo) return;
  document.getElementById('planilhaNome').textContent = arquivo.name;
  document.getElementById('removerPlanilha').hidden = false;
  try {
    const XLSX = await carregar('XLSX');
    const dados = new Uint8Array(await arquivo.arrayBuffer());
    const livro = XLSX.read(dados, { type: 'array' });
    const brutas = XLSX.utils.sheet_to_json(livro.Sheets[livro.SheetNames[0]]);
    linhas = brutas.filter(valida).map((l) => ({
      title: l.title.toString().trim(),
      url: l.url.toString(),
      addTitle: l.addTitle === true || l.addTitle === 'true' || l.addTitle === 1,
    }));
    mostrarPrevia(brutas.length - linhas.length);
  } catch {
    linhas = [];
    mostrarPrevia(0, 'Não foi possível ler este arquivo. Use uma planilha .xlsx ou .xls.');
  }
}

function mostrarPrevia(ignoradas, falha) {
  const alvo = document.getElementById('importPreview');
  const botao = document.getElementById('bulkDownload');
  document.getElementById('bulkStatus').textContent = '';
  botao.disabled = linhas.length === 0;
  aoMudar();
  if (!linhas.length) {
    alvo.innerHTML = `
      <div class="text-xs">
        <p class="font-medium text-atencao">${falha ? escaparHtml(falha) : 'Nenhuma linha válida. Confira se:'}</p>
        ${falha ? '' : `<ul class="mt-1.5 list-disc space-y-0.5 pl-4 text-muted-foreground marker:text-muted-foreground/50">
          <li>o arquivo tem as colunas <span class="font-mono">title</span>, <span class="font-mono">url</span> e <span class="font-mono">addTitle</span>;</li>
          <li>os títulos têm no máximo 5 caracteres;</li>
          <li>os links são válidos e começam com http:// ou https://.</li>
        </ul>`}
      </div>`;
    return;
  }
  const resumo = `${linhas.length} ${linhas.length === 1 ? 'linha válida' : 'linhas válidas'}${ignoradas ? `, ${ignoradas} ${ignoradas === 1 ? 'ignorada' : 'ignoradas'}` : ''}`;
  alvo.innerHTML = `
    <p class="mb-1.5 text-xs tabular-nums text-muted-foreground">${resumo}</p>
    <ul class="max-h-56 divide-y overflow-y-auto border-y">
      ${linhas.map((l) => `
        <li class="flex items-center gap-3 py-1.5 text-xs">
          <span class="w-12 shrink-0 font-mono font-medium">${escaparHtml(l.title)}</span>
          <span class="min-w-0 flex-1 truncate text-muted-foreground" data-dica="${escaparHtml(l.url)}">${escaparHtml(l.url)}</span>
          <span class="shrink-0 ${l.addTitle ? 'text-foreground' : 'text-muted-foreground'}">${l.addTitle ? 'Com título' : 'Sem título'}</span>
        </li>`).join('')}
    </ul>`;
}

async function baixarTodos() {
  if (!linhas.length) return;
  const botao = document.getElementById('bulkDownload');
  const estado = document.getElementById('bulkStatus');
  botao.disabled = true;
  botao.setAttribute('aria-busy', 'true');
  try {
    estado.textContent = 'Preparando…';
    const JSZip = await carregar('JSZip');
    const zip = new JSZip();
    for (let i = 0; i < linhas.length; i++) {
      const l = linhas[i];
      estado.textContent = `Gerando ${i + 1} de ${linhas.length}`;
      const blob = await desenharComTitulo(l.url, l.title, '#003366', { comTitulo: l.addTitle, comoBlob: true });
      zip.file(`${l.title.replace(/[^a-z0-9]/gi, '_')}.png`, blob);
    }
    estado.textContent = 'Compactando…';
    const conteudo = await zip.generateAsync({ type: 'blob' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(conteudo);
    link.download = 'qrcodes.zip';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    estado.textContent = `${linhas.length} ${linhas.length === 1 ? 'QR Code baixado' : 'QR Codes baixados'} em qrcodes.zip`;
  } catch {
    estado.textContent = '';
    aviso('Não foi possível gerar o zip, tente de novo');
  } finally {
    botao.disabled = false;
    botao.removeAttribute('aria-busy');
  }
}

function removerPlanilha() {
  linhas = [];
  const entrada = document.getElementById('excelFile');
  entrada.value = '';
  document.getElementById('planilhaNome').textContent = 'ou arraste para cá';
  document.getElementById('removerPlanilha').hidden = true;
  document.getElementById('importPreview').replaceChildren();
  document.getElementById('bulkDownload').disabled = true;
  document.getElementById('bulkStatus').textContent = '';
  aoMudar();
  entrada.focus();
}

export function iniciarMassa({ mudou } = {}) {
  if (mudou) aoMudar = mudou;
  const entrada = document.getElementById('excelFile');
  const area = document.getElementById('areaPlanilha');
  document.getElementById('downloadTemplateBtn').addEventListener('click', baixarModelo);
  document.getElementById('bulkDownload').addEventListener('click', baixarTodos);
  document.getElementById('removerPlanilha').addEventListener('click', removerPlanilha);
  entrada.addEventListener('change', () => importar(entrada.files[0]));
  area.closest('[role=tabpanel]').addEventListener('dragover', (e) => {
    e.preventDefault();
    area.setAttribute('data-arrastando', '');
  });
  area.closest('[role=tabpanel]').addEventListener('dragleave', (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) area.removeAttribute('data-arrastando');
  });
  area.closest('[role=tabpanel]').addEventListener('drop', (e) => {
    e.preventDefault();
    area.removeAttribute('data-arrastando');
    importar(e.dataTransfer.files[0]);
  });
}

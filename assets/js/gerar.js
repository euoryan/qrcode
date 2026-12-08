// 300 × 300, correção H; logo 60 × 60 sobre quadro branco; título em caixa 90 × 40.
import { qrcodejs } from 'qr/vendor';

const TAMANHO = 300;

export function desenharQR(texto, corEscura = '#1a1a1a') {
  const QRCode = qrcodejs();
  const caixa = document.createElement('div');
  new QRCode(caixa, {
    text: texto,
    width: TAMANHO,
    height: TAMANHO,
    colorDark: corEscura,
    colorLight: '#ffffff',
    correctLevel: QRCode.CorrectLevel.H,
  });
  const origem = caixa.querySelector('canvas');
  if (!origem) throw new Error('O navegador não desenhou o QR Code');
  const canvas = document.createElement('canvas');
  canvas.width = TAMANHO;
  canvas.height = TAMANHO;
  canvas.getContext('2d').drawImage(origem, 0, 0, TAMANHO, TAMANHO);
  return canvas;
}

function carregarImagem(src) {
  return new Promise((resolver, rejeitar) => {
    const img = new Image();
    img.onload = () => resolver(img);
    img.onerror = rejeitar;
    img.src = src;
  });
}

export async function aplicarLogo(canvas, logoData) {
  if (!logoData) return;
  try {
    const img = await carregarImagem(logoData);
    const ctx = canvas.getContext('2d');
    const lado = 60;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - lado / 2 - 5, cy - lado / 2 - 5, lado + 10, lado + 10);
    ctx.drawImage(img, cx - lado / 2, cy - lado / 2, lado, lado);
  } catch {
    // Logo ilegível: o QR segue sem ela.
  }
}

export async function aplicarTituloCanvas(canvas, titulo, cor) {
  const ctx = canvas.getContext('2d');
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  try {
    await document.fonts.load('bold 20px Geist');
  } catch {}
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 45, cy - 20, 90, 40);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - 45, cy - 20, 90, 40);
  ctx.fillStyle = cor;
  ctx.font = 'bold 20px Geist, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(titulo.toUpperCase(), cx, cy);
}

// Desenhada no canvas com as medidas da caixa HTML da versão anterior (o html2canvas não lê cores lab() nem oklch()).
export async function desenharComTitulo(texto, titulo, cor, { comTitulo = true, comoBlob = false, comoCanvas = false } = {}) {
  const canvas = desenharQR(texto, '#000000');
  if (comTitulo) {
    const ctx = canvas.getContext('2d');
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    try {
      await document.fonts.load('500 20px Geist');
    } catch {}
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 45, cy - 20, 90, 40);
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 44, cy - 19, 88, 38);
    ctx.fillStyle = cor;
    ctx.font = '500 20px Geist, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
    ctx.fillText(titulo.toUpperCase(), cx + 0.5, cy + 1);
  }
  if (comoCanvas) return canvas;
  if (comoBlob) return new Promise((r) => canvas.toBlob(r, 'image/png'));
  return canvas.toDataURL('image/png');
}

// Texto legível do conteúdo de um QR Code. No Wi-Fi a senha nunca aparece: só a rede e a segurança (CRITICA-fable Q4).
const SEGURANCA = { WPA: 'WPA/WPA2', WEP: 'WEP', nopass: 'Sem senha' };
export function descreverConteudo(texto) {
  if (!String(texto).startsWith('WIFI:')) return texto;
  const tipo = texto.match(/^WIFI:T:([^;]*);/)?.[1] ?? '';
  const depois = texto.slice(texto.indexOf(';S:') + 3);
  const fim = tipo === 'nopass' ? depois.lastIndexOf(';;;') : depois.indexOf(';P:');
  const rede = fim >= 0 ? depois.slice(0, fim) : '';
  return `${rede ? `Rede ${rede}` : 'Rede Wi-Fi'} · ${SEGURANCA[tipo] ?? 'Wi-Fi'}`;
}

// Sem escapar caracteres especiais, para gerar o mesmo texto da versão anterior.
export function textoWifi(ssid, senha, seguranca) {
  const tipo = seguranca === 'nopass' ? 'nopass' : seguranca;
  const parteSenha = tipo === 'nopass' ? '' : `P:${senha}`;
  return `WIFI:T:${tipo};S:${ssid};${parteSenha};;`;
}

export function baixarQR(dataUrl, nome, formato = 'png') {
  const link = document.createElement('a');
  if (formato === 'svg') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="300" height="300">
        <image x="0" y="0" width="300" height="300" xlink:href="${dataUrl}"/>
      </svg>`;
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    link.download = `${nome || 'qrcode'}.svg`;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } else {
    link.download = `${nome || 'qrcode'}.png`;
    link.href = dataUrl;
    link.click();
  }
}

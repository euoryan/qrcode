// Cada mudança se espalha do centro em onda; como o resto do desenho é idêntico, só os módulos
// que mudaram parecem se mover. Com movimento reduzido, a troca é direta.

const LADO = 600;
const canvas = document.getElementById('palco');
const ctx = canvas.getContext('2d');
const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)');
let quadro = 0;
let atual = null;

const vazio = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 300;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 300, 300);
  const m = 300 / 25;
  const marcador = (x, y) => {
    g.fillStyle = '#e5e5e5';
    g.fillRect(x, y, 7 * m, 7 * m);
    g.fillStyle = '#fff';
    g.fillRect(x + m, y + m, 5 * m, 5 * m);
    g.fillStyle = '#e5e5e5';
    g.fillRect(x + 2 * m, y + 2 * m, 3 * m, 3 * m);
  };
  marcador(0, 0);
  marcador(300 - 7 * m, 0);
  marcador(0, 300 - 7 * m);
  return c;
})();

function pintar(fonte) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(fonte, 0, 0, LADO, LADO);
}

function retrato() {
  const c = document.createElement('canvas');
  c.width = c.height = LADO;
  c.getContext('2d').drawImage(canvas, 0, 0);
  return c;
}

export function mostrar(fonte) {
  const novo = fonte || vazio;
  if (novo === atual) return;
  cancelAnimationFrame(quadro);
  const antes = atual ? retrato() : null;
  atual = novo;
  if (!antes || reduzir.matches) {
    pintar(novo);
    return;
  }
  const inicio = performance.now();
  const duracao = 460;
  const raioMax = Math.hypot(LADO / 2, LADO / 2);
  const passo = (agora) => {
    const p = Math.min(1, Math.max(0, (agora - inicio) / duracao));
    const e = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
    ctx.drawImage(antes, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.arc(LADO / 2, LADO / 2, e * raioMax, 0, Math.PI * 2);
    ctx.clip();
    pintar(novo);
    ctx.restore();
    if (p < 1) quadro = requestAnimationFrame(passo);
  };
  quadro = requestAnimationFrame(passo);
}

function temConteudo() {
  return atual && atual !== vazio;
}

export function imagemAtual() {
  return temConteudo() ? atual.toDataURL('image/png') : null;
}

mostrar(null);

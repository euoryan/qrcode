// Compara os botões do molde com o Button do Pegasus renderizado: medidas e cores em pixel, claro e escuro,
// em repouso, hover, pressionado, foco por teclado e desabilitado. As classes do Pegasus passam pelo cn dele.
// Uso: PLAYWRIGHT=<playwright-core/index.mjs> PNGJS=<pasta do pngjs> node tools/comparar-botoes.mjs [qrcode] [pegasus]
// Precisa das duas prévias rodando (qrcode em 3328 e `next dev` do Pegasus em 3341).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright-core');
const { PNG } = createRequire(import.meta.url)(process.env.PNGJS ?? 'pngjs');
const QRCODE = process.argv[2] ?? 'http://127.0.0.1:3328/';
const PEGASUS = process.argv[3] ?? 'http://127.0.0.1:3341/docs';
const RAIZ = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const PEGASUS_RAIZ = path.join(RAIZ, '../pegasus');
const fonte = fs.readFileSync(path.join(PEGASUS_RAIZ, 'src/components/ui/button.tsx'), 'utf8');
const { cn } = await import(path.join(PEGASUS_RAIZ, 'node_modules/cn/dist/index.js'));

const base = fonte.match(/cva\(\s*"([^"]+)"/)[1];
const classe = (chave) => fonte.match(new RegExp(`(?:^|\\s)"?${chave}"?:\\s*"([^"]+)"`, 'm'))[1];
const VARIANTES = {
  default: ['btn-primario', classe('default')],
  outline: ['btn-contorno', classe('outline')],
  secondary: ['btn-secundario', classe('secondary')],
  ghost: ['btn-fantasma', classe('ghost')],
  destructive: ['btn-destrutivo', classe('destructive')],
};
const tamanhos = fonte.slice(fonte.indexOf('size: {'));
const tamanho = (chave) => tamanhos.match(new RegExp(`(?:^|\\s)"?${chave}"?:\\s*"([^"]+)"`, 'm'))[1];
const TAMANHOS = {
  default: ['', tamanho('default')],
  sm: ['btn-sm', tamanho('sm')],
  icon: ['btn-icone', tamanho('icon')],
  'icon-sm': ['btn-icone-sm', tamanho('icon-sm')],
  xs: ['btn-xs', tamanho('xs')],
  'icon-xs': ['btn-icone-xs', tamanho('icon-xs')],
};
const ESTADOS = ['repouso', 'hover', 'pressionado', 'foco', 'desabilitado'];
const ICONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M5 12h14"/></svg>';

async function montar(page, classes, icone) {
  await page.evaluate(
    ({ classes, icone, ICONE }) => {
      document.getElementById('banco')?.remove();
      const banco = document.createElement('div');
      banco.id = 'banco';
      banco.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:var(--background);padding:40px;display:flex;align-items:flex-start';
      banco.innerHTML = `<input id="antes" style="opacity:0;position:absolute;left:0;top:0;width:1px;height:1px;pointer-events:none"><button id="alvo" type="button" class="${classes}">${icone ? ICONE : 'Baixar'}</button>`;
      document.body.append(banco);
    },
    { classes, icone, ICONE }
  );
}

async function medir(page, estado) {
  const alvo = page.locator('#alvo');
  await page.mouse.move(0, 0);
  if (estado === 'desabilitado') await page.evaluate(() => document.getElementById('alvo').setAttribute('disabled', ''));
  if (estado === 'hover' || estado === 'pressionado') await alvo.hover();
  if (estado === 'pressionado') await page.mouse.down();
  if (estado === 'foco') {
    await page.focus('#antes');
    await page.keyboard.press('Tab');
  }
  await page.waitForTimeout(220);
  const caixa = await page.evaluate(() => {
    const e = document.getElementById('alvo');
    const r = e.getBoundingClientRect();
    const c = getComputedStyle(e);
    const tela = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgb = (cor) => {
      tela.clearRect(0, 0, 1, 1);
      tela.fillStyle = cor;
      tela.fillRect(0, 0, 1, 1);
      return [...tela.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    };
    return { x: r.left, y: r.top, w: r.width, h: r.height, pl: c.paddingLeft, raio: c.borderTopLeftRadius, fonte: `${c.fontSize}/${c.lineHeight} ${c.fontWeight}`, opacidade: c.opacity, texto: rgb(c.color) };
  });
  const png = PNG.sync.read(await page.screenshot({ clip: { x: 0, y: 0, width: 400, height: 200 } }));
  const px = (x, y) => {
    const i = (Math.round(y) * png.width + Math.round(x)) * 4;
    return [png.data[i], png.data[i + 1], png.data[i + 2]];
  };
  const { x, y, w, h } = caixa;
  const fundo = px(x + 4, y + 4);
  if (estado === 'pressionado') await page.mouse.up();
  return { ...caixa, fundo, borda: px(x + w / 2, y), anel: px(x + w / 2, y - 2) };
}

const navegador = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const linhas = [];
let falhas = 0;
for (const tema of ['light', 'dark']) {
  const ctxP = await navegador.newContext({ viewport: { width: 400, height: 200 }, colorScheme: tema });
  const ctxQ = await navegador.newContext({ viewport: { width: 400, height: 200 } });
  await ctxQ.addInitScript((t) => localStorage.setItem('theme_preference', t), tema);
  const peg = await ctxP.newPage();
  const qr = await ctxQ.newPage();
  await peg.goto(PEGASUS, { waitUntil: 'networkidle', timeout: 120000 });
  await peg.evaluate((t) => {
    document.documentElement.classList.toggle('dark', t === 'dark');
    document.documentElement.classList.toggle('light', t !== 'dark');
  }, tema);
  await qr.goto(QRCODE, { waitUntil: 'networkidle' });
  for (const [variante, [nossa, dele]] of Object.entries(VARIANTES)) {
    for (const [tam, [nosso, dela]] of Object.entries(TAMANHOS)) {
      const icone = tam.startsWith('icon');
      for (const estado of ESTADOS) {
        await montar(peg, cn(base, dele, dela), icone);
        await montar(qr, `btn ${nossa} ${nosso}`, icone);
        const a = await medir(peg, estado);
        const b = await medir(qr, estado);
        const perto = (p, q) => p.every((v, k) => Math.abs(v - q[k]) <= 3);
        const difs = [];
        if (Math.abs(a.h - b.h) > 0.5) difs.push(`altura ${a.h}/${b.h}`);
        if (icone && Math.abs(a.w - b.w) > 0.5) difs.push(`largura ${a.w}/${b.w}`);
        if (!icone && a.pl !== b.pl) difs.push(`padding ${a.pl}/${b.pl}`);
        if (a.raio !== b.raio) difs.push(`raio ${a.raio}/${b.raio}`);
        if (a.fonte !== b.fonte && !icone) difs.push(`fonte ${a.fonte}/${b.fonte}`);
        if (a.opacidade !== b.opacidade) difs.push(`opacidade ${a.opacidade}/${b.opacidade}`);
        for (const k of ['fundo', 'texto', 'borda', 'anel']) if (!perto(a[k], b[k])) difs.push(`${k} ${a[k]}/${b[k]}`);
        if (difs.length) falhas++;
        linhas.push(`${difs.length ? 'x' : 'ok'} ${tema === 'light' ? 'claro' : 'escuro'} ${variante} ${tam} ${estado}${difs.length ? ': ' + difs.join('; ') : ''}`);
      }
    }
  }
  await ctxP.close();
  await ctxQ.close();
}
await navegador.close();
console.log(linhas.filter((l) => l.startsWith('x')).join('\n'));
console.log(`botões: ${linhas.length - falhas}/${linhas.length} iguais ao Pegasus (Pegasus/molde nas diferenças)`);

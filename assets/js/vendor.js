// qrcode.min.js vem no <head>; as outras só carregam quando a função precisa.
const VERSAO = '1';
const ARQUIVOS = {
  XLSX: 'xlsx.full.min.js', // SheetJS 0.18.5
  JSZip: 'jszip.min.js', // 3.10.1
};
const pendentes = {};

export function carregar(global) {
  if (window[global]) return Promise.resolve(window[global]);
  pendentes[global] ??= new Promise((resolver, rejeitar) => {
    const script = document.createElement('script');
    script.src = new URL(`../vendor/${ARQUIVOS[global]}?v=${VERSAO}`, import.meta.url).href;
    script.onload = () => (window[global] ? resolver(window[global]) : rejeitar(new Error(`${global} não carregou`)));
    script.onerror = () => {
      delete pendentes[global];
      rejeitar(new Error(`Falha ao baixar ${ARQUIVOS[global]}`));
    };
    document.head.appendChild(script);
  });
  return pendentes[global];
}

export function qrcodejs() {
  if (!window.QRCode) throw new Error('qrcode.min.js não carregou');
  return window.QRCode;
}

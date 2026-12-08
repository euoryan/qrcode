# Bibliotecas de terceiros

Copiadas sem alteração das mesmas fontes e versões que a página usava por CDN até 2026-12-07.

| Arquivo | Biblioteca | Origem | Licença |
|---|---|---|---|
| `qrcode.min.js` | qrcodejs (davidshimjs) | `cdn.jsdelivr.net/gh/davidshimjs/qrcodejs@gh-pages/qrcode.min.js` | MIT |
| `xlsx.full.min.js` | SheetJS 0.18.5 | `cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/` | Apache-2.0 |
| `jszip.min.js` | JSZip 3.10.1 | `cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/` | MIT ou GPLv3 |

O xlsx e o jszip carregam só quando a aba Em massa precisa (`assets/js/vendor.js`). Ao trocar um arquivo, suba o `?v=` em `vendor.js` e no `index.html`.

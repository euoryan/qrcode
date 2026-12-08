# qrcode

Gerador de QR Code no navegador: link com logo ou título no centro, rede Wi-Fi e geração em massa a partir de planilha. No ar em [https://euoryan.com/qrcode/](https://euoryan.com/qrcode/).

## Funções

- Link com logo PNG no centro, ou com título de até 5 caracteres na cor escolhida.
- Wi-Fi (WPA/WPA2, WEP ou sem senha) com título ou logo no centro.
- Em massa: importa `.xlsx` ou `.xls` com as colunas `title`, `url` e `addTitle` e baixa tudo num `.zip`; há um modelo para baixar.
- Download em PNG ou SVG, histórico dos últimos 20, modo privado, tema do sistema, claro ou escuro.

## Privacidade

Roda no navegador, nada é enviado. O histórico e o rascunho ficam no `localStorage` deste navegador (`qrcode_history`, `qrcode_autosave`, `theme_preference`).

## Desenvolvimento

O site é estático e o GitHub Pages serve a branch `main` na raiz, sem passo de build. Só o CSS é gerado, localmente, pelo Tailwind 4 e comitado.

```sh
npm ci             # instala só o Tailwind CLI
npm run css:watch  # regera assets/css/app.css enquanto edita
npm run css        # versão final, minificada; comite o resultado
python3 -m http.server 3328   # prévia em http://localhost:3328/
```

O visual segue o molde de ferramenta avulsa (cabeçalho, cartões e rodapé com os componentes do Pegasus). O que é do molde e se copia para outra ferramenta:

- `assets/css/tema.css`: tokens do Pegasus nos dois temas, fontes Geist e modo escuro por `data-theme`.
- `src/molde.css`: título de página, botões, campos, abas, cartão, diálogo, menu e aviso.
- `assets/js/molde/`: tema de 3 estados (`tema.js`) e aviso, confirmação e grupo de opções (`ui.js`).

O resto é do qrcode: `src/app.css` (entrada do Tailwind e a prévia do QR) e os módulos em `assets/js/`, mapeados no `importmap` do `index.html`.

- `tools/medir-layout.mjs` e `tools/comparar-botoes.mjs`: medidas do layout e dos botões contra o Pegasus.
- Cache: ao mudar CSS ou JS, suba o `?v=N` no `index.html` (e em `assets/js/vendor.js` se trocar biblioteca).
- `docs/paridade.md`: o que precisa continuar funcionando, linha a linha.

## Licença e autor

Licença de uso restrito, veja [LICENSE](LICENSE). Feito por [euoryan](https://euoryan.com).

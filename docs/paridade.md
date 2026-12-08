# Paridade do qrcode

Escrita em 2026-12-07 com a versão no ar aberta (`https://euoryan.com/qrcode/`, igual ao `main` no commit `9d1f46a`, salvo os scripts que o Cloudflare injeta). Cada linha diz a entrada, a saída esperada e como conferir. A coluna "antes" foi medida no site no ar com Chrome headless e os QR baixados foram decodificados com jsQR (o `zbarimg` não está instalado nesta máquina).

## Funções

| # | Função | Entrada | Saída esperada | Como conferir | Antes |
|---|---|---|---|---|---|
| 1 | URL com foto | nome `teste`, url `https://euoryan.com/qrcode/?a=1` | QR 300 × 300, correção H, módulos `#1a1a1a` em fundo branco; histórico ganha item com o nome | baixar PNG e decodificar | `https://euoryan.com/qrcode/?a=1`, arquivo `teste.png` |
| 2 | URL sem esquema | url `exemplo.com` | campo vira `https://exemplo.com` e o QR codifica isso | ler o campo e decodificar | ok |
| 3 | URL vazia | url em branco | campo marcado com erro e foco nele, sem QR | olhar o campo | ok |
| 4 | Nome padrão | nome em branco | item do histórico chamado `QR Code <n>`, n = tamanho do histórico + 1 | ler o histórico | ok |
| 5 | Logo central | PNG até 500 KB | logo 60 × 60 no centro sobre quadro branco de 70 × 70; QR continua legível | gerar com logo e decodificar | ok |
| 6 | Logo inválida | arquivo que não é PNG ou maior que 500 KB | aviso e nada muda | escolher o arquivo | `alert` |
| 7 | Remover logo | botão Remover logo | volta a "Nenhum arquivo selecionado" | olhar o rótulo | ok |
| 8 | URL com título | título `EX01` (até 5), url `exemplo.com/item1` | QR com o título em maiúsculas numa caixa branca de borda preta no centro, na cor escolhida (padrão `#003366`); histórico com o nome do título | baixar PNG e decodificar | `https://exemplo.com/item1`, arquivo `EX01.png` |
| 9 | Contador do título | digitar no título | `n/5 caracteres` | ler o contador | ok |
| 10 | Título ou url faltando | um dos campos vazio | aviso, sem QR | tentar gerar | `alert` |
| 11 | Wi-Fi WPA | rede `MinhaRede`, senha `senha123`, WPA | QR com `WIFI:T:WPA;S:MinhaRede;P:senha123;;`, título no centro (padrão `WIFI` se vazio) | decodificar | igual |
| 12 | Wi-Fi sem senha | segurança Sem senha | `WIFI:T:nopass;S:MinhaRede;;;` | decodificar | igual |
| 13 | Wi-Fi WEP | segurança WEP | `WIFI:T:WEP;S:<rede>;P:<senha>;;` | decodificar | ok |
| 14 | Wi-Fi com logo | centro = logo, PNG | logo no centro como na linha 5 | decodificar | ok |
| 15 | Wi-Fi sem rede ou sem senha | rede vazia, ou senha vazia com WPA/WEP | aviso, sem QR | tentar gerar | `alert` |
| 16 | Baixar PNG | botão Baixar com PNG | arquivo `<nome>.png` 300 × 300; nome = campo nome, título ou rede | baixar | ok |
| 17 | Baixar SVG | formato SVG | `<nome>.svg` com o PNG embutido em `<image>` 300 × 300 | abrir o arquivo | 6,4 KB |
| 18 | Confirmação de download | clicar em Baixar | rótulo vira "Baixado!" por 2 s | olhar o botão | ok |
| 19 | Ampliar QR | clicar no QR do resultado ou do histórico | sobreposição com o QR grande; fecha no X ou fora | clicar | ok |
| 20 | Modelo de planilha | Baixar modelo | `template_qrcode.xlsx`, aba `QR Codes`, colunas `title`, `url`, `addTitle`, 3 linhas EX01 a EX03 | abrir o arquivo | 16 KB |
| 21 | Importar planilha | o modelo acima | prévia com 3 linhas (título, url, com ou sem título); descarta linha sem title/url, título com mais de 5 ou url inválida | ler a prévia | 3 linhas |
| 22 | Planilha sem linha válida | planilha vazia ou inválida | mensagem com as três regras | ler a prévia | ok |
| 23 | Zip em massa | botão Baixar todos | `qrcodes.zip` com `<título>.png` (caracteres fora de `[a-z0-9]` viram `_`); título no centro só quando `addTitle` é `true`, `'true'` ou `1` | descompactar e decodificar | 3 PNG 300 × 300, decodificam `https://exemplo.com/item1..3` |
| 24 | Histórico | gerar QR | item no topo, até 20 itens, com miniatura, nome, url, formato e Baixar | ler a lista | ok |
| 25 | Editar nome | lápis ou clique no nome | diálogo, Enter ou Salvar grava, Esc ou Cancelar fecha | editar | ok |
| 26 | Excluir item | lixeira | confirmação e remoção | excluir | `confirm` |
| 27 | Limpar tudo | Limpar tudo | confirmação e lista vazia com "Nenhum QR Code gerado ainda" | limpar | `confirm` |
| 28 | Modo privado | botão olho | miniaturas e urls do histórico viram `***`; ampliar desativado | alternar | ok |
| 29 | Descarregar | botão de reset | confirmação, apaga `qrcode_history` e `qrcode_autosave` e recarrega | clicar | ok |
| 30 | Enter gera | Enter na url (abas 1 e 2) | gera o QR | apertar Enter | ok |
| 31 | Rascunho | digitar e recarregar | campos, aba atual e cor voltam do `qrcode_autosave` | recarregar | ok |
| 32 | Tema | Sistema, Claro, Escuro | grava `theme_preference` e aplica `data-theme` no `<html>` sem flash | trocar e recarregar | ok |
| 33 | Abas no celular | 390 px | abas continuam acessíveis (antes: select) | olhar em 390 px | select |
| 34 | Rodapé | rodapé | Política, Termos e Contato em `euoryan.com` e crédito | ler os links | ok |

## Dados locais (não pode mudar)

| Chave | Formato |
|---|---|
| `theme_preference` | `system`, `light` ou `dark` |
| `qrcode_history` | lista JSON de `{ id, name, url, qrcodeData (data URL PNG), createdAt (ISO) }`, mais novo primeiro, até 20 |
| `qrcode_autosave` | `{ currentTab, urlPhoto: { name, url, hasLogo }, urlTitle: { title, url, titleColor }, wifi: { ssid, password, security, customType, wifiTitle, wifiTitleColor, hasWifiLogo } }`; `currentTab` em `url-photo`, `url-title`, `bulk` ou `wifi` |

## Medidas de antes (1280 px, após gerar os QR de teste)

- Hosts pedidos: `euoryan.com`, `fonts.googleapis.com`, `cdn.jsdelivr.net`, `cdnjs.cloudflare.com`, `static.cloudflareinsights.com`.
- Peso transferido: cerca de 300 KB.
- Console: 5 erros 404 de recurso.
- Bibliotecas: qrcodejs (sem versão), xlsx 0.18.5, jszip 3.10.1, html2canvas 1.4.1.

## Conferência da versão refeita (prévia local, 2026-12-07)

Prévia `python3 -m http.server 3328` na raiz, Chrome headless, script de teste fora do repositório. QR decodificados com jsQR.

| # | Resultado | Observação |
|---|---|---|
| 1 | ok | decodifica `https://euoryan.com/qrcode/?a=1`, `teste.png` 300 × 300 |
| 2 | ok | campo vira `https://exemplo.com` |
| 3 | ok | erro "Informe o link." no campo, com foco; antes só borda vermelha |
| 4 | ok | `QR Code 1` |
| 5 | ok | logo PNG no centro, QR legível |
| 6 | ok | erro abaixo do campo em vez de `alert` |
| 7 | ok | |
| 8 | ok | decodifica `https://exemplo.com/item1`, `EX01.png`; caixa do título agora desenhada no canvas com as mesmas medidas (o html2canvas 1.4.1 não lê as cores oklch do tema); sai sempre em 300 × 300, sem depender da densidade da tela |
| 9 | ok | `4/5 caracteres` |
| 10 | ok | erro em cada campo em vez de `alert` |
| 11 | ok | `WIFI:T:WPA;S:MinhaRede;P:senha123;;` |
| 12 | ok | `WIFI:T:nopass;S:MinhaRede;;;` |
| 13 | ok | `WIFI:T:WEP;S:MinhaRede;P:senha123;;` |
| 14 | ok | logo no centro, legível |
| 15 | ok | erro no campo em vez de `alert` |
| 16 | ok | nome do arquivo = nome usado na geração (antes, com nome vazio, o download saía com o número seguinte ao do histórico) |
| 17 | ok | mesmo SVG com o PNG embutido |
| 18 | ok | "Baixado" por 2 s e aviso. Na v2 há dois botões, Baixar PNG e SVG, sem seletor de formato |
| 19 | ok | diálogo nativo; fecha com Esc, Fechar ou clique fora |
| 20 | ok | `template_qrcode.xlsx`, 16 306 bytes, igual ao de antes |
| 21 | ok | 3 linhas, com contagem de válidas e ignoradas |
| 22 | ok | mesmas três regras |
| 23 | ok | `qrcodes.zip` com EX01 a EX03, decodificam `https://exemplo.com/item1..3` |
| 24 | ok | lista com miniatura, nome, link e botões PNG e SVG diretos (antes: seletor e Baixar) |
| 25 | ok | edição no próprio item (Enter ou sair do campo salva, Esc cancela) em vez de modal |
| 26 | ok | sem confirmação: some na hora e o aviso oferece Desfazer por 6 s (Limpar e Apagar dados salvos continuam pedindo confirmação) |
| 27 | ok | vazio do histórico: "Nada salvo ainda. Ao baixar, o QR Code fica aqui." |
| 28 | ok | miniaturas viram ícone e o link vira "Conteúdo oculto" |
| 29 | ok | `qrcode_history` e `qrcode_autosave` apagados; `theme_preference` fica |
| 30 | ok | Enter gera (grava no histórico) em Link e Wi-Fi. Na v2 o QR aparece enquanto se digita; baixar também grava, sem duplicar se nada mudou |
| 31 | ok | campos, aba e contador voltam; a carga não sobrescreve mais o rascunho antes de restaurar |
| 32 | ok | `theme_preference` = `dark` e `data-theme="dark"` após recarregar |
| 33 | ok | tipos Link, Wi-Fi e Planilha cabem em 390 px, com setas, Home e End; Com logo e Com título viraram "No centro do QR" dentro de Link, gravando a mesma `currentTab` |
| 34 | ok | Privacidade, Termos, Contato, código no GitHub e ano, no rodapé na grade do rodapé institucional do Pegasus |

- Dados locais: histórico gravado pela versão no ar (2 itens, Wi-Fi e link) aparece na versão nova; com `theme_preference = light` e sistema escuro a página abre clara; rascunho na aba Wi-Fi volta na aba Wi-Fi.
- Layout medido por `tools/medir-layout.mjs` (M1 a M8 da ESPEC): 1280, 768 e 390 px, claro e escuro, Link nos três centros, Wi-Fi nos dois e Planilha, sem rolagem horizontal. Controles de 32 px; ações do histórico de 28 (32 no toque).
- v2: texto sem ponto ou com espaço ("isso nao e link") não vira mais `https://isso nao e link`; o campo mostra erro. Link com ponto e sem esquema continua ganhando `https://`.
- Botões medidos por `tools/comparar-botoes.mjs` contra o Button do Pegasus: 5 variantes, 6 tamanhos e 5 estados, em claro e escuro. Planilha carregada pode ser removida (`#removerPlanilha`), voltando a aba ao estado inicial.
- Hosts pedidos: só o da própria página. Console sem erro nem aviso. Carga inicial: cerca de 206 KB sem compressão (soma dos corpos na abertura) (fontes Geist 140 KB); o xlsx e o jszip só baixam na aba Em massa.

## Conferência da v2 (ESPEC-ferramentas-v2, 2026-12-08)

- Grade da ESPEC 2.1: casca de 1152 px; gerador (696: 424 de campos + 272 da prévia) e Histórico (368) lado a lado a partir de 1024; histórico em rolagem de 26rem, contador em selo, vazio no Empty ("Nada salvo ainda"), nome e link em duas linhas; tooltips do molde no lugar de `title`.
- `tools/paridade.mjs` (novo, no repositório; o teste antigo ficava fora dele): 34/34 com os QR decodificados por jsQR (PNG, SVG e zip), mais histórico gravado pela versão no ar. Uso: `PLAYWRIGHT=<playwright-core/index.mjs> MODULOS=<node_modules com jsqr, pngjs e jszip> node tools/paridade.mjs`.
- Item 3: a mensagem de link inválido ficou "Isso não parece um link. Ex.: exemplo.com" (uma linha em 390 px).
- `tools/medir-layout.mjs` passou às medidas M1–M7 da ESPEC v2, mais pé, família, ritmo, foco, setas, excluir/Desfazer, tooltip, vazio, sem salto e fluidez: tudo ok em 1280, 768 e 390, claro e escuro; console limpo, só host local.

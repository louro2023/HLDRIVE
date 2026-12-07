# Galeria da interface HLDRIVE

## Google Drive autenticado e instalação de PKG — 1.2.0-dev.1

Prévia simulada, sem conexão com Google ou PS5 e sem baixar ou instalar arquivos reais. As telas do HLDRIVE são capturas da interface do projeto executada no Chrome com APIs locais; a abertura do Google é uma ilustração em HTML, identificada na própria imagem. Os nomes e a conta apresentados são fictícios. A autorização OAuth e a instalação reais ainda dependem de validação no console.

| Etapa | Imagem |
| --- | --- |
| Interface e conta conectada simulada | [Abrir imagem](images/drive-account-v1.2.0/01-interface.png) |
| Abertura do Google — ilustração | [Abrir imagem](images/drive-account-v1.2.0/02-google-opening.png) |
| Navegação nas pastas privadas — simulada | [Abrir imagem](images/drive-account-v1.2.0/03-private-folders.png) |
| Download concluído — simulado | [Abrir imagem](images/drive-account-v1.2.0/04-download-completed.png) |
| Confirmação de instalação — simulada | [Abrir imagem](images/drive-account-v1.2.0/05-install-confirmation.png) |
| Instalação em andamento — simulada | [Abrir imagem](images/drive-account-v1.2.0/06-install-progress.png) |
| Instalação concluída — simulada | [Abrir imagem](images/drive-account-v1.2.0/07-install-completed.png) |

As sete imagens estão incorporadas no [README público](../README.md#veja-antes-de-instalar--google-drive-e-pkg). Para reproduzi-las, compile o frontend com `npm run build` em `source/frontend` e execute `node tools/ui-test/readme-gallery.cjs` na raiz. O script inicia seu próprio servidor, bloqueia tráfego externo e gera PNGs com marca de simulação em `docs/images/drive-account-v1.2.0`, além de um `manifest.json` com a identificação dos arquivos. A chamada de instalação é respondida pelo próprio teste; não chega a um console.

## Idiomas — v1.0.2

Novas capturas com dados simulados, sem execução no PS5. A bandeira no topo permite mudar o idioma; a escolha fica salva no navegador.

### English (US)

![Interface em inglês dos Estados Unidos](images/language-en-US.png)

### Español (Argentina)

![Interface em espanhol da Argentina](images/language-es-AR.png)

### Seletor com bandeiras em tela pequena

<img src="images/language-picker-mobile.png" width="390" alt="Seletor com bandeiras do Brasil, Estados Unidos e Argentina">

## Capturas anteriores

Capturas da interface real do projeto executada no Chrome, com APIs, arquivos, conexão e controle simulados. Não são capturas do PS5 e não comprovam downloads no console. Nenhum arquivo do Google Drive foi baixado para gerar estas imagens.

A logo criada para HLDRIVE aparece no menu lateral; a arte hero identifica o banner. A capa aparece ao encerrar. Esses recursos fazem parte do ELF 1.0.1, sem necessidade de arquivos de imagem separados. Veja o [mapa das artes](../assets/branding/README.md).

## Pasta pública do Drive

![Listagem simulada com logo e banner](images/interface.png)

## Escolha da pasta de destino

O diálogo permite escolher onde salvar antes de iniciar a cópia. O diretório `/data` exibido aqui é simulado.

![Escolha do destino](images/destino.png)

## Transferência em andamento

Progresso e dados de arquivo fictícios para demonstrar a interface.

![Transferência simulada](images/transferencia.png)

## Arquivos do PS5

![Gerenciador local com resposta simulada](images/arquivos-ps5.png)

## Confirmação de exclusão

![Confirmação antes da remoção](images/confirmacao-exclusao.png)

## Encerramento

![Tela de encerramento com capa HLDRIVE](images/encerrado.png)

## Acesso em tela pequena

<img src="images/mobile.png" width="390" alt="Interface HLDRIVE em viewport de celular, com dados simulados">

## Reproduzir as capturas

Após compilar o frontend, sirva `source/frontend/dist` em `127.0.0.1:4173` e execute `node tools/ui-test/smoke.cjs`. A listagem principal é gerada por `node tools/ui-test/drive-connect.cjs`, que inicia seu próprio servidor. As imagens resultantes ficam em `build`. Consulte [TESTING.md](TESTING.md).

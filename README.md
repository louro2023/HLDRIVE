<p align="center"><img src="source/launcher/icon0.png" width="160" alt="HLDRIVE"></p>

# HLDRIVE

Gerenciador de arquivos homebrew para PS5, com navegação no Google Drive e download direto para o console. Interface, imagens e recursos estão incorporados em um único arquivo `HLDRIVE.elf`.

> **Pré-release 1.1.5-rc.1**: [ELF](https://github.com/louro2023/HLDRIVE/releases/download/v1.1.5-rc.1/HLDRIVE.1.1.5-rc.1.elf) · [SHA-256](https://github.com/louro2023/HLDRIVE/releases/download/v1.1.5-rc.1/HLDRIVE.1.1.5-rc.1.elf.sha256) · [Notas de validação](docs/releases/v1.1.5-rc.1.md). Inclui recuperação de segmentos, adaptação a HTTP 429/503 e abertura do navegador no PS5. Desempenho e compatibilidade no console ainda precisam de teste.

**Downloads:** [ELF 1.0.2](https://github.com/louro2023/HLDRIVE/releases/download/v1.0.2/HLDRIVE.elf) · [SHA-256](https://github.com/louro2023/HLDRIVE/releases/download/v1.0.2/HLDRIVE.elf.sha256) · [Release](https://github.com/louro2023/HLDRIVE/releases/tag/v1.0.2)

Veja a [galeria de telas](docs/GALLERY.md), [histórico de alterações](CHANGELOG.md) e [instruções de compilação](docs/BUILD.md).

**Miniatura no Payload Manager:** adicione a [fonte HLDRIVE](https://raw.githubusercontent.com/louro2023/HLDRIVE/main/repository/payloads.json) em **Settings → Manage Sources → Add Source**. Depois procure HLDRIVE em **Get Payloads**. [Instruções e funcionamento do ícone](repository/README.md).

**Prévia de desenvolvimento 1.2.0-dev.1:** [ELF de teste](https://github.com/louro2023/HLDRIVE/releases/download/v1.2.0-dev.1/HLDRIVE.1.2.0-dev.1.elf) · [SHA-256](https://github.com/louro2023/HLDRIVE/releases/download/v1.2.0-dev.1/HLDRIVE.1.2.0-dev.1.elf.sha256) · [Notas e limites](https://github.com/louro2023/HLDRIVE/releases/tag/v1.2.0-dev.1). Conexão OAuth com pastas privadas e instalação de PKGs baixados, ainda pendentes de validação no PS5. Veja [configuração da conta e roteiro de teste](docs/GOOGLE-DRIVE-ACCOUNT.md). As releases anteriores não incluem esse novo fluxo.

## Veja antes de instalar — Google Drive e PKG

**Todas as imagens abaixo são demonstrações simuladas da versão 1.2.0-dev.1.** A interface do HLDRIVE foi executada no Chrome com respostas locais e arquivos fictícios. Nenhum download ou instalação real foi realizado para produzir as capturas; elas não comprovam funcionamento no PS5. Cada imagem contém essa identificação.

### Interface e conexão da conta

O painel permite configurar o cliente OAuth, conectar a conta pelo navegador do PS5 e abrir **Minhas pastas**. As credenciais são configuradas pelo usuário; veja o [passo a passo](docs/GOOGLE-DRIVE-ACCOUNT.md).

![Interface real do HLDRIVE com conta conectada simulada e marca de demonstração](docs/images/drive-account-v1.2.0/01-interface.png)

### Como o Google é aberto

**Ilustração do fluxo, não uma captura do Google nem do navegador do PS5.** O botão **Conectar conta no PS5** solicita o domínio oficial no console. Após a autorização, o retorno local abre novamente o HLDRIVE. A aparência real é controlada pelo Google, que pode recusar OAuth nesse navegador mesmo quando o login comum funciona.

![Ilustração identificada da abertura do domínio Google e do retorno ao HLDRIVE, com conta fictícia](docs/images/drive-account-v1.2.0/02-google-opening.png)

### Pastas privadas e download concluído

| Navegação pelas pastas — simulada | Download concluído — simulado |
| --- | --- |
| ![Listagem simulada de pastas privadas e arquivos de demonstração](docs/images/drive-account-v1.2.0/03-private-folders.png) | ![PKG fictício com download concluído e ação Instalar PKG](docs/images/drive-account-v1.2.0/04-download-completed.png) |

O PKG é baixado para o destino escolhido no console. A ação **Instalar PKG** é oferecida após um download individual concluído nesta execução. Arquivos, caminhos e estados exibidos nas imagens são fictícios.

### Ambiente de instalação do PKG

| Confirmação antes de instalar — simulada | Acompanhamento da instalação — simulado |
| --- | --- |
| ![Diálogo real do HLDRIVE confirmando a instalação de um PKG fictício](docs/images/drive-account-v1.2.0/05-install-confirmation.png) | ![Progresso simulado de instalação no painel do HLDRIVE](docs/images/drive-account-v1.2.0/06-install-progress.png) |

A instalação depende da confirmação do usuário e da compatibilidade do pacote, firmware e ambiente homebrew. O arquivo baixado é preservado. Na execução real, somente a resposta de conclusão do instalador do PS5 permite mostrar o resultado abaixo; aqui essa resposta foi simulada para apresentar a tela.

![Estado de instalação concluída com resposta simulada, sem instalação real no PS5](docs/images/drive-account-v1.2.0/07-install-completed.png)

[Ver a galeria e como reproduzir as capturas](docs/GALLERY.md) · [Configurar Google Drive e testar no console](docs/GOOGLE-DRIVE-ACCOUNT.md)

## Funcionalidades

Melhorias baseadas no PS5 Download Manager 1.2.0: pop-up no dispositivo em uso, abertura nativa do navegador no PS5 e recuperação de downloads paralelos. O login comum no navegador não conecta a conta ao payload; na compilação 1.2.0-dev.1, use **Conta Google Drive → Conectar conta no PS5** com cliente OAuth próprio. Veja a [comparação técnica](docs/DOWNLOAD-MANAGER-ANALYSIS.md).

- Selecionar Português (Brasil), English (US) ou Español (Argentina) pelo botão de bandeira no topo da interface.

- Abrir links públicos do Drive e navegar por subpastas.
- Na compilação 1.2.0-dev.1, conectar uma conta Google via OAuth, listar pastas privadas e baixar diretamente pela API do Drive.
- Instalar um PKG individual baixado nesta execução, com confirmação e acompanhamento do resultado informado pelo PS5 (compatibilidade no console ainda pendente).
- Salvar links de pastas com um nome opcional, reabrir pela lista e excluir links salvos. A lista fica armazenada no navegador utilizado; limpar os dados do site remove os links.
- Selecionar arquivos e pastas e escolher o destino no PS5.
- Acelerar arquivos grandes com até 48 conexões simultâneas por arquivo (limite experimental para testes), segmentos de 8 MiB e gravações agrupadas quando o Drive oferecer intervalos e um identificador forte; os arquivos escolhidos são baixados em fila. O painel mostra velocidade em Mbps/MiB/s, média, conexões ativas e motivo de usar conexão única.
- Baixar itens selecionados ou copiar e colar arquivos no console.
- Preservar pastas, acompanhar progresso e cancelar transferências.
- Navegar, copiar, mover, renomear e excluir arquivos locais.
- Abrir a interface no navegador e registrar um atalho na aba Mídia.
- Encerrar ou remover os arquivos e configurações próprios do HLDRIVE.
- Exibir QR codes discretos para inscrição no [canal do criador](https://www.youtube.com/@henriquelouro7848) e apoio financeiro.

O console acessa o Drive e realiza os downloads. Links públicos exigem compartilhamento como “Qualquer pessoa com o link”. O novo modo autenticado exige configurar um cliente OAuth no Google Cloud; somente fazer login no site do Drive não conecta o payload.

## Links salvos

**Teste local de login Google (1.1.4-rc.1):** na aba Google Drive, expanda **Testar login Google no PS5** para abrir a página oficial pelo console. Esse teste verifica o navegador; ainda não conecta a conta ao HLDRIVE nem habilita uploads. [Instruções e limites do teste](docs/GOOGLE-LOGIN-TEST.md).

Cole o endereço público da pasta, informe um nome opcional e clique em **Salvar link**. Na lista **Links salvos**, use **Abrir pasta** para acessar novamente ou **Excluir** para remover somente o favorito. Excluir um link não remove arquivos do Drive nem downloads do console.

Os links ficam neste navegador e endereço de acesso. Outro dispositivo, navegador ou endereço/IP terá sua própria lista; limpar os dados do site remove os favoritos. A lista impede duplicar a mesma pasta mesmo quando o link usa parâmetros de compartilhamento diferentes.

![Links salvos na interface, com dados de exemplo](docs/images/saved-links-desktop.png)

## Idioma da interface

Clique na **bandeira no canto superior direito** e selecione Português (Brasil), English (US) ou Español (Argentina). O seletor reaproveita o estilo do Prospero Manager e usa bandeiras SVG incorporadas ao ELF, sem depender de emojis ou imagens externas.

A mudança é imediata e preserva a seleção de arquivos. A preferência fica salva no navegador/dispositivo usado para acessar o HLDRIVE; outro navegador pode ter uma escolha diferente. O padrão é Português (Brasil).

Menus, tela do Drive, transferências, gerenciador de arquivos e diálogos acompanham o idioma. Avisos conhecidos do Google Drive, como cota de downloads, permissão e arquivo indisponível, também acompanham a seleção, inclusive em transferências que já falharam. Avisos não reconhecidos do Google recebem uma mensagem genérica traduzida; o texto original permanece no log. Nomes de arquivos, caminhos e mensagens técnicas retornadas pelo backend são preservados; alguns diagnósticos podem continuar em português. [Veja as telas simuladas](docs/GALLERY.md).

## Requisitos e primeiro uso

- PS5 com ambiente homebrew ativo e um método compatível para iniciar arquivos ELF.
- Internet e espaço disponível no destino.

1. Baixe o arquivo `.elf` nos anexos da release e inicie-o pelo ambiente homebrew configurado no console. Use o arquivo correspondente à versão que deseja testar.
2. O payload tenta abrir `http://127.0.0.1:8081/?console=1`. Se necessário, acesse `http://IP_DO_PS5:8081` na rede local.
3. Na aba Google Drive, informe um link público ou, na compilação 1.2.0-dev.1, configure a conta seguindo o [guia OAuth](docs/GOOGLE-DRIVE-ACCOUNT.md). O PS5 busca e baixa os arquivos por conta própria.

O atalho na aba Mídia abre a interface enquanto o processo estiver ativo; ele não inicia o ELF após reiniciar o console. Veja [compatibilidade](docs/COMPATIBILITY.md) e [validação](docs/TESTING.md).

## Downloads e exclusão

Os downloads são gravados no destino escolhido. Interrupções abruptas podem deixar arquivos temporários `.part`. A fila de transferências não é retomada após reiniciar o processo.

**Excluir HLDRIVE** remove o atalho, a cópia `HLDRIVE.elf` da pasta configurada e `/data/HLDRIVE`. Arquivos armazenados fora da pasta própria do HLDRIVE não são removidos.

## Limitações e segurança

- O acesso público depende do HTML do Google; o modo autenticado usa a API oficial. Ambos dependem de `/system/common/cert/CA_LIST.cer`; a validação de certificados TLS permanece habilitada.
- Pastas muito grandes, documentos nativos, atalhos, cotas ou exigência de login podem limitar downloads.
- A interface local não possui autenticação. Use em rede confiável e não exponha a porta 8081 à internet.
- Compatibilidade varia por firmware e ambiente homebrew. O teste relatado pelo usuário confirma o desempenho em seu console, mas não certifica outras configurações ou velocidades.

## Licença

Código sob [GNU GPL v3](LICENSE). Componentes incluídos mantêm seus avisos e condições próprios; veja [avisos de terceiros](THIRD_PARTY_NOTICES.md). O código-fonte acompanha a distribuição do ELF.

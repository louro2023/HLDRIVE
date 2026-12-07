<p align="center"><img src="source/launcher/icon0.png" width="160" alt="HLDRIVE"></p>

# HLDRIVE 2.0

Gerenciador de arquivos homebrew para PS5 com Google Drive, download direto para o console e instalação de PKGs baixados. A interface web, as imagens e os recursos estão incorporados em um único ELF.

> **Pré-release 2.0.0 — versão experimental.** O login comum no Google foi relatado como funcional no console do usuário. A autorização OAuth do HLDRIVE, o download privado e a instalação real ainda precisam de validação no PS5. As imagens desta página são simulações identificadas.

## Baixar a versão 2.0

| Arquivo | Link |
| --- | --- |
| Payload para carregar no PS5 | [HLDRIVE.2.0.0.elf](https://github.com/louro2023/HLDRIVE/releases/download/v2.0.0/HLDRIVE.2.0.0.elf) |
| Verificação de integridade | [HLDRIVE.2.0.0.elf.sha256](https://github.com/louro2023/HLDRIVE/releases/download/v2.0.0/HLDRIVE.2.0.0.elf.sha256) |
| Notas da pré-release | [v2.0.0](https://github.com/louro2023/HLDRIVE/releases/tag/v2.0.0) |

A 2.0.0 reúne o fluxo autenticado de desenvolvimento apresentado na 1.2.0-dev.1, atualiza a identificação da versão e o atalho de Mídia, e organiza a documentação e as capturas. A numeração 2.0 não representa uma nova confirmação de compatibilidade no console.

[Releases anteriores](https://github.com/louro2023/HLDRIVE/releases) · [Histórico](CHANGELOG.md) · [Compilar o projeto](docs/BUILD.md) · [Compatibilidade](docs/COMPATIBILITY.md)

## O que o HLDRIVE oferece

- Abrir pastas públicas do Google Drive e navegar por subpastas.
- Conectar uma conta por OAuth, listar suas pastas e baixar arquivos privados pela API do Drive.
- Escolher o destino em `/data` ou armazenamento externo, acompanhar a fila e cancelar downloads.
- Preservar a estrutura de pastas e escolher como tratar arquivos existentes.
- Instalar um PKG individual baixado nesta execução, com confirmação e acompanhamento do resultado informado pelo PS5.
- Navegar, copiar, mover, renomear e excluir arquivos locais.
- Salvar links públicos favoritos no navegador e selecionar Português (Brasil), English (US) ou Español (Argentina).
- Abrir a interface no navegador do PS5 e registrar um atalho na aba Mídia.

Links públicos elegíveis podem usar até 48 conexões simultâneas por arquivo, com segmentos de 8 MiB, recuperação de segmentos e adaptação a HTTP 429/503. Esse limite é experimental e não garante velocidade. **Downloads autenticados usam uma conexão** nesta versão.

## Requisitos e primeiro uso

- PS5 com ambiente homebrew ativo e carregador de ELF compatível.
- Internet, espaço livre e acesso à mesma rede local para usar outro dispositivo.
- Para arquivos privados: projeto Google Cloud com a API Google Drive ativada e cliente OAuth próprio.

1. Baixe `HLDRIVE.2.0.0.elf`, confira o SHA-256 e carregue o ELF no console.
2. O payload tenta abrir `http://127.0.0.1:8081/?console=1` no PS5. No computador ou celular, acesse `http://IP_DO_PS5:8081`.
3. Para uma pasta pública, cole um link compartilhado como **Qualquer pessoa com o link** e escolha **Abrir pasta**.
4. Para a conta privada, configure o acesso em **Conta Google Drive**, conforme a seção abaixo.
5. Escolha os arquivos, selecione o destino e inicie o download. Após um PKG individual concluir, use **Instalar PKG** se desejar instalá-lo.

O atalho na aba Mídia abre a interface enquanto o payload estiver ativo. Após reiniciar o console, carregue o ELF novamente; o atalho não inicia o processo sozinho.

## Conectar o Google Drive

**Fazer login no site do Google não conecta a conta ao payload.** Use **Conta Google Drive → Configurar acesso ao Google Drive** e depois **Conectar conta no PS5**.

1. Crie um projeto no Google Cloud, ative a API Google Drive e configure a tela de consentimento. Em modo de teste, inclua seu e-mail entre os usuários de teste.
2. Crie um cliente OAuth do tipo **App para computador / Desktop app** e informe o ID e o segredo na interface local do HLDRIVE.
3. Clique em **Conectar conta no PS5**. A autorização abre no navegador do console, inclusive quando a interface está sendo usada pelo computador ou celular.
4. Autorize a leitura e o download. O retorno local abre novamente o HLDRIVE; use **Minhas pastas** para navegar.

O acesso solicitado é somente leitura do Drive. O payload não coleta sua senha Google; as credenciais do cliente e o token de renovação ficam no PS5. **Desconectar conta** limpa o acesso local; a revogação no Google é feita nas conexões da sua Conta Google.

O Google pode recusar OAuth no navegador do PS5 mesmo quando o login comum funciona. Não há contorno desse bloqueio. O fluxo, os cuidados com as credenciais e as limitações estão no [guia de configuração e teste](docs/GOOGLE-DRIVE-ACCOUNT.md). O botão **Testar login Google no PS5** continua sendo apenas um diagnóstico do site, descrito [aqui](docs/GOOGLE-LOGIN-TEST.md).

## Baixar e instalar um PKG

1. Abra uma pasta pública ou navegue em **Minhas pastas**.
2. Selecione **Baixar**, escolha o destino e aguarde **Concluído** na fila.
3. Em um download individual de `.pkg`, selecione **Instalar PKG** e confirme o caminho.
4. Mantenha o payload ativo e acompanhe a resposta do sistema.

O HLDRIVE verifica o cabeçalho, a identidade do arquivo e uma estimativa mínima de espaço interno antes de enviar o pacote. O arquivo baixado é preservado. A compatibilidade depende do pacote, firmware e ambiente homebrew.

Se o PS5 aceitar o pacote e deixar de informar o resultado, a interface mostra que a conclusão não foi confirmada e continua consultando. Enquanto o instalador puder estar usando o arquivo, alterações locais e encerramento pelo HLDRIVE ficam bloqueados.

A instalação pela fila está disponível para PKGs individuais concluídos nesta execução. Downloads de pastas, arquivos ignorados por **Pular** e filas de execuções anteriores não oferecem essa ação. A fila não é persistida ao reiniciar o payload.

## Veja antes de instalar — Google Drive e PKG

**As sete imagens abaixo são demonstrações simuladas da versão 2.0.0.** O HLDRIVE foi executado no Chrome com APIs locais e arquivos fictícios. Nenhum download ou instalação real foi realizado para produzi-las. A abertura do Google é uma ilustração, não uma captura do Google ou do navegador do PS5. Cada imagem contém uma marca de simulação.

### Interface e conexão da conta

![Interface do HLDRIVE 2.0 com conta conectada simulada](docs/images/drive-account-v2.0.0/01-interface.png)

### Abertura do Google — ilustração

O botão solicita o domínio oficial no navegador do console. A aparência real da tela e a aceitação da autorização são controladas pelo Google.

![Ilustração identificada da abertura do Google e retorno ao HLDRIVE](docs/images/drive-account-v2.0.0/02-google-opening.png)

### Pastas privadas e download concluído

| Navegação simulada | Download concluído simulado |
| --- | --- |
| ![Pastas privadas e arquivos fictícios no HLDRIVE 2.0](docs/images/drive-account-v2.0.0/03-private-folders.png) | ![Download de PKG fictício concluído, com ação Instalar PKG](docs/images/drive-account-v2.0.0/04-download-completed.png) |

### Ambiente de instalação

| Confirmação simulada | Progresso simulado |
| --- | --- |
| ![Confirmação de instalação de um PKG fictício](docs/images/drive-account-v2.0.0/05-install-confirmation.png) | ![Progresso simulado da instalação no HLDRIVE 2.0](docs/images/drive-account-v2.0.0/06-install-progress.png) |

Na execução real, somente a resposta de conclusão do instalador permite mostrar o resultado abaixo. Nesta imagem, essa resposta foi simulada para apresentar a interface.

![Instalação concluída com resposta simulada, sem instalação real no PS5](docs/images/drive-account-v2.0.0/07-install-completed.png)

[Galeria e reprodução das capturas](docs/GALLERY.md) · [Roteiro de teste no console](docs/GOOGLE-DRIVE-ACCOUNT.md)

## Arquivos, favoritos e idiomas

Os downloads ficam no destino escolhido. Interrupções abruptas podem deixar temporários `.part`; a fila é perdida ao reiniciar o processo. Downloads autenticados interrompidos recomeçam do início. **Pular** preserva arquivos existentes sem comparar seu conteúdo; **Manter ambos** cria outro nome.

Para salvar uma pasta pública, informe o link, um nome opcional e escolha **Salvar link**. Os favoritos ficam no navegador e endereço utilizados. Outro dispositivo ou IP terá sua própria lista; limpar os dados do site remove os favoritos. Excluir um favorito não remove arquivos do Drive ou do console.

A bandeira no canto superior direito muda o idioma imediatamente. A preferência fica salva no navegador. Avisos conhecidos do Drive são traduzidos; nomes, caminhos e alguns diagnósticos técnicos são preservados.

## Gerenciar o HLDRIVE

- **Adicionar ícone na Mídia:** registra ou atualiza o atalho da interface.
- **Encerrar HLDRIVE:** encerra o payload e preserva os arquivos.
- **Excluir HLDRIVE:** remove o atalho, a cópia própria do ELF e `/data/HLDRIVE`. Downloads fora dessa pasta são preservados.

A remoção da pasta própria também remove a configuração Google salva nela. As ações de encerramento e remoção são bloqueadas quando há trabalho ativo.

Para usar a fonte no Payload Manager, veja as [instruções do repositório de payloads](repository/README.md). A versão oferecida pela fonte pode diferir desta pré-release; para testar a 2.0.0, use o ELF indicado no topo.

## Limitações, segurança e validação

- Use a interface somente em rede confiável. O servidor HTTP local não possui autenticação; não exponha a porta 8081 à internet.
- O HTTPS do Drive valida certificados com `/system/common/cert/CA_LIST.cer`; data, hora e certificados do console precisam estar corretos.
- Credenciais e renovação OAuth ficam em `/data/HLDRIVE/google-account.json`, com permissão de arquivo `0600`. Ferramentas privilegiadas e o gerenciador de arquivos ainda podem acessá-lo.
- A listagem autenticada tem limite de 10.000 itens por pasta. Documentos nativos e atalhos do Google não são exportados ou resolvidos; não há seção separada para Drives compartilhados.
- Permissões, cotas, restrições do Google, espaço livre, firmware e formato do PKG podem impedir o fluxo. Uploads para o Drive e instalação automática em lote não estão implementados.
- Os testes locais verificam código, transporte HTTPS simulado e interface. Não certificam desempenho, autorização OAuth ou instalação no hardware.

O usuário confirmou a abertura da interface e o login comum no Google em seu console. O novo fluxo completo continua pendente de teste real. Consulte [validação](docs/TESTING.md), [compatibilidade](docs/COMPATIBILITY.md), [notas da 2.0.0](docs/releases/v2.0.0.md) e a [análise técnica](docs/DOWNLOAD-MANAGER-ANALYSIS.md).

## Licença e créditos

Código sob [GNU GPL v3](LICENSE), com base no ProsperoMgr. Bibliotecas e referências mantêm seus próprios avisos em [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). O código-fonte da pré-release acompanha a tag `v2.0.0` no GitHub. O projeto não é afiliado a Sony/PlayStation ou Google.

As opções de apoio estão disponíveis na interface. Inscreva-se no [canal do criador](https://www.youtube.com/@henriquelouro7848) para acompanhar o projeto.

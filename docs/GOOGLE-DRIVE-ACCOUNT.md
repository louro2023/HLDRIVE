# Conta Google Drive e instalação de PKG — 1.2.0-dev.1

Esta compilação de desenvolvimento adiciona autorização OAuth, navegação em pastas privadas e instalação de PKGs baixados. A compilação e os testes locais não comprovam que o Google autorizará o navegador do PS5 nem que o instalador aceitará o pacote no seu firmware. Ainda é necessário testar no console.

## Configurar a conta uma vez

1. No [Google Cloud](https://console.cloud.google.com/), crie ou selecione um projeto e ative a **Google Drive API**.
2. Em **Google Auth Platform**, configure a identificação e a tela de consentimento. Para um projeto externo em modo de teste, adicione seu e-mail em **Usuários de teste**. O acesso solicitado é `https://www.googleapis.com/auth/drive.readonly`: leitura e download, sem upload, edição ou exclusão de arquivos no Google.
3. Crie um cliente OAuth do tipo **App para computador / Desktop app**. O fluxo desta compilação usa código de autorização com PKCE e retorno `http://127.0.0.1:8081/api/drive/auth/callback` no próprio PS5. Não use um cliente Web, Android ou TV neste formulário. O Google documenta o retorno loopback para clientes Desktop; a aceitação deste ambiente PS5 ainda depende do teste real.
4. No HLDRIVE, abra **Conta Google Drive → Configurar acesso ao Google Drive**. Informe o **ID do cliente OAuth** e o **Segredo do cliente OAuth** e salve. Digite essas credenciais na interface local, sem enviá-las no chat.
5. Clique em **Conectar conta no PS5**. Mesmo que você esteja usando a interface no computador ou celular, a autorização abre **no navegador do console**. Fazer esse login no computador faria `127.0.0.1` apontar para o computador.
6. Entre na conta e autorize a leitura do Drive. O Google retorna ao HLDRIVE, que passa a mostrar **Conta conectada ao HLDRIVE** e abre **Meu Drive**. A autorização pendente expira em dez minutos. Se necessário, use **Minhas pastas** para abrir a raiz novamente.

O login antigo em **Testar login Google no PS5** verifica somente o site do Google; ele não substitui **Conectar conta no PS5**. Ter conseguido entrar no site não garante a aceitação da tela OAuth. Se aparecer `disallowed_useragent` ou outro bloqueio do navegador, anote o código: esta compilação não contorna as políticas do Google. Sem uma autorização aceita, os links públicos continuam sendo a opção disponível.

Projetos em modo de teste podem receber autorizações de renovação com validade limitada, normalmente sete dias para esse escopo; se a autorização expirar ou for revogada, conecte novamente. Para distribuir o aplicativo a outros usuários, as exigências de publicação/verificação do Google precisam ser avaliadas separadamente.

## Baixar um PKG e instalar

1. Em **Minhas pastas**, navegue até o PKG. Selecione **Baixar**, escolha uma pasta em `/data` ou armazenamento externo e inicie a transferência. Downloads e subpastas usam a autorização do payload; o arquivo não passa pelo computador ou celular.
2. Aguarde **Concluído** na fila. Downloads autenticados usam uma conexão, identificada na interface. O transporte paralelo anterior permanece disponível para links públicos elegíveis.
3. Em um download individual de arquivo `.pkg`, selecione **Instalar PKG** e confirme o caminho. A instalação só começa depois dessa confirmação e quando os downloads estiverem ociosos.
4. Aguarde o resultado do sistema. O arquivo é preservado tanto no sucesso quanto na falha. O HLDRIVE verifica o cabeçalho, a identidade do arquivo e uma estimativa mínima de espaço interno antes de enviá-lo ao instalador. Essas verificações não garantem a compatibilidade do conteúdo com o console.

Enquanto o instalador puder estar usando o PKG, alterações de arquivos e encerramento pelo HLDRIVE ficam bloqueados. Se o PS5 deixar de informar o estado, a interface mostra **resultado não confirmado** e continua consultando. Somente uma resposta `completed` do sistema é tratada como instalação concluída. Não confunda o estado `playable` com conclusão.

O botão de instalação está vinculado ao download individual concluído nesta execução. PKGs ignorados pela política **Pular**, downloads de pastas e filas de execuções anteriores não oferecem essa ação. A fila não é persistida após reiniciar o payload.

## Dados e limites

- O payload não coleta senha, cookie nem código de verificação da conta Google. O login ocorre no domínio oficial. A aplicação recebe o código OAuth e o troca por tokens com verificação de `state` e PKCE S256; respostas expiradas ou repetidas são recusadas.
- ID do cliente, segredo e token de renovação ficam em `/data/HLDRIVE/google-account.json`, com modo `0600` e substituição atômica. O token de acesso permanece na memória. Segredos e tokens não são retornados pelo endpoint de status nem registrados nos logs do cliente.
- **Desconectar conta** limpa os tokens locais e a autorização pendente. Para revogar também a permissão no Google, remova o HLDRIVE nas [conexões da Conta Google](https://myaccount.google.com/connections). O ID e o segredo do cliente permanecem configurados para uma próxima conexão.
- A interface HTTP local não tem autenticação. As permissões do arquivo não impedem o acesso por outras ferramentas privilegiadas ou pelo gerenciador de arquivos. Use somente em rede confiável, sem expor a porta 8081 à internet.
- A listagem inclui os arquivos binários e pastas diretamente acessíveis na árvore de Meu Drive, com paginação e limite de 10.000 itens por pasta. Documentos nativos e atalhos do Google não são exportados/resolvidos. Pastas compartilhadas não adicionadas à árvore de Meu Drive não são enumeradas em uma seção separada.
- Downloads autenticados verificam o tamanho informado pela API antes de concluir. Falhas, cancelamentos, respostas HTML/JSON de erro e redirecionamentos fora dos hosts Google permitidos não são promovidos a arquivos concluídos. Tokens não são encaminhados aos hosts de conteúdo redirecionados.
- Cotas, restrições de download, espaço livre, formatos de pacote, firmware e ambiente homebrew continuam podendo impedir o fluxo. Não há retomada de downloads autenticados nem instalação automática em lote nesta versão.

## Validação local

Execute `bash tools/test-offline.sh` no WSL com as dependências de desenvolvimento. A suíte inclui HTTPS local simulando OAuth/Drive, teste do adaptador do instalador com símbolos nativos simulados e os testes anteriores. Nenhuma conta Google ou console é acessado. Após compilar o frontend, execute `node tools/ui-test/drive-account.cjs` para validar a interface em português, inglês e espanhol, incluindo layout móvel, confirmação, falha e repetição da instalação.

No PS5, registre firmware, resultado da autorização, navegação em subpastas, nome/tamanho do PKG, destino do download, cancelamento, mensagem de instalação e presença do aplicativo instalado. Compartilhe somente mensagens de erro e códigos técnicos; não compartilhe o arquivo de conta, tokens ou credenciais.

Referências oficiais: [OAuth para aplicativos instalados](https://developers.google.com/identity/protocols/oauth2/native-app), [escopos do Drive](https://developers.google.com/workspace/drive/api/guides/api-specific-auth), [download pela API](https://developers.google.com/workspace/drive/api/guides/manage-downloads). O fluxo de [TV/dispositivos de entrada limitada](https://developers.google.com/identity/protocols/oauth2/limited-input-device) não oferece `drive.readonly`; ele não foi usado para prometer acesso a todas as pastas.

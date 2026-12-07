# Teste de login Google no PS5

Este documento descreve o teste antigo do site. Na compilação 1.2.0-dev.1, use o novo [fluxo de conexão OAuth e instalação de PKG](GOOGLE-DRIVE-ACCOUNT.md) para conectar o payload.

Na aba Google Drive, expanda **Testar login Google no PS5**. Anote antes o endereço do HLDRIVE, por exemplo `http://IP_DO_PS5:8081/?console=1`.

1. Selecione **Abrir login oficial do Google** no próprio PS5. O link navega na mesma janela para `accounts.google.com`, com destino ao site do Drive; não usa iframe, proxy, formulário próprio nem alteração de user-agent.
2. Confira o domínio oficial e entre na conta. Se o Google solicitar, confirme no celular. Se a conta já estiver conectada, o Drive pode abrir sem solicitar senha.
3. Confira se o Drive abre e se aparece a conta esperada. Volte pelo histórico do navegador ou reabra o atalho de Mídia do HLDRIVE. Se necessário, reabra o endereço anotado.

Informe o firmware do PS5, se a tela de login apareceu, se conseguiu digitar, se houve confirmação no celular e se o Drive abriu. Se houver bloqueio, informe somente a mensagem ou código do erro, sem senha, códigos de verificação ou cookies.

O teste precisa ocorrer no console: executá-lo em um computador testa o navegador do computador. Não há detecção automática do resultado, pois o HLDRIVE não lê a página ou a sessão do Google.

## O que este teste verifica

Verifica somente a compatibilidade do navegador com o login no site oficial. A sessão permanece sob controle do navegador/Google; o payload não coleta senha, cookies ou tokens e não ganha acesso à conta. Downloads anônimos continuam usando o transporte atual do backend.

Mesmo que o site funcione, a autorização OAuth pode ser bloqueada separadamente. Uploads ainda não estão implementados. Para testar a autorização real do aplicativo, será necessário registrar um cliente OAuth adequado no Google Cloud, definir o retorno autorizado e validar o fluxo no PS5. O teste atual não usa um cliente fictício e não contorna bloqueios do Google.

Referências: [políticas OAuth](https://developers.google.com/identity/protocols/oauth2/policies), [fluxo para TVs e dispositivos de entrada limitada](https://developers.google.com/identity/protocols/oauth2/limited-input-device). O fluxo por código exige credenciais próprias e possui restrições de escopos; sua adequação ao upload precisa ser validada.

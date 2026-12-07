# Comparação do HLDRIVE com PS5 Download Manager 1.2.0

Análise de código em 7 de dezembro de 2026. Referência principal: a pasta local
`PS5-Download-Manager-1.2.0`. O [repositório remoto](https://github.com/jpemendonca/PS5-Download-Manager)
foi consultado para contexto; a branch principal pode divergir dessa versão.
Não foi medido desempenho no console nesta análise.

## Como o HLDRIVE funciona

O frontend React é compilado pelo Vite e incorporado por `gen_assets.py` em
`assets.cpp`. O backend C++ serve a interface e as APIs via libmicrohttpd, na porta
8081. O resultado distribuído é um ELF independente dos arquivos do frontend.

`drive_parser.cpp` interpreta links, pastas públicas e páginas de confirmação.
`drive.cpp` lista o HTML público do Google, percorre subpastas, enfileira arquivos,
verifica destino/espaço e publica progresso. A fila executa os arquivos em sequência.
As operações compartilham o bloqueio de mutações do gerenciador de arquivos.

`curl_http_bridge.cpp` faz HTTPS com libcurl/OpenSSL, resolução integrada à rede
do console e certificados do sistema. Os cookies anônimos são compartilhados entre
sondagem, confirmação e download. Redirecionamentos são validados contra os hosts
Google permitidos. TLS e identificação do servidor permanecem verificados.

Antes do download paralelo, uma requisição de um byte verifica `206`, intervalo
exato, tamanho, identificação de anexo e um validador HTTP forte. O motor usa ETag
forte ou Last-Modified com a margem temporal já implementada. Sem essas condições,
baixa por uma conexão. Arquivos menores que 32 MiB também usam conexão única.

O motor distribui segmentos fixos de 8 MiB entre até 48 trabalhadores. Cada
trabalhador reutiliza seu handle curl e busca outro segmento ao terminar. A gravação
usa buffers de 1 MiB e `pwrite`, sem montar o arquivo inteiro em RAM. Cada resposta
parcial precisa corresponder ao intervalo, tamanho e validador esperados. O arquivo
temporário só recebe o nome final após conclusão; arquivos existentes são preservados.

## Como a referência funciona

`main.c` inicia os serviços, a instância única e a integração com o console.
`web.c` serve uma página autossuficiente e as APIs na porta 8130.
`dl.c` coordena fila, trabalhadores, estados e persistência. `http.c` encapsula
libSceHttp/libSceSsl no PS5 e sockets HTTP nos testes de host.

O fluxo é: link informado, resolução do provedor, sondagem HTTP, definição dos
segmentos, gravação concorrente, persistência e finalização. `resolve.c` converte
links de Drive, Dropbox, GitHub, MediaFire e Pixeldrain em links de arquivo.
No Drive, usa o endpoint usercontent com `export=download&confirm=t`, preservando
`resourcekey`. Isso não representa autenticação Google nem acesso a pastas privadas.

O motor inicia com 32 conexões por padrão e permite até 64. Divide inicialmente
o arquivo entre trabalhadores; quando um termina, ele pode assumir metade do maior
segmento restante, desde que cada parte mantenha pelo menos 1 MiB. Isso reduz a
espera por uma conexão lenta no final. Cada trabalhador agrega 1 MiB antes de gravar.
HTTP/1.1 mantém conexões TCP independentes, útil diante de limites por conexão.

Falhas são tratadas por segmento, com espera progressiva e novas tentativas.
Conexões recusadas podem devolver trabalho às que continuam funcionando. Há também
tratamento de URL assinada expirada, pausa, retomada e arquivos de estado junto aos
temporários. O HLDRIVE ainda não tem equivalência nesses recursos.

`catch.c` abre páginas no navegador do console e procura links na memória do
processo de rede durante uma janela limitada. Esse mecanismo é específico do PS5;
não equivale a um iframe ou a `window.open`, nem estabelece uma sessão OAuth.

`fs.c` aplica raízes e verificações de caminhos às operações de arquivos.
`arc*.c` e `extract.c` tratam arquivos compactados, partes e extração; `pkg.c`
coordena instalações. Históricos, configurações, traduções e TorBox são módulos
separados. São recursos adicionais, não requisitos para melhorar o transporte Drive.

## O que explica a velocidade

As duas bases já têm HTTP/1.1, conexões concorrentes, escrita por offset e buffers
de 1 MiB. Portanto, aumentar apenas o número de conexões não prova melhoria.
O HLDRIVE já tinha limite experimental maior que o padrão da referência.

Os pontos mais relevantes da referência são redistribuição de trabalho, recuperação
de conexões e adaptação a recusas do servidor. O HLDRIVE já redistribui segmentos
fixos ao terminar cada um, mas não divide segmentos em andamento. Os segmentos
pequenos favorecem redistribuição frequente, ao custo de mais requisições HTTP.
A vantagem de cada estratégia depende do servidor, tamanho, latência e armazenamento.

O paralelismo também pode estar desativado porque o Google não forneceu um validador
forte. A interface já mostra esse motivo. Ele deve ser observado antes de atribuir
lentidão ao limite de trabalhadores. Retirar a verificação não foi necessário para
as melhorias aplicadas.

## Alterações aplicadas

- Até três novas tentativas por segmento para falhas transitórias de DNS, conexão,
  envio, recepção, timeout e resposta interrompida. Esperas de 0,5, 1 e 2 segundos,
  verificando cancelamento a cada 100 ms.
- Redução de trabalhadores após HTTP 429/503, devolvendo os intervalos recusados
  às conexões restantes. Uma conexão permanece para distinguir limite temporário
  de indisponibilidade persistente. A conclusão exige todos os segmentos e bytes.
- Retomada dentro do download ativo a partir dos bytes já gravados. O buffer não
  gravado é descartado. Cada nova resposta precisa passar pelas mesmas verificações
  de intervalo e identidade. Erros de disco, TLS e respostas inconsistentes continuam
  encerrando o download. Não é retomada depois de reiniciar o payload.
- URL inicial do Drive com `confirm=t`, mantendo o processamento das páginas reais
  de confirmação e erros quando o Google ainda as retornar.
- Botão para abrir o Drive ou a pasta atual em pop-up no dispositivo que está usando
  a interface. Há mensagem para bloqueio de pop-up e tradução em PT/EN/ES. O teste
  de login preexistente foi preservado.
- Botão adicional para solicitar a abertura do Drive no navegador do próprio PS5,
  inclusive pela interface acessada no celular/PC. A API aceita somente pastas
  Drive válidas ou a página inicial e retorna erro se o serviço recusar a abertura.
  A chamada segue o [exemplo oficial do SDK](https://github.com/ps5-payload-dev/sdk/blob/master/samples/browser/main.c).
- Cenário de teste HTTPS local que interrompe cada segmento inicial e depois permite
  a continuação, conferindo o conteúdo byte a byte pelo teste de transporte existente.

O navegador pode abrir uma aba em vez de janela ou recusar a operação, especialmente
no PS5. O pop-up não embute o Google e não compartilha cookies com libcurl. A captura
automática de links por leitura da memória do navegador não foi incorporada.

## Validação e comparação no console

O build do frontend e a conferência de traduções passaram no Windows após reinstalar
as dependências locais de acordo com o lockfile. Os testes `google-login.cjs` e
`drive-popup.cjs` passaram no Chrome: três idiomas, layout móvel, abertura separada,
ausência de acesso ao opener e aviso de bloqueio do pop-up. As navegações externas
foram interceptadas com respostas locais, sem acessar o Google. Os recursos do
frontend foram novamente incorporados em `assets.cpp`.
A imagem Linux preexistente foi registrada no WSL como `HLDRIVE-Build`, recuperando
Alpine 3.22.2, LLVM 20 e PS5 Payload SDK. O backend foi compilado para PS5.
O script Windows aceita `-Distribution` ou `HLDRIVE_WSL_DISTRO` e detecta Ubuntu
ou HLDRIVE-Build, sem exigir um nome fixo. Os testes antigos de ciclo de vida e
atalho foram atualizados para os helpers e serviços realmente usados pela produção.
O resultado final da validação e os artefatos estão nas notas de 1.1.5-rc.1.

Com o SDK e compiladores disponíveis, executar `bash tools/test-offline.sh`, compilar
`tests/drive_transport_test.cpp` com libcurl e pthread e executar
`python3 tools/test-drive-transport.py`; depois executar `bash build.sh` para o ELF.
O teste novo cobre recuperação de resposta truncada; a suíte também cobre identidade
alterada, intervalos inválidos, codificação inesperada, falha persistente e cancelamento.

No PS5, comparar o mesmo arquivo público, no mesmo destino e rede, com os dois
payloads executados separadamente. Registrar tamanho, tempo total, média, conexões
ativas, motivo de modo sequencial e métricas de escrita. Repetir para distinguir
variação do Google de ganho consistente. Testar interrupção breve da rede,
cancelamento durante a espera, aviso de arquivo grande, `resourcekey` e pop-up.

## Próximos passos para equivalência

Ainda faltam reatribuição após esgotar tentativas de transporte, renovação controlada de URLs assinadas,
pausa e retomada persistente e divisão dinâmica dos segmentos em andamento.
Esses recursos exigem estado explícito dos segmentos e testes de concorrência;
não estão implementados pela mudança atual. A referência permanece intacta.

Para uma conta Google conectada de verdade, será necessário um fluxo de autorização
e armazenamento de credenciais próprio. O login no navegador não entrega uma sessão
ao payload. O fluxo atual continua destinado a pastas públicas.

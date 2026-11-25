# Conformance Helper — extensão Chrome para a suite Open Finance Brasil (Raidiam)

Data: 2026-11-21 · Autor: Danilo (requisitos) + Claude (desenho)

## Intenção e porquê

Danilo roda planos de teste da suite de conformance do Open Finance Brasil, hospedada pela Raidiam em
`https://web.conformance.directory.openbankingbrasil.org.br`. O tempo se perde em três lugares:

1. **Depurar um teste que quebrou.** JWTs aparecem como texto cru (`eyJ...`), os detalhes ficam em blocos
   colapsados, e achar o ponto exato da falha no log (1767 entradas num teste real) é lento.
2. **Copiar IDs para rastrear erros.** O `x-fapi-interaction-id` está enterrado em JSON de headers.
3. **Esperar.** Danilo fica olhando a tela para ver quando o teste termina e para clicar em "Continue Plan".
   Quando o teste precisa dele (abrir URL de consentimento, escanear QR, subir imagem), ele não percebe.

A extensão tira esses atritos sem alterar o servidor. Sucesso = Danilo roda um plano inteiro sem vigiar a tela,
e depura uma falha em segundos.

## Objetivos

1. **JWT legível**: todo JWT/JWS no log vira header + payload em JSON indentado, como o jwt.io mostra.
2. **Tudo aberto**: todos os `.moreInfo.collapse` do log abrem sozinhos.
3. **Busca de step por descrição**: campo de busca que filtra/destaca e rola até o step (pelo título do bloco,
   pela mensagem do log e pelo nome da condição) em que o texto aparece.
4. **Copiar fapi-id rápido**: um clique copia cada `x-fapi-interaction-id` do log.
5. **Acompanhar a execução**: detectar fim do teste e **iniciar o próximo sozinho** (decisão do Danilo).
6. **Notificação do Chrome** quando o teste precisa do Danilo (decisão do Danilo).

## Não-objetivos

- Não substitui nem edita o servidor da suite; não reimplementa a suite.
- Não valida assinatura de JWT nem manipula chaves; só decodifica base64url para leitura.
- Não envia log, token ou JWT a nenhum serviço externo. Tudo local no navegador.
- Não cria nem edita configuração de plano, nem faz "Publish for certification".
- Sem Chrome Web Store por ora (uso pessoal, "Load unpacked").

## Anti-objetivos (falha mesmo se "funcionar")

- Disparar testes sem controle e queimar um plano inteiro depois de uma falha.
- Quebrar a página da suite ou o overlay da Raidiam (`/extensions/loader.js`, tradução do resumo).
- Vazar JWTs/tokens do log para fora do navegador.

## Fatos verificados (log e plan reais, 2026-11-21, só leitura)

Servidor: suite OpenID **5.1.43** com alterações da Raidiam; UI Bootstrap 5.3.3 + jQuery/lodash + templates
(não é a UI nova `cts-*` do `main` do upstream). Upstream público: `gitlab.com/openid/conformance-suite`
(tag `release-v5.1.43`; o commit exato da Raidiam não é público). O repositório
`gitlab.com/raidiam-conformance/open-finance` é privado/inacessível para nós.

Páginas: `log-detail.html?log=<id>` e `plan-detail.html?plan=<id>`. Sem sessão, redireciona para `login.html`.

| Necessidade | Onde está no DOM / API |
|---|---|
| JWT | `<span class="jwtHeader">`, `.jwtPayload`, `.jwtSignature` (separados por `<b>.</b>`), dentro de `dt` em `.moreInfo`. 80 num log. JWE tem também `.jweCypher`/`.jweTag`. |
| Colapsáveis | `.moreInfo.collapse` (382 num log, todos fechados). Botão "more" em `.moreButtonContainer`. |
| Entradas do log | `.logItem[data-item-entry-id]` (1767 num log). Mensagem em `.log-message`; origem/condição na coluna `.col-md-8`. |
| Steps | `.logItem.startBlock` com o título ("Validating Well-Known URI", "Validate GET Consent Response"...). |
| fapi-id | JSON em `<pre class="prettyprint">` com a chave `"x-fapi-interaction-id": "<uuid>"`; também em `.log-message` ("Added x-fapi-interaction-id to resource endpoint request headers"). Na mensagem não há o valor; o valor está nos headers. |
| Status do teste | `#testStatusAndResult` (classe `testStatus-finished`, `-interrupted`, `-unknown`, `-waiting`...). Resultado: `FINISHED PASSED`. |
| Precisa do usuário | A própria página define em `isPendingInteraction()`: existe `#runningTestBrowser .visitBtn`, ou `#startBtn` visível, e status ≠ interrupted. Há ainda QR (`.qr`, se `show_qr_code`), `.visitBrowserApiBtn`, e badge "IMAGE REQUIRED" (upload). |
| Próximo teste | Botão `#nextPlanBtn` ("Continue Plan"): lê `/api/plan/{planId}`, acha o índice do módulo atual e faz `POST /api/runner?test=<next.testModule>&plan=<planId>[&variant=<json>]`, depois navega para o novo `log` (`id` retornado). Não existe no último módulo. |
| APIs same-origin (cookie de sessão) | `/api/info/{id}`, `/api/runner/{id}`, `/api/log/{id}?since=`, `/api/plan/{id}`, `/api/currentuser`. Sem sessão: 401. `/api/server` é público (versão). |
| Overlay da Raidiam | `/extensions/loader.js` carrega `summary-translation` (seletor de idioma do resumo no cabeçalho). Não pode ser quebrado. |

**Não verificado** (lido só do código upstream, não chamado ao vivo): formato exato do JSON de `/api/info` e
`/api/runner` (campos `status`, `result`, `browser.urlsWithMethod`...), e o comportamento de um teste
realmente em estado WAITING (o log inspecionado estava `FINISHED PASSED`).

## Decisões do Danilo

- Formato: **extensão do Chrome**.
- JWT no mesmo formato do jwt.io; itens colapsáveis abertos; busca por descrição.
- Copiar fapi-id rápido.
- Ao terminar o teste, **iniciar o próximo sozinho**.
- **Notificar** quando o teste precisar dele.

## Escolhas de Claude (marcadas como minhas, a confirmar)

- Manifest V3, JavaScript puro, sem framework nem bundler. Content script nas duas páginas; service worker para
  notificações e polling. Escopo (`host_permissions`/`matches`) restrito a `web.conformance.directory.openbankingbrasil.org.br`.
- Fonte dos dados de estado: **APIs do servidor** (`/api/info`, `/api/runner`, `/api/plan`) com a sessão do usuário,
  não raspagem do visual; o DOM é usado só para JWT, colapsáveis, busca e copiar ID.
- "Iniciar o próximo sozinho" **com guarda**:
  - liga por um botão visível "Auto-continuar: ON/OFF" no painel da extensão; começa **OFF** a cada plano;
  - só avança se o teste terminou com resultado **PASSED**; qualquer outra coisa (FAILED, WARNING, REVIEW,
    INTERRUPTED, necessidade de imagem) para e notifica;
  - para no último módulo do plano; nunca inicia testes de outro plano;
  - se o próximo teste aparecer com `#startBtn` visível, a extensão clica em Start (senão o automático trava).
- Notificação (`chrome.notifications`) para: precisa de ação (visitar URL, Start, QR, imagem), teste terminou
  (com resultado), auto-continuar parou e por quê. Clicar na notificação foca a aba do teste.
- JWT decodificado: base64url→UTF-8→`JSON.stringify(..., null, 2)`; assinatura mantida como texto; link jwt.io
  existente não é tocado. Falha de decodificação deixa o texto original intacto.
- A extensão trabalha em volta do overlay da Raidiam: não remove nem reordena nós da página, só adiciona.
- JWT: o decodificado **substitui** o texto cru na tela (como pedido), com um botão pequeno para alternar e copiar o JWT original.
- Textos da interface da extensão em português do Brasil.
- Antes de confiar nos formatos de `/api/info` e `/api/runner`, o construtor confere com uma execução real
  (teste em WAITING) e ajusta o parser de estado.

## Deixado ao construtor

Estrutura de arquivos, nomes, estilo do painel/busca, estratégia de polling (intervalo, backoff), tratamento de
logs muito longos (1767+ entradas, carregamento incremental via `?since=`), testes (unitários da decodificação e
do parser de estado), empacotamento e README de instalação ("Load unpacked").

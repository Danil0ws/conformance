# Conformance Helper

Extensão Chrome (MV3) para a suite de conformance Open Finance Brasil (`web.conformance.directory.openbankingbrasil.org.br`), página `log-detail.html`.

## Instalar

1. `chrome://extensions` → ative **Modo do desenvolvedor**.
2. **Carregar sem compactação** → selecione esta pasta (`extension/`).
3. Recarregue a página do log.

## O que faz

- Abre todos os blocos colapsáveis (uma vez; se você recolher, não reabre).
- Decodifica JWTs (header + payload) no lugar; botão **JWT cru** alterna e **copiar JWT** copia o original. JWT inválido/JWE fica intacto.
- No cabeçalho de cada request/response: **cURL completo** (quoting seguro, mTLS incluído) e **fapi-id**. Não há botão "copiar todos".
- Coluna fixa à direita com os **steps** do teste (só os títulos): hora, ✓/✗/⚠ calculado pelas entradas de cada step, clique leva ao step. Filtro por nome e "só falhas/avisos".
- Histórico dos testes do plano (passou/falhou/faltam), botões ↓ Fim / ↑ Topo e "Acompanhar" (segue o fim do log; rolar para cima desliga).
- **Auto-proceed** (chave no painel, desligada por padrão, vale para todos os planos): quando aparece **Proceed with test** (GET), abre o link numa guia nova e avisa o servidor, igual ao botão nativo. Botão POST continua manual. **QR Code** (`show_qr_code`/`.qr`): não clica **Proceed with test** depois do redirecionamento do QR; o módulo retornaria erro.
- **Browser Interaction**: botão no painel quando há interação pendente; aciona `.visitBtn`, `.visitBrowserApiBtn`, `#startBtn.show` ou, em QR Code, abre `.qr[data-url]` sem avisar `/visit` novamente.
- **Repeat test** / **Repetar teste**: repete o teste atual; usa `#reloadBtn` nativo quando existe; senão `POST /api/runner?...` e navega para o id clonado. 
- **Cronômetro**: `ch-chrono` mostra tempo restante até a próxima verificação (`Next check in mm:ss`) com base em `Date.now()` vs `nextPollAt`, não em `sleep`; continua correto durante testes com sleep/aba em segundo plano; aparece enquanto o polling está ativo.
- **Parar teste**: botão vermelho no painel (pede confirmação) enquanto o teste roda; faz `DELETE /api/runner/{id}`, o mesmo que o Stop nativo.
- **Copiar ids**: chips no painel **consentId**, **recurringConsentId** e **enrollmentId**, lidos dos corpos JSON do log (só aparecem os que existem). Clique copia o mais recente; o tooltip lista todos.
- **Diagnóstico de falhas**: chip 💡 nas entradas com falha/aviso cujas mensagens estão no FAQ do FVP (DCR remanescente, `state` ausente, fragmento vazio, teste interrompido), com causa → correção no tooltip. O step da **primeira falha** ganha destaque (causa raiz) e falhas de Cleanup depois dela ficam esmaecidas (efeito).
- **Copiar evidência** (no histórico do plano): copia um resumo em Markdown (módulo, resultado, hora, `fapi-id` das entradas em falha). Os ids são gravados ao observar o log; abrir o log do módulo que falhou antes de copiar.
- **Checagem da config**: chip de alerta quando o bloco `browser` da config do plano tem problema (seletor/tipo/forma inválidos, última task sem ser de verificação).
- Idiomas: en (padrão) e pt-BR, conforme o idioma do navegador. Para outro idioma, copie `_locales/en` e traduza.
- **Tema dark**: padrão; botão no painel alterna para claro e vice-versa; persiste em `chrome.storage.local` `ch:dark`.
- Notificação do Chrome quando o teste **precisa de você**, finaliza ou é interrompido (clicar foca a aba).

## Auto-continuar

Chave no painel, **desligada por padrão**, guardada por plano.

- Só avança quando o teste termina `PASSED` e sem "IMAGE REQUIRED".
- Nunca sai do plano; ao acabar os módulos, avisa "Plano concluído" e desliga.
- Qualquer outro resultado (FAILED, WARNING, interrompido…) desliga e notifica o motivo.
- Só age numa **transição observada na página**: abrir um log já finalizado não inicia nada (aparece o botão manual **Continuar agora**).
- No teste novo, clica **Start** sozinho quando o botão aparece.

## Limites conhecidos

- Aba oculta por vários minutos pode ter o polling (5 s) reduzido pelo Chrome (~1 min).
- O estado "precisa de você" vem do DOM da página, não da API.
- A checagem do bloco `browser` roda só no log, não na tela de agendar o plano.
- Testes: `cd extension && npm test` (Node ≥ 18).

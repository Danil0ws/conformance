# Conformance Helper Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extensão Chrome (MV3) que, na página de log da suite de conformance Open Finance Brasil (Raidiam), decodifica JWTs, abre todos os colapsáveis, busca steps por descrição, copia `x-fapi-interaction-id`, notifica quando o teste precisa do usuário e inicia o próximo teste do plano sozinha (com guarda).

**Architecture:** Scripts clássicos (sem bundler) que anexam funções puras a `globalThis.CH` e também fazem `module.exports = CH` para testar com `node --test`. Um content script em `log-detail.html` faz a parte de DOM e o polling de `/api/info` e `/api/plan` com a sessão do usuário; um service worker mínimo só cria notificações.

**Tech Stack:** JavaScript puro, Chrome MV3 (`notifications`, `storage`), Node ≥ 18 só para testes (`node --test`). Zero dependências.

**Spec:** `docs/superpowers/specs/2026-11-21-conformance-helper-extension-design.md`

## Global Constraints

- Escopo único: `https://web.conformance.directory.openbankingbrasil.org.br` (`host_permissions` e `matches`).
- Nada de rede externa; JWT só é decodificado localmente (base64url → UTF-8 → JSON).
- A extensão só **adiciona** ao DOM; nunca remove nem reordena nós da página (overlay da Raidiam em `/extensions/loader.js` convive).
- Interface em português do Brasil. Sem framework, sem bundler, sem dependências.
- Auto-continuar: começa **OFF** por plano; só avança com resultado `PASSED`; nunca sai do plano; nunca age num log aberto já finalizado.
- Sem commits: só commitar se o Danilo pedir.

## Desvio do spec (decidido no plano)

- O estado "precisa do usuário" vem do **DOM** (mesmos seletores do `isPendingInteraction()` da página), não de `/api/runner`. Só `/api/info/{id}` (campos `status`, `result`, `testName`, `variant`, `planId`) e `/api/plan/{id}` (campos `modules[].testModule/.variant`, `variant`) são lidos pela API; ambos são os mesmos que a página já usa para o "Continue Plan".
- `plan-detail.html` não recebe comportamento nesta versão (nada do spec depende dele); `matches` cobre só `log-detail.html`.

## Review Focus

- JWT com payload UTF-8 não ASCII (ex.: "ç", "é") decodifica sem mojibake.
- JWT inválido, JWE (payload cifrado) ou token só com 2 partes: o texto original fica intacto.
- Log com milhares de entradas chegando aos poucos: reprocessar é idempotente (`data-ch-done`) e o observer é debounced.
- Abrir um log já finalizado com auto-continuar ON **não** inicia o próximo teste.
- Sessão expirada (401) ou erro de rede no polling: para de insistir e avisa uma vez, sem loop de erros.
- O mesmo fapi-id repetido em muitas entradas: "copiar todos" entrega únicos, na ordem de aparição.
- Busca ignora maiúsculas e acentos ("validacao" acha "Validação").

---

## File Structure

```
extension/
  manifest.json
  package.json                 # só {"scripts":{"test":"node --test test/"}}
  icons/icon128.png            # necessário para chrome.notifications
  src/jwt.js                   # decodeJwt (puro)
  src/text.js                  # normalize, extractFapiIds, matchEntries (puro)
  src/state.js                 # classify, canAutoAdvance, nextModule (puro)
  src/monitor.js               # polling /api/info, transições, notificar, auto-continuar
  src/log-page.js              # DOM: expandir, JWT, fapi-id, painel (busca, copiar todos, auto toggle)
  src/background.js            # service worker: cria notificação, foca a aba ao clicar
  src/panel.css
  test/jwt.test.js  test/text.test.js  test/state.test.js
  README.md                    # instalar com "Load unpacked"
```

Padrão de cada `src/*.js` puro: `(function (root) { const CH = (root.CH = root.CH || {}); /* ... */ if (typeof module !== "undefined") module.exports = CH; })(globalThis);`

---

### Task 1: Scaffold + manifest + `decodeJwt`

**Files:**
- Create: `extension/manifest.json`, `extension/package.json`, `extension/icons/icon128.png`, `extension/src/jwt.js`, `extension/test/jwt.test.js`

**Interfaces:**
- Produces: `CH.decodeJwt(token: string): { header: object, payload: object, signature: string } | null`

- [ ] **Step 1: Escrever `test/jwt.test.js`** com `node:test` e `node:assert/strict`. Casos: (a) JWT `alg:PS256` de 3 partes → `header.alg === "PS256"` e `payload` igual ao objeto original, `signature` igual à 3ª parte; (b) payload `{"nome":"João Conceição"}` codificado em base64url → decodifica `"João Conceição"`; (c) `"abc.def"` (2 partes) → `null`; (d) JWE de 5 partes (payload cifrado, não-JSON) → `null`; (e) string qualquer ou `""` → `null`.
- [ ] **Step 2: Rodar** `cd extension && node --test test/` → FAIL (módulo inexistente).
- [ ] **Step 3: Implementar `decodeJwt` em `src/jwt.js`.** Aceitar `^([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]*)$`; decodificar com `atob` (base64url → base64, com padding) + `TextDecoder("utf-8")` para o UTF-8 correto; `JSON.parse` dentro de `try`, qualquer falha → `null`.
- [ ] **Step 4: Criar `manifest.json`** (MV3): `name "Conformance Helper"`, `permissions ["notifications","storage"]`, `host_permissions` e `content_scripts.matches` = `["https://web.conformance.directory.openbankingbrasil.org.br/log-detail.html*"]`, `js` na ordem `src/jwt.js, src/text.js, src/state.js, src/monitor.js, src/log-page.js`, `css ["src/panel.css"]`, `run_at "document_idle"`, `background.service_worker "src/background.js"`, `icons {"128":"icons/icon128.png"}`. Criar `package.json` e gerar `icons/icon128.png` (128×128 sólido) com um script Node usando `zlib` (descartar o script depois).
- [ ] **Step 5: Rodar** `node --test test/` → PASS (5 casos). Validar `manifest.json` com `node -e "JSON.parse(require('fs').readFileSync('manifest.json'))"`.

### Task 2: Texto — fapi-id e busca

**Files:**
- Create: `extension/src/text.js`, `extension/test/text.test.js`

**Interfaces:**
- Produces: `CH.normalize(s: string): string` (minúsculas, sem acentos via NFD); `CH.extractFapiIds(text: string): string[]` (únicos, ordem de aparição); `CH.matchEntries(entries: {id: string, text: string}[], query: string): string[]` (ids; todas as palavras da query devem aparecer, query vazia → `[]`).

- [ ] **Step 1: Escrever `test/text.test.js`:** (a) texto com `"x-fapi-interaction-id": "dDe2168F-7eF1-4d47-B8d6-Af4Ad06947D2"` duas vezes + outro id → 2 ids únicos, ordem preservada; (b) `x-fapi-interaction-id: <uuid>` sem aspas também é achado, com `X-FAPI-Interaction-ID` em caixa diferente; (c) texto sem a chave → `[]`; (d) `matchEntries` com `{id:"1",text:"Validação do Consent"}`: query `"validacao consent"` → `["1"]`, `"CONSENT validação"` → `["1"]`, `"inexistente"` → `[]`, `""` → `[]`.
- [ ] **Step 2: Rodar** → FAIL.
- [ ] **Step 3: Implementar em `src/text.js`.** `extractFapiIds` com regex global `/x-fapi-interaction-id["']?\s*[:=]\s*["']?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi`, dedupe com `Set`. `matchEntries` divide a query normalizada por espaços.
- [ ] **Step 4: Rodar** → PASS.

### Task 3: Estado do teste e próximo módulo

**Files:**
- Create: `extension/src/state.js`, `extension/test/state.test.js`

**Interfaces:**
- Produces:
  - `CH.classify({ status: string, result?: string, pending: boolean, uploadRequired: boolean }): { kind: "running" | "needs-user" | "finished" | "interrupted", result?: string }` — `FINISHED` → `finished` (com `result`); `INTERRUPTED` → `interrupted` (com `result`); senão, `pending || uploadRequired` → `needs-user`; senão `running`.
  - `CH.canAutoAdvance(c: ReturnType<typeof CH.classify>, uploadRequired: boolean): { ok: boolean, reason?: string }` — `ok` só se `finished` + `PASSED` + `!uploadRequired`; `reason` em português para cada caso ("resultado FAILED", "resultado WARNING", "teste interrompido", "imagem necessária", "teste ainda em andamento").
  - `CH.nextModule(plan: { modules: {testModule: string, variant?: object|null}[], variant?: object }, info: { testName: string, variant?: object }): { testModule: string, variant: object|null } | null` — mesma lógica do `nextPlanBtn` da suite: remove de `info.variant` as chaves presentes em `plan.variant`; vazio → `null`; acha o índice do módulo com mesmo `testModule` e variante igual (comparar por JSON com chaves ordenadas; `{}`/ausente = `null`); retorna o seguinte ou `null` se for o último/não achado.

- [ ] **Step 1: Escrever `test/state.test.js`:** (a) `classify` para FINISHED+PASSED, FINISHED+FAILED, INTERRUPTED+FAILED, WAITING+pending → `needs-user`, WAITING sem pending → `running`; (b) `canAutoAdvance`: só `finished/PASSED/!upload` dá `ok:true`; FAILED, WARNING, REVIEW, interrupted, upload e running dão `ok:false` com `reason` não vazio; (c) `nextModule` com plan de 3 módulos: do 1º → 2º; do último → `null`; módulo não encontrado → `null`; variante do plano removida da do teste antes de comparar (info.variant `{a:"1",b:"2"}`, plan.variant `{a:"1"}`, módulo com variant `{b:"2"}` casa).
- [ ] **Step 2: Rodar** → FAIL.
- [ ] **Step 3: Implementar em `src/state.js`.**
- [ ] **Step 4: Rodar** `node --test test/` → PASS (todos os arquivos).

### Task 4: Content script de leitura (expandir, JWT, fapi-id, busca, painel)

**Files:**
- Create: `extension/src/log-page.js`, `extension/src/panel.css`

**Interfaces:**
- Consumes: `CH.decodeJwt`, `CH.extractFapiIds`, `CH.matchEntries`, `CH.normalize`; `CH.startMonitor` (Task 5; chamar só se existir: `if (CH.startMonitor)`).
- Produces (global, para o monitor): `CH.panel = { setStatus(text: string): void, setAutoHandler(fn: (on: boolean) => void): void, setAuto(on: boolean): void }`.

Comportamento (um único `process(root)` idempotente, chamado no início e por um `MutationObserver` em `document.body` com debounce de 300 ms; elementos processados recebem `data-ch-done`):

- [ ] **Step 1: Expandir.** Para cada `.moreInfo.collapse:not(.show)` adicionar a classe `show` (atalho: o botão "more" da página pode ficar com o rótulo defasado; aceitável).
- [ ] **Step 2: JWT.** Para cada `.jwtHeader` sem `data-ch-done`: ler texto de `.jwtHeader`, `.jwtPayload`, `.jwtSignature` (irmãos no mesmo pai); `CH.decodeJwt(h+"."+p+"."+s)`; se `null`, não tocar. Senão inserir antes do header um `<pre class="ch-jwt">` com `JSON.stringify({header, payload}, null, 2)` (via `textContent`, nunca `innerHTML`), esconder os spans e os `<b>.</b>` entre eles com `hidden`, e um `<button class="ch-btn">JWT cru</button>` que alterna entre decodificado/cru; segundo botão copia o JWT original.
- [ ] **Step 3: fapi-id.** Em cada `pre.prettyprint` cujo `textContent` contenha `x-fapi-interaction-id`, achar o span `.str` com `"x-fapi-interaction-id"` e o `.str` seguinte (valor) e inserir depois dele `<button class="ch-btn">copiar</button>` que faz `navigator.clipboard.writeText(id)` e troca o rótulo por "copiado" por 1,5 s. Também tratar `.log-message`/`dd` fora de `pre` apenas se `extractFapiIds` achar um id no texto (botão ao final do elemento).
- [ ] **Step 4: Painel fixo** (canto superior direito, `position: fixed`, `z-index` alto, `<div id="ch-panel">`): campo de busca (placeholder "Buscar step ou mensagem…"), lista de até 50 resultados (texto do título/mensagem truncado em 100 caracteres; clique → `scrollIntoView({block:"center"})` + classe `ch-flash` por 2 s no `.logItem`), botão "Copiar todos fapi-id" (usa `CH.extractFapiIds` sobre o `textContent` de `#logDetail` ou `document.body`; copia únicos, um por linha), uma linha de status (`CH.panel.setStatus`) e a chave "Auto-continuar" (`CH.panel.setAuto`, chama o handler). Busca com debounce de 200 ms sobre entradas `{id: data-item-entry-id, text: textContent de .log-message + .startBlock + .col-md-8 de cada .logItem}` (não incluir o texto dos `.moreInfo`/JWT).
- [ ] **Step 5: `panel.css`** com classes `ch-*`, sem tocar em seletores da página.
- [ ] **Step 6: Verificar ao vivo** (a extensão não carrega pelo `browse`): abrir o log real `https://web.conformance.directory.openbankingbrasil.org.br/log-detail.html?log=NP01Fe0ekCrKPMG` com `mcp__browse__execute`, injetar `css` + `jwt.js`, `text.js`, `log-page.js` via `page.evaluate` (concatenados, com `globalThis.CH`), e checar: `document.querySelectorAll('.moreInfo.collapse:not(.show)').length === 0`; `document.querySelectorAll('.ch-jwt').length` próximo de 80 (os que não decodificam ficam crus); existe botão "copiar" ao lado de `x-fapi-interaction-id`; busca por "consent" devolve resultados; **rodar `process` duas vezes não duplica** `.ch-jwt`. Fechar a aba. Se um seletor não bater, corrigir o seletor (não a página).

### Task 5: Monitor, notificações, auto-continuar, service worker, README

**Files:**
- Create: `extension/src/monitor.js`, `extension/src/background.js`, `extension/README.md`

**Interfaces:**
- Consumes: `CH.classify`, `CH.canAutoAdvance`, `CH.nextModule`, `CH.panel` (Task 4).
- Produces: `CH.startMonitor({ logId: string }): void`. Mensagem para o service worker: `{ type: "notify", id: string, title: string, message: string }`.

- [ ] **Step 1: `background.js`.** `chrome.runtime.onMessage`: em `type:"notify"` criar `chrome.notifications.create(`${sender.tab.id}:${msg.id}`, {type:"basic", iconUrl:"icons/icon128.png", title, message})`. `chrome.notifications.onClicked`: extrair o `tabId` do id, `chrome.tabs.update(tabId, {active:true})` e `chrome.windows.update(tab.windowId, {focused:true})`.
- [ ] **Step 2: `monitor.js` — `CH.startMonitor({logId})`.** Loop com `setTimeout` encadeado de 5 s: `fetch("/api/info/"+logId, {credentials:"include"})`; `401`/erro de rede ⇒ `CH.panel.setStatus("Sessão expirada ou sem rede — monitor parado")`, notificar **uma vez** e parar o loop. Calcular `pending` pelo DOM (mesma condição do `isPendingInteraction()` da suite: `#runningTestBrowser .visitBtn` existe, ou `#startBtn` com classe `show`, e status ≠ INTERRUPTED) e `uploadRequired` (algum `.logItem .badge` com texto "IMAGE REQUIRED"). `CH.classify(...)` → `CH.panel.setStatus` em português.
- [ ] **Step 3: Transições.** Guardar o `kind` anterior; ao mudar para `needs-user` notificar ("Teste precisa de você" + `info.testName`); ao mudar para `finished`/`interrupted` notificar com o resultado. **Só agir em transição observada nesta página** (primeira leitura apenas registra o `kind`); se a primeira leitura já for `finished`, mostrar no painel um botão "Continuar agora" (mesma ação do passo 4, manual) e **não** avançar sozinho.
- [ ] **Step 4: Auto-continuar.** Estado por plano em `chrome.storage.local` chave `auto:<info.planId>` (default `false`; o painel lê/grava). Ao ver a transição para `finished`: se o auto estiver ON, `CH.canAutoAdvance`: se `ok`, buscar `/api/plan/<planId>`, `CH.nextModule(plan, info)`; se `null`, notificar "Plano concluído" e desligar o auto; se houver próximo, `POST /api/runner?test=<testModule>&plan=<planId>[&variant=<json>]` (mesmo formato do `nextPlanBtn`; `Content-Type: application/json`), e em sucesso `location.assign(location.href.replace(logId, resposta.id))`. Se `!ok`, desligar o auto e notificar o `reason`. Erro do POST ⇒ desligar o auto e notificar com o status HTTP.
- [ ] **Step 5: Start automático.** Numa página aberta por navegação do auto (guardar `sessionStorage["ch-auto-nav"] = "1"` antes de navegar): se `#startBtn.show` aparecer e o auto estiver ON, clicar nele uma vez e limpar a flag.
- [ ] **Step 6: `README.md`**: instalar com `chrome://extensions` → Modo do desenvolvedor → "Carregar sem compactação" apontando para `extension/`; como usar o painel; regras do auto-continuar; limite conhecido: aba oculta por mais de 5 min pode ter polling de ~1 min (throttling do Chrome).
- [ ] **Step 7: Verificar o que dá ao vivo.** Reexecutar a injeção da Task 4 e conferir via `page.evaluate` que `CH.startMonitor` roda no log finalizado `NP01Fe0ekCrKPMG` **sem** disparar POST (interceptar `fetch` e contar chamadas `POST /api/runner` = 0) e que o painel mostra "FINISHED PASSED" + botão "Continuar agora". **Não** iniciar nenhum teste real. Depois o Danilo carrega a extensão e roda um teste real (formatos de `/api/info` em estado WAITING a confirmar nessa execução).
- [ ] **Step 8: Rodar** `cd extension && node --test test/` → PASS (tudo).

---

## Auto-revisão

- **Cobertura do spec:** JWT (T1+T4), colapsáveis (T4), busca (T2+T4), fapi-id (T2+T4), notificação (T5), auto-continuar com guarda e Start (T3+T5), escopo/`matches` (T1), README (T5). Desvios declarados acima.
- **Consistência de tipos:** `classify`/`canAutoAdvance`/`nextModule` têm as mesmas assinaturas em T3 e T5; `CH.panel` definido em T4 e consumido em T5.
- **Proporção:** plano ≈ spec; sem corpo de função copiado, só assinaturas, testes e valores fixados.

# Failure Diagnosis, Root Cause, Evidence Export and Config Check — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ajudar a achar a causa de uma falha na suite de conformance: dicas por mensagem de erro, destaque da primeira falha (Cleanup esmaecido), exportação de evidência do plano e validação do bloco `browser` da config.

**Architecture:** Mesma arquitetura da extensão: funções puras em arquivos novos que anexam a `globalThis.CH` e fazem `module.exports = CH` (testáveis com `node --test`), e só a fiação de DOM em `log-page.js` / `monitor.js`. Textos via `_locales/` (`CH.t`). Nenhum arquivo novo toca a rede.

**Tech Stack:** JavaScript puro, Chrome MV3, `node --test` (Node ≥ 18). Zero dependências.

**Spec:** não há design doc separado; os requisitos são os itens 1–4 da lista de recomendações da sessão de 2026-12-04, derivados de `.claude/skills/open-finance-brasil/references/certification/wikis/` (`fvp-en-faq.md`, `browser-control.md`). Plano anterior, para o estilo: `docs/superpowers/plans/2026-11-21-conformance-helper-extension.md`.

## Global Constraints

- Escopo único: `https://web.conformance.directory.openbankingbrasil.org.br/*`. **Sem** novas permissões (`permissions` continua só `notifications` e `storage`; `test/manifest.test.js` impõe isso).
- A extensão só **adiciona** ao DOM; nunca remove nem reordena nós da página, e nunca coloca nada dentro de `.moreInfo` (o cURL nativo faz `JSON.parse` dos `<dt>`). Novos elementos vão em `.labelCollection` ou no painel `#ch-panel`.
- Scripts clássicos, sem bundler: `(function (root) { const CH = (root.CH = root.CH || {}); ... if (typeof module !== "undefined") module.exports = CH; })(globalThis);`.
- Todo texto visível vem de `_locales/en/messages.json` **e** `_locales/pt_BR/messages.json` com as mesmas chaves (o teste de manifest exige). Chaves montadas dinamicamente (`t("hint_" + id)`) não são vistas pelo regex desse teste: cada tarefa abaixo testa as suas.
- Novos `src/*.js` entram em `manifest.json` → `content_scripts[1].js`, **antes** de `src/log-page.js`.
- Sem commits nem bump de versão: só se o Danilo pedir.
- `cd extension && npm test` verde ao fim de cada tarefa.

## Review Focus

- Mensagem-dica só em entradas `fail`/`warn`: um step que passou e cita a frase não pode ganhar dica (teste na Task 1).
- Variações de caixa e de espaços/quebras de linha na mensagem (`/i`, `\s+`) (Task 1).
- Primeira falha que já é um step de Cleanup; plano com só `warn` (não há causa raiz); plano sem falha (Task 2).
- Módulo com `|` ou crase no nome/variante no Markdown; módulo `pending`/`running` sem `ts`/`fapi`; registros antigos do `chrome.storage` sem o campo `fapi` (Task 3).
- `info.config` nulo, sem `browser`, `browser: []`, task sem `commands` (task de verificação válida), entradas `null` dentro dos arrays: nunca lançar exceção (Task 4).

---

## File Structure

| Arquivo | Responsabilidade |
|---|---|
| `extension/src/diagnose.js` (novo) | `CH.diagnose`, `CH.markSteps`: análise de falhas, pura |
| `extension/src/evidence.js` (novo) | `CH.evidenceMarkdown`: resumo do plano em Markdown, puro |
| `extension/src/config-check.js` (novo) | `CH.checkBrowserConfig`: valida o bloco `browser`, puro |
| `extension/src/state.js` | `historyRows` passa a repassar `ts` e `fapi` |
| `extension/src/monitor.js` | grava `fapi` no histórico; liga o botão de evidência e a checagem de config |
| `extension/src/log-page.js` | chip de dica, marcas de causa raiz, botão de evidência, chip de config |
| `extension/src/panel.css` | estilos de `.ch-hint`, `.ch-root`, `.ch-effect`, chip de config |
| `extension/manifest.json`, `_locales/*`, `README.md`, `CHANGELOG.md` | registro dos scripts, textos, docs |
| `extension/test/{diagnose,evidence,config-check}.test.js` (novos), `state.test.js` | testes |

---

### Task 1: Dicas de diagnóstico por mensagem

**Files:**
- Create: `extension/src/diagnose.js`, `extension/test/diagnose.test.js`
- Modify: `extension/manifest.json`, `extension/_locales/en/messages.json`, `extension/_locales/pt_BR/messages.json`, `extension/src/log-page.js` (`decorateItem`, `syncTimeline`), `extension/src/panel.css`

**Interfaces:**
- Produces: `CH.diagnose(text: string, state: "ok"|"fail"|"warn"|"mute"|"in"|"out") -> { id: string } | null`. Retorna `null` se `state` não for `fail`/`warn`. `id` ∈ `dcrLeftover | stateMissing | fragmentEmpty | interruptedTest`. Os textos ficam em `hint_<id>_t` (curto) e `hint_<id>_d` (causa → correção).
- Produces: `CH.HINT_IDS: string[]` (os quatro ids, para o teste de locales).

- [ ] **Step 1: Escrever os testes que falham** em `test/diagnose.test.js`:
  - `"Client already present for this Software Statement on Server"` com `"fail"` → `{ id: "dcrLeftover" }`.
  - `"State was passed in request, but is missing from response"` → `stateMissing`.
  - `"Authorization response fragment is empty: the browser ..."` (frase com sufixo) → `fragmentEmpty`.
  - `"Test was interrupted before it could complete"` → `interruptedTest`.
  - Caixa e quebra de linha: `"AUTHORIZATION  response\nfragment is empty"` → `fragmentEmpty`.
  - Mesmo texto com `"ok"`, `"mute"` e `"in"` → `null`; texto qualquer com `"fail"` → `null`.
  - Todo `id` de `CH.HINT_IDS` tem `hint_<id>_t` e `hint_<id>_d` em `en` e em `pt_BR` (lê os dois JSON com `fs`).

- [ ] **Step 2: Rodar e ver falhar:** `cd extension && node --test test/diagnose.test.js` → FAIL (`Cannot find module '../src/diagnose.js'`).

- [ ] **Step 3: Implementar `CH.diagnose` e `CH.HINT_IDS` em `src/diagnose.js`:** tabela `[{ id, re }]` com as quatro frases do FAQ (`fvp-en-faq.md`, "Common error messages" e "Test behavior"), espaços como `\s+`, flag `i`; retorna o primeiro que casa. Escrever as oito entradas `hint_*` nos dois idiomas: `_t` ≤ 40 caracteres; `_d` = problema + solução do FAQ em 1–2 frases. Registrar `src/diagnose.js` no manifest.

- [ ] **Step 4: Rodar e ver passar:** `node --test test/diagnose.test.js` e `npm test` → PASS (inclui `manifest.test.js`).

- [ ] **Step 5: Fiar no DOM em `log-page.js`.**
  - `decorateItem`: se `CH.diagnose(clean(itemMeta(it).message), itemState(it))` retornar um hint e o item não tiver `.ch-hint`, anexar a `.labelCollection` um `el("span", "ch-hint")` com ícone `bi-lightbulb` e texto `t("hint_"+id+"_t")`, `title = t("hint_"+id+"_d")`.
  - `syncTimeline`: guardar em cada step o primeiro hint achado nas suas entradas (junto de `cur`) e, na linha, `row.dataset.hint = id`, acrescentar ao `row.title` o `_d` correspondente e, quando houver hint, anexar à linha (uma única vez) `el("span", "ch-hint-ico", "💡")`.
  - `panel.css`: estilo de `.ch-hint` (chip pequeno, usa os tokens de cor já existentes no arquivo) e `.ch-hint-ico`.

- [ ] **Step 6: Verificação manual** (feita na Task 5, Step 3).

---

### Task 2: Primeira falha como causa raiz; Cleanup esmaecido

**Files:**
- Modify: `extension/src/diagnose.js`, `extension/test/diagnose.test.js`, `extension/_locales/{en,pt_BR}/messages.json`, `extension/src/log-page.js` (`syncTimeline`), `extension/src/panel.css`

**Interfaces:**
- Consumes: estados de step já calculados em `syncTimeline` (`"ok"|"fail"|"warn"|"mute"`).
- Produces: `CH.markSteps(steps: { text: string, state: string }[]) -> { root: boolean, effect: boolean }[]` (mesmo comprimento e ordem de `steps`).

- [ ] **Step 1: Escrever os testes que falham** (em `diagnose.test.js`):
  - `[ok, fail("Create consent"), fail("Deleting consent")]` → `root` só no índice 1; `effect` só no 2.
  - `[ok, fail("Cleanup")]` → `root` no índice 1, `effect` falso em todos (o Cleanup é a primeira falha).
  - `[ok, warn, ok]` → tudo `{root:false, effect:false}`.
  - `[ok, ok]` → idem.
  - `[fail("A"), fail("B"), fail("Unregister dynamically registered client")]` → root=0; effect só no 2 (falha comum depois da raiz não é efeito).
  - Chaves `rootCause` e `cleanupEffect` existem nos dois locales.

- [ ] **Step 2: Rodar e ver falhar:** `node --test test/diagnose.test.js` → FAIL (`CH.markSteps is not a function`).

- [ ] **Step 3: Implementar `CH.markSteps`:** `root` = primeiro `state === "fail"`; `effect` = `state === "fail"`, índice > root e `text` casa `/clean\s?up|unregister dynamically registered client|deleting consent|patch consents endpoint/i` (lista do FAQ, "The engine made 'Delete' calls…"). Adicionar `rootCause` ("Likely root cause") e `cleanupEffect` ("Probably a side effect of the first failure") em `en` e `pt_BR`.

- [ ] **Step 4: Rodar e ver passar:** `npm test` → PASS.

- [ ] **Step 5: Fiar em `syncTimeline`:** depois de calcular o estado de cada step, montar a lista `{ text: clean(itemMeta(it).message), state }` na ordem do `Map`, chamar `CH.markSteps`, e ao definir `row.className` acrescentar `ch-root` / `ch-effect`; em `ch-root`, `row.title` ganha `t("rootCause")`; em `ch-effect`, `t("cleanupEffect")`. `panel.css`: `.ch-root` com borda de destaque, `.ch-effect` com `opacity: .55`.

---

### Task 3: Exportar evidência do plano (Markdown)

**Files:**
- Create: `extension/src/evidence.js`, `extension/test/evidence.test.js`
- Modify: `extension/src/state.js`, `extension/test/state.test.js`, `extension/src/monitor.js`, `extension/src/log-page.js`, `extension/manifest.json`, `extension/_locales/{en,pt_BR}/messages.json`, `extension/README.md`

**Interfaces:**
- Consumes: `CH.historyRows(plan, records)` de `state.js`.
- Produces: linhas de `historyRows` ganham `ts: number | undefined` e `fapi: string[]` (default `[]` quando o registro não tem o campo). Registros do storage passam a ser `{ logId, kind, result, ts, fapi? }`.
- Produces: `CH.evidenceMarkdown({ planName: string, rows: HistoryRow[], counts: object, generatedAt: Date }, L: { title, module, result, time, fapi, none }) -> string`.
- Produces: `CH.panel.failedFapiIds() -> string[]` (ids de `x-fapi-interaction-id` das entradas em falha do log aberto) e `CH.panel.setExport(fn: () => void)`.

- [ ] **Step 1: Escrever os testes que falham.**
  - `state.test.js`: em `historyRows`, registro com `ts: 5, fapi: ["x"]` → linha com `ts === 5` e `fapi` igual a `["x"]`; registro sem `fapi` → `fapi` é `[]`; módulo pendente → `ts === undefined` e `fapi` `[]`.
  - `evidence.test.js`: com 3 módulos (passed, failed com 2 fapi-ids, pending) a saída contém o título com `planName`, uma tabela de 3 linhas na ordem do plano, os dois ids na linha do módulo que falhou, `L.none` nos módulos sem ids, hora em ISO (`new Date(ts).toISOString()`) e `—` quando não há `ts`.
  - Nome de módulo `a|b` sai como `a\|b`; variante `{k:"v`x"}` não quebra a tabela (a crase fica fora de código inline).
  - Chaves `evidenceCopy`, `evidenceTitle`, `evidenceModule`, `evidenceResult`, `evidenceTime`, `evidenceFapi`, `evidenceNone` existem nos dois locales.

- [ ] **Step 2: Rodar e ver falhar:** `node --test test/state.test.js test/evidence.test.js` → FAIL.

- [ ] **Step 3: Implementar** o repasse de `ts`/`fapi` em `CH.historyRows` (`state.js`) e `CH.evidenceMarkdown` em `src/evidence.js` (cabeçalho `# <title> — <planName>`, linha com contagens e `generatedAt.toISOString()`, tabela `Módulo | Resultado | Hora | fapi-id das falhas`; escapar `|` e quebras de linha nas células). Registrar o script no manifest e adicionar as sete chaves.

- [ ] **Step 4: Rodar e ver passar:** `npm test` → PASS.

- [ ] **Step 5: Fiar no DOM e no storage.**
  - `log-page.js`: `CH.panel.failedFapiIds()` percorre `.logItem` com `itemState(it) === "fail"` e junta `CH.extractFapiIds(it.querySelector(".moreInfo")?.textContent || "")` sem repetir; `CH.panel.setExport(fn)` mostra/esconde o botão `button(t("evidenceCopy"), fn, "", "clipboard-check")` colocado no topo de `ui.histList` (dentro do `<details>` do histórico), reaproveitando `copy()` para o feedback de "copiado".
  - `monitor.js` `saveHistory`: ao gravar um registro com `kind` `finished` ou `interrupted`, incluir `fapi: CH.panel.failedFapiIds()` (só falhas: `result !== "PASSED"`). Guardar `lastC` junto de `lastInfo`.
  - `monitor.js`, `exportEvidence()`: se há `plan`, chamar `await saveHistory(lastC, lastInfo)` (refresca os ids a partir do DOM atual), ler `hist:<planId>`, montar `CH.historyRows`, chamar `CH.evidenceMarkdown({ planName: plan.planName || lastInfo.planId, rows, counts, generatedAt: new Date() }, labels)` com `labels` vindos de `t("evidence…")` e copiar o resultado para a área de transferência. Chamar `CH.panel.setExport(exportEvidence)` na primeira passada do `tick` quando `plan` existir.
  - `README.md`: uma linha em "O que faz".

---

### Task 4: Validar o bloco `browser` da config do plano

**Files:**
- Create: `extension/src/config-check.js`, `extension/test/config-check.test.js`
- Modify: `extension/manifest.json`, `extension/_locales/{en,pt_BR}/messages.json`, `extension/src/log-page.js` (`CH.panel`), `extension/src/monitor.js`, `extension/src/panel.css`, `extension/README.md`

**Interfaces:**
- Produces: `CH.checkBrowserConfig(cfg: object | null | undefined) -> { severity: "error" | "warn", path: string, code: string }[]`. `path` no formato `browser[0].tasks[1].commands[2]`. Códigos: `browser-not-array`, `entry-match`, `entry-tasks`, `task-name`, `command-shape`, `command-type` (warn), `command-selector`, `text-value`, `no-verify-task`. Cada um tem a chave `cfg_<code>` nos locales. Fonte das regras: `browser-control.md`.
- Produces: `CH.CFG_CODES: string[]`; `CH.panel.setConfigIssues(issues)`.

- [ ] **Step 1: Escrever os testes que falham:**
  - `null`, `{}`, `{ browser: [] }` → `[]` (sem bloco `browser` é config válida).
  - Exemplo completo do `browser-control.md` (duas tasks com comandos + task final de verificação sem `commands`) → `[]`.
  - `browser: "x"` → `browser-not-array`.
  - Entrada sem `match` string → `entry-match`; sem `tasks` array → `entry-tasks`; task sem `task` nome → `task-name`.
  - Comando `["text","id","j_username"]` (falta o valor) → `text-value`; `["click","tag","x"]` → `command-selector`; `["wait","id","x"]` → `command-type` com severidade `warn`; comando que não é array → `command-shape`.
  - Última task com `commands` não vazio → `no-verify-task` em `browser[i].tasks[last]`.
  - Entradas `null` em `browser`, `tasks` e `commands` não lançam e geram issue de forma.
  - Toda chave `cfg_<code>` de `CH.CFG_CODES` e `cfgIssues` existe nos dois locales.

- [ ] **Step 2: Rodar e ver falhar:** `node --test test/config-check.test.js` → FAIL.

- [ ] **Step 3: Implementar `CH.checkBrowserConfig` e `CH.CFG_CODES`.** Seletores válidos: `id|name|xpath|css|class`; tipos conhecidos: `text|click` (a wiki avisa que existem outros comandos não documentados em `BrowserControl.java`, por isso tipo desconhecido é só `warn`); `text` exige `[3]` string; `click` não limita o tamanho. Escrever as dez chaves de texto (`cfg_*` e `cfgIssues` com `$1`) nos dois idiomas; registrar no manifest.

- [ ] **Step 4: Rodar e ver passar:** `npm test` → PASS.

- [ ] **Step 5: Fiar no painel.**
  - `log-page.js`: `ui.cfgWarn = button("", null, "ch-chip", "exclamation-triangle")` ao lado de `ui.cfg`, escondido; `CH.panel.setConfigIssues(issues)` mostra com `t("cfgIssues", issues.length)`, tom `fail` se houver `error`, senão `warn`; `title` e clique (copia) = uma linha `path: t("cfg_"+code)` por issue.
  - `monitor.js`: na primeira passada, depois de `CH.panel.setConfig(info.config)`, chamar `CH.panel.setConfigIssues(CH.checkBrowserConfig(info.config))`.
  - `panel.css`: estilo do chip nos dois tons, com os tokens já usados em `.ch-chip`.
  - `README.md`: uma linha em "O que faz"; em "Limites conhecidos": a checagem só roda no log, não na tela de agendar o plano.

---

### Task 5: Verificação na página real, docs e build

**Files:**
- Modify: `extension/README.md`, `CHANGELOG.md`

- [ ] **Step 1: Suite local verde e pacote gerado:** `cd extension && npm run build` → testes passam e `dist/conformance-helper-1.0.0.zip` é gerado.

- [ ] **Step 2: Recarregar a extensão** em `chrome://extensions` e abrir um log com falha real em `web.conformance.directory.openbankingbrasil.org.br/log-detail.html?log=<id>`.

- [ ] **Step 3: Conferir na página (o que a suite local não prova):**
  - Os textos reais dos erros batem com as quatro frases do FAQ? Anotar as que **não** aparecem em nenhum log da suite; essas linhas da tabela de `diagnose.js` ficam como estão (inofensivas) ou saem, conforme o Danilo decidir.
  - O step de Cleanup tem nome que casa a regex de `markSteps`? Se o nome real for outro, ajustar a regex.
  - O chip de dica aparece em `.labelCollection` sem quebrar o cURL nativo.
  - "Copiar evidência" cola o Markdown esperado, com `fapi-id` dos módulos que falharam.
  - Um plano com bloco `browser` real: o chip de config aparece só quando há problema.

- [ ] **Step 4: Documentar:** em `README.md`, descrever dicas, causa raiz e evidência; em `CHANGELOG.md`, nova seção `## Unreleased` com as quatro linhas (formato do arquivo atual). Sem bump de versão.

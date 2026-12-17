# Guia de preenchimento — Chrome Web Store (Conformance Helper v1.0.0)

Textos prontos para copiar/colar. Em inglês onde o campo é público e o idioma padrão é `en`.
Ordem segue o painel do desenvolvedor: **Detalhes do app → Privacidade → Distribuição**.

---

## 0. "Ativar uploads de CRX verificados" → **NÃO ATIVAR**

Deixe em branco. Se ativar e perder a chave privada, você **não consegue mais atualizar** a
extensão (só via suporte da CWS). Para o seu caso (zip enviado pelo painel) não traz benefício.
Só vale a pena se um dia automatizar publicação via CI com CRX assinado.

---

## 1. Detalhes do app

| Campo | O que colocar |
| --- | --- |
| **Título do pacote** | Vem do manifest (`__MSG_appName__` → "Conformance Helper"). Não editável aqui. |
| **Resumo do pacote** | Vem do manifest (≤132 caracteres). Já preenchido. |
| **Descrição** (≤16.000) | Texto abaixo. |
| **Categoria** | Ferramentas para desenvolvedores (já). |
| **Idioma** | Inglês (padrão). Pode adicionar Português (Brasil) como idioma extra se quiser a descrição traduzida. |

### Descrição (copiar)

```
Conformance Helper adds productivity tools to the Open Finance Brasil functional
conformance suite (web.conformance.directory.openbankingbrasil.org.br), so you spend less
time copying, decoding and babysitting tests.

WHAT YOU GET
• Decoded JWTs in place — header and payload shown under every token, with buttons to copy
  the JSON or the original JWT
• Syntax-coloured JSON in log entries
• Full cURL for each request (mTLS included) and one-click copy of the fapi-id
• Side panel with the step timeline, filters and a per-plan test history
• Desktop notifications when a test needs your action, finishes or is interrupted
• Auto-continue to the next test (only after PASSED) and optional auto-open of
  "Proceed with test"
• Stop-test button, dark mode, English and Português (Brasil)

PRIVACY
Everything runs locally in your browser. No servers, no analytics, no tracking, no remote
code. The extension only runs on web.conformance.directory.openbankingbrasil.org.br and talks
only to that site's own API using your existing session. Settings and test history stay in
chrome.storage.local and are removed when you uninstall.

Source code and privacy policy: https://github.com/Danil0ws/conformance

DISCLAIMER
Unofficial tool. Not affiliated with, endorsed by or sponsored by Raidiam, the OpenID
Foundation or Open Finance Brasil.
```

### Recursos gráficos

| Campo | Requisito | Observação |
| --- | --- | --- |
| **Ícone da Store** | 128×128 | Use `extension/icons/icon128.png`. |
| **Capturas de tela** (obrigatório ≥1, máx. 5) | 1280×800 ou 640×400, PNG/JPEG 24 bits **sem alfa** | Sugestão: (1) painel lateral com timeline, (2) JWT decodificado, (3) botão cURL, (4) dark mode, (5) notificação. Coloque em **Globais** (vale para todos os idiomas); "Localizadas" só se quiser versões em pt-BR. |
| **Bloco promocional pequeno** | 440×280 | Opcional, mas recomendado (aparece em listagens). |
| **Letreiro (marquee)** | 1400×560 | Opcional. Pode pular. |
| **Vídeo promocional** (global/localizado) | URL do YouTube | Pode deixar vazio. |

⚠️ Sem alfa: no macOS, exporte PNG e remova transparência (ex.: `sips -s format jpeg` ou
Preview → Exportar → desmarcar "Alfa"). Evite dados reais (tokens, CPFs, certificados) nas capturas.

### Campos extras

| Campo | O que colocar |
| --- | --- |
| **URL oficial** | **Deixe vazio** ("Nenhum URL registrado"). Só aparece se você verificou um domínio no Search Console. |
| **URL da página inicial** | `https://github.com/Danil0ws/conformance` |
| **URL do suporte** | `https://github.com/Danil0ws/conformance/issues` |
| **Conteúdo adulto** | **Não** (nenhum conteúdo adulto). |
| **Suporte para itens / Visibilidade** | Primeira publicação: **Não listado** (só quem tem o link instala) para validar; depois mude para **Público**. Pra um nicho tão específico, "Não listado" pode até ser o definitivo. |

---

## 2. Privacidade

### Descrição do único propósito (≤1000)

```
Improve the usability of the Open Finance Brasil functional conformance suite web pages
(web.conformance.directory.openbankingbrasil.org.br). The extension decodes JWTs, exports
requests as cURL, shows a step timeline of the test plan, notifies the user when a test needs
attention, and optionally continues to the next test. It has no function outside that site.
```

### Justificativa de permissões (≤1000 cada)

**storage**
```
Saves the user's switches (dark mode, auto-continue, auto-proceed) and a small per-plan test
history (test name, log id, result, timestamp) in chrome.storage.local so they persist between
page loads. Data stays on the device and is never synced or transmitted.
```

**notifications**
```
Shows a desktop notification when a running conformance test needs user action, finishes, or
is interrupted, so the user does not have to keep watching the tab. No notification is shown
for any other reason.
```

**Permissão do host** (`https://web.conformance.directory.openbankingbrasil.org.br/*`)
```
This is the only site the extension is designed for. The content scripts run only on it to
decode JWTs, add copy/cURL buttons, and render the side panel. They call that same origin's own
API (/api/info, /api/plan, /api/runner) with the user's existing session to read test status
and to start, stop or continue tests when the user asks (or enables auto-continue). No other
host is accessed and no data is sent to any third party.
```

Se aparecer campo de **código remoto**: **Não, não uso código remoto** (todo o JS está no pacote).

### Uso de dados

**Marque nenhuma caixa.** "Coleta" na CWS = dados que saem do dispositivo para você ou terceiros.
Aqui tudo fica local (`chrome.storage.local`), então: nenhuma categoria marcada.

Depois marque as **3 declarações** (obrigatórias — todas verdadeiras no seu caso):
- ☑ Não vendo nem transfiro dados do usuário a terceiros fora dos casos de uso aprovados
- ☑ Não uso nem transfiro dados do usuário para fins não relacionados ao único objetivo do item
- ☑ Não uso nem transfiro dados do usuário para determinar credibilidade ou para empréstimo

### URL da Política de Privacidade

```
https://github.com/Danil0ws/conformance/blob/main/PRIVACY.md
```

Antes de enviar: repositório **público**, `PRIVACY.md` commitado e **pushed** na `main`
(abra a URL no navegador anônimo para confirmar).

---

## 3. Checklist final

- [ ] `extension/dist/conformance-helper-1.0.0.zip` enviado (aba Pacote)
- [ ] ≥1 screenshot 1280×800 sem alfa
- [ ] Descrição, único propósito e 3 justificativas coladas
- [ ] 3 declarações de dados marcadas, nenhuma categoria marcada
- [ ] URL da política abre sem login
- [ ] CRX verificado: **desativado**
- [ ] Visibilidade escolhida → **Enviar para análise**

**Revisão:** a permissão de host específica atrasa um pouco a análise (dias, não semanas, em geral).
Motivos comuns de rejeição aqui: justificativa vaga, política de privacidade inacessível,
screenshot com alfa/tamanho errado, ou sugerir afiliação oficial (o disclaimer "unofficial" ajuda).

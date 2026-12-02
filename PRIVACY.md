# Privacy Policy — Conformance Helper

_Last updated: 2026-12-01_

Conformance Helper is a browser extension that runs only on
`https://web.conformance.directory.openbankingbrasil.org.br/*`.

## What it does with your data

- **No data leaves your browser to us or to any third party.** The extension has no
  server, no analytics, no telemetry, no ads and loads no remote code.
- It reads the pages of the conformance suite you are already logged in to (log entries,
  JWTs, test configuration) to decode, colour and copy them **locally**.
- It calls the suite's own API (`/api/info`, `/api/plan`, `/api/runner`) on the **same
  origin**, using your existing session, only to follow test status and to start, stop or
  continue tests when you ask it to (or when you turn on auto-continue / auto-proceed).
- Clipboard is written only when you click a copy button.
- Links shown by the suite ("Proceed with test") are opened in a new tab only when you
  turn on **auto-proceed**; only `http(s)` links are opened.

## What it stores

Locally, with `chrome.storage.local` (never synced, never sent anywhere):
dark-mode and option switches, and, per test plan, the auto-continue flag and a small
history of test results (test name, log id, result, timestamp).
Uninstalling the extension deletes it.

## Permissions

| Permission | Why |
| --- | --- |
| `storage` | Remember your switches and the per-plan history. |
| `notifications` | Alert you when a test needs action, finishes or is interrupted. |
| Host `web.conformance.directory.openbankingbrasil.org.br` | Run on, and call the API of, the suite pages. |

## Contact

Open an issue at https://github.com/Danil0ws/conformance/issues.

_This is an unofficial tool. It is not affiliated with or endorsed by Raidiam, the OpenID
Foundation or Open Finance Brasil._

# Changelog

## Unreleased

- **Repeat test**: `Repeat test` / `Repetar teste` in Conformance Helper; uses native `#reloadBtn` when present (same as Ctrl/Cmd+Shift+X), otherwise `POST /api/runner?...` and navigates to the cloned test id.
- **Time-based chronometer**: `ch-chrono` shows `Next check in mm:ss` / `Próxima verificação em mm:ss` computed from `Date.now()` vs scheduled `nextPollAt`, not by sleeping/accumulating `setTimeout`; useful for suite sleep tests; clears when polling stops.
- **Browser Interaction**: manual panel button for Conformance Suite `#runningTestBrowser`; opens native `.visitBtn`, `.visitBrowserApiBtn`, `#startBtn`, or QR Code `.qr[data-url]`. QR Code (`show_qr_code`) opens the URL for scanning and does **not** click `Proceed with test` / call `/visit` again after QR redirection (module would return error); `autoProceed` is skipped when `.qr` is present.
- **Dark theme**: extension dark mode is default; panel dark styling for `html.ch-dark #ch-panel`, chips, switches, timeline, status, history; can still toggle to light.

## 1.1.0 — 2026-12-05

- **Copy ids**: panel chips for `consentId`, `recurringConsentId` and `enrollmentId` found in the log.
- **Failure hints**: 💡 chip on failed/warning entries matching known FVP FAQ messages.
- **Root cause**: the first failed step is highlighted; later Cleanup failures are dimmed.
- **Copy evidence**: plan summary in Markdown (module, result, time, failing `fapi-id`s).
- **Config check**: alert chip when the plan config's `browser` block is malformed.
- **Fix manifest i18n keys**: renamed invalid `cfg_*` message keys (hyphens → underscores) in `_locales/en` and `_locales/pt_BR`; browsers can load the manifest again. Lookups sanitize `-` to `_`.
- **UX layout**: panel body is a flex column with uniform gap; no fixed-height/overflow clipping; actions full-width; nav 2×2; switches aligned; injected `cURL completo`/`fapi-id` compact inline matching native badges; `.labelCollection` flex-wrap; scroll on the main panel.

## 1.0.0 — 2026-12-01
First public release.

- Decoded JWTs, syntax-coloured JSON, full cURL export (mTLS included) and `fapi-id` copy.
- Side panel with step timeline, filters, follow-the-end, per-plan test history.
- Notifications when a test needs you, finishes or is interrupted.
- Auto-continue to the next test of the plan (only after `PASSED`).
- **Auto-proceed**: opens "Proceed with test" links in a new tab.
- **Stop test** button.
- Dark mode for all suite pages.
- Internationalisation: English and Brazilian Portuguese.

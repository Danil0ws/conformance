# Chrome Web Store listing

**Name:** Conformance Helper
**Category:** Developer Tools · **Language:** English (+ Português (Brasil))

**Summary (≤132):** Unofficial helper for the Open Finance Brasil conformance suite: decoded JWTs, cURL export, step timeline, alerts, auto-continue.

**Description**
Conformance Helper adds tools to the Open Finance Brasil functional conformance suite
(web.conformance.directory.openbankingbrasil.org.br):

- Decoded JWT header/payload in place, with copy buttons (JSON or original JWT)
- Syntax-coloured JSON
- Full cURL per request (mTLS included) and one-click `fapi-id` copy
- Side panel with the step timeline, filters and per-plan test history
- Desktop notifications when a test needs you, finishes or is interrupted
- Auto-continue to the next test (only after PASSED) and auto-open of "Proceed with test"
- Stop button, dark mode, English and Português (Brasil)

Everything runs locally in your browser. No servers, no analytics, no remote code.
Unofficial tool: not affiliated with Raidiam, the OpenID Foundation or Open Finance Brasil.

**Single purpose:** Improve usability of the Open Finance Brasil conformance suite web pages.

**Permission justifications**
- `storage`: saves switches (dark mode, auto options) and per-plan test history locally.
- `notifications`: alerts the user when a test needs action, finishes or is interrupted.
- Host `https://web.conformance.directory.openbankingbrasil.org.br/*`: the only site the
  extension runs on; it calls that site's own API with the user's session.
- Remote code: **No**. Data collected: **None**. Not sold or shared. Not used for unrelated purposes.

**Privacy policy URL:** https://github.com/Danil0ws/conformance/blob/main/PRIVACY.md
**Homepage / support:** https://github.com/Danil0ws/conformance

**Assets to upload (not generated here)**
- At least 1 screenshot, 1280×800 (or 640×400): panel + decoded JWT, dark mode, notification.
- Small promo tile 440×280 (optional but recommended).

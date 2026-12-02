# Conformance Helper

Chrome extension (Manifest V3) that makes the **Open Finance Brasil functional conformance
suite** easier to use: decoded JWTs, coloured JSON, cURL export, step timeline, desktop
notifications, auto-continue, auto-proceed, stop button and dark mode. English and
Brazilian Portuguese.

> Unofficial. Not affiliated with or endorsed by Raidiam, the OpenID Foundation or Open
> Finance Brasil.

- Details and usage (pt-BR): [`extension/README.md`](extension/README.md)
- [Privacy policy](PRIVACY.md) · [Changelog](CHANGELOG.md) · [License (MIT)](LICENSE)

## Develop

```bash
cd extension
npm test          # unit tests + manifest/i18n checks (Node >= 18)
npm run build     # tests + dist/conformance-helper-<version>.zip (needs `zip`)
```

Load unpacked: `chrome://extensions` → Developer mode → **Load unpacked** → `extension/`.

## Release

1. Bump `version` in `extension/manifest.json` **and** `extension/package.json` (a test checks they match).
2. Update `CHANGELOG.md`.
3. `npm run build` and upload the zip in the Chrome Web Store dashboard.
   Listing text and permission justifications: [`docs/store-listing.md`](docs/store-listing.md).

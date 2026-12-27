# Local editorial preview delivery

Implemented in the isolated Windows worktree on top of PR #1 head `995e4985ebbebff29a6fcbc90b7d09c3e4874bcb`. The original checkout was not edited. The remote head was checked again before delivery; no intervening remote commit or other local worktree on the feature branch was found. This is a point-in-time concurrency check, not an exclusive remote lock; normal push must reject a divergent remote head.

The delivered operator path is `node scripts/editorial-preview.mjs SHOW.json NEW.html`, followed by opening the generated file in a browser. The committed input is an explicitly synthetic `show`-shaped fixture, not a database export. Only selected editorial fields reach the HTML; no raw snapshot is embedded, hosted or fetched. Public Next/API/RSS/sitemap behavior and publication approval rules are unchanged. There is no real-source pilot or real draft export in this delivery.

Local verification:

- Four Node tests pass for empty drafts/states, bilingual content/evidence, malicious HTML/raw-content exclusion, and the actual exporter command including overwrite/invalid-input rejection.
- Four existing credential-policy tests pass; repository scanner reports zero findings.
- Chrome browser tests pass at 1440×1000 and iPhone 13 emulation. They invoke the actual exporter, open a `file:` URL, verify empty and populated drafts, visible escaped malicious markup, no script execution or network requests, and no horizontal overflow. Full-page screenshots were inspected for both sizes.
- Existing web lint, formatting, typecheck, 28 unit tests and production build pass. Browser runs use installed Chrome through `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`; the default Playwright browser was absent locally. CI installs Chromium as before.
- All 16 existing public browser tests pass against the actual built Next app and the suite's fixture API, including both locales, RSS/sitemap/robots, 404s and outage/retry. This is frontend regression coverage, not a live PostgreSQL/API test.

The machine has Node 25.2.1, rather than the documented Node 24 LTS; npm reports an engine warning for Vitest and 11 existing dependency audit findings (9 moderate, 2 critical). Next's build also reported a known vulnerability in the existing 16.4.2 version and initially stopped with `SecurityFatalError`; the subsequent build completed with an upgrade reminder. A security upgrade is recommended as separate maintenance. No dependency or lockfile was changed. CI uses Node 24.

The complete PostgreSQL/API editorial E2E was not run locally: SDK 10.0.402 required by `global.json` is absent (10.0.203 is installed) and Docker Desktop's Linux daemon is not running. The added CI assertion renders actual CLI `show` output after a synthetic save and checks both titles and raw-capture exclusion. Its result must be reported separately from local browser verification. No source ingestion, approval, publication, deployment or polling was performed locally.

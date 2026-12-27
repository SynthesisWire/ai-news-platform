# Compact home — local review and fictional density tests

This layout was prepared and reviewed locally from published source commit `bf3132e`. The user subsequently approved committing it, updating draft PR #2 and publishing the real five-item static home through the existing Pages branch. The local preview tool and fictional density scenarios remain test-only and are excluded from that deployment. Neither this preview nor the static release changes the backend or product PostgreSQL. The original checkout was not touched.

The current five approved v2 articles and their edition/source dates are unchanged. No additional research item was fetched, checked, written or published in this preview. Additional coverage is a separate editorial step; this sample must not suggest a complete feed or today's coverage.

## What changed locally

- The top is “Em destaque” / “Top Stories”, identified as “Panorama recente” / “Recent overview”. Up to four dated calls appear together, each with its existing impact text and topic. All cards share the same neutral background/border and title size; order supplies hierarchy. The former first-card green fill/top border came from a static class, not hover or focus. Separate `pilot/card-states.css` neutralizes it while keeping a visible, contrasting keyboard focus outline on the link. There is no carousel or hidden filler.
- Below it, the complete five-item feed is grouped by editorial date. A date group accepts any number of articles, rather than implicitly assuming one article per day. All five current items retain their actual distinct dates, existing article/source links and both languages.
- A TL;DR sits immediately after the overview calls and before “Últimas notícias” / “Latest News”: one short editorial paragraph of two sentences, 37 words in PT-BR and 35 in EN. It synthesizes context preservation, efficiency and evaluation limits without repeating titles or adding new findings. It is scoped to the five-item v2 selection and is not reused for fictional densities, subsets or future snapshots.
- Header links use “Em destaque” / “Top Stories” and “Últimas notícias” / “Latest News”. The briefs retain the two-column desktop structure with “O fato” / “The Development” and “Impacto” / “Impact”; on mobile they stack for reading. Edition dates and primary-source links stay visible.
- The date archive remains secondary and keyboard-operable. Empty and single-item states do not expand into an artificial hero or invented coverage.
- The pure home renderer is shared with local density tests. The normal public builder still accepts only the validated public snapshot. Neither snapshots, backend nor publication/review rules changed.

## Open the preview

From `src/frontend/apps/web`, with dependencies already installed:

```powershell
node tests/pilot/server.mjs
```

Open <http://127.0.0.1:3125/ai-news-platform/pt-BR/> or <http://127.0.0.1:3125/ai-news-platform/en/> in Codex's browser. This is a loopback GET/HEAD-only file server for local review. Stop its process to close the preview. It runs no API, source fetcher or database and never deploys. It builds temporary files and removes them when stopped normally.

To retain a local copy of the candidate files instead (from the repository root, using a new/empty output directory):

```powershell
node scripts/preview-pilot-layout.mjs .editorial/home-layout-preview-tldr
```

The output has separate sibling directories: `public/` contains only the 42 normal candidate files; `fixtures/` contains the fictional cases. The second directory must never be copied into a public deployment. Both are ignored local output; this command performs no Git or network action. The fixed Pages path prefix requires a local server for CSS/navigation when viewing the pages.

## Fictional densities, never news

`tests/fixtures/pilot-density.synthetic.json` is explicitly fictional, with a dummy date `2000-01-01`. The isolated local routes are:

- `/_layout-fixtures/zero/pt-BR/`: no items.
- `/_layout-fixtures/one/pt-BR/`: one item.
- `/_layout-fixtures/multiple/pt-BR/`: four items under one date.
- `/_layout-fixtures/dense/pt-BR/`: eight items under one date; only four calls in the top panel.

Each has an `en/` variant, an explicit fictional notice and its own local article/edition/topic links. Fictional text is not mixed with the real snapshot or dates. The preview tool alone reads this fixture; the public builder never imports it. Browser density tests skip when targeting a remote `PILOT_BASE_URL`.

## Verification performed

```powershell
# Repository root
node --test scripts/public-pilot.test.mjs scripts/pilot-layout-preview.test.mjs scripts/editorial-preview.test.mjs scripts/credential-policy.test.mjs
# src/frontend/apps/web
npx playwright test --config playwright.pilot.config.ts
npm run lint
npm run format:check
npm run typecheck
npm test
```

Local results with TL;DR and the approved newsroom labels: 16 Node/policy tests, 28 browser cases and 28 existing web unit tests passed, along with lint, formatting and types. Browser tests use installed Chrome and JavaScript disabled, at desktop/mobile sizes with additional 1024/360 px checks. They verify multiple calls with impact text inside the first viewport (four desktop, at least three mobile), consistent title sizes, dates, language switching, source/detail/edition/topic links, date grouping, keyboard archive access, no horizontal overflow, all 36 real localized paths, unchanged public snapshots, and private/API/fictional-route 404s. Fictional 0/1/4/8 densities pass separately in both languages. TL;DR checks assert its exact position between the two sections, one paragraph per language, word count, retained caveat and separate captures at desktop/mobile sizes. The navigation labels and two desktop brief columns are also asserted. Card-state tests check identical white backgrounds and neutral borders without hover/focus, an explicit keyboard focus ring with at least 3:1 contrast, and return to the neutral unfocused state. Mobile header/card spacing was tightened without removing text to retain the three-call first-screen check with the extra news link.

The actual local preview CLI was exercised. Its tests inspect all 42 public candidate files for absence of the fictional marker/routes and keep fixture pages in the sibling directory. Existing raw-content/credential/script exclusion tests also pass. PT desktop/mobile and EN captures were inspected. Source CI runs these checks before deployment; the public visitor suite runs afterward with the fictional density tests skipped. The final source/deployment SHAs and check URLs are recorded in PR #2 rather than inferred from local previews.

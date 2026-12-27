# Public static pilot

This pilot is a deliberately limited public projection of selected Daily AI Research Feed items, not the editorial application or a replacement backend. The existing .NET 10/Dapper/PostgreSQL and Next public site, RSS and sitemap remain intact. The private `show` preview stays local. The pilot publishes no database exports, review screen, credentials, raw source captures, copied paper text/figures, private feed pages or chat content. No ingestion, polling or publication of backend records is triggered.

## Content and provenance

`pilot/snapshots/v2.json` is the active versioned **public** contract, explicitly selected and rewritten for this release. `v1.json` remains unchanged and is still served at its original public path. Feed edition dates were verified against the connected feed's Published records. The five selected editions are 2026-12-19 (LiveSurvey), 2026-12-23 (Super-Mem), 2026-12-24 (Nested-MoE), 2026-12-25 (AVLecSumm) and 2026-12-26 (3DGameAgentBench). Only one item per edition is included. Missing dates are not invented or represented as empty editions. Source publication dates differ from edition dates; `sourceCheckedOn` records the latest primary-source check in this snapshot, not independent replication or a human-review event.

Primary-source checks:

- [LiveSurvey v1](https://arxiv.org/html/2612.27329v1): the update experiment is in **§4.5, Table 4**, rather than §6. It concerns adding one paper across 20 Bloom-Eval topics, compared with full regeneration of LiveSurvey itself. The public copy explicitly limits the comparison. Source date: [2026-12-16, v1](https://arxiv.org/abs/2612.27329v1).
- [3DGameAgentBench v1](https://arxiv.org/html/2612.41291v1), §§6.3–6.4: distinguish an earlier-test failure at delivery from a demonstrated regression over time. The copy states the unresolved group and the scope of targeted replay; it does not call 25/53 confirmed regressions. Source date: [2026-12-24, v1](https://arxiv.org/abs/2612.41291v1).
- [Super-Mem v1](https://arxiv.org/html/2612.34056v1), Experiments → LongMemEval-S, Table 2: checked the model-specific comparison and automatic evaluator. Source date: 2026-12-21.
- [Nested-MoE v1](https://arxiv.org/html/2612.37744v1), §4.3 and Appendix A.2: checked the routed-expert budget, benchmark mean and BF16 weight-memory scope. Source date: 2026-12-22.
- [AVLecSumm v1](https://arxiv.org/html/2612.40574v1), §3.2, §5.1 and Table 3: checked the speech-only omni-model comparison and language limits. Source date: 2026-12-24.

Both language variants are original short editorial summaries with explicit caveats. They are reports of author findings, not independent verification. Authorization to publish this selected static pilot does not alter mandatory human approval in the backend workflow. Every later content release requires deliberate human selection and publication authorization; there is no scheduled deployment.

The v2 release is authorized by the user's explicit request to extend and publish this pilot. Automated source checks and tests are not recorded as human scientific review or backend approval. The source PR stays draft for human review, while the separately authorized static release is published manually. Existing articles and edition memberships from v1 are asserted unchanged; the release does not silently revise their claims.

## Home reading order

The approved v2 home leads with a compact “Em destaque” / “Top Stories” panel containing up to four dated calls and their existing impact text. All cards have the same neutral background/border, with chronological order supplying hierarchy; keyboard focus uses a contrasting link outline rather than a persistent selected-card fill. There is no carousel. A single short TL;DR follows immediately (37 words in PT-BR, 35 in EN), synthesizing the five-item selection and preserving the limits of author-reported protocols. It is scoped to this v2 selection rather than automatically reused for future content.

“Últimas notícias” / “Latest News” follows the TL;DR, grouping every selected item by editorial date and supporting multiple articles within one date. Each brief reuses the approved `result` and `whyItMatters` fields under “O fato” / “The Development” and “Impacto” / “Impact”, links directly to its primary source, and offers “Details and limitations” at the existing article URL. Desktop retains two brief columns; mobile stacks them. All five real items still have their actual distinct edition dates; this sample is not presented as today's news or complete coverage. No article text, snapshot, reference, backend or edition URL changes. The date archive is secondary, keyboard-operable and linked from navigation. See [local review and density tests](local-home-layout-preview.md) for the isolated fictional 0/1/4/8-item cases, which are never included in the public artifact.

## Where these five items are persisted

For this pilot, the verified records are the committed public JSON snapshots and the generated static files on `gh-pages-pilot`. `scripts/build-public-pilot.mjs` reads the active JSON plus public styles, writes HTML/CSS/JSON, and has no database client, connection configuration, API call or ingestion/publication command. Neither the static content build nor its deployment has persisted these five items to a product PostgreSQL database.

The backend supports PostgreSQL persistence, but that capability and CI's synthetic database tests are not evidence that these real pilot items exist there. Repository inspection found no backend import of the pilot snapshot or these article IDs. The local API requires an explicit `ConnectionStrings__Postgres`; the development Compose stack provisions a separate local database and explicitly seeds synthetic demo data. At the home-correction check, this worktree had no local `.env` or configured product/test PostgreSQL connection variable. No known authorized product database was available for a read-only content query. No product database was started, queried, written or migrated for this investigation; CI's disposable synthetic test databases are separate. This establishes the pilot's static provenance, not the absence of independently imported copies in an external database. Such copies remain unverified until an authorized instance is identified.

## Reproduce and verify

From the repository root, using Node.js 24 LTS:

```powershell
# Output must be new or empty; the generator never cleans or overwrites it.
node scripts/build-public-pilot.mjs .editorial/pilot-public-v2
node --test scripts/public-pilot.test.mjs scripts/pilot-layout-preview.test.mjs scripts/editorial-preview.test.mjs
node scripts/check-credentials.mjs
cd src/frontend/apps/web
npx playwright test --config playwright.pilot.config.ts
# To test the deployed entry point as an unauthenticated visitor:
$env:PILOT_BASE_URL = 'https://synthesiswire.github.io/ai-news-platform/'
npx playwright test --config playwright.pilot.config.ts
```

The builder reads the active public snapshot, archived public v1 snapshot, existing public website CSS and pilot CSS. It has no network, database or environment dependency. Its closed schema rejects unknown fields at every level (including raw/private metadata), arbitrary URLs/credentials, markup, invalid dates and broken IDs. HTML fields are escaped. The v2 artifact contains 42 files: 38 HTML files (36 localized pages, entry and 404), CSS, two versioned public JSON files and `.nojekyll`. A footer link identifies the active public snapshot. The browser does not fetch snapshots or render untrusted input at runtime. No JavaScript, remote assets, forms or API route is shipped. A CSP restricts scripts/connections and canonical/language links retain `/ai-news-platform/`.

The Node tests check deterministic output, the release file allowlist, sensitive-content exclusion, internal link closure, qualified content, overview/TL;DR/feed/archive order and unchanged v1 articles/membership/archive bytes. They also exercise the preview CLI and assert its fictional files stay outside the 42-file public artifact. Browser tests exercise the actual generated files through a loopback file server at the Pages path prefix, then rerun against the public URL. Twelve visitor cases walk both languages in desktop/mobile sizes, verify four visible calls on desktop and at least three on mobile, the short localized TL;DR between sections, the fact/impact columns, full edition navigation, stable article identities, sources, keyboard archive access and all 36 localized paths/assets. Both public snapshots are compared with source data; private/API/fictional routes must return 404. Sixteen additional fictional-density cases run locally/CI only and skip on a public URL. The test server and fixtures are never included in the Pages artifact.

Local verification used installed Chrome. The Windows antivirus injects its own scripts into local HTTP responses; the browser suite explicitly runs with JavaScript disabled and checks that the static experience remains fully navigable without cross-origin requests. Artifact bytes are separately checked for absence of scripts. Antivirus settings were not changed. Full-page screenshots of desktop/mobile home and article views were inspected. CI runs the same tests on Chromium. Existing frontend lint, formatting, types and tests also apply.

## Dedicated GitHub Pages source

Initial v1 inspection found a public repository, `has_pages: false`, Pages GET returning 404, no `CNAME`, and no existing deployment branch/workflow. The established deployment source is **branch `gh-pages-pilot`, root `/`**, using branch-based Pages with `.nojekyll`. It began with the orphan static commit `e429e51` and is served at <https://synthesiswire.github.io/ai-news-platform/>. Later releases add normal fast-forward commits containing only generated public files; no source-tree history, `.editorial`, backend, tests, workflows or private input is copied. The source commit SHA belongs in the deploy commit message for traceability. No Pages setting needs to change for v2.

Before initial publication, recheck Pages and the remote branch. If either exists unexpectedly, stop and inspect; never replace another site or force push. Create the branch only from the audited artifact and configure Pages to that dedicated source with the repository Pages API. No repository visibility, permission, secret, paid plan, custom domain or main-branch merge is required. Verify the deployment build and public HTTPS URL, then rerun the visitor suite with `PILOT_BASE_URL`. A failed Pages permission/configuration check is a deployment blocker, not permission to use another service.

For updates, confirm the Pages source still matches `gh-pages-pilot:/` and fetch the current deployment head. Build into a new ignored directory and inspect the exact artifact tree using an isolated Git index. Create its commit with the current deployment head as parent, leaving the source worktree index intact. Recheck the remote head before a normal push; a concurrent update must cause a stop or non-fast-forward rejection. Validate source CI before deploying and the live visitor suite after Pages finishes. Never force push or merge the source PR as part of static publication.

During the final concurrency check GitHub reported PR #1 had already been merged externally by the repository owner at 2026-12-27 00:29:03 UTC (`5c7109e`). No merge was performed by this task. The resulting main tree was identical to the pilot's foundation commit `7d52085`; source work therefore continues on a new `feat/public-static-pilot` branch from that main head, rather than advancing the old feature branch or attempting to change the merged PR. Any new source PR remains draft; publishing the dedicated artifact does not merge it.

Rollback is manual: disable this new Pages site in repository Settings → Pages (unpublish); retain versioned source for audit. Later releases must be normal fast-forward commits on the deployment branch after validation and human authorization, never force pushes. The source PR can remain unmerged while the isolated artifact is served. No auto-deploy workflow is installed.

## Mapping to future PostgreSQL

This is a design input, not a migration. No SQL or migrations are executed by the pilot.

| Public snapshot | Candidate relational representation | Invariant learned from navigation |
| --- | --- | --- |
| `editions.id`, `date` | `editions(id, editorial_date, coverage)` | Editorial date is explicit and distinct from source date; selected coverage is visible. |
| `editions.articleIds` with array order | `edition_items(edition_id, article_id, position, publication_version_id)` | Many-to-many membership; a historical edition should pin an editorial version. |
| `articles.id`, `revision` | Existing canonical research-item identity plus immutable publication versions; public ID/slug maps to internal UUID | Identity is shared across languages and does not change on translation or reuse in another edition. |
| `pt-BR`, `en` | Locale publication renderings keyed by `(publication_version_id, locale)` | Required language variants preserve article and edition when switching. |
| `reference.id`, URL, version, date, locator | Canonical sources and immutable source-document versions; reference relation to claim/publication | Source version and evidence location remain inspectable; no raw capture in the public view. |
| `explanation`, `result`, `caveat`, `whyItMatters` | Versioned editorial rendering plus claims/evidence links | Reported results, limits and editorial relevance remain separate fields. |
| `topics`, `topicIds` | Topics and research-item/topic junction | Stable topic IDs support cross-edition discovery; translated labels are not identity. |
| `snapshotId`, `sourceCheckedOn` | Snapshot/release manifest and source-check event | Build/release date, source date, edition date and human approval must remain distinct. |

Decisions still requiring product validation include edition timezone, corrections/retractions, whether article URLs show latest or pinned versions, multilingual topic names, full versus selected edition coverage, and editorial approval metadata. Preserve existing immutable publication and human-review boundaries when designing that integration.

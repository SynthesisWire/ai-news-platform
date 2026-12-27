import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomBytes } from "node:crypto";
import { buildPilot, validateSnapshot, activeSnapshotPath } from "./build-public-pilot.mjs";

const snapshot = JSON.parse(readFileSync(activeSnapshotPath, "utf8"));
const original = JSON.parse(readFileSync("pilot/snapshots/v1.json", "utf8"));
test("public snapshot preserves dates, bilingual identity and qualified results", () => {
  validateSnapshot(snapshot);
  assert.deepEqual(snapshot.editions.map((e) => e.date), ["2026-12-19", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26"]);
  const [live, game] = snapshot.articles;
  assert.match(live.en.result, /1.62M versus 38.26M/);
  assert.match(live.en.result, /39k versus 989k/);
  assert.match(live.reference.locator, /4.5/);
  assert.match(game.en.result, /25 failed.*16 passed.*12 were unresolved/);
  assert.match(game.en.result, /20 model-test pairs from 18 deliveries confirmed no regressions/);
  const byId = (id) => snapshot.articles.find((a) => a.id === id);
  assert.match(byId("super-mem").en.result, /GPT-4.1-mini.*78.60%.*7.60 percentage points/);
  assert.match(byId("super-mem").en.caveat, /Automatic GPT-4o/);
  assert.match(byId("nested-moe").en.result, /half the routed experts.*97.1%.*nine benchmarks.*45.9% less BF16 weight memory/);
  assert.match(byId("nested-moe").en.caveat, /not total VRAM or throughput/);
  assert.match(byId("avlecsumm").en.result, /speech-only.*72.4%.*34.1%.*single-pass/);
  assert.match(byId("avlecsumm").en.caveat, /English and Korean/);
});
test("v2 preserves the first release's identities, articles and edition membership", () => {
  for (const a of original.articles) assert.deepEqual(snapshot.articles.find((entry) => entry.id === a.id), a);
  for (const e of original.editions) assert.deepEqual(snapshot.editions.find((entry) => entry.id === e.id), e);
});
test("rejects raw/private data, markup, credential links and broken relations", () => {
  for (const mutate of [
    (s) => { s.sourceText = "private"; },
    (s) => { s.articles[0].rawHtml = "private"; },
    (s) => { s.articles[0].en.title = "<script>alert(1)</script>"; },
    (s) => { s.articles[0].reference.url = `https://user:${randomBytes(16).toString("hex")}@arxiv.org/html/2612.27329v1`; },
    (s) => { s.articles[0].reference.url = "https://arxiv.org/html/2612.27329v1?token=private"; },
    (s) => { s.editions[0].articleIds = ["missing"]; },
    (s) => { s.articles[0].topicIds = ["missing"]; },
    (s) => { s.articles[0].reference.publishedOn = "2027-01-01"; },
    (s) => { delete s.articles[2]["pt-BR"].caveat; },
    (s) => { s.articles[2].en.caveat = ""; },
  ]) { const s = structuredClone(snapshot); mutate(s); assert.throws(() => validateSnapshot(s)); }
});
test("artifact is reproducible, linked under Pages prefix and contains only public files", () => {
  const dir = mkdtempSync(join(tmpdir(), "sw-public-"));
  try {
    const files = buildPilot(snapshot, join(dir, "a"));
    const again = buildPilot(snapshot, join(dir, "b"));
    assert.deepEqual(files, again);
    assert.equal(files.length, 42);
    assert.equal(readFileSync(join(dir, "a", "snapshots/v1.json"), "utf8"), JSON.stringify(original, null, 2) + "\n");
    const home = readFileSync(join(dir, "a", "pt-BR/index.html"), "utf8");
    assert.ok(home.includes("5 matérias"));
    assert.ok(!home.includes("Duas edições"));
    for (const file of files) {
      assert.ok(/^(?:[a-zA-Z0-9/.-]+\.html|assets\/site\.css|snapshots\/v[12]\.json|\.nojekyll)$/.test(file));
      const a = readFileSync(join(dir, "a", file), "utf8");
      assert.equal(a, readFileSync(join(dir, "b", file), "utf8"));
      assert.ok(!/sourceText|RAW_CAPTURE_SENTINEL|ConnectionStrings|POSTGRES_PASSWORD|app\.notion\.com|\.editorial\/|SYNTHETIC_DENSITY_FIXTURE|_layout-fixtures|<script|<form|<iframe|<img/i.test(a));
      if (!file.endsWith(".html")) continue;
      for (const [, url] of a.matchAll(/(?:href|src)="([^"]+)"/g)) {
        if (url === "#main" || url.startsWith("https://arxiv.org/") || url.startsWith("https://synthesiswire.github.io/")) continue;
        assert.ok(url.startsWith("/ai-news-platform/"), url);
        const path = url.split("#")[0].slice("/ai-news-platform/".length);
        assert.ok(files.includes(path.endsWith("/") || !path ? `${path}index.html` : path), url);
      }
    }
    assert.throws(() => buildPilot(snapshot, join(dir, "a")));
    assert.throws(() => buildPilot(snapshot, join(dir, "c"), "/../"));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test("both homes show four compact dated calls before a five-item chronological feed and archive", () => {
  const dir = mkdtempSync(join(tmpdir(), "sw-home-"));
  try {
    buildPilot(snapshot, dir);
    const orderedIds = ["3dgameagentbench", "avlecsumm", "nested-moe", "super-mem", "livesurvey"];
    for (const lang of ["pt-BR", "en"]) {
      const html = readFileSync(join(dir, lang, "index.html"), "utf8");
      assert.deepEqual([...html.matchAll(/data-pilot-item="([^"]+)"/g)].map((match) => match[1]), orderedIds);
      assert.deepEqual([...html.matchAll(/data-overview-item="([^"]+)"/g)].map((match) => match[1]), orderedIds.slice(0, 4));
      assert.equal((html.match(/class="pilot-news-item"/g) || []).length, 5);
      assert.equal((html.match(/data-feed-date=/g) || []).length, 5);
      assert.ok(html.indexOf('class="pilot-overview"') < html.indexOf('class="pilot-recent"'));
      assert.ok(html.indexOf('class="pilot-recent"') < html.indexOf('id="editions"'));
      assert.ok(html.includes("<details><summary>"));
      assert.ok(html.includes(lang === "en" ? "Top Stories" : "Em destaque"));
      assert.ok(html.includes(lang === "en" ? "Latest News" : "Últimas notícias"));
      assert.ok(html.includes(lang === "en" ? "The Development" : "O fato"));
      assert.ok(html.includes(lang === "en" ? ">Impact<" : ">Impacto<"));
      assert.ok(html.includes('class="pilot-overview"') && html.includes('class="pilot-tldr"') && html.includes('class="pilot-recent"'));
      assert.ok(!html.includes("Hoje") && !html.includes("Today") && !html.includes("pilot-feature"));
      assert.ok(!html.includes("SYNTHETIC_DENSITY_FIXTURE"));
      for (const a of snapshot.articles) {
        const escaped = (s) => s.replace(/'/g, "&#39;").replace(/&(?!(?:amp|#39);)/g, "&amp;");
        assert.ok(html.includes(escaped(a[lang].result)));
        assert.ok(html.includes(escaped(a[lang].whyItMatters)));
        assert.ok(html.includes(`href="${a.reference.url}"`));
        assert.ok(html.includes(`href="/ai-news-platform/${lang}/research/${a.id}/"`));
      }
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

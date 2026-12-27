import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomBytes } from "node:crypto";
import { buildPilot, validateSnapshot } from "./build-public-pilot.mjs";

const snapshot = JSON.parse(readFileSync("pilot/snapshots/v1.json", "utf8"));
test("public snapshot preserves dates, bilingual identity and qualified results", () => {
  validateSnapshot(snapshot);
  assert.deepEqual(snapshot.editions.map((e) => e.date), ["2026-12-19", "2026-12-26"]);
  const [live, game] = snapshot.articles;
  assert.match(live.en.result, /1.62M versus 38.26M/);
  assert.match(live.en.result, /39k versus 989k/);
  assert.match(live.reference.locator, /4.5/);
  assert.match(game.en.result, /25 failed.*16 passed.*12 were unresolved/);
  assert.match(game.en.result, /20 model-test pairs from 18 deliveries confirmed no regressions/);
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
  ]) { const s = structuredClone(snapshot); mutate(s); assert.throws(() => validateSnapshot(s)); }
});
test("artifact is reproducible, linked under Pages prefix and contains only public files", () => {
  const dir = mkdtempSync(join(tmpdir(), "sw-public-"));
  try {
    const files = buildPilot(snapshot, join(dir, "a"));
    const again = buildPilot(snapshot, join(dir, "b"));
    assert.deepEqual(files, again);
    for (const file of files) {
      assert.ok(/^(?:[a-zA-Z0-9/.-]+\.html|assets\/site\.css|snapshots\/v1\.json|\.nojekyll)$/.test(file));
      const a = readFileSync(join(dir, "a", file), "utf8");
      assert.equal(a, readFileSync(join(dir, "b", file), "utf8"));
      assert.ok(!/sourceText|RAW_CAPTURE_SENTINEL|ConnectionStrings|POSTGRES_PASSWORD|app\.notion\.com|\.editorial\/|<script|<form|<iframe|<img/i.test(a));
      if (!file.endsWith(".html")) continue;
      for (const [, url] of a.matchAll(/(?:href|src)="([^"]+)"/g)) {
        if (url === "#main" || url.startsWith("https://arxiv.org/") || url.startsWith("https://synthesiswire.github.io/")) continue;
        assert.ok(url.startsWith("/ai-news-platform/"), url);
        const path = url.slice("/ai-news-platform/".length);
        assert.ok(files.includes(path.endsWith("/") || !path ? `${path}index.html` : path), url);
      }
    }
    assert.throws(() => buildPilot(snapshot, join(dir, "a")));
    assert.throws(() => buildPilot(snapshot, join(dir, "c"), "/../"));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

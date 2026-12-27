import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { renderHome } from "./pilot-home.mjs";
import { densityFixturePath, fixtureSnapshot } from "./preview-pilot-layout.mjs";

const fixture = JSON.parse(readFileSync(densityFixturePath, "utf8"));
test("v2 TL;DR is one short localized paragraph immediately between overview and date feed", () => {
  const snapshot = JSON.parse(readFileSync("pilot/snapshots/v2.json", "utf8"));
  for (const locale of ["pt-BR", "en"]) {
    const html = renderHome(snapshot, locale);
    const section = html.match(/<section class="pilot-tldr"[^>]*><h2[^>]*>TL;DR<\/h2><p>([^<]+)<\/p><\/section>/);
    assert.ok(section);
    const words = section[1].trim().split(/\s+/);
    assert.ok(words.length >= 30 && words.length <= 40);
    assert.ok(html.includes(`</section>${section[0]}<section class="pilot-recent"`));
    assert.ok(html.indexOf('class="pilot-overview"') < html.indexOf('class="pilot-tldr"'));
    assert.ok(!/Today|Hoje|3DGameAgentBench|AVLecSumm|Nested-MoE|Super-Mem|LiveSurvey/.test(section[1]));
    assert.ok(section[1].includes(locale === "en" ? "authors’ protocols" : "protocolos dos autores"));
    assert.ok(section[1].includes(locale === "en" ? "general reliability" : "confiabilidade geral"));
  }
  assert.ok(!renderHome(fixtureSnapshot(fixture, 4), "en").includes('class="pilot-tldr"'));
  const unrelated = structuredClone(snapshot);
  unrelated.snapshotId = "synthesiswire-public-pilot-v3";
  assert.ok(!renderHome(unrelated, "en").includes('class="pilot-tldr"'));
});
test("isolated fictional densities render zero, one and multiple items without invented fillers", () => {
  for (const scenario of fixture.scenarios) for (const locale of ["pt-BR", "en"]) {
    const html = renderHome(fixtureSnapshot(fixture, scenario.count), locale, `/_layout-fixtures/${scenario.id}/`);
    assert.equal((html.match(/data-overview-item=/g) || []).length, Math.min(4, scenario.count));
    assert.equal((html.match(/data-pilot-item=/g) || []).length, scenario.count);
    assert.equal((html.match(/data-feed-date=/g) || []).length, scenario.count ? 1 : 0);
    if (scenario.count === 0) assert.ok(html.includes('role="status"'));
    assert.ok(!html.includes("Hoje") && !html.includes("Today"));
  }
});
test("actual local preview command isolates fictional pages outside the 42-file public artifact", () => {
  const dir = mkdtempSync(join(tmpdir(), "sw-layout-cli-"));
  try {
    const result = spawnSync(process.execPath, ["scripts/preview-pilot-layout.mjs", dir], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    const files = readdirSync(join(dir, "public"), { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
    assert.equal(files.length, 42);
    for (const file of files) {
      const text = readFileSync(join(file.parentPath, file.name), "utf8");
      assert.ok(!text.includes(fixture.marker));
      assert.ok(!text.includes("/_layout-fixtures/"));
    }
    for (const s of fixture.scenarios) for (const l of ["pt-BR", "en"]) {
      const html = readFileSync(join(dir, "fixtures", s.id, l, "index.html"), "utf8");
      assert.ok(html.includes(fixture.marker));
      assert.ok(html.includes(l === "en" ? "FICTIONAL FIXTURE" : "FIXTURE FICTÍCIA"));
      assert.ok(html.includes(`lang="${l}"`));
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

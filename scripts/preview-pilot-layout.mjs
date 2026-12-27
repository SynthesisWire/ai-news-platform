// Local preview/test tool only. Never imported by the public artifact builder.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { buildPilot, activeSnapshotPath } from "./build-public-pilot.mjs";
import { renderHome } from "./pilot-home.mjs";

export const densityFixturePath = "tests/fixtures/pilot-density.synthetic.json";
const escape = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export function fixtureSnapshot(fixture, count) {
  const articles = Array.from({ length: count }, (_, i) => {
    const template = fixture.templates[i % fixture.templates.length];
    const a = { id: `fixture-item-${i + 1}`, topicIds: ["fictional-topic"], reference: { title: "Fictional source for layout test", url: "https://example.org/" } };
    for (const l of ["pt-BR", "en"]) a[l] = { title: `${template[l].title} · ${i + 1}`, result: fixture.notice[l], whyItMatters: template[l].impact, caveat: fixture.notice[l] };
    return a;
  });
  return { articles, topics: [{ id: "fictional-topic", "pt-BR": "Assunto fictício", en: "Fictional topic" }], editions: [{ date: fixture.date, articleIds: articles.map((a) => a.id) }] };
}

export function buildLayoutPreview(output) {
  const out = resolve(output);
  assert.ok(!existsSync(out) || readdirSync(out).length === 0, "Use a new or empty preview directory.");
  const publicFiles = buildPilot(JSON.parse(readFileSync(activeSnapshotPath, "utf8")), join(out, "public"));
  const fixture = JSON.parse(readFileSync(densityFixturePath, "utf8"));
  const put = (file, html) => { const path = join(out, "fixtures", file); mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, html, { flag: "wx" }); };
  for (const scenario of fixture.scenarios) {
    const s = fixtureSnapshot(fixture, scenario.count), base = `/_layout-fixtures/${scenario.id}/`;
    for (const locale of ["pt-BR", "en"]) {
      const other = locale === "en" ? "pt-BR" : "en";
      const wrap = (body, suffix = "") => `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; base-uri 'none'; form-action 'none'"><title>FICTIONAL ${scenario.id} · local layout preview</title><link rel="stylesheet" href="/ai-news-platform/assets/site.css"></head><body class="pilot-home-page"><header class="shell"><p data-fixture-notice style="padding:12px;border:2px solid #a96425">${escape(fixture.notice[locale])} · ${fixture.marker} · ${scenario.count}</p><a data-language href="${base}${other}/${suffix}" lang="${other}">${other}</a> · <a href="/ai-news-platform/${locale}/">${locale === "en" ? "Real snapshot preview" : "Prévia do snapshot real"}</a></header><main class="shell">${body}</main></body></html>`;
      put(`${scenario.id}/${locale}/index.html`, wrap(renderHome(s, locale, base)));
      for (const a of s.articles) put(`${scenario.id}/${locale}/research/${a.id}/index.html`, wrap(`<h1>${escape(a[locale].title)}</h1><p>${escape(fixture.notice[locale])}</p><p><a href="${base}${locale}/">${locale === "en" ? "Back to fixture" : "Voltar à fixture"}</a></p>`, `research/${a.id}/`));
      put(`${scenario.id}/${locale}/editions/${fixture.date}/index.html`, wrap(`<h1>${fixture.date}</h1><p>${escape(fixture.notice[locale])}</p><a href="${base}${locale}/">${locale === "en" ? "Back to fixture" : "Voltar à fixture"}</a>`, `editions/${fixture.date}/`));
      put(`${scenario.id}/${locale}/topics/fictional-topic/index.html`, wrap(`<h1>${escape(s.topics[0][locale])}</h1><p>${escape(fixture.notice[locale])}</p><a href="${base}${locale}/">${locale === "en" ? "Back to fixture" : "Voltar à fixture"}</a>`, "topics/fictional-topic/"));
    }
  }
  return { publicFiles, fixtureScenarios: fixture.scenarios.length };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [output] = process.argv.slice(2);
  assert.ok(output, "Usage: node scripts/preview-pilot-layout.mjs NEW_LOCAL_DIRECTORY");
  const result = buildLayoutPreview(output);
  console.log(`Local preview: ${result.publicFiles.length} public files in public/; ${result.fixtureScenarios} clearly fictional scenarios in separate fixtures/. Nothing published.`);
}

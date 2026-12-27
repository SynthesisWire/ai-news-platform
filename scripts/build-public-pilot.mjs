import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

export const locales = ["pt-BR", "en"];
export const activeSnapshotPath = "pilot/snapshots/v2.json";
const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const keys = (o, expected) => assert.deepEqual(Object.keys(o).sort(), [...expected].sort(), "Unexpected public snapshot fields");
const token = (s) => assert.match(s, /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/);
const date = (s) => { assert.match(s, /^\d{4}-\d{2}-\d{2}$/); assert.equal(new Date(s).toISOString().slice(0, 10), s); };
const unique = (xs) => assert.equal(new Set(xs).size, xs.length);
const text = (s) => { assert.equal(typeof s, "string"); assert.ok(s.length > 0 && s.length <= 1000); assert.ok(!/[<>\u0000-\u001f]/.test(s)); };
export function validateSnapshot(s) {
  keys(s, ["schemaVersion", "snapshotId", "sourceCheckedOn", "coverage", "editions", "topics", "articles"]);
  assert.equal(s.schemaVersion, 1); assert.match(s.snapshotId, /^synthesiswire-public-pilot-v[1-9]\d*$/); date(s.sourceCheckedOn); assert.equal(s.coverage, "selected-items");
  for (const group of [s.editions, s.topics, s.articles]) { assert.ok(group.length > 0); unique(group.map((x) => x.id)); }
  unique(s.editions.map((x) => x.date));
  for (const t of s.topics) { keys(t, ["id", ...locales]); token(t.id); locales.forEach((l) => text(t[l])); }
  for (const a of s.articles) {
    keys(a, ["id", "revision", "topicIds", "reference", ...locales]); token(a.id); assert.ok(Number.isInteger(a.revision) && a.revision > 0);
    assert.ok(a.topicIds.length); unique(a.topicIds); a.topicIds.forEach((id) => assert.ok(s.topics.some((t) => t.id === id)));
    const r = a.reference; keys(r, ["id", "title", "url", "version", "publishedOn", "locator"]); token(r.id); text(r.title); date(r.publishedOn); text(r.locator);
    assert.match(r.version, /^v[1-9]\d*$/); assert.match(r.url, new RegExp(`^https://arxiv\\.org/html/\\d{4}\\.\\d{4,5}${r.version}$`));
    for (const l of locales) { keys(a[l], ["title", "explanation", "result", "caveat", "whyItMatters"]); Object.values(a[l]).forEach(text); }
    assert.ok(s.editions.some((e) => e.articleIds.includes(a.id)), "Every public article belongs to an edition");
  }
  for (const e of s.editions) { keys(e, ["id", "date", "articleIds"]); token(e.id); date(e.date); assert.equal(e.id, `daily-${e.date}`); assert.ok(e.articleIds.length); unique(e.articleIds); e.articleIds.forEach((id) => { const a = s.articles.find((x) => x.id === id); assert.ok(a); assert.ok(a.reference.publishedOn <= e.date); }); }
  return s;
}

const copy = {
  "pt-BR": { editions: "Edições", topics: "Tópicos", about: "Sobre o piloto", heading: "Pesquisa com contexto. Evidência à vista.", intro: "Um recorte do Daily AI Research Feed, com resultados e limites lado a lado. Edições selecionadas; não é um arquivo diário completo.", pilot: "Piloto público estático · seleção editorial", read: "Ler análise", result: "Resultado reportado", caveat: "Ressalva", matters: "Por que importa", source: "Fonte primária", sourceDate: "Data da fonte", checked: "Fontes conferidas até", selected: "Seleção da edição", earlier: "← Edição anterior disponível", later: "Próxima edição disponível →", back: "Todas as edições", articles: "Artigos", version: "Versão editorial", aboutText: "Este piloto apresenta redação própria sobre fontes públicas. Datas de edição vêm do feed; datas de fonte são separadas. Resultados são relatos dos autores, sem replicação independente. Cada edição contém apenas itens selecionados. A navegação valida a leitura entre edições, artigos e idiomas. Novas edições dependem de seleção e aprovação humanas. Não há atualização automática.", footer: "SynthesisWire · Leitura informada por fontes. Sem replicação independente.", skip: "Pular para o conteúdo" },
  en: { editions: "Editions", topics: "Topics", about: "About the pilot", heading: "Research in context. Evidence in view.", intro: "A selection from the Daily AI Research Feed, with results and limits side by side. Selected editions, not a complete daily archive.", pilot: "Static public pilot · editorial selection", read: "Read analysis", result: "Reported result", caveat: "Caveat", matters: "Why it matters", source: "Primary source", sourceDate: "Source date", checked: "Sources checked through", selected: "Edition selection", earlier: "← Previous available edition", later: "Next available edition →", back: "All editions", articles: "Articles", version: "Editorial version", aboutText: "This pilot provides original writing about public sources. Edition dates come from the feed; source dates are separate. Results are author reports without independent replication. Each edition contains selected items only. Navigation tests reading across editions, articles and languages. New editions require human selection and approval. There is no automatic updating.", footer: "SynthesisWire · Source-informed reading. No independent replication.", skip: "Skip to content" },
};
const homeCopy = {
  "pt-BR": { home: "Início", archive: "Arquivo por data", featured: "Destaque editorial", recent: "Mais recentes", changed: "O que mudou", details: "Detalhes e limitações", openArchive: "Ver as edições disponíveis", edition: "Edição do feed" },
  en: { home: "Home", archive: "Archive by date", featured: "Editorial highlight", recent: "Latest research", changed: "What changed", details: "Details and limitations", openArchive: "Browse available editions", edition: "Feed edition" },
};

export function buildPilot(snapshot, output, basePath = "/ai-news-platform/") {
  const s = validateSnapshot(snapshot);
  const snapshotFile = `snapshots/${s.snapshotId.split("-").at(-1)}.json`;
  assert.match(basePath, /^\/(?:[a-zA-Z0-9-]+\/)*$/);
  const out = resolve(output);
  assert.ok(!existsSync(out) || readdirSync(out).length === 0, "Use a new or empty output directory");
  const files = new Map();
  const href = (path = "") => `${basePath}${path}`;
  const link = (path, label, cls = "") => `<a class="${cls}" href="${href(path)}">${escape(label)}</a>`;
  const editions = [...s.editions].sort((a, b) => b.date.localeCompare(a.date));
  const recent = [];
  for (const e of editions) for (const id of e.articleIds) {
    if (!recent.some((item) => item.article.id === id)) recent.push({ article: s.articles.find((a) => a.id === id), date: e.date });
  }
  const articlePath = (l, a) => `${l}/research/${a.id}/`;
  const editionPath = (l, e) => `${l}/editions/${e.date}/`;
  const tags = (l, a) => `<div class="pilot-tags">${a.topicIds.map((id) => link(`${l}/topics/${id}/`, s.topics.find((t) => t.id === id)[l])).join("")}</div>`;
  const card = (l, a) => `<article class="pilot-card">${tags(l, a)}<h3>${link(articlePath(l, a), a[l].title)}</h3><p>${escape(a[l].explanation)}</p><p class="pilot-card-limit"><strong>${copy[l].caveat}:</strong> ${escape(a[l].caveat)}</p>${link(articlePath(l, a), `${copy[l].read} ↗`, "pilot-read")}</article>`;
  const cards = (l, ids) => `<div class="pilot-grid">${ids.map((id) => card(l, s.articles.find((a) => a.id === id))).join("")}</div>`;
  const brief = (l, item, featured = false) => {
    const a = item.article, v = a[l], c = copy[l], h = homeCopy[l], heading = featured ? "h1" : "h3";
    return `<article class="${featured ? "pilot-feature" : "pilot-news-item"}" data-pilot-item="${a.id}"><div class="pilot-news-meta">${tags(l, a)}<span>${h.edition} <time datetime="${item.date}">${item.date}</time></span></div><${heading}>${link(articlePath(l, a), v.title)}</${heading}><div class="pilot-brief-body"><div><h${featured ? "2" : "4"}>${h.changed}</h${featured ? "2" : "4"}><p>${escape(v.result)}</p></div><div class="pilot-brief-why"><h${featured ? "2" : "4"}>${c.matters}</h${featured ? "2" : "4"}><p>${escape(v.whyItMatters)}</p></div></div><div class="pilot-news-links"><a href="${a.reference.url}" rel="noreferrer noopener" aria-label="${c.source}: ${escape(a.reference.title)}">${c.source} ↗</a>${link(articlePath(l, a), h.details + " →")}</div></article>`;
  };
  function page(l, path, title, body) {
    const c = copy[l], h = homeCopy[l], other = l === "en" ? "pt-BR" : "en", otherPath = path.replace(new RegExp(`^${l}/`), `${other}/`);
    const canonical = `https://synthesiswire.github.io${href(path)}`;
    const html = `<!doctype html><html lang="${l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${escape(c.intro)}"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'"><meta name="referrer" content="no-referrer"><title>${escape(title)} · SynthesisWire</title><link rel="canonical" href="${canonical}"><link rel="alternate" hreflang="${other}" href="https://synthesiswire.github.io${href(otherPath)}"><link rel="stylesheet" href="${href("assets/site.css")}"></head><body><a class="skip-link" href="#main">${c.skip}</a><header class="pilot-header shell"><a class="pilot-brand" href="${href(`${l}/`)}">SynthesisWire<span>01 · EDITORIAL INTELLIGENCE</span></a><nav aria-label="${l === "en" ? "Main navigation" : "Navegação principal"}">${link(`${l}/`, h.home)}${link(`${l}/#editions`, h.archive)}${link(`${l}/topics/`, c.topics)}${link(`${l}/about/`, c.about)}<a data-language href="${href(otherPath)}" lang="${other}" hreflang="${other}">${other === "en" ? "EN" : "PT-BR"}</a></nav></header><main id="main" class="shell"><div class="pilot-label">${c.pilot}</div>${body}</main><footer class="shell pilot-footer"><p>${c.footer}</p><p><a data-snapshot href="${href(snapshotFile)}">${escape(s.snapshotId)}</a> · ${c.checked} ${s.sourceCheckedOn}</p></footer></body></html>`;
    files.set(`${path}index.html`, html);
  }
  for (const l of locales) {
    const c = copy[l], h = homeCopy[l];
    page(l, `${l}/`, h.home, `<section class="pilot-home-lead" aria-label="${h.featured}"><p class="pilot-kicker">${h.featured}</p>${brief(l, recent[0], true)}</section><section class="pilot-recent" aria-labelledby="recent-heading"><div class="pilot-section-title"><h2 id="recent-heading">${h.recent}</h2><span>${s.editions.length.toString().padStart(2, "0")} ${c.editions.toLowerCase()} · ${s.articles.length.toString().padStart(2, "0")} ${c.articles.toLowerCase()}</span></div>${recent.slice(1).map((item) => brief(l, item)).join("")}</section><section id="editions" class="pilot-date-archive" aria-labelledby="archive-heading"><h2 id="archive-heading">${h.archive}</h2><p>${c.intro}</p><details><summary>${h.openArchive}</summary><ul>${editions.map((e) => `<li>${link(editionPath(l, e), e.date)} <span>${c.selected}</span></li>`).join("")}</ul></details></section>`);
    for (let i = 0; i < editions.length; i++) {
      const e = editions[i];
      page(l, editionPath(l, e), `${c.editions} · ${e.date}`, `<p class="pilot-breadcrumb">${link(`${l}/`, c.back)}</p><h1>${e.date}</h1><p class="pilot-deck">${c.selected} · Daily AI Research Feed</p>${cards(l, e.articleIds)}<nav class="pilot-pagination" aria-label="${c.editions}">${editions[i + 1] ? link(editionPath(l, editions[i + 1]), c.earlier) : "<span></span>"}${editions[i - 1] ? link(editionPath(l, editions[i - 1]), c.later) : ""}</nav>`);
    }
    for (const a of s.articles) {
      const r = a.reference, v = a[l];
      page(l, articlePath(l, a), v.title, `<p class="pilot-breadcrumb">${link(`${l}/`, c.back)}</p><div class="pilot-article-header">${tags(l, a)}<h1>${escape(v.title)}</h1><p class="pilot-deck">${escape(v.explanation)}</p><p>${c.selected}: ${s.editions.filter((e) => e.articleIds.includes(a.id)).map((e) => link(editionPath(l, e), e.date)).join(" · ")}</p></div><div class="pilot-reading"><section><h2>${c.result}</h2><p>${escape(v.result)}</p></section><aside class="pilot-caveat"><h2>${c.caveat}</h2><p>${escape(v.caveat)}</p></aside><section><h2>${c.matters}</h2><p>${escape(v.whyItMatters)}</p></section><section class="pilot-source"><h2>${c.source}</h2><a href="${r.url}" rel="noreferrer noopener">${escape(r.title)} ↗</a><dl><dt>arXiv</dt><dd>${escape(r.id)} · ${r.version}</dd><dt>${c.sourceDate}</dt><dd><time datetime="${r.publishedOn}">${r.publishedOn}</time></dd><dt>${l === "en" ? "Evidence location" : "Local da evidência"}</dt><dd>${escape(r.locator)}</dd><dt>${c.checked}</dt><dd>${s.sourceCheckedOn}</dd><dt>${c.version}</dt><dd>${a.revision} · ${escape(a.id)}</dd></dl></section></div>`);
    }
    page(l, `${l}/topics/`, c.topics, `<h1>${c.topics}</h1><div class="pilot-topic-list">${s.topics.map((t) => link(`${l}/topics/${t.id}/`, t[l])).join("")}</div>`);
    for (const t of s.topics) page(l, `${l}/topics/${t.id}/`, t[l], `<p class="pilot-breadcrumb">${link(`${l}/topics/`, c.topics)}</p><h1>${escape(t[l])}</h1>${cards(l, s.articles.filter((a) => a.topicIds.includes(t.id)).map((a) => a.id))}`);
    page(l, `${l}/about/`, c.about, `<h1>${c.about}</h1><div class="pilot-reading"><p>${c.aboutText}</p><p>${escape(s.snapshotId)} · ${c.checked} ${s.sourceCheckedOn}</p>${link(`${l}/`, c.back)}</div>`);
  }
  files.set("index.html", `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SynthesisWire · Editorial Intelligence</title><meta http-equiv="refresh" content="0;url=${href("pt-BR/")}"></head><body>${link("pt-BR/", "SynthesisWire · Português")}${link("en/", "English")}</body></html>`);
  files.set("404.html", `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>404 · SynthesisWire</title></head><body><h1>404</h1><p>Página não encontrada / Page not found</p>${link("pt-BR/", "Edições")}${link("en/", "Editions")}</body></html>`);
  // Reuse the existing website's identity and design tokens, without shipping its runtime.
  files.set("assets/site.css", readFileSync("src/frontend/apps/web/app/globals.css", "utf8") + "\n" + readFileSync("pilot/pilot.css", "utf8"));
  if (snapshotFile !== "snapshots/v1.json") {
    const archive = validateSnapshot(JSON.parse(readFileSync("pilot/snapshots/v1.json", "utf8")));
    files.set("snapshots/v1.json", JSON.stringify(archive, null, 2) + "\n");
  }
  files.set(snapshotFile, JSON.stringify(s, null, 2) + "\n");
  files.set(".nojekyll", "");
  for (const [name, body] of files) { const path = join(out, name); mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, body, { flag: "wx" }); }
  return [...files.keys()];
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [output = ".pilot-public", base = "/ai-news-platform/"] = process.argv.slice(2);
  const s = JSON.parse(readFileSync(activeSnapshotPath, "utf8"));
  console.log(`Built ${buildPilot(s, output, base).length} public files from ${s.snapshotId}.`);
}

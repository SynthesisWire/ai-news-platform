// Pure presentation: production snapshots are validated by the caller.
// Synthetic density fixtures call this renderer only from the local preview tool.
const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const labels = {
  "pt-BR": { title: "Em destaque", panorama: "Panorama recente", scope: "Itens selecionados, com datas de edição. Este recorte não representa cobertura completa.", feed: "Últimas notícias", impact: "Impacto", changed: "O fato", source: "Fonte primária", details: "Detalhes e limitações", archive: "Arquivo por data", browse: "Ver as edições disponíveis", edition: "Edição do feed", empty: "Nenhum item selecionado para este panorama.", emptyFeed: "Nenhuma matéria disponível neste recorte.", emptyArchive: "Nenhuma edição disponível.", count: (n) => `${n} ${n === 1 ? "matéria" : "matérias"}` },
  en: { title: "Top Stories", panorama: "Recent overview", scope: "Selected items with edition dates. This selection does not represent complete coverage.", feed: "Latest News", impact: "Impact", changed: "The Development", source: "Primary source", details: "Details and limitations", archive: "Archive by date", browse: "Browse available editions", edition: "Feed edition", empty: "No items selected for this overview.", emptyFeed: "No articles available in this selection.", emptyArchive: "No editions available.", count: (n) => `${n} ${n === 1 ? "article" : "articles"}` },
};
// Draft synthesis for this local preview, scoped to the existing five-item v2.
const editorialTldr = {
  "pt-BR": "Neste recorte, o desafio comum é preservar contexto ao atualizar, comprimir e avaliar sistemas. Os resultados sugerem caminhos para reduzir custos e manter informação, mas dependem dos protocolos dos autores; passar em testes não prova confiabilidade geral.",
  en: "Across this selection, preserving context matters when updating, compressing and evaluating systems. The results suggest ways to reduce costs and retain information, but depend on the authors’ protocols; passing tests does not establish general reliability.",
};
const summarizedIds = ["3dgameagentbench", "avlecsumm", "livesurvey", "nested-moe", "super-mem"];

export function renderHome(snapshot, locale, basePath = "/ai-news-platform/") {
  const c = labels[locale];
  if (!c) throw new Error("Unsupported home locale.");
  const link = (path, title, extra = "") => `<a href="${escape(basePath + path)}" ${extra}>${escape(title)}</a>`;
  const articleLink = (a, title = a[locale].title) => link(`${locale}/research/${a.id}/`, title);
  const editions = [...snapshot.editions].sort((a, b) => b.date.localeCompare(a.date));
  const byId = new Map(snapshot.articles.map((a) => [a.id, a]));
  const topics = new Map(snapshot.topics.map((t) => [t.id, t]));
  const recent = [];
  for (const e of editions) for (const id of e.articleIds) {
    if (byId.has(id) && !recent.some((item) => item.article.id === id)) recent.push({ article: byId.get(id), date: e.date });
  }
  const tags = (a) => `<div class="pilot-tags">${a.topicIds.map((id) => link(`${locale}/topics/${id}/`, topics.get(id)?.[locale] ?? id)).join("")}</div>`;
  const source = (a) => {
    try {
      const u = new URL(a.reference.url);
      if (u.protocol !== "https:" || u.username || u.password || u.search || u.hash) return "";
      return `<a href="${escape(u.href)}" rel="noreferrer noopener" aria-label="${c.source}: ${escape(a.reference.title)}">${c.source} ↗</a>`;
    } catch { return ""; }
  };
  const signal = ({ article: a, date }, i) => `<article class="pilot-signal${i === 0 ? " pilot-signal-first" : ""}" data-overview-item="${escape(a.id)}"><div class="pilot-signal-meta"><time datetime="${escape(date)}">${escape(date)}</time>${tags(a)}</div><h2>${articleLink(a)}</h2><p class="pilot-signal-impact"><span class="sr-only">${c.impact}: </span>${escape(a[locale].whyItMatters)}</p></article>`;
  const brief = (a) => `<article class="pilot-news-item" data-pilot-item="${escape(a.id)}">${tags(a)}<h4>${articleLink(a)}</h4><div class="pilot-brief-body"><div><h5>${c.changed}</h5><p>${escape(a[locale].result)}</p></div><div class="pilot-brief-why"><h5>${c.impact}</h5><p>${escape(a[locale].whyItMatters)}</p></div></div><div class="pilot-news-links">${source(a)}${articleLink(a, `${c.details} →`)}</div></article>`;
  const days = editions.filter((e) => e.articleIds.some((id) => byId.has(id)));
  const hasV2Selection = snapshot.snapshotId === "synthesiswire-public-pilot-v2" && JSON.stringify([...byId.keys()].sort()) === JSON.stringify(summarizedIds);
  const tldr = hasV2Selection ? `<section class="pilot-tldr" aria-labelledby="tldr-heading"><h2 id="tldr-heading">TL;DR</h2><p>${escape(editorialTldr[locale])}</p></section>` : "";
  return `<section class="pilot-overview" aria-labelledby="overview-title"><div class="pilot-overview-heading"><div><p class="pilot-kicker">${c.panorama}</p><h1 id="overview-title">${c.title}</h1></div><p>${c.scope}</p></div>${recent.length ? `<div class="pilot-signal-grid">${recent.slice(0, 4).map(signal).join("")}</div>` : `<p class="pilot-empty" role="status">${c.empty}</p>`}</section>${tldr}<section class="pilot-recent" aria-labelledby="recent-heading"><div class="pilot-section-title"><h2 id="recent-heading">${c.feed}</h2><span>${c.count(snapshot.articles.length)}</span></div>${days.length ? days.map((e) => `<section class="pilot-feed-day" data-feed-date="${escape(e.date)}" aria-labelledby="day-${escape(e.date)}"><div class="pilot-feed-date"><h3 id="day-${escape(e.date)}">${link(`${locale}/editions/${e.date}/`, e.date)}</h3><span>${c.count(e.articleIds.filter((id) => byId.has(id)).length)}</span></div><div class="pilot-day-items">${e.articleIds.filter((id) => byId.has(id)).map((id) => brief(byId.get(id))).join("")}</div></section>`).join("") : `<p class="pilot-empty">${c.emptyFeed}</p>`}</section><section id="editions" class="pilot-date-archive" aria-labelledby="archive-heading"><h2 id="archive-heading">${c.archive}</h2><details><summary>${c.browse}</summary>${editions.length ? `<ul>${editions.map((e) => `<li>${link(`${locale}/editions/${e.date}/`, e.date)}<span>${c.edition}</span></li>`).join("")}</ul>` : `<p>${c.emptyArchive}</p>`}</details></section>`;
}

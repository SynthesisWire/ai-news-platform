import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { pathToFileURL } from "node:url";

const escape = (value) => typeof value === "string" || typeof value === "number"
  ? String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]) : "—";
const list = (values) => Array.isArray(values) ? values : [];
function sourceLink(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return "URL indisponível / unavailable";
    return `<a href="${escape(url.href)}" rel="noreferrer noopener" target="_blank">${escape(url.href)}</a>`;
  } catch { return "URL indisponível / unavailable"; }
}

// Deliberate field allowlist: never serialize the input, sourceText or capture bytes.
export function renderPreview(input) {
  if (!input || typeof input !== "object" || !input.draft || typeof input.draft !== "object") throw new Error("Expected JSON from editorial show.");
  const draft = input.draft;
  const content = input.content;
  const state = ["Draft", "InReview", "Reviewed", "Published"].includes(draft.state) ? draft.state : "Unknown";
  const locale = (key, lang, label) => {
    const value = content?.[key];
    return `<article lang="${lang}"><p class="eyebrow">${label}</p>${value ? `<h2>${escape(value.title)}</h2><p>${escape(value.summary)}</p><h3>${lang === "en" ? "Why it matters" : "Por que importa"}</h3><p>${escape(value.whyItMatters)}</p><h3>${lang === "en" ? "Limitations" : "Ressalvas"}</h3><ul>${list(value.limitations).map((x) => `<li>${escape(x)}</li>`).join("")}</ul>` : "<h2>Sem conteúdo / No content</h2><p>Aguardando redação humana / Awaiting human authorship.</p>"}</article>`;
  };
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; object-src 'none'"><title>SynthesisWire · Prévia editorial local</title><style>
  *{box-sizing:border-box}body{margin:0;background:#f4f3ed;color:#20241f;font:17px/1.65 system-ui,sans-serif}header,main,footer{max-width:1200px;margin:auto;padding:28px}header{border-bottom:2px solid #20241f;display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap}.brand{font-size:28px;font-weight:800;letter-spacing:-1px}.eyebrow{font-size:12px;text-transform:uppercase;letter-spacing:2px;color:#55604e}h1{font-size:clamp(30px,5vw,54px);line-height:1.12;max-width:900px}h2{font-size:27px;line-height:1.25}h3{font-size:15px;text-transform:uppercase;letter-spacing:1px;margin-top:30px}.notice{border-left:4px solid #a96425;padding:14px 20px;background:#fff3de}.columns{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin:28px 0}article,section{background:#fff;padding:26px;border:1px solid #d8dbd1}p,li,a,dd{overflow-wrap:anywhere}dt{font-weight:700}dd{margin:0 0 16px}a{color:#36552f}footer{font-size:13px;border-top:1px solid #b8beaf}@media(max-width:720px){.columns{grid-template-columns:1fr}header,main,footer{padding:20px}article,section{padding:20px}}
  </style></head><body><header><div class="brand">SynthesisWire</div><div class="eyebrow">01 · Editorial Intelligence</div></header><main><p class="eyebrow">Prévia local · Somente leitura / Local read-only preview</p><h1>Comparação editorial PT-BR / EN</h1><p class="notice">Este arquivo não aprova nem publica. Aprovação humana obrigatória no CLI. / This file does not approve or publish. Human approval is required in the CLI.</p><p><strong>Estado registrado / Recorded state: ${escape(state)}</strong> · Revisão / Revision ${escape(draft.revision)}</p><p>ID: ${escape(draft.id)} · Cópia estática: pode estar desatualizada / Static copy: may be stale.</p>${localeBanner(content)}<div class="columns">${locale("portuguese", "pt-BR", "Português · PT-BR")}${locale("english", "en", "English · EN")}</div><section><h2>Fonte e evidência / Source and evidence</h2><dl><dt>Fonte / Source</dt><dd>${escape(content?.sourceTitle)} · ${escape(content?.publisher)}</dd><dt>URL final / Final URL</dt><dd>${sourceLink(input.finalUrl)}</dd><dt>Data declarada da fonte / Declared source date</dt><dd>${escape(content?.sourcePublishedAt)}</dd><dt>Captura / Captured</dt><dd>${escape(input.fetchedAt)}</dd><dt>Direitos confirmados pelo operador / Operator rights confirmation</dt><dd>${content?.rightsConfirmed === true ? "Sim / Yes" : "Não / No"}</dd></dl><p>Afirmações e trechos canônicos; conferir contexto na fonte. / Canonical claims and excerpts; check source context.</p>${list(content?.claims).map((claim) => `<div><h3>${escape(claim?.statement)}</h3><blockquote>${escape(claim?.excerpt)}</blockquote><p>${escape(claim?.locator)}</p></div>`).join("") || "<p>Sem evidência editorial / No editorial evidence.</p>"}</section></main><footer>Arquivo privado local. Não hospedar, compartilhar ou comitar rascunhos reais. / Private local file. Do not host, share or commit real drafts.</footer></body></html>`;
}
function localeBanner(content) {
  return content ? "" : '<p class="notice">Rascunho vazio / Empty draft — nenhuma redação salva.</p>';
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const [input, output] = process.argv.slice(2);
    if (!input || !output || !output.endsWith(".html")) throw new Error("Usage: node scripts/editorial-preview.mjs SHOW.json OUTPUT.html");
    if (readFileSync(input).length > 2 * 1024 * 1024) throw new Error("Input exceeds 2 MiB.");
    const html = renderPreview(JSON.parse(readFileSync(input, "utf8").replace(/^\uFEFF/, "")));
    mkdirSync(dirname(resolve(output)), { recursive: true });
    writeFileSync(output, html, { encoding: "utf8", mode: 0o600, flag: "wx" });
    console.log("Local preview created. Open the HTML in your browser; no server is required.");
  } catch { console.error("Preview failed. Check show JSON, input size and a new .html output path. No draft content logged."); process.exitCode = 1; }
}

import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { renderPreview } from "./editorial-preview.mjs";

const fixture = JSON.parse(readFileSync("tests/fixtures/editorial-show.synthetic.json", "utf8"));
test("empty draft and recorded review states", () => {
  const html = renderPreview({ draft: { state: "Draft", revision: 0 }, content: null });
  assert.ok(html.includes("Empty draft"));
  for (const state of ["Draft", "InReview", "Reviewed", "Published"]) assert.ok(renderPreview({ draft: { state } }).includes(`Recorded state: ${state}`));
  assert.throws(() => renderPreview({}));
});
test("both languages, source, evidence, limitations and human approval warning", () => {
  const html = renderPreview(fixture);
  for (const value of [fixture.content.english.title, fixture.content.portuguese.title, "Synthetic editorial evidence.", "No factual claim", "Aprovação humana obrigatória", 'lang="en"', 'lang="pt-BR"']) assert.ok(html.includes(value));
});
test("untrusted input stays text; raw capture and arbitrary properties never exported", () => {
  const input = structuredClone(fixture);
  input.content.english.title = '<script>alert("x")</script>';
  input.content.claims[0].excerpt = '<img src=x onerror=alert(1)>';
  input.finalUrl = "javascript:alert(1)";
  input.secret = "PRIVATE_SENTINEL";
  const html = renderPreview(input);
  for (const value of ["<script", "<img", "javascript:", "RAW_CAPTURE_SENTINEL", "PRIVATE_SENTINEL", "sourceText"]) assert.ok(!html.includes(value));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(html.includes("default-src 'none'"));
  assert.ok(!html.includes("<form"));
});
test("operator entry point generates static file, rejects overwrite and invalid input", () => {
  const dir = mkdtempSync(join(tmpdir(), "sw-preview-"));
  try {
    const output = join(dir, "preview.html");
    const run = (input) => spawnSync(process.execPath, ["scripts/editorial-preview.mjs", input, output], { encoding: "utf8" });
    assert.equal(run("tests/fixtures/editorial-show.synthetic.json").status, 0);
    assert.ok(readFileSync(output, "utf8").includes(fixture.content.portuguese.title));
    assert.equal(run("tests/fixtures/editorial-show.synthetic.json").status, 1);
    assert.equal(run("README.md").status, 1);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

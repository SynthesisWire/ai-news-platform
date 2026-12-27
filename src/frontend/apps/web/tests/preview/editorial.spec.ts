import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";

test("operator-generated file is bilingual, read-only and responsive without network", async ({
  page,
}) => {
  const root = resolve("../../../..");
  const folder = mkdtempSync(join(tmpdir(), "sw-browser-preview-"));
  const output = join(folder, "preview.html");
  try {
    const input = JSON.parse(
      readFileSync(
        join(root, "tests/fixtures/editorial-show.synthetic.json"),
        "utf8",
      ),
    );
    input.content.english.summary = "<script>window.rawExecuted=true</script>";
    const request = join(folder, "show.json");
    writeFileSync(request, JSON.stringify(input));
    execFileSync(process.execPath, [
      join(root, "scripts/editorial-preview.mjs"),
      request,
      output,
    ]);
    const requests: string[] = [];
    page.on("request", (request) => {
      if (/^https?:/.test(request.url())) requests.push(request.url());
    });
    await page.goto(pathToFileURL(output).href);
    await expect(
      page.getByRole("heading", { name: input.content.portuguese.title }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: input.content.english.title }),
    ).toBeVisible();
    await expect(page.locator('article[lang="en"]')).toContainText(
      "<script>window.rawExecuted=true</script>",
    );
    await expect(page.locator("body")).not.toContainText(
      "RAW_CAPTURE_SENTINEL",
    );
    await expect(page.locator("body")).toContainText("Recorded state: Draft");
    expect(await page.evaluate(() => "rawExecuted" in window)).toBe(false);
    expect(
      await page.locator("script,form,button,input,iframe,img").count(),
    ).toBe(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    expect(requests).toEqual([]);
    await page.screenshot({
      path: test.info().outputPath("preview.png"),
      fullPage: true,
    });
    const empty = join(folder, "empty.json");
    writeFileSync(
      empty,
      JSON.stringify({ draft: { state: "Draft", revision: 0 }, content: null }),
    );
    const emptyOutput = join(folder, "empty.html");
    execFileSync(process.execPath, [
      join(root, "scripts/editorial-preview.mjs"),
      empty,
      emptyOutput,
    ]);
    await page.goto(pathToFileURL(emptyOutput).href);
    await expect(
      page.getByText("Rascunho vazio / Empty draft", { exact: false }),
    ).toBeVisible();
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

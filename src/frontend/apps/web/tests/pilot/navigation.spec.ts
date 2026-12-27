import { test, expect } from "@playwright/test";

test("visitor reads editions, stable bilingual articles, sources and topics under Pages prefix", async ({
  page,
  baseURL,
  request,
}) => {
  const origin = new URL(baseURL!).origin;
  const network: string[] = [];
  page.on("request", (req) => {
    if (new URL(req.url()).origin !== origin) network.push(req.url());
  });
  const clean = async () => {
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    // The build test checks script-free artifact bytes. Local antivirus can inject
    // its own script element into HTTP responses; keep that separate from source.
    expect(await page.locator("form,input,button,iframe,img").count()).toBe(0);
    await expect(page.locator("body")).not.toContainText(
      "RAW_CAPTURE_SENTINEL",
    );
  };
  await page.goto("./");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Pesquisa com contexto",
  );
  await clean();
  await page.screenshot({
    path: test.info().outputPath("home.png"),
    fullPage: true,
  });
  await page.getByRole("link", { name: "2026-12-26", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "2026-12-26",
  );
  await page.getByRole("link", { name: /3DGameAgentBench separa/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "3DGameAgentBench",
  );
  await expect(page.locator("main")).toContainText("25 falharam");
  await expect(page.locator("main")).toContainText("não confirmou regressões");
  await clean();
  await page.locator("[data-language]").click();
  await expect(page).toHaveURL(/\/en\/research\/3dgameagentbench\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("main")).toContainText("12 were unresolved");
  await page.screenshot({
    path: test.info().outputPath("article.png"),
    fullPage: true,
  });
  await page.getByRole("link", { name: "2026-12-26", exact: true }).click();
  await page
    .getByRole("link", { name: "← Previous available edition" })
    .click();
  await expect(page).toHaveURL(/\/en\/editions\/2026-12-19\/$/);
  await page.locator("[data-language]").click();
  await expect(page).toHaveURL(/\/pt-BR\/editions\/2026-12-19\/$/);
  await page.getByRole("link", { name: /LiveSurvey testa/ }).click();
  await expect(page.locator("main")).toContainText("1,62M versus 38,26M");
  await expect(
    page.getByRole("link", { name: /Toward Living Surveys/ }),
  ).toHaveAttribute("href", "https://arxiv.org/html/2612.27329v1");
  await page
    .getByRole("link", { name: "Síntese de pesquisa", exact: true })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Síntese de pesquisa",
  );
  await clean();
  expect(network).toEqual([]);

  const visited = new Set<string>();
  const crawl = [
    new URL("pt-BR/", baseURL!).href,
    new URL("en/", baseURL!).href,
  ];
  while (crawl.length) {
    const url = crawl.pop()!;
    if (visited.has(url)) continue;
    visited.add(url);
    const response = await request.get(url);
    expect(response.status(), url).toBe(200);
    const html = await response.text();
    expect(html).not.toMatch(
      /sourceText|\.editorial\/|app\.notion\.com|ConnectionStrings|POSTGRES_PASSWORD/,
    );
    for (const [, value] of html.matchAll(/href="([^"]+)"/g)) {
      if (value.startsWith("#")) continue;
      const next = new URL(value, url);
      if (next.origin !== origin) continue;
      expect(next.pathname).toMatch(/^\/ai-news-platform\//);
      if (next.pathname.endsWith("/")) crawl.push(next.href);
      else expect((await request.get(next.href)).status()).toBe(200);
    }
  }
  expect(visited.size).toBe(18);
  expect(
    (
      await request.get(new URL(".editorial/preview.html", baseURL!).href)
    ).status(),
  ).toBe(404);
  expect(
    (await request.get(new URL("api/research-items", baseURL!).href)).status(),
  ).toBe(404);
  const snapshot = await request.get(
    new URL("snapshots/v1.json", baseURL!).href,
  );
  expect(snapshot.status()).toBe(200);
  expect((await snapshot.json()).articles).toHaveLength(2);
});

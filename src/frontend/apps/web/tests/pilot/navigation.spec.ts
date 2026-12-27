import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const release = JSON.parse(
  readFileSync(resolve("../../../../pilot/snapshots/v2.json"), "utf8"),
);
const archive = JSON.parse(
  readFileSync(resolve("../../../../pilot/snapshots/v1.json"), "utf8"),
);

test("visitor reads editions, stable bilingual articles, sources and topics under Pages prefix", async ({
  page,
  baseURL,
  request,
}) => {
  test.setTimeout(60_000);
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
    "Em destaque",
  );
  await expect(page.locator(".pilot-section-title")).toContainText(
    "5 matérias",
  );
  await expect(page.locator("[data-snapshot]")).toHaveAttribute(
    "href",
    "/ai-news-platform/snapshots/v2.json",
  );
  await clean();
  await page.screenshot({
    path: test.info().outputPath("home.png"),
    fullPage: true,
  });
  await page.locator("#editions summary").click();
  await page
    .locator("#editions")
    .getByRole("link", { name: "2026-12-26", exact: true })
    .click();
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
  await expect(
    page.getByRole("link", { name: "Next available edition →" }),
  ).toHaveCount(0);
  for (const date of ["2026-12-25", "2026-12-24", "2026-12-23", "2026-12-19"]) {
    await page
      .getByRole("link", { name: "← Previous available edition" })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(date);
    await expect(page).toHaveURL(new RegExp(`/en/editions/${date}/$`));
    await clean();
  }
  await expect(
    page.getByRole("link", { name: "← Previous available edition" }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Next available edition →" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "2026-12-23",
  );
  await page
    .getByRole("link", { name: "← Previous available edition" })
    .click();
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
      next.hash = "";
      expect(next.pathname).toMatch(/^\/ai-news-platform\//);
      if (next.pathname.endsWith("/")) crawl.push(next.href);
      else expect((await request.get(next.href)).status()).toBe(200);
    }
  }
  const expectedPages = new Set<string>();
  for (const lang of ["pt-BR", "en"]) {
    for (const path of [
      "",
      "topics/",
      "about/",
      ...release.editions.map((e: { date: string }) => `editions/${e.date}/`),
      ...release.articles.map((a: { id: string }) => `research/${a.id}/`),
      ...release.topics.map((t: { id: string }) => `topics/${t.id}/`),
    ])
      expectedPages.add(new URL(`${lang}/${path}`, baseURL!).href);
  }
  expect(visited).toEqual(expectedPages);
  expect(
    (
      await request.get(new URL(".editorial/preview.html", baseURL!).href)
    ).status(),
  ).toBe(404);
  expect(
    (await request.get(new URL("api/research-items", baseURL!).href)).status(),
  ).toBe(404);
  expect(
    (
      await request.get(
        new URL("_layout-fixtures/multiple/pt-BR/", baseURL!).href,
      )
    ).status(),
  ).toBe(404);
  const snapshot = await request.get(
    new URL("snapshots/v2.json", baseURL!).href,
  );
  expect(snapshot.status()).toBe(200);
  expect(await snapshot.json()).toEqual(release);
  const oldSnapshot = await request.get(
    new URL("snapshots/v1.json", baseURL!).href,
  );
  expect(oldSnapshot.status()).toBe(200);
  expect(await oldSnapshot.json()).toEqual(archive);
});

for (const item of [
  {
    id: "super-mem",
    date: "2026-12-23",
    pt: ["78,60%", "7,60 pontos percentuais", "GPT-4o"],
    en: ["78.60%", "7.60 percentage points", "GPT-4o"],
  },
  {
    id: "nested-moe",
    date: "2026-12-24",
    pt: ["97,1%", "45,9%", "VRAM total"],
    en: ["97.1%", "45.9%", "total VRAM"],
  },
  {
    id: "avlecsumm",
    date: "2026-12-25",
    pt: ["72,4%", "34,1%", "inglês e coreano"],
    en: ["72.4%", "34.1%", "English and Korean"],
  },
]) {
  test(`new edition ${item.date} preserves ${item.id} in both languages`, async ({
    page,
  }) => {
    const article = release.articles.find(
      (a: { id: string }) => a.id === item.id,
    );
    await page.goto("./");
    await page.locator("#editions summary").click();
    await page
      .locator("#editions")
      .getByRole("link", { name: item.date, exact: true })
      .click();
    await page
      .getByRole("link", { name: article["pt-BR"].title, exact: true })
      .click();
    for (const lang of ["pt-BR", "en"] as const) {
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        article[lang].title,
      );
      for (const text of lang === "en" ? item.en : item.pt)
        await expect(page.locator("main")).toContainText(text);
      await expect(page.locator(".pilot-caveat")).toContainText(
        article[lang].caveat,
      );
      await expect(page.locator(".pilot-source > a")).toHaveAttribute(
        "href",
        article.reference.url,
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: test.info().outputPath(`${item.id}-${lang}.png`),
        fullPage: true,
      });
      await page.locator("[data-language]").click();
      await expect(page).toHaveURL(
        new RegExp(`/${lang === "en" ? "pt-BR" : "en"}/research/${item.id}/$`),
      );
    }
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      article["pt-BR"].title,
    );
  });
}

for (const lang of ["pt-BR", "en"] as const) {
  test(`home in ${lang} offers compact dated calls and a grouped feed`, async ({
    page,
  }) => {
    await page.goto(`${lang}/`);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      lang === "en" ? "Top Stories" : "Em destaque",
    );
    await expect(page.locator("#recent-heading")).toHaveText(
      lang === "en" ? "Latest News" : "Últimas notícias",
    );
    const mainNav = page.getByRole("navigation").first();
    await expect(
      mainNav.getByRole("link", {
        name: lang === "en" ? "Top Stories" : "Em destaque",
        exact: true,
      }),
    ).toHaveAttribute("href", `/ai-news-platform/${lang}/`);
    await expect(
      mainNav.getByRole("link", {
        name: lang === "en" ? "Latest News" : "Últimas notícias",
        exact: true,
      }),
    ).toHaveAttribute("href", `/ai-news-platform/${lang}/#recent-heading`);
    const items = page.locator("[data-pilot-item]");
    await expect(items).toHaveCount(5);
    expect(
      await items.evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("data-pilot-item")),
      ),
    ).toEqual([
      "3dgameagentbench",
      "avlecsumm",
      "nested-moe",
      "super-mem",
      "livesurvey",
    ]);
    await expect(page.locator("[data-overview-item]")).toHaveCount(4);
    await expect(page.locator(".pilot-feed-day")).toHaveCount(5);
    await expect(page.locator(".pilot-recent [data-pilot-item]")).toHaveCount(
      5,
    );
    for (const a of release.articles) {
      const item = page.locator(`[data-pilot-item="${a.id}"]`);
      await expect(
        item.getByRole("heading", { name: a[lang].title, exact: true }),
      ).toBeVisible();
      await expect(item).toContainText(a[lang].result);
      await expect(item).toContainText(a[lang].whyItMatters);
      await expect(item.locator(".pilot-brief-body h5").first()).toHaveText(
        lang === "en" ? "The Development" : "O fato",
      );
      await expect(item.locator(".pilot-brief-body h5").last()).toHaveText(
        lang === "en" ? "Impact" : "Impacto",
      );
      await expect(item.locator(".pilot-news-links a").first()).toHaveAttribute(
        "href",
        a.reference.url,
      );
      await expect(
        item.getByRole("link", {
          name:
            lang === "en"
              ? "Details and limitations →"
              : "Detalhes e limitações →",
          exact: true,
        }),
      ).toHaveAttribute("href", `/ai-news-platform/${lang}/research/${a.id}/`);
    }
    const first = page.locator("[data-overview-item]").first();
    await page.mouse.move(0, 0);
    expect(
      await first.evaluate(
        (element) =>
          element.matches(":hover") || Boolean(element.querySelector(":focus")),
      ),
    ).toBe(false);
    const cardStyles = await page
      .locator("[data-overview-item]")
      .evaluateAll((cards) =>
        cards.map((card) => {
          const style = getComputedStyle(card);
          return {
            background: style.backgroundColor,
            border: style.borderTopColor,
            width: style.borderTopWidth,
          };
        }),
      );
    expect(
      cardStyles.every(
        (style) =>
          style.background === "rgb(255, 255, 255)" &&
          style.background === cardStyles[0].background &&
          style.border === cardStyles[0].border &&
          style.width === "1px",
      ),
    ).toBe(true);
    await expect(first).toContainText("2026-12-26");
    await expect(page.locator(".pilot-overview")).not.toContainText(
      lang === "en" ? "Today" : "Hoje",
    );
    const sizes = await page
      .locator("[data-overview-item] h2")
      .evaluateAll((nodes) =>
        nodes.map((node) => getComputedStyle(node).fontSize),
      );
    expect(new Set(sizes).size).toBe(1);
    const initial = page.viewportSize()!;
    for (const viewport of [
      initial,
      { width: initial.width > 720 ? 1024 : 360, height: initial.height },
    ]) {
      await page.setViewportSize(viewport);
      await page.evaluate(() => window.scrollTo(0, 0));
      const calls = page.locator("[data-overview-item]");
      const required = viewport.width > 720 ? 4 : 3;
      for (let i = 0; i < required; i++) {
        const box = await calls
          .nth(i)
          .locator(".pilot-signal-impact")
          .boundingBox();
        expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: test.info().outputPath(`overview-${lang}-${viewport.width}.png`),
      });
    }
    await page.setViewportSize(initial);
    await page.keyboard.press("Tab");
    const firstTitle = first.getByRole("heading").getByRole("link");
    await firstTitle.focus();
    expect(
      await firstTitle.evaluate((element) => element.matches(":focus-visible")),
    ).toBe(true);
    const focusStyle = await firstTitle.evaluate((element) => {
      const style = getComputedStyle(element);
      const background = getComputedStyle(
        element.closest("article")!,
      ).backgroundColor;
      const luminance = (color: string) => {
        const channels = color
          .match(/\d+(?:\.\d+)?/g)!
          .slice(0, 3)
          .map(Number)
          .map((value) => value / 255)
          .map((value) =>
            value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
          );
        return (
          channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
        );
      };
      const a = luminance(style.outlineColor),
        b = luminance(background);
      return {
        width: parseFloat(style.outlineWidth),
        outline: style.outlineStyle,
        contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
      };
    });
    expect(focusStyle.width).toBeGreaterThanOrEqual(2);
    expect(focusStyle.outline).toBe("solid");
    expect(focusStyle.contrast).toBeGreaterThanOrEqual(3);
    expect(
      await first.evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      ),
    ).toBe("rgb(255, 255, 255)");
    await page.screenshot({
      path: test.info().outputPath(`card-focus-${lang}-${initial.width}.png`),
    });
    await page.getByRole("heading", { level: 1 }).click();
    expect(
      await firstTitle.evaluate((element) => element.matches(":focus-visible")),
    ).toBe(false);
    const columns = page
      .locator("[data-pilot-item]")
      .first()
      .locator(".pilot-brief-body > div");
    const factBox = await columns.first().boundingBox();
    const impactBox = await columns.last().boundingBox();
    if (initial.width > 720)
      expect(impactBox!.x).toBeGreaterThan(factBox!.x + factBox!.width);
    const tldr = page.getByRole("region", { name: "TL;DR", exact: true });
    await expect(tldr.locator("p")).toHaveCount(1);
    const tldrText = await tldr.locator("p").innerText();
    expect(tldrText.split(/\s+/).length).toBeGreaterThanOrEqual(30);
    expect(tldrText.split(/\s+/).length).toBeLessThanOrEqual(40);
    expect(tldrText).toContain(
      lang === "en" ? "authors’ protocols" : "protocolos dos autores",
    );
    const overviewBox = await page.locator(".pilot-overview").boundingBox();
    const tldrBox = await tldr.boundingBox();
    const feedBox = await page.locator(".pilot-recent").boundingBox();
    expect(tldrBox!.y).toBeGreaterThanOrEqual(
      overviewBox!.y + overviewBox!.height,
    );
    expect(tldrBox!.y + tldrBox!.height).toBeLessThanOrEqual(feedBox!.y);
    expect(
      await page
        .locator(".pilot-overview + .pilot-tldr + .pilot-recent")
        .count(),
    ).toBe(1);
    await tldr.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: test.info().outputPath(`tldr-${lang}-${initial.width}.png`),
    });
    await expect(page.locator("#editions details")).not.toHaveAttribute(
      "open",
      "",
    );
    const recentBox = await page.locator(".pilot-recent").boundingBox();
    const archiveBox = await page.locator("#editions").boundingBox();
    expect(archiveBox!.y).toBeGreaterThan(recentBox!.y + recentBox!.height - 1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: test.info().outputPath(`home-${lang}.png`),
      fullPage: true,
    });
    await page.locator("#editions summary").focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#editions details")).toHaveAttribute("open", "");
    for (const e of release.editions)
      await expect(
        page
          .locator("#editions")
          .getByRole("link", { name: e.date, exact: true }),
      ).toBeVisible();
    await page
      .locator("[data-pilot-item='3dgameagentbench'] .pilot-news-links a")
      .last()
      .click();
    await expect(page.locator(".pilot-caveat")).toBeVisible();
    await expect(page.locator(".pilot-caveat")).toContainText(
      release.articles.find((a: { id: string }) => a.id === "3dgameagentbench")[
        lang
      ].caveat,
    );
    await page
      .getByRole("navigation")
      .first()
      .getByRole("link", {
        name: lang === "en" ? "Top Stories" : "Em destaque",
        exact: true,
      })
      .click();
    await page.locator("[data-language]").click();
    await expect(page).toHaveURL(
      new RegExp(`/${lang === "en" ? "pt-BR" : "en"}/$`),
    );
    await expect(page.locator(".pilot-overview h1")).toContainText(
      lang === "en" ? "Em destaque" : "Top Stories",
    );
  });
}

import { test, expect } from "@playwright/test";

for (const scenario of [
  { id: "zero", count: 0 },
  { id: "one", count: 1 },
  { id: "multiple", count: 4 },
  { id: "dense", count: 8 },
])
  for (const lang of ["pt-BR", "en"]) {
    test(`FICTIONAL local ${scenario.id} density in ${lang}`, async ({
      page,
      baseURL,
    }) => {
      test.skip(
        Boolean(process.env.PILOT_BASE_URL),
        "Fictional fixtures are local-only and must not be requested on public Pages.",
      );
      const origin = new URL(baseURL!).origin;
      await page.goto(`${origin}/_layout-fixtures/${scenario.id}/${lang}/`);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page.locator("[data-fixture-notice]")).toContainText(
        "SYNTHETIC_DENSITY_FIXTURE",
      );
      await expect(page.locator("[data-overview-item]")).toHaveCount(
        Math.min(4, scenario.count),
      );
      await expect(page.locator("[data-pilot-item]")).toHaveCount(
        scenario.count,
      );
      await expect(page.locator("[data-feed-date]")).toHaveCount(
        scenario.count ? 1 : 0,
      );
      if (scenario.count) {
        await expect(page.locator("[data-feed-date]")).toHaveAttribute(
          "data-feed-date",
          "2000-01-01",
        );
        await expect(
          page.locator("[data-feed-date] [data-pilot-item]"),
        ).toHaveCount(scenario.count);
        await expect(
          page.locator("[data-overview-item]").first(),
        ).toContainText("2000-01-01");
        const fontSizes = await page
          .locator("[data-overview-item] h2")
          .evaluateAll((nodes) =>
            nodes.map((node) => getComputedStyle(node).fontSize),
          );
        expect(new Set(fontSizes).size).toBe(1);
        const viewport = page.viewportSize()!;
        for (
          let i = 0;
          i < Math.min(scenario.count, viewport.width > 720 ? 4 : 3);
          i++
        ) {
          const box = await page
            .locator("[data-overview-item]")
            .nth(i)
            .locator(".pilot-signal-impact")
            .boundingBox();
          expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
        }
      } else
        await expect(page.getByRole("status")).toContainText(
          lang === "en" ? "No items selected" : "Nenhum item selecionado",
        );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect(await page.locator("form,iframe,button,input").count()).toBe(0);
      await page.screenshot({
        path: test.info().outputPath(`fictional-${scenario.id}-${lang}.png`),
      });
      await page.locator("[data-language]").click();
      await expect(page.locator("html")).toHaveAttribute(
        "lang",
        lang === "en" ? "pt-BR" : "en",
      );
      await expect(page.locator("[data-pilot-item]")).toHaveCount(
        scenario.count,
      );
    });
  }

import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const axe = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const entries = Object.values(
  JSON.parse(readFileSync("storybook-static/index.json", "utf8")).entries,
);

for (const entry of entries) {
  const docs = entry.type === "docs";
  for (const width of docs ? [1440] : [320, 390, 768, 1440]) {
    test(entry.id + " @ " + width, async ({ page }) => {
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.setViewportSize({ width, height: 900 });
      const query = new URLSearchParams({
        id: entry.id,
        viewMode: entry.type,
        pokitTest: "1",
      });
      await page.goto("/iframe.html?" + query, {
        waitUntil: "domcontentloaded",
      });
      await page.waitForSelector(
        "body[data-rendered], body[data-render-error]",
        { state: "attached", timeout: 10000 },
      );
      await expect(page.locator("body")).not.toHaveAttribute(
        "data-render-error",
      );
      if (docs) {
        await expect(page.locator("#storybook-docs")).not.toBeEmpty();
      } else {
        await page.evaluate(() => document.fonts.ready.then(() => true));
        await page.addScriptTag({ path: axe });
        const issues = await page.evaluate(async () => {
          const root = document.querySelector("#storybook-root");
          const result = await window.axe.run(root, {
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
            },
          });
          return result.violations.map((v) => [
            v.id,
            v.nodes.map((n) => n.target),
          ]);
        });
        expect(issues).toEqual([]);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
      }
      expect(errors).toEqual([]);
    });
  }
}

for (const locale of ["ko", "en", "ja", "zh-TW"]) {
  test("검색 제출 및 초기화 " + locale, async ({ page }) => {
    const entry = entries.find((item) => item.id.endsWith("검색창--locales"));
    await page.goto(
      "/iframe.html?viewMode=story&id=" + encodeURIComponent(entry.id),
      { waitUntil: "domcontentloaded" },
    );
    const group = page
      .locator('#storybook-root div[lang="' + locale + '"]')
      .filter({ has: page.locator("form") })
      .last();
    await group.locator("label").click();
    await expect(group.getByRole("searchbox")).toBeFocused();
    const path = "/" + locale + "/articles";
    const reset = new URL(
      await group.getByRole("link").getAttribute("href"),
      page.url(),
    );
    expect(reset.pathname).toBe(path);
    expect(Object.fromEntries(reset.searchParams)).toEqual({
      section: "Weekly",
      sort: "oldest",
    });
    await page.route("**" + path + "?*", (route) =>
      route.fulfill({ body: "OK", contentType: "text/plain" }),
    );
    await group.getByRole("searchbox").press("Enter");
    await page.waitForURL((url) => url.pathname === path);
    expect(Object.fromEntries(new URL(page.url()).searchParams)).toEqual({
      section: "Weekly",
      category: "Routine",
      sort: "oldest",
      q: "POKIT & 검색 + 2026",
    });
  });
}

test("공통 버튼과 링크의 배경, 민트색 점, 모양 및 포커스", async ({ page }) => {
  for (const variant of ["default", "navigation"]) {
    // The preceding hover can otherwise carry over to the next example.
    await page.mouse.move(0, 0);
    const entry = entries.find((item) =>
      item.id.endsWith("공통-버튼--" + variant),
    );
    await page.goto(
      "/iframe.html?viewMode=story&id=" + encodeURIComponent(entry.id),
      { waitUntil: "domcontentloaded" },
    );
    const action = page.locator("#storybook-root .button-pill");
    await expect(action).toHaveCSS("background-color", "rgb(227, 226, 223)");
    await expect(action).toHaveCSS("color", "rgb(24, 26, 46)");
    await expect(action).toHaveCSS("border-radius", "9999px");
    const dot = action.locator('[aria-hidden="true"]');
    await expect(dot).toHaveCSS("background-color", "rgb(168, 218, 220)");
    await expect(dot).toHaveCSS("width", "6px");
    await page.keyboard.press("Tab");
    await expect(action).toBeFocused();
    await expect(action).toHaveCSS("outline-style", "solid");
    await action.hover();
    await expect(action).toHaveCSS("background-color", "rgb(215, 214, 210)");
  }
});

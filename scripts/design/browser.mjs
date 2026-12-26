import { chromium, expect } from "@playwright/test";
import { createRequire } from "node:module";
import assert from "node:assert/strict";

const origin = process.env.POKIT_MCP_ORIGIN ?? "http://localhost:3000";
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
});
try {
  const page = await browser.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  const region = page.getByRole("region", { name: "개발 협업" });
  const input = region.getByLabel("어떤 UI를 만들까요?");
  const index = await (
    await page.request.get(origin + "/storybook/index.json")
  ).json();
  await page.goto(origin + "/ko/ai-infra/design-system#adoption", {
    waitUntil: "domcontentloaded",
  });
  await expect(region.getByText(/공통 구현 \d+곳/)).toBeVisible();
  await expect(region.getByText("GitHub 검토 기록을 불러오는 중…")).toHaveCount(
    0,
    { timeout: 15000 },
  );
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 990 });
    await region
      .getByRole("button", { name: "글 카드에 북마크 저장 버튼 추가" })
      .click();
    await expect(region.getByText(/형제 요소/)).toBeVisible();
    await expect(
      region.getByRole("heading", { name: /ArticleCard/ }),
    ).toBeVisible();
    await region
      .getByRole("button", { name: "PillButton import 복사" })
      .click();
    assert.match(
      await page.evaluate(() => navigator.clipboard.readText()),
      /import \{ PillButton \}/,
    );
    await region.getByRole("button", { name: "서재에서 책 검색" }).click();
    await expect(region.getByText(/제출 경로/)).toBeVisible();
    await region.getByRole("button", { name: "전체 보기 링크" }).click();
    await expect(
      region.getByRole("heading", { name: /PillLink/ }),
    ).toBeVisible();
    await expect(
      region.getByRole("heading", { name: /PillButton/ }),
    ).toHaveCount(0);
    await input.fill("간트 차트");
    await expect(region.getByText(/일치하는 항목이 없습니다/)).toBeVisible();
    await input.fill("글 카드에 북마크 저장 버튼 추가");
    await expect(region.getByText(/형제 요소/)).toBeVisible();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow " + width,
    );
    if (process.env.POKIT_SCREENSHOTS)
      await region.screenshot({
        path: process.env.POKIT_SCREENSHOTS + "/review-" + width + ".png",
      });
    console.log("협업 화면 통과", width);
  }
  const links = await region
    .locator("a[href*='storybook']")
    .evaluateAll((nodes) => nodes.map((n) => n.href));
  for (const link of links)
    assert.ok(
      index.entries[new URL(link).searchParams.get("path").slice(6)],
      link,
    );
  await page.addScriptTag({
    path: createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
  });
  const issues = await page.evaluate(async () =>
    (
      await window.axe.run(document.querySelector("#adoption"), {
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
        },
      })
    ).violations.map((i) => [i.id, i.nodes.map((n) => n.target)]),
  );
  assert.deepEqual(issues, []);
  assert.deepEqual(errors, []);
  console.log("axe 통과 · Storybook 링크", links.length);
  console.log(
    await region
      .locator("h3")
      .filter({ hasText: "최근 PR 리뷰" })
      .locator("../..")
      .innerText(),
  );
} finally {
  await browser.close();
}

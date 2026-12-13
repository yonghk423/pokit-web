import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const index = JSON.parse(
  readFileSync("storybook-static/index.json", "utf8"),
).entries;
const story = (id) => "/iframe.html?viewMode=story&id=" + id;

test("시작 화면의 모든 내부 링크와 검색 경로", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  const guide = page.frameLocator("#storybook-preview-iframe");
  const search = guide.getByRole("searchbox", { name: "컴포넌트 검색" });
  await expect(search).toBeVisible();
  const paths = await guide
    .locator('main a[target="_parent"]')
    .evaluateAll((links) =>
      links.map((link) => new URL(link.href).searchParams.get("path")),
    );
  expect(paths.length).toBeGreaterThanOrEqual(24);
  for (const path of paths) {
    const [, type, id] = path.split("/");
    expect(index[id]?.type, path).toBe(type);
  }
  await search.fill("PillButton");
  await expect(guide.getByText("공통 버튼", { exact: true })).toBeVisible();
  await search.fill("unknown-name");
  await guide.getByRole("button", { name: "검색 초기화" }).click();
  await guide.getByRole("link", { name: /공통 버튼/ }).click();
  await expect(guide.getByText("동작 기준", { exact: true })).toBeVisible();
  await expect(
    guide.getByText("src/components/pill-button.tsx", { exact: true }),
  ).toBeVisible();
  await guide.getByLabel("검토할 예시").selectOption({ label: "비활성" });
  await guide.getByRole("button", { name: "검토 양식 복사" }).click();
  const review = await page.evaluate(() => navigator.clipboard.readText());
  expect(review).toContain("공통 버튼 · 비활성");
  expect(decodeURIComponent(review)).toContain("공통-버튼--disabled");
  await guide.getByRole("link", { name: "예시 열기" }).click();
  await expect(guide.getByRole("button", { name: "제출 대기" })).toBeDisabled();
});
test("토큰 CSS 복사와 낮은 명암비 경고", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(story("pokit-tokens--tokens"));
  await page.getByRole("button", { name: /button-surface/ }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("var(--color-button-surface)");
  await page.getByRole("button", { name: "HEX", exact: true }).click();
  await page.getByRole("button", { name: /pink-soft/ }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("#F0D4D4");
  await expect(page.getByText(/일반 글자 AA 충족/)).toBeVisible();
  await page.getByRole("combobox").first().selectOption("paper");
  await expect(page.getByText(/조합을 바꿔/)).toBeVisible();
});
for (const [width, columns] of [
  [559, 1],
  [560, 2],
  [899, 2],
  [900, 4],
]) {
  test("반응형 그리드와 실제 갤러리 열 수 " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const [id, selector] of [
      [
        "pokit-layout--grid-spec",
        "#storybook-root section:first-of-type > div > span",
      ],
      ["pokit-archive--browse", "#storybook-root article"],
    ]) {
      await page.goto(story(id), { waitUntil: "domcontentloaded" });
      const cards = page.locator(selector);
      await expect(cards).toHaveCount(4);
      const top = await cards.evaluateAll((items) =>
        items.map((item) => item.getBoundingClientRect().top),
      );
      expect(top.filter((y) => y === top[0]).length, id).toBe(columns);
    }
  });
}
test("검색과 분류, 정렬, 보기 방식은 서비스 환경과 분리", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("pokit-archive-view", "list"),
  );
  await page.goto(story("pokit-archive--browse"));
  const root = page.locator("#storybook-root");
  const search = root.getByRole("searchbox");
  await root.getByRole("link", { name: "2", exact: true }).click();
  await expect(root.getByRole("status")).toContainText("5-6");
  await search.fill("사진");
  await search.press("Enter");
  await expect(root.getByRole("status")).toContainText("검색 결과");
  await root.getByRole("link", { name: "공간", exact: true }).click();
  await expect(root.getByRole("status")).toContainText("없습니다");
  await root.getByText("검색 초기화", { exact: true }).click();
  await root.getByRole("link", { name: "오래된순" }).click();
  await expect(root.getByRole("link", { name: "오래된순" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await root.getByRole("button", { name: "리스트", exact: true }).click();
  await root.getByRole("button", { name: "갤러리", exact: true }).click();
  expect(
    await page.evaluate(() => localStorage.getItem("pokit-archive-view")),
  ).toBe("list");
  await expect(root.getByRole("article")).toHaveCount(1);
});
for (const width of [320, 375, 390, 440, 559, 560, 760, 768, 899, 900, 1440]) {
  test("헤더와 로고 겹침 방지 " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.goto(story("pokit-header--default"));
    const header = page.locator("#storybook-root header");
    await expect(header).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const positions = await header
      .locator("a:visible,button:visible")
      .evaluateAll((links) =>
        links.map((el) => {
          const { left, right } = el.getBoundingClientRect();
          return [left, right];
        }),
      );
    expect(positions.length).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < positions.length; i++) {
      expect(positions[i][0]).toBeGreaterThanOrEqual(
        positions[i - 1]?.[1] ?? 0,
      );
      expect(positions[i][1]).toBeLessThanOrEqual(width);
    }
  });
}

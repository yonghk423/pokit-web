import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import assert from "node:assert/strict";

const origin = new URL(process.argv[2] || "http://127.0.0.1:3138").origin;
const axe = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
});
try {
  const context = await browser.newContext({
    baseURL: origin,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("response", (response) => {
    if (
      response.url().startsWith(origin + "/storybook/") &&
      response.status() >= 400
    )
      errors.push([response.status(), response.url()]);
  });
  const navigate = async (path) => {
    const result = await page.goto(path, { waitUntil: "domcontentloaded" });
    assert.equal(result.status(), 200, path);
    console.log(result.url());
  };
  await navigate("/ko/ai-infra");
  await page
    .frameLocator("iframe")
    .locator("#storybook-root > *")
    .first()
    .waitFor();
  await page.getByLabel("건의 내용", { exact: true }).waitFor();
  assert.equal(await page.getByText("개선 건의", { exact: true }).count(), 0);
  assert.equal(await page.locator("textarea[name=comment]").count(), 0);

  const tools = page.getByRole("navigation", { name: "기획 도구" });
  await tools.waitFor();
  const install = await tools
    .getByRole("link", { name: "Codex 스킬 설치" })
    .getAttribute("href");
  const storybook = await tools
    .getByRole("link", { name: "Storybook" })
    .getAttribute("href");
  await navigate(install);
  await page.getByText("ZIP 파일로 설치하기", { exact: true }).click();
  await page
    .getByRole("button", { name: "설치 명령 복사", exact: true })
    .click();
  await page.getByText("복사했습니다.", { exact: true }).waitFor();
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    await page.locator("pre").first().textContent(),
  );
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
  }
  await page.addScriptTag({ path: axe });
  const violations = await page.evaluate(async () =>
    (
      await window.axe.run(document.querySelector("main"), {
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
        },
      })
    ).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  );
  assert.deepEqual(violations, []);
  const zip = await context.request.get("/downloads/web-brief.zip");
  assert.ok(
    (await zip.body()).equals(readFileSync("public/downloads/web-brief.zip")),
  );
  // Exercise dashboard rendering without credentials, telemetry writes or real feedback.
  await page.route(origin + "/api/ai", (route) =>
    route.fulfill({
      json: {
        events: [
          {
            kind: "feedback",
            rating: 4,
            role: "기획",
            mode: "shared",
            created_at: "2026-01-01T00:00:00Z",
          },
        ],
      },
    }),
  );
  await navigate("/ko/ai-infra/admin");
  assert.equal(await page.getByLabel("관리자 키").getAttribute("name"), null);
  assert.equal(await page.locator("main form").getAttribute("method"), "post");
  await page.getByLabel("관리자 키").fill("mock-for-local-browser-test");
  await page.getByRole("button", { name: "조회", exact: true }).click();
  await page.getByText(/공유 문서에 제출된 의견 1건/).waitFor();
  const stats = page.getByRole("button", { name: "GitHub 다운로드 조회" });
  await stats.click();
  await page
    .getByRole("status")
    .filter({ hasText: /^\d+회$/ })
    .waitFor();
  await page.getByRole("button", { name: "화면 잠그기" }).click();
  await page.getByLabel("관리자 키").waitFor();
  await navigate(storybook);
  const frame = page.frameLocator("#storybook-preview-iframe");
  await frame
    .locator("#storybook-docs h1, #storybook-root > *")
    .first()
    .waitFor();
  console.log("Storybook manager", page.url());
  await navigate(
    "/storybook/index.html?path=/story/pokit-components--pill-button",
  );
  await frame.getByText("기획서 생성", { exact: true }).first().waitFor();
  assert.deepEqual(errors, []);
  console.log("Distribution checks passed.");
} finally {
  await browser.close();
}

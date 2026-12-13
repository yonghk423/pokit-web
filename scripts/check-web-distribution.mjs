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
  const field = page.getByRole("textbox", { name: "건의 내용" });
  await field.waitFor();
  await page.getByRole("button", { name: "UI 선택" }).waitFor();
  const canvas = page.frameLocator('iframe[title="POKIT 운영 웹"]');
  const home = canvas.getByRole("heading", { level: 1, name: /일상 루틴과 웰니스/ });
  await home.waitFor();
  assert.match(await home.innerText(), /일상 루틴과 웰니스/);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("heading", { name: "UI Feedback", exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: /^(아래|오른쪽)$/ }).count(), 0);
  const viewer = page.getByRole("region", { name: "운영 화면 검토" });
  const desktopPreview = await viewer.boundingBox();
  assert.ok((await field.boundingBox()).x >= desktopPreview.x + desktopPreview.width);
  await page.setViewportSize({ width: 390, height: 844 });
  const mobilePreview = await viewer.boundingBox();
  assert.ok((await field.boundingBox()).y >= mobilePreview.y + mobilePreview.height);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "모든 이야기", exact: true }).click();
  await canvas
    .getByRole("heading", { name: "모든 이야기", exact: true })
    .waitFor();
  await page.getByRole("button", { name: "다크 모드" }).click();
  assert.equal(await page.locator("main").getAttribute("data-theme"), "dark");
  assert.equal(await page.locator("main").evaluate((main) => getComputedStyle(main).backgroundColor), "rgb(27, 29, 37)");
  await page.getByRole("button", { name: "라이트 모드" }).click();
  assert.equal(await page.locator("main").getAttribute("data-theme"), "light");
  assert.equal(await field.inputValue(), "");
  await page.getByRole("button", { name: "UI 선택" }).click();
  await page.getByRole("button", { name: "요소 선택 취소" }).waitFor();
  await canvas.getByRole("button", { name: "검색", exact: true }).click();
  await canvas.locator("[data-pokit-pin-marker]").waitFor();
  await canvas.locator("[data-pokit-pin-outline]").waitFor();
  const share = await page.getByRole("link", { name: /핀 링크 열기/ }).getAttribute("href");
  const reviewer = await context.newPage();
  await reviewer.goto(share, { waitUntil: "domcontentloaded" });
  await reviewer.getByRole("status").filter({ hasText: "공유한 요소에 핀을 표시했어요" }).waitFor();
  await reviewer.close();
  const actions = [];
  const feedbackRoute = (route) => {
    const data = route.request().postDataJSON();
    actions.push(data.action);
    return route.fulfill({
      json: data.action === "ui-draft"
        ? { document: "개선 요청 · 검색 버튼 높이 확대", canSend: true, formatted: true, id: "mock", expires: 1, signature: "mock" }
        : { queued: true },
    });
  };
  await page.route(origin + "/api/ai", feedbackRoute);
  await field.fill("검색 버튼 높이를 높여 주세요.");
  await field.press("Enter");
  await page.getByRole("heading", { name: "이 피드백 문서를 Slack으로 보낼까요?" }).waitFor();
  assert.deepEqual(actions, ["ui-draft"]);
  const previewDocument = page.getByRole("region", { name: "이 피드백 문서를 Slack으로 보낼까요?" });
  const editorX = (await field.boundingBox()).x;
  assert.ok((await previewDocument.boundingBox()).x >= desktopPreview.x + desktopPreview.width);
  await page.getByRole("button", { name: "아래", exact: true }).click();
  const below = await previewDocument.boundingBox();
  const previewBox = await viewer.boundingBox();
  assert.equal(below.x, previewBox.x);
  assert.ok(below.y >= previewBox.y + previewBox.height);
  assert.equal((await field.boundingBox()).x, editorX);
  await page.getByRole("button", { name: "오른쪽", exact: true }).click();
  assert.ok((await previewDocument.boundingBox()).x >= previewBox.x + previewBox.width);
  assert.equal((await field.boundingBox()).x, editorX);
  await page.getByRole("button", { name: "Slack으로 보내기" }).click();
  await page.getByRole("status").filter({ hasText: "전송 대기열에 등록했어요" }).waitFor();
  assert.deepEqual(actions, ["ui-draft", "ui-send"]);
  await page.getByRole("button", { name: "메인 화면", exact: true }).click();
  await home.waitFor();
  assert.match(await home.innerText(), /일상 루틴과 웰니스/);
  await page.unroute(origin + "/api/ai", feedbackRoute);

  const install = "/ko/ai-infra/marketplace";
  const storybook = "/storybook";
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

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
  const selectUI = page.getByRole("button", { name: "UI 선택", exact: true });
  await selectUI.waitFor();
  const canvas = page.frameLocator('iframe[title="POKIT 운영 웹"]');
  const home = canvas.getByRole("heading", { level: 1, name: /일상 루틴과 웰니스/ });
  await home.waitFor();
  assert.match(await home.innerText(), /일상 루틴과 웰니스/);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("heading", { name: "UI Feedback", exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: /^(아래|오른쪽)$/ }).count(), 0);
  const viewer = page.getByRole("region", { name: "운영 화면 검토" });
  const desktopPreview = await viewer.boundingBox();
  assert.equal(desktopPreview.x, 0);
  assert.equal(desktopPreview.y, 0);
  assert.equal(desktopPreview.height, 900);
  assert.ok(Math.abs(desktopPreview.width - 1440 * 0.7) < 1);
  assert.equal(await viewer.locator("header > svg").count(), 0);
  assert.equal(await viewer.getByRole("button").count(), 2);
  assert.equal(await selectUI.count(), 1);
  assert.equal(await page.getByRole("button", { name: /다크 모드|라이트 모드|핀 찍기/ }).count(), 0);
  const inkBlack = "rgb(10, 10, 10)";
  const background = (node) => node.evaluate((el) => getComputedStyle(el).backgroundColor);
  const draftButton = page.getByRole("button", { name: "문서로 정리", exact: true });
  assert.equal(await background(viewer.locator("header")), inkBlack);
  assert.equal(await background(page.locator("main form")), inkBlack);
  assert.equal(await draftButton.isDisabled(), true);
  assert.equal(await background(draftButton), inkBlack);
  assert.equal(await draftButton.evaluate((el) => getComputedStyle(el).borderTop), "1px solid rgb(255, 255, 255)");
  assert.ok((await field.boundingBox()).x >= desktopPreview.x + desktopPreview.width);
  const divider = page.getByRole("separator", { name: "미리보기 너비" });
  const dividerBox = await divider.boundingBox();
  await page.mouse.move(dividerBox.x + dividerBox.width / 2, 300);
  await page.mouse.down();
  await page.mouse.move(800, 300, { steps: 5 });
  await page.mouse.up();
  assert.ok(Math.abs((await viewer.boundingBox()).width - 800) < 2);
  const scrollLeft = await viewer.locator("iframe").evaluate((frame) => {
    frame.parentElement.scrollLeft = 100;
    return frame.parentElement.scrollLeft;
  });
  assert.equal(scrollLeft, 100);
  await divider.press("ArrowRight");
  assert.ok((await viewer.boundingBox()).width > 800);
  await divider.press("Enter");
  assert.equal((await viewer.boundingBox()).width, desktopPreview.width);
  await page.setViewportSize({ width: 850, height: 680 });
  assert.ok((await field.boundingBox()).x >= (await viewer.boundingBox()).width);
  assert.equal(await page.evaluate(() => document.documentElement.scrollHeight), 680);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await divider.isVisible(), false);
  const mobilePreview = await viewer.boundingBox();
  assert.ok((await field.boundingBox()).y >= mobilePreview.y + mobilePreview.height);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "모든 이야기", exact: true }).click();
  await canvas
    .getByRole("heading", { name: "모든 이야기", exact: true })
    .waitFor();
  assert.equal(await page.locator("main").getAttribute("data-theme"), "dark");
  assert.equal(await background(page.locator("main")), inkBlack);
  assert.equal(await field.inputValue(), "");
  await selectUI.click();
  const cancelSelection = page.getByRole("button", { name: "선택 취소" });
  await cancelSelection.waitFor();
  await canvas.getByRole("button", { name: "검색", exact: true }).click();
  const checkSearchPin = async (frame) => {
    const marker = frame.locator("[data-pokit-pin-marker]");
    const outline = frame.locator("[data-pokit-pin-outline]");
    await marker.waitFor();
    await outline.waitFor();
    const target = await frame.getByRole("button", { name: "검색", exact: true }).boundingBox();
    const box = await outline.boundingBox();
    for (const key of ["x", "y", "width", "height"]) {
      assert.ok(Math.abs(box[key] - target[key]) < 2, "Pin outline must match target " + key);
    }
    const badge = await marker.boundingBox();
    assert.ok(Math.abs(badge.x + badge.width / 2 - (box.x + box.width)) < badge.width);
    assert.ok(Math.abs(badge.y + badge.height / 2 - box.y) < badge.height);
  };
  await checkSearchPin(canvas);
  await page.getByRole("button", { name: "UI 다시 선택" }).click();
  await cancelSelection.click();
  await checkSearchPin(canvas);
  const share = await page.getByRole("link", { name: /핀 링크 열기/ }).getAttribute("href");
  const reviewer = await context.newPage();
  await reviewer.goto(share, { waitUntil: "domcontentloaded" });
  await reviewer.getByRole("status").filter({ hasText: "공유한 요소에 핀을 표시했어요" }).waitFor();
  await checkSearchPin(reviewer.frameLocator('iframe[title="POKIT 운영 웹"]'));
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
  assert.equal(await draftButton.isEnabled(), true);
  assert.equal(await background(draftButton), inkBlack);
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

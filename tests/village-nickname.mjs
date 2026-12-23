import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 } });
  page.setDefaultTimeout(12000);
  await page.addInitScript(() => {
    window.ReactNativeWebView = {
      postMessage(raw) {
        const { type, requestId } = JSON.parse(raw);
        if (type !== "daylight.notes.ready.v1") return;
        queueMicrotask(() => window.dispatchEvent(new MessageEvent("message", {
          data: JSON.stringify({
            type: "daylight.notes.init.v1", requestId, viewId: "test",
            payload: { locale: "ko", code: "mock", features: ["language", "editing"] },
          }),
        })));
      },
    };
  });
  const attempts = [];
  await page.route("**/api/library-notes/v1/**", route => {
    const { action, data } = route.request().postDataJSON();
    if (action !== "rename")
      return route.fulfill({ json: { mode: "on", csrf: "mock", posts: [], hasMore: false } });
    attempts.push([!!data.create, data.nickname]);
    return data.nickname === "새봄"
      ? route.fulfill({ status: 409, json: { error: "nicknameTaken" } })
      : route.fulfill({ json: { nickname: data.nickname } });
  });
  await page.goto((process.env.VILLAGE_TEST_ORIGIN ?? "http://localhost:3107") + "/app/village");
  const field = page.locator("#village-name");
  const submit = page.locator('form:has(#village-name) button[type=submit]');
  const error = page.getByText("이미 사용 중인 닉네임이에요.", { exact: true });
  for (const create of [true, false]) {
    if (!create) await page.getByRole("button", { name: "닉네임 변경" }).click();
    await field.fill("새봄");
    assert(await field.evaluate((el) => el.previousElementSibling === null));
    if (create) await page.locator('form:has(#village-name) input[type=checkbox]').check();
    await submit.click();
    await error.waitFor();
    assert.equal(await field.getAttribute("aria-invalid"), "true");
    assert(await submit.isDisabled());
    const name = create ? "첫눈" : "봄날";
    await field.fill(name);
    assert(!(await error.isVisible()));
    await submit.click();
    await field.waitFor({ state: "hidden" });
    await page.getByText(name, { exact: true }).waitFor();
  }
  assert.deepEqual(attempts, [[true, "새봄"], [true, "첫눈"], [false, "새봄"], [false, "봄날"]]);
  console.log("Nickname conflict and retry passed for signup and rename");
} finally {
  await browser.close();
}

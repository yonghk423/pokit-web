import { chromium } from "playwright";
import assert from "node:assert/strict";

const url = "https://www.pokitstory.com/ko/app/library";
const browser = await chromium.launch();
const rows = [];
try {
  for (let i = 0; i < 5; i++) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const errors = [];
    const requests = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("response", response => {
      if (response.url().includes("/api/library-chat")) requests.push([response.request().method(), response.status()]);
    });
    await page.addInitScript(() => {
      window.timings = {};
      window.clicks = {};
      window.addEventListener("click", event => {
        const button = event.target.closest("button");
        const menu = button?.matches("[data-library-guide]>button[aria-haspopup=dialog]");
        if (!menu && !button?.textContent.includes("피드백")) return;
        const start = performance.now();
        window.clicks[menu ? "menu" : "form"] = start;
        const check = () => {
          const ready = menu ? document.querySelector("dialog[open]")?.textContent.includes("피드백")
            : document.querySelector("dialog[open] textarea");
          if (ready) window.timings[menu ? "menuMs" : "formMs"] = Math.round(performance.now() - start);
          else if (performance.now() - start < 15000) requestAnimationFrame(check);
        };
        requestAnimationFrame(check);
      }, true);
    });
    const res = await page.goto(url, {waitUntil:"domcontentloaded"});
    assert.equal(res.status(),200);
    const launcher = page.locator("[data-library-guide]>button[aria-haspopup=dialog]");
    await launcher.waitFor({timeout:15000});
    await page.waitForTimeout(1000);
    const row = await page.evaluate(() => {
      const js = performance.getEntriesByType("resource").filter(r => /\/_next\/static\/.*\.js($|\?)/.test(r.name) && r.responseEnd);
      return {js:js.length, encoded:js.reduce((n,r)=>n+r.encodedBodySize,0), raw:js.reduce((n,r)=>n+r.decodedBodySize,0),
        fcp:performance.getEntriesByName("first-contentful-paint")[0]?.startTime, chunk:js.find(r=>r.name.includes("library/page"))?.name.split("?")[0].split("/").pop()};
    });
    await page.evaluate(() => { window.clicks.pointer = performance.now(); });
    await launcher.tap();
    const dialog = page.locator("dialog[open]");
    const feedback = dialog.getByRole("button",{name:"운영자에게 피드백 보내기"});
    await feedback.waitFor({timeout:15000});
    assert.equal(requests.length,0);
    await feedback.tap();
    await dialog.locator("textarea").waitFor({timeout:15000});
    await page.waitForFunction(()=>window.timings.formMs !== undefined);
    await dialog.getByRole("button",{name:"대화 닫기"}).tap();
    assert.deepEqual(requests,[["GET",200]]);
    assert.deepEqual(errors,[]);
    const timing = await page.evaluate(() => {
      const resources = performance.getEntriesByType("resource");
      const api = resources.find(r => new URL(r.name).pathname === "/api/library-chat");
      const chunks = resources.filter(r => r.startTime >= window.clicks.pointer &&
        r.responseEnd <= window.clicks.menu + window.timings.menuMs && /\/_next\/static\/.*\.js($|\?)/.test(r.name));
      return {
        ...window.timings,
        menuChunkBytes: chunks.reduce((sum,r)=>sum+r.encodedBodySize,0),
        menuChunkEndMs: Math.round(Math.max(0,...chunks.map(r=>r.responseEnd-window.clicks.menu))),
        apiStartMs: Math.round(api.startTime-window.clicks.form),
        apiMs: Math.round(api.duration),
        apiTtfbMs: Math.round(api.responseStart-api.startTime),
        apiEndToFormMs: Math.round(window.clicks.form+window.timings.formMs-api.responseEnd),
      };
    });
    rows.push({...row,...timing});
    console.error(i+1,rows.at(-1));
    await page.close();
  }
  const median = Object.fromEntries(["encoded","raw","fcp","menuMs","formMs","menuChunkBytes","menuChunkEndMs","apiStartMs","apiMs","apiTtfbMs","apiEndToFormMs"].map(k=>[k,rows.map(r=>r[k]).sort((a,b)=>a-b)[2]]));
  console.log(JSON.stringify({url,chromium:browser.version(),median,rows},null,2));
} finally {await browser.close();}

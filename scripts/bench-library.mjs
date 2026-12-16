import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const origin = "http://127.0.0.1:3483";
const browser = await chromium.launch();
const intent = process.argv.includes("--intent");
const results = {};
try {
  for (const mode of intent ? ["direct", "touch", "mouse"] : ["direct"]) {
    const rows = [];
    for (let i = 0; i < 10; i++) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      await page.route("**/*", r => r.request().url().startsWith(origin + "/") ? r.continue() : r.abort());
      if (intent) await page.route("**/api/library-chat", route => route.fulfill({json:{messages:[]}}));
      await page.addInitScript(() => {
        new PerformanceObserver(list => { window.lastPaint = list.getEntries().at(-1).startTime; })
          .observe({type:"largest-contentful-paint", buffered:true});
      });
      await page.goto(origin + "/ko/app/library?pokit_app=1&picker=1", {waitUntil:"domcontentloaded"});
      await page.locator("[data-library-guide]>button[aria-haspopup=dialog]").waitFor({timeout:6000});
      await page.waitForTimeout(1000);
      const row = await page.evaluate(() => {
        const js = performance.getEntriesByType("resource").filter(r => /\.js($|\?)/.test(r.name) && r.responseEnd);
        const total = key => js.reduce((sum,r)=>sum+r[key],0);
        return {js:js.length, raw:total("decodedBodySize"), encoded:total("encodedBodySize"),
          html:performance.getEntriesByType("navigation")[0].encodedBodySize,
          fcp:performance.getEntriesByName("first-contentful-paint")[0]?.startTime,lcp:window.lastPaint};
      });
      if (!row.raw || !row.lcp || !row.fcp) throw Error(JSON.stringify(row));
      if (intent || process.argv.includes("--guide")) {
        Object.assign(row, await page.evaluate(async mode => {
          const measure = async (button, ready) => {
            if (mode !== "direct") {
              button.dispatchEvent(new PointerEvent(mode === "touch" ? "pointerdown" : "pointerover", {
                bubbles: true, pointerType: mode,
              }));
              await new Promise(resolve => setTimeout(resolve, mode === "touch" ? 80 : 150));
            }
            const start = performance.now();
            button.click();
            while (!ready()) {
              if (performance.now() - start > 6000) throw Error("Guide did not open");
              await new Promise(resolve => requestAnimationFrame(resolve));
            }
            const ms = Math.round(performance.now() - start);
            const bytes = performance.getEntriesByType("resource")
              .filter(r => /\.js($|\?)/.test(r.name) && r.responseEnd)
              .reduce((sum, r) => sum + r.encodedBodySize, 0);
            return {ms, bytes};
          };
          const feedback = () => [...document.querySelectorAll("dialog[open] button")]
            .find(b => b.textContent.includes("피드백"));
          const menu = await measure(document.querySelector("[data-library-guide]>button"), feedback);
          const form = await measure(feedback(), () => document.querySelector("dialog[open] textarea"));
          return {menuMs: menu.ms, menuBytes: menu.bytes, formMs: form.ms, formBytes: form.bytes};
        }, mode));
      }
      if (i) rows.push(row);
      await page.close();
    }
    const median = Object.fromEntries(Object.keys(rows[0]).map(k=>[k,rows.map(r=>r[k]).sort((a,b)=>a-b)[4]]));
    results[mode] = {median, rows};
  }
  console.log(JSON.stringify({build:readFileSync(".next/BUILD_ID","utf8"),chromium:browser.version(),...(intent ? results : results.direct)},null,2));
} finally {await browser.close();}

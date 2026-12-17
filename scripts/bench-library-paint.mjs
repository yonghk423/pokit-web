import { chromium } from "playwright";
import assert from "node:assert/strict";

const url = "https://www.pokitstory.com/ko/app/library";
const browser = await chromium.launch();
const rows = [];
try {
  for (let i = 0; i < 7; i++) {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await page.addInitScript(() => {
      performance.setResourceTimingBufferSize(1000);
      window.paints = [];
      new PerformanceObserver(list => {
        for (const e of list.getEntries()) {
          window.paints.push({ms: Math.round(e.startTime), size:e.size,
            element:e.element?.tagName, label:e.element?.textContent?.trim().slice(0,32),
            asset:e.url?.split("?")[0].split("/").pop()});
        }
      }).observe({type:"largest-contentful-paint", buffered:true});
    });
    const response = await page.goto(url,{waitUntil:"domcontentloaded"});
    assert.equal(response.status(),200);
    await page.waitForTimeout(5000);
    const row = await page.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0];
      const res = performance.getEntriesByType("resource").filter(r=>r.responseEnd);
      const assets=res.filter(r=>new URL(r.name).origin===location.origin);
      const fonts=assets.filter(r=>/\.(ttf|woff2?)($|\?)/.test(r.name));
      const sum = records => records.reduce((n,r)=>n+r.encodedBodySize,0);
      const last=window.paints.at(-1);
      const fcp=Math.round(performance.getEntriesByName("first-contentful-paint")[0].startTime);
      const ttfb=Math.round(nav.responseStart);
      return {ttfb,fcp,lcp:last.ms,postTtfbFcp:fcp-ttfb,postTtfbLcp:last.ms-ttfb,
        load:Math.round(nav.loadEventEnd),fontBytes:sum(fonts),transferBytes:nav.transferSize+assets.reduce((n,r)=>n+r.transferSize,0),sameOriginBytes:sum(assets)+nav.encodedBodySize,
        paints:window.paints,chunk:assets.find(r=>r.name.includes("library/page-"))?.name.split("?")[0].split("/").pop(),
        assets:assets.filter(r=>r.encodedBodySize>50000 || /-96\./.test(r.name) || /\.css($|\?)/.test(r.name)).map(r=>({
          file:r.name.split("?")[0].split("/").pop(),bytes:r.encodedBodySize,transfer:r.transferSize,start:Math.round(r.startTime),end:Math.round(r.responseEnd)}))};
    });
    rows.push(row);
    console.error(i+1,row.ttfb,row.fcp,row.lcp,row.fontBytes,row.paints.at(-1));
    if (!i) console.error(row.assets);
    await page.close();
  }
  const median=Object.fromEntries(Object.keys(rows[0]).filter(k=>typeof rows[0][k]==="number")
    .map(k=>[k,rows.map(r=>r[k]).sort((a,b)=>a-b)[3]]));
  console.log(JSON.stringify({url,chromium:browser.version(),median,rows},null,2));
} finally {await browser.close();}

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { reader } from "./village-reader.mjs";
const origin = "http://localhost:3107",
  url = origin + "/app/village",
  api = origin + "/api/library-notes/v1/posts";
const key = () => randomUUID().replaceAll("-", "");
const marker = "QA" + key().slice(0, 6);
const yes = JSON.parse(
  readFileSync(new URL("./village.contract.json", import.meta.url)),
).save.payload;
const apple = {
  source: "apple-books",
  book: {
    itemId: 731597025,
    title: "Bad Feminist",
    author: "Roxane Gay",
    link: "https://books.apple.com/us/book/bad-feminist/id731597025",
  },
};

const act = async (p, action, data, expected = 200) => {
  const r = await p.evaluate(
    async ({ api, action, data }) => {
      const res = await fetch(api, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-village-view": window.doc,
          "x-village-csrf": window.csrf,
        },
        body: JSON.stringify({ action, data }),
      });
      return { status: res.status, body: await res.json() };
    },
    { api, action, data: { key: key(), ...data } },
  );
  assert.equal(
    r.status,
    expected,
    action + " " + r.status + " " + r.body.error,
  );
  return r.body;
};
async function page(browser, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 745 } });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8500);
  const ticket = reader();
  p.qaDelete = ticket.deleteAnonymous;
  await p.exposeFunction("ticket", ticket);
  await p.addInitScript(
    ({ yes, apple }) => {
      window.doc = crypto.randomUUID();
      window.log = [];
      window.pick = yes;
      window.other = apple;
      const request = window.fetch.bind(window);
      window.fetch = async (...args) => {
        const res = await request(...args);
        if (String(args[0]).endsWith("/session"))
          window.csrf = (await res.clone().json()).csrf;
        return res;
      };
      window.ReactNativeWebView = {
        async postMessage(data) {
          const { type, requestId, payload } = JSON.parse(data);
          const action = type.split(".")[2];
          window.log.push({ action, requestId, payload });
          function send(name, payload) {
            window.dispatchEvent(
              new MessageEvent("message", {
                data: JSON.stringify({
                  type: "daylight.notes." + name + ".v1",
                  requestId,
                  viewId: window.doc,
                  payload,
                }),
              }),
            );
          }
          if (action === "ready" || action === "renew") {
            send(action === "ready" ? "init" : "ticket", {
              code: await window.ticket(window.doc),
              month: "2026-12",
              locale: localStorage.qaLocale || "ko",
              features: ["draft", "renew", "reveal", "editing"],
            });
          }
          if (action === "pick")
            send("picked", { result: "selected", selection: window.pick });
          if (action === "save")
            send("saved", { result: window.full ? "storage_error" : "added" });
          if (action === "draft") {
            const k = "test-draft-" + payload.edition;
            if (payload.operation === "write")
              localStorage.setItem(k, JSON.stringify(payload.value));
            if (payload.operation === "clear") localStorage.removeItem(k);
            send("draftResult", {
              result: "ok",
              value: JSON.parse(localStorage.getItem(k)),
            });
          }
        },
      };
    },
    { yes, apple },
  );
  p.on("pageerror", (e) => console.error("pageerror", e.message));
  await p.goto(url);
  await p.locator("header button").waitFor();
  return p;
}
const click = async (p, name) =>
  p.getByRole("button", { name, exact: typeof name === "string" }).click();
const row = (p, reason) => p.locator("article").filter({ hasText: reason });
const start = async (p) => {
  await p.locator("header button").click();
};

export { page, act, click, row, yes, apple, key, marker, api, origin, start };

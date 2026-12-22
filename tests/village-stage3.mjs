import { chromium, request } from "playwright";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  page,
  act,
  click,
  row,
  yes,
  apple,
  key,
  api,
  origin,
} from "./village-harness.mjs";
if (
  process.env.VILLAGE_LOCAL_AUTH !== "supabase" ||
  process.env.VILLAGE_SUPABASE_URL !== "http://127.0.0.1:56321"
)
  throw Error("Requires the dedicated phase-three local database");
const cli = fileURLToPath(
  new URL("../../pokit/scripts/village-dev/moderate.mjs", import.meta.url),
);
function ops(op, id) {
  return JSON.parse(
    execFileSync(process.execPath, [
      cli,
      "--local",
      op,
      ...(id ? [String(id)] : []),
    ]),
  );
}
const browser = await chromium.launch();
const readers = [];
const name = "책갈피" + key().slice(0, 3);
async function create(width) {
  const p = await page(browser, width);
  readers.push(p);
  return p;
}
const pub = async (p) => (await (await p.request.get(api)).json()).posts;
const publish = (p, entry, reason, code = 200) =>
  act(
    p,
    "publish",
    {
      entry,
      nickname: name,
      reason,
      locale: "ko",
      consent: true,
      consentVersion: 1,
    },
    code,
  );
const ready = (p) => p.locator("nav button").first().waitFor();
const view = async (p, text) => {
  await p.reload();
  await ready(p);
  await row(p, text).waitFor();
};
const expectGone = async (p, text) =>
  row(p, text).waitFor({ state: "detached" });
const qa = "눈이 올 때마다 첫 문장이 생각나는 책이에요.",
  qb = "다시 읽을 때마다 밑줄 긋는 곳이 달라져요.",
  qc = "겨울 기차에서 한 번 더 읽고 싶어요.";
const reports = [];
try {
  assert.equal(ops("queue").mode, "on");
  const a = await create(402),
    b = await create(320),
    c = await create(390);
  for (const input of [
    "buy now",
    "죽어라",
    "死ね",
    "去死",
    "name@example.org",
    "010 1234 5678",
  ])
    await publish(a, yes, input, 422);
  const note = (await publish(a, yes, qa)).posts[0];
  const other = (await publish(a, apple, qb)).posts[0];
  const limited = await publish(
    a,
    {
      source: "yes24",
      book: { itemId: 111, link: "https://www.yes24.com/product/goods/111" },
    },
    "limit",
    429,
  );
  assert.ok(limited.retryAfter >= 1 && limited.retryAfter <= 60);
  const third = (await publish(c, yes, qc)).posts[0];
  const id = note.id;
  await act(a, "block", { id }, 403);
  await act(a, "report", { id, kind: "post", reason: "spam" }, 403);
  await act(b, "report", { id, kind: "post", reason: "unknown" }, 422);
  await act(b, "mode", { mode: "off" }, 400);
  const headers = { origin, "Content-Type": "application/json" };
  assert.equal(
    (
      await request
        .newContext()
        .then((r) =>
          r.post(api, { headers, data: { action: "block", data: { id } } }),
        )
    ).status(),
    401,
  );
  for (const [lang, me, opts, block, privacy] of [
    ["en", "My picks", "More options", "Block reader", "Rules and privacy"],
    [
      "ja",
      "自分の投稿",
      "その他",
      "投稿者をブロック",
      "利用ルールとプライバシー",
    ],
    ["zh-TW", "我的推薦", "更多選項", "封鎖作者", "使用規範與隱私"],
  ]) {
    await b.evaluate((l) => (localStorage.qaLocale = l), lang);
    await view(b, qa);
    await click(row(b, qa), opts);
    await row(b, qa).getByText(block).waitFor();
    await click(b, me);
    await b.getByText(privacy, { exact: true }).click();
    await b.getByText(/pokit.app.help/).waitFor();
    assert.ok(
      await b.evaluate(() => document.documentElement.scrollWidth <= 320),
    );
  }
  await b.evaluate(() => (localStorage.qaLocale = "ko"));
  await view(b, qa);
  await click(row(b, qa), "더보기");
  if (process.env.VILLAGE_CAPTURE)
    await b
      .locator("main")
      .screenshot({ path: process.env.VILLAGE_CAPTURE + "/safety-menu.png" });
  await click(row(b, qa), "작성자 차단");
  await click(row(b, qa), "작성자 차단");
  await expectGone(b, qa);
  await expectGone(b, qb);
  assert.equal(await row(b, qc).count(), 1);
  await view(b, qc);
  assert.equal(await row(b, qa).count(), 0);
  await act(b, "heart", { id, liked: true }, 404);
  const blockList = (await act(b, "blocks", {})).blocks;
  assert.equal(blockList.length, 1);
  await act(c, "unblock", { blockId: blockList[0].id });
  assert.equal((await act(b, "blocks", {})).blocks.length, 1);
  await click(b, "내 추천");
  await click(b, "차단한 독자");
  if (process.env.VILLAGE_CAPTURE)
    await b
      .locator("main")
      .screenshot({ path: process.env.VILLAGE_CAPTURE + "/blocks.png" });
  await click(b, "차단 해제");
  await b.getByText("차단한 독자가 없어요.").waitFor();
  await click(b, "전체");
  await row(b, qa).waitFor();
  for (const [title, kind, reason] of [
    [qa, "추천 글 신고", "personal"],
    [qb, "닉네임 신고", "abuse"],
  ]) {
    const card = row(b, title);
    await click(card, "더보기");
    await click(card, kind);
    await card.locator("select").selectOption(reason);
    await click(card, "신고하고 숨기기");
    await expectGone(b, title);
  }
  await act(b, "report", { id, kind: "post", reason: "personal" });
  await view(b, qc);
  await expectGone(b, qa);
  await expectGone(b, qb);
  const q = ops("queue").reports.filter(
    (r) => String(r.post_id) === id || String(r.post_id) === other.id,
  );
  assert.equal(q.length, 2);
  assert.equal(q[0].kind, "post");
  assert.ok(!JSON.stringify(q).includes("reporter"));
  reports.push(...q.map((r) => r.id));
  assert.ok((await pub(b)).some((p) => p.id === id));
  assert.ok(
    !(await pub(b)).some(
      (p) => "authorKey" in p || "moderated" in p || "mine" in p,
    ),
  );
  ops("hide", q[0].id);
  assert.ok(!(await pub(b)).some((p) => p.id === id));
  await act(c, "heart", { id, liked: true }, 404);
  await act(a, "edit", { id, reason: "blocked edit", version: 1 }, 403);
  ops("restore", q[0].id);
  assert.ok((await pub(b)).some((p) => p.id === id));
  ops("restrict_name", q[1].id);
  assert.equal((await pub(b)).find((p) => p.id === id).nickname, null);
  await act(a, "rename", { nickname: "new name" }, 403);
  ops("release_name", q[1].id);
  ops("suspend", q[0].id);
  await act(a, "heart", { id: third.id, liked: true }, 403);
  await act(a, "edit", { id, reason: "restricted", version: 1 }, 403);
  ops("resume", q[0].id);
  assert.equal(
    (await act(a, "edit", { id, reason: qa, version: 1 })).posts[0].version,
    2,
  );
  ops("mode", "read_only");
  await act(c, "edit", { id: third.id, reason: "deny", version: 1 }, 403);
  await act(c, "heart", { id, liked: true }, 403);
  await publish(b, yes, "deny", 403);
  await act(b, "block", { id }, 200);
  await act(b, "unblock", {
    blockId: (await act(b, "blocks", {})).blocks[0].id,
  });
  await act(b, "report", { id, kind: "post", reason: "personal" });
  await click(b, "전체");
  await b.getByText(/지금은 읽기 전용/).waitFor();
  await click(row(b, qc), /서재에 담기/);
  await row(b, qc).getByText("담았어요").waitFor();
  await click(row(b, qc), "더보기");
  await click(row(b, qc), "이 글 숨기기");
  await expectGone(b, qc);
  await act(c, "remove", { id: third.id, version: 1 });
  ops("mode", "off");
  assert.equal((await b.request.get(api)).status(), 503);
  await click(b, "전체");
  await b.getByText(/정비하고/).waitFor();
  await a.reload();
  await a.getByText(/정비하고/).waitFor();
  assert.equal(await a.locator("article").count(), 0);
  ops("mode", "on");
  await click(a, "다시 시도");
  await row(a, qa).waitFor();
  await click(b, "다시 시도");
  await ready(b);
  await expectGone(b, qa);
  const own = (await publish(b, yes, "어느 겨울밤에 펼쳐 보기 좋은 책이에요."))
    .posts[0];
  await act(c, "heart", { id, liked: true });
  await act(b, "activity", { confirm: false }, 422);
  await click(b, "내 추천");
  await row(b, "어느 겨울밤에 펼쳐 보기 좋은 책이에요.").waitFor();
  await click(b, "내 공개 활동 삭제");
  if (process.env.VILLAGE_CAPTURE)
    await b
      .locator("main")
      .screenshot({ path: process.env.VILLAGE_CAPTURE + "/activity.png" });
  await click(b, "취소");
  assert.ok((await pub(b)).some((n) => n.id === own.id));
  await click(b, "내 공개 활동 삭제");
  await click(b, "내 공개 활동 삭제");
  await b.getByText(/공개 활동을 삭제했어요/).waitFor();
  await act(b, "list", {}, 401);
  assert.ok(!(await pub(a)).some((n) => n.id === own.id));
  await b.reload();
  await ready(b);
  assert.equal((await act(b, "list", {})).nickname, null);
  assert.equal(await a.qaDelete(false), false);
  assert.equal(await a.qaDelete(true), true);
  await act(a, "list", {}, 401);
  assert.ok(!(await pub(c)).some((n) => n.id === id || n.id === other.id));
  assert.equal(ops("history")[0].operator_name, "village_qa_operator");
  console.log(
    "PASS: three readers, 4-language filters, reports, private queue, idempotency, hide, same-name block/unblock, moderation, audit, modes, storage, activity and anonymous account deletion, old session rejected",
  );
} finally {
  ops("mode", "on");
  for (const id of reports) ops("resolve", id);
  for (const p of readers) await p.qaDelete(true).catch(() => {});
  await browser.close();
}

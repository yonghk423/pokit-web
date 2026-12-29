import { reviewName, type Status } from "./reviews";
import { readUiPin, uiPinPath, uiReviewTarget } from "./ui-pin";
import { site } from "../../config/site";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type WorkspaceEvent = {
  created_at: string;
  kind: "generation" | "feedback";
  mode: "sample" | "template" | "ai" | "imported" | "shared";
  id?: string;
  suggestion_document?: string | null;
  share_suggestion?: boolean;
  review_target?: string | null;
  review_status?: Status | null;
  rating?: number;
  role?: string;
  comment?: string;
  duration_ms?: number;
  slack_due_at?: string | null;
  slack_attempts?: number;
};

const url = process.env.WORKSPACE_SUPABASE_URL;
const key = process.env.WORKSPACE_SUPABASE_SERVICE_KEY;
const local = !url && !key && process.env.NODE_ENV !== "production";
const directory = path.join(process.cwd(), ".pokit-ai");
const eventsPath = path.join(directory, "events.jsonl");

export function workspaceConfig() {
  const store: "local" | "supabase" | "off" = local
    ? "local"
    : url && key
      ? "supabase"
      : "off";
  const token = process.env.WORKSPACE_N8N_TOKEN;
  return {
    store,
    live:
      store !== "off" &&
      Boolean(
        process.env.WORKSPACE_OPENAI_KEY ||
        (token && process.env.WORKSPACE_GENERATE_URL),
      ),
    slack: store === "supabase" && Boolean(process.env.WORKSPACE_SLACK_WEBHOOK),
    notify: Boolean(token && process.env.WORKSPACE_FEEDBACK_URL),
  };
}
export async function database(
  resource: string,
  data?: unknown,
  method = data ? "POST" : "GET",
  conflict: "ignore" | "merge" = "ignore",
) {
  const analytics = resource.startsWith("pokit_analytics?") ||
    resource === "rpc/pokit_analytics_claim";
  const base = (analytics && process.env.ANALYTICS_SUPABASE_URL) || url;
  const apiKey = (analytics && process.env.ANALYTICS_SUPABASE_SERVICE_KEY) || key;
  if (!base || !apiKey) throw new Error("Storage not configured");
  const response = await fetch(
    base.trim().replace(/\/$/, "") + "/rest/v1/" + resource,
    {
      method,
      headers: {
        ...(method === "PATCH" && resource.includes("select=id")
          ? { Prefer: "return=representation" }
          : {}),
        ...(method === "POST" && resource.endsWith("?on_conflict=id")
          ? { Prefer: "resolution=" + conflict + "-duplicates" }
          : {}),
        apikey: apiKey,
        ...(!apiKey.startsWith("sb_secret_") && {
          Authorization: "Bearer " + apiKey,
        }),
        "Content-Type": "application/json",
      },
      body: data ? JSON.stringify(data) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    },
  );
  if (!response.ok) {
    if (analytics) {
      const result = await response.json().catch(() => null);
      const code = result?.code;
      const kind = resource.startsWith("rpc/") ? "lease" : resource.includes("report*") ? "reports" : "data";
      const reason = typeof code === "string" && /^[A-Z0-9]{5,10}$/.test(code)
        ? code : result?.message?.includes("API key") ? "auth" : result ? "json" : "text";
      console.warn("[analytics] storage", method, response.status, kind, reason,
        response.headers.has("sb-request-id") ? "rest" : "gateway");
    }
    throw new Error("Storage unavailable");
  }
  return response;
}

export async function updateReview(id: string, status: Status) {
  if (local) {
    await writeFile(path.join(directory, id + ".status"), status, {
      mode: 0o600,
    });
    return;
  }
  const res = await database(
    "pokit_workspace_events?kind=eq.feedback&id=eq." +
      encodeURIComponent(id) +
      "&select=id",
    { review_status: status },
    "PATCH",
  );
  if (!(await res.json()).length) throw new Error("Missing review");
}

export async function record(event: WorkspaceEvent) {
  if (local) {
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await appendFile(
      eventsPath,
      JSON.stringify({ ...event, id: crypto.randomUUID() }) + "\n",
      { mode: 0o600 },
    );
    return;
  }
  await database(
    "pokit_workspace_events",
    event.kind === "feedback" && workspaceConfig().slack
      ? { ...event, slack_due_at: event.created_at }
      : event,
  );
}

export async function queueUiReview(event: WorkspaceEvent & { id: string }) {
  if (!workspaceConfig().slack) throw new Error("Slack is not configured");
  await database("pokit_workspace_events?on_conflict=id", {
    ...event,
    slack_due_at: event.created_at,
  });
}

export async function recentEvents(): Promise<WorkspaceEvent[]> {
  if (!local)
    return (
      await database("pokit_workspace_events?order=created_at.desc&limit=500")
    ).json();
  const raw = await readFile(eventsPath, "utf8").catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return "";
      throw error;
    },
  );
  const rows: WorkspaceEvent[] = raw
    .trim()
    .split("\n")
    .filter(Boolean)
    .slice(-500)
    .reverse()
    .map((line) => JSON.parse(line));
  return Promise.all(
    rows.map(async (row) => {
      if (row.kind === "feedback" && row.id) {
        const status = await readFile(
          path.join(directory, row.id + ".status"),
          "utf8",
        ).catch(() => null);
        if (status) row.review_status = status as Status;
      }
      return row;
    }),
  );
}

// Reserve before calling the generation provider. Failed provider requests also consume a slot.
export async function reserveGeneration() {
  const limit = Number(process.env.WORKSPACE_DAILY_LIMIT ?? "20");
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 1000) return false;
  if (!local)
    return (
      (await (
        await database("rpc/pokit_reserve_generation", { daily_limit: limit })
      ).json()) === true
    );
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const day = new Date().toISOString().slice(0, 10);
  for (let i = 0; i < limit; i++) {
    try {
      await writeFile(path.join(directory, day + "-" + i), "", { flag: "wx" });
      return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }
  return false;
}

export async function deliverNotification() {
  const destination = process.env.WORKSPACE_SLACK_WEBHOOK;
  if (
    !destination ||
    !destination.startsWith("https://hooks.slack.com/services/")
  )
    throw new Error("Invalid Slack configuration");
  const [item] = await (
    await database("rpc/pokit_claim_notification_v3", {})
  ).json();
  if (!item) return false;
  const target = reviewName(item.review_target ?? "");
  const share =
    item.rating == null &&
    item.mode === "shared" &&
    target &&
    !item.review_target.startsWith("brief-") &&
    item.suggestion;
  const plain = (text: string) => ({ type: "plain_text", text, emoji: false });
  const admin = "https://www.pokitstory.com/ko/ai-infra/admin";
  const [pinHash, ...summary] =
    item.review_target === uiReviewTarget && share
      ? String(item.document ?? "").split("\n")
      : [];
  const pin = pinHash ? readUiPin(pinHash) : null;
  const document = pin ? summary.join("\n") : item.document;
  const section = (text: string) => ({ type: "section", text: plain(text) });
  const context = (text: string) => ({ type: "context", elements: [plain(text)] });
  const pinLink = pin && {
    type: "section",
    text: {
      type: "mrkdwn",
      text: "<" + site.siteUrl + uiPinPath(pin) +
        ("page" in pin ? "|운영 웹에서 핀 위치 열기>" : "|Storybook에서 핀 위치 열기>"),
    },
  };
  const documentTitle = summary[0]?.match(/^제목 · (.+)$/)?.[1];
  const documentFields = ["현재 문제", "개선 요청", "기대 효과"].map(
    (label, index) => {
      const prefix = label + " · ";
      const line = summary[index + 1];
      const value = line?.startsWith(prefix) ? line.slice(prefix.length) : "";
      return { label, value };
    },
  );
  const feedbackBlocks = pin && pinLink && documentTitle && summary.length === 4 &&
    documentFields.every(({ value }) => value.trim()) ? [
    documentTitle.length <= 150
      ? { type: "header", text: plain(documentTitle) }
      : section(documentTitle),
    context(target + " · " + pin.label + ("page" in pin ? " · " + pin.page : "")),
    ...documentFields.flatMap(({ label, value }) => [context(label), section(value)]),
    pinLink,
    { type: "divider" },
    context("건의 원문"),
    section(item.suggestion),
  ] : [
    { type: "header", text: plain("POKIT Web · 새 건의") },
    {
      type: "section",
      fields: [plain("대상 · " + target), plain("직군 · " + item.role)],
    },
    ...(document ? [section("피드백 문서\n" + document)] : []),
    ...(pinLink ? [pinLink] : []),
    section(document ? "건의 원문\n" + item.suggestion : item.suggestion),
  ];
  // This target is reserved for authenticated design approvals. Public feedback
  // schemas only accept targets from reviewName(), which excludes design-pr-*.
  const design = /^design-pr-[1-9]\d*$/.test(item.review_target ?? "") &&
    item.role === "POKIT" && typeof item.suggestion === "string";
  const message = await fetch(destination, {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(4500),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: design ? item.suggestion :
        (item.rating == null
          ? "POKIT Web · 새 건의\n" + item.role
          : "POKIT Web · 새 의견\n평점 " +
            item.rating +
            "/5 · " +
            item.role +
            " · " +
            item.mode) +
        "\n<https://www.pokitstory.com/ko/ai-infra/admin|관리자 화면 열기>",
      ...(share && {
        blocks: [
          ...feedbackBlocks,
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: "<" + admin + "|관리자 화면에서 처리하기>",
            },
          },
        ],
      }),
      unfurl_links: false,
      unfurl_media: false,
    }),
  });
  if (!message.ok || (await message.text()).trim() !== "ok")
    throw new Error("Slack delivery failed");
  await database(
    "pokit_workspace_events?id=eq." + encodeURIComponent(item.id),
    { slack_due_at: null },
    "PATCH",
  );
  return true;
}

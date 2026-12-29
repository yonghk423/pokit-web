export function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

// Instance-local burst protection. The paid generation budget is shared in Postgres.
const bursts = new Map<string, { until: number; count: number }>();
function tooFrequent(req: Request) {
  const address =
    (process.env.VERCEL ? req.headers.get("x-vercel-forwarded-for") : null) ??
    "local";
  const now = Date.now();
  for (const [ip, entry] of bursts) if (entry.until <= now) bursts.delete(ip);
  const entry = bursts.get(address) ?? { until: now + 60000, count: 0 };
  bursts.set(address, entry);
  return ++entry.count > 20;
}

async function readInput(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let raw = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 8192) {
      await reader.cancel();
      return null;
    }
    raw += decoder.decode(value, { stream: true });
  }
  return JSON.parse(raw + decoder.decode());
}

export async function readWorkspaceRequest(req: Request): Promise<unknown> {
  const origin = req.headers.get("origin");
  // Next may reconstruct req.url with an internal hostname behind the proxy.
  if (
    origin &&
    (!URL.canParse(origin) ||
      new URL(origin).host !== req.headers.get("host") ||
      req.headers.get("sec-fetch-site") === "cross-site")
  )
    return fail(403, "허용되지 않은 요청입니다.");
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
    return fail(415, "JSON 형식으로 전송하십시오.");
  if (tooFrequent(req)) return fail(429, "잠시 후 다시 시도하십시오.");
  const size = Number(req.headers.get("content-length"));
  if (!req.body || size > 8192) return fail(413, "요청 크기를 확인하십시오.");
  return readInput(req.body).catch(() => null);
}

import { createHmac, createHash, timingSafeEqual } from "node:crypto";
const digest = (text: string) =>
  createHash("sha256").update(text).digest("hex");
export function derive(purpose: string) {
  const secret = process.env.VILLAGE_OBSERVER_KEY;
  if (!secret || !/^[a-f0-9]{64}$/.test(secret)) return "";
  return createHmac("sha256", Buffer.from(secret, "hex"))
    .update("village-cafe/v1/" + purpose)
    .digest("hex");
}
export const appPass = (token: string) => derive("app/" + digest(token));
export function authorized(token: string, pass: string) {
  const expected = appPass(token);
  return (
    !!expected &&
    /^[0-9a-f]{64}$/.test(pass) &&
    timingSafeEqual(Buffer.from(expected), Buffer.from(pass))
  );
}
export function chatStore(token: string, doc: string, csrf: string) {
  const key = process.env.VILLAGE_SUPABASE_PUBLISHABLE_KEY;
  const proof = derive("meter");
  return async (operation: string, data: object = {}) => {
    if (!key || !proof) throw Error("configuration");
    const response = await fetch(
      "https://wvvtyaxsedpqiscogrwk.supabase.co/rest/v1/rpc/village_cafe_ai",
      {
        method: "POST",
        headers: { apikey: key, "Content-Type": "application/json" },
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
        body: JSON.stringify({
          proof,
          operation,
          data,
          session_digest: digest(token),
          view_id: doc,
          csrf_digest: digest(csrf),
        }),
      },
    );
    if (!response.ok) throw Error("storage");
    return response.json();
  };
}

import { isLocale } from "@/i18n/config";
import { headers, target } from "./rpc";

// A model or cache hit can return a fluent answer entirely in the wrong script.
const targetScript = {
  ko: /\p{Script=Hangul}/u,
  en: /\p{Script=Latin}/u,
  ja: /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u,
  "zh-TW": /\p{Script=Han}/u,
};

const failure = (status: number) => Response.json({ error: "unavailable" }, { status, headers });

export async function translatePost(req: Request, operator = false) {
  if (process.env.NEXT_PUBLIC_VILLAGE_TRANSLATION === "0") return failure(404);
  const server = target(req, operator);
  if (!server) return failure(403);
  if (Number(req.headers.get("content-length")) > 256) return failure(413);
  // A public reader supplies a reference, never text to send to a model.
  const reader = req.body?.getReader();
  if (!reader) return failure(400);
  let body;
  try {
    let raw = "";
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 256) {
        await reader.cancel();
        return failure(413);
      }
      raw += decoder.decode(value, { stream: true });
    }
    body = JSON.parse(raw + decoder.decode());
  } catch {
    return failure(400);
  }
  const { id, target: language, hash } = body ?? {};
  if (typeof id !== "string" || !/^[1-9]\d{0,18}$/.test(id) ||
      BigInt(id) > BigInt("9223372036854775807") || !isLocale(language) ||
      typeof hash !== "string" || !/^[a-f0-9]{64}$/.test(hash) ||
      Object.keys(body).length !== 3) return failure(400);
  try {
    const result = await server.rpc("village_translate", { id, target: language, hash });
    if (result?.error === "missing") return failure(404);
    if (result?.error === "limited") return failure(429);
    if (result?.error === "pending") return failure(409);
    if (typeof result?.text !== "string" || !result.text || result.text.length > 1200)
      return failure(503);
    if (/\p{Letter}/u.test(result.text) && !targetScript[language].test(result.text))
      return failure(503);
    return Response.json({ text: result.text }, { headers });
  } catch {
    return failure(503);
  }
}

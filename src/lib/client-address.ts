import { isIP } from "node:net";

// On the direct Cloud Run endpoint, only trust the hop appended by Google.
export function clientAddress(request: Request) {
  const raw = process.env.K_SERVICE
    ? request.headers.get("x-forwarded-for")?.split(",").at(-1)
    : process.env.VERCEL ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0] : null;
  const address = raw?.trim();
  return address && isIP(address) ? address : null;
}

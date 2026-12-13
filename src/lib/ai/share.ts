import { briefSchema, examples, type Brief } from "./brief";

// Keep the document in the fragment. The HTTP request and server logs never contain the brief.
export function shareHash(plan: Brief) {
  const json = JSON.stringify(plan);
  const sample = examples.find(
    (example) => JSON.stringify(example.plan) === json,
  );
  if (sample) return "#brief=sample." + sample.icon;
  const bytes = new TextEncoder().encode(json);
  const value = btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  return "#brief=" + value;
}
export function readShare(hash: string) {
  if (!hash.startsWith("#brief=") || hash.length > 65536)
    throw new Error("Invalid link");
  const sample = examples.find(
    (example) => hash === "#brief=sample." + example.icon,
  );
  if (sample) return briefSchema.parse(sample.plan);
  const raw = atob(hash.slice(7).replaceAll("-", "+").replaceAll("_", "/"));
  const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  return briefSchema.parse(JSON.parse(new TextDecoder().decode(bytes)));
}

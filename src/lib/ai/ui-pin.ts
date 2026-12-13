import { z } from "zod";

export const uiReviewTarget = "ui-review";
export const uiPinSchema = z.strictObject({
  story: z
    .string()
    .min(3)
    .max(140)
    .regex(/^[\p{L}\p{N}-]+--[\p{L}\p{N}-]+$/u),
  path: z.array(z.number().int().min(0).max(1000)).min(1).max(24),
  tag: z.string().regex(/^[a-z][a-z0-9-]{0,23}$/),
  label: z.string().min(1).max(100),
  width: z.number().int().min(1).max(3840),
  // The published Storybook path and the element are linked independently of the feedback text.
  state: z.string().max(140).optional(),
});
export type UiPin = z.infer<typeof uiPinSchema>;

export function uiPinHash(pin: UiPin) {
  const bytes = new TextEncoder().encode(JSON.stringify(pin));
  return (
    "#pin=" +
    btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/, "")
  );
}

export function readUiPin(hash: string): UiPin | null {
  const encoded = hash.match(/^#pin=([A-Za-z0-9_-]{1,2048})$/)?.[1];
  if (!encoded) return null;
  try {
    const bytes = Uint8Array.from(
      atob(encoded.replaceAll("-", "+").replaceAll("_", "/")),
      (byte) => byte.charCodeAt(0),
    );
    return uiPinSchema.parse(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}

export function uiPinPath(pin: UiPin) {
  return "/ko/ai-infra" + uiPinHash(pin);
}

export function describePin(pin: UiPin) {
  return pin.label + " · " + pin.width + "px";
}

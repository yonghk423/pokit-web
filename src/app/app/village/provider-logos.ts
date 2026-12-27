import { readFileSync } from "node:fs";
import { join } from "node:path";

// Ship the two tiny WebPs in the initial Village response. A fresh, incognito
// WebView can then open sign-in without fetching either image on tap.
const assets = join(process.cwd(), "src/assets/daylight");
export const providerLogos = {
  google: `data:image/webp;base64,${readFileSync(join(assets, "google.webp"), "base64")}`,
  apple: `data:image/webp;base64,${readFileSync(join(assets, "apple.webp"), "base64")}`,
};

export type ProviderLogos = typeof providerLogos;

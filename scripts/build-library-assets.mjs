// Offline WebP variants for the 32px header and 24px CTA at up to 3x DPR.
// Keep the public originals for metadata, other clients and future rebuilds.
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const target = new URL("../src/assets/library-ui/", import.meta.url);
await mkdir(target, { recursive: true });
for (const name of ["icon", "apple-logo"]) {
  const input = fileURLToPath(new URL(`../public/${name}.png`, import.meta.url));
  const output = fileURLToPath(new URL(`${name}-96.webp`, target));
  const result = await sharp(input).resize({width:96,withoutEnlargement:true})
    .webp({quality:90,alphaQuality:100,effort:6}).toFile(output);
  console.log(name, result.width, result.height, result.size);
}

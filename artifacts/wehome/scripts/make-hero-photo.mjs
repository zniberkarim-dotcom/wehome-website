// Makes the self-hosted sizes of a home-page photo (src/lib/heroPhotos.ts) from a source image.
// usage: node scripts/make-hero-photo.mjs <source.jpg|png> <slug> <focalYPercent>
// It needs `sharp`, which is not a dependency of the site: install it where you run this (npm i sharp in a temp folder, NODE_PATH to it).
// Writes public/images/home/<slug>-p-<width>.webp (whole photo, for a tall screen) and <slug>-l-<width>.webp (a wide band centred on the focal height, for a wide screen).
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(process.env.SHARP_FROM ? path.join(process.env.SHARP_FROM, "x.js") : import.meta.url);
const sharp = require("sharp");
const [, , source, slug, focalY = "40"] = process.argv;
const out = path.resolve(import.meta.dirname, "../public/images/home");
fs.mkdirSync(out, { recursive: true });
const meta = await sharp(source).metadata();
const W = meta.width, H = meta.height;
const bandH = Math.min(H, Math.round(W * 0.614)); // 1792 x 1100
const top = Math.max(0, Math.min(H - bandH, Math.round((H * Number(focalY)) / 100 - bandH / 2)));
for (const w of [640, 960, 1280, 1792].filter((x) => x <= W)) {
  const f = path.join(out, `${slug}-p-${w}.webp`);
  await sharp(source).resize({ width: w }).webp({ quality: 68, effort: 5 }).toFile(f);
  console.log(path.basename(f), Math.round(fs.statSync(f).size / 1024) + " KB");
}
for (const w of [960, 1440, 1792].filter((x) => x <= W)) {
  const f = path.join(out, `${slug}-l-${w}.webp`);
  await sharp(source).extract({ left: 0, top, width: W, height: bandH }).resize({ width: w }).webp({ quality: 68, effort: 5 }).toFile(f);
  console.log(path.basename(f), Math.round(fs.statSync(f).size / 1024) + " KB");
}
console.log("source", W, H, "band", bandH, "from", top);

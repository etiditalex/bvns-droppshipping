import sharp from "sharp";
import { writeFile } from "node:fs/promises";

const source = "public/brand/bvns-logo.jpg";
const image = sharp(source);
const meta = await image.metadata();
const width = meta.width ?? 0;
const height = meta.height ?? 0;
const { data, info } = await sharp(source).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const channels = info.channels;

function ink(x, y) {
  const i = (y * width + x) * channels;
  return data[i] < 242 || data[i + 1] < 242 || data[i + 2] < 242;
}

let minX = width;
let maxX = 0;
let minY = height;
let maxY = 0;
const limitX = Math.floor(width * 0.34);
for (let y = 0; y < height; y += 1) {
  for (let x = 0; x < limitX; x += 1) {
    if (!ink(x, y)) continue;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
}

const pad = 28;
const left = Math.max(0, minX - pad);
const top = Math.max(0, minY - pad);
const right = Math.min(width, maxX + pad + 1);
const bottom = Math.min(height, maxY + pad + 1);
const boxW = right - left;
const boxH = bottom - top;
const side = Math.max(boxW, boxH);
const cx = left + boxW / 2;
const cy = top + boxH / 2;
let cropLeft = Math.round(cx - side / 2);
let cropTop = Math.round(cy - side / 2);
cropLeft = Math.max(0, Math.min(cropLeft, width - side));
cropTop = Math.max(0, Math.min(cropTop, height - side));

console.log(JSON.stringify({ width, height, minX, maxX, minY, maxY, cropLeft, cropTop, side }));

const mark = sharp(source)
  .extract({ left: cropLeft, top: cropTop, width: side, height: side })
  .flatten({ background: "#ffffff" });

async function png(size) {
  return mark
    .clone()
    .ensureAlpha()
    .resize(size, size, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .png()
    .toBuffer();
}

function ico(images) {
  const count = images.length;
  const header = 6 + count * 16;
  let offset = header;
  const entries = [];
  const chunks = [];
  for (const image of images) {
    const size = image.size >= 256 ? 0 : image.size;
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size, 0);
    entry.writeUInt8(size, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(image.png.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    chunks.push(image.png);
    offset += image.png.length;
  }
  const dir = Buffer.alloc(6);
  dir.writeUInt16LE(0, 0);
  dir.writeUInt16LE(1, 2);
  dir.writeUInt16LE(count, 4);
  return Buffer.concat([dir, ...entries, ...chunks]);
}

const png32 = await png(32);
const png48 = await png(48);
const png180 = await png(180);
const png192 = await png(192);
const png512 = await png(512);

const favicon = ico([
  { size: 32, png: png32 },
  { size: 48, png: png48 },
]);
if (png32[25] !== 6) throw new Error(`favicon PNG color type is ${png32[25]}, expected RGBA (6)`);
await writeFile("public/favicon.ico", favicon);
await writeFile("app/icon.png", png512);
await writeFile("app/apple-icon.png", png180);
await writeFile("public/apple-touch-icon.png", png180);
await writeFile("public/icon-192.png", png192);
await writeFile("public/icon-512.png", png512);

const logo = await sharp(source).resize({ width: 920, height: 380, fit: "inside", background: "#ffffff" }).toBuffer();
await sharp({ create: { width: 1200, height: 630, channels: 3, background: "#ffffff" } })
  .composite([{ input: logo, gravity: "centre" }])
  .jpeg({ quality: 86 })
  .toFile("public/brand/og.jpg");

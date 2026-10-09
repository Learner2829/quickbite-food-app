/**
 * Generates PWA app icons as PNGs with no external dependencies.
 * Renders at 4x and box-downsamples for smooth anti-aliased edges.
 *
 *   node apps/web/scripts/generate-icons.mjs
 */
import zlib from "node:zlib";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, "..", "public");
fs.mkdirSync(OUT_DIR, { recursive: true });

const SS = 4; // supersample factor

// --- PNG encoding -----------------------------------------------------------
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(size, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0; // filter: none
    rgba.copy(raw, y * stride + 1, y * size * 4, (y + 1) * size * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([signature, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

// --- tiny raster canvas -----------------------------------------------------
function makeCanvas(size) {
  const hi = size * SS;
  return { size, hi, data: new Uint8Array(hi * hi * 4) };
}

function setPx(c, x, y, color) {
  const i = (y * c.hi + x) * 4;
  c.data[i] = color[0];
  c.data[i + 1] = color[1];
  c.data[i + 2] = color[2];
  c.data[i + 3] = color[3] ?? 255;
}

function fillEllipse(c, cx, cy, rx, ry, color, yMax = 1) {
  const W = c.hi;
  const x0 = Math.max(0, Math.floor((cx - rx) * W));
  const x1 = Math.min(W - 1, Math.ceil((cx + rx) * W));
  const y0 = Math.max(0, Math.floor((cy - ry) * W));
  const y1 = Math.min(W - 1, Math.ceil((cy + ry) * W));
  for (let y = y0; y <= y1; y++) {
    const ny = (y + 0.5) / W;
    if (ny > yMax) continue;
    for (let x = x0; x <= x1; x++) {
      const nx = (x + 0.5) / W;
      const d = ((nx - cx) / rx) ** 2 + ((ny - cy) / ry) ** 2;
      if (d <= 1) setPx(c, x, y, color);
    }
  }
}

function fillRoundRect(c, x, y, w, h, r, color) {
  const W = c.hi;
  const left = x;
  const right = x + w;
  const top = y;
  const bottom = y + h;
  const x0 = Math.max(0, Math.floor(left * W));
  const x1 = Math.min(W - 1, Math.ceil(right * W));
  const y0 = Math.max(0, Math.floor(top * W));
  const y1 = Math.min(W - 1, Math.ceil(bottom * W));
  const inCorner = (nx, ny, ccx, ccy) => (nx - ccx) ** 2 + (ny - ccy) ** 2 <= r * r;
  for (let py = y0; py <= y1; py++) {
    const ny = (py + 0.5) / W;
    if (ny < top || ny > bottom) continue;
    for (let px = x0; px <= x1; px++) {
      const nx = (px + 0.5) / W;
      if (nx < left || nx > right) continue;
      let inside = true;
      if (nx < left + r && ny < top + r) inside = inCorner(nx, ny, left + r, top + r);
      else if (nx > right - r && ny < top + r) inside = inCorner(nx, ny, right - r, top + r);
      else if (nx < left + r && ny > bottom - r) inside = inCorner(nx, ny, left + r, bottom - r);
      else if (nx > right - r && ny > bottom - r) inside = inCorner(nx, ny, right - r, bottom - r);
      if (inside) setPx(c, px, py, color);
    }
  }
}

function downsample(c) {
  const { size, hi, data } = c;
  const out = Buffer.alloc(size * size * 4);
  const area = SS * SS;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let dy = 0; dy < SS; dy++) {
        for (let dx = 0; dx < SS; dx++) {
          const i = ((y * SS + dy) * hi + (x * SS + dx)) * 4;
          const alpha = data[i + 3];
          // premultiply to avoid dark halos on transparent edges
          r += data[i] * alpha;
          g += data[i + 1] * alpha;
          b += data[i + 2] * alpha;
          a += alpha;
        }
      }
      const o = (y * size + x) * 4;
      if (a > 0) {
        out[o] = Math.round(r / a);
        out[o + 1] = Math.round(g / a);
        out[o + 2] = Math.round(b / a);
      }
      out[o + 3] = Math.round(a / area);
    }
  }
  return out;
}

// --- the QuickBite burger mark ---------------------------------------------
const ORANGE = [255, 90, 31, 255];
const BUN = [255, 255, 255, 255];
const LETTUCE = [141, 208, 129, 255];
const PATTY = [122, 74, 44, 255];

function drawIcon(size, maskable) {
  const c = makeCanvas(size);
  const radius = maskable ? 0 : 0.22;
  fillRoundRect(c, 0, 0, 1, 1, radius, ORANGE);

  // burger
  fillEllipse(c, 0.5, 0.44, 0.28, 0.18, BUN, 0.44); // top bun dome
  // sesame seeds (orange dots)
  fillEllipse(c, 0.41, 0.39, 0.016, 0.011, ORANGE);
  fillEllipse(c, 0.53, 0.37, 0.016, 0.011, ORANGE);
  fillEllipse(c, 0.48, 0.43, 0.016, 0.011, ORANGE);
  fillRoundRect(c, 0.215, 0.44, 0.57, 0.055, 0.027, LETTUCE); // lettuce
  fillRoundRect(c, 0.23, 0.49, 0.54, 0.08, 0.025, PATTY); // patty
  fillRoundRect(c, 0.25, 0.565, 0.5, 0.1, 0.05, BUN); // bottom bun

  return encodePng(size, downsample(c));
}

const targets = [
  { file: "pwa-192x192.png", size: 192, maskable: false },
  { file: "pwa-512x512.png", size: 512, maskable: false },
  { file: "pwa-maskable-512x512.png", size: 512, maskable: true },
  { file: "apple-touch-icon.png", size: 180, maskable: true },
  { file: "favicon.png", size: 64, maskable: false }
];

for (const target of targets) {
  const png = drawIcon(target.size, target.maskable);
  fs.writeFileSync(path.join(OUT_DIR, target.file), png);
  console.log(`wrote ${target.file} (${png.length} bytes)`);
}

// Simple SVG favicon for crisp browser tabs.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#FF5A1F"/>
  <path d="M18 32a14 11 0 0 1 28 0z" fill="#fff"/>
  <rect x="16" y="32" width="32" height="4" rx="2" fill="#8dd081"/>
  <rect x="17" y="37" width="30" height="5" rx="2" fill="#7a4a2c"/>
  <rect x="18" y="43" width="28" height="7" rx="3.5" fill="#fff"/>
  <circle cx="27" cy="27" r="1.3" fill="#FF5A1F"/>
  <circle cx="36" cy="26" r="1.3" fill="#FF5A1F"/>
</svg>`;
fs.writeFileSync(path.join(OUT_DIR, "favicon.svg"), svg);
console.log("wrote favicon.svg");

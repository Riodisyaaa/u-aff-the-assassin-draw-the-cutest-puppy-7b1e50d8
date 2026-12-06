// Draw the Cutest Puppy — make.fun entry
// Pure Node 22, zero dependencies. Draws one 1024x1024 PNG to output/entry.png
// using procedural pixel drawing (SDF shapes with 1px anti-aliasing) and a
// hand-rolled PNG encoder (node:zlib). Fully deterministic: no randomness,
// no Date, no network, no files read. Run: node main.ts

import * as fs from "node:fs";
import { deflateSync } from "node:zlib";
import { createHash } from "node:crypto";

const W = 1024;
const H = 1024;
const buf = new Uint8Array(W * H * 3); // RGB

type RGB = [number, number, number];

const clamp = (v: number, lo: number, hi: number): number =>
  v < lo ? lo : v > hi ? hi : v;
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

// Source-over blend of one pixel.
function put(x: number, y: number, c: RGB, a: number): void {
  if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
  if (a > 1) a = 1;
  const i = (y * W + x) * 3;
  const ia = 1 - a;
  buf[i] = Math.round(c[0] * a + buf[i] * ia);
  buf[i + 1] = Math.round(c[1] * a + buf[i + 1] * ia);
  buf[i + 2] = Math.round(c[2] * a + buf[i + 2] * ia);
}

// Filled ellipse (optionally rotated) with 1px SDF anti-aliasing.
function ellipse(
  cx: number, cy: number, rx: number, ry: number,
  c: RGB, alpha = 1, rot = 0,
): void {
  const cos = Math.cos(rot), sin = Math.sin(rot);
  const r = Math.max(rx, ry);
  const x0 = Math.max(0, Math.floor(cx - r - 2));
  const x1 = Math.min(W - 1, Math.ceil(cx + r + 2));
  const y0 = Math.max(0, Math.floor(cy - r - 2));
  const y1 = Math.min(H - 1, Math.ceil(cy + r + 2));
  const k = Math.min(rx, ry);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      const u = dx * cos + dy * sin, v = -dx * sin + dy * cos;
      const d = Math.hypot(u / rx, v / ry) - 1;
      const cov = clamp(0.5 - d * k, 0, 1);
      if (cov > 0) put(x, y, c, alpha * cov);
    }
  }
}

function disc(cx: number, cy: number, r: number, c: RGB, alpha = 1): void {
  ellipse(cx, cy, r, r, c, alpha);
}

// Soft radial falloff ellipse (alpha at centre -> 0 at edge): blush, glow.
function softEllipse(
  cx: number, cy: number, rx: number, ry: number, c: RGB, alpha: number,
): void {
  const x0 = Math.max(0, Math.floor(cx - rx));
  const x1 = Math.min(W - 1, Math.ceil(cx + rx));
  const y0 = Math.max(0, Math.floor(cy - ry));
  const y1 = Math.min(H - 1, Math.ceil(cy + ry));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
      if (d < 1) put(x, y, c, alpha * (1 - d * d));
    }
  }
}

// Rounded rectangle via SDF.
function roundRect(
  x: number, y: number, w: number, h: number, r: number, c: RGB, alpha = 1,
): void {
  const x0 = Math.max(0, Math.floor(x - 1));
  const x1 = Math.min(W - 1, Math.ceil(x + w + 1));
  const y0 = Math.max(0, Math.floor(y - 1));
  const y1 = Math.min(H - 1, Math.ceil(y + h + 1));
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const qx = Math.abs(px + 0.5 - (x + w / 2)) - (w / 2 - r);
      const qy = Math.abs(py + 0.5 - (y + h / 2)) - (h / 2 - r);
      const ax = Math.max(qx, 0), ay = Math.max(qy, 0);
      const d = Math.hypot(ax, ay) + Math.min(Math.max(qx, qy), 0) - r;
      const cov = clamp(0.5 - d, 0, 1);
      if (cov > 0) put(px, py, c, alpha * cov);
    }
  }
}

function distToSeg(
  px: number, py: number,
  ax: number, ay: number, bx: number, by: number,
): number {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// Filled polygon with 1px edge anti-aliasing.
function poly(pts: Array<[number, number]>, c: RGB, alpha = 1): void {
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (const [px, py] of pts) {
    x0 = Math.min(x0, px); x1 = Math.max(x1, px);
    y0 = Math.min(y0, py); y1 = Math.max(y1, py);
  }
  x0 = Math.max(0, Math.floor(x0 - 1)); x1 = Math.min(W - 1, Math.ceil(x1 + 1));
  y0 = Math.max(0, Math.floor(y0 - 1)); y1 = Math.min(H - 1, Math.ceil(y1 + 1));
  const n = pts.length;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      let inside = false;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
          inside = !inside;
        }
      }
      let dmin = Infinity;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const [ax, ay] = pts[j], [bx, by] = pts[i];
        dmin = Math.min(dmin, distToSeg(px, py, ax, ay, bx, by));
      }
      const sd = inside ? dmin : -dmin;
      const cov = clamp(0.5 + sd, 0, 1);
      if (cov > 0) put(x, y, c, alpha * cov);
    }
  }
}

// Heart outline points (parametric), s = half-width, rot in radians.
function heartPts(
  cx: number, cy: number, s: number, rot = 0,
): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  const N = 72;
  const cos = Math.cos(rot), sin = Math.sin(rot);
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    let x = (16 * Math.pow(Math.sin(t), 3)) / 16 * s;
    let y = (-(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))) / 16 * s;
    const rx = x * cos - y * sin, ry = x * sin + y * cos;
    pts.push([cx + rx, cy + ry]);
  }
  return pts;
}

function heart(cx: number, cy: number, s: number, c: RGB, alpha = 1, rot = 0): void {
  poly(heartPts(cx, cy, s, rot), c, alpha);
}

// 4-point sparkle star.
function star4(cx: number, cy: number, r: number, c: RGB, alpha = 1): void {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 4;
    const rr = i % 2 === 0 ? r : r * 0.28;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  poly(pts, c, alpha);
}

// Thick polyline with round caps, drawn as stamped discs.
function stroke(pts: Array<[number, number]>, c: RGB, width: number, alpha = 1): void {
  const r = width / 2;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.ceil(len / 1.5));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      disc(lerp(ax, bx, t), lerp(ay, by, t), r, c, alpha);
    }
  }
}

// Paw print: one big pad + three toe beans.
function pawPrint(cx: number, cy: number, s: number, c: RGB, alpha: number): void {
  ellipse(cx, cy + 0.34 * s, 0.42 * s, 0.32 * s, c, alpha);
  ellipse(cx - 0.42 * s, cy - 0.22 * s, 0.16 * s, 0.2 * s, c, alpha, -0.35);
  ellipse(cx, cy - 0.34 * s, 0.16 * s, 0.2 * s, c, alpha);
  ellipse(cx + 0.42 * s, cy - 0.22 * s, 0.16 * s, 0.2 * s, c, alpha, 0.35);
}

// ---------- palette ----------
const CREAM: RGB = [255, 246, 227];
const HEAD: RGB = [242, 193, 132];
const HEAD_DARK: RGB = [224, 168, 102];
const EAR: RGB = [176, 122, 69];
const EAR_INNER: RGB = [232, 168, 124];
const PATCH: RGB = [201, 138, 75];
const CHEST: RGB = [248, 222, 178];
const EYE: RGB = [51, 32, 15];
const EYE_RIM: RGB = [107, 68, 35];
const NOSE: RGB = [217, 108, 126];
const NOSE_DARK: RGB = [180, 80, 106];
const MOUTH: RGB = [138, 90, 51];
const TONGUE: RGB = [242, 140, 160];
const BLUSH: RGB = [255, 158, 176];
const BOW: RGB = [242, 125, 155];
const BOW_DARK: RGB = [232, 106, 122];
const COLLAR: RGB = [232, 106, 122];
const GOLD: RGB = [246, 196, 83];
const WHITE: RGB = [255, 255, 255];

// ---------- scene ----------
function drawBackground(): void {
  const top: RGB = [255, 238, 221];
  const bottom: RGB = [255, 214, 186];
  for (let y = 0; y < H; y++) {
    const t = y / (H - 1);
    const r = Math.round(lerp(top[0], bottom[0], t));
    const g = Math.round(lerp(top[1], bottom[1], t));
    const b = Math.round(lerp(top[2], bottom[2], t));
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      buf[i] = r; buf[i + 1] = g; buf[i + 2] = b;
    }
  }
  // soft glow behind the puppy
  softEllipse(512, 470, 430, 410, WHITE, 0.32);
  // bokeh dots
  disc(180, 140, 30, WHITE, 0.16);
  disc(860, 220, 24, WHITE, 0.16);
  disc(920, 520, 18, WHITE, 0.14);
  disc(110, 420, 20, WHITE, 0.14);
  disc(700, 90, 14, WHITE, 0.14);
  // scattered pastel hearts and paw prints (low-key, behind the puppy)
  heart(90, 120, 26, [255, 179, 198], 0.5);
  heart(940, 150, 20, [255, 179, 198], 0.45);
  heart(80, 880, 22, [255, 201, 163], 0.5);
  heart(945, 860, 28, [255, 179, 198], 0.5);
  heart(880, 60, 16, [255, 201, 163], 0.45);
  heart(150, 300, 14, [255, 179, 198], 0.4);
  heart(880, 330, 14, [255, 201, 163], 0.4);
  heart(120, 560, 16, [255, 179, 198], 0.4);
  heart(150, 640, 18, [255, 179, 198], 0.45);
  heart(880, 620, 18, [255, 201, 163], 0.45);
  pawPrint(140, 720, 46, [201, 138, 90], 0.16);
  pawPrint(890, 700, 46, [201, 138, 90], 0.16);
}

function drawPuppy(): void {
  // --- floppy ears (behind head) ---
  ellipse(218, 330, 100, 195, EAR, 1, -0.49);
  ellipse(806, 330, 100, 195, EAR, 1, 0.49);
  ellipse(246, 348, 58, 128, EAR_INNER, 1, -0.49);
  ellipse(778, 348, 58, 128, EAR_INNER, 1, 0.49);
  // pink bow on the right ear
  poly([[815, 215], [768, 188], [768, 242]], BOW);
  poly([[815, 215], [862, 188], [862, 242]], BOW);
  disc(815, 215, 13, BOW_DARK);

  // --- chest / body ---
  ellipse(512, 880, 310, 240, CHEST);

  // --- head ---
  ellipse(512, 470, 330, 300, HEAD);
  // gentle shading low on the head
  softEllipse(512, 720, 260, 90, HEAD_DARK, 0.22);
  // caramel patch over the left forehead / eye
  ellipse(395, 300, 150, 100, PATCH, 1, -0.31);

  // --- muzzle ---
  ellipse(512, 565, 205, 145, CREAM);
  softEllipse(512, 660, 150, 60, [238, 214, 178], 0.35);

  // --- eyes: oversized, glossy ---
  ellipse(390, 430, 66, 84, EYE_RIM);
  ellipse(634, 430, 66, 84, EYE_RIM);
  ellipse(390, 430, 60, 78, EYE);
  ellipse(634, 430, 60, 78, EYE);
  disc(371, 401, 18, WHITE, 0.95); // big highlight
  disc(615, 401, 18, WHITE, 0.95);
  disc(411, 459, 8, WHITE, 0.85); // small highlight
  disc(655, 459, 8, WHITE, 0.85);
  star4(352, 384, 10, WHITE, 0.9);
  star4(672, 384, 10, WHITE, 0.9);

  // --- worried-cute eyebrows (darker than the patch so they read) ---
  stroke([[348, 336], [374, 321], [406, 330]], MOUTH, 10);
  stroke([[618, 330], [650, 321], [676, 336]], MOUTH, 10);

  // --- blush ---
  softEllipse(325, 565, 58, 34, BLUSH, 0.5);
  softEllipse(699, 565, 58, 34, BLUSH, 0.5);

  // --- nose: heart-shaped, point down like a classic cartoon nose ---
  heart(512, 540, 54, NOSE_DARK);
  heart(512, 538, 47, NOSE);
  ellipse(492, 520, 14, 8, WHITE, 0.7, -0.4);

  // --- tongue peeking out (drawn first, mouth lines sit on top of it) ---
  roundRect(512 - 33, 622, 66, 100, 32, TONGUE);
  stroke([[512, 648], [512, 712]], NOSE_DARK, 4, 0.7);

  // --- mouth: little "w" ---
  stroke([[512, 592], [500, 618], [478, 626], [456, 610]], MOUTH, 8);
  stroke([[512, 592], [524, 618], [546, 626], [568, 610]], MOUTH, 8);

  // --- collar peeking out from under the chin ---
  const band: Array<[number, number]> = [];
  for (let a = 55; a <= 125; a += 2) {
    const t = (a * Math.PI) / 180;
    band.push([512 + 315 * Math.cos(t), 470 + 315 * Math.sin(t)]);
  }
  for (let a = 125; a >= 55; a -= 2) {
    const t = (a * Math.PI) / 180;
    band.push([512 + 283 * Math.cos(t), 470 + 283 * Math.sin(t)]);
  }
  poly(band, COLLAR);

  // --- little front paws at the bottom ---
  ellipse(380, 935, 115, 75, CREAM);
  ellipse(644, 935, 115, 75, CREAM);
  stroke([[345, 888], [345, 928]], [201, 138, 90], 5, 0.85);
  stroke([[415, 888], [415, 928]], [201, 138, 90], 5, 0.85);
  stroke([[609, 888], [609, 928]], [201, 138, 90], 5, 0.85);
  stroke([[679, 888], [679, 928]], [201, 138, 90], 5, 0.85);

  // --- gold heart tag hanging from the collar, between the paws ---
  disc(512, 816, 26, GOLD);
  disc(512, 816, 20, [250, 210, 110]);
  heart(512, 816, 11, COLLAR);
}

// ---------- PNG encoder ----------
const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function encodePNG(): Uint8Array {
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, W);
  v.setUint32(4, H);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type 2 = RGB
  const raw = new Uint8Array(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(buf.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const parts = [sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", new Uint8Array(0))];
  const total = parts.reduce((s, p) => s + p.length, 0);
  const png = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { png.set(p, off); off += p.length; }
  return png;
}

function main(): void {
  drawBackground();
  drawPuppy();
  const png = encodePNG();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = `${outDir}/entry.png`;
  fs.writeFileSync(outPath, png);
  const sha = createHash("sha256").update(png).digest("hex");
  console.log(`wrote ${outPath} ${png.length} bytes sha256=${sha}`);
}

main();

// news-image-20261203 — THE WORLD TODAY, Thursday 3 December 2026.
import * as fs from "node:fs";
import * as path from "node:path";
import { deflateSync } from "node:zlib";
const W = 1024, H = 1024;
const px = new Uint8Array(W * H * 3);
type C = [number, number, number];
const PAPER: C = [246, 241, 230], INK: C = [25, 23, 19], RED: C = [163, 22, 33];
const BLUE: C = [29, 78, 137], TEAL: C = [14, 124, 123], GOLD: C = [185, 138, 31];
const GREY: C = [107, 101, 90], LINE: C = [216, 208, 190], WHITE: C = [255, 253, 247];
const AQUA: C = [64, 178, 178], GREEN: C = [46, 125, 50], SKY: C = [135, 190, 220];
function setPx(x: number, y: number, c: C): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function fillRect(x: number, y: number, w: number, h: number, c: C): void {
  const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w)), y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) setPx(xx, yy, c);
}
function disc(cx: number, cy: number, r: number, c: C): void {
  const rr = Math.max(0.5, r);
  for (let yy = Math.floor(cy - rr); yy <= Math.ceil(cy + rr); yy++)
    for (let xx = Math.floor(cx - rr); xx <= Math.ceil(cx + rr); xx++) {
      const dx = xx + 0.5 - cx, dy = yy + 0.5 - cy;
      if (dx * dx + dy * dy <= rr * rr) setPx(xx, yy, c);
    }
}
function line(x0: number, y0: number, x1: number, y1: number, w: number, c: C): void {
  const dx = x1 - x0, dy = y1 - y0, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 2));
  for (let i = 0; i <= n; i++) disc(x0 + (dx * i) / n, y0 + (dy * i) / n, w / 2, c);
}
function poly(pts: [number, number][], w: number, c: C): void {
  for (let i = 0; i + 1 < pts.length; i++)
    line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, c);
}
function fillPoly(pts: [number, number][], c: C): void {
  let minY = H, maxY = 0;
  for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y))
        xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
    }
    xs.sort((m, n) => m - n);
    for (let i = 0; i + 1 < xs.length; i += 2)
      for (let x = Math.ceil(xs[i]); x <= xs[i + 1]; x++) setPx(x, y, c);
  }
}
function ring(cx: number, cy: number, r: number, w: number, c: C): void {
  const n = Math.max(24, Math.ceil(2 * Math.PI * r));
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * 2 * Math.PI, a1 = ((i + 1) / n) * 2 * Math.PI;
    line(cx + r * Math.cos(a0), cy + r * Math.sin(a0), cx + r * Math.cos(a1), cy + r * Math.sin(a1), w, c);
  }
}
const CRC_T = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let cc = n;
  for (let k = 0; k < 8; k++) cc = cc & 1 ? 0xedb88320 ^ (cc >>> 1) : cc >>> 1;
  CRC_T[n] = cc;
}
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0)),
  ]);
}
// Stroke font: glyph space x 0..11, y 0..13, baseline y=10, ink height 13.
// Advance = width + 2.4 units (gap > 2 * stroke radius 0.575); line height 16.
type Glyph = [number, string];
const F: Record<string, Glyph> = {
  A: [9, "0,10 4.5,0 9,10;2.3,6.5 6.7,6.5"],
  B: [9, "0,0 0,10;0,0 6,0 8,1.5 8,3.5 6,5 0,5;0,5 6,5 8,6.5 8,8.5 6,10 0,10"],
  C: [9, "8,2 6,0 2,0 0,2 0,8 2,10 6,10 8,8"],
  D: [9, "0,0 0,10 6,10 9,7 9,3 6,0 0,0"],
  E: [8, "0,0 0,10 8,10;0,0 7,0;0,5 5,5"],
  F: [8, "0,0 0,10;0,0 7,0;0,5 5,5"],
  G: [9, "8,2 6,0 2,0 0,2 0,8 2,10 6,10 9,10 9,5 6,5"],
  H: [9, "0,0 0,10;9,0 9,10;0,5 9,5"],
  I: [9, "2,0 7,0;4.5,0 4.5,10;2,10 7,10"],
  J: [8, "7,0 7,9 5,10 2,10 0,8;3,0 8,0"],
  K: [9, "0,0 0,10;8,0 1,5;2,4 8,10"],
  L: [8, "0,0 0,10 8,10"],
  M: [10, "0,10 0,0 5,6 10,0 10,10"],
  N: [9, "0,10 0,0 9,10 9,0"],
  O: [9, "4.5,0 8,1 9,4 9,6 8,9 4.5,10 1,9 0,6 0,4 1,1 4.5,0"],
  P: [9, "0,10 0,0 6,0 8,2 8,4 6,5 0,5"],
  Q: [9, "4.5,0 8,1 9,4 9,6 8,9 4.5,10 1,9 0,6 0,4 1,1 4.5,0;6,7 9,10"],
  R: [9, "0,10 0,0 6,0 8,2 8,4 6,5 0,5;5,5 9,10"],
  S: [9, "8,1 6,0 2,0 0,2 0,4 2,5 7,5 9,6 9,8 7,10 3,10 1,9"],
  T: [9, "0,0 9,0;4.5,0 4.5,10"],
  U: [9, "0,0 0,8 2,10 7,10 9,8 9,0"],
  V: [9, "0,0 4.5,10 9,0"],
  W: [11, "0,0 2,10 5.5,4 9,10 11,0"],
  X: [9, "0,0 9,10;9,0 0,10"],
  Y: [9, "0,0 4.5,5 9,0;4.5,5 4.5,10"],
  Z: [9, "0,0 9,0 0,10 9,10"],
  a: [9, "7,3 4,3 2,5 2,8 4,10 7,10 8,9 8,4;8,3 8,10"],
  b: [9, "1,0 1,10;1,6 5,3 8,5 8,8 6,10 1,10"],
  c: [8, "8,4 6,3 3,3 1,5 1,8 3,10 6,10 8,8"],
  d: [9, "8,0 8,10;8,6 5,3 2,5 1,7 2,10 5,10 8,8"],
  e: [9, "1,6 8,6;8,4 6,3 3,3 1,5 1,8 3,10 6,10 8,8"],
  f: [7, "7,1 4,0 3,1 3,10;1,5 6,5"],
  g: [9, "8,4 6,3 3,3 1,5 1,8 3,10 6,10 8,8;8,8 8,12 6,13 3,13 1,12"],
  h: [9, "1,0 1,10;1,6 4,3 7,4 8,6 8,10"],
  i: [5, "2.5,3 2.5,10;2.5,0.6 2.5,1.4"],
  j: [6, "3,3 3,12 2,13 0,12;3,0.6 3,1.4"],
  k: [9, "1,0 1,10;7,3 1,6;3,5 8,10"],
  l: [5, "2.5,0 2.5,10"],
  m: [11, "1,10 1,3 3,3 5,5 5,10;5,5 7,3 9,4 10,5 10,10"],
  n: [9, "1,10 1,3 4,3 7,4 8,6 8,10"],
  o: [9, "4.5,3 7,4 8,6 8,8 7,10 4.5,10 2,9 1,7 1,5 2,4 4.5,3"],
  p: [9, "1,3 1,13;1,6 4,3 7,4 8,6 8,8 6,10 1,10"],
  q: [9, "8,3 8,13;8,6 5,3 2,4 1,6 1,8 3,10 6,10 8,8"],
  r: [7, "1,10 1,3;1,6 4,3 6,4"],
  s: [8, "7,4 5,3 2,3 1,5 1,6 3,7 6,7 7,8 7,9 5,10 2,10 1,9"],
  t: [7, "4,0 4,9 3,10 1,10;1,5 6,5"],
  u: [9, "1,3 1,8 2,10 4,10 5,9 5,3;8,3 8,10"],
  v: [9, "0,3 4.5,10 9,3"],
  w: [11, "0,3 2,10 5.5,3 9,10 11,3"],
  x: [9, "0,3 9,10;9,3 0,10"],
  y: [9, "0,3 4.5,9 9,3;4.5,9 4.5,13 2,13"],
  z: [8, "0,3 8,3 0,10 8,10"],
  "0": [9, "4.5,0 8,1 9,4 9,6 8,9 4.5,10 1,9 0,6 0,4 1,1 4.5,0"],
  "1": [7, "2,1 5,0 5,10;2,10 8,10"],
  "2": [9, "1,2 3,0 6,0 8,2 8,4 1,10 8,10"],
  "3": [9, "1,1 4,0 7,1 8,3 7,5 4,5;4,5 7,5 8,7 7,9 4,10 1,9"],
  "4": [9, "6,0 6,10;8,0 0,7 7,7"],
  "5": [9, "8,0 1,0 1,5 5,5 8,6 8,8 6,10 2,10 1,8"],
  "6": [9, "8,1 6,0 2,0 0,3 0,8 2,10 6,10 8,8 8,6 6,4 3,4 1,6"],
  "7": [9, "0,0 9,0 4,10"],
  "8": [9, "4,0 7,1 8,3 7,5 4,5 1,4 0,2 1,0 4,0;4,5 7,6 8,8 7,10 4,10 1,9 0,7 1,5 4,5"],
  "9": [9, "1,9 3,10 6,10 8,8 8,2 6,0 3,0 1,2 0,4 1,6 3,7 6,7 8,6"],
  " ": [4, ""],
  ".": [5, "2.5,9.2 2.5,10"],
  ",": [5, "2.5,9.2 2.5,10 2,12 1,13"],
  ":": [5, "2.5,2.6 2.5,3.4;2.5,8.6 2.5,9.4"],
  ";": [5, "2.5,2.6 2.5,3.4;2.5,8.6 2.5,9.4 2,12 1,13"],
  "!": [5, "2.5,0 2.5,7;2.5,9.2 2.5,10"],
  "?": [9, "1,2 3,0 6,0 8,2 8,4 6,6 4.5,6 4.5,8;4.5,9.2 4.5,10"],
  "~": [9, "1,4 3,3 5,4 7,3 9,4"],
  "'": [4, "2,0 1,3"],
  '"': [7, "1.5,0 0.5,3;5.5,0 4.5,3"],
  "(": [6, "5,0 3,2 3,8 5,10"],
  ")": [6, "1,0 3,2 3,8 1,10"],
  "-": [9, "1,6 8,6"],
  "/": [9, "7,0 2,10"],
  "&": [10, "8,0 1,10;6,3 3,3 1,5 1,7 3,10 6,10 8,8 8,5 6,3 3,3"],
  "%": [10, "0,0 9,10;1,1 3,1 3,3 1,3;7,7 9,7 9,9 7,9"],
  "+": [9, "4.5,2 4.5,8;1,5 8,5"],
  "=": [9, "1,3 8,3;1,7 8,7"],
  "*": [9, "4.5,0 4.5,8;1,2 8,6;8,2 1,6"],
  "$": [9, "4.5,0 4.5,10;8,2 6,0 2,0 1,2 1,4 3,5 6,5 8,6 8,8 6,10 2,10 1,8"],
  "#": [10, "3,0 3,10;7,0 7,10;0,3 10,3;0,7 10,7"],
  "@": [10, "8,4 8,7 6,9 3,9 1,7 1,3 3,0 7,0 8,2 8,5 6,6 4,6 4,8"],
  "_": [9, "0,11 9,11"],
  "<": [9, "7,0 1,5 7,10"],
  ">": [9, "1,0 7,5 1,10"],
  "[": [6, "5,0 2,0 2,10 5,10"],
  "]": [6, "1,0 4,0 4,10 1,10"],
  "°": [6, "1,0 4,0 5,1 5,3 4,4 1,4 0,3 0,1 1,0"],
  "•": [6, "3,4.5 3,5.5"],
  "·": [5, "2.5,4.5 2.5,5.5"],
  "’": [4, "2,0 1,3"],
  "–": [10, "0,6 10,6"],
  "—": [11, "0,6 11,6"],
};
const GP = new Map<string, [number, [number, number][][]]>();
function glyph(ch: string): [number, [number, number][][]] {
  let g = GP.get(ch);
  if (g) return g;
  const def = F[ch] || F["?"] || [9, "0,0 9,10;9,0 0,10"];
  const strokes: [number, number][][] = [];
  if (def[1]) for (const st of def[1].split(";")) {
    const pts: [number, number][] = [];
    for (const pair of st.trim().split(" ")) {
      const [a, b] = pair.split(",");
      pts.push([parseFloat(a), parseFloat(b)]);
    }
    if (pts.length) strokes.push(pts);
  }
  g = [def[0], strokes];
  GP.set(ch, g);
  return g;
}
const GAP = 2.4, LH = 16;
function textW(s: string, sc: number): number {
  let w = 0;
  for (const ch of s) w += glyph(ch)[0] + GAP;
  return w * sc;
}
function drawText(x: number, y: number, s: string, sc: number, c: C, align = 0): void {
  // align 0 left, 1 centre, 2 right; y = top of cap height. Stroke width 1.15 units.
  const w = textW(s, sc);
  let cx = align === 1 ? x - w / 2 : align === 2 ? x - w : x;
  const lw = Math.max(1.3, 1.15 * sc);
  for (const ch of s) {
    const [gw, strokes] = glyph(ch);
    for (const st of strokes)
      for (let i = 0; i + 1 < st.length; i++)
        line(cx + st[i][0] * sc, y + st[i][1] * sc, cx + st[i + 1][0] * sc, y + st[i + 1][1] * sc, lw, c);
    cx += (gw + GAP) * sc;
  }
}
function wrapText(s: string, sc: number, maxW: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const wd of words) {
    const t = cur ? cur + " " + wd : wd;
    if (textW(t, sc) <= maxW || !cur) cur = t;
    else { lines.push(cur); cur = wd; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function para(x: number, y: number, s: string, sc: number, maxW: number, c: C): number {
  const lines = wrapText(s, sc, maxW);
  for (let i = 0; i < lines.length; i++) drawText(x, y + i * LH * sc, lines[i], sc, c);
  return y + lines.length * LH * sc;
}
function box(x: number, y: number, w: number, h: number, bg: C = WHITE): void {
  fillRect(x, y, w, h, bg);
  line(x, y, x + w, y, 2, INK); line(x, y + h, x + w, y + h, 2, INK);
  line(x, y, x, y + h, 2, INK); line(x + w, y, x + w, y + h, 2, INK);
}
function hline(x: number, y: number, w: number, c: C = INK, th = 2): void {
  fillRect(x, y, w, th, c);
}
function srcTag(x: number, y: number, src: string, conf: string): void {
  drawText(x, y, src + "  ·  " + conf, 0.78, GREY);
}
// Dotted world map, 48 x 24 grid; '#' = land.
const MAP: string[] = [
  "................................................",
  "....####........................................",
  "..########......####...##################........",
];
const MAP2: string[] = [
  ".##########...######..####################.......",
  "..#########....####...###################........",
  "...#######......##....##########..########........",
];
const MAP3: string[] = [
  "....#####...............########...######.........",
  ".....####..............########....#####..........",
  "......###.............#########.....####..........",
];
const MAP4: string[] = [
  ".......##......#......########.......##...........",
  "......###.....###.....########........#...........",
  ".....####....#####....########....................",
];
const MAP5: string[] = [
  "....#####.....####.....#######....................",
  "....####.......###......######....................",
  "...####.........##.......#####....####.............",
];
const MAP6: string[] = [
  "...###..........#........####....######...........",
  "....##...................###.....#####............",
  "...##....................##......####.............",
];
const MAP7: string[] = [
  "..#......................#........##.............",
  "......................................#.........",
  "................................................",
  "................................................",
  "................................................",
  "................................................",
];
const WORLD = [...MAP, ...MAP2, ...MAP3, ...MAP4, ...MAP5, ...MAP6, ...MAP7];
// Pins: [story number, longitude, latitude].
const PINS: [number, number, number][] = [
  [1, -100, 31], [2, 46.7, 24.6], [3, 139.7, 35.7], [5, 151.2, -33.9],
];
const PINS2: [number, number, number][] = [
  [11, -80.2, 25.8], [18, -21.9, 64.1], [46, 23.7, 38],
];
function drawMap(mx: number, my: number, mw: number, mh: number): void {
  const cw = mw / 48, ch = mh / 24;
  for (let r = 0; r < 24; r++)
    for (let c = 0; c < 48; c++)
      if (WORLD[r][c] === "#") disc(mx + c * cw + cw / 2, my + r * ch + ch / 2, 2.1, [150, 142, 126]);
  for (const [num, lon, lat] of [...PINS, ...PINS2]) {
    const px0 = mx + ((lon + 180) / 360) * mw;
    const py0 = my + ((90 - lat) / 150) * mh;
    disc(px0, py0, 7, WHITE); disc(px0, py0, 5.5, RED); disc(px0, py0, 2, WHITE);
    drawText(px0 + 9, py0 - 4, String(num), 0.85, RED);
  }
}
function scCourt(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [222, 228, 232]);
  fillPoly([[u(.08), v(.42)], [u(.5), v(.06)], [u(.92), v(.42)]], INK);
  fillRect(u(.13), v(.42), w * .06, h * .5, WHITE); fillRect(u(.33), v(.42), w * .06, h * .5, WHITE);
  fillRect(u(.53), v(.42), w * .06, h * .5, WHITE); fillRect(u(.73), v(.42), w * .06, h * .5, WHITE);
  fillRect(u(.08), v(.92), w * .84, h * .08, INK);
  line(u(.6), v(.78), u(.86), v(.56), 5, INK); fillRect(u(.76), v(.47), w * .17, h * .11, RED);
  ring(u(.84), v(.24), h * .15, 3, INK); line(u(.84), v(.24), u(.84), v(.13), 3, INK); line(u(.84), v(.24), u(.92), v(.24), 3, INK);
}
function scRiyadh(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [248, 230, 200]);
  disc(u(.82), v(.2), h * .13, GOLD);
  fillRect(u(.06), v(.5), w * .14, h * .5, INK); fillRect(u(.24), v(.32), w * .12, h * .68, INK);
  fillRect(u(.4), v(.55), w * .16, h * .45, INK); fillRect(u(.62), v(.42), w * .13, h * .58, INK);
  line(u(.24), v(.32), u(.3), v(.18), 4, INK); line(u(.36), v(.32), u(.3), v(.18), 4, INK);
  disc(u(.48), v(.3), h * .09, [120, 120, 120]); disc(u(.52), v(.21), h * .11, [120, 120, 120]);
  disc(u(.56), v(.12), h * .12, [120, 120, 120]); fillRect(u(.04), v(.94), w * .92, h * .06, INK);
}
function scDollar(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [226, 236, 240]);
  line(u(.12), v(.85), u(.92), v(.85), 3, INK); line(u(.12), v(.85), u(.12), v(.1), 3, INK);
  poly([[u(.15), v(.7)], [u(.3), v(.62)], [u(.45), v(.66)], [u(.6), v(.45)], [u(.75), v(.35)], [u(.88), v(.16)]], 4, RED);
  fillPoly([[u(.88), v(.16)], [u(.79), v(.19)], [u(.86), v(.27)]], RED);
  drawText(u(.08), v(.06), "$", 1.6, BLUE);
}
function scPmi(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [238, 232, 220]);
  const cx = u(.5), cy = v(.78), r = h * .52;
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * (1 + i / 12);
    line(cx + r * Math.cos(a), cy + r * Math.sin(a), cx + (r + 7) * Math.cos(a), cy + (r + 7) * Math.sin(a), 2, INK);
  }
  line(cx, cy, cx + r * .8 * Math.cos(Math.PI * 1.42), cy + r * .8 * Math.sin(Math.PI * 1.42), 4, RED);
  disc(cx, cy, 4, INK);
  fillRect(u(.1), v(.86), w * .18, h * .1, TEAL); fillRect(u(.34), v(.8), w * .18, h * .16, TEAL);
}
function scInflation(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [240, 234, 214]);
  fillPoly([[u(.15), v(.5)], [u(.55), v(.5)], [u(.48), v(.9)], [u(.22), v(.9)]], [170, 120, 60]);
  line(u(.2), v(.5), u(.35), v(.3), 4, INK); line(u(.5), v(.5), u(.35), v(.3), 4, INK);
  disc(u(.28), v(.42), h * .07, RED); disc(u(.42), v(.38), h * .07, GREEN); disc(u(.35), v(.28), h * .06, GOLD);
  poly([[u(.62), v(.85)], [u(.72), v(.6)], [u(.82), v(.68)], [u(.92), v(.3)]], 4, RED);
  fillPoly([[u(.92), v(.3)], [u(.83), v(.33)], [u(.9), v(.42)]], RED);
}
function scBondi(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [30, 32, 40]);
  for (const [fx, fh] of [[.2, .55], [.5, .7], [.8, .5]] as [number, number][]) {
    fillRect(u(fx - .05), v(fh), w * .1, h * (1 - fh) - 4, WHITE);
    disc(u(fx), v(fh - .06), h * .06, GOLD); disc(u(fx), v(fh - .06), h * .03, [255, 200, 60]);
  }
  disc(u(.12), v(.85), h * .05, RED); disc(u(.88), v(.88), h * .05, RED); disc(u(.68), v(.92), h * .04, RED);
}
function scHeat(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [252, 222, 170]);
  disc(u(.32), v(.38), h * .26, [255, 140, 40]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 2 * Math.PI;
    line(u(.32) + Math.cos(a) * h * .32, v(.38) + Math.sin(a) * h * .32,
      u(.32) + Math.cos(a) * h * .42, v(.38) + Math.sin(a) * h * .42, 3, [255, 140, 40]);
  }
  fillRect(u(.68), v(.2), w * .1, h * .6, WHITE); disc(u(.73), v(.82), h * .09, RED);
  line(u(.73), v(.2), u(.73), v(.82), 3, INK); disc(u(.73), v(.82), h * .05, RED);
}
function scDeloitte(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [228, 232, 238]);
  fillRect(u(.15), v(.25), w * .5, h * .7, [90, 110, 130]);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++)
    fillRect(u(.2 + c * .15), v(.32 + r * .15), w * .07, h * .07, [200, 220, 230]);
  line(u(.55), v(.32), u(.85), v(.68), 7, RED); line(u(.85), v(.32), u(.55), v(.68), 7, RED);
  ring(u(.7), v(.5), Math.min(w, h) * 0.3, 4, RED);
}
function scIran(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [40, 36, 34]);
  disc(u(.42), v(.4), h * .22, [200, 200, 200]);
  for (let i = 0; i < 4; i++) line(u(.3), v(.3 + i * .07), u(.54), v(.3 + i * .07), 2, [120, 120, 120]);
  line(u(.42), v(.6), u(.42), v(.92), 4, [200, 200, 200]); disc(u(.42), v(.94), h * .05, [200, 200, 200]);
  line(u(.14), v(.78), u(.86), v(.2), 6, RED);
}
function scNzGas(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [232, 240, 244]);
  fillRect(u(.1), v(.6), w * .8, h * .14, [120, 130, 140]);
  fillRect(u(.1), v(.74), w * .8, h * .06, [90, 100, 110]);
  fillPoly([[u(.45), v(.55)], [u(.6), v(.2)], [u(.72), v(.5)], [u(.65), v(.55)], [u(.55), v(.55)]], [255, 140, 40]);
  fillPoly([[u(.5), v(.55)], [u(.58), v(.35)], [u(.64), v(.55)]], GOLD);
  fillPoly([[u(.82), v(.6)], [u(.9), v(.48)], [u(.98), v(.6)], [u(.9), v(.72)]], RED);
  drawText(u(.1), v(.08), "!", 1.4, RED);
}
function scPantone(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, WHITE);
  fillRect(u(.08), v(.1), w * .84, h * .55, AQUA);
  poly([[u(.08), v(.78)], [u(.25), v(.68)], [u(.42), v(.8)], [u(.6), v(.68)], [u(.78), v(.8)], [u(.94), v(.7)]], 3, AQUA);
  poly([[u(.08), v(.88)], [u(.25), v(.8)], [u(.42), v(.9)], [u(.6), v(.8)], [u(.78), v(.9)], [u(.94), v(.82)]], 3, TEAL);
  drawText(u(.5), v(.66), "14-4812", 0.55, INK, 1);
}
function scTrump(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [236, 228, 210]);
  fillRect(u(.14), v(.3), w * .3, h * .65, [150, 140, 110]);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++)
    fillRect(u(.18 + c * .12), v(.36 + r * .14), w * .06, h * .06, [240, 230, 200]);
  poly([[u(.6), v(.15)], [u(.6), v(.75)], [u(.6), v(.75)], [u(.5), v(.6)], [u(.6), v(.75)], [u(.7), v(.6)]], 5, RED);
  drawText(u(.52), v(.05), "$", 1.3, RED);
}
function scGold(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [238, 226, 200]);
  fillPoly([[u(.05), v(.2)], [u(.95), v(.2)], [u(.8), v(.9)], [u(.2), v(.9)]], [170, 130, 80]);
  fillPoly([[u(.15), v(.3)], [u(.85), v(.3)], [u(.75), v(.75)], [u(.25), v(.75)]], [140, 105, 60]);
  fillRect(u(.55), v(.55), w * .22, h * .18, GOLD); disc(u(.66), v(.5), h * .09, INK);
  disc(u(.58), v(.76), h * .06, INK); disc(u(.72), v(.76), h * .06, INK);
}
function scCrime(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [232, 228, 222]);
  const bars = [.3, .5, .42, .68, .85];
  for (let i = 0; i < 5; i++) fillRect(u(.1 + i * .16), v(.9 - bars[i] * .7), w * .1, h * bars[i] * .7, i === 4 ? RED : INK);
  line(u(.08), v(.9), u(.95), v(.9), 3, INK);
  ring(u(.72), v(.3), h * .2, 4, BLUE); line(u(.84), v(.44), u(.95), v(.58), 4, BLUE);
}
function scMilky(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [16, 18, 38]);
  for (let i = 0; i < 26; i++) {
    const a = i * 0.55, rr = 0.06 + i * 0.016;
    disc(u(.5 + rr * Math.cos(a) * 0.9), v(.5 + rr * Math.sin(a) * 0.9), 2.2, [230, 230, 240]);
  }
  disc(u(.5), v(.5), h * .1, [255, 240, 180]);
  disc(u(.84), v(.24), h * .08, [200, 120, 90]); ring(u(.84), v(.24), h * .13, 2, [200, 120, 90]);
  disc(u(.15), v(.2), 1.8, WHITE); disc(u(.25), v(.85), 1.8, WHITE); disc(u(.9), v(.8), 1.8, WHITE);
}
function scVictoria(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [228, 238, 228]);
  fillRect(u(.1), v(.55), w * .8, h * .4, [90, 120, 90]);
  fillPoly([[u(.1), v(.55)], [u(.5), v(.2)], [u(.9), v(.55)]], [70, 100, 70]);
  disc(u(.5), v(.32), h * .07, GOLD);
  for (let i = 0; i < 3; i++) fillRect(u(.2 + i * .22), v(.65), w * .1, h * .25, WHITE);
  fillPoly([[u(.78), v(.85)], [u(.86), v(.6)], [u(.94), v(.85)]], GREEN);
  line(u(.86), v(.6), u(.86), v(.45), 3, GREEN);
}
function scBoxing(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [240, 232, 222]);
  disc(u(.42), v(.45), h * .32, RED);
  fillRect(u(.42), v(.62), w * .22, h * .12, RED);
  fillRect(u(.62), v(.3), w * .26, h * .34, [200, 40, 50]);
  line(u(.3), v(.35), u(.55), v(.35), 3, WHITE); line(u(.3), v(.5), u(.55), v(.5), 3, WHITE);
  disc(u(.78), v(.78), h * .1, GOLD); disc(u(.78), v(.78), h * .05, INK);
}
function scIceland(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [220, 232, 238]);
  fillRect(u(.1), v(.85), w * .8, h * .12, [90, 100, 110]);
  fillRect(u(.18), v(.5), w * .08, h * .38, INK); fillRect(u(.34), v(.42), w * .08, h * .46, INK);
  disc(u(.22), v(.38), h * .1, [200, 210, 215]); disc(u(.38), v(.3), h * .12, [200, 210, 215]);
  disc(u(.22), v(.2), h * .08, [220, 228, 232]); disc(u(.42), v(.12), h * .09, [220, 228, 232]);
  poly([[u(.66), v(.9)], [u(.74), v(.55)], [u(.7), v(.55)], [u(.8), v(.3)], [u(.76), v(.55)], [u(.84), v(.55)], [u(.92), v(.2)]], 3, GOLD);
}
function scMetro(x: number, y: number, w: number, h: number): void {
  const u = (f: number) => x + w * f, v = (f: number) => y + h * f;
  fillRect(x, y, w, h, [226, 232, 240]);
  fillRect(u(.08), v(.35), w * .84, h * .4, TEAL);
  for (let i = 0; i < 4; i++) fillRect(u(.15 + i * .2), v(.44), w * .12, h * .18, WHITE);
  line(u(.05), v(.85), u(.95), v(.85), 4, INK); line(u(.2), v(.85), u(.3), v(.75), 3, INK);
  line(u(.7), v(.85), u(.8), v(.75), 3, INK);
  disc(u(.25), v(.78), h * .05, INK); disc(u(.75), v(.78), h * .05, INK);
}
type Story = { n: number; region: string; head: string; body: string; src: string; conf: string;
  scene: (x: number, y: number, w: number, h: number) => void };
const HEADLINES: Story[] = [
  { n: 1, region: "N AMERICA · COURTS",
    head: "COURT CLEARS WAY FOR FIRING-SQUAD EXECUTION",
    body: "Hasan is due to die at 1pm CT, the first US military execution since 1961.",
    src: "CNN · AP", conf: "CONFIRMED", scene: scCourt },
];
const HEADLINES2: Story[] = [
  { n: 2, region: "MIDEAST · SAUDI ARABIA",
    head: "BOOM HEARD IN RIYADH AS SMOKE RISES",
    body: "A loud blast shook central Olaya. No cause was given; no injuries were reported.",
    src: "REUTERS", conf: "REPORTED", scene: scRiyadh },
  { n: 3, region: "MARKETS · CURRENCIES",
    head: "DOLLAR HITS 21-MONTH HIGH; YEN PAST 161",
    body: "The index hit 104.9 as traders priced in a Fed hike next week. Tokyo is on watch.",
    src: "REUTERS", conf: "CONFIRMED", scene: scDollar },
];
const HEADLINES3: Story[] = [
  { n: 4, region: "ASIA · ECONOMY",
    head: "JAPAN SERVICES GROWTH SLOWS TO 6-MONTH LOW",
    body: "PMI eased to 50.9 in November; business confidence fell to its lowest since early Covid.",
    src: "REUTERS · S&P", conf: "CONFIRMED", scene: scPmi },
];
const HEADS = [...HEADLINES, ...HEADLINES2, ...HEADLINES3];
const SMALLS: Story[] = [
  { n: 5, region: "AUSTRALIA · SMH", head: "INFLATION RUNS HOT",
    body: "Petrol and power push inflation up.",
    src: "SMH", conf: "REPORTED", scene: scInflation },
  { n: 6, region: "AUSTRALIA · WEST", head: "BONDI POLICE BLITZ",
    body: "Armed police flood NSW for the memorial.",
    src: "THE WEST", conf: "REPORTED", scene: scBondi },
  { n: 7, region: "AUSTRALIA · SMH", head: "SYDNEY HITS 40C",
    body: "Temps spike toward 40 as a heatwave builds.",
    src: "SMH", conf: "REPORTED", scene: scHeat },
];
const SMALLS2: Story[] = [
  { n: 8, region: "AUSTRALIA · SMH", head: "WA BANS DELOITTE",
    body: "WA bars the firm over an AI-written report.",
    src: "SMH", conf: "REPORTED", scene: scDeloitte },
  { n: 9, region: "MIDEAST · SMH", head: "74 LASHES FOR SINGING",
    body: "Singer sentenced for performing unveiled.",
    src: "SMH", conf: "REPORTED", scene: scIran },
  { n: 10, region: "OCEANIA · GAS CO", head: "NZ GAS: $2BN AT RISK",
    body: "$2bn and 10,000 jobs at risk by 2035.",
    src: "GAS INDUSTRY CO", conf: "REPORTED", scene: scNzGas },
];
const SMALLS3: Story[] = [
  { n: 11, region: "DESIGN · PANTONE", head: "AQUA SPLASH SHOW OPENS",
    body: "2027 colour on show at the Rubell Museum.",
    src: "PANTONE", conf: "CONFIRMED", scene: scPantone },
  { n: 12, region: "N AMERICA · SMH", head: "TRUMP -$982M",
    body: "The Trump family fortune falls $982m.",
    src: "SMH", conf: "REPORTED", scene: scTrump },
  { n: 13, region: "AUSTRALIA · SMH", head: "GOLD FIELDS' NEW BID",
    body: "Fresh bid for the Super Pit's owner.",
    src: "SMH", conf: "REPORTED", scene: scGold },
];
const SMALLS4: Story[] = [
  { n: 14, region: "AUSTRALIA · SMH", head: "CRIME COSTS $100BN/YR",
    body: "Organised crime drains $100bn a year.",
    src: "SMH", conf: "REPORTED", scene: scCrime },
  { n: 15, region: "SCIENCE · SMH", head: "MILKY WAY MAPPED",
    body: "Hidden black holes, a 'Star Wars' planet.",
    src: "SMH", conf: "REPORTED", scene: scMilky },
  { n: 16, region: "AUSTRALIA · SMH", head: "GREENS TO LEAD IN VIC",
    body: "Greens poised to form the opposition.",
    src: "SMH", conf: "REPORTED", scene: scVictoria },
];
const SMALLS5: Story[] = [
  { n: 17, region: "AUSTRALIA · SMH", head: "COACH AMBUSH CASE",
    body: "Man charged over fatal shooting of coach.",
    src: "SMH", conf: "REPORTED", scene: scBoxing },
  { n: 18, region: "EUROPE · ICELAND", head: "ICELAND POWER RISK",
    body: "Energy supply may not meet demand.",
    src: "NEWS ICELAND", conf: "REPORTED", scene: scIceland },
  { n: 19, region: "AUSTRALIA · MEDIA", head: "GAMUDA WINS METRO JOB",
    body: "Gamuda to design and build Pyrmont station.",
    src: "NEWMEDIA SYDNEY", conf: "REPORTED", scene: scMetro },
];
const SMALL = [...SMALLS, ...SMALLS2, ...SMALLS3, ...SMALLS4, ...SMALLS5];
const ALSO: [string, string][] = [
  ["Qld mum jailed for life over baby death", "SMH"],
  ["Qld to make MND reporting mandatory", "SMH"],
  ["NSW absences still below pre-Covid", "SMH"],
  ["Dezi Freeman hunt helpers unmasked", "SMH"],
  ["Grassfire threatens wildlife sanctuary", "SMH"],
  ["Payroll tax cuts promised by Christmas", "SMH"],
  ["Wallabies: Beale back, mass changes", "SMH"],
  ["Konstas blows final Test audition", "SMH"],
  ["PGA eyes record crowd, Cummins tees off", "SMH"],
];
const ALSO2: [string, string][] = [
  ["Solomons' return 'may thwart China'", "SMH"],
  ["Three more charged over Schoolies attack", "SMH"],
  ["Four held after shots fired in Sydney", "SMH"],
  ["Three rescued off Queensland cliff face", "SMH"],
  ["Doula 'used psychic powers', court told", "SMH"],
  ["Rock star axes shows after breaking leg", "SMH"],
  ["Bunnings acts after festival lightning", "SMH"],
  ["Sixth charged after uni student's killing", "SMH"],
  ["Breakthrough in fatal pub shooting probe", "SMH"],
];
const ALSO3: [string, string][] = [
  ["Youth homelessness hits grim milestone", "SMH"],
  ["Watchdog: 'religion' out of terror laws", "SMH"],
  ["Albanese warns of 'difficult time' ahead", "SMH"],
  ["AFP to mandate anti-Semitism training", "SMH"],
  ["Cash drivers launch first-ever strike", "SMH"],
  ["Air India adds four weekly Sydney flights", "NEWMEDIA"],
];
const ALL_ALSO = [...ALSO, ...ALSO2, ...ALSO3];
const DATECHECK: [string, string][] = [
  ["Kyiv strikes hit German embassy", "Wed 2 Dec"],
  ["Spain: PP wins 132 seats", "Sun 29 Nov"],
  ["Buffett dies at 96", "Tue 1 Dec"],
  ["Caine dies at 93", "Tue 1 Dec"],
  ["Kim's state visit to China", "from Tue 1 Dec"],
  ["Migrant boat toll 224 off Mauritania", "Mon 1 Dec"],
];
const DATECHECK2: [string, string][] = [
  ["UN Lebanon war-crimes report", "Tue 1 Dec"],
  ["Paraguay ex-first lady charged", "Wed 2 Dec"],
  ["Mexico 6.8 quake", "Mon 1 Dec"],
  ["Myanmar bus crash, 24 dead", "Sun 29 Nov"],
  ["Modi's bills pass Lok Sabha", "Tue 1 Dec"],
  ["Supreme Court split on gun bans", "Wed 2 Dec"],
];
const DC = [...DATECHECK, ...DATECHECK2];
const TIMELINE: [string, string, string][] = [
  ["00:30", "Court clears Hasan execution", "CNN"],
  ["00:35", "Japan services PMI 50.9", "REUTERS"],
  ["~01:00", "Dollar 21-month high; yen 161", "REUTERS"],
  ["~01:00", "Boom heard in Riyadh", "REUTERS"],
  ["14:00 GMT", "Katayama-Bessent — DUE", "REUTERS"],
  ["19:00 UTC", "Hasan execution due 1pm CT", "AP"],
];
const NUMBERS: [string, string][] = [
  ["104.9", "Dollar index, a 21-month high"],
  ["161.47", "Yen per dollar, a 4-month high"],
  ["50.9", "Japan services PMI, a 6-month low"],
  ["74", "Lashes for an Iranian singer"],
  ["$982m", "Fall in the Trump family fortune"],
  ["$100bn", "Organised crime's yearly cost to Australia"],
];
function drawMasthead(): void {
  drawText(512, 6, "THE WORLD TODAY", 4.0, INK, 1);
  drawText(512, 50, "THURSDAY 3 DECEMBER 2026", 1.3, RED, 1);
  drawText(16, 70, "43 STORIES · 6 REGIONS", 0.85, INK);
  drawText(1008, 70, "EARLY EDITION — NEWS TO 01:30 UTC", 0.85, INK, 2);
  hline(16, 86, 992, INK, 2);
}
function drawTimeline(): void {
  drawText(16, 92, "THE DAY IN UTC", 0.8, RED);
  for (let i = 0; i < TIMELINE.length; i++) {
    const col = i % 2, row = Math.floor(i / 2);
    const tx = 16 + col * 512;
    const ty = 102 + row * 11;
    drawText(tx, ty, TIMELINE[i][0], 0.72, RED);
    drawText(tx + 88, ty, TIMELINE[i][1], 0.72, INK);
  }
}
function drawHeadlines(): void {
  for (let i = 0; i < HEADS.length; i++) {
    const s = HEADS[i];
    const px = 16 + i * 250, py = 136;
    box(px, py, 242, 214);
    s.scene(px + 8, py + 8, 226, 52);
    drawText(px + 8, py + 66, s.n + " · " + s.region, 0.72, RED);
    para(px + 8, py + 80, s.head, 1.12, 226, INK);
    para(px + 8, py + 136, s.body, 0.85, 226, INK);
    srcTag(px + 8, py + 198, s.src, s.conf);
  }
}
function drawMapBand(): void {
  drawText(16, 356, "THE WORLD IN ONE GLANCE — PINS MARK TODAY'S STORIES", 0.9, RED);
  drawMap(16, 372, 624, 152);
  drawText(648, 356, "THE DAY IN NUMBERS", 0.95, RED);
  for (let i = 0; i < NUMBERS.length; i++) {
    const ny = 376 + i * 25;
    drawText(648, ny, NUMBERS[i][0], 1.3, INK);
    para(748, ny, NUMBERS[i][1], 0.8, 260, INK);
  }
}
function drawSmalls(): void {
  for (let i = 0; i < SMALL.length; i++) {
    const s = SMALL[i];
    const px = 16 + (i % 5) * 200, py = 530 + Math.floor(i / 5) * 84;
    box(px, py, 192, 84);
    s.scene(px, py, 56, 84);
    disc(px + 11, py + 11, 8, RED);
    drawText(px + 11, py + 7, String(s.n), 0.65, WHITE, 1);
    drawText(px + 64, py + 5, s.region, 0.65, RED);
    para(px + 64, py + 17, s.head, 0.92, 120, INK);
    para(px + 64, py + 48, s.body, 0.72, 120, INK);
  }
}
function drawAlso(): void {
  drawText(16, 786, "ALSO — 24 MORE STORIES", 0.9, RED);
  drawText(1008, 786, "ALL VERIFIED 3 DEC 2026", 0.75, GREY, 2);
  for (let i = 0; i < ALL_ALSO.length; i++) {
    const col = i % 3, row = Math.floor(i / 3);
    drawText(16 + col * 336, 802 + row * 14.5, (20 + i) + ". " + ALL_ALSO[i][0], 0.62, INK);
  }
}
function drawDateCheck(): void {
  drawText(16, 922, "DATE CHECK — BIG NEWS THAT IS NOT FROM TODAY", 0.85, RED);
  drawText(1008, 922, "NOT YET: NOBEL 10 DEC · US JOBS 4 DEC · FED 9 DEC", 0.7, GREY, 2);
  for (let i = 0; i < DC.length; i++) {
    const col = i % 2, row = Math.floor(i / 2);
    const dx = 16 + col * 500, dy = 934 + row * 9.5;
    drawText(dx, dy, "X", 0.62, RED);
    drawText(dx + 10, dy, DC[i][0] + " — " + DC[i][1], 0.62, GREY);
  }
}
function drawFooter(): void {
  hline(16, 996, 992, INK, 1);
  drawText(16, 1000, "SOURCES: REUTERS · AP · CNN · SMH · THE WEST · S&P GLOBAL · PANTONE · GAS INDUSTRY CO · NEWMEDIA SYDNEY.", 0.7, GREY);
  drawText(16, 1011, "ALSO ITEMS: ALL SMH UNLESS NOTED (AIR INDIA: NEWMEDIA). EARLY EDITION — NEWS TO 01:30 UTC · 43 STORIES.", 0.7, GREY);
}
function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  fs.mkdirSync(outDir, { recursive: true });
  for (const f of fs.readdirSync(outDir))
    fs.rmSync(path.join(outDir, f), { recursive: true, force: true });
  fillRect(0, 0, W, H, PAPER);
  drawMasthead(); drawTimeline(); drawHeadlines(); drawMapBand();
  drawSmalls(); drawAlso(); drawDateCheck(); drawFooter();
  line(0, 0, W - 1, 0, 3, INK); line(0, H - 1, W - 1, H - 1, 3, INK);
  line(0, 0, 0, H - 1, 3, INK); line(W - 1, 0, W - 1, H - 1, 3, INK);
  fs.writeFileSync(path.join(outDir, "entry.png"), encodePNG());
}
main();

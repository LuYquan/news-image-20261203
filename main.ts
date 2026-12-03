// THE WORLD TODAY - Thursday 3 December 2026 (news-image-20261203 v2)
// Renders a 1024x1024 newspaper front page PNG. Node 22, stdlib only.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
const W = 1024, H = 1024;
const OUT = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(OUT, { recursive: true });
for (const e of readdirSync(OUT)) rmSync(`${OUT}/${e}`, { recursive: true, force: true });
const CRC_T = new Int32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC_T[n] = c; }
function crc32(b: Buffer): number { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(t: string, d: Buffer): Buffer { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([l, td, c]); }
function png(buf: Buffer, w: number, h: number): Buffer {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; buf.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
const px = Buffer.alloc(W * H * 3);
function rgb(hex: string): [number, number, number] { return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]; }
const PAPER = rgb("#f6f1e3"), INK = rgb("#17130e"), RED = rgb("#9c1f1f"), BLUE = rgb("#1e3a5f"), TEAL = rgb("#0e5a4c"), GOLD = rgb("#8a6d1b"), GREY = rgb("#6e675a"), RULE = rgb("#c8bfa4"), PANEL = rgb("#fffdf4"), CREAM = rgb("#efe7d2");
function setPx(x: number, y: number, c: [number, number, number]) { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; }
function fillRect(x: number, y: number, w: number, h: number, c: [number, number, number]) { for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) setPx(i, j, c); }
function disc(cx: number, cy: number, r: number, c: [number, number, number]) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) setPx(cx + i, cy + j, c); }
function line(x0: number, y0: number, x1: number, y1: number, w: number, c: [number, number, number]) { const dx = x1 - x0, dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy), 1); const r = Math.max(0, Math.floor(w / 2)); for (let s = 0; s <= n; s++) { const x = Math.round(x0 + dx * s / n), y = Math.round(y0 + dy * s / n); if (w <= 1) setPx(x, y, c); else disc(x, y, r, c); } }
function poly(pts: number[][], w: number, c: [number, number, number]) { for (let i = 0; i + 1 < pts.length; i++) line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, c); }
function fillPoly(pts: number[][], c: [number, number, number]) { let mn = 1e9, mx = -1e9; for (const p of pts) { mn = Math.min(mn, p[1]); mx = Math.max(mx, p[1]); } for (let y = mn; y <= mx; y++) { const xs: number[] = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); } xs.sort((p, q) => p - q); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k]); x <= xs[k + 1]; x++) setPx(x, y, c); } }
function ring(x: number, y: number, r: number, w: number, c: [number, number, number]) { for (let a = 0; a < 360; a += 3) { const t = a * Math.PI / 180; disc(Math.round(x + r * Math.cos(t)), Math.round(y + r * Math.sin(t)), Math.max(1, Math.floor(w / 2)), c); } }
function box(x: number, y: number, w: number, h: number, c: [number, number, number], fill: [number, number, number] | null = null) { if (fill) fillRect(x, y, w, h, fill); line(x, y, x + w, y, c[0] === 0 ? 1 : 1, c); line(x, y + h, x + w, y + h, 1, c); line(x, y, x, y + h, 1, c); line(x + w, y, x + w, y + h, 1, c); }
// Stroke font: grid x 0..8, y 0..10 caps (a=10,b=11,c=12). Point = 2 chars, strokes split by |.
const FONT: Record<string, string> = {
A: "0a408a|2666", B: "000a|0050725404|0464876a0a", C: "71401205184a79", D: "000a|00507285785a0a", E: "000a|0080|0555|0a8a", F: "000a|0080|0555",
G: "71401205184a79|58787a", H: "000a|808a|0484", I: "0080|404a|0a8a", J: "80896a3a", K: "000a|0580|058a", L: "000a|0a8a",
M: "0a0044808a", N: "0a008a80", O: "4002084a888240", P: "000a|0050725404", Q: "4002084a888240|568a", R: "000a|0050725404|448a",
S: "7140110315356587794a19", T: "0080|404a", U: "00092a6a8980", V: "004a80", W: "002a456a80", X: "008a|800a", Y: "004480|484a", Z: "0080|800a|0a8a",
a: "643416183a6a888664|848a", b: "000a|043466683a0a", c: "744426183a6a", d: "808a|845426285a8a", e: "744426183a6a|1686", f: "7454464a|2767",
g: "643416183a6a888664|848c6c4b", h: "000a|0434666a", i: "4142|444a", j: "6162|646a2a48", k: "040a|0684|068a", l: "404a",
m: "040a|0424464a|4664868a", n: "040a|0434666a", o: "443416183a6a888664", p: "044c|043466683a0a", q: "845426285a8a|848c", r: "040a|043446",
s: "644425173868896a4a", t: "434a6a|1575", u: "04092a6a8984", v: "044a84", w: "042a466a84", x: "048a|840a", y: "044a84|4a2c", z: "0484|840a|0a8a",
0: "4002084a888240", 1: "204a|0a8a", 2: "02206082850a8a", 3: "022060828446|4468864a2a", 4: "1166|606a|0777", 5: "0080|000464|6486886a4a0a",
6: "70402215183a6a88866444", 7: "0080|800a", 8: "401103154575837140|4516081a4a7a887645", 9: "40211315366684826040|84896a",
".": "494a", ",": "494a|4a2b", ":": "4142|494a", ";": "4142|494a|4a2b", "!": "4048|494a", "?": "714011031535|4547|494a",
"'": "4335", '"': "3446|5446", "(": "6042284a6a", ")": "204265482a", "-": "0585", "%": "008a|800a|2131|6878", "$": "7140110315356587794a19|404a",
"/": "800a", "+": "0585|4149", "=": "0282|0888", "*": "4149|1377|7317", ".": "494a", "<": "80450a", ">": "00458a", "_": "0a8a",
};
function glyphPts(g: string): number[][][] { return g.split("|").map(s => { const p: number[][] = []; for (let i = 0; i + 1 < s.length; i += 2) { const x = s.charCodeAt(i) - 48; const yc = s.charCodeAt(i + 1); const y = yc >= 97 ? 10 + yc - 97 : yc - 48; p.push([x, y]); } return p; }); }
function strokeW(size: number): number { return size <= 12 ? 1 : Math.max(1, Math.round(size * 0.11)); }
function gapW(size: number): number { return Math.max(1, Math.round(size * 0.12)); }
// Advance = glyph ink (9 units + stroke overhang) + gap, so round caps can never touch the next glyph.
function charW(size: number): number { return 9 * size / 10 + strokeW(size) + gapW(size); }
function textW(s: string, size: number): number { let w = 0; for (const ch of s) w += ch === " " ? charW(size) * 0.55 : charW(size); return Math.max(0, w - gapW(size)); }
function drawText(s: string, x: number, y: number, size: number, c: [number, number, number], align: "l" | "c" | "r" = "l"): number {
  let xx = x; if (align !== "l") { const w = textW(s, size); xx = align === "c" ? x - w / 2 : x - w; }
  const u = size / 10, sw = strokeW(size);
  for (const ch of s) {
    if (ch === " ") { xx += charW(size) * 0.55; continue; }
    const g = FONT[ch]; if (!g) { xx += charW(size); continue; }
    for (const st of glyphPts(g)) for (let i = 0; i + 1 < st.length; i++) line(Math.round(xx + st[i][0] * u), Math.round(y + st[i][1] * u), Math.round(xx + st[i + 1][0] * u), Math.round(y + st[i + 1][1] * u), sw, c);
    xx += charW(size);
  }
  return xx;
}
function wrap(s: string, size: number, maxW: number): string[] { const words = s.split(" "); const lines: string[] = []; let cur = ""; for (const wd of words) { const t = cur ? cur + " " + wd : wd; if (textW(t, size) <= maxW || !cur) cur = t; else { lines.push(cur); cur = wd; } } if (cur) lines.push(cur); return lines; }
function para(s: string, x: number, y: number, size: number, maxW: number, lh: number, c: [number, number, number]): number { const ls = wrap(s, size, maxW); ls.forEach((l, i) => drawText(l, x, y + i * lh, size, c)); return y + ls.length * lh; }
function hrule(x: number, y: number, w: number, c: [number, number, number], t = 1) { fillRect(x, y, w, t, c); }
FONT["·"] = "4445";
const HEAD = [
["1", "MIDDLE EAST · IRAN WAR", "TANKER HITS MINE IN HORMUZ", "The IRGC says a tanker exploded and caught fire after hitting a sea mine leaving the Strait of Hormuz.", "REUTERS · CONFIRMED", "tanker"],
["2", "EUROPE · RUSSIA-UKRAINE WAR", "KYIV MALL STRIKE KILLS FOUR", "A missile hits the roof of a shopping centre in Kyiv's Obolon district. Berlin summons Moscow's envoy.", "BBC · CONFIRMED", "mall"],
["3", "USA · TECH AND CHINA", "HUANG GRILLED ON THE HILL", "Nvidia's chief faces senators in public after his lawyer contradicted him in closed-door testimony.", "AP · REPORTED", "dome"],
["4", "MARKETS · CRYPTO", "BITCOIN CRASHES TO 2-YEAR LOW", "Bitcoin falls about 14% in a day as Big Tech warns AI advances threaten encryption. Crypto drops below $2tn.", "REUTERS · REPORTED", "coin"],
];
const SMALL = [
["USA · CONGRESS", "EPSTEIN FILES BILL PASSES SENATE", "AP · OFFICIAL", "doc"],
["USA · COURT", "COURT SPLIT ON ASSAULT-WEAPON BANS", "AP · REPORTED", "scales"],
["ISRAEL", "EISENKOT BACK ON TRACK TO OUST NETANYAHU", "REUTERS · REPORTED", "flag"],
["ASIA · CLIMATE", "NEPAL FLOOD TOLL NOW 5,366 DEAD", "AP · OFFICIAL", "flood"],
["CLIMATE", "EL NINO STRONGEST SINCE THE 1950s", "WMO · OFFICIAL", "sun"],
["NORWAY", "NOBEL PEACE CHAIR OUSTED IN SHAKE-UP", "BBC · CONFIRMED", "medal"],
["YEMEN", "RIYADH HIT BY MISSILE DEBRIS, 4 HURT", "AL JAZEERA · REPORTED", "missile"],
["MARKETS · TECH", "SALESFORCE SINKS 10% ON WEAK OUTLOOK", "REPORTED", "chart"],
["TECH · GOOGLE", "GEMINI 4 LIVE IS THREE TIMES FASTER", "OFFICIAL", "spark"],
["SPORT · GOLF", "TIGER WOODS IS BACK AFTER TWO YEARS", "USA TODAY", "golf"],
["ASIA", "KIM ENDS FIRST STATE VISIT TO CHINA", "AP · REPORTED", "handshake"],
["EUROPE", "DENMARK, FRANCE INK NUCLEAR PACT", "REUTERS · OFFICIAL", "atom"],
];
const ALSO = [
"GERMANY: Envoy summoned - REUTERS", "UKRAINE: Taneco refinery hit - KYIV", "RUSSIA: Two cargo ships hit - REUTERS",
"CANADA: 'Fatigue is not an option'", "NVIDIA: Chips trained satellite AI", "ARMY: 'Every effort' in Kuwait - AP",
"ISRAEL: Netanyahu, Eisenkot trade blame", "LEBANON: Hezbollah case goes to court", "BRAZIL: Security law promulgated",
"BRAZIL: Storm alerts in the southeast", "MAURITANIA: 100+ feared dead at sea", "YEMEN: Houthi drone kills four children",
"SOUTH SUDAN: Vote boycott threatened", "SOUTH SUDAN: UN urges aid access", "RWANDA: Twice-yearly HIV shot rolled out",
"BURUNDI: US pledges $129m health aid", "UGANDA: Chameleone dies at 47", "SOUTH SUDAN: Boma-Badingilo listed",
"AUSTRALIA: Biggest coalmine approved", "USA: New school lunch rules - NPR", "USA: Trump-Putin diesel deal on brink",
"USA: ICE hiring surge cut training - AP", "USA: Ex-ICE chief blasts White House", "USA: Hasan seeks execution stay",
"UK: Smart glasses banned in Parliament", "UK: Sterling at 20-month low", "GERMANY: Audi, VW weigh $4bn US plant",
"FILM: Dune 3 hailed 'show-stopping'", "MUSIC: Bad Bunny tops Wrapped again", "SWIMMING: Records tumble in Beijing",
];
const TIMELINE = [
["OVERNIGHT", "Tanker mine"], ["MORNING", "Kyiv mall strike"], ["11:37 UTC", "Six MPs defect"],
["MIDDAY", "Nepal: 3,915 dead"], ["15:00 UTC", "Huang testifies"], ["16:57 UTC", "Tiger tees"],
];
const NUMBERS = [["5,366", "Nepal flood dead"], ["3,915", "missing now dead"], ["4", "killed in Kyiv mall"], ["-14%", "Bitcoin fell today"], ["$53,000", "Bitcoin under $53k"], ["6", "Bennett MPs defect"]];
const EXCLUDED = [
["Warren Buffett dies", "1 Dec"], ["Dow's 7th straight gain", "2 Dec"], ["MLB lockout begins", "2 Dec"], ["Epstein estate $35m deal", "2 Dec"],
["California sues Kalshi", "2 Dec"], ["US cuts off UBL branches", "2 Dec"], ["Court clears Hasan execution", "2 Dec"], ["Syria aid eligibility", "2 Dec"],
];
const NOTYET = [["US jobs report", "Fri 4 Dec"], ["Gambia votes", "Sat 5 Dec"], ["Hasan execution due", "Sat 5 Dec"], ["Eisenkot deadline", "6 Dec"], ["Fed rate decision", "9 Dec"]];
// ---- vector scenes (flat, hand-drawn style) ----
function sceneTanker(x: number, y: number, s: number) {
  fillRect(x, y + 62 * s, 120 * s, 26 * s, BLUE);
  fillRect(x + 8 * s, y + 52 * s, 104 * s, 12 * s, RED);
  fillRect(x + 20 * s, y + 38 * s, 18 * s, 14 * s, INK); fillRect(x + 70 * s, y + 42 * s, 10 * s, 10 * s, INK);
  line(x + 24 * s, y + 38 * s, x + 24 * s, y + 22 * s, 2, INK); fillPoly([[x + 24 * s, y + 22 * s], [x + 40 * s, y + 27 * s], [x + 24 * s, y + 32 * s]], RED);
  disc(x + 96 * s, y + 18 * s, 7 * s, INK); for (let a = 0; a < 360; a += 45) { const t = a * Math.PI / 180; line(x + 96 * s, y + 18 * s, Math.round(x + 96 * s + 12 * s * Math.cos(t)), Math.round(y + 18 * s + 12 * s * Math.sin(t)), 2, INK); }
  disc(x + 96 * s, y + 18 * s, 3 * s, GOLD);
  for (let i = 0; i < 3; i++) line(x + (4 + i * 34) * s, y + 92 * s, x + (20 + i * 34) * s, y + 92 * s, 2, rgb("#7fa8c9"));
}
function sceneMall(x: number, y: number, s: number) {
  fillRect(x + 10 * s, y + 30 * s, 100 * s, 60 * s, rgb("#d8c9a8"));
  fillPoly([[x + 4 * s, y + 30 * s], [x + 116 * s, y + 30 * s], [x + 108 * s, y + 14 * s], [x + 12 * s, y + 14 * s]], RED);
  fillPoly([[x + 60 * s, y + 14 * s], [x + 78 * s, y + 22 * s], [x + 66 * s, y + 30 * s], [x + 52 * s, y + 24 * s]], INK);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) fillRect(x + (18 + c * 18) * s, y + (40 + r * 20) * s, 10 * s, 12 * s, BLUE);
  fillRect(x + 52 * s, y + 74 * s, 16 * s, 16 * s, INK);
  poly([[x + 84 * s, y + 8 * s], [x + 92 * s, y + 2 * s], [x + 100 * s, y + 8 * s]], 2, GREY);
  poly([[x + 88 * s, y + 12 * s], [x + 96 * s, y + 6 * s]], 2, GREY);
}
function sceneDome(x: number, y: number, s: number) {
  fillRect(x + 10 * s, y + 62 * s, 100 * s, 10 * s, INK); fillRect(x + 22 * s, y + 72 * s, 76 * s, 18 * s, rgb("#d8c9a8"));
  for (let i = 0; i < 6; i++) fillRect(x + (26 + i * 13) * s, y + 42 * s, 6 * s, 20 * s, INK);
  fillRect(x + 22 * s, y + 36 * s, 76 * s, 6 * s, INK);
  fillPoly([[x + 60 * s, y + 36 * s], [x + 60 * s, y + 12 * s], [x + 84 * s, y + 36 * s]], BLUE);
  fillPoly([[x + 60 * s, y + 36 * s], [x + 60 * s, y + 12 * s], [x + 36 * s, y + 36 * s]], rgb("#2c4f7c"));
  line(x + 60 * s, y + 12 * s, x + 60 * s, y + 2 * s, 2, INK); fillPoly([[x + 60 * s, y + 2 * s], [x + 74 * s, y + 6 * s], [x + 60 * s, y + 10 * s]], RED);
  disc(x + 60 * s, y + 24 * s, 3 * s, GOLD);
}
function sceneCoin(x: number, y: number, s: number) {
  disc(x + 60 * s, y + 50 * s, 34 * s, GOLD); ring(x + 60 * s, y + 50 * s, 34 * s, 3, INK); ring(x + 60 * s, y + 50 * s, 27 * s, 2, INK);
  drawText("B", x + 60 * s, y + 30 * s, 40 * s, INK, "c");
  poly([[x + 8 * s, y + 88 * s], [x + 34 * s, y + 74 * s], [x + 52 * s, y + 80 * s], [x + 76 * s, y + 58 * s], [x + 112 * s, y + 40 * s]], 3, RED);
  poly([[x + 100 * s, y + 40 * s], [x + 112 * s, y + 40 * s], [x + 112 * s, y + 52 * s]], 3, RED);
  fillRect(x + 8 * s, y + 88 * s, 112 * s, 3, GREY);
}
// ---- mini icons for the 12 small panels (28x28 box) ----
function icon(kind: string, x: number, y: number, s: number) {
  const c = BLUE;
  if (kind === "doc") { fillRect(x + 6 * s, y + 2 * s, 16 * s, 24 * s, PANEL); box(x + 6 * s, y + 2 * s, 16 * s, 24 * s, INK); for (let i = 0; i < 4; i++) line(x + 10 * s, y + (8 + i * 4) * s, x + 18 * s, y + (8 + i * 4) * s, 1, INK); }
  else if (kind === "scales") { line(x + 14 * s, y + 3 * s, x + 14 * s, y + 24 * s, 2, INK); line(x + 4 * s, y + 6 * s, x + 24 * s, y + 6 * s, 2, INK); poly([[x + 4 * s, y + 6 * s], [x + 1 * s, y + 14 * s], [x + 7 * s, y + 14 * s]], 1, INK); poly([[x + 24 * s, y + 6 * s], [x + 21 * s, y + 14 * s], [x + 27 * s, y + 14 * s]], 1, INK); line(x + 8 * s, y + 25 * s, x + 20 * s, y + 25 * s, 2, INK); }
  else if (kind === "flag") { line(x + 6 * s, y + 2 * s, x + 6 * s, y + 26 * s, 2, INK); fillPoly([[x + 6 * s, y + 3 * s], [x + 24 * s, y + 7 * s], [x + 6 * s, y + 12 * s]], BLUE); disc(x + 12 * s, y + 8 * s, 2 * s, PANEL); }
  else if (kind === "flood") { for (let i = 0; i < 3; i++) { const yy = y + (10 + i * 5) * s; line(x + 2 * s, yy, x + 26 * s, yy, 2, BLUE); } fillPoly([[x + 4 * s, y + 4 * s], [x + 10 * s, y + 2 * s], [x + 14 * s, y + 6 * s], [x + 8 * s, y + 8 * s]], TEAL); line(x + 20 * s, y + 4 * s, x + 20 * s, y + 8 * s, 2, TEAL); }
  else if (kind === "sun") { disc(x + 14 * s, y + 13 * s, 6 * s, GOLD); for (let a = 0; a < 360; a += 45) { const t = a * Math.PI / 180; line(x + 14 * s, y + 13 * s, Math.round(x + 14 * s + 11 * s * Math.cos(t)), Math.round(y + 13 * s + 11 * s * Math.sin(t)), 2, GOLD); } line(x + 4 * s, y + 24 * s, x + 24 * s, y + 24 * s, 2, RED); }
  else if (kind === "medal") { ring(x + 14 * s, y + 16 * s, 8 * s, 2, GOLD); disc(x + 14 * s, y + 16 * s, 5 * s, GOLD); poly([[x + 8 * s, y + 10 * s], [x + 12 * s, y + 2 * s], [x + 16 * s, y + 2 * s], [x + 20 * s, y + 10 * s]], 2, RED); drawText("1", x + 14 * s, y + 11 * s, 9 * s, INK, "c"); }
  else if (kind === "missile") { poly([[x + 4 * s, y + 20 * s], [x + 20 * s, y + 8 * s], [x + 24 * s, y + 4 * s]], 3, INK); fillPoly([[x + 20 * s, y + 8 * s], [x + 26 * s, y + 6 * s], [x + 24 * s, y + 12 * s]], RED); poly([[x + 4 * s, y + 20 * s], [x + 2 * s, y + 24 * s], [x + 8 * s, y + 24 * s]], 2, GOLD); disc(x + 24 * s, y + 18 * s, 2 * s, GREY); }
  else if (kind === "chart") { line(x + 3 * s, y + 24 * s, x + 25 * s, y + 24 * s, 2, INK); line(x + 3 * s, y + 24 * s, x + 3 * s, y + 3 * s, 2, INK); poly([[x + 5 * s, y + 20 * s], [x + 11 * s, y + 12 * s], [x + 17 * s, y + 15 * s], [x + 24 * s, y + 6 * s]], 2, TEAL); poly([[x + 24 * s, y + 6 * s], [x + 20 * s, y + 6 * s], [x + 24 * s, y + 10 * s]], 2, TEAL); }
  else if (kind === "spark") { fillPoly([[x + 14 * s, y + 2 * s], [x + 17 * s, y + 11 * s], [x + 26 * s, y + 14 * s], [x + 17 * s, y + 17 * s], [x + 14 * s, y + 26 * s], [x + 11 * s, y + 17 * s], [x + 2 * s, y + 14 * s], [x + 11 * s, y + 11 * s]], GOLD); }
  else if (kind === "golf") { line(x + 8 * s, y + 3 * s, x + 8 * s, y + 25 * s, 2, INK); fillPoly([[x + 8 * s, y + 4 * s], [x + 22 * s, y + 8 * s], [x + 8 * s, y + 12 * s]], RED); disc(x + 19 * s, y + 22 * s, 3 * s, PANEL); ring(x + 19 * s, y + 22 * s, 3 * s, 1, INK); }
  else if (kind === "handshake") { line(x + 3 * s, y + 14 * s, x + 12 * s, y + 10 * s, 2, INK); line(x + 25 * s, y + 14 * s, x + 16 * s, y + 10 * s, 2, INK); poly([[x + 12 * s, y + 10 * s], [x + 16 * s, y + 14 * s], [x + 12 * s, y + 18 * s], [x + 8 * s, y + 16 * s]], 2, INK); line(x + 12 * s, y + 18 * s, x + 16 * s, y + 18 * s, 2, INK); }
  else if (kind === "atom") { ring(x + 14 * s, y + 14 * s, 9 * s, 2, c); ring(x + 14 * s, y + 14 * s, 9 * s, 2, c); disc(x + 14 * s, y + 14 * s, 3 * s, RED); line(x + 6 * s, y + 8 * s, x + 22 * s, y + 20 * s, 1, c); line(x + 22 * s, y + 8 * s, x + 6 * s, y + 20 * s, 1, c); }
}
// ---- dotted world map (44 x 18, # = land) ----
const MAP = [
"............................................",
"....######....................................",
"..##########..###....#####..###############...",
".############..##...#######..#################.",
"..###########.......#######...#############....",
"...#########.........#####.....##########......",
"....#######..........####......########........",
".....#####.....##########.......######.........",
"......###......##########........#####.........",
".......##.......#########........####..........",
"........##.......########.........##...........",
".........##.......#######.........##.....#####..",
"..........#........######.........##....#######.",
"..........#.........#####.................###...",
"...........#.........####........................",
"............#.........##.........................",
"..............................................",
"..............................................",
];
function drawMap(x: number, y: number, cell: number) {
  for (let r = 0; r < MAP.length; r++) { const row = MAP[r].padEnd(44, ".").slice(0, 44); for (let c = 0; c < 44; c++) if (row[c] === "#") disc(x + c * cell + 2, y + r * cell + 2, 1, BLUE); }
  const pins: [number, number, string][] = [[28, 6, "1"], [25, 3, "2"], [6, 6, "3"], [10, 5, "4"]];
  for (const [c, r, n] of pins) { const px2 = x + c * cell + 2, py = y + r * cell + 2; disc(px2, py, 5, RED); ring(px2, py, 5, 1, INK); drawText(n, px2, py - 4, 8, rgb("#ffffff"), "c"); }
}
// ---- layout ----
function masthead() {
  hrule(14, 10, 996, INK, 2); hrule(14, 14, 996, INK, 1);
  drawText("THE WORLD TODAY", 512, 20, 50, INK, "c");
  drawText("THURSDAY 3 DECEMBER 2026 - 46 STORIES · 7 REGIONS · 13 FIELDS", 512, 76, 11, RED, "c");
  hrule(14, 92, 996, INK, 2); hrule(14, 96, 996, INK, 1);
}
function timeline() {
  hrule(14, 120, 996, GREY, 1);
  TIMELINE.forEach(([t, s], i) => {
    const nx = Math.round(14 + i * 199.2); disc(nx, 120, 4, RED);
    const w = textW(s, 9);
    const cx = Math.max(w / 2 + 6, Math.min(1010 - w / 2 - 6, nx));
    drawText(t, cx, 104, 9, INK, "c");
    if (i === 0) drawText(s, 14, 126, 9, INK, "l");
    else if (i === 5) drawText(s, 1010, 126, 9, INK, "r");
    else drawText(s, cx, 126, 9, INK, "c");
  });
}
function scene(kind: string, x: number, y: number, s: number) {
  if (kind === "tanker") sceneTanker(x, y, s);
  else if (kind === "mall") sceneMall(x, y, s);
  else if (kind === "dome") sceneDome(x, y, s);
  else sceneCoin(x, y, s);
}
function headlinePanel(h: string[], px2: number, py: number) {
  box(px2, py, 494, 168, INK, PANEL);
  fillRect(px2 + 10, py + 10, 22, 22, RED); drawText(h[0], px2 + 21, py + 13, 12, rgb("#ffffff"), "c");
  drawText(h[1], px2 + 38, py + 12, 9, RED);
  hrule(px2 + 10, py + 34, 474, RULE, 1);
  para(h[2], px2 + 10, py + 40, 17, 334, 20, INK);
  para(h[3], px2 + 10, py + 82, 10, 334, 12, INK);
  drawText(h[4], px2 + 10, py + 150, 8, GREY);
  scene(h[5], px2 + 354, py + 20, 1);
}
function smallPanel(s: string[], px2: number, py: number) {
  box(px2, py, 326, 46, INK, PANEL);
  icon(s[3], px2 + 6, py + 9, 1);
  drawText(s[0] + " · " + s[2], px2 + 40, py + 6, 8, RED);
  para(s[1], px2 + 40, py + 17, 11, 278, 13, INK);
}
function alsoBlock() {
  drawText("ALSO ON THURSDAY 3 DECEMBER", 14, 710, 11, RED);
  hrule(14, 724, 686, INK, 1);
  for (let col = 0; col < 3; col++) { let y = 728; for (let r = 0; r < 10; r++) {
    const idx = col * 10 + r; const x = 14 + col * 232;
    drawText(String(17 + idx), x, y, 8, RED);
    const n = para(ALSO[idx], x + 22, y, 8, 200, 11, INK);
    y = n + 1;
  } }
}
function rightColumn() {
  drawText("WHERE IT HAPPENED", 712, 710, 10, RED);
  hrule(712, 724, 298, INK, 1);
  drawMap(716, 728, 6);
  drawText("1 HORMUZ · 2 KYIV", 716, 838, 8, INK);
  drawText("3 WASHINGTON · 4 NEW YORK", 716, 848, 8, INK);
  drawText("THE DAY IN NUMBERS", 712, 862, 10, RED);
  hrule(712, 876, 298, INK, 1);
  NUMBERS.forEach(([n, l], i) => {
    const x = 712 + (i % 3) * 100, y = 882 + Math.floor(i / 3) * 32;
    drawText(n, x, y, 12, RED); para(l, x, y + 14, 7, 96, 8, INK);
  });
}
function dateCheck() {
  drawText("DATE CHECK: WHAT WE LEFT OUT - AND WHAT HAS NOT HAPPENED YET", 14, 962, 9, RED);
  para("LEFT OUT (NOT 3 DEC): Buffett dies 1 Dec · Dow 7th gain 2 Dec · MLB lockout 2 Dec · Epstein $35m 2 Dec · Kalshi suit 2 Dec · UBL cutoff 2 Dec · Hasan cleared 2 Dec · Syria aid 2 Dec. NOT YET: Jobs Fri 4 Dec · Gambia Sat 5 Dec · Hasan execution Sat 5 Dec · Eisenkot 6 Dec · Fed 9 Dec.", 14, 973, 8, 996, 11, INK);
  drawText("Every story here happened or was first reported on Thu 3 Dec 2026. Sources: AP, Reuters, BBC, Al Jazeera, CNBC, NPR.", 512, 1010, 7, GREY, "c");
}
fillRect(0, 0, W, H, PAPER);
masthead();
timeline();
headlinePanel(HEAD[0], 14, 146); headlinePanel(HEAD[1], 516, 146);
headlinePanel(HEAD[2], 14, 322); headlinePanel(HEAD[3], 516, 322);
SMALL.forEach((s, i) => smallPanel(s, 14 + (i % 3) * 334, 498 + Math.floor(i / 3) * 54));
alsoBlock();
rightColumn();
dateCheck();
writeFileSync(`${OUT}/entry.png`, png(px, W, H));


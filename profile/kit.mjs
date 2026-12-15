// The drawing kit: theme colours, text as outlines, pixel art, and the one 3D trick every card uses.
// Rules for speed: nothing loads inside a card (text is outlines, so there is no font to wait for), the first frame is
// the finished card, a turn moves a few dozen flat layers instead of thousands of squares, and motion is SMIL with gaps,
// because a CSS loop keeps the browser busy on every frame even while nothing moves and SMIL sleeps until it is due.
import { readFileSync } from 'node:fs';
import opentype from 'opentype.js';
import sharp from 'sharp';

const THEME = {
  light: { bg: '#f7f8fc', line: '#dfe3f1', ink: '#0c1020', soft: '#586079', faint: '#8d95ad', acc: '#2346ea', warm: '#f0a500', tile: '#ffffff', edge: '#cfd6ee', e: '#e8ebf6',
    f: ['#0a1236', '#17277a', '#2743cf', '#4f6dfa', '#8299ff', '#a9b9ff', '#c3cfff'], s: ['#0f1c5c', '#1c33a8', '#2346ea', '#4262f5', '#6682fb'], g: ['#c3ceff', '#8399ff', '#4a67f7', '#1d37c4'], w: ['#ffd877', '#f7b91f', '#dd9500'] },
  dark: { bg: '#090a10', line: '#1b1f2e', ink: '#f1f3fb', soft: '#98a0b8', faint: '#5d6580', acc: '#7a92ff', warm: '#ffc83d', tile: '#12151f', edge: '#05060a', e: '#131724',
    f: ['#182043', '#23316f', '#3149b4', '#4a68f2', '#7f97ff', '#b3c1ff', '#e9edff'], s: ['#f1f3ff', '#c3ceff', '#93a7ff', '#6582ff', '#4360ee'], g: ['#1f2d6b', '#3049bd', '#5674ff', '#aebcff'], w: ['#8a6512', '#d79d1f', '#ffd35c'] },
};
const shade = (hex, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
for (const [t, k] of [['light', 0.8], ['dark', 0.6]]) for (const c of ['g', 'w']) { THEME[t][c + 'd'] = THEME[t][c].map((v) => shade(v, k)); THEME[t][c + 's'] = THEME[t][c].map((v) => shade(v, k * 0.62)); }   // faces turned away from the light
const vars = (t) => Object.entries(t).map(([k, v]) => (Array.isArray(v) ? v.map((c, i) => `--${k}${i}:${c}`).join(';') : `--${k}:${v}`)).join(';');
const classes = Object.entries(THEME.dark).flatMap(([k, v]) => (Array.isArray(v) ? v.map((_, i) => k + i) : [k]));

// One file for both themes: light colours by default, dark ones when the viewer's page is dark.
export function card(w, h, title, body, css = '') {
  const used = classes.filter((c) => new RegExp(`class="[^"]*\\b${c}\\b`).test(body));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img"><title>${esc(title)}</title><style>svg{${vars(THEME.light)}}@media(prefers-color-scheme:dark){svg{${vars(THEME.dark)}}}`
    + `${used.map((c) => `.${c}{fill:var(--${c})}`).join('')}.box{fill:var(--bg);stroke:var(--line);stroke-width:2}.hair{stroke:var(--line);stroke-width:2;fill:none}${css}@media(prefers-reduced-motion:reduce){.mv{transform:none!important}.mz{display:none}.mo{opacity:1!important}}</style>`
    + `<rect class="box" x="1" y="1" width="${w - 2}" height="${h - 2}" rx="20"/>${body}</svg>`;
}
export const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const n1 = (v) => String(Math.round(v * 10) / 10).replace(/^(-?)0\./, '$1.');

// ---- text -------------------------------------------------------------------------------------------------------
const font = (f) => { const b = readFileSync(new URL(`fonts/${f}.ttf`, import.meta.url)); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const FONTS = { sans: font('Geist-Regular'), bold: font('Geist-SemiBold'), mono: font('GeistMono-Regular'), monob: font('GeistMono-SemiBold') };
const outlines = new Map();

// A glyph in whole font units with relative steps, so a repeated letter repeats byte for byte and compresses away.
function outline(f, ch) {
  const key = f + ch;
  if (!outlines.has(key)) {
    const g = FONTS[f].charToGlyph(ch);
    if (!g || g.index === 0) throw new Error(`"${ch}" is not in ${f}`);
    let x = 0, y = 0, d = '', sx = 0, sy = 0;
    const r = (a, b) => { const X = Math.round(a), Y = Math.round(-b), s = `${X - x} ${Y - y}`; return [s, X, Y]; };
    for (const c of g.path.commands) {
      if (c.type === 'Z') { d += 'z'; x = sx; y = sy; continue; }
      const [s, X, Y] = r(c.x, c.y);
      if (c.type === 'M') { d += `m${s}`; sx = X; sy = Y; }
      else if (c.type === 'L') d += X === x ? `v${Y - y}` : Y === y ? `h${X - x}` : `l${s}`;
      else if (c.type === 'Q') d += `q${r(c.x1, c.y1)[0]} ${s}`;
      else d += `c${r(c.x1, c.y1)[0]} ${r(c.x2, c.y2)[0]} ${s}`;
      x = X; y = Y;
    }
    outlines.set(key, { d: d.replace(/ -/g, '-'), w: g.advanceWidth, x, y, g });
  }
  return outlines.get(key);
}
export function width(str, { f = 'sans', size = 24, track = 0 } = {}) {
  let w = 0, prev = null;
  for (const ch of str) { const o = outline(f, ch); w += o.w + track * 1000 + (prev ? FONTS[f].getKerningValue(prev, o.g) : 0); prev = o.g; }
  return ((w - track * 1000) * size) / 1000;
}
// Draws a line of text as one path. Returns '' for the DOM plus its width through width().
export function text(str, x, y, { f = 'sans', size = 24, c = 'ink', track = 0, end = false, mid = false } = {}) {
  const w = width(str, { f, size, track });
  let pen = 0, cx = 0, cy = 0, d = '', prev = null;
  for (const ch of str) {
    const o = outline(f, ch);
    if (prev) pen += FONTS[f].getKerningValue(prev, o.g);
    if (o.d) { d += `m${Math.round(pen) - cx} ${-cy}${o.d}`; cx = Math.round(pen) + o.x; cy = o.y; }
    pen += o.w + track * 1000; prev = o.g;
  }
  return `<path class="${c}" transform="translate(${n1(end ? x - w : mid ? x - w / 2 : x)} ${n1(y)})scale(${+(size / 1000).toFixed(4)})" d="${d.replace(/^m/, 'M').replace(/ -/g, '-')}"/>`;
}
export const label = (a, b, x = 48, y = 62) => `<rect class="acc" x="${x}" y="${y - 15}" width="15" height="15" rx="3"/>${text(a, x + 28, y, { f: 'monob', size: 22 })}${text(b, x + 28 + width(a + ' ', { f: 'monob', size: 22 }) + 8, y, { f: 'mono', size: 20, c: 'faint' })}`;

// ---- squares ----------------------------------------------------------------------------------------------------
// Many squares of one colour as a single path: [[x, y, w, h], ...]; r rounds the corners.
export function squares(list, r = 0) {
  let d = '', px = 0, py = 0;
  for (const [x, y, w, h] of list) {
    d += `m${n1(x + r - px)} ${n1(y - py)}`;
    d += r ? `h${n1(w - 2 * r)}q${r} 0 ${r} ${r}v${n1(h - 2 * r)}q0 ${r}-${r} ${r}h${n1(2 * r - w)}q-${r} 0-${r}-${r}v${n1(2 * r - h)}q0-${r} ${r}-${r}z` : `h${n1(w)}v${n1(h)}h${n1(-w)}z`;
    px = Math.round((x + r) * 10) / 10; py = Math.round(y * 10) / 10;
  }
  return d.replace(/^m/, 'M').replace(/ -/g, '-');
}
// The same as separate rectangles, for squares that move: a graphics card draws thousands of plain rectangles in one go,
// but has to trace a path again every time its scale changes. Their size comes from the card's CSS (blockCss).
export const blocks = (c, list) => `<g class="${c} q">${list.map(([x, y]) => `<rect x="${n1(x)}" y="${n1(y)}"/>`).join('')}</g>`;
export const blockCss = (size) => `.q rect{width:${size}px;height:${size}px}`;
export const group = (items, key) => { const m = new Map(); for (const i of items) { const k = key(i); if (!m.has(k)) m.set(k, []); m.get(k).push(i); } return m; };
export function random(seed) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const FONT5 = { A: '01110 10001 10001 11111 10001 10001 10001', H: '10001 10001 10001 11111 10001 10001 10001', K: '10001 10010 10100 11000 10100 10010 10001', M: '10001 11011 10101 10101 10001 10001 10001', S: '01111 10000 10000 01110 00001 00001 11110',
  B: '11110 10001 10001 11110 10001 10001 11110', C: '01110 10001 10000 10000 10000 10001 01110', D: '11110 10001 10001 10001 10001 10001 11110', E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000', G: '01110 10001 10000 10111 10001 10001 01110',
  I: '11111 00100 00100 00100 00100 00100 11111', J: '00111 00010 00010 00010 00010 10010 01100', L: '10000 10000 10000 10000 10000 10000 11111', N: '10001 11001 10101 10011 10001 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001', T: '11111 00100 00100 00100 00100 00100 00100', U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100', W: '10001 10001 10001 10101 10101 11011 10001',
  X: '10001 10001 01010 00100 01010 10001 10001', Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111', 8: '01110 10001 10001 01110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 2: '01110 10001 00001 00110 01000 10000 11111',
  '₹': '11111 00010 11111 00010 11100 01000 00110' };
// A word in a 5x7 pixel font, each pixel scale x scale squares: [[column, row], ...].
export function word(str, scale = 1) {
  const out = [];
  [...str].forEach((ch, i) => {
    if (!FONT5[ch]) throw new Error(`no pixel letter for ${ch}`);
    FONT5[ch].split(' ').forEach((row, y) => [...row].forEach((b, x) => { if (b === '1') for (let j = 0; j < scale; j++) for (let k = 0; k < scale; k++) out.push([(i * 6 + x) * scale + k, y * scale + j]); }));
  });
  return { cells: out, cols: (str.length * 6 - 1) * scale, rows: 7 * scale };
}
// A small drawing turned into squares: each solid pixel takes the nearest of the named colours.
export async function pixels(svg, cols, rows, palette) {
  const { data } = await sharp(Buffer.from(svg), { density: 300 }).resize(cols, rows, { fit: 'fill', kernel: 'nearest' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = [], pal = Object.entries(palette).map(([c, hex]) => [c, [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))]);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const o = (y * cols + x) * 4;
    if (data[o + 3] < 128) continue;
    out.push([x, y, pal.map(([c, p]) => [c, p.reduce((s, v, i) => s + (v - data[o + i]) ** 2, 0)]).sort((a, b) => a[1] - b[1])[0][0]]);
  }
  return out;
}

// ---- the turn ---------------------------------------------------------------------------------------------------
// A cloud of blocks that is one picture from the front and another from the side. A block at column x of the front
// picture also has a depth z; looked at from the side, z is its column. So for every row, each column of one picture is
// paired with a column of the other, and turning the cloud by 90 degrees turns the first picture into the second.
// Front faces at the same depth lie in one plane, and side faces at the same x lie in one plane, so a whole plane moves
// with one transform: x' = x cos + z sin. That is what makes the turn cheap.
export function turn({ front, side, frontCols, sideCols, pitch, size, axis, top, sideX, seed = 1, layers = 3, depth = 2600, clock }) {
  const rnd = random(seed), pick = (a) => a[Math.floor(rnd() * a.length)];
  const rowsF = group(front, (c) => c[1]), rowsS = group(side, (c) => c[1]);
  const rows = Math.max(...front.map((c) => c[1]), ...side.map((c) => c[1])) + 1, midY = (rows * pitch) / 2;
  const coarse = (z) => z % layers === 0;
  const F = [], S = [];
  for (const [y, cells] of rowsF) {
    const zs = (rowsS.get(y) || []).map((c) => c[0]), some = zs.filter(coarse);
    for (const [x, , c] of cells) {
      const z = some.length ? pick(some) : Math.floor(rnd() * (sideCols / layers)) * layers;
      F.push([x, y, c, z]);
      if (!zs.length && rnd() < 0.62) S.push([z, y, 'e', x]);   // a block whose side is not part of the picture stays dark
    }
  }
  for (const [y, cells] of rowsS) { const xs = (rowsF.get(y) || []).map((c) => c[0]); for (const [z, , c] of cells) S.push([z, y, c, xs.length ? pick(xs) : Math.floor(rnd() * frontCols)]); }
  const fx = (x) => (x - frontCols / 2) * pitch, sx = (z) => sideX - axis + z * pitch, fy = (y) => y * pitch - midY;
  const plane = (key, items, px, back) => `<g class="${back ? 'mz' : 'mv'}"${back ? ` transform="translate(${n1(key)})scale(0 1)"` : ''}>${motion(key, back, depth, clock)}${[...group(items, (i) => i[2])].map(([c, l]) => blocks(c, l.map((i) => [px(i[0]), fy(i[1])]))).join('')}</g>`;
  const fronts = [...group(F, (i) => i[3])].sort((a, b) => a[0] - b[0]).map(([z, l]) => plane(sx(z), l, fx, false)).join('');
  const sides = [...group(S, (i) => i[3])].sort((a, b) => b[0] - a[0]).map(([x, l]) => plane(fx(x), l, sx, true)).join('');
  return { svg: `<g transform="translate(${axis} ${top + midY})">${fronts}${sides}</g>`, planes: new Set(F.map((i) => i[3])).size + new Set(S.map((i) => i[3])).size};
}

// ---- motion -----------------------------------------------------------------------------------------------------
// A clock is two hidden beats, "t" (there) and "u" (back), each starting a set time after the other ends. Everything in a
// card that moves starts on a beat, and between beats nothing runs at all.
export const beats = ({ first, there, stay, back, rest }) => `<animate id="t" attributeName="x" begin="${first}s;u.end+${rest}s" dur="${there}s"/><animate id="u" attributeName="x" begin="t.end+${stay}s" dur="${back}s"/>`;
const STOPS = 14, ease = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
const when = (e) => (e < 0.5 ? (e / 8) ** 0.25 : 1 - (2 * (1 - e)) ** 0.25 / 2);   // the time at which the ease has got that far
const PATH = Array.from({ length: STOPS + 1 }, (_, i) => i / STOPS), TIMES = PATH.map((e) => +when(e).toFixed(4)).join(';');
// Moves one element along values(e), e from 0 to 1 and back, as any number of transform steps: [[type, (e) => value], ...].
export function swing(steps, { there, back }) {
  return [['t', there, PATH], ['u', back, [...PATH].reverse()]].map(([beat, dur, path]) => steps.map(([type, value], i) =>
    `<animateTransform attributeName="transform" type="${type}"${i ? ' additive="sum"' : ''} begin="${beat}.begin" dur="${dur}s" fill="freeze" keyTimes="${TIMES}" values="${path.map(value).join(';')}"/>`).join('')).join('');
}
const r3 = (v) => String(+v.toFixed(3)).replace(/^(-?)0\./, '$1.');
function motion(d, isSide, depth, clock) {
  const at = (e) => { const a = (e * Math.PI) / 2, sin = Math.sin(a), cos = Math.cos(a), k = 1 + ((isSide ? -1 : 1) * d * Math.sin(2 * a)) / depth; return isSide ? [d * cos, sin * k, k] : [d * sin, cos * k, k]; };
  const end = (e) => e === 0 || e === 1;
  return swing([['translate', (e) => (end(e) ? n1(at(e)[0]) : Math.round(at(e)[0]))], ['scale', (e) => { const [, x, y] = at(e); return `${r3(x)} ${r3(y)}`; }]], clock);
}
// Text that belongs to the front view fades out as the turn starts; text of the side view fades in as it ends.
export const frontText = (s, { there, back }) => `<g class="mo">${s}<animate attributeName="opacity" begin="t.begin" dur="${there * 0.3}s" values="1;0" fill="freeze"/><animate attributeName="opacity" begin="u.begin+${+(back * 0.72).toFixed(2)}s" dur="${+(back * 0.28).toFixed(2)}s" values="0;1" fill="freeze"/></g>`;
export const sideText = (s, { there, back }) => `<g class="mz" opacity="0">${s}<animate attributeName="opacity" begin="t.begin+${+(there * 0.72).toFixed(2)}s" dur="${+(there * 0.28).toFixed(2)}s" values="0;1" fill="freeze"/><animate attributeName="opacity" begin="u.begin" dur="${+(back * 0.25).toFixed(2)}s" values="1;0" fill="freeze"/></g>`;

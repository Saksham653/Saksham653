// Draws every card into cards/ and writes ../README.md.   node render.mjs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import * as icons from 'simple-icons';
import { beats, blockCss, blocks, card, esc, frontText, group, label, n1, pixels, random, sideText, squares, swing, text, turn, width, word } from './kit.mjs';

const here = (p) => new URL(p, import.meta.url);
const read = (p) => JSON.parse(readFileSync(here(p), 'utf8'));
const cfg = read('config.json');
const real = existsSync(here('data/github.json'));
const gh = real ? read('data/github.json') : sample();
const W = 1280, sizes = {};
const num = (n) => n.toLocaleString('en-US');
const date = (iso, o) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
const day = (iso) => date(iso, { day: 'numeric', month: 'short' });
const file = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
mkdirSync(here('cards'), { recursive: true });

function save(name, w, h, title, body, css) {
  const svg = card(w, h, title, body, css);
  writeFileSync(here(`cards/${name}.svg`), svg);
  sizes[name] = [w, h];
  console.log(`${name}.svg`.padEnd(20), `${(svg.length / 1024).toFixed(0)} KB`);
}

// ---- 1. header: my face, made of blocks; from the side, the same blocks spell my name ---------------------------
async function face(rows) {
  const { x, y, width: w, height: h, dissolve = 7 } = cfg.face, cols = Math.round((rows * w) / h);
  const photo = () => sharp(readFileSync(here('avatar.jpg'))).extract({ left: x, top: y, width: w, height: h }).greyscale();
  const plain = await photo().blur(0.7).raw().toBuffer(), even = await photo().clahe({ width: 50, height: 50, maxSlope: 3 }).greyscale().sharpen({ sigma: 2, m1: 1.5, m2: 3 }).raw().toBuffer();
  const tone = plain.map((v, k) => v * 0.45 + even[k] * 0.55);   // half as shot, half with the light evened out
  // the plain wall behind me: the edge of the picture says how bright it is in each row and column; flood in from there
  // through everything that matches, and what is left is me
  const at = (i, j) => plain[Math.min(h - 1, j) * w + i], mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const near = (n, f) => mean(Array.from({ length: 9 }, (_, k) => f(Math.max(0, n - 4 + k))));
  const corner = near(4, (j) => at(2, j));
  const lit = (i, j) => Math.min(near(j, (v) => at(3, v)) + near(i, (u) => at(Math.min(w - 1, u), 3)) - corner, 245);
  const limit = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) limit[j * w + i] = lit(i, j) - (i < w * 0.45 ? cfg.face.edge : 34);
  const wall = new Uint8Array(w * h), queue = [];
  const push = (i, j) => {
    const k = j * w + i;
    if (i < 0 || j < 0 || i >= w || j >= h || wall[k] || plain[k] <= limit[k]) return;
    wall[k] = 1; queue.push([i, j]);
  };
  for (let i = 0; i < w; i++) push(i, 0);
  for (let j = 0; j < h; j++) { push(0, j); push(w - 1, j); }
  while (queue.length) { const [i, j] = queue.pop(); push(i + 1, j); push(i - 1, j); push(i, j + 1); push(i, j - 1); }
  // each block is the average of the pixels of me inside it, so the bright wall never bleeds into the outline
  const raw = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    let sum = 0, mine = 0, all = 0;
    for (let v = Math.floor((j * h) / rows); v < ((j + 1) * h) / rows; v++) for (let u = Math.floor((i * w) / cols); u < ((i + 1) * w) / cols; u++) { all++; if (!wall[v * w + u]) { mine++; sum += tone[v * w + u]; } }
    if (mine > all * 0.5) raw.push([i, j, sum / mine]);
  }
  const sorted = raw.map((c) => c[2]).sort((a, b) => a - b), lo = sorted[Math.floor(raw.length * 0.04)], hi = sorted[Math.floor(raw.length * 0.985)], rnd = random(7);
  const cells = raw.filter(([, j]) => j <= rows - 1 - dissolve || rnd() > (j - rows + 1 + dissolve) / (dissolve + 0.5))   // the neck dissolves into single blocks
    .map(([i, j, v]) => [i, j, `f${Math.min(6, Math.floor(Math.min(1, Math.max(0, (v - lo) / (hi - lo))) ** 1.08 * 7))}`]);
  if (process.env.MASK) await sharp(Buffer.from(plain.map((v, k) => (wall[k] ? 255 : v * 0.8))), { raw: { width: w, height: h, channels: 1 } }).resize(w * 3).png().toFile(process.env.MASK);
  return { cells, cols };
}

async function header() {
  const H = 620, rows = 60, pitch = 8.15, X = 624, { cells, cols } = await face(rows);
  const name = word(cfg.blocks, 3), mid = Math.round((rows - name.rows) / 2);
  const clock = { first: 5, there: 1.9, stay: 3.2, back: 1.8, rest: 5.1 };
  const t = turn({
    clock, front: cells, side: name.cells.map(([z, y]) => [z, y + mid, `s${Math.min(4, Math.floor(y / 4.3))}`]),
    frontCols: cols, sideCols: name.cols, pitch, size: 6.9, axis: 296, top: 34, sideX: (W - name.cols * pitch) / 2, seed: 11,
  });
  const words = cfg.headline.map((l, i) => text(l, X, 214 + i * 68, { f: 'bold', size: 57, track: -0.035 })).join('');
  const strong = { f: 'monob', size: 23 }, plain = { f: 'mono', size: 21, c: 'soft' }, note = { f: 'mono', size: 20, end: true };
  let x = 48, bar = '';
  for (const [n, l] of cfg.numbers) {
    const a = width(n, strong) + 11;
    bar += text(n, x, 584, strong) + text(l, x + a, 584, plain);
    x += a + width(l, plain) + 34;
  }
  save('header', W, H, `${cfg.name}: ${cfg.headline.join(' ')}`,
    beats(clock) + frontText(text(cfg.name, X, 132, { ...strong, c: 'acc' }) + words + text(cfg.role, X, 408, { size: 24, c: 'soft' }), clock) + t.svg
    + `<path class="bg" d="M2 536h${W - 4}v62a20 20 0 0 1-20 20H22a20 20 0 0 1-20-20z"/><path class="hair" d="M1 536h${W - 2}"/>${bar}`
    + frontText(text('front view', W - 48, 584, { ...note, c: 'faint' }), clock) + sideText(text('same blocks, side view', W - 48, 584, { ...note, c: 'acc' }), clock), blockCss(6.9));
  return t.planes;
}

// ---- 2. links ---------------------------------------------------------------------------------------------------
const GLYPH = {
  globe: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 6h-3a15 15 0 0 0-1.3-3.4A8 8 0 0 1 18.900 8zM12 4c.8 1.200 1.500 2.500 1.900 4h-3.800c.4-1.500 1.100-2.800 1.900-4zM4.300 14a8 8 0 0 1 0-4h3.300a16 16 0 0 0 0 4zm.8 2h3a15 15 0 0 0 1.300 3.400A8 8 0 0 1 5.100 16zm3-8h-3a8 8 0 0 1 4.300-3.400A15 15 0 0 0 8.100 8zM12 20c-.8-1.200-1.500-2.500-1.900-4h3.800c-.4 1.500-1.100 2.800-1.900 4zm2.300-6H9.700a14 14 0 0 1 0-4h4.600a14 14 0 0 1 0 4zm.3 5.400a15 15 0 0 0 1.300-3.400h3a8 8 0 0 1-4.300 3.400zM16.400 14a16 16 0 0 0 0-4h3.300a8 8 0 0 1 0 4z',
  linkedin: 'M4 2h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm1.300 7.500v9.200h3V9.500zM6.800 5a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400zM10 9.500v9.200h3v-4.600c0-1.200.4-2.100 1.600-2.100s1.500 1 1.500 2.200v4.500h3v-5.200c0-2.700-1.400-4.200-3.300-4.200-1.500 0-2.300.8-2.800 1.500V9.500z',
  file: 'M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm7 2v5h5zM8 12.500v1.800h8v-1.800zm0 4v1.800h6v-1.800z',
  mail: 'M4 4h16a2 2 0 0 1 2 2v.6l-10 6.200L2 6.600V6a2 2 0 0 1 2-2zM2 9v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9l-10 6.200z',
};
const logo = (slug) => GLYPH[slug] || icons[`si${slug[0].toUpperCase()}${slug.slice(1)}`].path;
function links() {
  for (const l of cfg.links) {
    const w = 244, t = { f: 'bold', size: 24 }, x = (w - width(l.label, t) - 38) / 2;
    save(`link-${file(l.label)}`, w, 68, l.label,
      `<path class="acc" fill-rule="evenodd" transform="translate(${n1(x)} 21)scale(1.08)" d="${logo(l.icon)}"/>${text(l.label, x + 38, 42.5, t)}`);
  }
}

// ---- 3. about: a git log, with a cursor reading down it ----------------------------------------------------------
function about() {
  const rows = cfg.about, n = rows.length, y0 = 124, gap = 58, H = y0 + gap * (n - 1) + 56, t = { f: 'mono', size: 22 }, small = { f: 'mono', size: 20 };
  // c0 moves the cursor from the first commit to the second, and so on; each step waits for the one before it
  const cursor = (lead) => rows.map((_, i) => `<animateTransform${lead ? ` id="c${i}"` : ''} attributeName="transform" type="translate" begin="${lead ? (i ? `c${i - 1}.end+1.7s` : `2s;c${n - 1}.end+1.7s`) : `c${i}.begin`}" dur=".4s" fill="freeze" calcMode="spline" keySplines=".6 0 .2 1" values="0 ${i * gap};0 ${((i + 1) % n) * gap}"/>`).join('');
  let s = label('about', 'git log --graph')
    + `<g class="mv"><rect class="tile" x="30" y="${y0 - 34}" width="${W - 60}" height="52" rx="10"/>${cursor(true)}</g>`
    + `<path class="line" d="M64 ${y0 - 8}v${gap * (n - 1)}"/>`;
  rows.forEach(([msg, when], i) => {
    const y = y0 + i * gap, hash = createHash('sha1').update(msg).digest('hex').slice(0, 7), head = i ? '' : '(HEAD -> main) ';
    const x = 100 + width(`${hash} `, t) + 8, x2 = x + (head && width(head, { f: 'monob', size: 22 }));
    if (x2 + width(msg, t) > W - 70 - width(when, small)) console.warn(`about line ${i + 1} is too long`);
    s += `<rect class="bg nd" x="54" y="${y - 18}" width="20" height="20" rx="5"/><rect class="g2" x="58.5" y="${y - 13.5}" width="11" height="11" rx="2.5"/>`
      + text(hash, 100, y, { ...t, c: 'faint' }) + (head && text(head.trim(), x, y, { f: 'monob', size: 22, c: 'acc' }))
      + text(msg, x2, y, t) + text(when, W - 52, y, { ...small, c: 'faint', end: true });
  });
  s += `<g class="mv"><rect class="warm" x="56.5" y="${y0 - 15.5}" width="15" height="15" rx="3.5"/>${cursor(false)}</g>`;
  save('about', W, H, `About ${cfg.name}`, s,
    '.line{stroke:var(--g2);stroke-width:3}.nd{stroke:var(--g2);stroke-width:2.5}');
}

// ---- 4. projects: each picture turns to show what is behind it ----------------------------------------------------
const PAL = { s1: '#c3ceff', s2: '#93a7ff', s3: '#6582ff', s4: '#4360ee', g0: '#1f2d6b', w1: '#d79d1f', w2: '#ffd35c' };
const pic = (w, h, body) => pixels(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges">${body}</svg>`, w, h, PAL);
const r = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${PAL[c]}"/>`;
const PICTURES = {
  async lumiq() {                                    // a sheet with one cell picked out, then a tick
    const front = [], bars = [[5, 4, 3, 4], [4, 5, 3, 4], [5, 3, 4, 3], [3, 4, 4, 4], [5, 4, 3, 4]];
    for (let x = 0; x < 26; x++) for (let y = 0; y < 23; y++) {
      const col = x < 5 ? 0 : 1 + Math.floor((x - 6) / 7), cx = x < 5 ? x : (x - 6) % 7, row = Math.floor(y / 4);
      if (y % 4 === 3 || x === 5 || cx === 6) continue;
      const ink = row > 0 && col > 0 && y % 4 === 1 && cx >= 1 && cx <= bars[row - 1][col];
      front.push([x, y, row === 0 ? 's3' : col === 0 ? 's4' : row === 3 && col === 2 ? 'w2' : ink ? 's1' : 'g0']);
    }
    return { front, fc: 26, sc: 34, side: await pic(34, 23, `<path d="M4 12l8 8L31 3" fill="none" stroke="${PAL.w2}" stroke-width="5.5"/>`) };
  },
  async osht() {                                     // a lorry full of grain, then the number of APIs
    const wheel = (x) => `<circle cx="${x}" cy="19.5" r="3" fill="${PAL.s1}"/>${r(x - 1, 18.5, 2, 2, 'g0')}`;
    return { fc: 30, sc: 34, side: word('872', 2).cells.map(([x, y]) => [x, y + 5, `s${Math.min(4, 1 + Math.floor(y / 4))}`]),
      front: await pic(30, 23, `<path d="M1 7l4-3 4 1 4-2 5 2 2 2v1H1z" fill="${PAL.w2}"/>${r(0, 7, 20, 10, 's3')}${[3, 7, 11, 15].map((x) => r(x, 8, 1, 8, 's4')).join('')}${r(21, 6, 6, 11, 's1')}${r(27, 11, 3, 6, 's1')}${r(23, 8, 4, 4, 's4')}${r(0, 17, 30, 1, 's2')}${[5, 13, 25].map(wheel).join('')}`) };
  },
  async stockwaves() {                               // boxes on a shelf, then rupees
    const box = (x, y) => r(x, y, 12, 11, 's3') + r(x, y, 12, 1, 's2') + r(x + 4, y, 4, 11, 's4') + r(x + 5, y, 2, 4, 'w2');
    return { fc: 26, sc: 34, side: word('₹₹₹', 2).cells.map(([x, y]) => [x, y + 5, y < 6 ? 'w2' : 'w1']), front: await pic(26, 23, box(7, 0) + box(0, 12) + box(13, 12)) };
  },
  async clonix() {                                   // a web page, then code
    return { fc: 30, sc: 34,
      front: await pic(30, 23, r(0, 0, 30, 23, 'g0') + r(0, 0, 30, 3, 's3') + r(1, 1, 1, 1, 'w2') + r(3, 1, 1, 1, 's1') + r(5, 1, 1, 1, 's1') + r(3, 6, 11, 2, 's1') + r(3, 9, 8, 1, 's2') + r(3, 11, 9, 1, 's2') + r(3, 14, 6, 3, 'w2') + r(17, 6, 10, 11, 's4') + r(19, 8, 6, 7, 's3') + r(3, 20, 24, 1, 's4')),
      side: await pic(34, 23, `<path d="M12 3H9q-2 0-2 3v3q0 3-4 3 4 0 4 3v3q0 3 2 3h3M22 3h3q2 0 2 3v3q0 3 4 3-4 0-4 3v3q0 3-2 3h-3" fill="none" stroke="${PAL.s2}" stroke-width="3"/>${r(15, 6, 4, 4, 'w2')}${r(15, 14, 4, 4, 'w2')}`) };
  },
};
async function projects() {
  const H = 356, axis = 1034, pitch = 11, tag = { f: 'mono', size: 19 }, title = { f: 'bold', size: 47, track: -0.035 };
  for (const [i, p] of cfg.projects.entries()) {
    const { front, side, fc, sc } = await PICTURES[p.id]();
    // one project turns at a time: they go 2 s apart, and come back 8 s later in the same order
    const clock = { first: 3 + i * 2, there: 1.5, stay: 6.5, back: 1.5, rest: 6.5 };
    const t = turn({ clock, depth: 1500, front, side, frontCols: fc, sideCols: sc, pitch, size: 9.4, axis, top: 34, sideX: axis - (sc * pitch) / 2, seed: 3 + i, layers: 1 });
    let x = 48, tags = '';
    for (const g of p.tags) {
      const w = width(g, tag) + 28;
      tags += `<rect class="tile" x="${n1(x)}" y="294" width="${n1(w)}" height="36" rx="8"/>${text(g, x + 14, 318, { ...tag, c: 'soft' })}`;
      x += w + 10;
    }
    const under = { f: 'mono', size: 20, mid: true };
    save(p.id, W, H, `${p.title}: ${p.text.join(' ')}`,
      beats(clock) + text(p.kicker, 48, 56, { f: 'mono', size: 20, c: 'acc' }) + text(p.title, 46, 112, title)
      + `<path class="acc" transform="translate(${n1(46 + width(p.title, title) + 18)} 84)" d="M4 0h20v20h-5V8.500L3.500 24 0 20.500 15.500 5H4z"/>`
      + p.text.map((l, k) => text(l, 48, 156 + k * 33, { size: 24.5, c: 'soft' })).join('') + text(p.facts, 48, 268, { f: 'monob', size: 20 }) + tags + t.svg
      + frontText(text(p.front, axis, 327, { ...under, c: 'soft' }), clock) + sideText(text(p.side, axis, 327, { ...under, c: 'acc' }), clock), blockCss(9.4));
  }
}

// ---- 5. stack: keys that get pressed in a wave -------------------------------------------------------------------
function stack() {
  const cols = 8, gap = 14, w = (W - 96 - gap * (cols - 1)) / cols, h = 124, y0 = 92, H = y0 + Math.ceil(cfg.stack.length / cols) * (h + 22) + 26;
  const press = (wait) => `<animateTransform attributeName="transform" type="translate" begin="t.begin+${+wait.toFixed(2)}s" dur=".55s" keyTimes="0;.35;.5;1" values="0 0;0 8;0 8;0 0"/>`;
  const slug = (n) => ({ 'Next.js': 'nextdotjs', 'Node.js': 'nodedotjs' })[n] || n.toLowerCase();
  let s = `<animate id="t" attributeName="x" begin="1.5s;t.end+6s" dur="2s"/>${label('stack', 'what I reach for')}`;
  cfg.stack.forEach((n, i) => {
    const c = i % cols, row = Math.floor(i / cols), x = n1(48 + c * (w + gap)), y = y0 + row * (h + 22);
    s += `<rect class="edge" x="${x}" y="${y + 9}" width="${n1(w)}" height="${h}" rx="13"/><g transform="translate(${x} ${y})"><g class="mv">${press((c + row * 2) * 0.11)}`
      + `<rect class="tile rim" width="${n1(w)}" height="${h}" rx="13"/><path class="ink" transform="translate(${n1(w / 2 - 22)} 24)scale(1.83)" d="${logo(slug(n))}"/>${text(n, w / 2, 102, { f: 'mono', size: 18.5, c: 'soft', mid: true })}</g></g>`;
  });
  save('stack', W, H, `Stack: ${cfg.stack.join(', ')}`, s,
    '.rim{stroke:var(--line);stroke-width:2}');
}

// ---- 6. numbers: towers on a log scale, and 100 squares of code ---------------------------------------------------
function numbers() {
  const H = 440, base = 372, p = 18, sq = 15, full = 12;
  const stats = [['commits', gh.commits], ['PRs', gh.pullRequests], ['issues', gh.issues], ['stars', gh.stars], ['repos', gh.repos]];
  const max = Math.log10(1 + Math.max(...stats.map((x) => x[1])));
  // a lit row that climbs a tower (or walks down the languages) one square at a time, only while its beat lasts
  const scan = (wait, n, step, alpha, d) => `<path class="ink mz" opacity="0" d="${d}"><set attributeName="opacity" to="${alpha}" begin="t.begin+${wait}s" dur="${n1(n * 0.1)}s"/><animateTransform attributeName="transform" type="translate" calcMode="discrete" begin="t.begin+${wait}s" dur="${n1(n * 0.1)}s" values="${Array.from({ length: n }, (_, k) => `0 ${n1(k * step)}`).join(';')}"/></path>`;
  let s = `<animate id="t" attributeName="x" begin="1s;t.end+5s" dur="4s"/>${label('numbers', 'public work, log scale')}`, lit = '';
  stats.forEach(([l, v], i) => {
    const x = 48 + i * 126, n = Math.max(1, Math.round((Math.log10(1 + v) / max) * full));
    const blocks = Array.from({ length: n * 5 }, (_, k) => [k % 5, Math.floor(k / 5)]);
    for (const [c, list] of group(blocks, (q) => Math.min(3, Math.floor((q[1] / full) * 4)))) s += `<path class="g${c}" d="${squares(list.map(([a, b]) => [x + a * p, base - sq - b * p, sq, sq]), 2.5)}"/>`;
    lit += scan(+(i * 0.35).toFixed(2), n, -p, 0.5, squares(Array.from({ length: 5 }, (_, a) => [x + a * p, base - sq, sq, sq]), 2.5));
    s += text(num(v), x, base - n * p - 12, { f: 'bold', size: 29, track: -0.02 }) + text(l, x, base + 32, { f: 'mono', size: 16.5, c: 'soft' });
  });
  const total = Object.values(gh.languages).reduce((a, b) => a + b, 0);
  const list = Object.entries(gh.languages).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, (100 * v) / total]);
  const top = list.slice(0, 5), share = [...top, ['other', 100 - top.reduce((a, b) => a + b[1], 0)]].filter((q) => q[1] > 0.005), shades = ['g3', 'g2', 'g1', 'w2', 'g0', 'e'];
  const count = share.map((q) => Math.floor(q[1]));                       // largest remainders, so the squares add up to 100
  share.map((q, i) => [q[1] % 1, i]).sort((a, b) => b[0] - a[0]).slice(0, 100 - count.reduce((a, b) => a + b, 0)).forEach(([, i]) => count[i]++);
  const gx = 706, gy = 96, q = 27.6, qs = 23.6;
  let k = 0;
  s += label('languages', '1 square = 1%', gx);
  share.forEach(([n, v], i) => {
    const cells = Array.from({ length: count[i] }, () => [gx + (k % 10) * q, gy + Math.floor(k++ / 10) * q, qs, qs]), y = gy + 24 + i * 47;
    if (cells.length) s += `<path class="${shades[i]}" d="${squares(cells, 4)}"/>`;
    s += `<rect class="${shades[i]}" x="${gx + 310}" y="${y - 16}" width="17" height="17" rx="4"/>${text(n, gx + 340, y, { size: 22.5 })}${text(`${v < 10 ? v.toFixed(1) : Math.round(v)}%`, W - 48, y, { f: 'mono', size: 20, c: 'soft', end: true })}`;
  });
  if (!real) s += text('Sample data', W - 48, 62, { f: 'mono', size: 20, c: 'warm', end: true });
  lit += scan(2.4, 10, q, 0.35, squares(Array.from({ length: 10 }, (_, a) => [gx + a * q, gy, qs, qs]), 4));
  save('numbers', W, H, 'My public GitHub numbers and languages', s + lit);
}

// ---- 7. year: the contribution graph everybody knows, standing up into a city --------------------------------------
function year() {
  const H = 500, p = 22, sq = 18.6, X = 57, base = 428, top = Math.max(...gh.days.map((d) => d[1])), first = new Date(`${gh.days[0][0]}T00:00:00Z`).getUTCDay();
  const cells = gh.days.map(([d, n], i) => {
    const t = Math.sqrt(n / top), streak = d >= gh.longest.from && d <= gh.longest.to;
    return { x: X + Math.floor((i + first) / 7) * p, r: (i + first) % 7, h: n ? Math.round(1 + t * 7) * 19.5 : 0, c: !n ? 'e' : streak ? `w${Math.min(2, Math.floor(t * 4))}` : `g${Math.min(3, Math.floor(t * 4.6))}` };
  });
  // Each weekday is a row: its walls (front faces) share one transform, and so do its roofs of the same height. Back rows first.
  // Each weekday is a row: its walls share one transform, and so do its roofs of the same height. Back rows are drawn first.
  // a goes from 0, looking straight down at the graph, to the tilt at which it is a city leaning a little to the right.
  const clock = { first: 3.5, there: 1.8, stay: 6, back: 1.6, rest: 3.6 }, tilt = (58 * Math.PI) / 180, LEAN = 0.42, pivot = -3.5 * p;
  const cos = (e) => Math.cos(tilt * e), sin = (e) => Math.sin(tilt * e), f3 = (v) => +v.toFixed(3), slide = (d) => (e) => (pivot - d) * LEAN * sin(e);
  const wall = (d) => swing([['translate', (e) => `${n1(slide(d)(e))} ${n1(d * cos(e))}`], ['scale', (e) => `1 ${f3(sin(e))}`]], clock);
  const roof = (d, h) => swing([['translate', (e) => `${n1(slide(d)(e))} ${n1(d * (cos(e) - 1) - h * sin(e))}`], ['skewX', (e) => n1((-Math.atan2(LEAN * sin(e), cos(e)) * 180) / Math.PI)], ['scale', (e) => `1 ${f3(cos(e))}`]], clock);
  const side = [LEAN * sin(1) * sq, (sq * cos(1)) / sin(1)].map(n1);
  const right = (l) => l.map((b) => `M${n1(b.x + sq)} 0l${side[0]}-${side[1]}v-${b.h}l-${side[0]} ${side[1]}z`).join('');
  let s = '';
  for (let row = 0; row < 7; row++) {
    const mine = cells.filter((c) => c.r === row), d = (row - 7) * p;
    const walls = [...group(mine.filter((c) => c.h), (c) => c.c)].map(([c, l]) => `<path class="${c[0]}s${c[1]}" d="${right(l)}"/><g class="${c[0]}d${c[1]}">${l.map((b) => `<rect x="${n1(b.x)}" y="-${b.h}" width="${sq}" height="${b.h}"/>`).join('')}</g>`).join('');
    s += `<g class="mz" transform="scale(1 0)">${wall(d + sq)}${walls}</g>`;
    for (const [h, l] of [...group(mine, (c) => c.h)].sort((a, b) => a[0] - b[0])) {
      s += `<g transform="translate(0 ${d})"><g class="mv">${roof(d, h)}${[...group(l, (c) => c.c)].map(([c, m]) => blocks(c, m.map((b) => [b.x, 0]))).join('')}</g></g>`;
    }
  }
  const months = gh.days.map(([d], i) => (d.endsWith('-01') ? text(date(d, { month: 'short' }), X + Math.floor((i + first) / 7) * p, 466, { f: 'mono', size: 18, c: 'faint' }) : '')).join('');
  const big = { f: 'bold', size: 40, track: -0.03 }, small = { f: 'mono', size: 18 };
  let x = 48, head = '';
  for (const [n, l, c] of [[num(gh.total), 'contributions', 'ink'], [`${gh.longest.days} days`, `longest streak, ${day(gh.longest.from)} to ${day(gh.longest.to)}`, 'warm'], [String(gh.busiest.count), `busiest day, ${day(gh.busiest.date)}`, 'ink']]) {
    head += text(n, x, 122, { ...big, c }) + text(l, x, 152, { ...small, c: 'soft' });
    x += Math.max(width(n, big), width(l, small)) + 60;
  }
  save('year', W, H, `${num(gh.total)} contributions in a year`, beats(clock) + label('year', real ? 'the graph you know, standing up' : 'sample data') + head
    + `<g transform="translate(0 ${base})">${s}</g><g class="mv">${swing([['translate', (e) => `${n1(pivot * LEAN * sin(e))} 0`]], clock)}${months}</g>`, blockCss(sq));
}

// ---- 8. footer --------------------------------------------------------------------------------------------------
function footer() {
  const n = 46, p = 25.76, y = 78, end = n1((n - 1) * p);
  const bar = [...group(Array.from({ length: n }, (_, i) => i), (i) => Math.min(3, Math.floor((i / n) * 4)))].map(([c, l]) => `<path class="g${c}" d="${squares(l.map((i) => [48 + i * p, y, 22, 22]), 4)}"/>`).join('');
  save('footer', W, 130, 'git push origin main: everything up-to-date',
    text('$', 48, 52, { f: 'monob', size: 22, c: 'acc' }) + text('git push origin main', 76, 52, { f: 'mono', size: 22 }) + text('Everything up-to-date', W - 48, 52, { f: 'mono', size: 22, c: 'soft', end: true })
    + `${bar}<g transform="translate(${end})"><rect class="warm mv" x="48" y="${y}" width="22" height="22" rx="4"><animateTransform id="t" attributeName="transform" type="translate" calcMode="discrete" begin="2s;t.end+5s" dur="2.8s" values="${Array.from({ length: n }, (_, i) => n1((i - n + 1) * p)).join(';')}"/></rect></g>`);
}

function sample() {
  const rnd = random(1), days = Array.from({ length: 365 }, (_, i) => [new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), rnd() < 0.3 ? 0 : Math.ceil(rnd() ** 2 * 30)]);
  return { commits: 100, pullRequests: 20, issues: 10, stars: 10, repos: 10, total: days.reduce((a, d) => a + d[1], 0), longest: { days: 12, from: '2026-05-01', to: '2026-05-12' }, busiest: { date: '2026-06-01', count: 30 }, languages: { JavaScript: 50, Python: 50 }, days };
}

// ---- README -----------------------------------------------------------------------------------------------------
// width and height are set on every image: GitHub keeps max-width at 100% and holds the space, so the page never jumps.
const img = (name, alt, w = 846) => { const [a, b] = sizes[name]; return `<img src="profile/cards/${name}.svg" width="${w}" height="${Math.round((w * b) / a)}" alt="${esc(alt)}">`; };
const link = (url, s) => `<a href="${url}">${s}</a>`;
function readme() {
  const open = cfg.projects.filter((p) => p.code), shut = cfg.projects.filter((p) => !p.code), mail = cfg.links.at(-1).url;
  const out = [
    link(cfg.site, img('header', `${cfg.name}: ${cfg.headline.join(' ')} ${cfg.role}. ${cfg.numbers.map((n) => n.join(' ')).join(', ')}. A portrait made of blocks that turns to spell ${cfg.blocks}.`)),
    `<p align="center">\n${cfg.links.map((l) => `  ${link(l.url, img(`link-${file(l.label)}`, l.label, 160))}`).join('\n')}\n</p>`,
    cfg.intro,
    img('about', `About: ${cfg.about.map((a) => `${a[0]} (${a[1]})`).join('; ')}`),
    ...cfg.projects.map((p) => link(p.url, img(p.id, `${p.title}: ${p.text.join(' ')} ${p.facts}. ${p.tags.join(', ')}.`))),
    `<sub>Code: ${open.map((p) => `[${p.title}](${p.code})`).join(' · ')}. ${shut.map((p) => p.title).join(' and ')} are private; their case studies are on [my site](${cfg.site}work/).</sub>`,
    img('stack', `Stack: ${cfg.stack.join(', ')}`),
    img('numbers', `Public GitHub work: ${gh.commits} commits this year, ${gh.pullRequests} pull requests, ${gh.issues} issues, ${gh.stars} stars, ${gh.repos} repos`),
    link('https://saksham653.github.io/year/', img('year', `${num(gh.total)} contributions in the last year, longest streak ${gh.longest.days} days`)),
    `### Notes from production\n\n${cfg.writing.map(([t, u, d]) => `- [**${t}**](${u}): ${d}`).join('\n')}`,
    img('footer', 'git push origin main: everything up-to-date'),
    `<p align="center"><sub>${cfg.closing} · <a href="${mail}">${mail.replace('mailto:', '')}</a></sub></p>`,
  ];
  writeFileSync(here('../README.md'), `${out.join('\n\n')}\n`);
}

const planes = await header();
links(); about(); await projects(); stack(); numbers(); year(); footer(); readme();
console.log(`the header turns ${planes} flat layers; ${real ? `GitHub numbers from ${gh.updated}` : 'sample data'}`);

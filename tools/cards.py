# The profile's header and project cards: one SVG each, with Geist and the LUMIQ screens embedded so GitHub shows
# them exactly, light by default and dark under prefers-color-scheme. The year tracker is scripts/year.mjs.
#   python tools/cards.py <path to the portfolio repo> .
# Needs Playwright (Chromium) and Pillow. The portfolio repo supplies app/fonts/geist*.woff2 and public/img/lumiq/.
import sys, base64, pathlib, io, json
from playwright.sync_api import sync_playwright
from PIL import Image

PORT = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(sys.argv[2]) / 'assets'; OUT.mkdir(exist_ok=True)
b64 = lambda b: base64.b64encode(b).decode()
GEIST = b64((PORT / 'app/fonts/geist-latin.woff2').read_bytes())
MONO = b64((PORT / 'app/fonts/geist-mono-latin.woff2').read_bytes())
MARK = b64((PORT / 'public/img/lumiq/mark.svg').read_bytes())

def webp(path, width):
    im = Image.open(path).convert('RGB'); h = round(im.height * width / im.width)
    buf = io.BytesIO(); im.resize((width, h), Image.LANCZOS).save(buf, 'WEBP', quality=82)
    return 'data:image/webp;base64,' + b64(buf.getvalue())

SHOTS = {k: webp(PORT / f'public/img/lumiq/{k}.webp', 400) for k in ['answer', 'review']}

T = {
    'dark': dict(bg='#0b0b0c', line='#242427', ink='#ededea', soft='#9a9aa0', faint='#5d5d63', chip='#161618', accent='#7389ff', grid='#1d1d20', dot='#d8d8d4'),
    'light': dict(bg='#f6f6f4', line='#e2e2de', ink='#111113', soft='#5f5f66', faint='#9a9aa0', chip='#ececE8', accent='#2b50ff', grid='#e3e3de', dot='#2a2a2e'),
}

KEYS = ['bg', 'line', 'ink', 'soft', 'faint', 'chip', 'accent', 'grid', 'dot']
TOK = {k: f'var(--{k})' for k in KEYS}

def palette_css():
    v = lambda t: ';'.join(f'--{k}:{t[k]}' for k in KEYS)
    return f"svg {{ {v(T['light'])} }}\n@media (prefers-color-scheme: dark) {{ svg {{ {v(T['dark'])} }} }}\n"

def themeify(svg):
    import re
    def fix(m):
        tag, attrs, close = m.group(1), m.group(2), m.group(3)
        moved = []
        def take(mm):
            moved.append(f'{mm.group(1)}:{mm.group(2)}'); return ''
        attrs = re.sub(r'\s(fill|stroke)="(var\(--[a-z]+\))"', take, attrs)
        if not moved: return m.group(0)
        attrs = attrs.replace(' style="', ' style="' + ';'.join(moved) + ';', 1) if ' style="' in attrs else attrs + f' style="{";".join(moved)}"'
        return f'<{tag}{attrs}{close}>'
    return re.sub(r'<([a-zA-Z][\w:-]*)((?:\s[^<>]*?)?)(\s*/?)>', fix, svg)

def head(w, h, t, title, desc, extra_css=''):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-labelledby="t d">
<title id="t">{title}</title><desc id="d">{desc}</desc>
<defs><style>
{palette_css()}@font-face {{ font-family: G; src: url(data:font/woff2;base64,{GEIST}) format('woff2'); font-weight: 100 900; }}
@font-face {{ font-family: M; src: url(data:font/woff2;base64,{MONO}) format('woff2'); font-weight: 100 900; }}
text {{ font-family: G, -apple-system, 'Segoe UI', sans-serif; fill: {t['ink']}; }}
.k {{ font-family: M, ui-monospace, monospace; font-size: 13px; font-weight: 500; letter-spacing: .16em; fill: {t['soft']}; }}
.m {{ font-family: M, ui-monospace, monospace; font-size: 15px; fill: {t['soft']}; }}
.m .n {{ fill: {t['ink']}; font-weight: 500; }}
.s {{ font-size: 19px; fill: {t['soft']}; }}
.a {{ fill: {t['accent']}; }}
.chip text {{ font-family: M, ui-monospace, monospace; font-size: 13.5px; fill: {t['soft']}; }}
.go {{ font-family: M, ui-monospace, monospace; font-size: 14.5px; fill: {t['accent']}; font-weight: 500; }}
{extra_css}
</style>'''

def frame(w, h, t):
    return f'<rect x=".5" y=".5" width="{w - 1}" height="{h - 1}" rx="18" fill="{t["bg"]}" stroke="{t["line"]}"/>'

def chips(x, y, labels, t, size=13.5):
    out, cx = [], x
    for l in labels:
        w = len(l) * size * 0.61 + 22
        out.append(f'<g class="chip"><rect x="{cx:.1f}" y="{y - 21}" width="{w:.1f}" height="30" rx="15" fill="{t["chip"]}" stroke="{t["line"]}"/><text x="{cx + 11:.1f}" y="{y - 1}">{l}</text></g>')
        cx += w + 8
    return ''.join(out)

def lines(x, y, rows, cls='s', gap=28):
    return ''.join(f'<text class="{cls}" x="{x}" y="{y + i * gap}">{r}</text>' for i, r in enumerate(rows))

# ---- the 872 in dots, sampled from the real font ----
def dot_matrix(page):
    return page.evaluate('''async (geist) => {
      const f = new FontFace('G', `url(data:font/woff2;base64,${geist})`, { weight: '100 900' }); await f.load(); document.fonts.add(f);
      const W = 470, H = 330, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
      x.font = '800 232px G'; x.letterSpacing = '10px'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('872', W / 2, H / 2 + 8);
      const d = x.getImageData(0, 0, W, H).data, S = 9, out = [];
      for (let gy = S / 2; gy < H; gy += S) for (let gx = S / 2; gx < W; gx += S) {
        let a = 0; for (let yy = -4; yy <= 4; yy++) for (let xx = -4; xx <= 4; xx++) a += d[((Math.round(gy + yy)) * W + Math.round(gx + xx)) * 4 + 3] || 0;
        out.push([gx, gy, a / (81 * 255)]);
      }
      return out;
    }''', GEIST)

ROLES = ['backend engineer', 'AI engineer', 'Android app builder', 'co-founder, Sqaron Technologies']
STATS = [(872, '872', ' APIs in production'), (8951, '8,951', ' tests'), (158, '158', ' tables'), (None, '0 s', ' downtime')]

def measure(page):
    items = [['400 19px G', 'Saksham Srivastava · ']] + [['500 15px M', s] for _, s, _ in STATS] + [['400 15px M', l] for _, _, l in STATS]
    return page.evaluate('''async ([geist, mono, items]) => {
      for (const [n, d] of [['G', geist], ['M', mono]]) { const f = new FontFace(n, 'url(data:font/woff2;base64,' + d + ')', { weight: '100 900' }); await f.load(); document.fonts.add(f); }
      const x = document.createElement('canvas').getContext('2d');
      return items.map(([font, s]) => { x.font = font; return x.measureText(s).width; });
    }''', [GEIST, MONO, items])

def count_frames(x, y, value, shown, start, cls):
    steps, gap = 8, 0.085
    out = []
    for k in range(steps):
        v = round(value * (1 - (1 - k / steps) ** 3))
        out.append(f'<text class="{cls} fr" x="{x:.1f}" y="{y}" style="animation-delay:{start + k * gap:.3f}s">{v:,}</text>')
    out.append(f'<text class="{cls} fin" x="{x:.1f}" y="{y}" style="animation-duration:{start + steps * gap:.3f}s">{shown}</text>')
    return ''.join(out)

def header(t, dots, widths):
    import random, math
    rnd = random.Random(872)
    cycle = 2.8 * len(ROLES)
    share = 100 / len(ROLES)
    css = (
        '.d { animation: fly 1.35s cubic-bezier(.16,.84,.24,1) both; }\n'
        '@keyframes fly { from { opacity: 0; transform: translate(var(--x), var(--y)) scale(.3); } to { opacity: 1; transform: none; } }\n'
        '.g { animation: fade 1.2s .1s both; }\n'
        '@keyframes fade { from { opacity: 0; } to { opacity: 1; } }\n'
        '.up { animation: up .85s cubic-bezier(.2,.8,.2,1) both; }\n'
        '@keyframes up { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }\n'
        f'.role {{ opacity: 0; animation: role {cycle:.1f}s linear infinite both; }}\n'
        '.role.first { opacity: 1; }\n'
        f'@keyframes role {{ 0% {{ opacity: 0; transform: translateY(12px); }} 3% {{ opacity: 1; transform: none; }} {share - 3:.1f}% {{ opacity: 1; transform: none; }} {share:.1f}% {{ opacity: 0; transform: translateY(-12px); }} 100% {{ opacity: 0; transform: translateY(-12px); }} }}\n'
        '.fr { opacity: 0; animation: frame .085s linear; }\n'
        '@keyframes frame { from, to { opacity: 1; } }\n'
        '.fin { animation-name: wait; animation-timing-function: step-end; }\n'
        '@keyframes wait { from, to { opacity: 0; } }\n'
        '.pulse { animation: beat 2.2s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }\n'
        '@keyframes beat { 0%,100% { opacity: .35; transform: scale(1); } 50% { opacity: 0; transform: scale(2.4); } }\n'
        '@media (prefers-reduced-motion: reduce) { .d, .g, .up, .fr, .fin, .pulse, .role { animation: none; } .role:not(.first) { display: none; } }'
    )
    ox, oy = 46, 36
    grid, fill = [], []
    for x, y, a in dots:
        if a < 0.06:
            grid.append(f'<circle cx="{ox + x:.0f}" cy="{oy + y:.0f}" r="1.1"/>')
        else:
            ang = rnd.uniform(0, 6.283); dist = rnd.uniform(70, 300)
            dx, dy = math.cos(ang) * dist, math.sin(ang) * dist
            delay = 0.1 + x / 470 * 0.55 + rnd.uniform(0, 0.25)
            fill.append(f'<circle class="d" style="--x:{dx:.0f}px;--y:{dy:.0f}px;animation-delay:{delay:.2f}s" cx="{ox + x:.0f}" cy="{oy + y:.0f}" r="{0.9 + 3.3 * min(1, a):.2f}"/>')
    W, H, X = 1200, 400, 560
    pre = widths[0]
    roles = ''.join(
        f'<text class="role{" first" if i == 0 else ""}" x="{X + pre:.1f}" y="254" '
        f'style="font-size:19px;font-weight:560;fill:{t["accent"]};animation-delay:{1.3 + i * 2.8:.1f}s">{r}</text>'
        for i, r in enumerate(ROLES))
    num_w = widths[1:1 + len(STATS)]; lab_w = widths[1 + len(STATS):]
    stats, sx = [], X
    for i, (val, shown, label) in enumerate(STATS):
        start = 1.1 + i * 0.12
        if val:
            stats.append(count_frames(sx, 300, val, shown, start, 'm n'))
        else:
            stats.append(f'<text class="m n up" x="{sx:.1f}" y="300" style="animation-delay:{start:.2f}s">{shown}</text>')
        stats.append(f'<text class="m up" x="{sx + num_w[i]:.1f}" y="300" style="animation-delay:{start:.2f}s" xml:space="preserve">{label}</text>')
        sx += num_w[i] + lab_w[i] + 20
    desc = ('Backend engineer, AI engineer, Android app builder and co-founder of Sqaron Technologies, from Lucknow, India. '
            '872 APIs in production, 8,951 tests, 158 tables, zero downtime. Now shipping LUMIQ 2.0 for Android.')
    return head(W, H, t, 'Saksham Srivastava — I build the part nobody sees, and everybody depends on.', desc, css) + f'''
<linearGradient id="sweep" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="260" y2="140" gradientTransform="translate(-420 -120)">
  <stop offset="0" stop-color="#000"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#000"/>
  <animateTransform attributeName="gradientTransform" type="translate" values="-420 -120; 620 220" dur="6s" begin="2.2s" repeatCount="indefinite"/>
</linearGradient>
<mask id="band" maskUnits="userSpaceOnUse" x="0" y="0" width="{W}" height="{H}"><rect width="{W}" height="{H}" fill="url(#sweep)"/></mask>
<clipPath id="card"><rect width="{W}" height="{H}" rx="18"/></clipPath>
</defs>
{frame(W, H, t)}
<g clip-path="url(#card)">
  <g class="g" fill="{t['grid']}">{''.join(grid)}</g>
  <g fill="{t['dot']}"><g id="dots">{''.join(fill)}</g></g>
  <use href="#dots" xlink:href="#dots" fill="{t['accent']}" mask="url(#band)"/>
</g>
<text class="k up" x="{X}" y="96" style="animation-delay:.15s">BACKEND · AI · FULL-STACK — LUCKNOW, INDIA</text>
<text class="up" x="{X}" y="158" style="font-size:43px;font-weight:640;letter-spacing:-.035em;animation-delay:.3s">I build the part nobody <tspan class="a">sees,</tspan></text>
<text class="up" x="{X}" y="210" style="font-size:43px;font-weight:640;letter-spacing:-.035em;animation-delay:.45s">and everybody depends on.</text>
<text class="s up" x="{X}" y="254" style="animation-delay:.7s" xml:space="preserve">Saksham Srivastava · </text>
{roles}
{''.join(stats)}
<g class="up" style="animation-delay:1.9s"><g transform="translate({X} 326)">
  <rect width="338" height="36" rx="18" fill="{t['chip']}" stroke="{t['line']}"/>
  <circle class="pulse" cx="20" cy="18" r="5" fill="{t['accent']}"/><circle cx="20" cy="18" r="4.5" fill="{t['accent']}"/>
  <text class="k" x="36" y="22.5" style="font-size:12px">NOW SHIPPING</text>
  <text x="162" y="23" style="font-size:15px;font-weight:560">LUMIQ 2.0 for Android</text>
</g></g>
</svg>
'''

def phone(x, y, w, rot, shot, t, cid):
    h = w * 1257 / 600; b = 8
    return f'''<g transform="translate({x} {y}) rotate({rot} {w / 2} {h / 2})">
<rect width="{w}" height="{h}" rx="30" fill="#121212"/>
<clipPath id="{cid}"><rect x="{b}" y="{b}" width="{w - 2 * b}" height="{h - 2 * b}" rx="23"/></clipPath>
<image href="{shot}" xlink:href="{shot}" x="{b}" y="{b}" width="{w - 2 * b}" height="{h - 2 * b}" preserveAspectRatio="xMidYMin slice" clip-path="url(#{cid})"/></g>'''

def lumiq(t):
    W, H = 1200, 470
    return head(W, H, t, 'LUMIQ — your sheet, answered', 'Hero project: an Android app, built solo, that answers questions about a CSV or Excel file, with every number worked out and checked on the phone. 390 tests.') + f'''
<clipPath id="card"><rect width="{W}" height="{H}" rx="18"/></clipPath></defs>
{frame(W, H, t)}
<text class="k" x="48" y="66">01 · HERO PROJECT · ANDROID APP · BUILT SOLO</text>
<image href="data:image/svg+xml;base64,{MARK}" x="48" y="94" width="46" height="46"/>
<text x="108" y="135" style="font-size:58px;font-weight:660;letter-spacing:-.05em">LUMIQ</text>
<text x="48" y="190" style="font-size:31px;font-weight:560;letter-spacing:-.025em">Your sheet, <tspan class="a">answered.</tspan></text>
{lines(48, 236, ['Open a CSV or Excel file on your phone and ask it anything,', 'in English or Hindi. Every number is worked out on the phone', 'from all the rows and checked before you see it. The rows', 'never leave the device.'])}
<text class="m" x="48" y="372"><tspan class="n">390</tspan> tests · <tspan class="n">66 MB</tspan> APK · <tspan class="n">0</tspan> rows uploaded · <tspan class="n">2</tspan> languages</text>
{chips(48, 418, ['Expo', 'React Native', 'TypeScript', 'Groq'], t)}
<text class="go" x="500" y="418">lumiq-android.vercel.app →</text>
<g clip-path="url(#card)">
{phone(770, 54, 186, -7, SHOTS['review'], t, 'p1')}
{phone(948, 26, 206, 4, SHOTS['answer'], t, 'p2')}
</g>
</svg>
'''

def small(t, n, kicker, title, tagline, body_svg, chip_list, go, desc):
    W, H = 600, 420
    return head(W, H, t, f'{title} — {tagline[0]}', desc) + f'''</defs>
{frame(W, H, t)}
<text class="k" x="36" y="56">{n} · {kicker}</text>
<text x="36" y="108" style="font-size:40px;font-weight:660;letter-spacing:-.045em">{title}</text>
{lines(36, 142, tagline, 's', 26)}
{body_svg}
{chips(36, 334, chip_list, t, 13)}
<text class="go" x="36" y="388">{go}</text>
</svg>
'''

def stockwaves(t):
    body = f'''<text x="36" y="230" style="font-size:44px;font-weight:640;letter-spacing:-.04em" class="a">₹11,60,800</text>
<text class="m" x="36" y="258" style="font-size:13.5px">stuck in stock unsold for 60+ days: the first</text>
<text class="m" x="36" y="278" style="font-size:13.5px">number a shop owner sees in the demo shop</text>'''
    return small(t, '02', 'WEB APP + API · BUILT SOLO', 'StockWaves', ['Inventory for Indian shops, counted in rupees.'], body,
                 ['FastAPI', 'PostgreSQL', 'React', 'WhatsApp'], 'stockwaves.netlify.app →',
                 'StockWaves: inventory for Indian shops, counted in rupees, with a WhatsApp morning brief and bills read from a photo.')

def osht(t):
    cells = [('872', 'API endpoints'), ('8,951', 'automated tests'), ('158', 'PostgreSQL tables'), ('6.8×', 'faster bill printing')]
    body = ''.join(f'<text x="{36 + (i % 2) * 270}" y="{196 + (i // 2) * 64}" style="font-size:30px;font-weight:640;letter-spacing:-.035em">{n}</text>'
                   f'<text class="m" x="{36 + (i % 2) * 270}" y="{218 + (i // 2) * 64}" style="font-size:13.5px">{l}</text>' for i, (n, l) in enumerate(cells))
    return small(t, '03', 'PRODUCTION BACKEND · PRIVATE', 'OSHT – Agro Trading', ['The backend a grain-trading business runs on.'], body,
                 ['Python', 'FastAPI', 'PostgreSQL', 'OCR'], 'case study →',
                 'OSHT – Agro Trading: the production backend of a grain-trading business. 872 API endpoints, 8,951 tests, 158 tables.')

def clonix(t):
    steps = ['Scan', 'Tokens', 'Components', 'Pack']
    out, x = [], 36
    for i, s in enumerate(steps):
        w = len(s) * 9.2 + 26
        out.append(f'<rect x="{x:.1f}" y="200" width="{w:.1f}" height="40" rx="10" fill="{t["chip"]}" stroke="{t["line"]}"/>'
                   f'<text x="{x + 13:.1f}" y="226" style="font-size:16px;font-weight:540">{s}</text>')
        x += w
        if i < len(steps) - 1:
            out.append(f'<text class="a" x="{x + 7:.1f}" y="226" style="font-size:16px">→</text>'); x += 28
    body = ''.join(out) + '<text class="m" x="36" y="278" style="font-size:13.5px">packs for Cursor, Claude Code and Windsurf</text>'
    return small(t, '04', 'CO-FOUNDER · THE WHOLE BACKEND', 'Clonix', ['Any website, as design tokens and component', 'packs for AI editors.'], body,
                 ['Backend', 'APIs', 'Chrome extension'], 'clonix-tau.vercel.app →',
                 'Clonix: a SaaS and Chrome extension that scans any website into design tokens and component packs for AI editors. Co-founder; built the whole backend.')

def principles(t):
    W, H = 600, 420
    items = [('Numbers from code, words from AI.', 'The model words the answer; code works out every figure.'),
             ('Refuse, don’t repair.', 'Wrong data is turned away at the door, not fixed later.'),
             ('Releases that prove themselves.', 'Thousands of tests, then traffic only after a health check.')]
    rows = ''.join(f'<text class="k a" x="36" y="{112 + i * 80}">0{i + 1}</text>'
                   f'<text x="72" y="{113 + i * 80}" style="font-size:22px;font-weight:600;letter-spacing:-.02em">{a}</text>'
                   f'<text class="m" x="72" y="{138 + i * 80}" style="font-size:13.5px">{b}</text>' for i, (a, b) in enumerate(items))
    return head(W, H, t, 'How I build', 'Three rules from production: numbers from code, words from AI; refuse, don’t repair; releases that prove themselves.') + f'''</defs>
{frame(W, H, t)}
<text class="k" x="36" y="56">HOW I BUILD</text>
{rows}
<text class="go" x="36" y="388">four articles from production →</text>
</svg>
'''

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); pg.set_content('<!doctype html><body></body>')
    dots = dot_matrix(pg); widths = measure(pg); b.close()
print('dots', len(dots), 'filled', sum(1 for d in dots if d[2] >= 0.06))
for name, t in [('', TOK)]:
    for part, fn in [('header', lambda t: header(t, dots, widths)), ('lumiq', lumiq), ('stockwaves', stockwaves), ('osht', osht), ('clonix', clonix), ('principles', principles)]:
        f = OUT / f'{part}.svg'; f.write_text(themeify(fn(t)), encoding='utf-8'); print(f.name, f.stat().st_size // 1024, 'KB')

// Writes preview.html: the README as GitHub lays it out, with every card inside the file.   node preview.mjs [out.html]
import { readFileSync, writeFileSync } from 'node:fs';
const here = (p) => new URL(p, import.meta.url);
const inline = (s) => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2">$1</a>');
const html = readFileSync(here('../README.md'), 'utf8').split('\n\n').map((b) => (b.startsWith('### ') ? `<h3>${b.slice(4)}</h3>` : b.startsWith('- ') ? `<ul>${b.trim().split('\n').map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>` : b.startsWith('<p') ? b : `<p>${inline(b)}</p>`)).join('\n')
  .replace(/src="(profile\/cards\/[^"]+)"/g, (_, f) => `src="data:image/svg+xml;base64,${readFileSync(here(`../${f}`)).toString('base64')}"`);
writeFileSync(process.argv[2] || here('preview.html'), `<!doctype html><html lang="en" data-theme="dark"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>GitHub profile preview</title><style>
html{color-scheme:dark;--bg:#0d1117;--fg:#f0f6fc;--line:#3d444d;--a:#4493f8;--m:#9198a1}html[data-theme=light]{color-scheme:light;--bg:#fff;--fg:#1f2328;--line:#d1d9e0;--a:#0969da;--m:#59636e}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 -apple-system,"Segoe UI",Helvetica,Arial,sans-serif}main{max-width:846px;margin:24px auto;padding:24px;border:1px solid var(--line);border-radius:6px}
.top{font:12px ui-monospace,Consolas,monospace;margin:0 0 16px;display:flex;justify-content:space-between;align-items:center}button{font:13px inherit;color:var(--fg);background:none;border:1px solid var(--line);border-radius:6px;padding:5px 12px;cursor:pointer}
p,ul{margin:0 0 16px}ul{padding-left:2em}li+li{margin-top:.25em}h3{font-size:1.25em;margin:24px 0 16px}a{color:var(--a)}sub{font-size:75%}img{max-width:100%;height:auto}
</style><main><div class="top"><span>Saksham653 / README.md</span><button onclick="const r=document.documentElement;r.dataset.theme=r.dataset.theme==='dark'?'light':'dark'">Light / dark</button></div>
${html}</main></html>`);

# How the profile is drawn

Every card is one SVG made of blocks, drawn by a script. `config.json` holds the words and links; edit only that.

| File | What it does |
|---|---|
| `config.json` | names, projects, links, the crop of the photo |
| `fetch.mjs` | reads my public GitHub numbers (needs `GITHUB_TOKEN`) |
| `kit.mjs` | theme, text, squares, and the turn |
| `render.mjs` | draws `cards/` and writes the profile's `README.md` |
| `preview.mjs` | writes `preview.html`: the README at GitHub's width, light or dark |

```
npm ci
GITHUB_TOKEN=... node fetch.mjs
node render.mjs && node preview.mjs
```

**The turn.** A block at column *x* of the front picture also has a depth *z*, and from the side *z* is its column. In every
row, each column of my face is paired with a column of my name, so the same blocks are a face from the front and SAKSHAM
from the side.

**Why it is smooth.** Blocks at the same depth move together, so the header turns about 90 flat layers, not 3,700 squares.
Motion is SMIL with gaps: between turns the cards do no work at all. Text is outlines, so no font loads, and the first
frame is always the finished card. With "reduce motion" on, nothing moves.

`../assets/year.json` is also read by [saksham653.github.io/year](https://saksham653.github.io/year/). Type is
[Geist](https://github.com/vercel/geist-font), under the SIL Open Font License (`fonts/OFL.txt`).

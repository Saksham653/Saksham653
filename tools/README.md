# Tools

The images on the profile come from two scripts.

| Image | Made by | When |
|---|---|---|
| `assets/header.svg`, `lumiq.svg`, `stockwaves.svg`, `osht.svg`, `clonix.svg`, `principles.svg` | `tools/cards.py` | by hand, when a project or a number changes |
| `assets/year.svg`, `assets/year.json` | `scripts/year.mjs` | every morning, by `.github/workflows/year.yml` |

Rebuild the cards:

```
pip install playwright pillow && python -m playwright install chromium
python tools/cards.py ../prsnl_portfolio .
```

Each card is one SVG whose colours are CSS variables: light by default, dark inside
`@media (prefers-color-scheme: dark)`. GitHub no longer hides `#gh-dark-mode-only` images, and a `<picture>`
inside a link loses the link, so the README links each card directly.

# The Defense Outlook

An editorial-grade news website — front page and article template — built with plain HTML, CSS and JavaScript. No framework, no build step, no external images.

## Run it

Open `index.html` directly, or serve the folder:

```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

Deploy by pushing to `main` and enabling GitHub Pages (Settings → Pages → Deploy from a branch → `main` / `/`).

## Pages

| Path | Purpose |
| --- | --- |
| `index.html` | Front page: lede, most-read rail, top stories, live feed, opinion, section splits, newsletter, footer |
| `article.html` | Long-read template: reading progress, drop cap, pull quote, sticky rail, inline charts, more-from |

## Structure

```
index.html
article.html
css/styles.css      design tokens, layout, components, responsive, print
js/app.js            theme, ticker, drawer, search, forms, progress, share
assets/img/*.svg     nine original editorial illustrations + favicon
```

## Design system

- **Type** — Playfair Display for the masthead, Newsreader (optical-size axis) for headlines and long-form body, Inter for UI, kickers and metadata. Sizes are fluid via `clamp()`.
- **Tokens** — every colour, radius and duration lives in `:root`. Dark mode is a second block of custom properties, nothing else changes.
- **Rules** — newspaper hairline system: single rules for list separation, double rules for the masthead and footer, 2px rules under section headers.
- **Motion** — one easing curve, used everywhere. `prefers-reduced-motion` disables the ticker, image zooms and all transitions.

## Accessibility

- Skip link, landmark roles, `aria-current` on active nav
- Drawer traps focus on open and restores it on close; `Escape` dismisses
- `aria-live` toast for search, share and form feedback
- Visible `:focus-visible` rings, AA contrast in both themes
- Print stylesheet strips chrome and prints the article cleanly

## Notes on the content

All copy, headlines and named people are fictional and written for this demo. No real officials are quoted. Charts are illustrative SVG, not real data.

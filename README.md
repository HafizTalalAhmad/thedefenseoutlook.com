# The Defense Outlook

An editorial-grade news website — front page, section landing, author profile, article template and 404 — built with plain HTML, CSS and JavaScript. No framework, no build step, no external images.

Live at **https://thedefenseoutlook.com** (GitHub Pages, custom domain).

## Run it locally

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

## Pages

| Path | Purpose |
| --- | --- |
| `index.html` | Front page: lede, most-read rail, top stories, live feed, opinion, section splits, newsletter, footer |
| `defense.html` | Section landing: page hero, lead + sidebar, story rows, pagination |
| `article.html` | Long read: reading progress, drop cap, pull quote, sticky rail, inline charts, more-from |
| `author.html` | Correspondent profile: bio, stats, article rows |
| `404.html` | Not-found page (`noindex`) |
| `rss.xml` | RSS 2.0 feed |
| `sitemap.xml` | Sitemap for crawlers |
| `robots.txt` | Crawl rules + sitemap pointer |

## Structure

```
index.html  defense.html  author.html  article.html  404.html
css/styles.css      design tokens, layout, components, responsive, print
css/pages.css       section/author/404 template components
js/app.js           theme, ticker, drawer, search, forms, progress, share
assets/img/*.svg     nine original editorial illustrations + favicon
rss.xml  sitemap.xml  robots.txt  .nojekyll
```

## Design system

- **Type** — Playfair Display for the masthead, Newsreader (optical-size axis) for headlines and long-form body, Inter for UI, kickers and metadata. Sizes are fluid via `clamp()`.
- **Tokens** — every colour, radius and duration lives in `:root`. Dark mode is a second block of custom properties, nothing else changes.
- **Rules** — newspaper hairline system: single rules for list separation, double rules for the masthead and footer, 2px rules under section headers.
- **Motion** — one easing curve, used everywhere. `prefers-reduced-motion` disables the ticker, image zooms and all transitions.

## Accessibility

- Skip link, landmark roles, `aria-current` on active nav and pagination
- Drawer traps focus on open and restores it on close; `Escape` dismisses
- `aria-live` toast for search, share and form feedback
- Visible `:focus-visible` rings, AA contrast in both themes
- Print stylesheet strips chrome and prints the article cleanly

## Adding a section

`defense.html` is the template. Copy it, change the page hero, story rows and nav `aria-current`, then add the URL to `sitemap.xml`.

## Notes on the content

All copy, headlines and named people are fictional and written for this demo. No real officials are quoted. Charts are illustrative SVG, not real data.

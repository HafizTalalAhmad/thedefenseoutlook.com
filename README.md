# The Defense Outlook

An editorial-grade news website — front page, section landing, author profile, article template and 404 — built with plain HTML, CSS and JavaScript. No framework, no runtime dependencies.

**Live at https://thedefenseoutlook.com** (GitHub Pages, custom domain).

## Run it locally

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

Opening `index.html` directly from disk works for reading, but search needs a server — it loads its index over HTTP.

## Publishing a story

All article metadata lives in **`content/articles.json`**. Add an entry, then rebuild:

```bash
npm run build
```

That regenerates three files from the one content source:

| Output | Consumed by |
| --- | --- |
| `assets/search-index.json` | Client-side search (`search.html`) |
| `rss.xml` | Feed readers |
| `sitemap.xml` | Crawlers |

Commit the three outputs alongside your content change. The build validates every entry first — missing fields, duplicate slugs, bad dates and broken image paths are reported and nothing is written.

Requires Node 14 or later. No `npm install` needed; the script uses only built-in modules.

## Pages

| Path | Purpose |
| --- | --- |
| `index.html` | Front page: lede, most-read rail, top stories, live feed, opinion, section splits, newsletter, footer |
| `defense.html` | Section landing: page hero, lead + sidebar, story rows, pagination |
| `article.html` | Long read: reading progress, drop cap, pull quote, sticky rail, inline charts, more-from |
| `author.html` | Correspondent profile: bio, stats, article rows |
| `search.html` | Archive search with scored ranking and section filters (`noindex`) |
| `404.html` | Not-found page (`noindex`) |

## Structure

```
content/articles.json   single source of truth for article metadata
scripts/build.js        generates search index, RSS and sitemap
package.json            one script: npm run build

css/styles.css          design tokens, layout, components, responsive, print
css/pages.css          section/author/search/404 template components
js/app.js               theme, ticker, drawer, search, forms, progress, share
assets/img/*.svg        nine editorial illustrations + favicon
assets/img/og.png       social preview card (1200x630, generated from og-card.svg)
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

## Social sharing

Every shareable page carries Open Graph and Twitter Card tags, including `og:image` dimensions and alt text. `search.html` and `404.html` are `noindex` and carry no OG tags. The preview image is `assets/img/og.png` at 1200×630, exported from `assets/img/og-card.svg`.

## Adding a section

`defense.html` is the template. Copy it, change the page hero and story rows, then add the URL to `STATIC_PAGES` in `scripts/build.js` so it lands in the sitemap.

## Notes on the content

All copy, headlines and named people are fictional and written for this demo. No real officials are quoted. Charts are illustrative SVG, not real data.

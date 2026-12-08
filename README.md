# The Defense Outlook

An editorial-grade news website — 25 pages covering a front page, eight section landings, a long-read article template, correspondent profiles, institutional pages and legal pages. Built with plain HTML, CSS and JavaScript. No framework, no runtime dependencies.

**Live at https://thedefenseoutlook.com** (GitHub Pages, custom domain).

## Publishing a story

All article metadata lives in **`content/articles.json`**. Add an entry, push to `main`, and the site rebuilds itself.

A GitHub Action (`.github/workflows/build.yml`) runs on every push that touches `content/` or `scripts/`. It executes the build, then commits the three generated files back to the branch:

| Output | Consumed by |
| --- | --- |
| `assets/search-index.json` | Client-side search (`search.html`) |
| `rss.xml` | Feed readers |
| `sitemap.xml` | Crawlers |

To run it by hand instead, use **Actions → Build site → Run workflow**.

### Local development

```bash
npm run build      # regenerate the three feeds
python3 -m http.server 8080
```

Requires Node 14 or later. There is no `npm install` step — the build script uses only Node's built-in modules.

Opening `index.html` directly from disk works for reading, but search needs a server because it loads its index over HTTP.

### What the build validates

The build refuses to write anything if the content file is invalid. It checks for:

- Missing required fields (`slug`, `title`, `url`, `section`, `kicker`, `dek`, `author`, `publishedAt`, `readTime`, `image`, `keywords`)
- Duplicate slugs
- Malformed `publishedAt` dates
- Image paths that do not exist on disk

Errors are reported with the article index and slug, so a typo is a one-line fix.

## Pages

| Path | Purpose |
| --- | --- |
| `index.html` | Front page: lede, most-read rail, top stories, live feed, opinion, section splits, newsletter |
| `world.html` `defense.html` `politics.html` `technology.html` `intelligence.html` `opinion.html` `analysis.html` `culture.html` | Section landings: hero, lead story, sidebar, story rows, pagination |
| `article.html` | Long read: reading progress, drop cap, pull quote, sticky rail, inline charts |
| `author.html` | Correspondent profile: bio, stats, article rows |
| `search.html` | Archive search with scored ranking and section filters (`noindex`) |
| `live.html` | Live coverage index |
| `about.html` `careers.html` `advertise.html` `contact.html` | Company pages |
| `editorial-standards.html` `corrections.html` `sources.html` `tipline.html` | Standards and accountability |
| `terms.html` `privacy.html` `cookies.html` `accessibility.html` | Legal |
| `signin.html` | Account sign-in (`noindex`) |
| `404.html` | Not-found page (`noindex`) |

## Structure

```
content/articles.json     single source of truth for article metadata
scripts/build.js          generates search index, RSS and sitemap
.github/workflows/build.yml   runs the build on push
package.json              one script: npm run build

css/styles.css            design tokens, layout, components, responsive, print
css/pages.css             section/author/search/404/prose template components
css/home-navigation.css   shared compact section-menu dropdown styles
js/app.js                 theme, ticker, drawer, search, forms, progress, share
js/completions.js         progressive enhancement for placeholder links
js/article-enhancements.js  article reading aids

assets/img/*.svg          nine editorial illustrations + favicon
assets/img/og-card.svg    source artwork for the social preview card
assets/img/og.png         social preview card, 1200x630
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

Every shareable page carries Open Graph and Twitter Card tags, including `og:image` dimensions and alt text. `search.html`, `signin.html` and `404.html` are `noindex` and carry no OG tags. The preview image is `assets/img/og.png` at 1200×630, exported from `assets/img/og-card.svg`.

## Adding a section

Copy an existing section landing such as `defense.html`, change the page hero and story rows, then add the URL to `STATIC_PAGES` in `scripts/build.js` so it lands in the sitemap.

## Notes on the content

All copy, headlines and named people are fictional and written for this demo. No real officials are quoted. Charts are illustrative SVG, not real data.

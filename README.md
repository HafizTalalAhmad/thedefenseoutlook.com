# The Defense Outlook

An editorial-grade news website — 25 pages covering a front page, eight section landings, a long-read article template, correspondent profiles, institutional pages and legal pages. Built with plain HTML, CSS and JavaScript. No framework, no runtime dependencies.

**Live at https://thedefenseoutlook.com** (GitHub Pages, custom domain).

## Updating site content

Current source-linked briefings live in **`content/briefings.json`**. Each item is a manually written summary with a review timestamp and an outbound link to an approved publisher. Briefings are not imported automatically; check the linked source and update the review timestamp when editing one.

The entries in **`content/articles.json`** are fictional sample stories retained for the site's layout and archive. They must remain labeled as samples and are not included in the live briefings or RSS feed.

A GitHub Action (`.github/workflows/build.yml`) runs when `content/`, `scripts/`, `package.json`, or the workflow changes. It executes the build and commits generated pages and feeds back to the branch:

| Output | Consumed by |
| --- | --- |
| `assets/search-index.json` | Client-side search (`search.html`) |
| `live.html`, `index.html` | Manually curated briefings |
| `rss.xml` | Feed readers; contains source-linked briefings, not sample stories |
| `sitemap.xml` | Crawlers |

To run it by hand instead, use `npm run build` or **Actions → Build site → Run workflow**. The build does not fetch or update news; the summaries require manual review.

### Local development

```bash
npm run build      # regenerate pages, search index, RSS, and sitemap
python3 -m http.server 8080
```

Requires Node 14 or later. There is no `npm install` step — the build script uses only Node's built-in modules.

Opening `index.html` directly from disk works for reading, but search needs a server because it loads its index over HTTP.

### What the build validates

Each build step validates its source content before generating the corresponding output. The fictional article archive is checked for:

- Missing required fields (`slug`, `title`, `url`, `section`, `kicker`, `dek`, `author`, `publishedAt`, `readTime`, `image`, `keywords`)
- Duplicate slugs
- Malformed `publishedAt` dates
- Image paths that do not exist on disk

For current briefings, it checks required fields, unique URL-safe slugs, valid review timestamps, and HTTPS source links on the approved publisher-host allowlist.

Errors are reported with the article index and slug, so a typo is a one-line fix.

## Pages

| Path | Purpose |
| --- | --- |
| `index.html` | Front page: source-linked briefings followed by the fictional sample archive |
| `world.html` `defense.html` `politics.html` `technology.html` `intelligence.html` `opinion.html` `analysis.html` `culture.html` | Section landings: hero, lead story, sidebar, story rows, pagination |
| `article.html` | Long read: reading progress, drop cap, pull quote, sticky rail, inline charts |
| `author.html` | Correspondent profile: bio, stats, article rows |
| `search.html` | Archive search with scored ranking and section filters (`noindex`) |
| `live.html` | Manually curated, source-linked briefings; not a real-time feed |
| `about.html` `careers.html` `advertise.html` `contact.html` | Company pages |
| `editorial-standards.html` `corrections.html` `sources.html` `tipline.html` | Standards and accountability |
| `terms.html` `privacy.html` `cookies.html` `accessibility.html` | Legal |
| `signin.html` | Account sign-in (`noindex`) |
| `404.html` | Not-found page (`noindex`) |

## Structure

```
content/articles.json     fictional sample-article metadata
content/briefings.json    manually curated, source-linked news summaries
scripts/build.js          generates sample sections, search index and sitemap
scripts/build-briefings.js generates homepage/live briefings and RSS
.github/workflows/build.yml   runs the build on push
package.json              one script: npm run build

css/styles.css            design tokens, layout, components, responsive, print
css/pages.css             section/author/search/404/prose template components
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

Article archive copy, sample headlines, named contributors, charts and graphics are fictional and are labeled as examples. The briefings are original summaries of real publisher reporting, with outbound citations; allegations are attributed and are not presented as findings of guilt. There is no licensed feed/API integration or newsletter service, and the site does not collect email addresses.

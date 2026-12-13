# The Defense Outlook

A source-linked news publication — 63 pages covering a front page, eight section landings, 28 article pages, nine correspondent profiles, a journalists index, live briefings and legal pages. Built with plain HTML, CSS and JavaScript. No framework, no runtime dependencies.

**Live at https://thedefenseoutlook.com** (GitHub Pages, custom domain).

## Two kinds of content, kept separate

The site carries two content streams that must never be mixed:

**Source-linked briefings** — `content/briefings.json`. Manually written summaries of real reporting, each with a review timestamp and outbound links to approved publishers (BBC, Reuters, AP, CNN, Al Jazeera and others, enforced by an allowlist in the build). These drive the homepage, the live page and the RSS feed. They are the site's actual news.

**Fictional sample archive** — `content/articles.json`. 28 illustrative stories that exist to demonstrate the layout system. Every page that renders them is labelled on-page — masthead eyebrow, section hero and a notice above each article — and they are excluded from RSS and briefings entirely.

If you edit one, do not edit the other to make it look like the first. The labelling exists so nobody mistakes commentary or sample copy for reported news.

## Updating content

A GitHub Action (`.github/workflows/build.yml`) runs on every push that touches `content/`, `scripts/`, `package.json` or the workflow itself. It executes four build scripts in order, then commits the generated files back:

| Script | Reads | Writes |
| --- | --- | --- |
| `build.js` | `content/articles.json`, `content/sections.json` | 8 section pages, search index, sitemap; normalises page chrome |
| `build-articles.js` | `content/articles.json` | `articles/<slug>.html` — 28 article pages |
| `build-authors.js` | `content/articles.json` | 9 correspondent pages + `author.html` index |
| `build-briefings.js` | `content/briefings.json` | homepage briefings, `live.html`, `rss.xml`, appends to search index |

To run by hand, use `npm run build` or **Actions → Build site → Run workflow**. The build does not fetch or update news; briefings require manual review, and the build validates that every summary carries a review timestamp and HTTPS links to an approved publisher.

### Local development

```bash
npm run build      # regenerate pages, search index, RSS and sitemap
python3 -m http.server 8080
```

Requires Node 14 or later. There is no `npm install` step — every script uses only Node's built-in modules.

Opening `index.html` directly from disk works for reading, but search needs a server because it loads its index over HTTP.

### What the build validates

Every build step validates its source before writing anything, so a typo stops the build instead of silently producing broken output.

The sample archive is checked for missing fields, duplicate slugs, malformed dates and image paths that do not exist on disk. Briefings are checked for missing fields, URL-safe slugs, valid review timestamps, HTTPS-only links and publisher hosts on the approved allowlist. Errors are reported with the entry index and slug.

## Pages

| Path | Purpose |
| --- | --- |
| `index.html` | Front page: source-linked briefings, then the sample archive |
| `live.html` | Live briefings page — source-linked, manually curated, not a real-time feed |
| `world.html` `defense.html` `politics.html` `technology.html` `intelligence.html` `opinion.html` `analysis.html` `culture.html` | Section landings, generated from the sample archive |
| `articles/<slug>.html` | 28 article pages, one per sample story, unique URLs |
| `author.html` | Journalists index — every correspondent, their desk and their archive |
| `authors/<slug>.html` | 9 correspondent profiles with their published work |
| `search.html` | Archive search covering briefings and sample articles (`noindex`) |
| `about.html` `careers.html` `advertise.html` `contact.html` | Company pages |
| `editorial-standards.html` `corrections.html` `sources.html` `tipline.html` | Standards and accountability |
| `terms.html` `privacy.html` `cookies.html` `accessibility.html` | Legal |
| `signin.html` `404.html` | Utility pages (`noindex`) |

## Structure

```
content/articles.json      28 fictional sample stories (metadata + body copy)
content/sections.json      8 section definitions (title, description, popular picks)
content/briefings.json     source-linked briefings with review timestamps

scripts/build.js           sections, search index, sitemap, chrome normalisation
scripts/build-articles.js  28 article pages
scripts/build-authors.js   correspondent pages and journalists index
scripts/build-briefings.js homepage briefings, live page, RSS, search append
.github/workflows/build.yml  runs the chain on push

css/styles.css             design tokens, layout, components, responsive, print
css/pages.css              section/author/search/404/prose template components
css/sections.css           section-landing shell, most-read rail, inline newsletter
css/reading.css            table of contents and long-form prose refinements
css/opinion.css            distinct treatment for opinion columns
css/home-navigation.css    homepage navigation refinements
css/topic-pages.css        topic filter chips

js/app.js                  theme, ticker, drawer, search, forms, progress, share
js/completions.js          link routing and table-of-contents generation
js/article-enhancements.js article reading aids

assets/img/*.svg           editorial illustrations (shared + per-story)
assets/img/og-card.svg     source artwork for the shared social preview card
assets/img/og.png          social preview card, 1200x630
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

Every shareable page carries Open Graph and Twitter Card tags, including `og:image` dimensions and alt text. `search.html`, `signin.html` and `404.html` are `noindex` and carry no OG tags. All pages share `assets/img/og.png` at 1200×630, exported from `assets/img/og-card.svg`.

## Notes on the content

Article archive copy, sample headlines, named contributors, charts and graphics are fictional and are labelled as examples on the pages that render them. The briefings are original summaries of real publisher reporting, with outbound citations; allegations are attributed and are not presented as findings of guilt.

There is no licensed feed or API integration, no newsletter service, and the site does not collect email addresses. The newsletter forms state that signup is not connected and are retained as layout placeholders.

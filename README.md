# The Defense Outlook

A source-linked news publication — 63 pages covering a front page, eight section landings, 28 article pages, nine correspondent profiles, a journalists index, live briefings and legal pages. Built with plain HTML, CSS and JavaScript. No framework, no runtime dependencies.

**Live at https://thedefenseoutlook.com** (GitHub Pages, custom domain, dark theme by default).

## Two kinds of content, kept separate

The site carries two content streams that must never be mixed:

**Source-linked briefings** — `content/briefings.json`. Manually written summaries of real reporting, each with a review timestamp and outbound links to approved publishers (BBC, Reuters, AP, CNN, Al Jazeera and others, enforced by an allowlist in the build). These drive the homepage top story, the live page, the RSS feed and the search index (ranked first). They are the site's actual news.

**Fictional sample archive** — `content/articles.json`. 28 illustrative stories that exist to demonstrate the layout system. Every page that renders them is labelled in the masthead eyebrow and tagline, in hero kickers, and in page titles — the sample disclosure is structural, not a removable card.

If you edit one, do not edit the other to make it look like the first.

## Homepage structure

The front page opens with a **top story**: the first briefing rendered as the page's single `h1` and its largest headline, with the remaining briefings in a dense secondary rail. Below that, the **river** — story text on the left, large art centre, picks rail right — followed by a compact "The Latest" strip and the section blocks. Density overrides are scoped to `.page-home` so section landings keep their generous spacing.

Each page type has exactly one `h1`: the top story on the homepage, the article headline on article pages, the section title on landings, the correspondent name on profiles.

The live page opens with a **key developments** box — a numbered list of the first four briefings, each anchoring to its card below — so a returning reader catches up before scrolling.

## Theme

**Dark is the default on every template.** A saved preference in `localStorage` (`tdo-theme`) wins if present. The `<html data-theme="dark">` attribute is also set statically, so the dark tokens apply even if the inline bootstrap script fails. The `theme-color` meta matches, so mobile browser chrome does not flash light.

Text placed on the accent colour uses the `--accent-contrast` token — white in light mode, near-black in dark mode — because the dark-mode accent is light coral and white-on-accent fails WCAG AA there.

## Updating content

A GitHub Action (`.github/workflows/build.yml`) runs on every push to `main` or when manually dispatched from `main`. It tests the source, executes four build scripts in order, stages the public website, and deploys the generated Pages artifact. It does not commit generated files back to `main`, which is now protected by the editorial approval ruleset:

| Script | Reads | Writes |
| --- | --- | --- |
| `build.js` | `content/articles.json`, `content/sections.json` | 8 section pages, search index, sitemap; normalises page chrome |
| `build-articles.js` | `content/articles.json` | 28 article pages (each with a unique URL) |
| `build-authors.js` | `content/articles.json` | 9 correspondent pages + `author.html` index |
| `build-briefings.js` | `content/briefings.json` | homepage top story + ticker, live page + key developments, RSS, search index prepend |

To run by hand, use `npm run build` or **Actions → Build site → Run workflow**. The build does not fetch or update news; briefings require manual review, and the build validates every review timestamp and source link.

### Local development

```bash
npm run build      # regenerate pages, search index, RSS and sitemap
python3 -m http.server 8080
```

Requires Node 20 or later. There is no `npm install` step — every script uses only Node's built-in modules.

Opening `index.html` directly from disk works for reading, but search needs a server because it loads its index over HTTP.

### What the build validates

Every build step validates its source before writing anything. The sample archive is checked for missing fields, duplicate slugs, malformed dates and image paths that do not exist on disk. Briefings are checked for missing fields, URL-safe slugs, valid review timestamps, HTTPS-only links and publisher hosts on the approved allowlist. Errors name the entry index and slug; nothing is written until all checks pass.

## Pages

| Path | Purpose |
| --- | --- |
| `index.html` | Front page: top story, river, The Latest, sample sections |
| `live.html` | Live briefings with key developments box — source-linked, manually curated, not a real-time feed |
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
scripts/build-briefings.js homepage top story, live page, key developments, RSS
.github/workflows/build.yml  runs the chain on push

css/styles.css             design tokens, layout, components, accent discipline, briefing modules
css/pages.css              section/author/search/404 templates, homepage river and density
css/sections.css           section-landing shell, most-read rail, inline newsletter
css/reading.css            table of contents and long-form prose refinements
css/opinion.css            distinct treatment for opinion columns

js/app.js                  theme, ticker, drawer, search, forms, progress, share
js/completions.js          link routing and table-of-contents generation
js/article-enhancements.js  article reading aids

assets/img/*.svg           editorial illustrations (shared + per-story)
assets/img/og-card.svg      source artwork for the shared social preview card
assets/img/og.png           social preview card, 1200x630
```

## Design system

- **Type** — Playfair Display for the masthead, Newsreader (optical-size axis) for headlines and long-form body, Inter for UI, kickers and metadata. Sizes are fluid via `clamp()`.
- **Tokens** — every colour lives in `:root`; dark mode is a second block of custom properties, nothing else changes. `--accent-contrast` is the text colour placed on the accent; `--link` is the body-copy link colour.
- **Accent discipline** — crimson is reserved for breaking, live and urgent signals. Kickers and list ranks are neutral.
- **Rules** — newspaper hairline system: single rules for list separation, double rules for the masthead and footer, 2px rules under section headers.
- **Motion** — one easing curve, used everywhere. `prefers-reduced-motion` disables the ticker, image zooms and all transitions.

## Accessibility

**Verified by computation** — WCAG contrast ratios from the token values (text on paper/surface, both themes):

| Pair | Light | Dark |
| --- | --- | --- |
| Body text / page | 18.1:1 | 17.0:1 |
| Metadata (`--ink-3`) | 5.2:1 | 6.6:1 |
| Accent on page | 9.1:1 | 7.6:1 |
| Link on page | 6.8:1 | 10.5:1 |
| Text on accent (`--accent-contrast`) | 9.4:1 | 7.4:1 |

All pass AA (4.5:1); body text passes AAA. Before the `--accent-contrast` token, white-on-accent in dark mode measured 2.55:1 and failed — the token exists because the audit found it.

**Verified in code** — drawer focus trap with focus restore; ticker loop clones marked `aria-hidden`; `aria-live` toast; skip link; `:focus-visible` rings; single `h1` per page; opinion columns flagged and disclaimed; `prefers-reduced-motion` honoured.

**Not yet verified** — Lighthouse, real screen-reader passes, and keyboard-order testing in a browser. Those need a running browser and are the one remaining audit item.

## Social sharing

Every shareable page carries Open Graph and Twitter Card tags, including `og:image` dimensions and alt text. `search.html`, `signin.html` and `404.html` are `noindex` and carry no OG tags. All pages share `assets/img/og.png` at 1200×630; per-story preview images need a PNG export and are not yet produced.

## Notes on the content

Article archive copy, sample headlines, named contributors, charts and graphics are fictional and are labelled on the pages that render them. The briefings are original summaries of real publisher reporting, with outbound citations; allegations are attributed and are not presented as findings of guilt.

There is no licensed feed or API integration, no newsletter service, and the site does not collect email addresses. The newsletter and sign-in forms state that they are not connected and are retained as layout placeholders.

## Editorial Desk (source-linked publishing)

Open **https://thedefenseoutlook.com/admin/** after this feature is merged and the site is deployed. For local use, run `python3 -m http.server 8080` from the repository root and open `http://localhost:8080/admin/`.

1. Select **New post** to write an original headline, topic, summary and (optionally) an extended plain-text story with paragraphs, `## headings` and `> quotations`.
2. Record the actual review time in UTC and add direct HTTPS source-article links. The approved publisher list is shared with the build validator.
3. Check the reader preview and choose whether the post should be the homepage lead. Drafts are saved locally in your browser; export a draft to JSON for backup. Do not use a shared browser for confidential or unpublished material.
4. In GitHub create a **fine-grained personal access token** with an expiry, restricted to this repository only, granting **Contents: Read and write** and **Pull requests: Read and write**. Metadata read permission is automatically included. See https://github.com/settings/personal-access-tokens/new. Paste the token only into the trusted deployed Editorial Desk after checking the site address; never send it to another person, commit it, or share it in a chat. The desk keeps it in memory only; reload or disconnect to clear it.
5. Connect GitHub, select **Submit for review**, confirm the editorial checklist and create the pull request. The desk reads the latest `main` commit, detects duplicate slugs and conflicting edits, creates a new branch, commits the JSON change and opens a review request. It does not write directly to main.
6. The repository owner (`@HafizTalalAhmad`, listed in `.github/CODEOWNERS`) reviews submitted PRs and confirms the source links. The active default-branch ruleset requires one approving review including Code Owner review, dismisses stale approvals on new pushes, and restricts updates to repository administrators with a pull-request-only bypass. Ordinary write collaborators can submit PRs but cannot merge or push directly to `main`. Administrators can approve and merge the PR, or use their explicitly configured pull-request bypass when necessary. The Build site workflow then validates and regenerates the homepage, briefings page, search index and RSS, and deploys directly to GitHub Pages. Check **Actions → Build site** and the live website; a merged PR is not confirmation of a successful deployment. Staff should use their own repository-scoped token and ordinary write access, not administrator access.
7. To correct an existing post, open **Site content** → **Edit post**. The slug is kept stable so existing links continue working. If the repository record changed after you opened it, start from the latest version rather than overwriting another editor's change.

The desk is a static tool, not a private server: anyone can open its interface, but public site visitors cannot write to GitHub without repository authorization. The access token is sent only to GitHub's API and is not stored in local storage. Drafts, including submitted-draft records, remain on the current browser only; they are not shared newsroom documents. The source-linked publishing flow is deliberately separate from the fictional archive. This version does not support scheduled publishing, uploaded media, subscriber accounts, or a multi-user database; only the existing briefing stream is affected.

### Editorial tests

```bash
npm test
npm run build
```

Tests exercise validation, the source allowlist, duplicate/conflicting edits, branch/commit/PR requests with a mocked GitHub API, and the generation of escaped extended content, homepage, RSS and search. Synthetic posts are tested only in a temporary directory; no test post is committed.

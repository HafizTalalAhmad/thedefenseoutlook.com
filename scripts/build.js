#!/usr/bin/env node
'use strict';

/**
 * The Defense Outlook — static site build
 *
 * Two content files drive everything that is generated:
 *
 *   content/articles.json ──> assets/search-index.json   (client-side search)
 *                        ├──> rss.xml                    (feed)
 *                        └──> sitemap.xml                (crawlers)
 *
 *   content/sections.json ──> world.html, defense.html,   (section landings)
 *                           politics.html, technology.html,
 *                           intelligence.html, opinion.html,
 *                           analysis.html, culture.html
 *
 * The build also normalises the shared chrome on institutional pages, so a
 * change to the masthead or footer propagates site-wide from one place.
 *
 * Usage:  npm run build      or      node scripts/build.js
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://thedefenseoutlook.com';
const RSS_LIMIT = 20;

const REQUIRED = [
  'slug', 'title', 'url', 'section', 'kicker', 'dek',
  'author', 'publishedAt', 'readTime', 'image', 'keywords'
];

/* Populated from content/sections.json in main(). */
let SECTIONS = [];

const INSTITUTIONAL = [
  'live.html', 'about.html', 'careers.html', 'advertise.html', 'contact.html',
  'editorial-standards.html', 'corrections.html', 'sources.html', 'tipline.html',
  'terms.html', 'privacy.html', 'cookies.html', 'accessibility.html'
];

/* ------------------------------------------------------------------ utils */

function readJson(relPath) {
  const target = path.join(ROOT, relPath);
  if (!fs.existsSync(target)) {
    fail('Missing content file: ' + relPath);
  }
  try {
    return JSON.parse(fs.readFileSync(target, 'utf8'));
  } catch (err) {
    fail('Could not parse ' + relPath + ': ' + err.message);
  }
}

function write(relPath, contents) {
  const target = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, contents, 'utf8');
  return relPath;
}

function fail(message) {
  console.error('\n  \u2717 ' + message + '\n');
  process.exit(1);
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toDate(value) {
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

function isoDate(value) {
  const d = toDate(value);
  return d ? d.toISOString().slice(0, 10) : '';
}

function rfc822(value) {
  const d = toDate(value);
  if (!d) return '';
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pad = (n) => String(n).padStart(2, '0');
  return days[d.getUTCDay()] + ', ' + pad(d.getUTCDate()) + ' ' +
    months[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + ' ' +
    pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds()) + ' +0000';
}

function byNewest(a, b) {
  return (toDate(b.publishedAt) || 0) - (toDate(a.publishedAt) || 0);
}

/* -------------------------------------------------------- shared chrome --- */

const ICON = {
  sun: '<svg class="icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/></svg>',
  moon: '<svg class="icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 6.6 6.6 0 0 0 20 14.5z"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4.2-4.2"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5M11 6l-6 6 6 6"/></svg>',
  up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>'
};

function navList(active) {
  const items = [{ href: 'index.html', label: 'Home' }]
    .concat(SECTIONS.map(function (s) { return { href: s.slug + '.html', label: s.label }; }));

  return items.map(function (item) {
    const current = active && item.label === active ? ' aria-current="page"' : '';
    return '<li><a href="' + item.href + '"' + current + '>' + item.label + '</a></li>';
  }).join('');
}

function pageHead(options) {
  const title = escapeHtml(options.title);
  const description = escapeHtml(options.description || 'Independent reporting on security, strategy and the world.');
  const canonical = SITE + '/' + options.file;
  const ogType = options.ogType || 'website';
  const extraCss = (options.extraCss || [])
    .map(function (href) { return '<link rel="stylesheet" href="' + href + '">'; })
    .join('\n');

  return '<!doctype html>\n<html lang="en" data-theme="light">\n<head>\n' +
    '<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<title>' + title + '</title>\n' +
    '<meta name="description" content="' + description + '">\n' +
    '<meta name="theme-color" content="#fbfaf7">\n' +
    '<link rel="canonical" href="' + canonical + '">\n' +
    '<meta property="og:type" content="' + ogType + '">\n' +
    '<meta property="og:site_name" content="The Defense Outlook">\n' +
    '<meta property="og:title" content="' + title + '">\n' +
    '<meta property="og:description" content="' + description + '">\n' +
    '<meta property="og:url" content="' + canonical + '">\n' +
    '<meta property="og:image" content="' + SITE + '/assets/img/og.png">\n' +
    '<meta property="og:image:width" content="1200">\n' +
    '<meta property="og:image:height" content="630">\n' +
    '<meta property="og:image:type" content="image/png">\n' +
    '<meta property="og:image:alt" content="The Defense Outlook">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<meta name="twitter:image" content="' + SITE + '/assets/img/og.png">\n' +
    '<link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">\n' +
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n' +
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Newsreader:ital,opsz,wght@0,6..72,300;0,6..72,400;0,6..72,500;0,6..72,600;0,6..72,700;1,6..72,400;1,6..72,500&family=Playfair+Display:wght@700;900&display=swap">\n' +
    '<link rel="stylesheet" href="css/styles.css">\n' +
    '<link rel="stylesheet" href="css/pages.css">\n' +
    (extraCss ? extraCss + '\n' : '') +
    '<script>(function(){try{var s=localStorage.getItem("tdo-theme");document.documentElement.setAttribute("data-theme",s||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"));}catch(e){}})();</script>\n' +
    '</head>\n';
}

function pageHeader(active) {
  return '<body>\n' +
    '<a class="skip-link" href="#main">Skip to main content</a>\n' +
    '<header class="site-header">\n' +
    '<div class="utility-bar"><div class="wrap utility-inner">' +
    '<div class="utility-left"><span id="today-date">The Defense Outlook</span>' +
    '<span class="dot-sep" aria-hidden="true">\u2022</span>' +
    '<span class="weather">Washington <b>24\u00b0</b> Clear</span></div>' +
    '<div class="utility-right">' +
    '<a href="live.html">Live</a>' +
    '<a href="index.html#newsletter">Newsletters</a>' +
    '<a href="signin.html">Sign in</a>' +
    '<a href="index.html#newsletter" class="btn-subscribe">Subscribe</a>' +
    '<button class="icon-btn js-theme" aria-label="Toggle dark mode">' + ICON.sun + ICON.moon + '</button>' +
    '</div></div></div>\n' +
    '<div class="wrap masthead">' +
    '<div class="mast-left"><a class="icon-btn" href="index.html" aria-label="Back to the front page">' + ICON.back + '</a></div>' +
    '<p class="brand"><a class="brand-link" href="index.html">' +
    '<span class="brand-eyebrow">Est. 1974 \u00b7 Washington \u00b7 London \u00b7 Singapore</span>' +
    '<span class="brand-word">The Defense Outlook</span>' +
    '<span class="brand-tag">Independent reporting on security, strategy and the world</span>' +
    '</a></p>' +
    '<div class="mast-right"><div class="nav-search" id="nav-search">' +
    '<input type="search" id="search-input" placeholder="Search the archive" aria-label="Search the archive">' +
    '<button class="icon-btn" id="search-toggle" aria-label="Search the archive" aria-expanded="false">' + ICON.search + '</button>' +
    '</div></div></div>\n' +
    '<nav class="primary-nav" aria-label="Primary sections"><div class="wrap nav-inner">' +
    '<ul class="nav-list">' + navList(active) + '</ul>' +
    '</div></nav>\n' +
    '</header>\n';
}

function pageFooter() {
  return '<footer class="site-footer">\n' +
    '<div class="wrap">\n' +
    '<div class="footer-grid">\n' +
    '<div class="footer-brand"><span class="footer-word">The Defense Outlook</span>' +
    '<p>Independent reporting on security, strategy and the world since 1974. Published from Washington, London and Singapore.</p></div>' +
    '<div class="footer-col"><h4>Sections</h4>' +
    SECTIONS.map(function (s) {
      return '<a href="' + s.slug + '.html">' + s.label + '</a>';
    }).join('') + '</div>' +
    '<div class="footer-col"><h4>Company</h4>' +
    '<a href="about.html">About</a><a href="author.html">Our journalists</a>' +
    '<a href="careers.html">Careers</a><a href="advertise.html">Advertise</a>' +
    '<a href="contact.html">Contact</a></div>' +
    '<div class="footer-col"><h4>Standards</h4>' +
    '<a href="editorial-standards.html">Editorial standards</a>' +
    '<a href="corrections.html">Corrections policy</a>' +
    '<a href="sources.html">Sources &amp; methods</a>' +
    '<a href="tipline.html">Tip line</a></div>' +
    '<div class="footer-col"><h4>Legal</h4>' +
    '<a href="terms.html">Terms of service</a><a href="privacy.html">Privacy</a>' +
    '<a href="cookies.html">Cookie settings</a>' +
    '<a href="accessibility.html">Accessibility</a></div>' +
    '</div>\n' +
    '<div class="footer-bottom">' +
    '<span>\u00a9 <span id="year">2025</span> The Defense Outlook. All rights reserved.</span>' +
    '<span class="footer-links"><a href="rss.xml">RSS</a>' +
    '<a href="contact.html">Contact</a>' +
    '<a href="index.html#newsletter">Newsletters</a>' +
    '<a href="search.html">Search</a></span>' +
    '</div></div></footer>\n' +
    '<button class="to-top" aria-label="Back to top">' + ICON.up + '</button>\n' +
    '<div class="toast" id="toast" role="status" aria-live="polite"></div>\n' +
    '<script src="js/app.js"></script>\n' +
    '</body>\n</html>\n';
}

/* ------------------------------------------------------ article fragments --- */

function articleMeta(article) {
  return 'By ' + escapeHtml(article.author) +
    ' \u00b7 ' + escapeHtml(isoDate(article.publishedAt)) +
    ' \u00b7 ' + escapeHtml(article.readTime);
}

function leadCard(article) {
  return '<article class="card">' +
    '<a class="card-media" href="' + escapeHtml(article.url) + '">' +
    '<img src="' + escapeHtml(article.image) + '" alt="" width="1600" height="900"></a>' +
    '<p class="kicker"><a href="' + escapeHtml(article.url) + '">' + escapeHtml(article.kicker) + '</a>' +
    '<span class="sep" aria-hidden="true"></span><span class="muted">Latest</span></p>' +
    '<h2 class="card-title"><a class="hl" href="' + escapeHtml(article.url) + '">' + escapeHtml(article.title) + '</a></h2>' +
    '<p class="card-summary">' + escapeHtml(article.dek) + '</p>' +
    '<p class="card-meta">' + articleMeta(article) + '</p>' +
    '</article>';
}

function sideCard(article) {
  return '<article class="card">' +
    '<p class="kicker">' + escapeHtml(article.kicker) + '</p>' +
    '<h3 class="card-title"><a class="hl" href="' + escapeHtml(article.url) + '">' + escapeHtml(article.title) + '</a></h3>' +
    '<p class="card-meta">' + articleMeta(article) + '</p>' +
    '</article>';
}

function storyRow(article) {
  return '<article class="article-row">' +
    '<a class="article-row__media" href="' + escapeHtml(article.url) + '">' +
    '<img src="' + escapeHtml(article.image) + '" alt="" loading="lazy" width="1600" height="900"></a>' +
    '<div>' +
    '<p class="kicker"><a href="' + escapeHtml(article.url) + '">' + escapeHtml(article.kicker) + '</a></p>' +
    '<h3><a class="hl" href="' + escapeHtml(article.url) + '">' + escapeHtml(article.title) + '</a></h3>' +
    '<p>' + escapeHtml(article.dek) + '</p>' +
    '<span class="meta">' + articleMeta(article) + '</span>' +
    '</div></article>';
}

function railItem(article, rank) {
  return '<li><span class="rank">' + rank + '</span><div>' +
    '<h3><a class="hl" href="' + escapeHtml(article.url) + '">' + escapeHtml(article.title) + '</a></h3>' +
    '<span class="meta">' + escapeHtml(article.kicker) + ' \u00b7 ' + escapeHtml(article.readTime) + '</span>' +
    '</div></li>';
}

function newsletterInline(sectionTitle) {
  return '<div class="newsletter-inline">' +
    '<p class="newsletter-inline__title">The Briefing</p>' +
    '<p class="newsletter-inline__copy">One essential national-security briefing, every weekday at 6 a.m.</p>' +
    '<form data-newsletter novalidate>' +
    '<label class="sr-only" for="nl-' + escapeHtml(sectionTitle) + '">Email address</label>' +
    '<div class="form-row">' +
    '<input id="nl-' + escapeHtml(sectionTitle) + '" type="email" name="email" placeholder="you@example.com" autocomplete="email" required>' +
    '<button class="btn-primary" type="submit">Subscribe</button>' +
    '</div>' +
    '<p class="newsletter-inline__note">Free for 30 days. Unsubscribe any time.</p>' +
    '</form></div>';
}

/* ------------------------------------------------------ section landings --- */

function buildSections(articles) {
  const written = [];

  SECTIONS.forEach(function (section) {
    const wanted = [section.title].concat(section.includes || []);

    const pool = articles
      .filter(function (article) {
        return wanted.indexOf(article.section) !== -1;
      })
      .sort(byNewest);

    if (!pool.length) {
      console.warn('  ! No articles for section "' + section.title + '" \u2014 page skipped.');
      return;
    }

    const lead = pool[0];
    const side = pool.slice(1, 4);
    const rows = pool.slice(4);

    const popular = (section.popular || [])
      .map(function (slug) {
        return pool.filter(function (article) { return article.slug === slug; })[0];
      })
      .filter(Boolean)
      .slice(0, 4);

    const mostRead = popular.length ? popular : pool.slice(0, 4);

    const hero = '<section class="page-hero">' +
      '<p class="kicker">Section</p>' +
      '<h1>' + escapeHtml(section.title) + '</h1>' +
      '<p class="page-hero__desc">' + escapeHtml(section.description) + '</p>' +
      '<div class="page-hero__meta">' +
      '<span>' + pool.length + (pool.length === 1 ? ' story' : ' stories') + '</span>' +
      '<span>Updated hourly</span>' +
      '<span><a class="hl" href="rss.xml">RSS feed</a></span>' +
      '</div></section>';

    const lede = '<section class="page-lede" aria-label="Lead story">' +
      leadCard(lead) +
      '<div class="page-lede__side">' +
      side.map(sideCard).join('') +
      '</div></section>';

    const storyList = rows.length
      ? rows.map(storyRow).join('')
      : '<div class="section-empty"><h2>More coverage coming</h2>' +
        '<p>This desk is building out its archive. Subscribe to The Briefing and you will get every new story the moment it publishes.</p></div>';

    const main = '<section class="section-shell">' +
      '<div class="section-main">' +
      '<div class="section-head">' +
      '<h2 class="section-title">Latest in ' + escapeHtml(section.title) + '</h2>' +
      '<a class="section-link" href="search.html?section=' + encodeURIComponent(section.title) + '">Search this desk</a>' +
      '</div>' + storyList +
      '<div class="more-from-section"><div class="more-from-section__head">' +
      '<h2>More from ' + escapeHtml(section.title) + '</h2>' +
      '<a class="section-link" href="search.html?section=' + encodeURIComponent(section.title) + '">Browse the archive \u2192</a>' +
      '</div></div>' +
      '</div>' +
      '<aside class="section-rail" aria-label="Most read in ' + escapeHtml(section.title) + '">' +
      '<div class="rail"><h2 class="rail-title">Most Read</h2><ol class="rail-list">' +
      mostRead.map(function (article, index) { return railItem(article, index + 1); }).join('') +
      '</ol></div>' +
      newsletterInline(section.title) +
      '</aside>' +
      '</section>';

    const output = pageHead({
      file: section.slug + '.html',
      title: section.title + ' \u2014 The Defense Outlook',
      description: section.description,
      extraCss: ['css/sections.css']
    }) + pageHeader(section.label) +
      '<main id="main" class="wrap">\n' + hero + lede + main + '</main>\n' +
      pageFooter();

    written.push(write(section.slug + '.html', output));
  });

  return written;
}

/* ------------------------------------------------------- chrome builder --- */

function buildChrome() {
  const changed = [];

  INSTITUTIONAL.forEach(function (file) {
    const fullPath = path.join(ROOT, file);
    if (!fs.existsSync(fullPath)) return;

    const source = fs.readFileSync(fullPath, 'utf8');
    const mainMatch = source.match(/<main[^>]*>([\s\S]*?)<\/main>/i);

    if (!mainMatch) {
      console.warn('  ! Skipping ' + file + ' \u2014 no <main> block found.');
      return;
    }

    const titleMatch = source.match(/<title>([\s\S]*?)<\/title>/i);
    const descMatch = source.match(/<meta name="description" content="([\s\S]*?)">/i);

    let title = titleMatch ? titleMatch[1].trim() : 'The Defense Outlook';
    const description = descMatch ? descMatch[1].trim() : '';

    title = title.replace(/\s*[\u2014\u2013-]\s*The Defense Outlook\s*$/i, '').trim();
    if (title && title !== 'The Defense Outlook') {
      title = title + ' \u2014 The Defense Outlook';
    }

    const output = pageHead({
      file: file,
      title: title,
      description: description
    }) + pageHeader(null) +
      '<main id="main" class="wrap">\n' + mainMatch[1].trim() + '\n</main>\n' +
      pageFooter();

    if (output !== source) {
      write(file, output);
      changed.push(file);
    }
  });

  return changed;
}

/* -------------------------------------------------------------- validation */

function validate(articles, sections) {
  const errors = [];
  const slugs = new Set();

  if (!Array.isArray(articles) || !articles.length) {
    return ['content/articles.json must be a non-empty array of article objects.'];
  }

  articles.forEach(function (article, index) {
    const label = 'article[' + index + ']' + (article && article.slug ? ' \u201c' + article.slug + '\u201d' : '');

    REQUIRED.forEach(function (field) {
      if (!article || !article[field] || !String(article[field]).trim()) {
        errors.push(label + ': missing required field "' + field + '".');
      }
    });

    if (article && article.slug) {
      if (slugs.has(article.slug)) {
        errors.push(label + ': duplicate slug \u201c' + article.slug + '\u201d.');
      }
      slugs.add(article.slug);
    }

    if (article && article.publishedAt && !toDate(article.publishedAt)) {
      errors.push(label + ': publishedAt is not a valid ISO date ("' + article.publishedAt + '").');
    }

    if (article && article.image && !fs.existsSync(path.join(ROOT, article.image))) {
      errors.push(label + ': image not found at "' + article.image + '".');
    }
  });

  if (!Array.isArray(sections) || !sections.length) {
    errors.push('content/sections.json must be a non-empty array of section objects.');
  } else {
    const seen = new Set();
    sections.forEach(function (section, index) {
      const label = 'section[' + index + ']';
      ['slug', 'title', 'label', 'description'].forEach(function (field) {
        if (!section || !section[field] || !String(section[field]).trim()) {
          errors.push(label + ': missing required field "' + field + '".');
        }
      });
      if (section && section.slug) {
        if (seen.has(section.slug)) errors.push(label + ': duplicate slug \u201c' + section.slug + '\u201d.');
        seen.add(section.slug);
      }
    });
  }

  return errors;
}

/* ------------------------------------------------------------ search index */

function buildSearchIndex(articles) {
  const index = articles.map(function (article) {
    return {
      title: article.title,
      url: article.url,
      section: article.section,
      kicker: article.kicker,
      dek: article.dek,
      author: article.author,
      date: isoDate(article.publishedAt),
      readTime: article.readTime,
      image: article.image,
      keywords: article.keywords
    };
  });

  return write('assets/search-index.json', JSON.stringify(index, null, 2) + '\n');
}

/* --------------------------------------------------------------------- rss */

function buildRss(articles) {
  const newest = articles.slice().sort(byNewest).slice(0, RSS_LIMIT);
  const lastBuild = newest.length ? rfc822(newest[0].publishedAt) : rfc822(new Date().toISOString());

  const items = newest.map(function (article) {
    const link = SITE + '/' + article.url;
    return [
      '    <item>',
      '      <title>' + escapeXml(article.title) + '</title>',
      '      <link>' + escapeXml(link) + '</link>',
      '      <guid isPermaLink="false">' + escapeXml(article.slug) + '</guid>',
      '      <pubDate>' + escapeXml(rfc822(article.publishedAt)) + '</pubDate>',
      '      <description>' + escapeXml(article.dek) + '</description>',
      '      <category>' + escapeXml(article.section) + '</category>',
      '    </item>'
    ].join('\n');
  }).join('\n\n');

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    '    <title>The Defense Outlook</title>',
    '    <link>' + SITE + '/</link>',
    '    <description>Independent reporting on security, strategy and the world.</description>',
    '    <language>en-us</language>',
    '    <lastBuildDate>' + lastBuild + '</lastBuildDate>',
    '    <atom:link href="' + SITE + '/rss.xml" rel="self" type="application/rss+xml"/>',
    '',
    items,
    '  </channel>',
    '</rss>',
    ''
  ].join('\n');

  return write('rss.xml', xml);
}

/* ----------------------------------------------------------------- sitemap */

function buildSitemap(articles) {
  const entries = [
    { loc: SITE + '/', priority: '1.0', changefreq: 'hourly' }
  ];

  SECTIONS.forEach(function (section) {
    entries.push({ loc: SITE + '/' + section.slug + '.html', priority: '0.9', changefreq: 'hourly' });
  });

  [
    ['live.html', '0.8', 'always'],
    ['author.html', '0.5', 'weekly'],
    ['about.html', '0.4', 'monthly'],
    ['careers.html', '0.4', 'monthly'],
    ['advertise.html', '0.4', 'monthly'],
    ['contact.html', '0.4', 'monthly'],
    ['editorial-standards.html', '0.4', 'monthly'],
    ['corrections.html', '0.4', 'monthly'],
    ['sources.html', '0.4', 'monthly'],
    ['tipline.html', '0.4', 'monthly'],
    ['terms.html', '0.3', 'yearly'],
    ['privacy.html', '0.3', 'yearly'],
    ['cookies.html', '0.3', 'yearly'],
    ['accessibility.html', '0.3', 'yearly']
  ].forEach(function (entry) {
    entries.push({ loc: SITE + '/' + entry[0], priority: entry[1], changefreq: entry[2] });
  });

  const seen = new Set();
  articles.slice().sort(byNewest).forEach(function (article) {
    const loc = SITE + '/' + article.url;
    if (seen.has(loc)) return;
    seen.add(loc);
    entries.push({ loc: loc, lastmod: isoDate(article.publishedAt), priority: '0.8', changefreq: 'weekly' });
  });

  const body = entries.map(function (entry) {
    const lines = ['  <url>', '    <loc>' + escapeXml(entry.loc) + '</loc>'];
    if (entry.lastmod) lines.push('    <lastmod>' + entry.lastmod + '</lastmod>');
    if (entry.changefreq) lines.push('    <changefreq>' + entry.changefreq + '</changefreq>');
    if (entry.priority) lines.push('    <priority>' + entry.priority + '</priority>');
    lines.push('  </url>');
    return lines.join('\n');
  }).join('\n');

  return write('sitemap.xml', [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    body,
    '</urlset>',
    ''
  ].join('\n'));
}

/* --------------------------------------------------------------------- run */

function normalizeArticleLinks(articles) {
  const utilityRoutes = {
    'Sign in': 'signin.html',
    'About': 'about.html',
    'Our journalists': 'author.html',
    'Careers': 'careers.html',
    'Advertise': 'advertise.html',
    'Editorial standards': 'editorial-standards.html',
    'Corrections policy': 'corrections.html',
    'Sources & methods': 'sources.html',
    'Tip line': 'tipline.html',
    'Terms of service': 'terms.html',
    'Privacy': 'privacy.html',
    'Cookie settings': 'cookies.html',
    'Accessibility': 'accessibility.html',
    'Contact': 'contact.html'
  };

  const htmlFiles = [];

  function walk(directory) {
    fs.readdirSync(directory, { withFileTypes: true }).forEach(function (entry) {
      if (entry.name === '.git' || entry.name === 'node_modules') return;
      const target = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(target);
      else if (entry.name.endsWith('.html')) htmlFiles.push(target);
    });
  }

  walk(ROOT);

  htmlFiles.forEach(function (file) {
    let html = fs.readFileSync(file, 'utf8');
    let changed = false;
    const relRoot = path.relative(path.dirname(file), ROOT).replace(/\\/g, '/');
    const rootPrefix = relRoot && relRoot !== '.' ? relRoot + '/' : '';

    html = html.replace(/<a\b([^>]*)href="#"([^>]*)>([\s\S]*?)<\/a>/g, function (full, before, after, inner) {
      const label = inner.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
      const aria = (before + after).match(/aria-label="([^"]+)"/);
      const ariaLabel = aria ? aria[1] : '';
      let destination = utilityRoutes[label] || utilityRoutes[ariaLabel];

      if (!destination && /\btag\b/.test(before + after) && label) {
        destination = 'search.html?q=' + encodeURIComponent(label);
      }
      if (!destination && ariaLabel === 'Marcus Hale on X') {
        destination = 'search.html?q=Marcus%20Hale';
      }
      if (!destination) return full;

      return '<a' + before + 'href="' + rootPrefix + destination + '"' + after + '>' + inner + '</a>';
    });

    articles.forEach(function (article) {
      if (!article.url || article.url === 'article.html') return;
      const plainTitle = String(article.title).replace(/&/g, '&amp;');
      if (html.indexOf(plainTitle) === -1) return;

      const relUrl = path.relative(path.dirname(file), path.join(ROOT, article.url))
        .replace(/\\/g, '/');

      html = html.replace(
        new RegExp('(<a\\b[^>]*\\bhref=")article\\.html("[^>]*>\\s*(?:<[^>]+>)*\\s*' +
          escapeRegExp(plainTitle) + '[\\s\\S]*?<\\/a>)', 'g'),
        '$1' + relUrl + '$2'
      );

      html = html.replace(
        new RegExp('(<a\\b[^>]*\\bhref=")article\\.html("[^>]*>[^<]*' +
          escapeRegExp(plainTitle) + '[^<]*</a>)', 'g'),
        '$1' + relUrl + '$2'
      );

      html = html.replace(/<article\b[^>]*>[\s\S]*?<\/article>/g, function (block) {
        const text = block
          .replace(/<[^>]*>/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/\s+/g, ' ');
        if (text.indexOf(article.title) === -1) return block;
        const rewritten = block.replace(/href="article\.html"/g, 'href="' + relUrl + '"');
        if (rewritten !== block) changed = true;
        return rewritten;
      });
    });

    if (html !== fs.readFileSync(file, 'utf8')) {
      fs.writeFileSync(file, html, 'utf8');
    }
  });
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function main() {
  const articles = readJson('content/articles.json');
  const sections = readJson('content/sections.json');
  const errors = validate(articles, sections);

  if (errors.length) {
    console.error('\nContent validation failed:\n');
    errors.forEach(function (error) { console.error('  \u2717 ' + error); });
    console.error('\nNothing was written. Fix the above and re-run.\n');
    process.exit(1);
  }

  SECTIONS = sections;

  const routedArticles = articles.map(function (article) {
    if (article.url && article.url !== 'article.html') return article;
    return Object.assign({}, article, { url: 'articles/' + article.slug + '.html' });
  });

  const sectionPages = buildSections(routedArticles);
  const feeds = [
    buildSearchIndex(routedArticles),
    buildRss(routedArticles),
    buildSitemap(routedArticles)
  ];
  const chrome = buildChrome();
  normalizeArticleLinks(routedArticles);

  console.log('\n  \u2713 Built ' + articles.length + ' articles across ' + sections.length + ' sections\n');

  console.log('  Section pages:');
  sectionPages.forEach(function (file) { console.log('    ' + file); });

  console.log('\n  Feeds:');
  feeds.forEach(function (file) { console.log('    ' + file); });

  if (chrome.length) {
    console.log('\n  Chrome normalised:');
    chrome.forEach(function (file) { console.log('    ' + file); });
  }

  console.log('');
}

main();

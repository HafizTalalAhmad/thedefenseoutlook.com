#!/usr/bin/env node
'use strict';

/**
 * The Defense Outlook — static site build
 *
 * One content file drives the generated artefacts:
 *
 *   content/articles.json ──> assets/search-index.json   (client-side search)
 *                        ├──> rss.xml                    (feed)
 *                        └──> sitemap.xml                (crawlers)
 *
 * It also normalises the shared chrome (head, header, footer) on every
 * template page, so a change to the masthead or footer propagates to the
 * whole site from one place. Page body content is never modified.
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

const SECTIONS = [
  { file: 'world.html', label: 'World' },
  { file: 'defense.html', label: 'Defense' },
  { file: 'politics.html', label: 'Politics' },
  { file: 'technology.html', label: 'Technology' },
  { file: 'intelligence.html', label: 'Intelligence' },
  { file: 'opinion.html', label: 'Opinion' },
  { file: 'analysis.html', label: 'Analysis' },
  { file: 'culture.html', label: 'Culture' }
];

const INSTITUTIONAL = [
  'live.html', 'about.html', 'careers.html', 'advertise.html', 'contact.html',
  'editorial-standards.html', 'corrections.html', 'sources.html', 'tipline.html',
  'terms.html', 'privacy.html', 'cookies.html', 'accessibility.html'
];

const STATIC_PAGES = [
  { loc: SITE + '/', priority: '1.0', changefreq: 'hourly' },
  { loc: SITE + '/world.html', priority: '0.9', changefreq: 'hourly' },
  { loc: SITE + '/defense.html', priority: '0.9', changefreq: 'hourly' },
  { loc: SITE + '/politics.html', priority: '0.9', changefreq: 'hourly' },
  { loc: SITE + '/technology.html', priority: '0.9', changefreq: 'hourly' },
  { loc: SITE + '/intelligence.html', priority: '0.9', changefreq: 'hourly' },
  { loc: SITE + '/opinion.html', priority: '0.9', changefreq: 'hourly' },
  { loc: SITE + '/analysis.html', priority: '0.9', changefreq: 'hourly' },
  { loc: SITE + '/culture.html', priority: '0.9', changefreq: 'hourly' },
  { loc: SITE + '/live.html', priority: '0.8', changefreq: 'always' },
  { loc: SITE + '/author.html', priority: '0.5', changefreq: 'weekly' },
  { loc: SITE + '/about.html', priority: '0.4', changefreq: 'monthly' },
  { loc: SITE + '/careers.html', priority: '0.4', changefreq: 'monthly' },
  { loc: SITE + '/advertise.html', priority: '0.4', changefreq: 'monthly' },
  { loc: SITE + '/contact.html', priority: '0.4', changefreq: 'monthly' },
  { loc: SITE + '/editorial-standards.html', priority: '0.4', changefreq: 'monthly' },
  { loc: SITE + '/corrections.html', priority: '0.4', changefreq: 'monthly' },
  { loc: SITE + '/sources.html', priority: '0.4', changefreq: 'monthly' },
  { loc: SITE + '/tipline.html', priority: '0.4', changefreq: 'monthly' },
  { loc: SITE + '/terms.html', priority: '0.3', changefreq: 'yearly' },
  { loc: SITE + '/privacy.html', priority: '0.3', changefreq: 'yearly' },
  { loc: SITE + '/cookies.html', priority: '0.3', changefreq: 'yearly' },
  { loc: SITE + '/accessibility.html', priority: '0.3', changefreq: 'yearly' }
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
    .concat(SECTIONS.map(function (s) { return { href: s.file, label: s.label }; }));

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
      return '<a href="' + s.file + '">' + s.label + '</a>';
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
    '<a href="index.html#newsletter">Newsletters</a></span>' +
    '</div></div></footer>\n' +
    '<button class="to-top" aria-label="Back to top">' + ICON.up + '</button>\n' +
    '<div class="toast" id="toast" role="status" aria-live="polite"></div>\n' +
    '<script src="js/app.js"></script>\n' +
    '</body>\n</html>\n';
}

/* ------------------------------------------------------- chrome builder --- */

function buildChrome() {
  const targets = SECTIONS.map(function (s) {
    return { file: s.file, nav: s.label, ogType: 'website' };
  }).concat(INSTITUTIONAL.map(function (file) {
    return { file: file, nav: null, ogType: 'website' };
  }));

  const changed = [];

  targets.forEach(function (target) {
    const fullPath = path.join(ROOT, target.file);
    if (!fs.existsSync(fullPath)) return;

    const source = fs.readFileSync(fullPath, 'utf8');

    const mainMatch = source.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
    if (!mainMatch) {
      console.warn('  ! Skipping ' + target.file + ' \u2014 no <main> block found.');
      return;
    }

    const titleMatch = source.match(/<title>([\s\S]*?)<\/title>/i);
    const descMatch = source.match(/<meta name="description" content="([\s\S]*?)">/i);

    let title = titleMatch ? titleMatch[1].trim() : 'The Defense Outlook';
    let description = descMatch ? descMatch[1].trim() : '';

    // Strip a redundant site suffix so the template can re-add it cleanly.
    title = title.replace(/\s*[\u2014\u2013-]\s*The Defense Outlook\s*$/i, '').trim();
    if (title && title !== 'The Defense Outlook') {
      title = title + ' \u2014 The Defense Outlook';
    }

    const output = pageHead({
      file: target.file,
      title: title,
      description: description,
      ogType: target.ogType
    }) + pageHeader(target.nav) +
      '<main id="main" class="wrap">\n' + mainMatch[1].trim() + '\n</main>\n' +
      pageFooter();

    if (output !== source) {
      write(target.file, output);
      changed.push(target.file);
    }
  });

  return changed;
}

/* -------------------------------------------------------------- validation */

function validate(articles) {
  const errors = [];
  const slugs = new Set();

  if (!Array.isArray(articles)) {
    return ['content/articles.json must be an array of article objects.'];
  }

  if (!articles.length) {
    errors.push('content/articles.json is empty \u2014 add at least one article.');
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
  const newest = articles
    .slice()
    .sort(function (a, b) {
      return (toDate(b.publishedAt) || 0) - (toDate(a.publishedAt) || 0);
    })
    .slice(0, RSS_LIMIT);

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
  const seen = new Set();
  const entries = STATIC_PAGES.slice();

  articles
    .slice()
    .sort(function (a, b) {
      return (toDate(b.publishedAt) || 0) - (toDate(a.publishedAt) || 0);
    })
    .forEach(function (article) {
      const loc = SITE + '/' + article.url;
      if (seen.has(loc)) return;
      seen.add(loc);
      entries.push({
        loc: loc,
        lastmod: isoDate(article.publishedAt),
        priority: '0.8',
        changefreq: 'weekly'
      });
    });

  const body = entries.map(function (entry) {
    const lines = [
      '  <url>',
      '    <loc>' + escapeXml(entry.loc) + '</loc>'
    ];
    if (entry.lastmod) lines.push('    <lastmod>' + entry.lastmod + '</lastmod>');
    if (entry.changefreq) lines.push('    <changefreq>' + entry.changefreq + '</changefreq>');
    if (entry.priority) lines.push('    <priority>' + entry.priority + '</priority>');
    lines.push('  </url>');
    return lines.join('\n');
  }).join('\n');

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    body,
    '</urlset>',
    ''
  ].join('\n');

  return write('sitemap.xml', xml);
}

/* --------------------------------------------------------------------- run */

function main() {
  const articles = readJson('content/articles.json');
  const errors = validate(articles);

  if (errors.length) {
    console.error('\nContent validation failed:\n');
    errors.forEach(function (error) {
      console.error('  \u2717 ' + error);
    });
    console.error('\nNothing was written. Fix the above and re-run.\n');
    process.exit(1);
  }

  const feeds = [
    buildSearchIndex(articles),
    buildRss(articles),
    buildSitemap(articles)
  ];

  const chrome = buildChrome();

  const sections = {};
  articles.forEach(function (article) {
    sections[article.section] = (sections[article.section] || 0) + 1;
  });

  console.log('\n  \u2713 Built ' + articles.length + ' articles\n');
  feeds.forEach(function (file) {
    console.log('    ' + file);
  });

  if (chrome.length) {
    console.log('\n  \u2713 Normalised chrome on ' + chrome.length + ' pages\n');
    chrome.forEach(function (file) {
      console.log('    ' + file);
    });
  }

  console.log('\n  Sections:');
  Object.keys(sections).sort().forEach(function (name) {
    console.log('    ' + name + ' (' + sections[name] + ')');
  });
  console.log('');
}

main();

#!/usr/bin/env node
'use strict';

/**
 * The Defense Outlook — static site build
 *
 * One content file drives three generated artefacts:
 *
 *   content/articles.json ──> assets/search-index.json   (client-side search)
 *                        ├──> rss.xml                    (feed)
 *                        └──> sitemap.xml                (crawlers)
 *
 * Nothing else is generated. Edit content/articles.json, run `npm run build`,
 * commit the three output files. No dependencies beyond Node itself.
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

/**
 * Every page that should appear in the sitemap.
 *
 * `search.html`, `404.html` and `signin.html` are deliberately absent —
 * they carry noindex and should never be crawled as landing pages.
 */
const STATIC_PAGES = [
  // Front page
  { loc: SITE + '/', priority: '1.0', changefreq: 'hourly' },

  // Section landings
  { loc: SITE + '/world.html', priority: '0.9', changefreq: 'hourly' },
  { loc: SITE + '/defense.html', priority: '0.9', changefreq: 'hourly' },
  { loc: SITE + '/politics.html', priority: '0.9', changefreq: 'hourly' },
  { loc: SITE + '/technology.html', priority: '0.9', changefreq: 'hourly' },
  { loc: SITE + '/intelligence.html', priority: '0.9', changefreq: 'hourly' },
  { loc: SITE + '/opinion.html', priority: '0.9', changefreq: 'hourly' },
  { loc: SITE + '/analysis.html', priority: '0.9', changefreq: 'hourly' },
  { loc: SITE + '/culture.html', priority: '0.9', changefreq: 'hourly' },

  // Live coverage
  { loc: SITE + '/live.html', priority: '0.8', changefreq: 'always' },

  // People and archive
  { loc: SITE + '/author.html', priority: '0.5', changefreq: 'weekly' },

  // Institutional
  { loc: SITE + '/about.html', priority: '0.4', changefreq: 'monthly' },
  { loc: SITE + '/careers.html', priority: '0.4', changefreq: 'monthly' },
  { loc: SITE + '/advertise.html', priority: '0.4', changefreq: 'monthly' },
  { loc: SITE + '/contact.html', priority: '0.4', changefreq: 'monthly' },
  { loc: SITE + '/editorial-standards.html', priority: '0.4', changefreq: 'monthly' },
  { loc: SITE + '/corrections.html', priority: '0.4', changefreq: 'monthly' },
  { loc: SITE + '/sources.html', priority: '0.4', changefreq: 'monthly' },
  { loc: SITE + '/tipline.html', priority: '0.4', changefreq: 'monthly' },

  // Legal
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
  console.error('\n  ✗ ' + message + '\n');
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

/* -------------------------------------------------------------- validation */

function validate(articles) {
  const errors = [];
  const slugs = new Set();

  if (!Array.isArray(articles)) {
    return ['content/articles.json must be an array of article objects.'];
  }

  if (!articles.length) {
    errors.push('content/articles.json is empty — add at least one article.');
  }

  articles.forEach(function (article, index) {
    const label = 'article[' + index + ']' + (article && article.slug ? ' “' + article.slug + '”' : '');

    REQUIRED.forEach(function (field) {
      if (!article || !article[field] || !String(article[field]).trim()) {
        errors.push(label + ': missing required field "' + field + '".');
      }
    });

    if (article && article.slug) {
      if (slugs.has(article.slug)) {
        errors.push(label + ': duplicate slug “' + article.slug + '”.');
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
      console.error('  ✗ ' + error);
    });
    console.error('\nNothing was written. Fix the above and re-run.\n');
    process.exit(1);
  }

  const outputs = [
    buildSearchIndex(articles),
    buildRss(articles),
    buildSitemap(articles)
  ];

  const sections = {};
  articles.forEach(function (article) {
    sections[article.section] = (sections[article.section] || 0) + 1;
  });

  console.log('\n  ✓ Built ' + articles.length + ' articles\n');
  outputs.forEach(function (file) {
    console.log('    ' + file);
  });

  console.log('\n  Sections:');
  Object.keys(sections).sort().forEach(function (name) {
    console.log('    ' + name + ' (' + sections[name] + ')');
  });
  console.log('');
}

main();

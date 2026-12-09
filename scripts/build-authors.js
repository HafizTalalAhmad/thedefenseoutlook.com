#!/usr/bin/env node
'use strict';

/**
 * The Defense Outlook — correspondent pages
 *
 * Groups content/articles.json by author and emits:
 *   author.html            index of every correspondent (linked from every footer)
 *   authors/<slug>.html    one profile page per correspondent
 *
 * Usage:  npm run build      (chained after scripts/build-articles.js)
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://thedefenseoutlook.com';

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8'));
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugify(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function initials(name) {
  return String(name).split(/\s+/).filter(Boolean).slice(0, 2)
    .map(function (part) { return part.charAt(0).toUpperCase(); }).join('');
}

function readableDate(value) {
  const d = new Date(value);
  if (isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(d);
  } catch (err) {
    return '';
  }
}

function byNewest(a, b) {
  return new Date(b.publishedAt) - new Date(a.publishedAt);
}

/* ---------------------------------------------------------- chrome bits --- */

function head(title, description, file, depth) {
  const prefix = depth ? '../' : '';
  return '<!doctype html>\n<html lang="en" data-theme="light">\n<head>\n' +
    '<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<title>' + escapeHtml(title) + '</title>\n' +
    '<meta name="description" content="' + escapeHtml(description) + '">\n' +
    '<meta name="theme-color" content="#fbfaf7">\n' +
    '<link rel="canonical" href="' + SITE + '/' + file + '">\n' +
    '<meta property="og:type" content="profile">\n' +
    '<meta property="og:site_name" content="The Defense Outlook">\n' +
    '<meta property="og:title" content="' + escapeHtml(title) + '">\n' +
    '<meta property="og:description" content="' + escapeHtml(description) + '">\n' +
    '<meta property="og:url" content="' + SITE + '/' + file + '">\n' +
    '<meta property="og:image" content="' + SITE + '/assets/img/og.png">\n' +
    '<meta property="og:image:width" content="1200">\n' +
    '<meta property="og:image:height" content="630">\n' +
    '<meta property="og:image:type" content="image/png">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<meta name="twitter:image" content="' + SITE + '/assets/img/og.png">\n' +
    '<link rel="icon" href="' + prefix + 'assets/img/favicon.svg" type="image/svg+xml">\n' +
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n' +
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Newsreader:ital,opsz,wght@0,6..72,300;0,6..72,400;0,6..72,500;0,6..72,600;0,6..72,700;1,6..72,400;1,6..72,500&family=Playfair+Display:wght@700;900&display=swap">\n' +
    '<link rel="stylesheet" href="' + prefix + 'css/styles.css">\n' +
    '<link rel="stylesheet" href="' + prefix + 'css/pages.css">\n' +
    '<script>(function(){try{var s=localStorage.getItem("tdo-theme");document.documentElement.setAttribute("data-theme",s||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"));}catch(e){}})();</script>\n' +
    '</head>\n';
}

function header(prefix, active) {
  const items = [
    ['index.html', 'Home'], ['world.html', 'World'], ['defense.html', 'Defense'],
    ['politics.html', 'Politics'], ['technology.html', 'Technology'],
    ['intelligence.html', 'Intelligence'], ['opinion.html', 'Opinion'],
    ['analysis.html', 'Analysis'], ['culture.html', 'Culture']
  ];

  const nav = items.map(function (item) {
    const current = active === item[1] ? ' aria-current="page"' : '';
    return '<li><a href="' + prefix + item[0] + '"' + current + '>' + item[1] + '</a></li>';
  }).join('');

  return '<body>\n' +
    '<a class="skip-link" href="#main">Skip to main content</a>\n' +
    '<header class="site-header">\n' +
    '<div class="utility-bar"><div class="wrap utility-inner">' +
    '<div class="utility-left"><span id="today-date">The Defense Outlook</span>' +
    '<span class="dot-sep" aria-hidden="true">\u2022</span>' +
    '<span>Security, strategy and world affairs</span></div>' +
    '<div class="utility-right"><a href="' + prefix + 'live.html">Briefings</a>' +
    '<a href="' + prefix + 'index.html#newsletter">Newsletter status</a>' +
    '<a href="' + prefix + 'signin.html">Sign in</a>' +
    '<button class="icon-btn js-theme" aria-label="Toggle dark mode">' +
    '<svg class="icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/></svg>' +
    '<svg class="icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 6.6 6.6 0 0 0 20 14.5z"/></svg>' +
    '</button></div></div></div>\n' +
    '<div class="wrap masthead">' +
    '<div class="mast-left"><a class="icon-btn" href="' + prefix + 'index.html" aria-label="Back to the front page">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5M11 6l-6 6 6 6"/></svg></a></div>' +
    '<p class="brand"><a class="brand-link" href="' + prefix + 'index.html">' +
    '<span class="brand-eyebrow">Fictional sample archive</span>' +
    '<span class="brand-word">The Defense Outlook</span>' +
    '<span class="brand-tag">Illustrative profiles, not real correspondents</span>' +
    '</a></p>' +
    '<div class="mast-right"><a class="icon-btn" href="' + prefix + 'search.html" aria-label="Search the archive">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4.2-4.2"/></svg></a></div></div>\n' +
    '<nav class="primary-nav" aria-label="Primary sections"><div class="wrap nav-inner">' +
    '<ul class="nav-list">' + nav + '</ul></div></nav>\n' +
    '</header>\n';
}

function footer(prefix) {
  return '<footer class="site-footer"><div class="wrap">' +
    '<div class="footer-grid">' +
    '<div class="footer-brand"><span class="footer-word">The Defense Outlook</span>' +
    '<p>Fictional sample contributors for the site archive. These are not real people or current reporting.</p></div>' +
    '<div class="footer-col"><h4>Sections</h4>' +
    '<a href="' + prefix + 'world.html">World</a><a href="' + prefix + 'defense.html">Defense</a>' +
    '<a href="' + prefix + 'politics.html">Politics</a><a href="' + prefix + 'technology.html">Technology</a>' +
    '<a href="' + prefix + 'intelligence.html">Intelligence</a><a href="' + prefix + 'opinion.html">Opinion</a>' +
    '<a href="' + prefix + 'analysis.html">Analysis</a><a href="' + prefix + 'culture.html">Culture</a></div>' +
    '<div class="footer-col"><h4>Company</h4><a href="' + prefix + 'about.html">About</a>' +
    '<a href="' + prefix + 'author.html">Our journalists</a><a href="' + prefix + 'careers.html">Careers</a>' +
    '<a href="' + prefix + 'advertise.html">Advertise</a><a href="' + prefix + 'contact.html">Contact</a></div>' +
    '<div class="footer-col"><h4>Standards</h4>' +
    '<a href="' + prefix + 'editorial-standards.html">Editorial standards</a>' +
    '<a href="' + prefix + 'corrections.html">Corrections policy</a>' +
    '<a href="' + prefix + 'sources.html">Sources &amp; methods</a>' +
    '<a href="' + prefix + 'tipline.html">Tip line</a></div>' +
    '<div class="footer-col"><h4>Legal</h4><a href="' + prefix + 'terms.html">Terms of service</a>' +
    '<a href="' + prefix + 'privacy.html">Privacy</a><a href="' + prefix + 'cookies.html">Cookie settings</a>' +
    '<a href="' + prefix + 'accessibility.html">Accessibility</a></div></div>' +
    '<div class="footer-bottom"><span>\u00a9 <span id="year">2025</span> The Defense Outlook. All rights reserved.</span>' +
    '<span class="footer-links"><a href="' + prefix + 'rss.xml">RSS</a>' +
    '<a href="' + prefix + 'contact.html">Contact</a>' +
    '<a href="' + prefix + 'search.html">Search</a></span></div></div></footer>\n' +
    '<button class="to-top" aria-label="Back to top">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>\n' +
    '<div class="toast" id="toast" role="status" aria-live="polite"></div>\n' +
    '<script src="' + prefix + 'js/app.js"></script>\n' +
    '</body>\n</html>\n';
}

/* -------------------------------------------------------------- helpers --- */

function primaryDesk(stories) {
  const counts = {};
  stories.forEach(function (story) {
    counts[story.section] = (counts[story.section] || 0) + 1;
  });
  return Object.keys(counts).sort(function (a, b) {
    return counts[b] - counts[a];
  })[0] || 'Defense';
}

function deskSection(desk) {
  return desk === 'Strategy' ? 'analysis' : String(desk).toLowerCase();
}

function storyRow(story, prefix) {
  return '<article class="article-row">' +
    '<a class="article-row__media" href="' + prefix + escapeHtml(story.url) + '">' +
    '<img src="' + prefix + escapeHtml(story.image) + '" alt="" loading="lazy" width="1600" height="900"></a>' +
    '<div><p class="kicker"><a href="' + prefix + deskSection(story.section) + '.html">' +
    escapeHtml(story.kicker) + '</a></p>' +
    '<h3><a class="hl" href="' + prefix + escapeHtml(story.url) + '">' +
    escapeHtml(story.title) + '</a></h3>' +
    '<p>' + escapeHtml(story.dek) + '</p>' +
    '<span class="meta">' + escapeHtml(readableDate(story.publishedAt)) +
    ' \u00b7 ' + escapeHtml(story.readTime) + '</span></div></article>';
}

/* ----------------------------------------------------------------- pages --- */

function authorPage(author, stories) {
  const slug = slugify(author);
  const desk = primaryDesk(stories);
  const initialsText = initials(author);
  const years = stories.map(function (story) {
    return new Date(story.publishedAt).getFullYear();
  });
  const since = Math.min.apply(null, years);

  const title = author + ' \u2014 Sample contributor \u2014 The Defense Outlook';
  const description = 'Fictional sample contributor profile for ' + author +
    ', with illustrative ' + desk.toLowerCase() + ' archive stories.';

  const body = '<main id="main" class="wrap">\n' +
    '<aside class="sample-archive-notice" role="note"><strong>Fictional sample profile.</strong> Names, biographies and story listings are illustrative examples, not real correspondents or reporting. See <a href="../live.html">source-linked briefings</a> for current updates.</aside>' +
    '<section class="author-hero">' +
    '<span class="avatar avatar-xl" aria-hidden="true">' + escapeHtml(initialsText) + '</span>' +
    '<div><p class="kicker">Sample correspondent</p>' +
    '<h1>' + escapeHtml(author) + '</h1>' +
    '<p class="author-hero__role">Sample contributor \u00b7 ' + escapeHtml(desk) + '</p>' +
    '<p class="author-hero__bio">This fictional profile and its linked stories are illustrative content for the site archive, not real reporting.</p>' +
    '</div></section>\n' +
    '<div class="author-stats">' +
    '<div class="author-stat"><span class="num">' + stories.length + '</span><span class="lbl">Stories</span></div>' +
    '<div class="author-stat"><span class="num">' + escapeHtml(String(since)) + '</span><span class="lbl">First published</span></div>' +
    '<div class="author-stat"><span class="num">' + escapeHtml(desk) + '</span><span class="lbl">Primary desk</span></div>' +
    '</div>\n' +
    '<section class="section" aria-labelledby="author-latest">' +
    '<div class="section-head"><h2 class="section-title" id="author-latest">Latest from ' +
    escapeHtml(author) + '</h2>' +
    '<a class="section-link" href="../' + deskSection(desk) + '.html">All ' +
    escapeHtml(desk) + '</a></div>' +
    stories.map(function (story) { return storyRow(story, '../'); }).join('') +
    '</section>\n</main>\n';

  return head(title, description, 'authors/' + slug + '.html', true) +
    header('../', null) + body + footer('../');
}

function indexPage(groups) {
  const title = 'Sample contributor profiles \u2014 The Defense Outlook';
  const description = 'Fictional sample contributors and illustrative stories in the site archive.';

  const cards = groups.map(function (group) {
    const slug = slugify(group.author);
    const desk = primaryDesk(group.stories);
    return '<article class="card">' +
      '<div class="head"><span class="avatar avatar-xl" aria-hidden="true">' +
      escapeHtml(initials(group.author)) + '</span></div>' +
      '<p class="kicker">' + escapeHtml(desk) + '</p>' +
      '<h3 class="card-title"><a class="hl" href="authors/' + escapeHtml(slug) + '.html">' +
      escapeHtml(group.author) + '</a></h3>' +
      '<p class="card-summary">' + escapeHtml(group.stories[0].dek) + '</p>' +
      '<p class="card-meta">' + group.stories.length +
      (group.stories.length === 1 ? ' story' : ' stories') + '</p></article>';
  }).join('');

  const body = '<main id="main" class="wrap">\n' +
    '<aside class="sample-archive-notice" role="note"><strong>Fictional sample profiles.</strong> Names, biographies and story listings are illustrative examples, not real correspondents or reporting. See <a href="live.html">source-linked briefings</a> for current updates.</aside>' +
    '<section class="page-hero"><p class="kicker">Sample archive</p>' +
    '<h1>Sample contributor profiles</h1>' +
    '<p class="page-hero__desc">Illustrative correspondent and columnist profiles linked to fictional sample stories.</p>' +
    '<div class="page-hero__meta"><span>' + groups.length + ' correspondents</span>' +
    '<span><a class="hl" href="editorial-standards.html">Editorial standards</a></span></div></section>\n' +
    '<section class="section" aria-labelledby="correspondents-title">' +
    '<div class="section-head"><h2 class="section-title" id="correspondents-title">Correspondents</h2>' +
    '<a class="section-link" href="author.html">Columnists</a></div>' +
    '<div class="grid-3">' + cards + '</div></section>\n</main>\n';

  return head(title, description, 'author.html', false) +
    header('', null) + body + footer('');
}

/* -------------------------------------------------------------------- run */

function main() {
  const articles = readJson('content/articles.json');

  const byAuthor = {};
  articles.forEach(function (article) {
    if (!byAuthor[article.author]) byAuthor[article.author] = [];
    byAuthor[article.author].push(article);
  });

  const groups = Object.keys(byAuthor).sort(function (a, b) {
    return byAuthor[b].length - byAuthor[a].length;
  }).map(function (author) {
    return { author: author, stories: byAuthor[author].sort(byNewest) };
  });

  fs.mkdirSync(path.join(ROOT, 'authors'), { recursive: true });

  groups.forEach(function (group) {
    const target = path.join(ROOT, 'authors', slugify(group.author) + '.html');
    fs.writeFileSync(target, authorPage(group.author, group.stories), 'utf8');
    console.log('    authors/' + slugify(group.author) + '.html  (' + group.stories.length + ' stories)');
  });

  fs.writeFileSync(path.join(ROOT, 'author.html'), indexPage(groups), 'utf8');
  console.log('    author.html  (index of ' + groups.length + ' correspondents)');

  console.log('  \u2713 Generated ' + groups.length + ' correspondent page' +
    (groups.length === 1 ? '' : 's') + ' plus the index\n');
}

main();

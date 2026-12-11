#!/usr/bin/env node
'use strict';

/**
 * The Defense Outlook — article pages
 *
 * Any article in content/articles.json that carries a `body` array gets its
 * own page at articles/<slug>.html. Articles without a body keep linking to
 * the shared long-read template, so nothing breaks while the archive is
 * being written.
 *
 * Opinion columns are rendered with a distinct treatment so that commentary
 * is never mistaken for reported news.
 *
 * Usage:  npm run build      (chained after scripts/build.js)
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

function isoDate(value) {
  const d = new Date(value);
  return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

function readableDate(value) {
  const d = new Date(value);
  if (isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(d);
  } catch (err) {
    return isoDate(value);
  }
}

function bylineInitials(name) {
  return String(name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(function (part) { return part.charAt(0).toUpperCase(); })
    .join('');
}

/* Must match slugify() in scripts/build-authors.js so that byline links
   resolve to the pages that script emits. */
function authorSlug(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function sectionRoute(section) {
  var value = String(section).toLowerCase();
  return value === 'strategy' ? 'analysis' : value;
}

/* ------------------------------------------------------------- fragments --- */

function bodyHtml(article) {
  const paragraphs = (article.body || []).map(function (paragraph) {
    if (typeof paragraph !== 'string') return '';
    if (paragraph.indexOf('## ') === 0) {
      return '<h2>' + escapeHtml(paragraph.slice(3)) + '</h2>';
    }
    if (paragraph.indexOf('> ') === 0) {
      return '<blockquote class="pull-quote">' + escapeHtml(paragraph.slice(2)) + '</blockquote>';
    }
    return '<p>' + escapeHtml(paragraph) + '</p>';
  }).join('\n\n');

  return '<div class="article-body">' + paragraphs + '</div>';
}

function relatedHtml(article, articles) {
  const related = articles
    .filter(function (other) {
      return other.slug !== article.slug && other.section === article.section;
    })
    .slice(0, 3);

  if (!related.length) return '';

  return '<section class="section more-from" aria-labelledby="related-title">' +
    '<div class="section-head"><h2 class="section-title" id="related-title">More from ' +
    escapeHtml(article.section) + '</h2><a class="section-link" href="../' +
    escapeHtml(sectionRoute(article.section)) + '.html">All coverage</a></div>' +
    '<div class="grid-3">' +
    related.map(function (other) {
      return '<article class="card">' +
        '<a class="card-media" href="../' + escapeHtml(other.url) + '">' +
        '<img src="../' + escapeHtml(other.image) + '" alt="" loading="lazy" width="1600" height="900"></a>' +
        '<p class="kicker">' + escapeHtml(other.kicker) + '</p>' +
        '<h3 class="card-title"><a class="hl" href="../' + escapeHtml(other.url) + '">' +
        escapeHtml(other.title) + '</a></h3>' +
        '<p class="card-meta">By ' + escapeHtml(other.author) + ' \u00b7 ' +
        escapeHtml(other.readTime) + '</p></article>';
    }).join('') +
    '</div></section>';
}

function page(article, articles) {
  const canonical = SITE + '/articles/' + article.slug + '.html';
  const initials = bylineInitials(article.author);
  const authorUrl = '../authors/' + authorSlug(article.author) + '.html';
  const isOpinion = String(article.section).toLowerCase() === 'opinion';
  const bodyClass = isOpinion ? 'page-article is-opinion' : 'page-article';

  const opinionFlag = isOpinion
    ? '<p class="opinion-flag">Opinion</p>'
    : '';

  const opinionNote = isOpinion
    ? '<p class="opinion-note"><strong>The views expressed are the author\u2019s own.</strong> ' +
      'This column is commentary and does not represent the editorial position of The Defense Outlook. ' +
      'Our reporting and our opinion are produced separately and held to different standards \u2014 ' +
      'see our <a href="../editorial-standards.html">editorial standards</a>.</p>'
    : '';

  return '<!doctype html>\n<html lang="en" data-theme="light">\n<head>\n' +
    '<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<title>' + escapeHtml(article.title) + ' \u2014 The Defense Outlook</title>\n' +
    '<meta name="description" content="' + escapeHtml(article.dek) + '">\n' +
    '<meta name="theme-color" content="#fbfaf7">\n' +
    '<link rel="canonical" href="' + canonical + '">\n' +
    '<meta property="og:type" content="article">\n' +
    '<meta property="og:site_name" content="The Defense Outlook">\n' +
    '<meta property="og:title" content="' + escapeHtml(article.title) + '">\n' +
    '<meta property="og:description" content="' + escapeHtml(article.dek) + '">\n' +
    '<meta property="og:url" content="' + canonical + '">\n' +
    '<meta property="og:image" content="' + SITE + '/assets/img/og.png">\n' +
    '<meta property="og:image:width" content="1200">\n' +
    '<meta property="og:image:height" content="630">\n' +
    '<meta property="og:image:type" content="image/png">\n' +
    '<meta property="article:published_time" content="' + escapeHtml(article.publishedAt) + '">\n' +
    '<meta property="article:section" content="' + escapeHtml(article.section) + '">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<meta name="twitter:image" content="' + SITE + '/assets/img/og.png">\n' +
    '<link rel="icon" href="../assets/img/favicon.svg" type="image/svg+xml">\n' +
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n' +
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Newsreader:ital,opsz,wght@0,6..72,300;0,6..72,400;0,6..72,500;0,6..72,600;0,6..72,700;1,6..72,400;1,6..72,500&family=Playfair+Display:wght@700;900&display=swap">\n' +
    '<link rel="stylesheet" href="../css/styles.css">\n' +
    '<link rel="stylesheet" href="../css/pages.css">\n' +
    (isOpinion ? '<link rel="stylesheet" href="../css/opinion.css">\n' : '') +
    '<script>(function(){try{var s=localStorage.getItem("tdo-theme");document.documentElement.setAttribute("data-theme",s||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"));}catch(e){}})();</script>\n' +
    '</head>\n' +
    '<body class="' + bodyClass + '">\n' +
    '<a class="skip-link" href="#main">Skip to main content</a>\n' +
    '<div class="progress" aria-hidden="true"><span></span></div>\n' +
    '<header class="site-header">\n' +
    '<div class="utility-bar"><div class="wrap utility-inner">' +
    '<div class="utility-left"><span id="today-date">The Defense Outlook</span>' +
    '<span class="dot-sep" aria-hidden="true">\u2022</span>' +
    '<span>Security, strategy and world affairs</span></div>' +
    '<div class="utility-right"><a href="../live.html">Briefings</a>' +
    '<a href="../index.html#newsletter">Newsletter status</a>' +
    '<a href="../signin.html">Sign in</a>' +
    '<button class="icon-btn js-theme" aria-label="Toggle dark mode">' +
    '<svg class="icon-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/></svg>' +
    '<svg class="icon-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 6.6 6.6 0 0 0 20 14.5z"/></svg>' +
    '</button></div></div></div>\n' +
    '<div class="wrap masthead">' +
    '<div class="mast-left"><a class="icon-btn" href="../index.html" aria-label="Back to the front page">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5M11 6l-6 6 6 6"/></svg></a></div>' +
    '<p class="brand"><a class="brand-link" href="../index.html">' +
    '<span class="brand-eyebrow">Fictional sample archive</span>' +
    '<span class="brand-word">The Defense Outlook</span>' +
    '<span class="brand-tag">Illustrative stories, not current reporting</span>' +
    '</a></p>' +
    '<div class="mast-right"><a class="icon-btn" href="../search.html" aria-label="Search the archive">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4.2-4.2"/></svg></a></div></div>\n' +
    '<nav class="primary-nav" aria-label="Primary sections"><div class="wrap nav-inner"><ul class="nav-list">' +
    '<li><a href="../index.html">Home</a></li>' +
    '<li><a href="../world.html">World</a></li>' +
    '<li><a href="../defense.html">Defense</a></li>' +
    '<li><a href="../politics.html">Politics</a></li>' +
    '<li><a href="../technology.html">Technology</a></li>' +
    '<li><a href="../intelligence.html">Intelligence</a></li>' +
    '<li><a href="../opinion.html">Opinion</a></li>' +
    '<li><a href="../analysis.html">Analysis</a></li>' +
    '<li><a href="../culture.html">Culture</a></li>' +
    '</ul></div></nav>\n' +
    '</header>\n' +
    '<main id="main" class="wrap">\n' +
    '<aside class="sample-archive-notice" role="note"><strong>Fictional sample article.</strong> This story and its named contributors are illustrative examples, not current reporting. See <a href="../live.html">source-linked briefings</a> for current updates.</aside>' +
    '<div class="article-layout">' +
    '<div class="article-main">' +
    '<header class="article-head">' +
    '<p class="kicker"><a href="../' + escapeHtml(sectionRoute(article.section)) + '.html">' +
    escapeHtml(article.kicker) + '</a><span class="sep" aria-hidden="true"></span>' +
    '<span class="muted">' + escapeHtml(article.section) + '</span></p>' +
    opinionFlag +
    '<h1 class="article-title">' + escapeHtml(article.title) + '</h1>' +
    '<p class="article-deck">' + escapeHtml(article.dek) + '</p>' +
    '<div class="article-byline">' +
    '<span class="avatar avatar-lg" aria-hidden="true">' + escapeHtml(initials) + '</span>' +
    '<div class="byline-id"><span class="byline-name"><a class="hl" href="' +
    escapeHtml(authorUrl) + '">' + escapeHtml(article.author) + '</a></span>' +
    '<span class="byline-role">' + (isOpinion ? 'Columnist' : escapeHtml(article.section) + ' desk') + '</span></div>' +
    '<span class="dot" aria-hidden="true"></span>' +
    '<span>' + escapeHtml(readableDate(article.publishedAt)) + '</span>' +
    '<span class="dot" aria-hidden="true"></span>' +
    '<span>' + escapeHtml(article.readTime) + ' read</span>' +
    '</div>' +
    '<div class="article-actions">' +
    '<button class="share-btn js-share" type="button" aria-label="Share this article">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.9l7.6-4.3M8.2 13.1l7.6 4.3"/></svg><span>Share</span></button>' +
    '<button class="share-btn" id="copy-link" type="button" aria-label="Copy link to this article">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13.5a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.5 1.5"/><path d="M14 10.5a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5"/></svg><span>Copy link</span></button>' +
    '<button class="share-btn" id="print-article" type="button" aria-label="Print this article">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7"/></svg><span>Print</span></button>' +
    '</div></header>\n' +
    '<figure class="article-figure">' +
    '<img src="../' + escapeHtml(article.image) + '" alt="" width="1600" height="900">' +
    '<figcaption>' + escapeHtml(article.kicker) + ' \u00b7 Illustration: The Defense Outlook</figcaption></figure>\n' +
    bodyHtml(article) +
    opinionNote +
    '<div class="article-tags"><span class="tags-label">Tags</span>' +
    String(article.keywords).split(/\s+/).filter(function (word) {
      return word.length > 4;
    }).slice(0, 4).map(function (word) {
      return '<a class="tag" href="../search.html?q=' + encodeURIComponent(word) + '">' +
        escapeHtml(word.charAt(0).toUpperCase() + word.slice(1)) + '</a>';
    }).join('') + '</div>' +
    '</div>' +
    '<aside class="article-rail">' +
    '<div class="rail-block"><h2 class="rail-title">Sample picks</h2><ol class="rail-list">' +
    articles.slice().sort(function (a, b) {
      return new Date(b.publishedAt) - new Date(a.publishedAt);
    }).filter(function (other) { return other.slug !== article.slug; })
      .slice(0, 4).map(function (other, index) {
        return '<li><span class="rank">' + (index + 1) + '</span><div>' +
          '<h3><a class="hl" href="../' + escapeHtml(other.url) + '">' +
          escapeHtml(other.title) + '</a></h3>' +
          '<span class="meta">' + escapeHtml(other.section) + ' \u00b7 ' +
          escapeHtml(other.readTime) + '</span></div></li>';
      }).join('') + '</ol></div>' +
    '</aside></div>' +
    relatedHtml(article, articles) +
    '</main>\n' +
    '<footer class="site-footer"><div class="wrap">' +
    '<div class="footer-bottom"><span>\u00a9 <span id="year">2025</span> The Defense Outlook. All rights reserved.</span>' +
    '<span class="footer-links"><a href="../rss.xml">RSS</a>' +
    '<a href="../contact.html">Contact</a>' +
    '<a href="../search.html">Search</a></span></div></div></footer>\n' +
    '<button class="to-top" aria-label="Back to top">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>\n' +
    '<div class="toast" id="toast" role="status" aria-live="polite"></div>\n' +
    '<script src="../js/app.js?v=article-nav-2"></script>\n' +
    '</body>\n</html>\n';
}

function main() {
  const articles = readJson('content/articles.json').map(function (article) {
    const copy = Object.assign({}, article);
    if (!copy.url || copy.url === 'article.html') {
      copy.url = 'articles/' + copy.slug + '.html';
    }
    if (!Array.isArray(copy.body) || !copy.body.length) {
      copy.body = [copy.dek];
    }
    return copy;
  });

  fs.mkdirSync(path.join(ROOT, 'articles'), { recursive: true });

  articles.forEach(function (article) {
    const target = path.join(ROOT, 'articles', article.slug + '.html');
    fs.writeFileSync(target, page(article, articles), 'utf8');
    console.log('    articles/' + article.slug + '.html');
  });

  console.log('  \u2713 Generated ' + articles.length + ' article page' +
    (articles.length === 1 ? '' : 's') + '\n');
}

main();

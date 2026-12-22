#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://thedefenseoutlook.com';
const { validateCollection: validate } = require('../admin/editor-core.js');

function readJson(file) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isoDate(value) {
  const d = new Date(value);
  return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

function reviewedLabel(value) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(new Date(value)) + ' UTC';
}

function sourceLinks(sources) {
  return sources.map(function (source) {
    return '<a href="' + escapeHtml(source.url) + '" target="_blank" rel="noopener noreferrer">' +
      escapeHtml(source.name) + '</a>';
  }).join(' · ');
}

// Optional extended reporting is plain text, escaped before rendering.
function storyBody(briefing) {
  if (!briefing.body || !briefing.body.length) return '';
  return '<div class="briefing-story">' + briefing.body.map(function (paragraph) {
    if (paragraph.startsWith('## ')) return '<h3>' + escapeHtml(paragraph.slice(3)) + '</h3>';
    if (paragraph.startsWith('> ')) return '<blockquote>' + escapeHtml(paragraph.slice(2)) + '</blockquote>';
    return '<p>' + escapeHtml(paragraph) + '</p>';
  }).join('') + '</div>';
}

function briefingCard(briefing, compact) {
  const heading = compact ? 'h3' : 'h2';
  return '<article class="briefing-card" id="' + escapeHtml(briefing.slug) + '">' +
    '<p class="kicker">' + escapeHtml(briefing.topic) + '</p>' +
    '<' + heading + ' class="briefing-title">' + escapeHtml(briefing.title) + '</' + heading + '>' +
    '<p class="briefing-summary">' + escapeHtml(briefing.summary) + '</p>' +
    storyBody(briefing) +
    '<p class="briefing-meta">Reviewed ' + escapeHtml(reviewedLabel(briefing.reviewedAt)) + '</p>' +
    '<p class="briefing-sources"><span>Sources:</span> ' + sourceLinks(briefing.sources) + '</p>' +
    '</article>';
}

/* ------------------------------------------------------------------------
   Homepage: BBC-style top story.
   The first briefing becomes the dominant lead — the largest headline on
   the page and the page's single h1 — and the remaining briefings sit in
   a secondary rail. The sample-archive lede below renders as h2 so the
   first heading in the outline is the page's primary story.
   ------------------------------------------------------------------------ */
function homeBriefings(briefings) {
  const lead = briefings[0];
  const rest = briefings.slice(1);

  const leadHtml =
    '<article class="briefing-lead" id="' + escapeHtml(lead.slug) + '">' +
    '<p class="kicker">' + escapeHtml(lead.topic) + '</p>' +
    '<h1 class="briefing-lead__title"><a class="hl" href="live.html#' + escapeHtml(lead.slug) + '">' +
    escapeHtml(lead.title) + '</a></h1>' +
    '<p class="briefing-lead__summary">' + escapeHtml(lead.summary) + '</p>' +
    '<p class="briefing-meta">Reviewed ' + escapeHtml(reviewedLabel(lead.reviewedAt)) +
    ' · <a class="hl" href="live.html#' + escapeHtml(lead.slug) + '">Read the briefing</a></p>' +
    '<p class="briefing-sources"><span>Sources:</span> ' + sourceLinks(lead.sources) + '</p>' +
    '</article>';

  const railHtml = rest.map(function (briefing) {
    return '<li class="briefings-rail__item">' +
      '<p class="kicker">' + escapeHtml(briefing.topic) + '</p>' +
      '<h3><a class="hl" href="live.html#' + escapeHtml(briefing.slug) + '">' +
      escapeHtml(briefing.title) + '</a></h3>' +
      '</li>';
  }).join('');

  const rail = rest.length
    ? '<aside class="briefings-rail" aria-label="More briefings">' +
      '<h2 class="rail-title">More briefings</h2>' +
      '<ul class="briefings-rail__list">' + railHtml + '</ul>' +
      '<a class="section-link" href="live.html">All briefings \u2192</a>' +
      '</aside>'
    : '';

  return '<section class="source-briefings top-story" aria-label="Current source-linked briefings">' +
    '<div class="briefings-lead-grid">' +
    leadHtml +
    rail +
    '</div>' +
    '<p class="briefings-note">Original summaries with links to source reporting. Not a real-time feed.</p>' +
    '</section>';
}

/* ------------------------------------------------------------------------
   Live page: key developments box.
   A numbered catch-up list at the top of the page — the BBC live-page
   pattern — so a returning reader grasps the state of play in seconds
   without reading every card. Each item anchors to its briefing below.
   ------------------------------------------------------------------------ */
function keyDevelopments(briefings) {
  const items = briefings.slice(0, 4).map(function (briefing) {
    return '<li><a href="#' + escapeHtml(briefing.slug) + '">' +
      escapeHtml(briefing.title) + '</a></li>';
  }).join('');

  return '<section class="key-developments" aria-labelledby="key-dev-title">' +
    '<h2 class="key-developments__title" id="key-dev-title">Key developments</h2>' +
    '<ol class="key-developments__list">' + items + '</ol>' +
    '<p class="key-developments__meta">Reviewed ' +
    escapeHtml(reviewedLabel(briefings[0].reviewedAt)) + ' · Not a live wire</p>' +
    '</section>';
}

function liveBriefings(briefings) {
  return '<section class="page-hero"><p class="kicker">Source-linked, manually updated</p>' +
    '<h1>News briefings</h1>' +
    '<p class="page-hero__desc">Original summaries of selected reports, with links to the publishers. This page is not a live wire; check each source for the latest developments.</p>' +
    '<p class="briefings-note">Last reviewed ' + escapeHtml(reviewedLabel(briefings[0].reviewedAt)) + '.</p></section>' +
    keyDevelopments(briefings) +
    '<section class="section live-briefings" aria-label="Current source-linked briefings">' +
    briefings.map(function (briefing) {
      return briefingCard(briefing, false);
    }).join('') + '</section>';
}

function tickerItems(briefings) {
  return briefings.map(function (briefing) {
    return '<span class="ticker-item"><a class="hl" href="live.html#' +
      escapeHtml(briefing.slug) + '">' + escapeHtml(briefing.title) + '</a></span>';
  }).join('\n');
}

/* ---------------------------------------------------------- search index --- */

/*
 * Appends briefings to the search index written by scripts/build.js.
 * Briefings go first so that current, source-linked content outranks the
 * fictional sample archive. Re-running this script is idempotent: previous
 * briefing entries are removed before the new ones are written.
 */
function buildSearchIndex(briefings) {
  const target = path.join(ROOT, 'assets/search-index.json');

  let existing = [];
  try {
    existing = JSON.parse(fs.readFileSync(target, 'utf8'));
  } catch (err) {
    existing = [];
  }
  if (!Array.isArray(existing)) existing = [];

  const retained = existing.filter(function (item) {
    return item && item.kind !== 'briefing';
  });

  const entries = briefings.map(function (briefing) {
    return {
      title: briefing.title,
      url: 'live.html#' + briefing.slug,
      section: 'Briefings',
      kicker: briefing.topic,
      dek: briefing.summary,
      author: 'The Defense Outlook',
      date: isoDate(briefing.reviewedAt),
      readTime: briefing.sources.map(function (source) {
        return source.name;
      }).join(', '),
      image: 'assets/img/og.png',
      keywords: [briefing.topic, briefing.title, briefing.summary].concat(briefing.body || []).join(' '),
      kind: 'briefing',
      sources: briefing.sources
    };
  });

  const merged = entries.concat(retained);
  fs.writeFileSync(target, JSON.stringify(merged, null, 2) + '\n', 'utf8');

  return merged.length;
}

function replaceMarkedRegion(source, start, end, content, file) {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end);
  if (startIndex === -1 || endIndex === -1 || endIndex < startIndex) {
    throw new Error(file + ': required generated-content markers are missing or out of order.');
  }
  return source.slice(0, startIndex + start.length) + '\n' + content + '\n' + source.slice(endIndex);
}

function write(file, content) {
  fs.writeFileSync(path.join(ROOT, file), content, 'utf8');
}

function buildRss(briefings) {
  const items = briefings.map(function (briefing) {
    const source = briefing.sources[0];
    return [
      '    <item>',
      '      <title>' + escapeXml(briefing.title) + '</title>',
      '      <link>' + SITE + '/live.html#' + escapeXml(briefing.slug) + '</link>',
      '      <guid isPermaLink="false">' + escapeXml(briefing.slug) + '</guid>',
      '      <pubDate>' + new Date(briefing.reviewedAt).toUTCString() + '</pubDate>',
      '      <description>' + escapeXml(briefing.summary) + '</description>',
      '      <source url="' + escapeXml(source.url) + '">' + escapeXml(source.name) + '</source>',
      '    </item>'
    ].join('\n');
  }).join('\n\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    '  <channel>',
    '    <title>The Defense Outlook — Source-linked briefings</title>',
    '    <link>' + SITE + '/live.html</link>',
    '    <description>Manually curated original summaries with links to approved publishers. Not a live feed.</description>',
    '    <language>en-us</language>',
    '    <lastBuildDate>' + new Date(briefings[0].reviewedAt).toUTCString() + '</lastBuildDate>',
    '',
    items,
    '  </channel>',
    '</rss>',
    ''
  ].join('\n');
}

function main() {
  const briefings = readJson('content/briefings.json');
  const errors = validate(briefings);
  if (errors.length) {
    errors.forEach(function (error) { console.error('  ✗ ' + error); });
    process.exit(1);
  }

  const index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const indexWithBriefings = replaceMarkedRegion(
    index,
    '<!-- HOME_BRIEFINGS_START -->',
    '<!-- HOME_BRIEFINGS_END -->',
    homeBriefings(briefings),
    'index.html'
  );
  // The newer homepage navigation intentionally omits the ticker.
  // Keep supporting the earlier layout when both markers exist, and fail
  // clearly if a template has only one marker rather than silently corrupt it.
  const hasTickerStart = indexWithBriefings.includes('<!-- TICKER_ITEMS_START -->');
  const hasTickerEnd = indexWithBriefings.includes('<!-- TICKER_ITEMS_END -->');
  if (hasTickerStart !== hasTickerEnd) {
    throw new Error('index.html: incomplete ticker markers.');
  }
  const indexWithTicker = hasTickerStart ? replaceMarkedRegion(
    indexWithBriefings,
    '<!-- TICKER_ITEMS_START -->',
    '<!-- TICKER_ITEMS_END -->',
    tickerItems(briefings),
    'index.html'
  ) : indexWithBriefings;

  const live = fs.readFileSync(path.join(ROOT, 'live.html'), 'utf8');
  const liveWithBriefings = replaceMarkedRegion(
    live,
    '<!-- LIVE_BRIEFINGS_START -->',
    '<!-- LIVE_BRIEFINGS_END -->',
    liveBriefings(briefings),
    'live.html'
  );

  write('index.html', indexWithTicker);
  write('live.html', liveWithBriefings);
  write('rss.xml', buildRss(briefings));

  const indexed = buildSearchIndex(briefings);

  console.log('  ✓ Built ' + briefings.length + ' source-linked briefings, live page, and RSS feed');
  console.log('  ✓ Homepage lead (h1): "' + briefings[0].title + '"');
  console.log('  ✓ Key developments box: ' + Math.min(briefings.length, 4) + ' items');
  console.log('  ✓ Search index now holds ' + indexed + ' entries (' +
    briefings.length + ' briefings first)');
}

main();

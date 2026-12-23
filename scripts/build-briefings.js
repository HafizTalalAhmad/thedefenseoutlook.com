#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://thedefenseoutlook.com';
const C = require('../admin/editor-core.js');
const { validateCollection: validate } = C;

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

function photo(p, prefix='') {
  return p.image ? '<figure class="editorial-photo"><img src="'+prefix+escapeHtml(p.image.path)+'" alt="'+escapeHtml(p.image.alt)+'" loading="lazy"><figcaption>'+escapeHtml(p.image.credit)+'</figcaption></figure>' : '';
}
function category(p) {
  return p.publication ? escapeHtml(C.label(p.publication.type)+' · '+C.label(p.publication.section)+' · '+p.topic) : escapeHtml(p.topic);
}
function titleLink(p) {
  return '<a class="hl" href="'+escapeHtml(C.publicURL(p))+'">'+escapeHtml(p.title)+'</a>';
}
function briefingCard(briefing, compact) {
  const heading = compact ? 'h3' : 'h2';
  return '<article class="briefing-card" id="' + escapeHtml(briefing.slug) + '">' +
    '<p class="kicker">' + category(briefing) + '</p>' +
    '<' + heading + ' class="briefing-title">' + titleLink(briefing) + '</' + heading + '>' +
    photo(briefing) + '<p class="briefing-summary">' + escapeHtml(briefing.summary) + '</p>' +
    (compact?'':storyBody(briefing)) +
    '<p class="briefing-meta">'+escapeHtml(briefing.publication?.author || 'The Defense Outlook')+' · Reviewed ' + escapeHtml(reviewedLabel(briefing.reviewedAt)) + '</p>' +
    (compact?'':'<p class="briefing-sources"><span>Sources:</span> ' + sourceLinks(briefing.sources) + '</p>') + '</article>';
}
function homeBriefings(briefings, showTicker) {
  const entries=briefings.map((p,i)=>({p,pub:C.publicationFor(p,i)}));
  const lead=entries.find(x=>x.pub.home==='lead')?.p;
  const featured=entries.filter(x=>x.pub.home==='featured').map(x=>x.p);
  const latest=entries.filter(x=>x.pub.home==='latest').map(x=>x.p).sort((a,b)=>Date.parse(b.reviewedAt)-Date.parse(a.reviewedAt));
  const breaking=entries.filter(x=>x.pub.ticker).map(x=>x.p);
  const leadHtml=lead?'<article class="briefing-lead" id="'+escapeHtml(lead.slug)+'"><p class="kicker">'+category(lead)+'</p><h1 class="briefing-lead__title">'+titleLink(lead)+'</h1>'+photo(lead)+'<p class="briefing-lead__summary">'+escapeHtml(lead.summary)+'</p><p class="briefing-meta">Reviewed '+escapeHtml(reviewedLabel(lead.reviewedAt))+' · <a class="hl" href="'+escapeHtml(C.publicURL(lead))+'">Read the story</a></p><p class="briefing-sources"><span>Sources:</span> '+sourceLinks(lead.sources)+'</p></article>':'<h1 class="briefing-lead__title">The Defense Outlook</h1>';
  const rail=featured.length?'<aside class="briefings-rail" aria-label="Featured stories"><h2 class="rail-title">Featured stories</h2><ul class="briefings-rail__list">'+featured.map(p=>'<li class="briefings-rail__item"><p class="kicker">'+category(p)+'</p><h3>'+titleLink(p)+'</h3>'+photo(p)+'</li>').join('')+'</ul></aside>':'';
  return '<section class="source-briefings top-story" aria-label="Current reporting">'+
    (showTicker&&breaking.length?'<div class="editorial-breaking" aria-label="Breaking news"><strong>Breaking news</strong> '+tickerItems(breaking)+'</div>':'')+
    '<div class="briefings-lead-grid">'+leadHtml+rail+'</div>'+
    (latest.length?'<section class="section" aria-label="Latest news"><h2>Latest news</h2><div class="briefings-grid">'+latest.map(p=>briefingCard(p,true)).join('')+'</div></section>':'')+
    '<p class="briefings-note">Original reporting and summaries with links to source reporting. Not a real-time feed.</p></section>';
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
    (briefings.length?'<p class="briefings-note">Last reviewed ' + escapeHtml(reviewedLabel(briefings[0].reviewedAt)) + '.</p>':'<p>No current briefings selected.</p>')+'</section>' +
    (briefings.length?keyDevelopments(briefings):'') +
    '<section class="section live-briefings" aria-label="Current source-linked briefings">' +
    briefings.map(function (briefing) {
      return briefingCard(briefing, false);
    }).join('') + '</section>';
}

function tickerItems(briefings) {
  return briefings.map(function (briefing) {
    return '<span class="ticker-item">' + titleLink(briefing) + '</span>';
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
      url: C.publicURL(briefing),
      section: briefing.publication ? C.label(briefing.publication.section) : 'Briefings',
      kicker: briefing.topic,
      dek: briefing.summary,
      author: briefing.publication?.author || 'The Defense Outlook',
      date: isoDate(briefing.reviewedAt),
      readTime: briefing.sources.map(function (source) {
        return source.name;
      }).join(', '),
      image: briefing.image?.path || 'assets/img/og.png',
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
      '      <link>' + SITE + '/' + escapeXml(C.publicURL(briefing)) + '</link>',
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
    (briefings.length?'    <lastBuildDate>' + new Date(Math.max(...briefings.map(p=>Date.parse(p.reviewedAt)))).toUTCString() + '</lastBuildDate>':''),
    '',
    items,
    '  </channel>',
    '</rss>',
    ''
  ].join('\n');
}

// Generate real story pages in a separate namespace from the fictional archive.
function buildArticles(briefings, template) {
  const dir=path.join(ROOT,'articles');fs.mkdirSync(dir,{recursive:true});
  const prefix='../';
  const header=template.match(/<header class="site-header">[\s\S]*?<\/header>/)?.[0] || '<header><a href="index.html">The Defense Outlook</a></header>';
  const footer=template.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)?.[0] || '';
  const relative=html=>html.replace(/(href|src)="(?!https?:|#|mailto:|\/)([^"]+)"/g,(_,a,v)=>a+'="'+prefix+v+'"').replace(/ aria-current="page"/g,'');
  const sampleFile=path.join(ROOT,'content/articles.json');
  const samples=fs.existsSync(sampleFile)?readJson('content/articles.json'):[];
  briefings.forEach((p,i)=>{
    if(Array.isArray(samples)&&samples.some(a=>a.slug==='news-'+p.slug))throw Error('Article URL conflicts with sample archive: '+p.slug);
    if(p.image){
      const data=fs.readFileSync(path.join(ROOT,p.image.path));
      if(data.length>450000 || !C.validImageData(data.toString('base64')))throw Error('Invalid featured image for '+p.slug);
    }
    const pub=C.publicationFor(p,i), url=SITE+'/'+C.articleURL(p), title=escapeHtml(p.title), summary=escapeHtml(p.summary);
    const html='<!doctype html><html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+title+' — The Defense Outlook</title><meta name="description" content="'+summary+'"><link rel="canonical" href="'+url+'"><meta property="og:type" content="article"><meta property="og:title" content="'+title+'"><meta property="og:description" content="'+summary+'"><meta property="og:url" content="'+url+'"><meta property="og:image" content="'+SITE+'/'+escapeHtml(p.image?.path||'assets/img/og.png')+'"><link rel="icon" href="../assets/img/favicon.svg"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&amp;family=Newsreader:ital,opsz,wght@0,6..72,300;0,6..72,400;0,6..72,600;1,6..72,400&amp;family=Playfair+Display:wght@700;900&amp;display=swap"><link rel="stylesheet" href="../css/styles.css"><link rel="stylesheet" href="../css/pages.css"><script>(function(){try{document.documentElement.dataset.theme=localStorage.getItem("tdo-theme")||"dark"}catch(e){}})();</script></head><body>'+relative(header)+'<main id="main" class="wrap"><section class="source-briefings editorial-article"><p class="kicker"><a href="../'+pub.section+'.html">'+escapeHtml(C.label(pub.section))+'</a> · '+escapeHtml(C.label(pub.type))+' · '+escapeHtml(p.topic)+'</p><h1 class="briefing-lead__title">'+title+'</h1><p class="briefing-meta">By '+escapeHtml(pub.author)+' · Reviewed '+escapeHtml(reviewedLabel(p.reviewedAt))+'</p>'+photo(p,prefix)+'<p class="briefing-lead__summary">'+summary+'</p>'+(pub.type==='opinion'?'<p class="briefings-note">Opinion — the views expressed are those of the author.</p>':'')+storyBody(p)+'<p class="briefing-sources"><span>Sources:</span> '+sourceLinks(p.sources)+'</p><p><a class="section-link" href="../'+pub.section+'.html">More '+escapeHtml(C.label(pub.section))+' stories →</a></p></section></main>'+relative(footer)+'<script src="../js/app.js"></script></body></html>';
    write(C.articleURL(p),html);
  });
}
function buildSections(briefings) {
  for(const section of C.SECTIONS){
    const file=section+'.html', target=path.join(ROOT,file);
    if(!fs.existsSync(target))continue; // isolated build fixtures may omit unrelated pages
    let html=fs.readFileSync(target,'utf8').replace(/<!-- REAL_REPORTING_START -->[\s\S]*?<!-- REAL_REPORTING_END -->\n?/g,'');
    const entries=briefings.filter((p,i)=>C.publicationFor(p,i).section===section).sort((a,b)=>Date.parse(b.reviewedAt)-Date.parse(a.reviewedAt));
    if(entries.length){
      const region='<!-- REAL_REPORTING_START -->\n<section class="section" aria-label="Current reporting"><h2>Current '+escapeHtml(C.label(section))+' reporting</h2><div class="briefings-grid">'+entries.map(p=>briefingCard(p,true)).join('')+'</div></section>\n<h2>Fictional sample archive</h2>\n<!-- REAL_REPORTING_END -->\n';
      html=html.replace(/(<section class="page-hero">[\s\S]*?<\/section>)/,'$1'+region).replace('<p class="kicker">Sample archive</p>','<p class="kicker">Section</p>');
    }
    write(file,html);
  }
}
function buildSitemap(briefings){
  const file=path.join(ROOT,'sitemap.xml');
  if(!fs.existsSync(file))return;
  const xml=fs.readFileSync(file,'utf8').replace(/<!-- EDITORIAL_ARTICLES_START -->[\s\S]*?<!-- EDITORIAL_ARTICLES_END -->\n?/g,'');
  const urls=briefings.map(p=>'  <url><loc>'+SITE+'/'+escapeXml(C.articleURL(p))+'</loc><lastmod>'+isoDate(p.reviewedAt)+'</lastmod></url>').join('\n');
  write('sitemap.xml',xml.replace('</urlset>','<!-- EDITORIAL_ARTICLES_START -->\n'+urls+'\n<!-- EDITORIAL_ARTICLES_END -->\n</urlset>'));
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
    homeBriefings(briefings,!index.includes('<!-- TICKER_ITEMS_START -->')),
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
  const breaking = briefings.filter((p,i)=>C.publicationFor(p,i).ticker);
  let indexWithTicker = hasTickerStart ? replaceMarkedRegion(
    indexWithBriefings,
    '<!-- TICKER_ITEMS_START -->',
    '<!-- TICKER_ITEMS_END -->',
    tickerItems(breaking),
    'index.html'
  ) : indexWithBriefings;
  // The homepage can use the existing header ticker or the inline fallback.
  // The header version must carry the same breaking-news label and must not
  // present an empty "Live" strip when no editor has selected breaking news.
  if (hasTickerStart) {
    indexWithTicker = indexWithTicker
      .replace(/<div class="ticker" aria-label="(?:Latest headlines ticker|Breaking news ticker)"(?: hidden)?>/,
        '<div class="ticker" aria-label="Breaking news ticker"'+(breaking.length?'':' hidden')+'>')
      .replace(/(<span class="ticker-label">[\s\S]*?<\/span>)(?:Live|Breaking news)(<\/span>)/,
        '$1Breaking news$2');
  }

  const live = fs.readFileSync(path.join(ROOT, 'live.html'), 'utf8');
  const liveWithBriefings = replaceMarkedRegion(
    live,
    '<!-- LIVE_BRIEFINGS_START -->',
    '<!-- LIVE_BRIEFINGS_END -->',
    liveBriefings(briefings.filter((p,i)=>C.publicationFor(p,i).live)),
    'live.html'
  );

  write('index.html', indexWithTicker);
  write('live.html', liveWithBriefings);
  write('rss.xml', buildRss(briefings.filter((p,i)=>C.publicationFor(p,i).rss)));
  buildArticles(briefings,fs.existsSync(path.join(ROOT,'world.html'))?fs.readFileSync(path.join(ROOT,'world.html'),'utf8'):index);
  buildSections(briefings);
  buildSitemap(briefings);

  const indexed = buildSearchIndex(briefings);

  console.log('  ✓ Built ' + briefings.length + ' source-linked briefings, live page, and RSS feed');
  console.log('  ✓ Publication placements applied');
  console.log('  ✓ Key developments box: ' + Math.min(briefings.length, 4) + ' items');
  console.log('  ✓ Search index now holds ' + indexed + ' entries (' +
    briefings.length + ' briefings first)');
}

main();

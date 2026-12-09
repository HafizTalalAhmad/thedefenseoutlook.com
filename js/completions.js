/* The Defense Outlook — static link routing and reading aids.
 *
 * Two responsibilities, both progressive enhancement:
 *   1. Rewrite hrefs for links authored as placeholders (href="#") so every
 *      page can share one header and footer.
 *   2. Build a table of contents on long prose pages.
 *
 * It must never inject navigation markup: the header, footer and section
 * lists are authored in the HTML so the page is complete before JS runs.
 */
(function () {
  'use strict';

  var sectionRoutes = {
    'Home': 'index.html', 'World': 'world.html', 'Defense': 'defense.html',
    'Defense & Security': 'defense.html', 'Politics': 'politics.html',
    'Technology': 'technology.html', 'Intelligence': 'intelligence.html',
    'Opinion': 'opinion.html', 'Analysis': 'analysis.html', 'Culture': 'culture.html'
  };

  var utilityRoutes = {
    'About': 'about.html', 'Contributor profiles': 'author.html',
    'Our journalists': 'author.html', 'Careers': 'careers.html',
    'Marcus Hale on X': 'search.html?q=Marcus%20Hale',
    'Advertise': 'advertise.html', 'Editorial standards': 'editorial-standards.html',
    'Corrections policy': 'corrections.html', 'Corrections': 'corrections.html',
    'Sources & methods': 'sources.html', 'Tip line': 'tipline.html', 'Send a tip': 'tipline.html',
    'Terms of service': 'terms.html', 'Terms': 'terms.html', 'Privacy': 'privacy.html',
    'Cookie settings': 'cookies.html', 'Accessibility': 'accessibility.html',
    'Contact': 'contact.html', 'Sign in': 'signin.html',
    'Briefings': 'live.html', 'Live updates': 'live.html'
  };

  function textOf(el) {
    return (el.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  var currentFile = window.location.pathname.split('/').pop() || 'index.html';
  var inArticles = window.location.pathname.indexOf('/articles/') !== -1;
  var base = inArticles ? '../' : '';

  /* Route the section links in the header and the mobile drawer. */
  document.querySelectorAll('.primary-nav a, .drawer-list a').forEach(function (link) {
    var label = textOf(link);
    var destination = sectionRoutes[label];
    if (destination) link.setAttribute('href', base + destination);
    if (destination && destination === currentFile) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  /* Route footer and utility links that are authored as placeholders. */
  document.querySelectorAll('a[href="#"], .footer-col a, .footer-links a').forEach(function (link) {
    var label = textOf(link);
    var destination = sectionRoutes[label] || utilityRoutes[label];
    if (destination) link.setAttribute('href', base + destination);
  });

  /* Topic tags resolve to a pre-filtered archive search. */
  document.querySelectorAll('a.tag, .tag-cloud a').forEach(function (link) {
    var label = textOf(link);
    if (label) link.setAttribute('href', base + 'search.html?q=' + encodeURIComponent(label));
  });

  /* Resolve legacy article.html links by their visible title. */
  var legacyLinks = Array.prototype.slice.call(document.querySelectorAll('a[href="article.html"]'));
  if (legacyLinks.length) {
    fetch(base + 'assets/search-index.json')
      .then(function (response) { return response.ok ? response.json() : []; })
      .then(function (index) {
        legacyLinks.forEach(function (link) {
          var label = textOf(link);
          var match = index.filter(function (article) {
            return String(article.title).trim() === label;
          })[0];
          if (match) link.setAttribute('href', base + match.url);
        });
      })
      .catch(function () {});
  }

  /* -----------------------------------------------------------------------
     Table of contents
     Built only on prose pages: three or more section headings and no story
     rows. Section landings and the front page are left alone.
     ----------------------------------------------------------------------- */
  (function buildContents() {
    var main = document.querySelector('main');
    if (!main || document.body.classList.contains('page-home') ||
        main.querySelector('.article-row, .page-lede, .source-briefings, .live-briefings')) return;

    var headings = Array.prototype.slice.call(main.querySelectorAll('h2'))
      .filter(function (heading) { return textOf(heading).length > 0; });

    if (headings.length < 3) return;

    var list = headings.map(function (heading, index) {
      var id = 'section-' + (index + 1);
      heading.id = id;
      return '<li><a href="#' + id + '">' + escapeHtml(textOf(heading)) + '</a></li>';
    }).join('');

    var nav = document.createElement('nav');
    nav.className = 'toc';
    nav.setAttribute('aria-labelledby', 'toc-title');
    nav.innerHTML = '<p class="toc__title" id="toc-title">On this page</p>' +
      '<ol class="toc__list">' + list + '</ol>';

    headings[0].parentNode.insertBefore(nav, headings[0]);

    var stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = base + 'css/reading.css';
    document.head.appendChild(stylesheet);
  })();

  /* Article reading aids load on the article template only. */
  if (document.querySelector('.article-body')) {
    var articleScript = document.createElement('script');
    articleScript.src = base + 'js/article-enhancements.js?v=article-nav-2';
    articleScript.defer = true;
    document.body.appendChild(articleScript);
  }
})();

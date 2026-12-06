/* The Defense Outlook — static link routing and section helpers.
 *
 * This file only rewrites hrefs for links that are authored as placeholders
 * (href="#") so that every page can use one shared header and footer. It must
 * never inject navigation markup: the header, footer and section lists are
 * authored in the HTML so the page is complete before JavaScript runs.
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
    'About': 'about.html', 'Our journalists': 'author.html', 'Careers': 'careers.html',
    'Advertise': 'advertise.html', 'Editorial standards': 'editorial-standards.html',
    'Corrections policy': 'corrections.html', 'Corrections': 'corrections.html',
    'Sources & methods': 'sources.html', 'Tip line': 'tipline.html', 'Send a tip': 'tipline.html',
    'Terms of service': 'terms.html', 'Terms': 'terms.html', 'Privacy': 'privacy.html',
    'Cookie settings': 'cookies.html', 'Accessibility': 'accessibility.html',
    'Contact': 'contact.html', 'Sign in': 'signin.html', 'Live updates': 'live.html'
  };

  function textOf(el) {
    return (el.textContent || '').replace(/\s+/g, ' ').trim();
  }

  var currentFile = window.location.pathname.split('/').pop() || 'index.html';

  /* Route the section links in the header and the mobile drawer. */
  document.querySelectorAll('.primary-nav a, .drawer-list a').forEach(function (link) {
    var label = textOf(link);
    var destination = sectionRoutes[label];
    if (destination) link.setAttribute('href', destination);
    if (destination && destination === currentFile) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  /* Route footer and utility links that are authored as placeholders. */
  document.querySelectorAll('a[href="#"], .footer-col a, .footer-links a').forEach(function (link) {
    var label = textOf(link);
    var destination = sectionRoutes[label] || utilityRoutes[label];
    if (destination) link.setAttribute('href', destination);
  });

  /* Topic tags resolve to a pre-filtered archive search. */
  document.querySelectorAll('a.tag, .tag-cloud a').forEach(function (link) {
    var label = textOf(link);
    if (label) link.setAttribute('href', 'search.html?q=' + encodeURIComponent(label));
  });

  /* Article reading aids load on the article template only. */
  if (document.querySelector('.article-body')) {
    var articleScript = document.createElement('script');
    articleScript.src = 'js/article-enhancements.js';
    articleScript.defer = true;
    document.body.appendChild(articleScript);
  }
})();

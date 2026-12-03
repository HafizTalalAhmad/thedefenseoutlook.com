/* The Defense Outlook — route placeholder and section links to published pages. */
(function () {
  'use strict';
  var routes = {
    'About': 'about.html', 'Our journalists': 'author.html', 'Careers': 'careers.html',
    'Advertise': 'advertise.html', 'Editorial standards': 'editorial-standards.html',
    'Corrections policy': 'corrections.html', 'Sources & methods': 'sources.html',
    'Tip line': 'tipline.html', 'Terms of service': 'terms.html', 'Privacy': 'privacy.html',
    'Cookie settings': 'cookies.html', 'Accessibility': 'accessibility.html',
    'Contact': 'contact.html', 'Sign in': 'signin.html', 'Live updates': 'live.html'
  };
  var sectionRoutes = {
    'World': 'world.html', 'Defense': 'defense.html', 'Defense & Security': 'defense.html',
    'Politics': 'politics.html', 'Technology': 'technology.html',
    'Intelligence': 'intelligence.html', 'Opinion': 'opinion.html',
    'Analysis': 'analysis.html', 'Culture': 'culture.html'
  };

  document.querySelectorAll('.primary-nav a, .drawer-list a').forEach(function (link) {
    var label = (link.textContent || '').replace(/\s+/g, ' ').trim();
    if (sectionRoutes[label]) link.setAttribute('href', sectionRoutes[label]);
  });
  document.querySelectorAll('a[href="#"]').forEach(function (link) {
    var label = (link.textContent || '').replace(/\s+/g, ' ').trim();
    if (routes[label]) link.setAttribute('href', routes[label]);
  });
  document.querySelectorAll('a.tag, .tag-cloud a').forEach(function (link) {
    var label = (link.textContent || '').trim();
    if (label) link.setAttribute('href', 'search.html?q=' + encodeURIComponent(label));
  });
})();

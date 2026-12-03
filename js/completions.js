/* The Defense Outlook — navigation compatibility and route helper. */
(function () {
  'use strict';

  var sectionRoutes = {
    'Home': 'index.html',
    'World': 'world.html',
    'Defense': 'defense.html',
    'Defense & Security': 'defense.html',
    'Politics': 'politics.html',
    'Technology': 'technology.html',
    'Intelligence': 'intelligence.html',
    'Opinion': 'opinion.html',
    'Analysis': 'analysis.html',
    'Culture': 'culture.html'
  };
  var utilityRoutes = {
    'About': 'about.html',
    'Our journalists': 'author.html',
    'Careers': 'careers.html',
    'Advertise': 'advertise.html',
    'Editorial standards': 'editorial-standards.html',
    'Corrections policy': 'corrections.html',
    'Corrections': 'corrections.html',
    'Sources & methods': 'sources.html',
    'Tip line': 'tipline.html',
    'Send a tip': 'tipline.html',
    'Terms of service': 'terms.html',
    'Terms': 'terms.html',
    'Privacy': 'privacy.html',
    'Cookie settings': 'cookies.html',
    'Accessibility': 'accessibility.html',
    'Contact': 'contact.html',
    'Sign in': 'signin.html',
    'Live updates': 'live.html'
  };

  function labelOf(link) {
    return (link.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function setCurrentNavigation() {
    var currentFile = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.primary-nav a, .drawer-list a').forEach(function (link) {
      var label = labelOf(link);
      var destination = sectionRoutes[label];
      if (destination) link.setAttribute('href', destination);
      if (destination === currentFile) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function repairPlaceholderLinks() {
    document.querySelectorAll('a[href="#"]').forEach(function (link) {
      var label = labelOf(link);
      var destination = sectionRoutes[label] || utilityRoutes[label];
      if (destination) link.setAttribute('href', destination);
    });

    document.querySelectorAll('.footer-col a, .footer-links a').forEach(function (link) {
      var label = labelOf(link);
      var destination = sectionRoutes[label] || utilityRoutes[label];
      if (destination) link.setAttribute('href', destination);
    });

    document.querySelectorAll('a.tag, .tag-cloud a').forEach(function (link) {
      var label = labelOf(link);
      if (label) link.setAttribute('href', 'search.html?q=' + encodeURIComponent(label));
    });
  }

  setCurrentNavigation();
  repairPlaceholderLinks();
})();

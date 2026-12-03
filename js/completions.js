/* The Defense Outlook — static links, active section state and optional section-feed tools. */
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
  var sections = {
    'world.html': { title: 'World', topics: ['Diplomacy', 'Alliance politics', 'Maritime security', 'Conflict'] },
    'defense.html': { title: 'Defense', topics: ['Industrial base', 'Procurement', 'Strategy', 'Space'] },
    'politics.html': { title: 'Politics', topics: ['Congress', 'Budgets', 'Oversight', 'Public policy'] },
    'technology.html': { title: 'Technology', topics: ['Space', 'Supply chains', 'Autonomous systems', 'Infrastructure'] },
    'intelligence.html': { title: 'Intelligence', topics: ['Open-source analysis', 'Satellite data', 'Evidence', 'Methods'] },
    'opinion.html': { title: 'Opinion', topics: ['Deterrence', 'Alliance policy', 'Procurement', 'Commentary'] },
    'analysis.html': { title: 'Analysis', topics: ['Energy security', 'Strategy', 'Long reads', 'Explainers'] },
    'culture.html': { title: 'Culture', topics: ['History', 'Memory', 'Film', 'Society'] }
  };

  function textOf(el) { return (el.textContent || '').replace(/\s+/g, ' ').trim(); }
  var currentFile = window.location.pathname.split('/').pop() || 'index.html';

  document.querySelectorAll('.primary-nav a, .drawer-list a').forEach(function (link) {
    var label = textOf(link);
    var destination = sectionRoutes[label];
    if (destination) link.setAttribute('href', destination);
    if (destination === currentFile) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  document.querySelectorAll('a[href="#"], .footer-col a, .footer-links a').forEach(function (link) {
    var label = textOf(link);
    var destination = sectionRoutes[label] || utilityRoutes[label];
    if (destination) link.setAttribute('href', destination);
  });

  document.querySelectorAll('a.tag, .tag-cloud a').forEach(function (link) {
    var label = textOf(link);
    if (label) link.setAttribute('href', 'search.html?q=' + encodeURIComponent(label));
  });

  var section = sections[currentFile];
  var main = document.querySelector('main');
  var feed = main && main.querySelector('.section');
  if (section && main && feed && feed.querySelector('.article-row')) {
    var stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = 'css/topic-pages.css';
    document.head.appendChild(stylesheet);

    var tools = document.createElement('section');
    tools.className = 'topic-tools';
    tools.setAttribute('aria-labelledby', 'topic-tools-title');
    tools.innerHTML = '<div class="topic-tools__heading"><div><p class="kicker">Explore coverage</p><h2 id="topic-tools-title">Browse ' + section.title + ' topics</h2></div><label class="topic-filter"><span>Filter stories</span><input type="search" class="topic-filter__input" placeholder="Search this section" aria-label="Filter stories in ' + section.title + '"></label></div>' +
      '<nav class="topic-chips" aria-label="' + section.title + ' topics">' + section.topics.map(function (topic) {
        return '<button class="topic-chip" type="button" data-topic="' + topic.toLowerCase().replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '">' + topic + '</button>';
      }).join('') + '<button class="topic-chip topic-chip--reset" type="button" data-topic="">All stories</button></nav>' +
      '<p class="topic-results" aria-live="polite"></p>';
    feed.parentNode.insertBefore(tools, feed);

    var rows = Array.prototype.slice.call(feed.querySelectorAll('.article-row'));
    var input = tools.querySelector('.topic-filter__input');
    var resultLabel = tools.querySelector('.topic-results');
    var chips = Array.prototype.slice.call(tools.querySelectorAll('.topic-chip'));

    function filterStories(query) {
      var term = (query || '').trim().toLowerCase();
      var visible = 0;
      rows.forEach(function (row) {
        var match = !term || textOf(row).toLowerCase().indexOf(term) !== -1;
        row.hidden = !match;
        if (match) visible += 1;
      });
      resultLabel.textContent = term ? visible + (visible === 1 ? ' story matches' : ' stories match') + ' “' + query.trim() + '”' : rows.length + (rows.length === 1 ? ' story in this section' : ' stories in this section');
      var empty = feed.querySelector('.topic-empty');
      if (visible === 0) {
        if (!empty) {
          empty = document.createElement('p');
          empty.className = 'topic-empty';
          empty.textContent = 'No stories match that topic. Try another term or select “All stories”.';
          feed.appendChild(empty);
        }
      } else if (empty) empty.remove();
    }

    input.addEventListener('input', function () { filterStories(input.value); });
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var topic = chip.getAttribute('data-topic') || '';
        input.value = topic;
        chips.forEach(function (item) { item.setAttribute('aria-pressed', item === chip ? 'true' : 'false'); });
        filterStories(topic);
        input.focus();
      });
    });
    filterStories('');
  }

  /* Add the editorial navigation on the shared article template only. */
  var articleScript = document.createElement('script');
  articleScript.src = 'js/article-enhancements.js';
  articleScript.defer = true;
  document.body.appendChild(articleScript);
})();

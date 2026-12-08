/* Shared navigation behavior and article-page reading enhancements. */
(function () {
  'use strict';

  var sectionRoutes = {
    'home': 'index.html', 'world': 'world.html', 'defense': 'defense.html',
    'defense & security': 'defense.html', 'politics': 'politics.html',
    'technology': 'technology.html', 'intelligence': 'intelligence.html',
    'opinion': 'opinion.html', 'analysis': 'analysis.html', 'culture': 'culture.html'
  };
  var currentFile = window.location.pathname.split('/').pop() || 'index.html';
  var base = window.location.pathname.indexOf('/articles/') !== -1 ? '../' : '';
  var isHome = currentFile === 'index.html';

  function labelOf(element) {
    return (element.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function routeFor(label) {
    return sectionRoutes[label.toLowerCase()] || '';
  }

  function setCurrent(link) {
    if (link.getAttribute('href') === currentFile) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }

  function makeMoreMenu(navList, className, id, buttonLabel) {
    if (!navList || navList.querySelector('.' + className)) return;
    var items = Array.prototype.slice.call(navList.children);
    var primaryLabels = ['home', 'world', 'defense', 'defense & security', 'politics', 'technology'];
    var primary = [];
    var more = [];

    items.forEach(function (item) {
      var link = item.querySelector('a');
      if (!link) return;
      var label = labelOf(link).toLowerCase();
      var route = routeFor(label);
      if (route) link.setAttribute('href', base + route);
      setCurrent(link);
      if (primaryLabels.indexOf(label) !== -1 && primary.length < 5) primary.push(item);
      else more.push(item);
    });

    if (!more.length) return;
    primary.forEach(function (item) { navList.appendChild(item); });

    var menuItem = document.createElement('li');
    menuItem.className = className;
    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = className + '__toggle';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', id);
    toggle.innerHTML = '<span>' + buttonLabel + '</span><span class="nav-caret" aria-hidden="true"></span>';

    var panel = document.createElement('div');
    panel.className = className + '__panel';
    panel.id = id;
    panel.hidden = true;
    var sublist = document.createElement('ul');
    more.forEach(function (item) {
      var link = item.querySelector('a');
      if (link) setCurrent(link);
      sublist.appendChild(item);
    });
    panel.appendChild(sublist);
    menuItem.appendChild(toggle);
    menuItem.appendChild(panel);
    navList.appendChild(menuItem);

    toggle.addEventListener('click', function () {
      var opening = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', opening ? 'true' : 'false');
      panel.hidden = !opening;
    });
    toggle.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        panel.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });
  }

  var primaryList = document.querySelector('.primary-nav .nav-list');
  makeMoreMenu(primaryList, 'nav-more', 'primary-sections-more', 'More');
  var drawerList = document.querySelector('.drawer-list');
  makeMoreMenu(drawerList, 'drawer-more', 'drawer-sections-more', 'More sections');

  document.addEventListener('click', function (event) {
    document.querySelectorAll('.nav-more, .drawer-more').forEach(function (item) {
      if (item.contains(event.target)) return;
      var toggle = item.querySelector('button[aria-expanded]');
      var panel = item.querySelector('[hidden], .nav-more__panel, .drawer-more__panel');
      if (toggle && toggle.getAttribute('aria-expanded') === 'true') {
        toggle.setAttribute('aria-expanded', 'false');
        if (panel) panel.hidden = true;
      }
    });
  });

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    document.querySelectorAll('.nav-more, .drawer-more').forEach(function (item) {
      var toggle = item.querySelector('button[aria-expanded="true"]');
      var panel = item.querySelector('.nav-more__panel, .drawer-more__panel');
      if (!toggle) return;
      toggle.setAttribute('aria-expanded', 'false');
      if (panel) panel.hidden = true;
      toggle.focus();
    });
  });

  /* Make the wordmark in the footer a reliable route back to the front page. */
  document.querySelectorAll('.footer-brand .footer-word').forEach(function (wordmark) {
    if (wordmark.closest('a')) return;
    var homeLink = document.createElement('a');
    homeLink.href = base + 'index.html';
    homeLink.setAttribute('aria-label', 'The Defense Outlook home');
    wordmark.parentNode.insertBefore(homeLink, wordmark);
    homeLink.appendChild(wordmark);
  });

  if (isHome) {
    document.body.classList.add('page-home');
    var homeCss = document.createElement('link');
    homeCss.rel = 'stylesheet';
    homeCss.href = 'css/home-navigation.css';
    document.head.appendChild(homeCss);

    var lede = document.querySelector('.lede');
    if (lede) lede.setAttribute('aria-label', 'Lead story and most-read coverage');
    document.querySelectorAll('main > .section').forEach(function (section) {
      section.classList.add('home-section');
    });
  }

  /* Article-only reading tools. */
  var articleBody = document.querySelector('.article-body');
  var articleHead = document.querySelector('.article-head');
  if (!document.body.classList.contains('page-article') || !articleBody || !articleHead) return;

  var articleCss = document.createElement('link');
  articleCss.rel = 'stylesheet';
  articleCss.href = base + 'css/article-enhancements.css';
  document.head.appendChild(articleCss);

  var publishedMeta = document.querySelector('meta[property="article:published_time"]');
  var publishedAt = publishedMeta && publishedMeta.content;
  var publishedDate = publishedAt ? new Date(publishedAt) : null;
  if (publishedDate && !isNaN(publishedDate.getTime())) {
    var formattedDate;
    try {
      formattedDate = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(publishedDate);
    } catch (err) { formattedDate = ''; }
    var dateNode = Array.prototype.slice.call(articleHead.querySelectorAll('.article-byline span')).filter(function (span) {
      return /^\w+ \d{1,2}, \d{4}$/.test((span.textContent || '').trim());
    })[0];
    if (dateNode && formattedDate) {
      dateNode.textContent = '';
      dateNode.appendChild(document.createTextNode('Published '));
      var time = document.createElement('time');
      time.dateTime = publishedAt;
      time.textContent = formattedDate;
      dateNode.appendChild(time);
    }

    var updatedMeta = document.querySelector('meta[property="article:modified_time"]');
    if (updatedMeta && updatedMeta.content) {
      var updatedDate = new Date(updatedMeta.content);
      if (!isNaN(updatedDate.getTime())) {
        var updatedLabel = document.createElement('span');
        updatedLabel.className = 'article-updated';
        updatedLabel.appendChild(document.createTextNode('Updated '));
        var updatedTime = document.createElement('time');
        updatedTime.dateTime = updatedMeta.content;
        try {
          updatedTime.textContent = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(updatedDate);
        } catch (err) { updatedTime.textContent = updatedDate.toISOString().slice(0, 10); }
        updatedLabel.appendChild(updatedTime);
        var byline = articleHead.querySelector('.article-byline');
        if (byline) byline.appendChild(updatedLabel);
      }
    }
  }

  var headings = Array.prototype.slice.call(articleBody.querySelectorAll('h2'));
  if (headings.length > 1) {
    var contents = document.createElement('nav');
    contents.className = 'article-contents';
    contents.setAttribute('aria-labelledby', 'article-contents-title');
    var title = document.createElement('h2');
    title.id = 'article-contents-title';
    title.textContent = 'In this story';
    var list = document.createElement('ol');
    headings.forEach(function (heading, index) {
      if (!heading.id) heading.id = 'article-section-' + (index + 1);
      var item = document.createElement('li');
      var link = document.createElement('a');
      link.href = '#' + heading.id;
      link.textContent = heading.textContent.trim();
      item.appendChild(link);
      list.appendChild(item);
    });
    contents.appendChild(title);
    contents.appendChild(list);
    articleBody.parentNode.insertBefore(contents, articleBody);
  }

  if (!document.querySelector('.article-reporting-note')) {
    var note = document.createElement('aside');
    note.className = 'article-reporting-note';
    note.setAttribute('aria-labelledby', 'article-reporting-title');
    note.innerHTML = '<h2 id="article-reporting-title">Reporting &amp; sourcing</h2><p>Source details are identified in the article text and figure captions. Learn how our newsroom handles evidence, attribution and corrections.</p><p class="article-reporting-note__links"><a href="' + base + 'sources.html">Sources &amp; methods</a><a href="' + base + 'editorial-standards.html">Editorial standards</a></p>';
    var tags = document.querySelector('.article-tags');
    if (tags) tags.parentNode.insertBefore(note, tags);
    else articleBody.parentNode.insertBefore(note, articleBody.nextSibling);
  }
})();

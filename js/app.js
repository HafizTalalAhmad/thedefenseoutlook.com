/* ==========================================================================
   The Defense Outlook — behaviour
   No dependencies. The page renders and reads fully without this file.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;

  function $(selector, context) {
    return (context || document).querySelector(selector);
  }

  function $$(selector, context) {
    return Array.prototype.slice.call((context || document).querySelectorAll(selector));
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /* -----------------------------------------------------------------------
     Toast
     ----------------------------------------------------------------------- */
  var toastEl = $('#toast');
  var toastTimer;

  function toast(message, isError) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.toggle('is-error', !!isError);
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('is-visible');
    }, 3400);
  }

  /* -----------------------------------------------------------------------
     Theme
     ----------------------------------------------------------------------- */
  var themeMeta = document.querySelector('meta[name="theme-color"]');

  function syncThemeMeta() {
    if (!themeMeta) return;
    themeMeta.setAttribute(
      'content',
      root.getAttribute('data-theme') === 'dark' ? '#0f0f0e' : '#fbfaf7'
    );
  }

  $$('.js-theme').forEach(function (button) {
    button.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('tdo-theme', next); } catch (err) { /* private mode */ }
      syncThemeMeta();
      toast(next === 'dark' ? 'Dark theme on' : 'Light theme on');
    });
  });

  syncThemeMeta();

  /* -----------------------------------------------------------------------
     Masthead date
     ----------------------------------------------------------------------- */
  var dateEl = $('#today-date');
  if (dateEl) {
    try {
      dateEl.textContent = new Intl.DateTimeFormat('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      }).format(new Date());
    } catch (err) { /* keep the server-rendered fallback string */ }
  }

  /* -----------------------------------------------------------------------
     Timestamps — render <time datetime> as relative when recent
     ----------------------------------------------------------------------- */
  $$('time[datetime]').forEach(function (el) {
    var raw = el.getAttribute('datetime');
    if (!raw) return;
    var then = new Date(raw);
    if (isNaN(then.getTime())) return;

    var minutes = Math.round((Date.now() - then.getTime()) / 60000);
    var label;

    if (minutes < 1) {
      label = 'just now';
    } else if (minutes < 60) {
      label = minutes + ' min ago';
    } else if (minutes < 1440) {
      label = Math.round(minutes / 60) + ' hr ago';
    } else {
      try {
        label = new Intl.DateTimeFormat('en-US', {
          month: 'short', day: 'numeric', year: 'numeric'
        }).format(then);
      } catch (err) {
        label = '';
      }
    }

    if (label) el.textContent = label;
  });

  /* -----------------------------------------------------------------------
     Breaking ticker — duplicate once for a seamless loop
     ----------------------------------------------------------------------- */
  var ticker = $('#ticker-viewport');
  if (ticker && !ticker.hasAttribute('data-ready')) {
    ticker.innerHTML = ticker.innerHTML + ticker.innerHTML;
    ticker.setAttribute('data-ready', '');
  }

  /* -----------------------------------------------------------------------
     Mobile section drawer
     ----------------------------------------------------------------------- */
  var drawer = $('#drawer');
  var menuBtn = $('#menu-btn');
  var drawerClose = $('#drawer-close');
  var lastFocused = null;

  function openDrawer() {
    if (!drawer) return;
    lastFocused = document.activeElement;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-locked');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'true');
    var first = drawer.querySelector('a, button');
    if (first) first.focus();
  }

  function closeDrawer() {
    if (!drawer) return;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-locked');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  if (menuBtn) menuBtn.addEventListener('click', openDrawer);
  if (drawerClose) drawerClose.addEventListener('click', closeDrawer);

  if (drawer) {
    $$('.drawer-list a, .drawer-foot a', drawer).forEach(function (link) {
      link.addEventListener('click', closeDrawer);
    });
  }

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      closeDrawer();
      if (searchBox) {
        searchBox.classList.remove('is-open');
        if (searchToggle) searchToggle.setAttribute('aria-expanded', 'false');
      }
    }
  });

  /* -----------------------------------------------------------------------
     Header search — routes to the search page
     ----------------------------------------------------------------------- */
  var SEARCH_PAGE = 'search.html';
  var searchBox = $('#nav-search');
  var searchToggle = $('#search-toggle');
  var searchInput = $('#search-input');

  function goToSearch(query) {
    var q = String(query || '').trim();
    if (!q) return false;
    window.location.href = SEARCH_PAGE + '?q=' + encodeURIComponent(q);
    return true;
  }

  if (searchToggle && searchBox && searchInput) {
    searchToggle.addEventListener('click', function () {
      var isOpen = searchBox.classList.toggle('is-open');
      searchToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      if (isOpen) {
        searchInput.focus();
      } else if (!goToSearch(searchInput.value)) {
        searchInput.focus();
      }
    });

    searchInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        goToSearch(searchInput.value);
      }
    });

    document.addEventListener('click', function (event) {
      if (!searchBox.contains(event.target) && searchBox.classList.contains('is-open') && !searchInput.value.trim()) {
        searchBox.classList.remove('is-open');
        searchToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* -----------------------------------------------------------------------
     Search page
     ----------------------------------------------------------------------- */
  var INDEX_URL = 'assets/search-index.json';
  var searchForm = $('#search-page-form');
  var searchField = $('#q');
  var resultsEl = $('#search-results');
  var emptyEl = $('#search-empty');
  var countEl = $('#search-count');
  var filtersEl = $('#search-filters');
  var resultsTitle = $('#results-title');
  var emptyQueryEl = $('#empty-query');
  var searchHint = $('#search-hint');

  if (searchForm && resultsEl) {
    var index = [];
    var activeSection = '';

    var params = new URLSearchParams(window.location.search);
    var initialQuery = params.get('q') || '';
    var initialSection = params.get('section') || '';

    if (searchField) searchField.value = initialQuery;

    function tokenize(query) {
      return String(query)
        .toLowerCase()
        .split(/[^a-z0-9']+/)
        .filter(function (token) { return token.length > 1; });
    }

    function haystack(article) {
      return [
        article.title, article.dek, article.kicker, article.section,
        article.author, article.keywords
      ].join(' ').toLowerCase();
    }

    function score(article, tokens) {
      var total = 0;
      var title = String(article.title).toLowerCase();
      var kicker = String(article.kicker).toLowerCase();
      var keywords = String(article.keywords).toLowerCase();
      var dek = String(article.dek).toLowerCase();

      tokens.forEach(function (token) {
        if (title.indexOf(token) !== -1) total += 8;
        if (kicker.indexOf(token) !== -1) total += 4;
        if (keywords.indexOf(token) !== -1) total += 3;
        if (dek.indexOf(token) !== -1) total += 2;
      });

      return total;
    }

    function highlight(text, tokens) {
      var html = escapeHtml(text);
      tokens.forEach(function (token) {
        if (token.length < 2) return;
        var pattern = new RegExp('(' + escapeRegExp(escapeHtml(token)) + ')', 'gi');
        html = html.replace(pattern, '<mark>$1</mark>');
      });
      return html;
    }

    function renderFilters(sections) {
      if (!filtersEl) return;
      var html = '<button class="filter-chip" type="button" data-section="" aria-pressed="' +
        (!activeSection ? 'true' : 'false') + '">All sections</button>';

      sections.forEach(function (name) {
        var pressed = activeSection.toLowerCase() === name.toLowerCase();
        html += '<button class="filter-chip" type="button" data-section="' +
          escapeHtml(name) + '" aria-pressed="' + (pressed ? 'true' : 'false') + '">' +
          escapeHtml(name) + '</button>';
      });

      filtersEl.innerHTML = html;

      $$('.filter-chip', filtersEl).forEach(function (chip) {
        chip.addEventListener('click', function () {
          activeSection = chip.getAttribute('data-section') || '';
          var next = '?';
          if (searchField && searchField.value.trim()) {
            next += 'q=' + encodeURIComponent(searchField.value.trim()) + '&';
          }
          if (activeSection) next += 'section=' + encodeURIComponent(activeSection);
          history.replaceState(null, '', next);
          run();
        });
      });
    }

    function run() {
      var query = (searchField && searchField.value ? searchField.value : '').trim();
      var tokens = tokenize(query);

      if (resultsTitle) {
        resultsTitle.textContent = query ? 'Results' : 'Recent stories';
      }

      var sections = [];
      index.forEach(function (article) {
        if (article.section && sections.indexOf(article.section) === -1) {
          sections.push(article.section);
        }
      });
      sections.sort();
      renderFilters(sections);

      var results = index.filter(function (article) {
        if (activeSection && String(article.section).toLowerCase() !== activeSection.toLowerCase()) {
          return false;
        }
        if (!tokens.length) return true;
        var hay = haystack(article);
        return tokens.every(function (token) { return hay.indexOf(token) !== -1; });
      });

      if (tokens.length) {
        results = results
          .map(function (article) {
            return { article: article, score: score(article, tokens) };
          })
          .sort(function (a, b) { return b.score - a.score; })
          .map(function (entry) { return entry.article; });
      }

      if (countEl) {
        if (query) {
          countEl.textContent = results.length + (results.length === 1 ? ' result' : ' results') +
            ' for \u201C' + query + '\u201D';
        } else {
          countEl.textContent = results.length + ' stories';
        }
      }

      if (!results.length) {
        resultsEl.innerHTML = '';
        if (emptyQueryEl) emptyQueryEl.textContent = query;
        if (emptyEl) emptyEl.hidden = false;
        return;
      }

      if (emptyEl) emptyEl.hidden = true;

      resultsEl.innerHTML = results.map(function (article) {
        var title = tokens.length ? highlight(article.title, tokens) : escapeHtml(article.title);
        var dek = tokens.length ? highlight(article.dek, tokens) : escapeHtml(article.dek);

        return '<article class="search-result">' +
          '<a class="search-result__media" href="' + escapeHtml(article.url) + '">' +
          '<img src="' + escapeHtml(article.image) + '" alt="" loading="lazy" width="1600" height="900"></a>' +
          '<div>' +
          '<p class="kicker"><a href="' + escapeHtml(article.url) + '">' + escapeHtml(article.kicker) + '</a>' +
          '<span class="sep" aria-hidden="true"></span>' +
          '<span class="muted">' + escapeHtml(article.section) + '</span></p>' +
          '<h3><a class="hl" href="' + escapeHtml(article.url) + '">' + title + '</a></h3>' +
          '<p>' + dek + '</p>' +
          '<span class="meta">By ' + escapeHtml(article.author) +
          ' · ' + escapeHtml(article.date) + ' · ' + escapeHtml(article.readTime) + '</span>' +
          '</div></article>';
      }).join('');
    }

    function showUnavailable(reason) {
      if (emptyEl) {
        emptyEl.hidden = false;
        var heading = emptyEl.querySelector('h3');
        var body = emptyEl.querySelector('p');
        if (heading) heading.textContent = 'Search is unavailable';
        if (body) {
          body.textContent = reason === 'file'
            ? 'Search loads its index over HTTP, so it needs a local server. Run “python3 -m http.server” in this folder and reload.'
            : 'The search index could not be loaded. Check your connection and try again.';
        }
      }
      if (resultsEl) resultsEl.innerHTML = '';
      if (countEl) countEl.textContent = '';
      if (filtersEl) filtersEl.innerHTML = '';
    }

    function boot() {
      if (window.location.protocol === 'file:') {
        showUnavailable('file');
        return;
      }

      fetch(INDEX_URL)
        .then(function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        })
        .then(function (data) {
          index = Array.isArray(data) ? data : [];
          activeSection = initialSection;
          run();
        })
        .catch(function () { showUnavailable('network'); });
    }

    searchForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var value = searchField ? searchField.value.trim() : '';
      var next = value ? '?q=' + encodeURIComponent(value) : '?';
      history.replaceState(null, '', next);
      activeSection = '';
      run();
      if (value && searchHint) searchHint.hidden = true;
    });

    boot();
  }

  /* -----------------------------------------------------------------------
     Newsletter forms
     ----------------------------------------------------------------------- */
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  $$('form[data-newsletter]').forEach(function (form) {
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var input = form.querySelector('input[type="email"]');
      var value = input ? input.value.trim() : '';

      if (!EMAIL.test(value)) {
        toast('Please enter a valid email address.', true);
        if (input) input.focus();
        return;
      }

      form.reset();
      toast('You\u2019re on the list. See you at 6 a.m.');
    });
  });

  /* -----------------------------------------------------------------------
     Reading progress + nav shadow + back to top
     ----------------------------------------------------------------------- */
  var progress = $('.progress span');
  var nav = $('.primary-nav');
  var toTop = $('.to-top');

  function onScroll() {
    var doc = document.documentElement;
    var scrollTop = window.scrollY || doc.scrollTop || 0;
    var max = doc.scrollHeight - window.innerHeight;

    if (progress) {
      var ratio = max > 0 ? Math.min(scrollTop / max, 1) : 0;
      progress.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    }

    if (nav) nav.classList.toggle('is-scrolled', scrollTop > 8);
    if (toTop) toTop.classList.toggle('is-visible', scrollTop > 600);
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* -----------------------------------------------------------------------
     Article actions: share, copy link, print
     ----------------------------------------------------------------------- */
  var copyBtn = $('#copy-link');
  var printBtn = $('#print-article');

  function fallbackCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-9999px';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
      toast('Link copied to clipboard.');
    } catch (err) {
      toast('Copy failed \u2014 the address bar has the URL.', true);
    }
    document.body.removeChild(area);
  }

  function copyLink() {
    var url = window.location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(
        function () { toast('Link copied to clipboard.'); },
        function () { fallbackCopy(url); }
      );
    } else {
      fallbackCopy(url);
    }
  }

  if (copyBtn) copyBtn.addEventListener('click', copyLink);
  if (printBtn) printBtn.addEventListener('click', function () { window.print(); });

  $$('.js-share').forEach(function (button) {
    button.addEventListener('click', function () {
      var deck = $('.article-deck');
      var payload = {
        title: document.title,
        text: deck ? deck.textContent.trim() : '',
        url: window.location.href
      };
      if (navigator.share) {
        navigator.share(payload).catch(function () { /* user cancelled */ });
      } else {
        copyLink();
      }
    });
  });

  /* -----------------------------------------------------------------------
     Footer year
     ----------------------------------------------------------------------- */
  var yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* -----------------------------------------------------------------------
     Keep in-page anchors clear of the sticky nav
     ----------------------------------------------------------------------- */
  $$('a[href^="#"]').forEach(function (link) {
    link.addEventListener('click', function (event) {
      var id = link.getAttribute('href');
      if (id.length < 2) return;
      var target = document.getElementById(id.slice(1));
      if (!target) return;
      event.preventDefault();
      var top = target.getBoundingClientRect().top + (window.scrollY || 0) - 60;
      window.scrollTo({ top: top, behavior: 'smooth' });
      if (history.replaceState) history.replaceState(null, '', id);
    });
  });
})();

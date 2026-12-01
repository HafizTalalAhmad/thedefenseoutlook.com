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
     Search
     ----------------------------------------------------------------------- */
  var searchBox = $('#nav-search');
  var searchToggle = $('#search-toggle');
  var searchInput = $('#search-input');

  function submitSearch() {
    if (!searchInput) return;
    var query = searchInput.value.trim();
    if (!query) {
      searchInput.focus();
      return;
    }
    toast('Searching the archive for \u201C' + query + '\u201D\u2026');
  }

  if (searchToggle && searchBox && searchInput) {
    searchToggle.addEventListener('click', function () {
      var isOpen = searchBox.classList.toggle('is-open');
      searchToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      if (isOpen) {
        searchInput.focus();
      } else if (searchInput.value.trim()) {
        submitSearch();
      }
    });

    searchInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        submitSearch();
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
      toast('Copy failed — the address bar has the URL.', true);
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
      var payload = {
        title: document.title,
        text: $('.article-deck') ? $('.article-deck').textContent.trim() : '',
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
      var offset = 60;
      var top = target.getBoundingClientRect().top + (window.scrollY || 0) - offset;
      window.scrollTo({ top: top, behavior: 'smooth' });
      if (history.replaceState) history.replaceState(null, '', id);
    });
  });
})();

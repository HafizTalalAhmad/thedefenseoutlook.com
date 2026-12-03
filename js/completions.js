/* Progressive completion helpers for The Defense Outlook */
(function () {
  'use strict';

  function notify(message) {
    var toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(notify.timer);
    notify.timer = window.setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 3400);
  }

  // Topic tags should use archive search rather than jumping to a dead '#' location.
  document.querySelectorAll('a.tag, .tag-cloud a').forEach(function (link) {
    var label = (link.textContent || '').trim();
    if (!label) return;
    link.setAttribute('href', 'search.html?q=' + encodeURIComponent(label));
  });

  // Provide useful feedback for links that have no destination yet.
  document.querySelectorAll('a[href="#"]').forEach(function (link) {
    var label = (link.textContent || '').trim() || 'This action';
    link.addEventListener('click', function (event) {
      event.preventEvent || event.preventDefault();
      notify(label + ' will be available soon.');
    });
  });

  // Keep newsletter controls accessible and prevent false success claims.
  document.querySelectorAll('form[data-newsletter]').forEach(function (form) {
    form.addEventListener('submit', function (event) {
      var input = form.querySelector('input[type="email"]');
      if (!input || !input.value.trim()) return;
      notify('Email address saved for this preview. A mailing provider can be connected next.');
    }, { once: false });
  });
})();

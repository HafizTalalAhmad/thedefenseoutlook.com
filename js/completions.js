/* Progressive interaction helpers for The Defense Outlook */
(function () {
  'use strict';

  var toastTimer;

  function notify(message) {
    var toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 3400);
  }

  /* Route topic tags to the real archive search page. */
  document.querySelectorAll('a.tag, .tag-cloud a').forEach(function (link) {
    var label = (link.textContent || '').trim();
    if (label) {
      link.setAttribute('href', 'search.html?q=' + encodeURIComponent(label));
    }
  });

  /* Give placeholder links a clear, accessible no-navigation fallback. */
  document.querySelectorAll('a[href="#"]').forEach(function (link) {
    var label = (link.textContent || '').trim() || 'This action';
    link.addEventListener('click', function (event) {
      event.preventDefault();
      notify(label + ' is coming soon.');
    });
  });
})();

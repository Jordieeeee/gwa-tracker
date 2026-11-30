// Applies the saved theme before first paint (external file: the CSP blocks inline scripts).
(function () {
  try {
    var p = JSON.parse(localStorage.getItem('acade.prefs') || '{}');
    var t = p.theme || 'system';
    var dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
  } catch (e) {}
})();

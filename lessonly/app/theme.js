// Runs before the first paint, so a dark-mode user never sees a white flash.
(function () {
  var saved = null;
  try { saved = localStorage.getItem('lessonly-theme'); } catch (e) {}
  var dark = saved === 'dark' || (saved !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = dark ? '#0f1424' : '#f3f5fa';
})();

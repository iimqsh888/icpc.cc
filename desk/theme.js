(() => {
  const root = document.documentElement;
  const key = 'aicpc-assembly-theme';
  const preference = matchMedia('(prefers-color-scheme: dark)');
  let manual;
  try { manual = localStorage.getItem(key); } catch {}
  function apply() {
    const dark = manual === 'dark' || (manual !== 'light' && preference.matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    const toggle = document.getElementById('theme-toggle');
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(dark));
      toggle.textContent = dark ? '☾' : '☀';
    }
  }
  apply();
  preference.addEventListener('change', apply);
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    document.getElementById('theme-toggle').addEventListener('click', () => {
      manual = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key, manual); } catch {}
      apply();
    });
  });
})();

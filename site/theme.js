// Run before the stylesheet, including on the error page. Only store a manual choice.
(() => {
  const key = 'orbita-theme';
  const root = document.documentElement;
  const system = matchMedia('(prefers-color-scheme: dark)');
  const tint = document.querySelector('meta[name="theme-color"]');
  let picker;
  let choice;

  function apply(value) {
    choice = value === 'light' || value === 'dark' ? value : 'system';
    const dark = choice === 'system' ? system.matches : choice === 'dark';
    if (picker) picker.value = choice;
    const theme = dark ? 'dark' : 'light';
    if (theme === root.dataset.theme) return;
    root.dataset.theme = theme;
    tint.content = dark ? '#0d1b27' : '#f5eedb';
    document.dispatchEvent(new Event('themechange'));
  }

  function restore() {
    try { apply(localStorage.getItem(key)); }
    catch { apply(choice); }
  }

  restore();
  system.addEventListener('change', () => apply(choice));
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) restore();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) restore();
  });
  document.addEventListener('DOMContentLoaded', () => {
    picker = document.getElementById('theme');
    if (!picker) return;
    picker.value = choice;
    picker.addEventListener('change', () => {
      apply(picker.value);
      try {
        if (choice === 'system') localStorage.removeItem(key);
        else localStorage.setItem(key, choice);
      } catch { /* The current page still works in private browsing. */ }
    });
  });
})();

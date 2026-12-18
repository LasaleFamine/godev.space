/* Real links work without JavaScript. Only a deliberate, same-tab switch
   carries the current exercise to the other document. No network storage. */
const orbita = (() => {
  const language = document.getElementById('language');
  const key = 'orbita-language-switch';
  let saved = {};
  try {
    const data = JSON.parse(sessionStorage.getItem(key));
    sessionStorage.removeItem(key);
    if (data?.path === location.pathname && Date.now() - data.at < 30000) saved = data;
  } catch { /* Storage is optional, including for file previews. */ }

  const items = Array.from(document.querySelectorAll('details[id]'));
  const radios = Array.from(document.querySelectorAll('.work input[type=radio]'));
  if (saved.open) items.forEach(el => { el.open = saved.open.includes(el.id); });
  if (saved.checked) radios.forEach(el => { el.checked = saved.checked.includes(el.value); });

  const state = {it:document.documentElement.lang === 'it', saved, lessons:saved.lessons || {}};
  document.addEventListener('click', event => {
    const link = event.target.closest('a.language');
    if (!link || event.defaultPrevented || event.button || event.altKey || event.shiftKey || event.ctrlKey || event.metaKey) return;
    const url = new URL(language.href);
    const note = document.querySelector('.handbook[open] article:not([hidden])');
    const active = document.querySelector('.handbook[open]') ? note?.id || 'guide' : '';
    url.hash = active || (location.hash.startsWith('#word-') || location.hash === '#guide' ? '' : location.hash);
    try {
      sessionStorage.setItem(key,JSON.stringify({
        at:Date.now(), path:url.pathname, lessons:state.lessons, flight:state.flight,
        log:document.querySelector('.log').open,
        paused:document.getElementById('motion').getAttribute('aria-pressed') === 'true',
        open:items.filter(el=>el.open).map(el=>el.id),
        checked:radios.filter(el=>el.checked).map(el=>el.value)
      }));
    } catch { /* Continue with a regular link, retaining the current anchor. */ }
    event.preventDefault();
    location.assign(url.href);
  });
  return state;
})();

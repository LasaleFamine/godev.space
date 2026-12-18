/* The ordinary links and their definitions also work without scripts. */
(() => {
  const guide = document.getElementById('guide');
  const dialog = document.createElement('dialog');
  if (!guide || !dialog.showModal) return;

  const it = orbita.it;
  const pages = Array.from(guide.querySelectorAll('article'));
  const links = Array.from(document.querySelectorAll('a[href^="#"]')).filter(link =>
    link.hash === '#guide' || pages.some(page => '#'+page.id === link.hash));
  const title = document.getElementById('guide-title');
  const number = n => String(n).padStart(2, '0');
  let current = -1;
  let source;
  let returning;

  dialog.className = 'handbook';
  dialog.id = 'handbook';
  dialog.innerHTML = `
    <div class="binding">
      <div class="folio">
        <svg aria-hidden="true"><use href="#mark"/></svg>
        <span class="label">${it?'Terra terra':'In plain words'}</span>
        <span class="label counter"></span>
        <button type="button" class="dismiss" aria-label="${it?'Chiudi la spiegazione':'Close explanation'}" autofocus>×</button>
      </div>
      <div class="pages"></div>
      <div class="paging">
        <button type="button" class="previous"><span aria-hidden="true">←</span> ${it?'Indietro':'Previous'}</button>
        <button type="button" class="contents">${it?'Indice':'All terms'}</button>
        <button type="button" class="next">${it?'Avanti':'Next'} <span aria-hidden="true">→</span></button>
      </div>
    </div>`;
  const find = selector => dialog.querySelector(selector);
  const switcher = document.getElementById('language').cloneNode(true);
  switcher.removeAttribute('id');
  find('.counter').after(switcher);
  find('.pages').append(guide);
  document.body.append(dialog);

  // A native fragment navigation can run after showModal() and reset focus
  // to the body. Keep each fragment target inside the dialog focusable.
  guide.tabIndex = -1;
  const index = guide.querySelector('.chapters');
  const entries = Array.from(index.querySelectorAll('a'));
  const modified = event => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
  const assets = new Map();

  // Fetch the local artwork and simulations only on a lesson visit.
  function resource(url, style) {
    if (assets.has(url)) return assets.get(url);
    const ready = new Promise((resolve, reject) => {
      const node = document.createElement(style ? 'link' : 'script');
      if (style) {
        node.rel = 'stylesheet';
        node.href = url;
      } else {
        node.src = url;
      }
      node.onload = resolve;
      node.onerror = () => { assets.delete(url); node.remove(); reject(new Error('Lesson asset unavailable')); };
      document.head.append(node);
    });
    assets.set(url,ready);
    return ready;
  }

  function illustrate(page) {
    if (!page.querySelector('.example') || page.hasAttribute('aria-busy')) return;
    page.setAttribute('aria-busy','true');
    Promise.all([
      ...guide.dataset.plates.split(' ').map(file => resource(file,true)),
      ...guide.dataset.lessons.split(' ').map(file => resource(file,false))
    ]).then(() => mountExperiment(page), () => {
      // Keep the static example. Only failed assets need another attempt on the next visit.
    }).finally(() => {
      page.removeAttribute('aria-busy');
      if (!page.hidden) reposition();
    });
  }

  pages.forEach((page,i) => {
    page.tabIndex = -1;
    const heading=page.querySelector('h3');
    heading.id=page.id+'-title';
    const entry=entries[i];
    if (page.classList.contains('crossing')) {
      const term=document.createElement('b');
      term.textContent=heading.textContent;
      const meaning=page.querySelector('p');
      meaning.className='meaning';
      meaning.prepend(term,' ');
      page.querySelector('.example').after(meaning);
      heading.textContent=entry.querySelector('span').textContent;
    }
  });

  // Preserve native anchor navigation, including open-in-new-tab and browser Back.
  for (const link of guide.querySelectorAll('.field-link')) {
    link.addEventListener('click', event => {
      if (modified(event)) return;
      const project=document.getElementById(link.hash.slice(1));
      event.preventDefault();
      closeGuide(false);
      project.open=true;
      if (location.hash !== link.hash) history.pushState(null,'',link.hash);
      const summary=project.querySelector('summary');
      summary.focus({preventScroll:true});
      project.scrollIntoView({block:'start'});
    });
  }

  // Stay beside the word if there is room. At narrow widths prefer the
  // open space above or below the line the visitor was reading.
  function position() {
    // CSS keeps a tall page centered even if mounting replaces a short
    // placeholder within one frame and ResizeObserver sees no change.
    const center = source.hash === '#guide' || innerWidth < 600;
    dialog.classList.toggle('centered',center);
    if (center) {
      dialog.style.removeProperty('left');
      dialog.style.removeProperty('top');
      return;
    }
    const r = source.getBoundingClientRect();
    const line = source.closest('p')?.getBoundingClientRect() || r;
    const w = dialog.offsetWidth;
    const h = dialog.offsetHeight;
    const room = document.body.clientWidth;
    const limit = (v, max) => Math.max(12, Math.min(v, max - 12));
    let x = r.left + (r.width - w) / 2;
    let y = r.top + (r.height - h) / 2;
    if (r.bottom < 0 || r.top > innerHeight || innerHeight < h + 130) {
      x = (room - w) / 2;
      y = (innerHeight - h) / 2;
    } else if (line.right + w + 40 < room) {
      x = line.right + 24;
    } else if (line.left > w + 40) {
      x = line.left - w - 24;
    } else if (innerHeight - line.bottom >= line.top) {
      y = line.bottom + 14;
    } else {
      y = line.top - h - 16;
    }
    dialog.style.left = limit(x, room - w) + 'px';
    dialog.style.top = limit(y, innerHeight - h) + 'px';
  }

  function display(i, navigate=true) {
    const hash = i === -1 ? '#guide' : '#'+pages[i].id;
    if (navigate && location.hash !== hash) {
      // One history entry per visit; turning pages keeps Back useful.
      const state = dialog.open ? history.state : {...history.state, orbitaGuide:true};
      history[dialog.open ? 'replaceState' : 'pushState'](state,'',hash);
    }
    switcher.hash = hash;
    current = i;
    const list = i === -1;
    if (!list) {
      entries[i].closest('details').open = true;
      illustrate(pages[i]);
    }
    pages.forEach((page, n) => { page.hidden = n !== i; });
    index.hidden = title.hidden = !list;
    find('.paging').hidden = list;
    find('.counter').textContent = list ? '' : number(i + 1) + ' / ' + number(pages.length);
    const heading = list ? title : pages[i].querySelector('h3');
    heading.tabIndex = -1;
    dialog.setAttribute('aria-labelledby', heading.id);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    position();
    heading.focus({preventScroll:true});
  }

  function open(link) {
    if (!dialog.open) {
      source = link;
      source.setAttribute('aria-expanded', 'true');
    }
    const page=pages.find(item => item.id === link.hash.slice(1));
    if (page && link.classList.contains('term')) page.classList.add('from-term');
    display(page ? pages.indexOf(page) : -1);
  }
  for (const link of links) {
    if (guide.contains(link)) continue;
    link.setAttribute('aria-haspopup', 'dialog');
    link.setAttribute('aria-controls', dialog.id);
    link.setAttribute('aria-expanded', 'false');
    if (link.classList.contains('term')) {
      link.setAttribute('aria-label', it ? 'Spiegazione di ' + link.textContent : link.textContent + ' explained in plain words');
    }
  }
  // Ordinary links in a lesson use the same navigation as marked terms.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || modified(event)) return;
    if (link.hash !== '#guide' && !pages.some(page => '#'+page.id === link.hash)) return;
    event.preventDefault();
    open(link);
  });

  const move = direction => display((current + direction + pages.length) % pages.length);
  find('.previous').addEventListener('click', () => move(-1));
  find('.next').addEventListener('click', () => move(1));
  find('.contents').addEventListener('click', () => display(-1));
  // A queued close event can arrive after the next shared note opens.
  // Restore focus synchronously while the original opener is still known.
  function closeGuide(restore=true) {
    source.setAttribute('aria-expanded','false');
    dialog.close();
    if (restore) {
      if (history.state?.orbitaGuide) {
        returning = source;
        history.back();
      } else {
        // A shared URL has no local opener entry to return to.
        history.replaceState(history.state,'',location.pathname+location.search);
      }
      source.focus({preventScroll:true});
    }
  }
  find('.dismiss').addEventListener('click', () => closeGuide());
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    closeGuide();
  });
  dialog.addEventListener('keydown', event => {
    if (current < 0 || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  dialog.addEventListener('click', event => { if (event.target === dialog) closeGuide(); });
  const reposition = () => { if (dialog.open) position(); };
  window.addEventListener('resize', reposition);
  if (window.ResizeObserver) new ResizeObserver(reposition).observe(dialog);

  function openSharedNote() {
    const i=pages.findIndex(item => '#'+item.id === location.hash);
    if (i===-1 && location.hash!=='#guide') {
      if (dialog.open) {
        closeGuide(false);
        source.focus({preventScroll:true});
      }
      returning?.focus({preventScroll:true});
      returning = null;
      return;
    }
    const outside=links.filter(link => !guide.contains(link));
    const link=(history.state?.orbitaGuide && source) || outside.find(item => item.hash===location.hash) || outside.find(item => item.hash==='#guide');
    const story=link.closest('details');
    if (story) story.open=true;
    link.scrollIntoView({block:'center',behavior:'instant'});
    source=link;
    link.setAttribute('aria-expanded','true');
    display(i,false);
  }
  window.addEventListener('hashchange', openSharedNote);
  // Let the browser finish the initial fragment navigation before a visitor
  // can interact. Otherwise it can steal focus back during the first keypress.
  if (location.hash === '#guide' || location.hash.startsWith('#word-')) {
    window.addEventListener('load', () => requestAnimationFrame(() => {
      if (!dialog.open) openSharedNote();
    }), {once:true});
  }
})();

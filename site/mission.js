/* Fictional half-hour readings. A gust can invalidate the original forecast. */
const forecast = [36, 27, 19, 24, 14, 9, 22];
const windLimit = 20;
const flightDuration = 9400;
const clock = i => String(18 + Math.floor(i / 2)) + (i % 2 ? ':30' : ':00');

function createFlight() {
  let slot, deadline, gust, mode, checks, launches;
  function reset() {
    slot = launches = 0;
    deadline = 5;
    gust = true;
    checks = [];
    mode = 'ready';
  }
  reset();

  function check(i) {
    const wind = gust && i === 2 ? 31 : forecast[i];
    slot = i;
    const clear = Number.isFinite(wind) && wind <= windLimit;
    mode = clear ? 'flying' : i === deadline ? 'expired' : 'checking';
    checks.push({ slot, wind, clear, deadline, expired:mode === 'expired' });
  }

  return function step(action, value) {
    if (action === 'reset') reset();
    else if (action === 'deadline' && ['ready','expired'].includes(mode)) {
      if (Number.isInteger(value) && value >= 0 && value < forecast.length && (mode === 'ready' || value > slot)) deadline = value;
    } else if (action === 'gust' && mode === 'ready') {
      gust = Boolean(value);
    } else if (action === 'delegate' && mode === 'ready') check(0);
    else if (action === 'tick' && mode === 'checking') check(slot + 1);
    else if (action === 'extend' && mode === 'expired' && deadline > slot) check(slot + 1);
    else if (action === 'resume' && mode === 'stopped' && deadline >= slot) check(slot);
    else if (action === 'stop' && (mode === 'checking' || mode === 'flying' && !launches)) {
      checks[checks.length-1] = { ...checks.at(-1), stopped:true };
      mode = 'stopped';
    }
    else if (action === 'liftoff' && mode === 'flying') launches = 1;
    else if (action === 'arrive' && mode === 'flying' && launches) mode = 'online';

    const wind = checks.at(-1)?.wind ?? forecast[0];
    return {slot, deadline, gust, mode, wind, hour:clock(slot), launches, checks:[...checks]};
  };
}

// Replaying decisions preserves the deadline and flight log on a language switch.
function restoreFlight(step, saved) {
  if (!saved) return step();
  step('gust',saved.gust);
  const checks=saved.checks;
  step('deadline',checks[0]?.deadline ?? saved.deadline);
  let current=step();
  for (const check of checks) {
    if (current.mode === 'expired') step('deadline',check.deadline);
    current=step({ready:'delegate',checking:'tick',stopped:'resume',expired:'extend'}[current.mode]);
    if (check.stopped) current=step('stop');
  }
  if (saved.launches) current=step('liftoff');
  if (saved.mode==='online') current=step('arrive');
  return current;
}

function entryText(it, checks, launches, i) {
  const {slot,clear,stopped,expired}=checks[i];
  const final=i===checks.length-1;
  if (it) {
    if (clear) return final && launches?'Vento nei limiti. Lancio riuscito.':'Vento nei limiti. Conto alla rovescia interrotto.';
    if (stopped) return 'Hai fermato la missione.';
    if (expired) return (slot===2?'Raffica. ':'Troppo vento. ') +
      (final?'Tempo scaduto.':'Hai esteso il termine fino alle '+clock(checks[i+1].deadline)+'.');
    return slot===2?'Raffica. Cambio di programma.':'Troppo vento. Si aspetta.';
  }
  return clear ? (final && launches ? 'Within limit. Launched.' : 'Within limit. Countdown stopped.')
    : stopped ? 'You stopped the search.'
    : expired ? (slot === 2 ? 'Gust detected. ' : 'Above limit. ') +
      (final ? 'Deadline reached.' : 'Deadline reached. You extended it to ' + clock(checks[i+1].deadline) + '.')
    : slot === 2 ? 'Gust detected. Changed the plan.' : 'Above limit. Waited.';
}

function readout(it, {hour,wind,mode,slot,checks}) {
  const report = hour + (it?' · Vento a ':' · Wind ') + wind + ' km/h';
  if (it) return {
    ready: ['Tutto pronto', report,
      'Le previsioni danno una tregua alle 19:00. La stazione misura il vento ogni mezz’ora.', 'Delega il lancio ↗'],
    checking: [slot===2?'Cambio di programma':'Controllo del vento', report,
      slot===2?'Una raffica fa saltare il lancio delle 19:00. Si riprova alle 19:30.':'Troppo vento. Prossimo controllo alle '+clock(slot+1)+'.', 'Vai al risultato'],
    stopped: ['Missione in pausa',report,'Il satellite è ancora a terra. Riprendi la missione per ricontrollare il vento.', 'Riprendi'],
    expired: ['Tempo scaduto',report,'Il vento è rimasto sopra i 20 km/h. Il satellite è a terra. Puoi dare più tempo alla stazione.', 'Estendi alle 21:00'],
    flying: ['Lancio automatico · '+hour, 'T − 3', 'Vento a '+wind+' km/h. Limite di lancio '+windLimit+' km/h.', 'Salta il volo'],
    online: ['Segnale ristabilito','Il paese è di nuovo in rete.',
      (slot===4?'La stazione ha aspettato che passasse la raffica. ':'Il vento è calato. ') +
      'Dopo '+checks.length+' controlli, il satellite è partito entro i limiti che hai fissato.', 'Nuovo volo ↻']
  }[mode];
  return {
    ready: ['Ready to delegate', report,
      'The forecast looks good for 19:00. The station checks the wind every 30 minutes.', 'Delegate launch ↗'],
    checking: [slot === 2 ? 'Replanning' : 'Checking the wind', report,
      slot === 2 ? 'A gust ruled out 19:00. Checking again at 19:30.' : 'Above your limit. Next check at ' + clock(slot+1) + '.',
      'Skip ahead'],
    stopped: ['You stopped the mission', report,
      'The satellite is still on the ground. Resume to check the wind again.', 'Resume'],
    expired: ['Deadline reached', report,
      'No launch. The wind never fell to 20 km/h. Give the station more time to keep looking.',
      'Extend to 21:00'],
    flying: ['Auto-launch · ' + hour, 'T − 3', 'Wind '+wind+' km/h. Launch limit '+windLimit+' km/h.', 'Skip flight'],
    online: ['Signal restored', 'The village is back online.',
      (slot === 4 ? 'The station waited out the gust' : 'The station found a break in the wind') +
      ' and launched after ' + checks.length + ' checks. It stayed within your limits.', 'Fly again ↻']
  }[mode];
}
if (typeof module !== 'undefined') module.exports = { createFlight, forecast, windLimit, restoreFlight, entryText, readout };
if (typeof document !== 'undefined') {
  const it = orbita.it;
  const phases = it ? ['T − 3','T − 2','T − 1','Decollo','Apertura dei pannelli','Ricerca del segnale…','Segnale ricevuto'] :
    ['T − 3','T − 2','T − 1','Liftoff','Deploying the relay','Acquiring signal…','Signal received'];
  const byId = id => document.getElementById(id);
  const control = byId('control');
  const poster = document.querySelector('.poster');
  const range = byId('slot');
  const gust = byId('gust');
  const launch = byId('launch');
  const recall = byId('recall');
  const reset = byId('reset');
  const proof = control.querySelector('.proof');
  const log = control.querySelector('.log');
  const step = createFlight();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reduced.matches || byId('motion').getAttribute('aria-pressed') === 'true';
  let state = restoreFlight(step,orbita.saved.flight);
  let timer, countdown, started, lastFrame;
  for (let i=0; i<=40; i++) {
    const tick = document.createElementNS('http://www.w3.org/2000/svg','path');
    tick.setAttribute('d','M102 20v'+(i%5===0?9:4));
    tick.setAttribute('transform','rotate(' + (-54+i*2.7) + ' 102 130)');
    tick.setAttribute('stroke','#192a2d');
    tick.setAttribute('stroke-width',i%5===0?'1.6':'1');
    byId('ticks').append(tick);
  }


  function drawLog() {
    const {mode,checks,launches} = state;
    log.hidden = !['expired','stopped','online'].includes(mode);
    if (log.hidden) {
      log.open = false;
      return;
    }
    log.querySelector('summary').textContent = it ?
      'Diario di bordo · '+checks.length+(checks.length===1?' controllo':' controlli') :
      'Decision log · ' + checks.length + (checks.length === 1 ? ' check' : ' checks');
    log.querySelector('ol').replaceChildren(...checks.map(({slot,wind}, i) => {
      const row = document.createElement('li');
      const when = document.createElement('time');
      when.textContent = clock(slot);
      const value = document.createElement('span');
      value.textContent = wind + ' km/h';
      const reason = document.createElement('span');
      reason.textContent=entryText(it,checks,launches,i);
      row.append(when,value,reason);
      return row;
    }));
  }

  function render() {
    orbita.flight=state;
    const {mode,deadline,wind,hour,slot} = state;
    const flying = mode === 'flying';
    const online = mode === 'online';
    const checking = mode === 'checking';
    const end = clock(deadline);
    const copy=readout(it,state);
    control.dataset.mode = mode;
    control.dataset.wind = wind <= windLimit ? 'clear' : 'high';
    if (!flying) poster.classList.remove('receiving');
    control.style.setProperty('--tilt', (wind-windLimit)*2.7 + 'deg');
    range.value = deadline;
    range.disabled = mode !== 'ready';
    range.setAttribute('aria-valuetext', end);
    byId('time').textContent = end;
    gust.checked = state.gust;
    gust.disabled = mode !== 'ready';
    byId('status').textContent = copy[0];
    byId('result').textContent = copy[1];
    byId('reason').textContent = copy[2];
    launch.textContent = copy[3];
    recall.hidden = !(checking || (flying && !state.launches));
    reset.hidden = mode !== 'expired' && mode !== 'stopped';
    proof.hidden = !online;
    control.querySelector('.assignment').hidden = online;
    control.querySelector('.dispatch').hidden = !online;
    if (online) {
      byId('deadline').textContent = end;
      byId('liftoff').textContent = hour + ' · ' + wind + ' km/h';
    }
    drawLog();
    const stamp = performance.now() - (flying && state.launches ? 1680 : 0);
    window.dispatchEvent(new CustomEvent('missionchange', { detail: { ...state, stamp } }));
    if (flying) {
      started = stamp;
      lastFrame = 0;
      countdown = requestAnimationFrame(announce);
      timer = setTimeout(skipAhead, flightDuration - (state.launches ? 1680 : 0));
    } else if (checking) {
      timer = setTimeout(() => run('tick'), slot === 2 ? 1900 : 1200);
    }
  }

  function run(action, value) {
    clearTimeout(timer);
    cancelAnimationFrame(countdown);
    const previous = state.mode;
    const hadFocus = control.contains(document.activeElement);
    const box = control.getBoundingClientRect();
    const visible = box.top < innerHeight && box.bottom > Math.min(box.height/2,120);
    state = step(action, value);
    if (action === 'skip' || still()) {
      while (state.mode === 'checking') state = step('tick');
      if (state.mode === 'flying') {
        step('liftoff');
        state = step('arrive');
      }
    }
    render();
    if (action === 'reset') range.focus({preventScroll:true});
    else if (hadFocus && !control.contains(document.activeElement)) launch.focus({preventScroll:true});
    if (visible && previous !== state.mode && !document.querySelector('dialog[open]')) frameMission();
  }

  function skipAhead() {
    if (state.mode === 'checking' || state.mode === 'flying') run('skip');
  }

  function announce(now) {
    if (state.mode !== 'flying') return;
    const t = now - started;
    const stage = t < 560 ? 0 : t < 1120 ? 1 : t < 1680 ? 2 : t < 4250 ? 3 : t < 5340 ? 4 : t < 6860 ? 5 : 6;
    if (lastFrame !== stage) {
      byId('result').textContent = phases[stage];
      if (stage >= 3 && !state.launches) {
        state = step('liftoff');
        orbita.flight=state;
        if (document.activeElement === recall) launch.focus({preventScroll:true});
        recall.hidden = true;
      }
      if (stage === 6) poster.classList.add('receiving');
      lastFrame = stage;
    }
    if (t >= flightDuration) skipAhead();
    else countdown = requestAnimationFrame(announce);
  }

  // Show the whole flight, then put the controls back next to the landscape.
  function frameMission() {
    const box = control.getBoundingClientRect();
    const flying = state.mode === 'flying';
    const scene = flying ? poster.offsetHeight : Math.min(poster.offsetHeight, innerWidth < 631 ? 325 : innerWidth * .43);
    const instruments = (flying || state.mode==='checking') ? control.querySelector('.switches').getBoundingClientRect().bottom - box.top : box.height;
    const space = Math.max(0, innerHeight - instruments - 14);
    const aim = Math.min(scene, space);
    if (flying || box.bottom > innerHeight || box.top < aim - 24) {
      const still = byId('motion').getAttribute('aria-pressed') === 'true';
      window.scrollBy({top:box.top-aim,behavior:still || reduced.matches ? 'instant' : 'smooth'});
    }
  }
  range.addEventListener('input', () => run('deadline',range.valueAsNumber));
  range.addEventListener('change',frameMission);
  gust.addEventListener('change', () => run('gust',gust.checked));
  launch.addEventListener('click', () => {
    if (state.mode === 'expired') {
      step('deadline',forecast.length-1);
      run('extend');
    } else if (state.mode === 'ready') run('delegate');
    else if (state.mode === 'stopped') run('resume');
    else if (state.mode === 'online') run('reset');
    else skipAhead();
  });
  recall.addEventListener('click', () => {
    if (state.mode === 'flying' && performance.now()-started >= 1680) return;
    run('stop');
  });
  reset.addEventListener('click', () => run('reset'));
  byId('motion').addEventListener('click',skipAhead);
  reduced.addEventListener('change', e => { if (e.matches) skipAhead(); });
  if (still() && ['checking','flying'].includes(state.mode)) skipAhead();
  else render();
  if (orbita.saved.log && !log.hidden) log.open=true;

  function openCase(hash) {
    const item = document.getElementById(hash.slice(1));
    if (item?.tagName === 'DETAILS') item.open = true;
  }
  proof.addEventListener('click', () => openCase(proof.hash));
  window.addEventListener('hashchange', () => openCase(location.hash));
  openCase(location.hash);
}

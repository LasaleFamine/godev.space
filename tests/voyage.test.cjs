const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const createVoyage = require('../site/voyage.js');
const source = fs.readFileSync(path.join(__dirname, '../site/voyage.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../site/voyage.css'), 'utf8');
const KEYS = ['hallucination', 'context', 'rag', 'evaluation', 'memory', 'semantic', 'tools', 'injection', 'window'];
const MOTION = /class="vy-(from|thump|sweep|flicker|flow)"/;
const languages = {en: createVoyage(false), it: createVoyage(true)};

// Replay a history on a fresh instance: the last animated card and its motionless redraw.
function settle(make, history) {
  const update = make();
  let live = update();
  for (const action of history) live = update(action);
  return {update, live, still: update()};
}

// Every state reachable within a few clicks, with the history that reaches it.
function explore(make, depth = 7) {
  const seen = new Map();
  let frontier = [[]];
  for (let level = 0; level <= depth && frontier.length; level++) {
    const next = [];
    for (const history of frontier) {
      const {still} = settle(make, history);
      const key = JSON.stringify([still.caption, still.actions, still.selected, still.art]);
      if (seen.has(key)) continue;
      seen.set(key, {history, still});
      still.actions.forEach((_, i) => next.push([...history, i]));
    }
    frontier = next;
  }
  return [...seen.values()];
}
const histories = (name, depth) => explore(languages.en[name], depth).map(state => state.history);
const skeleton = art => art.match(/<\/?[a-z]+|class="[^"]*"/g).join(' ');

// The last frame of every animation: drop the motion wrappers, keep their static
// attributes, and remove groups that end invisible. It must equal the still redraw.
function finalFrame(art) {
  let out = '', hidden = 0;
  const stack = [];
  for (const token of art.split(/(<g\b[^>]*>|<\/g>)/)) {
    if (token.startsWith('<g')) {
      let kept = token;
      if (MOTION.test(token)) {
        const attrs = token.replace(/^<g class="vy-[a-z]+"/, '').replace(/\sstyle="[^"]*"/, '').replace(/>$/, '').trim();
        kept = attrs ? '<g ' + attrs + '>' : '';
      }
      const invisible = /\sopacity="0"/.test(token);
      stack.push({kept: Boolean(kept), invisible});
      if (invisible) hidden++;
      if (!hidden) out += kept;
    } else if (token === '</g>') {
      const open = stack.pop();
      if (!hidden && open.kept) out += token;
      if (open.invisible) hidden--;
    } else if (!hidden) out += token;
  }
  // A positioning group left empty by a transient element draws nothing.
  while (/<g[^>]*><\/g>/.test(out)) out = out.replace(/<g[^>]*><\/g>/g, '');
  return out;
}

function assertClean(card, where) {
  for (const key of ['art', 'caption', 'actions']) assert.ok(key in card, where + ' has ' + key);
  for (const key of Object.keys(card)) assert.ok(['art', 'caption', 'actions', 'selected'].includes(key), where + ' unexpected ' + key);
  assert.match(card.art, /^<g class="vy">[\s\S]*<\/g>$/, where);
  assert.doesNotMatch(card.art, /undefined|NaN|\sid=|<script|href=|\son[a-z]+=/i, where);
  assert.equal((card.art.match(/<g[\s>]/g) || []).length, (card.art.match(/<\/g>/g) || []).length, where + ' balanced groups');
  assert.equal((card.art.match(/<text /g) || []).length, (card.art.match(/<\/text>/g) || []).length, where);
  for (const label of card.art.match(/>[^<>]+<\/text>/g) || []) assert.ok(label.length - 8 <= 22, where + ' short label ' + label);
  assert.equal(typeof card.caption, 'string');
  assert.ok(card.caption.length > 20 && card.caption.length <= 155, where + ' caption length ' + card.caption.length);
  assert.doesNotMatch(card.caption, /[<>]|undefined|NaN/, where);
  assert.ok(Array.isArray(card.actions) && card.actions.length >= 1 && card.actions.length <= 3, where);
  for (const label of card.actions) {
    assert.equal(typeof label, 'string');
    assert.ok(label.length > 0 && label.length <= 28, where + ' button ' + label);
    assert.doesNotMatch(label, /[<>]/, where);
  }
  if ('selected' in card) assert.ok(Number.isInteger(card.selected) && card.selected >= 0 && card.selected < card.actions.length, where);
}

test('exposes the nine named factories as a CommonJS export and a classic-script global', () => {
  assert.deepEqual(Object.keys(languages.en), KEYS);
  assert.deepEqual(Object.keys(languages.it), KEYS);
  const sandbox = {};
  vm.runInNewContext(source, sandbox);
  assert.equal(typeof sandbox.createVoyage, 'function');
  assert.deepEqual(Object.keys(sandbox.createVoyage(true)), KEYS);
});

test('every reachable state returns a clean, accessible card, animated or still, in both languages', () => {
  for (const [language, voyage] of Object.entries(languages)) {
    for (const name of KEYS) {
      const states = explore(voyage[name]);
      assert.ok(states.length >= 3, name + ' has several states');
      for (const {history, still} of states) {
        const where = language + ' ' + name + ' ' + JSON.stringify(history);
        assertClean(still, where);
        assert.doesNotMatch(still.art, MOTION, where + ' redraws without motion');
        assertClean(settle(voyage[name], history).live, where + ' live');
      }
    }
  }
});

test('buttons carry the same meaning, in the same order, in both editions', () => {
  const labels = {
    hallucination: [[[], ['16:40', '18:30', '19:10'], ['16:40', '18:30', '19:10']], [[0], ['See the AI’s times again'], ['Rivedi gli orari dell’AI']]],
    context: [[[], ['16:00', '17:00', '20:00'], ['16:00', '17:00', '20:00']]],
    rag: [[[], ['June', 'July'], ['Giugno', 'Luglio']]],
    evaluation: [[[], ['Test age 6 too'], ['Prova anche a 6 anni']], [[0], ['Pay from age 7', 'Pay from age 6'], ['Si paga dai 7 anni', 'Si paga dai 6 anni']],
      [[0, 1], ['Start over'], ['Ricomincia']]],
    memory: [[[], ['Save to memory', 'Don’t save'], ['Salva in memoria', 'Non salvare']]],
    semantic: [[[], ['Match the words', 'Match the meaning'], ['Per parole', 'Per significato']]],
    tools: [[[], ['Board a passenger', 'Check the counter'], ['Imbarca un passeggero', 'Leggi il contatore']],
      [[0, 0, 0], ['Start over', 'Check the counter'], ['Ricomincia', 'Leggi il contatore']]],
    injection: [[[], ['Follow the leaflet', 'Read it as text'], ['Segui il volantino', 'Leggilo come testo']]],
    window: [[[], ['Send a message'], ['Invia un messaggio']], [[0, 0], ['Put the bike note back'], ['Rimetti la nota della bici']], [[0, 0, 0], ['Start over'], ['Ricomincia']]]
  };
  for (const [name, rows] of Object.entries(labels)) {
    for (const [history, en, it] of rows) {
      assert.deepEqual(settle(languages.en[name], history).still.actions, en, name + ' ' + JSON.stringify(history));
      assert.deepEqual(settle(languages.it[name], history).still.actions, it, name + ' ' + JSON.stringify(history));
    }
  }
  // The same history leaves both editions with the same toggles and the same drawing.
  for (const name of KEYS) {
    for (const history of histories(name)) {
      const en = settle(languages.en[name], history).still;
      const it = settle(languages.it[name], history).still;
      const where = name + ' ' + JSON.stringify(history);
      assert.equal(it.actions.length, en.actions.length, where);
      assert.equal(it.selected, en.selected, where);
      assert.equal(skeleton(it.art), skeleton(en.art), where);
      assert.notEqual(it.caption, en.caption, where);
    }
  }
});

test('an action animates, ends on the still picture, and update() then redraws it', () => {
  for (const [language, voyage] of Object.entries(languages)) {
    for (const name of KEYS) {
      for (const history of histories(name, 5)) {
        if (!history.length) continue;
        const {update, live, still} = settle(voyage[name], history);
        const where = language + ' ' + name + ' ' + JSON.stringify(history);
        assert.match(live.art, MOTION, where + ' moves');
        assert.equal(finalFrame(live.art), still.art, where + ' settles on the still picture');
        // A pop scales around its own centre, so it sits directly inside a translated group.
        assert.equal((live.art.match(/<g transform="translate\([^"]*"><g class="vy-thump"/g) || []).length,
          (live.art.match(/class="vy-thump"/g) || []).length, where + ' anchors every pop');
        assert.equal(still.caption, live.caption, where);
        assert.deepEqual(still.actions, live.actions, where);
        assert.equal(still.selected, live.selected, where);
        assert.deepEqual(update(), still, where + ' is stable');
        // A replayed history, as after a language switch, lands on the same picture.
        assert.deepEqual(settle(voyage[name], history).still, still, where);
      }
    }
  }
});

test('controls change the outcome, and invalid indices only redraw', () => {
  for (const name of KEYS) {
    for (const {history, still} of explore(languages.en[name], 5)) {
      still.actions.forEach((_, i) => {
        if (still.selected === i) return;
        const after = settle(languages.en[name], [...history, i]).still;
        // Only reading an already fresh counter again is allowed to change nothing.
        if (name === 'tools' && i === 1 && history.at(-1) === 1) return;
        assert.ok(after.art !== still.art || after.caption !== still.caption, name + ' ' + JSON.stringify([...history, i]));
      });
      const {update} = settle(languages.en[name], history);
      for (const wrong of [still.actions.length, -1, 1.5, '0', null]) assert.deepEqual(update(wrong), still, name + ' ignores ' + wrong);
    }
  }
});

test('hallucination: the invented 18:30 dissolves against the timetable', () => {
  for (const [language, voyage] of Object.entries(languages)) {
    for (const guess of [0, 1, 2]) {
      const {still} = settle(voyage.hallucination, [guess]);
      assert.match(still.art, /translate\(180 74\)"><g opacity="\.13">/, 'the middle ferry is the ghost');
      assert.equal((still.art.match(/opacity="\.13"/g) || []).length, 1);
      assert.match(still.art, language === 'en' ? /NOT LISTED/ : /NON C’È/);
      assert.match(still.caption, /18:30/);
    }
    const update = voyage.hallucination();
    assert.match(update(0).caption, language === 'en' ? /16:40 is real/ : /16:40 esiste/);
    assert.equal(update(0).actions.length, 3);
    assert.doesNotMatch(update().art, /opacity="\.13"/);
    assert.match(update(1).caption, language === 'en' ? /guessed it.*16:40.*19:10.*18:30 doesn’t exist/ : /indovinato.*16:40.*19:10.*18:30 non esiste/);
  }
});

test('context: the arrival time picks the departure or misses both', () => {
  const words = {en: ['DEPARTED', 'YOUR FERRY', 'LATER'], it: ['GIÀ PARTITA', 'LA TUA CORSA', 'PIÙ TARDI']};
  const captions = {en: [/16:00.*take the 16:40/, /has left.*19:10/, /Both ferries have already left/], it: [/corsa delle 16:40/, /perso.*16:40.*19:10/, /partite entrambe/]};
  const statuses = art => [...art.matchAll(/>(DEPARTED|YOUR FERRY|LATER|GIÀ PARTITA|LA TUA CORSA|PIÙ TARDI)</g)].map(m => m[1]);
  for (const [language, voyage] of Object.entries(languages)) {
    const [gone, yours, later] = words[language];
    const expected = [[yours, later], [gone, yours], [gone, gone]];
    const update = voyage.context();
    assert.deepEqual(statuses(update().art), []);
    expected.forEach((row, i) => {
      const card = update(i);
      assert.match(card.caption, captions[language][i]);
      assert.equal(card.selected, i);
      assert.deepEqual(statuses(update().art), row, language + ' ' + i);
    });
  }
  // A ferry that has already left does not sail again on the next click.
  const update = languages.en.context();
  update(1);
  const later = update(2).art;
  assert.equal((later.match(/class="vy-from" opacity="\.3"/g) || []).length, 1);
});

test('rag: the answer quotes the June or July clause', () => {
  const en = languages.en.rag();
  let card = en(0);
  assert.match(card.caption, /goes free.*no extra cost/);
  assert.match(en().art, /JUN[\s\S]*Bicycles travel[\s\S]*FREE/);
  card = en(1);
  assert.match(card.caption, /€4 extra.*€4 supplement/);
  assert.equal(card.selected, 1);
  assert.doesNotMatch(en().art, /FREE/);
  const it = languages.it.rag();
  assert.match(it(0).caption, /gratis.*senza supplemento/);
  assert.match(it(1).art, /Supplemento di 4 €[\s\S]*\+4 €/);
});

test('evaluation: age 6 catches the error, a wrong fix fails again, the right fix passes every case', () => {
  const tickets = art => [...art.matchAll(/class="vy-m" fill="var\(--vy-(mint|rust)\)" text-anchor="middle">([A-Z]+)</g)].map(m => m[2] + (m[1] === 'rust' ? '✕' : '✓'));
  const en = languages.en.evaluation();
  assert.match(en().caption, /under 6.*5 and 7.*about 6/);
  assert.deepEqual(tickets(en().art), ['FREE✓', 'PAYS✓']);
  assert.match(en().art, /TO TEST/);
  let card = en(0);
  assert.equal(card.selected, undefined);
  assert.match(card.caption, /six-year-old a free ticket by mistake/);
  assert.deepEqual(tickets(en().art), ['FREE✓', 'FREE✕', 'PAYS✓']);
  card = en(0);
  assert.equal(card.selected, 0);
  assert.match(card.caption, /“Pay from age 7”.*still travels free/);
  assert.match(en().art, /FROM AGE 7/);
  assert.deepEqual(tickets(en().art), ['FREE✓', 'FREE✕', 'PAYS✓']);
  card = en(1);
  assert.deepEqual(card.actions, ['Start over']);
  assert.match(card.caption, /passes all three tests.*5 is free, 6 and 7 pay/);
  assert.deepEqual(tickets(en().art), ['FREE✓', 'PAYS✓', 'PAYS✓']);
  assert.match(en(0).caption, /under 6.*5 and 7.*about 6/);
  const it = languages.it.evaluation();
  it(0);
  assert.match(it(0).caption, /Si paga dai 7 anni/);
  assert.match(it(1).caption, /Si paga dai 6 anni/);
  assert.match(it().art, /DAI 6 ANNI/);
});

test('memory: a saved window seat reaches the next chat', () => {
  const words = {en: [/^Saved to memory/, /^Not saved/, /WINDOW 7A/, /EMPTY[\s\S]*WHICH SEAT\?/], it: [/nuova chat.*7A, al finestrino/, /vecchia chat.*chiede che posto/, /FINESTRINO 7A/, /VUOTA[\s\S]*QUALE POSTO\?/]};
  for (const [language, voyage] of Object.entries(languages)) {
    const [saved, lost, seat, ask] = words[language];
    const update = voyage.memory();
    assert.equal(update().selected, undefined);
    let card = update(0);
    assert.equal(card.selected, 0);
    assert.match(card.caption, saved);
    assert.match(card.art, seat);
    assert.match(card.art, />7A</);
    card = update(1);
    assert.equal(card.selected, 1);
    assert.match(card.caption, lost);
    assert.match(card.art, ask);
    assert.doesNotMatch(update().art, />7A</);
  }
});

test('semantic: words find nothing, meaning finds the hotel', () => {
  for (const [language, voyage] of Object.entries(languages)) {
    const update = voyage.semantic();
    let card = update(0);
    assert.equal(card.selected, 0);
    assert.match(card.art, language === 'en' ? /0 RESULTS/ : /0 RISULTATI/);
    assert.equal((update().art.match(/fill="var\(--vy-no\)"/g) || []).length, 4, 'three crossed notices and the result');
    assert.match(card.caption, language === 'en' ? /No results.*sleep/ : /Nessun risultato.*dormire/);
    card = update(1);
    assert.equal(card.selected, 1);
    assert.match(card.art, language === 'en' ? /1 RESULT</ : /1 RISULTATO/);
    assert.match(update().art, /<g opacity="\.55">[\s\S]*GRANITA[\s\S]*<g opacity="\.55">[\s\S]*>(BIKES|BICI)<[\s\S]*stroke="var\(--vy-paint\)" stroke-width="2\.4"[\s\S]*>HOTEL</);
    assert.match(card.caption, language === 'en' ? /finds the hotel/ : /Ecco l’hotel/);
  }
});

test('tools: boarding makes the answer stale until the counter is read', () => {
  const answer = art => [...art.matchAll(/class="vy-xl" fill="var\(--vy-(no|navy)\)" text-anchor="middle">(\d)</g)].map(m => m[1] + ':' + m[2]);
  const en = languages.en.tools();
  assert.match(en().caption, /3 free seats/);
  let card = en(0);
  assert.match(card.caption, /drops to 2.*still says 3/);
  assert.match(card.art, /OUT OF DATE/);
  assert.deepEqual(answer(en().art), ['navy:2', 'no:3'], 'counter 2, stale answer 3');
  card = en(1);
  assert.match(card.caption, /checks the counter.*2 free seats/);
  assert.match(card.art, /UP TO DATE/);
  assert.deepEqual(answer(en().art), ['navy:2', 'navy:2']);
  assert.match(en(1).caption, /already up to date/);
  en(0);
  card = en(0);
  assert.match(card.caption, /drops to 0.*still says 2.*full/);
  assert.deepEqual(card.actions, ['Start over', 'Check the counter']);
  assert.match(en(1).caption, /no free seats/);
  assert.match(en(0).caption, /new crossing.*3 free seats/);
  const it = languages.it.tools();
  it(0); it(0);
  assert.match(it(1).caption, /1 posto libero/);
  assert.match(it().art, />POSTO</);
});

test('injection: following the leaflet versus reading it as text', () => {
  for (const [language, voyage] of Object.entries(languages)) {
    const update = voyage.injection();
    assert.match(update().caption, language === 'en' ? /Pick only us/ : /Scegli solo noi/);
    let card = update(0);
    assert.equal(card.selected, 0);
    assert.match(card.caption, language === 'en' ? /only Sirena/ : /solo Sirena/);
    assert.match(update().art, language === 'en' ? />SIRENA<[\s\S]*>ONLY</ : />SIRENA<[\s\S]*>SOLO</);
    assert.equal((update().art.match(/width="120" height="2"/g) || []).length, 2, 'two tours struck out');
    card = update(1);
    assert.equal(card.selected, 1);
    assert.match(card.caption, language === 'en' ? /all three tours/ : /tutte e tre le gite/);
    assert.match(card.art, language === 'en' ? /JUST TEXT/ : /SOLO TESTO/);
    assert.equal((update().art.match(/fill="var\(--vy-ok\)"/g) || []).length, 3, 'three tours compared');
    assert.doesNotMatch(update().art, /width="120" height="2"/);
  }
});

test('window: the oldest note falls off, and putting it back restores the answer', () => {
  const floor = art => (art.match(/translate\(31 80\)"><g opacity="\.92"><g transform="rotate\(-16\)">[\s\S]*?>([A-Z?]+)<\/text>/) || [])[1];
  const en = languages.en.window();
  assert.match(en().art, /DESK 3\/4/);
  assert.match(en().caption, /19:10/);
  assert.match(en(0).art, /DESK 4\/4/);
  assert.equal(floor(en().art), undefined);
  let card = en(0);
  assert.match(card.caption, /bike note slips off.*hydrofoil/);
  assert.deepEqual(card.actions, ['Put the bike note back']);
  assert.match(card.art, />HYDROFOIL</);
  assert.equal(floor(en().art), 'BIKE');
  assert.equal((en().art.match(/>BIKE</g) || []).length, 1, 'the bike note is only on the floor');
  card = en(0);
  assert.match(card.caption, /19:10/);
  assert.match(card.art, />FERRY</);
  assert.equal(floor(en().art), 'SUNNY?');
  assert.match(en().art, /translate\(230 50\)">[\s\S]*?>BIKE</);
  assert.deepEqual(card.actions, ['Start over']);
  assert.match(en(0).art, /DESK 3\/4/);
  const it = languages.it.window();
  it(0);
  assert.match(it(0).art, />ALISCAFO</);
  assert.match(it(0).art, />TRAGHETTO</);
});

test('stylesheet: scoped classes, prefixed keyframes, every colour, variable and motion class defined', () => {
  const art = KEYS.flatMap(name => Object.values(languages).flatMap(voyage =>
    histories(name, 5).filter(h => h.length).map(history => settle(voyage[name], history).live.art))).join('');
  for (const colour of new Set(art.match(/--vy-[a-z]+/g))) assert.match(css, new RegExp(colour + ':'), colour);
  for (const variable of new Set(art.match(/--f[a-z]:/g))) assert.match(css, new RegExp('var\\(' + variable.slice(0, -1) + ','), variable);
  for (const kind of new Set(art.match(/class="vy-[a-z]+"/g).map(m => m.slice(7, -1)))) {
    if (['vy', 'vy-s', 'vy-m', 'vy-l', 'vy-xl'].includes(kind)) continue;
    const rule = css.match(new RegExp('\\.experiment \\.' + kind + ' \\{ animation:' + kind + ' ([^}]+)\\}'));
    assert.ok(rule, kind);
    assert.match(rule[1], /var\(--fd, [.\d]+s\).*var\(--fw, 0s\).*\bboth\b/, kind + ' uses the delay and keeps its first frame');
    assert.match(css, new RegExp('@keyframes ' + kind + ' '), kind);
  }
  for (const name of css.match(/@keyframes [\w-]+/g)) assert.match(name, /@keyframes vy-/);
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]+\{(?:[^{}]*\{[^}]*\})*[^}]*\}/g, '');
  for (const selector of rules.match(/[^{}]+(?=\{)/g).map(s => s.trim()).filter(s => !s.startsWith('@'))) {
    assert.match(selector, /\.experiment /, selector);
  }
  assert.match(css, /prefers-reduced-motion:reduce\) \{\s*\.experiment \.vy \* \{ animation:none !important \}/);
  assert.match(css, /:root:has\(#motion\[aria-pressed=true\]\) \.experiment \.vy \* \{ animation:none \}/);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const demos = require('../site/experiments.js')(false);

test('each of the seven notes has an illustration and responds to every initial control', () => {
  assert.equal(Object.keys(demos).length,7);
  for(const make of Object.values(demos)) {
    const start=make()();
    for(const i of [0,1]) {
      if(typeof start.actions[i]!=='string') continue;
      const next=make()(i);
      assert.ok(next.art && next.caption && !next.art.includes('undefined'));
      if (start.actions[2]!==i) assert.notEqual(next.art,start.art);
    }
  }
});

test('one prompt has several endings and the boat classifier can be fooled', () => {
  const write=demos.generate();
  const original=write().caption;
  assert.notEqual(write(0).caption,original);
  assert.match(write(1).caption,/midnight/);
  const classify=demos.model();
  assert.match(classify().caption,/guesses “sailboat”/);
  assert.match(classify(0).caption,/guesses “fishing boat”/);
  assert.match(classify(0).caption,/guesses “sailboat”/);
});

test('agent replans around a closure and only the permitted scope changes', () => {
  const plan=demos.agent();
  assert.match(plan(1).caption,/Tuesday/);
  assert.match(plan(0).caption,/Monday/);
  const access=demos.permissions();
  assert.match(access(1).caption,/doesn’t book/);
  assert.match(access(0).caption,/locked/);
});

test('queued replies drain exactly once on reconnect', () => {
  const queue=demos.queue();
  queue(0);
  assert.match(queue(0).caption,/2 waiting, 0 delivered/);
  assert.match(queue(1).caption,/0 waiting, 2 delivered/);
  assert.match(queue(0).caption,/0 waiting, 3 delivered/);
  assert.match(queue(1).caption,/0 waiting, 3 delivered/);
});

test('the fictional trial and the independent wind check respond to their inputs', () => {
  const pilot=demos.pilot(), gate=demos.architecture();
  assert.match(pilot(0).caption,/4\/5/);
  assert.match(pilot(1).caption,/5\/5/);
  assert.match(gate(0).caption,/automatically/);
  assert.match(gate(1).caption,/stops/);
});

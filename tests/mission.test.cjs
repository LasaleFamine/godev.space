const test = require('node:test');
const assert = require('node:assert/strict');
const { createFlight, forecast, windLimit } = require('../site/mission.js');

function scan(run, action='delegate') {
  let state = run(action);
  for (let i=0; state.mode === 'checking' && i<forecast.length; i++) state = run('tick');
  return state;
}

test('all deadlines and weather scenarios respect both limits and choose the first possible slot', () => {
  for (const gust of [false,true]) {
    for (let i=0; i<forecast.length; i++) {
      const run=createFlight();
      run('gust',gust);
      run('deadline',i);
      const state=scan(run);
      const first=gust?4:2;
      assert.equal(state.slot,Math.min(first,i));
      assert.equal(state.mode,first<=i?'flying':'expired');
      assert.equal(state.checks.length,state.slot+1);
      assert.ok(state.checks.every(c=>c.slot<=i && c.clear===(c.wind<=windLimit)));
      assert.equal(run('liftoff').launches,first<=i?1:0);
    }
  }
});

test('the gust triggers automatic replanning without another delegation', () => {
  const run=createFlight();
  const state=scan(run);
  assert.equal(state.hour,'20:00');
  assert.deepEqual(state.checks.map(c=>c.wind),[36,27,31,24,14]);
  assert.equal(state.deadline,5);
  assert.equal(run('liftoff').launches,1);
  assert.equal(run('liftoff').launches,1);
  assert.equal(run('stop').mode,'flying');
  assert.equal(run('arrive').mode,'online');
  assert.equal(run('delegate').launches,1);
  assert.equal(run('reset').checks.length,0);
});

test('expired jobs require an explicit extension, and retain the history', () => {
  const run=createFlight();
  run('deadline',2);
  const end=scan(run);
  assert.equal(end.mode,'expired');
  for (const action of ['tick','resume','delegate','extend','liftoff','arrive']) assert.deepEqual(run(action),end);
  run('deadline',6);
  assert.equal(run().mode,'expired');
  const history=scan(run,'extend').checks;
  assert.deepEqual(history.map(c=>c.slot),[0,1,2,3,4]);
  assert.equal(history[2].expired,true);
  assert.equal(history[2].deadline,2);
  assert.equal(history[3].deadline,6);
});

test('stop holds through ticks and resume takes a fresh reading', () => {
  const run=createFlight();
  run('delegate');
  run('tick');
  const held=run('stop');
  assert.equal(held.mode,'stopped');
  assert.deepEqual(run('tick'),held);
  const resumed=run('resume');
  assert.equal(resumed.slot,1);
  assert.equal(resumed.checks.at(-2).stopped,true);
  assert.equal(resumed.checks.at(-1).stopped,undefined);
  assert.equal(scan(run,'tick').mode,'flying');
  assert.equal(run('stop').mode,'stopped');
  assert.equal(run('liftoff').launches,0);
  assert.equal(run('resume').mode,'flying');
  assert.equal(run('liftoff').launches,1);
});

test('deadlines and weather cannot change while the mission is running', () => {
  const run=createFlight();
  for (const i of [-1,7,0.5,'1',NaN,Infinity]) assert.equal(run('deadline',i).deadline,5);
  const state=run('delegate');
  assert.deepEqual(run('gust',false),state);
  assert.deepEqual(run('deadline',1),state);
  assert.deepEqual(run('arrive'),state);
});

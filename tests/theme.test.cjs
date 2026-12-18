const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../site/theme.js'), 'utf8');

function page({saved, dark=false, blocked=false, errorPage=false}={}) {
  const events = {};
  const root = {dataset:{}};
  const tint = {};
  const listener = (name, fn) => { events[name]=fn; };
  const picker = {addEventListener:listener};
  const system = {matches:dark, addEventListener:(name, fn)=>listener('system',fn)};
  const document = {
    documentElement:root, querySelector:()=>tint, addEventListener:listener,
    dispatchEvent:()=>{}, getElementById:()=>errorPage ? null : picker
  };
  const storage = new Map(saved===undefined ? [] : [['orbita-theme', saved]]);
  const context = {
    Event, window:{addEventListener:listener}, document,
    matchMedia:()=>system,
    get localStorage() {
      if(blocked) throw Error('Storage disabled');
      return {getItem:k=>storage.get(k), setItem:(k,v)=>storage.set(k,v), removeItem:k=>storage.delete(k)};
    }
  };
  vm.runInNewContext(source,context);
  assert.ok(root.dataset.theme, 'The palette is applied before the document is ready');
  events.DOMContentLoaded();
  return {
    tint, picker, storage, events, palette:root.dataset,
    choose(value) { picker.value=value; events.change(); },
    preferDark(value) { system.matches=value; events.system(); }
  };
}

test('the default follows the OS live without writing a preference', () => {
  const p=page({dark:true});
  assert.equal(p.picker.value,'system');
  assert.equal(p.palette.theme,'dark');
  assert.equal(p.tint.content,'#0d1b27');
  p.preferDark(false);
  assert.equal(p.palette.theme,'light');
  assert.equal(p.tint.content,'#f5eedb');
  assert.equal(p.storage.size,0);
});

test('manual choices survive a language switch and can be cleared', () => {
  const p=page();
  p.choose('dark');
  assert.deepEqual([...p.storage],[['orbita-theme','dark']]);
  const next=page({saved:p.storage.get('orbita-theme')});
  assert.equal(next.picker.value,'dark');
  next.preferDark(true);
  next.choose('light');
  next.preferDark(false);
  next.preferDark(true);
  assert.equal(next.palette.theme,'light');
  next.choose('system');
  assert.equal(next.palette.theme,'dark');
  assert.equal(next.storage.size,0);
});

test('the error page, blocked storage and invalid saved values keep working', () => {
  assert.equal(page({errorPage:true,saved:'dark'}).palette.theme,'dark');
  assert.equal(page({saved:'unknown',dark:true}).picker.value,'system');
  const p=page({blocked:true});
  p.choose('dark');
  assert.equal(p.palette.theme,'dark');
  p.events.pageshow({persisted:true});
  assert.equal(p.palette.theme,'dark');
});

test('other tabs and back/forward navigation update the selected theme', () => {
  const p=page();
  p.storage.set('orbita-theme','dark');
  p.events.storage({key:'orbita-theme'});
  assert.equal(p.palette.theme,'dark');
  p.storage.clear();
  p.events.pageshow({persisted:true});
  assert.equal(p.picker.value,'system');
  assert.equal(p.palette.theme,'light');
});

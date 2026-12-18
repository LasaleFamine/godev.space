const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname,'../site',file),'utf8');

// A small DOM/history fixture exercises the real guide and language scripts.
// Layout and native dialog behavior are checked in the browser release review.
function reader({it=false, hash=''}={}) {
  const location = new URL('https://godev.space/'+(it?'it/':'')+'?test=1'+hash);
  const events = {};
  let focused, assigned, dialog;
  function node(properties={}) {
    const attributes = {};
    const classes = new Set(properties.classes || []);
    return Object.assign({
      events:{}, hidden:false,
      classList:{contains:c=>classes.has(c), add:c=>classes.add(c), toggle:()=>{}},
      style:{removeProperty(){}},
      addEventListener(name, fn) { (this.events[name] ||= []).push(fn); },
      setAttribute(name, value) { attributes[name]=value; },
      getAttribute:name=>attributes[name],
      removeAttribute(name) { delete attributes[name]; },
      focus() { focused=this; }, scrollIntoView(){}, append(){}, after(){},
      closest() { return null; }, querySelector() { return null; }
    }, properties);
  }
  function link(href, classes=[]) {
    const url = new URL(href,location);
    const item = node({classes, textContent:'Context'});
    Object.defineProperties(item,{
      href:{get:()=>url.href},
      hash:{get:()=>url.hash, set:value=>{url.hash=value;}}
    });
    item.closest = selector => selector==='a.language' ? (classes.includes('language')?item:null) :
      selector==='a[href^="#"]' ? (href.startsWith('#')?item:null) : null;
    item.cloneNode = () => link(url.href,classes);
    return item;
  }
  const title = node({id:'guide-title'});
  const pages = [...read(it?'it/index.html':'index.html').matchAll(/<article id="([^"]+)"[\s\S]*?<h3>([^<]+)<\/h3>/g)].map(([,id,text])=>{
    const heading=node({textContent:text});
    return node({id, querySelector:selector=>selector==='h3'?heading:null});
  });
  const chapter = node();
  const entries = pages.map(page=>{
    const item=link('#'+page.id);
    item.inside=true;
    item.closest=selector=>selector==='details'?chapter:selector==='a[href^="#"]'?item:null;
    return item;
  });
  const index = node({querySelectorAll:()=>entries});
  const projects = Object.fromEntries(['studio','pasupoto','waymark','oryin'].map(id=>{
    const summary=node();
    return [id,node({id, querySelector:()=>summary})];
  }));
  const field = link('#studio');
  field.inside=true;
  const guide = node({
    dataset:{}, contains:item=>item.inside,
    querySelector:()=>index,
    querySelectorAll:selector=>selector==='article'?pages:selector==='.field-link'?[field]:[]
  });
  const opener=link('#word-context',['term']);
  const library=link('#guide');
  const language=link(it?'../':'./it/',['language']);
  const controls=Object.fromEntries(['counter','pages','paging','previous','next','contents','dismiss'].map(name=>[name,node()]));
  const window={addEventListener(name,fn){(events[name] ||= []).push(fn);}};
  const fire=name=>(events[name] || []).forEach(fn=>fn());
  const historyEntries=[{url:location.href,state:null}];
  let cursor=0, backCalls=0;
  const pending=[];
  const history={
    get state(){return historyEntries[cursor].state;},
    pushState(state,_,url){
      location.href=new URL(url,location).href;
      historyEntries.splice(++cursor,Infinity,{url:location.href,state});
    },
    replaceState(state,_,url){
      location.href=new URL(url,location).href;
      historyEntries[cursor]={url:location.href,state};
    },
    back(){backCalls++; pending.push(()=>traverse(-1));},
    forward(){pending.push(()=>traverse(1));}
  };
  function traverse(direction) {
    if (!historyEntries[cursor+direction]) return;
    const hash=location.hash;
    location.href=historyEntries[cursor+=direction].url;
    if (location.hash!==hash) fire('hashchange');
  }
  const document=node({
    documentElement:{lang:it?'it':'en'}, body:{append(){},clientWidth:375},
    getElementById:id=>({guide,'guide-title':title,language,motion:node()}[id] || projects[id]),
    querySelectorAll:selector=>selector==='details[id]'?Object.values(projects):selector.includes('input')?[]:[opener,library,...entries],
    querySelector:selector=>selector==='.handbook[open] article:not([hidden])'?
      (dialog.open?pages.find(page=>!page.hidden):null):selector==='.handbook[open]'?
        (dialog.open?dialog:null):selector==='.log'?{open:false}:null,
    createElement(tag){
      assert.equal(tag,'dialog');
      dialog=node({
        open:false, querySelector:selector=>controls[selector.slice(1)],
        showModal(){this.open=true;}, close(){this.open=false;}
      });
      return dialog;
    }
  });
  controls.counter.after=switcher=>{controls.language=switcher;};
  const storage=new Map();
  const context={
    document,window,history,location,URL,innerWidth:375,
    requestAnimationFrame:fn=>fn(),
    sessionStorage:{getItem:k=>storage.get(k), removeItem:k=>storage.delete(k),setItem:(k,v)=>storage.set(k,v)}
  };
  location.assign=url=>{assigned=url;};
  vm.runInNewContext(read('language.js')+'\n;\n'+read('guide.js'),context);
  fire('load');
  function dispatch(target,name,extra={}) {
    const event={target,button:0,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},...extra};
    for (const callback of target.events[name] || []) callback(event);
    if (name==='click') for (const callback of document.events.click || []) callback(event);
    return event;
  }
  return {
    pages,entries,opener,library,field,dialog,controls,projects,location,history,historyEntries,
    get focused(){return focused;}, get assigned(){return assigned;}, get backCalls(){return backCalls;},
    click:(target,extra)=>dispatch(target,'click',extra),
    press:key=>dispatch(dialog,'keydown',{key}),
    flush:()=>{while(pending.length) pending.shift()();},
    ordinary(hash){const item=link(hash);item.inside=true;return item;}
  };
}

for (const it of [false,true]) {
  const edition=it?'Italian':'English';
  test(edition+': links, paging and index keep one current guide history entry',()=>{
    const p=reader({it});
    p.click(p.library);
    assert.equal(p.location.hash,'#guide');
    p.click(p.entries[3]);
    assert.equal(p.location.hash,'#word-context');
    p.click(p.controls.next);
    assert.equal(p.location.hash,'#word-window');
    p.click(p.controls.previous);
    p.press('ArrowRight');
    assert.equal(p.location.hash,'#word-window');
    assert.equal(p.focused,p.pages[4].querySelector('h3'));
    p.click(p.ordinary('#word-memory'));
    assert.equal(p.location.hash,'#word-memory');
    assert.equal(p.pages[5].hidden,false);
    p.click(p.controls.contents);
    assert.equal(p.location.hash,'#guide');
    assert.equal(p.controls.language.hash,'#guide');
    assert.equal(p.historyEntries.length,2);
    const modified=p.click(p.entries[2],{ctrlKey:true});
    assert.equal(modified.defaultPrevented,false);
    assert.equal(p.location.hash,'#guide');
  });

  test(edition+': Back, Forward and close restore the page and opener focus',()=>{
    const p=reader({it,hash:'#work'});
    p.click(p.opener);
    p.click(p.controls.next);
    assert.equal(p.opener.getAttribute('aria-expanded'),'true');
    p.history.back();p.flush();
    assert.equal(p.dialog.open,false);
    assert.equal(p.location.hash,'#work');
    assert.equal(p.focused,p.opener);
    p.history.forward();p.flush();
    assert.equal(p.location.hash,'#word-window');
    assert.equal(p.pages[4].hidden,false);
    p.click(p.controls.dismiss);p.flush();
    assert.equal(p.location.hash,'#work');
    assert.equal(p.dialog.open,false);
    assert.equal(p.opener.getAttribute('aria-expanded'),'false');
    assert.equal(p.focused,p.opener);
  });

  test(edition+': direct lesson and index close locally after paging',()=>{
    for (const hash of ['#word-context','#guide']) {
      const p=reader({it,hash});
      assert.equal(p.dialog.open,true);
      p.click(p.entries[3]);
      p.click(p.controls.next);
      assert.equal(p.controls.language.hash,'#word-window');
      p.click(p.controls.language);
      assert.equal(new URL(p.assigned).hash,'#word-window');
      assert.equal(new URL(p.assigned).pathname,it?'/':'/it/');
      p.click(p.controls.dismiss);p.flush();
      assert.equal(p.backCalls,0);
      assert.equal(p.location.hash,'');
      assert.equal(p.location.search,'?test=1');
      assert.equal(p.dialog.open,false);
    }
  });

  test(edition+': a case link preserves the last lesson for browser Back',()=>{
    const p=reader({it});
    p.click(p.opener);
    p.click(p.controls.next);
    p.click(p.field);
    assert.equal(p.dialog.open,false);
    assert.equal(p.location.hash,'#studio');
    assert.equal(p.projects.studio.open,true);
    assert.equal(p.focused,p.projects.studio.querySelector('summary'));
    p.history.back();p.flush();
    assert.equal(p.dialog.open,true);
    assert.equal(p.location.hash,'#word-window');
    assert.equal(p.pages[4].hidden,false);
  });
}

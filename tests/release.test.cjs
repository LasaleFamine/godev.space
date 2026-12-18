const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {brotliCompressSync} = require('node:zlib');
const build = require('../scripts/build.cjs');
const {createFlight, restoreFlight, entryText, readout} = require('../site/mission.js');
const examples = require('../site/experiments.js');
const voyage = require('../site/voyage.js');

test('both language pages expose the same projects, labels and anchors without JavaScript', () => {
  const sources=['index.html','it/index.html'].map(file=>fs.readFileSync(path.join(__dirname,'../site',file),'utf8'));
  const allIds=sources.map(html=>Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>m[1]));
  assert.deepEqual(allIds[0],allIds[1]);
  assert.equal(new Set(allIds[0]).size,allIds[0].length);
  assert.equal(allIds[0].filter(id=>id.startsWith('word-')).length,16);
  for (const html of sources) {
    assert.match(html,/name="robots" content="noindex,nofollow"/);
    assert.equal((html.match(/<h1 /g)||[]).length,1);
    for(const [,id] of html.matchAll(/(?:href="#|aria-labelledby="|aria-describedby="| for=")([^"]+)"/g)) {
      assert.ok(allIds[0].includes(id),id);
    }
    const body=html.split('<body>')[1];
    for(const text of ['Alessio Occhipinti','Pasupōto','Oryin','Waymark','Studio','Flight School','LinkedIn']) assert.ok(body.includes(text));
  }
  assert.match(sources[1],/Scegli la rotta\.<br><em>Delega il volo\./);
  assert.doesNotMatch(sources[1],/Start a project|within limits|I mentor|Take a|Launch by|Previous|Next check|Fictional|Decision log|Learn |For example/);
});

test('every indexed question has a simulation, static text, further reading and a related case', () => {
  for (const it of [false,true]) {
    const html = fs.readFileSync(path.join(__dirname,'../site',it?'it/index.html':'index.html'),'utf8');
    const guide = html.split('<section class="guide"')[1].split('</section>')[0];
    const chapters = [...guide.matchAll(/<details id="chapter-\d+"[^>]*>([\s\S]*?)<\/details>/g)];
    assert.equal(chapters.length,4);
    for (const chapter of chapters) assert.equal(chapter[1].match(/href="#word-/g).length,4);
    const entries = [...guide.matchAll(/href="#word-([a-z]+)"><span>([^<]+)<\/span><small>([^<]+)<\/small>/g)];
    const articles = [...guide.matchAll(/<article id="word-([a-z]+)"(.*?)>([\s\S]*?)<\/article>/g)];
    assert.deepEqual(entries.map(row=>row[1]), articles.map(row=>row[1]));
    assert.deepEqual(articles.map(row=>row[1]).sort(), [...Object.keys(examples(it)),...Object.keys(voyage(it))].sort());
    const projects = new Set();
    articles.forEach(([,id,attrs,body],i) => {
      assert.equal(attrs.includes('crossing'),Object.hasOwn(voyage(it),id));
      assert.ok(body.includes('<h3>'+entries[i][3]+'</h3>'));
      assert.match(body,/<p>[^<]+<\/p>\s*<p class="example">/);
      assert.ok(body.includes('class="engine" id="engine-'+id+'"'));
      assert.ok(body.includes('<summary>'+(it?'Dentro il motore':'Under the hood')));
      const target = body.match(/class="field-link" href="#([a-z]+)"/)[1];
      assert.match(html,new RegExp('<details [^>]*id="'+target+'"'));
      projects.add(target);
    });
    assert.deepEqual(projects,new Set(['waymark','oryin','pasupoto','studio']));
  }
});

test('release has two reciprocal canonicals, person and service data, valid local references and no preview files', t => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'orbita-release-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  build(dir);
  const read=file=>fs.readFileSync(path.join(dir,file),'utf8');
  assert.throws(()=>build(dir),/empty/);
  const names=fs.readdirSync(dir,{recursive:true});
  assert.ok(names.every(name=>!/(cjs|md|json|map)$/.test(name)));
  const root='https://godev.space/';
  assert.match(read('robots.txt'),/^User-agent: \*\nAllow: \/\n\nSitemap: https:\/\/godev\.space\/sitemap\.xml/);
  const sitemap=read('sitemap.xml');
  assert.equal((sitemap.match(/<loc>/g)||[]).length,2);
  for(const [lang,prefix] of [['it','it/'],['en','']]) {
    const html=read(prefix+'index.html');
    const url=root+prefix;
    assert.ok(sitemap.includes('<loc>'+url+'</loc>'));
    assert.ok(html.includes('<html lang="'+lang+'">'));
    assert.ok(html.includes('rel="canonical" href="'+url+'"'));
    assert.doesNotMatch(html,/noindex|nofollow|127\.0\.0\.1|\/Users\/|localhost|codex:|file:\/\//);
    for (const code of ['en','it','x-default']) {
      assert.ok(html.includes('hreflang="'+code+'" href="'+root+(code==='it'?'it/':'')+'"'));
    }
    const image='orbita-'+lang+'.jpg';
    const meta=key=>{
      const tag=key.startsWith('og:')?'property':'name';
      const matches=Array.from(html.matchAll(new RegExp('<meta '+tag+'="'+key+'" content="([^"]+)">','g')));
      assert.equal(matches.length,1,key);
      return matches[0][1];
    };
    assert.equal(meta('og:url'),url);
    assert.equal(meta('og:image'),root+image);
    assert.equal(meta('og:image:type'),'image/jpeg');
    assert.equal(meta('og:image:width'),'1200');
    assert.equal(meta('og:image:height'),'630');
    assert.equal(meta('twitter:card'),'summary_large_image');
    assert.equal(meta('twitter:image'),root+image);
    assert.equal(meta('twitter:image:alt'),meta('og:image:alt'));
    assert.match(meta('og:image:alt'),lang==='it'?/Scegli la rotta/:/Set the mission/);
    const card=fs.readFileSync(path.join(dir,image));
    assert.deepEqual(card,fs.readFileSync(path.join(__dirname,'../site',image)));
    assert.equal(card.readUInt16BE(0),0xffd8);
    assert.doesNotMatch(html,/<(?:img|link|source)\b[^>]*orbita-(?:it|en)\.jpg/i);
    const switcher=html.match(/id="language" class="language" href="([^"]+)"/)[1];
    assert.equal(new URL(switcher,url).href,lang==='en'?root+'it/':root);
    const schema=JSON.parse(html.match(/<script type="application\/ld\+json">(.+)<\/script>/)[1]);
    assert.equal(schema.url,url);
    assert.equal(schema.inLanguage,lang);
    assert.equal(schema.mainEntity.name,'Alessio Occhipinti');
    assert.equal(schema.mainEntity['@id'],root+'#alessio');
    assert.equal(schema.mainEntity.makesOffer.length,4);
    for (const profile of schema.mainEntity.sameAs) assert.ok(html.includes('href="'+profile+'"'));
    for (const {itemOffered} of schema.mainEntity.makesOffer) {
      assert.ok(itemOffered.url.startsWith(url+'#'));
      assert.ok(html.includes('id="'+itemOffered.url.split('#')[1]+'"'));
    }
    const email='alessio@godev.space';
    const contact=html.match(/<section id="contact"[^>]*>([\s\S]*?)<\/section>/)[1];
    const privacy=html.match(/<details [^>]*id="privacy">([\s\S]*?)<\/details>/)[1];
    for (const part of [contact,privacy]) {
      assert.ok(part.includes('href="mailto:'+email+'">'+email));
    }
    assert.ok(contact.includes(lang==='en'?'What would you like to delegate?':'Cosa vorresti delegare?'));
    assert.ok(contact.indexOf('mailto:')<contact.indexOf('https://linkedin.com/in/alessioocchipinti'));
    assert.ok(privacy.includes(lang==='en'?'Alessio Occhipinti, the data controller':'Alessio Occhipinti, titolare del trattamento'));
    for (const [,ref] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (ref==='mailto:'+email || /^(#|https:|data:)/.test(ref)) continue;
      assert.ok(fs.existsSync(path.resolve(dir,prefix,ref)),ref);
    }
    const scripts=names.filter(name=>/^orbita\.[a-f0-9]{12}\.js$/.test(name));
    assert.equal(scripts.length,1);
    new vm.Script(read(scripts[0]));
    const paths=html.match(/data-lessons="([^"]+)" data-plates="([^"]+)"/);
    assert.ok(paths);
    for (const [file,ext] of [[paths[1],'js'],[paths[2],'css']]) {
      const asset=path.relative(dir,path.resolve(dir,prefix,file));
      assert.match(asset,/^lessons\.[a-f0-9]{12}\.(js|css)$/);
      assert.ok(asset.endsWith('.'+ext));
      assert.ok(!html.includes('src="'+file+'"') && !html.includes('href="'+file+'"'));
      const content=read(asset);
      assert.doesNotMatch(content,/https?:\/\/|document\.cookie|sendBeacon|localStorage|fetch\s*\(/);
      if (ext==='js') {
        new vm.Script(content);
        assert.match(content,/function createVoyage\(/);
        assert.match(content,/function mountExperiment\(/);
      }
    }
    assert.ok(html.indexOf('<script>')<html.indexOf('rel="stylesheet"'));
    assert.match(html,/<select id="theme" aria-label="(Tema|Theme)">/);
    for(const mode of ['system','light','dark']) assert.ok(html.includes('<option value="'+mode+'">'));
    let bytes=brotliCompressSync(html).length;
    for(const file of names.filter(n=>n.startsWith('orbita.'))) bytes+=brotliCompressSync(read(file)).length;
    for(const file of names.filter(n=>/\.(woff2|png|webp)$/.test(n))) bytes+=fs.statSync(path.join(dir,file)).size;
    assert.ok(bytes<100*1024,'Initial encoded assets exceed 100 KiB');
  }
});

test('the header and seal share a local avatar and every page uses the original favicon', t => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'orbita-identity-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  build(dir);
  for(const file of ['avatar.webp','favicon.png']) {
    assert.deepEqual(fs.readFileSync(path.join(dir,file)),fs.readFileSync(path.join(__dirname,'../site',file)));
  }
  for(const [page,base] of [['index.html',''],['it/index.html','../'],['404.html','/']]) {
    const html=fs.readFileSync(path.join(dir,page),'utf8');
    assert.ok(html.includes('rel="icon" href="'+base+'favicon.png"'));
    if(page==='404.html') continue;
    const avatar=base+'avatar.webp';
    const header=html.match(/<a class="name"[^>]*>(.*?)<\/a>/)[1];
    assert.ok(header.includes('src="'+avatar+'"'));
    assert.match(header,/alt=""[^>]*>Alessio Occhipinti/);
    const seal=html.match(/<div class="postmark"[^>]*>([\s\S]*?)<\/div>/)[1];
    assert.ok(seal.includes('<image href="'+avatar+'"'));
  }
});

test('language changes preserve all states including stopped countdown, expiry and extension',()=>{
  const flight=createFlight();
  const states=new Set();
  for(const [action,value] of [
    ['deadline',2],['delegate'],['tick'],['tick'],['deadline',6],['extend'],['tick'],['stop'],
    ['resume'],['liftoff'],['arrive'],['reset'],['gust',false],['delegate'],['stop'],['resume'],['tick'],['tick']
  ]) {
    const saved=flight(action,value);
    if(action==='deadline' && saved.mode==='expired') continue; // extension and its check are one UI action
    const copy=restoreFlight(createFlight(),JSON.parse(JSON.stringify(saved)));
    assert.deepEqual(copy,saved);
    states.add(saved.mode);
    for(const it of [true,false]){
      const labels=readout(it,copy);
      assert.equal(labels.length,4);
      assert.ok(labels.every(v=>typeof v==='string'&&!v.includes('undefined')));
      const reasons=copy.checks.map((_,i)=>entryText(it,copy.checks,copy.launches,i));
      if(it) assert.doesNotMatch([...labels,...reasons].join(' '),/Wind|limit\.|Launch|Above|Deadline|Gust|Signal restored|Stop|Checking/);
    }
  }
  assert.equal(states.size,6);
});

test('the seven Italian simulations respond to the same controls as the English originals',()=>{
  const it=examples(true), en=examples(false);
  assert.deepEqual(Object.keys(it),Object.keys(en));
  for (const key of Object.keys(it)){
    const a=it[key](),b=en[key]();
    for(const choice of [undefined,0,1,0,0]){
      const left=a(choice),right=b(choice);
      assert.notEqual(left.caption,right.caption);
      assert.equal(left.actions.length,right.actions.length);
      assert.equal(left.actions[2],right.actions[2]);
      assert.doesNotMatch(left.art+left.caption,/undefined|NaN|WAITING|DELIVERED|SAILING|CLOSED|Wind|Monday|Friday|your|maybe/);
    }
  }
  assert.match(it.pilot()(0).caption,/4\/5/);
  assert.match(it.pilot()(1).caption,/5\/5/);
  assert.match(it.agent()(1).caption,/martedì/);
  assert.match(it.model()(0).caption,/peschereccio/);
  assert.match(it.generate()(1).caption,/mezzanotte/);
});

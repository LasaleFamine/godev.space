const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {createHash} = require('node:crypto');
const build = require('../scripts/build.cjs');
const config = require('../vercel.json');

function release(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'orbita-host-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  build(dir);
  return file => fs.readFileSync(path.join(dir,file),'utf8');
}

test('the release serves both privacy notices and makes no tracking requests', t => {
  const read = release(t);
  for (const prefix of ['', 'it/']) {
    const html = read(prefix+'index.html');
    const notice=html.match(/<details [^>]*id="privacy">([\s\S]*?)<\/details>/)[1];
    for(const text of ['Vercel','Cloudflare','Mailgun','Gmail','LinkedIn','Observability Plus',prefix?'30 giorni':'30 days']) {
      assert.ok(notice.includes(text),text);
    }
    assert.doesNotMatch(html,/@gmail\.com/i);
    assert.doesNotMatch(html,/<(?:iframe|form|object|embed)\b|<[^>]+(?:src|poster)="(?:https?:)?\/\//i);
    for(const [,attributes] of html.matchAll(/<link ([^>]+)>/g)) {
      if (/rel="(?:icon|stylesheet|preload|preconnect|dns-prefetch)"/.test(attributes)) {
        assert.doesNotMatch(attributes,/href="(?:https?:)?\/\//);
      }
    }
    const script = read(html.match(/src="[^"]*?(orbita\.\w+\.js)"/)[1]);
    assert.doesNotMatch(script,/localStorage/);
    assert.doesNotMatch(html+script+read('404.html'),/gtag\(|googletagmanager|google-analytics|_vercel\/(?:insights|speed-insights)|document\.cookie|sendBeacon|XMLHttpRequest|fetch\s*\(/);
  }
  const csp = config.headers.find(h=>h.source==='/(.*)').headers.find(h=>h.key==='Content-Security-Policy').value;
  assert.match(csp,/connect-src 'self'/);
  const theme=fs.readFileSync(path.join(__dirname,'../site/theme.js'),'utf8').replaceAll('\r\n','\n');
  const digest=createHash('sha256').update(theme).digest('base64');
  const expected="script-src 'self' 'sha256-"+digest+"'";
  assert.equal(csp.split('; ').find(d=>d.startsWith('script-src')), expected, 'Update vercel.json to '+expected);
  for (const file of ['index.html','it/index.html','404.html']) {
    const html=read(file);
    assert.ok(html.includes('<script>'+theme+'</script>'));
    assert.doesNotMatch(html.replace(theme,''),/localStorage|src="[^"]*theme\.js"/);
  }
});

test('language entry points stay canonical without loading the other page in advance', t => {
  const read = release(t);
  const redirect = source => config.redirects.find(rule => rule.source === source && rule.permanent);
  const www = redirect('/:path(.*)');
  assert.deepEqual(www.has, [{type:'host', value:'www.godev.space'}]);
  assert.equal(www.destination, 'https://godev.space/:path*');
  assert.equal(config.trailingSlash, true);
  for (const prefix of ['', 'it/']) {
    assert.equal(redirect('/'+prefix+'index.html').destination, '/'+prefix);
    const html = read(prefix+'index.html');
    assert.doesNotMatch(html, /rel="(?:prefetch|prerender)"|type="speculationrules"/i);
    for(const [,href] of html.matchAll(/<link [^>]*rel="preload"[^>]*href="([^"]+)"/g)) {
      const url = new URL(href, 'https://godev.space/'+prefix);
      assert.ok(!['/', '/it/'].includes(url.pathname));
    }
  }
});

test('legacy links and the empty Atom feed survive migration', t => {
  const read = release(t);
  const feed = read('feed.xml');
  assert.match(feed,/<feed xmlns="http:\/\/www.w3.org\/2005\/Atom">/);
  assert.match(feed,/<link href="https:\/\/godev\.space\/feed\.xml" rel="self"/);
  assert.doesNotMatch(feed,/<entry>/);
  assert.match(read('404.html'),/href="\/it\/"/);
  for (const url of ['/blog/','/blog/tag/all/','/blog/tag/posts/']) {
    assert.ok(config.redirects.some(r=>r.source===url && r.destination==='/' && r.permanent));
  }
  assert.equal(config.framework,null);
  assert.equal(config.outputDirectory,'dist');
});

test('both versioned bundles are immutable while the retirement worker revalidates', t => {
  const read = release(t);
  const html = read('index.html');
  const assets=[...new Set(html.match(/(?:orbita|lessons)\.[a-f0-9]{12}\.(?:js|css)/g))];
  assert.equal(assets.length,4);
  for (const name of assets) {
    read(name);
    const rule=config.headers.find(h=>h.source==='/'+name.split('.')[0]+'.:hash([a-f0-9]{12}).:ext(js|css)');
    assert.ok(rule,name);
    assert.deepEqual(rule.headers,[{key:'Cache-Control',value:'public, max-age=31536000, immutable'}]);
  }
  const worker=config.headers.find(h=>h.source==='/service-worker.js');
  assert.deepEqual(worker.headers,[{key:'Cache-Control',value:'no-cache, must-revalidate'}]);
});

test('the retiring worker deletes only the old Workbox caches and unregisters even if storage is blocked', async t => {
  const read = release(t);
  for (const blocked of [false,true]) {
    const listeners = {};
    const removed = [];
    let unregistered = false;
    const self = {
      addEventListener(event, callback) {listeners[event]=callback;},
      registration:{async unregister() {unregistered=true;}}
    };
    const caches = {
      async keys() {
        if(blocked) throw Error('blocked');
        return ['eleventy-plugin-pwa-precache-v2-https://godev.space/','other-cache'];
      },
      async delete(key) {removed.push(key);}
    };
    vm.runInNewContext(read('service-worker.js'),{self,caches});
    assert.equal(listeners.fetch,undefined);
    let work;
    listeners.activate({waitUntil(promise){work=promise;}});
    if (blocked) await assert.rejects(work,/blocked/);
    else await work;
    assert.equal(unregistered,true);
    assert.deepEqual(removed,blocked?[]:['eleventy-plugin-pwa-precache-v2-https://godev.space/']);
  }
});

test('only validated Git revisions can be exposed for the release check', t => {
  const prior = process.env.VERCEL_GIT_COMMIT_SHA;
  t.after(() => {
    if (prior === undefined) delete process.env.VERCEL_GIT_COMMIT_SHA;
    else process.env.VERCEL_GIT_COMMIT_SHA=prior;
  });
  process.env.VERCEL_GIT_COMMIT_SHA='a'.repeat(40);
  assert.equal(release(t)('release.txt'),'a'.repeat(40)+'\n');
  process.env.VERCEL_GIT_COMMIT_SHA='unexpected';
  assert.throws(()=>release(t)('release.txt'),{code:'ENOENT'});
});

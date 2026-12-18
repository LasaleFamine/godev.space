// Local release checks only. Serve an in-memory copy, including Brotli transfer.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {brotliCompressSync} = require('node:zlib');
const build = require('./build.cjs');
const os = require('node:os');
const directory = fs.mkdtempSync(path.join(os.tmpdir(),'orbita-'));
const assets = new Map();
const types={jpg:'image/jpeg',png:'image/png',webp:'image/webp',svg:'image/svg+xml',html:'text/html',css:'text/css',js:'text/javascript',woff2:'font/woff2',txt:'text/plain',xml:'application/xml'};
try {
  build(directory);
  for (const name of fs.readdirSync(directory,{recursive:true})) {
    const ext=path.extname(name).slice(1);
    if(!types[ext]) continue;
    const raw=fs.readFileSync(path.join(directory,name));
    assets.set('/'+name.split(path.sep).join('/'),{raw,br:['woff2','png','webp','jpg'].includes(ext)?null:brotliCompressSync(raw),type:types[ext]});
  }
} finally {
  // This process created the unique temporary directory above.
  fs.rmSync(directory,{recursive:true,force:true});
}
const config = require('../vercel.json');
const headers = Object.fromEntries(config.headers.find(h=>h.source==='/(.*)').headers.map(h=>[h.key,h.value]));
const redirects = new Map(config.redirects.filter(r=>!r.has).map(r=>[r.source,r.destination]));
const port=Number(process.argv[2]||process.env.PORT||48175);
http.createServer((req,res)=>{
  const [url,query] = req.url.split(/\?(.*)/s);
  const target = redirects.get(url) || redirects.get(url+'/') || (url==='/it' && '/it/');
  if(target) { res.writeHead(308,{Location:target+(query?'?'+query:'')}); return res.end(); }
  const match=assets.get(url.endsWith('/')?url+'index.html':url);
  const file=match||assets.get('/404.html');
  const br=file.br && /\bbr\b/.test(req.headers['accept-encoding']||'');
  const payload=br?file.br:file.raw;
  if(br) res.setHeader('Content-Encoding','br');
  res.writeHead(match?200:404,{...headers,'Content-Type':url==='/feed.xml'?'application/atom+xml; charset=utf-8':file.type,'Content-Length':payload.length,'Vary':'Accept-Encoding',
    'Cache-Control':match && /\.[a-f0-9]{12}\./.test(url)?'public,max-age=31536000,immutable':'no-cache'});
  res.end(req.method==='HEAD'?undefined:payload);
}).listen(port,'127.0.0.1',()=>console.log('Local release at http://127.0.0.1:'+port+'/'));

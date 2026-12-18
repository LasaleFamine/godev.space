// Build an isolated static release. The editable preview stays noindex.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

const site = path.resolve(__dirname,'../site');

function build(directory) {
  const out = path.resolve(directory);
  fs.mkdirSync(out,{recursive:true});
  if (fs.readdirSync(out).length) throw new Error('Choose an empty output directory.');
  const read = name => fs.readFileSync(path.join(site,name),'utf8');
  const write = (name,data) => fs.writeFileSync(path.join(out,name),data);
  fs.mkdirSync(path.join(out,'it'));
  fs.cpSync(path.join(site,'fonts'),path.join(out,'fonts'),{recursive:true});

  function bundle(ext, files, prefix='orbita') {
    const source = files.map(read).join(ext==='js'?'\n;\n':'\n');
    const hash = createHash('sha256').update(source).digest('hex').slice(0,12);
    const name = prefix+'.'+hash+'.'+ext;
    write(name,source);
    return name;
  }
  const styles=bundle('css',['orbita.css']);
  const plates=bundle('css',['experiments.css','voyage.css'],'lessons');
  const lessons=bundle('js',['experiments.js','voyage.js'],'lessons');
  const scripts=bundle('js',['language.js','guide.js','station.js','mission.js']);
  // Resolve the color scheme before first paint without a blocking request.
  // The host allows just this inline script by its SHA-256 digest.
  const theme=read('theme.js').replaceAll('\r\n','\n');
  const page=file=>read(file).replace(/<script src="(?:\.\.\/|\/)?theme\.js"><\/script>/,()=>'<script>'+theme+'</script>');
  for (const file of ['feed.xml','service-worker.js','humans.txt','orbita.svg','avatar.webp','favicon.png','orbita-it.jpg','orbita-en.jpg']) {
    fs.copyFileSync(path.join(site,file),path.join(out,file));
  }
  write('404.html',page('404.html'));
  const sha=process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA;
  if (sha && /^[0-9a-f]{40}$/.test(sha)) write('release.txt',sha+'\n');
  const urls = [];
  for (const prefix of ['', 'it/']) {
    const base=prefix?'../':'./';
    const html=page(prefix+'index.html')
      .replace('  <meta name="robots" content="noindex,nofollow">\n','')
      .replace(/  <link rel="stylesheet"[\s\S]*?(?=<\/head>)/,
        '  <link rel="stylesheet" href="'+base+styles+'">\n  <script defer src="'+base+scripts+'"></script>\n')
      .replace(/data-lessons="[^"]+" data-plates="[^"]+"/, 'data-lessons="'+base+lessons+'" data-plates="'+base+plates+'"')
      .replace('href="it/index.html"', 'href="./it/"')
      .replace('href="../index.html"', 'href="../"');
    const url=html.match(/<link rel="canonical" href="([^"]+)"/)[1];
    if (url!=='https://godev.space/'+prefix || /noindex/.test(html)) throw new Error('Check canonical URL and indexing.');
    urls.push(url);
    write(prefix+'index.html',html);
  }
  write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
    urls.map(url=>'  <url><loc>'+url+'</loc></url>').join('\n')+'\n</urlset>\n');
  write('robots.txt','User-agent: *\nAllow: /\n\nSitemap: https://godev.space/sitemap.xml\n');
  return out;
}

if (require.main===module) {
  const out=path.resolve(__dirname,'../dist');
  // Replace only our ignored build directory, never a caller-provided path.
  const temp=fs.mkdtempSync(path.resolve(__dirname,'../.build-'));
  try {
    build(temp);
    fs.rmSync(out,{recursive:true,force:true});
    fs.renameSync(temp,out);
    console.log('Built dist/');
  } finally {
    fs.rmSync(temp,{recursive:true,force:true});
  }
}
module.exports=build;

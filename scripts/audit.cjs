// Run against the local export from serve.cjs with the Lighthouse CLI on PATH.
// Example: node audit.cjs 48175 /tmp/orbita-metrics 3
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const [port,dir,count='3']=process.argv.slice(2);
if (!/^\d+$/.test(port) || !dir || !/^[1-9]\d?$/.test(count)) throw Error('Expected port, report directory and optional run count.');
fs.mkdirSync(dir,{recursive:true});
if (fs.readdirSync(dir).length) throw Error('Choose an empty directory for the reports.');
const median=values=>values.slice().sort((a,b)=>a-b)[Math.floor(values.length/2)];
const totals=[];
for(let n=1;n<=Number(count);n++) {
  for (const [lang,route] of [['it','it/'],['en','']]) {
    for(const device of ['mobile','desktop']){
      const output=path.resolve(dir,lang+'-'+device+'-'+n+'.json');
      const args=['http://127.0.0.1:'+port+'/'+route,'--quiet','--output=json','--output-path='+output,
        '--chrome-flags=--headless --disable-background-networking --no-first-run'+(process.env.ORBITA_DARK==='1'?' --force-dark-mode':'')];
      if(device==='desktop') args.push('--preset=desktop');
      execFileSync('lighthouse',args,{stdio:'inherit'});
      const {lighthouseVersion,finalDisplayedUrl,categories,audits,runtimeError}=JSON.parse(fs.readFileSync(output,'utf8'));
      if (runtimeError || finalDisplayedUrl!==args[0]) throw Error('Check the page and the report at '+output);
      const requests=audits['network-requests'].details.items;
      if(requests.some(r=>!r.url.startsWith('http://127.0.0.1:'+port+'/') && !r.url.startsWith('data:'))) {
        throw Error('A resource was requested outside the local site. Check '+output);
      }
      const scores=Object.fromEntries(Object.entries(categories).map(([k,v])=>[k,Math.round(v.score*100)]));
      const metric=name=>audits[name].numericValue;
      const result={lang,device,n,lighthouseVersion,...scores,
        lcpMs:Math.round(metric('largest-contentful-paint')),tbtMs:Math.round(metric('total-blocking-time')),
        cls:Math.round(metric('cumulative-layout-shift')*10000)/10000,bytes:metric('total-byte-weight')};
      totals.push(result);
      console.log(JSON.stringify(result));
    }
  }
}
fs.writeFileSync(path.join(dir,'runs.json'),JSON.stringify(totals,null,2)+'\n');
for(const lang of ['en','it']) for(const device of ['mobile','desktop']){
  const rows=totals.filter(item=>item.lang===lang&&item.device===device);
  const mid=field=>median(rows.map(item=>item[field]));
  if(mid('performance')<95 || mid('lcpMs')>2500 || mid('tbtMs')>200 || mid('cls')>.1 ||
    rows.some(row=>row.accessibility!==100 || row.seo!==100 || row['best-practices']!==100 || row.bytes>100*1024)) {
    console.error('Audit budget failed for '+lang+' '+device);
    process.exitCode=1;
  }
}

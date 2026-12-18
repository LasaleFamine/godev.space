/* Original generative print for Orbita. All coordinates are CSS pixels. */
(() => {
  const sky = document.getElementById('sky');
  const poster = document.querySelector('.poster');
  const dusk = document.getElementById('dusk');
  const air = dusk.getContext('2d');
  const link = document.getElementById('link');
  const art = sky.getContext('2d');
  const live = link.getContext('2d');
  if (!air || !art || !live) return;
  const ink = '#172e34', cream = '#f5eedb', orange = '#eb5526';
  let dark = document.documentElement.dataset.theme === 'dark';
  const pi = Math.PI, full = 2*pi;
  let width, height, station, target, unit, seed, pad, world;
  let flight = {mode:'hold',slot:0,wind:36};
  let shade=0, desiredShade=0, fadeFrom=0, fadeStart=0;
  let stars=[], windows=[], townScale=1, pulse=0;
  const clamp = f => Math.max(0, Math.min(1,f));
  const ease = f => clamp(f)**2 * (3-2*clamp(f));
  let time = 0, last = 0, frame = 0, inView = true;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduced.matches || orbita.saved.paused === true;
  const motion = document.getElementById('motion');

  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function line(ctx, color, size, ...coords) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.moveTo(coords[0], coords[1]);
    for (let i=2;i<coords.length;i+=2) ctx.lineTo(coords[i],coords[i+1]);
    ctx.stroke();
  }
  function shape(ctx, color, ...coords) {
    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.moveTo(coords[0], coords[1]);
    for (let i=2;i<coords.length;i+=2) ctx.lineTo(coords[i], coords[i+1]);
    ctx.closePath();
    ctx.fill();
  }
  function circle(ctx, color, x,y,r) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.arc(x,y,r,0,full);
    ctx.fill();
  }
  function box(color,x,y,w,h) {
    art.fillStyle=color;
    art.fillRect(x,y,w,h);
  }
  function star(x,y,r) {
    shape(art, dark?'#f3d09e':ink,x,y-r,x+r*.16,y-r*.15,x+r*.85,y,x+r*.16,y+r*.14,x,y+r,x-r*.16,y+r*.14,x-r*.85,y,x-r*.16,y-r*.15);
  }
  function drawPlanet(x,y,r) {
    art.save();
    art.translate(x,y);
    art.rotate(-.34);
    art.scale(r/145,r/145);
    // All rings share a plane and pass behind the upper limb.
    function rings(front) {
      for(let j=0;j<90;j++) {
        if (j>29 && j<34 || j>62 && j<68 || j===78) continue;
        let a = 173+j*1.52;
        art.beginPath();
        art.ellipse(0,0,a,a*.201,0,front?0:pi,front?pi:full);
        art.strokeStyle = dark
          ? (j<30 ? '#8bb2c1' : j<63 ? '#ff975c' : '#f1d7ae')
          : (j<30 ? ink : j<63 ? '#ba411d' : ink);
        art.lineWidth = j===28 || j===62 ? 2.8 : j<18 ? 1.65 : j<47 ? .88 : j<74 ? 1.25 : .63;
        art.globalAlpha = j<13 ? .63 : .95;
        art.stroke();
      }
      art.globalAlpha=1;
    }
    if(dark) {
      // A thin rim of reflected light on the shadowed side of the planet.
      circle(art,'#ffb16e',0,0,146);
    }
    rings(false);
    art.save();
    art.beginPath();
    art.arc(0,0,145,0,full);
    art.clip();
    box('#e95224',-146,-146,292,292);
    // A tilted sphere printed in broad bands with fine ink contours.
    const bands = [[-150,'#ea6632'],[-111,'#f48347'],[-88,'#ed5f2d'],[-85,'#fca264'],[-80,'#f58342'],[-65,'#ef5d29'],[-32,'#cf401f'],[-26,'#e94d21'],[-9,'#ed6532'],[-5,'#ff9348'],[0,'#ffae61'],[9,'#de4e24'],[14,'#e05426'],[44,'#c94124'],[59,'#ea5c28'],[75,'#bd4025'],[79,'#ee6d35'],[92,'#ca4223'],[122,'#ad3d25']];
    for (const [v,c] of bands) {
      art.beginPath(); art.moveTo(-162,v);
      art.quadraticCurveTo(0,v+71,162,v);
      art.lineTo(162,160);art.lineTo(-162,160);art.fillStyle=c;art.fill();
    }
    for(let i=0;i<165;i++){
      const v=-178+i*2.15;
      art.beginPath(); art.moveTo(-165,v);
      art.quadraticCurveTo(0,v+70+Math.sin(i*.155)*3,165,v);
      art.strokeStyle = i%5 === 1 ? cream : ink;
      art.globalAlpha = i%5===1 ? .42 : .12+.15*rand();
      art.lineWidth=.4+rand()*.65;
      art.stroke();
    }
    art.globalAlpha=1;
    // The terminator is halftoned, with larger dots toward the dark limb.
    art.fillStyle=ink;
    for(let y=-145;y<=145;y+=2.9) {
      const row=Math.round((y+145)/2.9);
      art.beginPath();
      for(let x=-145+(row%2)*1.45;x<146;x+=2.9) {
        const z=Math.sqrt(Math.max(0,145*145-x*x-y*y));
        const l=(x*.72+y*.69-z*.49)/145;
        const rad=Math.max(.08, Math.min(2.35,.17+2.55*l));
        if(rad>.12){ art.moveTo(x+rad,y); art.arc(x,y,rad,0,full); }
      }
      art.fill();
    }
    art.restore();
    rings(true);
    art.restore();
  }

  function hill(x,phase) {
    return Math.sin(x*.016+phase)*.31+Math.sin(x*.032+phase*.6)*.18+
      Math.sin(x*.077+phase)*.065+Math.sin(x*.193+phase)*.033;
  }
  function terrain(base,amplitude,phase,colour,curve,rough=1) {
    const at = x => height-base-amplitude*(hill(x/unit,phase)+curve(x/width));
    art.fillStyle=colour;art.beginPath();art.moveTo(-1,height);
    for(let x=-1;x<=width+3;x+=1.3) art.lineTo(x,at(x)-rand()*rough);
    art.lineTo(width+3,height);art.closePath();art.fill();
    return at;
  }
  function cypress(x,y,h,tone) {
    const w=h*.095;
    box(tone,x-w*.26,y-h*.5,w*.52,h*.55);
    art.beginPath(); art.moveTo(x,y-h);
    art.bezierCurveTo(x+w*.6,y-h*.95,x+w*2.2,y+h*.06,x,y-h*.1);
    art.bezierCurveTo(x-w*2,y-h*.02,x-w,y-h*.91,x,y-h);
    art.fillStyle=tone;art.fill();
  }
  function town(x,y,s) {
    windows=[];
    townScale=s;
    art.save();art.translate(x,y);art.scale(s,s);
    const blue=dark?'#183247':'#375459', rust=dark?'#ae624e':'#be5c38';
    const limestone=dark?'#b78d77':'#f1d6a5';
    for(let layer=0;layer<3;layer++){
      for(let i=0;i<36;i++){
        const a=rand()*342-171;
        const w=7+rand()*22;
        const h=7+rand()*17;
        const top=5+layer*11-h+Math.abs(a)*.19;
        const wall=rand()>.42 ? (dark?'#647484':'#e1c49b') : (dark?'#a48b7e':'#f1dcb8');
        box(blue,a,top,w,h+25); box(wall,a,top,w*.74,h+25);
        shape(art,rand()>.38?rust:blue,a-1,top,a+w*.5,top-w*.24,a+w+1,top);
        if(i%4===0) box(blue,a+w*.68,top-5,2,7);
        for(let l=4;l<h;l+=6) for(let m=2;m<w*.65;m+=5) {
          box(blue,a+m,top+l,1.8,3);
          if(layer>0 && (i+m+l)%3===0) windows.push([x+(a+m)*s,y+(top+l)*s]);
        }
      }
      if(layer===0){
        // A domed church and a compact limestone bell tower.
        box(blue,-24,-27,46,43); box(limestone,-21,-25,27,42);
        box(blue,-20,-35,31,9); box(limestone,-18,-34,19,7);
        art.beginPath();art.arc(-5,-35,15,pi,full);art.fillStyle=rust;art.fill();
        art.beginPath();art.arc(-5,-35,15,pi*1.52,full);art.lineTo(-5,-35);art.fillStyle=blue;art.fill();
        box(blue,-7,-54,5,6);line(art,blue,1.5,-5,-61,-5,-53);line(art,blue,1.3,-8,-58,-2,-58);
        box(blue,24,-48,14,55);box(dark?limestone:'#ebcf9c',25,-47,9,47);
        for(let k=0;k<3;k++) box(blue,22,-49+k*13,18,2);
        box(blue,28,-44,4,7);circle(art,blue,30,-44,2);
        shape(art,blue,24,-49,31,-63,38,-49);box(blue,30,-68,1.4,6);
      }
    }
    art.restore();
  }

  function dish(x,y,s) {
    art.save();art.translate(x,y);art.scale(s,s);
    // The drive, braces and feed form one rigid parabolic antenna.
    shape(art,ink,-35,1,-9,-64,10,-64,39,1);
    shape(art,'#6b7770',-28,-5,-8,-48,-3,-5);
    shape(art,'#c1b399',9,-29,23,-6,9,-6);
    line(art,ink,4,-21,-14,2,-44);
    box(ink,-46,-6,94,15);box(ink,-33,-13,70,10);
    circle(art,ink,0,-66,13);circle(art,'#d7c299',0,-66,6);
    art.translate(-3,-74);
    art.rotate(-1.06);
    art.beginPath();art.moveTo(-77,-41);art.quadraticCurveTo(0,48,77,-41);
    art.closePath();art.fillStyle=ink;art.fill();
    for(let u=-72;u<78;u+=10) {
      line(art,'#8e9281',.8,u,-40,u*.2,-4);
    }
    art.beginPath();art.ellipse(0,-41,77,8,0,0,full);art.fillStyle=ink;art.fill();
    art.beginPath();art.ellipse(0,-42,72,5,0,0,full);art.fillStyle=dark?'#e4b390':'#bba688';art.fill();
    line(art,ink,2.1,-63,-41,0,-103,62,-41);
    line(art,ink,2,-25,-40,0,-103,28,-40);
    box(ink,-5,-106,10,12);box(orange,-4,-110,8,5);
    art.restore();
    return [x-99*s,y-128*s];
  }

  let resolution;
  function draw() {
    const w=sky.clientWidth, h=sky.clientHeight;
    if(!w || !h) return;
    const density=Math.min(2,window.devicePixelRatio || 1,3100/w,Math.sqrt(3600000/(w*h)));
    if(w===width && h===height && density===resolution) return;
    width=w; height=h; resolution=density;
    for(const canvas of [sky,link,dusk]){
      canvas.width=Math.round(width*density);canvas.height=Math.round(height*density);
      canvas.getContext('2d').setTransform(density,0,0,density,0,0);
    }
    seed=3287;
    const mobile=matchMedia('(max-width: 630px)').matches;
    const radius=mobile?Math.min(width*.166,93):Math.min(width*.106,height*.254,223);
    const px=mobile?width*.62:width*(width<800?.757:.741);
    const py=mobile?height-Math.min(219,width*.428)-42:height*.323;
    unit=mobile?Math.min(width/670,.82):Math.min(width/1290,1.6);
    const u=unit;
    art.clearRect(0,0,width,height);
    world={px,py,radius,mobile};
    stars=Array.from({length:170},()=>[rand()*width,rand()*height,rand()*1.45]);
    seed=3287;
    // Registration marks and orbital tracks on the open paper.
    art.save();
    art.beginPath();art.rect(mobile?0:width*.51,mobile?py-radius*1.29:0,width,height);art.clip();
    art.strokeStyle=dark?'#9fb5c4':'#7d8171';
    art.lineWidth=.68;
    art.setLineDash([2,5]);
    art.beginPath();art.ellipse(px,py,radius*1.73,radius*1.17,.43,0,full);art.stroke();
    art.setLineDash([]);
    for(let i=0;i<84;i++){
      const x=px+(rand()-.5)*radius*5.2,y=py+(rand()-.5)*radius*3;
      if(y>height-144*u-55)continue;
      if (i%10===0) star(x,y,rand()*4+3); else circle(art,dark?'#b8cbc9':ink,x,y,.3+rand()*.7);
    }
    circle(art,dark?'#dd9b70':ink,px-radius*1.44,py-radius*.72,Math.max(3,radius*.076));
    circle(art,cream,px-radius*1.46,py-radius*.745,Math.max(2,radius*.048));
    art.restore();
    drawPlanet(px,py,radius);
    // Three layers of coast, the town and the dark foreground ridge.
    const bottom=mobile?43:53;
    const hills=mobile?u:Math.min(u,height/540);
    const coast=dark?'#2b4959':'#557276';
    const rock=dark?'#0c1e2b':ink;
    const far=terrain(bottom+52*hills,37*hills,21,dark?'#726175':'#dec7a4',p=>
      1.09*Math.exp(-((p-.46)**2)/.013)+.33*Math.sin(p*8.6),2);
    for(let i=0;i<Math.min(1900,Math.ceil(width*1.6));i++){
      const x=rand()*width;
      const y=far(x)+rand()*18*hills;
      box(dark?'#987773':'#ccb38f',x,y,rand()*6,.75);
    }
    const mid=terrain(bottom+30*hills,30*hills,13,dark?'#495a72':'#9baba0',p=>.48*Math.sin(20*p)+.62,3);
    const villageX=width*(mobile?.312:.59);
    town(villageX,mid(villageX)+2,Math.max(.45,hills*.85));
    const near=terrain(bottom+12*hills,33*hills,27,coast,p=>.53*Math.sin(11*p-.6)+.25,4);
    for(let i=0;i<85;i++){
      const x=rand()*width;
      cypress(x,near(x)+5,hills*(13+rand()*26),coast);
    }
    const ridge=terrain(bottom+5,23*hills,4,rock,p=>.18+1.23*Math.exp(-((p-.84)**2)/.017)+.26*Math.sin(15*p),3);
    box(rock,0,height-bottom,width,bottom);
    for(let k=0;k<(mobile?17:28);k++){
      const x=rand()*width;
      cypress(x,ridge(x)+6,hills*(16+rand()*40),rock);
    }
    const dx=width*(mobile?.862:.87);
    const dy=ridge(dx)+3;
    station=dish(dx,dy,Math.min(hills*.98,1.6));
    // Service hut and radio mast.
    box(ink,dx+40*u,dy-22*u,49*u,43*u);
    box(ink,dx+37*u,dy-23*u,54*u,3*u);
    box('#b3b09a',dx+49*u,dy-17*u,11*u,6*u);
    box(orange,dx+63*u,dy-17*u,5*u,6*u);
    const mx=dx+73*u;
    line(art,ink,1.9,mx,dy-23*u,mx,dy-103*u);
    line(art,ink,1.1,mx-24*u,dy-13*u,mx,dy-89*u,mx+24*u,dy-13*u);
    for(let j=0;j<5;j++)line(art,ink,1.4,mx-6*u,dy-(56+j*7)*u,mx+6*u,dy-(56+j*7)*u);
    circle(art,orange,mx,dy-104*u,Math.max(1.9,3*u));
    target=[px-1.59*radius,py+1.1*radius];
    const padX=width*(mobile?.125:.32);
    pad=[padX,ridge(padX)-2,Math.max(.5,Math.min(1.35,hills*.85))];
    windows=windows.filter(([x,y])=>y<near(x)-2 && y<ridge(x)-6);
    // Single seeded grain pass, cached until the poster changes size.
    const tile=document.createElement('canvas');
    tile.width=tile.height=192;
    const tc=tile.getContext('2d');
    const data=tc.createImageData(192,192);
    for(let i=0;i<data.data.length;i+=4){
      const tone=rand()<.52 ? 24:248;
      data.data[i]=data.data[i+1]=data.data[i+2]=tone;
      data.data[i+3]=Math.floor(rand()*(dark?12:21));
    }
    tc.putImageData(data,0,0);
    art.fillStyle=art.createPattern(tile,'repeat');art.fillRect(0,0,width,height);
    paintSky();
    paint(performance.now());
  }

  // Blend a printed daytime sky into a sunset and a deep blue night.
  function paintSky(){
    const t=shade;
    // The flight clock stays the same. In dark mode the last sunlight
    // stays low on the horizon, leaving the reading area in shadow.
    const palette = dark ? [
      ['#0d1b27','#182e46','#c1715b'],
      ['#0d1b27','#1a2e47','#ab6060'],
      ['#0c1928','#1b2c47','#925572'],
      ['#0b1828','#172c49','#774e6d'],
      ['#0b1827','#162c48','#554568'],
      ['#0a1826','#132944','#344568'],
      ['#091725','#10253b','#26455e']
    ] : [
      ['#f5eedb','#f5eedb','#f5eedb'],
      ['#e7d4be','#ffd19a','#f0a15e'],
      ['#aeafae','#ffc48c','#fc7546'],
      ['#293e59','#675170','#ef7450'],
      ['#152d45','#324664','#b86556'],
      ['#0c2036','#1b3652','#735167'],
      ['#09192c','#152d46','#414160']
    ];
    const i=Math.min(5,Math.floor(t));
    const gradient=air.createLinearGradient(0,0,0,height);
    const stops = dark ? [0,world.mobile ? .68 : .61,.9] : [0,.52,.9];
    palette[i].forEach((a,j)=>{
      const b=palette[i+1][j];
      const rgb=[1,3,5].map(k=>Math.round(parseInt(a.slice(k,k+2),16)*(1-t+i)+parseInt(b.slice(k,k+2),16)*(t-i)));
      gradient.addColorStop(stops[j],'rgb('+rgb.join(',')+')');
    });
    air.fillStyle=gradient;
    air.fillRect(0,0,width,height);
    const night=ease((t-2)/2.45);
    poster.style.setProperty('--night',dark?night*.38:night);
    poster.style.setProperty('--title-color',dark?'#eee6d4':t>2.58?cream:ink);
    poster.style.setProperty('--title-accent',dark?'#ffa474':t>2.58?'#ffae79':'#a83213');
    const horizon=height-54-60*unit;
    const sunY=horizon+(t-2.6)*41*unit;
    const sunX=width*(world.mobile?.28:.49);
    air.globalAlpha=dark ? 0 : clamp(t)*clamp(4-t);
    circle(air,'#fff1c7',sunX,sunY,world.radius*.29);
    air.globalAlpha=dark ? .65+night*.35 : night;
    for(const [x,y,r] of stars){
      const clear=world.mobile ? y>world.py-world.radius*1.3 : x>width*.49 || y>height*.74;
      if(y<horizon && clear) circle(air,cream,x,y,r*.85);
    }
    air.globalAlpha=1;
  }
  function rocket(x,y,size,angle,flame) {
    live.save();
    live.translate(x,y);live.rotate(angle);live.scale(size,size);
    if(flame) {
      const burn=flame*(1+.1*Math.sin(time*40));
      shape(live,orange,-8,0,0,burn,8,0);
      shape(live,'#fff0ab',-5,0,0,burn*.67,5,0);
    }
    shape(live,ink,-10,-6,-10,-66,-7,-82,0,-94,7,-82,10,-66,10,-6);
    shape(live,cream,-8,-7,-8,-67,-5,-80,0,-91,6,-79,8,-67,8,-7);
    shape(live,'#be3d25',-8,-67,-5,-80,0,-92,6,-79,8,-67);
    shape(live,'#e55b27',-8,-7,-8,-33,-18,-12,-18,-1);
    shape(live,'#bd3d23',8,-7,8,-33,18,-12,18,-1);
    shape(live,'#182a383b',0,-90,8,-67,8,-7,1,-7);
    line(live,ink,4,-8,-38,8,-38);
    line(live,orange,3,-8,-31,8,-31);
    circle(live,ink,0,-54,5);
    circle(live,'#85afb2',0,-54,3.3);
    shape(live,ink,-5,-8,5,-8,8,0,-8,0);
    live.restore();
  }

  function drawPad(x,y,s) {
    live.save();live.translate(x,y);live.scale(s,s);
    live.fillStyle=ink;
    live.fillRect(-42,0,76,13);
    live.fillRect(-33,-78,3,78);
    live.fillRect(-22,-78,3,78);
    for(let i=0;i<6;i++)line(live,ink,1.4,-32,-i*13,-20,-i*13-13,-32,-i*13-13);
    line(live,ink,3,-33,-71,-9,-71);
    line(live,ink,1,-27,-97,-27,-75);
    // A small windsock shows the same wind as the gauge.
    const tip=-27+flight.wind*.88;
    const drop=17-flight.wind*.41+1.8*Math.sin(time*5);
    shape(live,orange,-27,-96,tip,-96+drop,tip,-91+drop,-27,-88);
    line(live,cream,2.4,-27+flight.wind*.43,-96+drop*.5,-27+flight.wind*.43,-89+drop*.5);
    live.restore();
  }

  function satellite(x,y,scale,opening,angle){
    live.save();
    live.translate(x,y);live.rotate(angle);live.scale(scale,scale);
    live.fillStyle=ink;live.strokeStyle=cream;live.lineWidth=1;
    live.fillRect(-6,-8,12,16);live.strokeRect(-6,-8,12,16);
    for (const side of [-1,1]){
      live.save();live.scale(opening*side,1);
      live.fillRect(6,-1,6,2);
      live.fillRect(11,-6,17,12);
      live.strokeRect(11,-6,17,12);
      for(let i=0;i<3;i++)line(live,cream,.6,15+5*i,-6,15+5*i,6);
      line(live,cream,.6,11,0,28,0);
      live.restore();
    }
    live.fillStyle=orange;live.fillRect(-3,-6,6,6);
    live.restore();
  }

  function ring(x,y,r,alpha,colour) {
    live.save();live.globalAlpha=alpha;
    live.strokeStyle=colour;live.lineWidth=1.6;
    live.beginPath();live.arc(x,y,r,0,full);live.stroke();live.restore();
  }

  // The vehicle accelerates off the pad and pitches over. The tangent sets its attitude.
  function trajectory(t) {
    const [x,y]=pad;
    const [tx,ty]=target;
    // A tall viewport leaves open sky above the planet. Climb into it before release.
    if (world.mobile) {
      const level=height*.205;
      return [x+width*.34*t*t*t, level+(y-level)*(1-t)**2];
    }
    const top=height*.19;
    const end=tx-width*.045;
    const u=1-t;
    return [
      u*u*u*x + 3*u*u*t*x + 3*u*t*t*(x+(end-x)*.42) + t*t*t*end,
      u*u*u*y + 3*u*u*t*(y-(y-top)*.90) + 3*u*t*t*top + t*t*t*(ty-world.radius*.54)
    ];
  }
  function exhaust(t,progress) {
    const [x,y,s]=pad;
    for(let j=0;j<35;j++){
      const lifetime=clamp((t-1.52-(j%10)*.067)/2.4);
      if(!lifetime || lifetime>=1)continue;
      const side=j%2===0?1:-1;
      live.globalAlpha=(1-lifetime)**1.5;
      circle(live,['#d89359','#eedab1','#f8eaca','#efe1bc'][j%4],
        x+s*side*(7+Math.sin(j*51)*5+lifetime*(65+j*4)),
        y-s*(lifetime*(j%9)*9+Math.sin(j*34)*5+3),s*(7+(j%8)*.8+25*lifetime));
    }
    if (progress>0) {
      for(let j=0;j<64;j++){
        const f=j/64;
        if(f>=progress) break;
        const age=progress-f+Math.max(0,t-4.25)*.46;
        if(age>1)continue;
        const [tx,ty]=trajectory(f);
        live.globalAlpha=(1-age)**2*.67;
        circle(live,j%3===0?'#ffb16e':'#ffedd0',tx+(age*(Math.sin(j*6)*13+20))*s,ty+age*7*s,(2+age*9)*s);
      }
    }
    live.globalAlpha=1;
  }

  let wasIdle=false;
  function paint(now){
    if(!station)return;
    const {mode,wind}=flight;
    const done=mode==='online', flying=mode==='flying';
    const t=done?10:flying?Math.max(0,(now-flight.stamp)/1000):0;
    const [x,y,s]=pad;
    const [ax,ay]=station;
    const night=dark || shade>2.55, light=night?cream:ink;
    // The rocket and windsock occupy a small strip between launches.
    const idle=!flying && !done;
    if (idle && wasIdle) {
      const strip=width*(world.mobile?.29:.18);
      live.clearRect(x-strip,y-120*s-4,2*strip+64*s,145*s+8);
    } else live.clearRect(0,0,width,height);
    wasIdle=idle;
    // Moving air, visible in the open part of the landscape.
    if(!flying && !done) {
      const lane=world.mobile ? width*.29 : width*.18;
      for(let j=0;j<6;j++){
        const p=(time*(wind/90)+j*.34)%1;
        const h=y-(29+((j*23)%74))*s;
        const a=x+(p-.54)*lane*1.6;
        live.globalAlpha=Math.sin(p*pi)*.47;
        line(live,light,1.1,a,h,a+wind*s*1.5,h);
      }
      live.globalAlpha=1;
    }
    drawPad(x,y,s);
    if(t<1.68) {
      rocket(x,y,s,0,t>1.45?15:0);
      if(flying) {
        const n=Math.floor(t/.56),tick=(t/.56)%1;
        const cx=world.mobile?width*.5:width*.225;
        const cy=world.mobile?height*.32:height*.58;
        const r=Math.max(34,48*s);
        circle(live,ink,cx,cy,r);
        ring(cx,cy,r*(1+tick*.38),1-tick,orange);
        live.save();
        live.fillStyle=cream;live.font='bold '+r*1.33+'px Barlow, sans-serif';
        live.textAlign='center';live.textBaseline='middle';
        live.fillText(String(3-n),cx,cy-2);live.restore();
      }
    }
    if(flying && t>1.45 && t<6.5){
      const progress=clamp((t-1.68)/2.57)**1.65;
      exhaust(t,progress);
      if(t>=1.68 && t<4.25) {
        const [rx,ry]=trajectory(progress);
        const [nx,ny]=trajectory(progress+.001);
        const angle=Math.atan2(nx-rx,ry-ny);
        rocket(rx,ry,s*(1-.79*ease(progress)),angle,50);
      }
    }
    if(t>=4.25){
      const travel=ease((t-4.25)/(world.mobile?1.77:1.44));
      const [rx,ry]=trajectory(1);
      const arc=world.mobile?Math.sin(pi*travel)*width*.425:0;
      const slide=world.mobile?(1-Math.cos(pi*travel))/2:travel;
      const sx=rx+(target[0]-rx)*slide+arc+Math.sin(time*.65)*12*unit*travel;
      const sy=ry+(target[1]-ry)*slide-Math.cos(time*.65)*9*unit*travel;
      const reach=ease((t-5.22)/.81);
      if(reach>0) {
        live.save();
        live.setLineDash([3,5]);
        line(live,light,1.35,sx,sy,sx+(ax-sx)*reach,sy+(ay-sy)*reach);
        live.restore();
        const p=reach<1?reach:(time*.48)%1;
        circle(live,cream,sx+(ax-sx)*p,sy+(ay-sy)*p,5.5);
        circle(live,orange,sx+(ax-sx)*p,sy+(ay-sy)*p,3.7);
      }
      satellite(sx,sy,Math.max(.68,unit),ease((t-4.3)/.93),1.2-1.64*travel);
      if (t<6.4) {
        const p=(t-4.25)/2.15;
        ring(sx,sy,Math.max(.65,s)*85*p,(1-p)*.9,light);
      }
      if(t>5.95) {
        const f=clamp((t-5.95)/1.15);
        for(let i=0;i<3;i++){
          const wave=(pulse*.47+i/3)%1;
          ring(ax,ay,(6+62*wave)*s,(1-wave)*.9,night?'#ffd090':orange);
        }
        // Light up the settlement from the antenna side.
        for(const [wx,wy] of windows){
          if (wx < (world.mobile?.64:.80)*width-f*width*.58) continue;
          const size=Math.max(1.2,townScale*1.7);
          circle(live,'#ffb12f55',wx,wy,size*2.35);
          circle(live,'#ffeb99',wx,wy,size);
        }
        if(f<1)ring(ax,ay,width*f*.6,(1-f)*.67,cream);
      }
    }
  }

  function advance(now) {
    const idle=shade===desiredShade && !['online','flying'].includes(flight.mode);
    if(now-last>(idle?60:32)){
      const dt=Math.min(100,now-last)/1000;
      time+=dt;pulse+=dt;last=now;
      if(shade!==desiredShade){
        const progress=ease((now-fadeStart)/420);
        shade=progress===1?desiredShade:fadeFrom+(desiredShade-fadeFrom)*progress;
        paintSky();
      }
      paint(now);
    }
    frame=requestAnimationFrame(advance);
  }
  function play(){
    cancelAnimationFrame(frame);
    motion.setAttribute('aria-pressed',String(paused));
    const label=orbita.it ? (paused?'Riprendi':'Pausa') : (paused?'Resume motion':'Pause motion');
    motion.querySelector('.motion-copy').textContent=label;
    motion.setAttribute('aria-label',orbita.it ? label+' animazioni' : label);
    if(paused && world){shade=desiredShade;paintSky();paint(performance.now())}
    if(!paused && !document.hidden && inView)frame=requestAnimationFrame(advance);
  }
  motion.hidden=false;
  motion.addEventListener('click',()=>{paused=!paused;play()});
  reduced.addEventListener('change',()=>{paused=reduced.matches;play()});
  document.addEventListener('visibilitychange',play);
  window.addEventListener('missionchange',e=>{
    flight=e.detail;
    poster.classList.toggle('in-flight',flight.mode==='flying');
    if(flight.mode==='flying')pulse=0;
    fadeFrom=shade;
    fadeStart=flight.stamp;
    desiredShade=flight.slot;
    if(paused || !inView || (orbita.saved.flight && !world)) shade=desiredShade;
    if(world){paintSky();paint(flight.stamp)}
  });
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;play()}).observe(sky);
  // A background tab can lose one canvas while the other layers survive.
  for (const canvas of [sky,link,dusk]) {
    canvas.addEventListener('contextrestored',()=>{ resolution=0; draw(); });
  }
  document.addEventListener('themechange', () => {
    dark = document.documentElement.dataset.theme === 'dark';
    resolution = 0;
    draw();
  });
  new ResizeObserver(draw).observe(sky);
  play();
})();

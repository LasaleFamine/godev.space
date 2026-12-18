/* Small, local teaching examples. All illustrations use a 360 × 106 printing plate. */
function createExperiments(it) {
  const town = '<path fill="#927e61" d="M0 95V79l14-4v-9l10-6 10 6v9h13v-9h9v12h17v-6l12-5 10 5v8h41l13-10 12 10h10v-8l9-4 9 4v13h77v-9l11-6 11 6v8h19V69l9-4 9 4v8h11v-8h14v10h10v16Z"/>';
  const hills = '<path fill="#bdad8e" d="M0 66Q55 40 127 72T248 62T360 68V106H0Z"/>' + town +
    '<path fill="#325557" d="M0 85Q33 74 81 86T186 85T289 88T360 78V106H0Z"/>';
  const sea = '<path fill="#436d72" d="M0 85q9-5 18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0v30H0Z"/>' +
    '<path stroke="#e6d9ba" d="M25 92h43m-20 7h30m165-6h36m-12 5h45m-174 0h44"/>';
  const sun = '<circle cx="294" cy="31" r="20" class="sun"/>';
  const stars = '<path fill="#f3e8cd" d="M22 18h3v3h-3zm29 29h2v2h-2zm61-30h2v2h-2zm63 30h2v2h-2zm-49 14h2v2h-2zm65-42h3v3h-3zm51 4h2v2h-2zm96 16h3v3h-3z"/>';
  const ship = '<path d="M-8 9v-19L0-21l8 11V9l6 8-14-4-14 4z"/><path fill="var(--mail)" d="M-6 8V-8H6V8z"/><path class="sun" d="M-6-9l6-10 6 10zm3 23h6L0 26z"/><circle cy="-2" r="3"/>';
  const letter = '<rect x="-15" y="-10" width="30" height="20" rx="1" fill="var(--mail)" stroke="currentColor" stroke-width="2"/><path fill="none" stroke="currentColor" stroke-width="2" d="M-14-9 0 2 14-9"/>';
  const txt = (x,y,text,colour='currentColor') => '<text x="'+x+'" y="'+y+'" fill="'+colour+'" text-anchor="middle">'+text+'</text>';
  const at = (x,y,content) => '<g transform="translate('+x+' '+y+')">'+content+'</g>';
  const move = (kind,content,delay=0) => '<g class="'+kind+'" style="animation-delay:'+delay+'ms">'+content+'</g>';
  const card = (art,caption,actions) => ({art,caption,actions});

  function story() {
    let choice = 0;
    let night = false;
    const endings = it ? ['inseguì una stella cadente.', 'portò una lettera a una stella.', 'fece amicizia con la Luna.'] : ['chased a falling star.', 'delivered a letter to a star.', 'made a new friend on the moon.'];
    return action => {
      if (action === 0) choice = (choice+1)%endings.length;
      if (action === 1) night = !night;
      const background = night ? '<rect width="360" height="106" fill="#243f55"/>'+stars+ '<circle cx="286" cy="31" r="19" fill="#f7e3ba"/><circle cx="293" cy="26" r="17" fill="#243f55"/>' : sun;
      const object = [ '<path fill="#ed722c" d="M0-15l3 12 18 3-18 3-3 12-3-12-19-3 19-3Z"/>', letter, '<circle r="12" fill="#d7763b"/><ellipse rx="23" ry="5" transform="rotate(-20)" fill="none" stroke="#fff1cd" stroke-width="3"/>' ][choice];
      const art = background + hills + at(223,40,move('appear',object,390)) +
        at(167,52,move('soar','<g transform="rotate(58)">'+ship+'</g>'));
      if (it) {
        const line = (night ? 'A mezzanotte' : 'Al tramonto') + ', in Sicilia, un razzo ' + endings[choice];
        return card(art,'«'+line+'» '+(action===0?'Stesso inizio, un altro finale.':'Cambia il finale e lascia intatto l’inizio.'), ['Altro finale',night?'Al tramonto':'Di notte']);
      }
      const line = (night ? 'At midnight' : 'At sunset') + ' in Sicily, a rocket ' + endings[choice];
      return card(art,'“'+line+'” '+(action===0?'Same beginning, another possible ending.':'Try a different ending with the same beginning.'), ['New ending',night?'Set at sunset':'Set at night']);
    };
  }

  function boat() {
    // Deliberately tiny nearest-example classifier with a single feature.
    const samples = [{sail:6,type:'fishing boat'},{sail:50,type:'sailboat'}];
    const heights = [49,3,33];
    let i = 0;
    return action => {
      if (action === 0) i = (i+1)%heights.length;
      const sail = heights[i];
      const match = samples.reduce((a,b) => Math.abs(a.sail-sail)<Math.abs(b.sail-sail)?a:b);
      function vessel(size) {
        return '<path d="M-34-12h70L21 1h-42zM-1-66h3v55h-3z"/>' +
          '<path class="sun sail" d="M-4-14h-24l24-'+size+'z"/><path fill="#fff4d8" d="M5-14h20L5-'+(14+size*.8)+'z"/>';
      }
      const art = '<path stroke="#aa9c83" stroke-dasharray="3 3" d="M113 9v74m136-74v74"/>' +
        at(54,73,'<g transform="scale(.6)">'+vessel(6)+'</g>')+txt(54,22,it?'PESCA':'FISHING')+
        at(306,73,'<g transform="scale(.6)">'+vessel(50)+'</g>')+txt(306,22,it?'VELA':'SAILING')+
        at(180,84,move('bob',vessel(sail)))+sea+
        move('appear','<path fill="none" stroke="var(--red)" stroke-width="2.6" d="M'+(match===samples[0]?17:269)+' 30h74"/>',400);
      if (it) {
        const guess=match===samples[0]?'peschereccio':'barca a vela';
        const hint=['Prova ad abbassare la vela.','Ci è cascato!','È bastato cambiare un solo dettaglio.'][i];
        return card(art,'Al centro c’è una barca a vela. Il modello guarda solo la grandezza della vela e dice «'+guess+'». '+hint,
          [['Abbassa la vela','Alzala a metà','Alzala del tutto'][i]]);
      }
      return card(art,'The middle boat is a sailboat. Judging only by sail size, this tiny model guesses “'+match.type+'”. '+(i===1?'It got fooled!':i===2?'One feature changed its guess.':'Try lowering the sail.'),[i===0?'Lower the sail':i===1?'Raise it halfway':'Raise it fully']);
    };
  }

  function agent() {
    let closed = null;
    return action => {
      if (action !== undefined) closed = action === 1;
      const route = [0,1,2].map((n)=>{
        const x = 56+n*124;
        const colour = n===1 && closed ? '#bb431f' : '#1a383c';
        const text = it ? ['ORARI',closed===null?'LUN':closed?'CHIUSO':'APERTO',closed?'MAR ✓':'MAR'][n] :
          n===0?'CHECK':n===1?(closed===null?'MON':closed?'CLOSED':'OPEN'):(closed?'TUE ✓':'TUE');
        const paper = '<path fill="#fbf2da" stroke="'+colour+'" stroke-width="2" d="M-37-19h74v38h-74z"/><path fill="'+colour+'" d="M-37-19h74v8h-74z"/>'+txt(0,8,text,colour);
        return at(x,39,n===1 && closed!==null?move('appear',paper,530):paper);
      }).join('');
      const marker='<circle r="7" fill="#f1dbb5" stroke="currentColor" stroke-width="2"/><circle r="3.5" class="sun"/>';
      const track = '<path stroke="var(--outline)" stroke-dasharray="3 4" stroke-width="2" d="M56 70h248"/>';
      const distance = closed?248:closed===false?124:0;
      const art = hills + track + route + at(56+distance,70,move(closed?'detour':closed===false?'direct':'',marker));
      if (it) {
        const line=closed===null?'Vuoi visitare il museo delle marionette a Palermo. Cosa scopre l’agente quando controlla gli orari del lunedì?':
          closed?'Lunedì è chiuso. L’agente controlla il martedì, trova posto e sposta la visita da solo.':
          'Lunedì è aperto. L’agente mette la visita in programma e smette di cercare.';
        return card(art,line,['Lunedì aperto','Lunedì chiuso',closed===null?null:Number(closed)]);
      }
      const line = closed===null ? 'Plan a museum visit in Palermo. What does the agent find when it checks Monday’s hours?' :
        closed ? 'Closed Monday. The agent checks Tuesday, finds an opening and moves the visit on its own.' :
        'Open Monday. The agent adds the visit to your plan and stops looking.';
      return card(art,line,['Open Monday','Closed Monday',closed===null?null:Number(closed)]);
    };
  }

  function permissions() {
    let choose = false;
    return action => {
      if (action !== undefined) choose = action===1;
      const home='<path d="M-25 16v-29L0-27l25 14v29z"/><path fill="var(--mail)" d="M-7 16V0H7v16zm-10-28h7v7h-7zm27 0h7v7h-7z"/>';
      const key='<g fill="none" stroke="var(--red)" stroke-width="6"><circle cx="-10" r="10"/><path d="M0 0h29m-4 0v9m-9-9v7"/></g>';
      const gate='<path d="M-3-34h6v68h-6z"/>';
      const art=at(53,42,home)+at(305,42,home)+txt(55,91,'IDEA')+txt(304,91,it?'SCELTA':'CHOSEN')+
        at(205,42,move(choose?'unlock':'',gate))+at(choose?268:141,44,move(choose?'pass':'bounce',key,90));
      if (it) return card(art, choose ?
        'Ora l’assistente può segnare quale albergo hai scelto. La prenotazione resta a te.' :
        'L’assistente può aggiungere alberghi alla lista delle idee. La scelta finale spetta a te.',
        ['Solo proposte','Abilita la scelta',choose?1:0]);
      return card(art,choose?'With permission to choose, the assistant can mark a hotel as your pick. This still doesn’t book it.':'With permission to suggest, the assistant can add hotels to your list. Marking one as chosen is locked.', ['Suggest only','Allow choice',choose?1:0]);
    };
  }

  function queue() {
    let count = 0, delivered = 0, online = false;
    return action => {
      if (action===0) count++;
      if (action===1) online=!online;
      const sent = online ? count : 0;
      delivered += sent;
      count -= sent;
      let envelopes = '';
      for(let i=0;i<Math.min(count,4);i++) envelopes+=at(173-i*37,52,move(i===count-1?'appear':'',letter));
      for(let i=0;i<Math.min(sent,4);i++) envelopes+=at(173-i*37,52,move('deliver',letter,i*160));
      const art=txt(94,23,(it?'IN CODA · ':'WAITING · ')+count)+txt(281,23,(it?'ARRIVATI · ':'DELIVERED · ')+delivered)+
        '<path stroke="currentColor" stroke-dasharray="4 5" d="M22 52h294"/>'+envelopes+
        '<rect x="272" y="34" width="57" height="37" rx="3"/><path d="M298 67h5v12h-5zm-12 9h30v4h-30z"/><rect x="277" y="39" width="47" height="27" fill="var(--mail)"/>'+
        (delivered?at(301,52,'<g transform="scale(.7)">'+letter+'</g>'):'')+
        txt(93,92,online?(it?'IN RETE':'CONNECTED'):(it?'FUORI RETE':'OFFLINE'),online?'var(--success)':'var(--warning)');
      if (it) {
        const status=online?'Di nuovo in rete. I messaggi in attesa arrivano in ordine e i nuovi passano subito.':
          count?'I messaggi aspettano che il computer torni in rete.':'Il computer è fuori rete. Invia una risposta e poi ripristina la connessione.';
        return card(art,status+' In coda '+count+' · Arrivati '+delivered+'.',['Invia risposta',online?'Stacca la rete':'Ricollega']);
      }
      const line=online?'The connection is back. Waiting replies go through in order. New replies go straight through.':
        count?'Your computer is offline. The replies stay in line until it reconnects.':'Your computer is offline. Send a reply, then reconnect to see where it goes.';
      return card(art,line+' '+count+' waiting, '+delivered+' delivered.',['Send reply',online?'Go offline':'Reconnect']);
    };
  }

  function pilot() {
    let strict = null;
    const messages = ['Yes, Monday','Tuesday works','Maybe Friday','Count me in','I’ll check'];
    const confirmed = [true,true,false,true,false];
    return action => {
      if (action !== undefined) strict = action===1;
      const trials=messages.map((message,i)=>{
        const prediction = /yes|works|count me in/i.test(message) || (!strict && /maybe/i.test(message));
        return {correct:prediction === confirmed[i]};
      });
      const hits=trials.filter(t=>t.correct).length;
      const art=trials.map(({correct},i)=>at(44+68*i,41,letter+
        (strict===null?txt(0,39,'?'):move('appear',txt(0,39,correct?'OK':it?'NO':'MISS',correct?'var(--success)':'var(--warning)'),i*180)))).join('');
      if (it) return card(art,strict===null?'Cinque email di fantasia. «Forse venerdì» vale come conferma di una riunione?':
        hits+'/5 risposte giuste. '+(strict?'Un «forse» resta in sospeso. Prova altri casi prima di fidarti.':'Una conferma di troppo. «Forse venerdì» era una proposta.'),
        ['Conta i forse','Solo i sì',strict===null?null:Number(strict)]);
      return card(art,strict===null?'A trial with five made-up emails. Should “Maybe Friday” count as a confirmed meeting?':
        hits+'/5 correct in this tiny trial. '+(strict?'“Maybe” stays tentative. Try more examples before relying on it.':'One false confirmation. “Maybe Friday” was only a suggestion.'),['Count maybe','Only definite',strict===null?null:Number(strict)]);
    };
  }

  function architecture() {
    let high = true;
    return action => {
      if (action!==undefined) high=action===1;
      const art = '<path stroke="var(--outline)" stroke-width="2" d="M54 46h247"/>'+
        at(55,46,'<circle r="23"/>'+txt(0,4,it?'VIA':'GO','var(--paper)'))+
        '<path fill="'+(high?'#b23d1c':'#17564a')+'" d="M141 26h76v40h-76z"/>'+
        txt(179,50,high?'31 km/h':'14 km/h','#fff0d0')+
        at(304,46,move(high?'':'depart',ship,950))+
        txt(54,91,it?'PIANO':'PLAN')+txt(179,91,it?'VENTO':'WIND CHECK')+txt(304,91,it?(high?'ATTESA':'LANCIO'):(high?'HOLD':'LAUNCH'))+
        at(high?130:285,46,move(high?'halt':'go','<circle r="6" class="sun" stroke="#f8edcc" stroke-width="2"/>'));
      if (it) return card(art,high?'Il piano prevede il decollo. Un controllo indipendente ferma il lancio perché il vento supera i 20 km/h.':
        'Stesso piano, meno vento. Il controllo dà il via libera e il razzo parte da solo.', ['Vento debole','Vento forte',high?1:0]);
      return card(art,high?'The plan says go. A separate check stops the launch because the wind exceeds 20 km/h.':'Same plan, lighter wind. The check passes and the rocket launches automatically.', ['Light wind','Strong wind',high?1:0]);
    };
  }

  return {generate:story,model:boat,agent,permissions,queue,pilot,architecture};
}

if (typeof module !== 'undefined') module.exports = createExperiments;

// Called after both local scripts and styles have arrived.
function mountExperiment(page) {
  const id = page.id.slice('word-'.length);
  const factory = page.classList.contains('crossing') ? createVoyage : createExperiments;
  const update = factory(orbita.it)[id]();
  const scene = document.createElement('div');
  scene.className = 'experiment';
  const place = page.classList.contains('crossing') ? 'Milazzo → Lipari' : (orbita.it?'Prova tu':'Try it');
  scene.innerHTML = `<div class="label">${place} · ${orbita.it?'Simulazione':'Simulation'}</div>
    <svg viewBox="0 0 360 106" aria-hidden="true"></svg>
    <p role="status" aria-atomic="true"></p><div class="options"></div>`;
  const previous = orbita.lessons[id];
  const history = orbita.lessons[id] = Array.isArray(previous) ? previous : [];
  for (const choice of history) update(choice);
  const options = scene.querySelector('.options');
  const caption = scene.querySelector('p');

  function paint(action) {
    if (action !== undefined) history.push(action);
    const {art,actions,caption:line,selected} = update(action);
    const labels = actions.filter(item => typeof item === 'string');
    // Earlier plates put their toggle index after the two labels.
    const active = selected === undefined ? actions[labels.length] : selected;
    scene.classList.toggle('played',action!==undefined);
    scene.querySelector('svg').innerHTML = art;
    caption.textContent = line;
    if (history.length) page.classList.add('tried');
    const focused = options.contains(document.activeElement);
    while (options.children.length > labels.length) options.lastChild.remove();
    labels.forEach((label,i) => {
      let button=options.children[i];
      if (!button) {
        button=document.createElement('button');
        button.type='button';
        button.addEventListener('click',event=>{
          // A time or test button can turn into a reset under the pointer.
          if (event.detail > 1 && (id === 'hallucination' || id === 'evaluation')) return;
          paint(i);
        });
        options.append(button);
      }
      button.textContent=label;
      if (active === undefined) button.removeAttribute('aria-pressed');
      else button.setAttribute('aria-pressed',String(active===i));
    });
    if (focused && !options.contains(document.activeElement)) options.firstChild.focus({preventScroll:true});
  }
  paint();
  page.querySelector('.example').replaceWith(scene);
}

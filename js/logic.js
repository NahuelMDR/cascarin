(function (root, factory) {
  const data = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : root.TamaData;
  const api = factory(data);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TamaLogic = api;
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';
  const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,Math.round(v*10)/10));
  const dayKey=(t=Date.now())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t));
  function seeded(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}return()=>{h=Math.imul(h^h>>>15,2246822507);h=Math.imul(h^h>>>13,3266489909);return((h^h>>>16)>>>0)/4294967296}}
  function shuffle(arr,rnd){const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
  const HATCH_TAPS=5; // toques para romper el huevo y nacer
  const levelFromXp=xp=>Math.floor(Math.sqrt(Math.max(0,xp)/40))+1;
  const xpForLevel=l=>40*(l-1)*(l-1);
  function stageFromXp(xp){let s=D.STAGES[0];for(const st of D.STAGES)if(xp>=st.xp)s=st;return s}
  function dominantSkill(s){let best='clasica',val=24;for(const k of Object.keys(D.SKILLS)){if(s.skills[k].xp>val){val=s.skills[k].xp;best=k}}return best}
  function diary(s,text,now,kind){const e={at:now,text};if(kind)e.kind=kind;s.diary.unshift(e);s.diary=s.diary.slice(0,60)}
  // Diario sin spam: como mucho una entrada de cada tipo al día (Madrid).
  function diaryOnceADay(s,text,now,kind){
    const today=dayKey(now);
    if(s.diary.some(e=>e.kind===kind&&dayKey(e.at)===today))return false;
    diary(s,text,now,kind);return true;
  }
  // --- B1: rincón-casa, carcasa y social mínimo ---
  const decorItem=id=>D.DECOR.find(d=>d.id===id)||null;
  const initialDecor=slot=>D.DECOR.find(d=>d.slot===slot&&d.price===0);
  const initialSlots=()=>Object.fromEntries(D.HOME_SLOTS.map(h=>[h.id,initialDecor(h.id).id]));
  const initialOwned=()=>D.HOME_SLOTS.map(h=>initialDecor(h.id).id);
  const freeShellStickers=()=>D.SHELL_STICKERS.filter(x=>x.price===0).map(x=>x.id);
  // Alfabeto sin caracteres confusos (sin I, O, 0 ni 1).
  const FRIEND_ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function generateFriendCode(){
    let code='CAS-';
    for(let i=0;i<4;i++)code+=FRIEND_ALPHABET[Math.floor(Math.random()*FRIEND_ALPHABET.length)];
    return code;
  }
  function normalizeFriendCode(code){
    if(typeof code!=='string')return null;
    const clean=code.trim().toUpperCase().replace(/[\s-]/g,'');
    const m=/^CAS([A-Z0-9]{4})$/.exec(clean);
    return m?'CAS-'+m[1]:null;
  }
  const isValidFriendCode=code=>normalizeFriendCode(code)===code;
  function freshSent(date){return{date:date||'',stickers:{},gifts:{},useful:{},caresses:{},giftCount:0,usefulRewarded:0}}
  function freshHome(){return{slots:initialSlots(),owned:initialOwned(),ambients:[null,null,null],activeAmbient:null}}
  function freshShell(){return{visible:true,color:'menta',pattern:'liso',sticker:null,ownedPatterns:['liso'],ownedStickers:freeShellStickers()}}
  function freshSocial(){return{friendCode:generateFriendCode(),favorites:[],blocked:[],reported:[],guestbook:[],sent:freshSent('')}}
  function newWish(s,now,force){
    if(!force && s.wish && s.wish.cooldownUntil>now)return;
    const pool=D.WISHES.filter(w=>!s.wish||w.tag!==s.wish.tag);
    const w=pool[Math.floor(Math.random()*pool.length)];
    s.wish={tag:w.tag,text:w.text,expiresAt:now+2*3600e3,cooldownUntil:0};
  }
  function ensureDaily(s,now){
    const today=dayKey(now);
    for(const k of Object.keys(s.skills)){if(s.skills[k].date!==today){s.skills[k].date=today;s.skills[k].today=0}}
    if(s.missions.date!==today){
      const rnd=seeded('misiones-'+today);
      // Como mucho una misión de casa/visita al día: decorar y visitar son
      // un gusto, no una obligación diaria doble.
      const picked=[];let homeOrVisit=0;
      for(const m of shuffle(D.MISSION_POOL,rnd)){
        if(picked.length>=3)break;
        if(m.tag==='decor'||m.tag==='visit'){if(homeOrVisit>=1)continue;homeOrVisit++}
        picked.push(m);
      }
      s.missions={date:today,list:picked.map(m=>({...m,progress:0,claimed:false}))};
    }
    if(s.shop.date!==today){
      const rnd=seeded('tienda-'+today);
      const cropIds=shuffle(Object.keys(D.CROPS),rnd);
      const special=D.SPECIALS[Math.floor(rnd()*D.SPECIALS.length)];
      const offerPool=[...cropIds.slice(0,3).map(id=>'seed:'+id),'special:'+special.id,'fertilizer'];
      s.shop={date:today,special:special.id,offer:offerPool[Math.floor(rnd()*offerPool.length)],
        stock:{},specialStock:3};
      cropIds.slice(0,4).forEach(id=>{s.shop.stock['seed:'+id]=5;s.shop.stock['ing:'+id]=4});
      s.shop.stock.fertilizer=3;
    }
    if(s.wish && s.wish.expiresAt && s.wish.expiresAt<=now && !s.wish.cooldownUntil){
      diary(s,'Un deseo caducó sin castigo y apareció otro.',now);s.wish=null;newWish(s,now,true);
    }
    if(!s.wish || (s.wish.cooldownUntil && s.wish.cooldownUntil<=now))newWish(s,now,true);
  }
  function createState(name,color,now=Date.now()){
    const s={schema:1,createdAt:now,lastSeen:now,coins:120,
      pet:{name:(name||'Pipo').slice(0,18),color:color||'menta',hatched:false,hatchTaps:0,xp:0,level:1,stage:'bebe',variant:'clasica',
        stats:{hunger:78,joy:75,energy:82,hygiene:85,health:95},sleeping:false,sick:false,poops:0,accessory:null},
      inventory:{food:3,sweet:2,medicine:1,fertilizer:1,seeds:{lechuga:3,zanahoria:2},ingredients:{},dishes:{},specials:{},accessories:[]},
      garden:Array.from({length:6},(_,i)=>({unlocked:i<4,crop:null,plantedAt:0,readyAt:0,wateredUntil:0,announced:false})),
      wish:null,traits:{},favorite:{id:['food','sweet','ensalada','batido'][Math.floor(Math.random()*4)],discovered:false},
      skills:Object.fromEntries(Object.keys(D.SKILLS).map(k=>[k,{xp:0,today:0,date:dayKey(now)}])),
      missions:{date:'',list:[]},shop:{date:'',stock:{},special:null,specialStock:0,offer:null},
      achievements:[],collection:['bebe-clasica'],records:{stars:0,snake:0},counters:{},diary:[],
      bonus:null,recipesSeen:['ensalada','sopa','batido'],profile:{nickname:'',isPublic:false},visitsGiven:{},
      home:freshHome(),shell:freshShell(),social:freshSocial()};
    ensureDaily(s,now);diary(s,'Un huevo apareció en casa. ¡A cuidarlo!',now);return s;
  }
  const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  const idList=v=>Array.isArray(v)?[...new Set(v.filter(x=>typeof x==='string'&&x))]:[];
  function normalize(s,now=Date.now()){
    if(!s||s.schema!==1||!s.pet)return createState('Pipo','menta',now);
    const base=createState(s.pet.name,s.pet.color,s.createdAt||now);
    const out={...base,...s,pet:{...base.pet,...s.pet,stats:{...base.pet.stats,...(s.pet.stats||{})}},
      inventory:{...base.inventory,...(s.inventory||{})},profile:{...base.profile,...(s.profile||{})},
      missions:{...base.missions,...(isObj(s.missions)?s.missions:{})},
      shop:{...base.shop,...(isObj(s.shop)?s.shop:{})},
      skills:Object.fromEntries(Object.keys(D.SKILLS).map(k=>[k,{...base.skills[k],...((isObj(s.skills)&&s.skills[k])||{})}]))};
    if(!Array.isArray(out.diary))out.diary=[];
    if(!isObj(out.counters))out.counters={};
    if(!Array.isArray(out.achievements))out.achievements=[];
    if(!Array.isArray(out.collection))out.collection=base.collection;
    if(!Array.isArray(out.missions.list))out.missions.list=[];
    if(!isObj(out.shop.stock))out.shop.stock={};
    // Migración: partidas anteriores a la eclosión por toques no traen
    // hatchTaps. Si ya nació, se marca completo; si no, empieza en 0 y el
    // progreso parcial guardado se conserva tal cual al recargar.
    out.pet.hatchTaps=out.pet.hatched?HATCH_TAPS
      :Math.max(0,Math.min(HATCH_TAPS-1,Math.floor(out.pet.hatchTaps)||0));
    // Migración B1: partidas sin casa/carcasa/social ganan los valores
    // iniciales sin perder nada; los ids que ya no existen (o no son de ese
    // hueco) vuelven a la pieza inicial de su hueco.
    const homeIn=isObj(s.home)?s.home:{};
    const slotsIn=isObj(homeIn.slots)?homeIn.slots:{};
    const cleanSlots=src=>Object.fromEntries(D.HOME_SLOTS.map(h=>{
      const item=decorItem(src[h.id]);
      return[h.id,item&&item.slot===h.id?item.id:initialDecor(h.id).id];
    }));
    const owned=idList(homeIn.owned).filter(id=>decorItem(id));
    for(const id of initialOwned())if(!owned.includes(id))owned.push(id);
    const slots=cleanSlots(slotsIn);
    for(const id of Object.values(slots))if(!owned.includes(id))owned.push(id);
    const ambients=[0,1,2].map(i=>{
      const a=Array.isArray(homeIn.ambients)?homeIn.ambients[i]:null;
      if(!isObj(a)||!isObj(a.slots))return null;
      return{name:typeof a.name==='string'&&a.name?a.name:'Ambiente '+(i+1),slots:cleanSlots(a.slots)};
    });
    out.home={slots,owned,ambients,
      activeAmbient:Number.isInteger(homeIn.activeAmbient)&&ambients[homeIn.activeAmbient]?homeIn.activeAmbient:null};
    const shellIn=isObj(s.shell)?s.shell:{};
    const ownedPatterns=idList(shellIn.ownedPatterns).filter(id=>D.SHELL_PATTERNS.some(p=>p.id===id));
    if(!ownedPatterns.includes('liso'))ownedPatterns.unshift('liso');
    const ownedStickers=idList(shellIn.ownedStickers).filter(id=>D.SHELL_STICKERS.some(p=>p.id===id));
    for(const id of freeShellStickers())if(!ownedStickers.includes(id))ownedStickers.push(id);
    out.shell={
      visible:typeof shellIn.visible==='boolean'?shellIn.visible:true,
      color:D.SHELL_COLORS.some(c=>c.id===shellIn.color)?shellIn.color:'menta',
      pattern:ownedPatterns.includes(shellIn.pattern)?shellIn.pattern:'liso',
      sticker:ownedStickers.includes(shellIn.sticker)?shellIn.sticker:null,
      ownedPatterns,ownedStickers};
    const socialIn=isObj(s.social)?s.social:{};
    const sentIn=isObj(socialIn.sent)?socialIn.sent:{};
    out.social={
      friendCode:normalizeFriendCode(socialIn.friendCode)||base.social.friendCode,
      favorites:idList(socialIn.favorites),
      blocked:idList(socialIn.blocked),
      reported:(Array.isArray(socialIn.reported)?socialIn.reported:[])
        .map(r=>typeof r==='string'?{id:r,reason:'otro',date:''}
          :isObj(r)&&typeof r.id==='string'?{id:r.id,reason:['apodo','comportamiento','otro'].includes(r.reason)?r.reason:'otro',date:typeof r.date==='string'?r.date:''}:null)
        .filter(Boolean).slice(-60),
      guestbook:(Array.isArray(socialIn.guestbook)?socialIn.guestbook:[]).filter(isObj).slice(0,30),
      sent:{date:typeof sentIn.date==='string'?sentIn.date:'',
        stickers:isObj(sentIn.stickers)?sentIn.stickers:{},
        gifts:isObj(sentIn.gifts)?sentIn.gifts:{},
        useful:isObj(sentIn.useful)?sentIn.useful:{},
        caresses:isObj(sentIn.caresses)?sentIn.caresses:{},
        giftCount:Math.max(0,Math.floor(sentIn.giftCount)||0),
        usefulRewarded:Math.max(0,Math.floor(sentIn.usefulRewarded)||0)}};
    ensureDaily(out,now);return out;
  }
  function addXp(s,amount,now,msgs){
    const mult=s.bonus&&s.bonus.type==='experiencia'&&s.bonus.until>now?1.5:1;
    const oldStage=s.pet.stage,oldLevel=s.pet.level;
    s.pet.xp+=Math.round(amount*mult);s.pet.level=levelFromXp(s.pet.xp);s.counters.level=s.pet.level;
    const st=stageFromXp(s.pet.xp);s.pet.stage=st.id;
    if(s.pet.level>oldLevel){msgs.push('¡Nivel '+s.pet.level+'!');diary(s,'Subió al nivel '+s.pet.level+'.',now)}
    if(st.id!==oldStage){
      s.pet.variant=dominantSkill(s);
      const form=st.id+'-'+s.pet.variant;
      if(!s.collection.includes(form))s.collection.push(form);
      msgs.push('¡Ha evolucionado a '+st.name+' '+D.VARIANTS[s.pet.variant].name+'!');
      diary(s,'Evolucionó a '+st.name+' '+D.VARIANTS[s.pet.variant].name+'.',now);
    }
  }
  function addSkill(s,key,points,now){
    const sk=s.skills[key];if(!sk)return 0;
    if(sk.date!==dayKey(now)){sk.date=dayKey(now);sk.today=0}
    const add=Math.max(0,Math.min(points,30-sk.today));sk.xp+=add;sk.today+=add;return add;
  }
  function progress(s,tag,now,msgs){
    for(const m of s.missions.list){if(m.tag===tag&&!m.claimed)m.progress=Math.min(m.target,m.progress+1)}
    if(s.wish&&s.wish.tag===tag&&s.wish.expiresAt>now){
      s.coins+=15;addXp(s,8,now,msgs);s.counters.wishes=(s.counters.wishes||0)+1;
      msgs.push('¡Deseo cumplido! +15 monedas');diary(s,'Deseo cumplido: +15 monedas.',now);
      s.wish={tag:null,text:'Estoy contento. Nuevo deseo en un rato.',expiresAt:0,cooldownUntil:now+45*60e3};
      addSkill(s,'expresion',3,now);
    }
    checkTraits(s,now,msgs);checkAchievements(s,now,msgs);
  }
  function checkTraits(s,now,msgs){
    for(const t of D.TRAITS){
      if(!s.traits[t.id]&&(s.counters[t.counter]||0)>=t.threshold){
        s.traits[t.id]=true;msgs.push('Rasgo descubierto: '+t.name+' '+t.icon);
        diary(s,'Rasgo descubierto: '+t.name+'.',now);
      }
    }
  }
  function checkAchievements(s,now,msgs){
    s.counters.level=s.pet.level;
    for(const a of D.ACHIEVEMENTS){
      if(!s.achievements.includes(a.id)&&(s.counters[a.counter]||0)>=a.threshold){
        s.achievements.push(a.id);s.coins+=20;msgs.push('Logro: '+a.name+' (+20 monedas)');
        diary(s,'Logro conseguido: '+a.name+'.',now);
      }
    }
  }
  function applyTime(s,now=Date.now()){
    const msgs=[];ensureDaily(s,now);
    if(!s.pet.hatched){s.lastSeen=now;return msgs}
    let elapsed=Math.max(0,now-(s.lastSeen||now));
    const steps=Math.min(96,Math.floor(elapsed/3600e3));
    for(let i=0;i<steps;i++){
      const st=s.pet.stats;
      st.hunger=clamp(st.hunger-3);st.joy=clamp(st.joy-2);st.hygiene=clamp(st.hygiene-1.6);
      st.energy=clamp(st.energy+(s.pet.sleeping?(s.traits.dormilon?11:9):-2.4));
      if(st.hunger<18||st.hygiene<18||s.pet.poops>=3)st.health=clamp(st.health-2.2);
      else if(st.hunger>45&&st.hygiene>45)st.health=clamp(st.health+1.2);
      if(i%7===6&&s.pet.poops<4)s.pet.poops++;
    }
    if(steps>0&&s.pet.stats.health<32&&!s.pet.sick){s.pet.sick=true;diary(s,'Se encuentra malito. Quizá necesite medicina.',now);msgs.push('Está malito 🤒')}
    if(s.pet.sleeping&&s.pet.stats.energy>=100)s.pet.sleeping=false;
    s.garden.forEach((p,i)=>{
      if(p.crop&&!p.announced&&cropReadyAt(p)<=now){p.announced=true;msgs.push('🌱 Bancal '+(i+1)+' listo para cosechar');diary(s,'Un cultivo está listo en el bancal '+(i+1)+'.',now)}
    });
    s.lastSeen=now;return msgs;
  }
  function cropProgress(p,now){
    if(!p.crop)return 0;
    const total=D.CROPS[p.crop].minutes*60e3;
    let elapsed=now-p.plantedAt;
    if(p.wateredUntil>p.plantedAt)elapsed+=Math.min(p.wateredUntil,now)-p.plantedAt>0?0.5*Math.max(0,Math.min(p.wateredUntil,now)-p.plantedAt):0;
    return Math.max(0,Math.min(1,elapsed/total));
  }
  function cropReadyAt(p){
    if(!p.crop)return 0;
    const total=D.CROPS[p.crop].minutes*60e3;
    let ready=p.plantedAt+total;
    if(p.wateredUntil>p.plantedAt)ready-=Math.min(total/3,(p.wateredUntil-p.plantedAt)/3);
    return ready;
  }
  const HATCH_REACTIONS=['Toc, toc… ¡algo se mueve dentro!','¡Se mueve! Otra vez…',
    '¡Se oye un pío!','¡Ya casi sale! Un toque más…'];
  // Cada llamada es un toque al huevo. Las grietas (hatchTaps) se guardan en
  // el estado; al llegar a HATCH_TAPS nace y la recompensa/diario se dan una
  // sola vez: toques posteriores no duplican nada.
  function hatch(s,now=Date.now()){const msgs=[];
    if(s.pet.hatched)return{ok:false,hatched:true,taps:HATCH_TAPS,msgs:['Ya ha eclosionado.']};
    s.pet.hatchTaps=Math.min(HATCH_TAPS,(Math.floor(s.pet.hatchTaps)||0)+1);
    s.lastSeen=now;
    if(s.pet.hatchTaps<HATCH_TAPS)
      return{ok:true,hatched:false,taps:s.pet.hatchTaps,remaining:HATCH_TAPS-s.pet.hatchTaps,
        msgs:[HATCH_REACTIONS[s.pet.hatchTaps-1]]};
    s.pet.hatched=true;addXp(s,10,now,msgs);diary(s,'¡'+s.pet.name+' ha eclosionado!',now);
    msgs.unshift('¡Hola! Soy '+s.pet.name+' 🐣');
    return{ok:true,hatched:true,taps:HATCH_TAPS,remaining:0,msgs}}
  function care(s,action,now=Date.now()){
    const msgs=[];applyTime(s,now);const st=s.pet.stats,inv=s.inventory;
    if(!s.pet.hatched)return hatch(s,now);
    const awake=()=>{if(s.pet.sleeping){msgs.push('Está dormido… despiértalo primero.');return false}return true};
    if(action==='sleep'){
      s.pet.sleeping=!s.pet.sleeping;
      if(s.pet.sleeping){s.counters.sleeps=(s.counters.sleeps||0)+1;msgs.push('A dormir… Zzz')}
      else msgs.push('¡Buenos días!');
      checkTraits(s,now,msgs);return{ok:true,msgs};
    }
    if(!awake())return{ok:false,msgs};
    if(action==='food'){
      if(inv.food<1)return{ok:false,msgs:['No queda comida. Pásate por la tienda.']};
      if(st.hunger>92)return{ok:false,msgs:['Está llenísimo.']};
      inv.food--;st.hunger=clamp(st.hunger+34);st.joy=clamp(st.joy+3);
      s.counters.feeds=(s.counters.feeds||0)+1;addXp(s,6,now,msgs);addSkill(s,'cuidado',2,now);
      discoverFavorite(s,'food',msgs);msgs.push('¡Ñam! Qué rico.');progress(s,'feed',now,msgs);
    }else if(action==='sweet'){
      if(inv.sweet<1)return{ok:false,msgs:['No quedan dulces.']};
      inv.sweet--;st.hunger=clamp(st.hunger+10);st.joy=clamp(st.joy+(s.traits.goloso?18:14));
      s.counters.sweets=(s.counters.sweets||0)+1;addXp(s,3,now,msgs);
      discoverFavorite(s,'sweet',msgs);msgs.push('¡Dulce! 😋');progress(s,'feed',now,msgs);
    }else if(action==='caress'){
      st.joy=clamp(st.joy+(s.traits.carinoso?9:6));
      s.counters.caresses=(s.counters.caresses||0)+1;addXp(s,2,now,msgs);addSkill(s,'expresion',2,now);
      msgs.push('Prrr… 💗');progress(s,'caress',now,msgs);
    }else if(action==='bath'){
      st.hygiene=clamp(st.hygiene+45);st.joy=clamp(st.joy+(s.traits.limpio?8:4));
      s.counters.baths=(s.counters.baths||0)+1;addXp(s,4,now,msgs);addSkill(s,'cuidado',2,now);
      msgs.push('¡Burbujas! 🫧');progress(s,'bath',now,msgs);
    }else if(action==='clean'){
      if(s.pet.poops<1)return{ok:false,msgs:['No hay nada que limpiar.']};
      s.pet.poops=0;st.hygiene=clamp(st.hygiene+14);
      s.counters.baths=(s.counters.baths||0)+1;addXp(s,3,now,msgs);addSkill(s,'cuidado',2,now);
      msgs.push('Todo limpio ✨');progress(s,'bath',now,msgs);
    }else if(action==='medicine'){
      if(!s.pet.sick&&st.health>70)return{ok:false,msgs:['No necesita medicina ahora.']};
      if(inv.medicine<1)return{ok:false,msgs:['No queda medicina.']};
      inv.medicine--;s.pet.sick=false;st.health=clamp(st.health+35);
      addXp(s,5,now,msgs);addSkill(s,'cuidado',3,now);msgs.push('Ya me encuentro mejor 💚');
      progress(s,'care',now,msgs);
    }else return{ok:false,msgs:['Acción desconocida.']};
    s.lastSeen=now;return{ok:true,msgs};
  }
  function discoverFavorite(s,id,msgs){
    if(!s.favorite.discovered&&s.favorite.id===id){
      s.favorite.discovered=true;msgs.push('¡Es su favorito! 💖');
    }
  }
  const shellPattern=id=>D.SHELL_PATTERNS.find(p=>p.id===id)||null;
  const shellSticker=id=>D.SHELL_STICKERS.find(p=>p.id===id)||null;
  function priceOf(s,kind,id){
    let base;
    if(kind==='basic')base=D.BASICS[id]&&D.BASICS[id].price;
    else if(kind==='accessory'){const a=D.ACCESSORIES.find(x=>x.id===id);base=a&&a.price}
    else if(kind==='seed')base=D.CROPS[id]&&D.CROPS[id].seedPrice;
    else if(kind==='ingredient')base=D.CROPS[id]&&Math.round(D.CROPS[id].sell*1.8);
    else if(kind==='special'){const a=D.SPECIALS.find(x=>x.id===id);base=a&&a.price}
    else if(kind==='decor'){const a=decorItem(id);base=a&&a.price}
    else if(kind==='shell-pattern'){const a=shellPattern(id);base=a&&a.price}
    else if(kind==='shell-sticker'){const a=shellSticker(id);base=a&&a.price}
    if(base===undefined||base===null||base===false)return null;
    const offerKey=kind==='seed'?'seed:'+id:kind==='special'?'special:'+id:id;
    const offerable=['basic','accessory','seed','ingredient','special'].includes(kind);
    return offerable&&s.shop.offer===offerKey?Math.max(1,Math.round(base*0.7)):base;
  }
  function buy(s,kind,id,now=Date.now()){
    const msgs=[];ensureDaily(s,now);const price=priceOf(s,kind,id);
    if(price===null)return{ok:false,msgs:['Eso no está en la tienda.']};
    if(kind==='decor'&&s.home.owned.includes(id))return{ok:false,msgs:['Ya tienes esa decoración en tu rincón.']};
    if(kind==='shell-pattern'&&s.shell.ownedPatterns.includes(id))return{ok:false,msgs:['Ya tienes ese patrón de carcasa.']};
    if(kind==='shell-sticker'&&s.shell.ownedStickers.includes(id))return{ok:false,msgs:['Ya tienes esa pegatina de carcasa.']};
    if(kind==='accessory'&&s.inventory.accessories.includes(id))return{ok:false,msgs:['Ya lo tienes.']};
    if(s.coins<price)return{ok:false,msgs:['No tienes monedas suficientes. Juega o vende sobrantes.']};
    const stockKey=kind==='seed'?'seed:'+id:kind==='ingredient'?'ing:'+id:null;
    if(kind==='special'&&s.shop.specialStock<1)return{ok:false,msgs:['El especial de hoy se ha agotado.']};
    if(stockKey&&(s.shop.stock[stockKey]||0)<1)return{ok:false,msgs:['Hoy se ha agotado. Mañana habrá stock nuevo.']};
    if(kind==='basic'&&id==='fertilizer'&&(s.shop.stock.fertilizer||0)<1)return{ok:false,msgs:['Hoy no queda abono.']};
    s.coins-=price;
    if(kind==='basic'){s.inventory[id]++;if(id==='fertilizer')s.shop.stock.fertilizer--}
    else if(kind==='accessory')s.inventory.accessories.push(id);
    else if(kind==='seed'){s.inventory.seeds[id]=(s.inventory.seeds[id]||0)+1;s.shop.stock[stockKey]--}
    else if(kind==='ingredient'){s.inventory.ingredients[id]=(s.inventory.ingredients[id]||0)+1;s.shop.stock[stockKey]--}
    else if(kind==='special'){s.inventory.specials[id]=(s.inventory.specials[id]||0)+1;s.shop.specialStock--}
    else if(kind==='decor')s.home.owned.push(id);
    else if(kind==='shell-pattern')s.shell.ownedPatterns.push(id);
    else if(kind==='shell-sticker')s.shell.ownedStickers.push(id);
    s.counters.buys=(s.counters.buys||0)+1;msgs.push('Comprado por '+price+' monedas.');
    progress(s,'buy',now,msgs);
    if(kind==='decor'){s.counters.decorBuys=(s.counters.decorBuys||0)+1;progress(s,'decor',now,msgs)}
    return{ok:true,msgs,price};
  }
  function sell(s,kind,id,now=Date.now()){
    const msgs=[];let value=0;const inv=s.inventory;
    const take=(obj,key,val)=>{if((obj[key]||0)<1)return false;obj[key]--;value=val;return true};
    let ok=false;
    if(kind==='basic')ok=take(inv,id,D.BASICS[id].sell);
    else if(kind==='seed')ok=take(inv.seeds,id,Math.max(1,Math.floor(D.CROPS[id].seedPrice/2)));
    else if(kind==='ingredient')ok=take(inv.ingredients,id,D.CROPS[id].sell);
    else if(kind==='dish')ok=take(inv.dishes,id,D.RECIPES.find(r=>r.id===id).sell);
    else if(kind==='special')ok=take(inv.specials,id,D.SPECIALS.find(r=>r.id===id).sell);
    else if(kind==='decor'){
      const item=decorItem(id);const i=item?s.home.owned.indexOf(id):-1;
      if(item&&item.price===0)msgs.push('La pieza inicial del rincón no se vende.');
      else if(i>=0){
        s.home.owned.splice(i,1);value=item.sell;ok=true;
        // Si estaba puesta (en el rincón o en un ambiente guardado), vuelve
        // la pieza inicial de su hueco en todos lados.
        const fallback=initialDecor(item.slot).id;
        if(s.home.slots[item.slot]===id)s.home.slots[item.slot]=fallback;
        for(const a of s.home.ambients)if(a&&a.slots[item.slot]===id)a.slots[item.slot]=fallback;
      }
    }
    else if(kind==='shell-pattern'){
      const item=shellPattern(id);const i=item?s.shell.ownedPatterns.indexOf(id):-1;
      if(item&&item.price===0)msgs.push('El patrón liso es gratuito y no se vende.');
      else if(i>=0){s.shell.ownedPatterns.splice(i,1);value=item.sell;ok=true;
        if(s.shell.pattern===id)s.shell.pattern='liso'}
    }
    else if(kind==='shell-sticker'){
      const item=shellSticker(id);const i=item?s.shell.ownedStickers.indexOf(id):-1;
      if(item&&item.price===0)msgs.push('Las pegatinas gratuitas no se venden.');
      else if(i>=0){s.shell.ownedStickers.splice(i,1);value=item.sell;ok=true;
        if(s.shell.sticker===id)s.shell.sticker=null}
    }
    else if(kind==='accessory'){
      const i=inv.accessories.indexOf(id);
      if(i>=0&&s.pet.accessory!==id){inv.accessories.splice(i,1);value=D.ACCESSORIES.find(a=>a.id===id).sell;ok=true}
      else if(s.pet.accessory===id)msgs.push('Quítaselo antes de venderlo.');
    }
    if(!ok)return{ok:false,msgs:msgs.length?msgs:['No tienes eso para vender.']};
    s.coins+=value;s.counters.sells=(s.counters.sells||0)+1;
    msgs.push('Vendido por '+value+' monedas.');checkAchievements(s,now,msgs);return{ok:true,msgs,value};
  }
  function equip(s,id){s.pet.accessory=s.pet.accessory===id?null:id;
    return{ok:true,msgs:[s.pet.accessory?'¡Qué guapo!':'Accesorio guardado.']}}
  function plant(s,plot,crop,now=Date.now()){
    const msgs=[];const p=s.garden[plot];
    if(!p||!p.unlocked)return{ok:false,msgs:['Ese bancal está cerrado.']};
    if(p.crop)return{ok:false,msgs:['Ese bancal ya tiene un cultivo.']};
    if((s.inventory.seeds[crop]||0)<1)return{ok:false,msgs:['No tienes esa semilla.']};
    s.inventory.seeds[crop]--;p.crop=crop;p.plantedAt=now;p.wateredUntil=0;p.announced=false;
    msgs.push('Plantado: '+D.CROPS[crop].name+' 🌱');progress(s,'plant',now,msgs);return{ok:true,msgs};
  }
  function water(s,plot,now=Date.now()){
    const p=s.garden[plot];
    if(!p||!p.crop)return{ok:false,msgs:['Ahí no hay nada plantado.']};
    p.wateredUntil=now+2*3600e3;addSkill(s,'cuidado',1,now);
    const msgs=['Regado 💧 Crecerá más rápido.'];progress(s,'water',now,msgs);return{ok:true,msgs};
  }
  function fertilize(s,plot,now=Date.now()){
    const p=s.garden[plot];
    if(!p||!p.crop)return{ok:false,msgs:['Ahí no hay nada plantado.']};
    if(s.inventory.fertilizer<1)return{ok:false,msgs:['No queda abono mágico.']};
    s.inventory.fertilizer--;p.plantedAt-=45*60e3;
    return{ok:true,msgs:['Abono usado ✨ Adelanta 45 minutos.']};
  }
  function harvest(s,plot,now=Date.now()){
    const msgs=[];const p=s.garden[plot];
    if(!p||!p.crop)return{ok:false,msgs:['Ahí no hay nada que cosechar.']};
    if(cropProgress(p,now)<1)return{ok:false,msgs:['Todavía está creciendo…']};
    const crop=D.CROPS[p.crop];let amount=crop.yield;
    if(s.traits.hortelano&&Math.random()<0.35){amount++;msgs.push('¡Pieza extra de hortelano!')}
    s.inventory.ingredients[p.crop]=(s.inventory.ingredients[p.crop]||0)+amount;
    diary(s,'Cosechó '+amount+' × '+crop.name+'.',now);
    p.crop=null;p.plantedAt=0;p.wateredUntil=0;p.announced=false;
    s.counters.harvests=(s.counters.harvests||0)+1;addXp(s,6,now,msgs);addSkill(s,'cuidado',3,now);
    msgs.unshift('Cosecha: '+amount+' × '+crop.icon+' '+crop.name);
    progress(s,'harvest',now,msgs);return{ok:true,msgs};
  }
  function expandGarden(s,now=Date.now()){
    const idx=s.garden.findIndex(p=>!p.unlocked);
    if(idx<0)return{ok:false,msgs:['Ya tienes los 6 bancales.']};
    const cost=idx===4?150:300;
    if(s.coins<cost)return{ok:false,msgs:['Abrir ese bancal cuesta '+cost+' monedas.']};
    s.coins-=cost;s.garden[idx].unlocked=true;diary(s,'Abrió un bancal nuevo.',now);
    return{ok:true,msgs:['¡Bancal nuevo abierto! 🌱']};
  }
  function canCook(s,recipe){return Object.entries(recipe.ingredients).every(([id,n])=>(s.inventory.ingredients[id]||0)>=n)}
  function cook(s,recipeId,now=Date.now()){
    const msgs=[];const r=D.RECIPES.find(x=>x.id===recipeId);
    if(!r||!canCook(s,r))return{ok:false,msgs:['Faltan ingredientes.']};
    if(s.pet.stats.energy<6)return{ok:false,msgs:['Está demasiado cansado para cocinar.']};
    for(const[id,n]of Object.entries(r.ingredients))s.inventory.ingredients[id]-=n;
    s.inventory.dishes[r.id]=(s.inventory.dishes[r.id]||0)+1;
    if(!s.recipesSeen.includes(r.id))s.recipesSeen.push(r.id);
    s.pet.stats.energy=clamp(s.pet.stats.energy-5);
    s.counters.cooks=(s.counters.cooks||0)+1;addXp(s,8,now,msgs);addSkill(s,'cuidado',3,now);
    msgs.push('Cocinado: '+r.icon+' '+r.name);progress(s,'cook',now,msgs);return{ok:true,msgs};
  }
  function feedDish(s,kind,id,now=Date.now()){
    const msgs=[];const item=kind==='dish'?D.RECIPES.find(r=>r.id===id):D.SPECIALS.find(r=>r.id===id);
    const bag=kind==='dish'?s.inventory.dishes:s.inventory.specials;
    if(!item||(bag[id]||0)<1)return{ok:false,msgs:['No tienes ese plato.']};
    if(s.pet.sleeping)return{ok:false,msgs:['Está dormido…']};
    bag[id]--;const st=s.pet.stats;
    st.hunger=clamp(st.hunger+item.hunger);st.joy=clamp(st.joy+item.joy);
    s.bonus={type:item.bonus,until:now+2*3600e3};
    s.counters.feeds=(s.counters.feeds||0)+1;addXp(s,10,now,msgs);
    discoverFavorite(s,id,msgs);
    msgs.push('¡Qué rico! Bonus de '+item.bonus+' durante 2 horas.');
    diary(s,'Comió '+item.name+' y ganó un bonus de '+item.bonus+'.',now);
    progress(s,'feed',now,msgs);return{ok:true,msgs};
  }
  function claimMission(s,index,now=Date.now()){
    const m=s.missions.list[index];
    if(!m||m.claimed||m.progress<m.target)return{ok:false,msgs:['Esa misión aún no está lista.']};
    m.claimed=true;s.coins+=m.reward;s.counters.missions=(s.counters.missions||0)+1;
    const msgs=['Misión reclamada: +'+m.reward+' monedas'];checkAchievements(s,now,msgs);
    return{ok:true,msgs};
  }
  function minigameFinish(s,game,score,now=Date.now()){
    const msgs=[];score=Math.max(0,Math.floor(score));
    const key=game==='stars'?'stars':'snake';
    const isRecord=score>s.records[key];if(isRecord)s.records[key]=score;
    const coins=game==='stars'?Math.min(60,score*2):Math.min(60,score*3);
    s.coins+=coins;s.pet.stats.energy=clamp(s.pet.stats.energy-8);
    s.pet.stats.hunger=clamp(s.pet.stats.hunger-5);
    s.pet.stats.joy=clamp(s.pet.stats.joy+(s.traits.jugueton?14:10));
    s.counters.games=(s.counters.games||0)+1;
    addSkill(s,game==='stars'?'reflejos':'agilidad',Math.min(12,2+Math.floor(score/3)),now);
    addXp(s,6+Math.floor(score/2),now,msgs);
    msgs.unshift((isRecord?'¡Récord nuevo! ':'')+'+'+coins+' monedas');
    diary(s,'Jugó a '+(game==='stars'?'Atrapar estrellas':'La serpiente')+': '+score+' puntos.',now);
    progress(s,'game',now,msgs);return{ok:true,msgs,coins,isRecord};
  }
  function mood(s){
    const st=s.pet.stats;
    if(!s.pet.hatched)return{face:'huevo',text:'Toc, toc… ¿quién hay ahí?'};
    if(s.pet.sleeping)return{face:'dormido',text:'Zzz… no me despiertes, por favor.'};
    if(s.pet.sick)return{face:'malito',text:'Me encuentro malito…'};
    if(st.hunger<25)return{face:'hambre',text:'Tengo hambre…'};
    if(st.energy<22)return{face:'cansado',text:'Estoy cansado…'};
    if(st.hygiene<25||s.pet.poops>=2)return{face:'sucio',text:'Necesito un baño…'};
    if(st.joy<28)return{face:'triste',text:'¿Jugamos un rato?'};
    if(st.joy>78)return{face:'feliz',text:'¡Estoy feliz!'};
    return{face:'bien',text:'Estoy bien, gracias.'};
  }
  // --- B1: rincón-casa ---
  function themeMissing(s,themeId){
    const theme=D.THEMES.find(t=>t.id===themeId);
    if(!theme)return[];
    return D.HOME_SLOTS.map(h=>theme.slots[h.id]).filter(id=>!s.home.owned.includes(id));
  }
  // Lote del tema: 20% de descuento sobre las piezas que aún faltan.
  function themePrice(s,themeId){
    const missing=themeMissing(s,themeId);
    if(!missing.length)return 0;
    return Math.round(missing.reduce((sum,id)=>sum+decorItem(id).price,0)*0.8);
  }
  function applyDecor(s,slot,id,now=Date.now()){
    const msgs=[];ensureDaily(s,now);
    const item=decorItem(id);
    if(!D.HOME_SLOTS.some(h=>h.id===slot)||!item||item.slot!==slot)
      return{ok:false,msgs:['Esa decoración no va en ese hueco.']};
    if(!s.home.owned.includes(id))
      return{ok:false,msgs:['Aún no tienes esa decoración. Puedes comprarla en la tienda.']};
    if(s.home.slots[slot]===id)return{ok:true,changed:false,msgs:['Ya está puesto en tu rincón.']};
    s.home.slots[slot]=id;s.home.activeAmbient=null;
    msgs.push('¡Queda precioso! '+item.icon+' '+item.name);
    progress(s,'decor',now,msgs);
    diaryOnceADay(s,'Decoró el rincón: '+item.name+'.',now,'decor');
    return{ok:true,changed:true,msgs};
  }
  function applyTheme(s,themeId,now=Date.now()){
    const msgs=[];ensureDaily(s,now);
    const theme=D.THEMES.find(t=>t.id===themeId);
    if(!theme)return{ok:false,msgs:['Ese tema no existe.']};
    const missing=themeMissing(s,themeId);
    const price=themePrice(s,themeId);
    if(s.coins<price)
      return{ok:false,msgs:['El lote del tema cuesta '+price+' monedas y aún no te llega. Sin prisa: ahorra poco a poco.']};
    const alreadyApplied=D.HOME_SLOTS.every(h=>s.home.slots[h.id]===theme.slots[h.id]);
    if(!missing.length&&alreadyApplied)
      return{ok:true,changed:false,price:0,msgs:['Tu rincón ya luce el tema «'+theme.name+'».']};
    if(price>0){s.coins-=price;msgs.push('Tema «'+theme.name+'» por '+price+' monedas (lote con descuento).')}
    for(const id of missing)s.home.owned.push(id);
    if(missing.length){
      s.counters.decorBuys=(s.counters.decorBuys||0)+missing.length;
      s.counters.buys=(s.counters.buys||0)+missing.length;
    }
    for(const h of D.HOME_SLOTS)s.home.slots[h.id]=theme.slots[h.id];
    s.home.activeAmbient=null;
    msgs.push(theme.icon+' ¡Rincón nuevo! Tema «'+theme.name+'» aplicado.');
    progress(s,'decor',now,msgs);
    diary(s,'Estrenó el tema «'+theme.name+'» en su rincón.',now,'decor');
    return{ok:true,changed:true,price,msgs};
  }
  function saveAmbient(s,idx,now=Date.now()){
    if(!Number.isInteger(idx)||idx<0||idx>2)return{ok:false,msgs:['Ese ambiente no existe.']};
    s.home.ambients[idx]={name:'Ambiente '+(idx+1),slots:{...s.home.slots}};
    s.home.activeAmbient=idx;
    return{ok:true,msgs:['Ambiente '+(idx+1)+' guardado.']};
  }
  function loadAmbient(s,idx,now=Date.now()){
    const msgs=[];ensureDaily(s,now);
    if(!Number.isInteger(idx)||idx<0||idx>2)return{ok:false,msgs:['Ese ambiente no existe.']};
    const ambient=s.home.ambients[idx];
    if(!ambient)return{ok:false,msgs:['Ese ambiente está vacío. Guarda primero cómo tienes el rincón.']};
    let changed=false;
    for(const h of D.HOME_SLOTS){
      const id=ambient.slots[h.id];const item=decorItem(id);
      // Solo se aplican piezas que se tienen; las demás quedan como están.
      if(item&&item.slot===h.id&&s.home.owned.includes(id)&&s.home.slots[h.id]!==id){
        s.home.slots[h.id]=id;changed=true;
      }
    }
    s.home.activeAmbient=idx;
    if(changed){
      msgs.push('Ambiente '+(idx+1)+' cargado en tu rincón.');
      progress(s,'decor',now,msgs);
      diary(s,'Cargó el Ambiente '+(idx+1)+' en su rincón.',now,'decor');
    }else msgs.push('Tu rincón ya está como el Ambiente '+(idx+1)+'.');
    return{ok:true,changed,msgs};
  }
  // --- B1: carcasa ---
  function setShell(s,patch,now=Date.now()){
    if(!isObj(patch))return{ok:false,msgs:['Nada que cambiar en la carcasa.']};
    const next={...s.shell};
    if('color'in patch){
      if(!D.SHELL_COLORS.some(c=>c.id===patch.color))return{ok:false,msgs:['Ese color de carcasa no existe.']};
      next.color=patch.color;
    }
    if('pattern'in patch){
      if(!shellPattern(patch.pattern))return{ok:false,msgs:['Ese patrón de carcasa no existe.']};
      if(!s.shell.ownedPatterns.includes(patch.pattern))
        return{ok:false,msgs:['Aún no tienes ese patrón. Puedes comprarlo en la tienda.']};
      next.pattern=patch.pattern;
    }
    if('sticker'in patch){
      const sticker=patch.sticker==='' ?null:patch.sticker;
      if(sticker!==null){
        if(!shellSticker(sticker))return{ok:false,msgs:['Esa pegatina de carcasa no existe.']};
        if(!s.shell.ownedStickers.includes(sticker))
          return{ok:false,msgs:['Aún no tienes esa pegatina. Puedes comprarla en la tienda.']};
      }
      next.sticker=sticker;
    }
    if('visible'in patch){
      if(typeof patch.visible!=='boolean')return{ok:false,msgs:['La carcasa se muestra o se oculta.']};
      next.visible=patch.visible;
    }
    if(!('color'in patch)&&!('pattern'in patch)&&!('sticker'in patch)&&!('visible'in patch))
      return{ok:false,msgs:['Nada que cambiar en la carcasa.']};
    s.shell=next;
    return{ok:true,msgs:[next.visible?'Carcasa actualizada.':'Carcasa oculta. Tu cascarín, a lo grande.']};
  }
  // --- B1: apodos y moderación ---
  const stripAccents=str=>str.normalize('NFD').replace(/[̀-ͯ]/g,'');
  function validateNickname(name){
    if(typeof name!=='string'||!name.trim())return{ok:false,msg:'Escribe un apodo.'};
    const nick=name.trim();
    const length=[...nick].length;
    if(length<3)return{ok:false,msg:'El apodo es demasiado corto: mínimo 3 caracteres.'};
    if(length>24)return{ok:false,msg:'El apodo es demasiado largo: máximo 24 caracteres.'};
    const lower=nick.toLowerCase();
    if(/https?:|www\.|@/.test(lower)||/[a-z0-9-]+\.(com|es|net|org|io|gg|xyz|info|me|co|eu)\b/.test(stripAccents(lower)))
      return{ok:false,msg:'El apodo no puede llevar enlaces ni direcciones.'};
    if(!/^[\p{L}\p{N} _-]+$/u.test(nick))
      return{ok:false,msg:'Usa solo letras, números, espacios, guiones y guiones bajos.'};
    const normalized=stripAccents(lower);
    const tokens=normalized.split(/[^a-z0-9]+/).filter(Boolean);
    // Sin espacios ni símbolos entre letras, para cazar trucos tipo p.u.t.a.
    // Se retiran antes unas pocas palabras inocentes que contienen una
    // vetada dentro (disputa, computadora…).
    let compact=normalized.replace(/[^a-z0-9]/g,'');
    for(const safe of['disputas','disputa','computadoras','computadora','computador','computos','computo','reputacion','imputada','imputado'])
      compact=compact.split(safe).join('');
    for(const word of D.BANNED_WORDS){
      const banned=stripAccents(word.toLowerCase()).replace(/[^a-z0-9]/g,'');
      if(tokens.includes(banned)||compact.includes(banned))
        return{ok:false,msg:'Ese apodo no está permitido. Prueba con otro.'};
    }
    return{ok:true,msg:'Apodo válido.'};
  }
  // --- B1: visitas y gestos sociales ---
  // Bandeja de cositas de hoy: 3 deterministas por fecha de Madrid.
  function giftTray(now=Date.now()){
    return shuffle(D.GIFTS,seeded('bandeja-'+dayKey(now))).slice(0,3);
  }
  // payload según acción: sticker {stickerId}, gift {giftId},
  // useful {kind:'regar'|'snack'}, caress {}. Topes por día de Madrid.
  function socialGesture(s,action,targetId,payload,now=Date.now()){
    if(typeof payload==='number'){now=payload;payload={}}
    payload=isObj(payload)?payload:{};
    const fail=msg=>({ok:false,rewarded:false,msgs:[msg]});
    if(!['sticker','gift','useful','caress'].includes(action))return fail('Ese gesto de visita no existe.');
    if(typeof targetId!=='string'||!targetId)return fail('Falta a quién visitas.');
    if(s.social.blocked.includes(targetId))return fail('Has bloqueado a este perfil, así que no puedes dejarle gestos.');
    ensureDaily(s,now);
    const today=dayKey(now);
    if(s.social.sent.date!==today)s.social.sent=freshSent(today);
    const sent=s.social.sent;const msgs=[];let rewarded=false;
    if(action==='sticker'){
      const stickerId=payload.stickerId||payload.sticker||payload.id;
      const sticker=D.STICKERS.find(x=>x.id===stickerId);
      if(!sticker)return fail('Elige una pegatina para dejar en su libro.');
      if(sent.stickers[targetId])return fail('Hoy ya le dejaste una pegatina. Mañana podrás dejar otra.');
      sent.stickers[targetId]=sticker.id;
      msgs.push('Pegatina dejada: '+sticker.icon+' '+sticker.name);
    }else if(action==='gift'){
      const giftId=payload.giftId||payload.gift||payload.id;
      const gift=giftTray(now).find(x=>x.id===giftId);
      if(!gift)return fail('Esa cosita no está en la bandeja de hoy.');
      if(sent.gifts[targetId])return fail('Hoy ya le regalaste una cosita. Mañana habrá bandeja nueva.');
      if(sent.giftCount>=5)return fail('Hoy ya repartiste 5 cositas. Mañana, más.');
      sent.gifts[targetId]=gift.id;sent.giftCount++;
      msgs.push('Regalo dejado: '+gift.icon+' '+gift.name);
    }else if(action==='useful'){
      if(!['regar','snack'].includes(payload.kind))return fail('La visita útil es regar su planta o dejar su snack favorito.');
      if(sent.useful[targetId])return fail('Hoy ya le hiciste una visita útil. Mañana podrás repetir.');
      sent.useful[targetId]=payload.kind;
      msgs.push(payload.kind==='regar'?'Le regaste la planta. ¡Qué buena visita! 💧':'Le dejaste su snack favorito. ¡Qué buena visita! 🍪');
      // Recompensa solo en las 3 primeras visitas útiles del día.
      if(sent.usefulRewarded<3){
        rewarded=true;sent.usefulRewarded++;s.coins+=8;
        addSkill(s,'expresion',3,now);
        msgs.push('Visita útil: +8 monedas y +3 de Expresión.');
      }
    }else{ // caress
      if(sent.caresses[targetId])return fail('Hoy ya le hiciste una caricia. Mañana podrás repetir.');
      sent.caresses[targetId]=true;
      msgs.push('Caricia enviada 💗');
    }
    s.counters.visitGestures=(s.counters.visitGestures||0)+1;
    addSkill(s,'expresion',2,now);
    progress(s,'visit',now,msgs);
    return{ok:true,msgs,rewarded,action,targetId};
  }
  function receiveGesture(s,entry,now=Date.now()){
    if(!isObj(entry)||typeof entry.nickname!=='string'||!entry.nickname.trim())
      return{ok:false,msgs:['Esa visita no trae apodo.']};
    const aliases={pegatina:'sticker',regalo:'gift',util:'useful',útil:'useful',caricia:'caress'};
    const gesture=aliases[entry.gesture]||entry.gesture;
    if(!['sticker','gift','useful','caress'].includes(gesture))
      return{ok:false,msgs:['Ese gesto de visita no existe.']};
    const sticker=D.STICKERS.some(x=>x.id===entry.sticker)?entry.sticker:null;
    const gift=D.GIFTS.some(x=>x.id===entry.gift)?entry.gift:null;
    const nickname=entry.nickname.trim().slice(0,24);
    s.social.guestbook.unshift({at:now,nickname,sticker,gesture,gift});
    s.social.guestbook=s.social.guestbook.slice(0,30);
    // El libro guarda todas las visitas; el diario, una entrada al día.
    diaryOnceADay(s,'Recibió una visita de '+nickname+'.',now,'visit-received');
    return{ok:true,msgs:['¡'+nickname+' te ha hecho una visita!']};
  }
  function toggleFavorite(s,id){
    if(typeof id!=='string'||!id)return{ok:false,msgs:['Falta el perfil.']};
    const i=s.social.favorites.indexOf(id);
    if(i>=0){s.social.favorites.splice(i,1);return{ok:true,favorite:false,msgs:['Quitado de favoritos.']}}
    s.social.favorites.push(id);
    return{ok:true,favorite:true,msgs:['Añadido a favoritos ⭐']};
  }
  function blockProfile(s,id){
    if(typeof id!=='string'||!id)return{ok:false,msgs:['Falta el perfil.']};
    if(!s.social.blocked.includes(id))s.social.blocked.push(id);
    s.social.favorites=s.social.favorites.filter(x=>x!==id);
    return{ok:true,msgs:['Perfil bloqueado. No podrá dejarte gestos ni tú a él.']};
  }
  function unblockProfile(s,id){
    if(typeof id!=='string'||!id)return{ok:false,msgs:['Falta el perfil.']};
    s.social.blocked=s.social.blocked.filter(x=>x!==id);
    return{ok:true,msgs:['Perfil desbloqueado.']};
  }
  function reportProfile(s,id,reason,now=Date.now()){
    if(typeof id!=='string'||!id)return{ok:false,msgs:['Falta el perfil.']};
    if(!['apodo','comportamiento','otro'].includes(reason))
      return{ok:false,msgs:['Elige un motivo: apodo, comportamiento u otro.']};
    const today=dayKey(now);
    if(s.social.reported.some(r=>r.id===id&&r.date===today))
      return{ok:false,msgs:['Hoy ya denunciaste este perfil. Gracias por avisar.']};
    s.social.reported.push({id,reason,date:today});
    s.social.reported=s.social.reported.slice(-60);
    return{ok:true,msgs:['Denuncia registrada. Gracias por cuidar la vecindad.']};
  }
  function publicSnapshot(s){
    const home=isObj(s.home)?s.home:{};
    const shell=isObj(s.shell)?s.shell:{};
    return {petName:s.pet.name,color:s.pet.color,stage:s.pet.stage,variant:s.pet.variant,
      level:s.pet.level,accessory:s.pet.accessory,mood:mood(s).face,hatched:s.pet.hatched,
      home:{slots:{...initialSlots(),...(isObj(home.slots)?home.slots:{})}},
      shell:{visible:shell.visible!==false,color:shell.color||'menta',
        pattern:shell.pattern||'liso',sticker:shell.sticker||null},
      friendCode:isObj(s.social)?s.social.friendCode||null:null};
  }
  return {clamp,dayKey,HATCH_TAPS,levelFromXp,xpForLevel,stageFromXp,dominantSkill,createState,normalize,applyTime,
    hatch,care,buy,sell,equip,priceOf,plant,water,fertilize,harvest,expandGarden,cropProgress,cropReadyAt,
    canCook,cook,feedDish,claimMission,minigameFinish,mood,publicSnapshot,ensureDaily,diary,
    decorItem,themeMissing,themePrice,applyDecor,applyTheme,saveAmbient,loadAmbient,setShell,
    validateNickname,giftTray,socialGesture,receiveGesture,toggleFavorite,blockProfile,
    unblockProfile,reportProfile,isValidFriendCode,normalizeFriendCode};
});

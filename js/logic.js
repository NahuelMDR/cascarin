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
  function diary(s,text,now){s.diary.unshift({at:now,text});s.diary=s.diary.slice(0,60)}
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
      s.missions={date:today,list:shuffle(D.MISSION_POOL,rnd).slice(0,3).map(m=>({...m,progress:0,claimed:false}))};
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
      bonus:null,recipesSeen:['ensalada','sopa','batido'],profile:{nickname:'',isPublic:false},visitsGiven:{}};
    ensureDaily(s,now);diary(s,'Un huevo apareció en casa. ¡A cuidarlo!',now);return s;
  }
  function normalize(s,now=Date.now()){
    if(!s||s.schema!==1||!s.pet)return createState('Pipo','menta',now);
    const base=createState(s.pet.name,s.pet.color,s.createdAt||now);
    const out={...base,...s,pet:{...base.pet,...s.pet,stats:{...base.pet.stats,...(s.pet.stats||{})}},
      inventory:{...base.inventory,...(s.inventory||{})},profile:{...base.profile,...(s.profile||{})}};
    // Migración: partidas anteriores a la eclosión por toques no traen
    // hatchTaps. Si ya nació, se marca completo; si no, empieza en 0 y el
    // progreso parcial guardado se conserva tal cual al recargar.
    out.pet.hatchTaps=out.pet.hatched?HATCH_TAPS
      :Math.max(0,Math.min(HATCH_TAPS-1,Math.floor(out.pet.hatchTaps)||0));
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
  function priceOf(s,kind,id){
    let base;
    if(kind==='basic')base=D.BASICS[id].price;
    else if(kind==='accessory')base=D.ACCESSORIES.find(a=>a.id===id).price;
    else if(kind==='seed')base=D.CROPS[id].seedPrice;
    else if(kind==='ingredient')base=Math.round(D.CROPS[id].sell*1.8);
    else if(kind==='special')base=D.SPECIALS.find(a=>a.id===id).price;
    const offerKey=kind==='seed'?'seed:'+id:kind==='special'?'special:'+id:id;
    return s.shop.offer===offerKey?Math.max(1,Math.round(base*0.7)):base;
  }
  function buy(s,kind,id,now=Date.now()){
    const msgs=[];ensureDaily(s,now);const price=priceOf(s,kind,id);
    if(s.coins<price)return{ok:false,msgs:['No tienes monedas suficientes. Juega o vende sobrantes.']};
    const stockKey=kind==='seed'?'seed:'+id:kind==='ingredient'?'ing:'+id:null;
    if(kind==='special'&&s.shop.specialStock<1)return{ok:false,msgs:['El especial de hoy se ha agotado.']};
    if(stockKey&&(s.shop.stock[stockKey]||0)<1)return{ok:false,msgs:['Hoy se ha agotado. Mañana habrá stock nuevo.']};
    if(kind==='basic'&&id==='fertilizer'&&(s.shop.stock.fertilizer||0)<1)return{ok:false,msgs:['Hoy no queda abono.']};
    if(kind==='accessory'&&s.inventory.accessories.includes(id))return{ok:false,msgs:['Ya lo tienes.']};
    s.coins-=price;
    if(kind==='basic'){s.inventory[id]++;if(id==='fertilizer')s.shop.stock.fertilizer--}
    else if(kind==='accessory')s.inventory.accessories.push(id);
    else if(kind==='seed'){s.inventory.seeds[id]=(s.inventory.seeds[id]||0)+1;s.shop.stock[stockKey]--}
    else if(kind==='ingredient'){s.inventory.ingredients[id]=(s.inventory.ingredients[id]||0)+1;s.shop.stock[stockKey]--}
    else if(kind==='special'){s.inventory.specials[id]=(s.inventory.specials[id]||0)+1;s.shop.specialStock--}
    s.counters.buys=(s.counters.buys||0)+1;msgs.push('Comprado por '+price+' monedas.');
    progress(s,'buy',now,msgs);return{ok:true,msgs};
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
    else if(kind==='accessory'){
      const i=inv.accessories.indexOf(id);
      if(i>=0&&s.pet.accessory!==id){inv.accessories.splice(i,1);value=D.ACCESSORIES.find(a=>a.id===id).sell;ok=true}
      else if(s.pet.accessory===id)msgs.push('Quítaselo antes de venderlo.');
    }
    if(!ok)return{ok:false,msgs:msgs.length?msgs:['No tienes eso para vender.']};
    s.coins+=value;s.counters.sells=(s.counters.sells||0)+1;
    msgs.push('Vendido por '+value+' monedas.');checkAchievements(s,now,msgs);return{ok:true,msgs};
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
  function publicSnapshot(s){
    return {petName:s.pet.name,color:s.pet.color,stage:s.pet.stage,variant:s.pet.variant,
      level:s.pet.level,accessory:s.pet.accessory,mood:mood(s).face,hatched:s.pet.hatched};
  }
  return {clamp,dayKey,HATCH_TAPS,levelFromXp,xpForLevel,stageFromXp,dominantSkill,createState,normalize,applyTime,
    hatch,care,buy,sell,equip,priceOf,plant,water,fertilize,harvest,expandGarden,cropProgress,cropReadyAt,
    canCook,cook,feedDish,claimMission,minigameFinish,mood,publicSnapshot,ensureDaily,diary};
});

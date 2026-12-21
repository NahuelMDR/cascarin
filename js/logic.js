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
  // --- B1/B1.1: rincón-casa, carcasa y social ---
  // Modelo de habitaciones: home.inventory es compartido (unidades sin
  // colocar; también las de fondo poseídas: el hueco solo elige cuál se
  // ve) y home.rooms es la lista de habitaciones (máximo MAX_ROOMS),
  // cada una {id,name,slots,placed,ambients,activeAmbient}: su fondo
  // (pared/suelo/ventana por huecos), sus objetos colocados y sus 3
  // ambientes propios. home.activeRoomId dice cuál se está viendo y
  // home.slots/placed/ambients/activeAmbient son espejos de solo
  // compatibilidad de la habitación activa (accesores no enumerables:
  // no se guardan ni se duplican al serializar; la fuente de verdad es
  // rooms). Ambientes por habitación, no globales: cargar uno solo
  // retira/consume objetos de esa habitación y del inventario común,
  // nunca toca lo puesto en otra, así no se duplica ni se pierde nada
  // entre habitaciones. Invariante: inventario + colocadas en TODAS
  // las habitaciones = total poseído de cada pieza (los ambientes son
  // fotos con ids, no unidades: no cuentan); solo compra, venta y
  // regalo cambian ese total.
  const decorItem=id=>D.DECOR.find(d=>d.id===id)||null;
  const BACKGROUND_SLOTS=['pared','suelo','ventana'];
  const FREE_SLOTS=['mueble','luz','planta','cuadro','alfombra'];
  const MAX_PLACED=24;
  // Mitad del ancho/alto que ocupa cada tamaño, en % de la habitación:
  // con esto el centro se limita (clamp) y nada se sale a ningún ancho.
  // Debe coincidir con los anchos de css/casa.css (.placed-item): la
  // alfombra es más ancha y baja que el resto, así que lleva su propio
  // margen; sin él se saldría por los lados al arrastrarla a un borde.
  const PLACED_SIZES={pequeno:{halfX:8,halfY:9},mediano:{halfX:12,halfY:13},grande:{halfX:17,halfY:17}};
  const RUG_SIZES={pequeno:{halfX:15,halfY:8},mediano:{halfX:22,halfY:11},grande:{halfX:29,halfY:14}};
  const PRESET_POS={alfombra:{x:50,y:83,size:'grande'},cuadro:{x:84,y:24,size:'mediano'},
    luz:{x:50,y:15,size:'mediano'},planta:{x:14,y:74,size:'mediano'},mueble:{x:84,y:76,size:'grande'}};
  // La lámpara de pie y la velita van en el suelo, no colgando como la
  // guirnalda: posición preset propia por pieza.
  const PRESET_BY_ID={'lampara-pie':{x:88,y:70,size:'mediano'},
    'luz-velita':{x:88,y:80,size:'pequeno'}};
  const presetFor=decorId=>PRESET_BY_ID[decorId]||PRESET_POS[decorItem(decorId).slot];
  const initialDecor=slot=>D.DECOR.find(d=>d.slot===slot&&d.initial)
    ||D.DECOR.find(d=>d.slot===slot&&d.price===0);
  const isInitialDecor=id=>{const d=decorItem(id);return !!d&&!!d.initial};
  const MAX_ROOMS=D.MAX_ROOMS||4;
  const stripAccents=str=>str.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const initialSlots=()=>Object.fromEntries(BACKGROUND_SLOTS.map(slot=>[slot,initialDecor(slot).id]));
  const initialInventory=()=>Object.fromEntries(BACKGROUND_SLOTS.map(slot=>[initialDecor(slot).id,1]));
  const isBackgroundDecor=id=>{const d=decorItem(id);return !!d&&BACKGROUND_SLOTS.includes(d.slot)};
  const isFreeDecor=id=>{const d=decorItem(id);return !!d&&FREE_SLOTS.includes(d.slot)};
  function clampPlaced(x,y,size,slot){
    const m=(slot==='alfombra'?RUG_SIZES:PLACED_SIZES)[size]||PLACED_SIZES.mediano;
    const num=(v,fallback)=>Number.isFinite(+v)?+v:fallback;
    return{x:Math.round(Math.max(m.halfX,Math.min(100-m.halfX,num(x,50)))*10)/10,
      y:Math.round(Math.max(m.halfY,Math.min(100-m.halfY,num(y,50)))*10)/10};
  }
  function presetPlaced(decorId,uid,z){
    const d=decorItem(decorId);const preset=presetFor(decorId);
    const pos=clampPlaced(preset.x,preset.y,preset.size,d.slot);
    return{uid,decorId,x:pos.x,y:pos.y,z,flip:false,size:preset.size};
  }
  const initialPlaced=()=>['alfombra','cuadro','luz','planta','mueble']
    .map((slot,i)=>presetPlaced(initialDecor(slot).id,'obj-'+(i+1),i+1));
  const inventoryCount=(s,id)=>(s.home&&s.home.inventory&&s.home.inventory[id])||0;
  const roomsOf=s=>(s.home&&Array.isArray(s.home.rooms))?s.home.rooms:[];
  const activeRoomOf=home=>!home||!Array.isArray(home.rooms)?null
    :home.rooms.find(r=>r.id===home.activeRoomId)||home.rooms[0]||null;
  const activeRoom=s=>activeRoomOf(s&&s.home);
  const roomById=(s,roomId)=>roomsOf(s).find(r=>r.id===roomId)||null;
  // Colocadas contando todas las habitaciones (invariante global).
  const placedCount=(s,id)=>roomsOf(s)
    .reduce((n,r)=>n+(r.placed||[]).filter(o=>o.decorId===id).length,0);
  const roomPlacedCount=(s,roomId,id)=>{const r=roomById(s,roomId);
    return r?(r.placed||[]).filter(o=>o.decorId===id).length:0};
  const ownedCount=(s,id)=>inventoryCount(s,id)+placedCount(s,id);
  // Disponible para decorar la habitación activa sin tocar las demás:
  // inventario + lo ya puesto en ella (lo de otra habitación no cuenta).
  const availableCount=(s,id)=>inventoryCount(s,id)
    +((activeRoom(s)||{}).placed||[]).filter(o=>o.decorId===id).length;
  // Espejos de compatibilidad de la habitación activa en home (ver el
  // comentario del modelo): leer/escribir home.placed etc. actúa sobre
  // la habitación activa. No enumerables: JSON.stringify(home) guarda
  // solo rooms + inventory, sin duplicar colocadas.
  function attachHomeMirrors(home){
    for(const key of['slots','placed','ambients','activeAmbient']){
      Object.defineProperty(home,key,{enumerable:false,configurable:true,
        get(){const r=activeRoomOf(home);return r?r[key]:undefined},
        set(v){const r=activeRoomOf(home);if(r)r[key]=v}});
    }
    return home;
  }
  // Inventario de decoración saneado: ids válidos y cantidades enteras
  // entre 1 y 999 (el mismo tope que acepta el servidor al aceptar un
  // regalo; comprar también se detiene ahí para no perder unidades al
  // recargar). Lo que no vale, fuera; ninguna cantidad rara rompe nada.
  function cleanDecorInventory(src){
    const inventory={};
    if(!src||typeof src!=='object'||Array.isArray(src))return inventory;
    for(const[id,qty]of Object.entries(src)){
      const n=Math.floor(qty);
      if(decorItem(id)&&Number.isFinite(n)&&n>0)inventory[id]=Math.min(999,n);
    }
    return inventory;
  }
  // Vista de una casa ajena o antigua para pintar: habitaciones con su
  // fondo y colocadas + inventario compartido (para que la foto
  // pública lleve la casa tal cual). Acepta el formato actual (rooms),
  // una sola habitación {slots,placed}, el B1 (8 huecos, sin placed ni
  // inventory: las piezas libres de los huecos se pintan en su
  // posición preset) y el B1.1; nunca inventa piezas. slots/placed de
  // primer nivel son los de la habitación activa, por compatibilidad.
  function roomView(room,idx){
    const src=isObj(room)?room:{};
    const slotsIn=isObj(src.slots)?src.slots:src;
    const slots=Object.fromEntries(BACKGROUND_SLOTS.map(slot=>{
      const item=decorItem(slotsIn[slot]);
      return[slot,item&&item.slot===slot?item.id:initialDecor(slot).id];
    }));
    let placed=[];
    if(Array.isArray(src.placed)){
      placed=src.placed.filter(o=>isObj(o)&&isFreeDecor(o.decorId)).slice(0,MAX_PLACED)
        .map((o,i)=>{const size=PLACED_SIZES[o.size]?o.size:'mediano';
          const pos=clampPlaced(o.x,o.y,size,decorItem(o.decorId).slot);
          return{uid:typeof o.uid==='string'&&o.uid?o.uid:'obj-vista-'+(i+1),decorId:o.decorId,
            x:pos.x,y:pos.y,z:Number.isFinite(+o.z)?+o.z:i+1,flip:!!o.flip,size}});
    }else{
      placed=FREE_SLOTS.map(slot=>decorItem(slotsIn[slot]))
        .filter(item=>item&&FREE_SLOTS.includes(item.slot))
        .map((item,i)=>presetPlaced(item.id,'obj-vista-'+(i+1),i+1));
    }
    placed.sort((a,b)=>a.z-b.z);
    return{id:typeof src.id==='string'&&src.id?src.id:'habitacion-'+((idx||0)+1),
      name:typeof src.name==='string'&&src.name?src.name:(D.ROOM_NAMES[idx||0]||'Salón'),
      slots,placed};
  }
  function homeView(home){
    const src=isObj(home)?home:{};
    const inventory=cleanDecorInventory(src.inventory);
    if(Array.isArray(src.rooms)&&src.rooms.length){
      const rooms=src.rooms.slice(0,MAX_ROOMS).map((r,i)=>roomView(r,i));
      const active=rooms.find(r=>r.id===src.activeRoomId)||rooms[0];
      return{slots:active.slots,placed:active.placed,inventory,rooms,
        activeRoomId:active.id,activeRoomName:active.name};
    }
    const room=roomView(src,0);
    return{slots:room.slots,placed:room.placed,inventory,rooms:[room],
      activeRoomId:room.id,activeRoomName:room.name};
  }
  // Sanea una lista de colocadas: ids válidos, posiciones dentro de la
  // habitación, uids únicos, z reordenado 1..n y tope de MAX_PLACED
  // (lo que sobra vuelve como excedente para el inventario, sin perderlo).
  function cleanPlaced(list){
    const seen=new Set();const placed=[];const overflow={};
    const items=(Array.isArray(list)?list:[]).filter(o=>isObj(o)&&isFreeDecor(o.decorId))
      .slice().sort((a,b)=>(+a.z||0)-(+b.z||0));
    for(const o of items){
      if(placed.length>=MAX_PLACED){overflow[o.decorId]=(overflow[o.decorId]||0)+1;continue}
      const size=PLACED_SIZES[o.size]?o.size:'mediano';
      const pos=clampPlaced(o.x,o.y,size,decorItem(o.decorId).slot);
      let uid=typeof o.uid==='string'&&o.uid?o.uid:'';
      if(!uid||seen.has(uid)){let n=placed.length+1;uid='obj-'+n;while(seen.has(uid))uid='obj-'+(++n)}
      seen.add(uid);
      placed.push({uid,decorId:o.decorId,x:pos.x,y:pos.y,z:placed.length+1,flip:!!o.flip,size});
    }
    return{placed,overflow};
  }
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
  function freshSent(date){return{date:date||'',stickers:{},gifts:{},useful:{},caresses:{},giftCount:0,usefulRewarded:0,realGifts:{},realGiftCount:0}}
  function freshRoom(id,name,placed){
    return{id,name,slots:initialSlots(),placed:placed||[],
      ambients:[null,null,null],activeAmbient:null};
  }
  function freshHome(){
    return attachHomeMirrors({inventory:initialInventory(),
      rooms:[freshRoom('habitacion-1','Salón',initialPlaced())],
      activeRoomId:'habitacion-1',nextUid:6,nextRoomSeq:2,lampMigrated:true});
  }
  function freshShell(){return{visible:true,color:'menta',pattern:'liso',sticker:null,ownedPatterns:['liso'],ownedStickers:freeShellStickers()}}
  // Tutoriales guiados por pestaña: qué guías ya se vieron (no
  // reaparecen solas; se repiten desde el botón de ayuda) y si la
  // pieza de práctica de la habitación ya se entregó (casaGift).
  const TUTORIAL_IDS=['inicio','jugar','tienda','huerto','casa','ficha','visitas'];
  function freshTutorials(){
    return{...Object.fromEntries(TUTORIAL_IDS.map(id=>[id,false])),casaGift:false};
  }
  const TUTORIAL_GIFT_ID='planta-helecho'; // pieza sencilla y barata
  function freshSocial(){return{friendCode:generateFriendCode(),favorites:[],blocked:[],reported:[],guestbook:[],sent:freshSent(''),inbox:[],acceptedGiftIds:[],lastDemoGiftDay:'',nextGiftSeq:1}}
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
      home:freshHome(),shell:freshShell(),social:freshSocial(),tutorials:freshTutorials()};
    ensureDaily(s,now);diary(s,'Un huevo apareció en casa. ¡A cuidarlo!',now);return s;
  }
  const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  const idList=v=>Array.isArray(v)?[...new Set(v.filter(x=>typeof x==='string'&&x))]:[];
  function normalize(s,now=Date.now()){
    if(!isObj(s)||s.schema!==1||!isObj(s.pet))return createState('Pipo','menta',now);
    const base=createState(typeof s.pet.name==='string'?s.pet.name:'Pipo',
      D.COLORS.some(c=>c.id===s.pet.color)?s.pet.color:'menta',
      Number.isFinite(+s.createdAt)&&+s.createdAt>0?+s.createdAt:now);
    const out={...base,...s,pet:{...base.pet,...s.pet,
        stats:{...base.pet.stats,...(isObj(s.pet.stats)?s.pet.stats:{})}},
      inventory:{...base.inventory,...(isObj(s.inventory)?s.inventory:{})},
      profile:{...base.profile,...(isObj(s.profile)?s.profile:{})},
      missions:{...base.missions,...(isObj(s.missions)?s.missions:{})},
      shop:{...base.shop,...(isObj(s.shop)?s.shop:{})},
      skills:Object.fromEntries(Object.keys(D.SKILLS).map(k=>[k,
        {...base.skills[k],...((isObj(s.skills)&&isObj(s.skills[k]))?s.skills[k]:{})}]))};
    // Saneado general: ids inválidos fuera y cantidades raras (negativas,
    // textos, NaN, enormes) a enteros dentro de rango. Una partida
    // manipulada o de una versión vieja nunca debe romper la interfaz ni
    // inventar objetos: lo que no se reconoce, simplemente no está.
    const num=(v,def)=>Number.isFinite(+v)?+v:(def||0);
    const qty=(v,max)=>Math.max(0,Math.min(max||999,Math.floor(num(v))||0));
    const cleanBag=(src,validIds)=>Object.fromEntries(
      Object.entries(isObj(src)?src:{})
        .filter(([id])=>validIds.includes(id))
        .map(([id,n])=>[id,qty(n)]).filter(([,n])=>n>0));
    out.schema=1;
    out.createdAt=base.createdAt;
    out.lastSeen=Number.isFinite(+s.lastSeen)&&+s.lastSeen>0?+s.lastSeen:now;
    out.coins=qty(s.coins,9999999);
    out.pet.name=(typeof s.pet.name==='string'&&s.pet.name.trim()
      ?s.pet.name.trim():'Pipo').slice(0,18);
    out.pet.color=base.pet.color;
    out.pet.hatched=!!s.pet.hatched;
    out.pet.xp=qty(s.pet.xp,9999999);
    out.pet.level=levelFromXp(out.pet.xp);
    out.pet.stage=stageFromXp(out.pet.xp).id;
    out.pet.variant=D.VARIANTS[s.pet.variant]?s.pet.variant:'clasica';
    for(const k of Object.keys(base.pet.stats))
      out.pet.stats[k]=clamp(num(out.pet.stats[k],base.pet.stats[k]));
    out.pet.sleeping=!!s.pet.sleeping;
    out.pet.sick=!!s.pet.sick;
    out.pet.poops=qty(s.pet.poops,4);
    out.inventory={
      food:qty(out.inventory.food),sweet:qty(out.inventory.sweet),
      medicine:qty(out.inventory.medicine),fertilizer:qty(out.inventory.fertilizer),
      seeds:cleanBag(out.inventory.seeds,Object.keys(D.CROPS)),
      ingredients:cleanBag(out.inventory.ingredients,Object.keys(D.CROPS)),
      dishes:cleanBag(out.inventory.dishes,D.RECIPES.map(r=>r.id)),
      specials:cleanBag(out.inventory.specials,D.SPECIALS.map(r=>r.id)),
      accessories:idList(out.inventory.accessories)
        .filter(id=>D.ACCESSORIES.some(a=>a.id===id))};
    out.pet.accessory=out.inventory.accessories.includes(s.pet.accessory)
      ?s.pet.accessory:null;
    const gardenIn=Array.isArray(s.garden)?s.garden:[];
    out.garden=Array.from({length:6},(_,i)=>{
      const plot=isObj(gardenIn[i])?gardenIn[i]:{};
      return{unlocked:i<4?true:!!plot.unlocked,
        crop:D.CROPS[plot.crop]?plot.crop:null,
        plantedAt:Math.max(0,num(plot.plantedAt)),
        readyAt:Math.max(0,num(plot.readyAt)),
        wateredUntil:Math.max(0,num(plot.wateredUntil)),
        announced:!!plot.announced};
    });
    out.counters=Object.fromEntries(Object.entries(isObj(s.counters)?s.counters:{})
      .map(([k,v])=>[k,qty(v,9999999)]));
    out.achievements=idList(s.achievements)
      .filter(id=>D.ACHIEVEMENTS.some(a=>a.id===id));
    out.collection=Array.isArray(s.collection)&&s.collection.length
      ?idList(s.collection):base.collection;
    out.traits=Object.fromEntries(D.TRAITS
      .filter(tr=>isObj(s.traits)&&s.traits[tr.id]).map(tr=>[tr.id,true]));
    out.records={stars:qty(isObj(s.records)?s.records.stars:0,999999),
      snake:qty(isObj(s.records)?s.records.snake:0,999999)};
    out.recipesSeen=Array.isArray(s.recipesSeen)
      ?idList(s.recipesSeen).filter(id=>D.RECIPES.some(r=>r.id===id))
      :base.recipesSeen;
    out.favorite=isObj(s.favorite)&&
      (D.BASICS[s.favorite.id]||D.RECIPES.some(r=>r.id===s.favorite.id)||
       D.SPECIALS.some(r=>r.id===s.favorite.id))
      ?{id:s.favorite.id,discovered:!!s.favorite.discovered}:base.favorite;
    out.bonus=isObj(s.bonus)&&
      ['salud','energia','alegria','experiencia'].includes(s.bonus.type)&&
      Number.isFinite(+s.bonus.until)
      ?{type:s.bonus.type,until:+s.bonus.until}:null;
    out.wish=isObj(s.wish)?{tag:typeof s.wish.tag==='string'?s.wish.tag:null,
      text:typeof s.wish.text==='string'?s.wish.text:'',
      expiresAt:Math.max(0,num(s.wish.expiresAt)),
      cooldownUntil:Math.max(0,num(s.wish.cooldownUntil))}:null;
    out.profile={nickname:typeof out.profile.nickname==='string'
        ?out.profile.nickname.slice(0,24):'',
      isPublic:!!out.profile.isPublic};
    out.visitsGiven=isObj(s.visitsGiven)?s.visitsGiven:{};
    out.diary=(Array.isArray(s.diary)?s.diary:[])
      .filter(d=>isObj(d)&&typeof d.text==='string'&&Number.isFinite(+d.at))
      .map(d=>{const e={at:+d.at,text:d.text};
        if(typeof d.kind==='string')e.kind=d.kind;return e}).slice(0,60);
    out.missions={date:typeof out.missions.date==='string'?out.missions.date:'',
      list:(Array.isArray(out.missions.list)?out.missions.list:[])
        .filter(m=>isObj(m)&&typeof m.name==='string'&&typeof m.tag==='string')
        .map(m=>({id:typeof m.id==='string'?m.id:m.tag,tag:m.tag,name:m.name,
          target:Math.max(1,qty(m.target,99)||1),
          reward:qty(m.reward,9999),
          progress:Math.min(Math.max(1,qty(m.target,99)||1),qty(m.progress,99)),
          claimed:!!m.claimed})).slice(0,3)};
    out.shop={date:typeof out.shop.date==='string'?out.shop.date:'',
      special:D.SPECIALS.some(x=>x.id===out.shop.special)
        ?out.shop.special:D.SPECIALS[0].id,
      offer:typeof out.shop.offer==='string'?out.shop.offer:null,
      specialStock:qty(out.shop.specialStock,99),
      stock:Object.fromEntries(Object.entries(isObj(out.shop.stock)?out.shop.stock:{})
        .filter(([k])=>k==='fertilizer'||/^(seed|ing):[a-z]+$/.test(k)&&
          D.CROPS[k.split(':')[1]])
        .map(([k,v])=>[k,qty(v,99)]))};
    for(const k of Object.keys(D.SKILLS)){
      out.skills[k]={xp:qty(out.skills[k].xp,9999999),
        today:qty(out.skills[k].today,30),
        date:typeof out.skills[k].date==='string'?out.skills[k].date:''};
    }
    // Migración: partidas anteriores a la eclosión por toques no traen
    // hatchTaps. Si ya nació, se marca completo; si no, empieza en 0 y el
    // progreso parcial guardado se conserva tal cual al recargar.
    out.pet.hatchTaps=out.pet.hatched?HATCH_TAPS
      :Math.max(0,Math.min(HATCH_TAPS-1,Math.floor(out.pet.hatchTaps)||0));
    // Migración a habitaciones, sin perder ni duplicar piezas:
    // - Formato actual (home.rooms): se sanea tal cual (ids inválidos
    //   fuera, posiciones dentro, excedente del tope al inventario;
    //   habitaciones de más del máximo devuelven sus objetos al
    //   inventario compartido).
    // - Una sola habitación (inventory + placed + ambients en home):
    //   pasa a ser la primera («Salón») con todo lo suyo.
    // - Formato B1 (owned + 8 huecos): lo puesto en mueble/luz/planta/
    //   cuadro/alfombra se convierte en instancias en posición preset
    //   y lo poseído sin poner va al inventario con cantidad 1.
    // - Sin casa (anterior a B1): casa inicial completa.
    const homeIn=isObj(s.home)?s.home:{};
    const slotsIn=isObj(homeIn.slots)?homeIn.slots:{};
    const cleanBackground=src=>Object.fromEntries(BACKGROUND_SLOTS.map(slot=>{
      const item=decorItem(src[slot]);
      return[slot,item&&item.slot===slot?item.id:initialDecor(slot).id];
    }));
    const cleanAmbients=srcAmbients=>[0,1,2].map(i=>{
      const a=Array.isArray(srcAmbients)?srcAmbients[i]:null;
      if(!isObj(a))return null;
      const name=typeof a.name==='string'&&a.name?a.name:'Ambiente '+(i+1);
      if(Array.isArray(a.placed))
        return{name,slots:cleanBackground(isObj(a.slots)?a.slots:{}),
          placed:cleanPlaced(a.placed).placed};
      if(isObj(a.slots)){
        const placed=FREE_SLOTS.map(slot=>decorItem(a.slots[slot]))
          .filter(item=>item&&FREE_SLOTS.includes(item.slot))
          .map((item,j)=>presetPlaced(item.id,'obj-'+(j+1),j+1));
        return{name,slots:cleanBackground(a.slots),placed};
      }
      return null;
    });
    const cleanActiveAmbient=(value,ambients)=>
      Number.isInteger(value)&&ambients[value]?value:null;
    let inventory,rooms,activeRoomId,lampMigrated=homeIn.lampMigrated===true;
    if(Array.isArray(homeIn.rooms)&&homeIn.rooms.length){
      inventory=cleanDecorInventory(homeIn.inventory);
      rooms=[];const seenRoomIds=new Set();
      homeIn.rooms.forEach((roomIn,i)=>{
        if(!isObj(roomIn))return;
        const cleaned=cleanPlaced(roomIn.placed);
        for(const[id,n]of Object.entries(cleaned.overflow))
          inventory[id]=Math.min(999,(inventory[id]||0)+n);
        if(rooms.length>=MAX_ROOMS){
          // Habitación de más: sus objetos vuelven al inventario.
          for(const o of cleaned.placed)
            inventory[o.decorId]=Math.min(999,(inventory[o.decorId]||0)+1);
          return;
        }
        let id=typeof roomIn.id==='string'&&roomIn.id?roomIn.id:'habitacion-'+(i+1);
        while(seenRoomIds.has(id))id=id+'-bis';
        seenRoomIds.add(id);
        const ambients=cleanAmbients(roomIn.ambients);
        rooms.push({id,
          name:validateRoomName(roomIn.name).ok?roomIn.name.trim()
            :(D.ROOM_NAMES[rooms.length]||'Habitación '+(rooms.length+1)),
          slots:cleanBackground(isObj(roomIn.slots)?roomIn.slots:{}),
          placed:cleaned.placed,ambients,
          activeAmbient:cleanActiveAmbient(roomIn.activeAmbient,ambients)});
      });
      if(!rooms.length)rooms=[freshRoom('habitacion-1','Salón',[])];
      activeRoomId=rooms.some(r=>r.id===homeIn.activeRoomId)
        ?homeIn.activeRoomId:rooms[0].id;
    }else if(isObj(homeIn.inventory)||Array.isArray(homeIn.placed)){
      inventory=cleanDecorInventory(homeIn.inventory);
      const cleaned=cleanPlaced(homeIn.placed);
      for(const[id,n]of Object.entries(cleaned.overflow))
        inventory[id]=Math.min(999,(inventory[id]||0)+n);
      const ambients=cleanAmbients(homeIn.ambients);
      rooms=[{id:'habitacion-1',name:'Salón',slots:cleanBackground(slotsIn),
        placed:cleaned.placed,ambients,
        activeAmbient:cleanActiveAmbient(homeIn.activeAmbient,ambients)}];
      activeRoomId='habitacion-1';
    }else if(Array.isArray(homeIn.owned)||Object.keys(slotsIn).length){
      const owned=idList(homeIn.owned).filter(id=>decorItem(id));
      const slots8=Object.fromEntries(D.HOME_SLOTS.map(h=>{
        const item=decorItem(slotsIn[h.id]);
        return[h.id,item&&item.slot===h.id?item.id:initialDecor(h.id).id];
      }));
      inventory={};const placed=[];
      for(const slot of BACKGROUND_SLOTS){
        inventory[initialDecor(slot).id]=1;
        for(const id of owned)if(isBackgroundDecor(id)&&decorItem(id).slot===slot)inventory[id]=1;
        inventory[slots8[slot]]=1; // lo puesto en el fondo se posee
      }
      FREE_SLOTS.forEach(slot=>{
        const placedId=slots8[slot];
        placed.push(presetPlaced(placedId,'obj-'+(placed.length+1),placed.length+1));
        for(const id of owned)
          if(isFreeDecor(id)&&decorItem(id).slot===slot&&id!==placedId)inventory[id]=1;
        const initialId=initialDecor(slot).id;
        // La lámpara inicial la entrega la migración de la velita de
        // abajo; aquí no se añade para no dar dos luces iniciales.
        if(initialId!=='lampara-pie'&&initialId!==placedId&&!inventory[initialId])
          inventory[initialId]=1;
      });
      const ambients=cleanAmbients(homeIn.ambients);
      rooms=[{id:'habitacion-1',name:'Salón',slots:cleanBackground(slots8),
        placed,ambients,
        activeAmbient:cleanActiveAmbient(homeIn.activeAmbient,ambients)}];
      activeRoomId='habitacion-1';
    }else{
      const fresh=freshHome();
      inventory=fresh.inventory;rooms=fresh.rooms;
      activeRoomId=fresh.activeRoomId;lampMigrated=true;
    }
    // Un fondo puesto que no se posee vuelve a la pieza inicial (no se
    // inventan unidades); las iniciales de fondo siempre están.
    for(const slot of BACKGROUND_SLOTS){
      const initialId=initialDecor(slot).id;
      if(!inventory[initialId])inventory[initialId]=1;
      for(const room of rooms)
        if(!inventory[room.slots[slot]])room.slots[slot]=initialId;
    }
    // Migración de la luz inicial, una sola vez (lampMigrated): la
    // velita era la pieza inicial gratuita y no se podía comprar,
    // vender ni regalar, así que la única velita de una partida
    // anterior es esa inicial y pasa a ser la lámpara de pie en el
    // mismo sitio (o en el inventario si estaba guardada). Si hubiera
    // más de una, las de más constan adquiridas y se quedan: solo se
    // convierte una. Sin velita (partida sucia) la lámpara inicial
    // llega al inventario. Los ambientes que pedían velita pasan a
    // pedir la lámpara. Después, la velita es comprable normal y ya
    // no se toca nada comprado.
    if(!lampMigrated){
      let converted=false;
      for(const room of rooms)for(const o of room.placed)
        if(!converted&&o.decorId==='luz-velita'){
          o.decorId='lampara-pie';converted=true;
        }
      if(!converted&&inventory['luz-velita']>0){
        inventory['luz-velita']--;
        if(!inventory['luz-velita'])delete inventory['luz-velita'];
        inventory['lampara-pie']=(inventory['lampara-pie']||0)+1;
        converted=true;
      }
      if(!converted)inventory['lampara-pie']=(inventory['lampara-pie']||0)+1;
      for(const room of rooms)for(const a of room.ambients)
        if(a)for(const o of a.placed)
          if(o.decorId==='luz-velita')o.decorId='lampara-pie';
      lampMigrated=true;
    }
    // Piezas iniciales gratuitas (precio 0): siempre hay una en algún
    // sitio (inventario o puesta en alguna habitación). La lámpara de
    // pie tiene precio normal y queda fuera a propósito: si se vende
    // la inicial no reaparece al recargar (sin farmeo).
    for(const slot of FREE_SLOTS){
      const item=initialDecor(slot);
      if(item.price===0&&!inventory[item.id]
        &&!rooms.some(r=>r.placed.some(o=>o.decorId===item.id)))
        inventory[item.id]=1;
    }
    // Uids únicos entre habitaciones y contadores por encima de todo
    // lo existente, para que poner objetos o comprar habitación nunca
    // reutilice un identificador.
    let maxUid=0;
    for(const room of rooms)for(const o of room.placed){
      const m=/^obj-(\d+)$/.exec(o.uid);
      if(m)maxUid=Math.max(maxUid,+m[1]);
    }
    const seenUids=new Set();
    for(const room of rooms)for(const o of room.placed){
      if(seenUids.has(o.uid))o.uid='obj-'+(++maxUid);
      seenUids.add(o.uid);
    }
    let maxRoomSeq=1;
    for(const room of rooms){
      const m=/^habitacion-(\d+)$/.exec(room.id);
      if(m)maxRoomSeq=Math.max(maxRoomSeq,+m[1]);
    }
    out.home=attachHomeMirrors({inventory,rooms,activeRoomId,
      nextUid:Math.max(maxUid+1,Math.floor(homeIn.nextUid)||0,1),
      nextRoomSeq:Math.max(maxRoomSeq+1,Math.floor(homeIn.nextRoomSeq)||0,2),
      lampMigrated});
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
      guestbook:(Array.isArray(socialIn.guestbook)?socialIn.guestbook:[])
        .filter(e=>isObj(e)&&typeof e.nickname==='string'&&e.nickname&&
          Number.isFinite(+e.at))
        .map(e=>({at:+e.at,nickname:e.nickname.slice(0,24),
          sticker:typeof e.sticker==='string'?e.sticker:null,
          gesture:typeof e.gesture==='string'?e.gesture:'visit',
          gift:typeof e.gift==='string'?e.gift:null,
          kind:typeof e.kind==='string'?e.kind:null,
          itemId:typeof e.itemId==='string'?e.itemId:null,
          phraseId:typeof e.phraseId==='string'?e.phraseId:null})).slice(0,30),
      sent:{date:typeof sentIn.date==='string'?sentIn.date:'',
        stickers:isObj(sentIn.stickers)?sentIn.stickers:{},
        gifts:isObj(sentIn.gifts)?sentIn.gifts:{},
        useful:isObj(sentIn.useful)?sentIn.useful:{},
        caresses:isObj(sentIn.caresses)?sentIn.caresses:{},
        giftCount:Math.max(0,Math.floor(sentIn.giftCount)||0),
        usefulRewarded:Math.max(0,Math.floor(sentIn.usefulRewarded)||0),
        realGifts:isObj(sentIn.realGifts)?sentIn.realGifts:{},
        realGiftCount:Math.max(0,Math.floor(sentIn.realGiftCount)||0)},
      inbox:(Array.isArray(socialIn.inbox)?socialIn.inbox:[])
        .filter(g=>isObj(g)&&typeof g.id==='string'&&validGiftItem(g.kind,g.itemId))
        .map(g=>({id:g.id,fromId:typeof g.fromId==='string'?g.fromId:'',
          fromName:typeof g.fromName==='string'&&g.fromName?g.fromName.slice(0,24):'Un vecino',
          kind:g.kind,itemId:g.itemId,
          phraseId:D.GIFT_PHRASES.some(f=>f.id===g.phraseId)?g.phraseId:D.GIFT_PHRASES[0].id,
          at:Number.isFinite(+g.at)?+g.at:now}))
        .slice(0,50),
      acceptedGiftIds:idList(socialIn.acceptedGiftIds).slice(-100),
      lastDemoGiftDay:typeof socialIn.lastDemoGiftDay==='string'?socialIn.lastDemoGiftDay:'',
      nextGiftSeq:Math.max(1,Math.floor(socialIn.nextGiftSeq)||1)};
    // Migración tutoriales por pestaña: partidas anteriores solo
    // traen casa/casaGift (o ni eso) y se les ofrece cada guía la
    // primera vez que entren en su pestaña; lo ya visto se conserva
    // y los valores raros se sanean a booleanos.
    const tutorialsIn=isObj(s.tutorials)?s.tutorials:{};
    out.tutorials={...Object.fromEntries(
      TUTORIAL_IDS.map(id=>[id,!!tutorialsIn[id]])),
      casaGift:!!tutorialsIn.casaGift};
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
    if(kind==='shell-pattern'&&s.shell.ownedPatterns.includes(id))return{ok:false,msgs:['Ya tienes ese patrón de carcasa.']};
    if(kind==='shell-sticker'&&s.shell.ownedStickers.includes(id))return{ok:false,msgs:['Ya tienes esa pegatina de carcasa.']};
    if(kind==='accessory'&&s.inventory.accessories.includes(id))return{ok:false,msgs:['Ya lo tienes.']};
    if(s.coins<price)return{ok:false,msgs:['No tienes monedas suficientes. Juega o vende sobrantes.']};
    const stockKey=kind==='seed'?'seed:'+id:kind==='ingredient'?'ing:'+id:null;
    if(kind==='special'&&s.shop.specialStock<1)return{ok:false,msgs:['El especial de hoy se ha agotado.']};
    if(stockKey&&(s.shop.stock[stockKey]||0)<1)return{ok:false,msgs:['Hoy se ha agotado. Mañana habrá stock nuevo.']};
    if(kind==='basic'&&id==='fertilizer'&&(s.shop.stock.fertilizer||0)<1)return{ok:false,msgs:['Hoy no queda abono.']};
    if(kind==='decor'&&price===0)return{ok:false,msgs:['Esa pieza inicial ya viene con tu rincón. La tienes en tu inventario o puesta.']};
    // Tope de 999 por objeto (el de normalize y el del servidor al
    // aceptar regalos): comprar más perdería unidades al recargar.
    const ownedNow=kind==='basic'?s.inventory[id]
      :kind==='seed'?(s.inventory.seeds[id]||0)
      :kind==='ingredient'?(s.inventory.ingredients[id]||0)
      :kind==='special'?(s.inventory.specials[id]||0)
      :kind==='decor'?ownedCount(s,id):0;
    if(ownedNow>=999)return{ok:false,msgs:['Ya tienes 999 de eso. ¡Tu mochila no da para más!']};
    s.coins-=price;
    if(kind==='basic'){s.inventory[id]++;if(id==='fertilizer')s.shop.stock.fertilizer--}
    else if(kind==='accessory')s.inventory.accessories.push(id);
    else if(kind==='seed'){s.inventory.seeds[id]=(s.inventory.seeds[id]||0)+1;s.shop.stock[stockKey]--}
    else if(kind==='ingredient'){s.inventory.ingredients[id]=(s.inventory.ingredients[id]||0)+1;s.shop.stock[stockKey]--}
    else if(kind==='special'){s.inventory.specials[id]=(s.inventory.specials[id]||0)+1;s.shop.specialStock--}
    else if(kind==='decor')s.home.inventory[id]=(s.home.inventory[id]||0)+1;
    else if(kind==='shell-pattern')s.shell.ownedPatterns.push(id);
    else if(kind==='shell-sticker')s.shell.ownedStickers.push(id);
    s.counters.buys=(s.counters.buys||0)+1;msgs.push(kind==='decor'?'Comprado por '+price+' monedas. Ha ido a tu inventario de Casa.':'Comprado por '+price+' monedas.');
    progress(s,'buy',now,msgs);
    if(kind==='decor'){s.counters.decorBuys=(s.counters.decorBuys||0)+1;progress(s,'decor',now,msgs)}
    return{ok:true,msgs,price};
  }
  // Si un fondo se queda sin unidades (venta o regalo), todas las
  // habitaciones y ambientes que lo lucían vuelven a la pieza inicial.
  function fallbackBackgroundEverywhere(s,item){
    const fallback=initialDecor(item.slot).id;
    for(const room of roomsOf(s)){
      if(room.slots[item.slot]===item.id)room.slots[item.slot]=fallback;
      for(const a of room.ambients)
        if(a&&a.slots[item.slot]===item.id)a.slots[item.slot]=fallback;
    }
  }
  function sell(s,kind,id,now=Date.now()){
    const msgs=[];let value=0;const inv=s.inventory;
    const take=(obj,key,val)=>{if((obj[key]||0)<1)return false;obj[key]--;value=val;return true};
    let ok=false;
    const dish=D.RECIPES.find(r=>r.id===id),special=D.SPECIALS.find(r=>r.id===id);
    if(kind==='basic'&&D.BASICS[id])ok=take(inv,id,D.BASICS[id].sell);
    else if(kind==='seed'&&D.CROPS[id])ok=take(inv.seeds,id,Math.max(1,Math.floor(D.CROPS[id].seedPrice/2)));
    else if(kind==='ingredient'&&D.CROPS[id])ok=take(inv.ingredients,id,D.CROPS[id].sell);
    else if(kind==='dish'&&dish)ok=take(inv.dishes,id,dish.sell);
    else if(kind==='special'&&special)ok=take(inv.specials,id,special.sell);
    else if(kind==='decor'){
      // Solo se vende desde el inventario (lo puesto se retira antes) y
      // siempre por debajo del precio de compra: sin bucle de monedas.
      const item=decorItem(id);
      if(!item)msgs.push('Esa decoración no existe.');
      else if(item.price===0)msgs.push('La pieza inicial del rincón no se vende.');
      else if((s.home.inventory[id]||0)<1)
        msgs.push(placedCount(s,id)?'Está puesta en una habitación: retírala al inventario para venderla.'
          :'No tienes esa decoración en tu inventario.');
      else{
        s.home.inventory[id]--;if(!s.home.inventory[id])delete s.home.inventory[id];
        value=item.sell;ok=true;
        if(isBackgroundDecor(id)&&!s.home.inventory[id])
          fallbackBackgroundEverywhere(s,item);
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
      const acc=D.ACCESSORIES.find(a=>a.id===id);
      if(i>=0&&acc&&s.pet.accessory!==id){inv.accessories.splice(i,1);value=acc.sell;ok=true}
      else if(s.pet.accessory===id)msgs.push('Quítaselo antes de venderlo.');
    }
    if(!ok)return{ok:false,msgs:msgs.length?msgs:['No tienes eso para vender.']};
    s.coins+=value;s.counters.sells=(s.counters.sells||0)+1;
    msgs.push('Vendido por '+value+' monedas.');checkAchievements(s,now,msgs);return{ok:true,msgs,value};
  }
  function equip(s,id){
    if(s.pet.accessory!==id&&!s.inventory.accessories.includes(id))
      return{ok:false,msgs:['Aún no tienes ese accesorio. Está en la Tienda.']};
    s.pet.accessory=s.pet.accessory===id?null:id;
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
  // --- B1.1: rincón-casa (fondo por huecos + colocación libre) ---
  // Piezas del tema que faltan para la habitación activa: cuenta el
  // inventario compartido y lo ya puesto en ella; lo puesto en otra
  // habitación no sirve aquí (no se le quita a la otra), así que el
  // lote puede comprar otra copia para esta.
  function themeMissing(s,themeId){
    const theme=D.THEMES.find(t=>t.id===themeId);
    if(!theme)return[];
    return D.HOME_SLOTS.map(h=>theme.slots[h.id])
      .filter(id=>availableCount(s,id)<1);
  }
  // Lote del tema: 20% de descuento sobre las piezas que aún faltan
  // para la habitación activa (ver themeMissing).
  function themePrice(s,themeId){
    const missing=themeMissing(s,themeId);
    if(!missing.length)return 0;
    return Math.round(missing.reduce((sum,id)=>sum+decorItem(id).price,0)*0.8);
  }
  // Fondo (pared/suelo/ventana): el hueco elige qué pieza poseída se ve.
  // No consume inventario: la unidad sigue contando como poseída.
  function applyDecor(s,slot,id,now=Date.now()){
    const msgs=[];ensureDaily(s,now);
    const item=decorItem(id);
    if(!BACKGROUND_SLOTS.includes(slot)||!item||item.slot!==slot)
      return{ok:false,msgs:[item&&FREE_SLOTS.includes(item.slot)
        ?'Esa pieza se pone donde quieras desde tu inventario de Casa.'
        :'Esa decoración no va en ese hueco.']};
    if(inventoryCount(s,id)<1)
      return{ok:false,msgs:['Aún no tienes esa decoración. Puedes comprarla y quedará en tu inventario.']};
    if(s.home.slots[slot]===id)return{ok:true,changed:false,msgs:['Ya está puesto en tu rincón.']};
    s.home.slots[slot]=id;s.home.activeAmbient=null;
    msgs.push('¡Queda precioso! '+item.icon+' '+item.name);
    progress(s,'decor',now,msgs);
    diaryOnceADay(s,'Decoró el rincón: '+item.name+'.',now,'decor');
    return{ok:true,changed:true,msgs};
  }
  function nextPlacedUid(s){
    let uid;
    do{uid='obj-'+(s.home.nextUid++||1)}
    while(roomsOf(s).some(r=>r.placed.some(o=>o.uid===uid)));
    return uid;
  }
  // Sitio libre razonable cerca de su posición preset, sin tapar a otros.
  function freeSpot(s,decorId,size){
    const preset=presetFor(decorId);
    const candidates=[{x:preset.x,y:preset.y}];
    for(const y of[24,42,60,78])for(const x of[16,34,50,66,84])candidates.push({x,y});
    const clamped=candidates.map(c=>clampPlaced(c.x,c.y,size,decorItem(decorId).slot))
      .sort((a,b)=>Math.hypot(a.x-preset.x,a.y-preset.y)-Math.hypot(b.x-preset.x,b.y-preset.y));
    const minDist=c=>s.home.placed.length
      ?Math.min(...s.home.placed.map(o=>Math.hypot(o.x-c.x,o.y-c.y))):999;
    const roomy=clamped.find(c=>minDist(c)>=19);
    if(roomy)return roomy;
    return clamped.slice().sort((a,b)=>minDist(b)-minDist(a))[0];
  }
  // Poner una unidad del inventario en la habitación (queda seleccionada
  // en la interfaz). Nunca coloca sola al comprar: esto es explícito.
  function placeDecor(s,decorId,now=Date.now(),pos){
    const msgs=[];ensureDaily(s,now);
    const item=decorItem(decorId);
    if(!item||!FREE_SLOTS.includes(item.slot))
      return{ok:false,msgs:['Esa pieza es del fondo: se elige en Pared, Suelo o Ventana.']};
    if(inventoryCount(s,decorId)<1)
      return{ok:false,msgs:['No tienes esa pieza en tu inventario.']};
    if(s.home.placed.length>=MAX_PLACED)
      return{ok:false,msgs:['Tu habitación ya tiene '+MAX_PLACED+' objetos puestos. Retira alguno al inventario para poner otro.']};
    const size=pos&&PLACED_SIZES[pos.size]?pos.size:presetFor(decorId).size;
    const spot=pos&&Number.isFinite(+pos.x)&&Number.isFinite(+pos.y)
      ?clampPlaced(pos.x,pos.y,size,item.slot):freeSpot(s,decorId,size);
    s.home.inventory[decorId]--;
    if(!s.home.inventory[decorId])delete s.home.inventory[decorId];
    renumberPlaced(s);
    const placed={uid:nextPlacedUid(s),decorId,x:spot.x,y:spot.y,
      z:s.home.placed.length+1,flip:!!(pos&&pos.flip),size};
    s.home.placed.push(placed);s.home.activeAmbient=null;
    msgs.push('Puesto: '+item.icon+' '+item.name+'. Arrástralo donde quieras.');
    progress(s,'decor',now,msgs);
    diaryOnceADay(s,'Decoró el rincón: '+item.name+'.',now,'decor');
    return{ok:true,msgs,placed};
  }
  const findPlaced=(s,uid)=>s.home.placed.find(o=>o.uid===uid)||null;
  function movePlaced(s,uid,x,y,now=Date.now()){
    const placed=findPlaced(s,uid);
    if(!placed)return{ok:false,msgs:['Ese objeto ya no está en la habitación.']};
    const pos=clampPlaced(x,y,placed.size,decorItem(placed.decorId).slot);
    placed.x=pos.x;placed.y=pos.y;s.home.activeAmbient=null;
    return{ok:true,msgs:[],placed};
  }
  // z siempre 1..n sin huecos, conservando el orden de frente a atrás.
  function renumberPlaced(s){
    s.home.placed=s.home.placed.slice().sort((a,b)=>a.z-b.z);
    s.home.placed.forEach((o,i)=>{o.z=i+1});
  }
  function removePlaced(s,uid,now=Date.now()){
    const i=s.home.placed.findIndex(o=>o.uid===uid);
    if(i<0)return{ok:false,msgs:['Ese objeto ya no está en la habitación.']};
    const[placed]=s.home.placed.splice(i,1);
    s.home.inventory[placed.decorId]=(s.home.inventory[placed.decorId]||0)+1;
    s.home.activeAmbient=null;
    renumberPlaced(s);
    return{ok:true,msgs:['Guardado en tu inventario: '+decorItem(placed.decorId).name+'.'],placed};
  }
  function reorderPlaced(s,uid,toFront){
    const ordered=s.home.placed.slice().sort((a,b)=>a.z-b.z);
    const i=ordered.findIndex(o=>o.uid===uid);
    if(i<0)return{ok:false,msgs:['Ese objeto ya no está en la habitación.']};
    const[placed]=ordered.splice(i,1);
    if(toFront)ordered.push(placed);else ordered.unshift(placed);
    ordered.forEach((o,j)=>{o.z=j+1});
    s.home.placed=ordered;s.home.activeAmbient=null;
    return{ok:true,msgs:[toFront?'Traído al frente.':'Enviado atrás.'],placed};
  }
  const bringToFront=(s,uid)=>reorderPlaced(s,uid,true);
  const sendToBack=(s,uid)=>reorderPlaced(s,uid,false);
  function flipPlaced(s,uid){
    const placed=findPlaced(s,uid);
    if(!placed)return{ok:false,msgs:['Ese objeto ya no está en la habitación.']};
    placed.flip=!placed.flip;s.home.activeAmbient=null;
    return{ok:true,msgs:['Espejo: '+(placed.flip?'mirando al otro lado.':'como estaba.')],placed};
  }
  function resizePlaced(s,uid,size){
    const placed=findPlaced(s,uid);
    if(!placed)return{ok:false,msgs:['Ese objeto ya no está en la habitación.']};
    if(!PLACED_SIZES[size])return{ok:false,msgs:['El tamaño es pequeño, mediano o grande.']};
    placed.size=size;
    const pos=clampPlaced(placed.x,placed.y,size,decorItem(placed.decorId).slot);
    placed.x=pos.x;placed.y=pos.y;s.home.activeAmbient=null;
    return{ok:true,msgs:['Tamaño: '+({pequeno:'pequeño',mediano:'mediano',grande:'grande'}[size])+'.'],placed};
  }
  // Comprar el lote: las piezas que faltan van al inventario (sin colocar
  // nada). Después se ofrece «Colocar el conjunto» (placeTheme).
  function buyTheme(s,themeId,now=Date.now()){
    const msgs=[];ensureDaily(s,now);
    const theme=D.THEMES.find(t=>t.id===themeId);
    if(!theme)return{ok:false,msgs:['Ese tema no existe.']};
    const missing=themeMissing(s,themeId);
    const price=themePrice(s,themeId);
    if(!missing.length)
      return{ok:true,changed:false,price:0,msgs:['Ya tienes todas las piezas del tema «'+theme.name+'». Puedes colocar el conjunto cuando quieras.']};
    if(s.coins<price)
      return{ok:false,msgs:['El lote del tema cuesta '+price+' monedas y aún no te llega. Sin prisa: ahorra poco a poco.']};
    s.coins-=price;
    for(const id of missing)s.home.inventory[id]=(s.home.inventory[id]||0)+1;
    s.counters.decorBuys=(s.counters.decorBuys||0)+missing.length;
    s.counters.buys=(s.counters.buys||0)+missing.length;
    msgs.push('Tema «'+theme.name+'» por '+price+' monedas (lote con descuento). Las piezas están en tu inventario.');
    progress(s,'decor',now,msgs);
    diary(s,'Compró el lote del tema «'+theme.name+'».',now,'decor');
    return{ok:true,changed:true,price,msgs};
  }
  // Colocar el conjunto: fondo + piezas libres en posiciones preset.
  // Lo que hubiera puesto vuelve al inventario (nada se pierde); si falta
  // alguna pieza se coloca lo que se puede y se avisa, sin inventar.
  function placeTheme(s,themeId,now=Date.now(),opts){
    const msgs=[];ensureDaily(s,now);
    const theme=D.THEMES.find(t=>t.id===themeId);
    if(!theme)return{ok:false,msgs:['Ese tema no existe.']};
    const freeIds=FREE_SLOTS.map(slot=>theme.slots[slot]);
    const already=BACKGROUND_SLOTS.every(slot=>s.home.slots[slot]===theme.slots[slot])
      &&s.home.placed.length===freeIds.length
      &&freeIds.every(id=>roomPlacedCount(s,s.home.activeRoomId,id)===1);
    if(already)return{ok:true,changed:false,msgs:['Tu rincón ya luce el tema «'+theme.name+'».']};
    if(s.home.placed.length&&!(opts&&opts.confirmReplace))
      return{ok:false,needsConfirm:true,msgs:['Colocar el conjunto retirará lo que tienes puesto a tu inventario. No perderás ningún objeto.']};
    for(const o of s.home.placed)
      s.home.inventory[o.decorId]=(s.home.inventory[o.decorId]||0)+1;
    s.home.placed=[];
    const missing=[];
    for(const slot of BACKGROUND_SLOTS){
      const id=theme.slots[slot];
      if(inventoryCount(s,id)>=1)s.home.slots[slot]=id;else missing.push(id);
    }
    for(const id of freeIds){
      if(inventoryCount(s,id)>=1&&s.home.placed.length<MAX_PLACED){
        s.home.inventory[id]--;if(!s.home.inventory[id])delete s.home.inventory[id];
        s.home.placed.push(presetPlaced(id,nextPlacedUid(s),s.home.placed.length+1));
      }else missing.push(id);
    }
    s.home.activeAmbient=null;
    msgs.push(theme.icon+' ¡Rincón nuevo! Tema «'+theme.name+'» colocado.');
    if(missing.length)
      msgs.push('Te faltan estas piezas y no se han podido poner: '
        +missing.map(id=>decorItem(id).name).join(', ')+'.');
    progress(s,'decor',now,msgs);
    diary(s,'Estrenó el tema «'+theme.name+'» en su rincón.',now,'decor');
    return{ok:true,changed:true,missing,msgs};
  }
  // Compatibilidad: comprar el lote y colocar el conjunto de una vez.
  function applyTheme(s,themeId,now=Date.now()){
    const bought=buyTheme(s,themeId,now);
    if(!bought.ok)return bought;
    const placed=placeTheme(s,themeId,now,{confirmReplace:true});
    return{...placed,price:bought.price,msgs:bought.msgs.concat(placed.msgs)};
  }
  function saveAmbient(s,idx,now=Date.now()){
    if(!Number.isInteger(idx)||idx<0||idx>2)return{ok:false,msgs:['Ese ambiente no existe.']};
    s.home.ambients[idx]={name:'Ambiente '+(idx+1),slots:{...s.home.slots},
      placed:s.home.placed.map(o=>({...o}))};
    s.home.activeAmbient=idx;
    return{ok:true,msgs:['Ambiente '+(idx+1)+' guardado.']};
  }
  // Cargar un ambiente sin duplicar ni perder: lo puesto vuelve al
  // inventario y cada pieza del ambiente consume una unidad de ahí; si
  // faltan unidades se coloca lo que se puede y se avisa.
  function loadAmbient(s,idx,now=Date.now()){
    const msgs=[];ensureDaily(s,now);
    if(!Number.isInteger(idx)||idx<0||idx>2)return{ok:false,msgs:['Ese ambiente no existe.']};
    const ambient=s.home.ambients[idx];
    if(!ambient)return{ok:false,msgs:['Ese ambiente está vacío. Guarda primero cómo tienes el rincón.']};
    for(const o of s.home.placed)
      s.home.inventory[o.decorId]=(s.home.inventory[o.decorId]||0)+1;
    s.home.placed=[];
    const missing=[];
    for(const slot of BACKGROUND_SLOTS){
      const id=ambient.slots[slot];
      if(id&&inventoryCount(s,id)>=1)s.home.slots[slot]=id;
      else if(id)missing.push(id);
    }
    const wanted=(ambient.placed||[]).slice().sort((a,b)=>a.z-b.z);
    for(const o of wanted){
      if(inventoryCount(s,o.decorId)>=1&&s.home.placed.length<MAX_PLACED){
        s.home.inventory[o.decorId]--;
        if(!s.home.inventory[o.decorId])delete s.home.inventory[o.decorId];
        const size=PLACED_SIZES[o.size]?o.size:'mediano';
        const pos=clampPlaced(o.x,o.y,size,decorItem(o.decorId).slot);
        s.home.placed.push({uid:nextPlacedUid(s),decorId:o.decorId,x:pos.x,y:pos.y,
          z:s.home.placed.length+1,flip:!!o.flip,size});
      }else missing.push(o.decorId);
    }
    s.home.activeAmbient=idx;
    msgs.push('Ambiente '+(idx+1)+' cargado en tu rincón.');
    if(missing.length)
      msgs.push('No se han podido poner porque te faltan: '
        +[...new Set(missing)].map(id=>decorItem(id)?decorItem(id).name:id).join(', ')
        +'. Lo demás está colocado y no has perdido nada.');
    progress(s,'decor',now,msgs);
    diary(s,'Cargó el Ambiente '+(idx+1)+' en su rincón.',now,'decor');
    return{ok:true,changed:true,missing,msgs};
  }
  // --- Habitaciones comprables ---
  // Nombre de habitación: corto, sin enlaces ni palabras vetadas (se
  // puede enseñar en visitas). Declarada con function para que
  // normalize() pueda sanear nombres guardados.
  function validateRoomName(name){
    if(typeof name!=='string'||!name.trim())
      return{ok:false,msg:'Escribe un nombre para la habitación.'};
    const clean=name.trim();
    const length=[...clean].length;
    if(length<2)return{ok:false,msg:'El nombre es demasiado corto: mínimo 2 caracteres.'};
    if(length>24)return{ok:false,msg:'El nombre es demasiado largo: máximo 24 caracteres.'};
    const lower=clean.toLowerCase();
    if(/https?:|www\.|@/.test(lower)
      ||/[a-z0-9-]+\.(com|es|net|org|io|gg|xyz|info|me|co|eu)\b/.test(stripAccents(lower)))
      return{ok:false,msg:'El nombre no puede llevar enlaces ni direcciones.'};
    if(!/^[\p{L}\p{N} _-]+$/u.test(clean))
      return{ok:false,msg:'Usa solo letras, números, espacios, guiones y guiones bajos.'};
    const normalized=stripAccents(lower);
    const tokens=normalized.split(/[^a-z0-9]+/).filter(Boolean);
    const compact=normalized.replace(/[^a-z0-9]/g,'');
    for(const word of D.BANNED_WORDS){
      const banned=stripAccents(word.toLowerCase()).replace(/[^a-z0-9]/g,'');
      if(tokens.includes(banned)||compact.includes(banned))
        return{ok:false,msg:'Ese nombre no está permitido. Prueba con otro.'};
    }
    return{ok:true,msg:'Nombre válido.',name:clean};
  }
  // Precio de la siguiente habitación, o null si ya tiene el máximo.
  function roomPrice(s){
    const count=roomsOf(s).length;
    return count>=MAX_ROOMS?null:D.ROOM_PRICES[count-1];
  }
  // Comprar una habitación nueva: fondo inicial, sin objetos puestos
  // (se decora desde el inventario compartido) y queda como activa
  // para estrenarla. Sin nombre se elige el primero libre de la lista.
  function buyRoom(s,name,now=Date.now()){
    const msgs=[];ensureDaily(s,now);
    if(!roomsOf(s).length)
      return{ok:false,code:'sin-casa',price:null,
        msgs:['Tu casa aún no está preparada. Recarga la partida.']};
    if(typeof name==='number'){now=name;name=null}
    const price=roomPrice(s);
    if(price===null)
      return{ok:false,code:'max',price:null,msgs:['Ya tienes '+MAX_ROOMS
        +' habitaciones, el máximo. ¡Tu casa ya es grande!']};
    let roomName;
    if(name===null||name===undefined||name===''){
      roomName=D.ROOM_NAMES.find(n=>!roomsOf(s).some(r=>r.name===n))
        ||'Habitación '+(roomsOf(s).length+1);
    }else{
      const valid=validateRoomName(name);
      if(!valid.ok)return{ok:false,code:'name',price,msgs:[valid.msg]};
      roomName=valid.name;
    }
    if(s.coins<price){
      const missing=price-s.coins;
      return{ok:false,code:'coins',price,missing,msgs:['La habitación nueva cuesta '
        +price+' monedas y te faltan '+missing+'. Sin prisa: misiones, deseos '
        +'y minijuegos van sumando.']};
    }
    s.coins-=price;
    if(!Number.isInteger(s.home.nextRoomSeq)||s.home.nextRoomSeq<2)
      s.home.nextRoomSeq=roomsOf(s).length+1;
    let id='habitacion-'+(s.home.nextRoomSeq++);
    while(roomById(s,id))id='habitacion-'+(s.home.nextRoomSeq++);
    const room=freshRoom(id,roomName,[]);
    s.home.rooms.push(room);
    s.home.activeRoomId=id;
    s.counters.roomsBought=(s.counters.roomsBought||0)+1;
    msgs.push('¡Habitación nueva! «'+roomName+'» por '+price
      +' monedas. Decórala desde tu inventario.');
    diary(s,'Estrenó una habitación nueva: '+roomName+'.',now,'room');
    progress(s,'decor',now,msgs);
    return{ok:true,price,room,msgs};
  }
  function setActiveRoom(s,roomId){
    const room=roomById(s,roomId);
    if(!room)return{ok:false,msgs:['Esa habitación no existe.']};
    s.home.activeRoomId=room.id;
    return{ok:true,room,msgs:[]};
  }
  function renameRoom(s,roomId,name){
    const room=roomById(s,roomId);
    if(!room)return{ok:false,msgs:['Esa habitación no existe.']};
    const valid=validateRoomName(name);
    if(!valid.ok)return{ok:false,code:'name',msgs:[valid.msg]};
    room.name=valid.name;
    return{ok:true,room,msgs:['Ahora se llama «'+valid.name+'».']};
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
      const help=D.HELP_ACTIONS.find(h=>h.id===payload.kind);
      if(!help)return fail('Elige una ayuda: regar su huerto, dejarle un snack, ordenar su rincón o jugar un rato.');
      if(sent.useful[targetId])return fail('Hoy ya le echaste una mano. Mañana podrás ayudarle otra vez.');
      sent.useful[targetId]=help.id;
      msgs.push(help.icon+' '+help.name+': hecho. ¡Qué buena visita!');
      // Recompensa solo en las 3 primeras ayudas del día.
      if(sent.usefulRewarded<3){
        rewarded=true;sent.usefulRewarded++;s.coins+=8;
        addSkill(s,'expresion',3,now);
        msgs.push('Ayuda de visita: +8 monedas y +3 de Expresión.');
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
    const aliases={pegatina:'sticker',regalo:'gift',util:'useful',útil:'useful',caricia:'caress',ayuda:'help'};
    let gesture=aliases[entry.gesture]||entry.gesture;
    if(gesture==='help'&&D.HELP_ACTIONS.some(h=>h.id===entry.kind))gesture='help-'+entry.kind;
    if(gesture==='useful'&&D.HELP_ACTIONS.some(h=>h.id===entry.kind))gesture='useful-'+entry.kind;
    const known=['sticker','gift','useful','caress','gift-real'].includes(gesture)
      ||/^(useful|help)-(regar|snack|ordenar|jugar)$/.test(gesture);
    if(!known)return{ok:false,msgs:['Ese gesto de visita no existe.']};
    const sticker=D.STICKERS.some(x=>x.id===entry.sticker)?entry.sticker:null;
    const gift=D.GIFTS.some(x=>x.id===entry.gift)?entry.gift:null;
    const nickname=entry.nickname.trim().slice(0,24);
    s.social.guestbook.unshift({at:now,nickname,sticker,gesture,gift,
      kind:typeof entry.kind==='string'?entry.kind:null,
      itemId:typeof entry.itemId==='string'?entry.itemId:null,
      phraseId:typeof entry.phraseId==='string'?entry.phraseId:null});
    s.social.guestbook=s.social.guestbook.slice(0,30);
    // El libro guarda todas las visitas; el diario, una entrada al día.
    diaryOnceADay(s,'Recibió una visita de '+nickname+'.',now,'visit-received');
    return{ok:true,msgs:['¡'+nickname+' te ha hecho una visita!']};
  }
  // --- B1.1: regalos de verdad (decoración, semilla o comida) ---
  // Topes: 3 enviados al día y 1 por amigo y día (fecha de Madrid).
  // Bloquear impide regalar y recibir. Aceptar dos veces no suma dos veces.
  function validGiftItem(kind,itemId){
    if(kind==='decor')return !!decorItem(itemId);
    if(kind==='semilla')return !!D.CROPS[itemId];
    if(kind==='comida')return ['food','sweet'].includes(itemId)
      ||D.RECIPES.some(r=>r.id===itemId)||D.SPECIALS.some(r=>r.id===itemId);
    return false;
  }
  function giftItemInfo(kind,itemId){
    if(kind==='decor'){const d=decorItem(itemId);return d?{name:d.name,icon:d.icon,img:d.img||null}:null}
    if(kind==='semilla'){const c=D.CROPS[itemId];return c?{name:'Semilla de '+c.name.toLowerCase(),icon:'🌱',img:null}:null}
    if(kind==='comida'){
      const item=D.BASICS[itemId]||D.RECIPES.find(r=>r.id===itemId)||D.SPECIALS.find(r=>r.id===itemId);
      return item?{name:item.name,icon:item.icon,img:null}:null;
    }
    return null;
  }
  function giftableItems(s){
    const items=[];
    for(const[id,qty]of Object.entries(s.home.inventory))
      if(qty>0&&decorItem(id)&&decorItem(id).price>0)
        items.push({kind:'decor',itemId:id,qty,...giftItemInfo('decor',id)});
    for(const[id,qty]of Object.entries(s.inventory.seeds))
      if(qty>0&&D.CROPS[id])items.push({kind:'semilla',itemId:id,qty,...giftItemInfo('semilla',id)});
    for(const id of['food','sweet'])
      if(s.inventory[id]>0)items.push({kind:'comida',itemId:id,qty:s.inventory[id],...giftItemInfo('comida',id)});
    for(const[id,qty]of Object.entries(s.inventory.dishes))
      if(qty>0&&D.RECIPES.some(r=>r.id===id))items.push({kind:'comida',itemId:id,qty,...giftItemInfo('comida',id)});
    for(const[id,qty]of Object.entries(s.inventory.specials))
      if(qty>0&&D.SPECIALS.some(r=>r.id===id))items.push({kind:'comida',itemId:id,qty,...giftItemInfo('comida',id)});
    return items;
  }
  // Precio de comprar para regalar (precio completo de catálogo, sin
  // oferta del día), espejo de precio_item_regalo() en el servidor.
  // null si no se puede comprar: plato cocinado o pieza inicial.
  function giftBuyPrice(kind,itemId){
    if(kind==='decor'){const d=decorItem(itemId);return d&&d.price>0?d.price:null}
    if(kind==='semilla')return D.CROPS[itemId]?D.CROPS[itemId].seedPrice:null;
    if(kind==='comida'){
      if(D.BASICS[itemId])return D.BASICS[itemId].price;
      const sp=D.SPECIALS.find(r=>r.id===itemId);return sp?sp.price:null;
    }
    return null;
  }
  function ensureSentDay(s,now){
    const today=dayKey(now);
    if(s.social.sent.date!==today)s.social.sent=freshSent(today);
    return s.social.sent;
  }
  // Comprueba topes, bloqueo, frase y posesión sin gastar nada todavía
  // (la interfaz lo usa antes de llamar al servidor).
  function canSendRealGift(s,opts,now=Date.now()){
    opts=isObj(opts)?opts:{};
    const fail=msg=>({ok:false,msgs:[msg]});
    if(typeof opts.targetId!=='string'||!opts.targetId)return fail('Elige a qué amigo se lo regalas.');
    if(s.social.blocked.includes(opts.targetId))
      return fail('Has bloqueado a este perfil, así que no puedes regalarle nada.');
    if(!validGiftItem(opts.kind,opts.itemId))return fail('Ese regalo no se puede enviar.');
    if(!D.GIFT_PHRASES.some(f=>f.id===opts.phraseId))return fail('Elige una frase para acompañar el regalo.');
    // En remoto los topes diarios los manda el servidor (los contadores
    // locales pueden venir de vecinos de ejemplo o de otro dispositivo):
    // opts.skipDailyLimits deja solo posesión, frase y bloqueo.
    if(!opts.skipDailyLimits){
      const sent=ensureSentDay(s,now);
      if(sent.realGifts[opts.targetId])
        return fail('Hoy ya le regalaste algo a este amigo. Mañana podrás regalarle otra cosa.');
      if(sent.realGiftCount>=3)
        return fail('Hoy ya enviaste 3 regalos. Mañana podrás enviar más.');
    }
    if(opts.buy){
      const price=giftBuyPrice(opts.kind,opts.itemId);
      if(price===null)return fail(opts.kind==='decor'
        ?'La pieza inicial de tu rincón no se regala.'
        :'Eso no se puede comprar para regalar; sale de tu inventario.');
      if(s.coins<price)return fail('Comprar eso para regalar cuesta '+price+' monedas y aún no te llega.');
    }else if(opts.kind==='decor'){
      if(decorItem(opts.itemId).price===0)return fail('La pieza inicial de tu rincón no se regala.');
      if(inventoryCount(s,opts.itemId)<1)
        return fail(placedCount(s,opts.itemId)
          ?'Está puesta en una habitación: retírala al inventario para regalarla.'
          :'No tienes esa pieza en tu inventario.');
    }else if(opts.kind==='semilla'){
      if((s.inventory.seeds[opts.itemId]||0)<1)return fail('No tienes esa semilla.');
    }else{
      const bag=D.BASICS[opts.itemId]?s.inventory
        :D.RECIPES.some(r=>r.id===opts.itemId)?s.inventory.dishes:s.inventory.specials;
      if((bag[opts.itemId]||0)<1)return fail('No tienes eso en tu mochila.');
    }
    return{ok:true,msgs:[]};
  }
  function sendRealGift(s,opts,now=Date.now()){
    const check=canSendRealGift(s,opts,now);
    if(!check.ok)return{...check,rewarded:false};
    const info=giftItemInfo(opts.kind,opts.itemId);
    if(opts.buy){
      s.coins-=giftBuyPrice(opts.kind,opts.itemId);
      s.counters.buys=(s.counters.buys||0)+1;
    }else if(opts.kind==='decor'){
      s.home.inventory[opts.itemId]--;
      if(!s.home.inventory[opts.itemId]){
        delete s.home.inventory[opts.itemId];
        if(isBackgroundDecor(opts.itemId))
          fallbackBackgroundEverywhere(s,decorItem(opts.itemId));
      }
    }else if(opts.kind==='semilla')s.inventory.seeds[opts.itemId]--;
    else{
      const bag=D.BASICS[opts.itemId]?s.inventory
        :D.RECIPES.some(r=>r.id===opts.itemId)?s.inventory.dishes:s.inventory.specials;
      bag[opts.itemId]--;
    }
    const sent=ensureSentDay(s,now);
    sent.realGifts[opts.targetId]=opts.kind+':'+opts.itemId;
    sent.realGiftCount++;
    s.counters.giftsSent=(s.counters.giftsSent||0)+1;
    s.counters.visitGestures=(s.counters.visitGestures||0)+1;
    const gift={id:'regalo-'+(s.social.nextGiftSeq++),kind:opts.kind,itemId:opts.itemId,
      phraseId:opts.phraseId,at:now,
      fromName:(s.profile&&s.profile.nickname)||s.pet.name};
    const msgs=['🎁 Regalo enviado: '+info.icon+' '+info.name
      +(opts.targetName?' para '+opts.targetName:'')+'.'];
    diaryOnceADay(s,'Envió un regalo: '+info.name+'.',now,'gift-sent');
    progress(s,'visit',now,msgs);
    return{ok:true,msgs,gift};
  }
  function receiveRealGift(s,entry,now=Date.now()){
    if(!isObj(entry)||typeof entry.id!=='string'||!entry.id)
      return{ok:false,msgs:['Ese regalo no trae identificador.']};
    if(!validGiftItem(entry.kind,entry.itemId))
      return{ok:false,msgs:['Ese regalo no se reconoce.']};
    if(entry.fromId&&s.social.blocked.includes(entry.fromId))
      return{ok:false,blocked:true,msgs:['Regalo de un perfil bloqueado: no entra en tu bandeja.']};
    if(s.social.acceptedGiftIds.includes(entry.id)
      ||s.social.inbox.some(g=>g.id===entry.id))
      return{ok:false,duplicate:true,msgs:['Ese regalo ya estaba en tu bandeja.']};
    const gift={id:entry.id,fromId:typeof entry.fromId==='string'?entry.fromId:'',
      fromName:typeof entry.fromName==='string'&&entry.fromName?entry.fromName.slice(0,24):'Un vecino',
      kind:entry.kind,itemId:entry.itemId,
      phraseId:D.GIFT_PHRASES.some(f=>f.id===entry.phraseId)?entry.phraseId:D.GIFT_PHRASES[0].id,
      at:Number.isFinite(+entry.at)?+entry.at:now};
    s.social.inbox.unshift(gift);
    s.social.inbox=s.social.inbox.slice(0,50);
    const info=giftItemInfo(gift.kind,gift.itemId);
    s.social.guestbook.unshift({at:now,nickname:gift.fromName,sticker:null,
      gesture:'gift-real',gift:null,kind:gift.kind,itemId:gift.itemId,phraseId:gift.phraseId});
    s.social.guestbook=s.social.guestbook.slice(0,30);
    diaryOnceADay(s,'Recibió un regalo de '+gift.fromName+': '+info.name+'.',now,'gift-received');
    return{ok:true,msgs:['🎁 ¡'+gift.fromName+' te ha enviado un regalo! Míralo en tu bandeja de Visitas.'],gift};
  }
  function acceptGift(s,giftId,now=Date.now()){
    if(s.social.acceptedGiftIds.includes(giftId))
      return{ok:false,msgs:['Ese regalo ya lo aceptaste. No se suma dos veces.']};
    const i=s.social.inbox.findIndex(g=>g.id===giftId);
    if(i<0)return{ok:false,msgs:['Ese regalo ya no está en tu bandeja.']};
    const gift=s.social.inbox[i];
    const current=gift.kind==='decor'?inventoryCount(s,gift.itemId)
      :gift.kind==='semilla'?(s.inventory.seeds[gift.itemId]||0)
      :(D.BASICS[gift.itemId]?s.inventory[gift.itemId]
        :D.RECIPES.some(r=>r.id===gift.itemId)?s.inventory.dishes[gift.itemId]
        :s.inventory.specials[gift.itemId])||0;
    if(current>=999)
      return{ok:false,msgs:['Tu inventario está llenísimo de eso. El regalo se queda en tu bandeja.']};
    s.social.inbox.splice(i,1);
    s.social.acceptedGiftIds.push(gift.id);
    s.social.acceptedGiftIds=s.social.acceptedGiftIds.slice(-100);
    if(gift.kind==='decor')
      s.home.inventory[gift.itemId]=(s.home.inventory[gift.itemId]||0)+1;
    else if(gift.kind==='semilla')
      s.inventory.seeds[gift.itemId]=(s.inventory.seeds[gift.itemId]||0)+1;
    else{
      const bag=D.BASICS[gift.itemId]?s.inventory
        :D.RECIPES.some(r=>r.id===gift.itemId)?s.inventory.dishes:s.inventory.specials;
      bag[gift.itemId]=(bag[gift.itemId]||0)+1;
    }
    s.counters.giftsReceived=(s.counters.giftsReceived||0)+1;
    const info=giftItemInfo(gift.kind,gift.itemId);
    const where=gift.kind==='decor'?'Ya está en tu inventario de Casa: ponlo donde quieras.'
      :gift.kind==='semilla'?'Ya está en tus semillas del Huerto.':'Ya está en tu mochila.';
    diary(s,'Aceptó el regalo de '+gift.fromName+': '+info.name+'.',now,'gift-accepted');
    return{ok:true,msgs:['🎁 '+info.icon+' '+info.name+' de '+gift.fromName+'. '+where],gift};
  }
  // Modo local: de vez en cuando un vecino de ejemplo deja un regalo en tu
  // bandeja para probar a aceptarlo. Determinista por día, sin spam: solo
  // si no hay ninguno pendiente y no llegó ya uno hoy.
  function maybeDemoGift(s,now=Date.now()){
    const today=dayKey(now);
    if(s.social.inbox.length||s.social.lastDemoGiftDay===today)
      return{ok:false,msgs:[]};
    const id='ejemplo-'+today;
    s.social.lastDemoGiftDay=today;
    if(s.social.acceptedGiftIds.includes(id))return{ok:false,msgs:[]};
    const rnd=seeded('regalo-ejemplo-'+today);
    const neighbors=D.DEMO_NEIGHBORS.filter(n=>!s.social.blocked.includes(n.id));
    if(!neighbors.length)return{ok:false,msgs:[]};
    const from=neighbors[Math.floor(rnd()*neighbors.length)];
    const pool=[{kind:'semilla',itemId:'lechuga'},{kind:'comida',itemId:'food'},
      {kind:'semilla',itemId:'zanahoria'},{kind:'comida',itemId:'sweet'},
      {kind:'semilla',itemId:'tomate'},{kind:'decor',itemId:'planta-helecho'},
      {kind:'comida',itemId:'galleta'},{kind:'decor',itemId:'luz-lampara-papel'}];
    const item=pool[Math.floor(rnd()*pool.length)];
    const phrase=D.GIFT_PHRASES[Math.floor(rnd()*D.GIFT_PHRASES.length)];
    return receiveRealGift(s,{id,fromId:from.id,fromName:from.nickname,
      kind:item.kind,itemId:item.itemId,phraseId:phrase.id,at:now},now);
  }
  // Ayudar en visita (una acción al día por anfitrión; recompensa solo en
  // las 3 primeras del día). Sustituye a la antigua visita útil.
  function helpNeighbor(s,targetId,kind,now=Date.now()){
    return socialGesture(s,'useful',targetId,{kind},now);
  }
  // Efecto pequeño y amable cuando te ayudan a ti.
  function receiveHelp(s,entry,now=Date.now()){
    if(!isObj(entry)||typeof entry.nickname!=='string'||!entry.nickname.trim())
      return{ok:false,msgs:['Esa ayuda no trae apodo.']};
    const help=D.HELP_ACTIONS.find(h=>h.id===entry.kind);
    if(!help)return{ok:false,msgs:['Esa ayuda no existe.']};
    if(entry.fromId&&s.social.blocked.includes(entry.fromId))
      return{ok:false,blocked:true,msgs:['Ayuda de un perfil bloqueado: no se aplica.']};
    const nickname=entry.nickname.trim().slice(0,24);
    const today=dayKey(now);
    if(s.social.guestbook.some(e=>e.nickname===nickname
      &&e.gesture==='help-'+help.id&&dayKey(e.at)===today))
      return{ok:false,msgs:['Hoy ya te ayudó así. Mañana, otra vez.']};
    // Mismos efectos acotados que aplicar el servidor en
    // ayudar_en_visita, para que el ejemplo local se sienta igual.
    const st=s.pet.stats;
    if(help.id==='regar'){
      for(const plot of s.garden)
        if(plot.crop)plot.wateredUntil=Math.max(plot.wateredUntil||0,now+2*3600e3);
      st.joy=clamp(st.joy+1);
    }else if(help.id==='snack'){st.hunger=clamp(st.hunger+6);st.joy=clamp(st.joy+4)}
    else if(help.id==='ordenar'){st.joy=clamp(st.joy+3);st.hygiene=clamp(st.hygiene+2)}
    else if(help.id==='jugar'){st.joy=clamp(st.joy+5);st.energy=clamp(st.energy+2)}
    s.social.guestbook.unshift({at:now,nickname,sticker:null,gesture:'help-'+help.id,
      gift:null,kind:help.id,itemId:null,phraseId:null});
    s.social.guestbook=s.social.guestbook.slice(0,30);
    diaryOnceADay(s,nickname+' echó una mano: '+help.name.toLowerCase()+'.',now,'help-received');
    return{ok:true,msgs:[help.icon+' '+nickname+' te ayudó: '+help.name.toLowerCase()+'.']};
  }
  // --- Registro local de lo que ya hizo el servidor (flujo remoto) ---
  // Con sesión, enviar/aceptar/ayudar lo ejecuta el servidor sobre la
  // partida guardada (descuenta, cobra o suma él) y el cliente adopta la
  // partida devuelta. Estas funciones SOLO registran lo social que el
  // servidor no toca —topes locales del día, contadores, diario, misión
  // de visita y Expresión— una sola vez, sin tocar monedas ni
  // inventario: si se sumaran aquí también, habría doble cobro/doble
  // suma. La Expresión la suma el cliente tras el ok del servidor
  // porque ayudar_en_visita no la aplica (solo paga las 8 monedas).
  function recordRemoteGiftSent(s,opts,now=Date.now()){
    opts=isObj(opts)?opts:{};
    if(typeof opts.targetId!=='string'||!opts.targetId||!validGiftItem(opts.kind,opts.itemId))
      return{ok:false,msgs:['Ese regalo no se puede registrar.']};
    const sent=ensureSentDay(s,now);
    if(sent.realGifts[opts.targetId])
      return{ok:false,duplicate:true,msgs:[]};
    sent.realGifts[opts.targetId]=opts.kind+':'+opts.itemId;
    sent.realGiftCount++;
    if(opts.buy)s.counters.buys=(s.counters.buys||0)+1;
    s.counters.giftsSent=(s.counters.giftsSent||0)+1;
    s.counters.visitGestures=(s.counters.visitGestures||0)+1;
    const info=giftItemInfo(opts.kind,opts.itemId);
    const msgs=['🎁 Regalo enviado: '+info.icon+' '+info.name
      +(opts.targetName?' para '+opts.targetName:'')+'.'];
    diaryOnceADay(s,'Envió un regalo: '+info.name+'.',now,'gift-sent');
    progress(s,'visit',now,msgs);
    return{ok:true,msgs};
  }
  function recordRemoteGiftAccepted(s,gift,now=Date.now()){
    const entry=isObj(gift)?gift:s.social.inbox.find(g=>g.id===gift);
    const giftId=entry?entry.id:gift;
    if(typeof giftId!=='string'||!giftId)
      return{ok:false,msgs:['Ese regalo no trae identificador.']};
    // Fuera de la bandeja mostrada en cualquier caso: el servidor ya lo
    // sumó (o ya estaba aceptado) y no debe poder aceptarse otra vez.
    s.social.inbox=s.social.inbox.filter(g=>g.id!==giftId);
    if(s.social.acceptedGiftIds.includes(giftId))
      return{ok:false,duplicate:true,msgs:[]};
    s.social.acceptedGiftIds.push(giftId);
    s.social.acceptedGiftIds=s.social.acceptedGiftIds.slice(-100);
    s.counters.giftsReceived=(s.counters.giftsReceived||0)+1;
    const info=entry?giftItemInfo(entry.kind,entry.itemId):null;
    const fromName=entry&&typeof entry.fromName==='string'&&entry.fromName
      ?entry.fromName.slice(0,24):'Un vecino';
    const msgs=[];
    if(info){
      const where=entry.kind==='decor'?'Ya está en tu inventario de Casa: ponlo donde quieras.'
        :entry.kind==='semilla'?'Ya está en tus semillas del Huerto.':'Ya está en tu mochila.';
      msgs.push('🎁 '+info.icon+' '+info.name+' de '+fromName+'. '+where);
      diary(s,'Aceptó el regalo de '+fromName+': '+info.name+'.',now,'gift-accepted');
    }
    return{ok:true,msgs,gift:entry||null};
  }
  function recordRemoteHelp(s,targetId,kind,rewarded,now=Date.now()){
    const help=D.HELP_ACTIONS.find(h=>h.id===kind);
    if(!help||typeof targetId!=='string'||!targetId)
      return{ok:false,rewarded:false,msgs:['Esa ayuda no existe.']};
    const sent=ensureSentDay(s,now);
    if(sent.useful[targetId])
      return{ok:false,duplicate:true,rewarded:false,msgs:[]};
    sent.useful[targetId]=kind;
    if(rewarded)sent.usefulRewarded++;
    s.counters.visitGestures=(s.counters.visitGestures||0)+1;
    // Expresión como en local: +2 por el gesto y +3 si tocó recompensa.
    // Las 8 monedas NO se suman aquí: ya vienen en la partida adoptada.
    addSkill(s,'expresion',rewarded?5:2,now);
    const msgs=[help.icon+' '+help.name+': hecho. ¡Qué buena visita!'];
    if(rewarded)msgs.push('Ayuda de visita: +8 monedas y +3 de Expresión.');
    progress(s,'visit',now,msgs);
    return{ok:true,msgs,rewarded:!!rewarded};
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
  // Foto pública: lo que ve un visitante (nunca la partida entera ni el
  // correo). La casa va tal cual: fondo, colocaciones libres e
  // inventario de decoración. El snack favorito solo se enseña si ya
  // se descubrió jugando (sin spoilers).
  // --- Tutorial de la habitación ---
  // Al empezar la guía (automática la primera vez o repetida desde la
  // ayuda) se entrega UNA sola vez una pieza sencilla de práctica, solo
  // si no hay ningún objeto libre en el inventario con el que practicar
  // «Poner». La marca casaGift se pone siempre al primer inicio, haya
  // regalo o no, para que repetir la guía nunca duplique la pieza ni
  // se pueda farmear colocando/vendiendo lo que ya se tenía.
  function ensureTutorials(s){
    s.tutorials={...freshTutorials(),
      ...(isObj(s.tutorials)?s.tutorials:{})};
    for(const id of TUTORIAL_IDS)s.tutorials[id]=!!s.tutorials[id];
    s.tutorials.casaGift=!!s.tutorials.casaGift;
    return s.tutorials;
  }
  function startCasaTutorial(s){
    ensureTutorials(s);
    if(s.tutorials.casaGift)return{ok:true,gifted:false,msgs:[]};
    s.tutorials.casaGift=true;
    const hasFree=Object.entries(s.home.inventory||{})
      .some(([id,qty])=>qty>0&&isFreeDecor(id));
    if(hasFree)return{ok:true,gifted:false,msgs:[]};
    s.home.inventory[TUTORIAL_GIFT_ID]=(s.home.inventory[TUTORIAL_GIFT_ID]||0)+1;
    const item=decorItem(TUTORIAL_GIFT_ID);
    return{ok:true,gifted:true,itemId:TUTORIAL_GIFT_ID,
      msgs:['Te he dejado un '+item.name.toLowerCase()+' en tu inventario para practicar.']};
  }
  // Terminar o saltar la guía de una pestaña la marca como vista: no
  // vuelve a salir sola, pero puede repetirse desde la ayuda cuando
  // se quiera. Ids válidos: TUTORIAL_IDS.
  function finishTutorial(s,id){
    ensureTutorials(s);
    if(!TUTORIAL_IDS.includes(id))
      return{ok:false,msgs:['Esa guía no existe.']};
    s.tutorials[id]=true;
    return{ok:true,msgs:[]};
  }
  function publicSnapshot(s){
    const shell=isObj(s.shell)?s.shell:{};
    const fav=s.favorite&&s.favorite.discovered
      ?(D.BASICS[s.favorite.id]||D.RECIPES.find(r=>r.id===s.favorite.id)||
        D.SPECIALS.find(r=>r.id===s.favorite.id)||{}).name||null:null;
    return {petName:s.pet.name,color:s.pet.color,stage:s.pet.stage,variant:s.pet.variant,
      level:s.pet.level,accessory:s.pet.accessory,mood:mood(s).face,hatched:s.pet.hatched,
      home:homeView(s.home),
      shell:{visible:shell.visible!==false,color:shell.color||'menta',
        pattern:shell.pattern||'liso',sticker:shell.sticker||null},
      favoriteSnack:fav,
      plantThirsty:(s.garden||[]).some(plot=>plot.crop&&!(plot.wateredUntil>Date.now())),
      friendCode:isObj(s.social)?s.social.friendCode||null:null};
  }
  return {clamp,dayKey,HATCH_TAPS,levelFromXp,xpForLevel,stageFromXp,dominantSkill,createState,normalize,applyTime,
    hatch,care,buy,sell,equip,priceOf,plant,water,fertilize,harvest,expandGarden,cropProgress,cropReadyAt,
    canCook,cook,feedDish,claimMission,minigameFinish,mood,publicSnapshot,ensureDaily,diary,
    decorItem,isInitialDecor,themeMissing,themePrice,applyDecor,buyTheme,placeTheme,applyTheme,saveAmbient,loadAmbient,setShell,
    BACKGROUND_SLOTS,FREE_SLOTS,MAX_PLACED,MAX_ROOMS,PLACED_SIZES,RUG_SIZES,clampPlaced,homeView,roomView,
    inventoryCount,placedCount,roomPlacedCount,ownedCount,availableCount,placeDecor,movePlaced,removePlaced,
    activeRoom,roomById,roomPrice,buyRoom,setActiveRoom,renameRoom,validateRoomName,
    bringToFront,sendToBack,flipPlaced,resizePlaced,
    validateNickname,giftTray,socialGesture,receiveGesture,toggleFavorite,blockProfile,
    validGiftItem,giftItemInfo,giftableItems,giftBuyPrice,canSendRealGift,sendRealGift,
    recordRemoteGiftSent,recordRemoteGiftAccepted,recordRemoteHelp,
    receiveRealGift,acceptGift,maybeDemoGift,helpNeighbor,receiveHelp,
    unblockProfile,reportProfile,isValidFriendCode,normalizeFriendCode,
    startCasaTutorial,finishTutorial,TUTORIAL_GIFT_ID,TUTORIAL_IDS,freshTutorials};
});

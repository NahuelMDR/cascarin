'use strict';
// Pruebas de lógica con Node: node tests/logic.test.js
const assert = require('node:assert');
const L = require('../js/logic.js');
const D = require('../js/data.js');
let passed = 0;
function check(name, fn) { fn(); passed++; console.log('✓ ' + name); }
const T0 = new Date('2026-12-21T10:00:00+01:00').getTime();
function hatchFully(s, now) { let r; for (let i = 0; i < L.HATCH_TAPS; i++) r = L.hatch(s, now); return r; }

check('crear y eclosionar a toques', () => {
  const s = L.createState('Pipo', 'menta', T0);
  assert.equal(s.pet.hatched, false);
  assert.equal(s.pet.hatchTaps, 0);
  assert.equal(s.collection.length, 1);
  for (let i = 1; i < L.HATCH_TAPS; i++) {
    const r = L.hatch(s, T0);
    assert.equal(r.ok, true); assert.equal(r.hatched, false);
    assert.equal(s.pet.hatchTaps, i); assert.equal(s.pet.hatched, false);
    assert.equal(s.pet.xp, 0, 'sin recompensa hasta nacer');
  }
  // Recargar a mitad (normalizar) conserva las grietas, no reinicia.
  const reloaded = L.normalize(JSON.parse(JSON.stringify(s)), T0);
  assert.equal(reloaded.pet.hatchTaps, L.HATCH_TAPS - 1);
  assert.equal(reloaded.pet.hatched, false);
  const r = L.hatch(reloaded, T0);
  assert.equal(r.ok, true); assert.equal(r.hatched, true);
  assert.equal(reloaded.pet.hatched, true); assert.equal(reloaded.pet.xp, 10);
  const births = reloaded.diary.filter(d => d.text.includes('ha eclosionado')).length;
  assert.equal(births, 1);
  // Toques extra no duplican recompensa ni diario.
  const again = L.hatch(reloaded, T0);
  assert.equal(again.ok, false);
  assert.equal(reloaded.pet.xp, 10);
  assert.equal(reloaded.diary.filter(d => d.text.includes('ha eclosionado')).length, 1);
});
check('migración de partida anterior a los toques', () => {
  const oldEgg = L.normalize({ schema: 1, pet: { name: 'Viejo', color: 'sol', hatched: false } }, T0);
  assert.equal(oldEgg.pet.hatchTaps, 0);
  const oldBorn = L.normalize({ schema: 1, pet: { name: 'Mayor', color: 'sol', hatched: true } }, T0);
  assert.equal(oldBorn.pet.hatchTaps, L.HATCH_TAPS);
  const weird = L.normalize({ schema: 1, pet: { name: 'Raro', color: 'sol', hatched: false, hatchTaps: 99 } }, T0);
  assert.equal(weird.pet.hatchTaps, L.HATCH_TAPS - 1, 'sin nacer no puede pasar del penúltimo toque');
});
check('cuidados y deseo', () => {
  const s = L.createState('Pipo', 'cielo', T0); hatchFully(s, T0);
  s.wish = { tag: 'feed', text: 'hambre', expiresAt: T0 + 3600e3, cooldownUntil: 0 };
  const coins = s.coins, hunger = s.pet.stats.hunger;
  const r = L.care(s, 'food', T0);
  assert.equal(r.ok, true);
  assert.ok(s.pet.stats.hunger > hunger);
  assert.ok(s.coins >= coins + 15); // deseo cumplido (+ posible logro)
  assert.ok(s.wish.cooldownUntil > T0);
});
check('paso del tiempo amable', () => {
  const s = L.createState('Pipo', 'rosa', T0); hatchFully(s, T0);
  L.applyTime(s, T0 + 24 * 3600e3);
  assert.ok(s.pet.stats.hunger >= 0 && s.pet.stats.health >= 0);
  assert.ok(s.pet.stats.health > 20, 'una ausencia de un día no debe destrozar la salud');
});
check('tienda: comprar, stock y vender sin bucle', () => {
  const s = L.createState('Pipo', 'sol', T0); hatchFully(s, T0);
  s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  const before = s.coins;
  const r = L.buy(s, 'basic', 'food', T0);
  assert.equal(r.ok, true); assert.equal(s.coins, before - D.BASICS.food.price);
  const sell = L.sell(s, 'basic', 'food', T0);
  assert.equal(sell.ok, true);
  assert.ok(s.coins < before, 'vender nunca debe dar beneficio sobre comprar');
  const seedId = Object.keys(s.shop.stock).find(k => k.startsWith('seed:')).split(':')[1];
  const stock = s.shop.stock['seed:' + seedId];
  assert.equal(L.buy(s, 'seed', seedId, T0).ok, true);
  assert.equal(s.shop.stock['seed:' + seedId], stock - 1);
});
check('huerto y cocina completos', () => {
  const s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
  assert.equal(L.plant(s, 0, 'lechuga', T0).ok, true);
  assert.equal(L.water(s, 0, T0).ok, true);
  assert.equal(L.harvest(s, 0, T0).ok, false); // aún crece
  const later = T0 + 10 * 60e3;
  assert.equal(L.harvest(s, 0, later).ok, true);
  assert.ok(s.inventory.ingredients.lechuga >= 3);
  s.inventory.ingredients.tomate = 1;
  assert.equal(L.cook(s, 'ensalada', later).ok, true);
  const r = L.feedDish(s, 'dish', 'ensalada', later);
  assert.equal(r.ok, true); assert.equal(s.bonus.type, 'salud');
});
check('misiones sin duplicar reclamo', () => {
  const s = L.createState('Pipo', 'uva', T0); hatchFully(s, T0);
  assert.equal(s.missions.list.length, 3);
  const m = s.missions.list[0]; m.progress = m.target;
  const coins = s.coins;
  assert.equal(L.claimMission(s, 0, T0).ok, true);
  assert.ok(s.coins >= coins + m.reward);
  const after = s.coins;
  assert.equal(L.claimMission(s, 0, T0).ok, false);
  assert.equal(s.coins, after); // segundo reclamo no paga
});
check('minijuego, récord y tope diario de habilidad', () => {
  const s = L.createState('Pipo', 'coral', T0); hatchFully(s, T0);
  const r = L.minigameFinish(s, 'snake', 12, T0);
  assert.equal(r.ok, true); assert.equal(s.records.snake, 12); assert.equal(r.isRecord, true);
  for (let i = 0; i < 10; i++) L.minigameFinish(s, 'stars', 40, T0);
  assert.ok(s.skills.reflejos.today <= 30, 'tope diario de 30');
});
check('evolución con variante y colección', () => {
  const s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
  s.skills.reflejos.xp = 80;
  // Sube experiencia jugando hasta pasar el umbral de niño (150 XP)
  for (let i = 0; i < 12 && s.pet.stage === 'bebe'; i++) L.minigameFinish(s, 'stars', 30, T0);
  assert.notEqual(s.pet.stage, 'bebe');
  assert.equal(s.pet.variant, 'reflejos');
  assert.ok(s.collection.includes(s.pet.stage + '-reflejos'));
});
check('rasgos y favorito descubribles', () => {
  const s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
  s.favorite = { id: 'food', discovered: false };
  const r = L.care(s, 'food', T0);
  assert.equal(s.favorite.discovered, true);
  for (let i = 0; i < 8; i++) L.care(s, 'caress', T0);
  assert.equal(s.traits.carinoso, true);
});
check('normalizar partida antigua o rota', () => {
  const s = L.normalize({ schema: 1, pet: { name: 'Viejo', color: 'sol', stats: { hunger: 50 } } }, T0);
  assert.equal(s.pet.name, 'Viejo'); assert.ok(s.garden.length === 6);
  const fresh = L.normalize(null, T0);
  assert.equal(fresh.pet.hatched, false);
});
check('datos B1 coherentes', () => {
  assert.equal(D.HOME_SLOTS.length, 8);
  assert.equal(D.DECOR.length, 33);
  assert.equal(D.MAX_ROOMS, 4);
  assert.deepEqual(D.ROOM_PRICES, [200, 450, 800], 'precios crecientes de habitación');
  assert.ok(D.ROOM_NAMES.length >= 4 && D.ROOM_NAMES.includes('Salón'));
  for (const slot of D.HOME_SLOTS) {
    const items = D.DECOR.filter(d => d.slot === slot.id);
    assert.ok(items.length >= 4 && items.length <= 5, slot.id);
    assert.equal(items.filter(d => d.initial).length, 1, 'una pieza inicial en ' + slot.id);
    // Todas las iniciales son gratuitas salvo la lámpara de pie, con
    // precio normal para poder comprar otra para otra habitación.
    assert.equal(items.filter(d => d.price === 0).length, slot.id === 'luz' ? 0 : 1,
      'inicial gratuita salvo la luz: ' + slot.id);
    for (const d of items) {
      assert.ok(d.sell < d.price || (d.price === 0 && d.sell === 0), 'vender nunca da beneficio: ' + d.id);
      if (['pared', 'suelo', 'ventana'].includes(slot.id)) {
        assert.ok(d.look.a && d.look.b, d.id);
        assert.equal(d.img, undefined, 'el fondo sigue con degradados: ' + d.id);
      } else {
        assert.deepEqual(d.look, {});
        assert.equal(d.img, 'assets/decor/' + d.id + '.png', 'PNG de colocación libre: ' + d.id);
      }
    }
  }
  assert.equal(D.DECOR.filter(d => d.img).length, 21, '21 piezas libres con PNG');
  const lampara = L.decorItem('lampara-pie');
  assert.equal(lampara.name, 'Lámpara de pie');
  assert.equal(lampara.slot, 'luz'); assert.equal(lampara.initial, true);
  assert.equal(lampara.img, 'assets/decor/lampara-pie.png');
  assert.ok(lampara.price > 0 && lampara.sell < lampara.price);
  assert.equal(L.decorItem('luz-velita').price, 20, 'la velita sigue comprable');
  assert.equal(L.decorItem('alfombra-olas').initial, true, 'alfombra inicial visible');
  assert.equal(L.decorItem('alfombra-olas').price, 0);
  assert.equal(L.decorItem('alfombra-lana').price, 30, 'la de lana pasa a comprable');
  for (const a of D.ACCESSORIES)
    assert.equal(a.img, 'assets/accesorios/' + a.id + '.png', 'PNG de accesorio: ' + a.id);
  assert.equal(D.THEMES.length, 3);
  for (const theme of D.THEMES) for (const slot of D.HOME_SLOTS) {
    const item = L.decorItem(theme.slots[slot.id]);
    assert.ok(item && item.slot === slot.id, theme.id + '/' + slot.id);
  }
  assert.equal(D.SHELL_COLORS.length, 6);
  assert.equal(D.SHELL_PATTERNS[0].id, 'liso'); assert.equal(D.SHELL_PATTERNS[0].price, 0);
  assert.equal(D.SHELL_STICKERS.filter(x => x.price === 0).length, 2);
  assert.equal(D.STICKERS.length, 8);
  assert.ok(D.GIFTS.length >= 6);
  assert.ok(D.GIFT_PHRASES.length >= 4 && D.GIFT_PHRASES.every(f => f.text.length > 5));
  assert.deepEqual(D.HELP_ACTIONS.map(h => h.id), ['regar', 'snack', 'ordenar', 'jugar']);
  assert.ok(D.BANNED_WORDS.length >= 25 && D.BANNED_WORDS.length <= 40);
  for (const n of D.DEMO_NEIGHBORS) {
    assert.ok(L.isValidFriendCode(n.friendCode), n.id);
    assert.deepEqual(Object.keys(n.home.slots).sort(), ['pared', 'suelo', 'ventana'],
      'el fondo del vecino va por huecos: ' + n.id);
    assert.equal(n.home.placed.length, 5, 'colocaciones libres del vecino: ' + n.id);
    for (const o of n.home.placed) {
      const item = L.decorItem(o.decorId);
      assert.ok(item && L.FREE_SLOTS.includes(item.slot), n.id + '/' + o.decorId);
      const clamped = L.clampPlaced(o.x, o.y, o.size);
      assert.deepEqual({ x: o.x, y: o.y }, clamped, 'dentro de la habitación: ' + n.id);
    }
    assert.ok(D.SHELL_COLORS.some(c => c.id === n.shell.color));
    assert.ok(D.SHELL_PATTERNS.some(p => p.id === n.shell.pattern));
    assert.ok(D.SHELL_STICKERS.some(p => p.id === n.shell.sticker));
    assert.equal(n.shell.visible, true);
    assert.ok(typeof n.favoriteSnack === 'string' && n.favoriteSnack.length > 0);
    assert.equal(typeof n.plantThirsty, 'boolean');
  }
});
check('decoración: comprar al inventario, fondo, repetir y vender', () => {
  const s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
  s.coins = 500; s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  s.missions.list = [{ id: 'decora', tag: 'decor', name: 'Compra o cambia una decoración', target: 1, reward: 16, progress: 0, claimed: false }];
  assert.deepEqual(Object.keys(s.home.slots).sort(), ['pared', 'suelo', 'ventana'],
    'slots solo para el fondo');
  assert.equal(s.home.placed.length, 5, 'las 5 piezas iniciales libres vienen puestas');
  const item = L.decorItem('pared-menta');
  assert.equal(L.priceOf(s, 'decor', item.id), item.price);
  assert.equal(L.applyDecor(s, 'pared', item.id, T0).ok, false, 'sin tenerla no se aplica');
  const before = s.coins;
  assert.equal(L.buy(s, 'decor', item.id, T0).ok, true);
  assert.equal(s.coins, before - item.price + 20, 'precio menos logro «Mi rincón» (+20)');
  assert.ok(s.achievements.includes('primera-decoracion'));
  assert.equal(L.inventoryCount(s, item.id), 1, 'comprar va al inventario, no se coloca sola');
  assert.equal(s.home.slots.pared, 'pared-crema', 'el fondo no cambia solo');
  assert.equal(s.missions.list[0].progress, 1, 'comprar avanza la misión de decoración');
  // Comprar otra vez: cantidades en el inventario.
  assert.equal(L.buy(s, 'decor', item.id, T0).ok, true, 'se puede comprar varias veces');
  assert.equal(L.ownedCount(s, item.id), 2);
  assert.equal(L.applyDecor(s, 'suelo', item.id, T0).ok, false, 'hueco equivocado');
  assert.equal(L.applyDecor(s, 'pared', item.id, T0).ok, true);
  assert.equal(s.home.slots.pared, item.id);
  assert.equal(L.ownedCount(s, item.id), 2, 'poner el fondo no consume la unidad');
  const coinsBeforeSell = s.coins;
  const sold = L.sell(s, 'decor', item.id, T0);
  assert.equal(sold.ok, true); assert.equal(sold.value, item.sell);
  assert.ok(item.sell < item.price, 'vender nunca da beneficio');
  assert.equal(s.coins, coinsBeforeSell + item.sell);
  assert.equal(L.ownedCount(s, item.id), 1);
  assert.equal(s.home.slots.pared, item.id, 'queda una unidad: el fondo se mantiene');
  assert.equal(L.sell(s, 'decor', item.id, T0).ok, true);
  assert.equal(s.home.slots.pared, 'pared-crema', 'sin unidades: vuelve la inicial');
  assert.equal(L.sell(s, 'decor', 'pared-crema', T0).ok, false, 'la inicial no se vende');
  assert.equal(L.buy(s, 'decor', 'pared-crema', T0).ok, false, 'la inicial no se compra');
  // Diario de decoración: máximo una entrada al día aunque se cambie más.
  assert.equal(L.buy(s, 'decor', 'luz-guirnalda', T0).ok, true);
  assert.equal(L.placeDecor(s, 'luz-guirnalda', T0).ok, true);
  assert.equal(s.diary.filter(d => d.kind === 'decor').length, 1);
});
check('colocación libre: poner, arrastrar con clamp, frente/atrás, espejo, tamaño y retirar', () => {
  const s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
  s.coins = 999; s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  assert.equal(L.placeDecor(s, 'planta-flores', T0).ok, false, 'sin inventario no se pone');
  L.buy(s, 'decor', 'planta-flores', T0); L.buy(s, 'decor', 'planta-flores', T0);
  const total = () => L.ownedCount(s, 'planta-flores');
  assert.equal(total(), 2);
  const puesta = L.placeDecor(s, 'planta-flores', T0);
  assert.equal(puesta.ok, true);
  assert.equal(L.inventoryCount(s, 'planta-flores'), 1);
  assert.equal(L.placedCount(s, 'planta-flores'), 1);
  assert.equal(total(), 2, 'invariante: inventario + colocadas');
  const uid = puesta.placed.uid;
  // Arrastrar fuera de la habitación: el centro se limita según tamaño.
  const movida = L.movePlaced(s, uid, 500, -500, T0).placed;
  const limite = L.PLACED_SIZES[movida.size];
  assert.equal(movida.x, 100 - limite.halfX);
  assert.equal(movida.y, limite.halfY);
  L.movePlaced(s, uid, -500, 500, T0);
  assert.equal(puesta.placed.x, limite.halfX);
  assert.equal(puesta.placed.y, 100 - limite.halfY);
  // Tamaño grande reclampa la posición.
  L.movePlaced(s, uid, 95, 95, T0);
  const grande = L.resizePlaced(s, uid, 'grande').placed;
  assert.equal(grande.x, 100 - L.PLACED_SIZES.grande.halfX);
  assert.equal(grande.y, 100 - L.PLACED_SIZES.grande.halfY);
  assert.equal(L.resizePlaced(s, uid, 'enorme').ok, false);
  // Espejo.
  assert.equal(L.flipPlaced(s, uid).placed.flip, true);
  assert.equal(L.flipPlaced(s, uid).placed.flip, false);
  // Frente y atrás reordenan z sin duplicar.
  L.bringToFront(s, uid);
  assert.equal(Math.max(...s.home.placed.map(o => o.z)), puesta.placed.z);
  L.sendToBack(s, uid);
  assert.equal(puesta.placed.z, 1);
  assert.deepEqual(s.home.placed.map(o => o.z).sort((a, b) => a - b),
    s.home.placed.map((_, i) => i + 1), 'z sin huecos ni duplicados');
  // Vender puesta no: primero retirar al inventario.
  assert.equal(L.sell(s, 'decor', 'planta-flores', T0).ok, true, 'vende la del inventario');
  assert.equal(total(), 1);
  assert.equal(L.sell(s, 'decor', 'planta-flores', T0).ok, false, 'la puesta no se vende');
  assert.equal(L.removePlaced(s, uid, T0).ok, true);
  assert.equal(L.inventoryCount(s, 'planta-flores'), 1);
  assert.equal(total(), 1, 'retirar no pierde ni duplica');
  assert.equal(L.removePlaced(s, uid, T0).ok, false);
  // Tope de objetos colocados con aviso amable.
  s.home.inventory['planta-helecho'] = 30;
  let ultimo;
  for (let i = 0; i < 30; i++) ultimo = L.placeDecor(s, 'planta-helecho', T0);
  assert.equal(s.home.placed.length, L.MAX_PLACED);
  assert.equal(ultimo.ok, false);
  assert.ok(ultimo.msgs[0].includes(String(L.MAX_PLACED)));
  assert.equal(L.ownedCount(s, 'planta-helecho'), 30, 'el tope no pierde unidades');
});
check('tema: lote al inventario con descuento y colocar el conjunto', () => {
  const s = L.createState('Pipo', 'cielo', T0); hatchFully(s, T0);
  s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  s.achievements.push('primera-decoracion'); // aislar el precio del lote
  const missing = L.themeMissing(s, 'rincon-sereno');
  const sum = missing.reduce((acc, id) => acc + L.decorItem(id).price, 0);
  assert.equal(L.themePrice(s, 'rincon-sereno'), Math.round(sum * 0.8), '20% de descuento');
  s.coins = 10;
  const homeBefore = JSON.stringify(s.home);
  assert.equal(L.buyTheme(s, 'rincon-sereno', T0).ok, false);
  assert.equal(s.coins, 10, 'sin monedas no cobra nada');
  assert.equal(JSON.stringify(s.home), homeBefore, 'sin monedas no toca la casa');
  s.coins = 1000;
  const price = L.themePrice(s, 'rincon-sereno');
  const placedBefore = JSON.stringify(s.home.placed);
  assert.equal(L.buyTheme(s, 'rincon-sereno', T0).ok, true);
  assert.equal(s.coins, 1000 - price);
  assert.equal(JSON.stringify(s.home.placed), placedBefore, 'comprar el lote no coloca nada');
  for (const id of missing) assert.ok(L.inventoryCount(s, id) >= 1, 'al inventario: ' + id);
  assert.equal(L.themeMissing(s, 'rincon-sereno').length, 0);
  assert.equal(L.themePrice(s, 'rincon-sereno'), 0);
  const coins = s.coins;
  assert.equal(L.buyTheme(s, 'rincon-sereno', T0).ok, true);
  assert.equal(s.coins, coins, 'recomprar el lote no vuelve a cobrar');
  // Colocar el conjunto pide confirmar si había algo puesto.
  const totalsBefore = Object.fromEntries(D.DECOR.map(d => [d.id, L.ownedCount(s, d.id)]));
  const sinConfirmar = L.placeTheme(s, 'rincon-sereno', T0);
  assert.equal(sinConfirmar.ok, false); assert.equal(sinConfirmar.needsConfirm, true);
  assert.equal(JSON.stringify(s.home.placed), placedBefore, 'sin confirmar no cambia nada');
  assert.equal(L.placeTheme(s, 'rincon-sereno', T0, { confirmReplace: true }).ok, true);
  const theme = D.THEMES.find(t => t.id === 'rincon-sereno');
  for (const slot of L.BACKGROUND_SLOTS) assert.equal(s.home.slots[slot], theme.slots[slot]);
  assert.deepEqual(s.home.placed.map(o => o.decorId).sort(),
    L.FREE_SLOTS.map(slot => theme.slots[slot]).sort(), 'conjunto colocado en preset');
  for (const d of D.DECOR)
    assert.equal(L.ownedCount(s, d.id), totalsBefore[d.id], 'sin perder ni duplicar: ' + d.id);
  assert.equal(L.placeTheme(s, 'rincon-sereno', T0).changed, false, 'ya colocado: no revuelve');
  assert.equal(L.buyTheme(s, 'no-existe', T0).ok, false);
  assert.equal(L.placeTheme(s, 'no-existe', T0).ok, false);
});
check('ambientes: guardar, cargar sin duplicar ni perder y faltantes', () => {
  const s = L.createState('Pipo', 'rosa', T0); hatchFully(s, T0);
  s.coins = 999; s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  assert.equal(L.loadAmbient(s, 1, T0).ok, false, 'cargar un ambiente vacío falla amable');
  L.buy(s, 'decor', 'alfombra-lana', T0);
  const puesta = L.placeDecor(s, 'alfombra-lana', T0).placed;
  L.movePlaced(s, puesta.uid, 30, 80, T0);
  assert.equal(L.saveAmbient(s, 2, T0).ok, true);
  assert.equal(s.home.activeAmbient, 2);
  assert.equal(s.home.ambients[2].placed.length, 6, 'guarda fondo y colocaciones completas');
  // Cambiar la habitación: retirar la alfombra y poner otra cosa.
  L.removePlaced(s, puesta.uid, T0);
  assert.equal(s.home.activeAmbient, null, 'cambio manual: ya no es el ambiente guardado');
  const totals = Object.fromEntries(D.DECOR.map(d => [d.id, L.ownedCount(s, d.id)]));
  const loaded = L.loadAmbient(s, 2, T0);
  assert.equal(loaded.ok, true); assert.equal(loaded.missing.length, 0);
  const recuperada = s.home.placed.find(o => o.decorId === 'alfombra-lana');
  assert.ok(recuperada && recuperada.x === 30 && recuperada.y === 80,
    'cargar recupera posición y objeto');
  for (const d of D.DECOR)
    assert.equal(L.ownedCount(s, d.id), totals[d.id], 'sin duplicar ni perder: ' + d.id);
  assert.equal(s.home.activeAmbient, 2);
  // Si falta una pieza del ambiente, coloca lo que puede y avisa.
  L.removePlaced(s, recuperada.uid, T0);
  assert.equal(L.sell(s, 'decor', 'alfombra-lana', T0).ok, true);
  const parcial = L.loadAmbient(s, 2, T0);
  assert.equal(parcial.ok, true);
  assert.deepEqual(parcial.missing, ['alfombra-lana']);
  assert.ok(parcial.msgs.join(' ').includes('Alfombra de lana'), 'avisa de lo que falta');
  assert.equal(s.home.placed.length, 5, 'coloca el resto del ambiente');
  assert.equal(L.ownedCount(s, 'alfombra-lana'), 0, 'no inventa la pieza que falta');
  assert.equal(L.saveAmbient(s, 3, T0).ok, false);
});
check('carcasa: comprar patrón y pegatina, aplicar y ocultar', () => {
  const s = L.createState('Pipo', 'sol', T0); hatchFully(s, T0);
  s.coins = 500; s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  assert.equal(s.shell.pattern, 'liso'); assert.equal(s.shell.visible, true);
  assert.equal(L.setShell(s, { pattern: 'hojas' }, T0).ok, false, 'sin tener el patrón no se aplica');
  assert.equal(s.shell.pattern, 'liso');
  assert.equal(L.priceOf(s, 'shell-pattern', 'puntos'), 35);
  assert.equal(L.buy(s, 'shell-pattern', 'puntos', T0).ok, true);
  assert.equal(L.buy(s, 'shell-pattern', 'puntos', T0).ok, false, 'no se compra dos veces');
  assert.equal(L.buy(s, 'shell-sticker', 'pegatina-estrella', T0).ok, true);
  assert.equal(L.setShell(s, { color: 'uva', pattern: 'puntos', sticker: 'pegatina-estrella' }, T0).ok, true);
  assert.deepEqual(
    { color: s.shell.color, pattern: s.shell.pattern, sticker: s.shell.sticker },
    { color: 'uva', pattern: 'puntos', sticker: 'pegatina-estrella' });
  assert.equal(L.setShell(s, { visible: false }, T0).ok, true);
  assert.equal(s.shell.visible, false, 'carcasa ocultable');
  const coins = s.coins;
  const sold = L.sell(s, 'shell-pattern', 'puntos', T0);
  assert.equal(sold.ok, true); assert.equal(s.coins, coins + 14);
  assert.equal(s.shell.pattern, 'liso', 'vender el patrón en uso vuelve a liso');
  assert.equal(L.sell(s, 'shell-pattern', 'liso', T0).ok, false, 'el gratuito no se vende');
  assert.equal(L.sell(s, 'shell-sticker', 'pegatina-hoja', T0).ok, false, 'la gratuita no se vende');
  assert.equal(L.sell(s, 'shell-sticker', 'pegatina-estrella', T0).ok, true);
  assert.equal(s.shell.sticker, null, 'vender la pegatina en uso la quita');
});
check('apodos: válido, enlaces, vetados con truco y longitud', () => {
  assert.equal(L.validateNickname('Cascarín Feliz').ok, true);
  assert.equal(L.validateNickname('Vecina_42').ok, true);
  assert.equal(L.validateNickname('Disputa sana').ok, true, 'sin falsos positivos burdos');
  assert.equal(L.validateNickname('visita www.ejemplo.com').ok, false);
  assert.equal(L.validateNickname('algo.com').ok, false);
  assert.equal(L.validateNickname('https://ejemplo').ok, false);
  assert.equal(L.validateNickname('hola@ejemplo').ok, false);
  assert.equal(L.validateNickname('p.u.t.a').ok, false, 'truco con símbolos');
  assert.equal(L.validateNickname('P U T A').ok, false, 'truco con espacios');
  assert.equal(L.validateNickname('El Cabrón').ok, false, 'vetado con acento y mayúsculas');
  assert.equal(L.validateNickname('ab').ok, false, 'demasiado corto');
  assert.equal(L.validateNickname('a'.repeat(25)).ok, false, 'demasiado largo');
  assert.equal(L.validateNickname('con emoji 🌱').ok, false, 'caracteres no permitidos');
  assert.ok(L.validateNickname('ab').msg.length > 0);
});
check('social: pegatina diaria, bandeja, topes y bloqueo', () => {
  const s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
  s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  const tray = L.giftTray(T0);
  assert.equal(tray.length, 3);
  assert.deepEqual(L.giftTray(T0).map(g => g.id), tray.map(g => g.id), 'bandeja determinista por día');
  assert.equal(L.socialGesture(s, 'sticker', 'demo-luna', { stickerId: 'sello-sol' }, T0).ok, true);
  assert.equal(L.socialGesture(s, 'sticker', 'demo-luna', { stickerId: 'sello-luna' }, T0).ok, false, '1 pegatina por anfitrión y día');
  assert.equal(L.socialGesture(s, 'sticker', 'demo-bruno', { stickerId: 'sello-sol' }, T0).ok, true, 'a otro anfitrión sí');
  assert.equal(L.socialGesture(s, 'sticker', 'demo-luna', { stickerId: 'sello-sol' }, T0 + 24 * 3600e3).ok, true, 'al día siguiente otra vez');
  const outside = D.GIFTS.find(g => !tray.some(t => t.id === g.id));
  assert.equal(L.socialGesture(s, 'gift', 'demo-luna', { giftId: outside.id }, T0).ok, false, 'fuera de la bandeja de hoy no');
  for (let i = 0; i < 5; i++)
    assert.equal(L.socialGesture(s, 'gift', 'anfitrion-' + i, { giftId: tray[0].id }, T0).ok, true, 'regalo ' + (i + 1));
  assert.equal(L.socialGesture(s, 'gift', 'anfitrion-6', { giftId: tray[0].id }, T0).ok, false, 'tope de 5 regalos al día');
  assert.equal(L.socialGesture(s, 'gift', 'anfitrion-0', { giftId: tray[1].id }, T0).ok, false, '1 regalo por anfitrión y día');
  assert.equal(L.toggleFavorite(s, 'demo-teo').favorite, true);
  assert.equal(L.blockProfile(s, 'demo-teo').ok, true);
  assert.ok(!s.social.favorites.includes('demo-teo'), 'bloquear quita de favoritos');
  assert.equal(L.socialGesture(s, 'caress', 'demo-teo', {}, T0).ok, false, 'bloqueado: sin gestos');
  assert.equal(L.unblockProfile(s, 'demo-teo').ok, true);
  assert.equal(L.socialGesture(s, 'caress', 'demo-teo', {}, T0).ok, true);
  assert.equal(L.socialGesture(s, 'caress', 'demo-teo', {}, T0).ok, false, '1 caricia por anfitrión y día');
  assert.ok(s.counters.visitGestures >= 5);
  assert.ok(s.achievements.includes('visitas-5'), 'logro «Buen vecino»');
  assert.equal(L.reportProfile(s, 'demo-kira', 'apodo', T0).ok, true);
  assert.equal(L.reportProfile(s, 'demo-kira', 'otro', T0).ok, false, '1 denuncia por perfil y día');
  assert.equal(L.reportProfile(s, 'demo-kira', 'inventado', T0).ok, false);
});
check('social: visita útil recompensa solo las 3 primeras', () => {
  const s = L.createState('Pipo', 'uva', T0); hatchFully(s, T0);
  s.coins = 100; s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  s.achievements.push('visitas-5'); // aislar la recompensa del logro
  s.missions.list = [{ id: 'visita', tag: 'visit', name: 'Visita a otro cascarín', target: 1, reward: 16, progress: 0, claimed: false }];
  for (let i = 0; i < 3; i++) {
    const r = L.socialGesture(s, 'useful', 'vecino-' + i, { kind: i % 2 ? 'snack' : 'regar' }, T0);
    assert.equal(r.ok, true); assert.equal(r.rewarded, true, 'útil ' + (i + 1) + ' recompensada');
  }
  assert.equal(s.coins, 124, '+8 monedas en cada una de las 3 primeras');
  assert.equal(s.missions.list[0].progress, 1, 'visitar avanza la misión de visita');
  const fourth = L.socialGesture(s, 'useful', 'vecino-4', { kind: 'regar' }, T0);
  assert.equal(fourth.ok, true, 'la cuarta visita útil sigue valiendo como gesto');
  assert.equal(fourth.rewarded, false, 'pero ya sin recompensa');
  assert.equal(s.coins, 124);
  assert.equal(s.skills.expresion.today, 17, '(2+3) x3 recompensadas + 2 de la cuarta');
  assert.equal(L.socialGesture(s, 'useful', 'vecino-0', { kind: 'regar' }, T0).ok, false, '1 útil por anfitrión y día');
  assert.equal(L.socialGesture(s, 'useful', 'vecino-9', { kind: 'otra-cosa' }, T0).ok, false);
});
check('libro de visitas y diario sin spam', () => {
  const s = L.createState('Pipo', 'coral', T0); hatchFully(s, T0);
  assert.equal(L.receiveGesture(s, { nickname: 'Luna', sticker: 'sello-sol', gesture: 'sticker' }, T0).ok, true);
  assert.equal(L.receiveGesture(s, { nickname: 'Bruno', gesture: 'gift', gift: 'ramito' }, T0).ok, true);
  assert.equal(L.receiveGesture(s, { nickname: 'Kira', gesture: 'caress' }, T0).ok, true);
  assert.equal(s.social.guestbook.length, 3, 'el libro guarda todas');
  assert.equal(s.social.guestbook[0].nickname, 'Kira', 'más reciente primero');
  assert.equal(s.social.guestbook[1].gift, 'ramito');
  assert.equal(s.diary.filter(d => d.kind === 'visit-received').length, 1, 'diario: máximo 1 al día');
  for (let i = 0; i < 35; i++)
    L.receiveGesture(s, { nickname: 'Vecina ' + i, gesture: 'caress' }, T0 + (i + 1) * 24 * 3600e3);
  assert.equal(s.social.guestbook.length, 30, 'libro con máximo 30');
  assert.equal(L.receiveGesture(s, { nickname: '', gesture: 'caress' }, T0).ok, false);
});
check('migración B1 y B1.1: partida antigua, huecos e ids inválidos', () => {
  const old = L.normalize({ schema: 1, coins: 777, pet: { name: 'Viejo', color: 'sol', hatched: true } }, T0);
  assert.equal(old.coins, 777, 'conserva las monedas');
  assert.equal(old.pet.name, 'Viejo', 'conserva la mascota');
  assert.equal(old.home.slots.pared, 'pared-crema');
  assert.equal(old.home.placed.length, 5, 'anterior a B1: rincón inicial puesto');
  assert.equal(L.ownedCount(old, 'mueble-banquito'), 1);
  assert.deepEqual(old.home.ambients, [null, null, null]);
  assert.equal(old.shell.color, 'menta'); assert.equal(old.shell.pattern, 'liso');
  assert.equal(old.shell.visible, true);
  assert.ok(L.isValidFriendCode(old.social.friendCode), 'gana un código de amigo');
  assert.deepEqual(old.social.guestbook, []);
  assert.deepEqual(old.social.inbox, []);
  const snap = L.publicSnapshot(old);
  assert.equal(snap.friendCode, old.social.friendCode);
  assert.equal(snap.home.slots.ventana, 'ventana-sol');
  assert.equal(snap.home.placed.length, 5, 'la foto pública lleva las colocaciones');
  assert.equal(snap.shell.pattern, 'liso');
  // Partida B1 con huecos: lo puesto se convierte en instancias preset y
  // lo poseído sin poner va al inventario, sin perder nada.
  const b1 = L.normalize({ schema: 1, pet: { name: 'DeB1', color: 'sol', hatched: true },
    home: { slots: { pared: 'pared-menta', suelo: 'suelo-terracota', ventana: 'ventana-sol',
        mueble: 'mueble-sillon', luz: 'luz-guirnalda', planta: 'planta-brote',
        cuadro: 'cuadro-hoja', alfombra: 'alfombra-olas' },
      owned: ['pared-crema', 'pared-menta', 'suelo-madera', 'suelo-terracota', 'ventana-sol',
        'mueble-banquito', 'mueble-sillon', 'luz-velita', 'luz-guirnalda', 'planta-brote',
        'planta-flores', 'cuadro-hoja', 'cuadro-sol', 'alfombra-lana', 'alfombra-olas'],
      ambients: [{ name: 'Ambiente 1', slots: { pared: 'pared-crema', suelo: 'suelo-madera',
        ventana: 'ventana-sol', mueble: 'mueble-banquito', luz: 'luz-velita',
        planta: 'planta-brote', cuadro: 'cuadro-hoja', alfombra: 'alfombra-lana' } }, null, null],
      activeAmbient: 0 } }, T0);
  assert.deepEqual(b1.home.slots, { pared: 'pared-menta', suelo: 'suelo-terracota', ventana: 'ventana-sol' },
    'fondo intacto');
  assert.deepEqual(b1.home.placed.map(o => o.decorId).sort(),
    ['alfombra-olas', 'cuadro-hoja', 'luz-guirnalda', 'mueble-sillon', 'planta-brote'],
    'lo puesto en huecos pasa a colocación libre');
  for (const o of b1.home.placed) {
    const clamped = L.clampPlaced(o.x, o.y, o.size);
    assert.deepEqual({ x: o.x, y: o.y }, clamped, 'posición preset dentro: ' + o.decorId);
  }
  for (const id of ['mueble-banquito', 'planta-flores', 'cuadro-sol', 'alfombra-lana'])
    assert.equal(L.inventoryCount(b1, id), 1, 'poseída sin poner al inventario: ' + id);
  assert.equal(L.inventoryCount(b1, 'luz-velita'), 0,
    'la velita inicial guardada pasa a lámpara de pie');
  assert.equal(L.inventoryCount(b1, 'lampara-pie'), 1);
  assert.equal(L.ownedCount(b1, 'alfombra-olas'), 1, 'su alfombra puesta se conserva');
  for (const id of ['pared-crema', 'pared-menta', 'suelo-madera', 'suelo-terracota', 'ventana-sol'])
    assert.equal(L.inventoryCount(b1, id), 1, 'fondo poseído en inventario: ' + id);
  assert.equal(b1.home.ambients[0].placed.length, 5, 'ambiente B1 convertido');
  assert.ok(b1.home.ambients[0].placed.some(o => o.decorId === 'lampara-pie'),
    'el ambiente que pedía velita pasa a pedir la lámpara');
  assert.equal(b1.home.rooms.length, 1, 'la casa antigua es la primera habitación');
  assert.equal(b1.home.rooms[0].name, 'Salón');
  assert.equal(b1.home.activeRoomId, 'habitacion-1');
  assert.equal(b1.home.activeAmbient, 0);
  // Ids inválidos y datos sucios en formato nuevo.
  const dirty = L.normalize({ schema: 1, pet: { name: 'Raro', color: 'sol', hatched: true },
    home: { slots: { pared: 'no-existe', suelo: 'pared-menta', ventana: 'ventana-aurora' },
      inventory: { 'no-existe': 3, 'planta-flores': 2, 'pared-menta': 1, 'luz-velita': -2 },
      placed: [{ uid: 'obj-9', decorId: 'mueble-sillon', x: 500, y: -50, z: 7, flip: true, size: 'grande' },
        { uid: 'obj-9', decorId: 'inventado', x: 10, y: 10, z: 1 },
        { decorId: 'pared-menta', x: 10, y: 10, z: 2 }],
      ambients: [{ name: 'Ambiente 1', slots: { pared: 'fantasma' }, placed: [] }, null, 'basura'],
      activeAmbient: 2 },
    shell: { color: 'inventado', pattern: 'hojas', sticker: 'pegatina-luna',
      ownedPatterns: ['inventado'], ownedStickers: ['inventada'] },
    social: { friendCode: 'cas-7k2p', favorites: ['demo-luna', 'demo-luna', 42],
      inbox: [{ id: 'regalo-x', fromName: 'Luna', kind: 'decor', itemId: 'planta-helecho', phraseId: 'frase-carino' },
        { id: 'regalo-malo', kind: 'decor', itemId: 'inventado' }],
      guestbook: Array.from({ length: 40 }, (_, i) => ({ at: T0, nickname: 'V' + i, gesture: 'caress' })) } }, T0);
  assert.equal(dirty.home.slots.pared, 'pared-crema', 'id inválido vuelve a la inicial');
  assert.equal(dirty.home.slots.suelo, 'suelo-madera', 'pieza de otro hueco vuelve a la inicial');
  assert.equal(dirty.home.slots.ventana, 'ventana-sol',
    'fondo puesto sin poseer vuelve a la inicial, sin inventar unidades');
  assert.equal(L.inventoryCount(dirty, 'planta-flores'), 2, 'cantidades conservadas');
  assert.equal(dirty.home.inventory['no-existe'], undefined);
  assert.equal(dirty.home.placed.length, 1, 'solo colocadas válidas');
  assert.equal(dirty.home.placed[0].x, 100 - L.PLACED_SIZES.grande.halfX, 'posición limitada');
  assert.equal(dirty.home.placed[0].flip, true);
  assert.ok(dirty.home.nextUid > 9, 'nextUid por encima de los uids existentes');
  assert.equal(dirty.home.ambients[0].slots.pared, 'pared-crema');
  assert.equal(dirty.home.ambients[2], null);
  assert.equal(dirty.home.activeAmbient, null, 'ambiente activo vacío se sanea');
  assert.equal(dirty.shell.color, 'menta');
  assert.equal(dirty.shell.pattern, 'liso', 'patrón no tenido vuelve a liso');
  assert.equal(dirty.shell.sticker, null, 'pegatina no tenida se quita');
  assert.equal(dirty.social.friendCode, 'CAS-7K2P', 'conserva y normaliza su código');
  assert.deepEqual(dirty.social.favorites, ['demo-luna']);
  assert.equal(dirty.social.inbox.length, 1, 'bandeja saneada');
  assert.equal(dirty.social.guestbook.length, 30, 'libro recortado a 30');
  assert.equal(L.normalizeFriendCode('cas7k2p'), 'CAS-7K2P');
  assert.equal(L.normalizeFriendCode(' CAS-7K2P '), 'CAS-7K2P');
  assert.equal(L.normalizeFriendCode('hola'), null);
  assert.equal(L.isValidFriendCode('CAS-7K2P'), true);
  assert.equal(L.isValidFriendCode('cas-7k2p'), false);
});
check('regalos de verdad: enviar, topes, bloqueo, comprar para regalar y aceptar', () => {
  const s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
  s.coins = 999; s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  s.missions.list = [{ id: 'visita', tag: 'visit', name: 'Visita a otro cascarín', target: 1, reward: 16, progress: 0, claimed: false }];
  L.buy(s, 'decor', 'planta-flores', T0);
  const frase = D.GIFT_PHRASES[0].id;
  // Sin frase válida o con la pieza puesta no sale.
  assert.equal(L.sendRealGift(s, { targetId: 'demo-luna', kind: 'decor', itemId: 'planta-flores', phraseId: 'libre' }, T0).ok, false);
  const puesta = L.placeDecor(s, 'planta-flores', T0).placed;
  assert.equal(L.sendRealGift(s, { targetId: 'demo-luna', kind: 'decor', itemId: 'planta-flores', phraseId: frase }, T0).ok, false,
    'puesta no se regala: primero al inventario');
  L.removePlaced(s, puesta.uid, T0);
  const enviado = L.sendRealGift(s, { targetId: 'demo-luna', targetName: 'Luna', kind: 'decor', itemId: 'planta-flores', phraseId: frase }, T0);
  assert.equal(enviado.ok, true);
  assert.equal(L.ownedCount(s, 'planta-flores'), 0, 'pierde la unidad regalada');
  assert.equal(s.missions.list[0].progress, 1, 'regalar cuenta para la misión de visita una vez');
  // 1 por amigo y día.
  s.inventory.seeds.lechuga = 5;
  assert.equal(L.sendRealGift(s, { targetId: 'demo-luna', kind: 'semilla', itemId: 'lechuga', phraseId: frase }, T0).ok, false);
  assert.equal(L.sendRealGift(s, { targetId: 'demo-bruno', kind: 'semilla', itemId: 'lechuga', phraseId: frase }, T0).ok, true);
  assert.equal(s.inventory.seeds.lechuga, 4);
  // Comida y tercer regalo; el cuarto choca con el tope diario.
  assert.equal(L.sendRealGift(s, { targetId: 'demo-kira', kind: 'comida', itemId: 'food', phraseId: frase }, T0).ok, true);
  const coins = s.coins;
  assert.equal(L.sendRealGift(s, { targetId: 'demo-teo', kind: 'decor', itemId: 'luz-guirnalda', phraseId: frase, buy: true }, T0).ok, false,
    'tope de 3 regalos al día, también comprando para regalar');
  assert.equal(s.coins, coins, 'el tope no cobra');
  // Al día siguiente, comprar para regalar paga y no toca el inventario.
  const manana = T0 + 24 * 3600e3;
  const antes = L.ownedCount(s, 'luz-guirnalda');
  assert.equal(L.sendRealGift(s, { targetId: 'demo-teo', kind: 'decor', itemId: 'luz-guirnalda', phraseId: frase, buy: true }, manana).ok, true);
  assert.equal(s.coins, coins - L.decorItem('luz-guirnalda').price);
  assert.equal(L.ownedCount(s, 'luz-guirnalda'), antes, 'comprar para regalar no entra en tu inventario');
  // Bloquear impide regalar y recibir.
  L.blockProfile(s, 'demo-kira');
  assert.equal(L.sendRealGift(s, { targetId: 'demo-kira', kind: 'semilla', itemId: 'lechuga', phraseId: frase }, manana).ok, false);
  assert.equal(L.receiveRealGift(s, { id: 'regalo-bloqueado', fromId: 'demo-kira', fromName: 'Kira', kind: 'comida', itemId: 'food', phraseId: frase }, manana).ok, false);
  assert.equal(s.social.inbox.length, 0);
  // Recibir y aceptar: entra en el inventario y no se suma dos veces.
  const recibido = L.receiveRealGift(s, { id: 'regalo-1', fromId: 'demo-luna', fromName: 'Luna', kind: 'decor', itemId: 'planta-helecho', phraseId: frase }, manana);
  assert.equal(recibido.ok, true);
  assert.equal(L.receiveRealGift(s, { id: 'regalo-1', fromId: 'demo-luna', fromName: 'Luna', kind: 'decor', itemId: 'planta-helecho', phraseId: frase }, manana).ok, false,
    'el mismo regalo no entra dos veces en la bandeja');
  assert.equal(s.social.guestbook[0].gesture, 'gift-real', 'queda en el libro de visitas');
  assert.equal(L.acceptGift(s, 'regalo-1', manana).ok, true);
  assert.equal(L.inventoryCount(s, 'planta-helecho'), 1, 'aceptar entra en el inventario de Casa');
  assert.equal(L.acceptGift(s, 'regalo-1', manana).ok, false, 'aceptar dos veces no suma dos veces');
  assert.equal(L.inventoryCount(s, 'planta-helecho'), 1);
  // Semilla y comida aceptadas van a su sitio.
  L.receiveRealGift(s, { id: 'regalo-2', fromName: 'Bruno', kind: 'semilla', itemId: 'tomate', phraseId: frase }, manana);
  L.acceptGift(s, 'regalo-2', manana);
  assert.equal(s.inventory.seeds.tomate, 1);
  L.receiveRealGift(s, { id: 'regalo-3', fromName: 'Teo', kind: 'comida', itemId: 'ensalada', phraseId: frase }, manana);
  L.acceptGift(s, 'regalo-3', manana);
  assert.equal(s.inventory.dishes.ensalada, 1);
  assert.ok(s.diary.filter(d => d.kind === 'gift-sent').length <= 2, 'diario sin spam de regalos');
});
check('ayudas de visita: 4 acciones, 1 al día por anfitrión y recompensa solo 3', () => {
  const s = L.createState('Pipo', 'uva', T0); hatchFully(s, T0);
  s.coins = 100; s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  s.achievements.push('visitas-5');
  const kinds = ['regar', 'snack', 'ordenar', 'jugar'];
  kinds.forEach((kind, i) => {
    const r = L.helpNeighbor(s, 'vecino-' + i, kind, T0);
    assert.equal(r.ok, true, kind);
    assert.equal(r.rewarded, i < 3, 'recompensa solo en las 3 primeras: ' + kind);
  });
  assert.equal(s.coins, 124, '+8 monedas en cada una de las 3 primeras ayudas');
  assert.equal(L.helpNeighbor(s, 'vecino-0', 'jugar', T0).ok, false, '1 ayuda al día por anfitrión');
  assert.equal(L.helpNeighbor(s, 'vecino-9', 'inventada', T0).ok, false);
  L.blockProfile(s, 'vecino-8');
  assert.equal(L.helpNeighbor(s, 'vecino-8', 'regar', T0).ok, false, 'bloqueado: sin ayudas');
  // Efecto cuando te ayudan a ti: regar acelera el huerto como el riego propio.
  L.plant(s, 0, 'lechuga', T0);
  const ayuda = L.receiveHelp(s, { nickname: 'Luna', kind: 'regar' }, T0);
  assert.equal(ayuda.ok, true);
  assert.ok(s.garden[0].wateredUntil > T0, 'su riego acelera tus cultivos');
  assert.equal(s.social.guestbook[0].gesture, 'help-regar');
  assert.equal(L.receiveHelp(s, { nickname: 'Luna', kind: 'regar' }, T0).ok, false,
    'la misma ayuda el mismo día no se duplica');
  s.pet.stats.joy = 50;
  const joy = s.pet.stats.joy;
  assert.equal(L.receiveHelp(s, { nickname: 'Bruno', kind: 'jugar' }, T0).ok, true);
  assert.ok(s.pet.stats.joy > joy, 'jugar un rato alegra a tu cascarín');
});
check('modo local: regalo de ejemplo en la bandeja sin spam', () => {
  const s = L.createState('Pipo', 'coral', T0); hatchFully(s, T0);
  const primero = L.maybeDemoGift(s, T0);
  assert.equal(primero.ok, true, 'al abrir Visitas llega un regalo de ejemplo');
  assert.equal(s.social.inbox.length, 1);
  assert.equal(L.maybeDemoGift(s, T0).ok, false, 'con uno pendiente no llega otro');
  const giftId = s.social.inbox[0].id;
  assert.equal(L.acceptGift(s, giftId, T0).ok, true);
  assert.equal(L.maybeDemoGift(s, T0).ok, false, 'el mismo día no llega otro');
  const manana = L.maybeDemoGift(s, T0 + 24 * 3600e3);
  assert.equal(manana.ok, true, 'al día siguiente puede llegar otro');
  assert.equal(s.social.inbox.length, 1);
});
check('misiones: nunca 2 de casa/visita el mismo día', () => {
  for (let i = 0; i < 30; i++) {
    const s = L.createState('Pipo', 'menta', T0 + i * 24 * 3600e3);
    assert.equal(s.missions.list.length, 3);
    const homeOrVisit = s.missions.list.filter(m => m.tag === 'decor' || m.tag === 'visit').length;
    assert.ok(homeOrVisit <= 1, 'día ' + i + ' con ' + homeOrVisit + ' misiones de casa/visita');
  }
});

check('clamp de alfombra, vista antigua y foto pública con inventario', () => {
  // La alfombra es más ancha que el resto: su centro se limita más.
  assert.deepEqual(L.clampPlaced(0, 100, 'grande', 'alfombra'), { x: 29, y: 86 });
  assert.deepEqual(L.clampPlaced(100, 0, 'pequeno', 'alfombra'), { x: 85, y: 8 });
  assert.deepEqual(L.clampPlaced(0, 100, 'grande', 'mueble'), { x: 17, y: 83 });
  assert.deepEqual(L.clampPlaced(0, 100, 'grande'), { x: 17, y: 83 }, 'sin tipo, margen normal');
  // Casa antigua B1 (8 huecos, sin placed ni inventory) para pintar visita.
  const vista = L.homeView({ slots: { pared: 'pared-menta', suelo: 'suelo-madera',
    ventana: 'ventana-sol', mueble: 'mueble-sillon', luz: 'luz-guirnalda',
    planta: 'planta-flores', cuadro: 'cuadro-sol', alfombra: 'alfombra-olas' } });
  assert.equal(vista.slots.pared, 'pared-menta');
  assert.equal(vista.placed.length, 5, 'las libres de los huecos van a preset');
  assert.deepEqual(vista.inventory, {}, 'sin inventario en el formato antiguo');
  for (const o of vista.placed) {
    const slot = L.decorItem(o.decorId).slot;
    assert.deepEqual({ x: o.x, y: o.y }, L.clampPlaced(o.x, o.y, o.size, slot),
      'dentro de la habitación: ' + o.decorId);
  }
  // Foto pública: fondo + colocadas + inventario, favorito sin spoiler.
  const s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
  s.favorite = { id: 'batido', discovered: false };
  const snap = L.publicSnapshot(s);
  assert.equal(snap.home.placed.length, 5);
  assert.equal(snap.home.inventory['pared-crema'], 1, 'la foto lleva el inventario');
  assert.equal(snap.favoriteSnack, null, 'favorito sin descubrir no se enseña');
  s.favorite.discovered = true;
  assert.equal(L.publicSnapshot(s).favoriteSnack, 'Batido de fresa');
});
check('migración con cantidades raras e ids inválidos no rompe ni inventa', () => {
  const s = L.normalize({ schema: 1, coins: -50,
    pet: { name: 42, color: 'inventado', hatched: true, xp: 'mucho',
      stats: { hunger: 500, joy: -3 }, accessory: 'corona', poops: 99 },
    inventory: { food: 'x', sweet: 2.9, seeds: { lechuga: -3, inventada: 5, tomate: 4 },
      ingredients: 'basura', dishes: { ensalada: 2, inventado: 9 },
      specials: null, accessories: ['gorra', 'inventado', 'gorra'] },
    garden: 'basura',
    diary: [{ at: 'ayer', text: 'mal' }, { at: T0, text: 'bien' }, 'basura'],
    shop: { date: L.dayKey(T0), special: 'inventado', stock: { 'seed:lechuga': 3, 'seed:mal': 2 } },
    profile: { nickname: 123, isPublic: 'sí' } }, T0);
  assert.equal(s.coins, 0);
  assert.equal(s.pet.name, 'Pipo'); assert.equal(s.pet.color, 'menta');
  assert.equal(s.pet.stats.hunger, 100); assert.equal(s.pet.stats.joy, 0);
  assert.equal(s.pet.poops, 4);
  assert.equal(s.pet.accessory, null, 'accesorio no tenido, fuera');
  assert.equal(s.inventory.food, 0); assert.equal(s.inventory.sweet, 2);
  assert.deepEqual(s.inventory.seeds, { tomate: 4 });
  assert.deepEqual(s.inventory.dishes, { ensalada: 2 });
  assert.deepEqual(s.inventory.accessories, ['gorra']);
  assert.equal(s.garden.length, 6, 'huerto reparado');
  assert.equal(s.diary.length, 1); assert.equal(s.diary[0].text, 'bien');
  assert.ok(D.SPECIALS.some(x => x.id === s.shop.special), 'especial válido');
  assert.deepEqual(s.shop.stock, { 'seed:lechuga': 3 });
  assert.equal(s.profile.nickname, '');
  L.applyTime(s, T0 + 3600e3); // no debe romper
  // Vender o equipar ids inválidos o no tenidos: aviso amable, sin romper.
  for (const [kind, id] of [['basic', 'nope'], ['seed', 'nope'], ['ingredient', 'nope'],
      ['dish', 'nope'], ['special', 'nope'], ['accessory', 'nope'], ['decor', 'nope']])
    assert.equal(L.sell(s, kind, id, T0).ok, false, kind + '/' + id);
  assert.equal(L.equip(s, 'corona').ok, false, 'no se equipa lo que no se tiene');
  assert.equal(L.equip(s, 'gorra').ok, true);
});
check('comprar para regalar también semilla y comida, como el servidor', () => {
  const s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
  s.coins = 100; s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  const frase = D.GIFT_PHRASES[0].id;
  assert.equal(L.giftBuyPrice('semilla', 'lechuga'), D.CROPS.lechuga.seedPrice);
  assert.equal(L.giftBuyPrice('comida', 'galleta'), 16);
  assert.equal(L.giftBuyPrice('comida', 'ensalada'), null, 'el plato cocinado no se compra');
  assert.equal(L.giftBuyPrice('decor', 'pared-crema'), null, 'la inicial no se compra ni se regala');
  const seeds = s.inventory.seeds.lechuga;
  assert.equal(L.sendRealGift(s, { targetId: 'demo-luna', kind: 'semilla',
    itemId: 'lechuga', phraseId: frase, buy: true }, T0).ok, true);
  assert.equal(s.coins, 100 - D.CROPS.lechuga.seedPrice);
  assert.equal(s.inventory.seeds.lechuga, seeds, 'comprar para regalar no toca tu inventario');
  assert.equal(L.sendRealGift(s, { targetId: 'demo-bruno', kind: 'comida',
    itemId: 'ensalada', phraseId: frase, buy: true }, T0).ok, false,
    'plato cocinado comprado: no');
  assert.equal(s.coins, 100 - D.CROPS.lechuga.seedPrice, 'sin cobro si no sale');
});
check('registro remoto: ni doble cobro ni doble suma', () => {
  const frase = D.GIFT_PHRASES[0].id;
  const prepara = () => {
    const s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
    s.coins = 100;
    s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
    s.achievements.push('visitas-5');
    return s;
  };
  // Enviar: el servidor descuenta en la partida guardada; al adoptarla y
  // registrar lo social, la unidad no se descuenta otra vez.
  let s = prepara();
  s.home.inventory['planta-flores'] = 1;
  let partida = JSON.parse(JSON.stringify(s));
  delete partida.home.inventory['planta-flores']; // descuento del servidor
  s = L.normalize(partida, T0);
  const enviado = L.recordRemoteGiftSent(s, { targetId: 'amigo-1', targetName: 'Luna',
    kind: 'decor', itemId: 'planta-flores', phraseId: frase }, T0);
  assert.equal(enviado.ok, true);
  assert.equal(L.ownedCount(s, 'planta-flores'), 0, 'una sola unidad descontada');
  assert.equal(s.coins, 100, 'sin cobro local extra');
  assert.equal(s.counters.giftsSent, 1);
  assert.equal(L.recordRemoteGiftSent(s, { targetId: 'amigo-1', kind: 'decor',
    itemId: 'planta-flores', phraseId: frase }, T0).duplicate, true);
  assert.equal(s.counters.giftsSent, 1, 'registrar dos veces no duplica contadores');
  // Aceptar: el servidor suma en la partida guardada; registrar solo
  // quita de la bandeja y cuenta, sin sumar otra vez.
  s = prepara();
  L.receiveRealGift(s, { id: '7', fromId: 'amigo-1', fromName: 'Luna',
    kind: 'decor', itemId: 'planta-helecho', phraseId: frase }, T0);
  partida = JSON.parse(JSON.stringify(s));
  partida.home.inventory['planta-helecho'] = 1; // suma del servidor
  s = L.normalize(partida, T0);
  const gift = s.social.inbox.find(g => g.id === '7');
  assert.equal(L.recordRemoteGiftAccepted(s, gift, T0).ok, true);
  assert.equal(L.inventoryCount(s, 'planta-helecho'), 1, 'una sola unidad sumada');
  assert.equal(s.social.inbox.length, 0, 'fuera de la bandeja');
  assert.equal(L.recordRemoteGiftAccepted(s, gift, T0).duplicate, true);
  assert.equal(L.inventoryCount(s, 'planta-helecho'), 1);
  assert.equal(s.counters.giftsReceived, 1);
  // Ayudar con recompensa: las 8 monedas ya vienen en la partida
  // adoptada; en local solo sube Expresión (+5) y la misión.
  s = prepara();
  partida = JSON.parse(JSON.stringify(s));
  partida.coins = 108; // recompensa del servidor
  s = L.normalize(partida, T0);
  const xpAntes = s.skills.expresion.xp;
  const ayuda = L.recordRemoteHelp(s, 'amigo-1', 'regar', true, T0);
  assert.equal(ayuda.ok, true); assert.equal(ayuda.rewarded, true);
  assert.equal(s.coins, 108, 'las 8 monedas no se suman dos veces');
  assert.equal(s.skills.expresion.xp, xpAntes + 5, 'Expresión local tras el ok');
  assert.equal(L.recordRemoteHelp(s, 'amigo-1', 'regar', true, T0).duplicate, true);
  assert.equal(s.skills.expresion.xp, xpAntes + 5, 'sin duplicar Expresión');
  // Ayudar sin recompensa: ni monedas ni partida que adoptar.
  const cuarta = L.recordRemoteHelp(s, 'amigo-2', 'jugar', false, T0);
  assert.equal(cuarta.ok, true); assert.equal(cuarta.rewarded, false);
  assert.equal(s.coins, 108);
  assert.equal(s.skills.expresion.xp, xpAntes + 7, '+2 de Expresión sin recompensa');
});
check('invariante de objetos: estrés aleatorio sin duplicar ni perder', () => {
  let seed = 123456789;
  const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return seed / 0x7fffffff; };
  const pick = arr => arr[Math.floor(rnd() * arr.length)];
  let s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
  s.coins = 100000;
  s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 365 * 24 * 3600e3 };
  const expected = Object.fromEntries(D.DECOR.map(d => [d.id, L.ownedCount(s, d.id)]));
  const frase = D.GIFT_PHRASES[0].id;
  let now = T0, giftSeq = 0;
  const checkInvariant = paso => {
    for (const d of D.DECOR)
      assert.equal(L.ownedCount(s, d.id), expected[d.id],
        'paso ' + paso + ': total de ' + d.id);
    assert.ok(s.home.placed.length <= L.MAX_PLACED, 'tope de colocadas');
    assert.equal(new Set(s.home.placed.map(o => o.uid)).size, s.home.placed.length,
      'uids únicos');
    assert.deepEqual(s.home.placed.map(o => o.z).sort((a, b) => a - b),
      s.home.placed.map((_, i) => i + 1), 'z sin huecos');
    for (const o of s.home.placed) {
      const slot = L.decorItem(o.decorId).slot;
      assert.deepEqual({ x: o.x, y: o.y }, L.clampPlaced(o.x, o.y, o.size, slot),
        'dentro de la habitación: ' + o.decorId);
    }
    for (const slot of L.BACKGROUND_SLOTS)
      assert.ok(L.inventoryCount(s, s.home.slots[slot]) >= 1,
        'el fondo puesto se posee: ' + slot);
    for (const qty of Object.values(s.home.inventory))
      assert.ok(Number.isInteger(qty) && qty > 0, 'cantidades sanas');
    assert.ok(s.coins >= 0, 'monedas nunca en negativo');
  };
  for (let paso = 0; paso < 500; paso++) {
    const op = Math.floor(rnd() * 12);
    if (op === 0) { // comprar
      const d = pick(D.DECOR.filter(x => x.price > 0));
      if (L.buy(s, 'decor', d.id, now).ok) expected[d.id]++;
    } else if (op === 1) { // poner
      const ids = Object.keys(s.home.inventory)
        .filter(id => L.FREE_SLOTS.includes(L.decorItem(id).slot));
      if (ids.length) L.placeDecor(s, pick(ids), now);
    } else if (op === 2 && s.home.placed.length) { // retirar
      L.removePlaced(s, pick(s.home.placed).uid, now);
    } else if (op === 3 && s.home.placed.length) { // mover/espejo/tamaño/z
      const o = pick(s.home.placed);
      L.movePlaced(s, o.uid, rnd() * 160 - 30, rnd() * 160 - 30, now);
      if (rnd() < 0.5) L.flipPlaced(s, o.uid);
      L.resizePlaced(s, o.uid, pick(['pequeno', 'mediano', 'grande']));
      if (rnd() < 0.5) L.bringToFront(s, o.uid); else L.sendToBack(s, o.uid);
    } else if (op === 4) { // fondo
      const d = pick(D.DECOR.filter(x => L.BACKGROUND_SLOTS.includes(x.slot)));
      L.applyDecor(s, d.slot, d.id, now);
    } else if (op === 5) { // tema: lote y colocar
      const theme = pick(D.THEMES);
      const missing = L.themeMissing(s, theme.id);
      if (L.buyTheme(s, theme.id, now).ok)
        for (const id of missing) expected[id]++;
      L.placeTheme(s, theme.id, now, { confirmReplace: true });
    } else if (op === 6) { // ambientes
      const idx = Math.floor(rnd() * 3);
      if (rnd() < 0.5) L.saveAmbient(s, idx, now); else L.loadAmbient(s, idx, now);
    } else if (op === 7) { // vender desde el inventario
      const ids = Object.keys(s.home.inventory)
        .filter(id => L.decorItem(id).price > 0);
      if (ids.length) {
        const id = pick(ids);
        if (L.sell(s, 'decor', id, now).ok) expected[id]--;
      }
    } else if (op === 8) { // regalar desde el inventario (día nuevo)
      now += 24 * 3600e3;
      const ids = Object.keys(s.home.inventory)
        .filter(id => L.decorItem(id).price > 0);
      if (ids.length) {
        const id = pick(ids);
        const r = L.sendRealGift(s, { targetId: 'amigo-' + paso, kind: 'decor',
          itemId: id, phraseId: frase }, now);
        if (r.ok) expected[id]--;
      }
    } else if (op === 9) { // comprar para regalar: el total no cambia
      now += 24 * 3600e3;
      const d = pick(D.DECOR.filter(x => x.price > 0));
      L.sendRealGift(s, { targetId: 'amigo-' + paso, kind: 'decor',
        itemId: d.id, phraseId: frase, buy: true }, now);
    } else if (op === 10) { // recibir y aceptar
      const d = pick(D.DECOR);
      const id = 'estres-' + (++giftSeq);
      L.receiveRealGift(s, { id, fromName: 'Luna', kind: 'decor',
        itemId: d.id, phraseId: frase }, now);
      if (L.acceptGift(s, id, now).ok) expected[d.id]++;
    } else { // recargar: normalizar no pierde ni duplica
      s = L.normalize(JSON.parse(JSON.stringify(s)), now);
      s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: now + 365 * 24 * 3600e3 };
    }
    checkInvariant(paso);
  }
});

check('tutorial de la habitación: regalo único, migración y no reaparece', () => {
  const s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
  assert.deepEqual(s.tutorials, { inicio: false, jugar: false, tienda: false,
    huerto: false, casa: false, ficha: false, visitas: false, casaGift: false });
  // Sin objeto libre en el inventario: una pieza sencilla de práctica.
  const first = L.startCasaTutorial(s);
  assert.equal(first.gifted, true);
  assert.equal(L.inventoryCount(s, L.TUTORIAL_GIFT_ID), 1);
  // Repetir la guía no duplica, ni siquiera tras ponerla y guardarla.
  assert.equal(L.startCasaTutorial(s).gifted, false);
  assert.equal(L.inventoryCount(s, L.TUTORIAL_GIFT_ID), 1);
  const placed = L.placeDecor(s, L.TUTORIAL_GIFT_ID, T0);
  assert.equal(placed.ok, true);
  assert.equal(L.startCasaTutorial(s).gifted, false);
  assert.equal(L.ownedCount(s, L.TUTORIAL_GIFT_ID), 1, 'sin farmeo al repetir');
  // Terminar o saltar marca la guía como vista y se conserva al recargar.
  L.finishTutorial(s, 'casa');
  const reloaded = L.normalize(JSON.parse(JSON.stringify(s)), T0);
  assert.deepEqual(reloaded.tutorials, { inicio: false, jugar: false, tienda: false,
    huerto: false, casa: true, ficha: false, visitas: false, casaGift: true });
  // Si ya hay un objeto libre en el inventario no hay regalo, pero la
  // marca queda puesta para que no aparezca después por sorpresa.
  const rich = L.createState('Rica', 'sol', T0); hatchFully(rich, T0);
  rich.home.inventory['luz-guirnalda'] = 1;
  assert.equal(L.startCasaTutorial(rich).gifted, false);
  assert.equal(rich.tutorials.casaGift, true);
  delete rich.home.inventory['luz-guirnalda'];
  assert.equal(L.startCasaTutorial(rich).gifted, false);
  assert.equal(L.inventoryCount(rich, L.TUTORIAL_GIFT_ID), 0);
  // Partida anterior sin campo: se le ofrece la guía y nada se pierde.
  const old = L.normalize({ schema: 1, pet: { name: 'Viejo', color: 'sol', hatched: true },
    coins: 77 }, T0);
  assert.deepEqual(old.tutorials, { inicio: false, jugar: false, tienda: false,
    huerto: false, casa: false, ficha: false, visitas: false, casaGift: false });
  assert.equal(old.coins, 77);
  // Valores raros se sanean a booleanos.
  const weird = L.normalize({ schema: 1, pet: { name: 'Raro', color: 'sol', hatched: true },
    tutorials: { casa: 'sí', casaGift: 1 } }, T0);
  assert.deepEqual(weird.tutorials, { inicio: false, jugar: false, tienda: false,
    huerto: false, casa: true, ficha: false, visitas: false, casaGift: true });
});


check('habitaciones: comprar, precio, sin monedas, máximo y renombrar', () => {
  const s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
  s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  assert.equal(s.home.rooms.length, 1);
  assert.equal(L.activeRoom(s).name, 'Salón');
  assert.equal(L.roomPrice(s), 200, 'la segunda cuesta 200');
  // Sin monedas: dice cuánto falta y no toca nada.
  s.coins = 150;
  const pobre = L.buyRoom(s, 'Dormitorio', T0);
  assert.equal(pobre.ok, false); assert.equal(pobre.code, 'coins');
  assert.equal(pobre.price, 200); assert.equal(pobre.missing, 50);
  assert.ok(pobre.msgs[0].includes('te faltan 50'), pobre.msgs[0]);
  assert.equal(s.coins, 150); assert.equal(s.home.rooms.length, 1);
  // Nombre inválido: enlaces y longitud.
  s.coins = 5000;
  assert.equal(L.buyRoom(s, 'visita www.ejemplo.com', T0).code, 'name');
  assert.equal(L.buyRoom(s, 'x'.repeat(25), T0).code, 'name');
  assert.equal(s.home.rooms.length, 1, 'sin cobrar si el nombre no vale');
  assert.equal(s.coins, 5000);
  // Comprar con nombre de la lista: queda activa, fondo inicial, vacía.
  const segunda = L.buyRoom(s, 'Dormitorio', T0);
  assert.equal(segunda.ok, true); assert.equal(segunda.price, 200);
  assert.equal(s.coins, 4800);
  assert.equal(s.home.rooms.length, 2);
  assert.equal(s.home.activeRoomId, segunda.room.id, 'la nueva queda activa');
  assert.deepEqual(segunda.room.slots,
    { pared: 'pared-crema', suelo: 'suelo-madera', ventana: 'ventana-sol' });
  assert.deepEqual(segunda.room.placed, [], 'nace vacía: se decora del inventario');
  assert.deepEqual(segunda.room.ambients, [null, null, null]);
  assert.equal(L.roomPrice(s), 450, 'la tercera cuesta 450');
  // Inventario compartido: poner en la segunda no toca la primera.
  L.buy(s, 'decor', 'planta-flores', T0);
  assert.equal(L.placeDecor(s, 'planta-flores', T0).ok, true);
  assert.equal(L.roomPlacedCount(s, segunda.room.id, 'planta-flores'), 1);
  assert.equal(L.roomPlacedCount(s, 'habitacion-1', 'planta-flores'), 0);
  assert.equal(L.placedCount(s, 'planta-flores'), 1, 'colocadas en todas');
  assert.equal(L.setActiveRoom(s, 'habitacion-1').ok, true);
  assert.equal(s.home.placed.length, 5, 'el espejo sigue a la activa');
  assert.equal(L.setActiveRoom(s, 'no-existe').ok, false);
  assert.equal(L.activeRoom(s).id, 'habitacion-1', 'error no cambia la activa');
  // Renombrar con validación.
  assert.equal(L.renameRoom(s, segunda.room.id, 'Rincón de lectura').ok, true);
  assert.equal(L.roomById(s, segunda.room.id).name, 'Rincón de lectura');
  assert.equal(L.renameRoom(s, segunda.room.id, 'algo.com').ok, false);
  assert.equal(L.renameRoom(s, segunda.room.id, 'x').ok, false, 'demasiado corto');
  assert.equal(L.renameRoom(s, 'no-existe', 'Terraza').ok, false);
  assert.equal(L.roomById(s, segunda.room.id).name, 'Rincón de lectura',
    'renombrar mal no cambia el nombre');
  // Sin nombre: el primero libre de la lista.
  const tercera = L.buyRoom(s, null, T0);
  assert.equal(tercera.ok, true); assert.equal(tercera.price, 450);
  assert.equal(tercera.room.name, 'Dormitorio', 'libre tras renombrar la segunda');
  const cuarta = L.buyRoom(s, 'Terraza', T0);
  assert.equal(cuarta.ok, true); assert.equal(cuarta.price, 800);
  assert.equal(s.home.rooms.length, 4);
  assert.equal(L.roomPrice(s), null, 'sin precio: máximo alcanzado');
  const coins = s.coins;
  const quinta = L.buyRoom(s, 'Desván', T0);
  assert.equal(quinta.ok, false); assert.equal(quinta.code, 'max');
  assert.ok(quinta.msgs[0].includes('máximo'));
  assert.equal(s.coins, coins); assert.equal(s.home.rooms.length, 4);
  assert.equal(new Set(s.home.rooms.map(r => r.id)).size, 4, 'ids únicos');
  // Recargar conserva habitaciones, nombres y activa.
  const reloaded = L.normalize(JSON.parse(JSON.stringify(s)), T0);
  assert.deepEqual(reloaded.home.rooms.map(r => r.name),
    ['Salón', 'Rincón de lectura', 'Dormitorio', 'Terraza']);
  assert.equal(reloaded.home.activeRoomId, cuarta.room.id);
  assert.equal(L.ownedCount(reloaded, 'planta-flores'), 1);
});

check('migración a habitaciones: la única pasa a primera sin perder nada', () => {
  const old = L.normalize({ schema: 1, coins: 321,
    pet: { name: 'Viejo', color: 'sol', hatched: true },
    home: { slots: { pared: 'pared-menta', suelo: 'suelo-madera', ventana: 'ventana-sol' },
      inventory: { 'pared-crema': 1, 'pared-menta': 1, 'suelo-madera': 1,
        'ventana-sol': 1, 'planta-flores': 2 },
      placed: [{ uid: 'obj-7', decorId: 'mueble-sillon', x: 80, y: 76, z: 1, flip: true, size: 'grande' },
        { uid: 'obj-8', decorId: 'alfombra-lana', x: 50, y: 83, z: 2, flip: false, size: 'grande' }],
      ambients: [{ name: 'Ambiente 1',
        slots: { pared: 'pared-crema', suelo: 'suelo-madera', ventana: 'ventana-sol' },
        placed: [{ uid: 'obj-1', decorId: 'cuadro-sol', x: 84, y: 24, z: 1, flip: false, size: 'mediano' }] },
        null, null],
      activeAmbient: 0, nextUid: 9 } }, T0);
  assert.equal(old.coins, 321);
  assert.equal(old.home.rooms.length, 1);
  assert.equal(old.home.rooms[0].id, 'habitacion-1');
  assert.equal(old.home.rooms[0].name, 'Salón');
  assert.equal(old.home.rooms[0].slots.pared, 'pared-menta', 'fondo conservado');
  assert.deepEqual(old.home.rooms[0].placed.map(o => o.decorId),
    ['mueble-sillon', 'alfombra-lana'], 'colocadas conservadas');
  assert.equal(old.home.rooms[0].placed[0].flip, true);
  assert.equal(L.inventoryCount(old, 'planta-flores'), 2, 'inventario conservado');
  assert.equal(old.home.rooms[0].ambients[0].placed[0].decorId, 'cuadro-sol',
    'ambiente conservado en su habitación');
  assert.equal(old.home.rooms[0].activeAmbient, 0);
  assert.ok(old.home.nextUid > 8, 'nextUid por encima de los existentes');
  // Idempotente: normalizar otra vez no cambia totales.
  const totals = Object.fromEntries(D.DECOR.map(d => [d.id, L.ownedCount(old, d.id)]));
  const again = L.normalize(JSON.parse(JSON.stringify(old)), T0);
  for (const d of D.DECOR)
    assert.equal(L.ownedCount(again, d.id), totals[d.id], 'sin duplicar: ' + d.id);
  assert.equal(again.home.rooms.length, 1);
  // Más de 4 habitaciones guardadas: los objetos de las de más van al
  // inventario, no se pierden; nombres sucios y activa inválida se sanean.
  const room = (id, name, decorId) => ({ id, name,
    slots: { pared: 'pared-crema', suelo: 'suelo-madera', ventana: 'ventana-sol' },
    placed: [{ uid: 'obj-' + id, decorId, x: 50, y: 60, z: 1, flip: false, size: 'mediano' }],
    ambients: [null, null, null], activeAmbient: null });
  const many = L.normalize({ schema: 1, pet: { name: 'Grande', color: 'sol', hatched: true },
    home: { inventory: { 'pared-crema': 1, 'suelo-madera': 1, 'ventana-sol': 1 },
      rooms: [room('habitacion-1', 'Salón', 'planta-brote'),
        room('habitacion-2', 'www.ejemplo.com', 'planta-helecho'),
        room('habitacion-3', 'Terraza', 'planta-flores'),
        room('habitacion-4', 'Estudio', 'planta-olivo'),
        room('habitacion-5', 'Desván', 'cuadro-cometa')],
      activeRoomId: 'no-existe', lampMigrated: true } }, T0);
  assert.equal(many.home.rooms.length, 4, 'máximo 4 habitaciones');
  assert.equal(L.inventoryCount(many, 'cuadro-cometa'), 1,
    'lo puesto en la quinta vuelve al inventario');
  assert.equal(many.home.rooms[1].name, 'Dormitorio', 'nombre con enlace saneado');
  assert.equal(many.home.activeRoomId, 'habitacion-1', 'activa inválida a la primera');
});

check('ambientes y temas por habitación sin quitar objetos a otra', () => {
  const s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
  s.coins = 5000; s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  const segunda = L.buyRoom(s, 'Dormitorio', T0).room;
  // Ambiente guardado en la segunda no existe en la primera.
  L.buy(s, 'decor', 'planta-flores', T0);
  L.placeDecor(s, 'planta-flores', T0);
  assert.equal(L.saveAmbient(s, 0, T0).ok, true);
  L.setActiveRoom(s, 'habitacion-1');
  assert.equal(L.loadAmbient(s, 0, T0).ok, false,
    'el ambiente es de su habitación, no global');
  // Cargar el ambiente en su habitación con la pieza puesta en la otra:
  // avisa de que falta y no se la quita a la otra habitación.
  L.setActiveRoom(s, segunda.id);
  const puesta = s.home.placed.find(o => o.decorId === 'planta-flores');
  L.removePlaced(s, puesta.uid, T0);
  L.setActiveRoom(s, 'habitacion-1');
  L.placeDecor(s, 'planta-flores', T0); // ahora está en el Salón
  L.setActiveRoom(s, segunda.id);
  const loaded = L.loadAmbient(s, 0, T0);
  assert.equal(loaded.ok, true);
  assert.deepEqual(loaded.missing, ['planta-flores']);
  assert.equal(L.roomPlacedCount(s, 'habitacion-1', 'planta-flores'), 1,
    'la otra habitación conserva su objeto');
  assert.equal(L.ownedCount(s, 'planta-flores'), 1, 'sin duplicar ni perder');
  // Tema: una pieza puesta en otra habitación cuenta como faltante
  // para esta, y el lote compra otra copia sin tocar la otra.
  L.setActiveRoom(s, 'habitacion-1');
  assert.ok(!L.themeMissing(s, 'rincon-sereno').includes('cuadro-hoja'),
    'puesta en la activa: no falta');
  L.setActiveRoom(s, segunda.id);
  assert.ok(L.themeMissing(s, 'rincon-sereno').includes('cuadro-hoja'),
    'puesta en otra habitación: falta para esta');
});

check('tutoriales por pestaña: terminar, migración y casaGift intacto', () => {
  const s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
  assert.deepEqual(L.TUTORIAL_IDS,
    ['inicio', 'jugar', 'tienda', 'huerto', 'casa', 'ficha', 'visitas']);
  for (const id of L.TUTORIAL_IDS) {
    assert.equal(s.tutorials[id], false, id + ' sin ver al empezar');
    assert.equal(L.finishTutorial(s, id).ok, true);
    assert.equal(s.tutorials[id], true, id + ' marcada como vista');
  }
  assert.equal(s.tutorials.casaGift, false, 'terminar guías no toca casaGift');
  assert.equal(L.finishTutorial(s, 'inventada').ok, false);
  const reloaded = L.normalize(JSON.parse(JSON.stringify(s)), T0);
  for (const id of L.TUTORIAL_IDS) assert.equal(reloaded.tutorials[id], true);
  // Partida anterior solo con casa/casaGift: lo visto se conserva y el
  // resto de pestañas se ofrece por primera vez.
  const old = L.normalize({ schema: 1, pet: { name: 'Viejo', color: 'sol', hatched: true },
    tutorials: { casa: true, casaGift: true } }, T0);
  assert.equal(old.tutorials.casa, true);
  assert.equal(old.tutorials.casaGift, true);
  for (const id of ['inicio', 'jugar', 'tienda', 'huerto', 'ficha', 'visitas'])
    assert.equal(old.tutorials[id], false, id + ' por ofrecer');
  assert.equal(L.startCasaTutorial(old).gifted, false,
    'casaGift conservado: sin regalo duplicado');
});

check('alfombra y lámpara por defecto, y migración de la velita', () => {
  const s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
  const placedIds = s.home.placed.map(o => o.decorId);
  assert.ok(placedIds.includes('alfombra-olas'),
    'la alfombra inicial es la de olas, visible sobre el suelo claro');
  assert.ok(placedIds.includes('lampara-pie'), 'la luz inicial es la lámpara de pie');
  assert.ok(!placedIds.includes('luz-velita') && !placedIds.includes('alfombra-lana'));
  const lampara = s.home.placed.find(o => o.decorId === 'lampara-pie');
  assert.ok(lampara.y > 50, 'la lámpara de pie va en el suelo, no colgando');
  // La velita se compra como una luz más y va al inventario.
  s.coins = 500; s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  assert.equal(L.buy(s, 'decor', 'luz-velita', T0).ok, true);
  assert.equal(L.inventoryCount(s, 'luz-velita'), 1);
  // Velita puesta en partida anterior: pasa a lámpara en el mismo sitio.
  const puesta = L.normalize({ schema: 1, pet: { name: 'Viejo', color: 'sol', hatched: true },
    home: { slots: { pared: 'pared-crema', suelo: 'suelo-madera', ventana: 'ventana-sol' },
      inventory: { 'pared-crema': 1, 'suelo-madera': 1, 'ventana-sol': 1 },
      placed: [{ uid: 'obj-3', decorId: 'luz-velita', x: 88, y: 50, z: 1, flip: false, size: 'pequeno' },
        { uid: 'obj-1', decorId: 'alfombra-lana', x: 50, y: 83, z: 2, flip: false, size: 'grande' }],
      ambients: [null, null, null], activeAmbient: null } }, T0);
  const convertida = puesta.home.placed.find(o => o.uid === 'obj-3');
  assert.equal(convertida.decorId, 'lampara-pie', 'velita inicial convertida');
  assert.equal(convertida.x, 88); assert.equal(convertida.y, 50);
  assert.equal(L.ownedCount(puesta, 'luz-velita'), 0);
  assert.equal(L.ownedCount(puesta, 'lampara-pie'), 1, 'una sola lámpara');
  assert.equal(L.ownedCount(puesta, 'alfombra-lana'), 1, 'su alfombra se queda');
  assert.equal(L.inventoryCount(puesta, 'alfombra-olas'), 1,
    'recibe la alfombra inicial nueva en el inventario');
  // Velita guardada en el inventario: se intercambia por la lámpara.
  const guardada = L.normalize({ schema: 1, pet: { name: 'Viejo', color: 'sol', hatched: true },
    home: { slots: { pared: 'pared-crema', suelo: 'suelo-madera', ventana: 'ventana-sol' },
      inventory: { 'pared-crema': 1, 'suelo-madera': 1, 'ventana-sol': 1, 'luz-velita': 1 },
      placed: [], ambients: [null, null, null], activeAmbient: null } }, T0);
  assert.equal(L.inventoryCount(guardada, 'luz-velita'), 0);
  assert.equal(L.inventoryCount(guardada, 'lampara-pie'), 1);
  // Más de una velita: solo se convierte la inicial, las de más se quedan.
  const varias = L.normalize({ schema: 1, pet: { name: 'Viejo', color: 'sol', hatched: true },
    home: { slots: { pared: 'pared-crema', suelo: 'suelo-madera', ventana: 'ventana-sol' },
      inventory: { 'pared-crema': 1, 'suelo-madera': 1, 'ventana-sol': 1, 'luz-velita': 2 },
      placed: [], ambients: [null, null, null], activeAmbient: null } }, T0);
  assert.equal(L.inventoryCount(varias, 'luz-velita'), 1, 'la extra se queda');
  assert.equal(L.inventoryCount(varias, 'lampara-pie'), 1);
  // Tras la migración, una velita comprada ya no se toca al recargar.
  varias.coins = 500;
  varias.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  assert.equal(L.buy(varias, 'decor', 'luz-velita', T0).ok, true);
  const recargada = L.normalize(JSON.parse(JSON.stringify(varias)), T0);
  assert.equal(L.inventoryCount(recargada, 'luz-velita'), 2, 'comprada intacta');
  assert.equal(L.inventoryCount(recargada, 'lampara-pie'), 1);
  // Vender la lámpara inicial no la hace reaparecer (sin farmeo) y se
  // puede comprar otra como pieza normal.
  const lamp = s.home.placed.find(o => o.decorId === 'lampara-pie');
  L.removePlaced(s, lamp.uid, T0);
  assert.equal(L.sell(s, 'decor', 'lampara-pie', T0).ok, true);
  assert.equal(L.ownedCount(s, 'lampara-pie'), 0);
  const sinLampara = L.normalize(JSON.parse(JSON.stringify(s)), T0);
  assert.equal(L.ownedCount(sinLampara, 'lampara-pie'), 0,
    'la inicial vendida no reaparece al recargar');
  assert.equal(L.buy(sinLampara, 'decor', 'lampara-pie', T0).ok, true,
    'comprar otra lámpara de pie es normal');
  assert.equal(L.inventoryCount(sinLampara, 'lampara-pie'), 1);
});

check('invariante entre habitaciones: estrés sin duplicar ni perder', () => {
  let seed = 987654321;
  const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return seed / 0x7fffffff; };
  const pick = arr => arr[Math.floor(rnd() * arr.length)];
  let s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
  s.coins = 100000;
  s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 365 * 24 * 3600e3 };
  const expected = Object.fromEntries(D.DECOR.map(d => [d.id, L.ownedCount(s, d.id)]));
  const frase = D.GIFT_PHRASES[0].id;
  let now = T0, giftSeq = 0;
  const checkInvariant = paso => {
    for (const d of D.DECOR)
      assert.equal(L.ownedCount(s, d.id), expected[d.id],
        'paso ' + paso + ': total de ' + d.id);
    assert.ok(s.home.rooms.length >= 1 && s.home.rooms.length <= L.MAX_ROOMS);
    assert.ok(L.activeRoom(s), 'siempre hay habitación activa');
    const uids = s.home.rooms.flatMap(r => r.placed.map(o => o.uid));
    assert.equal(new Set(uids).size, uids.length, 'uids únicos entre habitaciones');
    for (const room of s.home.rooms) {
      assert.ok(room.placed.length <= L.MAX_PLACED, 'tope por habitación');
      assert.deepEqual(room.placed.map(o => o.z).sort((a, b) => a - b),
        room.placed.map((_, i) => i + 1), 'z sin huecos en ' + room.name);
      for (const o of room.placed) {
        const slot = L.decorItem(o.decorId).slot;
        assert.deepEqual({ x: o.x, y: o.y }, L.clampPlaced(o.x, o.y, o.size, slot),
          'dentro de la habitación: ' + o.decorId);
      }
      for (const slot of L.BACKGROUND_SLOTS)
        assert.ok(L.inventoryCount(s, room.slots[slot]) >= 1,
          'el fondo puesto se posee: ' + room.name + '/' + slot);
      assert.equal(room.ambients.length, 3, 'ambientes por habitación');
    }
    for (const qty of Object.values(s.home.inventory))
      assert.ok(Number.isInteger(qty) && qty > 0, 'cantidades sanas');
    assert.ok(s.coins >= 0, 'monedas nunca en negativo');
  };
  for (let paso = 0; paso < 500; paso++) {
    const op = Math.floor(rnd() * 14);
    if (op === 0) { // comprar habitación (hasta el máximo)
      L.buyRoom(s, pick(D.ROOM_NAMES), now);
    } else if (op === 1) { // cambiar de habitación
      L.setActiveRoom(s, pick(s.home.rooms).id);
    } else if (op === 2) { // renombrar
      L.renameRoom(s, pick(s.home.rooms).id, pick(D.ROOM_NAMES));
    } else if (op === 3) { // comprar decoración
      const d = pick(D.DECOR.filter(x => x.price > 0));
      if (L.buy(s, 'decor', d.id, now).ok) expected[d.id]++;
    } else if (op === 4) { // poner en la activa
      const ids = Object.keys(s.home.inventory)
        .filter(id => L.FREE_SLOTS.includes(L.decorItem(id).slot));
      if (ids.length) L.placeDecor(s, pick(ids), now);
    } else if (op === 5 && s.home.placed.length) { // retirar de la activa
      L.removePlaced(s, pick(s.home.placed).uid, now);
    } else if (op === 6 && s.home.placed.length) { // mover/espejo/tamaño/z
      const o = pick(s.home.placed);
      L.movePlaced(s, o.uid, rnd() * 160 - 30, rnd() * 160 - 30, now);
      if (rnd() < 0.5) L.flipPlaced(s, o.uid);
      L.resizePlaced(s, o.uid, pick(['pequeno', 'mediano', 'grande']));
      if (rnd() < 0.5) L.bringToFront(s, o.uid); else L.sendToBack(s, o.uid);
    } else if (op === 7) { // fondo de la activa
      const d = pick(D.DECOR.filter(x => L.BACKGROUND_SLOTS.includes(x.slot)));
      L.applyDecor(s, d.slot, d.id, now);
    } else if (op === 8) { // tema en la activa
      const theme = pick(D.THEMES);
      const missing = L.themeMissing(s, theme.id);
      if (L.buyTheme(s, theme.id, now).ok)
        for (const id of missing) expected[id]++;
      L.placeTheme(s, theme.id, now, { confirmReplace: true });
    } else if (op === 9) { // ambientes de la activa
      const idx = Math.floor(rnd() * 3);
      if (rnd() < 0.5) L.saveAmbient(s, idx, now); else L.loadAmbient(s, idx, now);
    } else if (op === 10) { // vender desde el inventario
      const ids = Object.keys(s.home.inventory)
        .filter(id => L.decorItem(id).price > 0);
      if (ids.length) {
        const id = pick(ids);
        if (L.sell(s, 'decor', id, now).ok) expected[id]--;
      }
    } else if (op === 11) { // regalar desde el inventario (día nuevo)
      now += 24 * 3600e3;
      const ids = Object.keys(s.home.inventory)
        .filter(id => L.decorItem(id).price > 0);
      if (ids.length) {
        const id = pick(ids);
        const r = L.sendRealGift(s, { targetId: 'amigo-' + paso, kind: 'decor',
          itemId: id, phraseId: frase }, now);
        if (r.ok) expected[id]--;
      }
    } else if (op === 12) { // recibir y aceptar
      const d = pick(D.DECOR);
      const id = 'estres-hab-' + (++giftSeq);
      L.receiveRealGift(s, { id, fromName: 'Luna', kind: 'decor',
        itemId: d.id, phraseId: frase }, now);
      if (L.acceptGift(s, id, now).ok) expected[d.id]++;
    } else { // recargar: normalizar no pierde ni duplica
      s = L.normalize(JSON.parse(JSON.stringify(s)), now);
      s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: now + 365 * 24 * 3600e3 };
    }
    checkInvariant(paso);
  }
  assert.equal(s.home.rooms.length, L.MAX_ROOMS,
    'el estrés llega a comprar las 4 habitaciones');
});

console.log('\n' + passed + ' pruebas superadas.');

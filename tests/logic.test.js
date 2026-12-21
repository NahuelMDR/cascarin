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
  assert.ok(D.DECOR.length >= 24 && D.DECOR.length <= 32);
  for (const slot of D.HOME_SLOTS) {
    const items = D.DECOR.filter(d => d.slot === slot.id);
    assert.ok(items.length >= 3 && items.length <= 4, slot.id);
    assert.equal(items.filter(d => d.price === 0).length, 1, 'una inicial gratuita en ' + slot.id);
    for (const d of items) {
      assert.ok(d.sell < d.price || (d.price === 0 && d.sell === 0), 'vender nunca da beneficio: ' + d.id);
      if (['pared', 'suelo', 'ventana'].includes(slot.id)) assert.ok(d.look.a && d.look.b, d.id);
      else assert.deepEqual(d.look, {});
    }
  }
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
  assert.ok(D.BANNED_WORDS.length >= 25 && D.BANNED_WORDS.length <= 40);
  for (const n of D.DEMO_NEIGHBORS) {
    assert.ok(L.isValidFriendCode(n.friendCode), n.id);
    for (const slot of D.HOME_SLOTS) {
      const item = L.decorItem(n.home.slots[slot.id]);
      assert.ok(item && item.slot === slot.id, n.id + '/' + slot.id);
    }
    assert.ok(D.SHELL_COLORS.some(c => c.id === n.shell.color));
    assert.ok(D.SHELL_PATTERNS.some(p => p.id === n.shell.pattern));
    assert.ok(D.SHELL_STICKERS.some(p => p.id === n.shell.sticker));
    assert.equal(n.shell.visible, true);
    assert.ok(typeof n.favoriteSnack === 'string' && n.favoriteSnack.length > 0);
    assert.equal(typeof n.plantThirsty, 'boolean');
  }
});
check('decoración: comprar, aplicar, no repetir y vender puesta', () => {
  const s = L.createState('Pipo', 'menta', T0); hatchFully(s, T0);
  s.coins = 500; s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  s.missions.list = [{ id: 'decora', tag: 'decor', name: 'Compra o cambia una decoración', target: 1, reward: 16, progress: 0, claimed: false }];
  const item = L.decorItem('pared-menta');
  assert.equal(L.priceOf(s, 'decor', item.id), item.price);
  assert.equal(L.applyDecor(s, 'pared', item.id, T0).ok, false, 'sin tenerla no se aplica');
  const before = s.coins;
  assert.equal(L.buy(s, 'decor', item.id, T0).ok, true);
  assert.equal(s.coins, before - item.price + 20, 'precio menos logro «Mi rincón» (+20)');
  assert.ok(s.achievements.includes('primera-decoracion'));
  assert.equal(s.counters.decorBuys, 1);
  assert.equal(s.missions.list[0].progress, 1, 'comprar avanza la misión de decoración');
  assert.equal(L.buy(s, 'decor', item.id, T0).ok, false, 'no se compra dos veces');
  assert.equal(L.applyDecor(s, 'suelo', item.id, T0).ok, false, 'hueco equivocado');
  assert.equal(L.applyDecor(s, 'pared', item.id, T0).ok, true);
  assert.equal(s.home.slots.pared, item.id);
  assert.equal(L.saveAmbient(s, 0, T0).ok, true);
  const coinsBeforeSell = s.coins;
  const sold = L.sell(s, 'decor', item.id, T0);
  assert.equal(sold.ok, true); assert.equal(sold.value, item.sell);
  assert.ok(item.sell < item.price, 'vender nunca da beneficio');
  assert.equal(s.coins, coinsBeforeSell + item.sell);
  assert.equal(s.home.slots.pared, 'pared-crema', 'puesta al vender: vuelve la inicial');
  assert.equal(s.home.ambients[0].slots.pared, 'pared-crema', 'también en el ambiente guardado');
  assert.ok(!s.home.owned.includes(item.id));
  assert.equal(L.sell(s, 'decor', 'pared-crema', T0).ok, false, 'la inicial no se vende');
  // Diario de decoración: máximo una entrada al día aunque se cambie más.
  assert.equal(L.buy(s, 'decor', 'luz-guirnalda', T0).ok, true);
  assert.equal(L.applyDecor(s, 'luz', 'luz-guirnalda', T0).ok, true);
  assert.equal(s.diary.filter(d => d.kind === 'decor').length, 1);
});
check('tema: lote con descuento, una sola compra y sin monedas no cobra', () => {
  const s = L.createState('Pipo', 'cielo', T0); hatchFully(s, T0);
  s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  s.achievements.push('primera-decoracion'); // aislar el precio del lote
  const missing = L.themeMissing(s, 'rincon-sereno');
  const sum = missing.reduce((acc, id) => acc + L.decorItem(id).price, 0);
  assert.equal(L.themePrice(s, 'rincon-sereno'), Math.round(sum * 0.8), '20% de descuento');
  s.coins = 10;
  const ownedBefore = s.home.owned.slice(), slotsBefore = { ...s.home.slots };
  assert.equal(L.applyTheme(s, 'rincon-sereno', T0).ok, false);
  assert.equal(s.coins, 10, 'sin monedas no cobra nada');
  assert.deepEqual(s.home.owned, ownedBefore);
  assert.deepEqual(s.home.slots, slotsBefore);
  s.coins = 1000;
  const price = L.themePrice(s, 'rincon-sereno');
  assert.equal(L.applyTheme(s, 'rincon-sereno', T0).ok, true);
  assert.equal(s.coins, 1000 - price);
  const theme = D.THEMES.find(t => t.id === 'rincon-sereno');
  assert.deepEqual(s.home.slots, theme.slots);
  assert.equal(L.themeMissing(s, 'rincon-sereno').length, 0);
  assert.equal(L.themePrice(s, 'rincon-sereno'), 0);
  const coins = s.coins;
  assert.equal(L.applyTheme(s, 'rincon-sereno', T0).ok, true);
  assert.equal(s.coins, coins, 'reaplicar el tema no vuelve a cobrar');
  assert.equal(L.applyTheme(s, 'no-existe', T0).ok, false);
});
check('ambientes: guardar, cambiar y cargar', () => {
  const s = L.createState('Pipo', 'rosa', T0); hatchFully(s, T0);
  s.coins = 500; s.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: T0 + 3600e3 };
  assert.equal(L.loadAmbient(s, 1, T0).ok, false, 'cargar un ambiente vacío falla amable');
  assert.equal(L.buy(s, 'decor', 'alfombra-olas', T0).ok, true);
  assert.equal(L.applyDecor(s, 'alfombra', 'alfombra-olas', T0).ok, true);
  assert.equal(L.saveAmbient(s, 2, T0).ok, true);
  assert.equal(s.home.activeAmbient, 2);
  assert.equal(L.applyDecor(s, 'alfombra', 'alfombra-lana', T0).ok, true);
  assert.equal(s.home.activeAmbient, null, 'cambio manual: ya no es el ambiente guardado');
  const loaded = L.loadAmbient(s, 2, T0);
  assert.equal(loaded.ok, true); assert.equal(loaded.changed, true);
  assert.equal(s.home.slots.alfombra, 'alfombra-olas', 'cargar recupera lo guardado');
  assert.equal(s.home.activeAmbient, 2);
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
check('migración B1: partida antigua e ids inválidos', () => {
  const old = L.normalize({ schema: 1, coins: 777, pet: { name: 'Viejo', color: 'sol', hatched: true } }, T0);
  assert.equal(old.coins, 777, 'conserva las monedas');
  assert.equal(old.pet.name, 'Viejo', 'conserva la mascota');
  assert.equal(old.home.slots.pared, 'pared-crema');
  assert.equal(old.home.owned.length, 8, 'las 8 piezas iniciales');
  assert.deepEqual(old.home.ambients, [null, null, null]);
  assert.equal(old.shell.color, 'menta'); assert.equal(old.shell.pattern, 'liso');
  assert.equal(old.shell.visible, true);
  assert.ok(L.isValidFriendCode(old.social.friendCode), 'gana un código de amigo');
  assert.deepEqual(old.social.guestbook, []);
  const snap = L.publicSnapshot(old);
  assert.equal(snap.friendCode, old.social.friendCode);
  assert.equal(snap.home.slots.ventana, 'ventana-sol');
  assert.equal(snap.shell.pattern, 'liso');
  const dirty = L.normalize({ schema: 1, pet: { name: 'Raro', color: 'sol', hatched: true },
    home: { slots: { pared: 'no-existe', suelo: 'pared-menta', luz: 'luz-guirnalda' },
      owned: ['no-existe', 'pared-menta'],
      ambients: [{ name: 'Ambiente 1', slots: { pared: 'fantasma' } }, null, 'basura'],
      activeAmbient: 2 },
    shell: { color: 'inventado', pattern: 'hojas', sticker: 'pegatina-luna',
      ownedPatterns: ['inventado'], ownedStickers: ['inventada'] },
    social: { friendCode: 'cas-7k2p', favorites: ['demo-luna', 'demo-luna', 42],
      guestbook: Array.from({ length: 40 }, (_, i) => ({ at: T0, nickname: 'V' + i, gesture: 'caress' })) } }, T0);
  assert.equal(dirty.home.slots.pared, 'pared-crema', 'id inválido vuelve a la inicial');
  assert.equal(dirty.home.slots.suelo, 'suelo-madera', 'pieza de otro hueco vuelve a la inicial');
  assert.equal(dirty.home.slots.luz, 'luz-guirnalda', 'lo válido se conserva');
  assert.ok(dirty.home.owned.includes('pared-menta') && dirty.home.owned.includes('luz-guirnalda'));
  assert.ok(!dirty.home.owned.includes('no-existe'));
  assert.equal(dirty.home.ambients[0].slots.pared, 'pared-crema');
  assert.equal(dirty.home.ambients[2], null);
  assert.equal(dirty.home.activeAmbient, null, 'ambiente activo vacío se sanea');
  assert.equal(dirty.shell.color, 'menta');
  assert.equal(dirty.shell.pattern, 'liso', 'patrón no tenido vuelve a liso');
  assert.equal(dirty.shell.sticker, null, 'pegatina no tenida se quita');
  assert.equal(dirty.social.friendCode, 'CAS-7K2P', 'conserva y normaliza su código');
  assert.deepEqual(dirty.social.favorites, ['demo-luna']);
  assert.equal(dirty.social.guestbook.length, 30, 'libro recortado a 30');
  assert.equal(L.normalizeFriendCode('cas7k2p'), 'CAS-7K2P');
  assert.equal(L.normalizeFriendCode(' CAS-7K2P '), 'CAS-7K2P');
  assert.equal(L.normalizeFriendCode('hola'), null);
  assert.equal(L.isValidFriendCode('CAS-7K2P'), true);
  assert.equal(L.isValidFriendCode('cas-7k2p'), false);
});
check('misiones: nunca 2 de casa/visita el mismo día', () => {
  for (let i = 0; i < 30; i++) {
    const s = L.createState('Pipo', 'menta', T0 + i * 24 * 3600e3);
    assert.equal(s.missions.list.length, 3);
    const homeOrVisit = s.missions.list.filter(m => m.tag === 'decor' || m.tag === 'visit').length;
    assert.ok(homeOrVisit <= 1, 'día ' + i + ' con ' + homeOrVisit + ' misiones de casa/visita');
  }
});
console.log('\n' + passed + ' pruebas superadas.');

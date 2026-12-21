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
console.log('\n' + passed + ' pruebas superadas.');

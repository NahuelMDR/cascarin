'use strict';
/*
 * Prueba del flujo remoto B1.1 con un Supabase falso que se comporta
 * como supabase/schema.sql: enviar_regalo descuenta del inventario o
 * cobra monedas sobre la partida GUARDADA, aceptar_regalo suma una
 * sola vez y ayudar_en_visita paga las 8 monedas al visitante solo si
 * toca recompensa. Todos suben la versión y devuelven
 * {partida, version_partida}.
 *
 * Demuestra que la app real (jsdom) sincroniza ANTES de cada RPC,
 * adopta partida/versión después y NO descuenta ni suma también en
 * local: ni doble cobro ni doble suma. Sin red y sin cuentas reales.
 *
 * Uso: node tests/remote-flow.test.js
 */
const fs = require('node:fs');
const path = require('node:path');
const L = require('../js/logic.js');
const D = require('../js/data.js');

const RAIZ = path.join(__dirname, '..');
const CLAVE_PARTIDA = 'cascarin-partida-v1';
const YO = '00000000-0000-4000-8000-000000000001';
const LUNA = '00000000-0000-4000-8000-000000000002';
const BRUNO = '00000000-0000-4000-8000-000000000003';

function cargarJsdom() {
  const candidatos = ['jsdom'];
  for (const dir of (process.env.NODE_PATH || '').split(path.delimiter)) {
    if (dir) candidatos.push(path.join(dir, 'jsdom'));
  }
  candidatos.push('/usr/lib/node_modules/jsdom', '/usr/local/lib/node_modules/jsdom',
    '/tmp/cascarin-test/node_modules/jsdom');
  try {
    for (const nombre of fs.readdirSync('/tmp')) {
      candidatos.push(path.join('/tmp', nombre, 'node_modules', 'jsdom'));
    }
  } catch (e) { /* se sigue con el resto */ }
  for (const candidato of candidatos) {
    try { return require(candidato); } catch (e) { /* siguiente */ }
  }
  return null;
}
const jsdom = cargarJsdom();
if (!jsdom) {
  console.error('✗ No se encontró jsdom. Instálalo fuera del repo y ejecútalo con NODE_PATH.');
  process.exit(2);
}
const { JSDOM, VirtualConsole } = jsdom;
const clone = v => JSON.parse(JSON.stringify(v));
const esperar = ms => new Promise(r => setTimeout(r, ms));
async function esperarA(fn, limite = 4000) {
  const fin = Date.now() + limite;
  for (;;) {
    let valor;
    try { valor = fn(); } catch (e) { valor = null; }
    if (valor) return valor;
    if (Date.now() >= fin) return null;
    await esperar(25);
  }
}
function afirmar(condicion, mensaje) { if (!condicion) throw new Error(mensaje); }

// ── Partida semilla y servidor falso ─────────────────────────────────────
const ahora = Date.now();
const semilla = L.createState('Pipo', 'menta', ahora);
for (let i = 0; i < L.HATCH_TAPS; i++) L.hatch(semilla, ahora);
semilla.coins = 200;
semilla.wish = { tag: null, text: '', expiresAt: 0, cooldownUntil: ahora + 2 * 3600e3 };
semilla.achievements.push('visitas-5');
semilla.profile = { nickname: 'Vecina', isPublic: true };
semilla.social.friendCode = 'CAS-AAAA';
semilla.home.inventory['planta-flores'] = 1;
semilla.inventory.seeds.lechuga = 3;

const servidor = {
  partida: clone(semilla),
  version: 5,
  pushes: [],
  rpcCalls: [],
  regaloAceptado: false,
  ayudados: new Set(),
  tocaRecompensa: true,
  fallarSiguienteRegalo: false
};
function perfilVecino(id, demo) {
  return {
    id, nickname: demo.nickname, friend_code: demo.friendCode,
    pet_snapshot: {
      petName: demo.petName, color: demo.color, stage: demo.stage,
      variant: demo.variant, level: demo.level, accessory: demo.accessory,
      mood: 'bien', hatched: true, home: clone(demo.home), shell: clone(demo.shell),
      favoriteSnack: demo.favoriteSnack, plantThirsty: demo.plantThirsty,
      friendCode: demo.friendCode
    },
    updated_at: new Date().toISOString()
  };
}
const perfiles = [perfilVecino(LUNA, D.DEMO_NEIGHBORS[0]),
  perfilVecino(BRUNO, D.DEMO_NEIGHBORS[1])];

class Consulta {
  constructor(tabla, op, fila) {
    this.tabla = tabla; this.op = op; this.fila = fila; this.filtros = {};
  }
  select() { return this; }
  eq(clave, valor) { this.filtros[clave] = valor; return this; }
  order() { return this; }
  limit() { return this; }
  ejecutar() {
    if (this.tabla === 'game_saves' && this.op === 'select') {
      return { data: [{ state: clone(servidor.partida), version: servidor.version,
        updated_at: new Date().toISOString() }], error: null };
    }
    if (this.tabla === 'game_saves' && this.op === 'insert') {
      return { data: null, error: { message: 'duplicate key' } };
    }
    if (this.tabla === 'game_saves' && this.op === 'update') {
      if (this.filtros.version !== servidor.version) return { data: [], error: null };
      servidor.partida = clone(this.fila.state);
      servidor.version = this.fila.version;
      servidor.pushes.push({ version: servidor.version, coins: servidor.partida.coins });
      return { data: [{ version: servidor.version }], error: null };
    }
    if (this.tabla === 'profiles' && this.op === 'upsert') {
      return { data: [{ id: YO, friend_code: this.fila.friend_code || 'CAS-AAAA' }], error: null };
    }
    if (this.tabla === 'profiles' && this.op === 'select') {
      return { data: clone(perfiles), error: null };
    }
    return { data: [], error: null };
  }
  maybeSingle() {
    const r = this.ejecutar();
    return Promise.resolve({ data: Array.isArray(r.data) ? (r.data[0] || null) : r.data,
      error: r.error });
  }
  single() {
    const r = this.ejecutar();
    return Promise.resolve({ data: Array.isArray(r.data) ? (r.data[0] || null) : r.data,
      error: r.error });
  }
  then(resolver, rechazar) {
    return Promise.resolve(this.ejecutar()).then(resolver, rechazar);
  }
}

const clienteFalso = {
  auth: {
    getSession: async () => ({ data: { session: { user: { id: YO } } } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signInWithOAuth: async () => ({ error: null }),
    signOut: async () => ({})
  },
  from: tabla => ({
    select: () => new Consulta(tabla, 'select'),
    insert: fila => new Consulta(tabla, 'insert', fila),
    update: fila => new Consulta(tabla, 'update', fila),
    upsert: fila => new Consulta(tabla, 'upsert', fila)
  }),
  rpc: async (nombre, params) => {
    servidor.rpcCalls.push({ nombre, params: clone(params || {}),
      version: servidor.version, coins: servidor.partida.coins,
      inventarioCasa: clone(servidor.partida.home.inventory) });
    if (nombre === 'visit_pet') return { data: { ok: true, recorded: true }, error: null };
    if (nombre === 'my_guestbook') {
      return { data: [{ visitor_id: LUNA, nickname: 'Luna', kind: 'ordenar_rincon',
        item: null, day: L.dayKey(Date.now()) }], error: null };
    }
    if (nombre === 'bandeja_regalos') {
      return { data: servidor.regaloAceptado ? [] : [{
        regalo_id: 42, remitente_id: LUNA, apodo_remitente: 'Luna',
        tipo: 'decoracion', item_id: 'planta-helecho', cantidad: 1,
        frase_id: 'frase-carino', comprado: false,
        dia: L.dayKey(Date.now()), creado_en: new Date().toISOString()
      }], error: null };
    }
    if (nombre === 'enviar_regalo') {
      if (servidor.fallarSiguienteRegalo) {
        servidor.fallarSiguienteRegalo = false;
        return { data: { ok: false, motivo: 'sin-inventario',
          mensaje: 'No tienes eso en tu inventario.' }, error: null };
      }
      const p = servidor.partida;
      let precio = 0;
      if (params.comprado) {
        precio = L.giftBuyPrice(params.tipo === 'decoracion' ? 'decor' : params.tipo,
          params.item_id);
        p.coins -= precio;
      } else if (params.tipo === 'decoracion') {
        p.home.inventory[params.item_id]--;
        if (!p.home.inventory[params.item_id]) delete p.home.inventory[params.item_id];
      } else if (params.tipo === 'semilla') {
        p.inventory.seeds[params.item_id]--;
      } else {
        p.inventory[params.item_id]--;
      }
      servidor.version++;
      return { data: { ok: true, motivo: null,
        mensaje: 'Regalo enviado. ¡Qué detalle!', regalo_id: 99,
        precio_pagado: precio, enviados_hoy: 1, restantes_hoy: 2,
        partida: clone(p), version_partida: servidor.version }, error: null };
    }
    if (nombre === 'aceptar_regalo') {
      if (params.regalo_id !== 42 || servidor.regaloAceptado) {
        return { data: { ok: false, motivo: servidor.regaloAceptado ? 'ya-aceptado' : 'no-encontrado',
          mensaje: servidor.regaloAceptado ? 'Ese regalo ya lo habías aceptado.'
            : 'Ese regalo ya no está en tu bandeja.' }, error: null };
      }
      servidor.regaloAceptado = true;
      const p = servidor.partida;
      p.home.inventory['planta-helecho'] = (p.home.inventory['planta-helecho'] || 0) + 1;
      servidor.version++;
      return { data: { ok: true, motivo: null,
        mensaje: 'Regalo guardado en tu inventario.', regalo_id: 42,
        tipo: 'decoracion', item_id: 'planta-helecho', cantidad: 1,
        frase_id: 'frase-carino', partida: clone(p),
        version_partida: servidor.version }, error: null };
    }
    if (nombre === 'ayudar_en_visita') {
      if (servidor.ayudados.has(params.anfitrion)) {
        return { data: { ok: false, motivo: 'ya-hoy',
          mensaje: 'Hoy ya le has echado una mano. Mañana podrás otra vez.',
          toca_recompensa: false, recompensa_monedas: 0, rewarded: false },
          error: null };
      }
      servidor.ayudados.add(params.anfitrion);
      const toca = servidor.tocaRecompensa;
      let partida = null, version = null;
      if (toca) {
        servidor.partida.coins += 8;
        servidor.version++;
        partida = clone(servidor.partida);
        version = servidor.version;
      }
      return { data: { ok: true, motivo: null,
        mensaje: 'Has regado su huerto. ¡Gracias por la ayuda!',
        accion: params.accion, toca_recompensa: toca,
        recompensa_monedas: toca ? 8 : 0, rewarded: toca,
        ayudas_hoy: servidor.ayudados.size,
        efecto: { bancales_regados: 1 },
        partida, version_partida: version }, error: null };
    }
    return { data: { ok: true }, error: null };
  }
};

// ── Arrancar la app real en jsdom con sesión remota ──────────────────────
const errores = [];
let dom = null;
const doc = () => dom.window.document;
const $ = sel => doc().querySelector(sel);
const $$ = sel => Array.from(doc().querySelectorAll(sel));
const leerPartida = () => JSON.parse(dom.window.localStorage.getItem(CLAVE_PARTIDA));
const textoToast = () => {
  const t = $('#toast');
  return t && !t.hidden ? t.textContent.trim() : '';
};
function pulsar(el, que) {
  afirmar(el, 'falta en el contrato: ' + que);
  afirmar(!el.disabled, que + ' está deshabilitado');
  el.click();
}
async function irA(tab) {
  pulsar($('.tabbar button[data-tab="' + tab + '"]'), 'pestaña ' + tab);
  const seccion = await esperarA(() => {
    const s = $('#tab-' + tab);
    return s && !s.hidden && s.textContent.trim() ? s : null;
  });
  afirmar(seccion, 'la sección ' + tab + ' no se pinta');
  return seccion;
}
const rpc = nombre => servidor.rpcCalls.filter(c => c.nombre === nombre);

function arrancar() {
  const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  const guiones = [];
  const reGuion = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = reGuion.exec(html))) {
    const src = (m[1].match(/\bsrc\s*=\s*["']([^"']+)["']/) || [])[1];
    guiones.push(src ? { src } : { codigo: m[2] });
  }
  const consola = new VirtualConsole();
  consola.on('error', (...args) => errores.push('consola: ' + args.join(' ')));
  consola.on('jsdomError', e => errores.push('ventana: ' + (e.detail && e.detail.message || e.message)));
  dom = new JSDOM(html.replace(reGuion, ''), {
    url: 'http://localhost/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: consola,
    beforeParse(window) {
      window.addEventListener('error', e => errores.push('ventana: ' + e.message));
      window.addEventListener('unhandledrejection', e =>
        errores.push('promesa sin capturar: ' + (e.reason && e.reason.message || e.reason)));
      window.matchMedia = consulta => ({
        matches: false, media: consulta,
        addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}
      });
      window.scrollTo = () => {};
      window.confirm = () => true;
      window.alert = () => {};
      window.URL.createObjectURL = () => 'blob:cascarin-prueba';
      window.URL.revokeObjectURL = () => {};
      window.Element.prototype.scrollIntoView = function () {};
      window.HTMLCanvasElement.prototype.getContext = function () {
        return new Proxy({}, { get: () => () => {}, set: () => true });
      };
      window.localStorage.setItem(CLAVE_PARTIDA, JSON.stringify(semilla));
    }
  });
  for (const guion of guiones) {
    if (guion.src && /^https?:\/\//i.test(guion.src)) {
      dom.window.supabase = { createClient: () => clienteFalso };
      continue;
    }
    const codigo = guion.src ? fs.readFileSync(path.join(RAIZ, guion.src), 'utf8') : guion.codigo;
    dom.window.eval(codigo + '\n//# sourceURL=' + (guion.src || 'en-linea'));
    if (guion.src === 'js/config.js') {
      // Configuración de prueba antes de que storage.js la lea.
      dom.window.CASCARIN_CONFIG = {
        SUPABASE_URL: 'https://prueba.supabase.co',
        SUPABASE_ANON_KEY: 'clave-anon-de-prueba'
      };
    }
  }
  return esperarA(() => {
    const inicio = $('#tab-inicio');
    return inicio && inicio.textContent.trim() ? true : null;
  }, 4000);
}

const resultados = [];
async function paso(nombre, fn) {
  try {
    const nota = await fn();
    resultados.push({ nombre, ok: true });
    console.log('✓ ' + nombre + (nota ? ' — ' + nota : ''));
  } catch (e) {
    resultados.push({ nombre, ok: false, detalle: e.message });
    console.log('✗ ' + nombre + ' — ' + e.message);
  }
}

// Nuevo flujo de Casa: primera entrada con tutorial (saltable) y el
// inventario en su hoja inferior; regalar vive en el detalle.
async function abrirInventarioCasa() {
  const saltar = $('[data-tutorial-skip]');
  if (saltar) {
    pulsar(saltar, 'Saltar el tutorial de Casa');
    afirmar(await esperarA(() => !$('.tutorial') ? true : null),
      'el tutorial no se cierra al saltarlo');
  }
  const hoja = $('.casa-sheet');
  if (!hoja || !hoja.querySelector('.casa-sheet-tab.active[data-casa-panel="inventario"]')) {
    pulsar($('#tab-casa .casa-actions [data-casa-panel="inventario"]'),
      'botón Inventario de Casa');
  }
  afirmar(await esperarA(() => $('.casa-sheet') ? true : null),
    'no se abre la hoja de Inventario');
}

async function principal() {
  console.log('Prueba del flujo remoto B1.1 de Cascarín (Supabase falso, sin red)\n');
  afirmar(await arrancar(), 'la app no pinta al arrancar con sesión');
  await esperar(900); // guardado inicial con debounce

  await paso('visitas remotas: bandeja mapeada y libro con ordenar_rincon', async () => {
    await irA('visitas');
    const aceptar = await esperarA(() => $('[data-accept-gift="42"]'));
    afirmar(aceptar, 'el regalo 42 de la bandeja se muestra');
    afirmar($('#tab-visitas').textContent.includes('Helecho frondoso'),
      'tipo decoracion se pinta como decoración');
    afirmar($('#tab-visitas').textContent.includes('De Luna'),
      'apodo_remitente se pinta como remitente');
    afirmar($('#tab-visitas').textContent.includes('ordenar su rincón'),
      'el libro entiende ordenar_rincon: ' + $('#tab-visitas').textContent.slice(0, 200));
    afirmar(rpc('bandeja_regalos').length === 1, 'una llamada a bandeja_regalos');
    return 'regalo 42 de Luna en la bandeja';
  });

  await paso('aceptar en remoto suma una sola vez y adopta versión', async () => {
    const versionAntes = servidor.version;
    pulsar($('[data-accept-gift="42"]'), 'aceptar regalo');
    const partida = await esperarA(() => {
      const p = leerPartida();
      return p.social.inbox.length === 0 ? p : null;
    });
    afirmar(partida, 'la bandeja queda vacía tras aceptar');
    afirmar(partida.home.inventory['planta-helecho'] === 1,
      'una sola unidad sumada: ' + JSON.stringify(partida.home.inventory));
    afirmar(partida.counters.giftsReceived === 1, 'contador de recibidos una vez');
    afirmar(partida.coins === 200, 'las monedas no se tocan al aceptar');
    const llamada = rpc('aceptar_regalo')[0];
    afirmar(llamada && llamada.params.regalo_id === 42,
      'parámetro exacto regalo_id numérico: ' + JSON.stringify(llamada && llamada.params));
    afirmar(!llamada.inventarioCasa['planta-helecho'],
      'antes de la RPC el servidor aún no lo había sumado (sincronizar antes)');
    await esperar(900);
    afirmar(servidor.version > versionAntes + 1,
      'la versión avanzó con la RPC y el guardado posterior no chocó');
    afirmar(servidor.partida.home.inventory['planta-helecho'] === 1,
      'en el servidor también hay una sola unidad');
    return 'versión ' + versionAntes + ' -> ' + servidor.version;
  });

  await paso('si la RPC de envío falla, el estado local no se toca', async () => {
    await irA('casa');
    await abrirInventarioCasa();
    servidor.fallarSiguienteRegalo = true;
    const boton = $$('[data-gift-item="semilla:lechuga"]')[0];
    pulsar(boton, 'regalar semilla');
    afirmar(await esperarA(() => $('#gift-send')), 'modal de regalo');
    pulsar($('#gift-send'), 'enviar regalo que fallará');
    await esperar(500);
    const partida = leerPartida();
    afirmar(partida.inventory.seeds.lechuga === 3,
      'la semilla sigue en tu inventario: ' + partida.inventory.seeds.lechuga);
    afirmar(partida.coins === 200, 'sin cobro local si el servidor rechaza');
    afirmar(!partida.counters.giftsSent, 'sin contador de enviado');
    afirmar(textoToast().includes('No tienes eso'),
      'mensaje del servidor en castellano: ' + textoToast());
    pulsar($('#gift-close'), 'cerrar modal');
    return textoToast();
  });

  await paso('enviar en remoto descuenta una sola vez (sin doble cobro)', async () => {
    await abrirInventarioCasa();
    const tarjeta = $('[data-inventory="planta-flores"]');
    afirmar(tarjeta, 'falta la maceta en el inventario');
    tarjeta.click();
    await esperar(80);
    pulsar($('[data-gift-item="decor:planta-flores"]'), 'regalar maceta desde su detalle');
    afirmar(await esperarA(() => $('#gift-send')), 'modal de regalo');
    pulsar($('#gift-send'), 'enviar regalo a Luna');
    const partida = await esperarA(() => {
      const p = leerPartida();
      return p.counters.giftsSent === 1 ? p : null;
    });
    afirmar(partida, 'regalo registrado tras el ok del servidor');
    afirmar(!partida.home.inventory['planta-flores'],
      'la maceta salió una sola vez: ' + JSON.stringify(partida.home.inventory));
    afirmar(partida.coins === 200, 'sin cobro local extra al regalar del inventario');
    const llamadas = rpc('enviar_regalo');
    const llamada = llamadas[llamadas.length - 1];
    afirmar(JSON.stringify(llamada.params) === JSON.stringify({
      destinatario: LUNA, tipo: 'decoracion', item_id: 'planta-flores',
      cantidad: 1, frase_id: 'frase-carino', comprado: false
    }), 'parámetros exactos de enviar_regalo: ' + JSON.stringify(llamada.params));
    afirmar(llamada.inventarioCasa['planta-flores'] === 1,
      'al llamar, la partida guardada aún tenía la maceta (sincronizar antes)');
    await esperar(900);
    afirmar(!servidor.partida.home.inventory['planta-flores'],
      'el guardado posterior no resucita la maceta');
    afirmar(servidor.partida.coins === 200, 'monedas intactas en el servidor');
    return 'maceta descontada una vez, versión ' + servidor.version;
  });

  await paso('ayudar con recompensa suma 8 una sola vez y sube Expresión', async () => {
    await irA('visitas');
    const xpAntes = leerPartida().skills.expresion.xp;
    const visitas = await esperarA(() => {
      const v = $$('#tab-visitas [data-visit]');
      return v.length >= 2 ? v : null;
    });
    afirmar(visitas, 'vecinos remotos en la lista');
    pulsar(visitas[0], 'visitar a Luna');
    afirmar(await esperarA(() => $('.modal [data-useful="regar"]')), 'modal de visita');
    afirmar($$('.modal .placed-item').length >= 5,
      'la habitación remota se pinta con sus colocaciones');
    pulsar($('.modal [data-useful="regar"]'), 'regar su huerto');
    const partida = await esperarA(() => {
      const p = leerPartida();
      return p.coins === 208 ? p : null;
    });
    afirmar(partida, 'las 8 monedas llegaron una sola vez (200 -> 208)');
    afirmar(partida.skills.expresion.xp === xpAntes + 5,
      'Expresión +5 registrada en local tras el ok');
    afirmar(textoToast().includes('+8 monedas'), 'aviso de recompensa: ' + textoToast());
    const llamada = rpc('ayudar_en_visita')[0];
    afirmar(llamada.params.anfitrion === LUNA && llamada.params.accion === 'regar_huerto',
      'parámetros exactos de ayudar_en_visita: ' + JSON.stringify(llamada.params));
    afirmar(llamada.coins === 200, 'al llamar, el servidor aún no había pagado');
    // Repetir el mismo día: el servidor rechaza y nada cambia.
    pulsar($('.modal [data-useful="ordenar"]'), 'ordenar otra vez el mismo día');
    await esperar(500);
    afirmar(leerPartida().coins === 208, 'sin segunda recompensa el mismo día');
    afirmar(/ya|mañana/i.test(textoToast()), 'aviso del tope: ' + textoToast());
    pulsar($('#visit-close'), 'cerrar visita');
    await esperar(900);
    afirmar(servidor.partida.coins === 208, 'el guardado posterior conserva las 208');
    return '200 -> 208 monedas, una sola vez';
  });

  await paso('ayudar sin recompensa no toca monedas ni versión adoptada', async () => {
    servidor.tocaRecompensa = false;
    const xpAntes = leerPartida().skills.expresion.xp;
    const visitas = await esperarA(() => {
      const v = $$('#tab-visitas [data-visit]');
      return v.length >= 2 ? v : null;
    });
    afirmar(visitas, 'vecinos remotos en la lista');
    pulsar(visitas[1], 'visitar a Bruno');
    afirmar(await esperarA(() => $('.modal [data-useful="jugar"]')), 'modal de visita');
    pulsar($('.modal [data-useful="jugar"]'), 'jugar un rato');
    await esperar(600);
    const partida = leerPartida();
    afirmar(partida.coins === 208, 'sin recompensa no entran monedas');
    afirmar(partida.skills.expresion.xp === xpAntes + 2, 'Expresión +2 sin recompensa');
    afirmar(textoToast().includes('ya no toca recompensa'),
      'mensaje según toca_recompensa: ' + textoToast());
    const llamada = rpc('ayudar_en_visita').slice(-1)[0];
    afirmar(llamada.params.accion === 'jugar', 'acción jugar tal cual');
    pulsar($('#visit-close'), 'cerrar visita');
    await esperar(900);
    afirmar(servidor.partida.coins === 208,
      'el guardado posterior no choca ni pisa (versión ' + servidor.version + ')');
    return 'sin recompensa, guardado posterior correcto';
  });

  await paso('estado final coherente entre cliente y servidor falso', async () => {
    const partida = leerPartida();
    afirmar(partida.coins === servidor.partida.coins, 'mismas monedas');
    afirmar(JSON.stringify(partida.home.inventory) ===
      JSON.stringify(servidor.partida.home.inventory), 'mismo inventario de casa');
    afirmar(partida.counters.giftsSent === 1 && partida.counters.giftsReceived === 1,
      'contadores sociales una sola vez');
    const nombres = servidor.rpcCalls.map(c => c.nombre);
    for (const esperado of ['bandeja_regalos', 'aceptar_regalo', 'enviar_regalo',
        'ayudar_en_visita', 'my_guestbook', 'visit_pet'])
      afirmar(nombres.includes(esperado), 'se llamó a ' + esperado);
    for (const inventada of ['send_real_gift', 'gift_inbox', 'accept_gift', 'help_visit'])
      afirmar(!nombres.includes(inventada), 'no se llamó a la RPC inventada ' + inventada);
    return servidor.rpcCalls.length + ' llamadas RPC, versión final ' + servidor.version;
  });

  await paso('sin errores de consola ni de ventana', async () => {
    afirmar(!errores.length, errores.length + ' error(es): ' + errores.slice(0, 5).join(' · '));
  });
}

principal()
  .catch(e => {
    resultados.push({ nombre: 'arranque', ok: false, detalle: e.message });
    console.log('✗ arranque — ' + e.message);
  })
  .finally(() => {
    if (dom) dom.window.close();
    const bien = resultados.filter(r => r.ok).length;
    const mal = resultados.filter(r => !r.ok);
    console.log('\nResumen: ' + bien + '/' + resultados.length + ' pasos bien' +
      (mal.length ? '; fallan: ' + mal.map(r => r.nombre).join('; ') : ''));
    process.exitCode = mal.length ? 1 : 0;
  });

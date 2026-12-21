'use strict';
/*
 * Prueba de humo del paquete B1.1 de Cascarín: inventario + colocación
 * libre con imágenes PNG + regalos/ayudas sociales (modo local, sin red).
 *
 * Uso:
 *   node tests/smoke-b11.js
 * Si jsdom no está en el proyecto se busca en NODE_PATH, en la instalación
 * global y en /tmp. No se instala nada en el repo.
 *
 * Flujo: Tienda→Decoración comprar -> tutorial saltado -> inventario ->
 * poner -> arrastrar y mini-barra (Mover/girar/tamaño/frente/guardar) ->
 * regalar solo dentro de una visita -> aceptar el regalo de ejemplo ->
 * ayudar regando -> comprar una pieza para regalar dentro de otra
 * visita. Sin inglés y sin referencias a otros juegos.
 */
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const CLAVE_PARTIDA = 'cascarin-partida-v1';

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
  console.error('✗ No se encontró jsdom. Instálalo fuera del repo y ejecútalo con NODE_PATH, por ejemplo:');
  console.error('  NODE_PATH=/tmp/cascarin-test/node_modules node tests/smoke-b11.js');
  process.exit(2);
}
const { JSDOM, VirtualConsole } = jsdom;

const resultados = [];
const errores = [];
const textosVistos = [];
let dom = null;

function afirmar(condicion, mensaje) { if (!condicion) throw new Error(mensaje); }
const esperar = ms => new Promise(r => setTimeout(r, ms));
async function esperarA(fn, limite = 2500) {
  const fin = Date.now() + limite;
  for (;;) {
    let valor;
    try { valor = fn(); } catch (e) { valor = null; }
    if (valor) return valor;
    if (Date.now() >= fin) return null;
    await esperar(25);
  }
}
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
const doc = () => dom.window.document;
const $ = sel => doc().querySelector(sel);
const $$ = sel => Array.from(doc().querySelectorAll(sel));
function leerPartida() {
  const crudo = dom.window.localStorage.getItem(CLAVE_PARTIDA);
  return crudo ? JSON.parse(crudo) : null;
}

// Objetos puestos en la habitación activa (la partida guarda rooms).
function colocadas(partida) {
  const p = partida || leerPartida();
  const rooms = (p.home && p.home.rooms) || [];
  const activa = rooms.find(r => r.id === p.home.activeRoomId) || rooms[0];
  return activa ? activa.placed : ((p.home && colocadas(p)) || []);
}
function pulsar(el, que) {
  afirmar(el, 'falta en el contrato: ' + que);
  afirmar(!el.disabled, que + ' está deshabilitado');
  el.click();
}
function textoToast() {
  const t = $('#toast');
  return t && !t.hidden ? t.textContent.trim() : '';
}
function anotarTexto() {
  const partes = [];
  const paseo = doc().createTreeWalker(doc().body, dom.window.NodeFilter.SHOW_TEXT);
  let nodo;
  while ((nodo = paseo.nextNode())) {
    const padre = nodo.parentElement;
    if (padre && !/^(SCRIPT|STYLE)$/.test(padre.tagName) && !padre.closest('[hidden]')) {
      partes.push(nodo.textContent);
    }
  }
  for (const el of $$('[placeholder], [title], [aria-label], img[alt]')) {
    partes.push(el.getAttribute('placeholder') || '', el.getAttribute('title') || '',
      el.getAttribute('aria-label') || '', el.getAttribute('alt') || '');
  }
  textosVistos.push(partes.join(' '));
}
async function irA(tab) {
  pulsar($('.tabbar button[data-tab="' + tab + '"]'), 'pestaña ' + tab);
  const seccion = await esperarA(() => {
    const s = $('#tab-' + tab);
    return s && !s.hidden && s.textContent.trim() ? s : null;
  });
  afirmar(seccion, 'la sección ' + tab + ' no se pinta');
  anotarTexto();
  return seccion;
}
function eventoPuntero(tipo, x, y) {
  return new dom.window.MouseEvent(tipo, { bubbles: true, cancelable: true, clientX: x, clientY: y });
}

// ---------- Nuevo flujo Casa/Tienda (hojas, tutorial, categorías) ----------
async function saltarTutorialCasa() {
  const saltar = $('[data-tutorial-skip]');
  if (!saltar) return false;
  pulsar(saltar, 'botón Saltar del tutorial de Casa');
  afirmar(await esperarA(() => !$('.tutorial') ? true : null),
    'el tutorial de Casa no se cierra al saltarlo');
  afirmar(leerPartida().tutorials.casa === true,
    'saltar el tutorial no lo marca como visto');
  anotarTexto();
  return true;
}
async function abrirPanelCasa(panel) {
  await saltarTutorialCasa();
  const hoja = $('.casa-sheet');
  if (!hoja || !hoja.querySelector('.casa-sheet-tab.active[data-casa-panel="' + panel + '"]')) {
    pulsar($('#tab-casa .casa-actions [data-casa-panel="' + panel + '"]'),
      'botón de Casa «' + panel + '»');
  }
  const abierta = await esperarA(() => {
    const h = $('.casa-sheet');
    return h && h.querySelector('.casa-sheet-tab.active[data-casa-panel="' + panel + '"]') &&
      $$('.casa-sheet').length === 1 ? h : null;
  });
  afirmar(abierta, 'no se abre solo la hoja «' + panel + '» de Casa');
  anotarTexto();
  return abierta;
}
async function irACategoriaTienda(categoria, tipoDecor) {
  pulsar($('#tab-tienda [data-tienda-cat="' + categoria + '"]'),
    'categoría de tienda «' + categoria + '»');
  afirmar(await esperarA(() =>
    $('#tab-tienda [data-tienda-cat="' + categoria + '"].active') ? true : null),
    'la categoría «' + categoria + '» no queda activa');
  if (tipoDecor) {
    pulsar($('#tab-tienda [data-tienda-slot="' + tipoDecor + '"]'),
      'tipo de decoración «' + tipoDecor + '»');
    await esperar(80);
  }
  anotarTexto();
}
function abrirDetalleTienda(clave) {
  const tarjeta = $('#tab-tienda [data-shop-detail="' + clave + '"]');
  afirmar(tarjeta, 'falta la tarjeta de tienda «' + clave + '»');
  tarjeta.click();
  afirmar($('.modal.shop-detail'), 'tocar «' + clave + '» no abre su detalle');
  anotarTexto();
  return $('.modal.shop-detail');
}
function simularHabitacion() {
  const room = $('.editable-room');
  afirmar(room, 'falta la habitación editable .editable-room');
  room.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 300,
    right: 300, bottom: 300, x: 0, y: 0 });
  return room;
}

function arrancar(guardado) {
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
      const errorOriginal = window.console.error.bind(window.console);
      window.console.error = (...args) => { errores.push('consola: ' + args.join(' ')); errorOriginal(...args); };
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
      const contexto = new Proxy({}, {
        get(objetivo, prop) {
          if (prop === 'measureText') return () => ({ width: 10 });
          if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
            return () => ({ addColorStop() {} });
          }
          return typeof prop === 'string' && !(prop in objetivo) ? () => {} : objetivo[prop];
        },
        set(objetivo, prop, valor) { objetivo[prop] = valor; return true; }
      });
      window.HTMLCanvasElement.prototype.getContext = function () { return contexto; };
      window.HTMLCanvasElement.prototype.toDataURL = function () { return 'data:image/png;base64,prueba'; };
      window.HTMLCanvasElement.prototype.toBlob = function (cb) {
        cb(new window.Blob(['postal'], { type: 'image/png' }));
      };
      const pulsarEnlace = window.HTMLAnchorElement.prototype.click;
      window.HTMLAnchorElement.prototype.click = function () {
        if (this.hasAttribute('download') || String(this.href).startsWith('blob:')) return;
        return pulsarEnlace.call(this);
      };
      try {
        Object.defineProperty(window.navigator, 'clipboard', {
          value: { writeText: () => Promise.resolve(), readText: () => Promise.resolve('') },
          configurable: true
        });
      } catch (e) { /* la app debe apañarse */ }
      if (guardado) {
        for (const [clave, valor] of Object.entries(guardado)) {
          window.localStorage.setItem(clave, valor);
        }
      }
    }
  });
  for (const guion of guiones) {
    if (guion.src && /^https?:\/\//i.test(guion.src)) { dom.window.supabase = {}; continue; }
    const codigo = guion.src ? fs.readFileSync(path.join(RAIZ, guion.src), 'utf8') : guion.codigo;
    try {
      dom.window.eval(codigo + '\n//# sourceURL=' + (guion.src || 'en-linea'));
    } catch (e) {
      errores.push('al cargar ' + (guion.src || 'guion en línea') + ': ' + e.message);
    }
  }
  return esperarA(() => {
    const inicio = $('#tab-inicio');
    return inicio && inicio.textContent.trim() ? true : null;
  }, 3000);
}
async function recargar(retocar) {
  const guardado = {};
  const almacen = dom.window.localStorage;
  for (let i = 0; i < almacen.length; i++) {
    const clave = almacen.key(i);
    guardado[clave] = almacen.getItem(clave);
  }
  if (retocar && guardado[CLAVE_PARTIDA]) {
    const partida = JSON.parse(guardado[CLAVE_PARTIDA]);
    retocar(partida);
    guardado[CLAVE_PARTIDA] = JSON.stringify(partida);
  }
  dom.window.close();
  afirmar(await arrancar(guardado), 'la app no pinta tras recargar');
}

async function principal() {
  console.log('Prueba de humo B1.1 de Cascarín (modo local, sin red)\n');
  afirmar(await arrancar(null), 'la app no pinta al arrancar');

  await paso('crear cascarín, eclosionar y habitación con PNG', async () => {
    pulsar(await esperarA(() => $('#create-btn')), '#create-btn');
    for (let i = 0; i < 15 && !(leerPartida() && leerPartida().pet.hatched); i++) {
      const huevo = $('#egg');
      if (!huevo) break;
      huevo.click();
      await esperar(60);
    }
    afirmar(leerPartida().pet.hatched, 'no nace la mascota');
    await recargar(partida => { partida.coins = 9999; });
    await irA('inicio');
    const puestas = $$('#tab-inicio .placed-item');
    afirmar(puestas.length === 5, 'Inicio muestra las 5 piezas iniciales puestas: ' + puestas.length);
    const img = $('#tab-inicio .placed-item img');
    afirmar(img, 'los objetos se pintan con <img>');
    afirmar(/^assets\/decor\/[a-z-]+\.png$/.test(img.getAttribute('src')),
      'ruta PNG de decoración: ' + img.getAttribute('src'));
    afirmar(img.getAttribute('alt') && img.getAttribute('draggable') === 'false',
      'alt en castellano y draggable=false');
    afirmar(img.parentElement.querySelector('.img-fallback'),
      'reserva con emoji si falta el PNG');
    return '5 objetos con PNG y reserva';
  });

  await paso('tienda→decoración: comprar dos veces va al inventario y se ve «Tienes 2»', async () => {
    await irA('tienda');
    await irACategoriaTienda('decoracion', 'planta');
    const tarjeta = () => $('#tab-tienda [data-shop-detail="decor:planta-flores"]');
    afirmar(tarjeta(), 'falta la tarjeta de la maceta de flores en Tienda→Decoración');
    const puestasAntes = colocadas().length;
    pulsar(tarjeta().querySelector('[data-buy="decor:planta-flores"]'), 'comprar maceta');
    await esperar(120);
    pulsar(tarjeta().querySelector('[data-buy="decor:planta-flores"]'), 'comprar otra maceta');
    await esperar(120);
    const partida = leerPartida();
    afirmar(partida.home.inventory['planta-flores'] === 2,
      'inventario con 2 unidades: ' + JSON.stringify(partida.home.inventory));
    afirmar(colocadas(partida).length === puestasAntes,
      'comprar nunca coloca sola');
    afirmar(tarjeta().textContent.includes('Tienes 2'),
      'la tarjeta muestra «Tienes 2»: ' + tarjeta().textContent.trim());
    await irA('casa');
    afirmar($('.tutorial'), 'la primera entrada en Casa no muestra el tutorial');
    await abrirPanelCasa('inventario');
    const inv = $('[data-inventory="planta-flores"]');
    afirmar(inv && inv.textContent.includes('× 2'), 'la rejilla de inventario muestra × 2');
    afirmar(inv.querySelector('img'), 'el inventario pinta el PNG');
    anotarTexto();
    return 'inventario × 2, sin colocar sola';
  });

  let uidPuesta = null;
  await paso('poner desde el inventario y arrastrar con el dedo', async () => {
    const puestasAntes = colocadas().length;
    pulsar($('[data-inventory="planta-flores"] [data-place-decor]'), 'Poner maceta');
    await esperar(150);
    const partida = leerPartida();
    afirmar(colocadas(partida).length === puestasAntes + 1, 'una instancia más puesta');
    afirmar(partida.home.inventory['planta-flores'] === 1, 'consume una del inventario');
    const puesta = colocadas(partida).find(o => o.decorId === 'planta-flores');
    uidPuesta = puesta.uid;
    const item = $('.placed-item[data-uid="' + uidPuesta + '"]');
    afirmar(item && item.classList.contains('selected'), 'queda seleccionada al ponerla');
    afirmar($('.placed-bar'), 'mini-barra del objeto seleccionado visible');
    afirmar(!$('.casa-sheet'), 'poner no cierra la hoja de inventario');
    // Arrastrar: habitación simulada de 300x300 y gesto de puntero.
    simularHabitacion();
    item.dispatchEvent(eventoPuntero('pointerdown', puesta.x * 3, puesta.y * 3));
    item.dispatchEvent(eventoPuntero('pointermove', 270, 60));
    item.dispatchEvent(eventoPuntero('pointerup', 270, 60));
    await esperar(150);
    const movida = colocadas().find(o => o.uid === uidPuesta);
    afirmar(movida.x > 70 && movida.y < 40,
      'arrastrada a la esquina: ' + movida.x + ',' + movida.y);
    afirmar(movida.x <= 88 && movida.y >= 13, 'con clamp dentro de la habitación');
    anotarTexto();
    return 'puesta y arrastrada a ' + movida.x + '%,' + movida.y + '%';
  });

  await paso('mini-barra: Mover y tocar sitio, girar, tamaño, frente y guardar', async () => {
    // Tocar fuera sin «Mover» deselecciona sin mover el objeto.
    const antes = colocadas().find(o => o.uid === uidPuesta);
    simularHabitacion().dispatchEvent(eventoPuntero('click', 60, 240));
    await esperar(120);
    let puesta = colocadas().find(o => o.uid === uidPuesta);
    afirmar(puesta.x === antes.x && puesta.y === antes.y,
      'tocar fuera sin Mover ha movido el objeto');
    afirmar(!$('.placed-bar'), 'tocar fuera no deselecciona (sigue la mini-barra)');
    // Reseleccionar tocando el objeto (foco) y armar «Mover».
    $('.placed-item[data-uid="' + uidPuesta + '"]').focus();
    await esperar(100);
    afirmar($('.placed-bar [data-placed-action="move"]'),
      'al reseleccionar no vuelve la mini-barra');
    pulsar($('.placed-bar [data-placed-action="move"]'), 'Mover en la mini-barra');
    await esperar(80);
    afirmar($('.casa-hint'), 'Mover no muestra la pista de tocar el sitio');
    simularHabitacion().dispatchEvent(eventoPuntero('click', 60, 240));
    await esperar(150);
    puesta = colocadas().find(o => o.uid === uidPuesta);
    afirmar(puesta.x < 35 && puesta.y > 65,
      'tocar el sitio con Mover la suelta ahí: ' + puesta.x + ',' + puesta.y);
    afirmar(!$('.casa-hint'), 'la pista de Mover sigue tras soltar');
    pulsar($('[data-placed-action="flip"]'), 'Girar en la mini-barra');
    await esperar(100);
    puesta = colocadas().find(o => o.uid === uidPuesta);
    afirmar(puesta.flip === true, 'espejo aplicado al girar');
    pulsar($('[data-placed-action="size"]'), 'Tamaño en la mini-barra');
    await esperar(100);
    puesta = colocadas().find(o => o.uid === uidPuesta);
    afirmar(puesta.size === 'grande' && puesta.x >= 17 && puesta.y <= 83,
      'Tamaño pasa a grande con clamp: ' + puesta.size + ' ' + puesta.x + ',' + puesta.y);
    pulsar($('[data-placed-action="more"]'), 'Más en la mini-barra');
    await esperar(80);
    afirmar($('[data-placed-action="front"]') && $('[data-placed-action="back"]') &&
      $('[data-placed-size="pequeno"]') && $('[data-placed-size="mediano"]') &&
      $('[data-placed-size="grande"]'),
      '«Más» no trae Frente/Atrás y los tres tamaños');
    pulsar($('[data-placed-action="front"]'), 'Frente en «Más»');
    await esperar(100);
    let partida = leerPartida();
    puesta = colocadas(partida).find(o => o.uid === uidPuesta);
    afirmar(puesta.z === Math.max(...colocadas(partida).map(o => o.z)), 'traída al frente');
    if (!$('[data-placed-action="back"]')) {
      pulsar($('[data-placed-action="more"]'), 'Más otra vez');
      await esperar(80);
    }
    pulsar($('[data-placed-action="back"]'), 'Atrás en «Más»');
    await esperar(100);
    partida = leerPartida();
    puesta = colocadas(partida).find(o => o.uid === uidPuesta);
    afirmar(puesta.z === Math.min(...colocadas(partida).map(o => o.z)), 'mandada atrás');
    pulsar($('[data-placed-action="remove"]'), 'Guardar en la mini-barra');
    await esperar(120);
    const tras = leerPartida();
    afirmar(!colocadas(tras).some(o => o.uid === uidPuesta), 'ya no está puesta');
    afirmar(tras.home.inventory['planta-flores'] === 2, 'vuelve al inventario sin perderse');
    afirmar(!$('.placed-bar'), 'la mini-barra sigue tras guardar el objeto');
    anotarTexto();
    return 'Mover, girar, tamaño, frente/atrás y guardar';
  });

  await paso('regalar decoración solo dentro de una visita', async () => {
    await abrirPanelCasa('inventario');
    const tarjeta = $('[data-inventory="planta-flores"]');
    afirmar(tarjeta, 'falta la maceta en el inventario');
    tarjeta.click();
    await esperar(80);
    afirmar($('[data-place-decor="planta-flores"]') &&
      $('[data-sell-decor="planta-flores"]'),
      'el detalle del inventario no ofrece Poner/Vender');
    afirmar(!$('[data-gift-item]') && !/Regalar/.test($('.casa-sheet').textContent),
      'el inventario propio ofrece regalar fuera de una visita');
    await irA('visitas');
    const vecinos = $$('#tab-visitas [data-visit]');
    afirmar(vecinos.length >= 2, 'vecinos de ejemplo para visitar');
    pulsar(vecinos[0], 'visitar al primer vecino');
    afirmar(await esperarA(() => $('.modal .room')), 'visita del primer vecino');
    afirmar($('.modal [data-gift="decor:planta-flores"]') &&
      $('#visit-gift-phrase') && $('#visit-gift-buy-decor'),
      'la visita no ofrece regalar lo tuyo o comprar una pieza');
    anotarTexto();
    pulsar($('.modal [data-gift="decor:planta-flores"]'), 'regalar la maceta en la visita');
    await esperar(300);
    const partida = leerPartida();
    afirmar(partida.home.inventory['planta-flores'] === 1, 'pierde la unidad regalada');
    afirmar(partida.counters.giftsSent === 1, 'contador de regalos enviados');
    afirmar($('.modal .bubble').textContent.includes('regalo'),
      'el anfitrión no reacciona al regalo');
    afirmar(partida.social.guestbook.length >= 1, 'el vecino devuelve el gesto al libro');
    pulsar($('#visit-close'), 'cerrar visita');
    await esperar(100);
    return textoToast();
  });

  await paso('visitas: bandeja con regalo de ejemplo y aceptarlo', async () => {
    await irA('visitas');
    const aceptar = await esperarA(() => $('[data-accept-gift]'));
    afirmar(aceptar, 'llega un regalo de ejemplo a la bandeja');
    const antes = leerPartida();
    afirmar(antes.social.inbox.length === 1, 'un regalo pendiente');
    const regalo = antes.social.inbox[0];
    anotarTexto();
    pulsar(aceptar, 'aceptar regalo');
    await esperar(200);
    const partida = leerPartida();
    afirmar(partida.social.inbox.length === 0, 'la bandeja queda vacía');
    afirmar(partida.counters.giftsReceived === 1, 'contador de regalos recibidos');
    afirmar(!$('[data-accept-gift]'), 'no se puede aceptar dos veces');
    return 'aceptado: ' + regalo.kind + ' ' + regalo.itemId + ' de ' + regalo.fromName;
  });

  await paso('visita: ayudar regando su huerto, con tope al repetir', async () => {
    const vecinos = $$('#tab-visitas [data-visit]');
    afirmar(vecinos.length >= 2, 'vecinos de ejemplo');
    pulsar(vecinos[0], 'visitar al primer vecino');
    const modal = await esperarA(() => $('.modal .room'));
    afirmar(modal, 'habitación del anfitrión con sus colocaciones');
    afirmar($$('.modal .placed-item').length >= 5, 'colocaciones libres del anfitrión');
    const ayudas = $$('.modal [data-useful]');
    afirmar(ayudas.length === 4, '4 ayudas: regar, snack, ordenar y jugar');
    anotarTexto();
    const monedasAntes = leerPartida().coins;
    pulsar($('.modal [data-useful="regar"]'), 'regar su huerto');
    await esperar(250);
    afirmar(leerPartida().coins >= monedasAntes + 8, 'recompensa de la ayuda (+8)');
    afirmar($('.modal .bubble').textContent.includes('huerto'),
      'reacción visible del anfitrión: ' + $('.modal .bubble').textContent);
    pulsar($('.modal [data-useful="regar"]'), 'regar otra vez el mismo día');
    await esperar(250);
    afirmar(/ya|mañana/i.test(textoToast()), 'avisa del tope: ' + textoToast());
    pulsar($('#visit-close'), 'cerrar visita');
    await esperar(100);
    return 'ayuda regando con reacción y tope';
  });

  await paso('comprar una pieza para regalar dentro de la visita', async () => {
    await irA('tienda');
    await irACategoriaTienda('decoracion', 'luz');
    afirmar($('#tab-tienda').textContent.includes('Tienes'),
      'la tienda muestra «Tienes N»');
    const detalle = abrirDetalleTienda('decor:luz-guirnalda');
    afirmar(!detalle.querySelector('[data-gift-buy], [data-gift-item]') &&
      !/Regalar/.test(detalle.textContent),
      'el detalle de la Tienda ofrece regalar fuera de una visita');
    pulsar($('[data-detail-close]'), 'cerrar detalle de la guirnalda');
    await irA('visitas');
    const vecinos = $$('#tab-visitas [data-visit]');
    afirmar(vecinos.length >= 2, 'segundo vecino de ejemplo');
    pulsar(vecinos[1], 'visitar al segundo vecino');
    afirmar(await esperarA(() => $('#visit-gift-buy-decor')),
      'la visita no ofrece comprar una pieza para regalar');
    $('#visit-gift-buy-decor').value = 'luz-guirnalda';
    const monedasAntes = leerPartida().coins;
    const inventarioAntes = leerPartida().home.inventory['luz-guirnalda'] || 0;
    pulsar($('[data-gift-buy-visit]'), 'comprar guirnalda y regalarla en la visita');
    await esperar(300);
    const partida = leerPartida();
    afirmar(partida.coins < monedasAntes, 'paga la pieza');
    afirmar((partida.home.inventory['luz-guirnalda'] || 0) === inventarioAntes,
      'no entra en tu inventario');
    afirmar(partida.counters.giftsSent === 2, 'segundo regalo del día');
    afirmar($('.modal .bubble').textContent.includes('regalo'),
      'el segundo anfitrión no reacciona al regalo');
    pulsar($('#visit-close'), 'cerrar segunda visita');
    await esperar(100);
    return textoToast();
  });

  await paso('sin textos en inglés ni referencias a otros juegos', async () => {
    anotarTexto();
    const todo = textosVistos.join('\n');
    const sospechosas = ['Settings', 'Loading', 'Buy', 'Sell', 'Visit', 'Home', 'Shop',
      'Profile', 'Close', 'Save', 'Cancel', 'Delete', 'Edit', 'Play', 'Start', 'Game',
      'Coins', 'Level', 'Welcome', 'Friends', 'Block', 'Report', 'Favorite', 'Favourite',
      'Sticker', 'Gift', 'Theme', 'Preview', 'Apply', 'Download', 'Copy', 'Garden',
      'Kitchen', 'Inventory', 'Achievements', 'Daily', 'Reward'];
    const encontradas = sospechosas.filter(palabra =>
      new RegExp('\\b' + palabra + '\\b', 'i').test(todo));
    afirmar(!encontradas.length, 'textos en inglés visibles: ' + encontradas.join(', '));
    const ajenos = [[116, 97, 109, 97, 103, 111, 116, 99, 104, 105],
      [112, 111, 107, 101, 109, 111, 110], [110, 101, 111, 112, 101, 116, 115],
      [104, 97, 98, 105, 116, 105, 99, 97],
      [97, 110, 105, 109, 97, 108, 32, 99, 114, 111, 115, 115, 105, 110, 103],
      [115, 116, 97, 114, 100, 101, 119]]
      .map(codigos => String.fromCharCode.apply(null, codigos));
    const domTexto = doc().body.textContent.toLowerCase();
    afirmar(!ajenos.some(nombre => domTexto.includes(nombre) || todo.toLowerCase().includes(nombre)),
      'hay una referencia a otro juego en el DOM');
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

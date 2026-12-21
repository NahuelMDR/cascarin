'use strict';
/*
 * Prueba de humo del modo Editar de Casa y de regalar solo en visita
 * (modo local, sin red).
 *
 * Uso:
 *   node tests/smoke-editar.js
 * Si jsdom no está en el proyecto se busca en NODE_PATH, en la instalación
 * global y en /tmp. No se instala nada en el repo.
 *
 * Flujo: fuera de edición la mascota responde y los objetos no se
 * seleccionan; Editar aparta la mascota y lista «En esta habitación»;
 * la alfombra se elige desde la lista y directamente, se mueve con
 * Mover y tocando el sitio; Terminar y cambiar de pestaña salen de
 * edición; regalar no aparece en Tienda ni en el inventario propio y
 * sí funciona dentro de una visita, con lo tuyo y comprando una pieza.
 * Sin inglés ni referencias a otros juegos y sin errores de consola.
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
  console.error('  NODE_PATH=/tmp/cascarin-test/node_modules node tests/smoke-ux.js');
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

async function crearYEclosionar() {
  pulsar(await esperarA(() => $('#create-btn')), '#create-btn');
  for (let i = 0; i < 15 && !(leerPartida() && leerPartida().pet.hatched); i++) {
    const huevo = $('#egg');
    if (!huevo) break;
    huevo.click();
    await esperar(60);
  }
  afirmar(leerPartida() && leerPartida().pet.hatched, 'no nace la mascota');
  anotarTexto();
}
async function partidaNueva() {
  dom.window.close();
  afirmar(await arrancar(null), 'la app no pinta en la partida nueva');
  await crearYEclosionar();
}
function totalDecor(id) {
  const p = leerPartida();
  const puestas = (p.home.rooms || []).reduce((n, r) =>
    n + r.placed.filter(o => o.decorId === id).length, 0);
  return (p.home.inventory[id] || 0) + puestas;
}
async function comprar(selector, que) {
  const boton = $(selector + ':not([disabled])');
  afirmar(boton, 'falta botón de compra: ' + que + ' (' + selector + ')');
  const monedasAntes = leerPartida().coins;
  pulsar(boton, que);
  await esperar(150);
  afirmar(leerPartida().coins < monedasAntes, que + ' no descuenta monedas');
  anotarTexto();
  return boton.dataset.buy;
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
  console.log('Prueba de humo del modo Editar y regalar en visita (modo local, sin red)\n');
  afirmar(await arrancar(null), 'la app no pinta al arrancar');

  await paso('crear y eclosionar', async () => {
    await crearYEclosionar();
    await recargar(partida => {
      partida.coins = 9999;
      partida.tutorials = { inicio: true, jugar: true, tienda: true, huerto: true,
        casa: true, ficha: true, visitas: true, casaGift: true };
    });
    return 'partida lista con tutoriales vistos';
  });

  const alfombra = () => $('#tab-casa .placed-item[data-decor="alfombra-olas"]');
  const datosAlfombra = () => colocadas().find(o => o.decorId === 'alfombra-olas');

  await paso('fuera de edición: mascota tocable y objetos sin seleccionar', async () => {
    await irA('casa');
    afirmar($('#tab-casa [data-casa-edit]') &&
      /Editar habitación/.test($('#tab-casa [data-casa-edit]').textContent),
      'falta el botón Editar habitación');
    afirmar(!$('.casa-editing') && !$$('#tab-casa .placed-item.editable').length,
      'sin Editar ya hay objetos editables');
    afirmar(alfombra() && !alfombra().classList.contains('editable'),
      'la alfombra es editable fuera de edición');
    alfombra().click();
    await esperar(100);
    afirmar(!$('.placed-item.selected') && !$('.placed-bar'),
      'tocar la alfombra fuera de edición la selecciona');
    const mascota = $('#tab-casa .pet-touch');
    afirmar(mascota, 'fuera de edición falta la mascota tocable');
    pulsar(mascota, 'tocar la mascota en Casa');
    await esperar(120);
    afirmar($('#tab-casa .bubble') && $('#tab-casa .bubble').textContent.trim(),
      'la mascota no reacciona fuera de edición');
    anotarTexto();
    return 'la habitación se mira y la mascota responde';
  });

  await paso('Editar: mascota apartada y lista con la alfombra', async () => {
    pulsar($('#tab-casa [data-casa-edit]'), 'Editar habitación');
    await esperar(120);
    afirmar($('.casa-editing') && /En esta habitación/.test($('.casa-editing').textContent),
      'Editar no muestra «En esta habitación»');
    afirmar($('[data-casa-edit]') && /Terminar/.test($('[data-casa-edit]').textContent),
      'en edición falta Terminar');
    const mascota = $('#tab-casa .room-pet');
    afirmar(mascota && mascota.classList.contains('editing-pet') &&
      !$('#tab-casa .pet-touch'),
      'en edición la mascota no se aparta o sigue tocable');
    afirmar($$('#tab-casa .placed-item.editable').length === colocadas().length,
      'en edición no todos los objetos son editables');
    const lista = $$('.placed-list-item');
    afirmar(lista.length === colocadas().length,
      'la lista no trae todos los objetos colocados');
    afirmar(lista.some(b => /Alfombra/.test(b.textContent)),
      'la lista no trae la alfombra por su nombre');
    anotarTexto();
    return lista.length + ' objetos en la lista';
  });

  await paso('seleccionar la alfombra desde la lista y moverla', async () => {
    const antes = datosAlfombra();
    const boton = $$('.placed-list-item')
      .find(b => b.dataset.selectPlaced === antes.uid);
    afirmar(boton, 'la alfombra no está en la lista por su uid');
    pulsar(boton, 'alfombra en la lista');
    await esperar(120);
    afirmar(alfombra().classList.contains('selected') && $('.placed-bar'),
      'elegir la alfombra en la lista no la resalta ni abre la mini-barra');
    afirmar($('.placed-list-item.active') &&
      $('.placed-list-item.active').dataset.selectPlaced === antes.uid,
      'la lista no marca activa la alfombra');
    afirmar($('.placed-bar [data-placed-action="move"]') &&
      $('.placed-bar [data-placed-action="size"]') &&
      $('.placed-bar [data-placed-action="flip"]') &&
      $('.placed-bar [data-placed-action="remove"]') &&
      $('.placed-bar [data-placed-action="deselect"]'),
      'la mini-barra no trae Mover/Tamaño/Girar/Guardar/deseleccionar');
    pulsar($('.placed-bar [data-placed-action="move"]'), 'Mover la alfombra');
    await esperar(80);
    simularHabitacion().dispatchEvent(eventoPuntero('click', 90, 240));
    await esperar(150);
    const despues = datosAlfombra();
    afirmar(despues.x !== antes.x || despues.y !== antes.y,
      'Mover y tocar el sitio no mueve la alfombra: ' +
        antes.x + ',' + antes.y + ' -> ' + despues.x + ',' + despues.y);
    afirmar(alfombra().classList.contains('selected'),
      'tras moverla la alfombra deja de estar seleccionada');
    anotarTexto();
    return 'alfombra movida a ' + despues.x + ',' + despues.y;
  });

  await paso('seleccionar la alfombra directamente y Terminar', async () => {
    pulsar($('.placed-bar [data-placed-action="deselect"]'), 'deseleccionar la alfombra');
    await esperar(100);
    afirmar(!$('.placed-bar') && $('.casa-editing'),
      'deseleccionar sale de edición o deja la mini-barra');
    simularHabitacion();
    const el = alfombra();
    el.dispatchEvent(eventoPuntero('pointerdown', 150, 240));
    el.dispatchEvent(eventoPuntero('pointerup', 150, 240));
    await esperar(120);
    afirmar(alfombra().classList.contains('selected') && $('.placed-bar'),
      'tocar la alfombra directamente en edición no la selecciona');
    pulsar($('[data-casa-edit]'), 'Terminar la edición');
    await esperar(120);
    afirmar(!$('.casa-editing') && !$('.placed-bar') &&
      !$$('#tab-casa .placed-item.editable').length && $('#tab-casa .pet-touch'),
      'Terminar no vuelve a mirar la habitación con la mascota tocable');
    anotarTexto();
    return 'directa también, y Terminar limpia la edición';
  });

  await paso('cambiar de pestaña sale de edición', async () => {
    pulsar($('#tab-casa [data-casa-edit]'), 'Editar otra vez');
    await esperar(100);
    afirmar($('.casa-editing'), 'no se entra en edición para probar el cambio');
    await irA('inicio');
    await irA('casa');
    afirmar(!$('.casa-editing') && $('#tab-casa .pet-touch'),
      'al volver a Casa sigue en edición');
    anotarTexto();
    return 'la edición no sobrevive al cambio de pestaña';
  });

  await paso('regalar ausente en Tienda e inventario propio', async () => {
    await irA('tienda');
    await irACategoriaTienda('decoracion', 'planta');
    const detalle = abrirDetalleTienda('decor:planta-flores');
    afirmar(!detalle.querySelector('[data-gift-buy], [data-gift-item]') &&
      !/Regalar/.test(detalle.textContent),
      'el detalle de la Tienda ofrece regalar');
    pulsar($('[data-detail-close]'), 'cerrar detalle');
    await irA('casa');
    await abrirPanelCasa('inventario');
    afirmar(!$('.casa-sheet [data-gift-item]') &&
      !/Regalar/.test($('.casa-sheet').textContent),
      'el inventario propio ofrece regalar');
    anotarTexto();
    return 'ni Tienda ni inventario ofrecen regalar';
  });

  await paso('regalar dentro de la visita: lo tuyo y comprando una pieza', async () => {
    await irA('visitas');
    afirmar(!$('#tab-visitas [data-gift], #tab-visitas [data-gift-buy-visit]'),
      'la lista de Visitas ofrece regalar sin entrar en una visita');
    const vecinos = $$('#tab-visitas [data-visit]');
    afirmar(vecinos.length >= 2, 'vecinos de ejemplo');
    pulsar(vecinos[0], 'visitar al primer vecino');
    afirmar(await esperarA(() => $('.modal [data-gift]')),
      'la visita no ofrece regalar algo tuyo');
    afirmar($('#visit-gift-phrase') && $('#visit-gift-buy-decor') &&
      $('[data-gift-buy-visit]'),
      'la visita no ofrece frase y comprar una pieza para regalar');
    const propio = $('.modal [data-gift]');
    const [tipo, item] = propio.dataset.gift.split(':');
    const enviadosAntes = leerPartida().counters.giftsSent || 0;
    pulsar(propio, 'regalar algo tuyo en la visita');
    await esperar(300);
    afirmar((leerPartida().counters.giftsSent || 0) === enviadosAntes + 1,
      'regalar lo tuyo en la visita no cuenta como enviado');
    afirmar($('.modal .bubble').textContent.includes('regalo'),
      'el anfitrión no reacciona al regalo propio');
    pulsar($('#visit-close'), 'cerrar primera visita');
    await esperar(100);
    const vecinos2 = $$('#tab-visitas [data-visit]');
    pulsar(vecinos2[1], 'visitar al segundo vecino');
    afirmar(await esperarA(() => $('#visit-gift-buy-decor')),
      'la segunda visita no ofrece comprar para regalar');
    $('#visit-gift-buy-decor').value = 'luz-guirnalda';
    const monedasAntes = leerPartida().coins;
    const inventarioAntes = leerPartida().home.inventory['luz-guirnalda'] || 0;
    pulsar($('[data-gift-buy-visit]'), 'comprar guirnalda y regalarla');
    await esperar(300);
    const partida = leerPartida();
    afirmar(partida.coins < monedasAntes, 'comprar para regalar no cobra');
    afirmar((partida.home.inventory['luz-guirnalda'] || 0) === inventarioAntes,
      'la pieza comprada para regalar entra en tu inventario');
    afirmar((partida.counters.giftsSent || 0) === enviadosAntes + 2,
      'el regalo comprado no cuenta como enviado');
    afirmar($('.modal .bubble').textContent.includes('regalo'),
      'el segundo anfitrión no reacciona al regalo comprado');
    pulsar($('#visit-close'), 'cerrar segunda visita');
    await esperar(100);
    anotarTexto();
    return 'regalado ' + tipo + ':' + item + ' y una guirnalda comprada en visita';
  });

  await paso('sin textos en inglés ni referencias a otros juegos', async () => {
    anotarTexto();
    const todo = textosVistos.join('\n');
    const sospechosas = ['Settings', 'Loading', 'Buy', 'Sell', 'Visit', 'Home', 'Shop',
      'Profile', 'Close', 'Save', 'Cancel', 'Delete', 'Edit', 'Play', 'Start', 'Game',
      'Coins', 'Level', 'Welcome', 'Friends', 'Block', 'Report', 'Favorite', 'Favourite',
      'Sticker', 'Gift', 'Theme', 'Preview', 'Apply', 'Download', 'Copy', 'Garden',
      'Kitchen', 'Inventory', 'Achievements', 'Daily', 'Reward', 'Next', 'Skip'];
    const encontradas = sospechosas.filter(palabra =>
      new RegExp('\\b' + palabra + '\\b', 'i').test(todo));
    afirmar(!encontradas.length, 'textos en inglés visibles: ' + encontradas.join(', '));
    const ajenos = [[116, 97, 109, 97, 103, 111, 116, 99, 104, 105],
      [112, 111, 107, 101, 109, 111, 110], [110, 101, 111, 112, 101, 115],
      [104, 97, 98, 105, 116, 105, 99, 97],
      [97, 110, 105, 109, 97, 108, 32, 99, 114, 111, 115, 115, 105, 110, 103],
      [115, 116, 97, 114, 100, 101, 119]]
      .map(codigos => String.fromCharCode.apply(null, codigos));
    const domTexto = doc().body.textContent.toLowerCase();
    afirmar(!ajenos.some(nombre => domTexto.includes(nombre) || todo.toLowerCase().includes(nombre)),
      'hay una referencia a otro juego en el DOM');
  });

  await paso('estado final válido y sin errores de consola', async () => {
    const partida = leerPartida();
    afirmar(partida && partida.home && partida.social, 'partida final sin casa o social');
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

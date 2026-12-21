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
 * Flujo: comprar -> inventario -> poner -> arrastrar y tocar-soltar ->
 * controles (espejo/tamaño/frente) -> retirar -> regalar a un vecino ->
 * aceptar el regalo de ejemplo de la bandeja -> ayudar regando ->
 * comprar para regalar en la Tienda. Sin errores de consola, sin inglés
 * y sin referencias a otros juegos.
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

  await paso('casa: comprar dos veces va al inventario y se ve «Tienes 2»', async () => {
    await irA('casa');
    pulsar($('.slot-tab[data-slot="planta"]'), 'pestaña de plantas del catálogo');
    const tarjeta = () => $('.decor-card[data-decor="planta-flores"]');
    afirmar(tarjeta(), 'falta la tarjeta de la maceta de flores');
    const puestasAntes = leerPartida().home.placed.length;
    pulsar(tarjeta().querySelector('[data-buy-decor]'), 'comprar maceta');
    await esperar(120);
    pulsar(tarjeta().querySelector('[data-buy-decor]'), 'comprar otra maceta');
    await esperar(120);
    const partida = leerPartida();
    afirmar(partida.home.inventory['planta-flores'] === 2,
      'inventario con 2 unidades: ' + JSON.stringify(partida.home.inventory));
    afirmar(partida.home.placed.length === puestasAntes,
      'comprar nunca coloca sola');
    afirmar(tarjeta().textContent.includes('Tienes 2'),
      'el catálogo muestra «Tienes 2»: ' + tarjeta().textContent.trim());
    const inv = $('[data-inventory="planta-flores"]');
    afirmar(inv && inv.textContent.includes('× 2'), 'la rejilla de inventario muestra × 2');
    afirmar(inv.querySelector('img'), 'el inventario pinta el PNG');
    anotarTexto();
    return 'inventario × 2, sin colocar sola';
  });

  let uidPuesta = null;
  await paso('poner desde el inventario y arrastrar con el dedo', async () => {
    const puestasAntes = leerPartida().home.placed.length;
    pulsar($('[data-inventory="planta-flores"] [data-place-decor]'), 'Poner maceta');
    await esperar(150);
    const partida = leerPartida();
    afirmar(partida.home.placed.length === puestasAntes + 1, 'una instancia más puesta');
    afirmar(partida.home.inventory['planta-flores'] === 1, 'consume una del inventario');
    const puesta = partida.home.placed.find(o => o.decorId === 'planta-flores');
    uidPuesta = puesta.uid;
    const item = $('.placed-item[data-uid="' + uidPuesta + '"]');
    afirmar(item && item.classList.contains('selected'), 'queda seleccionada al ponerla');
    afirmar($('.placed-controls'), 'controles del objeto seleccionado visibles');
    // Arrastrar: habitación simulada de 300x300 y gesto de puntero.
    const room = $('.editable-room');
    room.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 300,
      right: 300, bottom: 300, x: 0, y: 0 });
    item.dispatchEvent(eventoPuntero('pointerdown', puesta.x * 3, puesta.y * 3));
    item.dispatchEvent(eventoPuntero('pointermove', 270, 60));
    item.dispatchEvent(eventoPuntero('pointerup', 270, 60));
    await esperar(150);
    const movida = leerPartida().home.placed.find(o => o.uid === uidPuesta);
    afirmar(movida.x > 70 && movida.y < 40,
      'arrastrada a la esquina: ' + movida.x + ',' + movida.y);
    afirmar(movida.x <= 88 && movida.y >= 13, 'con clamp dentro de la habitación');
    anotarTexto();
    return 'puesta y arrastrada a ' + movida.x + '%,' + movida.y + '%';
  });

  await paso('tocar objeto, tocar sitio, controles y retirar', async () => {
    const room = $('.editable-room');
    room.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 300,
      right: 300, bottom: 300, x: 0, y: 0 });
    room.dispatchEvent(eventoPuntero('click', 60, 240));
    await esperar(150);
    let puesta = leerPartida().home.placed.find(o => o.uid === uidPuesta);
    afirmar(puesta.x < 35 && puesta.y > 65,
      'tocar el sitio la suelta ahí: ' + puesta.x + ',' + puesta.y);
    pulsar($('[data-placed-action="flip"]'), 'espejo');
    await esperar(100);
    puesta = leerPartida().home.placed.find(o => o.uid === uidPuesta);
    afirmar(puesta.flip === true, 'espejo aplicado');
    pulsar($('[data-placed-size="grande"]'), 'tamaño grande');
    await esperar(100);
    puesta = leerPartida().home.placed.find(o => o.uid === uidPuesta);
    afirmar(puesta.size === 'grande' && puesta.x >= 17 && puesta.y <= 83,
      'tamaño grande con clamp');
    pulsar($('[data-placed-action="front"]'), 'al frente');
    await esperar(100);
    const partida = leerPartida();
    puesta = partida.home.placed.find(o => o.uid === uidPuesta);
    afirmar(puesta.z === Math.max(...partida.home.placed.map(o => o.z)), 'traída al frente');
    pulsar($('[data-placed-action="remove"]'), 'retirar al inventario');
    await esperar(120);
    const tras = leerPartida();
    afirmar(!tras.home.placed.some(o => o.uid === uidPuesta), 'ya no está puesta');
    afirmar(tras.home.inventory['planta-flores'] === 2, 'vuelve al inventario sin perderse');
    anotarTexto();
    return 'espejo, tamaño, frente y retirada';
  });

  await paso('regalar decoración a un vecino desde el inventario', async () => {
    pulsar($('[data-inventory="planta-flores"] [data-gift-item]'), 'Regalar maceta');
    const modal = await esperarA(() => $('#gift-send'));
    afirmar(modal, 'modal de regalo con amigo y frase');
    afirmar($('#gift-friend') && $('#gift-phrase') && $('#gift-code'),
      'amigo de la lista o por código, y frase cerrada');
    anotarTexto();
    pulsar($('#gift-send'), 'enviar regalo');
    await esperar(250);
    const partida = leerPartida();
    afirmar(partida.home.inventory['planta-flores'] === 1, 'pierde la unidad regalada');
    afirmar(partida.counters.giftsSent === 1, 'contador de regalos enviados');
    afirmar(!$('#gift-send'), 'el modal se cierra tras enviar');
    afirmar(partida.social.guestbook.length >= 1, 'el vecino devuelve el gesto al libro');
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

  await paso('tienda: comprar para regalar va directo a su bandeja', async () => {
    await irA('tienda');
    const boton = $('[data-gift-buy="luz-guirnalda"]');
    afirmar(boton, 'botón «Comprar para regalar» en decoración');
    afirmar($('#tab-tienda').textContent.includes('Tienes'),
      'la tienda muestra «Tienes N»');
    anotarTexto();
    pulsar(boton, 'comprar guirnalda para regalar');
    afirmar(await esperarA(() => $('#gift-send')), 'modal de regalo desde la tienda');
    // Segundo amigo de la lista (al primero ya le regalamos hoy).
    const selector = $('#gift-friend');
    if (selector.options.length > 1) selector.selectedIndex = 1;
    const monedasAntes = leerPartida().coins;
    const inventarioAntes = leerPartida().home.inventory['luz-guirnalda'] || 0;
    pulsar($('#gift-send'), 'enviar regalo comprado');
    await esperar(300);
    const partida = leerPartida();
    afirmar(partida.coins < monedasAntes, 'paga la pieza');
    afirmar((partida.home.inventory['luz-guirnalda'] || 0) === inventarioAntes,
      'no entra en tu inventario');
    afirmar(partida.counters.giftsSent === 2, 'segundo regalo del día');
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

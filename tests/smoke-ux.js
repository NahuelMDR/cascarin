'use strict';
/*
 * Prueba de humo UX de Cascarín: Casa simplificada, tutorial guiado,
 * hojas inferiores, mini-barra y Tienda por categorías (modo local).
 *
 * Uso:
 *   node tests/smoke-ux.js
 * Si jsdom no está en el proyecto se busca en NODE_PATH, en la instalación
 * global y en /tmp. No se instala nada en el repo.
 *
 * Flujo: tutorial completo y repetido sin duplicar el regalo, saltarlo
 * en partida nueva sin que reaparezca, paneles exclusivos, modo Editar
 * con lista de objetos, poner y mini-barra, comprar en cada categoría
 * de la Tienda, vender desde el detalle sin ofrecer regalar fuera de
 * una visita e inventario vacío que guía a la tienda. Sin inglés
 * ni referencias a otros juegos y sin errores de consola.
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
  console.log('Prueba de humo UX de Cascarín (modo local, sin red)\n');
  afirmar(await arrancar(null), 'la app no pinta al arrancar');

  await paso('crear, eclosionar e Inicio sin controles de casa', async () => {
    await crearYEclosionar();
    await recargar(partida => { partida.coins = 9999; });
    await irA('inicio');
    afirmar($('#tab-inicio .room .placed-item'), 'Inicio no muestra la habitación');
    afirmar(!$('#tab-inicio [data-casa-panel]'), 'Inicio trae botones de Casa');
    afirmar(!$('#tab-inicio .casa-sheet'), 'Inicio trae una hoja de Casa');
    afirmar(!$('#tab-inicio .placed-bar'), 'Inicio trae la mini-barra de objeto');
    afirmar(!$('#tab-inicio [data-place-decor]'), 'Inicio permite poner objetos');
    afirmar($('#tab-inicio .tutorial[data-tutorial-id="inicio"]'),
      'Inicio no muestra su propio tutorial la primera vez');
    pulsar($('#tab-inicio [data-tutorial-skip]'), 'Saltar el tutorial de Inicio');
    await esperar(80);
    afirmar(!$('#tab-inicio .tutorial') && leerPartida().tutorials.inicio === true,
      'saltar el tutorial de Inicio no lo marca como visto');
    afirmar(!$$('#tab-inicio .placed-item.editable').length,
      'los objetos de Inicio son editables');
    afirmar(leerPartida().tutorials.casa === false, 'el tutorial ya viene marcado');
    return 'Inicio limpio, su tutorial saltado y el de Casa pendiente';
  });

  await paso('casa primera vez: tutorial de 7 pasos con modo Editar', async () => {
    await irA('casa');
    const botones = $$('#tab-casa .casa-actions [data-casa-panel]');
    afirmar(botones.map(b => b.dataset.casaPanel).join(',') ===
      'inventario,temas,ambientes,carcasa', 'Casa no tiene sus 4 botones');
    afirmar($('#tab-casa [data-casa-help]'), 'falta la ayuda «?»');
    afirmar($('#tab-casa [data-casa-edit]') &&
      /Editar habitación/.test($('#tab-casa [data-casa-edit]').textContent),
      'falta el botón Editar habitación');
    afirmar(!$('#tab-casa .placed-item.editable') &&
      $('#tab-casa .pet-touch'),
      'fuera de edición los objetos se seleccionan o la mascota no responde');
    const pasoActual = n => {
      const t = $('.tutorial');
      afirmar(t, 'el tutorial desaparece en el paso ' + n);
      afirmar(t.textContent.includes('Paso ' + n + ' de 7'),
        'se esperaba el paso ' + n + ' de 7: ' + t.textContent.trim());
      anotarTexto();
      return t;
    };
    let t = pasoActual(1);
    afirmar(/habitación/.test(t.textContent), 'paso 1 no habla de la habitación');
    afirmar($('[data-tutorial="habitacion"]'), 'paso 1 sin habitación que resaltar');
    afirmar(totalDecor('planta-helecho') === 1,
      'sin objeto libre, el tutorial no regala el helecho de práctica');
    afirmar(leerPartida().tutorials.casaGift === true &&
      leerPartida().tutorials.casa === false, 'marcas del tutorial inesperadas al empezar');
    pulsar($('[data-tutorial-next]'), 'Siguiente al paso 2');
    t = pasoActual(2);
    afirmar(/Editar/.test(t.textContent) && /aparta/.test(t.textContent),
      'paso 2 no enseña el botón Editar: ' + t.textContent.trim());
    afirmar($('[data-casa-edit]'), 'paso 2 sin botón Editar que resaltar');
    pulsar($('[data-tutorial-next]'), 'Siguiente al paso 3');
    t = pasoActual(3);
    afirmar(/Inventario/.test(t.textContent) && /helecho/.test(t.textContent),
      'paso 3 no anuncia el inventario y el helecho: ' + t.textContent.trim());
    afirmar($('.casa-sheet .casa-sheet-tab.active[data-casa-panel="inventario"]'),
      'paso 3 no abre la hoja de Inventario');
    pulsar($('[data-tutorial-next]'), 'Siguiente al paso 4');
    t = pasoActual(4);
    afirmar($('[data-tutorial="poner"]'), 'paso 4 sin botón Poner que resaltar');
    afirmar(/modo Editar/.test(t.textContent), 'paso 4 no avisa del modo Editar');
    pulsar($('[data-tutorial-next]'), 'Siguiente al paso 5');
    t = pasoActual(5);
    afirmar(!$('.casa-sheet'), 'paso 5 deja la hoja abierta');
    afirmar($('.casa-editing') && $('[data-tutorial="en-esta-habitacion"]'),
      'paso 5 no entra en modo Editar con su lista');
    afirmar($$('.placed-list-item').length === colocadas().length,
      'la lista no trae todos los objetos de la habitación');
    afirmar($('.placed-item.selected[data-decor="alfombra-olas"]'),
      'paso 5 no selecciona la alfombra desde la lista');
    afirmar(/alfombra/.test(t.textContent), 'paso 5 no explica elegir la alfombra');
    pulsar($('[data-tutorial-next]'), 'Siguiente al paso 6');
    t = pasoActual(6);
    afirmar($('.placed-bar'), 'paso 6 sin mini-barra');
    afirmar(/Terminar/.test(t.textContent), 'paso 6 no explica Terminar');
    pulsar($('[data-tutorial-next]'), 'Siguiente al paso 7');
    t = pasoActual(7);
    afirmar(/Temas y Ambientes/.test(t.textContent), 'paso 7 no habla de Temas y Ambientes');
    afirmar($('[data-tutorial-next]').textContent.trim() === 'Terminar',
      'el último paso no dice Terminar');
    pulsar($('[data-tutorial-next]'), 'Terminar el tutorial');
    await esperar(120);
    afirmar(!$('.tutorial'), 'el tutorial sigue tras Terminar');
    afirmar(!$('.casa-sheet') && !$('.placed-bar') && !$('.casa-editing'),
      'tras el tutorial queda hoja, mini-barra o edición abierta');
    afirmar($('#tab-casa .pet-touch') && !$('#tab-casa .placed-item.editable'),
      'tras el tutorial la mascota no vuelve a responder');
    afirmar(leerPartida().tutorials.casa === true, 'terminar no marca el tutorial');
    await irA('inicio');
    await irA('casa');
    afirmar(!$('.tutorial'), 'el tutorial reaparece al volver a Casa');
    return '7 pasos, Editar con lista, helecho único y no reaparece';
  });

  await paso('repetir el tutorial desde «?» sin duplicar el regalo', async () => {
    pulsar($('[data-casa-help]'), 'ayuda «?» de Casa');
    await esperar(100);
    afirmar($('.tutorial') && $('.tutorial').textContent.includes('Paso 1 de 7'),
      '«?» no repite el tutorial desde el paso 1');
    afirmar(totalDecor('planta-helecho') === 1,
      'repetir el tutorial duplica el helecho: ' + totalDecor('planta-helecho'));
    await saltarTutorialCasa();
    afirmar(totalDecor('planta-helecho') === 1, 'saltar la repetición duplica el helecho');
    return 'repetible y sin farmeo';
  });

  await paso('partida nueva: saltar el tutorial y no reaparece tras recargar', async () => {
    await partidaNueva();
    await irA('casa');
    afirmar($('.tutorial'), 'en la partida nueva no sale el tutorial');
    afirmar(totalDecor('planta-helecho') === 1, 'la partida nueva no recibe su helecho');
    await saltarTutorialCasa();
    await recargar(partida => { partida.coins = 9999; });
    await irA('casa');
    afirmar(!$('.tutorial'), 'el tutorial saltado reaparece tras recargar');
    afirmar(totalDecor('planta-helecho') === 1, 'recargar duplica el helecho');
    return 'saltado una vez y marcado';
  });

  await paso('paneles de Casa exclusivos: abrir, cambiar y cerrar', async () => {
    await abrirPanelCasa('inventario');
    pulsar($('.casa-sheet [data-casa-panel="temas"]'), 'cambiar a Temas desde la hoja');
    await esperar(100);
    afirmar($$('.casa-sheet').length === 1 &&
      $('.casa-sheet-tab.active[data-casa-panel="temas"]'),
      'cambiar de panel deja dos hojas o la equivocada');
    afirmar($$('.theme-card[data-theme]').length === 3, 'Temas no muestra sus 3 tarjetas');
    await abrirPanelCasa('ambientes');
    afirmar($('[data-save-ambient="1"]') && $('#postal-download'),
      'Ambientes no trae guardar ni postal');
    await abrirPanelCasa('carcasa');
    afirmar($('[data-shell-color]') && $('[data-shell-pattern]') &&
      $('[data-shell-sticker]') && $('#shell-visible'),
      'Carcasa no trae color, dibujo, pegatina y mostrar/ocultar');
    pulsar($('[data-casa-close]'), 'Cerrar la hoja');
    await esperar(80);
    afirmar(!$('.casa-sheet'), 'Cerrar no cierra la hoja');
    await abrirPanelCasa('inventario');
    pulsar($('#tab-casa .casa-actions [data-casa-panel="inventario"]'),
      'pulsar Inventario otra vez');
    await esperar(80);
    afirmar(!$('.casa-sheet'), 'pulsar el botón activo no cierra su hoja');
    return 'una hoja cada vez';
  });

  await paso('poner desde el inventario y mini-barra completa', async () => {
    await abrirPanelCasa('inventario');
    const tarjeta = $('[data-inventory="planta-helecho"]');
    afirmar(tarjeta, 'falta el helecho en el inventario');
    pulsar(tarjeta.querySelector('[data-place-decor="planta-helecho"]'), 'Poner el helecho');
    await esperar(150);
    const puesta = colocadas().find(o => o.decorId === 'planta-helecho');
    afirmar(puesta, 'el helecho no queda puesto');
    afirmar(!$('.casa-sheet'), 'poner no cierra la hoja');
    afirmar($('.placed-item.selected[data-uid="' + puesta.uid + '"]'),
      'el helecho puesto no queda seleccionado');
    for (const accion of ['move', 'size', 'flip', 'remove', 'more']) {
      afirmar($('.placed-bar [data-placed-action="' + accion + '"]'),
        'la mini-barra no trae «' + accion + '»');
    }
    const actual = () => colocadas().find(o => o.uid === puesta.uid);
    afirmar(actual().size === 'mediano', 'tamaño inicial inesperado: ' + actual().size);
    pulsar($('[data-placed-action="size"]'), 'Tamaño');
    await esperar(100);
    afirmar(actual().size === 'grande', 'Tamaño no pasa a grande');
    pulsar($('[data-placed-action="flip"]'), 'Girar');
    await esperar(100);
    afirmar(actual().flip === true, 'Girar no aplica el espejo');
    pulsar($('[data-placed-action="more"]'), 'Más');
    await esperar(80);
    pulsar($('[data-placed-action="front"]'), 'Frente');
    await esperar(100);
    afirmar(actual().z === Math.max(...colocadas().map(o => o.z)),
      'Frente no lo trae delante');
    if (!$('[data-placed-action="back"]')) {
      pulsar($('[data-placed-action="more"]'), 'Más otra vez');
      await esperar(80);
    }
    pulsar($('[data-placed-action="back"]'), 'Atrás');
    await esperar(100);
    afirmar(actual().z === Math.min(...colocadas().map(o => o.z)),
      'Atrás no lo manda detrás');
    if (!$('[data-placed-size="pequeno"]')) {
      pulsar($('[data-placed-action="more"]'), 'Más para tamaños');
      await esperar(80);
    }
    pulsar($('[data-placed-size="pequeno"]'), 'tamaño pequeño directo');
    await esperar(100);
    afirmar(actual().size === 'pequeno', 'el tamaño directo pequeño no se aplica');
    pulsar($('[data-placed-action="move"]'), 'Mover');
    await esperar(80);
    afirmar($('.casa-hint'), 'Mover no muestra la pista');
    simularHabitacion().dispatchEvent(eventoPuntero('click', 240, 60));
    await esperar(150);
    afirmar(actual().x > 70 && actual().y < 35,
      'Mover + tocar sitio no lo suelta ahí: ' + actual().x + ',' + actual().y);
    afirmar(!$('.casa-hint'), 'la pista sigue tras soltar');
    const antes = { x: actual().x, y: actual().y };
    simularHabitacion().dispatchEvent(eventoPuntero('click', 30, 270));
    await esperar(120);
    afirmar(actual().x === antes.x && actual().y === antes.y,
      'tocar fuera sin Mover ha movido el objeto');
    afirmar(!$('.placed-bar') && !$('.placed-item.selected'),
      'tocar fuera no deselecciona');
    $('.placed-item[data-uid="' + puesta.uid + '"]').focus();
    await esperar(100);
    afirmar($('.placed-bar'), 'al reseleccionar no vuelve la mini-barra');
    pulsar($('[data-placed-action="remove"]'), 'Guardar');
    await esperar(120);
    afirmar(!colocadas().some(o => o.uid === puesta.uid),
      'Guardar no retira el objeto');
    afirmar(leerPartida().home.inventory['planta-helecho'] === 1,
      'Guardar no devuelve el helecho al inventario');
    afirmar(!$('.placed-bar'), 'la mini-barra sigue tras Guardar');
    afirmar($('.casa-editing'), 'poner desde el inventario no entra en modo Editar');
    pulsar($('[data-casa-edit]'), 'Terminar la edición');
    await esperar(100);
    afirmar(!$('.casa-editing') && !$$('#tab-casa .placed-item.editable').length &&
      $('#tab-casa .pet-touch'),
      'Terminar no sale de edición o la mascota no responde');
    anotarTexto();
    return 'tamaño, girar, frente/atrás, mover, deseleccionar, guardar y Terminar';
  });

  await paso('tienda: categorías, comprar en cada una y categoría recordada', async () => {
    await irA('tienda');
    const cats = $$('#tab-tienda [data-tienda-cat]');
    afirmar(cats.map(b => b.dataset.tiendaCat).join(',') ===
      'hoy,comida,semillas,cocina,decoracion,accesorios',
      'categorías de tienda inesperadas: ' + cats.map(b => b.dataset.tiendaCat).join(','));
    // Hoy: especial (y oferta) comprables.
    await irACategoriaTienda('hoy');
    afirmar(/Especial de hoy/.test($('#tab-tienda').textContent),
      'Hoy no anuncia el especial');
    const especialesAntes = Object.values(leerPartida().inventory.specials)
      .reduce((a, n) => a + n, 0);
    await comprar('#tab-tienda [data-buy^="special:"]', 'comprar el especial de Hoy');
    afirmar(Object.values(leerPartida().inventory.specials).reduce((a, n) => a + n, 0) ===
      especialesAntes + 1, 'el especial comprado no llega a la mochila');
    // Comida.
    await irACategoriaTienda('comida');
    const comidaAntes = leerPartida().inventory.food;
    await comprar('#tab-tienda [data-buy="basic:food"]', 'comprar comida');
    afirmar(leerPartida().inventory.food === comidaAntes + 1, 'la comida no llega');
    afirmar($$('#tab-tienda [data-shop-detail^="special:"]').length === 3,
      'Comida no muestra los 3 platos especiales');
    // Semillas: la primera con stock hoy.
    await irACategoriaTienda('semillas');
    const semillasAntes = Object.values(leerPartida().inventory.seeds)
      .reduce((a, n) => a + n, 0);
    await comprar('#tab-tienda [data-buy^="seed:"]', 'comprar una semilla con stock');
    afirmar(Object.values(leerPartida().inventory.seeds).reduce((a, n) => a + n, 0) ===
      semillasAntes + 1, 'la semilla no llega');
    afirmar($('#tab-tienda [data-shop-detail="basic:fertilizer"]'),
      'Semillas no muestra el abono');
    // Cocina: ingrediente del día comprable y platos cocinados.
    await irACategoriaTienda('cocina');
    afirmar(/Ingredientes de hoy/.test($('#tab-tienda').textContent) &&
      /Tus platos cocinados/.test($('#tab-tienda').textContent),
      'Cocina no separa ingredientes y platos');
    const ingAntes = Object.values(leerPartida().inventory.ingredients)
      .reduce((a, n) => a + n, 0);
    await comprar('#tab-tienda [data-buy^="ingredient:"]', 'comprar un ingrediente');
    afirmar(Object.values(leerPartida().inventory.ingredients).reduce((a, n) => a + n, 0) ===
      ingAntes + 1, 'el ingrediente no llega');
    // Decoración: va al inventario, no se coloca sola.
    await irACategoriaTienda('decoracion', 'planta');
    const puestasAntes = colocadas().length;
    const macetasAntes = leerPartida().home.inventory['planta-flores'] || 0;
    await comprar('#tab-tienda [data-buy="decor:planta-flores"]', 'comprar decoración');
    afirmar((leerPartida().home.inventory['planta-flores'] || 0) === macetasAntes + 1,
      'la decoración no llega al inventario de Casa');
    afirmar(colocadas().length === puestasAntes,
      'comprar decoración la coloca sola');
    // Accesorios: para la mascota y para la carcasa.
    await irACategoriaTienda('accesorios');
    afirmar($$('#tab-tienda [data-shop-detail^="accessory:"]').length === 6,
      'Accesorios no muestra los 6 accesorios');
    afirmar($('#tab-tienda [data-shop-detail^="shell-pattern:"]') &&
      $('#tab-tienda [data-shop-detail^="shell-sticker:"]'),
      'Accesorios no muestra dibujos y pegatinas de carcasa');
    await comprar('#tab-tienda [data-buy="accessory:flor"]', 'comprar un accesorio');
    afirmar(leerPartida().inventory.accessories.includes('flor'),
      'el accesorio no llega a la mochila');
    // La categoría se recuerda en la sesión al salir y volver.
    await irA('inicio');
    await irA('tienda');
    afirmar($('#tab-tienda [data-tienda-cat="accesorios"].active'),
      'la categoría Accesorios no se recuerda al volver a Tienda');
    await irA('casa');
    afirmar(!$('.tutorial'), 'el tutorial reaparece al pasar por Casa');
    await irA('tienda');
    afirmar($('#tab-tienda [data-tienda-cat="accesorios"].active'),
      'la categoría no se recuerda tras pasar por Casa');
    return 'Hoy, Comida, Semillas, Cocina, Decoración y Accesorios';
  });

  await paso('detalle de tienda: vender donde aplica y nunca regalar', async () => {
    await irACategoriaTienda('decoracion', 'planta');
    let detalle = abrirDetalleTienda('decor:planta-flores');
    afirmar(detalle.querySelector('[data-detail-place]') &&
      detalle.querySelector('[data-detail-preview]'),
      'el detalle de decoración no trae Poner en casa y Vista previa');
    afirmar(!detalle.querySelector('[data-gift-buy], [data-gift-item]') &&
      !/Regalar/.test(detalle.textContent),
      'el detalle de decoración ofrece regalar fuera de una visita');
    const venta = detalle.querySelector('[data-detail-sell]');
    afirmar(venta, 'el detalle no ofrece vender uno');
    const monedasAntes = leerPartida().coins;
    const invAntes = leerPartida().home.inventory['planta-flores'];
    pulsar(venta, 'vender uno desde el detalle');
    await esperar(150);
    afirmar(leerPartida().coins > monedasAntes &&
      (leerPartida().home.inventory['planta-flores'] || 0) === invAntes - 1,
      'vender desde el detalle no suma monedas ni resta inventario');
    afirmar($('.modal.shop-detail'), 'el detalle no se refresca tras vender');
    afirmar(!$('.modal.shop-detail [data-gift-buy], .modal.shop-detail [data-gift-item]'),
      'al refrescar el detalle aparece regalar');
    $('[data-detail-close]').click();
    // Comida: vender en el detalle, sin regalar.
    await irACategoriaTienda('comida');
    detalle = abrirDetalleTienda('basic:food');
    afirmar(!detalle.querySelector('[data-gift-item]') &&
      !/Regalar/.test(detalle.textContent),
      'el detalle de comida ofrece regalar fuera de una visita');
    const comidaAntes = leerPartida().inventory.food;
    const monedasComida = leerPartida().coins;
    pulsar(detalle.querySelector('[data-detail-sell]'), 'vender una comida');
    await esperar(150);
    afirmar(leerPartida().inventory.food === comidaAntes - 1 &&
      leerPartida().coins > monedasComida, 'vender comida desde el detalle falla');
    $('[data-detail-close]').click();
    // Semilla poseída: vender en el detalle, sin regalar.
    await irACategoriaTienda('semillas');
    const semilla = Object.entries(leerPartida().inventory.seeds)
      .find(([, n]) => n > 0);
    afirmar(semilla, 'no hay semilla poseída para su detalle');
    detalle = abrirDetalleTienda('seed:' + semilla[0]);
    afirmar(detalle.querySelector('[data-detail-sell]') &&
      !detalle.querySelector('[data-gift-item]') &&
      !/Regalar/.test(detalle.textContent),
      'el detalle de semilla ofrece regalar o no ofrece vender');
    $('[data-detail-close]').click();
    anotarTexto();
    return 'ventas desde el detalle y ningún Regalar en la Tienda';
  });

  await paso('inventario vacío guía a la tienda; sin objeto libre, el tutorial también', async () => {
    // Inventario de decoración vacío y tutorial ya visto: guía a la tienda.
    await recargar(partida => {
      partida.home.inventory = {};
      partida.tutorials = { inicio: true, jugar: true, tienda: true, huerto: true,
        casa: true, ficha: true, visitas: true, casaGift: true };
    });
    await irA('casa');
    afirmar(!$('.tutorial'), 'con el tutorial visto no debe salir la guía');
    await abrirPanelCasa('inventario');
    // Las piezas iniciales del fondo siempre están (normalize las
    // conserva), pero no hay ningún objeto libre que poner: al filtrar
    // por Plantas el inventario queda vacío y guía a la tienda.
    afirmar(!$$('.casa-sheet [data-inventory]').some(c =>
      !['pared-crema', 'suelo-madera', 'ventana-sol'].includes(c.dataset.inventory)),
      'quedan objetos libres en el inventario supuestamente vacío');
    pulsar($('.casa-sheet [data-filter="planta"]'), 'filtrar inventario por Plantas');
    await esperar(80);
    afirmar(/Aquí no hay nada/.test($('.casa-sheet').textContent),
      'el inventario vacío no lo dice');
    pulsar($('[data-go-shop-decor]'), 'Ir a la tienda desde el inventario vacío');
    await esperar(120);
    afirmar(!$('#tab-tienda').hidden &&
      $('#tab-tienda [data-tienda-cat="decoracion"].active'),
      'Ir a la tienda no abre Tienda→Decoración');
    // Sin objeto libre y regalo ya entregado: el paso 4 guía a la tienda.
    await recargar(partida => {
      partida.home.inventory = { 'pared-crema': 1 };
      partida.tutorials = { inicio: true, jugar: true, tienda: true, huerto: true,
        casa: false, ficha: true, visitas: true, casaGift: true };
    });
    await irA('casa');
    afirmar($('.tutorial'), 'sin ver el tutorial no sale la guía');
    afirmar(totalDecor('planta-helecho') === 0,
      'con el regalo ya entregado se duplica el helecho');
    pulsar($('[data-tutorial-next]'), 'paso 2 del tutorial');
    pulsar($('[data-tutorial-next]'), 'paso 3 del tutorial');
    pulsar($('[data-tutorial-next]'), 'paso 4 del tutorial');
    await esperar(100);
    afirmar($('.tutorial').textContent.includes('Paso 4 de 7'),
      'no se llega al paso 4: ' + $('.tutorial').textContent.trim());
    afirmar($('[data-tutorial-shop]'),
      'sin objeto libre el paso 4 no ofrece Ir a la tienda');
    pulsar($('[data-tutorial-shop]'), 'Ir a la tienda desde el tutorial');
    await esperar(120);
    afirmar(!$('#tab-tienda').hidden &&
      $('#tab-tienda [data-tienda-cat="decoracion"].active'),
      'el tutorial no lleva a Tienda→Decoración');
    afirmar(leerPartida().tutorials.casa === true,
      'ir a la tienda desde el tutorial no lo marca como visto');
    anotarTexto();
    return 'vacío y sin objeto libre, a la tienda';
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
    afirmar(!encontradas.length,
      'textos en inglés visibles: ' + encontradas.join(', '));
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

  await paso('estado final guardado válido y sin errores de consola', async () => {
    const partida = leerPartida();
    afirmar(partida && partida.home && partida.shell && partida.tutorials,
      'la partida final no tiene home, shell y tutorials');
    afirmar(!errores.length, errores.length + ' error(es): ' +
      errores.slice(0, 5).join(' · '));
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

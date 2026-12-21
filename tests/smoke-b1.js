'use strict';
/*
 * Prueba de humo del paquete B1 de Cascarín (casa, carcasa, tienda y visitas).
 *
 * Uso:
 *   node tests/smoke-b1.js
 * Si jsdom no está en el proyecto, se busca en NODE_PATH, en la instalación
 * global y en /tmp (p. ej. /tmp/cascarin-test/node_modules/jsdom). No se
 * instala nada en el repo. Si no aparece, ejecútalo así, apuntando a donde
 * tengas jsdom instalado fuera del repo:
 *   NODE_PATH=/tmp/cascarin-test/node_modules node tests/smoke-b1.js
 *
 * Carga index.html y sus JS locales en orden, sin red: el CDN externo se
 * sustituye por un objeto vacío y la configuración con marcadores deja la
 * app en modo local. Cualquier error de consola o de ventana hace fallar.
 */
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const CLAVE_PARTIDA = 'cascarin-partida-v1';

// ---------- Localizar jsdom sin instalar nada en el repo ----------
function cargarJsdom() {
  const candidatos = ['jsdom'];
  for (const dir of (process.env.NODE_PATH || '').split(path.delimiter)) {
    if (dir) candidatos.push(path.join(dir, 'jsdom'));
  }
  candidatos.push(
    '/usr/lib/node_modules/jsdom',
    '/usr/local/lib/node_modules/jsdom',
    '/tmp/cascarin-test/node_modules/jsdom'
  );
  try {
    for (const nombre of fs.readdirSync('/tmp')) {
      candidatos.push(path.join('/tmp', nombre, 'node_modules', 'jsdom'));
    }
  } catch (e) { /* /tmp ilegible: se sigue con el resto */ }
  for (const candidato of candidatos) {
    try { return require(candidato); } catch (e) { /* siguiente */ }
  }
  return null;
}
const jsdom = cargarJsdom();
if (!jsdom) {
  console.error('✗ No se encontró jsdom (ni local, ni global, ni en /tmp).');
  console.error('  Instálalo fuera del repo y ejecútalo con NODE_PATH, por ejemplo:');
  console.error('  NODE_PATH=/tmp/cascarin-test/node_modules node tests/smoke-b1.js');
  process.exit(2);
}
const { JSDOM, VirtualConsole } = jsdom;

// ---------- Registro de pasos ----------
const resultados = [];
const errores = [];        // errores de consola / ventana: hacen fallar
const avisos = [];         // alert() capturados, sirven como mensajes
const textosVistos = [];   // texto visible de cada pantalla recorrida
let dom = null;            // ventana actual (se recrea al «recargar»)

function afirmar(condicion, mensaje) {
  if (!condicion) throw new Error(mensaje);
}
const esperar = ms => new Promise(r => setTimeout(r, ms));
async function esperarA(fn, descripcion, limite = 2500) {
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

// ---------- Utilidades sobre la ventana actual ----------
const doc = () => dom.window.document;
const $ = sel => doc().querySelector(sel);
const $$ = sel => Array.from(doc().querySelectorAll(sel));
function leerPartida() {
  const crudo = dom.window.localStorage.getItem(CLAVE_PARTIDA);
  if (!crudo) return null;
  try { return JSON.parse(crudo); } catch (e) { return null; }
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
  afirmar(!el.disabled, que + ' está deshabilitado y no se puede pulsar');
  el.click();
}
function escribir(el, valor, que) {
  afirmar(el, 'falta en el contrato: ' + que);
  el.value = valor;
  el.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  el.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
}
async function irA(tab) {
  const boton = $('.tabbar button[data-tab="' + tab + '"]');
  pulsar(boton, 'botón de pestaña «' + tab + '» (.tabbar button[data-tab])');
  const seccion = await esperarA(() => {
    const s = $('#tab-' + tab);
    return s && !s.hidden && s.textContent.trim() ? s : null;
  }, 'sección #tab-' + tab);
  afirmar(seccion, 'la sección #tab-' + tab + ' no se pinta al abrir su pestaña');
  anotarTextoVisible();
  return seccion;
}
function textoToast() {
  const t = $('#toast');
  return t && !t.hidden ? t.textContent.trim() : '';
}
function limpiarMensajes() {
  const t = $('#toast');
  if (t) { t.textContent = ''; t.hidden = true; }
  avisos.length = 0;
}
function mensajesNuevos() {
  return [textoToast()].concat(avisos).filter(Boolean).join(' · ');
}
function visibleAprox(el) {
  for (let n = el; n && n !== doc().body; n = n.parentElement) {
    if (n.hidden) return false;
    if (n.style && (n.style.display === 'none' || n.style.visibility === 'hidden')) return false;
    if (n.getAttribute && n.getAttribute('aria-hidden') === 'true') return false;
  }
  return true;
}
function textoVisible() {
  const partes = [];
  const paseo = doc().createTreeWalker(doc().body, dom.window.NodeFilter.SHOW_TEXT);
  let nodo;
  while ((nodo = paseo.nextNode())) {
    const padre = nodo.parentElement;
    if (!padre || /^(SCRIPT|STYLE)$/.test(padre.tagName)) continue;
    if (visibleAprox(padre)) partes.push(nodo.textContent);
  }
  for (const el of $$('[placeholder], [title], [aria-label]')) {
    if (!visibleAprox(el)) continue;
    partes.push(el.getAttribute('placeholder') || '', el.getAttribute('title') || '',
      el.getAttribute('aria-label') || '');
  }
  return partes.join(' ');
}
function anotarTextoVisible() { textosVistos.push(textoVisible()); }
function estable(valor) {
  if (Array.isArray(valor)) return '[' + valor.map(estable).join(',') + ']';
  if (valor && typeof valor === 'object') {
    return '{' + Object.keys(valor).sort()
      .map(k => JSON.stringify(k) + ':' + estable(valor[k])).join(',') + '}';
  }
  return JSON.stringify(valor);
}
// Casa «actual» sin los ambientes guardados ni marcas de tiempo, para comparar.
function casaActual(partida) {
  if (!partida || !partida.home) return null;
  const limpia = JSON.parse(JSON.stringify(partida.home));
  const quitar = obj => {
    if (!obj || typeof obj !== 'object') return;
    for (const k of Object.keys(obj)) {
      if (/ambient|preset|guardad/i.test(k) || /(at|time|fecha|updated|created)$/i.test(k) || k === 'uid' || k === 'nextUid') delete obj[k]; // B1.1: los uids de instancia cambian al cargar
      else quitar(obj[k]);
    }
  };
  quitar(limpia);
  return limpia;
}

// ---------- Nuevo flujo Casa/Tienda (hojas, tutorial, categorías) ----------
async function saltarTutorialCasa() {
  const saltar = $('[data-tutorial-skip]');
  if (!saltar) return false;
  pulsar(saltar, 'botón Saltar del tutorial de Casa');
  const fuera = await esperarA(() => !$('.tutorial') ? true : null, 'tutorial cerrado', 1500);
  afirmar(fuera, 'el tutorial de Casa no se cierra al saltarlo');
  afirmar(leerPartida().tutorials && leerPartida().tutorials.casa === true,
    'saltar el tutorial no lo marca como visto en la partida');
  anotarTextoVisible();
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
  }, 'hoja de ' + panel, 1500);
  afirmar(abierta, 'no se abre solo la hoja «' + panel + '» de Casa');
  anotarTextoVisible();
  return abierta;
}
async function irACategoriaTienda(categoria, tipoDecor) {
  pulsar($('#tab-tienda [data-tienda-cat="' + categoria + '"]'),
    'categoría de tienda «' + categoria + '»');
  const activa = await esperarA(() =>
    $('#tab-tienda [data-tienda-cat="' + categoria + '"].active') ? true : null,
    'categoría activa', 1500);
  afirmar(activa, 'la categoría «' + categoria + '» no queda activa en Tienda');
  if (tipoDecor) {
    pulsar($('#tab-tienda [data-tienda-slot="' + tipoDecor + '"]'),
      'tipo de decoración «' + tipoDecor + '»');
    await esperar(80);
  }
  anotarTextoVisible();
}
function abrirDetalleTienda(clave) {
  const tarjeta = $('#tab-tienda [data-shop-detail="' + clave + '"]');
  afirmar(tarjeta, 'falta la tarjeta de tienda «' + clave + '»');
  tarjeta.click();
  afirmar($('.modal.shop-detail'), 'tocar la tarjeta «' + clave + '» no abre su detalle');
  anotarTextoVisible();
  return $('.modal.shop-detail');
}
function cerrarDetalleTienda() {
  const cerrar = $('[data-detail-close]');
  if (cerrar) cerrar.click();
}

// ---------- Arranque de la app sin red ----------
function arrancar(guardado) {
  const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  // Guiones en orden de aparición: locales tal cual, externos = objeto vacío.
  const guiones = [];
  const reGuion = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = reGuion.exec(html))) {
    const src = (m[1].match(/\bsrc\s*=\s*["']([^"']+)["']/) || [])[1];
    guiones.push(src ? { src } : { codigo: m[2] });
  }
  const sinGuiones = html.replace(reGuion, '');

  const consola = new VirtualConsole();
  consola.on('error', (...args) => errores.push('consola: ' + args.join(' ')));
  consola.on('jsdomError', e => errores.push('ventana: ' + (e.detail && e.detail.message || e.message)));

  dom = new JSDOM(sinGuiones, {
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
      window.alert = texto => avisos.push(String(texto));
      window.prompt = () => '';
      window.URL.createObjectURL = () => 'blob:cascarin-prueba';
      window.URL.revokeObjectURL = () => {};
      window.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
      window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
      window.AudioContext = class {
        createOscillator() { return { connect() {}, start() {}, stop() {}, frequency: {} }; }
        createGain() { return { connect() {}, gain: {} }; }
        get destination() { return {}; }
        resume() { return Promise.resolve(); }
      };
      window.Element.prototype.scrollIntoView = function () {};
      // Lienzo simulado para la postal: contexto que acepta cualquier dibujo.
      const contexto = new Proxy({}, {
        get(objetivo, prop) {
          if (prop === 'measureText') return () => ({ width: 10 });
          if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
            return () => ({ addColorStop() {} });
          }
          if (prop === 'getImageData') return () => ({ data: [] });
          if (prop === 'canvas') return null;
          return typeof prop === 'string' && !(prop in objetivo) ? () => {} : objetivo[prop];
        },
        set(objetivo, prop, valor) { objetivo[prop] = valor; return true; }
      });
      window.HTMLCanvasElement.prototype.getContext = function () { return contexto; };
      window.HTMLCanvasElement.prototype.toDataURL = function () { return 'data:image/png;base64,prueba'; };
      window.HTMLCanvasElement.prototype.toBlob = function (cb) {
        cb(new window.Blob(['postal'], { type: 'image/png' }));
      };
      // Descargas: no navegar de verdad al pulsar un enlace de descarga.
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
      } catch (e) { /* si no se puede, la app debe apañarse */ }
      window.navigator.share = () => Promise.resolve();
      window.document.execCommand = () => true;
      if (guardado) {
        for (const [clave, valor] of Object.entries(guardado)) {
          window.localStorage.setItem(clave, valor);
        }
      }
    }
  });

  for (const guion of guiones) {
    if (guion.src && /^https?:\/\//i.test(guion.src)) {
      dom.window.supabase = {}; // CDN sustituido por un objeto vacío, sin red
      continue;
    }
    const codigo = guion.src
      ? fs.readFileSync(path.join(RAIZ, guion.src), 'utf8')
      : guion.codigo;
    try {
      dom.window.eval(codigo + '\n//# sourceURL=' + (guion.src || 'en-linea'));
    } catch (e) {
      errores.push('al cargar ' + (guion.src || 'guion en línea') + ': ' + e.message);
    }
  }
  return esperarA(() => {
    const inicio = $('#tab-inicio');
    return inicio && inicio.textContent.trim() && $('.tabbar button') ? true : null;
  }, 'primer pintado', 3000);
}
// «Recargar» conservando lo guardado, con opción de retocar la partida.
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
  const pintado = await arrancar(guardado);
  afirmar(pintado, 'la app no pinta tras recargar');
}

// ---------- Datos que se van compartiendo entre pasos ----------
let huecoElegido = null;     // data-slot trabajado en Casa
let decorElegida = null;     // data-decor comprada y aplicada
let casaGuardada = null;     // foto de la casa al guardar el ambiente 1
let vecinoBloqueado = null;  // nombre del vecino bloqueado

const tarjetaDecor = id => $('#tab-tienda [data-shop-detail="decor:' + id + '"]');
const firmaHabitacion = () => {
  const habitacion = $('#tab-casa .room');
  const modal = $('.modal');
  return (habitacion ? habitacion.outerHTML : '') + '|' + (modal ? modal.textContent : '');
};

// Acción de visita con tope diario: la primera vez entra, la segunda avisa.
async function accionConTope(nombre, selector) {
  limpiarMensajes();
  const boton = $(selector);
  pulsar(boton, nombre + ' (' + selector + ') en el modal de visita');
  const entro = await esperarA(() =>
    mensajesNuevos() || ($(selector) && $(selector).disabled) ? true : null, nombre, 1500);
  afirmar(entro, nombre + ': sin respuesta visible la primera vez');
  limpiarMensajes();
  const otraVez = $(selector);
  afirmar(otraVez, nombre + ': el botón desaparece tras usarlo y no puede avisar del tope');
  if (!otraVez.disabled) otraVez.click();
  const aviso = await esperarA(() => {
    const texto = mensajesNuevos();
    if (/ya\b[^.]*\bhoy|tope|mañana|una vez|límite|limite|vuelve|diari/i.test(texto)) return texto;
    if (otraVez.disabled && $('.modal') &&
        /ya (has|dejaste|le)|tope|vuelve mañana/i.test($('.modal').textContent)) {
      return 'botón deshabilitado con aviso en el modal';
    }
    return null;
  }, 'aviso de tope de ' + nombre, 1500);
  afirmar(aviso, nombre + ': el segundo intento el mismo día no avisa del tope' +
    (otraVez.disabled ? ' (solo se deshabilita, sin aviso)' : ''));
  anotarTextoVisible();
  return aviso;
}

async function principal() {
  console.log('Prueba de humo B1 de Cascarín (modo local, sin red)\n');
  const pintado = await arrancar(null);
  afirmar(pintado, 'la app no pinta al arrancar');

  await paso('contrato: pestañas y secciones', async () => {
    const esperadas = ['inicio', 'casa', 'jugar', 'tienda', 'huerto', 'ficha', 'visitas'];
    for (const tab of esperadas) {
      afirmar($('.tabbar button[data-tab="' + tab + '"]'),
        'falta el botón de pestaña «' + tab + '»');
      afirmar($('#tab-' + tab), 'falta la sección #tab-' + tab);
    }
    return esperadas.join(', ');
  });

  await paso('crear cascarín y eclosionar a toques', async () => {
    const crear = await esperarA(() => $('#create-btn'), 'botón de crear', 1500);
    afirmar(crear, 'falta #create-btn para crear el cascarín');
    if ($('#create-name')) escribir($('#create-name'), 'Pipo', '#create-name');
    pulsar(crear, '#create-btn');
    const huevo = await esperarA(() => $('#egg'), 'huevo #egg', 1500);
    afirmar(huevo, 'tras crear no aparece el huevo #egg');
    let toques = 0;
    while (toques < 15) {
      const partida = leerPartida();
      if (partida && partida.pet && partida.pet.hatched) break;
      const actual = $('#egg');
      if (!actual) break;
      actual.click();
      toques++;
      await esperar(60);
    }
    const mascota = await esperarA(() => $('.pet-touch') || leerPartida()?.pet?.hatched,
      'mascota tras eclosionar', 1500);
    afirmar(mascota, 'tras ' + toques + ' toques no nace la mascota');
    afirmar(leerPartida().pet.hatched, 'la partida guardada no marca la eclosión');
    anotarTextoVisible();
    return toques + ' toques';
  });

  await paso('inicio: escena, carcasa, mascota tocable y bocadillo', async () => {
    await irA('inicio');
    afirmar($('#tab-inicio .scene'), 'falta .scene en Inicio');
    afirmar($('#tab-inicio .shell-frame'), 'falta .shell-frame en la escena de Inicio');
    const mascota = $('#tab-inicio .pet-touch');
    afirmar(mascota, 'falta la mascota tocable .pet-touch en Inicio');
    const antes = errores.length;
    pulsar(mascota, '.pet-touch');
    const bocadillo = await esperarA(() => {
      const b = $('#tab-inicio .bubble');
      return b && b.textContent.trim() && visibleAprox(b) ? b : null;
    }, 'bocadillo visible', 1500);
    afirmar(bocadillo, 'al tocar la mascota no se ve el bocadillo .bubble con texto');
    afirmar(errores.length === antes, 'tocar la mascota produce errores: ' +
      errores.slice(antes).join(' · '));
    anotarTextoVisible();
    return '«' + bocadillo.textContent.trim().slice(0, 40) + '»';
  });

  await paso('casa: habitación, 4 botones, tutorial saltable y vista previa', async () => {
    await irA('casa');
    afirmar($('#tab-casa .room'), 'falta .room en Casa');
    afirmar($$('#tab-casa .room .placed-item').length >= 5,
      'la habitación no muestra los objetos puestos .placed-item');
    const botones = $$('#tab-casa .casa-actions [data-casa-panel]');
    afirmar(botones.length === 4, 'Casa debe tener 4 botones, hay ' + botones.length);
    afirmar(botones.map(b => b.dataset.casaPanel).join(',') ===
      'inventario,temas,ambientes,carcasa',
      'botones de Casa inesperados: ' + botones.map(b => b.dataset.casaPanel).join(','));
    afirmar($('#tab-casa [data-casa-help]'), 'falta la ayuda «?» de Casa');
    // Primera entrada: tutorial guiado; se salta y no debe bloquear.
    afirmar($('.tutorial'), 'la primera entrada en Casa no muestra el tutorial');
    afirmar(/Paso 1 de 7/.test($('.tutorial').textContent),
      'el tutorial no empieza en el paso 1 de 7: ' + $('.tutorial').textContent.trim());
    await saltarTutorialCasa();
    afirmar(!$('.casa-sheet'), 'tras saltar el tutorial queda una hoja abierta');
    // Inventario: el helecho de práctica (sin objeto libre al empezar).
    await abrirPanelCasa('inventario');
    afirmar($('[data-inventory="planta-helecho"]'),
      'el tutorial no deja el helecho de práctica en el inventario');
    afirmar(leerPartida().home.inventory['planta-helecho'] === 1,
      'helecho de práctica único en la partida');
    // Vista previa desde el detalle del objeto del inventario.
    $('[data-inventory="planta-helecho"]').click();
    afirmar($('[data-preview-decor="planta-helecho"]'),
      'el detalle del inventario no ofrece vista previa');
    afirmar($('[data-place-decor="planta-helecho"]') &&
      $('[data-sell-decor="planta-helecho"]'),
      'el detalle debe ofrecer Poner y Vender');
    afirmar(!$('[data-gift-item]') && !/Regalar/.test($('.casa-sheet').textContent),
      'el inventario propio ofrece regalar fuera de una visita');
    const firmaAntes = firmaHabitacion();
    pulsar($('[data-preview-decor="planta-helecho"]'), 'vista previa del helecho');
    const previa = await esperarA(() => $('#preview-apply') && $('#preview-cancel') ? true : null,
      'barra de vista previa', 1500);
    afirmar(previa, 'la vista previa no muestra Ponerlo/Cancelar');
    afirmar(firmaHabitacion() !== firmaAntes, 'la vista previa no cambia la habitación');
    pulsar($('#preview-cancel'), 'cancelar vista previa');
    await esperar(100);
    afirmar(!$('#preview-apply'), 'cancelar no cierra la vista previa');
    huecoElegido = 'planta';
    decorElegida = 'planta-flores';
    anotarTextoVisible();
    return 'tutorial saltado, helecho de práctica y vista previa';
  });

  await paso('tienda→decoración: comprar y poner desde el inventario', async () => {
    await recargar(partida => { partida.coins = 9999; });
    await irA('casa');
    afirmar(!$('.tutorial'), 'el tutorial reaparece tras recargar');
    await irA('tienda');
    await irACategoriaTienda('decoracion', huecoElegido);
    const tarjeta = tarjetaDecor(decorElegida);
    afirmar(tarjeta, 'en Tienda→Decoración falta «' + decorElegida + '»');
    afirmar(/Tienes \d+/.test(tarjeta.textContent),
      'la tarjeta no muestra «Tienes N»: ' + tarjeta.textContent.trim());
    const monedasAntes = leerPartida().coins;
    const puestasAntes = colocadas().length;
    pulsar(tarjeta.querySelector('[data-buy="decor:' + decorElegida + '"]'),
      'comprar «' + decorElegida + '» en Tienda→Decoración');
    const comprada = await esperarA(() =>
      leerPartida().coins < monedasAntes &&
      (leerPartida().home.inventory[decorElegida] || 0) === 1 ? true : null,
      'compra al inventario', 1500);
    afirmar(comprada, 'comprar decoración no descuenta ni llega al inventario');
    afirmar(colocadas().length === puestasAntes,
      'comprar decoración la coloca sola');
    await irA('casa');
    await abrirPanelCasa('inventario');
    const inv = $('[data-inventory="' + decorElegida + '"]');
    afirmar(inv && inv.textContent.includes('× 1'), 'el inventario no muestra la pieza × 1');
    pulsar(inv.querySelector('[data-place-decor="' + decorElegida + '"]'),
      'Poner «' + decorElegida + '» desde el inventario');
    const puesta = await esperarA(() => {
      const partida = leerPartida();
      return colocadas(partida).some(o => o.decorId === decorElegida) &&
        !(partida.home.inventory[decorElegida] > 0) ? true : null;
    }, 'pieza puesta', 1500);
    afirmar(puesta, 'Poner no coloca la pieza ni consume el inventario');
    afirmar(!$('.casa-sheet'), 'poner no cierra la hoja de inventario');
    afirmar($('.placed-item.selected'), 'la pieza puesta no queda seleccionada');
    afirmar($('.placed-bar [data-placed-action="move"]') &&
      $('.placed-bar [data-placed-action="size"]') &&
      $('.placed-bar [data-placed-action="flip"]') &&
      $('.placed-bar [data-placed-action="remove"]') &&
      $('.placed-bar [data-placed-action="more"]'),
      'la mini-barra no trae Mover/Tamaño/Girar/Guardar/Más');
    anotarTextoVisible();
    return '«' + decorElegida + '» comprada en tienda y puesta con mini-barra';
  });

  await paso('casa: guardar ambiente 1, cambiar y volver a cargarlo', async () => {
    await abrirPanelCasa('ambientes');
    pulsar($('[data-save-ambient="1"]'), '[data-save-ambient="1"]');
    await esperar(150);
    casaGuardada = casaActual(leerPartida());
    afirmar(casaGuardada, 'la partida no tiene home tras guardar el ambiente');
    afirmar(!($('[data-load-ambient="1"]').disabled),
      'el ambiente 1 guardado no se puede cargar');
    // Cambiar la casa: guardar la maceta puesta con la mini-barra.
    pulsar($('[data-casa-close]'), 'cerrar hoja de Ambientes');
    const seleccionada = $('.placed-item.selected') ||
      $$('#tab-casa .placed-item').find(el => el.dataset.decor === decorElegida);
    afirmar(seleccionada, 'no hay objeto seleccionado para cambiar la casa');
    if (!seleccionada.classList.contains('selected')) seleccionada.click();
    await esperar(100);
    // Si el clic no selecciona (arrastre), el foco sí selecciona.
    if (!$('.placed-bar')) {
      const item = $$('#tab-casa .placed-item').find(el => el.dataset.decor === decorElegida);
      item.focus();
      await esperar(100);
    }
    afirmar($('.placed-bar [data-placed-action="remove"]'),
      'sin mini-barra para guardar el objeto');
    pulsar($('.placed-bar [data-placed-action="remove"]'), 'Guardar en la mini-barra');
    const cambiada = await esperarA(() =>
      estable(casaActual(leerPartida())) !== estable(casaGuardada) ? true : null,
      'cambio de casa', 1500);
    afirmar(cambiada, 'guardar el objeto no cambia la casa guardada');
    afirmar((leerPartida().home.inventory[decorElegida] || 0) === 1,
      'el objeto guardado no vuelve al inventario');
    await abrirPanelCasa('ambientes');
    pulsar($('[data-load-ambient="1"]'), '[data-load-ambient="1"]');
    const vuelta = await esperarA(() =>
      estable(casaActual(leerPartida())) === estable(casaGuardada) ? true : null,
      'vuelta al ambiente 1', 1500);
    afirmar(vuelta, 'cargar el ambiente 1 no devuelve la casa a como estaba');
    anotarTextoVisible();
  });

  await paso('casa: vista previa y aplicar un tema', async () => {
    await abrirPanelCasa('temas');
    const temas = $$('#tab-casa .theme-card[data-theme]');
    afirmar(temas.length === 3, 'deben verse 3 temas, hay ' + temas.length);
    const tema = temas.find(t => t.querySelector('[data-apply-theme]:not([disabled])')) || temas[0];
    const idTema = tema.dataset.theme;
    const firmaAntes = firmaHabitacion();
    pulsar(tema.querySelector('[data-preview-theme]'), '[data-preview-theme] de «' + idTema + '»');
    const previa = await esperarA(() => $('#preview-apply') ? true : null,
      'vista previa del tema', 1500);
    afirmar(previa, 'la vista previa del tema no muestra la barra de aplicar');
    afirmar(firmaHabitacion() !== firmaAntes, 'la vista previa del tema no cambia la habitación');
    pulsar($('#preview-apply'), 'aplicar tema desde la vista previa');
    const aplicado = await esperarA(() => {
      const partida = leerPartida();
      return partida.home && JSON.stringify(partida.home).includes(idTema) ||
        firmaHabitacion() !== firmaAntes ? true : null;
    }, 'tema aplicado', 1500);
    afirmar(aplicado, 'aplicar el tema «' + idTema + '» no se refleja en la casa ni en la partida');
    afirmar(!$('#preview-apply'), 'la barra de vista previa sigue tras aplicar el tema');
    anotarTextoVisible();
    return 'tema «' + idTema + '»';
  });

  await paso('carcasa: color, patrón, pegatina y ocultarla', async () => {
    await abrirPanelCasa('carcasa');
    const elegir = async (selector, que) => {
      const opciones = $$(selector + ':not([disabled])');
      afirmar(opciones.length, 'faltan opciones de carcasa ' + selector);
      const elegida = opciones.find(o => !o.classList.contains('active') &&
        o.getAttribute('aria-pressed') !== 'true') || opciones[0];
      const valor = Object.values(elegida.dataset)[0];
      pulsar(elegida, que + ' «' + valor + '»');
      const guardado = await esperarA(() => {
        const partida = leerPartida();
        return partida.shell && JSON.stringify(partida.shell).includes(String(valor)) ? true : null;
      }, que + ' en la partida', 1500);
      afirmar(guardado, que + ' «' + valor + '» no queda en shell de la partida');
      return valor;
    };
    const color = await elegir('[data-shell-color]', 'color de carcasa');
    const patron = await elegir('[data-shell-pattern]', 'patrón de carcasa');
    await elegir('[data-shell-sticker]', 'pegatina de carcasa');
    const interruptor = $('#shell-visible');
    afirmar(interruptor, 'falta el interruptor #shell-visible');
    if (interruptor.type === 'checkbox' ? interruptor.checked : true) {
      interruptor.click();
    }
    const oculta = await esperarA(() => {
      const partida = leerPartida();
      const shell = partida.shell || {};
      return shell.visible === false || shell.show === false || shell.hidden === true ||
        shell.mostrar === false ? true : null;
    }, 'carcasa oculta en la partida', 1500);
    afirmar(oculta, 'ocultar la carcasa no queda en shell de la partida');
    await irA('inicio');
    const marco = $('#tab-inicio .shell-frame');
    afirmar(!marco || !visibleAprox(marco) ||
      /ocult|hidden|sin-carcasa|invisible/i.test(marco.className) ||
      (leerPartida().shell || {}).visible === false,
      'la carcasa sigue visible en Inicio tras ocultarla');
    await irA('casa');
    anotarTextoVisible();
    return 'color «' + color + '», patrón «' + patron + '», oculta';
  });

  await paso('casa: postal descargable y copiable', async () => {
    await abrirPanelCasa('ambientes');
    afirmar($('#postal-download'), 'falta el botón #postal-download');
    afirmar($('#postal-copy'), 'falta el botón #postal-copy');
    const antes = errores.length;
    limpiarMensajes();
    pulsar($('#postal-copy'), '#postal-copy');
    await esperar(250);
    pulsar($('#postal-download'), '#postal-download');
    await esperar(350);
    afirmar(errores.length === antes,
      'la postal produce errores: ' + errores.slice(antes).join(' · '));
    anotarTextoVisible();
  });

  await paso('tienda: comprar decoración y vender un sobrante desde el detalle', async () => {
    await irA('tienda');
    await irACategoriaTienda('decoracion', 'planta');
    const compras = $$('#tab-tienda [data-buy^="decor:"]:not([disabled])');
    afirmar(compras.length,
      'Tienda→Decoración no ofrece decoración ([data-buy="decor:<id>"])');
    const candidatas = compras.slice().sort((a, b) =>
      (b.dataset.buy === 'decor:' + decorElegida) - (a.dataset.buy === 'decor:' + decorElegida));
    let idComprada = null;
    for (const candidata of candidatas.slice(0, 3)) {
      const monedasAntes = leerPartida().coins;
      limpiarMensajes();
      candidata.click();
      const ok = await esperarA(() => leerPartida().coins < monedasAntes ? true : null,
        'compra en tienda', 1200);
      if (ok) { idComprada = candidata.dataset.buy.slice('decor:'.length); break; }
    }
    afirmar(idComprada, 'comprar decoración en la tienda no descuenta monedas');
    afirmar((leerPartida().home.inventory[idComprada] || 0) >= 1,
      'la decoración comprada no está en el inventario para venderla');
    const detalle = abrirDetalleTienda('decor:' + idComprada);
    afirmar(!detalle.querySelector('[data-gift-buy], [data-gift-item]') &&
      !/Regalar/.test(detalle.textContent),
      'el detalle de la Tienda ofrece regalar fuera de una visita');
    afirmar(detalle.querySelector('[data-detail-preview]'),
      'el detalle no ofrece vista previa');
    const venta = detalle.querySelector('[data-detail-sell]:not([disabled])');
    afirmar(venta, 'el detalle no ofrece vender el sobrante ([data-detail-sell])');
    const monedasAntes = leerPartida().coins;
    const invAntes = leerPartida().home.inventory[idComprada];
    pulsar(venta, 'vender uno desde el detalle');
    const vendida = await esperarA(() =>
      leerPartida().coins > monedasAntes &&
      (leerPartida().home.inventory[idComprada] || 0) === invAntes - 1 ? true : null,
      'venta de sobrante', 1500);
    afirmar(vendida, 'vender el sobrante desde el detalle no suma monedas ni resta inventario');
    cerrarDetalleTienda();
    anotarTextoVisible();
    return 'comprada y vendido sobrante de «' + idComprada + '» desde el detalle';
  });

  await paso('visitas: mi código, buscador y apodo con enlace rechazado', async () => {
    await irA('visitas');
    const codigo = await esperarA(() => $('#friend-code'), '#friend-code', 1500);
    afirmar(codigo, 'falta #friend-code con mi código');
    const textoCodigo = (codigo.value || codigo.textContent || '').trim();
    afirmar(/CAS-[A-Z0-9]{4}\b/.test(textoCodigo),
      'mi código no tiene formato CAS-XXXX: «' + textoCodigo + '»');
    afirmar($('#find-code-input'), 'falta #find-code-input');
    afirmar($('#find-code-btn'), 'falta #find-code-btn');
    afirmar($('#nickname'), 'falta #nickname');
    afirmar($('#is-public'), 'falta #is-public');
    afirmar($('#save-profile'), 'falta #save-profile');
    limpiarMensajes();
    escribir($('#nickname'), 'mira https://ejemplo.com', '#nickname');
    pulsar($('#save-profile'), '#save-profile');
    const rechazo = await esperarA(() => {
      const texto = mensajesNuevos() + ' ' + $('#tab-visitas').textContent;
      return /enlace|no se permite|no válido|no valido|rechaz|sin enlaces/i.test(texto)
        ? texto : null;
    }, 'rechazo del apodo con enlace', 1500);
    afirmar(rechazo, 'el apodo con enlace no se rechaza con un mensaje');
    const guardado = JSON.stringify(leerPartida().profile || leerPartida().social || {});
    afirmar(!guardado.includes('ejemplo.com'),
      'el apodo con enlace quedó guardado en la partida');
    escribir($('#nickname'), 'VecinaQA', '#nickname');
    pulsar($('#save-profile'), '#save-profile');
    await esperar(200);
    anotarTextoVisible();
    return 'código ' + textoCodigo.match(/CAS-[A-Z0-9]{4}/)[0];
  });

  await paso('visitas: visitar a un vecino de ejemplo', async () => {
    const vecinos = await esperarA(() => {
      const lista = $$('#tab-visitas [data-visit]:not([disabled])');
      return lista.length >= 2 ? lista : null;
    }, 'vecinos de ejemplo', 2000);
    afirmar(vecinos, 'hacen falta al menos dos vecinos con [data-visit] en modo local');
    pulsar(vecinos[0], '[data-visit] del primer vecino');
    const modal = await esperarA(() => $('.modal'), 'modal de visita', 1500);
    afirmar(modal, 'visitar no abre el modal .modal');
    afirmar(modal.querySelector('.room'), 'el modal de visita no muestra la .room del anfitrión');
    afirmar($('#visit-caress'), 'falta #visit-caress en el modal');
    afirmar($$('.sticker-btn[data-sticker]').length, 'faltan pegatinas .sticker-btn[data-sticker]');
    afirmar($$('.gift-btn[data-gift]').length, 'faltan regalos .gift-btn[data-gift]');
    afirmar($('[data-useful="regar"], [data-useful="snack"]'),
      'falta la visita útil [data-useful="regar"|"snack"]');
    afirmar($('#visit-favorite'), 'falta #visit-favorite');
    afirmar($('#visit-block'), 'falta #visit-block');
    afirmar($('#visit-report'), 'falta #visit-report');
    afirmar($('#report-reason'), 'falta el selector #report-reason');
    afirmar($('#visit-close'), 'falta #visit-close');
    anotarTextoVisible();
  });

  await paso('visita: pegatina, regalo y visita útil con tope diario', async () => {
    afirmar($('.modal'), 'el modal de visita no sigue abierto');
    await accionConTope('pegatina', '.sticker-btn[data-sticker]');
    await accionConTope('regalo', '.gift-btn[data-gift]');
    await accionConTope('visita útil', '[data-useful="regar"], [data-useful="snack"]');
    return 'las tres avisan al repetir el mismo día';
  });

  await paso('visita: caricia, favorito, libro de visitas y cerrar', async () => {
    afirmar($('.modal'), 'el modal de visita no sigue abierto');
    limpiarMensajes();
    pulsar($('#visit-caress'), '#visit-caress');
    const caricia = await esperarA(() => mensajesNuevos() ? true : null, 'caricia', 1500);
    afirmar(caricia, 'la caricia no da ninguna respuesta visible');
    const favorito = $('#visit-favorite');
    afirmar(favorito, 'falta #visit-favorite en el modal de visita');
    const antesFav = favorito.className + '|' + favorito.getAttribute('aria-pressed') +
      '|' + favorito.textContent + '|' + JSON.stringify(leerPartida().social || {});
    pulsar(favorito, '#visit-favorite');
    const marcado = await esperarA(() => {
      const actual = $('#visit-favorite');
      if (!actual) return null;
      const ahora = actual.className + '|' + actual.getAttribute('aria-pressed') +
        '|' + actual.textContent + '|' + JSON.stringify(leerPartida().social || {});
      return ahora !== antesFav ? true : null;
    }, 'favorito marcado', 1500);
    afirmar(marcado, 'marcar favorito no cambia el botón ni social en la partida');
    const enModal = $$('.guestbook-entry').length;
    pulsar($('#visit-close'), '#visit-close');
    const cerrado = await esperarA(() => !$('.modal') ? true : null, 'cierre del modal', 1500);
    afirmar(cerrado, '#visit-close no cierra el modal');
    await irA('visitas');
    afirmar(enModal || $$('.guestbook-entry').length,
      'no hay entradas del libro de visitas (.guestbook-entry) tras dejar la pegatina');
    anotarTextoVisible();
  });

  await paso('visitas: bloquear a otro vecino', async () => {
    const vecinos = $$('#tab-visitas [data-visit]:not([disabled])');
    afirmar(vecinos.length, 'no quedan vecinos que bloquear');
    const objetivo = vecinos[vecinos.length - 1];
    let tarjeta = objetivo;
    for (let i = 0; i < 4 && tarjeta.parentElement; i++) {
      tarjeta = tarjeta.parentElement;
      if (tarjeta.querySelector && tarjeta.querySelector('strong')) break;
    }
    const nombre = tarjeta.querySelector && tarjeta.querySelector('strong');
    vecinoBloqueado = nombre ? nombre.textContent.trim() : null;
    pulsar(objetivo, '[data-visit] del vecino a bloquear');
    const modal = await esperarA(() => $('.modal'), 'modal del vecino a bloquear', 1500);
    afirmar(modal, 'no se abre la visita del vecino a bloquear');
    pulsar($('#visit-block'), '#visit-block');
    await esperar(300);
    if ($('.modal') && $('#visit-close')) $('#visit-close').click();
    await irA('visitas');
    const bloqueado = await esperarA(() => {
      if ($('[data-unblock]')) return 'aparece en bloqueados con [data-unblock]';
      if (vecinoBloqueado && !$('#tab-visitas').textContent.includes(vecinoBloqueado)) {
        return '«' + vecinoBloqueado + '» desaparece de la lista';
      }
      return null;
    }, 'vecino bloqueado', 1500);
    afirmar(bloqueado, 'bloquear a «' + vecinoBloqueado + '» no lo quita de la lista ' +
      'ni lo deja en bloqueados con [data-unblock]');
    anotarTextoVisible();
    return bloqueado;
  });

  await paso('sin textos en inglés ni referencias a otros juegos', async () => {
    anotarTextoVisible();
    const todo = textosVistos.join('\n');
    const sospechosas = ['Settings', 'Loading', 'Buy', 'Sell', 'Visit', 'Home', 'Shop',
      'Profile', 'Close', 'Save', 'Cancel', 'Delete', 'Edit', 'Play', 'Start', 'Game',
      'Coins', 'Level', 'Welcome', 'Friends', 'Block', 'Report', 'Favorite', 'Favourite',
      'Sticker', 'Gift', 'Theme', 'Preview', 'Apply', 'Download', 'Copy', 'Garden',
      'Kitchen', 'Inventory', 'Achievements', 'Daily', 'Reward'];
    const encontradas = sospechosas.filter(palabra =>
      new RegExp('\\b' + palabra + '\\b', 'i').test(todo));
    afirmar(!encontradas.length,
      'textos en inglés visibles: ' + encontradas.join(', '));
    // Nombres ajenos codificados para no escribirlos en el repo.
    const ajenos = [[116, 97, 109, 97, 103, 111, 116, 99, 104, 105],
      [112, 111, 107, 101, 109, 111, 110], [110, 101, 111, 112, 101, 116, 115],
      [104, 97, 98, 105, 116, 105, 99, 97], [97, 110, 105, 109, 97, 108, 32, 99, 114, 111, 115, 115, 105, 110, 103],
      [115, 116, 97, 114, 100, 101, 119]]
      .map(codigos => String.fromCharCode.apply(null, codigos));
    const domTexto = (doc().body.textContent + ' ' +
      $$('a[href]').map(a => a.getAttribute('href')).join(' ')).toLowerCase();
    afirmar(!ajenos.some(nombre => domTexto.includes(nombre) || todo.toLowerCase().includes(nombre)),
      'hay una referencia a otro juego en el DOM');
  });

  await paso('estado final guardado válido', async () => {
    const crudo = dom.window.localStorage.getItem(CLAVE_PARTIDA);
    afirmar(crudo, 'no hay partida en localStorage (' + CLAVE_PARTIDA + ')');
    let partida;
    try { partida = JSON.parse(crudo); } catch (e) {
      throw new Error('la partida guardada no es JSON válido');
    }
    for (const clave of ['home', 'shell', 'social']) {
      afirmar(partida[clave] && typeof partida[clave] === 'object',
        'la partida guardada no tiene «' + clave + '»');
    }
    return 'home, shell y social presentes';
  });

  await paso('sin errores de consola ni de ventana', async () => {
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

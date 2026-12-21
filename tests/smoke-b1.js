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

const tarjetaDecor = id => $('.decor-card[data-decor="' + id + '"]');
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

  await paso('casa: habitación, huecos y vista previa de decoración', async () => {
    await irA('casa');
    afirmar($('#tab-casa .room'), 'falta .room en Casa');
    afirmar($$('#tab-casa .room .room-slot').length,
      'la habitación no tiene huecos .room-slot');
    const huecos = $$('#tab-casa .slot-tab[data-slot]');
    afirmar(huecos.length >= 2, 'faltan pestañas de hueco .slot-tab[data-slot]');
    // Cambiar de hueco: pulsar uno que no esté activo.
    const destino = huecos.find(b => !b.classList.contains('active') &&
      b.getAttribute('aria-selected') !== 'true') || huecos[1];
    huecoElegido = destino.dataset.slot;
    pulsar(destino, 'pestaña de hueco ' + huecoElegido);
    const tarjetas = await esperarA(() => {
      const lista = $$('#tab-casa .decor-card[data-decor]')
        .filter(c => c.querySelector('[data-buy-decor]:not([disabled])'));
      return lista.length ? lista : null;
    }, 'tarjetas de decoración comprables', 1500);
    afirmar(tarjetas, 'en el hueco «' + huecoElegido + '» no hay decoración comprable ' +
      '(.decor-card[data-decor] con [data-buy-decor])');
    decorElegida = tarjetas[0].dataset.decor;
    const firmaAntes = firmaHabitacion();
    const previa = tarjetas[0].querySelector('[data-preview-decor]');
    pulsar(previa, '[data-preview-decor] de «' + decorElegida + '»');
    const cambio = await esperarA(() =>
      firmaHabitacion() !== firmaAntes ||
      tarjetaDecor(decorElegida).className !== tarjetas[0].className ? true : null,
      'vista previa', 1500);
    afirmar(cambio, 'la vista previa de «' + decorElegida + '» no cambia la habitación');
    anotarTextoVisible();
    return 'hueco «' + huecoElegido + '», decoración «' + decorElegida + '»';
  });

  await paso('casa: comprar y aplicar la decoración', async () => {
    afirmar(decorElegida, 'sin decoración elegida en el paso anterior');
    await recargar(partida => { partida.coins = 9999; });
    await irA('casa');
    const hueco = $('.slot-tab[data-slot="' + huecoElegido + '"]');
    if (hueco) pulsar(hueco, 'pestaña de hueco ' + huecoElegido);
    const tarjeta = await esperarA(() => tarjetaDecor(decorElegida),
      'tarjeta de «' + decorElegida + '»', 1500);
    afirmar(tarjeta, 'tras recargar no está la tarjeta de «' + decorElegida + '»');
    const monedasAntes = leerPartida().coins;
    pulsar(tarjeta.querySelector('[data-buy-decor]'),
      '[data-buy-decor] de «' + decorElegida + '»');
    const comprada = await esperarA(() => {
      const partida = leerPartida();
      const actual = tarjetaDecor(decorElegida);
      return partida.coins < monedasAntes ||
        (actual && actual.querySelector('[data-apply-decor]')) ? true : null;
    }, 'compra de decoración', 1500);
    afirmar(comprada, 'comprar «' + decorElegida + '» no descuenta monedas ni la deja aplicable');
    const firmaAntes = firmaHabitacion();
    const aplicar = await esperarA(() => {
      const actual = tarjetaDecor(decorElegida);
      return actual && actual.querySelector('[data-apply-decor]:not([disabled])');
    }, 'botón de aplicar', 1500);
    pulsar(aplicar, '[data-apply-decor] de «' + decorElegida + '»');
    const aplicada = await esperarA(() => {
      const partida = leerPartida();
      return partida.home && JSON.stringify(partida.home).includes(decorElegida) ? true : null;
    }, 'decoración en la partida', 1500);
    afirmar(aplicada, 'la partida guardada no recoge «' + decorElegida + '» en home');
    const habitacion = $('#tab-casa .room');
    afirmar(firmaHabitacion() !== firmaAntes ||
      habitacion.outerHTML.includes(decorElegida),
      'la habitación .room no refleja la decoración aplicada');
    anotarTextoVisible();
    return '«' + decorElegida + '» en el hueco «' + huecoElegido + '»';
  });

  await paso('casa: guardar ambiente 1, cambiar y volver a cargarlo', async () => {
    pulsar($('[data-save-ambient="1"]'), '[data-save-ambient="1"]');
    await esperar(150);
    casaGuardada = casaActual(leerPartida());
    afirmar(casaGuardada, 'la partida no tiene home tras guardar el ambiente');
    // Cambiar otra decoración del mismo hueco (comprándola si hace falta).
    const otra = $$('#tab-casa .decor-card[data-decor]')
      .find(c => c.dataset.decor !== decorElegida &&
        (c.querySelector('[data-apply-decor]:not([disabled])') ||
         c.querySelector('[data-buy-decor]:not([disabled])')));
    afirmar(otra, 'no hay otra decoración para cambiar tras guardar el ambiente');
    if (!otra.querySelector('[data-apply-decor]:not([disabled])')) {
      pulsar(otra.querySelector('[data-buy-decor]'), '[data-buy-decor] de «' + otra.dataset.decor + '»');
      await esperarA(() => {
        const actual = tarjetaDecor(otra.dataset.decor);
        return actual && actual.querySelector('[data-apply-decor]:not([disabled])');
      }, 'segunda decoración aplicable', 1500);
    }
    const aplicarOtra = tarjetaDecor(otra.dataset.decor)
      .querySelector('[data-apply-decor]:not([disabled])');
    pulsar(aplicarOtra, '[data-apply-decor] de «' + otra.dataset.decor + '»');
    const cambiada = await esperarA(() =>
      estable(casaActual(leerPartida())) !== estable(casaGuardada) ? true : null,
      'cambio de decoración', 1500);
    afirmar(cambiada, 'aplicar «' + otra.dataset.decor + '» no cambia la casa guardada');
    pulsar($('[data-load-ambient="1"]'), '[data-load-ambient="1"]');
    const vuelta = await esperarA(() =>
      estable(casaActual(leerPartida())) === estable(casaGuardada) ? true : null,
      'vuelta al ambiente 1', 1500);
    afirmar(vuelta, 'cargar el ambiente 1 no devuelve la casa a como estaba');
    anotarTextoVisible();
  });

  await paso('casa: vista previa y aplicar un tema', async () => {
    const temas = $$('#tab-casa .theme-card[data-theme]');
    afirmar(temas.length, 'faltan temas .theme-card[data-theme] en Casa');
    const tema = temas.find(t => t.querySelector('[data-apply-theme]:not([disabled])')) || temas[0];
    const idTema = tema.dataset.theme;
    const firmaAntes = firmaHabitacion();
    pulsar(tema.querySelector('[data-preview-theme]'), '[data-preview-theme] de «' + idTema + '»');
    await esperar(150);
    const aplicar = $('.theme-card[data-theme="' + idTema + '"] [data-apply-theme]:not([disabled])');
    pulsar(aplicar, '[data-apply-theme] de «' + idTema + '»');
    const aplicado = await esperarA(() => {
      const partida = leerPartida();
      return (partida.home && JSON.stringify(partida.home).includes(idTema)) ||
        firmaHabitacion() !== firmaAntes ? true : null;
    }, 'tema aplicado', 1500);
    afirmar(aplicado, 'aplicar el tema «' + idTema + '» no se refleja en la casa ni en la partida');
    anotarTextoVisible();
    return 'tema «' + idTema + '»';
  });

  await paso('carcasa: color, patrón, pegatina y ocultarla', async () => {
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

  await paso('tienda: comprar decoración y vender un sobrante', async () => {
    await irA('tienda');
    const compras = $$('#tab-tienda [data-buy^="decor:"]:not([disabled])');
    afirmar(compras.length,
      'la tienda no ofrece decoración ([data-buy="decor:<id>"])');
    // Preferir la ya aplicada (sobrante al repetir) y si no, la primera.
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
    const venta = await esperarA(() =>
      $('#tab-tienda [data-sell="decor:' + idComprada + '"]:not([disabled])') ||
      $('#tab-tienda [data-sell^="decor:"]:not([disabled])'),
      'venta de sobrante', 1500);
    afirmar(venta, 'tras comprar «' + idComprada + '» no hay sobrante que vender ' +
      '([data-sell="decor:<id>"])');
    const monedasAntes = leerPartida().coins;
    pulsar(venta, '[data-sell="' + venta.dataset.sell + '"]');
    const vendida = await esperarA(() => leerPartida().coins > monedasAntes ? true : null,
      'venta de sobrante', 1500);
    afirmar(vendida, 'vender el sobrante no suma monedas');
    anotarTextoVisible();
    return 'comprada y vendido sobrante de «' + idComprada + '»';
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

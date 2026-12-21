'use strict';
/*
 * Prueba de humo de Cascarín: ayuda guiada en todas las pestañas,
 * habitaciones en Casa, deseleccionar objetos y piezas por defecto
 * (alfombra de olas y lámpara de pie), en modo local.
 *
 * Uso:
 *   node tests/smoke-tutoriales.js
 * Si jsdom no está en el proyecto se busca en NODE_PATH, en la
 * instalación global y en /tmp. No se instala nada en el repo.
 *
 * Flujo: sin guía sobre crear/eclosionar ni en pestañas bloqueadas;
 * cada pestaña enseña su guía la primera vez (saltable, no reaparece
 * sola, repetible con «?»); comprar habitación con confirmación y
 * nombre, cambiar entre habitaciones, sin monedas y máximo;
 * renombrar; deseleccionar tocando otra vez, tocando el fondo, con
 * «✕» y con Escape, sin que arrastrar deseleccione. Sin inglés ni
 * referencias a otros juegos y sin errores de consola.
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
  console.error('  NODE_PATH=/tmp/cascarin-test/node_modules node tests/smoke-tutoriales.js');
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
  return activa ? activa.placed : ((p.home && p.home.placed) || []);
}
function pulsar(el, que) {
  afirmar(el, 'falta en el contrato: ' + que);
  afirmar(!el.disabled, que + ' está deshabilitado');
  el.click();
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
  return new dom.window.MouseEvent(tipo,
    { bubbles: true, cancelable: true, clientX: x, clientY: y });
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
  afirmar(!$('.tutorial'), 'la guía sale encima del huevo');
  for (let i = 0; i < 15 && !(leerPartida() && leerPartida().pet.hatched); i++) {
    const huevo = $('#egg');
    if (!huevo) break;
    huevo.click();
    await esperar(60);
  }
  afirmar(leerPartida() && leerPartida().pet.hatched, 'no nace la mascota');
  afirmar(!$('.tutorial'), 'la guía sale encima de la celebración de la eclosión');
  anotarTexto();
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

// Guía de una pestaña: aparece la primera vez, se salta, no reaparece
// al volver y se repite con «?» (y se vuelve a saltar).
async function guiaDePestana(tab, pasos, fragmento) {
  await irA(tab);
  const guia = await esperarA(() =>
    $('#tab-' + tab + ' .tutorial[data-tutorial-id="' + tab + '"]'));
  afirmar(guia, 'la primera entrada en ' + tab + ' no muestra su guía');
  afirmar(guia.textContent.includes('Paso 1 de ' + pasos),
    'la guía de ' + tab + ' no tiene ' + pasos + ' pasos: ' + guia.textContent.trim());
  afirmar(guia.textContent.includes(fragmento),
    'la guía de ' + tab + ' no habla de «' + fragmento + '»: ' + guia.textContent.trim());
  afirmar(guia.querySelector('[aria-live="polite"]'),
    'la guía de ' + tab + ' no anuncia el paso en vivo');
  anotarTexto();
  pulsar(guia.querySelector('[data-tutorial-skip]'), 'Saltar la guía de ' + tab);
  await esperar(80);
  afirmar(!$('.tutorial'), 'la guía de ' + tab + ' no se cierra al saltarla');
  afirmar(leerPartida().tutorials[tab] === true,
    'saltar la guía de ' + tab + ' no la marca como vista');
  await irA('inicio');
  await irA(tab);
  await esperar(80);
  afirmar(!$('.tutorial'), 'la guía de ' + tab + ' reaparece sola al volver');
  pulsar($('#tab-' + tab + ' [data-tutorial-help="' + tab + '"]'),
    'ayuda «?» de ' + tab);
  const repetida = await esperarA(() =>
    $('#tab-' + tab + ' .tutorial[data-tutorial-id="' + tab + '"]'));
  afirmar(repetida && repetida.textContent.includes('Paso 1 de ' + pasos),
    '«?» no repite la guía de ' + tab + ' desde el paso 1');
  pulsar(repetida.querySelector('[data-tutorial-skip]'),
    'Saltar la repetición de ' + tab);
  await esperar(80);
  afirmar(!$('.tutorial'), 'la repetición de ' + tab + ' no se cierra');
  anotarTexto();
}

async function principal() {
  console.log('Prueba de humo de tutoriales y habitaciones de Cascarín (modo local, sin red)\n');
  afirmar(await arrancar(null), 'la app no pinta al arrancar');

  await paso('sin guía al crear, en el huevo ni en pestañas bloqueadas', async () => {
    afirmar(!$('.tutorial'), 'la guía sale encima de crear el cascarín');
    await irA('tienda');
    afirmar(!$('.tutorial'), 'la guía sale en una pestaña bloqueada sin mascota');
    await irA('inicio');
    await crearYEclosionar();
    return 'la guía espera a tener mascota y a que pase la eclosión';
  });

  await paso('alfombra y lámpara por defecto visibles en el DOM', async () => {
    const alfombra = $('#tab-inicio .placed-item[data-decor="alfombra-olas"]');
    const lampara = $('#tab-inicio .placed-item[data-decor="lampara-pie"]');
    afirmar(alfombra, 'la alfombra inicial no está puesta en Inicio');
    afirmar(lampara, 'la lámpara de pie no está puesta en Inicio');
    afirmar(alfombra.querySelector('img[src="assets/decor/alfombra-olas.png"]'),
      'la alfombra no lleva su imagen');
    afirmar(lampara.querySelector('img[src="assets/decor/lampara-pie.png"]'),
      'la lámpara no lleva su imagen');
    afirmar(colocadas().some(o => o.decorId === 'alfombra-olas') &&
      colocadas().some(o => o.decorId === 'lampara-pie'),
      'la partida no trae alfombra y lámpara puestas');
    return 'alfombra de olas y lámpara de pie puestas de inicio';
  });

  await paso('guía de Inicio completa con Siguiente hasta Terminar', async () => {
    await recargar(partida => { partida.coins = 9999; });
    await irA('inicio');
    const guia = await esperarA(() =>
      $('#tab-inicio .tutorial[data-tutorial-id="inicio"]'));
    afirmar(guia, 'al volver a Inicio no sale su guía');
    afirmar(guia.textContent.includes('Paso 1 de 4'),
      'la guía de Inicio no es de 4 pasos: ' + guia.textContent.trim());
    afirmar(doc().activeElement &&
      doc().activeElement.hasAttribute('data-tutorial-next'),
      'el foco no va a «Siguiente» al abrir la guía');
    const textos = [];
    for (let n = 1; n <= 4; n++) {
      const t = $('.tutorial');
      afirmar(t && t.textContent.includes('Paso ' + n + ' de 4'),
        'se esperaba el paso ' + n + ' de Inicio');
      textos.push(t.textContent);
      anotarTexto();
      pulsar(t.querySelector('[data-tutorial-next]'),
        n === 4 ? 'Terminar la guía de Inicio' : 'Siguiente en Inicio');
      await esperar(80);
    }
    afirmar(/barras/.test(textos[0]) && /cuidados|botones/.test(textos[1]) &&
      /Toca/.test(textos[2]) && /deseo/.test(textos[3]),
      'los pasos de Inicio no cubren barras, cuidados, tocar y deseo');
    afirmar(!$('.tutorial') && leerPartida().tutorials.inicio === true,
      'terminar la guía de Inicio no la marca como vista');
    await irA('jugar');
    afirmar($('.tutorial[data-tutorial-id="jugar"]'),
      'al entrar en Jugar no sale su guía (sin encadenar desde Inicio)');
    pulsar($('[data-tutorial-skip]'), 'Saltar la guía de Jugar para seguir');
    await esperar(80);
    await irA('inicio');
    afirmar(!$('.tutorial'), 'la guía de Inicio reaparece al volver');
    return '4 pasos: barras, cuidados, tocar y deseo';
  });

  await paso('guías de Jugar, Tienda, Huerto, Ficha y Visitas', async () => {
    // Jugar ya se saltó arriba: se comprueba su repetición con «?» y
    // que Escape también la salta.
    await irA('jugar');
    afirmar(!$('.tutorial'), 'la guía de Jugar reaparece sola');
    pulsar($('#tab-jugar [data-tutorial-help="jugar"]'), 'ayuda «?» de Jugar');
    const guiaJugar = await esperarA(() =>
      $('#tab-jugar .tutorial[data-tutorial-id="jugar"]'));
    afirmar(guiaJugar && guiaJugar.textContent.includes('Paso 1 de 3') &&
      /minijuegos/.test(guiaJugar.textContent),
      '«?» no repite la guía de Jugar de 3 pasos');
    doc().dispatchEvent(new dom.window.KeyboardEvent('keydown',
      { key: 'Escape', bubbles: true }));
    await esperar(80);
    afirmar(!$('.tutorial'), 'Escape no salta la guía');
    await guiaDePestana('tienda', 4, 'tienda se ordena');
    await guiaDePestana('huerto', 4, 'semilla');
    await guiaDePestana('ficha', 5, 'favorito');
    await guiaDePestana('visitas', 5, 'código de amigo');
    return 'cada pestaña enseña lo suyo una vez y se repite con «?»';
  });

  await paso('guía de Casa y selector de habitaciones', async () => {
    await guiaDePestana('casa', 7, 'habitación');
    const chips = $$('#tab-casa [data-room-id]');
    afirmar(chips.length === 1 && chips[0].textContent.trim() === 'Salón' &&
      chips[0].classList.contains('active'),
      'el selector no muestra solo el Salón activo');
    const comprar = $('#tab-casa [data-room-buy]');
    afirmar(comprar && /\+ Habitación/.test(comprar.textContent) &&
      /200/.test(comprar.textContent),
      'el botón de habitación no anuncia su precio: ' +
        (comprar && comprar.textContent.trim()));
    afirmar($('#tab-casa [data-room-rename]'), 'falta renombrar la activa');
    afirmar($$('#tab-casa .casa-actions [data-casa-panel]').length === 4,
      'Casa ya no tiene su fila de 4 botones');
    afirmar($('#tab-casa .placed-item[data-decor="alfombra-olas"]') &&
      $('#tab-casa .placed-item[data-decor="lampara-pie"]'),
      'en Casa no se ven la alfombra y la lámpara por defecto');
    anotarTexto();
    return 'Salón activo, «+ Habitación · 200» y renombrar';
  });

  await paso('comprar habitación con confirmación y cambiar entre ellas', async () => {
    const monedasAntes = leerPartida().coins;
    pulsar($('#tab-casa [data-room-buy]'), 'comprar habitación');
    const modal = await esperarA(() => $('.room-modal'));
    afirmar(modal, 'no se abre la confirmación de compra');
    afirmar(/Precio:/.test(modal.textContent) && /200/.test(modal.textContent),
      'la confirmación no dice el precio claro');
    afirmar(modal.querySelector('[data-room-name="Dormitorio"]'),
      'no se puede elegir nombre de la lista');
    pulsar(modal.querySelector('[data-room-name="Terraza"]'), 'elegir Terraza');
    anotarTexto();
    pulsar(modal.querySelector('[data-room-confirm]'), 'confirmar la compra');
    await esperar(150);
    afirmar(!$('.room-modal'), 'la confirmación no se cierra al comprar');
    const partida = leerPartida();
    afirmar(partida.coins === monedasAntes - 200, 'comprar no cobra 200');
    afirmar(partida.home.rooms.length === 2, 'no hay 2 habitaciones');
    const activa = partida.home.rooms.find(r => r.id === partida.home.activeRoomId);
    afirmar(activa && activa.name === 'Terraza',
      'la habitación nueva no queda activa con su nombre');
    const chips = $$('#tab-casa [data-room-id]');
    afirmar(chips.length === 2 &&
      chips.some(c => c.textContent.trim() === 'Terraza' && c.classList.contains('active')),
      'el selector no marca la Terraza activa');
    afirmar(!$('#tab-casa .placed-item[data-decor="alfombra-olas"]'),
      'la habitación nueva hereda los objetos del Salón');
    // Cambiar al Salón: vuelven su alfombra y su lámpara.
    pulsar(chips.find(c => c.textContent.trim() === 'Salón'), 'volver al Salón');
    await esperar(120);
    afirmar($('#tab-casa .placed-item[data-decor="alfombra-olas"]') &&
      $('#tab-casa .placed-item[data-decor="lampara-pie"]'),
      'al volver al Salón no están su alfombra y su lámpara');
    afirmar(leerPartida().home.activeRoomId ===
      leerPartida().home.rooms.find(r => r.name === 'Salón').id,
      'el cambio de habitación no se guarda');
    anotarTexto();
    return 'Terraza comprada por 200, activa, y vuelta al Salón';
  });

  await paso('deseleccionar de las tres formas y con Escape, sin mover', async () => {
    const lampara = () => $('#tab-casa .placed-item[data-decor="lampara-pie"]');
    const posicion = () => {
      const o = colocadas().find(x => x.decorId === 'lampara-pie');
      return { x: o.x, y: o.y, uid: o.uid };
    };
    const antes = posicion();
    afirmar(!lampara().classList.contains('editable') && $('#tab-casa .pet-touch'),
      'fuera de edición la lámpara se puede seleccionar o la mascota no responde');
    pulsar($('#tab-casa [data-casa-edit]'), 'Editar habitación');
    await esperar(100);
    afirmar($('.casa-editing') && lampara().classList.contains('editable') &&
      $$('.placed-list-item').length === colocadas().length,
      'Editar no muestra la lista ni hace editables los objetos');
    const tocarLampara = async () => {
      simularHabitacion();
      const el = lampara();
      el.dispatchEvent(eventoPuntero('pointerdown', 264, 210));
      el.dispatchEvent(eventoPuntero('pointerup', 264, 210));
      await esperar(100);
    };
    // 1) Tocar otra vez el objeto seleccionado.
    await tocarLampara();
    afirmar($('.placed-item.selected') && $('.placed-bar'),
      'tocar la lámpara no la selecciona');
    await tocarLampara();
    afirmar(!$('.placed-item.selected') && !$('.placed-bar'),
      'tocar otra vez la lámpara no la deselecciona');
    afirmar(posicion().x === antes.x && posicion().y === antes.y,
      'el toque de deselección ha movido la lámpara');
    // 2) Tocar el fondo vacío.
    await tocarLampara();
    afirmar($('.placed-bar'), 'no se reselecciona para probar el fondo');
    simularHabitacion().dispatchEvent(eventoPuntero('click', 40, 250));
    await esperar(100);
    afirmar(!$('.placed-item.selected') && !$('.placed-bar'),
      'tocar el fondo vacío no deselecciona');
    afirmar(posicion().x === antes.x && posicion().y === antes.y,
      'tocar el fondo ha movido la lámpara');
    // 3) Botón «✕» de la mini-barra.
    await tocarLampara();
    pulsar($('.placed-bar [data-placed-action="deselect"]'), '«✕» de la mini-barra');
    await esperar(100);
    afirmar(!$('.placed-item.selected') && !$('.placed-bar'),
      'el «✕» no deselecciona');
    // 4) Escape en escritorio.
    await tocarLampara();
    afirmar($('.placed-bar'), 'no se reselecciona para probar Escape');
    doc().dispatchEvent(new dom.window.KeyboardEvent('keydown',
      { key: 'Escape', bubbles: true }));
    await esperar(100);
    afirmar(!$('.placed-item.selected') && !$('.placed-bar'),
      'Escape no deselecciona');
    doc().dispatchEvent(new dom.window.KeyboardEvent('keydown',
      { key: 'Escape', bubbles: true }));
    await esperar(100);
    afirmar(!$('.casa-editing') && $('#tab-casa .pet-touch'),
      'el segundo Escape no termina la edición');
    anotarTexto();
    return 'Editar, otra vez, fondo, «✕» y Escape sueltan la selección';
  });

  await paso('arrastrar mueve y no deselecciona por accidente', async () => {
    pulsar($('#tab-casa [data-casa-edit]'), 'Editar para arrastrar');
    await esperar(100);
    simularHabitacion();
    const el = $('#tab-casa .placed-item[data-decor="lampara-pie"]');
    el.dispatchEvent(eventoPuntero('pointerdown', 264, 210));
    el.dispatchEvent(eventoPuntero('pointermove', 180, 150));
    el.dispatchEvent(eventoPuntero('pointerup', 180, 150));
    await esperar(120);
    const movida = colocadas().find(o => o.decorId === 'lampara-pie');
    afirmar(movida.x < 80 && movida.y < 65,
      'arrastrar no mueve la lámpara: ' + movida.x + ',' + movida.y);
    afirmar($('.placed-item.selected') && $('.placed-bar'),
      'arrastrar ha deseleccionado por accidente');
    // El clic del propio gesto, en el mismo punto, no deselecciona;
    // un toque en otro sitio del fondo sí.
    simularHabitacion().dispatchEvent(eventoPuntero('click', 180, 150));
    await esperar(80);
    afirmar($('.placed-bar'), 'el clic del arrastre deselecciona');
    simularHabitacion().dispatchEvent(eventoPuntero('click', 40, 250));
    await esperar(100);
    afirmar(!$('.placed-bar'), 'tras arrastrar, el fondo no deselecciona');
    pulsar($('#tab-casa [data-casa-edit]'), 'Terminar tras arrastrar');
    await esperar(80);
    afirmar(!$('.casa-editing'), 'Terminar no sale de edición tras arrastrar');
    anotarTexto();
    return 'arrastra, sigue seleccionada y el fondo la suelta';
  });

  await paso('sin monedas avisa de cuánto falta y renombrar valida', async () => {
    await recargar(partida => { partida.coins = 10; });
    await irA('casa');
    afirmar(!$('.tutorial'), 'la guía de Casa reaparece tras recargar');
    pulsar($('#tab-casa [data-room-buy]'), 'comprar sin monedas');
    const modal = await esperarA(() => $('.room-modal'));
    afirmar(modal && /Te faltan/.test(modal.textContent) &&
      /440/.test(modal.textContent),
      'no avisa de cuánto falta: ' + (modal && modal.textContent.trim()));
    pulsar(modal.querySelector('[data-room-confirm]'), 'confirmar sin monedas');
    await esperar(100);
    afirmar($('.room-modal') && /faltan/.test($('.room-modal').textContent),
      'confirmar sin monedas no deja el aviso en el modal');
    afirmar(leerPartida().home.rooms.length === 2,
      'sin monedas se ha creado una habitación');
    pulsar($('.room-modal [data-room-close]'), 'cancelar la compra');
    await esperar(80);
    afirmar(!$('.room-modal'), 'cancelar no cierra el modal');
    // Renombrar con un nombre escrito, y uno inválido rechazado.
    pulsar($('#tab-casa [data-room-rename]'), 'renombrar la activa');
    const renombrar = await esperarA(() => $('.room-modal'));
    afirmar(renombrar, 'no se abre renombrar');
    renombrar.querySelector('#room-name-input').value = 'Mi rincón';
    pulsar(renombrar.querySelector('[data-room-confirm]'), 'guardar el nombre');
    await esperar(120);
    afirmar(!$('.room-modal'), 'renombrar no cierra el modal');
    afirmar($$('#tab-casa [data-room-id]')
      .some(c => c.textContent.trim() === 'Mi rincón' && c.classList.contains('active')),
      'el chip no muestra el nombre nuevo');
    pulsar($('#tab-casa [data-room-rename]'), 'renombrar otra vez');
    const invalido = await esperarA(() => $('.room-modal'));
    invalido.querySelector('#room-name-input').value = 'visita mi web.com';
    pulsar(invalido.querySelector('[data-room-confirm]'), 'guardar nombre inválido');
    await esperar(100);
    afirmar($('.room-modal') &&
      !$('.room-modal [data-room-error]').hidden,
      'un nombre con enlace no se rechaza con aviso');
    pulsar($('.room-modal [data-room-close]'), 'cerrar renombrar');
    await esperar(80);
    anotarTexto();
    return 'faltan 440 avisado, nombre guardado y enlace rechazado';
  });

  await paso('hasta el máximo de habitaciones y visita de ejemplo', async () => {
    await recargar(partida => { partida.coins = 9999; });
    await irA('casa');
    for (const precio of [450, 800]) {
      pulsar($('#tab-casa [data-room-buy]'), 'comprar por ' + precio);
      const modal = await esperarA(() => $('.room-modal'));
      afirmar(modal && modal.textContent.includes(String(precio)),
        'la confirmación no dice ' + precio);
      pulsar(modal.querySelector('[data-room-confirm]'), 'confirmar ' + precio);
      await esperar(150);
      afirmar(!$('.room-modal'), 'comprar por ' + precio + ' no cierra');
    }
    afirmar(leerPartida().home.rooms.length === 4, 'no hay 4 habitaciones');
    const maximo = $('#tab-casa [data-room-buy]');
    afirmar(maximo && maximo.disabled && /Máximo/.test(maximo.textContent),
      'con 4 habitaciones el botón no dice «Máximo»');
    afirmar($$('#tab-casa [data-room-id]').length === 4,
      'el selector no muestra las 4 habitaciones');
    anotarTexto();
    // El vecino de ejemplo no trae habitaciones: solo su rincón.
    await irA('visitas');
    afirmar(!$('.tutorial'), 'la guía de Visitas reaparece');
    pulsar($('#tab-visitas [data-visit]'), 'visitar a un vecino de ejemplo');
    const visita = await esperarA(() => $('#visit-close'));
    afirmar(visita, 'no se abre la visita');
    afirmar(!doc().querySelector('[data-visit-room]'),
      'el vecino de ejemplo muestra selector de habitaciones');
    afirmar(doc().querySelector('.modal .placed-item'),
      'la visita no muestra el rincón del vecino');
    pulsar($('#visit-close'), 'cerrar la visita');
    await esperar(80);
    anotarTexto();
    return '4 habitaciones, «Máximo» y visita sin selector';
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
      [112, 111, 107, 101, 109, 111, 110], [110, 101, 111, 112, 101, 115],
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
    afirmar(partida && partida.home.rooms.length === 4 && partida.tutorials,
      'la partida final no guarda habitaciones y tutoriales');
    afirmar(Object.values(partida.tutorials).every(v => v === true),
      'quedan guías sin marcar como vistas');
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

# ESTADO.md · Cascarín

Última actualización: **21-12-2026**. Actualizar este archivo al final de
cada sesión de trabajo, con fecha y resultado real de las pruebas.

## Qué hay hecho

Versión independiente y pública construida desde cero (no toca el prototipo
de Muse ni su partida; se empieza de cero). Carpeta local:
`~/workspace/cascarin`. ZIP de despliegue:
`~/workspace/your_files/cascarin-web.zip` (`index.html` en la raíz).

**Publicado el 21-12-2026** con el OK de Nahuel: repo público
https://github.com/NahuelMDR/cascarin (GPL-3.0), Supabase `cascarin`
(eu-west-3, esquema ejecutado con 10 tablas, Google activado) y
Cloudflare Pages conectado al repo en **https://cascarin.pages.dev**,
verificado cargando el juego en vivo. Pendiente la verificación en
producción con su móvil y dos cuentas (ver `CONTINUAR.md` sección 4).

- **Juego completo en castellano**, pestañas Inicio, Jugar, Tienda, Huerto,
  Ficha y Visitas:
  - Crear cascarín con nombre y color, **eclosión interactiva a toques**
    (21-12-2026): huevo original en SVG con el color elegido, 5 pulsaciones
    con grietas progresivas, sacudida creciente, trocitos de cáscara,
    bocadillo que reacciona (sin contador de puntos: el progreso se nota
    por las grietas y el bocadillo); al último toque la
    cáscara se parte en dos mitades, el bebé salta con hojas/confeti suave
    y respeta `prefers-reduced-motion`. Las grietas se guardan en el estado
    (`pet.hatchTaps`, con migración en `normalize()`), así que recargar a
    mitad no reinicia; recompensa y diario de nacimiento una sola vez.
    Botón real accesible con teclado y zona táctil grande.
  - **Dirección de arte (decisión de Nahuel, 21-12-2026)**: estilo moderno
    pulido como identidad, **nada de pixelado** ni tema pixelado
    desbloqueable; la nostalgia va en las mecánicas y la carcasa de
    juguete, no en pixel art. Detalle en `docs/ROADMAP.md`.
  - Estadísticas
    (hambre/alegría/energía/higiene/salud) con paso del tiempo amable por
    pasos horarios, cuidados (comer, dulce, caricia, limpiar, baño,
    dormir/despertar, medicina), XP/niveles y evolución
    bebé→niño→joven→adulto con variante según habilidad dominante.
  - Deseo rotativo con recompensa y caducidad sin castigo, personalidad de
    6 rasgos y favorito descubribles con «?», 3 misiones diarias, 16
    logros, colección de 20 formas con siluetas, 4 habilidades (Reflejos,
    Agilidad, Cuidado, Expresión) con tope diario de 30 puntos.
  - Minijuegos a pantalla completa: Atrapar estrellas y La serpiente
    (deslizamiento en móvil sin cruceta; flechas/WASD en escritorio),
    récords y recompensas con techo.
  - Tienda viva con stock diario por fecha de Madrid, oferta −30%,
    especial limitado y venta de sobrantes; huerto de 6 bancales con
    riego y cosecha en tiempo real; cocina con 6 recetas (la última
    secreta) y bonus de 2 horas; diario de eventos.
  - Bocadillo centrado sobre la mascota con colita a su cabeza; escena
    día/noche; exportar/importar partida en JSON.
- **Modo local** sin Supabase: guardado en `localStorage` y visitas con
  cascarines de ejemplo (caricia con enfriamiento diario en el navegador).
- **Sincronización preparada**: Supabase Auth con Google + Postgres con
  RLS (`supabase/schema.sql`), estado JSONB versionado con control de
  conflictos por `version`, perfil público opcional con apodo y foto de la
  mascota, lista de jugadores, visita en modo lectura y caricia diaria vía
  RPC seguras. Sin correos visibles.
- **Documentación**: `README.md`, `AGENTS.md`, `CONTINUAR.md`,
  `CONTRIBUTING.md`, `docs/ARQUITECTURA.md`, `docs/ROADMAP.md` (paquetes
  reordenados, ver abajo) y `PROMPT-OTRA-IA.md`.
- **Diseño y orden de paquetes (21-12-2026)**: orden fijado a
  **transversal inmediato → B1 casa escaparate + social mínimo → B2
  complementos → C mundo/calendario → E minijuegos por gestos → D vida
  larga**, con las 10 ideas de mayor impacto (rincón decorable con
  anfitrión, pegatinas/regalo diario/visita útil, misiones acumulables y
  regreso sin castigo, pausa amable gratis, rasgos eligiendo 1 de 2,
  carcasa moderna y mascota táctil, pueblo «Salir» con parque de vecinos,
  pesca/pecera, proyecto semanal y álbum de vida, código corto de amigo)
  y la lista negra de qué no hacer (muerte por descuido, cofres
  aleatorios, exclusivos que no vuelven/FOMO, farmear visitas, moneda
  premium, pixel art como identidad, etc.), todo como diseño propio en
  `docs/ROADMAP.md`. Dirección de arte confirmada por Nahuel: **moderno
  del todo, nada de pixelado**. Regla de Nahuel: **sin referencias a
  otros juegos** en código, documentación ni textos públicos.
- **Licencia GPL-3.0 (decisión de Nahuel, 21-12-2026)**: repo público con
  GNU GPL versión 3 (texto oficial completo en `LICENSE`), guía de
  contribuciones en `CONTRIBUTING.md` (quien aporta acepta GPL-3.0) y
  plantillas de incidencias en `.github/ISSUE_TEMPLATE/` (fallo e idea).
  Las mejoras publicadas también quedan abiertas.
- **Eclosión corregida (21-12-2026, feedback de Nahuel)**: huevo mucho
  más pequeño y responsive (`min(128px, 38vw, 30dvh)`, zona táctil grande
  con relleno), bocadillo siempre dentro de la escena (ancho máximo con
  margen y texto en varias líneas) y contador de puntos bajo el huevo
  eliminado. Escena, cabecera y rejillas revisadas para 320 px.
- **Paquete B1 construido (21-12-2026, decisión de Nahuel: antes de
  publicar)**: pestaña **Casa** con rincón decorable de 8 huecos (pared,
  suelo, ventana, mueble, luz, planta, cuadro, alfombra), 32 piezas
  comprables (30-90 monedas, dos especiales 140/150; reventa al 40% sin
  bucle), vista previa antes de comprar/aplicar, 3 temas completos con
  lote al −20% de las piezas que faltan y 3 ambientes guardados.
  **Carcasa moderna de juguete** personalizable (6 colores, 6 dibujos,
  8 pegatinas) y ocultable, fina en móvil. **Mascota táctil**: respira,
  parpadea y al tocarla se aplasta/salta con bocadillo (respeta
  `prefers-reduced-motion`). **Anfitrión presente** en visita, en su
  rincón con su carcasa y accesorio, reaccionando a caricia, pegatina,
  regalo y visita útil; visita en modo lectura.
  **Social mínimo sin texto libre**: libro de pegatinas (8 sellos, 1 por
  visita y día), regalo diario sin coste de bandeja de 3 cositas
  efímeras (1 por anfitrión, máximo 5/día), visita útil (regar su planta
  o dejar su snack favorito; +8 monedas y Expresión solo en las 3
  primeras del día), código corto de amigo `CAS-XXXX` con buscador,
  favoritos, postal del rincón descargable como imagen y libro de
  visitas con quién vino y qué gesto dejó. Topes por fecha de Madrid.
  **Seguridad desde el día 1**: moderación de apodos en cliente y
  servidor (longitud, sin enlaces, palabras vetadas normalizadas),
  bloquear/denunciar (motivos cerrados) y antispam por topes en servidor;
  `supabase/schema.sql` ampliado de forma idempotente (tablas de
  pegatinas/regalos/visitas útiles/bloqueos/denuncias, RLS sin escritura
  directa, RPC seguras). Modo local completo con vecinos de ejemplo que
  devuelven el gesto a tu libro. Integración sin duplicar: 2 misiones
  nuevas (decorar/visitar, máximo 1 de las dos al día), 2 logros y
  diario sin spam. Migración de partidas antiguas sin perder nada.
- **Mejora B1.1 construida en cliente y lógica (21-12-2026, pedido de
  Nahuel)**: comprar decoración va a un **inventario con cantidades**
  (`home.inventory`) y se pone donde se quiera (**colocación libre**
  `home.placed`: arrastrar con dedo/ratón o tocar objeto + tocar sitio,
  frente/atrás, espejo, tamaño pequeño/mediano/grande, retirar al
  inventario, máximo 24 puestos y centro limitado para que nada se salga
  de la habitación). El fondo (pared/suelo/ventana) sigue por huecos.
  Temas: comprar el lote (−20% de lo que falta) mete las piezas en el
  inventario y «Colocar el conjunto» las pone en preset tras confirmar;
  3 ambientes guardan fondo + colocaciones y al cargar retiran lo puesto
  al inventario y consumen de ahí, avisando si falta alguna pieza sin
  duplicar ni perder (invariante inventario + colocadas = total poseído).
  Migración en `normalize()` desde los huecos B1 sin perder nada.
  **Imágenes PNG** (`assets/decor/<id>.png` en las 20 piezas libres y
  `assets/accesorios/<id>.png` en los 6 accesorios) con reserva a emoji
  si falta el archivo, también en visita y postal. **Social de verdad**:
  regalar decoración/semilla/comida desde el inventario o «Comprar para
  regalar» en la Tienda, con frase de lista cerrada, bandeja de regalos
  en Visitas y aceptar sin duplicar (máximo 3 enviados/día y 1 por
  amigo/día, bloqueo corta ambos sentidos); **ayudas de visita** (regar
  su huerto, dejarle un snack, ordenar su rincón, jugar un rato; 1 al
  día por anfitrión y recompensa solo en las 3 primeras). Modo local
  completo con vecinos de ejemplo y regalo de ejemplo ocasional en la
  bandeja. Contrato cliente↔servidor reconciliado en la integración
  final: RPC reales `enviar_regalo`, `aceptar_regalo`,
  `bandeja_regalos` y `ayudar_en_visita`; el cliente sincroniza antes
  de cada acción, el servidor descuenta/cobra/suma sobre la partida
  guardada y el cliente adopta `{partida, version_partida}` sin
  descontar ni sumar también en local (sin doble cobro ni doble suma).
- **Casa simplificada + tutorial + tienda con botones (21-12-2026,
  feedback de Nahuel: la habitación se había complicado)**: Casa queda
  con la habitación protagonista y una sola fila de 4 botones
  (Inventario, Temas, Ambientes, Carcasa), cada uno con su hoja
  inferior (abrir uno cierra el anterior; también se cambia desde la
  propia hoja) y ayuda «?» discreta. Inventario en rejilla simple con
  «Poner»; vender/regalar/vista previa en el detalle del objeto.
  Objeto seleccionado con mini-barra pegada (Mover, Tamaño, Girar,
  Guardar y «Más» con frente/atrás/tamaños); tocar fuera deselecciona,
  «Mover» arma el tocar-para-soltar y el arrastre sigue igual. Temas y
  ambientes como tarjetas con miniatura; carcasa con muestras tocables
  de color/dibujo/pegatina y ocultar; postal dentro de Ambientes.
  Comprar decoración vive solo en Tienda → Decoración (antes también
  había catálogo en Casa). Inicio sin controles de casa. **Tutorial
  guiado de la habitación**: primera entrada en Casa, 6 pasos
  oscureciendo el resto y resaltando el elemento, bocadillo corto con
  Siguiente/Saltar, repetible desde «?», estado en la partida
  (`tutorials`, migración en `normalize()`), pieza de práctica única
  (helecho) si no hay objeto libre en el inventario y «Ir a la tienda»
  si aun así está vacío; patrón reutilizable en `docs/TUTORIALES.md`.
  **Tienda con botones**: categorías fijas Hoy, Comida, Semillas,
  Cocina, Decoración y Accesorios (cada producto en una sola; Hoy es
  el escaparate del especial y la oferta), tarjetas uniformes con
  imagen, nombre, «Tienes N», precio/stock y botón principal, y
  detalle al tocar para vender sobrantes, regalar, dar, poner en casa
  y vista previa. Categoría recordada en la sesión. Sin perder
  ninguna función anterior y conservando partidas.
- **Ayuda guiada en todas las pestañas + habitaciones comprables
  (21-12-2026, feedback de Nahuel)**: tutorial guiado corto la primera
  vez que se entra en cada pestaña (Inicio 4 pasos, Jugar 3, Tienda 4,
  Huerto 4, Casa 6, Ficha 5, Visitas 5), saltable, sin reaparecer solo,
  repetible desde el «?» de cada pestaña, estado por pestaña en
  `tutorials` con migración, sin salir encima de crear/eclosionar ni
  en pestañas bloqueadas; patrón en `docs/TUTORIALES.md`. **Comprar
  más habitaciones** en Casa: hasta 4 en total, precios 200/450/800
  monedas (la 2ª en 2-4 días con el ingreso típico), confirmación con
  precio y saldo, nombre de lista o propio validado, renombrable,
  selector por chips compactos, inventario compartido y ambientes por
  habitación (decisión para no duplicar ni perder objetos); la
  habitación de siempre pasa a ser la primera («Salón») por migración
  y la visita muestra las habitaciones del anfitrión en modo lectura
  si su vista pública las trae. **Deseleccionar objetos arreglado**
  (fallo reportado): tocar el fondo vacío, tocar otra vez el objeto,
  «✕» en la mini-barra o Escape; arrastrar nunca deselecciona. Causa:
  el `pointerup` reseleccionaba siempre y el clic caía en el objeto,
  excluido del handler del fondo. **Alfombra inicial visible**: la de
  lana era crema casi igual que la pared y en su lienzo cuadrado se
  leía como tira pálida (parecía transparente); la inicial pasa a ser
  la de olas azul, las 4 alfombras se regeneraron con bases sólidas y
  contraste, y quien ya tenía la de lana la conserva y recibe la de
  olas. **Lámpara normal por defecto**: nueva «Lámpara de pie» PNG
  original sustituye a la velita inicial (la velita sigue comprable a
  20); migración única que convierte solo la velita inicial sin tocar
  nada comprado.
- **Modo Editar en Casa + regalar solo en visita (21-12-2026, feedback
  de Nahuel)**: la alfombra quedaba detrás de la mascota y no se podía
  seleccionar, así que Casa tiene botón principal **«Editar
  habitación»**. Fuera de edición la habitación se mira, la mascota se
  toca y reacciona y los objetos no se seleccionan por accidente. En
  edición la mascota se aparta a un lado, se atenúa y deja pasar los
  toques; todos los objetos se pueden tocar directamente y también
  elegir desde la tira compacta **«En esta habitación»** (miniatura y
  nombre, también lo tapado por otros), con resaltado y mini-barra
  (Mover/arrastrar, Tamaño, Girar, Guardar, frente/atrás,
  deseleccionar). **«Terminar»**, cambiar de pestaña o Escape (tras
  deseleccionar) salen de edición; poner un objeto desde el inventario
  o la Tienda entra en edición con él seleccionado. El tutorial de
  Casa pasa a 7 pasos y enseña Editar y la lista; quien ya lo vio no
  lo vuelve a ver solo y el «?» repite la versión nueva. **Regalar
  solo dentro de una visita** (decisión de Nahuel): se quitó de la
  Tienda, del inventario propio y de cualquier detalle, y el modal
  genérico de elegir amigo desapareció; dentro de la visita se elige
  algo de tu inventario o se compra una pieza en ese momento, con
  frase predefinida y los topes/bloqueos de siempre, y la bandeja de
  recibidos sigue en Visitas. Lógica y servidor de regalos sin
  cambios; solo cambió dónde se ofrece la acción.
- **Git local** con historial limpio y `.gitignore` que excluye secretos
  y archivos locales. Sin repo remoto ni push todavía.

## Verificado (21-12-2026)

- Pasada modo Editar + regalar solo en visita (21-12-2026):
  `node --check` en JS tocados; `tests/logic.test.js` **38/38**;
  humos jsdom `smoke-b1` **18/18**, `smoke-b11` **10/10**, `smoke-ux`
  **11/11**, `smoke-tutoriales` **12/12**, nuevo `smoke-editar`
  **10/10** (fuera de edición la mascota responde y los objetos no se
  seleccionan; Editar aparta la mascota y lista «En esta habitación»;
  alfombra elegida desde la lista y directamente, movida con Mover;
  Terminar y cambiar de pestaña salen de edición; regalar ausente en
  Tienda e inventario propio y funcional en visita con lo tuyo y
  comprando una pieza) y `remote-flow.test.js` **8/8** (regalar en
  visita contra Supabase falso, sin doble cobro), sin inglés ni
  referencias a otros juegos ni errores de consola. Capturas con
  Chromium headless a 320 y 390 px sin desbordes: Casa fuera de
  edición con botón «Editar habitación», edición con alfombra
  seleccionada, mini-barra, mascota apartada en la esquina y lista de
  objetos, y visita con «Regalarle algo» (inventario propio y comprar
  una pieza). El único error de red en headless fue el CDN externo de
  Supabase, ajeno a la app en modo local. Sin verificar en el móvil
  real de Nahuel: toque con dedo para arrastrar en edición y aspecto
  final en su pantalla.
- Pasada de tutoriales/habitaciones (21-12-2026): `node --check` en
  todo `js/` y `tests/`; `tests/logic.test.js` **38/38** (comprar
  habitación con precio/sin monedas/máximo/renombrar, migración a
  habitaciones sin perder nada, ambientes y temas por habitación,
  tutoriales por pestaña, alfombra/lámpara por defecto y migración de
  la velita, estrés de 500 operaciones entre habitaciones sin
  duplicar ni perder); humos jsdom `smoke-b1` **18/18**, `smoke-b11`
  **10/10**, `smoke-ux` **11/11**, nuevo `smoke-tutoriales` **12/12**
  (guía de cada pestaña aparece/salta/no reaparece/«?» repite,
  comprar y cambiar de habitación, deseleccionar de las tres formas y
  con Escape sin mover, arrastrar sin deseleccionar, alfombra y
  lámpara en el DOM) y `remote-flow.test.js` **8/8**, sin inglés ni
  referencias a otros juegos ni errores de consola. Capturas con
  Chromium headless a 320×640 y 390×760 sin desbordes ni cortes y
  toque real que selecciona/deselecciona; servido en local 200.
  Recursos: 27 PNG verificados (384×384, transparencia), hoja de
  contacto revisada visualmente con la lámpara nueva y las alfombras
  visibles sobre fondo claro y oscuro.
- `node tests/logic.test.js`: **32 pruebas superadas** (nueva: tutorial
  de la habitación — regalo único sin duplicar ni farmear al repetir,
  sin regalo si ya hay objeto libre pero con marca puesta, migración
  de partida sin campo y saneado de valores raros).
- QA de flujo en jsdom (modo local, guion temporal fuera del repo):
  tutorial automático de 6 pasos con hoja/mini-barra en su paso, no
  reaparece, se repite desde «?» sin duplicar el regalo, inventario
  rejilla/detalle/Poner, mini-barra completa, tocar fuera
  deselecciona, hojas de Temas/Ambientes/Carcasa, guardar objeto,
  categorías de tienda sin duplicados entre ellas y recordada en la
  sesión, comprar decoración al inventario y vender/regalar desde el
  detalle; segundo guion: inventario vacío ofrece «Ir a la tienda»,
  vista previa y poner desde el detalle de tienda, arrastre con
  puntero y tocar-para-soltar con «Mover». Sin errores de consola.
- `node --check` en todos los JS tocados.
- Pasada QA de humo UX (21-12-2026): `tests/smoke-b1.js` **18/18** y
  `tests/smoke-b11.js` **10/10** adaptados al nuevo flujo (saltar el
  tutorial, abrir hojas, comprar en Tienda → Decoración, vender/regalar
  desde el detalle, mini-barra) sin rebajar aserciones; nuevo
  `tests/smoke-ux.js` **11/11** (tutorial completo de 6 pasos, repetir
  desde «?» sin duplicar el helecho, saltarlo en partida nueva sin que
  reaparezca tras recargar, paneles exclusivos, poner y mini-barra
  completa, comprar en las 6 categorías con la categoría recordada en
  la sesión, vender/regalar desde el detalle, inventario sin objeto
  libre que guía a la tienda e Inicio sin controles de casa);
  `tests/remote-flow.test.js` **8/8** adaptado al nuevo acceso al
  regalo. Sin inglés, sin referencias a otros juegos y sin errores de
  consola en ninguno. Revisión CSS estática a 320 px con tres arreglos:
  la mini-barra se salía de la habitación (clamp fijo de 104 px con
  barra de hasta 270 px; ahora según su ancho real), la fila de
  pestañas desbordaba (7 botones de 46 px mínimos; ahora se reparten
  el ancho) y etiquetas de Casa/hoja con letra menor y corte seguro.

- `node tests/logic.test.js`: **31 pruebas superadas** (B1.1: inventario
  con cantidades y compra repetida, poner/mover con clamp —incluida la
  alfombra, más ancha—, frente/atrás/espejo/tamaño/retirar y tope de
  24, temas a inventario + colocar conjunto, ambientes sin duplicar ni
  perder con faltantes, migración desde huecos B1 y con cantidades
  raras e ids inválidos, regalar/aceptar/topes/bloqueo/comprar para
  regalar decoración, semilla y comida, ayudas 1/día con recompensa
  solo en 3, regalo de ejemplo local, registro remoto sin doble cobro
  ni doble suma y estrés aleatorio de 500 operaciones del invariante
  de objetos; más las anteriores adaptadas al modelo nuevo).
- `node tests/remote-flow.test.js`: **8/8 pasos** ejecutando la app
  real en jsdom contra un Supabase falso que se comporta como el SQL
  (descuenta, cobra, suma y paga sobre la partida guardada subiendo la
  versión): bandeja mapeada, aceptar suma una sola vez, si la RPC de
  envío falla el estado local no se toca, enviar descuenta una sola
  vez con los parámetros exactos, ayudar con recompensa suma 8
  monedas una sola vez y sube Expresión, repetir el mismo día se
  rechaza, ayudar sin recompensa no toca monedas ni versión y el
  estado final coincide entre cliente y servidor falso.
- `node tests/smoke-b11.js`: **10/10 pasos** en jsdom en modo local:
  comprar dos veces → inventario «Tienes 2» → poner → arrastrar con
  puntero → tocar-soltar → espejo/tamaño/frente → retirar → regalar a un
  vecino desde el inventario → aceptar el regalo de ejemplo de la
  bandeja → ayudar regando con reacción y tope → comprar para regalar
  en la Tienda, sin inglés, sin referencias a otros juegos y sin
  errores de consola.
- `node tests/logic.test.js` (histórico B1): **22 pruebas superadas** (las 11 anteriores
  —eclosión, migración, cuidados/deseo, tiempo amable, tienda sin bucle,
  huerto/cocina, misiones, minijuegos, evolución, rasgos— más 11 de B1:
  datos coherentes, decoración comprar/aplicar/vender puesta, tema con
  descuento y sin monedas, ambientes, carcasa, apodos vetados con trucos,
  topes sociales y bloqueo, visita útil solo 3 recompensadas, libro sin
  spam, migración B1 con ids inválidos y misiones sin 2 de casa/visita).
- `node tests/smoke-b1.js`: **18/18 pasos** ejecutando la app real en
  jsdom en modo local: crear/eclosionar, mascota tocable, Casa (huecos,
  vista previa, comprar/aplicar, ambiente guardar/cambiar/cargar, tema,
  carcasa color/dibujo/pegatina/ocultar, postal copiar/descargar),
  Tienda (comprar y vender decoración), Visitas (código, buscador, apodo
  con enlace rechazado, modal con rincón del anfitrión, pegatina/regalo/
  visita útil con aviso al repetir, caricia, favorito, libro, bloquear),
  sin inglés ni referencias a otros juegos y sin errores de consola.
- Sintaxis de todos los JS comprobada con `node --check`.
- Servido en local (`python3 -m http.server`): `index.html`, CSS y JS
  responden 200.
- Prueba de humo ejecutando la app real en jsdom (36 comprobaciones):
  creación, eclosión a toques (huevo SVG sin emoji, botón real con foco
  conservado, grietas y progreso por pulsación, bocadillo que reacciona,
  grietas guardadas a mitad, nacimiento con salto, cáscara partida y
  confeti), bocadillo, comer, pestañas Huerto/Tienda/Ficha,
  plantar y regar, rasgos con «?», visitas de ejemplo, visita en lectura,
  caricia local, minijuego de estrellas a pantalla completa y salir,
  serpiente abierta con tecla W, guardado en `localStorage`, sin textos en
  inglés ni nombre antiguo, sin errores de consola.

## Sin verificar (honesto)

- **Navegador real con tamaño móvil/escritorio**: el entorno de
  construcción no tenía Chromium; jsdom no pinta, así que el desbordamiento
  visual y la belleza en pantalla real quedan por confirmar en el móvil de
  Nahuel tras publicar (el CSS es responsive y compacto por diseño). Esto
  incluye la animación de eclosión: secuencia y estados están probados en
  jsdom, pero el aspecto del huevo, las grietas y el salto no se han visto
  pintados en un navegador real ni con el dedo.
- **Gesto de deslizar en la serpiente** con el dedo: implementado igual que
  en el prototipo que Nahuel ya confirmó, pero no simulado aquí.
- **Supabase/Google en vivo**: las RPC B1.1 se probaron contra Postgres
  real al construir el servidor y el flujo del cliente contra un
  Supabase falso en jsdom, pero OAuth sin conectar y todo ello sin
  probar contra un proyecto Supabase real con dos cuentas (gestos,
  bloqueos, denuncias, código de amigo, libro de visitas y conflicto
  entre dispositivos incluidos). Lista de pruebas pendientes al final
  de `supabase/schema.sql` y en `CONTINUAR.md`.
- **Cambio real de día** (stock y misiones) y crecimiento largo de cultivos
  de horas: lógica determinista por fecha y probada por pasos, no esperada
  en tiempo real.
- Nombre `cascarin` libre en Cloudflare Pages y repo `NahuelMDR/cascarin`
  sin crear: pendiente de las cuentas de Nahuel (ver `CONTINUAR.md`).

## Siguiente paso

**Publicar** (B1 ya está construido): seguir la checklist de
`CONTINUAR.md`: crear el repo público `NahuelMDR/cascarin` con GPL-3.0 →
Supabase/Google → Cloudflare Pages → verificación en producción con el
móvil de Nahuel y dos cuentas (incluido B1 social en real). Desplegar
solo con su OK. Después de publicar: ganancias transversales (pausa
amable, misiones acumulables, regreso sin castigo) y B2 complementos;
ver `docs/ROADMAP.md`.

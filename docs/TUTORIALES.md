# Tutoriales guiados de Cascarín

Patrón para enseñar una pantalla sin recargarla de texto: una guía corta
que oscurece el resto, resalta un elemento cada vez y muestra un
bocadillo breve con **Siguiente** y **Saltar**. Desde el 21-12-2026
(pedido de Nahuel) hay ayuda guiada en **todas las pestañas**: Inicio
(4 pasos: barras, cuidados, tocar a la mascota, deseo), Jugar (3),
Tienda (4: categorías, Hoy, comprar, inventario), Huerto (4: semilla,
plantar, regar/cosechar, cocinar), Casa (7, ver abajo), Ficha (5:
favorito «?», misiones, habilidades, rasgos «?», logros) y Visitas
(5: código, buscar, visitar, gestos, bandeja). Cada guía arranca solo
la primera vez que se entra en su pestaña, se puede saltar, no
reaparece sola y se repite desde el «?» discreto de esa pestaña; solo
una guía activa cada vez y nunca encima de crear, el huevo, la
celebración de la eclosión, un modal o una pestaña bloqueada. Estado
por pestaña en `tutorials` (`inicio, jugar, tienda, huerto, casa,
ficha, visitas, casaGift`), migrado en `normalize()`.

## Cómo funciona el de la habitación

- **Primera entrada en Casa**: la guía arranca sola una única vez. Se
  puede saltar en cualquier paso y no vuelve a aparecer por su cuenta.
- **Repetible**: el botón discreto «?» sobre la habitación la relanza
  cuando se quiera.
- **7 pasos**: la habitación → botón «Editar» (la mascota se aparta) →
  lo comprado en la Tienda llega al Inventario → «Poner» entra en modo
  Editar → lista «En esta habitación» para elegir cualquier objeto,
  también la alfombra detrás de la mascota → mini-barra para
  tamaño/girar/guardar y «Terminar» → Temas y Ambientes. Cada paso
  prepara la pantalla (abre o cierra la hoja inferior, entra o sale de
  edición, selecciona un objeto) para resaltar lo que toca. Quien ya
  vio la guía anterior no la vuelve a ver sola; el «?» repite esta
  versión nueva.
- **Pieza de práctica**: al empezar la guía por primera vez, si no hay
  ningún objeto libre en el inventario, se deja una pieza sencilla
  (helecho) para poder practicar «Poner» sin tener que comprar antes.
  Se entrega una sola vez: la marca `tutorials.casaGift` se pone en el
  primer inicio haya regalo o no, así repetir la guía nunca duplica la
  pieza ni permite farmearla. Si aun así el inventario está vacío (por
  ejemplo, al repetirla tras venderlo todo), el paso de «Poner» ofrece
  **Ir a la tienda** en vez de bloquear.
- **Al terminar o saltar**: la interfaz queda limpia (hojas cerradas,
  nada seleccionado) y la guía queda marcada como vista en la partida
  (`tutorials.casa`, migrado en `normalize()`; las partidas anteriores
  la ven la primera vez que entren en Casa tras actualizar).
- **Accesibilidad**: bocadillo con texto en vivo (`aria-live`), foco en
  «Siguiente» al cambiar de paso, Tab atrapado en el bocadillo, Escape
  salta la guía y `prefers-reduced-motion` quita las transiciones. El
  bocadillo se coloca en el lado contrario al elemento resaltado para
  no taparlo y cabe en 320 px.

## Patrón para añadir otro tutorial

1. **Estado** (`js/logic.js`): añadir su marca a `freshTutorials()` y
   a `TUTORIAL_IDS`, sanearla en `normalize()` y marcarla con
   `finishTutorial(state, 'id')`. Si la guía regala algo de
   práctica, hacerlo en lógica pura con su propia marca de una sola
   vez, como `startCasaTutorial()`, y probarlo en
   `tests/logic.test.js`.
2. **Pasos** (`js/app.js`): añadir la entrada en `tutorialSteps(id)`
   con la lista `{ target, text }` (3-6 pasos, texto de una frase) y
   preparar la pantalla por paso en `applyTutorialStep()`. El
   `target` es un selector del elemento a resaltar; marcarlo con
   `data-tutorial="…"` si no tiene un selector estable.
3. **Pintado**: reutilizar el motor (`startTutorial`,
   `maybeStartTutorial`, `endTutorial`, `bindTutorial`, overlay
   `.tutorial` en `css/casa.css` y `positionTutorial()`): foco
   luminoso sobre el elemento y bocadillo en el lado contrario. Solo
   un tutorial activo cada vez.
4. **Entrada y salida**: arrancar solo la primera vez que se entra en
   la pantalla (si su marca está a `false`), ofrecer repetirlo desde
   un botón «?» discreto de esa pantalla, y al saltar/terminar dejar
   la interfaz como estaba (sin hojas abiertas ni selecciones raras).
5. **Reglas de siempre**: todo el texto en castellano, sin spoilers,
   sin bloquear el juego (saltable siempre) y sin castigar: la guía
   enseña, no examina.

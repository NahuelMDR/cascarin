# Análisis de Pet Society → ideas para Cascarín

Fecha: 21-12-2026. Referencia pedida por Nahuel junto al análisis de
Tamaweb (ver `ANALISIS-TAMAWEB.md`). **Ideas y sistemas sí; arte, nombres,
textos y datos de Pet Society no.** Todo se adapta con implementación y
arte originales, en castellano y con estilo moderno del todo (decisión de
Nahuel: nada de pixelado).

## Qué fue y por qué triunfó

Pet Society (Playfish, beta en Facebook en agosto de 2008) era una mascota
antropomorfa que alimentabas, lavabas y vestías, y una casa que decorabas
con muebles. La casa y la mascota eran tu perfil social jugable: tus amigos
de Facebook entraban a verlas, abrazarla, alimentarla, limpiarla y dejar
regalos y mensajes en el libro de visitas. En su apogeo se citan unos
50-59 millones de jugadores mensuales, unos 5 millones diarios y hasta
100.000 dólares al día en objetos. EA compró Playfish en 2009 por unos
300 millones de dólares.

Claves del éxito:

1. **Autoexpresión como núcleo.** Mascota + casa = identidad. No había dos
   casas iguales; visitar era ver obra ajena.
2. **Sin ganar ni perder.** Actividades de minutos, accesible a no
   jugadores.
3. **Descubrimiento constante.** Miles de objetos, colecciones con huecos,
   novedades semanales con tema. Nunca estaba «terminado».
4. **El contenido lo creaban los jugadores** (cada casa distinta), y
   Facebook ponía el grafo de amigos, invitaciones y muro.
5. **Servicio vivo iterativo**: lanzó incompleto y añadió sistemas durante
   años según la comunidad.
6. **Monetización sobre todo cosmética**, comparativamente suave: monedas
   gratuitas y Playfish Cash premium para la Boutique, habitaciones grandes
   y atajos.

### Sus sistemas, en breve

- **Visitas diarias a amigos**: una vez al día por amigo daban monedas y
  experiencia; con 50 amigos eran unas 2.500 monedas diarias. Convirtió la
  lista de amigos en la principal fuente de ingresos y creó la cultura del
  «add me» para farmear. El Café permitía visitar casas de desconocidos.
- **Decoración**: hasta 12 habitaciones desbloqueables por nivel, parcelas
  de jardín, habitaciones secretas y grandes premium; objetos arrastrables,
  papel pintado, suelos, ventanas, puertas, patio y fachada (2011). Fotos
  de mascota y habitaciones.
- **Ropa**: recortable con prendas, zapatos, accesorios y pelucas;
  estilista para cambiar nombre/color/rasgos por tarifa.
- **Pueblo de tiendas** (comida, muebles, ropa, DIY, jardín, mercado,
  misterio, boutique premium, estilista, café, estanque, estadio, banco),
  con surtido que cambiaba **cada semana** con un tema.
- **Regalos**: gratuitos rotativos, objetos comprados para un amigo,
  pegatinas, personaje escondido (Hideeni) que dejaba un regalo en tu muro
  para los 5 primeros, objetos colaborativos que exigían ayuda de amigos o
  pago.
- **Minijuegos**: pelota, comba y frisbee en casa; carreras de vallas
  contra mascotas de dos amigos (con apuestas); pesca con cebo (vender,
  reciclar o acuario); cocina con temporizador que podía quemar el plato;
  excavar tesoros; lotería diaria; retos y misiones.
- **Jardín**: verduras que podían pudrirse, flores y árboles con ingreso
  pasivo diario.
- **Colecciones**: huevos/cajas misteriosas por conjuntos temáticos con
  premio al completar; duplicados y objetos antiguos alimentaban un
  mercado de intercambio en foros con escasez artificial.
- **Eventos y limitados semanales** (TWS/OWO: solo esta semana), fiestas de
  calendario y blog semanal. Hábito de «entrar a ver qué hay» a base de
  FOMO.
- **Presencia asíncrona barata**: la mascota del amigo estaba en su casa
  como NPC aunque su dueño no estuviera; carreras contra «fantasmas» de
  amigos. Sin multijugador síncrono. Es su lección técnica más aprovechable.

## Por qué cerró

EA anunció el cierre el 15-04-2013 y el juego aguantó hasta el 17-06-2013,
aún con ~1 millón de usuarios mensuales. Causas: el coste era la gente (un
equipo permanente produciendo temas semanales; el estudio llegó a ~160
personas), Facebook cerró los canales virales gratuitos, el público se fue
al móvil, EA había comprado en el pico y movió al equipo veterano a marcas
propias. No hubo exportación ni reembolso del Cash: mucha gente lo vivió
como perder a su mascota y su casa.

Lecciones: no comprometerse a una cinta semanal de contenido que exige un
equipo grande, no depender de un único canal ajeno, y que lo que el jugador
crea sea suyo y exportable.

## Qué tenemos ya en Cascarín

Cuidados/deseo/rasgos, misiones, logros, habilidades, colección de formas,
tienda viva, huerto, cocina, dos minijuegos y visitas entre cuentas
preparadas (perfil público opcional, visita en lectura, caricia diaria
segura). Falta el **bucle de escaparate**: algo tuyo que otros miren y un
gesto social diario con recompensa emocional.

## Ideas adaptables (coste S/M/L, impacto 1-5)

| Idea | Adaptación original | Coste | Impacto | Riesgos |
|---|---|---:|---:|---|
| Rincón-casa decorable por huecos | Escena moderna (pared, suelo, ventana, 6-10 huecos) tocando hueco y eligiendo objeto; 3 temas completos al principio. Escaparate de la visita. | M | 5 | Colocación libre cara y torpe en móvil: huecos dan el 80% de expresión con el 20% del coste. |
| Libro de pegatinas | Al visitar dejas un sello predefinido (corazón, flor, «¡qué bonito!») 1 vez/día; el dueño ve resumen al entrar. Sin texto libre. | S | 5 | Moderación casi nula; límite diario, solo perfiles que aceptan visitas. |
| Regalo diario sin coste | Bandeja de 3 cositas efímeras (flor, semilla, bocadito), 1 al día a un visitado; no sale de tu inventario ni se vende. | S/M | 5 | Validación en servidor, 1 por pareja y día; sin rachas. |
| Visita útil asíncrona | Regar una planta del anfitrión o dejar su snack favorito; recompensa pequeña solo en las 3 primeras visitas del día. | S/M | 4 | Nada de farmear 50 visitas ni mascota «sucia» para cobrar. |
| Anfitrión como NPC presente | El cascarín dueño está en su rincón con carcasa/complementos y reacciona a caricia y regalo. | S/M | 4 | Solo mostrar lo que el dueño expone. |
| Complementos visibles | Gorro, bufanda, lazo, mochila en huecos universales; se ven en visita y tarjeta. | M | 4 | Arte por forma; nada «solo premium». |
| Tema de temporada que vuelve | Tienda rota tema cada pocas semanas; al terminar pasa a catálogo de archivo o vuelve la temporada siguiente. | S/tema | 4 | Prohibido el «nunca volverá»; cadencia lenta y reutilizable. |
| Colección de objetos sin azar de pago | Siluetas «?» sin spoilers, premio de conjunto, duplicado útil (material). | M | 4 | Nada de cajas misteriosas de pago. |
| Minijuego social asíncrono | Relevo/carrera suave contra la marca grabada de un amigo o NPC; recompensa por participar/mejorar. Sin apuestas. | M | 3 | Sin ranking global; solo amigos y opción de ocultar. |
| Plaza de descubrimiento opt-in | Cascarines públicos rotativos para recibir visitas sin tener amigos en el juego; visitar 3 al azar/día. | M | 4 | Opt-in revocable, sin chat, bloquear/denunciar, límites. |
| Evento colaborativo de vecindario | Meta común con aportación diaria capada; misma recompensa para todos. | M | 3 | Que nunca dependa de reclutar; sin listas de quién no aportó. |
| Invitación 1 a 1 con regalo mutuo | Enlace/código personal, planta o pegatina conmemorativa una vez por invitado con tope; postal compartible de tu rincón. | S/M | 3 | Sin recompensas escalables por reclutar ni publicaciones automáticas. |
| Esquejes del huerto | Al cosechar, a veces un esqueje regalable de un solo uso. | S | 3 | Validación en servidor. |
| Compañerito de rincón | Bichito coleccionable que vive en casa y reacciona en visitas. | L | 3 | Bonito pero no sostiene el bucle; para mucho más tarde. |

## Lo que no traer

Moneda premium y boutique (pagos, menores, desconfianza; hoy no aporta
nada), objetos de una semana que no vuelven, cajas misteriosas de pago,
mercado de intercambio con escasez, farmear visitas, mascota castigada por
ausencia, cosechas que se pudren, apuestas/lotería como economía, depender
de invitaciones para progresar, texto libre sin moderación.

## Reordenación de paquetes que justifica

**Casa/decoración y social deben subir y hacerse juntos.** Decoración sin
audiencia es media función; visitas sin nada que mirar son un trámite. El
bucle que retenía era: decoro → me visitan y dejan un gesto → entro a ver
quién vino → quiero un objeto nuevo para enseñar.

1. **B1 Casa escaparate + social mínimo** (un solo paquete): rincón por
   huecos, anfitrión presente, pegatinas, regalo diario, visita útil con
   tope.
2. **B2 Complementos y carcasas visibles** + esquejes.
3. **C Lugares/clima/eventos amables** que alimentan el escaparate (temas
   que vuelven, plaza opt-in, evento colaborativo), por delante de E.
4. **E Minijuegos**, empezando por uno social asíncrono.
5. **D Escuela/trabajos/vacaciones** al final y replanteado como lugares
   que visitar, no obligaciones diarias.

## Fuentes

- https://petpedia.fandom.com/wiki/Pet_Society ·
  https://petpedia.fandom.com/wiki/House ·
  https://petpedia.fandom.com/wiki/Tips_And_Tricks ·
  https://petpedia.fandom.com/wiki/PS_Newbie_Guide
- https://www.polygon.com/2013/4/15/4226224/ea-closing-playfish-games-simcity-social-the-sims-social-pet-society
- https://www.engadget.com/2013-04-15-ea-retiring-playfish-facebook-games.html
- https://www.gamedeveloper.com/business/building-the-foundation-of-a-social-future
- https://www.gamedeveloper.com/design/playfish-the-social-gaming-provocateurs
- https://www.gamezebo.com/reviews/pet-society-review/
- https://es.wikipedia.org/wiki/Pet_Society ·
  https://es.wikipedia.org/wiki/PlayFish
- https://officialpetsociety.wordpress.com/tag/pet-society-forest-fairies/

Nota: las cifras de pico y cierre proceden de prensa y guías de época y no
coinciden exactamente entre fuentes; se dan como órdenes de magnitud.

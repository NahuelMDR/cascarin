# Roadmap de Cascarín

Paquetes de contenido pensados como bucles completos, con arte y textos
originales. **Orden fijado el 21-12-2026**:

**Transversal inmediato → B1 casa escaparate + social mínimo (HECHO el
21-12-2026, antes de publicar por decisión de Nahuel) → B2 complementos →
C mundo/calendario → E minijuegos por gestos → D vida larga.** Siguiente
paso inmediato: publicar (GitHub → Supabase → Cloudflare) y verificar B1
en el móvil de Nahuel y con dos cuentas reales.

La casa y lo social suben juntos (decoración sin
audiencia es media función y visitas sin nada que mirar son un trámite), C
se adelanta a E porque alimenta el escaparate, y D sigue al final pero con
ganancias rápidas adelantadas al bloque transversal. Cada paquete debe
conservar partidas, ir en castellano, sin spoilers («?» en lo no
descubierto), sin castigar la ausencia y verificarse en móvil antes de
entregar.

## Dirección de arte (decisión de Nahuel, 21-12-2026)

**Estilo moderno pulido como identidad de Cascarín, moderno del todo, nada
de pixelado** ni tema «clásico pixelado» desbloqueable. Formas redondeadas,
colores suaves, sombras y animaciones fluidas, pensado para atraer también
a gente nueva y no solo a nostálgicos. La nostalgia se busca con las
**mecánicas** (cuidar, eclosionar a toques, evolucionar, visitar) y con la
**carcasa de juguete** de la escena —materialidad de juguete: carcasa con
volumen y botones físicos, mascota grande y expresiva, microanimaciones con
peso—, no con pixel art. Todo el arte es original y en esta línea
moderna. Los temas futuros (carcasas de B1/B2) serán variantes modernas
de color y decoración, no cambios a pixel art. Cascarín es un juguete
moderno, suave y personal que vive en el móvil, se sincroniza entre
dispositivos y está íntegro en castellano.

## Las 10 ideas de mayor impacto

Diseño propio de Cascarín, ordenado por impacto en diversión y retención:

1. **Rincón-casa decorable por huecos + anfitrión presente en visita**
   (B1): pared, suelo, ventana y 6-10 huecos tocables; el cascarín dueño
   está en su rincón y reacciona. Es el escaparate que hace que visitar
   merezca la pena.
2. **Libro de pegatinas + regalo diario sin coste + visita útil con tope**
   (B1): sello predefinido al visitar, bandeja de 3 cositas efímeras,
   recompensa solo en las primeras visitas del día. Presencia social
   asíncrona barata, sin texto libre ni farmeo.
3. **Misiones acumulables + regreso sin castigo + novedades internas**
   (transversal): guardar hasta 3 días de misiones, resumen amable al
   volver y pantalla de novedades tras actualizar.
4. **Pausa amable/vacaciones gratis** (transversal): botón de descanso que
   congela necesidades y crecimiento, con postal al volver. Refuerza no
   castigar la ausencia.
5. **Rasgos al evolucionar eligiendo 1 de 2** (transversal): ampliar a
   18-24 rasgos con efectos suaves, sin negativos puros ni azar impuesto.
6. **Carcasa moderna de juguete + mascota táctil expresiva** (B1/UX):
   respira, parpadea, se aplasta al tocarla, mira al dedo; carcasa
   personalizable y ocultable, fina en móvil.
7. **Pueblo «Salir» con «?» + parque con vecinos** (C): calle vertical
   móvil con edificios-botón en silueta hasta descubrirlos y vecinitos
   originales con amistad.
8. **Pesca + pecera** (C/E): especies por franja/estación con siluetas,
   sirven de ingrediente, venta o decoración viva de la casa.
9. **Proyecto semanal amable + álbum de vida** (transversal): empresa de
   la semana sin fecha dura y diario automático de hitos, visitas y
   fiestas, privado por defecto.
10. **Código corto de amigo + tarjeta compartible** (social): código tipo
    `CAS-7K2P`, enlace y QR; imagen con mascota y código solo si el perfil
    es público. Antes de desplegar lo social: moderación de nombres,
    bloquear/denunciar y antispam desde el día 1.

## B1.1. Inventario, colocación libre, PNG y regalos/ayudas — integrado (21-12-2026)

Pedido de Nahuel tras probar B1: al comprar un objeto para la casa va a
un inventario y puede ponerlo donde quiera; los emojis como imágenes se
sustituyen por PNG originales; en lo social, poder regalar algo para
decorar, regar el huerto ajeno, etc.

- Inventario con cantidades + colocación libre (arrastrar o
  tocar-soltar, frente/atrás, espejo, tamaños, retirar, tope y límites
  para que nada se salga); fondo por huecos; temas a inventario +
  «Colocar el conjunto»; ambientes completos sin duplicar ni perder.
- PNG en las 20 piezas libres y los 6 accesorios, con reserva a emoji.
- Regalos de verdad (decoración/semilla/comida, frase cerrada, bandeja
  y aceptar, topes 3/día y 1 por amigo, comprar para regalar) y 4
  ayudas de visita con recompensa solo en las 3 primeras del día.
- Integración final hecha: arte PNG, RPC del servidor reconciliadas
  con el cliente (sincronizar antes, adoptar partida/versión después,
  sin doble cobro ni doble suma) y QA con estrés del invariante y
  flujo remoto contra un Supabase falso. Pendiente solo la
  verificación en móvil real y con dos cuentas antes de publicar.

## Transversal inmediato (antes o junto a B1)

Ganancias baratas que atacan la retención sin contenido nuevo; pueden ir en
la primera actualización tras publicar:

- Pausa amable/vacaciones gratis con postal al volver.
- Misiones acumulables (hasta 3 días, descartables, sin rachas).
- Regreso tras ausencia: resumen positivo «mientras no estabas…» (máximo
  3 asuntos) y regalo modesto tras 48 h, sin reproches.
- Novedades dentro del juego tras actualizar, cerrables.
- Brújula de evolución «?»: tendencia borrosa por habilidad dominante,
  silueta difuminada, sin revelar la forma.
- Rasgos al evolucionar eligiendo 1 de 2 cartas.
- Onboarding jugable de 60-90 s (saltable), estado de guardado visible en
  lenguaje humano («Guardado en este móvil / Sincronizado») y accesibilidad
  desde el principio (objetivos amplios, texto escalable, contraste, foco,
  lector, movimiento reducido).

## B1. Casa escaparate + social mínimo — HECHO (21-12-2026)

Un solo paquete, con el bucle de escaparate (decoro → me visitan y
dejan un gesto → entro a ver quién vino → quiero un objeto nuevo para
enseñar).

- Rincón-casa decorable por huecos (pared, suelo, ventana, mueble, pared,
  luz) con 2-3 temas completos al principio y vista previa en móvil; 3
  ambientes guardados.
- Carcasa moderna de juguete personalizable (colores, patrones, pegatinas
  originales) y ocultable.
- Anfitrión presente en visita: el cascarín dueño en su rincón, con
  carcasa y complementos, reaccionando a caricia y regalo.
- Libro de pegatinas (sello predefinido 1 vez/día, sin texto libre),
  regalo diario sin coste y visita útil con tope (regar una planta del
  anfitrión o dejar su snack favorito; recompensa solo en las 3 primeras
  visitas del día).
- Código corto de amigo, tarjeta/postal compartible de tu rincón y
  favoritos.
- **Requisito previo**: moderación de apodos/nombres, bloquear/denunciar y
  antispam antes de desplegar lo social.
- *Por qué primero:* es lo que más se ve, da destino a las monedas y
  convierte las visitas en bucle; sin audiencia la decoración es media
  función y sin escaparate las visitas son un trámite.
- *Resultado:* rincón de 8 huecos con 32 piezas y 3 temas, 3 ambientes,
  carcasa personalizable y ocultable, mascota táctil que respira y
  parpadea, anfitrión presente en su rincón al visitar, pegatinas,
  regalo diario de bandeja de 3, visita útil con recompensa solo en las
  3 primeras del día, código de amigo `CAS-XXXX`, favoritos, postal
  descargable, libro de visitas y moderación/bloquear/denunciar con
  topes en servidor. Verificado en local (22 pruebas de lógica y humo
  jsdom 18/18); falta verlo en móvil real y probar el SQL con dos
  cuentas tras publicar.

## B2. Complementos e identidad visible

- Complementos visibles por ranuras (cabeza, cuello, espalda, mano),
  equipar varios a la vez y combinaciones guardadas; se ven en visita y
  tarjeta.
- Conjuntos completos (fondo + 3-4 muebles + accesorio + carcasa) por
  piezas, con pista al obtener la primera.
- Taller de retales: flores/fibras/conchas/madera del huerto →
  decoración y accesorios; el duplicado se recicla en fichas de taller
  para variantes de color, no en monedas.
- Esquejes del huerto regalables de un solo uso; libreta de tesoros con
  siluetas tras pista; inventario para crecer (pestañas, buscador,
  favoritos, origen, deshacer compra) antes de multiplicar objetos.
- Escala de precios por ingreso diario amable y reventa al 30-50% del
  mínimo, revisada con datos reales.
- Foto de la escena para compartir (canvas → imagen descargable).
- *Por qué segundo:* profundiza la autoexpresión que B1 pone en escena y
  conecta huerto/cocina con la casa sin tocar el equilibrio.

## C. Mundo y calendario

- Pueblo compacto «Salir»: calle vertical móvil, edificios-botón, no
  descubiertos en silueta «?», paseo animado saltable.
- Parque con vecinos NPC originales, amistad y deseo «ver a X»; quedadas
  por lugar con conversación distinta por sitio.
- Buzón y correo diario (1-2 cartas/día, archivadas) y cartas por frases
  (saludo+tema+cierre originales, respuesta diferida).
- Clima amable con semilla diaria igual para todos (la lluvia riega un
  poco, sin castigos) y estaciones (paleta, cultivos/peces y ropa de
  temporada).
- Eventos estacionales propios que regresan: lo perdido vuelve al año
  siguiente o se consigue después; cumpleaños/aniversario con fiesta y
  tarta cocinable, sin castigo por entrar tarde.
- Pesca + pecera, mercado vivo con vecinos que dan pistas, restaurante/
  merendero, clínica amable, excursiones con postales coleccionables,
  patio con animalitos que ayudan al huerto.
- Plaza de descubrimiento opt-in (cascarines públicos rotativos + NPC de
  relleno marcados) y evento colaborativo de vecindario con recompensa
  común recuperable.
- *Por qué tercero y antes que E:* da mundo alrededor del bucle diario y
  alimenta el escaparate (temas de temporada que vuelven, objetos de
  lugar) con motivos para volver en fechas concretas, sin FOMO.

## E. Minijuegos por gestos

Pantalla completa, 20-45 s, un dedo, techo diario **compartido** entre
juegos (si no, cada juego nuevo multiplica el farmeo) y habilidad solo en
primeras partidas o al batir récord. Orden por encaje móvil:

1. Paquete rápido S: memoria de la despensa (secuencia de ingredientes),
   semáforo de gestos (inhibición) y hojas al viento (flick estacional).
2. Pesca en la charca, si no entró ya en C.
3. Salto de la valla (corredor de un toque) o cosecha exprés de 30 s
   arrastrando; uno de los dos.
4. Expresión: melodía de la cáscara (3 carriles) o cocina con gestos sin
   cámara.
5. Minijuego social asíncrono contra fantasmas/marcas de amigos, sin
   apuestas ni ranking global.
6. Torneo semanal con la misma semilla y recompensa cosmética, cuando haya
   5-6 juegos.
- *Por qué cuarto:* variedad barata de producir una vez exista el mundo;
  antes de D porque no exige jugadores veteranos.

## D. Vida larga

- Escuela de niño/joven: invitación al llegar a niño, clases cortas de las
  4 habilidades, sellos sin notas ni horas obligatorias.
- Trabajos de adulto: básico para todos + especiales por habilidad, paga
  diaria topada y anécdota; encargo diario amable al crecer.
- Etapa mayor opcional y retiro voluntario: «mayor» sereno, necesidades
  lentas, mentor y recuerdos; nunca por ausencia ni degradación.
- Pareja/generaciones: amistad→vínculo→huevo, el anterior visitable,
  hereda rasgo, patrón y recuerdo; álbum de linaje.
- Mundo secreto nocturno (jardín de luciérnagas/mundo de sueños) descubierto
  por carta, tono amable.
- *Por qué último:* brilla con jugadores de largo recorrido; construirlo
  antes sería para cascarines que aún no existen. Sus ganancias rápidas
  (pausa, rasgos, álbum) ya van adelantadas en el bloque transversal.

## Qué no hacer (lista negra)

Reglas de diseño propio de Cascarín; todo con arte, textos y nombres
originales y sin referencias a otros juegos:

- Pixel art como identidad (decisión de Nahuel: moderno del todo).
- Muerte por descuido, revivir pagando, inmortalidad, vacaciones pagadas
  para no perder la mascota; mascota castigada por ausencia y cosechas que
  se pudren.
- Ramas buenas/malas por estrellas, habilidad que fuerza la rama peor,
  rasgos negativos al azar sin elección, adivina que revela la evolución o
  la cría exacta.
- Cofres/cajas aleatorias como eje, gacha, boleto de suerte, apuestas y
  lotería como economía.
- Exclusivos temporales que no vuelven, códigos solo de un canal externo, FOMO;
  rutinas de varias entradas diarias obligatorias.
- Farmear visitas, depender de invitaciones para progresar, publicaciones
  automáticas, mercado de intercambio con escasez artificial.
- Moneda premium/boutique en esta fase; texto libre sin moderación.
- Cinta semanal de contenido insostenible, depender de un canal ajeno y
  encerrar lo creado sin exportación.

## Deuda técnica y mejoras continuas

- Fusionar conflictos de sincronización por secciones si se juega a la vez
  en dos dispositivos (hoy gana el último guardado completo).
- Notificaciones opcionales («tu cultivo está listo») solo si Nahuel las
  pide; nada de spam.
- PWA instalable (manifest + icono) cuando la web pública esté estable.
- Panel mínimo de moderación de apodos si el juego crece (hoy: apodo
  libre de 24 caracteres, sin correos visibles); requisito previo de B1.
- Catálogo de textos traducible desde ya, con el castellano como idioma
  principal.
- Cadencia sostenible: paquete pequeño cada 4-6 semanas sin fechas
  prometidas; novedades también dentro del juego, no solo fuera.

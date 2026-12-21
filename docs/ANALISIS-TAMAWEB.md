# Análisis de Tamaweb (y Pet Society) → ideas para Cascarín

Fecha: 21-12-2026. Encargo de Nahuel: analizar a fondo Tamaweb y su wiki
para «copiarle todo tipo de ideas», más Pet Society como segunda
referencia (detalle en [`ANALISIS-PET-SOCIETY.md`](ANALISIS-PET-SOCIETY.md)).

**Regla de oro:** ideas y sistemas sí; arte, textos, nombres, personajes,
código y datos de Tamaweb/Pet Society no. Todo se adapta con implementación
y arte originales, en castellano.

**Decisión de arte de Nahuel (21-12-2026): Cascarín será moderno del todo,
nada de pixelado ni tema pixelado desbloqueable.** La nostalgia se busca con
mecánicas, carcasa de juguete y animaciones, no con pixel art (ver §6).

Método: ocho agentes en paralelo, uno por aspecto, recorriendo la wiki
(https://tamaweb.wiki.gg/, solo 30 artículos e incompleta), el blog oficial
de actualizaciones (la fuente más fiable para lo reciente), itch.io y, para
Pet Society, wiki de fans y prensa de época. El juego de Tamaweb apenas
expone texto fuera de su cliente, así que no se inspeccionó una partida en
directo; donde una mecánica no está documentada se dice, no se inventa.

## 0. Resumen en una página

Tamaweb no gana por una mecánica, sino por **acumulación**: vida completa
(escuela, trabajo, pareja, vejez, generaciones), mundo con lugares,
economía con muchos canales, un minijuego nuevo cada 1-2 meses, comunidad
(Discord ~8.600 miembros, wiki, mods) y actualizaciones mensuales con
código de regalo. Su precio: presión temporal, muerte por descuido,
exclusivos temporales y una interfaz que el propio autor reconoce que
abruma.

Pet Society añade la otra mitad: **el bucle de escaparate** (decoro mi
casa → me visitan y dejan un gesto → entro a ver quién vino → quiero un
objeto nuevo para enseñar), con presencia social asíncrona barata.

Cascarín ya tiene el esqueleto íntimo y amable (cuidados, deseo, rasgos,
misiones, logros, colección, habilidades, tienda viva, huerto, cocina, dos
minijuegos, visitas preparadas). Lo que falta, por orden de valor:

1. **Casa escaparate + social mínimo juntos** (rincón decorable, pegatinas,
   regalo diario, visita útil).
2. **Ritmos largos amables**: misiones acumulables, regreso sin castigo,
   proyecto semanal, álbum de vida.
3. **Mundo compacto**: pueblo con «?», parque con vecinos, buzón/cartas,
   clima/estaciones, eventos que vuelven, pesca.
4. **Vida completa sin castigo**: rasgos que se acumulan eligiendo, pausa
   amable, etapa mayor, escuela/trabajos, generaciones con legado.
5. **Variedad de gestos** en minijuegos y un minijuego social asíncrono.

## 1. Mapa completo de sistemas

| Sistema | Tamaweb | Pet Society | Cascarín hoy |
|---|---|---|---|
| Etapas | Huevo→bebé→niño→adolescente→adulto→mayor, tiempos reales, cumpleaños manual o automático | Mascota sin edades claras; niveles desbloquean habitaciones | Bebé→niño→joven→adulto por XP; sin mayor |
| Evolución | Valoración de cuidados 1-3★ y/o habilidad dominante (>~30%); +300 personajes por combinatoria | — | Variante por habilidad dominante; 20 formas |
| Rasgos | 28-33 de personalidad aleatorios al crecer + de experiencia; herencia de 1 | — | 6 rasgos + favorito descubribles «?» |
| Habilidades | 3 (Resistencia, Lógica, Expresión), escuela/trabajo/objetos | Niveles de cocina etc. | 4 con tope diario |
| Disciplina | Elogiar/regañar, negativas, rabietas | — | No |
| Escuela/trabajos | Escuela niño/adolescente (10 clases/día); trabajos adulto, especiales >80 | — | Roadmap D |
| Pareja/generaciones | Citas, boda, huevo, árbol familiar, herencia | — | Roadmap D |
| Muerte/pausa | Muere por descuido; revivir 1 vez pagando; inmortalidad; vacaciones 250; casa de padres | Mascota sucia/hambrienta al volver | Tiempo amable; sin pausa explícita |
| Mundo | Casa + lista de destinos con paseo animado; ~20 lugares; teléfono virtual | Pueblo de tiendas; casa de amigos | Pestañas; sin lugares |
| NPC/vecinos | Médico, adivina, amigos del parque, espíritus, animales del patio, festivos | Mascotas de amigos como NPC | No |
| Correo | Correo diario, cartas por palabras, red social | Libro de visitas, muro | No |
| Clima/estaciones | 4 franjas, lluvia, 4 estaciones (presentación) | — | Día/noche |
| Eventos | Navidad, San Valentín, Halloween, descuentos, boleto diario | Temas semanales + limitados TWS/OWO | No |
| Economía | Moneda + puntos de misión→cofres + «me gusta» sociales; muchos canales de tienda | Monedas + Cash premium; boutique | Monedas; tienda viva con stock diario |
| Jardín/cocina | Semillas, riego exigente, recetas, cocina con cámara, fabricación | Jardín con podredumbre, cocina que se quema | Huerto 6 bancales amable, cocina 6 recetas |
| Casa/decoración | Fondos, muebles, conjuntos, temas, carcasa personalizable, mods | Hasta 12 habitaciones, ropa, fotos: el escaparate | Roadmap B |
| Minijuegos | 11 en centro + pesca, corredor, escuela; 20-45 s, un gesto, techo/partida | Carreras contra amigos, pesca, cocina, excavar | Estrellas y serpiente (género que Tamaweb no tiene) |
| Social | Hub con UID, «me gusta» canjeables, citas entre cuentas, Discord, wiki, mods | Visitas diarias que pagan, regalos, Café de desconocidos | Visitas preparadas (lectura + caricia segura) |
| Retención | Deseos, misiones diarias, códigos, actualizaciones mensuales, colección, generaciones | Bonus diario, visitas, temas semanales, colecciones | Deseo, misiones, logros, stock diario, huerto |
| Monetización | Gratis «paga lo que quieras» en itch.io; sin anuncios ni compras | Cosmética premium suave; ~100k $/día en el pico | Ninguna (original: puede monetizar) |
| Guardado | Local en navegador + exportar código; pérdidas frecuentes | Servidor Facebook; cierre sin exportación | Local + Supabase/Google preparado |

## 2. Ciclo de vida y progresión

Tamaweb llega a adulto en ~4,5 días (automático) o ~22 h de espera mínima
con cumpleaños manuales, y a mayor en ~18,5 días. La evolución depende de
la valoración de cuidados (1-3 estrellas) y, si una habilidad supera ~30%,
esa habilidad **sustituye** a la valoración y fuerza su rama (Resistencia→
1★, Lógica→2★, Expresión→3★), con interruptor en ajustes y una adivina que
enseña la próxima evolución y hasta la cría con cada amigo. Los +300
personajes salen de combinatoria (etapa × rama × 15 patrones de bebé ×
arquetipo), no de 300 diseños únicos. Al crecer gana un rasgo aleatorio de
28-33 con efectos mecánicos reales (también negativos); la cría hereda uno.
Disciplina con elogiar/regañar y negativas. Escuela con invitación y tope
diario; trabajos con paga alta y requisitos de habilidad; citas semialeatorias,
boda, huevo, árbol familiar. Muere por descuido (24-54 h según edad),
revive una vez pagando, y hay vacaciones/casa de padres como pausa. No hay
zodiaco.

**Adaptación a Cascarín** (coste S/M/L, impacto 1-5):

| Idea | Adaptación original | Coste | Impacto | Riesgos |
|---|---|---:|---:|---|
| Pausa amable | Botón «descanso/vacaciones» gratis que congela necesidades y crecimiento; postal al volver | S | 5 | Casi ninguno; refuerza no castigar ausencia |
| Rasgos al evolucionar eligiendo | Al crecer, elegir 1 rasgo entre 2 cartas; ampliar a 18-24 con efectos suaves, sin negativos puros | M | 5 | Evitar rasgo obligatorio; retroactivo para partidas viejas |
| Etapa mayor opcional | «Mayor» sereno, necesidades lentas, mentor y recuerdos; nunca por ausencia ni degradación | M | 5 | Arte por variante; tono celebración |
| Escuela (D) | Invitación al llegar a niño; clases cortas de las 4 habilidades, sellos sin notas | L | 5 | Coste de minijuegos; sin horas obligatorias |
| Trabajos (D) | Básico para todos + especiales por habilidad; paga diaria topada y anécdota | M/L | 5 | Inflación; farmeo |
| Generaciones (D) | Amistad→vínculo→huevo; anterior visitable; hereda rasgo, patrón y recuerdo | L | 5 | Guardado, tono, spoilers de la cría |
| Crecimiento a mi ritmo | La evolución se prepara pero se celebra al entrar; nunca fuera de pantalla | S/M | 4 | No saltarse la infancia |
| Brújula de evolución «?» | Tendencia borrosa por habilidad dominante, silueta difuminada, sin nombre | S | 4 | Spoilers |
| Travesuras amables | Se niega jugando, esconde cosas; elogiar/calmar/seguir el juego; nunca bloquea cuidados | M | 4 | Fricción si se repite |
| Hábitos aprendidos | Autonomía en el baño, madrugador, catador… por repetir acciones naturales | S/M | 4 | Farmeo: contar solo con tope diario |
| Álbum de linaje | Retratos, rasgos, favorito, trabajo, fechas y frase de recuerdo | M | 4 | Privacidad al compartir |
| Variantes por combinatoria | 20 formas × patrones/paletas/marcas heredadas en la colección | M/L | 4 | Arte y legibilidad móvil |
| Vínculo sin castigo | Constancia desbloquea pose/aura/accesorio al evolucionar; ausencia no baja de neutro | M | 3 | Culpa si se comunica mal |
| Signo de nacimiento propio | «Constelación de la cáscara» cosmética por fecha de eclosión (invención, no copia) | S | 2-3 | Sin ventajas por fecha |

**No copiar:** muerte por descuido, revivir pagando, ramas buenas/malas por
estrellas, habilidad que fuerza la rama peor, rasgos negativos al azar sin
elección, adivina que revela evolución/cría exacta, la cifra de 300 como
objetivo.

## 3. Mundo y lugares

No hay mapa explorable: casa + lista de destinos con paseo animado saltable
y un «teléfono» virtual (hub social, reparto, red social, correo). Lugares:
casa, patio con animales que ayudan al jardín, jardín, centro comercial
(boleto diario), mercado con stock rotativo y 2 NPC conversando, centro de
juegos, estanque de pesca (14 especies por franja horaria, acuario),
parque (conoce amigos de su edad), escuela, hospital, restaurante, trabajo,
adivina, oficina de correos (cartas componiendo palabras), inframundo
(Halloween, espíritus, inmortalidad), escapadas temporizadas al planeta
natal (12 destinos, 15 min-4 h), quedadas por lugar, casa de los padres,
vacaciones. Casi todo visible desde el principio; bloqueo por edad,
invitación, moneda, amistad, habilidad, hora/estación o generación. Clima:
4 franjas, lluvia aleatoria, 4 estaciones, sobre todo presentación.
Eventos: Navidad (doble cofre, personaje festivo), San Valentín, Halloween,
día de descuento.

**Adaptación** (selección; el detalle completo suma 28 ideas):

| Idea | Adaptación | Coste | Impacto | Riesgos |
|---|---|---:|---:|---|
| Pueblo compacto «Salir» | Calle vertical móvil, edificios-botón, no descubiertos en silueta «?» | M | 5 | Arte por edificio |
| Parque con vecinos NPC | Corre, +ánimo; vecinitos originales con amistad; deseo «ver a X» | M | 5 | Plantel y diálogos en castellano |
| Eventos con recuperación | Fiestas propias; lo perdido vuelve al año siguiente o se consigue después | M | 5 | FOMO prohibido |
| Cuidador/vacaciones | Pausa gratis indefinida con postal (ver §2) | S | 5 | Congelar huerto/misiones sin pérdidas |
| Pesca + pecera | Especies por franja/estación con siluetas; ingrediente, venta o pecera en casa | M | 5 | Franjas amplias, no horarios imposibles |
| Buzón y correo diario | 1-2 cartas/día: noticias, vecinos, pistas de eventos; se archivan | S | 4 | Spam/tarea diaria |
| Cartas por frases | Saludo+tema+cierre originales; respuesta diferida y a veces regalito | M | 4 | Solo frases predefinidas entre cuentas |
| Clima amable | Semilla diaria igual para todos; lluvia riega un poco; sin castigos | M | 4 | Rendimiento móvil |
| Estaciones | Paleta, cultivos/peces y ropa de temporada | M | 4 | Contenido por estación |
| Cumpleaños/aniversario | Fiesta, cartas de vecinos, tarta cocinable, recuerdo; sin castigo por entrar tarde | S | 4 | Zona horaria |
| Quedadas por lugar | Vecino o cuenta amiga; conversación distinta por sitio, +amistad | M | 4 | Contenido conversacional |
| Mercado vivo | Escena con vecinos que dan pistas, día de mercadillo anunciado por carta | M | 4 | Economía sin exploits |
| Excursiones + postales | 10 min-2 h o instantánea con energía; recuerdo/postal coleccionable | M | 4 | Esperas opcionales, nunca necesarias |
| Patio con animales | Cuenco que atrae animalitos que ayudan al huerto; se van sin drama | M | 4 | Bonificaciones suaves |
| Clínica amable | Diagnóstico claro y remedio cocinable; sin muerte ni urgencia | S | 3 | No asustar |
| Restaurante/merendero | Carta del día, plato raro, efecto mayor; deseo «comer fuera» | S | 3 | No dejar obsoleta la cocina |
| Oráculo de pistas «?» | Pista velada sobre forma o lugar sin revelar el qué | S | 3 | Sin spoilers |
| Plaza social entre cuentas | Amigos por código primero; corazones canjeables por decoración | L | 4 | Privacidad/moderación |
| Mundo secreto nocturno | Jardín de luciérnagas/mundo de sueños descubierto por carta; entrada jugando | L | 4 | Tono amable, sin muerte |
| Paseo animado, horarios, tablón, encuentros ambulantes, sobre sorpresa | Detalles de vida del pueblo | S | 2-3 | No frenar el uso diario |

Orden dentro de C: base mundo (pueblo, paseo, clima, estaciones) → vida
social (parque, buzón, cartas, quedadas) → calendario (eventos,
cumpleaños, cuidador) → actividades (pesca, restaurante, clínica, mercado
vivo, excursiones) → plaza entre cuentas y mundo secreto.

## 4. Economía y objetos

Cada canal resuelve una escasez distinta: mercado (necesidad, stock que
rota cada pocas horas, descuento ~50% algunos días), centro comercial
(decoración permanente, boleto diario), reparto (lo agotado, surtido
diario), restaurante (capricho con efecto mayor), tienda social (exclusivos
por «me gusta»), cofres de misión (azar). Venta de comida/platos, pero
muebles sin vender ni borrar (callejón de duplicados). Jardín exigente
(regar 2-3 veces/día, plantas que morían) que da ingredientes y materiales
para fabricar muebles/accesorios/fondos y conjuntos coordinados. Cocina con
recetas y efectos, rechazo si repites plato, favorito. Accesorios varios a
la vez; juguetes usables que suben diversión/habilidad. Rareza por origen
(solo cocinable, solo social, solo temporada) y códigos de regalo una vez
por cuenta. Escala: comida 2-40, juguete 50, vacaciones 250, trabajo
especial 225-400: sin sumideros permanentes la moneda se acumularía.

**Adaptación:**

| Idea | Adaptación | Coste | Impacto | Riesgos |
|---|---|---:|---:|---|
| Casa por capas y huecos | Pared, suelo, ventana, mueble, pared, luz, suelo; vista previa móvil; 3 ambientes guardados | M | 5 | Solapes con la mascota; temas propios |
| Conjuntos completos | Fondo+3-4 muebles+accesorio+carcasa, por piezas, pista al obtener la primera | M | 5 | Precio total; sin forzar gasto |
| Taller de retales | Flores/fibras/conchas/madera del huerto → decoración y accesorios; duplicado se recicla en fichas, no monedas | M | 5 | Farmeo si se vende caro |
| Escala de precios por ingreso diario | Comida 1-3% del ingreso diario amable; accesorio 30-80%; fondo/carcasa 150-300%; reventa 30-50% del mínimo | S | 5 | Revisar con datos reales |
| Materiales no comestibles | Cultivos ornamentales o flor/fibra extra; semillas básicas siempre; sin muerte de planta | S/M | 4 | No obligar a cultivar a diario |
| Encargo diario amable | 1 encargo/día al crecer, paga con suelo garantizado y tope | M | 4 | No repetir para farmear |
| Puesto complementario | 3 objetos no disponibles hoy, +15-25%; nunca esenciales | S | 4 | Canibalizar la rotación |
| Juguetes con uso y afinidad | Peonza, cometa, caja de música con animación; sin desgaste | M | 4 | Animaciones por forma |
| Accesorios por ranuras | Cabeza, cuello, espalda, mano; combinaciones guardadas | M | 4 | Solapes |
| Plato especial con tope | «De la casa» si ingredientes variados/frescos; venta con tope y precio decreciente | S/M | 4 | Bucle compra→cocina→venta |
| Libreta de tesoros | Colección de muebles/accesorios/platos/materiales con silueta tras pista | M | 4 | FOMO/spoilers |
| Duplicados útiles | Segundo ejemplar → fichas de taller para variantes de color | S/M | 4 | Sin cofres aleatorios: recompensa elegible |
| Inventario para crecer | Pestañas, buscador, favoritos, origen, deshacer compra | S/M | 4 | Hacerlo antes de multiplicar objetos |
| Rareza por origen | Logro/receta/visita/temporada que regresa; solo marco/color, no poder | S | 4 | Nada de gacha ni boleto de suerte |
| Segunda divisa social | «Vales de visita» solo cosméticos, no convertibles | M | 4 | Confusión en móvil |
| Merienda fuera, recetas de cuidado, códigos propios | Caprichos y regalos modestos con caducidad larga | S | 3 | Bonus no obligatorio |

## 5. Minijuegos y actividades

Centro con 11 minijuegos reconstruidos desde el blog (la wiki no tiene
página de minijuegos): atrapar, imitar/adivinar, timing difícil, memoria de
secuencia, lavar pulsando rápido, reacción con inhibición (banderas),
barrer hojas, adivinar número 1-9, siluetas de comida, rompecabezas
deslizante, recolectar fruta 30 s. Fuera: pesca (14 especies por hora),
corredor de saltos de un toque, escuela (ritmo, lógica, comba, parejas),
cocina con fotos y remover, excavar tesoro, trabajos, acariciar deslizando.
Recompensa ~60 por partida perfecta (techo por partida, no por día);
habilidades suben en escuela/actividades, no en el centro de juegos;
puertas por edad y logro por juego nuevo. Todo de un dedo: tocar, repetir,
deslizar, esperar-y-tocar, barrer. Crece un juego sencillo cada 1-2 meses.

Cascarín ya tiene estrellas (≈ atrapar) y serpiente, género que Tamaweb no
tiene. Roadmap E ya coincidía con añadidos reales suyos (memoria, pesca,
fruta, siluetas), lo que valida el rumbo.

**Adaptación ordenada por encaje móvil** (pantalla completa, 20-45 s, techo
diario compartido entre juegos, habilidad solo en primeras partidas o al
batir récord):

| # | Idea | Control | Habilidad | Coste | Impacto |
|---|---|---|---|---:|---:|
| 1 | Memoria de la despensa (secuencia de ingredientes) | Toque en orden | Cuidado | S | 5 |
| 2 | Pesca en la charca (colección por franja, ingrediente/álbum) | Toque + mantener/soltar | Reflejos | M | 5 |
| 3 | Salto de la valla (corredor, doble salto) | Toque en cualquier parte | Agilidad | M | 5 |
| 4 | Semáforo de gestos (inhibición) | Toque único con amagos | Reflejos | S | 4 |
| 5 | Cosecha exprés 30 s con obstáculos | Arrastrar, la mascota sigue | Agilidad | M | 4 |
| 6 | Siluetas de la cocina | Toque en opción | Cuidado | S | 4 |
| 7 | Hojas al viento (estacional: nieve/pétalos) | Flick | Agilidad | S | 4 |
| 8 | Melodía de la cáscara (3 carriles) | Toque en carril | Expresión | M | 4 |
| 9 | Cocina con gestos (sin cámara) | Toque + círculos | Expresión | M | 4 |
| 10 | Comba rítmica / copia la cara / baño de espuma frotando | Timing / toque / círculos | Agilidad/Expresión/Cuidado | S | 3 |
| 11 | Mosaico deslizante sin temporizador | Deslizar piezas | Cuidado | M | 3 |
| 12 | Escondite de números / excavar 3 montículos al día | Toque | Cuidado/— | S | 2 |
| 13 | Torneo semanal misma semilla, cosmético | El del juego | La del juego | L | 5 |

Orden: paquete rápido S (memoria + semáforo + hojas) → pesca titular →
salto o cosecha (uno) → expresión (melodía o cocina con gestos) → torneo
cuando haya 5-6 juegos. Clave anti-farmeo: techo **compartido** entre
juegos, o cada juego nuevo multiplica el farmeo diario.

## 6. Interfaz, arte y experiencia (moderno del todo)

Tamaweb vive dentro de un dispositivo huevo con tres botones y menú de
iconos al tocar la pantalla; carcasas cambiables/ocultables y personalizadas
con imagen, 10 temas de interfaz, fondos por habitación, mods de carcasa/
menú/fondos/accesorios/mascota. Pixel art colorido: reconocimiento
instantáneo y coherencia, pero expresiones esquemáticas, texto incómodo y
comparación directa con la franquicia que lo inspira. Móvil y escritorio,
Windows/Android/PWA, pantalla completa. Accesibilidad no destacada (sin
evidencia clara de lector de pantalla, teclado, reducción de movimiento o
contraste). Sin notificaciones push fiables; avisos internos y estado
crítico tardío. Guardado local con exportar código, sin cuenta, con
pérdidas frecuentes documentadas. Solo inglés; español por traducción
externa. Onboarding: nombre y eclosión, luego explorar y wiki.

**Decisión de Nahuel: moderno del todo, sin pixelado ni tema pixelado.**
El pixel art daría nostalgia inmediata, pero colocaría a Cascarín en
comparación directa con Tamaweb, limitaría expresión y legibilidad y
parecería homenaje derivado. El riesgo del moderno es parecer app infantil
genérica; se evita con **materialidad de juguete**: carcasa con volumen y
botones físicos, mascota grande y expresiva, sombras cálidas, microanimaciones
con peso, sonidos breves originales, vibración corta, rituales (eclosión
tocando el huevo con grietas progresivas, cumpleaños, baño, comida) y
personalización visible. El nostálgico reconocerá la experiencia por cómo
se toca, responde y se cuida.

| Idea | Adaptación | Coste | Impacto | Riesgos |
|---|---|---:|---:|---|
| Carcasa moderna de juguete | Cáscara/cápsula mate, colores, patrones, pegatinas originales, botones que se hunden; ocultable; fina en móvil, objeto completo en escritorio | M | 5 | Parecer copia o robar espacio: silueta propia |
| Mascota táctil expresiva | Respira, parpadea, se aplasta al tocarla, mira al dedo, reacciona por zona y estado | M | 5 | Rendimiento; reducción de movimiento |
| Pestañas + escena viva | Tocar cama/plato/planta/puerta abre su acción; distintivos sin revelar bloqueados | M | 5 | Duplicar rutas |
| Onboarding jugable 60-90 s | Nombre, eclosión, saludar, dar algo, jugar unos segundos; saltable; ayuda «?» | M | 5 | Tutorial largo espanta |
| Resumen al volver | «Mientras no estabas…» máximo 3 asuntos amables con acción directa | M | 5 | Lista de obligaciones |
| Guardado visible | «Guardado en este móvil / Sincronizado / Sin conexión» en lenguaje humano | M | 5 | Detalle técnico |
| Accesibilidad desde el principio | Objetivos amplios, texto escalable, contraste, foco, lector, movimiento reducido, icono+texto | M | 5 | Añadirla al final multiplica coste |
| Temas y fondos modernos | Claro/oscuro/colores, fondos día/noche con vista previa | M | 4 | Contraste |
| Importación segura con deshacer | Resumen antes de importar, copia automática, nunca sobrescribir en silencio | M | 4 | Conflictos local/nube |
| Ajustes explicados | Apariencia, sonido, ritmo de vida, avisos, guardado, accesibilidad, ayuda | S/M | 4 | Vertedero de opciones |
| Escritorio con espacio | Escena izquierda, pestaña derecha, atajos; móvil navegación inferior | M | 4 | Dos interfaces que probar |
| PWA y rendimiento | Instalable, arranque rápido, pausa al ocultar, modo ahorro | M/L | 4 | Cachés antiguas |
| Postal compartible | Imagen de mascota+carcasa+casa con vista previa, sin datos sensibles | M | 4 | Fondos privados |
| Textos traducibles | Catálogo de textos desde ya, castellano principal | S ahora | 3 | Traducir pronto dispersa |
| Foto local como fondo | Opcional, local por defecto, reducida, borrable | M | 3 | Privacidad/cuota |
| Notificaciones opt-in | Permiso tras días de uso, silencio, muy baja frecuencia | L | 3 | Spam |

Diferenciación en una frase: **Tamaweb recrea un dispositivo pixelado en el
navegador; Cascarín es un juguete moderno, suave y personal que vive en el
móvil y se sincroniza entre dispositivos.** Estar íntegro en castellano es
además ventaja competitiva frente a Tamaweb.

## 7. Social y comunidad

Tamaweb: centro social con mascotas ajenas, «me gusta» canjeables en tienda
temporal, búsqueda por UID (los códigos largos son queja recurrente; los
jugadores publican su UID en comentarios), citas/matrimonio entre cuentas
(adolescente+), amigos NPC con quedadas y deseos sociales, cartas por
palabras, correo diario, códigos de regalo (algunos exclusivos de Discord),
sin intercambio directo confirmado ni clasificación global. Comunidad:
Discord ~8.600 miembros como centro operativo, blog/devlogs mensuales,
wiki pequeña editable, mods con creador web de paquetes, repo público con
incidencias/PR y artistas que empezaron como jugadores. Circuito: jugar →
compartir UID/mascota → Discord → código/mod → volver con la actualización.

Pet Society aporta el bucle de escaparate y la presencia asíncrona (ver
[`ANALISIS-PET-SOCIETY.md`](ANALISIS-PET-SOCIETY.md)).

**Adaptación:**

| Idea | Adaptación | Coste | Impacto | Riesgos |
|---|---|---:|---:|---|
| Código corto de amigo | `CAS-7K2P`, enlace y QR; favoritos; bloquear/denunciar desde el día 1 | S/M | 5 | Enumeración/spam: límites y caducidad |
| Tarjeta compartible | Imagen con mascota, nombre, forma y código; solo si perfil público | S | 5 | Moderación de nombres |
| Plaza rotativa de vecinos | Mascotas públicas que rotan + NPC de relleno marcados; saludos prefabricados | M | 5 | Masa crítica: parecer vacío |
| Libro de pegatinas + regalo diario | Ver Pet Society | S | 5 | Sin texto libre |
| Discord + devlog | Solo cuando haya usuarios; normas y moderación; novedades también dentro del juego | S+M continuo | 5 | Moderación, menores, spam |
| Amistad entre mascotas | Confianza por visitas recíprocas, postales, deseo «ver a…» | M | 4 | Farmeo con cuentas falsas: topes |
| Buzón de regalos seguros | Flor/comida/decoración de lista blanca, aceptar/rechazar, transacción atómica | M | 4 | Duplicación |
| Postales por frases | Saludo+emoción+deseo con iconos | M | 4 | Bloqueo/denuncia igualmente |
| Puntos de visita canjeables | «Brillos» por visitantes únicos → cosméticos permanentes | S/M | 4 | FOMO si rotan rápido |
| Buzón diario de novedades | Visitas, regalos, carta, evento, actualización; agrupado y desactivable | S/M | 4 | Presión diaria |
| Evento cooperativo | Meta colectiva escalable con NPC; recompensa común recuperable | M | 4 | Masa crítica/FOMO |
| Código de regalo sin exclusividad | Sin caducidad, luego obtenible jugando; nunca solo Discord | S | 4 | Filtración: valor bajo |
| Votaciones y creadores | Votar decoración, convocatorias con créditos y licencia clara | S/M | 4 | Derechos de autor |
| Guía/wiki comunitaria | Guía oficial primero; wiki editable con masa y moderadores | S | 3 | Vandalismo/spoilers |
| Retos entre amigos | Cooperativos o tablón pequeño, voluntario, cosmético | M | 3 | Trampas/comparación |
| Editor/mods seguros | Paletas/patrones/fondos validados; nunca código de usuarios | L | 4-5 | Seguridad/IP/moderación |
| Vínculo especial | «Merienda de mejores amigas» con consentimiento; descendencia mucho después | L | 3 | Tono familiar |

Prioridad: antes de desplegar lo social, moderación de apodos/nombres,
bloquear, denunciar, antispam y código corto. Lanzamiento: tarjeta,
invitación, buzón, código de regalo, devlog. Después plaza, amistad,
postales, regalos. Con masa crítica: evento cooperativo, puntos, retos,
guía. Largo plazo: editor/mods.

## 8. Retención y monetización

Tamaweb retiene por acumulación emocional + novedad periódica + comunidad:
cuidado en tiempo real con sesiones de minutos, deseos concretos, misiones
diarias con puntos→cofres, rotación diaria comercial, rutinas con tope
(escuela, trabajos, huerto, animales), evolución/generaciones/colección
como ritmo largo (no hay semanales explícitas), mundo estacional, logros
con recompensa, eventos (Navidad doble cofre, Halloween, San Valentín),
códigos por actualización, paquetes mensuales que combinan sistema +
minijuego + objetos + logros, Discord/mods/wiki, hub social con tienda de
«me gusta». Monetización: gratis «paga lo que quieras» en itch.io, sin
anuncios ni compras visibles; alojamiento casi gratuito (GitHub Pages,
itch.io, wiki.gg, Discord). Su presión: muerte por abandono y vacaciones
pagadas como alivio.

**Adaptación:**

| Idea | Adaptación | Coste | Impacto | Riesgos |
|---|---|---:|---:|---|
| Proyecto semanal amable | «Empresa de la semana» sin fecha dura; progreso se conserva | M | 5 | FOMO si caduca |
| Misiones acumulables | Guardar hasta 3 días, descartables, sin rachas | S/M | 5 | Acumulación abrumadora |
| Regreso tras ausencia | Resumen positivo y regalo modesto tras 48 h; sin reproches | S | 5 | Abuso cerrar/abrir |
| Eventos que regresan | 4 fiestas propias/año, objetos vuelven o se compran después | M/evento | 5 | Producción |
| Álbum de vida | Diario automático de hitos, visitas, fiestas, fotos; privado por defecto | M | 5 | Privacidad |
| Cadencia sostenible | Paquete pequeño cada 4-6 semanas sin fechas prometidas | M continuo | 5 | Quemar al desarrollador |
| Recompensa elegible | «Semillas de recuerdo» → catálogo permanente, no cofre aleatorio | M | 4 | Farmeo si precios altos |
| Códigos sin exclusividad | Sin caducidad, luego obtenibles jugando | S | 4 | Obligación de seguir redes |
| Novedades dentro del juego | Pantalla tras actualizar, cerrable | S | 4 | Ruido |
| Logros con recompensa visible | Marco/fondo/pose/título para visitas | S/M | 4 | Completismo tóxico |
| Kudos sin exclusivos temporales | Flor/nota predefinida canjeable por cosméticos permanentes | M | 4 | Cuentas falsas |
| Comunidad ligera | Discussions/Discord solo con usuarios | S+M | 4 | Moderación |
| Estaciones visuales | Luz, huerto, decoración; ambiente, no progreso | M | 4 | FOMO estacional |
| Recordatorio opt-in suave | Máximo semanal, sin culpa | M | 3 | Spam |
| «Paga lo que quieras» en itch.io | 0 € con aportación sugerida 3-5 €, sin ventajas | S | 3-4 | Aparecer antes de jugar |
| Pack de apoyo futuro | Cosméticos y créditos, base gratuita siempre | M | 3 | Pay-to-win/FOMO |

Evitar copiar: muerte por abandono, vacaciones pagadas para no perderla,
cofres aleatorios como eje, exclusivos temporales de Discord/hub, rutinas
de varias entradas diarias, moneda premium y limitados que no vuelven
(Pet Society).

## 9. Tabla de ideas priorizadas (top 25)

Impacto = diversión/retención/social; coste S/M/L.

| # | Idea | Coste | Impacto | Paquete |
|---|---|---:|---:|---|
| 1 | Rincón-casa decorable por huecos + anfitrión presente en visita | M | 5 | B1 |
| 2 | Libro de pegatinas + regalo diario sin coste + visita útil con tope | S/M | 5 | B1 |
| 3 | Misiones acumulables + regreso sin castigo + novedades internas | S/M | 5 | Transversal |
| 4 | Pausa amable/vacaciones gratis | S | 5 | Transversal |
| 5 | Rasgos al evolucionar eligiendo 1 de 2 | M | 5 | Transversal |
| 6 | Carcasa moderna de juguete + mascota táctil expresiva | M | 5 | B1/UX |
| 7 | Pueblo «Salir» con «?» + parque con vecinos | M | 5 | C |
| 8 | Pesca + pecera (colección, cocina, casa) | M | 5 | C/E |
| 9 | Proyecto semanal amable + álbum de vida | M | 5 | Transversal |
| 10 | Código corto de amigo + tarjeta compartible | S/M | 5 | Social |
| 11 | Conjuntos completos + taller de retales con materiales del huerto | M | 5 | B2 |
| 12 | Eventos estacionales que regresan | M | 5 | C |
| 13 | Memoria de la despensa + semáforo + hojas (paquete S de gestos) | S | 4-5 | E |
| 14 | Salto de la valla (corredor un toque) | M | 5 | E |
| 15 | Etapa mayor + retiro voluntario | M | 5 | D |
| 16 | Escuela y trabajos por habilidad | L | 5 | D |
| 17 | Generaciones con herencia y álbum de linaje | L | 5 | D |
| 18 | Buzón/cartas por frases + quedadas por lugar | M | 4 | C |
| 19 | Clima y estaciones amables | M | 4 | C |
| 20 | Complementos visibles + esquejes del huerto | M/S | 4 | B2 |
| 21 | Plaza de descubrimiento opt-in | M | 4 | C/Social |
| 22 | Onboarding jugable + guardado visible + accesibilidad | M | 5 | UX |
| 23 | Inventario para crecer + duplicados a fichas + escala de precios | S/M | 4-5 | B |
| 24 | Minijuego social asíncrono contra fantasmas de amigos | M | 3-5 | E |
| 25 | itch.io «paga lo que quieras» + códigos sin caducidad + devlog | S | 4 | Publicación |

## 10. Hoja de ruta por paquetes (reordenada)

El análisis justifica reordenar B-E: casa y social suben juntos (Pet
Society), C se adelanta a E porque alimenta el escaparate, D sigue al final
pero con ganancias rápidas adelantadas.

- **Transversal inmediato (antes o junto a B):** pausa amable, misiones
  acumulables, regreso sin castigo, novedades internas, brújula de
  evolución «?», rasgos al evolucionar, onboarding/guardado visible/
  accesibilidad. Barato y ataca retención sin contenido nuevo.
- **B1. Casa escaparate + social mínimo:** rincón por huecos con 2-3 temas,
  carcasa moderna, anfitrión presente, pegatinas, regalo diario, visita
  útil con tope, código corto y tarjeta compartible. Requiere antes
  moderación de nombres, bloquear/denunciar y antispam.
- **B2. Identidad visible:** complementos, conjuntos completos, taller de
  retales con materiales del huerto, esquejes, libreta de tesoros,
  duplicados a fichas, inventario para crecer.
- **C. Mundo y calendario:** pueblo «Salir», parque/vecinos, buzón/cartas,
  clima/estaciones, eventos que regresan, cumpleaños, pesca/pecera,
  mercado vivo, excursiones/postales, plaza opt-in, evento colaborativo.
- **E. Minijuegos por gestos:** paquete S (memoria, semáforo, hojas),
  pesca si no entró en C, salto de la valla, melodía/cocina con gestos,
  minijuego social asíncrono, torneo semanal al final.
- **D. Vida larga:** escuela, trabajos, etapa mayor/retiro, pareja/
  generaciones/álbum de linaje, mundo secreto. Brillante con veteranos;
  construirlo antes sería para cascarines que aún no existen.

**Siguiente paso recomendado:** cerrar la publicación (GitHub, Supabase,
Cloudflare, verificación en móvil) y construir B1 como primer paquete,
porque sin audiencia la decoración es media función y sin escaparate las
visitas son un trámite. En paralelo, las ganancias transversales S
(pausa, misiones acumulables, regreso amable) pueden ir en la primera
actualización.

## 11. Qué no copiar (lista negra)

- Arte, textos, nombres, personajes, patrones, asignaturas, trabajos,
  lugares o datos de Tamaweb/Pet Society; pixel art como identidad.
- Muerte por descuido, revivir pagando, inmortalidad, vacaciones pagadas.
- Ramas buenas/malas, rasgos negativos al azar, adivina que revela.
- Cofres/cajas aleatorias como eje, gacha, boleto de suerte, apuestas.
- Exclusivos temporales que no vuelven, códigos solo de Discord, FOMO.
- Farmear visitas, depender de invitaciones, publicaciones automáticas.
- Moneda premium/boutique en esta fase; texto libre sin moderación.
- Cinta semanal de contenido insostenible; depender de un canal ajeno;
  encerrar lo creado sin exportación.

## 12. Fuentes consultadas

Tamaweb:

- Wiki: https://tamaweb.wiki.gg/ · FAQ:
  https://tamaweb.wiki.gg/wiki/FAQ_and_Tips · Rasgos:
  https://tamaweb.wiki.gg/wiki/Traits · Menú/lugares:
  https://tamaweb.wiki.gg/wiki/Main_menu · Mercado:
  https://tamaweb.wiki.gg/wiki/Market · Comida:
  https://tamaweb.wiki.gg/wiki/Food_list · Objetos:
  https://tamaweb.wiki.gg/wiki/Items_list · Patio:
  https://tamaweb.wiki.gg/wiki/Backyard · Jardín:
  https://tamaweb.wiki.gg/wiki/Garden · Centro de juegos:
  https://tamaweb.wiki.gg/wiki/Game_Center · Parque:
  https://tamaweb.wiki.gg/wiki/Park · Consulta:
  https://tamaweb.wiki.gg/wiki/Doctor%27s_Office · Escapadas:
  https://tamaweb.wiki.gg/wiki/Homeworld_Getaways · Ciclo de vida:
  https://tamaweb.wiki.gg/wiki/Life_cycle · Amigos:
  https://tamaweb.wiki.gg/wiki/Friends_system
- Web y blog oficial: https://tamawebgame.github.io/ ·
  https://tamawebgame.github.io/blog/ (actualizaciones citadas: escuela
  8/11/2025, rasgos 2/19/2026, trabajos 1.14.5, citas 11/28/2024, adivina
  3/13/2025, muerte/cuidados 3/24/2024, arquetipos 10/31/2025, minijuegos
  6/15/2025, 12/20/2025, 2/19/2026, 5/15/2026, 1.13, 1.15, pesca 1.16
  5/12/2026, restaurante 11/30/2025, correo 5/15/2026, quedadas 1/30/2026)
- Juego: https://autosam.github.io/Tamaweb/ · Creador de mods:
  https://autosam.github.io/Tamaweb/creator/
- itch.io: https://samandev.itch.io/tamaweb ·
  https://samandev.itch.io/tamaweb/purchase · devlogs de logros, Navidad,
  social y mods citados en el análisis por aspectos.
- GitHub: https://github.com/autosam/Tamaweb · Discord:
  https://discord.com/servers/tamaweb-1144657755093860372

Pet Society: ver fuentes en
[`ANALISIS-PET-SOCIETY.md`](ANALISIS-PET-SOCIETY.md).

Limitaciones: la wiki de Tamaweb tiene 30 artículos y partes
desactualizadas (la lista de lugares es de la v1.11); algunas páginas
devolvieron 403/429 y se usaron fragmentos indexados; el cliente del juego
no se inspeccionó en directo; la fórmula exacta de valoración de cuidados,
el detalle de trabajos 1.13 y algunos tiempos no están publicados. Las
cifras de Pet Society varían entre fuentes de época.

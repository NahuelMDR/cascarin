# Arquitectura de Cascarín

## Visión general

```
Navegador (móvil/PC)
  index.html + css/ + js/ (vanilla, sin compilación)
    ├─ logic.js    lógica pura del juego (estado → estado + mensajes)
    ├─ app.js      interfaz: pestañas, escena, formularios
    ├─ minigames.js estrellas y serpiente a pantalla completa
    └─ storage.js  localStorage + cliente Supabase (CDN supabase-js)
Cloudflare Pages   sirve los archivos estáticos (ZIP o desde GitHub)
Supabase           Auth con Google + Postgres con RLS
```

Por qué así: Nahuel despliega otros proyectos subiendo ZIP a Cloudflare
Pages y ya usa Supabase; sin compilación, cualquier IA gratuita puede
editar archivos sueltos y el despliegue es trivial. El juego funciona sin
cuenta (modo local) y gana sincronización al entrar con Google, sin
reescribir nada.

## Estado del juego

- Un único objeto JSON versionado (`schema: 1`) con mascota, estadísticas,
  inventario, huerto, deseo, rasgos, habilidades, misiones, tienda del día,
  logros, colección, récords, diario, perfil, casa (`home`: fondo por
  huecos en `slots`, inventario con cantidades en `inventory`,
  colocaciones libres en `placed` y ambientes), carcasa (`shell`) y
  social (`social`: código de amigo, favoritos, bloqueados, libro de
  visitas, bandeja de regalos y gestos enviados hoy) y tutoriales
  vistos (`tutorials`). Invariante de la
  casa: inventario + colocadas = total poseído de cada pieza.
- `createState()` crea, `normalize()` migra/repara estados antiguos o
  parciales, `applyTime()` aplica el paso del tiempo por pasos horarios.
- Toda acción (`care`, `buy`, `plant`, `cook`, `minigameFinish`…) muta el
  estado y devuelve `{ok, msgs}`; la interfaz solo pinta y guarda.
- Determinismo diario: misiones y stock de tienda se generan con semilla
  por fecha de Europe/Madrid, iguales para todos ese día y estables al
  recargar.
- Antifarmeo: habilidades con tope de 30 puntos/día, deseo con
  enfriamiento de 45 min, misiones con reclamo único, venta por debajo del
  precio de compra, recompensas de minijuego con techo.

## Interfaz: Casa, tutorial y Tienda

- **Casa simplificada**: la habitación es la protagonista, debajo el
  botón principal **«Editar habitación»** y la fila de 4 botones
  (Inventario, Temas, Ambientes, Carcasa), cada uno con su hoja
  inferior; abrir uno cierra el anterior. Fuera de edición la mascota
  se toca y reacciona y los objetos no se seleccionan; en edición la
  mascota se aparta y se atenúa sin tapar toques, y los objetos se
  eligen tocándolos o desde la tira «En esta habitación» (miniatura y
  nombre, también lo que esté tapado, como la alfombra detrás de la
  mascota). El objeto seleccionado muestra una mini-barra pegada a él
  (Mover, Tamaño, Girar, Guardar y «Más» con frente/atrás/tamaños);
  tocar fuera deselecciona, «Mover» arma el tocar-para-soltar
  alternativo al arrastre y «Terminar» o cambiar de pestaña sale de
  edición. Comprar decoración vive en Tienda → Decoración y llega al
  Inventario; vender va en el detalle del objeto, no en la rejilla.
  **Regalar solo se ofrece dentro de una visita** (algo de tu
  inventario o comprar una pieza en ese momento); nunca en la Tienda
  ni en el inventario propio. Inicio no lleva controles de casa: solo
  mirar y tocar a la mascota.
- **Tutorial guiado de la habitación**: primera entrada en Casa, 7
  pasos con foco luminoso y bocadillo (incluye el botón Editar y la
  lista «En esta habitación»), saltable, repetible desde «?», con
  pieza de práctica única si el inventario no tiene objetos libres.
  Patrón reutilizable en `docs/TUTORIALES.md`.
- **Tienda con botones**: categorías fijas (Hoy, Comida, Semillas,
  Cocina, Decoración, Accesorios); cada producto vive en una sola
  categoría y Hoy es solo el escaparate del especial y la oferta del
  día. Tarjetas uniformes (imagen, nombre, «Tienes N», precio, botón
  principal) y detalle al tocar para vender sobrantes, dar, poner en
  casa o ver la vista previa (sin regalar: eso vive en la visita).
  La categoría se recuerda durante la sesión.

## Datos en Supabase (`supabase/schema.sql`)

| Tabla | Contenido | Acceso |
|---|---|---|
| `game_saves` | `user_id`, `state` JSONB, `version`, `updated_at` | Solo el dueño (RLS) |
| `profiles` | `id`, `nickname`, `is_public`, `pet_snapshot` JSONB, `friend_code` único | Públicos visibles; editar solo el propio |
| `visits` | visitante, anfitrión, fecha | Leer las propias; crear solo vía RPC |
| `caresses` | visitante, anfitrión, día (PK triple) | Leer las propias; crear solo vía RPC |
| `stickers` / `gifts` / `useful_visits` | visitante, anfitrión, día, id/kind | Leer las propias; crear solo vía RPC |
| `blocks` | bloqueador, bloqueado | Solo el bloqueador; vía RPC |
| `reports` | denunciante, denunciado, motivo, día | Solo el denunciante; vía RPC |

Decisiones:

- **Partida como JSONB**: el estado evoluciona rápido (paquetes B–E) y no
  necesita consultas relacionales; versionar el JSON dentro (`schema`) y
  migrar en cliente es más simple que migrar tablas cada semana.
- **Foto pública separada** (`pet_snapshot`): lo que ven otros jugadores es
  una foto mínima (nombre, color, etapa, variante, nivel, accesorio,
  ánimo, rincón decorado y carcasa). Nunca la partida completa, nunca el
  correo.
- **Privacidad por defecto**: `is_public = false` hasta que el jugador lo
  activa en Visitas.

## Sincronización y conflictos

- Al entrar con Google: se descarga `game_saves`; si existe, manda la
  remota; si no, se sube la local (primera vez).
- Cada guardado sube con la `version` conocida y la incrementa
  (`update … where version = conocida`). Si otro dispositivo guardó antes,
  la actualización afecta a 0 filas: el cliente descarga la versión nueva,
  la adopta y avisa, en vez de pisarla.
- Guardado con debounce (600 ms) tras cada acción; `localStorage` siempre
  como copia inmediata, así el juego no se bloquea sin red.
- Limitación honesta: es «gana el último guardado completo», no fusión de
  cambios simultáneos en dos dispositivos a la vez. Para un juego de
  cuidados es suficiente; si algún día hace falta, el siguiente paso sería
  fusionar por secciones o pasar acciones a RPC.

## Visitas y acciones sobre mascotas ajenas

- Lista: `profiles` públicos ordenados por actividad reciente (máx. 30).
- Visitar: RPC `visit_pet(target)` — comprueba sesión, que no eres tú y
  que el anfitrión es público; registra la visita y devuelve su foto.
  La escena se pinta en modo lectura.
- Caricia: RPC `give_caress(target)` — una por visitante/anfitrión/día
  (Europe/Madrid) gracias a la PK de `caresses`; devuelve `ya-hoy` si se
  repite. El visitante no escribe jamás en `game_saves` ajeno.
- Gestos B1: RPC `leave_sticker` y `send_gift` (cositas efímeras, 1 por
  anfitrión/día y máximo 5/día), con ids de listas cerradas y sin texto
  libre. El anfitrión se pinta presente en su habitación decorada
  (fondo + colocaciones libres), en modo lectura.
- B1.1: regalos de verdad y ayudas, con el contrato cliente↔servidor
  reconciliado en `js/storage.js` (constante `RPC`): `enviar_regalo`
  (destinatario, tipo decoracion|semilla|comida, item_id, cantidad 1,
  frase_id, comprado), `aceptar_regalo` (regalo_id), `bandeja_regalos`
  y `ayudar_en_visita` (anfitrion, accion
  regar_huerto|snack|ordenar_rincon|jugar). Topes 3 regalos/día y 1
  por amigo, 1 ayuda al día por anfitrión con recompensa de 8 monedas
  solo en las 3 primeras, frase cerrada y bloqueo en ambos sentidos.
  El servidor descuenta del inventario, cobra la compra, suma lo
  aceptado y paga la recompensa sobre la partida GUARDADA, sube su
  versión y devuelve `{partida, version_partida}`. Por eso el cliente
  sincroniza (push) ANTES de enviar/aceptar/ayudar y adopta partida y
  versión DESPUÉS, antes de seguir guardando; con sesión remota no
  descuenta ni suma también en local (sería doble cobro/doble suma) y
  solo registra lo social que el servidor no toca (topes locales,
  contadores, diario, misión y Expresión, una sola vez:
  `recordRemoteGiftSent/Accepted/Help` en `js/logic.js`). Sin sesión,
  la lógica local aplica los mismos topes y efectos con vecinos de
  ejemplo. La foto pública lleva la casa tal cual (fondo, colocaciones
  libres e inventario de decoración) y el snack favorito solo si ya
  se descubrió.
- Seguridad social: moderación de apodo en cliente y en servidor
  (trigger: longitud, sin enlaces, palabras vetadas normalizadas),
  `block_profile`/`unblock_profile` (corta gestos en ambos sentidos),
  `report_profile` (motivos cerrados, 1 por perfil/día), `find_by_code`
  exacto por código de amigo y `my_guestbook` con los gestos recibidos
  (sin correos, excluye bloqueados). Topes diarios en servidor con día
  Europe/Madrid; la lógica local aplica los mismos topes en modo ejemplo.
- Funciones `SECURITY DEFINER` con `search_path` fijado y ejecución solo
  para `authenticated`; sin escritura directa del cliente en tablas
  sociales (RLS sin políticas de escritura y `revoke` explícito).
- En modo local, Visitas muestra cascarines de ejemplo con su rincón y
  los gestos funcionan con los mismos topes en el navegador; el vecino
  de ejemplo devuelve el gesto y queda en tu libro de visitas.

## Seguridad

- Clave `anon` pública en `js/config.js`; RLS en todas las tablas.
- `service_role` y secreto OAuth fuera del repo y del navegador.
- Nombres y apodos escapados al pintar (`esc()` en `app.js`).
- Sin analítica ni rastreadores.

## Rendimiento y compatibilidad

- Sin compilación ni dependencias propias; única librería externa:
  supabase-js por CDN (si falla o no hay config, el juego sigue en local).
- CSS con `dvh`, pestañas fijas y rejillas que se adaptan a móvil estrecho.
- Minijuegos en overlay a pantalla completa; serpiente con gestos táctiles
  (`touchmove` sin scroll ni zoom) y teclado en escritorio.

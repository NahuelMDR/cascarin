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
  logros, colección, récords, diario, perfil, casa (`home`: huecos,
  piezas, ambientes), carcasa (`shell`) y social (`social`: código de
  amigo, favoritos, bloqueados, libro de visitas y gestos enviados hoy).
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
- Gestos B1: RPC `leave_sticker`, `send_gift` (1 por anfitrión/día y
  máximo 5/día) y `useful_visit` (recompensa solo en las 3 primeras del
  día), con ids de listas cerradas y sin texto libre. El anfitrión se
  pinta presente en su rincón decorado, en modo lectura.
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

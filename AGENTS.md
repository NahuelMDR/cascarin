# AGENTS.md · Reglas del proyecto Cascarín

Para cualquier IA o persona que trabaje en este repo sin contexto previo.
Léelo entero antes de tocar código. Estado y pasos: `ESTADO.md` y
`CONTINUAR.md`.

## Qué es

Cascarín: juego web de criatura virtual (nace de un huevo, lleva su brote),
público, pensado para móvil y ordenador. Frontend estático modular sin
compilación, backend Supabase (Google + Postgres con RLS), despliegue en
Cloudflare Pages, repo GitHub `NahuelMDR/cascarin`. Dueño: Nahuel.

## Reglas del juego y la interfaz

- **Todo el texto visible en castellano**, sin excepciones salvo nombres
  propios. Si ves un texto en inglés, es un bug.
- **Bonito y compacto en móvil**: Nahuel juzga jugando en su teléfono. Nada
  cortado, tapado ni desbordado en pantallas estrechas; comprobar vista
  móvil antes de entregar cualquier cambio visual.
- **Minijuegos a pantalla completa**, por encima del menú, con salir y
  jugar otra vez siempre visibles.
- **La serpiente se controla deslizando el dedo** en móvil (sin cruceta,
  gira al mover el dedo, permite encadenar giros). En escritorio: flechas
  y WASD.
- **Bocadillo centrado sobre la mascota**, con la colita apuntando a su
  cabeza, en todos sus estados.
- **Sin spoilers**: lo no descubierto se muestra como «?» o silueta, sin
  revelar nombres (rasgos, favorito, recetas secretas, colección).
- **Descubrimiento progresivo**: no recargar la pantalla principal; lo
  nuevo va a su pestaña (Inicio, Casa, Jugar, Tienda, Huerto, Ficha, Visitas).
- **Paso del tiempo amable**: por pasos, sin castigar duro una ausencia
  normal; nada de muerte por descuido ni plantas muertas por olvidar regar.
- **Sin farmeo infinito**: recompensas con tope diario o enfriamiento,
  reclamos protegidos contra duplicados, vender siempre por debajo de
  comprar.
- **Conservar partidas**: cualquier cambio debe migrar el estado guardado
  (`normalize()` en `js/logic.js`), nunca resetear a los jugadores.

## Originalidad

- Nombre, arte, textos y código propios, con ideas originales siempre.
- **No hacer referencia a otros juegos** (regla de Nahuel, 21-12-2026):
  ni nombres, ni enlaces, ni comparaciones en el código, la
  documentación ni los textos públicos. El diseño de Cascarín se redacta
  como propio, sin atribución a ningún juego ajeno.
- El producto se llama **Cascarín** en público.
- Licencia **GPL-3.0** (decisión de Nahuel): repo público; quien publique
  una versión modificada debe publicar también su código con la misma
  licencia. Texto completo en `LICENSE`; aportaciones según
  `CONTRIBUTING.md`.

## Seguridad y cuentas

- **No subir secretos al repo**: ni `service_role` de Supabase, ni secreto
  OAuth de Google, ni contraseñas, ni `.env`. La clave `anon` de Supabase
  es pública y es la única que va en `js/config.js`.
- La seguridad de datos la dan las políticas RLS de `supabase/schema.sql`.
  Un visitante **nunca** puede modificar la partida de otro: las acciones
  sobre mascotas ajenas van por funciones RPC (`visit_pet`, `give_caress`).
- Nunca exponer correos de jugadores. El perfil público es opcional, con
  apodo y foto de la mascota, y con interruptor de privacidad.
- Revisar `git status` y el diff antes de cada commit/push.

## Flujo de trabajo con Nahuel

- **Desplegar solo con el OK de Nahuel.** Preparar el ZIP o el commit no es
  desplegar.
- **GitHub por su Chrome, sin conectores** (cuenta `NahuelMDR`); él entra
  con su sesión.
- **Cloudflare con Google, cuenta personal** (`nahuel12cba@gmail.com`),
  nunca email/contraseña ni cuenta de empresa.
- Nahuel se comunica en castellano, en mensajes cortos, y decide rápido:
  entregar opciones comprobadas y listas para elegir, decir claro lo que
  no está verificado, y no dar por hecho lo que solo se probó en local.
- Verificar antes de entregar: pruebas de lógica (`node tests/logic.test.js`),
  servir en local y revisar móvil y escritorio, consola sin errores.

## Arquitectura en una frase

`js/logic.js` es lógica pura y probada; `js/app.js` pinta; `js/storage.js`
guarda en local y sincroniza con Supabase con control de versión para no
pisar partidas entre dispositivos. Detalle en `docs/ARQUITECTURA.md`.

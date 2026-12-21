# Prompt para otra IA (copiar y pegar)

Pega el bloque siguiente a la IA que vaya a continuar Cascarín, junto con
el acceso al repo `NahuelMDR/cascarin` o a la carpeta del proyecto.

---

Eres la IA que continúa **Cascarín**, un juego web de criatura virtual de
Nahuel (nace de un huevo, lleva su brote; nombre, arte y textos originales).
Antes de tocar nada, lee en el repo: `AGENTS.md` (reglas obligatorias),
`ESTADO.md` (qué hay hecho y verificado, con fecha), `CONTINUAR.md`
(siguientes pasos) y `docs/ARQUITECTURA.md`.

Resumen técnico: frontend estático modular sin compilación (HTML/CSS/JS
vanilla: `index.html`, `css/`, `js/data.js`, `js/logic.js` con la lógica
pura, `js/app.js` con la interfaz, `js/minigames.js`, `js/storage.js`),
backend Supabase (Auth con Google + Postgres con RLS, esquema en
`supabase/schema.sql`), despliegue en Cloudflare Pages (proyecto
`cascarin`), repo GitHub `NahuelMDR/cascarin`. Sin configurar Supabase
funciona en modo local con `localStorage` y visitas de ejemplo.

Reglas que no se negocian:

- Todo el texto visible en castellano. Bonito y compacto en móvil, nada
  cortado ni tapado; comprueba la vista móvil antes de entregar.
- Minijuegos a pantalla completa. La serpiente se controla deslizando el
  dedo en móvil (sin cruceta); flechas/WASD en escritorio.
- Bocadillo centrado sobre la mascota con la colita a su cabeza.
- Sin spoilers: lo no descubierto como «?» o silueta.
- Ideas originales siempre y **sin referencias a otros juegos**: ni
  nombres, ni enlaces, ni comparaciones en código, documentación ni
  textos públicos. El producto se llama Cascarín y su licencia es GPL-3.0.
- Conservar las partidas guardadas: migra el estado en `normalize()`.
- Sin farmeo infinito ni recompensas duplicables; paso del tiempo amable.
- Nada de secretos en el repo: solo la clave `anon` pública de Supabase en
  `js/config.js`. Un visitante nunca puede modificar la partida de otro
  (RLS + RPC). Nunca mostrar correos.
- Desplegar solo con el OK de Nahuel. GitHub por su Chrome sin conectores.
  Cloudflare con Google, cuenta personal.
- Nahuel habla castellano y decide rápido: opciones comprobadas, y di
  claro lo que no hayas verificado.

Forma de trabajar: lógica nueva en `js/logic.js` con pruebas en
`tests/logic.test.js` (`node tests/logic.test.js`), interfaz en
`js/app.js`, servir en local (`python3 -m http.server 8000`) y revisar
móvil y escritorio sin errores de consola. Al terminar, actualiza
`ESTADO.md` con fecha, qué hiciste, qué verificaste y qué queda sin
verificar.

Tu tarea ahora: [describe aquí el encargo concreto, p. ej. «implementa el
paquete B de docs/ROADMAP.md» o «conecta Supabase siguiendo CONTINUAR.md»].

# Cascarín 🌱

Cascarín es un juego web de criatura virtual: nace de un huevo con su brote,
crece contigo y se cuida desde el móvil o el ordenador. Incluye cuidados,
deseos, misiones diarias, logros, colección de formas, habilidades, dos
minijuegos (Atrapar estrellas y La serpiente con gestos), tienda con stock
diario, huerto, cocina, un rincón-casa decorable con carcasa de juguete
personalizable y visitas sociales a otros cascarines (pegatinas, regalos,
visita útil, código de amigo y libro de visitas, sin texto libre).

- **Web pública prevista:** Cloudflare Pages, proyecto `cascarin`
  (`https://cascarin.pages.dev`, si el nombre está libre).
- **Repo previsto:** GitHub `NahuelMDR/cascarin`.
- **Cuentas y guardado:** Supabase (Auth con Google + Postgres con RLS).
- Sin paso de compilación: HTML/CSS/JS vanilla en varios archivos.

> Nombre, arte, textos y código originales. No se hace referencia a
> otros juegos en el código, la documentación ni los textos públicos.

## Probar en local (sin cuentas)

```bash
cd cascarin
python3 -m http.server 8000
# abre http://localhost:8000
```

Sin configurar Supabase, el juego funciona en **modo local**: la partida se
guarda en el navegador (`localStorage`) y las visitas muestran cascarines de
ejemplo. Al configurar Supabase y entrar con Google, pasa a sincronizarse
entre navegadores.

Pruebas de lógica y de humo (flujo completo en modo local con jsdom):

```bash
node tests/logic.test.js
node tests/smoke-b1.js
```

## Conectar Supabase y Google (una sola vez)

1. Crea un proyecto en [supabase.com](https://supabase.com) (plan gratuito).
2. En **SQL Editor**, pega y ejecuta entero `supabase/schema.sql`.
   Es idempotente: se puede volver a ejecutar.
3. En **Authentication → Providers → Google**, actívalo. Necesitas un
   cliente OAuth de Google:
   - En Google Cloud Console crea credenciales OAuth 2.0 de tipo
     «Aplicación web».
   - URI de redirección autorizada:
     `https://TU-PROYECTO.supabase.co/auth/v1/callback`
   - Pega el ID de cliente y el secreto en Supabase (nunca en este repo).
4. En **Authentication → URL Configuration**:
   - Site URL: la URL pública final (p. ej. `https://cascarin.pages.dev`).
   - Redirect URLs: añade `http://localhost:8000`, la URL de Cloudflare
     Pages y cualquier dominio propio que uses después.
5. En **Project Settings → API** copia la URL del proyecto y la clave
   `anon`, y rellénalas en `js/config.js`. La clave `anon` es pública por
   diseño; la seguridad la dan las políticas RLS. **Nunca** pongas la clave
   `service_role` en el navegador ni en el repo.

## Desplegar en Cloudflare Pages

Opción A, subiendo el ZIP (como los demás proyectos de Nahuel):

1. Entra en Cloudflare con Google, cuenta personal.
2. Workers & Pages → Create → Pages → Upload assets.
3. Nombre del proyecto: `cascarin`. Sube `cascarin-web.zip`
   (con `index.html` en la raíz del ZIP).
4. Tras desplegar, añade la URL resultante a las Redirect URLs de Supabase
   si aún no estaba, y verifica la web en el móvil.

Opción B, desde GitHub (recomendada a futuro): conecta el repo
`NahuelMDR/cascarin` en Pages con **sin comando de compilación** y directorio
de salida `/` (la raíz). Cada push a `main` desplegará solo.

⚠️ Desplegar solo con el OK de Nahuel.

## GitHub

- Repo previsto: `NahuelMDR/cascarin`, **público con licencia GPL-3.0**
  (decisión de Nahuel, 21-12-2026), para que la gente juegue, vea el
  código y pueda mejorarlo; las mejoras publicadas también quedan abiertas.
- Se crea y se sube desde el Chrome de Nahuel, sin conectores.
- `.gitignore` excluye secretos y archivos locales (`.env`, claves, ZIP,
  `node_modules`, copias de partida). Antes de cada push, comprobar que no
  entra ningún secreto: `git status` y revisar el diff.
- `js/config.js` solo contiene la URL y la clave `anon` públicas de Supabase
  (o placeholders). El secreto OAuth de Google y la `service_role` jamás van
  al repo.

## Estructura

```
index.html            Entrada y pestañas
css/                  base, escena, paneles, minijuegos, casa
js/config.js          URL y clave anon de Supabase (placeholders)
js/data.js            Catálogos (cultivos, recetas, decoración, social…)
js/logic.js           Lógica pura del juego (probada con Node)
js/storage.js         Guardado local + sincronización Supabase + visitas
js/minigames.js       Estrellas y La serpiente a pantalla completa
js/app.js             Interfaz y render de pestañas
supabase/schema.sql   Tablas, RLS y RPC sociales (gestos, bloqueos…)
tests/                Pruebas de lógica y de humo (jsdom)
docs/                 Arquitectura y roadmap
```

Más detalle: `AGENTS.md` (reglas), `ESTADO.md` (qué hay hecho y verificado),
`CONTINUAR.md` (siguientes pasos), `docs/ARQUITECTURA.md`, `docs/ROADMAP.md`
y `PROMPT-OTRA-IA.md` (para delegar en otra IA sin contexto previo).

## Notas de futuro

- El estado del juego es un JSON versionado (`schema: 1`); al cambiarlo,
  ampliar `normalize()` en `js/logic.js` para no romper partidas guardadas.
- Las visitas usan una foto pública de la mascota (`pet_snapshot`), nunca la
  partida completa ni el correo.
- Paquete B1 (casa escaparate + social mínimo) hecho el 21-12-2026.
  Siguiente paso: publicar (GitHub → Supabase → Cloudflare, ver
  `CONTINUAR.md`). Después, en `docs/ROADMAP.md`: transversal inmediato,
  B2 complementos, C mundo/calendario, E minijuegos por gestos y D vida
  larga.

## Licencia

Cascarín es software libre: puedes usarlo, estudiarlo, modificarlo y
compartirlo bajo los términos de la **GNU General Public License versión
3** (GPL-3.0). Si publicas una versión modificada, debes publicar también
su código fuente con la misma licencia, para que las mejoras sigan
abiertas. El texto completo está en el archivo [`LICENSE`](LICENSE).

Quien quiera aportar, que lea [`CONTRIBUTING.md`](CONTRIBUTING.md): al
contribuir se acepta que la aportación va también con GPL-3.0.

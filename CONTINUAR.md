# CONTINUAR.md · Siguientes pasos de Cascarín

Para retomar el proyecto sin contexto previo. Lee antes `AGENTS.md`
(reglas) y `ESTADO.md` (qué hay hecho y verificado, con fecha).

## Checklist de conexión y publicación (orden recomendado)

### 1. GitHub — repo `NahuelMDR/cascarin`
- [ ] Crear el repo público `cascarin` en la cuenta `NahuelMDR`, desde el
      Chrome de Nahuel (sin conectores).
- [ ] Subir este proyecto (push del commit inicial o subida web de archivos).
- [ ] Comprobar en GitHub que no hay secretos: solo placeholders o la clave
      `anon` pública en `js/config.js`.

### 2. Supabase — proyecto y Google
- [ ] Crear proyecto Supabase (plan gratuito).
- [ ] Ejecutar `supabase/schema.sql` entero en el SQL Editor.
- [ ] Google Cloud Console: credenciales OAuth «Aplicación web» con
      redirección `https://TU-PROYECTO.supabase.co/auth/v1/callback`.
- [ ] Supabase → Authentication → Providers → Google: activar y pegar ID y
      secreto (el secreto no va al repo).
- [ ] Authentication → URL Configuration: Site URL pública y Redirect URLs
      (`http://localhost:8000`, URL de Pages, dominio propio si lo hay).
- [ ] Rellenar `js/config.js` con URL del proyecto y clave `anon`
      (Project Settings → API). Commit y push.

### 3. Cloudflare Pages — proyecto `cascarin`
- [ ] Entrar en Cloudflare con Google, cuenta personal.
- [ ] Crear Pages `cascarin`: conectar el repo de GitHub (sin compilación,
      salida `/`) o subir `cascarin-web.zip` con `index.html` en la raíz.
- [ ] Si el nombre `cascarin` está ocupado, elegir variante y anotarla aquí
      y en `ESTADO.md`.
- [ ] Añadir la URL final a las Redirect URLs de Supabase.
- [ ] Solo desplegar con el OK de Nahuel.

### 4. Verificación en producción (con dos cuentas si es posible)
- [ ] Abrir la URL pública en el móvil de Nahuel: crear cascarín, tocar el
      huevo hasta que nazca (grietas, sacudida, cáscara partida), cuidados,
      un minijuego, plantar/regar. Arte moderno pulido, nada de pixelado
      (decisión de Nahuel; ver `docs/ROADMAP.md`).
- [ ] Entrar con Google, jugar, abrir en otro navegador con la misma
      cuenta y comprobar que la partida sincroniza.
- [ ] Activar perfil público en dos cuentas y visitarse; dejar caricia y
      comprobar el enfriamiento diario.
- [ ] Comprobar que un visitante no puede modificar la partida ajena
      (RLS/RPC) y que no se ve ningún correo.
- [ ] Actualizar `ESTADO.md` con fecha y resultado real.

## Después de publicar

1. Paquete B (casa/decoración/carcasas) — ver `docs/ROADMAP.md`.
2. Paquete C (lugares/clima/eventos).
3. Paquete E (más minijuegos).
4. Paquete D (escuela/trabajos/vacaciones).

Cada paquete: lógica en `js/logic.js` con pruebas en `tests/`, interfaz en
`js/app.js`, migración de partidas en `normalize()`, todo en castellano,
verificación en móvil y actualización de `ESTADO.md`.

## Cómo trabajar en local

```bash
python3 -m http.server 8000   # http://localhost:8000, modo local sin cuentas
node tests/logic.test.js      # pruebas de lógica
```

Para probar la sincronización en local, rellena `js/config.js` y añade
`http://localhost:8000` a las Redirect URLs de Supabase.

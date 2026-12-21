# CONTINUAR.md · Siguientes pasos de Cascarín

Para retomar el proyecto sin contexto previo. Lee antes `AGENTS.md`
(reglas) y `ESTADO.md` (qué hay hecho y verificado, con fecha).

## Publicación hecha el 21-12-2026

- Repo público: https://github.com/NahuelMDR/cascarin (GPL-3.0, Issues).
- Supabase: proyecto `cascarin` (eu-west-3 París, plan gratuito),
  https://kchhjzagjditmgtclqot.supabase.co ; esquema ejecutado (10 tablas),
  Google activado, `js/config.js` con URL y clave anon pública.
- Cloudflare Pages: proyecto `cascarin` conectado al repo (rama `main`,
  sin compilación, salida `/`): **https://cascarin.pages.dev** en vivo.
  Cada push a `main` despliega solo; desplegar sigue necesitando el OK
  de Nahuel para el cambio.
- Pendiente: verificación en producción de la sección 4 (móvil real,
  Google, sincronización y social con dos cuentas).

## Checklist de conexión y publicación (hecha el 21-12-2026)

### 1. GitHub — repo público `NahuelMDR/cascarin` con GPL-3.0
Decisión de Nahuel (21-12-2026): repo **público con licencia GNU GPL
versión 3**; las mejoras publicadas también quedan abiertas. Ya están en
el proyecto `LICENSE` (texto oficial completo), `CONTRIBUTING.md` y las
plantillas de incidencias de `.github/ISSUE_TEMPLATE/`.
- [x] Crear el repo público `cascarin` en la cuenta `NahuelMDR`, desde el
      Chrome de Nahuel (sin conectores).
- [x] Subir este proyecto (push o subida web de archivos) y comprobar que
      GitHub reconoce la licencia GPL-3.0 y las plantillas de incidencias.
- [x] Comprobar en GitHub que no hay secretos: solo placeholders o la clave
      `anon` pública en `js/config.js`.

### 2. Supabase — proyecto y Google
- [x] Crear proyecto Supabase (plan gratuito).
- [x] Ejecutar `supabase/schema.sql` entero en el SQL Editor.
- [x] Google Cloud Console: credenciales OAuth «Aplicación web» con
      redirección `https://TU-PROYECTO.supabase.co/auth/v1/callback`.
- [x] Supabase → Authentication → Providers → Google: activar y pegar ID y
      secreto (el secreto no va al repo).
- [x] Authentication → URL Configuration: Site URL pública y Redirect URLs
      (`http://localhost:8000`, URL de Pages, dominio propio si lo hay).
- [x] Rellenar `js/config.js` con URL del proyecto y clave `anon`
      (Project Settings → API). Commit y push.

### 3. Cloudflare Pages — proyecto `cascarin`
- [x] Entrar en Cloudflare con Google, cuenta personal.
- [x] Crear Pages `cascarin`: conectar el repo de GitHub (sin compilación,
      salida `/`) o subir `cascarin-web.zip` con `index.html` en la raíz.
- [x] Si el nombre `cascarin` está ocupado, elegir variante y anotarla aquí
      y en `ESTADO.md`.
- [x] Añadir la URL final a las Redirect URLs de Supabase.
- [x] Solo desplegar con el OK de Nahuel.

### 4. Verificación en producción (con dos cuentas si es posible)
- [ ] Abrir la URL pública en el móvil de Nahuel: crear cascarín, tocar el
      huevo hasta que nazca (grietas, sacudida, cáscara partida), cuidados,
      un minijuego, plantar/regar. Arte moderno pulido, nada de pixelado
      (decisión de Nahuel; ver `docs/ROADMAP.md`).
- [ ] Entrar con Google, jugar, abrir en otro navegador con la misma
      cuenta y comprobar que la partida sincroniza.
- [ ] Activar perfil público en dos cuentas y visitarse; dejar caricia y
      comprobar el enfriamiento diario.
- [ ] B1 en real: decorar el rincón y verlo en la visita de la otra
      cuenta; pegatina, regalo y visita útil con sus topes; buscar por
      código de amigo; libro de visitas; bloquear y comprobar que corta
      los gestos en ambos sentidos; denunciar; apodo con enlace o vetado
      rechazado también en servidor.
- [ ] B1.1 en real: inventario y colocación libre en el móvil (arrastrar
      con el dedo, nada cortado a 320-390 px), PNG de decoración y
      accesorios cargando, regalar decoración/semilla/comida entre dos
      cuentas (bandeja, aceptar sin duplicar, topes 3/día y 1 por amigo,
      bloqueo), comprar para regalar y las 4 ayudas de visita con su
      efecto en el anfitrión, comprobando que no hay doble cobro ni
      doble suma y que tras cada acción se puede seguir guardando sin
      conflicto de versión (el contrato ya está reconciliado y probado
      contra un Supabase falso en `tests/remote-flow.test.js`).
      Regalar solo se ofrece dentro de la visita (lo tuyo o comprar una
      pieza ahí mismo), nunca en Tienda ni en el inventario propio.
- [ ] Modo Editar de Casa en el móvil real: botón «Editar habitación»,
      mascota apartada sin tapar toques, alfombra seleccionable desde
      «En esta habitación» y directamente, arrastrar con el dedo y
      «Terminar» (verificado en Chromium headless a 320/390 px y en
      `tests/smoke-editar.js`; falta el dedo en pantalla real).
- [ ] Comprobar que un visitante no puede modificar la partida ajena
      (RLS/RPC), que la escritura directa en tablas sociales falla y que
      no se ve ningún correo. Lista completa al final de
      `supabase/schema.sql`.
- [ ] Actualizar `ESTADO.md` con fecha y resultado real.

## Después de publicar

Orden fijado el 21-12-2026 (ideas priorizadas, lista negra de qué no
hacer y paquetes en `docs/ROADMAP.md`, como diseño propio y sin
referencias a otros juegos). Arte moderno del todo, nada de pixelado
(decisión de Nahuel).

1. **Transversal inmediato**: pausa amable/vacaciones gratis, misiones
   acumulables, regreso sin castigo, novedades internas, brújula de
   evolución «?», rasgos al evolucionar eligiendo 1 de 2,
   onboarding/guardado visible/accesibilidad.
2. **B1. Casa escaparate + social mínimo: HECHO el 21-12-2026** (antes de
   publicar, por decisión de Nahuel). Tras publicar, verificarlo en móvil
   real y con dos cuentas (ver checklist de arriba) antes de seguir.
3. **B2. Complementos e identidad visible**: complementos por ranuras,
   conjuntos completos, taller de retales con materiales del huerto,
   esquejes, libreta de tesoros, inventario para crecer.
4. **C. Mundo y calendario**: pueblo «Salir» con «?», parque/vecinos,
   buzón/cartas, clima/estaciones, eventos que regresan, cumpleaños,
   pesca/pecera, plaza opt-in.
5. **E. Minijuegos por gestos**: paquete S (memoria, semáforo, hojas),
   salto de la valla, melodía/cocina con gestos, minijuego social
   asíncrono, torneo semanal al final.
6. **D. Vida larga**: escuela, trabajos, etapa mayor/retiro,
   pareja/generaciones/álbum de linaje.

Cada paquete: lógica en `js/logic.js` con pruebas en `tests/`, interfaz en
`js/app.js`, migración de partidas en `normalize()`, todo en castellano,
verificación en móvil y actualización de `ESTADO.md`.

## Cómo trabajar en local

```bash
python3 -m http.server 8000   # http://localhost:8000, modo local sin cuentas
node tests/logic.test.js      # pruebas de lógica
node tests/smoke-b11.js       # humo B1.1 en jsdom (modo local)
node tests/remote-flow.test.js # flujo remoto contra un Supabase falso
```

Para probar la sincronización en local, rellena `js/config.js` y añade
`http://localhost:8000` a las Redirect URLs de Supabase.

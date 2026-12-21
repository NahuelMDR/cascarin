# ESTADO.md · Cascarín

Última actualización: **21-12-2026**. Actualizar este archivo al final de
cada sesión de trabajo, con fecha y resultado real de las pruebas.

## Qué hay hecho

Versión independiente y pública construida desde cero (no toca el prototipo
de Muse ni su partida; se empieza de cero). Carpeta local:
`~/workspace/cascarin`. ZIP de despliegue:
`~/workspace/your_files/cascarin-web.zip` (`index.html` en la raíz).

- **Juego completo en castellano**, pestañas Inicio, Jugar, Tienda, Huerto,
  Ficha y Visitas:
  - Crear cascarín con nombre y color, **eclosión interactiva a toques**
    (21-12-2026): huevo original en SVG con el color elegido, 5 pulsaciones
    con grietas progresivas, sacudida creciente, trocitos de cáscara,
    bocadillo que reacciona (sin contador de puntos: el progreso se nota
    por las grietas y el bocadillo); al último toque la
    cáscara se parte en dos mitades, el bebé salta con hojas/confeti suave
    y respeta `prefers-reduced-motion`. Las grietas se guardan en el estado
    (`pet.hatchTaps`, con migración en `normalize()`), así que recargar a
    mitad no reinicia; recompensa y diario de nacimiento una sola vez.
    Botón real accesible con teclado y zona táctil grande.
  - **Dirección de arte (decisión de Nahuel, 21-12-2026)**: estilo moderno
    pulido como identidad, **nada de pixelado** ni tema pixelado
    desbloqueable; la nostalgia va en las mecánicas y la carcasa de
    juguete, no en pixel art. Detalle en `docs/ROADMAP.md`.
  - Estadísticas
    (hambre/alegría/energía/higiene/salud) con paso del tiempo amable por
    pasos horarios, cuidados (comer, dulce, caricia, limpiar, baño,
    dormir/despertar, medicina), XP/niveles y evolución
    bebé→niño→joven→adulto con variante según habilidad dominante.
  - Deseo rotativo con recompensa y caducidad sin castigo, personalidad de
    6 rasgos y favorito descubribles con «?», 3 misiones diarias, 16
    logros, colección de 20 formas con siluetas, 4 habilidades (Reflejos,
    Agilidad, Cuidado, Expresión) con tope diario de 30 puntos.
  - Minijuegos a pantalla completa: Atrapar estrellas y La serpiente
    (deslizamiento en móvil sin cruceta; flechas/WASD en escritorio),
    récords y recompensas con techo.
  - Tienda viva con stock diario por fecha de Madrid, oferta −30%,
    especial limitado y venta de sobrantes; huerto de 6 bancales con
    riego y cosecha en tiempo real; cocina con 6 recetas (la última
    secreta) y bonus de 2 horas; diario de eventos.
  - Bocadillo centrado sobre la mascota con colita a su cabeza; escena
    día/noche; exportar/importar partida en JSON.
- **Modo local** sin Supabase: guardado en `localStorage` y visitas con
  cascarines de ejemplo (caricia con enfriamiento diario en el navegador).
- **Sincronización preparada**: Supabase Auth con Google + Postgres con
  RLS (`supabase/schema.sql`), estado JSONB versionado con control de
  conflictos por `version`, perfil público opcional con apodo y foto de la
  mascota, lista de jugadores, visita en modo lectura y caricia diaria vía
  RPC seguras. Sin correos visibles.
- **Documentación**: `README.md`, `AGENTS.md`, `CONTINUAR.md`,
  `CONTRIBUTING.md`, `docs/ARQUITECTURA.md`, `docs/ROADMAP.md` (paquetes
  reordenados, ver abajo) y `PROMPT-OTRA-IA.md`.
- **Diseño y orden de paquetes (21-12-2026)**: orden fijado a
  **transversal inmediato → B1 casa escaparate + social mínimo → B2
  complementos → C mundo/calendario → E minijuegos por gestos → D vida
  larga**, con las 10 ideas de mayor impacto (rincón decorable con
  anfitrión, pegatinas/regalo diario/visita útil, misiones acumulables y
  regreso sin castigo, pausa amable gratis, rasgos eligiendo 1 de 2,
  carcasa moderna y mascota táctil, pueblo «Salir» con parque de vecinos,
  pesca/pecera, proyecto semanal y álbum de vida, código corto de amigo)
  y la lista negra de qué no hacer (muerte por descuido, cofres
  aleatorios, exclusivos que no vuelven/FOMO, farmear visitas, moneda
  premium, pixel art como identidad, etc.), todo como diseño propio en
  `docs/ROADMAP.md`. Dirección de arte confirmada por Nahuel: **moderno
  del todo, nada de pixelado**. Regla de Nahuel: **sin referencias a
  otros juegos** en código, documentación ni textos públicos.
- **Licencia GPL-3.0 (decisión de Nahuel, 21-12-2026)**: repo público con
  GNU GPL versión 3 (texto oficial completo en `LICENSE`), guía de
  contribuciones en `CONTRIBUTING.md` (quien aporta acepta GPL-3.0) y
  plantillas de incidencias en `.github/ISSUE_TEMPLATE/` (fallo e idea).
  Las mejoras publicadas también quedan abiertas.
- **Eclosión corregida (21-12-2026, feedback de Nahuel)**: huevo mucho
  más pequeño y responsive (`min(128px, 38vw, 30dvh)`, zona táctil grande
  con relleno), bocadillo siempre dentro de la escena (ancho máximo con
  margen y texto en varias líneas) y contador de puntos bajo el huevo
  eliminado. Escena, cabecera y rejillas revisadas para 320 px.
- **Git local inicializado** con primer commit y `.gitignore` que excluye
  secretos y archivos locales. Sin repo remoto ni push todavía.

## Verificado (21-12-2026)

- `node tests/logic.test.js`: **11 pruebas superadas** (eclosión a toques
  con grietas guardadas al recargar y recompensa única, migración de
  partidas anteriores a los toques, cuidados y deseo, paso del tiempo,
  tienda y venta sin bucle, huerto y cocina completos, misiones sin
  duplicar, minijuego y tope diario, evolución con variante,
  rasgos/favorito, migración de estados).
- Sintaxis de todos los JS comprobada con `node --check`.
- Servido en local (`python3 -m http.server`): `index.html`, CSS y JS
  responden 200.
- Prueba de humo ejecutando la app real en jsdom (36 comprobaciones):
  creación, eclosión a toques (huevo SVG sin emoji, botón real con foco
  conservado, grietas y progreso por pulsación, bocadillo que reacciona,
  grietas guardadas a mitad, nacimiento con salto, cáscara partida y
  confeti), bocadillo, comer, pestañas Huerto/Tienda/Ficha,
  plantar y regar, rasgos con «?», visitas de ejemplo, visita en lectura,
  caricia local, minijuego de estrellas a pantalla completa y salir,
  serpiente abierta con tecla W, guardado en `localStorage`, sin textos en
  inglés ni nombre antiguo, sin errores de consola.

## Sin verificar (honesto)

- **Navegador real con tamaño móvil/escritorio**: el entorno de
  construcción no tenía Chromium; jsdom no pinta, así que el desbordamiento
  visual y la belleza en pantalla real quedan por confirmar en el móvil de
  Nahuel tras publicar (el CSS es responsive y compacto por diseño). Esto
  incluye la animación de eclosión: secuencia y estados están probados en
  jsdom, pero el aspecto del huevo, las grietas y el salto no se han visto
  pintados en un navegador real ni con el dedo.
- **Gesto de deslizar en la serpiente** con el dedo: implementado igual que
  en el prototipo que Nahuel ya confirmó, pero no simulado aquí.
- **Supabase/Google en vivo**: SQL sin ejecutar, OAuth sin conectar,
  sincronización y conflicto entre dispositivos sin probar contra un
  proyecto real; visitas/caricias RPC sin probar con dos cuentas.
- **Cambio real de día** (stock y misiones) y crecimiento largo de cultivos
  de horas: lógica determinista por fecha y probada por pasos, no esperada
  en tiempo real.
- Nombre `cascarin` libre en Cloudflare Pages y repo `NahuelMDR/cascarin`
  sin crear: pendiente de las cuentas de Nahuel (ver `CONTINUAR.md`).

## Siguiente paso

Seguir la checklist de `CONTINUAR.md`: crear el repo público
`NahuelMDR/cascarin` con GPL-3.0 → Supabase/Google → Cloudflare Pages →
verificación en producción con el móvil de Nahuel. Desplegar solo con su
OK. Después de publicar, primer paquete: ganancias transversales (pausa
amable, misiones acumulables, regreso sin castigo) y **B1 casa escaparate
+ social mínimo**; ver `docs/ROADMAP.md`.

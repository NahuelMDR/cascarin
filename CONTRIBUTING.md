# Contribuir a Cascarín 🌱

Gracias por querer mejorar Cascarín. Es un juego web de criatura virtual en
castellano, pensado primero para el móvil. No hace falta ser programador:
ideas, textos, recetas, accesorios y pruebas en móvil también cuentan.

## Formas fáciles de aportar

- **Una receta nueva** para la cocina (ingredientes del huerto + bonus).
- **Un accesorio o una carcasa** (dibujo o descripción detallada).
- **Un deseo, una misión diaria o un logro** con su recompensa.
- **Un minijuego** sencillo que suba una habilidad concreta.
- **Probar en tu móvil** y contar qué se corta, se tapa o se entiende mal.
- **Corregir textos**: todo lo visible debe estar en castellano.

Abre una incidencia con la plantilla que encaje y lo hablamos antes de
programar nada grande.

## Reglas del juego (no negociables)

1. Todo texto visible, en castellano.
2. Bonito y compacto en móvil: nada cortado ni tapado, controles grandes.
3. Minijuegos a pantalla completa; en móvil, gestos antes que crucetas.
4. Sin spoilers: lo no descubierto se muestra como «?» o silueta.
5. Arte, textos y código originales. No se hace referencia a otros
   juegos en el código, la documentación ni los textos públicos.
6. Nunca se pierden partidas guardadas: los cambios de estado necesitan
   migración en `normalize()` (`js/logic.js`).
7. Nada de secretos en el repo: ni claves `service_role`, ni secretos OAuth.
   La clave `anon` de Supabase es pública por diseño; el resto, jamás.

## Antes de enviar un cambio

```bash
python3 -m http.server 8000   # prueba en http://localhost:8000 (modo local)
node tests/logic.test.js      # las pruebas de lógica deben pasar
```

- Si tocas lógica, añade o ajusta una prueba en `tests/logic.test.js`.
- Prueba tu cambio a tamaño móvil (unos 390 px de ancho) y en escritorio.
- Actualiza `ESTADO.md` con fecha, qué hiciste y qué verificaste de verdad
  (y qué no pudiste verificar).
- Cambios pequeños y claros: una cosa por solicitud.

## Licencia

Cascarín es software libre con licencia **GNU GPL versión 3**
(GPL-3.0; texto completo en el archivo `LICENSE`). Al contribuir aceptas
que tu aportación se publique también con GPL-3.0: quien use o modifique
el juego puede hacerlo, pero si publica una versión modificada debe
publicar también su código con la misma licencia.

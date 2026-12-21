# Recursos gráficos de Cascarín

Arte propio del juego: formas planas y redondeadas, colores suaves y
contorno amable oscuro. Todo el arte actual está **dibujado por código**
con `tools/generate-assets.py` (PIL, sin descargar ni copiar imágenes de
ningún sitio). Al ser parte del repo, se publica con la misma licencia
GPL-3.0 que el resto.

## Dónde vive cada pieza

El nombre del archivo es **exactamente el `id` de la pieza en
`js/data.js`**, en minúsculas y con guiones, más la extensión `.png`:

- Decoración de colocación libre: `assets/decor/<id>.png`
  (por ejemplo `assets/decor/mueble-sillon.png`).
- Accesorios de la mascota: `assets/accesorios/<id>.png`
  (por ejemplo `assets/accesorios/lazo.png`).

Piezas con arte PNG hoy (27):

- Muebles: `mueble-banquito`, `mueble-sillon`, `mueble-estanteria`,
  `mueble-escritorio`.
- Luces: `luz-velita`, `luz-lampara-papel`, `luz-guirnalda`,
  `luz-farolito-luna`, `lampara-pie` (lámpara de pie normal, con
  pantalla cálida, mástil de madera, base redonda y cordón).
- Plantas: `planta-brote`, `planta-helecho`, `planta-flores`,
  `planta-olivo`.
- Cuadros: `cuadro-hoja`, `cuadro-sol`, `cuadro-rio`, `cuadro-cometa`.
- Alfombras: `alfombra-lana`, `alfombra-olas`, `alfombra-flores`,
  `alfombra-arcoiris`. Sus bases son colores sólidos con contraste
  suficiente sobre suelo claro y oscuro (nada de bases crema o casi
  blancas que parezcan transparentes).
- Accesorios: `lazo`, `gorra`, `gafas`, `bufanda`, `corona`, `flor`.

## Cómo se regenera el arte

Requiere Python 3 con Pillow (`PIL`). Desde la raíz del repo:

```sh
python3 tools/generate-assets.py            # regenera los 27 PNG
python3 tools/generate-assets.py --verify   # regenera y comprueba
python3 tools/generate-assets.py --verify \
    --contact-sheet /ruta/hoja-contacto.png # y hoja de contacto
```

El script dibuja cada pieza a 4× y la reduce a 384×384 para que los
bordes queden suaves (nada de pixelado). La verificación comprueba que
existen los 27 archivos, que miden 384×384, que tienen canal alfa con
las esquinas transparentes y que el peso total no pasa de 1,5 MB
(hoy ronda 1,01 MB). La hoja de contacto muestra cada pieza sobre fondo
claro y oscuro alterno con su nombre, para revisarla de un vistazo.

## Sustituir una pieza por un dibujo nuevo

1. Guarda el PNG nuevo con el mismo nombre y en la misma carpeta
   (`assets/decor/<id>.png` o `assets/accesorios/<id>.png`). No hace
   falta tocar código si el `id` no cambia.
2. Si el dibujo se hace en el script, edita su función en
   `tools/generate-assets.py` y regenera; así el arte sigue siendo
   reproducible desde el repo.
3. Revisa el resultado en la hoja de contacto y a tamaño pequeño
   (unos 64 px), sobre fondo claro y oscuro.

## Añadir una pieza nueva

1. Primero se añade la pieza a `js/data.js` (en `DECOR` o
   `ACCESSORIES`) con su `id`, nombre en castellano, precio e `icon`.
2. Después se crea su PNG con ese mismo `id` en la carpeta que toque,
   o se añade su función de dibujo y su entrada en el registro
   (`DECOR` / `ACCESSORIES`) de `tools/generate-assets.py`.
3. Se regenera con `--verify` y se mira la hoja de contacto antes de
   darla por buena.

## Especificación de cada PNG

- **Lienzo cuadrado de 384×384 px**, siempre, también las alfombras
  (pieza ancha y baja, centrada en el lienzo).
- **Transparencia real**: canal alfa y esquinas totalmente
  transparentes; sin fondo pintado.
- **Objeto ocupando en torno al 80 % del lienzo** en su dimensión
  mayor, centrado y sin tocar los bordes (deja un margen de aire).
- **Silueta clara a 64 px**: pocos detalles finos; si a ese tamaño no
  se reconoce, hay que simplificar el dibujo.
- **Peso contenido**: orientativo, menos de 80 KB por pieza y menos
  de 1,5 MB entre todas. Exporta con optimización de PNG.
- **Estilo**: plano y moderno, formas redondeadas, colores suaves de
  la paleta del juego (menta, cielo, rosa, sol, uva, coral, maderas y
  crema) y contorno amable oscuro suave (en el script, `INK`, unos
  7 px a 384). Nada de pixelado ni de referencias a otros juegos.

## Reserva si falta un PNG

Cada pieza conserva su `icon` (emoji) en `js/data.js`. Si el archivo
PNG no existe o no carga, la interfaz debe mostrar ese icono como
reserva, para que ninguna pieza quede invisible. Por eso el `icon` no
se borra aunque la pieza ya tenga arte PNG.

## Piezas que aún no tienen arte PNG

- **Fondos de pared, suelo y ventana** (`pared-*`, `suelo-*`,
  `ventana-*`): se pintan con el degradado de su `look: {a, b}` en
  `js/data.js`; no usan PNG de momento.
- **Pegatinas de la carcasa** (`pegatina-*`), **sellos del libro de
  visitas** (`sello-*`) y **cositas para regalar** (`ramito`,
  `galleta-casera`, etc.): siguen con su emoji de momento.

Si en el futuro se les da arte PNG, se seguirá la misma convención:
archivo con el nombre del `id` y la especificación de arriba.

# Nodia DB · cierre del Plan 124 con diagramas densos

La base es el artefacto de `development` `528804424` verificado en
[Pages](https://cfcf1796.nodia-db-editor.pages.dev). La referencia visual
es Portafolio `989c8a7`. El alcance acordado para aceptar el diseño cubre
escritorio y móvil emulado. La [ronda de adopción](nodia-db-editorial-adoption-20261223.md)
conserva el recibo de CI, Pages, lector de pantalla y reversión del primer
candidato.

## Lienzo y formatos

Por debajo de 10 px de altura proyectada por campo, cada tabla puede
dibujar su cuerpo con separadores en lugar de montar filas y controles.
Se conservan la posición, la altura, el nombre, el color y las conexiones.
Al ampliar, enfocar o seleccionar una tabla se muestran los campos
completos. El modo de relación muestra los destinos disponibles. El
encuadre y las exportaciones siguen usando los datos del esquema.

El formulario de Exportar se monta desde el editor como un único modal.
El primer cuadro puede contener ya el selector de formato. Los workers y
el generador visual conservan su carga bajo demanda. Importar y los datos
de prueba siguen usando el diálogo diferido y su recuperación local.

## Revisión visual y funcional

- Chrome 159 en Windows. Móvil ES oscuro a 390 × 675 con tacto emulado,
  rotación a 675 × 390 y escritorio EN claro a 1440 × 900. Se revisaron
  la jerarquía de texto, superficies, bordes, anillos de enfoque y
  separación de acciones en portada, editor y Exportar con Portafolio
  como referencia.
- Se cotejaron posición y geometría de tema, idioma y paleta con la
  preview base. Graphite y el cambio de modo siguieron disponibles.
- Se importaron y reabrieron fixtures de 100 tablas y 99 relaciones, y
  500 tablas y 499 relaciones. Se recorrieron Formato y vista previa
  JSON con teclado, se descargaron los documentos completos y Escape
  devolvió el foco a Archivo manteniendo la ruta.
- Se seleccionaron tablas mediante clic y toque sobre el cuerpo
  simplificado. Buscar por columna devolvió el foco al destino.
  Ampliar hasta el 100 % recuperó el detalle y recortó las tablas
  ajenas a la ventana. Pasaron plegar, deshacer, rehacer, guardar,
  recargar y recuperar los puntos de enlace en el modo de relación.
- Capturas y datos de los recorridos en
  `output/editorial-db/stage-08-visual/`.

## Rendimiento del lienzo

Chrome 159, tres pasadas alternadas en cada combinación de build,
tamaño y fixture. Los gestos de dos segundos se hicieron desde
Ajustar. La tabla recoge elementos dentro del lienzo y la mediana
del p95 de intervalo entre cuadros de cada gesto.

- Fixture de 100 tablas, SHA-256
  `d0132c19c365a939ae87eebde243222ff6c270ef156d1e4992de0b3280dc017`.
- Fixture de 500 tablas, SHA-256
  `2c13b87b9f8f6d59a9079cc57ecdaa30ad228c855f265c945864622d4f4e9440`.

| Tablas | Perfil | Elementos, base / candidato | Pan horizontal, ms | Pan vertical, ms | Zoom, ms |
| --- | --- | ---: | ---: | ---: | ---: |
| 100 | 390 px | 4.369 / 2.172 | 6,2 / 6,2 | 6,2 / 6,2 | 12,1 / 12,1 |
| 100 | 1440 px | 4.375 / 4.375 | 6,2 / 6,1 | 6,1 / 6,1 | 12,1 / 6,2 |
| 500 | 390 px | 21.569 / 10.572 | 42,4 / 12,1 | 42,3 / 12,2 | 54,5 / 36,3 |
| 500 | 1440 px | 21.575 / 10.578 | 48,5 / 12,2 | 48,5 / 24,2 | 66,6 / 42,4 |

El desplazamiento encuadrado cumple el objetivo de 33,4 ms. El
zoom de 500 tablas sigue por encima de ese objetivo en esta ronda.
Se ensayó simplificar los grupos de SVG. El ahorro de elementos
empeoró el p95 de zoom móvil de 30,3 a 36,4 ms en la corrida
focal y se descartó. Las muestras y capturas del lienzo están en
`output/editorial-db/stage-08-canvas/`.

## Apertura de Exportar

Tres pares por perfil y fixture en Chrome 159.0.8154.113, Windows
con AMD Ryzen 7 5700X. Se mantuvieron la cámara y el orden alternado.
La primera apertura se midió tras recargar, sin caché HTTP ni service
worker. Las medianas corresponden a Enter sobre Exportar hasta el
primer cuadro y hasta que el selector de formato está disponible.

| Tablas | Perfil | Primer cuadro, ms | Formato disponible, ms | Reapertura, ms | Recálculo de estilos, ms |
| --- | --- | ---: | ---: | ---: | ---: |
| 100 | 390 px | 89 / 58 | 170 / 58 | 62 / 23 | 88 / 26 |
| 100 | 1440 px | 71 / 78 | 154 / 78 | 57 / 31 | 72 / 37 |
| 500 | 390 px | 421 / 314 | 832 / 314 | 183 / 48 | 633 / 267 |
| 500 | 1440 px | 425 / 358 | 880 / 358 | 141 / 45 | 658 / 301 |

Cada celda compara base y candidato. En 500 tablas el rango de
Formato disponible pasó de 816–957 a 295–371 ms en móvil y de
782–1.032 a 344–383 ms en escritorio. La primera apertura sigue
por encima de los 200 ms propuestos. El selector ya aparece en
el primer cuadro del candidato en las 12 muestras. Los scripts
precargados por el HTML de entrada aumentaron de 282.907 a
286.183 B gzip calculados con el mismo compresor.
El registro es `output/editorial-db/stage-08/formats/release-paired.json`.

## Verificación del paquete

Pasaron tipos, lint, 274 pruebas, build y el control de SPA.
El control del build verificó 15 recursos para el trabajo sin
conexión. La integración usa CI y el workflow de Pages de
`development`, que registran el SHA y el intento del artefacto.
[Preview de desarrollo](https://development.nodia-db-editor.pages.dev).

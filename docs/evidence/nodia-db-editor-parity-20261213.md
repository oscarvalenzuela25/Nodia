# Verificación de paridad del editor de Nodia DB

13 de diciembre de 2026. Candidato local de `codex/nodia-db-navigation`
sobre `development` en `54b1bbf06`. La referencia fue el diagrama
abierto en el editor anterior y el código local del legado `92882d5`.
Se utilizó una copia descargada en localhost. El archivo original
conservó su suma SHA-256 y los datos de la copia quedaron fuera de Git.

| Caso | Resultado observado |
| --- | --- |
| P09 · Abrir el JSON de referencia | Chromium importó 10 tablas, 68 campos y 8 relaciones. Antes del ajuste, la apertura al 100 % sólo mostraba parte del esquema. La apertura corregida mostró las 10 tablas completas en una ventana de 1280 × 720. La comparación del modelo conservó los valores exactos de cada posición. |
| P05 · Relacionar y dibujar | Los 8 conectores anclaron a los lados y a las columnas observadas en el legado. La muestra de ambos estilos no atravesó el interior de ninguna tabla de la referencia. Se verificaron 8 etiquetas fuera de las tablas y 16 marcas de cardinalidad. Una etiqueta se abrevia para caber y conserva el nombre completo accesible. Arrastrar entre columnas creó una novena relación y Deshacer restauró las ocho. |
| P04 y P07 · Seleccionar y editar | Un clic resaltó las 3 relaciones incidentes a la tabla seleccionada y atenuó las otras 5. El menú abrió la edición lateral. Plegar conservó la columna relacionada. Se verificaron bloqueo, desbloqueo, arrastre de tabla y deshacer, edición de campo y deshacer, búsqueda con foco, ajuste y recarga de la vista guardada. |
| P07 · Estructura y ancho | Chrome con fixture sintético conservó el panel izquierdo a 1280 y 663 px. A 390 px, Estructura abrió como panel inferior. Se verificó apertura de fila con Enter y retorno desde DBML con la fila preservada. |
| P07 · WebKit | WebKit 2405 verificó la importación, selección, renombre en Estructura y zoom a 663 px. A 390 px, el panel reabrió con el campo editado y sin desbordamiento horizontal. Con datos sintéticos se verificaron el arrastre de tablas y campos, cancelación, retorno del foco y reapertura con el orden elegido y las coordenadas originales. |
| P10 · Intercambio y SVG | El validador local del legado aceptó el JSON de referencia descargado desde el editor corregido. Al importar el fixture sintético desde Archivo en el legado local, aparecieron 3 tablas, 1 relación compuesta, 1 nota y 1 tipo. El SVG y el lienzo usan la misma geometría, incluidos los conectores y las columnas visibles tras plegar. |
| P11 · Preferencias | En Chromium local se cambió entre español e inglés, modos claro y oscuro y los presets Nodia y Notebook con el diagrama abierto. Se conservaron las 10 tablas y las 8 relaciones. |

Se mantuvieron el asa y los controles por clic o teclado, scroll local
en la estructura y acciones explícitas sobre el nodo seleccionado.
[Arrastre](../../nodia-client/skills/modern-web-guidance/guides/ui-behaviors/drag.md) ·
[Reordenamiento](../../nodia-client/skills/modern-web-guidance/guides/ui-behaviors/drag-and-drop.md) ·
[Paneles por tamaño](../../nodia-client/skills/modern-web-guidance/guides/css/size-aware-styling.md) ·
[Menús de aplicación](../../nodia-client/skills/modern-web-guidance/guides/ui-components/app-menus.md).

Pasaron las 212 pruebas de Nodia DB, lint, tipado, build y la revisión
del artefacto estático. La validación del catálogo de conocimiento
conservó la publicación aprobada existente.

Si un solapamiento oculta los puertos disponibles, el enrutador
conserva el vínculo con una ruta de respaldo que puede quedar en
parte detrás de las tablas. Esta ronda acredita el candidato local.
Las diferencias de plantillas integradas y enlaces históricos siguen
registradas en la [comparación anterior](nodia-db-parity-live-20261212.md).

## Cabecera, atajos y permisos

13 de diciembre de 2026. Candidato local sobre `c0c24bbf3`. La
inspección de la pestaña abierta encontró un diagrama editable con
escritura rechazada y cambios pendientes. Se descargó un borrador
local para resguardo. La pestaña original siguió abierta sin volver a
solicitar permisos. Los recorridos del ajuste usaron un origen local
distinto y un diagrama sintético de 10 tablas y 8 relaciones.

| Caso | Resultado observado |
| --- | --- |
| P07 · Cabecera y accesos | Chromium verificó plegar el resumen con clic, restaurarlo con Enter, abrir Archivo y Detalles y ocultar y recuperar las herramientas desde Vista. El panel Estructura siguió accesible. |
| P07 · Teclado y puntero | La flecha de teclado desplazó la vista lo mismo que el botón correspondiente. La selección, sus coordenadas y las teclas de un campo de texto se conservaron. Chrome verificó que Espacio y arrastre desde una tabla mueven la cámara sin mover la tabla. |
| P07 · Encuadre y tamaño | Chrome mostró las 10 tablas completas por encima de las barras tras Ajustar diagrama a 1573 × 909, 390 × 844 y 320 × 568, sin desbordamiento horizontal. A 1280 × 720, Chromium dejó 624 px de altura al lienzo y encuadró las 10 tablas. |
| P01 y P07 · Recorrido del editor | A 320 px, Chrome abrió el recorrido desde Más acciones, resaltó Añadir tabla, Conectar campos y DBML y lo cerró con Escape. |
| P03 · Escritura y aviso | Las pruebas con un controlador de archivo simulado comprobaron lectura, escritura denegada, cierre del aviso, conservación del borrador tras renombrar, reintento y guardado de la última revisión al otorgar permiso. La reautorización del archivo de la sesión original quedó pendiente. |
| P03 · Recuperación desde la interfaz | Chrome abrió un archivo de laboratorio desde Mis diagramas en el sistema de archivos privado del origen. Con permisos simulados verificó que cerrar el aviso, seguir editando y rechazar otro intento conserva los bytes del archivo. Descargar borrador produjo un JSON. Autorizar y guardar modificó el archivo de laboratorio y actualizó la cabecera. Hubo dos solicitudes de escritura, ambas iniciadas mediante clic. |
| P03 · Snackbar | Chrome comprobó el texto largo en claro y oscuro a 320 × 256, 390 × 844 y 1573 × 909. Las líneas conservaron el texto y quedaron dentro de la ventana. |

Pasaron 217 pruebas, lint, tipado, build y la verificación del
artefacto estático. El catálogo de conocimiento conservó su publicación
aprobada tras validar la ficha candidata.
[Menús flotantes](../../nodia-client/skills/modern-web-guidance/guides/ui-components/app-menus.md) ·
[Ancho disponible](../../nodia-client/skills/modern-web-guidance/guides/css/size-aware-styling.md) ·
[Arrastre](../../nodia-client/skills/modern-web-guidance/guides/ui-behaviors/drag.md).

## Estructura y reordenamiento

13 de diciembre de 2026. Candidato local sobre `19c7a42be`. Se cotejó el
menú Archivo del sitio anterior y el detalle de tabla de la referencia
del usuario. Los recorridos usaron un diagrama sintético de 10 tablas y
8 relaciones en perfiles de prueba.

| Caso | Resultado observado |
| --- | --- |
| P07 · Cabecera y comandos | Chrome y WebKit mostraron título y estado en la cabecera y el control de Estructura en la esquina superior izquierda. Enter ocultó y restauró el panel con el foco en el botón. Archivo identificó la descarga JSON y mostró el atajo de Guardar. Chromium comprobó el menú de campo por separado. |
| P04, P07 y P11 · Panel compacto | Se inspeccionó el detalle de tabla con el asa a la izquierda, chevrón a la derecha, acciones por campo y acordeón de índices. A 390 y 320 px el panel conservó sus controles y el desplazamiento local. Chrome comprobó a 320 px con toque emulado y modo claro áreas táctiles de 44 px, cierre del panel y cambio de español a inglés. |
| P07 · Arrastre y persistencia | Chrome y WebKit confirmaron desplazamiento visible de la fila y sus vecinas antes de confirmar. Se arrastraron una tabla plegada, otra expandida y una columna. Un solo Deshacer restauró el orden y Rehacer lo repuso. Escape y soltar fuera cancelaron. Las tablas conservaron coordenadas y encuadre. La reapertura recuperó el orden de tablas y campos. Chrome comprobó también el cambio de orden de una columna por toque emulado. |

Pasaron 226 pruebas, lint, tipado, build y la revisión del artefacto
estático. Las pruebas enfocadas cubrieron arrastre a través de filas de
altura distinta, autodesplazamiento, pérdida de captura y foco.
[Arrastre de la fila](../../nodia-client/skills/modern-web-guidance/guides/ui-behaviors/drag-and-drop.md) ·
[Acordeón nativo](../../nodia-client/skills/modern-web-guidance/guides/ui-components/accordion.md) ·
[Menús de aplicación](../../nodia-client/skills/modern-web-guidance/guides/ui-components/app-menus.md).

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

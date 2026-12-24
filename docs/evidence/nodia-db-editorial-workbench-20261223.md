# Nodia DB · QA local de comandos, inspector y edición

Etapa DB-UI-05 del [Plan 124](../mvp/124-nodia-db-editorial-ui.md#db-editor).
Se toma como base el build estático de `1b14f4dc4`. La referencia
visual es Portafolio `989c8a7`, con títulos condensados, reglas finas,
acento de la paleta activa y acciones agrupadas. Las pruebas usan
perfiles de visitante desechables y documentos sintéticos.

Las capturas y muestras se guardan fuera del repositorio en
`output/editorial-db/stage-05-qa/`,
`output/editorial-db/stage-05-inspector/`,
`output/editorial-db/stage-05-dbml/` y
`output/editorial-db/stage-05-entities/`.

## Cambios

- La barra distingue las herramientas activas de las acciones
  inmediatas. Los menús preservan sus atajos y devuelven el foco
  al disparador. Los diálogos de confirmación identifican la
  acción y su efecto sobre el esquema.
- Las opciones del lienzo validan el ancho de tabla y conservan
  el borrador si falla la escritura. Motor, Diagnóstico e
  Historial presentan filas delimitadas y conservan el significado
  del modo estricto.
- El inspector conserva su host entre hoja móvil y panel de
  escritorio. En listas densas limita el trabajo de cada fila y
  actualiza los vecinos que cambian de posición al arrastrar.
- DBML muestra lectura y diagnóstico junto al código. El fallo
  de la carga diferida tiene reintento local y retorno de foco.
  La conciliación respeta borrador, identidad y estado de sólo lectura.
- Los modales conservan la identidad de sus filas, el orden de
  campos y el foco al retirar una entrada. Las combinaciones
  inválidas se corrigen en el formulario.

## QA funcional y visual

| Superficie | Resultado observado |
| --- | --- |
| Comandos y Vista | 14 recorridos en Chrome a 390 × 675 (ES, oscuro) y 1440 × 900 (EN, claro). Archivo conservó limpio, pendiente y guardando, con bloqueo de Nuevo diagrama al escribir. Pasaron retorno del foco, navegación del menú, detección idempotente, confirmación de distribución y corte, portapapeles interno tras denegar el del navegador, deshacer y rehacer. Vista conservó los parámetros ajenos, los valores forzados y el foco al salir de presentación. |
| Buscar y Opciones | El nombre largo se leyó completo a 390 y 1573 px. Se omitieron la tabla oculta y sus campos, se llegó a la columna mediante flechas y Enter y Escape cerró la lista antes del diálogo. Entrada vacía, ancho 641 y fallo de almacenamiento conservaron el formulario. Se validó el reintento, el ancho 310 persistido y Cancelar sin guardar. |
| Inspector | Cuatro perfiles en claro y oscuro, ES/EN. Se recorrieron filtro, tipo, valor cero, comentario multilínea, índice con campos ordenados, borrador inválido, Escape e IME simulado. Al cruzar 599 → 600 → 599 px se conservó el mismo input con su texto, selección y foco. Se comprobaron arrastre táctil y con ratón, cancelación, menú de reordenación, persistencia y foco de popover. |
| DBML | Carga diferida abortada y recuperada con foco en Reintentar. La respuesta tardía tras salir no abrió el panel. Se comprobó borrador durante la apertura de Biblioteca, diagnóstico en línea y columna, copia, recuperación ante fallo del worker, guardado manual, deshacer, rehacer y recarga. La numeración y el contenido quedaron alineados tras desplazar y redimensionar. |
| Modales | 22 recorridos en dos perfiles de producción del candidato. Tabla, comentario, campo, índice, relación, vista, nota, área, enum, tipo y catálogo. Se verificaron alta y cancelación, límites numéricos, color inválido, recuperación del catálogo, orden compuesto y retorno de foco. |

Los recortes se inspeccionaron con nombres largos, varias filas editables
y estados de error. En el dock y el inspector se conservó la descripción
accesible de las ayudas y se evitó que su caja interceptara el puntero de
los controles vecinos. El borde de foco sigue visible en claro y oscuro.

## Método de rendimiento

Chrome headless local, Windows, Ryzen 7 5700X. Las dos escalas de
laboratorio se importaron desde los mismos fixtures sintéticos de
[DB-UI-04](nodia-db-editorial-canvas-20261223.md). Se mantuvieron
viewport, escena encuadrada, tema y selección inicial iguales por
comparación. En las muestras de comandos se midió desde la entrada de
teclado hasta la primera pintura del estado esperado, con caché HTTP y
preparación sin conexión apartadas de la medición. Cada vuelta de base y
candidato se alternó en el mismo perfil.

Los paneles, DBML y los modales tienen señales separadas para distinguir
apertura, actualización de contenido y recuperación. Las medidas son
de laboratorio con móvil emulado y escritorio.

### Comandos

Mediana de tres pasadas en ms, base → candidato. Opciones se midió
desde Enter en la fila del menú hasta el formulario visible. El
filtro se midió con el buscador ya abierto.

| Tablas | Ventana | Más acciones | Opciones | Buscar | Filtrar | Añadir tabla |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 390 px | 104 → 29 | 61 → 29 | 114 → 24 | 10 → 10 | 100 → 25 |
| 100 | 1440 px | 109 → 28 | 64 → 30 | 102 → 27 | 12 → 11 | 132 → 29 |
| 500 | 390 px | 627 → 90 | 242 → 89 | 487 → 114 | 37 → 40 | 617 → 101 |
| 500 | 1440 px | 540 → 102 | 213 → 78 | 496 → 100 | 37 → 39 | 498 → 72 |

Las aperturas repetidas de comandos con 500 tablas quedaron por
debajo del objetivo local de 200 ms. En la primera pasada tras
importar 500 tablas, Buscar aún registró 1.502 ms en móvil y
1.023 ms en escritorio. Abrir un menú o un diálogo conserva
referencias del inspector y de los nodos del lienzo. Los atajos
del fondo quedan bloqueados cuando la capa está abierta.
Las muestras completas se guardaron en `perf-matched.json`.

### Modales

Tres muestras alternadas por ventana y build. Caso de Vista con dos
joins, 15 columnas y ocho condiciones. Se combinó con fixtures de
100 y 500 tablas para comprobar el coste de las opciones del formulario
y del lienzo. Medianas en ms hasta dos cuadros posteriores a la señal.

| Tablas | Ventana | Abrir hasta SQL visible | Alias hasta SQL actualizado | Aplicar inválido hasta foco y error |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 390 px | 113,3 → 95,0 | 57,5 → 23,9 | 68,3 → 51,7 |
| 100 | 1440 px | 118,5 → 99,6 | 55,4 → 23,7 | 57,2 → 73,5 |
| 500 | 390 px | 107,6 → 106,7 | 72,1 → 25,0 | 63,1 → 61,2 |
| 500 | 1440 px | 118,3 → 123,8 | 63,4 → 21,9 | 63,1 → 62,3 |

En 500 tablas a 1440 px, los rangos de apertura coinciden en parte
(117,5–159,9 ms frente a 105,2–150,1 ms). Las medianas quedaron por
debajo de 200 ms. Los datos por pasada están en `perf-ab.json`.
La matriz funcional queda en `4185-all.json` e incluye extremos de una
relación compuesta, eliminación intermedia y retorno al campo vecino,
retorno de foco del catálogo y reapertura tras rechazo de la escritura.

La variación al validar en el perfil de 100 tablas a 1440 px se repitió
en cinco pares. La mediana fue 55,9 → 56,2 ms. Cuatro de cinco muestras
del candidato entraron en el rango base de 49,5–67,5 ms. La primera
midió 83,7 ms. Registro `perf-validation-repeat.json`.

### DBML

Tres pasadas por perfil de apertura inicial, reapertura y desplazamiento
del código. Se registraron 120 cuadros por muestra de desplazamiento.
La primera ronda midió el candidato de DBML. El perfil de 500 tablas
a 1440 px se repitió en el build integrado.

| Tablas | Ventana | Primera apertura (ms) | Reapertura (ms) | p95 de cuadros (ms) |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 390 px | 195 → 139 | 130 → 59 | 12,1 → 12,0 |
| 100 | 1440 px | 170 → 178 | 92 → 113 | 6,3 → 6,2 |
| 500 | 390 px | 1.107 → 828 | 586 → 238 | 36,4 → 36,5 |
| 500 | 1440 px, repetición integrada | 1.001 → 1.024 | 471 → 488 | 36,5 → 42,5 |

Para la repetición integrada de 500 tablas, los rangos de primera
apertura fueron 935–1.145 y 930–1.163 ms. En reapertura fueron
454–523 y 467–633 ms. El desplazamiento pasa de 36,4–42,5 a
42,4–42,5 ms y sigue por encima del objetivo de 33,4 ms.
Se mantiene la virtualización, con hasta 25 líneas montadas en el
recorrido de QA. El perfil puntual atribuyó unos 12 ms acumulados al
resaltador en 120 cuadros. La reapertura usó el módulo ya descargado.

### Inspector

Cinco entradas por operación, medidas hasta dos cuadros después de
que la fila o la lista cambia. Primera ronda con el build aislado del
inspector y la misma base. Medianas en ms.

| Tablas | Ventana | Filtrar | Restaurar lista | Expandir | Plegar |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 390 px | 15 → 14 | 74 → 65 | 60 → 45 | 47 → 38 |
| 100 | 1440 px | 32 → 27 | 101 → 93 | 78 → 64 | 59 → 42 |
| 500 | 390 px | 40 → 37 | 342 → 252 | 199 → 148 | 191 → 131 |
| 500 | 1440 px | 97 → 111 | 408 → 421 | 225 → 197 | 231 → 197 |

La restauración en 500 tablas crea las filas de la lista local.
Ese escenario sigue por encima de 200 ms. Se conservó el recuento
de filas y la compatibilidad de reordenación táctil y por teclado.

La repetición aislada de 500 tablas a 1440 px en el build integrado
dio 101 → 100 ms al filtrar, 432,2 → 349,1 ms al restaurar la lista,
231,4 → 178,2 ms al expandir y 214,1 → 173,2 ms al plegar.
El rango de restauración pasó de 414,3–506,8 a 326,6–362,4 ms.
`perf-repeat.json` conserva los rangos y las muestras de cada build.

## Verificación del paquete

Pasaron build, lint y 268 pruebas de Nodia DB en 39 archivos.
Se verificaron SPA, herramientas sin conexión del artefacto y
catálogo de conocimiento. El gzip por archivo pasó de 159.831 a
162.548 bytes para `WorkspacePage` y de 5.442 a 5.511 bytes para
`DbmlPanel`. DBML se mantiene diferido.

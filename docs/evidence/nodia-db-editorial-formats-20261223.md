# Nodia DB · QA local de formatos y trabajo sin conexión

Etapa DB-UI-06 del [Plan 124](../mvp/124-nodia-db-editorial-ui.md#db-formatos).
La base es el build estático de `508abc736`. Portafolio `989c8a7`
aporta títulos condensados, bordes finos, superficies sobrias
y un acento de la paleta activa. Se usaron perfiles descartables de
visitante y esquemas sintéticos del [laboratorio](../../ops/lab/nodia-db/).

## QA visual y funcional

- **Carga diferida.** En Chrome, bloquear la primera solicitud y
  reintentar con Enter recuperó el mismo diálogo. La posición de la
  caja y del título y el ancho fueron idénticos durante carga, error
  y formulario a 320, 390 y 1440 px. Escape devolvió el foco a
  Importar o Archivo. Al cerrar durante una carga o volver al inicio
  antes de su respuesta, quedó disponible una sola ventana al
  invocar la siguiente herramienta.
- **Importación.** Formato, motor y origen preceden al diagnóstico y
  la revisión. El formato emplea tres opciones en una fila cuando
  caben. Si el foco quedó en el envío, pasa al resumen o al origen
  con error. Anexar y reemplazar describen el efecto y reemplazar
  exige confirmación. Los resultados anteriores se invalidan al
  cambiar el origen. La portada continúa a la elección de destino.
- **Exportación y vista previa.** Los encabezados del selector
  distinguen esquema, documentación, imagen y código. La vista
  previa limita el texto renderizado a 32.768 caracteres y
  permite desplazamiento local por teclado. La copia y la descarga
  emplean el resultado completo. El rechazo de PNG produce una
  descarga de respaldo solo si la salida sigue activa.
- **Datos de prueba.** La selección tiene su propio desplazamiento.
  La cantidad, el motor, los nulos y las tablas siguen editables.
  Cambiar una opción invalida la vista previa. Preparar y Generar
  conservan el foco durante su trabajo, y Tab mueve el foco hacia
  las acciones de salida al completarlo.
- **Offline.** La preparación habitual queda en segundo plano. Un
  recurso sintético truncado queda fuera del caché. Reintentar por
  teclado conserva el foco y anuncia la preparación, impide la
  doble activación y devuelve el foco al editor cuando el aviso
  desaparece. Tras confirmar que `/offline.js` controla la pestaña
  y que los 15 recursos coinciden con el manifiesto, cortar la red
  antes de abrir las herramientas. Pasaron recorrido, DBML, SQL
  inválido y corregido, aplicación, deshacer, rehacer, guardar en
  IndexedDB, volver a inicio, reabrir, exportar SQL y descargar el
  ZIP de respaldo. La suite comprobó las cargas diferidas desde el
  worker y ausencia de solicitudes externas o excepciones JS.

### Lectores y compatibilidad

Importación pasó en 390 × 675, ES oscuro, 390 × 740, EN claro,
600 × 750, EN oscuro, y 1440 × 900, EN claro. Se comprobaron
JSON y DDB históricos, DBML por archivo y texto, y DDL de los seis
motores del selector. La reapertura de Oracle histórico conservó el
origen del esquema. Pasaron diagnóstico con posición, codificación
inválida, fallo del worker y reintento con el mismo borrador, elección
de destino, anexar, confirmación de reemplazo, deshacer, rehacer,
guardado y recarga.

Pasaron las 17 descargas en 390 × 675, ES oscuro, y 1440 × 900, EN
claro. Se comprobaron extensión, tipo MIME y tamaño. SQLite ejecutó
el SQL, y JSON y DBML conservaron las dos tablas del fixture.
Mermaid y Markdown pasaron sus analizadores, SVG pasó el lector XML,
Chrome decodificó PNG y JPEG y Poppler abrió
el PDF de una página. Prisma leyó ambos modelos. Los analizadores de
TypeScript, PHP y Python comprobaron la sintaxis de las salidas de
código. La prueba de estos archivos no ejecutó migraciones de ORM.

Las salidas SQL, JSON y CSV de datos de prueba conservaron la
selección y las cantidades. SQLite comprobó la referencia entre
tablas y el lector CSV comprobó los escapes. El portapapeles de Chrome
leyó PNG. Al denegar la escritura, se descargó una sola copia. Al
cambiar de formato antes de una denegación tardía, no hubo descarga.
Con 500 tablas se comprobó el límite al solicitar 100 filas por tabla.
Reducir a cinco permitió generar. Abortar el worker al regenerar
retiró el resultado anterior, conservó la selección y permitió
reintentar desde el aviso visible.

Las capturas y resultados sin procesar quedan fuera de Git, en
`output/editorial-db/stage-06-qa/`,
`output/editorial-db/stage-06-import/`,
`output/editorial-db/stage-06-exports/` y
`output/editorial-db/stage-06-offline/`.

## Rendimiento del editor

Chrome 159 en Windows. Se emplearon los mismos esquemas de 100 y 500
tablas, caché HTTP desactivada y service worker omitido en esta medición.
Cada cifra es la mediana de tres recorridos por build. Se midió desde la
tecla hasta dos cuadros después de observar el resultado. La muestra
usa el editor recién reabierto y registra tareas largas.

| Tablas · ancho | Abrir Exportar | Preparar JSON | Abrir datos de prueba | Seleccionar una tabla | Generar datos JSON |
| --- | ---: | ---: | ---: | ---: | ---: |
| 100 · 390 px | 128,1 / 134,2 | 127,3 / 161,2 | 98,8 / 127,4 | 19,9 / 14,1 | 56,0 / 53,4 |
| 100 · 1440 px | 149,3 / 143,9 | 146,5 / 152,0 | 124,8 / 112,8 | 19,9 / 17,6 | 61,4 / 49,1 |
| 500 · 390 px | 779,5 / 797,3 | 951,3 / 1.053,5 | 608,7 / 547,5 | 27,6 / 17,6 | 222,0 / 171,6 |
| 500 · 1440 px | 941,6 / 1.215,3 | 1.099,7 / 1.142,5 | 581,8 / 628,0 | 49,5 / 24,4 | 265,8 / 182,3 |

Base / candidato aislado, en ms. El detalle por corrida está en
`stage-06-exports/perf.json`. Con 500 tablas el candidato reduce
el tiempo de seleccionar filas y generar datos. Abrir Exportar y
preparar JSON en los escenarios densos excede el objetivo de 200 ms.
La apertura en escritorio pasó de un rango de 792,1–1.056,1 a
866,9–1.422,8 ms. La preparación en móvil pasó de 858,3–960,0 a
1.005,5–1.076,6 ms.

La repetición en el candidato integrado dejó 900 ms de reposo tras
reabrir el lienzo y antes de preparar JSON. Alternó tres pares con
la misma cámara por perfil, a partir de una sesión nueva en cada paso.
La señal es el primer cuadro que contiene el resultado. Se trata de
una medición separada de la tabla anterior.

| 500 tablas · ancho | Primer marco de Exportar | Exportar listo | Vista previa JSON | Vista previa de datos SQL |
| --- | ---: | ---: | ---: | ---: |
| 390 px | 342,9 / 374,2 | 765,1 / 800,8 | 772,0 / 853,6 | 193,2 / 347,4 |
| 1440 px | 389,7 / 383,3 | 908,2 / 844,8 | 967,3 / 1.049,0 | 236,5 / 309,8 |

Medianas base / candidato en ms. La vista previa de JSON y la
generación de datos SQL conservan una regresión en este perfil.
Abrir Exportar sobre el lienzo completo también supera el objetivo
en la base. Los resultados quedan condicionados para la consolidación
DB-UI-07. El archivo `stage-06-qa/perf-settled-json.json` incluye rangos,
cámara y muestras completas. En el mismo recorrido, PageDown desplazó
la vista previa sin desplazar el marco. El portapapeles conservó el
texto completo del JSON descargado, con el salto de línea de Windows.

En una muestra diagnóstica a 390 px, Chrome acumuló 818,6 ms de
recalcular estilos en la base y 685,0 ms en el candidato integrado.
El tiempo de script fue 135,6 y 46,8 ms, respectivamente. El coste
dominante observado fue el recálculo de estilos, incluso con el
lienzo estabilizado y la serialización en el worker. Al retirar
temporalmente las reglas de posición de notificaciones del candidato
en un perfil de laboratorio, la vista previa midió 1.047 y 1.060 ms.
La prueba no identificó esas reglas como causa principal.
Registros `perf-layout.json` y `perf-toast-diagnostic.json`.

### Revisión de importación

Se midió Analizar JSON hasta el resumen y dos cuadros posteriores.
La revisión enfocó el encabezado y dejó el resumen visible en los
12 recorridos iniciales del candidato. El foco no llegaba al resumen
en la base y, en móvil, el resumen quedaba fuera del área visible.

| Tablas · ancho | Mediana base / candidato |
| --- | ---: |
| 100 · 390 px | 43,6 / 41,0 ms |
| 500 · 390 px | 65,6 / 66,2 ms |
| 100 · 1440 px | 38,7 / 41,5 ms |
| 500 · 1440 px | 62,0 / 63,6 ms |

Se repitió 100 tablas a 1440 px en siete pares tras una mediana
inicial dispersa de 46,7 / 102,5 ms. El incremento no se reprodujo.
El commit del resumen pasó de 32,8 a 36,6 ms en esa repetición,
que conservó el foco y la visibilidad en las siete corridas.
No se observaron tareas largas en la revisión. Se midió la portada
con un archivo JSON y un destino vacío. Anexar a otro esquema
grande con numerosos conflictos tiene un coste distinto.

## Precarga offline

Chrome 159 local, siete pares alternados de contextos nuevos. Se
mide navegación hasta control del worker y caché completa. Los
perfiles fueron 390 px en español oscuro y 1440 px en inglés claro.

| Perfil | Mediana base / candidato aislado | Rango base / candidato |
| --- | ---: | ---: |
| 390 px | 196,2 / 206,1 ms | 193,6–286,9 / 194,1–268,6 ms |
| 1440 px | 199,2 / 196,8 ms | 188,9–255,4 / 188,8–221,7 ms |

El alcance offline verificado es la pestaña que ya completó
la preparación. El corte de red y la reapertura del documento
se simularon en Chrome con viewports de móvil y escritorio.

## Cierre del candidato

El build integrado pasó los recorridos de carga, importación,
exportación y recuperación sin conexión. El manifiesto final contiene
15 recursos y 925.782 B frente a 922.816 B en la base. En el recorrido
móvil automatizado, una notificación previa llegó a solaparse unos
segundos con parte del diagnóstico. El mensaje siguió disponible
en el formulario al desaparecer la notificación.

Pasaron build, ESLint, 272 pruebas en 40 archivos, verificación del
artefacto y del manifiesto y `knowledge:check`. El build conserva
el aviso de Vite por tamaño del chunk del área de trabajo, 528,36 kB
minificados y 164,52 kB con gzip en esta compilación. Los resultados
corresponden a la rama local y perfiles emulados de Chrome en Windows.

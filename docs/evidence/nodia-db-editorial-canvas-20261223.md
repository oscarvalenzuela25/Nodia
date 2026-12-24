# Nodia DB · QA local del lienzo editorial

Etapa DB-UI-04 del [Plan 124](../mvp/124-nodia-db-editorial-ui.md#db-lienzo).
Base de comparación `236ba4586` en un preview estático separado. Referencia
visual Portafolio `989c8a7`, incluida su vista del caso Nodia DB. Se usaron
perfiles de visitante desechables con datos sintéticos. Las capturas,
descargas y muestras están en `output/editorial-db/stage-04-qa/` y
`output/editorial-db/stage-04-functional/`, fuera de Git.

## Apariencia y comportamiento

| Superficie | Verificación |
| --- | --- |
| Tablas y campos | Cabecera Barlow Semi Condensed, columnas de campos alineadas, divisores finos y acento del color del esquema. Título e icono conservan su posición al seleccionar. Se verificaron nombres largos, comentarios, clave primaria doble, plegado, bloqueo y ancho histórico con deshacer. |
| Vistas, notas y áreas | Símbolos propios. El área conserva las relaciones legibles y queda fuera de la selección rectangular si solo la intersecta. La nota conserva saltos y se puede desplazar por rueda y teclado sin mover la cámara. |
| Relaciones | Estados normal, incidente, seleccionado y atenuado. Edición con FK compuesta, curva y ortogonal, enlace por clics y por arrastre. Se comprobó que la conexión cruza la ventana con ambos extremos fuera y que conserva su zona de interacción. |
| Cámara y teclado | Alineación de cuadrícula al panear y ampliar, puntero anclado al ampliar con rueda, pan de un dedo, pellizco y zoom de 2,5 a 400 %. Se comprobó cámara inicial calculada, cámara explícita, recarga, presentación, diagnóstico, vacío y todos ocultos. |
| Dock y edición | Controles de 44 px y cambio de composición a 479 y 480 px efectivos con Estructura abierta y cerrada. Se recorrieron retorno del foco, paneo por Espacio, movimiento múltiple, Escape y deshacer/rehacer. |
| Salidas | JSON reimportado conservó cámara, FK compuesta e ID de texto de la nota. SVG, PNG, JPEG y PDF incluyeron elementos fuera de la cámara. Se compararon límites y contenido de SVG y ráster. |

El caso visual usa tablas de anchos históricos, una nota con varias líneas,
una vista, un área y una relación compuesta. La pista del tipo conserva
espacio para tipos frecuentes como `VARCHAR(24)` y `DECIMAL(10,2)`.
Cuando el valor histórico excede el ancho disponible, el detalle
completo sigue disponible en el resumen de fila.

Chrome pasó 21 recorridos funcionales. Las capturas a 390 × 844 y
1440 × 900 incluyen claro y oscuro, español e inglés. Al girar a
675 × 390 el dock quedó entre y=268 e y=366. Durante un paneo de
38 × 10 px con ratón y con un dedo, se comparó la transformación
en pantalla del SVG con la de las tablas. Coincidieron durante la
captura y al consolidar la cámara. Las rutas conservaron sus anclas.
La fase de la cuadrícula se verificó también con 500 tablas,
guardado y recarga.

## Método de rendimiento

Chrome 159.0.8154.113 headless, Windows 10 Pro, Ryzen 7 5700X, RTX 3060,
perfil de energía Equilibrado, pantalla de 165 Hz y DPR emulado 1.
Preview por loopback, sin extensiones. En la comparación de gestos se
desactivó la caché HTTP y se excluyó la preparación del service worker
para medir con la misma altura útil en ambos builds. La emulación
táctil describe el navegador en este equipo de laboratorio.

| Fixture | Tablas | Campos | FK | SHA-256 |
| --- | ---: | ---: | ---: | --- |
| `scale-100.json` | 100 | 400 | 99 | `d0132c19c365a939ae87eebdede24222ff6c270ef156d1e4992de0b3280dc017` |
| `scale-500.json` | 500 | 2.000 | 499 | `2c13b87b9f8f6d59a9079cc57ecdaa30ad228c855f265c945864622d4f4e9440` |

Se conservó el mismo punto inicial de cámara, tema, herramienta y paneles.
Las pasadas alternaron builds a 390 × 675 y 1440 × 900. El recorte de
detalle parte del centro del encuadre y aproxima la cámara al 69,4 %.
El paneo completo se muestreó cinco segundos en cada eje. En detalle
se usaron tres segundos por eje con 100 tablas y 2,5 con 500.
El zoom se muestreó tres y 2,5 segundos respectivamente, con
pellizco en el encuadre móvil y rueda en escritorio. El detalle
de 500 tablas en móvil usó rueda y puntero para conservar el mismo punto
de gesto en el recorte denso. Las muestras registran cuántos eventos
de entrada atendió el navegador.
Se cuentan los intervalos de `requestAnimationFrame` y las tareas de más
de 50 ms. El p95 de intervalos refleja pausas durante el gesto. Los
presupuestos de 16,7 y 33,4 ms corresponden a la comparación a 60 Hz.

La comparación aislada de geometría se ejecutó también con un nodo
concentrador de 32 relaciones adicionales en el fixture de 500 tablas.
El cálculo se cotejó por hash de todos los trazados, etiquetas y anclas
para ambos conectores, tanto iniciales como en ocho posiciones de arrastre.
La implementación conserva el orden de reserva de carriles y las
comprobaciones exactas de intersección. Indexa los obstáculos y descarta
salidas bloqueadas antes de probar las combinaciones de carril.
Con 500 tablas, el cálculo ortogonal durante las ocho posiciones pasó
de unos 142 a 50 ms de mediana. Con el nodo concentrador pasó de unos
215 a 63 ms. Esta prueba aisló el cálculo en Node 24.20.0. La muestra
del navegador mide también render y respuesta del documento.

La interfaz reutiliza los nodos y conexiones visibles mientras cambia
la cámara. Los manejadores acceden a selección y callbacks vigentes.
El recorte conserva las entidades enfocadas y seleccionadas. La posición
del tooltip se obtiene de la fila escalada cuando se coloca.

## Comparación de la primera ronda

Mediana de los p95 de tres pasadas por cada combinación. Valores en ms.
Las ternas ordenan paneo horizontal, paneo vertical y zoom.

| Tablas | Ventana | Encuadre base | Encuadre candidato | Detalle base | Detalle candidato |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 390 px | 72,7 · 72,7 · 72,7 | 12,1 · 12,2 · 12,1 | 6,2 · 6,2 · 6,2 | 6,1 · 6,2 · 6,2 |
| 100 | 1440 px | 109,1 · 97,1 · 84,7 | 18,2 · 18,2 · 12,2 | 66,6 · 54,6 · 42,4 | 6,2 · 6,2 · 6,2 |
| 500 | 390 px | 387,9 · 405,9 · 466,6 | 66,8 · 78,8 · 66,7 | 24,3 · 24,4 · 12,2 | 6,2 · 6,2 · 6,2 |
| 500 | 1440 px | 381,7 · 406,0 · 460,6 | 78,9 · 84,9 · 102,9 | 54,5 · 42,4 · 54,6 | 6,2 · 6,2 · 6,2 |

La geometría inicial y la cantidad de tablas y conexiones montadas
coincidieron por perfil. En el encuadre de 500 tablas, el lienzo móvil
pasó de 25.567 a 21.567 elementos DOM, con las 499 conexiones. En detalle
montó 28 tablas y 38 conexiones a 390 px, y 60 tablas y 74 conexiones a
1440 px. El resultado completo, incluidos rangos, intervalos, tareas
largas y eventos atendidos, está en `perf-matched.json`.

En la traza del paneo horizontal con 500 tablas encuadradas a 1440 px,
los eventos de pintura sumaron 2.508 ms en una muestra de 3,5 s.
Se registraron 1.240 ms de llamadas a funciones y 771 ms de layout.
Las categorías de la traza pueden solaparse. La revisión de la
cuadrícula y las capas se midió aparte a partir de este resultado.

## Iteraciones de pintura y desplazamiento

La cuadrícula mantiene puntos con separación mínima de 12 px. Al
alejar, agrupa potencias de dos del paso base de 24 unidades para
conservar la fase al mover la cámara. Las tablas usan una capa de
transformación. Durante el paneo, las conexiones trasladan el SVG
con el mismo desplazamiento que las tablas y conservan el grosor de
trazo. Al ampliar cambia el `viewBox` y en reposo coincide con
el encuadre de la cámara. El SVG conserva sus zonas de interacción.

Traza de 3,5 s de paneo horizontal con 500 tablas a 1440 px.
Esta prueba aislada registró una pasada por variante.

| Variante | p95 de cuadros (ms) | Pintura en traza (ms) | Layout en traza (ms) | Tareas largas |
| --- | ---: | ---: | ---: | ---: |
| Reutilización de nodos y conexiones | 78,7 | 2.508 | 771 | 40 |
| Cuadrícula y capa de tablas | 72,8 | 1.360 | 610 | 21 |
| Capa de conexiones durante paneo | 48,4 | 1.279 | 38 | 11 |

Una pasada corta de confirmación de las capas registró estos p95 (ms).
Duración de 3 s por eje en encuadre y 1,8 s para el resto. Se conservaron
la cámara inicial, tablas y conexiones de la primera ronda.

| Tablas | Ventana | Paneo horizontal y vertical en encuadre | Zoom en encuadre | Mayor p95 en detalle |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 390 px | 6,1 · 6,2 | 12,1 | 6,2 |
| 100 | 1440 px | 6,2 · 6,1 | 12,2 | 6,2 |
| 500 | 390 px | 42,5 · 48,3 | 48,6 | 6,2 |
| 500 | 1440 px | 48,5 · 54,6 | 460,6 | 6,2 |

El zoom de 500 tablas en escritorio se repitió por sus pausas. Con las
capas y las opciones del editor creadas otra vez al guardar la cámara,
las tres repeticiones de 2,5 s dieron p95 de 66,6, 394 y 381,9 ms.
Con las opciones y acciones de nodo estables también tras guardar la
cámara, el build final dio 66,7 ms de mediana (66,6–163,6 ms).
La base dio 460,6 ms de mediana (448,5–484,8 ms). Las muestras cortas
de confirmación están en `perf-final.json` y las repeticiones,
en `perf-zoom-repeat.json` y `perf-zoom-saved.json`.

El arrastre de una tabla con FK en vista de detalle de 500 tablas a
1440 px se midió durante cinco segundos. El p95 pasó de 163,7 a 48,5 ms
y las tareas largas de 34 a 4. La posición se restauró con un solo
deshacer en cada build. El cálculo compartido de trazado conservó sus
resultados. La captura instrumentada se guarda en `perf-drag.json`.

El objetivo de 33,4 ms se cumplió para pan y zoom en detalle y en
encuadre con 100 tablas. El encuadre completo de 500 tablas y el
arrastre con FK de la muestra todavía superan ese presupuesto.

El gzip de `WorkspacePage` pasó de 158.902 a 159.831 bytes
(`gzipSync` de Node, mismos parámetros). El módulo de entrada pasó de
77.315 a 77.312 bytes. El worker de parseo conservó 125.312 bytes y
la salida visual diferida pasó de 4.276 a 4.277 bytes.
Después de las mediciones, se ajustó a 3 px la separación de la pista
de tipo de campo y se añadió un margen de 8 px al tooltip. El tooltip
puede cambiar de lado para mantener toda su caja visible al enfocar
una fila. Se repitieron build, comprobación del paquete y QA visual
con estos ajustes.

## Apertura, respuesta y memoria

Una comprobación complementaria de 500 tablas a 1440 px midió la
aparición del primer nodo tras recarga, la acción Ajustar desde 100 %
y la primera pintura de DBML tras abrirlo. Los tiempos incluyen el
trabajo de montar el contenido.

| Acción | Base (ms) | Candidato (ms) |
| --- | ---: | ---: |
| Ruta con caché HTTP desactivada | 2.254 | 2.010 |
| Recarga con caché HTTP habilitada | 2.114 | 2.047 |
| Ajustar diagrama | 1.082 | 1.065 |
| Primera apertura de DBML | 2.648 | 1.265 |

Las dos acciones discretas superan el objetivo de 200 ms en este
documento. Se midieron cinco ciclos de abrir y cerrar Biblioteca,
volver al inicio y reabrir la ruta. Tras recolección solicitada al
navegador, el heap de JavaScript quedó entre 117,1 y 117,2 MB en la
base y entre 112,3 y 112,4 MB en el candidato. No hubo aumento
sostenido en esos cinco ciclos. El registro queda en `actions.json`.

## Verificación del paquete

Build y lint de Nodia DB, 265 pruebas en 38 archivos, comprobación de
la SPA y sus archivos para uso sin conexión, y verificación del
catálogo de conocimiento. El build local sirvió como candidato de QA.

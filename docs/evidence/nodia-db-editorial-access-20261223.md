# Nodia DB · QA local de acceso, biblioteca y archivo activo

Plan 124, etapa DB-UI-03. La referencia funcional es el build de
`dd21844cb`. La referencia visual es Portafolio `989c8a7`, caso de
Nodia DB y catálogo. Se usó Nodia DB como visitante con perfiles
desechables y datos sintéticos. Las capturas y muestras quedan en
`output/editorial-db/stage-03-qa/` y
`output/editorial-db/stage-03-access/`, fuera de Git.

## Portada, rutas y archivo activo

| Caso | Resultado observado |
| --- | --- |
| Portada | Título condensado, acciones separadas por una regla y esquema decorativo de tres tablas con campos y relaciones. A 320 px las tres acciones quedaron completas en el primer viewport. El salto por teclado enfocó el espacio de trabajo. |
| Tour y entradas directas | Se recorrieron los seis controles de portada y editor con el producto activo. Escape y el fin del recorrido devolvieron el foco. Se verificaron diagrama, archivo con espacio, acento y porcentaje literal, y plantilla por URL, recarga y Atrás/Adelante. |
| Recuperación de carga | Se bloquearon las solicitudes iniciales al chunk de Workspace, incluido su preload. Reintentar pidió el módulo en sitio. La tarjeta conservó el alto y la posición. Una respuesta liberada después de volver a Mantenimiento respetó la navegación. Adelante abrió la portada. |
| Detalles y guardado | Un nombre largo se mantuvo como título accesible y el estado breve quedó visible a 320 px. Al guardar se observaron pendiente, guardando y guardado. El motor, conteos y fecha se mantienen disponibles en el resumen. |
| Reapertura y persistencia | Volver a seleccionar el archivo activo desde Biblioteca conservó los nodos ya montados y la acción Deshacer. Tras agregar una tabla, un fallo inyectado bloqueó Nuevo diagrama sin cambiar ruta ni perder la tabla. El reintento la guardó. Se verificó el nombre tras autosave y la preferencia de autosave desactivado tras recargar. |
| Lectura, descarte y navegación | Las rutas de mantenimiento, 404 y documento local que no existe muestran estados diferenciados. Se forzó un conflicto entre dos pestañas. Conservar borrador recuperó el formulario y el foco. Descartar y recargar abrió la revisión persistida. |

En el preview estático, el servidor entrega la SPA con HTTP 200
para URLs de navegación. La aplicación muestra el estado ausente
para un ID local que IndexedDB no encuentra. Un recurso estático
inexistente devuelve HTTP 404. La paridad del despliegue Pages
corresponde a la etapa de entrega.

Las preferencias de idioma ES/EN, presets Nodia y Graphite,
modo, override por URL y recuperación de una preferencia
inválida pasaron a 320, 390, 600 y 1440 px. Con las fuentes
editoriales bloqueadas, la portada abrió su acción principal.
La prueba se realizó en el preview de DB.

Firefox y WebKit pasaron portada, salto por teclado y recuperación
local del enlace histórico a 390 px. WebKit omitía el salto en el
primer Tab. El orden explícito del enlace permitió enfocar y
activar el salto en el build final.

La portada mantuvo píxel a píxel la topbar de la base en cuatro
perfiles de Chrome. Con los builds locales de Client y DB
servidos bajo orígenes HTTPS simulados, Client publicó
Graphite/claro, DB conservó el borrador DBML al pasar a oscuro
y Client recuperó ese modo al recargar. Se comprobó la cookie de
dominio en ese entorno aislado.

## Biblioteca y traslado

Los recorridos de Biblioteca pasaron en Chrome 159 a 320 × 568
en oscuro ES y a 1440 × 900 en claro EN.

- Se crearon diagramas Genérico y PostgreSQL. La búsqueda por
  título sin tilde, archivo y motor recuperó filas de cada origen.
  El filtro y el plegado se conservaron al pasar de 599 a 600 px.
  El refresco del navegador conservó filas y selección ante un
  fallo inyectado en IndexedDB. El reintento recuperó el listado.
- Renombrar conservó el ID. Duplicar asignó otro ID y sobrevivió a
  la recarga. Descargar produjo JSON. Cancelar la baja devolvió
  el foco a la acción de la fila. La confirmación borró sólo la
  copia.
- La carpeta de laboratorio usó OPFS con selector y permisos
  controlados. Se probaron cancelación, escritura denegada y
  permiso por gesto, sugerencia y edición de archivo y la ruta
  directa tras recargar. Al cancelar Guardar copia después de
  elegir otra carpeta, quedaron intactos la ruta y el borrador
  originales.
- Se restauraron JSON, DDB y ZIP. Un ZIP truncado presentó el
  error recuperable. Un conflicto provocado por una segunda
  pestaña impidió aplicar una selección obsoleta. Refrescar
  exigió elegir de nuevo y repetir el traslado no duplicó filas.
  El respaldo ZIP incluyó una plantilla restaurada desde
  `127.0.0.1` en el origen `localhost`. El pie y los controles
  de la revisión quedaron accesibles con nombres largos.

## Enlace histórico

El build mantiene el broker deshabilitado. Se probó cero
solicitudes al abrir el enlace y recuperación por importación
local conservando el modo indicado en la URL. En un perfil
separado de laboratorio, un módulo servido por Vite apuntó a
`broker.invalid` sólo durante la prueba y Playwright interceptó
todas sus solicitudes. Se distinguieron 200, 404, ID discordante,
caída, reintento y timeout. La copia obtuvo un ID local nuevo y
mantuvo `loadedFromGistId` en el JSON descargado tras recargar.

## Rendimiento comparado

Chrome 159 en Windows 10 Pro (19045), con los builds estáticos
por loopback, tema claro, DPR 1 y movimiento reducido. Se deshabilitó
la caché HTTP y se omitió el service worker durante la medición.
Cada perfil importó el fixture de 100 o 500 tablas y preparó 24
documentos adicionales en Biblioteca. Se alternaron tres pasadas
por build tras una de calentamiento.

Apertura de portada y ruta se midieron desde inicio de navegación
hasta el primer control o tabla visible, más dos cuadros. Las
otras medidas partieron de una pulsación de teclado y terminaron
con 25 filas, la coincidencia de filtro o el cierre del drawer
con el archivo visible, respectivamente, más dos cuadros. En
todos los casos el candidato conservó el mismo nodo de lienzo
al reabrir el archivo activo. La base lo desmontó y creó otro.

Se repitieron por separado 100 tablas a 390 px por una diferencia
de apertura de Biblioteca y 500 a 1440 px por variación de ruta
directa. Se usaron cinco y tres pasadas válidas por build,
respectivamente. La tabla muestra sus resultados repetidos en
esos perfiles. Cada celda indica mediana (mínimo–máximo) en ms,
base seguida del candidato.

| Tablas y viewport | Portada | Ruta directa | Abrir Biblioteca | Filtrar Biblioteca | Reabrir activo |
| --- | ---: | ---: | ---: | ---: | ---: |
| 100 · 390 × 675 | 122,5 (110,9–143,9) → 114,7 (109,5–115,4) | 595,6 (570,1–624,4) → 612,8 (571,8–670,2) | 360,2 (308,5–371,7) → 360,2 (356,0–371,8) | 15,6 (13,9–16,3) → 15,4 (13,5–15,5) | 520,2 (444,2–577,1) → 197,1 (169,1–213,4) |
| 100 · 1440 × 900 | 123,9 (117,8–150,0) → 106,6 (104,6–152,9) | 525,5 (462,9–545,4) → 468,4 (464,2–480,0) | 376,3 (334,7–397,4) → 373,7 (362,2–443,4) | 19,6 (15,6–26,3) → 18,0 (13,7–22,1) | 360,5 (328,1–414,2) → 194,6 (179,4–219,4) |
| 500 · 390 × 675 | 165,9 (131,6–170,0) → 160,0 (135,9–162,4) | 3.286,3 (2.992,0–3.535,1) → 2.816,9 (2.770,2–3.311,0) | 2.028,9 (2.007,6–2.031,5) → 1.972,3 (1.946,6–2.035,5) | 25,3 (25,1–33,8) → 31,0 (29,7–45,6) | 2.538,1 (2.480,5–2.547,6) → 964,4 (946,1–983,1) |
| 500 · 1440 × 900 | 145,6 (139,8–146,8) → 178,9 (143,0–185,8) | 2.282,9 (2.069,1–2.342,8) → 2.270,5 (2.067,3–2.351,8) | 2.339,7 (2.020,7–2.366,8) → 2.119,3 (2.081,7–2.209,9) | 27,1 (26,6–27,9) → 29,7 (28,5–29,9) | 1.736,6 (1.721,4–1.817,8) → 999,1 (981,7–1.002,4) |

La reapertura mejoró en los cuatro perfiles. En el de 500 tablas
a 1440 px, la mediana de portada subió 33,3 ms en la repetición y
se mantuvo bajo 200 ms. La ruta directa y la apertura de Biblioteca
con 500 tablas siguen sobre el objetivo de respuesta del piloto.
El perfilado del lienzo denso queda en DB-UI-04. Muestras iniciales
en `perf.json` y repeticiones en `perf-100-390-pre-focus.json` y
`perf-500-1440.json`. Se conservaron los calentamientos en los JSON.

Tras el ajuste de foco de WebKit se repitieron tres pasadas de
100 tablas a 390 px por build. La reapertura pasó de 439,8
(438,9–527,9) a 167,1 (163,3–225,3) ms. La mediana de apertura de
Biblioteca fue de 305,3 a 372,0 ms, con rangos solapados
(298,3–351,4 y 297,4–408,0). La mediana de ruta directa fue
563,8 frente a 563,6 ms. Muestras finales en `perf-100-390.json`.

En gzip nivel 9, `WorkspacePage` pasó de 157.413 a 158.594 bytes
e `index` de 77.023 a 77.092. Se mantuvieron los tamaños de
`EditorialBooleanControls`, `FormatDialogs` y `driver.js`. Sigue
el aviso de tamaño de Vite para el chunk de Workspace.

Pasaron tipos, build, lint, 265 pruebas, la comprobación del
artefacto estático y el modo de verificación del catálogo de NodiaAI.

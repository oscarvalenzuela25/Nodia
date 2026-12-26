# Plan 125 · Caja de Negocios

25 de diciembre de 2026. Candidato local en
`codex/plan-125-client-editorial`, sobre `4465f1bf3`.
Referencia visual Portafolio `989c8a7`. Línea base de Detalle y Resumen
`b6863eb882623873ca06ec2a`. Se comprobó Caja desde Negocios y con
enlace directo a `/business/:id?section=cash`. La demo usa
`/business/demo-…?section=cash` y guarda datos en IndexedDB.
[Plan 125 §5.1](../mvp/125-nodia-client-editorial-ui.md#51-negocios) ·
[Contrato de Caja](../mvp/109-business-cash-ledger-plan.md).

## Composición y comportamiento

- Caja adopta Barlow Semi Condensed para encabezados e IBM Plex Sans
  para contenido. Período, agregados y movimientos se agrupan con reglas.
  Desde 600 px la tabla tiene ancho mínimo de 650 px y scroll local.
  Las tarjetas conservan tipo, actividad y origen por texto. Fecha
  e importe mantienen sus valores y el importe usa cifras tabulares.
- El acceso al editor nativo de la factura se presenta junto a su origen.
  Los controles también siguen disponibles en el menú del movimiento.
  Los portales del editor de factura conservan su presentación vigente.
- En el formulario de movimiento, la categoría y el alta rápida
  comparten grupo. Al guardar la categoría, el selector refleja la
  nueva opción y recibe el foco. En el drawer la cabecera y el pie
  permanecen visibles mientras se desplaza el cuerpo.
- Las confirmaciones libres admiten Escape. El foco vuelve al control
  disponible del registro, aun si se cruza el breakpoint con la capa
  abierta. Si el filtro retira el registro, el título Movimientos
  recibe el foco. Los rechazos conservan los valores ingresados y el
  aviso inline identifica la operación que espera revisión.
  [Hallazgo CLIENT-UI-07](../../ERRORES.md#client-ui-07--las-capas-de-caja-perdían-el-disparador).
- El panel exterior da nombre a Caja. Al quitar la región interna
  repetida, el árbol accesible en móvil conserva una región Caja, el
  encabezado de Movimientos y la acción de editar la factura.
  [Hallazgo CLIENT-UI-08](../../ERRORES.md#client-ui-08--el-árbol-accesible-anunciaba-dos-regiones-caja).

## Recorridos

Edge 159 en Windows. Comparación antes y después a 320, 390, 599, 600,
768, 899, 900, 1199, 1200 y 1440 px. Casos de uso a 390 y 1440 px,
en español e inglés y en claro y oscuro. Se comprobó teclado,
emulación táctil, movimiento reducido y colores forzados a 720 × 450.
En sesión se usó una cuenta sintética `super_admin` y dos negocios de
un Server local `4465f1bf3` con PostgreSQL y Redis aislados.

| Caso | Resultado observado |
| --- | --- |
| NEG-08 · Caja y Resumen | Ingreso de CLP 10.000, egreso de CLP 3.000 y neto CLP 7.000 antes de desactivar. Fecha civil, categoría y búsqueda se aplicaron al negocio activo. Tras la baja, Activo excluyó el egreso, Todos mantuvo su rastro y Limpiar volvió a Activo. El mes de Resumen quedó en CLP 10.000 y CLP 0. El segundo negocio conservó su ingreso independiente de CLP 45.000. |
| NEG-EDITORIAL-03 · Categorías y recibos con sesión | El 409 por nombre duplicado conservó nombre y descripción. Alta, edición y baja conservaron identidad y recuperaron el foco. Se interrumpió la entrega al navegador tras crear un ingreso con HTTP 201. La lectura del recibo devolvió `committed` con la misma clave y hubo un solo POST. En el ensayo controlado 202 y `retryable`, la interfaz mostró la operación y reutilizó la clave al repetir el guardado. |
| NEG-09 · Factura con sesión | Alta y edición confirmaron folio, CLP 6.200 y fecha 02-12-2026. En el ON final, retirar categoría devolvió HTTP 200 y produjo relecturas HTTP 200 de Facturas y Caja. Todos excluyó la fila, Movimientos recibió foco y la restauración devolvió el mismo UUID. PostgreSQL confirmó una fila activa. Se conservó la referencia del adjunto. El almacén R2 aislado respondió HTTP 500 al leer el archivo. |
| NEG-EDITORIAL-03 · Caja demo | Dos negocios creados desde el listado. Ingresos, egresos, edición, actividad, fechas, categoría y búsqueda persistieron en el ámbito correcto. El fallo de cuota conservó el borrador. Al recuperar, hubo una escritura por intención. El foco retornó tras Escape, Guardar y el cruce de 599 a 600 px. Cero solicitudes de producto. |
| NEG-DEMO-07 · Factura demo | Alta con PNG. Se cambiaron folio, fecha e importe desde el editor abierto en Caja. Retirar la categoría excluyó el movimiento incluso con Todos. Restaurarla recuperó el mismo UUID y un solo egreso. Tras recargar, el Blob local del PNG se decodificó. Se verificaron cinco recibos por recorrido, el retorno del menú y del vínculo, y cero solicitudes de producto o almacenamiento remoto. |
| Lecturas adversas | Se retuvo la consulta inicial y las acciones permanecieron bloqueadas. Tras HTTP 503 y una forma inválida de respuesta apareció el reintento. Tras HTTP 403 se retiraron los registros y se bloquearon escrituras. Con una respuesta válida se recuperó la vista. El árbol accesible final mostró una región Caja en móvil. |

A 600 px, la tabla autenticada medía 650 px en un carril de 552 px
del fixture visual. Su desplazamiento era local y el documento
conservó el ancho de la ventana. El aviso de guardado pendiente
midió 14,51:1 de contraste en oscuro y 8,39:1 en claro en el
ensayo de editores. El toast global puede superponerse brevemente al
pie del diálogo móvil. El estado inline y el control de reintento
siguen disponibles tras el toast.

En el primer recorrido rápido autenticado, una tarjeta permaneció
visible hasta vencer la espera de 11 s tras retirar la categoría.
La escritura estaba confirmada y la fila persistida figuraba retirada.
No se identificó la causa de esa espera. Dos repeticiones con registro
de respuestas, incluida una en el ON final, retiraron la tarjeta sin
recargar y recuperaron el mismo egreso al restaurar.

## Artefactos

La primera ronda de escrituras y QA visual usó el ON
`5d6b437c3e9ccea798f5f029`, índice SHA-256
`686536e2dd9032545de73d2f8d278417cca893aac3a16aef0a789bd163879e8b`.
El ON final `69714eb48ca4719444d53a3e` retira la región accesible
duplicada. Índice SHA-256
`5353be4d2d7c45e40a5b62a7f142b1310c443df1cc24cf4302d4c6bc4a200078`.
El OFF `44607dc0fb123f79cc12108f` tiene índice SHA-256
`0c0afa21ec19ce303ae3cd9484c6b0bee920036364f0140f2921acbdb283a527`.
Abrió Login desde un enlace privado, y el visitante no consultó
Negocios ni creó el almacén demo. Se cotejaron estilos computados
de la barra superior y del diálogo de Ecommerce. La reversión a la
base en el mismo origen mantuvo sesión, enlace de Caja y modo elegido.

## Validación técnica

- Node 24.22.2. Instalación limpia con `npm ci --install-links`,
  TypeScript, builds ON/OFF y `git diff --check` completados. Lint del
  alcance versionado sin errores. Se excluyó el directorio local
  `nodia-client/.tmp` de fixtures ajenos al corte.
- Client focalizado, **56/56** en 12 suites. Incluye desaparición de
  fila tras confirmar, retorno de Escape, una región Caja y acceso a
  la factura junto al origen en tabla y tarjeta.
- Client completo, **4.173/4.175** en 548 suites con ocho workers.
  Vencieron las esperas por «Archivo disponible para solicitar extracción
  de factura» en NodiaAI y «Contactos de Envases Modernos» en Proveedores.
  Ambos casos pasaron al repetirlos en aislamiento con un worker y
  sus tiempos de espera originales.
- Server, **123/123** en siete suites. Comprobación del corpus funcional
  sobre el workspace actual, 48 documentos y 50 fragmentos admitidos.
  Este corte no amplía herramientas ni operaciones de NodiaAI.

## Rendimiento de laboratorio

Tres pasadas secuenciales por perfil y build, sin extensiones ni otros
ensayos en paralelo. Edge en el mismo equipo, acceso directo a Caja
vacía, API interceptada para la sesión y negocio preexistente en
IndexedDB para demo. No hubo solicitudes a terceros. Las celdas
muestran las medianas de la base y del ON final, en ese orden.

| Perfil | LCP / FCP en frío, ms | TBT en frío, ms / CLS | Solicitudes / bytes en frío | Abrir ingreso, ms | Recarga, ms |
| --- | --- | --- | --- | --- | --- |
| Sesión 390 | 748 / 224 · 776 / 232 | 19 / 0,003 · 15 / 0,002 | 117 / 3.463.802 · 116 / 3.456.209 | 67,0 · 69,7 | 925 · 931 |
| Sesión 1440 | 816 / 220 · 828 / 228 | 17 / 0,004 · 20 / 0,001 | 118 / 3.470.162 · 118 / 3.477.173 | 67,5 · 69,8 | 925 · 927 |
| Demo 390 | 544 / 404 · 528 / 384 | 39 / 0,241 · 24 / 0,241 | 81 / 2.865.963 · 81 / 2.872.974 | 53,3 · 53,8 | 934 · 934 |
| Demo 1440 | 540 / 352 · 532 / 344 | 44 / 0,003 · 34 / 0,001 | 82 / 2.872.323 · 82 / 2.879.334 | 54,2 · 60,6 | 930 · 943 |

En recarga, el ON final obtuvo LCP entre 408 y 576 ms,
FCP entre 92 y 120 ms, TBT 0 ms y CLS hasta 0,001. La demo
transfirió 7.043 bytes en recarga. La intercepción de rutas para
la sesión deshabilitó su caché HTTP. Las fuentes en frío pasaron
de cinco a cuatro en sesión móvil y conservaron su cantidad en los
otros perfiles. La medición de interacción abarca pulsar Enter en
Nuevo ingreso y la primera presentación del diálogo.

La demo móvil en frío superó el umbral de CLS 0,1 en ambas versiones.
La atribución registró un desplazamiento de 23,7 px en el estado, las
acciones y el selector de la cabecera de negocio mientras seguía
visible «Cargando página…», antes de montar Caja. El resultado queda
registrado como pendiente de la cabecera demo. Esta ronda no acredita
INP de campo ni puntaje Lighthouse. [Protocolo del Plan 125](../mvp/125-nodia-client-editorial-ui.md#62-rendimiento-y-pruebas-técnicas).

## Evidencia y limpieza

- Capturas comparables en `output/playwright/plan125-cash/` y capturas
  de recorridos en `output/playwright/plan125-cash-{demo,editors,lab}/`.
- Datos y trazas de cada ronda en `.tmp/plan125-cash/`,
  `.tmp/plan125-cash-demo/` y `.tmp/plan125-cash-lab/`.
  Los contextos demo fueron efímeros. En sesión, logout HTTP 204 y
  limpieza de las altas sintéticas. El laboratorio volvió al estado
  anterior, con Server, PostgreSQL y Redis de QA retirados.
- Dispositivo móvil emulado. El lector de pantalla se sustituyó por
  árbol accesible y recorrido de teclado. Falta verificar voz en un
  lector de pantalla, teléfono físico y descarga contra un R2 activo.

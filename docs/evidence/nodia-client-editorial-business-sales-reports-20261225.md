# Plan 125 · Ventas y reportes de Negocios

25 de diciembre de 2026. Rama local `codex/plan-125-client-editorial`
sobre `4465f1bf3`. Se comparó con Casos de estudio de
Portafolio `989c8a7` y el build de Punto de venta
`cef29de33c62095f7440e32a`.
[Plan 125 §5.1](../mvp/125-nodia-client-editorial-ui.md#51-negocios) ·
[QA de Negocios](../QA/Negocios.md).

| Artefacto | Versión PWA | SHA-256 de `index.html` |
| --- | --- | --- |
| Base · Punto de venta | `cef29de33c62095f7440e32a` | `12e2266112976a84b2d41576b38a004323421fdf5e9625086183dfe2c1e67b2a` |
| Ventas · QA autenticado | `ca76a03b690f62829bc69e98` | `6b52f89a48608ae6568bcf1ad07f95c61cf9bfde94a8b2fd12504db936c0ef22` |
| Ventas · Final Demo ON | `6468cb701ebf6e935581c9d7` | `e65ab39d094d877481e2b49253ca8f1e985c7bcea845724acc6ec2ea949932ab` |
| Ventas · Final Demo OFF | `c97de33630b3ba7ccf88154e` | `a1e8a1da9a73a905832e74bd9bbed4a4c3493641ad12143a55328682c3dba1ac` |

## Cambios verificados

- El historial alinea fecha, estado, medio e importe, con el total del
  conjunto junto a la búsqueda. En móvil las cards conservan la identidad
  de cada asignación. Desde 600 px, la tabla ofrece desplazamiento
  horizontal local por teclado y conserva la acción al borde.
- Ver venta abre el detalle en Ventas y consulta la transacción por su
  identidad. El detalle separa el medio e importe de la fila del
  comprobante completo. Cerrar o volver con Escape recupera la misma
  fila, incluso al cruzar 599/600 px. Si el filtro la retira, el foco
  vuelve a la región Ventas. Los borradores históricos siguen editándose
  en Punto de venta.
- El comprobante permite vale y detalle en navegador con el formato
  térmico de 80 mm. Una venta anulada muestra sus líneas históricas
  con estado y motivo. La reimpresión revalida el estado por ID.
- La confirmación manual enfoca Cancelar y conserva el motivo ante un
  rechazo. El campo hace reflujo y valida hasta 500 caracteres. Ante
  una respuesta incierta, Consultar resultado recupera el recibo con
  la misma clave. La transacción y sus asignaciones quedan anuladas.
  El saldo corresponde a la política vigente del Plan 94.
  [CLIENT-UI-22](../../ERRORES.md#client-ui-22--el-historial-de-ventas-perdía-la-búsqueda-y-el-foco-al-abrir-una-venta).

## QA en navegador

Edge en Windows con vista móvil emulada y escritorio. Rutas del
historial `/business/:id?section=sales`,
`/business/demo-…?section=sales` y `/demo/market/demo-…?section=sales`.
Se probó ES/EN y claro/oscuro. El laboratorio autenticado atendió con
Server `4465f1bf3`, PostgreSQL 16, Redis y una cuenta sintética
`super_admin`. El login y las autorizaciones se resolvieron en el Server
local, con una aserción de Google controlada.

| Caso | Resultado |
| --- | --- |
| NEG-EDITORIAL-11 · Historial | Reintentos, filtros, navegación por teclado, reflujo y retorno de foco en 320, 390, 599, 600 y 1440 px. La tabla tuvo 650 px dentro de 552 a 600, con región nombrada y la acción de 44 px fija al borde. Cruce 599/600 con borrador civil activo y misma consulta. Las cabeceras dieron contraste 21:1 en oscuro y 19,80:1 en claro. |
| NEG-EDITORIAL-11 · Detalle | Ante GET 503, Reintentar recuperó la misma transacción. En 320, 390 y 1440, la fila de CLP 2.000, el detalle de CLP 3.000 y ambos formatos térmicos compartieron su identidad. Tab quedó dentro de la capa. Escape en el detalle devolvió el foco a la fila correspondiente tras redimensionar. |
| NEG-04 · Comprobante autenticado | Tras recargar Ventas, el Server recuperó por GET el detalle de Efectivo de CLP 3.000. Una lectura 503 y su reintento conservaron la identidad y enfocaron el título. Ambos formatos usaron 80 mm y el mismo recibo. Al cerrar tras pasar de 1440 a 390 px, el foco volvió a la fila. Cero mutaciones. |
| NEG-06 · Anulación autenticada | Desde Tarjeta de CLP 2.000, el detalle mostró la venta de CLP 3.000. El rechazo controlado 422 conservó el motivo. La auditoría registró una anulación, dos ventas, tres recibos y tres eventos. El GET autorizado por la clave confirmada devolvió la venta anulada en versión 2 y ambas asignaciones. El saldo del café quedó en 1 y Confirmadas mostró únicamente la venta en efectivo independiente. |
| NEG-07 · Total y período autenticados | El 20 de diciembre de Santiago se consultó como 03:00Z a 03:00Z del día siguiente, con extremo final exclusivo. Se obtuvieron 25 y 2 filas, y CLP 35.100 en ambas cabeceras frente a CLP 32.500 de la primera página. Abrir y cerrar detalle en la página 2 conservó criterio, página y foco. Se excluyeron dos registros fuera de rango. El segundo negocio quedó vacío con su propio ámbito. |
| NEG-DEMO-02 · Comprobante y anulación | En 390 oscuro ES y 1440 claro EN, la venta de CLP 3.000 se repartió en CLP 1.000 efectivo y CLP 2.000 tarjeta. Escape conservó la venta. Confirmar dejó las dos filas anuladas, un recibo por operación y el saldo en 3. Se conservó el historial al recargar y se verificó otro negocio vacío. Cero peticiones a la API. |
| Regresión de ámbito | En el mismo origen se compararon barra superior, portal de Ecommerce, selector y campo de Punto de venta. La reversión local conservó sesión, paleta, modo y URL. Con Demo OFF, el acceso anónimo llevó a Login y la sesión cargó Ventas editorial. |

La impresión se comprobó en el documento aislado del navegador, con 80 mm,
margen de 4 mm e identidad de transacción. El alcance fue navegador local.

El guion autenticado cerró su pestaña al encontrar visible el botón de
recuperación antes de que terminara el POST del laboratorio. El comprobante
del Server y la auditoría SQL permitieron recuperar el resultado con el
GET de la misma clave. La restauración desde la confirmación abierta y
la caída de foco tras aplicar Confirmadas se comprobaron en navegador
con transporte controlado. Se ejecutó una sola anulación persistida.

Después del QA autenticado, el único ajuste de interfaz fue nombrar
**Historial de ventas** a la región interna. En el artefacto final,
tras anular con Confirmadas aplicado y cerrar el detalle, el foco quedó
en esa región. El shell conserva su propio nombre **Ventas**.

## Reportes y alcance de NodiaAI

`section=reports` conserva la navegación canónica a Resumen en el
negocio seleccionado. Facturación y Caja muestran sus períodos propios.
El candidato pasó 11 perfiles de Resumen, siete con sesión en fixture
HTTP y cuatro en demo. Se probaron dos negocios, vuelta por historial,
ausencia de peticiones a la ruta retirada y cero escrituras.
La revisión de R17 evaluó el catálogo efectivo de dos lectores de ventas
y dos fuentes de datos, agregados, agrupación por unidad, autorización y
revocaciones, y el bloqueo de los cinco preparadores de operaciones.
[Plan 94 R17](../mvp/94-business-point-of-sale-and-product-refactor.md#26-nodiaai-ventas-y-reportes-de-solo-lectura--r17-2026-10-30).

La comprobación autenticada de reportes usó el servicio de lectura y
PostgreSQL de laboratorio. La matriz de inferencia con proveedores reales
y razonamiento Medio queda fuera de esta comprobación de contratos.

Pasaron 18 pruebas focales de Resumen, 123 pruebas de contrato de
Server R17 y 13 comprobaciones integradas de lectura con autorización real.
La integración de lectura usó una copia de laboratorio con los datos de
producto, Unidad y Efectivo del esquema actual y la equivalencia de rutas
del ADR-092. La prueba histórica de publicación general falló al comparar
`/settings/actions` con `/actions` antes de evaluar Ventas. El recibo de
reportes identifica los ajustes del fixture y las aserciones ejecutadas.

## Comprobaciones técnicas y limpieza

- Node 24.22.2, instalación limpia con `npm ci --install-links`,
  TypeScript, ESLint y builds productivos Demo ON y OFF.
- 4.217 pruebas de Client en 554 archivos antes del ajuste de nombre
  accesible. Después pasaron 122 pruebas focales en 16 archivos.
  La integración de Server aprobó 49 controles.
- Compilador de fichas de NodiaAI verificado. El laboratorio cerró
  sesión y retiró sus procesos y volúmenes descartables. Docker Desktop
  volvió a su estado inicial.

## Rendimiento local

Tres pasadas alternadas por tamaño y build productivo en Chromium sin
extensiones. Se midió arranque frío, recarga y el tiempo entre Enter y
la actualización visible del historial. Los tiempos están en ms. Las
celdas comparan base → final.

| Perfil con sesión | FCP y LCP fríos | FCP y LCP calientes | TBT frío | CLS frío | Cambio de página |
| --- | ---: | ---: | ---: | ---: | ---: |
| 390 px | 220 / 732 → 216 / 784 | 104 / 476 → 104 / 532 | 29 → 27 | 0 → 0,0372 | 48,8 → 56,4 |
| 1440 px | 232 / 804 → 224 / 800 | 104 / 504 → 112 / 548 | 0 → 0 | 0,0072 → 0,0080 | 45,5 → 56,0 |

| Perfil con sesión | Peticiones | Bytes propios fríos y calientes | Fuentes | Bytes de fuentes |
| --- | ---: | ---: | ---: | ---: |
| 390 px | 117 → 116 | 3.485.614 → 3.482.943 | 5 → 4 | 113.048 → 98.444 |
| 1440 px | 118 → 118 | 3.491.974 → 3.503.907 | 6 → 6 | 119.408 → 119.408 |

En sesión, la mayor variación del LCP frío fue +52 ms y el CLS máximo
fue 0,0372 en móvil. Los perfiles se mantuvieron dentro de los umbrales
de FCP, LCP, TBT y CLS del Plan 37. Cero recursos de terceros observados.
El historial usó un fixture HTTP de sesión. Las muestras están en
`.tmp/plan125-sales-records/perf-6468cb70.log`.

En demo se creó la misma venta de CLP 1.500 por la interfaz en cada
variante. La apertura mide desde Enter en Ver venta hasta presentar
la partida en el destino, usando dos frames como punto de observación.

| Demo | FCP y LCP fríos | FCP y LCP calientes | TBT frío | CLS frío | Abrir detalle |
| --- | ---: | ---: | ---: | ---: | ---: |
| 390 px | 388 / 540 → 372 / 524 | 80 / 388 → 84 / 392 | 0 → 0 | 0 → 0,015 | 98,4 → 42,2 |
| 1440 px | 388 / 568 → 356 / 540 | 96 / 404 → 92 / 404 | 0 → 1 | 0,004 → 0,004 | 106,1 → 42,8 |

| Demo | Peticiones | Bytes propios fríos | Bytes propios calientes | Fuentes y bytes |
| --- | ---: | ---: | ---: | ---: |
| 390 px | 87 → 87 | 3.021.148 → 3.033.087 | 7.043 → 7.043 | 5 y 113.048 en ambos |
| 1440 px | 88 → 88 | 3.027.508 → 3.039.447 | 7.043 → 7.043 | 6 y 119.408 en ambos |

En demo, cero terceros y umbrales del Plan 37 cumplidos en ambos
perfiles. Muestras en `.tmp/plan125-sales/perf-demo-final.txt`.

Las capturas se guardaron en `output/playwright/plan125-sales`,
`output/playwright/plan125-sales-records`,
`output/playwright/plan125-sales-reports` y
`output/playwright/plan125-sales-lab`. Los recibos técnicos y los
resultados íntegros están en sus directorios homónimos bajo `.tmp`.

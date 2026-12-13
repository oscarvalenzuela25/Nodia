# EC-F0-04 — Inventario compartido con POS y OCR

Ronda del 2026-12-12 en America/Santiago. Rama
`codex/nodia-ecommerce-f0-implementation` sobre `4b7c4d7ca` con los
cambios locales de catálogo. Se usaron dos laboratorios descartables
con PostgreSQL 16.15. El de rutas ejecutó Server compilado en Node
24.22.2 con Redis, migración de catálogo `1794400000000`, un
`super_admin` sintético, identidad Google y almacenamiento de prueba.
El banco de reserva usó Node 24.20.0 y un esquema SQL reducido.
[Protocolo EC-F0-04](../features/nodia-ecommerce/implementation/feasibility.md#ec-f0-04--probar-inventario-con-pos-y-ocr).

## Escritores y transacciones

Las rutas de Negocios autentican la sesión, exigen el módulo y verifican
negocio y actor en la transacción. En el SQL nativo, los padres de
negocio se toman antes de los SKU. Los locks de Product usan el ID
numérico ascendente. El saldo y el historial de cada escritor se
resuelven con su `EntityManager` transaccional.

| Escritura | Contrato observado y acoplamiento pendiente |
| --- | --- |
| POS directo y confirmación de borrador | Tras el recibo de intención y la venta cuando existe, toma SKU con `FOR NO KEY UPDATE` y coteja precio, revisión y cantidad. Descuenta milésimas del saldo rastreado. Guarda venta, partidas, pago, evento de stock y recibo juntos. Un borrador no descuenta y anular conserva el descuento. Debe usar el disponible después de reservas cuando confirma. [Caso de uso POS](../../nodia-server/src/sale/use-case/mutate-sale.use-case.ts#L60) · [Locks de SKU](../../nodia-server/src/sale/sale.service.ts#L139). |
| Alta, ajuste, ficha, actividad y lotes de Productos | Bloquea proveedores y los SKU de origen y destino de precio antes de actualizar. La edición de saldo o unidad exige revisión de producto. Baja y traslado genéricos también deben validar el efecto aunque no venga `expected_version`. Cada actualización conserva su auditoría y la ficha usa un recibo propio. Aplicar la frontera en el servicio común. [Locks de Productos](../../nodia-server/src/product/product.service.ts#L459) · [Guardado desde ficha](../../nodia-server/src/product/use-case/mutate-product-detail.use-case.ts#L69). |
| Confirmación OCR | Tras preparar el archivo fuera de la transacción de confirmación, bloquea intento, carga y los SKU necesarios. `add` suma milésimas y `replace` reemplaza la cantidad. Los cambios de catálogo, factura, Caja, historial y recibo se confirman con el mismo manager. La futura comprobación debe revertir estos efectos si el nuevo saldo no cubre los compromisos. [Confirmación OCR](../../nodia-server/src/invoice/use-case/save-cash-invoice.use-case.ts#L149) · [Cálculo de stock](../../nodia-server/src/product/product-stock.ts#L10). |
| Productos en propuestas autorizadas de NodiaAI | Alta con saldo entero y cambios de actividad o negocio llegan a Productos con el manager de la propuesta. El esquema acepta stock en edición y el servicio exige una versión que ese trayecto no transporta. La frontera pertenece a Productos; probar por separado si se cambia ese contrato. Las ventas de NodiaAI conservan su política de solo lectura. [Adaptación a casos nativos](../../nodia-server/src/nodia-ai-business-catalog/use-case/build-nodia-ai-business-catalog-operations.use-case.ts#L1131). |
| Importación Ecommerce, galería e historial | El importador enlaza SKU existentes y conserva el stock del archivo como observación. Las altas faltantes pasan por Productos. Galería cambia revisión bajo lock y el historial manual escribe snapshots. Los movimientos de inventario requieren su propio diario. [Importación](../../nodia-server/src/ecommerce/catalog-transfer/catalog-import-listings.ts#L247) · [Historial](../../nodia-server/src/product/product.service.ts#L1472). |

El outbox editorial usa `catalog_state` como ancla. El trigger
diferido puede actualizar la revisión tras cambiar actividad,
publicación, precio efectivo o clase de saldo. F1-09 debe calificar los
locks implícitos de las FK de inventario junto con ese orden.
La revisión de código cubrió los escritores versionados. Antes del alta
se debe cotejar el release que escribe y drenar instancias anteriores y
procesos con acceso directo que queden fuera de esta frontera.
[Trigger y outbox vigentes](../../nodia-server/src/migrations/1794340000000-CreateEcommercePublicCatalog.ts#L297).

## Rutas vigentes con una reserva sintética

Se publicaron variantes de prueba en dos negocios con un SKU del mismo
código. La repetición tomó el lock de la fila de Product en una primera
conexión e insertó 1.000 milésimas retenidas en una tabla de ensayo
ligada al negocio, tienda y SKU. Se llamó al endpoint canónico con la
sesión de QA. Otra conexión observó la espera con `pg_blocking_pids`
antes del commit de la reserva. La tabla de ensayo queda fuera del
esquema de aplicación. Cada resultado compara el saldo y la reserva
en PostgreSQL, en milésimas.

| Operación | HTTP | Saldo después | Retenido | Observación |
| --- | ---: | ---: | ---: | --- |
| Checkout POS directo | `201` | 0 | 1.000 | El recibo se recuperó al repetir. La anulación conservó el descuento. |
| Confirmación de borrador POS | `201` | 0 | 1.000 | Crear el borrador conservó el saldo inicial. La confirmación aplicó el descuento. |
| Ajuste Productos a cero | `200` | 0 | 1.000 | El saldo absoluto quedó en cero y se agregó un registro de historial. |
| Baja y despublicación desde la ficha | `200` | 1.000 | 1.000 | El registro quedó inactivo con su compromiso aún vigente. |
| OCR `add` de 0,125 | `201` | 1.125 | 1.000 | Una factura, un egreso y un recibo tras repetir la intención. |
| OCR `replace` a cero | `201` | 0 | 1.000 | Aceptó el reemplazo y conservó factura, egreso y recibo únicos al repetir. |

Los seis escritores esperaron por la fila de Product. El SKU de la
segunda tienda conservó su saldo, versión e historial. El bootstrap de
ambos hosts devolvió `acceptsNewOrders=false` y la ruta de checkout web
respondió `404`. La base aplicó las 116 migraciones del candidato.

## Candidato de reserva

Pasaron 14 escenarios con dos conexiones de escritura y una tercera
para observar la espera. POS, OCR, ajustes y cobro tardío en este
banco emularon sus efectos. Las transacciones, el reloj, los locks,
las restricciones y el rollback se ejecutaron en PostgreSQL.

| Caso | Resultado |
| --- | --- |
| Última unidad web/web y lectura bajo lock | Un hold y un `INVENTORY_INSUFFICIENT`. Repetir la liberación recuperó el recibo original. Una sola sentencia CTE que esperó el lock vio cero retenido. Una sentencia posterior en `READ COMMITTED` vio 1.000 milésimas retenidas y cero disponible. Product conservó la tupla, el saldo y sus versiones. |
| Web y POS en ambos órdenes | Si web reservó primero, POS quedó sin unidades disponibles y la captura debitó una sola vez. Si POS vendió primero, reservar devolvió `INVENTORY_INSUFFICIENT`. Anular POS conservó el descuento. |
| OCR, ajustes y cambios de elegibilidad | La adición sumó sobre el saldo bloqueado. Hubo siete rechazos para operaciones incompatibles, incluidas reducción bajo lo retenido y cambios de elegibilidad. Un lote rechazado revirtió sus efectos previos. |
| Dos SKU con entrada en orden inverso | Ambos caminos tomaron los IDs 2 y 10 en el mismo orden. El primero revirtió y el segundo creó la retención completa. |
| Captura y expiración | La captura previa convirtió una vez. Cuando expiración ganó, dejó cero movimientos. Una captura que empezó antes de vencer y obtuvo el lock después devolvió `RESERVATION_EXPIRED`. Su hold dejó de contar y el saldo quedó en 1.000 hasta materializar el cierre. |
| Cobro tardío | Con stock, reservó con otra identidad y confirmó una vez. Con la unidad consumida, conservó `attention_required` y bloqueó el cumplimiento. |
| Restitución repetida | Una decisión repetida recuperó el mismo recibo y produjo un movimiento. Otra intención para la misma línea chocó con la unicidad. |
| Compatibilidad y ámbito | Se conservaron un saldo legado de −2.000 milésimas con tracking apagado, las cantidades fraccionadas y la excepción POS de venta a cero. Repetir la inscripción en `shadow` generó una apertura y cero reservas. La otra tienda mantuvo su SKU del mismo código. La FK rechazó su vínculo cruzado. |

En `READ COMMITTED` cada sentencia nueva observa los commits
anteriores a su inicio. El reloj de vigencia se toma después de
bloquear el último SKU, con `clock_timestamp()`. Los escritores
del candidato toman filas en el mismo orden y aplican las transiciones
en la misma transacción que sus movimientos y efectos.
[Aislamiento en PostgreSQL 16](https://www.postgresql.org/docs/16/transaction-iso.html#XACT-READ-COMMITTED) ·
[Locks y orden](https://www.postgresql.org/docs/16/explicit-locking.html#LOCKING-DEADLOCKS) ·
[Reloj de la base](https://www.postgresql.org/docs/16/functions-datetime.html#FUNCTIONS-DATETIME-CURRENT).

## Medición local

Banco por loopback con 160 SKU, 3.520 líneas de reserva y 320 líneas
retenidas antes de las muestras. Treinta reservas de una unidad, con
cinco calentamientos y diez sentencias por transacción contando `BEGIN`
y `COMMIT`. La sección posterior al lock incluye la respuesta al commit.

| Escenario | Latencia total p50 / p95 | Consulta de lock p50 / p95 | Sección posterior al lock p50 / p95 |
| --- | ---: | ---: | ---: |
| Una unidad sin contención | 6,639 / 7,974 ms | 0,506 / 0,709 ms | 5,715 / 6,934 ms |
| 12 colisiones controladas | 17,959 / 29,287 ms | 11,401 / 21,627 ms | — |

Las colisiones incluyen el sondeo del observador que habilita el rollback
del primer escritor. En `EXPLAIN ANALYZE`, la búsqueda por SKU usó
`inventory_reservation_lines_by_product` e `inventory_reservations_expiry`
(0,227 ms de ejecución). El vencimiento usó el índice parcial de
expiración (0,025 ms). Las cifras pertenecen al esquema reducido.

## Repetición y entrega

Aplicar las migraciones de esta revisión en una base de loopback con
marcador de ensayo. Preparar dos tiendas, variantes activas y saldo
rastreado de una unidad sin excepción de stock cero. Para las rutas
vigentes, tomar el lock, insertar un compromiso de 1.000 milésimas en
una tabla separada y observar la espera antes del commit. Para el
candidato, cada escritor mantiene el lock mientras relee saldo y
compromisos, y confirma toda su intención o la revierte. El tercer
cliente verifica cada espera sin elegir ganador por duración fija.
[Casos de QA](../QA/nodiaEcommerce.md#inventario-compartido--ec-f0-04) ·
[Protocolo de carreras](../features/nodia-ecommerce/implementation/feasibility.md#ec-f0-04--probar-inventario-con-pos-y-ocr).

Pasaron el build de Server y las integraciones de POS (49 casos) y de
Facturas/Caja (20 casos), incluido el guardado de la ficha privada.
[POS](../../nodia-server/test/business-sales.integration.mjs) ·
[Confirmación OCR y ficha](../../nodia-server/test/business-cash-invoice.integration.mjs).

El logout respondió `204` y el JWT revocado recibió `401`. Quedaron
cero sesiones activas en el laboratorio. Se retiraron los
contenedores, los volúmenes, la red, los puertos y los archivos de
credenciales de la ronda. Los datos de pago del banco fueron sintéticos.

El candidato sigue en el [ADR-128 propuesto](../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md#resultado-de-ec-f0-04--2026-12-12).
[EC-F1-09](../features/nodia-ecommerce/implementation/platform-catalog-inventory.md#ec-f1-09--inventario-transaccional-compartido)
implementa la barrera en los escritores y recalifica el release con las
FK, outbox y rollback reales. El siguiente ensayo del plan es
[EC-F0-05](../features/nodia-ecommerce/implementation/feasibility.md#ec-f0-05--calificar-carriles-de-pago).
Las compras siguen deshabilitadas y el corte estable queda en pausa.

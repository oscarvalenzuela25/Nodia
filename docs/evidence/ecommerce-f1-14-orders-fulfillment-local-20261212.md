# EC-F1-14 · Pedidos, entrega y cancelación en laboratorio

**2026-12-12 · Rama `codex/nodia-ecommerce-f0-implementation`.**
Server y PostgreSQL 16 locales con dos comercios sintéticos. Las compras
comerciales permanecen cerradas. No se configuró Fintoc, no hubo envío
de correo, conexión con transportistas ni despliegue. El corte estable
continúa en pausa.

[Contrato](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-14--órdenes-despacho-retiro-y-cancelación)
· [QA](../QA/nodiaEcommerce.md#ec-f1-14--pedidos-y-entregas)
· [Migración](../../nodia-server/src/migrations/1794480000000-CreateEcommerceFulfillments.ts)
· [Integración HTTP](../../nodia-server/test/business-ecommerce-orders.integration.mjs)
· [Recorrido de compra](../../ops/lab/ecommerce/purchase.browser.mjs)

## Resultados

| Caso | Resultado |
| --- | --- |
| ECO-ORD-01 | Listado ordenado por fecha e ID, cursor ligado a ámbito y filtros, límite 25 por defecto y 100 máximo. Verificados fechas, estados combinados, correo exacto, paginado sin duplicados y rechazo de cursor ajeno al filtro. |
| ECO-ORD-02 | Se denegaron acceso anónimo, cruce de tiendas, búsqueda privada sin permiso, mutación sin autoridad y replay tras revocación. La búsqueda con clave distinta devolvió 503. El detalle sin clave conservó el resumen y comunicó la falta del dato privado. Un operador sin permiso de pago no recibió el ID del intento. |
| ECO-ORD-03 | Un fallo al crear el aviso revirtió la preparación. Pasaron reintento, control de versión y clave reutilizada con datos distintos. El despacho rechazó retiro, URL ajena, tiempos incoherentes y cancelación tras traspaso. La entrega cerró el pedido. |
| ECO-ORD-04 | Retiro sólo en el punto del pedido. Se registraron preparación, disponibilidad y recogida con constancia manual. Se rechazaron despacho, constancia incompleta y cancelación posterior. El historial invitado omitió la prueba privada. |
| ECO-ORD-05 | Se canceló antes del envío, se cerró el trabajo y se liberó una reserva. Tras exposición, el rechazo verificado permitió cerrar. Un pago posterior produjo revisión y ninguna conversión. Si ya existía captura con descuento de stock, la cancelación dejó una revisión, un movimiento original y cero reembolsos automáticos. Se forzó competencia con liquidación y despacho. |
| ECO-ORD-06 | Playwright en Chrome de escritorio 1366 × 850 y móvil emulado 375 × 812. Administración por API de Nest. El invitado observó despacho con código y enlace sin referente, entrega, retiro e historial. Se verificaron recarga, canje y vencimiento. Sin contacto privado en auditoría, recibos ni cola de avisos. |
| ECO-ORD-07 | La reversión y reaplicación en una transacción de ensayo reconstruyó el método, ubicación y promesa desde la instantánea. El origen quedó marcado como histórico. La reversión con evidencia de operación quedó bloqueada. |

## Consulta de lista

Se tomó la consulta emitida por el endpoint y se ejecutó
`EXPLAIN (ANALYZE, BUFFERS)` en tablas temporales con índices del esquema
real y 5.000 pedidos del mismo comercio. La página inicial sin filtros
de estado solicitó 26 filas para devolver 25 y decidir si había otra página.

| Variante | Ejecución observada | Acceso |
| --- | --- | --- |
| Consultar hechos antes de limitar | 29,046 ms | Lectura secuencial de pedidos e intentos. |
| Limitar primero por fecha e ID | 0,628 ms y 0,614 ms en la repetición | Índices en pedidos, intentos, cumplimiento, capturas, reservas y reembolsos. |

Es una medición puntual del plan SQL en laboratorio. Los filtros por
estado derivado se aplican antes del límite y no están representados por
esos tiempos. La lista usa una consulta por conjunto. El detalle acota
los eventos a la versión leída para evitar mezclar revisiones.

## Controles y reproducción

- En `nodia-server`, ejecutar `npm run test:business-ecommerce-orders:integration`.
  La integración se añadió a CI. Se probaron también las suites de
  administración, inventario, intentos, pagos y liquidación de Fintoc.
  El reintegro idempotente del inventario se comprueba aparte. No hay
  autorización de devolución financiera en este paso.
- Build de Server, tipos estrictos del alcance y 238 pruebas de Ecommerce
  y política HTTP. Oxlint mantuvo dos avisos históricos en pruebas de CV
  e IA. Client pasó TypeScript y 48 pruebas del área EcommerceTab.
  La vitrina pasó tipos, lint, build, 59 pruebas unitarias y 24 del build.
- Con ambos builds, iniciar en Server
  `node test/business-ecommerce-storefront-purchase.lab.mjs` y ejecutar desde
  la raíz `node ops/lab/ecommerce/purchase.browser.mjs`. El control usa las
  rutas administrativas y los consumidores locales. Capturas ignoradas en
  `output/playwright/ec-f1-13/`, incluidas `mobile-dispatch.png`,
  `delivered.png` y `mobile-collected.png`. Se retiró el descriptor local
  y se cerraron los recursos de ensayo.

## Alcance pendiente

El piloto usa verificación manual de retiro y una plantilla HTTPS sintética
de seguimiento. Para producción faltan las políticas y destinos aprobados
de cada comercio. Los accesos por correo exacto requieren índice y clave
vigentes. Excluir el query string de registros de acceso antes de habilitar
un proxy externo. La búsqueda de pedidos históricos sin índice exige
reindexación autorizada. Las tareas de avisos quedan en la base para F1-17.
El panel de operaciones de Market corresponde a F1-18. Las pruebas del
editor de permisos fueron automatizadas en Client. La comprobación de la
operación administrativa completa usó las rutas HTTP.

Sigue [EC-F1-15](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-15--devoluciones-reembolsos-y-reintegro-a-stock)
para devoluciones, reembolsos y destino de las unidades debitadas.

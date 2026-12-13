# EC-F1-12D y E · Reembolsos y confirmación de pedidos con Fintoc simulado

**2026-12-12 · Nodia Ecommerce · Rama `codex/nodia-ecommerce-f0-implementation`**

[Plan de compra](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-12d--reembolsos-simulados) ·
[Casos de QA](../QA/nodiaEcommerce.md#reembolsos-y-confirmación-del-pedido--ec-f1-12d-y-e) ·
[Webhooks y recuperación de C](ecommerce-f1-12c-fintoc-webhooks-local-20261212.md)

Laboratorio con Nest compilado, Node 24, HTTP en loopback y PostgreSQL 16
descartable. El programa creó dos entornos independientes para Almacén
Naranjo y Casa Bruma. El primero verifica A a D, separando los reembolsos
de la confirmación local del pedido. El segundo prueba E con pedidos nuevos.
Se usaron conexiones efímeras generadas por las pruebas. No se configuró
una cuenta de Fintoc ni se llamó a su API o sandbox.

## EC-F1-12D

El [adaptador](../../nodia-server/src/ecommerce/checkout/fintoc/refunds.ts)
verifica el pago y registra el compromiso por operación en la
[migración 1794460000000](../../nodia-server/src/migrations/1794460000000-CreateEcommerceFintocRefunds.ts).
El [contrato](../../nodia-server/src/ecommerce/checkout/fintoc/refund-contract.ts)
comprueba medio de pago, cuenta, moneda, importe e identidad. La
[prueba integrada](../../nodia-server/test/fixtures/business-ecommerce-fintoc-refunds.fixture.mjs)
comparó el resultado local con el estado independiente del
[simulador](../../ops/lab/ecommerce/fintoc-refunds.fixture.mjs).

| Caso | Resultado observado |
| --- | --- |
| ECO-FIN-19 | Tarjeta con una primera devolución de 100 CLP. Al solicitar dos veces el remanente en paralelo, una operación quedó pendiente y la otra bloqueada. Sólo dos parciales se completaron. Se rechazó cambiar el importe de una misma operación o sustituir el pago o el medio. |
| ECO-FIN-20 | Tras perder la respuesta, el principal quedó comprometido. La repetición ordinaria no creó otra devolución. La recuperación explícita conservó la clave y consultó el estado actual. El historial pasó de incierto a exitoso sin duplicar el débito. |
| ECO-FIN-21 | En transferencia, cancelar o fallar restituyó el cupo. La solicitud total quedó pendiente por falta de fondos. Se resolvió tras agregar ventas sintéticas de ese medio. El saldo de tarjeta permaneció aislado. |

**Valores de ensayo en CLP.** Cada escenario financiero cubrió un pago
por medio y cuenta. La tarjeta comenzó con 100, retuvo 30 por el pago y
10 por cada parcial exitoso. Tras devolver el importe completo quedaron
50. La transferencia comenzó en cero, con costo de pago de 25 y costo de
devolución de 5. Se agregaron 30 y el saldo final fue cero. Los costos
desconocidos se proyectan como nulos. Estos valores no representan
tarifas, abonos ni fondos de una cuenta real.

Se contrastaron el [alta](https://docs.fintoc.com/api/payments-api/refunds/refunds-create),
la [consulta](https://docs.fintoc.com/api/payments-api/refunds/refunds-get),
la [guía de fondos por medio](https://docs.fintoc.com/guides/payments/fintoc-collect-payments/payment-initiation-refunds)
y la [idempotencia](https://docs.fintoc.com/api/fintoc-api/idempotent-requests).
Se ensayó una política local de recuperación explícita sin referencia
durante menos de 23 horas, con la misma clave y los mismos parámetros.
La consulta actual prevalece sobre el recibo de creación.

## EC-F1-12E

La [integración transaccional](../../nodia-server/test/business-ecommerce-fintoc-settlement.integration.mjs)
ejercitó las rutas de invitado y el [consumidor de checkout](../../nodia-server/src/ecommerce/checkout/attempt.worker.ts).
La [salida al adaptador](../../nodia-server/src/ecommerce/checkout/fintoc/fintoc-dispatch.ts)
queda registrada antes de transmitir. El consumidor de C guarda el
resultado de lectura y el [consumidor de aplicación](../../nodia-server/src/ecommerce/checkout/fintoc/fintoc-settlement.ts)
lo aplica desde PostgreSQL. La [migración 1794470000000](../../nodia-server/src/migrations/1794470000000-CreateEcommerceFintocSettlement.ts)
protege por identidad el pago y los efectos. El laboratorio ejecuta los
consumidores por invocación explícita.

| Caso | Resultado observado |
| --- | --- |
| ECO-FIN-22 | Dos consumidores compitieron por la misma solicitud. Se creó una sesión. Un 503 y un pago pendiente mantuvieron la espera. La rotación de generación bloqueó una consulta. Una creación con respuesta perdida abrió revisión sin otro envío. |
| ECO-FIN-23 | Un fallo SQL inyectado al registrar los efectos dejó cero pagos locales y cero movimientos de venta, con reserva vigente. Tras retirar el fallo, dos consumidores produjeron una confirmación, un pago y dos movimientos para dos SKU. No aumentó el número de solicitudes HTTP. Un aviso posterior de éxito no duplicó efectos. Se rechazó borrar el pago. |
| ECO-FIN-24 | El rechazo terminal liberó la reserva y reabrió el carrito. Cerrar el widget de una sesión aún abierta conservó la reserva. El cierre posterior permitió registrar el fallo. Una sesión vencida sin pago quedó expirada. Al vencer antes la reserva se conservó un único cierre. |
| ECO-FIN-25 | Un pago tardío permitió convertir una nueva reserva con las líneas originales. Con la última unidad retenida por otro comprador se registró `PAID_WITHOUT_STOCK`. Con el SKU suspendido se registró `INVENTORY_MISMATCH`. Ambos conservaron el pago y cero movimientos de venta. |
| ECO-FIN-26 | Una cancelación simulada en la base antes de aplicar un pago dejó revisión de reembolso sin descuento de stock. Un aviso contradictorio posterior a la confirmación abrió revisión y mantuvo los dos movimientos originales. Ambos bootstrap indicaron `acceptsNewOrders=false`. |

Durante la primera corrida, PostgreSQL detectó una columna de versión
ambigua al abrir revisión. Tras calificar la columna del intento se repitió
el recorrido completo. La [reasignación](../../nodia-server/src/ecommerce/checkout/fintoc/settle-inventory.ts)
usa un punto de restauración para conservar la evidencia de pago ante
fallos esperados de inventario. La reversión de cada migración se probó
vacía y se bloqueó cuando ya tenía evidencia.

## Repetición y límites

Ejecutar en `nodia-server` con Docker disponible.

```sh
npm run test:business-ecommerce-fintoc:integration
node test/business-ecommerce-attempts.integration.mjs
node test/business-ecommerce-inventory.integration.mjs
npm run test -- src/ecommerce --maxWorkers=3
```

Pasaron la compilación, el tipado estricto de Ecommerce y las integraciones
de Fintoc, intentos e inventario. Pasaron 195 pruebas de Ecommerce y
31 de perfiles, simuladores, renderizado y Pages en conjunto. Oxlint
sin errores y con dos advertencias previas de pruebas de CV e IA.
La suite completa de Server terminó con 7202 pruebas aprobadas y una
omitida. El control de conocimiento aprobó 58 pruebas y verificó 2605
enlaces. Las fichas permanecen en borrador. Los servidores de prueba
y las bases descartables se cerraron al terminar.

No se entregaron enlaces de pago ni se enviaron avisos o documentos
fiscales. Los efectos de aviso, revisión fiscal y revisión de reembolso
quedaron registrados en la base temporal. Quedan para EC-F1-14 a 17 las
operaciones comerciales correspondientes. El siguiente paso es
[EC-F1-13](../features/nodia-ecommerce/implementation/client-and-storefront.md#ec-f1-13--carrito-pago-y-seguimiento)
con el recorrido sintético de carrito, pago y seguimiento.
Configuración y calificación externa al final. Compras deshabilitadas,
sin despliegues ni cambios de DNS y con el corte estable en pausa.

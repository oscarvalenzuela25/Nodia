# EC-F1-12B · Tarjeta y transferencia en el laboratorio local de Fintoc

**2026-12-12 · Nodia Ecommerce · Rama `codex/nodia-ecommerce-f0-implementation`**

[Alcance](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-12b--tarjeta-y-transferencia-simuladas) ·
[Sesiones EC-F1-12A](ecommerce-f1-12a-fintoc-local-20261212.md) ·
[Casos de QA](../QA/nodiaEcommerce.md#intentos-de-pago-fintoc--ec-f1-12b)

El [ensayo integrado](../../nodia-server/test/business-ecommerce-fintoc.integration.mjs)
ejecutó Nest compilado y PostgreSQL 16 descartable. Repitió los tres
pedidos de A y agregó diez de B con las rutas invitadas del piloto.
Se usó un [simulador HTTP](../../ops/lab/ecommerce/fintoc.fixture.mjs)
en `127.0.0.1` con dos cuentas efímeras. Cada una tuvo su propia clave
inventada en memoria. El ensayo no usó la API ni el sandbox de Fintoc.

## Resultados de los diez pedidos nuevos

| Escenario | Naranjo · tarjeta | Bruma · transferencia |
| --- | --- | --- |
| Aprobación | Sesión terminada con `requires_action`. Siguió pendiente hasta `succeeded`. Dos lecturas coincidentes. | Mismo resultado, incluida la espera de autorización. |
| Rechazo | `pending` y luego `rejected` con `card_declined`. | `pending` y luego `rejected` con `insufficient_funds`. |
| Fallo del intento | `failed` con `authentication_failed`. | `failed` con `widget_closed`. Abandono explícito. |
| Salida antes del pago | Sesión creada, sin intento. Tras simular el vencimiento siguió sin intento. | Mismo resultado. |
| Salida durante el pago | El intento siguió en curso hasta la expiración simulada. | Mismo resultado. |

Las combinaciones son escenarios sintéticos. Queda pendiente acreditar
los estados, motivos y medios que entrega cada comercio en el sandbox.
La salida del navegador se simuló como ausencia de señal. No se abrió
una página de pago ni se ingresaron datos bancarios.

- **ECO-FIN-07 y 08.** El [adaptador de Server](../../nodia-server/src/ecommerce/checkout/fintoc/fintoc-sessions.ts)
  verificó la sesión, consultó el intento identificado por ella y volvió
  a leer la sesión. Las tres consultas usaron GET. El
  [contrato](../../nodia-server/src/ecommerce/checkout/fintoc/session-contract.ts)
  cotejó identidad, modo de prueba, moneda, monto y medio. Se conservó el
  estado de origen del pago separado del estado del checkout.
- **ECO-FIN-09.** El abandono por sí solo no cambió el resultado. Con
  `widget_closed` explícito se distinguió del rechazo. Siete sesiones
  expiradas en total, tres de A y cuatro de B.
- **ECO-FIN-10.** Las [pruebas unitarias](../../nodia-server/src/ecommerce/checkout/fintoc/fintoc-sessions.spec.ts)
  descartaron sustituciones del vínculo previo, respuestas incompatibles,
  cambios durante la última lectura, transferencia sin resolución,
  fallo de transporte y 429. Sin repetición automática.
- **ECO-FIN-11.** Otra cuenta obtuvo 404 al consultar el intento.
  La proyección excluyó correo, cuenta bancaria, token y referencia de
  la transacción. En cada pedido se comprobó `pending_payment`, reserva
  `held`, intento sintético en cola, tarea lista sin despacho y ausencia
  de lanzamiento y token sellado. Las existencias y el número de
  movimientos permanecieron iguales. Ambos bootstrap conservaron
  `acceptsNewOrders=false`.

## Contrato y límites

La [sesión](https://docs.fintoc.com/api/payments-api/checkout-sessions/checkout-sessions-get)
aporta el vínculo con el [intento de pago](https://docs.fintoc.com/api/payments-api/payment-intents/payment-intents-get).
El [flujo de aceptación](https://docs.fintoc.com/guides/payments/accept-a-payment)
distingue fin del checkout y autorización. Entre los
[motivos de error](https://docs.fintoc.com/api/payments-api/payment-intents/payment-intent-error-reason),
`unresolved_final_status` se trata como incierto incluso si figura
`failed`. El cotejo de las tres lecturas es una decisión local.
La concurrencia posterior exige conciliación y control transaccional.

Sigue EC-F1-12C con firma y procesamiento de señales simuladas,
deduplicación, plazos y recuperación. La aplicación de resultados al
pedido y la reserva queda en EC-F1-12E. Configuración y calificación
externa al final del desarrollo. Compras deshabilitadas y corte estable
en pausa. Sin cambios en Pages, DNS o cuentas.

## Repetición

Con Node 24 y Docker ejecutar en `nodia-server` los comandos
`npm run test:business-ecommerce-fintoc:integration`,
`node test/business-ecommerce-attempts.integration.mjs` y
`npm run test -- src/ecommerce --maxWorkers=3`.
La integración ejecuta primero los tres casos del simulador y compila
Server. Pasaron la regresión de EC-F1-11, las 181 pruebas de Ecommerce
y las 28 de perfiles, laboratorio, renderizado y Pages en conjunto.

La suite completa de Server pasó con 7188 pruebas aprobadas y una
omitida. Pasaron también el tipado estricto de Ecommerce y el análisis
de Oxlint, con dos advertencias previas en pruebas de CV e IA.
El control de conocimiento validó 58 pruebas y 2597 enlaces. Las fichas
siguen en borrador, sin publicar herramientas. Se cerraron los listeners
y se retiraron los contenedores de prueba.

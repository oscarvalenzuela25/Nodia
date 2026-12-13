# EC-F0-05 — Calificación del primer carril de pago

Ronda del 2026-12-12 en America/Santiago. Rama
`codex/nodia-ecommerce-f0-implementation` sobre `4b7c4d7ca` y sus
cambios locales de Ecommerce. Webpay Plus usó el ambiente de
integración oficial con su código de comercio estándar y datos de
prueba publicados por Transbank. Mercado Pago quedó en evaluación
documental. Las carreras de transporte y stock se probaron con un
proveedor HTTP de laboratorio y PostgreSQL 16.15.
[Protocolo EC-F0-05](../features/nodia-ecommerce/implementation/feasibility.md#ec-f0-05--calificar-carriles-de-pago).

## Webpay Plus estándar · Integración oficial

Se ejercitó **Chile, CLP, REST v1.2 y el código de comercio estándar de
integración**. El alta y consulta fueron directas por HTTPS. El
checkout alojado se abrió con Edge en un perfil desechable de Playwright. El retorno usó un
origen de loopback de laboratorio. El monto de prueba fue CLP 15.900
y las compras aprobadas devolvieron `payment_type_code=VN`.
Se cotejaron la orden de compra, sesión e importe en la respuesta
autenticada del proveedor. La consulta carece de campo de moneda.
[Alta y formulario](https://proyecto-ejemplo-node.transbankdevelopers.cl/webpay-plus) ·
[Referencia de operaciones](https://proyecto-ejemplo-node.transbankdevelopers.cl/api-reference/webpay-plus) ·
[Credenciales y referencia REST de Transbank](https://github.com/TransbankDevelopers/transbank-developers-docs/blob/master/referencia/webpay/README.md).

| Caso | Resultado de integración |
| --- | --- |
| Crear y abrir el checkout | `POST /transactions` devolvió `200` con URL alojada y token. El formulario canónico `POST` con `token_ws` abrió el checkout oficial. El laboratorio también observó apertura por GET. |
| Repetir alta | Los mismos `buy_order`, `session_id`, importe y URL de retorno devolvieron `200` con **dos tokens distintos**. El token original seguía consultable en `INITIALIZED`. |
| Aprobar y repetir confirmación | El retorno normal llegó por GET con sólo `token_ws`. `PUT commit` devolvió `200 AUTHORIZED`, código `0` y autorización. El `GET status` autenticado y la confirmación repetida del mismo token devolvieron el mismo resultado. |
| Rechazar | La opción de rechazo del autenticador de integración volvió con `token_ws`. `commit` y `status` devolvieron `200 FAILED`, código `-1`. La respuesta incluía un código de autorización. |
| Anular desde el formulario | Volvió por GET con `TBK_TOKEN`, `TBK_ORDEN_COMPRA` y `TBK_ID_SESION`, coincidentes. `status` inmediato devolvió `200 INITIALIZED`. |
| Retorno perdido | Tras completar el checkout de prueba, la primera consulta sin `commit` devolvió `INITIALIZED`. El `PUT` al token original recuperó `AUTHORIZED` con código `0` y `GET status` confirmó ese resultado. Se descartó el retorno en el receptor de prueba. Se conocían el token y la aprobación del comprador en este ensayo. |
| Vencimiento del formulario | Con la pantalla abierta desde unos 1,2 s después del alta, a los 597, 629 y 680 s `status` seguía `200 INITIALIZED` y faltaba retorno de expiración. Tras 630 s se pudo abrir la tarjeta. El formulario mostró una indicación de probar otro medio y deshabilitó Pagar. Quedaron sin acreditar el cierre remoto terminal y el cobro tardío en este sandbox. |
| Reversa total | `POST /transactions/{token}/refunds` por CLP 15.900 devolvió `200` con `type=REVERSED` como único campo. La consulta pasó a `REVERSED`. |
| Anulación parcial | CLP 3.900 devolvieron `200 NULLIFIED`, código `0`, monto anulado 3.900 y saldo 12.000. El estado pasó a `PARTIALLY_NULLIFIED`. La consulta mantuvo el `amount` original de 15.900 y el saldo de 12.000. La llamada de anulación parcial tardó 4,809 s en esta sesión. |

La documentación vigente del ejemplo habla de 10 minutos de inactividad
en integración. La referencia de estado describe una consulta por token
durante hasta siete días desde la creación. El caso de alta con token
perdido conserva incertidumbre. La referencia probada usa el token
para consultar y los dos `POST` iguales devolvieron tokens distintos.
[Timeout de integración](https://proyecto-ejemplo-net.transbankdevelopers.cl/webpay-plus/commit) ·
[Consulta de estado](https://proyecto-ejemplo-node.transbankdevelopers.cl/api-reference/webpay-plus).

## Transporte e inventario en laboratorio

Se ejecutó un proveedor simulado HTTP en loopback y Node 24.20.0
con el [candidato de reserva EC-F0-04](ecommerce-f0-04-shared-inventory-20261212.md).
PostgreSQL conservó intención, reserva, orden, despacho, efecto y
recibo de cobro con datos de dos comercios y una unidad por SKU. Cada
intento de prueba fijó CLP 1.990. Las pérdidas de respuesta se
inyectaron antes o después de aplicar el efecto. Los reinicios
reabrieron una conexión a la misma DB. Esta ronda ejercitó un
esquema reducido y plazos abreviados.

22 escenarios pasaron.

| Grupo | Resultado |
| --- | --- |
| Confirmación y ámbito | Dos señales concurrentes obtuvieron un solo `commit`. Una respuesta anterior `INITIALIZED` conservó el cobro verificado. Un intento ajeno o token diferente se rechazó. Hubo un solo descuento. |
| Rechazo, abandono y vigencia | El rechazo definitivo liberó la reserva. El abandono o retorno perdido conservaron observación. Vencer una reserva habilitó otra intención sólo en el caso local cuyo envío se probó ausente. |
| Pérdida de alta | Antes del efecto, después del efecto y entre la respuesta y el guardado local. Quedó `creation_unknown` con un solo `POST` y sin token local. Venció el hold y siguió el bloqueo de otro enlace. |
| Pérdida de confirmación y rollback | Perder la respuesta de `commit` o revertir el commit local permitió recuperar por `GET`. La repetición conservó un cobro y un descuento, con una escritura al PSP. El `429` retrasó la consulta según `Retry-After`. |
| Cobro tardío | Con saldo se venció la reserva inicial y se convirtió una nueva. Con POS consumiendo la unidad, se conservó el cobro, `PAID_WITHOUT_STOCK` y cero descuentos web. El despacho quedó bloqueado. |
| Identidad y conflicto | Diferencias de importe, orden, sesión, moneda, comercio o ambiente bloquearon el efecto. Una aprobación posterior al rechazo conservó evidencia financiera, abrió incidente y bloqueó el envío sustituto. |
| Reembolso | Parcial de CLP 400 y total del saldo restante de CLP 1.590. La repetición recuperó el efecto local. La respuesta perdida tras aplicar un parcial dejó `uncertain` y bloqueó otra escritura. El stock conservó el consumo original. |

Los fallos simples del banco tardaron entre decenas de milisegundos y
aproximadamente medio segundo al incluir el vencimiento. El caso
de `429` incluyó un segundo de espera. Estas ventanas abreviadas
ejercitan transiciones. El presupuesto real se calibra por operación
en la modalidad elegida.

## Mercado Pago Chile · Comparación documental

| Modalidad | Alta, señal y recuperación que deben verificarse |
| --- | --- |
| Checkout Pro Preferencias | `POST /checkout/preferences` y `init_point`. Referencia estable y vigencia configurada. Retorno y notificación de pago como pistas. Consultar `GET /v1/payments/{id}` o buscar la referencia antes de decidir. Alta sin clave de idempotencia documentada. El webhook de pagos de prueba se ensaya con el simulador de aplicación indicado en la guía. |
| Checkout Pro Orders | `POST /v1/orders` con `X-Idempotency-Key`, modo `manual`, `type=online` y `checkout_url`. Usa tópico de órdenes y `GET /v1/orders/{id}` o búsqueda por referencia. Las guías de credenciales, parámetros de captura y respuesta de reembolso requieren contraste en la aplicación exacta. |

El checkout carecía de una conexión de sandbox de Mercado Pago
autorizada para este proyecto. La tabla describe los contratos
publicados. Quedan por probar cuenta CLP, medios, retornos, firma,
caducidad, cancelaciones, reembolsos y recuperación por modalidad.
[Comparación y referencias por modalidad](../features/nodia-ecommerce/integrations-and-chile.md#calificación-ec-f0-05).

## Entrega y limpieza

La propuesta es implementar **Webpay Plus estándar, Chile, CLP y REST
v1.2** primero en EC-F1-12. El pedido sólo cambia con evidencia
autenticada y correlacionada. Mantener compra, devolución y
liquidación como hechos distintos.
[ADR-134 propuesto](../architecture/decisions/ADR-134-ecommerce-first-payment-lane.md).

Pasaron cinco regresiones del renderer y Pages de referencia.
La simulación local se puede repetir en este worktree con
`.tmp/ec-f0-05/simulator/run.ps1`. Arranca PostgreSQL loopback con
marcador de ensayo, importa el esquema del candidato F0-04 y cierra
el banco. Las salidas locales registran sólo estados, tiempos y
conteos. Se cerraron los 22 proveedores simulados, PostgreSQL, las
sesiones de navegador y los receptores de loopback. Se comprobaron los
puertos del laboratorio libres y se conservaron los recibos saneados.

Antes de servir compras, acreditar afiliación y credenciales del
comercio, medios y límites, política de reversa y reembolso, abonos,
liquidación, comisiones y contracargos con la cuenta exacta. El portal
de Transbank documenta liquidación de abonos con detalle de ventas,
anulaciones y cobros. Mercado Pago documenta reportes de cobros y
poscobros con contracargos. La evidencia de liquidación corresponde
al comercio autorizado.
[Liquidación Transbank](https://publico.transbank.cl/portal-de-clientes/modulos-y-reportes/liquidacion-de-abonos) ·
[Detalle y exportación](https://ayuda.transbank.cl/documents/433363/433654/manual-portal-de-clientes.pdf#page=38) ·
[Reportes de Mercado Pago](https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/additional-content/reports/activities-reports/introduction?scope=prod).

Las compras siguen deshabilitadas y el corte estable queda en pausa.
[QA](../QA/nodiaEcommerce.md#pasarela-de-pago--ec-f0-05) ·
[Siguiente etapa, operación EC-F0-06](../features/nodia-ecommerce/implementation/feasibility.md#ec-f0-06--preparar-perfil-y-operación-del-comercio).

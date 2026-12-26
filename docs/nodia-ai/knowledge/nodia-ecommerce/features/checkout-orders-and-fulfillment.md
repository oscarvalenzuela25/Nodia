---
{
  "schema_version": 1,
  "document_id": "nodia-ecommerce.checkout-orders-and-fulfillment",
  "product_id": "nodia-ecommerce",
  "kind": "feature",
  "revision": 21,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "EC-F1-10 verificó configuración, carrito y cotización en laboratorio. EC-F1-09 integró las reservas con POS, Productos y OCR en laboratorio y EC-F0-05 verificó Webpay Plus en integración. EC-F1-11 verificó el pedido invitado, la reserva y el lanzamiento sintético en laboratorio. Cobro y despacho siguen pendientes. EC-F1-12A implementó sesiones Fintoc en laboratorio local. Sin cuentas configuradas ni pagos. EC-F1-12B verificó tarjeta y transferencia simuladas sin efectos comerciales. EC-F1-12C verificó señales firmadas y recuperación local de observaciones sin liquidar pedidos. EC-F1-12D y E verificaron reembolsos y confirmación de pedidos en laboratorio. Sin cuentas configuradas, cobros ni despachos reales. EC-F1-13 integra compra invitada y consulta privada sólo en laboratorio. Compras comerciales deshabilitadas. EC-F1-14 añade API administrativa, permisos y seguimiento de entrega en laboratorio. EC-F1-15 incorpora posventa en laboratorio con Fintoc simulado y compras reales deshabilitadas. EC-F1-16 incorpora conciliación y reportes por API en laboratorio con extractos sintéticos. EC-F1-17 registra obligaciones fiscales y avisos por pedido en laboratorio. Sin correo ni emisión reales. EC-F1-18 integra el panel de pedidos, finanzas y privacidad de ensayo en Market."
  },
  "integration_status": "unregistered",
  "maintainer": "PENDIENTE de designación por el proyecto Nodia",
  "sources": [
    {
      "path": "docs/features/nodia-ecommerce/implementation/shared-runtime.md",
      "kind": "specification"
    },
    {
      "path": "nodia-client/src/modules/business/pages/BusinessDetail/components/EcommerceTab/Delivery/DeliveryView.tsx",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-18-market-operations-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-client/src/modules/business/pages/BusinessDetail/components/EcommerceTab/Operations/OrderWorkspace.tsx",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-17-communications-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/communication.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/notifications/notification-worker.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/fiscal/fiscal.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/cart-pilot.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-16-settlements-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/settlement.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/settlements/apply-statement.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/settlements/financial-report.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/settlements/reconcile-case.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-15-aftercare-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/aftercare.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/aftercare/refund-admission.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/aftercare/refund-worker.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/aftercare/returns.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/order-command.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/order-read.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-client/src/modules/business/pages/BusinessDetail/components/EcommerceTab/StorePermissionsView.tsx",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-13-storefront-purchase-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/guest-order.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/fintoc/refunds.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/fintoc/fintoc-settlement.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/fintoc/settle-inventory.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/fintoc/fintoc-inbox.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/fintoc/fintoc-reconciliation.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-12b-fintoc-payments-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/fintoc/session-contract.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-12a-fintoc-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/fintoc/fintoc-sessions.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-11-guest-attempts-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/create-attempt.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/attempt-access.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-10-cart-quotes-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/guest-cart.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-09-shared-inventory-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/platform-catalog-inventory.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/f0-commerce-handoff.md",
      "kind": "specification"
    },
    {
      "path": "docs/evidence/ecommerce-f0-07-commerce-handoff-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/commerce-pilot-profile.md",
      "kind": "specification"
    },
    {
      "path": "docs/evidence/ecommerce-f0-06-commerce-profile-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "docs/evidence/ecommerce-f0-05-payment-qualification-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "docs/architecture/decisions/ADR-134-ecommerce-first-payment-lane.md",
      "kind": "specification"
    },
    {
      "path": "docs/evidence/ecommerce-f0-04-shared-inventory-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/f1-scope.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md",
      "kind": "specification"
    },
    {
      "path": "docs/mvp/118-nodia-ecommerce-research-plan.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/integrations-and-chile.md",
      "kind": "specification"
    },
    {
      "path": "docs/architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md",
      "kind": "specification"
    }
  ],
  "verification": {
    "checked_on": "2026-12-12",
    "evidence_paths": [
      "docs/evidence/ecommerce-f1-18-market-operations-local-20261212.md",
      "docs/evidence/ecommerce-f1-17-communications-local-20261212.md",
      "docs/evidence/ecommerce-f1-16-settlements-local-20261212.md",
      "docs/evidence/ecommerce-f1-15-aftercare-local-20261212.md",
      "docs/evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md",
      "docs/evidence/ecommerce-f1-13-storefront-purchase-local-20261212.md",
      "docs/evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md",
      "docs/evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md",
      "docs/evidence/ecommerce-f1-12b-fintoc-payments-local-20261212.md",
      "docs/evidence/ecommerce-f1-12a-fintoc-local-20261212.md",
      "docs/evidence/ecommerce-f1-11-guest-attempts-20261212.md",
      "docs/evidence/ecommerce-f1-10-cart-quotes-20261212.md",
      "docs/evidence/ecommerce-f1-09-shared-inventory-20261212.md",
      "docs/evidence/ecommerce-f0-07-commerce-handoff-20261212.md",
      "docs/evidence/ecommerce-f0-06-commerce-profile-20261212.md",
      "docs/evidence/ecommerce-f0-04-shared-inventory-20261212.md",
      "docs/evidence/ecommerce-f0-05-payment-qualification-20261212.md"
    ],
    "notes": "Inventario compartido en Nest y PostgreSQL, prueba oficial de Webpay Plus y dos perfiles operativos sintéticos. La integración funcional y la autorización por comercio siguen pendientes. El intento de EC-F1-11 se preparó sin pasarela externa y las compras siguen deshabilitadas. El adaptador de Fintoc sólo se probó contra HTTP local. Diez escenarios con dos tiendas y PostgreSQL, sin llamadas al proveedor. Las pruebas de webhooks usaron un receptor aislado y PostgreSQL descartable. En el simulador de dos comercios se conciliaron devoluciones y se verificó la conversión de stock con pago tardío. En dos vitrinas locales se probaron cotización, pago simulado, recuperación y aislamiento del pedido. Probados despacho, retiro manual, aislamiento, cancelación y captura tardía en PostgreSQL. Verificados reintegros, devolución por lotes, reembolsos parciales y totales, concurrencia, recuperación y seguimiento privado. Verificados control de Bruma por 32.570 CLP, recuperación, diferencias, aislamiento y exportación acotada. Verificados contrato descargable, siete avisos de servicio y dos modelos fiscales con ajustes en laboratorio. EC-F1-18 incorpora pruebas de navegador y contratos HTTP de operaciones por tienda en laboratorio."
  },
  "approval": null
}
---

# Compra, pedidos y cumplimiento — contexto funcional para NodiaAI

El contrato técnico propone rutas de invitado, transiciones auditables, observación del cobro y restitución por decisión de devolución.
[Especificación técnica](../../../../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md).

## Qué resuelve y qué significa

Propuesta del ciclo de compra web, desde la selección del cliente y la reserva
hasta el cobro, despacho, retiro y devolución. El estado del pedido, la
observación del dinero y la preparación son conceptos distintos. El modelo
conserva la referencia del comercio, el PSP y el intento de pago.
F1.1 y el primer corte de F2 entregan la experiencia de catálogo.
Checkout, medios de pago y despacho se definen en conjunto al
preparar la operación de compra.
[Orden de producto](../../../../features/nodia-ecommerce/implementation/f1-scope.md#secuencia-confirmada) ·
[Producto](../README.md) · [Plan118 §4](../../../../mvp/118-nodia-ecommerce-research-plan.md#4-compra-cobro-y-recuperación).

## Solicitudes en lenguaje natural

| Solicitud ilustrativa | Intención | Datos faltantes o ambigüedad | Aclaración esperada |
| --- | --- | --- | --- |
| «¿Ya se pagó el pedido?» | Consultar el estado del cobro. | Tienda, pedido y actor. | Distinguir pendiente de verificación, autorizado, cobrado y liquidado según el contrato. |
| «¿Cuánto vendí online la última semana?» | Resumir importes de un canal. | Tienda, fechas, moneda y medida. | Aclarar pagado, facturado, neto de reembolsos o liquidado. |
| «Anula el pedido y devuelve el dinero» | Cambiar una venta e iniciar efecto externo. | Autoridad y política del comercio. | Dirigir al flujo nativo autorizado previsto y respetar el alcance de NodiaAI para ventas. |

## Operaciones y contratos

| Operación semántica | Clase y efecto | Herramienta y estado | Fuente y resultado previsto |
| --- | --- | --- | --- |
| Configurar retiro y zonas de despacho | Edición nativa de la tienda en Market → Ecommerce → Entrega. Guardar un borrador y aplicarlo con una acción explícita. | Sin registrar | [Contrato de entrega](../../../../features/nodia-ecommerce/implementation/shared-runtime.md#configurar-entrega-fiscalización-y-conectores-para-f1-10-a-f1-17). Cada zona tiene una ventana de entrega al cliente y puede tener un horario interno de traspaso al transportista. |
| Consultar carrito y cotizar | Sesión de invitado y resumen privado en laboratorio. | Sin registrar | [EC-F1-10](../../../../evidence/ecommerce-f1-10-cart-quotes-20261212.md). Sin reserva, pago ni compra abierta. |
| Consultar estado | Lectura privada | Sin registrar | Estado de un intento para la sesión original o un acceso de consulta de ese pedido en laboratorio. |
| Confirmar compra | Acción nativa del comprador en laboratorio | Sin registrar | Pedido y reserva con recibo recuperable. La verificación del PSP sigue pendiente. |
| Preparar, enviar o tramitar devolución | Operación administrativa auditada | Sin registrar | PENDIENTE de reglas y estados de pedido. |
| Conciliar | Operación autorizada de soporte y consulta de importes | Sin registrar | PENDIENTE de adaptador, fecha, moneda y fuente. |

## Datos mínimos y resolución de dudas

Para una consulta, tienda y referencia del pedido y autoridad del actor.
Para efectuar compra o devolución en el flujo nativo, líneas, totales
comprobados, operación y los datos mínimos del medio y entrega. Resolver fecha,
moneda, importe, línea y motivo cuando corresponde. Los estados y totales los
confirma Server según evidencia.

## Reglas, acceso y restricciones

El comprador recibe su pedido mediante sesión o canal de acceso verificado.
La administración y la conciliación requieren pertenencia y permisos
específicos. El pago se comprueba con el proveedor. Los pedidos y sus efectos
preservan referencia, moneda y estado. [Regla vigente NodiaAI de ventas y
reportes](../../../../mvp/94-business-point-of-sale-and-product-refactor.md#26-nodiaai-ventas-y-reportes-de-solo-lectura--r17-2026-10-30).

## Filtros e informes

Fecha, tienda, canal, pago, preparación y devolución son dimensiones candidatas.
PENDIENTE de comparabilidad con POS, filtros ejecutados, zona horaria, moneda,
grano, paginación y fórmula por medida. Considerar importes de pedido,
transacción, reembolso y liquidación en sus granos propios.

## Vista previa, confirmación y recuperación

Mostrar cotización final por línea, impuestos, envío y total antes de
confirmar. Un importe cambiado requiere nueva aceptación. La repetición y
observación recuperan la intención registrada, y un efecto remoto incierto se
concilia con el mismo intento. PENDIENTE de contrato y pruebas por pasarela.
El [checkout alojado candidato del Market piloto](../../../../features/nodia-ecommerce/implementation/verification-and-rollout.md#piloto-de-market-con-checkout-de-prueba)
sólo admite la tienda y la conexión configuradas en el laboratorio. El
comprador abre Fintoc una vez desde la sesión original. El regreso muestra
su estado privado y la confirmación depende de la consulta a Fintoc.
La prueba con la cuenta sandbox autorizada confirmó un pedido y un único
débito por transferencia de prueba. En Posventa se verificó la devolución
cerrada, el reintegro de una unidad y el reembolso total confirmado por
Fintoc en modo test para ese mismo pedido. El piloto quedó cerrado tras
el ensayo.

El [ajuste de interacción del selector Disposición](../../../../features/nodia-ecommerce/implementation/verification-and-rollout.md#primer-clic-de-disposición-en-registrar-recepción)
no afecta el contexto de NodiaAI. Cambia qué elemento recibe el clic
cuando se superpone un aviso, sin modificar las decisiones de
recepción, los permisos ni sus efectos.

La [confirmación de reembolso y el aviso de SKU suspendido](../../../../features/nodia-ecommerce/implementation/verification-and-rollout.md#primer-clic-de-reembolso-y-mensaje-de-sku-suspendido)
tienen impacto exclusivo en la presentación de Posventa. La información
del aviso procede del estado de inventario que ya valida Server.

[Fintoc](../../../../evidence/ecommerce-f1-12a-fintoc-local-20261212.md) se ensaya primero en local.
El adaptador puede preparar, consultar y expirar sesiones de ensayo.
En el [laboratorio de tarjeta y transferencia](../../../../evidence/ecommerce-f1-12b-fintoc-payments-local-20261212.md),
el adaptador vuelve a consultar el pago vinculado. Cerrar la ventana
no acredita rechazo. Una sesión finalizada puede contener un pago pendiente.
La lectura aislada de B mantiene el pedido pendiente y la reserva vigente.
En [EC-F1-12C](../../../../evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md), cada aviso firmado inicia una comprobación
si el recurso está vinculado y quedan plazo y presupuesto. Las entregas
repetidas se deduplican. Un resultado contradictorio exige revisión.
En [EC-F1-12D y E](../../../../evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md) se probaron reembolsos con saldos y costos
simulados. Una devolución pendiente o incierta ocupa parte del importe
reembolsable. Al verificar el pago, el consumidor de ensayo confirma
el pedido junto con la conversión de la reserva y el cierre del carrito.
Si el pago llega tarde se intenta reservar de nuevo. Un pago sin stock
se conserva para revisión y se bloquea el despacho. La devolución de
dinero y la reposición física se tratan por separado.
La configuración del comercio, las pruebas externas y el cobro siguen pendientes.
Webpay Plus estándar fue la alternativa inicial. Su sandbox
verificó aprobación, rechazo, recuperación y devoluciones. El
comprador sólo verá cobrado cuando el proveedor y la operación de
inventario acrediten el estado correspondiente.
[Ensayo de pasarela](../../../../evidence/ecommerce-f0-05-payment-qualification-20261212.md) ·
[Carriles de integración](../../../../features/nodia-ecommerce/integrations-and-chile.md).

## Integración y evidencia

[EC-F1-18](../../../../evidence/ecommerce-f1-18-market-operations-local-20261212.md) integra Pedidos, Conciliación, Informes y Privacidad en
Market. Server acredita estados, permisos y revisión. Soporte puede
revisar entregas, posventa, avisos y documentos según su permiso. El
operador confirma el reembolso con una cotización y recupera una
intención incierta por su clave. Finanzas consulta diferencias y exporta
datos autorizados. Privacidad registra expedientes sintéticos. Los
artefactos y la ejecución sobre datos se califican en EC-F1-22. NodiaAI
no ejecuta estas operaciones.

[EC-F1-17](../../../../evidence/ecommerce-f1-17-communications-local-20261212.md) verificó avisos de servicio y registro fiscal en
laboratorio. Antes de aceptar se pueden consultar y guardar las condiciones.
La confirmación incluye la copia aceptada y un enlace de un solo uso
válido por diez minutos. El aviso **Listo para retirar** muestra las
instrucciones y la ventana del retiro guardadas en la copia del pedido
cuando esta se puede verificar. Si se desconoce el resultado del envío, se
consulta su referencia. Un rebote bloquea envíos posteriores al mismo
contacto en la tienda. Market separa lectura, reenvío y registro por
permiso. Se probaron boleta con nota de crédito y voucher con reversa
según la tienda. No hay emisión automática ni correo real. NodiaAI no
gestiona avisos ni documentos fiscales.

[EC-F1-16](../../../../evidence/ecommerce-f1-16-settlements-local-20261212.md) verificó liquidaciones y reportes de ventas web
en laboratorio. Market separa los permisos de consulta, importación,
resolución y exportación. El resumen distingue la fecha del pedido, la
del movimiento y la del extracto. Los campos desconocidos se conservan
como nulos. Un abono por sí solo no confirma un pedido y resolver una
diferencia tampoco ejecuta un pago o reembolso. Los datos del POS se
mantienen separados. La prueba usó un CSV sintético sin conexión externa.
El panel de operación queda pendiente. NodiaAI no ejecuta estas acciones.

El ajuste del puntero en Conciliación conserva la interpretación
de las diferencias, los permisos y las operaciones del panel.
Sin impacto en el contexto operativo de NodiaAI.
[Verificación del primer clic](../../../../features/nodia-ecommerce/implementation/verification-and-rollout.md#primer-clic-en-los-detalles-de-conciliación).

[EC-F1-15](../../../../evidence/ecommerce-f1-15-aftercare-local-20261212.md) verificó en laboratorio que recepción, reintegro y
reembolso son decisiones independientes. El operador autorizado puede
recibir por lotes y dejar unidades en inspección. Reintegrar requiere
permiso adicional. El importe se calcula con el precio, descuento e
impuesto originales. Un reembolso pendiente o incierto ocupa saldo.
Sólo la confirmación comprobada modifica el pago en el pedido del
invitado. Market permite asignar permisos por tienda. Las acciones
administrativas se probaron por API con Fintoc simulado. El panel de
operaciones y la configuración externa quedan pendientes. NodiaAI
no autoriza ni ejecuta operaciones de posventa.

En Market, la cotización muestra las unidades que quedan disponibles para
reembolso y ofrece la tarifa de despacho mientras quede por reembolsar.
Las solicitudes pendientes y los reembolsos confirmados ocupan saldo.
Un reembolso fallido libera su asignación. El servidor vuelve a verificar
los límites al cotizar y al confirmar. El reintegro de inventario sigue la
disposición de la recepción.
[Contrato de posventa](../../../../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-15--devoluciones-reembolsos-y-reintegro-a-stock).

[EC-F1-14](../../../../evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md) verificó la API administrativa de pedidos, el despacho
y el retiro manual en laboratorio. Las capacidades de lectura, datos
privados, referencia de pago, entrega y cancelación se asignan por
tienda. La persona autorizada para consultar su pedido ve los eventos
de entrega sin constancias internas. Tras el traspaso corresponde una
devolución. Cancelar antes del traspaso con cobro previo o tardío exige
revisión. Los fondos y el stock debitado no se restituyen automáticamente.
El panel de pedidos y los avisos externos están pendientes. NodiaAI
no ejecuta estas operaciones.

[EC-F1-13](../../../../evidence/ecommerce-f1-13-storefront-purchase-local-20261212.md) verificó el recorrido de compra invitada en dos
vitrinas locales. El estado de pago procede de Server. El pedido se consulta
desde la sesión autorizada o tras canjear un enlace de un solo uso.
El canje de prueba no acredita envío de correo. Las compras comerciales
siguen deshabilitadas y Fintoc queda sin configurar.

[EC-F1-10](../../../../evidence/ecommerce-f1-10-cart-quotes-20261212.md) verificó los dos perfiles de
ensayo. Una persona con acceso de gestión en la tienda publica la
configuración de entrega y de impuestos. El carrito usa la oferta vigente
y conserva referencias retiradas para que el comprador pueda eliminarlas.
El resumen de ensayo dura hasta cinco minutos y conserva la promesa,
los importes y las revisiones aplicadas. Si cambia una tarifa o la
opción deja de ser válida, hay que elegir de nuevo. Cotizar no mueve
inventario ni crea un pedido. Las direcciones de envío son privadas.

[EC-F1-11](../../../../evidence/ecommerce-f1-11-guest-attempts-20261212.md) verificó la confirmación en laboratorio.
El comprador revisa una cotización nueva ante cambios de importes o políticas.
El pedido se crea junto con la reserva. Si se pierde la respuesta, la misma
intención devuelve las referencias originales. Sólo la sesión de origen
puede abrir el pago una vez. El enlace temporal del pedido permite consultar
el estado. Si el pago sigue incierto después del vencimiento, puede
liberarse inventario mientras el carrito continúa bloqueado.
El lanzamiento es sintético y las compras públicas siguen deshabilitadas.

EC-F0-06 prepara [dos perfiles de ensayo](../../../../features/nodia-ecommerce/implementation/commerce-pilot-profile.md).
Sus tarifas, horarios, clases fiscales y comisiones sólo sirven para
pruebas. Una tarifa de cero requiere fuente explícita. El pago, la
entrega del pedido, la documentación fiscal y el abono bancario
requieren evidencias independientes. El comercio real tiene pendientes
la configuración y la validación de esas operaciones.

[EC-F1-09](../../../../evidence/ecommerce-f1-09-shared-inventory-20261212.md) verificó reservas y
escritores nativos en laboratorio. Mientras una reserva está vigente,
POS, OCR y Productos deben respetar las unidades comprometidas. Al
convertirla se descuenta el saldo una vez. Al vencer vuelve a haber
disponibilidad si otro comprador aún no la ha usado. Para un pago
tardío se prueba otra reserva. Se usaron identificadores sintéticos,
sin órdenes comerciales ni checkout público.

- [ ] Contrastados estados, autoridad, DTOs y pruebas de última unidad y cobro tardío.
- [ ] Verificados reportes y compatibilidad con el grano de Negocios.
- [ ] Documentado alcance conversacional conforme a la política vigente si se solicita.

El [cierre comercial](../../../../features/nodia-ecommerce/implementation/f0-commerce-handoff.md)
propone observar el intento existente si se pierde la respuesta de
apertura. Liberar una reserva vencida no prueba que el pago haya fallado.
Un cobro sin asignación de stock exige atención y bloquea el despacho.
Cada decisión física de recepción parcial identifica su propio reintegro.
La conciliación con la pasarela y el reintegro físico requieren integración posterior.

## Evolución y compatibilidad

| Revisión | Cambio y fuente | Herramientas o contexto | Pendiente |
| --- | --- | --- | --- |
| 1 | Recorrido candidato en [Plan118](../../../../mvp/118-nodia-ecommerce-research-plan.md). | Contexto documental | Caso de uso nativo y evidencia por PSP, comercio y ambiente. |
| 2 | Estados, contratos y recuperación de compra detallados. | Contexto candidato | Calificar inventario y carril PSP con evidencia. |
| 3 | Modelo de checkout, cobro y despacho después de la vitrina F1.1/F2. | Discovery | Confirmar métodos, estados y operación en el bloque comercial. |
| 4 | Candidato de inventario y límite de las rutas vigentes comprobados. | Contexto candidato | Integrar escritores en EC-F1-09 y calificar pasarela en EC-F0-05. |
| 5 | Webpay Plus calificado en integración y candidato inicial para F1-12. | Contexto candidato | Implementar y verificar por comercio y entorno. |
| 6 | [Perfil sintético EC-F0-06](../../../../evidence/ecommerce-f0-06-commerce-profile-20261212.md) para cotizaciones, postventa y conciliación. | Contexto candidato | Validar vendedor, reglas, documentos y operación real. |
| 7 | [Cierre EC-F0-07](../../../../evidence/ecommerce-f0-07-commerce-handoff-20261212.md) con vigencias independientes y decisiones de reintegro. | Contexto candidato | Verificar escritores reales y recuperación de checkout en F1. |
| 8 | [Reserva y conversión](../../../../evidence/ecommerce-f1-09-shared-inventory-20261212.md) en laboratorio. | Contexto candidato | Carrito, cotización y pedidos. |
| 9 | [Carrito, entrega y cotización](../../../../evidence/ecommerce-f1-10-cart-quotes-20261212.md). | Contexto candidato | Confirmación y reserva ligada al pedido. |
| 10 | [Pedido invitado, reserva y apertura única](../../../../evidence/ecommerce-f1-11-guest-attempts-20261212.md). | Contexto candidato | Señales y conciliación de la pasarela. |
| 11 | [Fintoc en local](../../../../evidence/ecommerce-f1-12a-fintoc-local-20261212.md). | Contexto candidato | Simular pagos y calificar la conexión al final. |
| 12 | [Pagos simulados](../../../../evidence/ecommerce-f1-12b-fintoc-payments-local-20261212.md). | Contexto candidato | Webhooks locales pendientes. Configurar al final. |
| 13 | [Señales simuladas](../../../../evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md). | Contexto candidato | Reembolsos en laboratorio pendientes. |
| 14 | [Reembolsos y pedidos de ensayo](../../../../evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md). | Contexto candidato | Falta calificación externa por comercio. |
| 15 | [Compra invitada y recuperación en laboratorio](../../../../evidence/ecommerce-f1-13-storefront-purchase-local-20261212.md). | Contexto candidato | Continúa la operación de pedidos en EC-F1-14. |
| 16 | [Pedidos y entrega en laboratorio](../../../../evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md). | Contexto candidato | Posventa en EC-F1-15. |
| 17 | [Devoluciones y reembolsos en laboratorio](../../../../evidence/ecommerce-f1-15-aftercare-local-20261212.md). | Contexto candidato | Conciliación en EC-F1-16. |
| 18 | [Liquidaciones y reportes en laboratorio](../../../../evidence/ecommerce-f1-16-settlements-local-20261212.md). | Contexto candidato | Avisos y documentos fiscales en EC-F1-17. |
| 19 | [Contrato, avisos y registro fiscal en laboratorio](../../../../evidence/ecommerce-f1-17-communications-local-20261212.md). | Contexto candidato | Panel de operaciones en EC-F1-18. |
| 20 | [Panel operativo en laboratorio](../../../../evidence/ecommerce-f1-18-market-operations-local-20261212.md). | Contexto candidato | QA del candidato comercial en EC-F1-19. |

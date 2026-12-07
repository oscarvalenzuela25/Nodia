---
{
  "schema_version": 1,
  "document_id": "nodia-ecommerce.checkout-orders-and-fulfillment",
  "product_id": "nodia-ecommerce",
  "kind": "feature",
  "revision": 3,
  "document_status": "draft",
  "implementation": {
    "status": "planned",
    "notes": "El modelo de compra, cobro y despacho corresponde al bloque final tras la vitrina."
  },
  "integration_status": "unregistered",
  "maintainer": "PENDIENTE de designación por el proyecto Nodia",
  "sources": [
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
    "checked_on": null,
    "evidence_paths": [],
    "notes": "Investigación del 2026-12-04 y especificación candidata del 2026-12-05. Comprobación funcional pendiente."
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
| Consultar estado | Lectura privada | Sin registrar | PENDIENTE de DTO. Proyección por actor, tienda, pedido e intento. |
| Confirmar compra | Operación del comprador con efecto externo | Sin registrar | PENDIENTE de contrato nativo, idempotencia y verificación del PSP. |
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
[Carriles de integración](../../../../features/nodia-ecommerce/integrations-and-chile.md).

## Integración y evidencia

- [ ] Contrastados estados, autoridad, DTOs y pruebas de última unidad y cobro tardío.
- [ ] Verificados reportes y compatibilidad con el grano de Negocios.
- [ ] Documentado alcance conversacional conforme a la política vigente si se solicita.

## Evolución y compatibilidad

| Revisión | Cambio y fuente | Herramientas o contexto | Pendiente |
| --- | --- | --- | --- |
| 1 | Recorrido candidato en [Plan118](../../../../mvp/118-nodia-ecommerce-research-plan.md). | Contexto documental | Caso de uso nativo y evidencia por PSP, comercio y ambiente. |
| 2 | Estados, contratos y recuperación de compra detallados. | Contexto candidato | Calificar inventario y carril PSP con evidencia. |
| 3 | Modelo de checkout, cobro y despacho después de la vitrina F1.1/F2. | Discovery | Confirmar métodos, estados y operación en el bloque comercial. |

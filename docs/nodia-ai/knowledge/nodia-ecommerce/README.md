---
{
  "schema_version": 1,
  "document_id": "nodia-ecommerce",
  "product_id": "nodia-ecommerce",
  "kind": "product",
  "revision": 3,
  "document_status": "draft",
  "implementation": {
    "status": "planned",
    "notes": "Plan de tiendas para comercios, con storefront público y administración en Nodia Client."
  },
  "integration_status": "unregistered",
  "maintainer": "PENDIENTE de designación por el proyecto Nodia",
  "sources": [
    {
      "path": "docs/features/nodia-ecommerce/implementation/market-f0.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/README.md",
      "kind": "specification"
    },
    {
      "path": "docs/mvp/118-nodia-ecommerce-research-plan.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/nodia-reuse-audit.md",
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
    "notes": "Especificación candidata de Market del 2026-12-07. Comprobación funcional pendiente."
  },
  "approval": null
}
---

# Nodia Ecommerce — contexto de producto para NodiaAI

El índice de implementación fija orden, contratos, pruebas y estado de cada entrega.
[Especificación técnica](../../../features/nodia-ecommerce/implementation/README.md).

## Propósito y alcance

El usuario solicita una plataforma de venta reutilizable para varios clientes,
un storefront con el stack de Nodia Client y un módulo de Nodia Server. La
[planificación](../../../mvp/118-nodia-ecommerce-research-plan.md) propone un
piloto B2C físico con dos tiendas de prueba. Chile y CLP son hipótesis del
piloto. La [matriz Shopify](../../../features/nodia-ecommerce/shopify-capability-matrix.md)
conserva la cobertura objetivo por etapa.

## Conceptos y relaciones

| Concepto | Significado para el usuario | Relación y fuente |
| --- | --- | --- |
| Negocio | Comercio que mantiene su identidad, pertenencia y catálogo operativo. | [Frontera propuesta](../../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md). |
| Tienda | Canal web con dominio, marca, reglas y catálogo público propios. | Una tienda pertenece a un negocio. La ruta pública resuelve el dominio verificado. [Plan118 §3](../../../mvp/118-nodia-ecommerce-research-plan.md#3-arquitectura-candidata). |
| Publicación | Ficha con atributos visibles y venta condicionada a las reglas de esa tienda. | La marca editorial actual en Productos aporta una selección para revisión. [Publicación de Negocios](../businesses/features/product-detail-and-publication.md). |
| Pedido web | Compra con líneas, importes, pago y cumplimiento trazables. | [Plan118 §4](../../../mvp/118-nodia-ecommerce-research-plan.md#4-compra-cobro-y-recuperación). |
| Carrito, reserva y pago | Selección del comprador, asignación temporal de unidades y resultado comprobado del cobro. | Sus estados y vigencias se documentan en [compra y pedidos](features/checkout-orders-and-fulfillment.md). |

## Módulos y autoridad

En F0, la entrada administrativa prevista es Negocios → Market → Ecommerce
en `/business/:id?section=ecommerce`. La pestaña carga el panel y las
consultas al seleccionarla. Server resuelve sesión, autoridad de
`/business`, acción, negocio y tienda. El dueño y `super_admin` editan
un borrador interno con Inicio y Productos fijos, secciones opcionales
con switch y categorías planas. El storefront público se incorpora en F1
con catálogo publicado y sesión de comprador.
[F0 de Market](../../../features/nodia-ecommerce/implementation/market-f0.md) ·
[Política común de módulos](../../../mvp/89-module-access-and-user-data-scope.md) ·
[ADR-128 propuesto](../../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md).

## Índice de funcionalidades

| Función | Ficha | Implementación | Integración NodiaAI | Destino operativo |
| --- | --- | --- | --- | --- |
| Alta, dominios y operación por comercio | [Tiendas y operación](features/multi-store-operations.md) | Planificada | Sin registrar | Negocios → Market → Ecommerce |
| Tienda pública, catálogo y publicación | [Catálogo público](features/storefront-and-publication.md) | Planificada | Sin registrar | Tienda pública y administración en Market |
| Compra, pedido y cumplimiento | [Compra y pedidos](features/checkout-orders-and-fulfillment.md) | Planificada | Sin registrar | Tienda pública y operación en Market |
| Madurez, mercados e integraciones | [Evolución funcional](features/growth-and-extensibility.md) | Planificada | Sin registrar | PENDIENTE por función |

## Solicitudes que combinan funciones

Resolver primero el negocio, la tienda y el canal. Una consulta que combine
ventas en POS y pedidos web exige fuente, período, estado y regla de grano para
evitar doble conteo. El [alcance vigente de NodiaAI para ventas y reportes](../../../mvp/94-business-point-of-sale-and-product-refactor.md#26-nodiaai-ventas-y-reportes-de-solo-lectura--r17-2026-10-30)
rige las capacidades ya publicadas en Negocios. Informar el pendiente ante una
solicitud de Ecommerce y remitir a la ficha de la función que corresponda.

## Restricciones y pendientes

PENDIENTE de confirmar primer comercio, dominio y carril comercial y fiscal.
Las operaciones propuestas corresponden a los flujos nativos del producto. El
registro documental valida estos borradores y la publicación exige aprobación
y contratos ejecutados conforme a [AI-06](../../../mvp/52-nodia-ai-ai06-knowledge-publication-contract.md).

## Evolución y trazabilidad

| Revisión | Cambio | Fuente | Impacto |
| --- | --- | --- | --- |
| 1 | Plan de producto y vocabulario inicial. | [Plan118](../../../mvp/118-nodia-ecommerce-research-plan.md) | Fichas candidatas e índice de conocimiento. |
| 2 | Secuencia técnica y pruebas por ticket. | [Implementación](../../../features/nodia-ecommerce/implementation/README.md) | Contexto candidato. |
| 3 | Administración en Market, carga por activación, borrador y categorías. | [F0 de Market](../../../features/nodia-ecommerce/implementation/market-f0.md) | Contexto candidato. Verificación funcional pendiente. |

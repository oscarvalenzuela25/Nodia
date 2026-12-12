---
{
  "schema_version": 1,
  "document_id": "nodia-ecommerce",
  "product_id": "nodia-ecommerce",
  "kind": "product",
  "revision": 15,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "EC-F1-06 incorpora transferencia por CSV. EC-F1-07 y EC-F1-08 verifican contenido editorial y vitrina. EC-F1-20 verifica la entrega de un preview sintético en Pages."
  },
  "integration_status": "unregistered",
  "maintainer": "PENDIENTE de designación por el proyecto Nodia",
  "sources": [
    {
      "path": "nodia-server/src/ecommerce/publications/ecommerce-publications.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/ecommerce-listings.controller.ts",
      "kind": "implementation"
    },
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
    },
    {
      "path": "nodia-client/src/modules/business/pages/BusinessDetail/BusinessDetail.tsx",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/ecommerce.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/f0-handoff.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/client-and-storefront.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/platform-catalog-inventory.md",
      "kind": "specification"
    },
    {
      "path": "nodia-server/src/ecommerce/content/ecommerce-storefront-content.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/shared-runtime.md",
      "kind": "specification"
    },
    {
      "path": "nodia-server/src/ecommerce/catalog-transfer/catalog-transfer.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/verification-and-rollout.md",
      "kind": "specification"
    }
  ],
  "verification": {
    "checked_on": "2026-12-11",
    "evidence_paths": [
      "docs/evidence/ecommerce-f0-08-market-activation-20261210.md",
      "docs/evidence/ecommerce-f0-09-market-draft-20261210.md",
      "docs/evidence/ecommerce-f1-01-two-stores-20261210.md",
      "docs/evidence/ecommerce-f1-02-store-domains-20261210.md",
      "docs/evidence/ecommerce-f1-03-catalog-drafts-20261210.md",
      "docs/evidence/ecommerce-f1-04-editorial-publication-20261210.md",
      "docs/evidence/ecommerce-f1-05-public-catalog-cache-20261210.md",
      "docs/evidence/ecommerce-f1-07-08-editorial-storefront-20261210.md",
      "docs/evidence/ecommerce-f1-06-catalog-transfer-20261210.md",
      "docs/evidence/ecommerce-f1-pilot-domain-and-cdn-20261210.md",
      "docs/evidence/ecommerce-f1-20-pages-preview-20261211.md"
    ],
    "notes": "Transferencia, publicación e aislamiento A/B comprobados. La entrega de preview en Pages conserva la captura sintética del dominio estable."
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

EC-F0-08 incorpora Negocios → Market → Ecommerce en
`/business/:id?section=ecommerce`. El dueño o `super_admin` abre el
panel y activa la lectura de tienda con una sesión y el módulo `/business`
autorizados. La vista muestra el nombre registrado o un estado vacío.
EC-F0-09 agrega la configuración y el guardado del borrador con Inicio y
Productos fijos, switches opcionales y categorías planas. La ficha de
Productos conserva sus propios datos al asignar categorías. EC-F1-01 abre
Inicio, Productos y Nosotros cuando la revisión lo permite. Server entrega
contenido publicado por host. EC-F1-03 permite crear o editar
fichas privadas con título, slug, opciones, variantes y campos SEO
en Publicaciones. El precio se consulta desde el SKU de Productos.
El módulo `/business` y las capacidades de tienda delimitan la
administración de catálogo. EC-F1-04 guarda la galería privada y
mantiene revisiones publicadas o retiradas. El actor con
`catalog:publish` confirma el cambio de puntero; la entrega del
medio tiene en cuenta la revisión vigente y el dominio.
EC-F1-07 permite al dueño y `super_admin` guardar apariencia y
secciones, revisar la versión guardada, confirmar su publicación y
restaurar desde el historial. EC-F1-08 usa esa publicación para
presentar la marca y las páginas habilitadas por dominio.
[F0 de Market](../../../features/nodia-ecommerce/implementation/market-f0.md) ·
[Política común de módulos](../../../mvp/89-module-access-and-user-data-scope.md) ·
[ADR-128 propuesto](../../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md).

EC-F1-06 ofrece transferencia de fichas por archivo en Ecommerce.
La planilla de Shopify conduce a Productos para crear los SKUs
faltantes. Ecommerce prepara y aplica el vínculo editorial con
autoridad de `catalog:write` y registra sus recibos.
[Transferencia](../../../evidence/ecommerce-f1-06-catalog-transfer-20261210.md).

## Índice de funcionalidades

| Función | Ficha | Implementación | Integración NodiaAI | Destino operativo |
| --- | --- | --- | --- | --- |
| Alta, dominios y operación por comercio | [Tiendas y operación](features/multi-store-operations.md) | Alta, borrador, dominios y permisos en el candidato local. | Sin registrar | Negocios → Market → Ecommerce |
| Tienda pública, catálogo y publicación | [Catálogo público](features/storefront-and-publication.md) | Vitrina A/B, vista previa, historial y transferencia por CSV en Market. | Sin registrar | Tienda pública y administración en Market |
| Compra, pedido y cumplimiento | [Compra y pedidos](features/checkout-orders-and-fulfillment.md) | Planificada | Sin registrar | Tienda pública y operación en Market |
| Madurez, mercados e integraciones | [Evolución funcional](features/growth-and-extensibility.md) | Planificada | Sin registrar | PENDIENTE por función |

## Solicitudes que combinan funciones

Resolver primero el negocio, la tienda y el canal. Una consulta que combine
ventas en POS y pedidos web exige fuente, período, estado y regla de grano para
evitar doble conteo. El [alcance vigente de NodiaAI para ventas y reportes](../../../mvp/94-business-point-of-sale-and-product-refactor.md#26-nodiaai-ventas-y-reportes-de-solo-lectura--r17-2026-10-30)
rige las capacidades ya publicadas en Negocios. Informar el pendiente ante una
solicitud de Ecommerce y remitir a la ficha de la función que corresponda.

## Restricciones y pendientes

La vitrina base se comprobó con Almacén Naranjo y Casa Bruma.
EC-F1-02 verifica ajustes, dominio y permisos. EC-F1-03 verifica el
borrador de catálogo. EC-F1-04 verifica la galería, publicación
y retiro. EC-F1-05 verifica el catálogo público, la búsqueda y la
invalidación del origen por host y revisión. EC-F1-07 y EC-F1-08
verifican la administración editorial de la tienda y una vitrina
responsiva con el mismo build.
[Evidencia editorial y de vitrina](../../../evidence/ecommerce-f1-07-08-editorial-storefront-20261210.md) ·
[Cierre de F0](../../../features/nodia-ecommerce/implementation/f0-handoff.md).

El usuario confirmó `ecommerce.nodia-tools.cv` como dirección
pública. Sirve la captura sintética de Naranjo desde Cloudflare
Pages. EC-F1-20 verificó el artefacto de CI en preview. EC-F1-21
probó el paquete y la búsqueda para el subdominio. Pages tiene
configurado el origen HTTPS productivo. La publicación del
catálogo real espera el negocio y los SKUs autorizados.
[Decisión y pendientes](../../../features/nodia-ecommerce/implementation/f1-scope.md#dominio-estable-en-pages) ·
[Evidencia Pages](../../../evidence/ecommerce-f1-pilot-domain-and-cdn-20261210.md).
Las operaciones propuestas corresponden a los flujos nativos del producto. El
registro documental valida estos borradores y la publicación exige aprobación
y contratos ejecutados conforme a [AI-06](../../../mvp/52-nodia-ai-ai06-knowledge-publication-contract.md).

## Evolución y trazabilidad

| Revisión | Cambio | Fuente | Impacto |
| --- | --- | --- | --- |
| 1 | Plan de producto y vocabulario inicial. | [Plan118](../../../mvp/118-nodia-ecommerce-research-plan.md) | Fichas candidatas e índice de conocimiento. |
| 2 | Secuencia técnica y pruebas por ticket. | [Implementación](../../../features/nodia-ecommerce/implementation/README.md) | Contexto candidato. |
| 3 | Administración en Market, carga por activación, borrador y categorías. | [F0 de Market](../../../features/nodia-ecommerce/implementation/market-f0.md) | Contexto candidato. |
| 4 | Entrada y consulta privada en el candidato local. | [QA EC-F0-08](../../../evidence/ecommerce-f0-08-market-activation-20261210.md) | Integración conversacional sin registrar. |
| 7 | Vitrina base, ámbito por host y revisiones A/B. | [QA EC-F1-01](../../../evidence/ecommerce-f1-01-two-stores-20261210.md) | Contexto candidato. |
| 8 | Configuración, dominios y permisos por tienda. | [QA EC-F1-02](../../../evidence/ecommerce-f1-02-store-domains-20261210.md) | Contexto candidato. |
| 9 | Fichas privadas ligadas a SKU y sus variantes. | [QA EC-F1-03](../../../evidence/ecommerce-f1-03-catalog-drafts-20261210.md) | Contexto candidato. |
| 10 | Medios, revisiones editoriales y retiro verificados en laboratorio. | [QA EC-F1-04](../../../evidence/ecommerce-f1-04-editorial-publication-20261210.md) | Contexto candidato. |
| 11 | Catálogo público, búsqueda e invalidación con dos dominios del laboratorio. | [QA EC-F1-05](../../../evidence/ecommerce-f1-05-public-catalog-cache-20261210.md) | Contexto candidato. |
| 12 | Contenido editorial en Market, restauración y vitrina con dos marcas. | [QA EC-F1-07/08](../../../evidence/ecommerce-f1-07-08-editorial-storefront-20261210.md) | Contexto candidato. |
| 13 | Transferencia por archivo y primera entrega estática por Pages. | [QA EC-F1-06](../../../evidence/ecommerce-f1-06-catalog-transfer-20261210.md) | Contexto candidato. |
| 14 | Dirección estable de Pages y publicación pendiente de conexión. | [Cierre F1.1](../../../features/nodia-ecommerce/implementation/verification-and-rollout.md#cierre-de-f11-en-pages) | Contexto candidato. |

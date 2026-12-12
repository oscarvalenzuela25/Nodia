---
{
  "schema_version": 1,
  "document_id": "nodia-ecommerce.storefront-and-publication",
  "product_id": "nodia-ecommerce",
  "kind": "feature",
  "revision": 19,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "EC-F1-06 a EC-F1-08 cubren transferencia, publicación editorial y vitrina. Pages es la dirección estable confirmada para la tienda. La publicación conectada sigue pendiente."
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
      "path": "docs/features/nodia-ecommerce/implementation/f1-scope.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/market-editorial-flow.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/storefront-design.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/f2-catalog-discovery.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/storefront-seo.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/market-f0.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/platform-catalog-inventory.md",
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
      "path": "docs/features/businesses/06-product-detail-publishing-plan.md",
      "kind": "specification"
    },
    {
      "path": "nodia-server/src/ecommerce/category-assignment.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/client-and-storefront.md",
      "kind": "specification"
    },
    {
      "path": "nodia-server/src/ecommerce/storefront/storefront.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/storefront/storefront-catalog.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/content/ecommerce-storefront-content.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-client/src/modules/business/pages/BusinessDetail/components/EcommerceTab/DraftEditor.tsx",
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
    "checked_on": "2026-12-10",
    "evidence_paths": [
      "docs/evidence/ecommerce-f0-09-market-draft-20261210.md",
      "docs/evidence/ecommerce-f1-01-two-stores-20261210.md",
      "docs/evidence/ecommerce-f1-02-store-domains-20261210.md",
      "docs/evidence/ecommerce-f1-03-catalog-drafts-20261210.md",
      "docs/evidence/ecommerce-f1-04-editorial-publication-20261210.md",
      "docs/evidence/ecommerce-f1-05-public-catalog-cache-20261210.md",
      "docs/evidence/ecommerce-f1-07-08-editorial-storefront-20261210.md",
      "docs/evidence/ecommerce-f1-06-catalog-transfer-20261210.md",
      "docs/evidence/ecommerce-f1-pilot-domain-and-cdn-20261210.md"
    ],
    "notes": "Transferencia A/B con PostgreSQL 16, recuperación por recibo, precios del SKU y pruebas de DNS, TLS y caché en Pages."
  },
  "approval": null
}
---

# Catálogo público y publicación — contexto funcional para NodiaAI

El catálogo público usa una proyección por revisión y tienda.
La publicación liga ficha, variante y SKU y emite su invalidación.
[Especificación técnica](../../../../features/nodia-ecommerce/implementation/platform-catalog-inventory.md).

## Qué resuelve y qué significa

Ecommerce proyectaría fichas públicas de producto, categorías, ofertas y
variantes por tienda. La [ficha privada de Negocios](../../businesses/features/product-detail-and-publication.md)
ya documenta `is_publish` y su revisión editorial. La publicación en una tienda
y la disponibilidad para vender son estados propuestos de Ecommerce.
Los productos se cargan en Market → Productos. EC-F0-09 permite al
dueño o `super_admin` administrar categorías planas desde Ecommerce y
asignar varias por producto en su ficha. El botón abre un selector
paginado al pulsarlo. Archivar conserva los vínculos existentes y cierra
la categoría para nuevas asignaciones. EC-F1-01 lee una revisión
publicada por dominio y sirve Inicio, Productos y Nosotros cuando
corresponde. En el ensayo las revisiones se sembraron en PostgreSQL y la
compra quedó desactivada.
EC-F1-02 permite registrar y verificar dominios desde Market. La vitrina
redirige los alias activos al dominio principal de su propia tienda.
Los dominios pendientes y revocados quedan fuera de la resolución.
[Dominios A/B](../../../../evidence/ecommerce-f1-02-store-domains-20261210.md) ·
[Comprobación A/B](../../../../evidence/ecommerce-f1-01-two-stores-20261210.md).
EC-F1-03 crea y edita fichas privadas en Market → Ecommerce →
Publicaciones. Enlaza uno o más SKUs existentes de ese negocio y
muestra su precio efectivo vigente en CLP. La variante identifica
una combinación de opciones y un SKU. El borrador y la revisión
pública tienen recorridos diferentes.
[QA EC-F1-03](../../../../evidence/ecommerce-f1-03-catalog-drafts-20261210.md).

EC-F1-04 permite subir y ordenar medios en la galería privada,
reutilizar imágenes de SKUs ligados, comprobar el borrador y
confirmar publicación o retiro. El texto alternativo y la portada
quedan congelados en la publicación. El medio se entrega sólo
desde el dominio de la publicación vigente.
[QA EC-F1-04](../../../../evidence/ecommerce-f1-04-editorial-publication-20261210.md).

EC-F1-05 sirve catálogo, categorías y fichas por dominio. La búsqueda
usa título y contenido editorial publicados. La disponibilidad
informativa, el precio vigente y la visibilidad de cada variante
provienen del SKU de Productos. Al retirar una ficha sale del
catálogo, el detalle, el sitemap y el acceso a sus medios. Los
documentos preparados se entregan tras comprobar host y revisión.
[QA EC-F1-05](../../../../evidence/ecommerce-f1-05-public-catalog-cache-20261210.md).

En EC-F1-07, el dueño o `super_admin` guarda apariencia y secciones,
consulta una vista previa privada y confirma publicar el contenido.
La tienda puede activarse después de publicar con dominio canónico activo.
Restaurar desde el historial crea otra revisión pública. EC-F1-08 aplica
la apariencia, muestra las páginas habilitadas y recupera la navegación
de origen al volver de una ficha.
[QA EC-F1-07/08](../../../../evidence/ecommerce-f1-07-08-editorial-storefront-20261210.md).

F1.1 contempla catálogo público con productos simples y variantes
básicas ligadas a SKUs, categorías de F0 y el dominio estable de
Pages. La publicación habilita su presencia en el sitemap del
dominio. HTML, precio y datos estructurados proceden de la proyección
de la tienda. La visibilidad de la ficha y la habilitación de compra
son estados distintos. Las colecciones manuales quedan en una ampliación.
[Discovery de F1](../../../../features/nodia-ecommerce/implementation/f1-scope.md).
El boceto recorre Inicio, Catálogo y Ficha en móvil y escritorio
con Casa Bruma y Almacén Naranjo. Los textos, medios y precios son
ilustrativos. F2 propone colecciones manuales y filtros publicados
según los atributos de cada tienda.
[Boceto y estados](../../../../features/nodia-ecommerce/implementation/storefront-design.md).
La entrega candidata genera sólo las páginas afectadas por cambios en
la publicación y las sirve desde Nginx. El CDN cachea primero los
assets versionados. EC-F0-03 observó HTML y metadatos equivalentes
en laboratorio. La vigencia por dominio se comprueba en la adopción.
La cotización comprueba los precios y existencias vigentes en Server.
[Render y SEO](../../../../features/nodia-ecommerce/implementation/storefront-seo.md) ·
[Verificación de laboratorio](../../../../evidence/ecommerce-f0-03-render-and-vps-20261208.md) ·
[Alcance F0](../../../../features/nodia-ecommerce/implementation/market-f0.md) ·
[Producto](../README.md) · [Plan118 §3](../../../../mvp/118-nodia-ecommerce-research-plan.md#3-arquitectura-candidata).

EC-F1-06 revisa un CSV de Nodia o Shopify para vincular fichas
a SKUs del negocio. La confirmación aplica grupos elegidos en
borrador. El mismo formato Nodia exporta opciones, identidad y
referencias de medios.
[QA EC-F1-06](../../../../evidence/ecommerce-f1-06-catalog-transfer-20261210.md).

El dominio estable `ecommerce.nodia-tools.cv` sirve una captura
sintética de Naranjo con `noindex`. El preview del candidato incluye
canónicos y sitemap para ese subdominio. Cloudflare probó la
búsqueda contra Nodia Server con un catálogo sintético. El origen
HTTPS de producción está configurado. Publicar exige el negocio
y los SKUs autorizados.
[Decisión y pendientes](../../../../features/nodia-ecommerce/implementation/f1-scope.md#dominio-estable-en-pages) ·
[DNS, TLS y CDN de prueba](../../../../evidence/ecommerce-f1-pilot-domain-and-cdn-20261210.md).

## Solicitudes en lenguaje natural

| Solicitud ilustrativa | Intención | Datos faltantes o ambigüedad | Aclaración esperada |
| --- | --- | --- | --- |
| «¿Aparece este producto en mi tienda?» | Consultar la proyección pública. | Tienda, variante o SKU. | Distinguir visibilidad de existencia y de la marca de Negocios. |
| «Publica la colección» | Cambiar visibilidad pública. | Tienda, fuente y ofertas elegibles. | Validar selección y remitir al flujo nativo de publicación previsto. |
| «Muéstrame la factura de compra desde la tienda» | Acceder a un documento interno. | Autoridad y documento. | Remitir al flujo privado autorizado de Negocios cuando aplique. |

## Operaciones y contratos

| Operación semántica | Clase y efecto | Herramienta y estado | Fuente y resultado previsto |
| --- | --- | --- | --- |
| Listar, buscar o consultar ficha web | Lectura de proyección de tienda | Sin registrar | EC-F1-05 devuelve fichas y variantes visibles del host, con precio efectivo y disponibilidad informativa. |
| Asignar categorías a un producto | Escritura nativa desde la ficha privada de Productos | Sin registrar | F0 prevé un conjunto versionado de categorías de la tienda. El selector consulta el conjunto al abrirse. |
| Enlazar SKU y guardar ficha | Escritura de borrador en Publicaciones | Sin registrar | EC-F1-03 guarda la revisión privada y su recibo. La autoridad vigente exige pertenencia, módulo y `catalog:write`. |
| Preparar galería y publicar o retirar | Escritura editorial nativa | Sin registrar | EC-F1-04 distingue `catalog:write` de `catalog:publish`. Confirmar genera recibo, nueva revisión y evento. |
| Publicar o restaurar el contenido de la tienda | Escritura nativa en Ecommerce → Contenido | Sin registrar | Requiere dueño o `super_admin` y revisiones vigentes. Registra un recibo y revalida las páginas de la tienda. |
| Importar productos, vincular y exportar fichas | Alta comercial en Productos y Transferencia de catálogo en Ecommerce | Sin registrar | Revisión por grupo. El actor con `catalog:write` confirma los vínculos y recupera sus recibos. Export editorial por tienda. [Contrato](../../../../features/nodia-ecommerce/implementation/platform-catalog-inventory.md#ec-f1-06--alta-repetible-e-importaciónexportación-inicial). |

## Datos mínimos y resolución de dudas

Tienda, identificador de la ficha y variante o SKU de origen cuando la intención
los requiere. Diferenciar precio mostrado, precio de checkout y costo interno.
Fijar moneda, atributos públicos y política de disponibilidad para la consulta.

## Reglas, acceso y restricciones

La proyección pública lista atributos permitidos por tienda. El acceso a
borradores, proveedores, costos, inventario detallado, archivos fuente y
auditoría vive en sus superficies privadas. Las escrituras requieren autoridad
editorial y revisión vigente. [ADR-128 propuesto](../../../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md).

## Filtros e informes

Las categorías públicas tienen páginas enlazables. El buscador
de la tienda devuelve resultados con `noindex`. Estado,
canal y datos de publicación se filtran desde el administrador
autorizado. La caché y el paginado requieren verificación por tienda.

## Vista previa, confirmación y recuperación

La vista previa debe mostrar la revisión, tienda, medios y elegibilidad. La
confirmación de publicar o retirar produce una revisión rastreable e
invalidación de lectura pública. La transferencia por archivo exige vista previa y conserva los recibos
por intención. La convergencia del CDN con el origen conectado se
verifica al activar la publicación conectada en Pages.

El dueño usa la revisión guardada para previsualizar secciones e
imágenes y revisar una muestra del catálogo vigente. La confirmación
de contenido fija sus secciones y apariencia. El resultado indica
qué revisión se registró. La activación de tienda exige un dominio
canónico activo. La entrega visible se verifica al abrir ese dominio.
La publicación de cada ficha usa su propio recibo.
[Recorrido en Market](../../../../features/nodia-ecommerce/implementation/market-editorial-flow.md).

## Integración y evidencia

- [x] Comprobada la base de Inicio, Productos y Nosotros por host y revisión con un build.
- [x] Comprobados el catálogo por SKU, la búsqueda y el retiro desde la tienda en el laboratorio.
- [x] Comprobadas la publicación de contenido, la restauración y la identidad de dos tiendas.
- [x] Comprobada la transferencia por archivo con selección e identidad por tienda.
- [ ] Verificados autoridad, vigencia de precio y coexistencia con POS/OCR.
- [ ] Resuelta integración conversacional y evidencia por alcance si se solicita.

## Evolución y compatibilidad

| Revisión | Cambio y fuente | Herramientas o contexto | Pendiente |
| --- | --- | --- | --- |
| 1 | Proyección propia en [Plan118](../../../../mvp/118-nodia-ecommerce-research-plan.md) y [auditoría](../../../../features/nodia-ecommerce/nodia-reuse-audit.md). | Contexto documental | Probar el vínculo de SKU y la publicación por tienda. |
| 2 | Datos, autoridad y pruebas de catálogo detallados. | Contexto candidato | Calificar proyección, media y reservas antes de publicar. |
| 3 | Categorías planas en Ecommerce y asignación múltiple desde la ficha de Productos. | Contexto candidato | Comprobar la carga por intención y la revisión del vínculo en F0. |
| 4 | Catálogo rastreable, metadatos y sitemap por dominio. | Contexto candidato | Calificar el render en EC-F0-03 y verificar indexabilidad en EC-F1-08. |
| 5 | Entrega desde CDN y regeneración selectiva de páginas al publicar. | Contexto candidato | Medir carga, vigencia y retiro en EC-F0-03. |
| 6 | Catálogo público F1.1, SKUs y categorías de F0 en un dominio del comercio. | Contexto de discovery | Verificar catálogo, dominio y publicación en dos tiendas. |
| 7 | Boceto de Inicio, Catálogo y Ficha con un comercio ficticio. | Contexto de discovery | Revisar composición y estados en móvil y escritorio. |
| 8 | Segunda marca de prueba y extensión candidata de navegación y filtros. | Contexto de discovery | Validar plantillas, colecciones y variantes por tienda. |
| 9 | Recorrido del dueño en Market desde configurar hasta comprobar la revisión visible. | Contexto de discovery | Revisar estados y validar autoridad, recibo y entrega por separado. |
| 10 | Equivalencia de HTML y regeneración selectiva verificadas en A/B. | Contexto candidato | Implementar el módulo y verificar la entrega y el retiro con los dominios piloto. |
| 12 | Base pública por host y revisión comprobada en EC-F1-01. | Contexto candidato | Dominio comercial, proyección de SKU y publicación editorial. |
| 13 | Dominio principal, aliases y retiro comprobados con Server en EC-F1-02. | Contexto candidato | Catálogo por SKU y publicación editorial. |
| 14 | Ficha privada, variantes y precio vinculados a Productos en EC-F1-03. | Contexto candidato | Medios y publicación en EC-F1-04. |
| 15 | Galería privada, revisión editorial y retiro en EC-F1-04. | Contexto candidato | Búsqueda, API pública y caché en EC-F1-05. |
| 16 | Catálogo público, búsqueda por host y revalidación de documentos en EC-F1-05. | Contexto candidato | Calificar dominio comercial, caché externa y tráfico del piloto. |
| 17 | Contenido por revisión en Market y vitrina A/B en EC-F1-07 y EC-F1-08. | Contexto candidato | Calificar el dominio comercial y el entorno de entrega del piloto. |
| 18 | Transferencia por CSV en EC-F1-06 y dominio de prueba de Pages. | Contexto candidato | Conectar el origen para la publicación comercial. |
| 19 | Dirección estable de Pages confirmada. | Contexto candidato | Cerrar la publicación conectada por revisión. |

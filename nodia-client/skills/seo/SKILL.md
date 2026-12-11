---
name: seo
description: Implementar o revisar SEO técnico de páginas públicas, incluidos HTML inicial, canonicals, paginación, sitemap, directivas de indexación y datos estructurados de catálogo.
license: MIT
metadata:
  author: web-quality-skills
  version: "1.0"
---

# SEO técnico de páginas públicas

Aplicar las reglas de URLs, publicación, caché y HTML de la superficie. En Nodia, la vitrina de Ecommerce usa el [contrato de SEO del storefront](../../../docs/features/nodia-ecommerce/implementation/storefront-seo.md). El panel administrativo tiene su propio origen y autoridad.

## Rutas, HTML e indexación

- Resolver tienda, dominio y revisión antes de generar HTML. Proyectar título, descripción, H1, enlaces, imágenes y canonical a partir del contenido publicado. Los metadatos de redes sociales se generan desde esa revisión pública.
- Para cada página indexable usar su canonical absoluto. Enlazar páginas de catálogo desde HTML con `<a href>`, incluida la página 2 y siguientes. Cada página válida de la serie tiene su propio canonical. Resolver el slug anterior hacia el destino vigente cuando corresponda. [Paginación de Ecommerce](https://developers.google.com/search/docs/specialty/ecommerce/pagination-and-incremental-page-loading).
- Mantener un sitemap por host con URLs canónicas e indexables. Limitar `lastmod` a cambios significativos de la página. Actualizarlo al activar o retirar una publicación. [Sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).
- Usar `noindex` en búsquedas o combinaciones de filtros que el contrato excluya. Permitir que el crawler lea la directiva. Usar autorización para lo privado, y el estado HTTP acordado para recursos inexistentes, retirados o con dependencia temporalmente caída. [Directivas de indexación](https://developers.google.com/search/docs/crawling-indexing/block-indexing).
- Conservar enlaces y contenido público en el primer HTML utilizable y comprobar que los datos de navegación y la hidratación respetan el mismo ámbito y revisión. Para cambios de build o render, consultar [Vite](../vite/SKILL.md).

## Catálogo y datos estructurados

- Emitir JSON-LD desde el mismo modelo público que compone la página. Usar `Product`, `ProductGroup` para variantes, `BreadcrumbList` y `Organization` según los datos efectivos. Usar identificadores estables, URL, imágenes y demás campos que respalde el contenido visible. [Producto](https://developers.google.com/search/docs/appearance/structured-data/product) · [Variantes](https://developers.google.com/search/docs/appearance/structured-data/product-variants).
- Incluir `Offer` cuando la página y los datos vigentes satisfagan los requisitos del formato elegido. Omitir precio, disponibilidad, GTIN, calificaciones y demás datos desconocidos. Mantener oferta, HTML y feed coherentes al cambiar precios o disponibilidad. Calificar la ficha de comerciante y su feed cuando se habilite compra efectiva. [Fichas de comerciante](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing).
- Usar imágenes publicadas con dimensiones, alternativas de tamaño y texto alternativo pertinente. Los títulos específicos, descripciones propias y enlaces semánticos ayudan a descubrir fichas. [Guía de SEO](https://developers.google.com/search/docs/fundamentals/seo-starter-guide) · [Accesibilidad](../accessibility/SKILL.md).

## Verificación según alcance

1. Pedir HTML y cabeceras sin JavaScript para inicio, listado, segunda página, categoría y ficha. Revisar respuestas de alias, filtros, slug anterior, ficha retirada y host no admitido. Confirmar canonical, sitemap y JSON-LD de cada tienda con dos hosts y datos distintos.
2. Repetir después de publicar y retirar contenido, con caché fría y caliente. Medir tiempo de convergencia y comprobar integridad del HTML y los datos de navegación. [Pruebas de publicación](../../../docs/features/nodia-ecommerce/implementation/verification-and-rollout.md).
3. Validar el marcado con [Rich Results Test](https://search.google.com/test/rich-results). Para un dominio autorizado, inspeccionar las URLs y el sitemap en [Search Console](https://search.google.com/search-console/about). Registrar lo observado y la fecha de medición.

# Primer corte de F2 · Colecciones, atributos y filtros

Ronda del 2026-12-12 en America/Santiago. Se usó el worktree
`codex/nodia-ecommerce-f0-implementation` con cambios locales sobre
`4b7c4d7ca`. La migración aditiva
`1794400000000-CreateEcommerceCatalogOrganization` y el catálogo
funcionaron con Server NestJS, PostgreSQL 16.15 y Redis descartables.
Los builds y el renderer usaron Node 24.22.2. Edge 159 verificó Market
y la vitrina con un único administrador de laboratorio y autenticación
Google simulada. Las dos tiendas y los productos fueron sintéticos.

Client operó en `market.ecommerce-lab.localhost:43441`. El renderer
SSR, en el puerto 43442, resolvió los hosts
`naranjo.ecommerce-lab.localhost` y `bruma.ecommerce-lab.localhost`.
La ronda final usó el release PWA `cfa9925c98fbfd186eac24fe`.
Naranjo tuvo 29 fichas y Bruma una. Ambas usaron el slug
`para-la-once` y publicaciones independientes.

## Verificación funcional

| Caso | Resultado |
| --- | --- |
| ECO-F2-01 · Colección | La URL del borrador respondió `404`. Market mostró cuatro miembros elegibles en vista previa y confirmó la publicación. Productos enlazó la colección y el SSR mostró Pan de molde, Té negro, Leche entera y Jugo de naranja en orden editorial. Subir el té con teclado conservó el orden público previo hasta publicar. La actualización llegó a la vitrina con caché caliente. PostgreSQL también verificó el renombre por identidad y el alias. |
| ECO-F2-02 · Atributos | La ficha de leche mostró la marca publicada y la presentación de su SKU de 1 L. Market cambió la etiqueta Marca a Fabricante. La ficha conservó la etiqueta anterior hasta publicar y después mostró la nueva con el mismo término Campo Claro. PostgreSQL verificó límites de cantidades, equivalencia y dimensión, mapeo a opciones F1 y retiro de valores al publicar una definición oculta. En facetas y ficha, la cantidad fue `1,25 L` con `es-CL` y `1.25 L` con `en-US`. La clave de filtro y el término editorial literal se conservaron. |
| ECO-F2-03 · Facetas y oferta | Marca Campo Claro junto a Presentación 1 L mostró la ficha de leche, con su oferta de $2.290 y el enlace a ese SKU. Horno Sur con 1 L dejó cero resultados con chips removibles. Quitar Presentación recuperó el pan. Las pruebas de SQL cubrieron OR, AND sobre el mismo SKU, fichas distintas en conteos y restricciones de SKU por categoría. |
| ECO-F2-04 · Navegación | Escape cerró el diálogo y devolvió el foco. La composición encajó a 390 px. Una clave retirada conservó la recuperación de filtros. El siguiente lote usó el recurso con cursor y dejó intacta la URL compartible. Volver desde la ficha recuperó lote y foco. Una publicación simultánea devolvió `409` al pedir el lote siguiente y la vitrina reinició con aviso y los mismos filtros. |
| ECO-F2-05 · Ámbito, SEO y compras | Bruma mostró su colección, su ficha de lino y sus facetas bajo el mismo slug. El sitemap incluyó la colección base y las vistas filtradas llevaron `noindex`. Archivar desde Market retiró la colección con caché caliente, de la navegación y del sitemap. El runtime local devolvió `404` en GET de carrito y checkout y bloqueó POST de checkout con `405`. |
| ECO-F2-06 · Escritura y recuperación | PostgreSQL verificó la actualización desde F1 con fichas ya publicadas y el rollback protegido con datos F2. Dos ediciones simultáneas produjeron un conflicto de versión. Repetir la intención recuperó el recibo y otra intención con esa clave se rechazó. El editor de Client conservó el título y el orden tras un `409`. |

## Coste de consulta

Banco independiente con PostgreSQL 16 y 160 fichas publicadas, un SKU
por ficha, una colección de 160 miembros y tres facetas. Incluyó una
segunda tienda aislada. Se tomaron 24 muestras por recorrido después de
cinco calentamientos. SQL corresponde a `EXPLAIN ANALYZE` sobre la
consulta efectiva. HTTP mide el recorrido por loopback. Las muestras
corresponden al build previo al formateo local de etiquetas de cantidad.

| Recorrido | Total | SQL p50 | SQL p95 | HTTP p50 | HTTP p95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Catálogo con facetas | 160 | 31,737 ms | 35,324 ms | 35,797 ms | 39,722 ms |
| Colección con OR de Marca y AND de Presentación | 13 | 33,132 ms | 36,153 ms | 46,528 ms | 49,213 ms |

## Pruebas y alcance

Pasaron las integraciones de organización y descubrimiento de Server
sobre PostgreSQL. La regresión del catálogo F1 pasó sin la migración
F2. Pasaron build de Server y los checks de tipos, lint y build
de los consumidores. Las pruebas cubrieron parser, normalización,
contratos, caché y rutas del renderer. Pasaron 42 pruebas del storefront,
24 regresiones de build SSR, 43 pruebas focalizadas de Client en 14
archivos y 13 pruebas de preparación de Pages.

El corte estable queda en pausa. Esta ronda calificó el entorno local.
Los dos cierres de sesión de QA devolvieron `204` y sus tokens recibieron
`401`. Se revocó una sesión sintética que quedó tras interrumpir
un ensayo. El usuario de QA quedó con cero sesiones activas. Se cerraron
los navegadores, contenedores, red, volúmenes y puertos de ensayo. Las capturas quedan fuera de Git en
`output/playwright/ec-f2-first/`, incluidas `01-market-coleccion.png`,
`03-filtros-movil.png` y `05-market-atributos.png`.

[Suite de QA](../QA/nodiaEcommerce.md#descubrimiento-de-catálogo--ec-f2-04-y-ec-f2-06) ·
[Discovery de catálogo](../features/nodia-ecommerce/implementation/f2-catalog-discovery.md#implementación-del-primer-corte) ·
[ADR-133 propuesto](../architecture/decisions/ADR-133-ecommerce-published-catalog-discovery.md).

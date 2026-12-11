# EC-F1-05 — Catálogo público, búsqueda e invalidación

Ronda del 2026-12-10 sobre `8d704c740` en
`codex/nodia-ecommerce-f0-implementation`. Entorno aislado con
PostgreSQL 16, Nest compilado, almacenamiento compatible con S3
en loopback y un build de vitrina para ambos comercios sintéticos.
[Contrato](../features/nodia-ecommerce/implementation/platform-catalog-inventory.md#ec-f1-05--api-pública-búsqueda-y-caché) ·
[Suite](../QA/nodiaEcommerce.md#catálogo-público-búsqueda-e-invalidación--ec-f1-05).

## Resultados

| Caso | Comprobación |
| --- | --- |
| ECO-17 · Catálogo y variantes | El slug `destacado` mostró Té negro en Naranjo y Bandeja de madera en Bruma. Una ficha con dos SKUs en la misma categoría apareció una vez. Las fotos respondieron sólo para su publicación y dominio. Se rechazó una variante de la otra tienda. |
| ECO-18 · Búsqueda y paginado | El catálogo de 27 fichas devolvió 24 y 3 resultados. La página 3 devolvió `404`. Los 25 títulos empatados de Café tostado sirvieron de prueba de acentos, orden y desempate. El cursor ajeno devolvió `400` y el de una revisión anterior `409`. |
| ECO-19 · Cambios públicos | El precio cero y el stock fraccionario conservaron su significado. Una oferta nula ocultó únicamente ese SKU. Al retirar el último SKU visible desaparecieron la ficha y su foto. Registrar un nuevo slug preservó el anterior hasta publicar. Luego los slugs anteriores de ficha y categoría devolvieron `308` y el retiro devolvió `404`. |
| ECO-20 · Caché caliente | El runtime sirvió el mismo HTML después de `miss` y `hit`. En el hit observado se consultó la barrera de dominio y revisión sin consultar el detalle. Un cambio de precio regeneró la ficha afectada y conservó otra ficha de Naranjo y las de Bruma. El retiro bloqueó HTML y medios mientras el acuse fallaba. El consumidor confirmó el evento al recuperarse el acuse. La revocación posterior de Naranjo dejó a Bruma disponible. |
| ECO-21 · Descubrimiento | El HTML inicial incluyó canonical HTTPS por host y datos estructurados de producto. La búsqueda de Bruma recuperó cojín con `cojin` y conservó `noindex`. Los sitemaps de ambos hosts excluyeron rutas ajenas y el de Naranjo dejó de listar la ficha retirada. |
| ECO-22 · Recuperación | PostgreSQL reconstruyó sobre publicaciones F1-04, preservó el ámbito y recuperó la revisión de una reconstrucción repetida. La concurrencia mantuvo el acuse y la publicación consistentes mientras cambiaba el SKU. El rollback de migración preservó la revisión anterior y rechazó descartar alias históricos de categorías. |

Las transiciones de precio y visibilidad se comprobaron en el punto
de persistencia compartido por los escritores de Productos y OCR.
El cambio de moneda e idioma se observó en la clave de caché.
El modo de compra permaneció desactivado.

## Recorrido de comprador

En Edge, el mismo build cargó nueve módulos coincidentes en las
fichas de ambos comercios. En Naranjo se navegó de Inicio a
Productos, Bebidas y Leche entera. Las variantes de 1 L y
500 mL mostraron $1.490 y $890. En Bruma, Textiles abrió Funda de
cojín y la variante Oliva mostró $16.990. Ambas tiendas
recuperaron sus propios resultados de búsqueda. Se comprobó
la decodificación de las imágenes de prueba y el layout a
1440 y 390 px. La consola quedó limpia.

Build del recorrido en Edge
`d77d2ecd0dcabf90af965bc03bb9a7fc5651b30f2aae2fa4a013092c665ed64c`.
Capturas en `output/playwright/ecommerce-f1-05-naranjo-catalogo-1440.png`
y `output/playwright/ecommerce-f1-05-bruma-ficha-390.png`.
El navegador, el puerto y el contenedor de esa ronda se cerraron.

## Repetición

En `nodia-server`, ejecutar `npm run build` y después
`node test/business-ecommerce-public-catalog.integration.mjs`.
Construir `nodia-ecommerce` con `npm run build` y repetir
desde `nodia-server` con
`node test/business-ecommerce-storefront-cache.integration.mjs`.
El fixture levanta PostgreSQL, almacenamiento y el runtime en
loopback y elimina los recursos descartables de la ronda.
`npm run test:build` en vitrina comprueba el handler compilado y
la caché, incluido el retiro durante la lectura desde disco.

Con Node.js 24.22.2 pasaron el tipado, lint y build de vitrina, sus
29 pruebas unitarias y las ocho pruebas del runtime compilado.
Server compiló con su verificación de conocimiento. Pasaron las
integraciones del catálogo, de caché A/B y del flujo editorial anterior.
La suite completa de Server registró 7079 pruebas exitosas y una
omitida. Se ejecutó con seis workers y `--testTimeout=15000`
para la ronda local.

El laboratorio califica la caché controlada del origen. La carga del
VPS con tráfico comercial, DNS/TLS externo y caché de HTML en el CDN
se califican con el dominio piloto.

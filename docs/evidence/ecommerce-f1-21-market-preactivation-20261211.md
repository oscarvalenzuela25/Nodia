# EC-F1-21 — QA de Market antes de activar el piloto

Ronda del 2026-12-11, de 02:05 a 02:07 en America/Santiago. Se usó el
candidato de `development` `6fc55a9951f5e99c3d0b3148639081d913108fa3`.
Server se compiló con Node 24.22.2 y se probó con PostgreSQL 16.15
descartable, con la migración `1794370000000` aplicada. Los activos
compilados de Client y del runtime de la vitrina corresponden a las
mismas fuentes de F1-19. El candidato añade el exportador estático.
[CI integrado](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48714493089).

Una sesión sintética `super_admin` operó Market en Edge 158.0.4370.61.
Las visitas a Almacén Naranjo y Casa Bruma se hicieron en un contexto
separado. Cada tienda publicó y activó su revisión editorial 1 antes de
los casos de catálogo.

## Recorrido desde Market con caché caliente

| Caso | Acción y recibo | Resultado público |
| --- | --- | --- |
| ECO-38 · Publicar | En Market → Ecommerce se publicó el borrador de Pan de molde. El POST devolvió `201`. | `/productos/pan` pasó de `404` a `200` y entró al sitemap de Naranjo. Mostró $2.290, cargó su imagen y pasó de miss a hit. El mismo slug de Bruma mostró su propia Bandeja de madera a $24.990. Su host rechazó el derivado de Naranjo. |
| ECO-39 · Cambiar precio | En Market → Productos se abrió Actualizar para `pan-500` y se cambió el precio de venta de 2.290 a 2.790. El PUT de Producto devolvió `200`. | La ficha ya publicada del mismo slug y su catálogo mostraron $2.790. Bruma conservó su precio de $24.990 y el hit. |
| ECO-40 · Retirar | Desde Medios y publicación se confirmó el retiro con la ficha en caché a $2.790. El POST devolvió `200` con estado `withdrawn`. | La ficha y su derivado devolvieron `404`. El sitemap excluyó la ruta. El SKU siguió disponible en Productos a $2.790. Bruma conservó ficha, imagen, precio y hit. |

Los bootstrap públicos de ambas tiendas devolvieron
`acceptsNewOrders=false` en borrador, publicación, cambio de precio y
retiro. La vitrina de visitante presentó el precio y la disponibilidad
sin controles de compra. La salida HTML conservó el canónico por tienda
y la directiva `noindex` de la ronda sintética.

## Exportación por revisión

El exportador leyó el mismo laboratorio inmediatamente después de cada
operación del navegador. Los ocho paquetes quedaron en
`.tmp/ec-f1-21-browser/packages`. Los números corresponden a documentos
regenerados, reutilizados y retirados.

| Estado | Revisión Naranjo | Regenerados | Reutilizados | Retirados |
| --- | --- | ---: | ---: | ---: |
| Borrador | 9 | 13 | 0 | 0 |
| Publicación | 10 | 6 | 8 | 0 |
| Cambio de precio | 11 | 6 | 8 | 0 |
| Retiro | 12 | 5 | 8 | 1 |

El último paquete de Naranjo excluyó `productos/pan.html`, su único
derivado y la entrada correspondiente en sitemap. El retiro descartó la
ruta de las cachés de documentos. Los paquetes de Bruma conservaron los
mismos SHA-256 por archivo y la revisión 6. Tras cada cambio en A, Bruma
reutilizó nueve documentos.

Las capturas locales son `output/playwright/ec-f1-21-market-sku-price.png`,
`ec-f1-21-storefront-price.png` y `ec-f1-21-market-withdraw.png`. Las
miniaturas privadas del almacenamiento S3 sintético devolvieron errores
de conexión en Market. El derivado público del producto se decodificó
durante la publicación y devolvió `404` tras el retiro. El cierre de
sesión devolvió `204`. Se retiraron los recursos, puertos, credenciales
y sesiones creados para el laboratorio.

## Dominio estable y activación

La apertura estable sigue pendiente. Client y Server productivos
continúan en `a9dc7c5cf` y el bootstrap de Ecommerce devuelve
`404 Cannot GET`. La configuración editorial requiere identificar al
negocio real y sus SKUs autorizados. El CD de `development` entrega una
captura sintética por build. La entrega estable debe consumir las
revisiones de Market y comprobar el retiro en las URLs vigentes e
históricas antes de publicar el catálogo real.
[Release productivo](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48230629247/artifacts/16250580234) ·
[Verificación y corte](../features/nodia-ecommerce/implementation/verification-and-rollout.md#estado-previo-al-corte-del-piloto).

El dominio estable conservó el despliegue `e158ff6d` y el SHA-256
`2bd6e3930f57346616fd3723a5ee1a9dd6acd6ee479848593dad1dc715ce38f6`
de Inicio. El preview generado por el CD automático conservó
`62de7a69`. Ambos sirvieron `noindex` y devolvieron `404` en
`/carrito` y `/checkout`. Los dos previews sintéticos por hash
seguían disponibles tras cambiar el alias, lo que obliga a calificar
por separado el retiro en el carril estable.
[Estable](https://nodia-ecommerce-pilot.pages.dev/) ·
[Preview del candidato](https://62de7a69.nodia-ecommerce-pilot.pages.dev/) ·
[Alias y retención de Pages](https://developers.cloudflare.com/pages/configuration/preview-deployments/#preview-aliases).

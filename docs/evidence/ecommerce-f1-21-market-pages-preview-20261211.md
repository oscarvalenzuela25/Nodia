# EC-F1-21 — Revisiones de Market en los previews de Pages

Ronda del 2026-12-11 en America/Santiago. Market y Server se probaron
con el candidato de `development` `6fc55a9951f5e99c3d0b3148639081d913108fa3`,
Node 24.22.2 y PostgreSQL 16.15 descartable. Ambos negocios se
aprovisionaron con los mismos builds y distinta configuración de
tienda, marca, catálogo y host. El conector leyó la proyección pública
del Server de prueba y entregó cada revisión al preview correspondiente
en `nodia-ecommerce-pilot`. Se usó una sola sesión sintética
`super_admin` para emitir las mutaciones en Market y Edge
158.0.4370.61 en un contexto anónimo para verificar el resultado.
[CI del candidato](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48714493089) ·
[Operación del conector](../../ops/ci/README.md#revisiones-de-market-en-preview).

## Publicación y precio

Las dos tiendas usaron deliberadamente el mismo slug `/productos/pan`.
En borrador, la ficha devolvió `404` y estaba ausente del sitemap.
Después de cada publicación y cambio de precio, el alias y el hash
vigente coincidieron en revisión, título, precio, imagen y URL
canónica. El otro alias mantuvo su revisión y contenido. Cada cambio
de precio salió de Actualizar en Market → Productos. La publicación
y el retiro se ejecutaron en Market → Ecommerce.

| Tienda | Borrador | Publicación de ficha | Cambio de precio |
| --- | --- | --- | --- |
| Almacén Naranjo | Rev. 9 · `ac283e74` | POST `201` · Pan de molde · $2.290 · rev. 10 · `408bad5a` | PUT `200` · $2.790 · rev. 11 · `c39eea41` |
| Casa Bruma | Rev. 5 · `d2d032ef` | POST `201` · Bandeja de madera · $24.990 · rev. 6 · `77610383` | PUT `200` · $27.990 · rev. 7 · `69b19063` |

## Retiro con caché caliente

El primer retiro de Naranjo originó la revisión 12. Su hash
`6dfd6051` devolvió `404` en ficha e imagen. El alias mostraba el
marcador de la revisión 12 y el sitemap ya excluía la ficha. La
solicitud normal a la ficha continuaba devolviendo el Pan de molde a
$2.790 con `200`, `CF-Cache-Status: HIT` y
`Cache-Control: public, s-maxage=604800` desde SCL. La URL exacta
del medio también devolvió `200 HIT`. Las pruebas con parámetro de
diagnóstico devolvieron `404`; la comprobación de retiro se hizo
con las URL originales sin parámetros.

El conector volvió a exportar la revisión 12 en el hash `53568cdf`.
El paquete añadió reglas exactas de Pages para cada URL retirada.
El GET de la ruta original devuelve `302` a un destino reservado
del mismo host que devuelve `404`. El destino jamás entra al
sitemap. El recibo espera que la ficha y el medio retirados pasen
esta comprobación tanto en el alias como por hash. El contenido
retirado permanece excluido de los paquetes sucesivos mientras no se
publique de nuevo en esa misma ruta.
[Entrega y retención de Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/#asset-retention) ·
[Reglas estáticas de Pages](https://developers.cloudflare.com/pages/configuration/redirects/).

| Tienda | Retiro desde Market | Alias y hash vigente, ficha e imagen | Hashes anteriores |
| --- | --- | --- | --- |
| Almacén Naranjo | POST `200` · `pan-500` sigue en Productos · rev. 12 · `53568cdf` | `302` al mismo host, luego `404` | `ac283e74`, `408bad5a`, `c39eea41`, `6dfd6051` devuelven `404` |
| Casa Bruma | POST `200` · `bandeja` sigue en Productos · rev. 8 · `c2cd99d5` | `302` al mismo host, luego `404` | `d2d032ef`, `77610383`, `69b19063` devuelven `404` |

En los siete hosts previos se comprobó el `404` de Inicio,
marcador, ficha y URL del medio retirado. La comprobación de Bruma
mantuvo Naranjo en la revisión 12. Los dos sitemaps vigentes
excluyeron la ficha. Los cuatro orígenes vigentes conservaron
`noindex`, `acceptsNewOrders=false` y `404` en `/carrito` y
`/checkout`. No aparecieron controles de compra en las fichas
publicadas.
[Preview de Naranjo](https://ec-f1-21-naranjo.nodia-ecommerce-pilot.pages.dev/) ·
[Preview de Bruma](https://ec-f1-21-bruma.nodia-ecommerce-pilot.pages.dev/).

El conector elimina sólo despliegues anteriores de su propio registro,
sin forzar la eliminación de aliases. La ronda retuvo los hashes
vigentes de ambos previews para inspección. El alcance del ensayo son
estos dos canales sintéticos, con el origen de prueba en loopback.
El dominio estable requiere un corte propio con el negocio y el
catálogo autorizados. [EC-F1-21](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-21--habilitar-las-tiendas-del-piloto).

## Verificación final y limpieza

Pasaron 216 pruebas de `ops/ci`, con 12 omitidas por la suite, y las
14 pruebas del runtime compilado de Ecommerce. La regresión del
conector cubre un marcador nuevo con una URL retirada aún en
`200`, la comprobación de todos los hashes previos afectados y la
verificación de bytes al volver a publicar una ruta retirada.

El dominio estable conservó `e158ff6d` y el SHA-256 de Inicio
`2bd6e3930f57346616fd3723a5ee1a9dd6acd6ee479848593dad1dc715ce38f6`.
El CD automático de F1-20 conservó su preview `62de7a69`. Los
punteros remotos conservaron `6fc55a99` en `development` y
`a9dc7c5cf` en `master`. [Dominio estable](https://nodia-ecommerce-pilot.pages.dev/) ·
[Entrega automática de F1-20](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48716737227).

El conector terminó con código `0` y liberó su bloqueo. Cerrar sesión
en Market devolvió `204`. La limpieza comprobó la ausencia de
puertos, contenedores, redes, volúmenes y credenciales de la ronda.
Los resultados de navegador y de las URLs quedan en
`.tmp/ec-f1-21-pages-market/browser-summary.result.json` y
`.tmp/ec-f1-21-pages-market/final-url-proof.json`. Las capturas
`ec-f1-21-pages-*-price.png` y `ec-f1-21-pages-*-alias-404.png`
quedan en `output/playwright/`.

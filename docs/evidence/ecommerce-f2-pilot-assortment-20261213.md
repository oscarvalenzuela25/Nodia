# EC-F2-04 y EC-F2-06 — Colecciones y filtros con el surtido de prueba

Ronda del 2026-12-13 en America/Santiago. La rama
`codex/nodia-ecommerce-f0-implementation` quedó alineada con
`development` en `54b1bbf06bf8b6fd5fa4e7fcda73259575a01c00`.
Se usaron Server NestJS, PostgreSQL 16.15 descartable, Redis y el renderer
SSR reconstruido en Windows con Node 24.22.2. El módulo de Server y el
manifiesto PWA de Market coincidieron con CI. El SSR local tuvo su
propia huella y Market usó la versión `33ec0f18ec1cef8c0a54fa9b` del
artefacto de esa revisión. Hubo un solo administrador sintético en
Edge 159 en modo headless. Nest emitió su sesión mediante el flujo Google simulado del
laboratorio y la vitrina se abrió desde un contexto visitante independiente.
[Artefacto de Market](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49070420505/artifacts/16657942161).

## Surtido y resultados

Almacén Naranjo tuvo las siete fichas, ocho SKUs y cuatro categorías
del perfil sintético. Arroz, lavalozas y champú aparecieron en Productos
y en sus categorías. El té apuntó a la misma ficha desde Abarrotes y Bebidas.
Casa Bruma tuvo dos fichas, tres SKUs y dos categorías y compartió el slug
`para-la-once` para comprobar el ámbito de la tienda. Se añadieron 25 fichas
auxiliares de catálogo fuera de las colecciones para probar paginación.
[Perfil sintético](../features/nodia-ecommerce/implementation/storefront-pilot-profile.md).

En **ECO-F2-01**, el borrador devolvió `404`. Market mostró cuatro
miembros elegibles y respondió `201` al publicar. Productos enlazó
**Para la once** y la vitrina mostró Pan de molde, Té negro en bolsitas,
Leche entera y Jugo de naranja en ese orden. Guardar una permuta y un
nuevo slug conservó el orden y la ruta vigentes. La republicación con
caché caliente puso primero al té y actualizó el sitemap. El slug
anterior redirigió con `308` a la colección vigente.

| Combinación en Para la once | Resultado observado en ECO-F2-03 |
| --- | --- |
| Conteo de Marca y Presentación | Campo Claro contó dos fichas. 500 mL contó una y 1 L contó dos. |
| Campo Claro y 1 L | Sólo Leche entera, con enlace al SKU de 1 L y precio de prueba CLP 1.490. |
| Campo Claro o Valle Seco, junto con 1 L | Leche entera y Jugo de naranja, en orden editorial. |
| 500 mL o 1 L | Dos fichas. La leche apareció una sola vez. |
| Horno Sur y 1 L | Cero resultados con ambos filtros removibles. Al quitar Presentación volvió el pan. |

En **ECO-F2-02**, la ficha mostró la marca y la presentación del SKU
seleccionado. Con `es-CL`, la faceta y la ficha decimal mostraron
`1,25 L`. Los
valores de `1 kg` y `1000 g` coincidieron en una opción de masa y
`1 L` conservó su propia dimensión. Una ficha auxiliar mostró precio cero.
El cambio de etiqueta de Marca a Fabricante se mantuvo en borrador hasta
publicar los atributos. El término Campo Claro conservó su identidad.

En **ECO-F2-04**, marcar casillas mantuvo los resultados hasta aplicar.
Escape devolvió el foco y el diálogo se probó a 390 px y en escritorio.
El siguiente lote usó cursor sin cambiar la URL compartible. Al volver
desde la ficha se recuperaron el lote, los filtros y el foco. Publicar
una nueva revisión invalidó el cursor anterior con `409`. La vitrina
volvió al primer lote con los mismos filtros.

En **ECO-F2-05**, archivar con caché caliente retiró la colección
de la navegación y del sitemap. Tanto la URL vigente como su alias
devolvieron `404`. Casa Bruma mantuvo su colección con el mismo slug
en `200` con caché hit, una funda a CLP 14.990 y sus propias facetas
Material y Color. El cursor de Naranjo dio `400` al usarlo en Bruma.
El sitemap de Bruma conservó su propio ámbito.

El bootstrap de ambas tiendas indicó `acceptsNewOrders=false`. El
renderer respondió `404` en GET de carrito y checkout y `405` en
POST de checkout en ambas tiendas. El control SQL del laboratorio
registró cero pedidos.

## Verificaciones técnicas y corte estable

Pasaron tres integraciones con PostgreSQL sobre los builds de esta
revisión. Organización verificó borradores, publicación idempotente,
conflicto entre ediciones concurrentes y migración desde F1.
Descubrimiento verificó aislamiento, facetas normalizadas y condiciones
sobre el mismo SKU. La regresión de catálogo público verificó la
compatibilidad con F1. Las tres suites focalizadas de Market sumaron
siete pruebas. La vitrina pasó tipos, lint, 63 pruebas unitarias y
24 del build SSR. La medición de carga sigue disponible en la
[primera ronda de F2](ecommerce-f2-first-catalog-20261212.md).

La prueba automatizada concentró dos ráfagas en el origen de laboratorio.
La primera apertura tras publicar devolvió `503` en el renderer y Nest
registró `policy=burst`. La misma colección respondió `200` al
repetir la lectura. La prueba continuó con pausas de 11 segundos entre bloques y los
límites por defecto.

En el dominio estable, Inicio y Productos respondieron `200`.
La colección de prueba, carrito y checkout devolvieron `404`.
GET y HEAD de carrito y checkout estuvieron bloqueados y las lecturas
conservaron `noindex`. El SHA-256 de Inicio coincidió con el registrado
tras el PR #218 (`2bd6e3930f57346616fd3723a5ee1a9dd6acd6ee479848593dad1dc715ce38f6`).
La publicación se ejercitó sólo en laboratorio. Las compras siguen
deshabilitadas y el corte estable sigue en pausa.

## Cierre del laboratorio

La ronda de catálogo cerró el navegador y retiró sus contenedores, red,
listeners y credenciales efímeras. El lector de cierre falló al resolver
el host `.localhost` fuera del navegador. Se repitió el cierre por loopback
con el mismo release y una base fresca con dos tiendas vacías. Market
devolvió `204` al cerrar sesión y Nest rechazó el token revocado con
`401`. El número de sesiones activas pasó de uno a cero, sin pedidos.
El bootstrap mantuvo `acceptsNewOrders=false` antes y después en ambos hosts.
El recibo consolidó 72 comprobaciones y registró cero recursos de ensayo
pendientes tras la segunda retirada
(`.tmp/ec-f2-pilot-20261213/qa-verified-summary.json`).

El surtido autorizado del comercio piloto queda pendiente de
confirmación según EC-00.2. Las capturas de laboratorio están en
`output/playwright/ec-f2-pilot/` fuera de Git.
[Plan y estado](../mvp/118-nodia-ecommerce-research-plan.md#7-decisiones-pendientes-y-primer-paso) ·
[Suite F2](../QA/nodiaEcommerce.md#descubrimiento-de-catálogo--ec-f2-04-y-ec-f2-06).

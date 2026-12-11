# EC-F0-03 — Prerender, SSR y margen del VPS

**Decisión para F1.1.** Generar el HTML de las rutas indexables al
publicar y regenerar sólo las que cambien. Servir desde Nginx en el
VPS actual. Cloudflare Free cachea primero los assets versionados.
La caché de HTML en el CDN se habilita cuando los dos dominios de
piloto acrediten vigencia y retiro.
[Contrato de render y SEO](../features/nodia-ecommerce/implementation/storefront-seo.md) ·
[Viabilidad de despliegue](../features/nodia-ecommerce/implementation/deployment-feasibility.md).

## Entorno y alcance

Verificación del 2026-12-08 en `codex/nodia-ecommerce-f0-implementation`,
base documental `d0df6271a` y Server compilado de `7d3be2501`.
Se recreó EC-F0-01 y se sembraron Almacén Naranjo y Casa Bruma con
la API de Negocios. La proyección candidata enlaza negocio y tienda
del fixture de EC-F0-02 con PostgreSQL 16.15. Sumó los mismos slugs
y SKU, distintos precios, portada y moneda, y 24 o 240 productos
publicados por tienda.
[Base de laboratorio](ecommerce-f0-01-baseline-20261208.md) ·
[Fixture de ámbito](ecommerce-f0-02-scope-and-domains-20261208.md).

Se ejecutó una sola build de producción de React Router Framework
Mode 8.3.0, Vite 8.2.1, React 19.2.8, MUI 9.3.1 y Emotion 11.14.0.
Ambos carriles usaron el mismo adaptador, proyección y assets. Los
procesos corrieron en el filesystem Linux del contenedor con Node
24.22.2, límite compartido de 2 vCPU y 1.536 MiB. El laboratorio
usó HTTPS local y caché HTTP en memoria con idéntico ámbito e
invalidación selectiva para los dos carriles. La prueba de capacidad
del VPS fue una lectura independiente.

## SEO técnico

- **14 respuestas HTML idénticas byte a byte** entre prerender y SSR.
  Se contrastaron Inicio, catálogo, categoría, página 2, ficha,
  variante y agotado en ambos hosts. El HTML inicial incluyó título,
  descripción, encabezado y canonical de cada dominio. Ficha y variante
  conservaron canonical base, `ProductGroup`, `Product` y `Offer`
  con moneda y disponibilidad coherentes. La imagen principal tenía
  prioridad de carga y dimensiones explícitas. La página 2 tuvo
  canonical propio y el agotado mantuvo `200` y `OutOfStock`.
- `robots.txt` y `sitemap.xml` respondieron `200` por dominio. El
  sitemap incluyó URLs públicas y omitió búsqueda, borradores, retirados
  y parámetros de variante. La búsqueda devolvió `200` con `noindex`
  y `no-store`. El slug anterior redirigió con `308`. Borrador,
  retiro y ruta inexistente respondieron `404`.
- Con la proyección detenida, la ficha preparada siguió dando
  `200` mientras la revisión estaba activa. Un SSR sin copia dio
  `503`. Los documentos públicos carecieron de `Set-Cookie`.
  Los casos de caché de sesión, carrito, pedido, preview, retorno de
  pago y error por actor usaron fixtures HTTP privados con
  `no-store` y bypass. Los módulos comerciales quedan para sus tickets.

La verificación corresponde al HTML y las señales rastreables del
prototipo. El índice y las impresiones se medirán con la tienda
autorizada en Search Console.
[Google y JavaScript](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics) ·
[Marcado de variantes](https://developers.google.com/search/docs/appearance/structured-data/product-variants).

### Navegador móvil

Chromium 158 ejecutó 24 navegaciones de variante en los dos modos,
seis por modo y estado de caché del navegador. Perfil de 390 × 844,
DPR 3, CPU ×4, latencia de 150 ms y bajada de 1,6 Mb/s. El servicio
de caché compartida ya estaba caliente en 5 de las 6 aperturas
frías de prerender y en 4 de las 6 de SSR. Las 12 recargas fueron
hits compartidos.

| Mediana de la prueba móvil | Prerender | SSR con caché |
| --- | ---: | ---: |
| TTFB con navegador frío | 151,75 ms | 151,45 ms |
| LCP con navegador frío | 470 ms (464–564) | 476 ms (460–488) |
| LCP con navegador caliente | 226 ms | 226 ms |
| CLS | 0 | 0 |
| JS transferido en frío | 400.656 B | 400.656 B |
| Imagen transferida en frío | 415 B | 415 B |

Las recargas usaron la copia local del JavaScript. El cuerpo de
la imagen SVG de prueba pesó 115 B. Cuatro aperturas sin JS
mostraron encabezado, canonical y `ProductGroup` válidos. Cuatro
pruebas de teclado abrieron la variante de 500 g y ubicaron el foco
en la oferta. Event Timing entregó una muestra de 16 ms por modo,
insuficiente para comparar INP. Los cuatro recorridos de catálogo
pasaron de Inicio a Catálogo, categoría, página 2 y ficha con 20
respuestas de documento `200`, sin peticiones `.data` o de catálogo
a la API ni errores de hidratación observados. Se usaron orígenes
distintos de Client y perfiles con service workers bloqueados.

## Carga por lectura

3.216 solicitudes indexables distribuidas en 24 rondas, con tres
repeticiones por tamaño, modo y estado de caché. Ocho clientes
concurrentes, mismos hosts y rutas, orden alternado. Fría significa
caché HTTP vacía con el proceso ya iniciado. Caliente repite la
misma lista y conserva archivos y entradas. El TTFB corresponde a
loopback HTTPS. Cada celda temporal usa la mediana de las tres rondas.

| Productos por tienda | Modo y caché | Solicitudes por ronda | TTFB p50 / p95 en ms | Rango de p95 en ms | CPU entrega + proyección en ms | Renders / API / SQL | Archivos leídos |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 24 | Prerender fría | 60 | 2,03 / 2,70 | 2,49–23,02 | 27,96 + 0,19 | 0 / 0 / 0 | 60 |
| 24 | SSR fría | 60 | 11,69 / 19,02 | 18,79–101,72 | 132,26 + 27,24 | 60 / 60 / 60 | 0 |
| 24 | Prerender caliente | 60 | 1,23 / 2,11 | 1,78–3,15 | 9,35 + 0,14 | 0 / 0 / 0 | 0 |
| 24 | SSR caliente | 60 | 1,19 / 2,49 | 1,16–2,51 | 9,36 + 0,26 | 0 / 0 / 0 | 0 |
| 240 | Prerender fría | 208 | 1,64 / 2,04 | 1,84–2,52 | 70,35 + 0,18 | 0 / 0 / 0 | 208 |
| 240 | SSR fría | 208 | 9,15 / 19,29 | 12,20–20,09 | 367,08 + 140,96 | 208 / 208 / 208 | 0 |
| 240 | Prerender caliente | 208 | 0,77 / 1,54 | 1,49–1,98 | 21,53 + 0,18 | 0 / 0 / 0 | 0 |
| 240 | SSR caliente | 208 | 0,84 / 1,96 | 1,95–2,76 | 21,39 + 0,19 | 0 / 0 / 0 | 0 |

La CPU mide dos procesos Node del ensayo. PostgreSQL se contabiliza
por consultas. Para la muestra grande, el proceso de entrega estática
quedó en 81,8 MiB RSS y el SSR en 257,7 MiB al terminar las rondas.
Estos procesos sirven para comparar el carril. En el VPS, el carril
estático usa Nginx y el proceso de React se inicia para publicar.

La prueba con Nginx 1.28.3 real atendió 12 peticiones desde disco
con `upstream=-`. Ambas tiendas sirvieron sus fichas y sitemaps.
Al retirar A y recargar la configuración, A dio `404` y B conservó
su documento. El alias de B redirigió al canónico HTTPS. El contenedor
tenía los procesos de Nginx y cero renders de React durante esas lecturas.

## Publicación, retiro y latencia del POS

| Caso | Rutas renderizadas | Reutilizadas | Retiradas | Artefactos nuevos y tiempo observado |
| --- | ---: | ---: | ---: | --- |
| Alta con 24 productos por tienda | 35 por tienda | 0 | 0 | 253–255 KiB de documentos por tienda, 0,87–0,88 s por lote. |
| Alta con 240 por tienda | 286 por tienda | 0 | 0 | 2,18–2,19 MiB de documentos por tienda, 1,28–1,30 s por lote. |
| Precio, portada, categoría y orden en A grande | 42 | 245 | 0 | 502 KiB nuevos. La revisión estática se hizo visible en 0,92 s desde el commit. SSR activó la revisión en 7,43 ms y renderizó las rutas frías al recibirlas. |
| Saldo con la misma disponibilidad pública | 0 | 287 | 0 | Cero documentos nuevos. El arranque del proceso consumió 0,76 s, por lo que conviene descartar estos eventos antes de iniciar el generador React. |
| Evento duplicado y revisión atrasada | 0 en ambos | 287 | 0 | Se conservaron el contenido y el puntero vigente. |
| Retiro del producto y su portada | 3 | 279 | 5 | 40,5 KiB nuevos. Ficha, variantes y medio quedaron fuera de entrega. Se corrigió el sitemap. |

El lote inicial grande tuvo un pico de 224,9 MiB RSS, con 1,84 s
de CPU del proceso completo. El cambio de A tuvo un pico de 212,8
MiB y 1,32 s de CPU. La regeneración cobra ese trabajo al publicar.
Agrupar cambios por tienda conserva el beneficio cuando hay muchas
ediciones. Durante el cambio A, B conservó su copia caliente.

Otro recorrido contrastó 262 respuestas con SSR fresco durante
publicaciones y retiradas. Los nuevos publicadores y lectores del
manifiesto recuperaron su estado desde disco. Una purga demorada se ensayó
reteniendo las entradas previas en memoria. El origen consultó el
manifiesto vigente antes de permitir un hit y devolvió `404` para
ficha, medio y host retirados. Este resultado acredita almacenamiento
local y un publicador. La invalidación distribuida del CDN se mide
por separado durante adopción.

La prueba concurrente leyó 280 documentos estáticos y activó una
publicación en 960 ms. Registró una consulta SQL del generador y cero
renders del carril de lectura. Se hicieron 15 consultas al POS real
de laboratorio y 15 a la API base por escenario, todas `200`.

| Señal | Control p50 / p95 | Lecturas y publicación p50 / p95 | Muestra dentro de la publicación |
| --- | ---: | ---: | ---: |
| Listado autenticado de ventas POS | 13,08 / 45,01 ms | 13,35 / 34,24 ms | 14,29 ms |
| API base | 1,12 / 2,43 ms | 1,17 / 2,49 ms | 1,48 ms |

Esta muestra acotada confirma coexistencia en el fixture. El p95 con
15 observaciones corresponde al máximo de la muestra. La primera
pasada POS importó y arrancó también el benchmark HTTP. Se corrigió
el entrypoint, se recrearon los procesos y la repetición confirmó
que las dos lecturas cayeron dentro de la publicación medida.

## VPS actual y carril de adopción

Lectura SSH del 2026-12-08 a las 20:17 CLST en el VPS existente de
Truobox. **4 vCPU, 7,75 GiB totales, 6,13 GiB disponibles**, 0,58 GiB
libres sin contar memoria recuperable y sin swap. API, worker y Nginx
estaban activos. Las 139 muestras del día UTC registraron un mínimo
de 6,03 GiB disponibles. El filesystem de `/var` tenía 20,71 GiB
disponibles y 83 % de ocupación. El momento de lectura tenía poca carga.
[Memoria disponible en Linux](https://www.kernel.org/doc/html/latest/filesystems/proc.html#meminfo).

El ensayo anterior de **27 páginas** sí se ejecutó en ese VPS con un
25 % de un núcleo y un límite de 192 MiB. Usó 74,2 MiB de pico y
1,29–1,31 s por lote. El lote de React Router comparado aquí fue local.
Para el piloto, conservar el plan, un trabajo de regeneración a la
vez, un límite inicial de 512 MiB para calificar el generador integrado
y rotación de revisiones de documentos. Medir tiempo de cola, CPU,
latencia de API/POS y disco antes de ampliar tiendas y surtido.
[Referencia del ensayo previo](../features/nodia-ecommerce/implementation/deployment-feasibility.md#ram-del-vps-y-ensayo-de-regeneración).

Cloudflare requiere una regla de elegibilidad para el HTML. Para el
primer corte, cachear en Cloudflare los recursos con hash y mantener
HTML revalidable desde Nginx. Al probar caché de documentos, conservar
host, paginación y variante en la clave. Medir publicación y retirada
en los dos dominios con `CF-Cache-Status`, `Age` y purga por URL.
La copia del navegador tiene su propia vigencia. La retirada rápida
prima sobre ahorrar una lectura de archivo.
[Comportamiento por defecto](https://developers.cloudflare.com/cache/concepts/default-cache-behavior/) ·
[Claves](https://developers.cloudflare.com/cache/how-to/cache-keys/) ·
[Purga y caché del navegador](https://developers.cloudflare.com/cache/how-to/edge-browser-cache-ttl/set-browser-ttl/).

## Reproducción y huellas

1. Recrear el laboratorio EC-F0-01 y sembrar los negocios con
   `.tmp/ec-f0-03/base-fixtures/run.ps1 -Mode seed`.
2. Compilar el paquete de ensayo en `.tmp/ec-f0-03/render/` con el
   lockfile observado. Ejecutar `runner/start.ps1 -Action Start`.
   La carga y las dependencias se copian al filesystem del contenedor
   para que la medición de Node use almacenamiento Linux.
3. Dentro de `nodia-ec-f0-03-runtime` ejecutar
   `node /app/probe/runner/benchmark.mjs run`. En el worktree ejecutar
   `runner/verify-pos.ps1` bajo `.tmp/ec-f0-03/`. Sus resultados quedan
   bajo `results/`.
4. Ejecutar los controles del publicador y del origen Nginx bajo
   `.tmp/ec-f0-03/publish/`. Para Chrome usar el mapeo a loopback y
   la clave de prueba de `browser.config.json` con
   `render/browser-bench.ps1`.
5. Cerrar Chromium y detener los servicios de EC-F0-03 y EC-F0-01
   con `-Action Stop`. Se verificó el retiro de los contenedores,
   la red y los dos volúmenes identificados. Los archivos de
   entorno y la clave TLS de prueba se retiraron. El arnés y sus
   resultados permanecen en `.tmp/ec-f0-03/`.

| Evidencia local | SHA-256 |
| --- | --- |
| `results/benchmark.json` | `67a03f58f01f40362bf7e1c971344c20ce14112dbf3fcd1c178e010be501e021` |
| `results/mixed.json` | `709b82ac49f21b106f0168debb488979d4ac9616a1a17d5cdeeb848b51d0e63b` |
| `results/pos-control.json` | `c9308392c916c7f61abdd07e9c942525b747e4f82bbfc82e98eda070c2a8ace8` |
| `results/pos-concurrent.json` | `2ceb4e7fc3344ab1967583a10c7a092d0c37cd735f4c73194f1cbd97c482e440` |
| `publish/real-results.json` | `eda5beebfde59af500f80454fed261e0bd625600f598086ac4e6a1d664f5996d` |
| Recibo de Nginx | `d83483d22f9117d609c06c660836f35caf6341b2625e47cd5b5c83a749f7743a` |
| `render/browser-bench.json` | `657617945296cf84efd88d997035fe52c1e07dcc4d33a13d10b26bb153f04630` |
| `render/browser-catalog-flow.txt` | `004d9433bac97f78bbae238dddd2b7ba14dc6b57377ec7608018916663666188` |
| `render/build/server/index.js` | `b08f4fab02d34a6d0417be4f75d419d6b70f0f2fb53a401a7bb998b7c78f0f9d` |
| `vps/snapshot.txt` | `e689b76648729ca9d94f629de3353139b5610b1d3ea5015a6cb07a79a00a2985` |

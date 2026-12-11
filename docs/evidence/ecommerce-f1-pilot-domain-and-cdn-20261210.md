# F1.1 — Dominio de prueba y CDN en Cloudflare Pages

Ronda del 2026-12-10 con **Almacén Naranjo**, comercio sintético.
La decisión del usuario fue usar un dominio de Pages para la primera
prueba pública. El proyecto independiente es `nodia-ecommerce-pilot`
y su rama de despliegue es `piloto`. La URL estable muestra la captura
del catálogo. La URL del despliegue conserva una referencia al archivo
publicado. [Vitrina de prueba](https://nodia-ecommerce-pilot.pages.dev) ·
[Recibo del despliegue](https://e158ff6d.nodia-ecommerce-pilot.pages.dev).

## Catálogo entregado

Se preparó con la revisión `72cf8d74f` de la vitrina, Node.js 24.22.2,
Server compilado y PostgreSQL 16 descartable. En esa base se publicaron
las fichas y la revisión 2 de contenido y se asignó el hostname de
Pages para generar sus URLs canónicas. El SHA-256 de
`build/server/index.js` fue
`c9190dd700286cdfa77c7b96a4efc06eb31ee601027b75c910f82b760e71993f`.
El paquete comprobado incluyó 35 archivos y 845.568 bytes, seis
documentos de la vitrina, cuatro imágenes de muestra, CSS, módulos
de la build, sitemap y la página estática de error `404`. Se contrastaron los hashes antes de subir y se verificó
que el paquete carecía de la clave de render y el HTML de la URL
interna de la API.

La entrega usó Direct Upload de Pages con Wrangler 4.170.0. Su
delegación inicial al comando de Workers falló sin crear un
proyecto. Se creó y publicó con la opción `--force` que ofreció el
diagnóstico de Wrangler para usar Pages. El paquete publica archivos
estáticos dentro de los límites de Free. Cloudflare documenta como
gratuitas las solicitudes a archivos de Pages que no ejecutan
Functions. [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) ·
[Límites de Pages](https://developers.cloudflare.com/pages/platform/limits/) ·
[Tarifa de recursos estáticos](https://developers.cloudflare.com/pages/functions/pricing/#static-asset-requests).

## Dominio y TLS

| Prueba pública | Resultado |
| --- | --- |
| Resolución del dominio de prueba | Dos respuestas A y dos AAAA del resolver de la ronda. |
| HTTPS y redirección | Certificado válido para el hostname, emisor Let's Encrypt y TLS 1.3. HTTP devolvió `301` a HTTPS. |
| Rutas y URL canónica | `200` en Inicio, Productos, Bebidas, Leche entera, Té negro y Nosotros. Cada documento declaró la URL canónica del hostname estable. La URL del recibo también declaró ese canónico. |
| Visibilidad de la prueba | El HTML y la cabecera `X-Robots-Tag` declararon `noindex`. Sitemap con seis URLs, `robots.txt` accesible y `404` para rutas fuera de la captura. |
| Navegación en navegador | Edge abrió Bebidas por teclado y cambió la imagen principal con la miniatura en la ficha. A 390 px se abrió la ficha con JavaScript desactivado y sin desborde. El recorrido con hidratación no registró errores. |

Capturas locales en `output/playwright/`
`ecommerce-f1-pages-naranjo-1440.png` y
`ecommerce-f1-pages-naranjo-ficha-390.png`.
El laboratorio cerró Edge y retiró su base descartable. Quedó
disponible el despliegue público del proyecto de prueba.

## CDN y caché

Las respuestas públicas de Pages incluyeron `CF-Ray` y el servidor
Cloudflare. El JavaScript versionado `manifest-55edbc79.js` llegó
con `public, max-age=31536000, immutable` y el SHA-256 coincidió
con el archivo local. Una lectura condicional por su `ETag` devolvió
`304` y cero bytes de cuerpo. Al navegar de Inicio a Productos,
Edge reutilizó el recurso desde caché del navegador, con 4.667 bytes
decodificados y `transferSize=0`.

Los documentos HTML devolvieron
`Cache-Control: public, max-age=0, must-revalidate`. Los derivados JPEG
de muestra conservaron `private, no-store`. La ronda acreditó entrega
por Cloudflare y reutilización local de recursos. Las respuestas
observadas carecieron de `CF-Cache-Status` y `Age`, por lo que el
acierto de caché por centro de datos queda sin medir. La documentación
de Pages describe su caché incorporada y las cabeceras configurables.
[Entrega y caché de Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/#caching-and-performance) ·
[Cabeceras de Pages](https://developers.cloudflare.com/pages/configuration/headers/).

## Alcance de adopción

Este dominio acredita la vista de catálogo estática y el transporte
de prueba de Pages. La captura conserva un precio de muestra por ficha.
El selector de variantes y la búsqueda están fuera de los controles
de esta captura. La publicación y el retiro en directo, la resolución
por tienda desde Market, el TXT del dominio comercial y la vigencia
del catálogo y de los medios con caché corresponden a la adopción con
origen conectado. El dominio comercial seguirá la confirmación del
comercio y la prueba de control DNS/TLS. La comprobación A/B de retiro,
revisión y aislamiento quedó en el laboratorio con los dos negocios.
[Alcance de F1.1](../features/nodia-ecommerce/implementation/f1-scope.md) ·
[Adopción del comercio](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-21--habilitar-las-tiendas-del-piloto) ·
[Publicación y caché A/B](ecommerce-f1-07-08-editorial-storefront-20261210.md).

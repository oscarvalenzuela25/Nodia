# EC-F1-21E · Vitrinas de referencia en Cloudflare Pages preview

Ronda del 2026-12-12 en America/Santiago. El despliegue pertenece al
proyecto Direct Upload `nodia-ecommerce-pilot`, rama de Pages
`ec-f1-21e-reference`, ambiente `preview`. La API de Pages confirmó
`uses_functions=true` para `03f9ca0c-c380-4565-8745-150eb6e17732`.
Direct Upload usó Wrangler 4.170.0. El paquete partió del worktree
`codex/nodia-ecommerce-f0-implementation` con cambios locales
sobre `4b7c4d7ca`. El marcador del alias y del hash inmutable coincidió
en el SHA-256 `7ed1852fbfba18279208081b94fadf3511aa5526478d7b0b955ddd4cc8c68a83`
y declaró `acceptsNewOrders=false`.
[Alias del preview](https://ec-f1-21e-reference.nodia-ecommerce-pilot.pages.dev/) ·
[Marcador inmutable](https://03f9ca0c.nodia-ecommerce-pilot.pages.dev/ecommerce-reference-build.json).

Las Functions y los assets se sirvieron desde Cloudflare, con respuestas
observadas en SCL. Client usó el release PWA `f1dcbbe6916a9b953a6bd2c5`
en `http://market.ecommerce-lab.localhost:43241`. Server NestJS,
PostgreSQL 16.15 y Redis operaron en un laboratorio descartable de
loopback. Se usó Node 24.22.2 y Edge 159. El login de un único dueño
sintético `super_admin` usó el proveedor Google simulado y sesiones
reales de Server. Los datos de demo y privados se generaron para esta
ronda. El Worker no necesitó credenciales o conexión a Server.

## QA funcional y de borde

| Caso | Resultado |
| --- | --- |
| ECO-REF-09 · Bordes de preview | 22 verificaciones HTTP independientes en SCL. Inicio devolvió `302` a `/demo`. Los tres documentos respondieron GET y HEAD con `private, no-store`, `noindex, nofollow` y CSP. El navegador rechazó los tres iframes desde `http://127.0.0.1:43241`. El HTML directo carecía de catálogo antes y después de publicar. El hash inmutable sirvió el marcador y devolvió `404` en los visores. Robots cerró rastreo y los assets versionados conservaron caché inmutable. Carrito, checkout incluso por POST, ficha, sitemap y API en Pages devolvieron `404`. |
| ECO-REF-10 · Market demo | Publicar desde IndexedDB mostró catálogo e imagen Blob en Pages. Recargar recuperó la revisión. Desactivar y cambiar entre dos negocios limpió revisión, imagen y búsqueda entre pestañas. Un perfil independiente empezó vacío. Se comprobó el restablecimiento entre pestañas, la separación de Market de cuenta y el visor a 390 px. La demo anónima no hizo solicitudes a Server. |
| ECO-REF-11 · Vitrina privada | El dueño activó la tienda sin dominio comercial. La vitrina en Pages pasó de mantenimiento a catálogo vacío y luego mostró una ficha y su imagen protegida. Desactivar retiró los datos y revocó el Blob. Reactivar recuperó la publicación. El logout entre pestañas cerró el visor y el token anterior recibió `401` en catálogo y medios. Los visores no enviaron credenciales ni llamaron a API. Los escenarios se mantuvieron aislados y volver a normal persistió tras recargar. |
| ECO-REF-12 · CPU y corte estable | El proyecto conservó el despliegue productivo `e158ff6d-e8ed-4cf6-be67-1540b914be12` de `piloto`. Inicio de `ecommerce.nodia-tools.cv`, del host Pages del proyecto y del hash productivo conservó SHA-256 `2bd6e3930f57346616fd3723a5ee1a9dd6acd6ee479848593dad1dc715ce38f6`. Carrito y checkout estables quedaron en `404`. |

El recorrido funcional reunió 53 controles distintos en Edge y tres
pruebas adicionales de rechazo por CSP. Se observaron cero excepciones
JavaScript. Las 23 regresiones del build y las pruebas de Worker en
Workerd local también pasaron.

Un clic inicial de Pagos deshabilitados no mostró el aviso dentro de la
espera de Playwright. La continuación confirmó el aviso por teclado.
Una ronda nueva con un catálogo publicado volvió a probar con puntero
a 1440 y 390 px y mostró el aviso en ambos tamaños.

## CPU de la Function

La sesión de tail de Pages del despliegue
`03f9ca0c-c380-4565-8745-150eb6e17732` devolvió 88 trazas de GET de
la versión `c2cff224-4beb-4af2-b344-c67e44cb06db` de SCL. Cada GET
se emparejó con una traza única por origen, marcador de query, ruta,
estado HTTP y segundo de la cabecera `Date` de Pages. Esto abarcó
el intervalo de 13:32:19 a 13:34:06 de Santiago (16:32:19 a 16:34:06 UTC).
El tail reportó CPU y duración en milisegundos enteros.

| Ruta | Muestras | CPU p50 | CPU p95 | CPU máx. | Duración p95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| `/demo` | 24 | 4 ms | 5 ms | 6 ms | 6 ms |
| `/preview` | 24 | 2 ms | 4 ms | 5 ms | 5 ms |
| `/demo/scenario` | 24 | 2 ms | 4 ms | 5 ms | 4 ms |
| `/` | 8 | 0 ms | 0 ms | 0 ms | 0 ms |
| `/checkout` | 8 | 0 ms | 0 ms | 0 ms | 0 ms |

Las 88 respuestas devolvieron el estado HTTP previsto y ninguna
reportó `1102`. La latencia HTTP p95 de los tres visores fue
40, 23 y 25 ms, respectivamente.
[Tail de Pages Functions](https://developers.cloudflare.com/pages/functions/debugging-and-logging/).

La API GraphQL de Cloudflare, dataset
`pagesFunctionsInvocationsAdaptiveGroups`, registró 145 invocaciones
exitosas y cero errores para el script de preview durante la ventana
del 2026-12-12 de 13:25 a 13:34 de Santiago (16:25 a 16:34 UTC).
CPU p50 2,874 ms, p95 5,839 ms, p99 27,874 ms y p99,9 38,866 ms.
Los cuantiles son del script de preview en esa ventana, con salida de
microsegundos convertida a milisegundos.
[Métricas de Pages Functions](https://developers.cloudflare.com/pages/functions/metrics/).

## Limpieza y revisión

El alias de preview y su despliegue quedan accesibles para revisar las
entradas y sus cabeceras. Sin el Client de ensayo conectado, se muestran
las entradas sin catálogo. El corte estable queda en pausa.

Se cerraron los navegadores de ensayo y las sesiones de tail. Se revocó
la sesión restante del primer perfil sintético y se comprobó que
PostgreSQL quedó sin sesiones vigentes antes de eliminarlo. El cierre
de ambos laboratorios dejó cero listeners, contenedores, volúmenes y
redes del ensayo, y retiró sus archivos de credenciales.

Las capturas de la ronda están fuera de Git en
`output/playwright/ec-f1-21e/`, incluidas `02-demo-publicada.png` y
`06-vitrina-privada-movil.png`.

[Suite de QA](../QA/nodiaEcommerce.md#las-dos-vitrinas-en-pages-preview--ec-f1-21e) ·
[Contrato de referencia](../features/nodia-ecommerce/implementation/reference-template-and-demo.md#candidato-e-en-cloudflare-pages-preview) ·
[Operación del preview](../../ops/ci/README.md#vitrinas-de-referencia-en-pages-preview).

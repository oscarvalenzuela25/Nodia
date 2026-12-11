# EC-F1-21 — Preparación del release y de la entrega estable

Ronda del 2026-12-11, hora de Santiago. El usuario solicitó el
release de Client y Server y reservó la publicación del catálogo
hasta confirmar el negocio y los SKUs. El candidato de release
toma `master` `a9dc7c5cf` y promueve los cambios de Ecommerce F0 y
F1.1. Los workflows y scripts del CD productivo y el runtime de
Gemini coinciden con la base de `master`. Las doce migraciones de
Ecommerce corresponden a los timestamps `1794260000000` a
`1794370000000`. [PR de release](https://github.com/oscarvalenzuela25/Nodia/pull/210).

La primera ronda del PR pasó el build de Client y falló en la
comprobación del foco de **Reintentar** en la ficha de Producto.
El botón ya existía y el foco aún estaba en `body`. La prueba
ahora espera el foco efectivo antes de pulsar Enter y sigue
comprobando la recuperación en la misma URL. Pasaron los dos casos
focalizados con Node 24.22.2. [Primera ronda de CI](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48723527608) ·
[CI del ajuste](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48725687362).

El PR pasó CI en `adcca0253`. La promoción a `master` creó
`78694c9189bbbc55bf9869fb401714e51561ef48`. El CI de ese commit
seleccionó los artefactos para la entrega productiva.
[CI de master](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48727526306).

## Release productivo verificado

A las 03:43, hora de Santiago, CI de `master` y el CD
`48729664998` completaron con éxito para `78694c91`. CI descargó
el paquete Server desplegado de referencia y pasó el ensayo de
migraciones con los dos releases. El recibo de CD confirmó Server
y Client con estado `complete` para el mismo SHA. Client verificó
13 activos de PWA y el despliegue
`26405d28-a9e6-4c5a-ab60-c854c022497a`. [CD productivo](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48729664998) ·
[Recibo de entrega](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48729664998/artifacts/16493588297).

La inspección del VPS confirmó que `/opt/nodia/current` apunta a
`backend-78694c9189bb-e4f0e3bb5a51`, con API y worker activos.
El GET público de la API respondió `200`. El preflight CORS de
`auth/refresh` respondió `204` para el origen de Client.
`auth/me` y los datos administrativos de Ecommerce devolvieron
`401` sin sesión. El bootstrap de la vitrina ya está registrado
y devolvió `503` sin la configuración del renderer. Client
coincidió con el SHA del release y con los bytes de Inicio de su
despliegue inmutable. [Client](https://nodia-1ge.pages.dev/).

La verificación posterior al CD confirmó la misma captura sintética
de Ecommerce por ID y SHA-256 de Inicio. `/carrito` y `/checkout`
devolvieron `404`. [Pages de Ecommerce](https://nodia-ecommerce-pilot.pages.dev/).

## Paquete estable preparado en entorno aislado

El comando comprueba el negocio, la tienda y el conjunto exacto
de SKUs de la revisión visible en Server, cotejando sus variantes
públicas con la ficha autenticada y su versión publicada. El
artefacto local sella el HTML, el sitemap, las rutas de retiro y
la Function de Pages. Preparación y promoción usan entradas
separadas. El comando de promoción persiste el intento antes
del POST y concilia incertidumbre por marcador, SHA e ID canónico.
Todos los ensayos de escritura del proveedor usaron respuestas
simuladas. [Operación del corte](../../ops/ci/README.md#corte-estable-del-catálogo-de-ecommerce).

El comando `prepare` se ejecutó de principio a fin con un Server
sintético en loopback y consultas de sólo lectura sobre el proyecto
estable. Compiló el checkout `c2c0a5c6a`, cotejó el SKU de ensayo
y produjo 31 archivos sellados. Identificó ocho rutas de la captura
anterior que el paquete de ensayo retiraría. El recibo quedó en
`prepared` con compras deshabilitadas. SHA-256 del árbol
`6229190705afee25665e0151c0759d85f8fa43d8460773e332c89a9835cc1e34`.

El Worker compilado ocupa alrededor de 958 kB. Workerd local
verificó búsqueda, paginación, variante, `HEAD`, hash con
`noindex`, retirada con query, rechazo de checkout y fallo
cerrado si cambia la revisión. Los documentos base se sirven
desde Pages. Se usa el Server existente para los datos de las
consultas. Las compras permanecen en `false` antes y después de
exportar y consultar la revisión. Pasaron las 19 pruebas
compiladas de la vitrina, diez comprobaciones del paquete en
Workerd y 236 pruebas de `ops/ci`, con doce omitidas por la suite.

El ensayo de CPU preliminar de un prototipo equivalente observó
medias de 1,95 a 2,19 ms por GET de ruta dinámica en lotes locales
de 200 solicitudes. Son mediciones del proceso Workerd local.
Se requiere medir CPU por invocación y errores `1102` en un
preview de Cloudflare antes de depender del límite de Free.
[Límites de Workers](https://developers.cloudflare.com/workers/platform/limits/#cpu-time).

## Estado de Pages y del origen

El preflight de Pages confirmó `piloto`, el despliegue
`e158ff6d-e8ed-4cf6-be67-1540b914be12` y el mismo SHA-256 de
Inicio de la captura sintética
`2bd6e3930f57346616fd3723a5ee1a9dd6acd6ee479848593dad1dc715ce38f6`.
Carrito y checkout devolvieron `404`. La compatibilidad del Worker
tiene fecha `2026-12-11`. Los bindings de origen y credencial
del renderer están pendientes. [Dominio estable](https://nodia-ecommerce-pilot.pages.dev/).

El API productivo actual usa una IP literal con TLS. El hostname
propuesto del proveedor no devolvió A ni AAAA y la IP no devolvió
PTR en la comprobación. El transporte `fetch` público de Workers
requiere un hostname de origen. Para la calificación estable falta
un origen HTTPS resoluble y el vínculo de la credencial que
comparte con Server. La cuenta de operación del VPS requiere
`sudo` interactivo para editar el entorno del servicio.
[Restricción de subsolicitudes](https://developers.cloudflare.com/workers/platform/known-issues/#fetch-to-ip-addresses).

# EC-F1-04 — Medios, revisiones y publicación editorial

Ronda del 2026-12-10 sobre `66b1593a4`, en
`codex/nodia-ecommerce-f0-implementation`. Se usaron Server y
vitrina compilados, PostgreSQL 16 descartable y almacenamiento
compatible con S3 por HTTP en loopback. El código probó
`StorageService` con credenciales sintéticas. Los comercios,
dominios, imágenes y precios pertenecen al laboratorio.
[Contrato](../features/nodia-ecommerce/implementation/platform-catalog-inventory.md#ec-f1-04--medios-y-publicación-editorial) ·
[Suite](../QA/nodiaEcommerce.md#medios-revisiones-y-publicación--ec-f1-04).

## Integración y entrega de medios

| Caso | Resultado |
| --- | --- |
| ECO-13 · Galería privada | Server preparó un derivado nuevo al importar una imagen de Producto. Rechazó un origen y un intento de la otra tienda. Validó texto alternativo, orden y vista previa autenticada. |
| ECO-14 · Publicar | Ambas tiendas publicaron el mismo slug de forma aislada. El snapshot congeló la galería y los precios observados. Un guardado posterior dejó la portada anterior en la publicación. Una versión obsoleta devolvió `409` y la repetición de la clave original recuperó el mismo recibo. Un fallo al guardar el recibo revirtió la revisión y el evento. El derivado siguió visible en la vista previa privada y la misma clave pudo publicar una vez corregido el fallo. |
| ECO-15 · Retirar | La imagen dio `404` antes de publicar y al retirar. Un retiro durante la lectura bloqueada en R2 impidió que esa descarga devolviera bytes. El derivado de la otra tienda siguió en `200`. Revocar `catalog:publish` impidió repetir el retiro o recuperar su recibo. Un SKU elegible conservó el medio y retirar la elegibilidad de ambos SKUs lo ocultó. Archivar la ficha retirada conservó el recibo y desactivó sus vínculos vigentes. |
| ECO-16 · Recuperar | El fixture guardó el PUT y respondió `503`. El worker observó la misma clave y digest, generó el derivado y dejó el intento listo sin duplicar el PUT de fuente. También comprobó un PUT exitoso y la limpieza de una imagen lista expirada sin referencias. |

La [ruta de medios compilada](../../nodia-ecommerce/runtime/render.test.mjs)
envía el host resuelto al origen, descarta encabezados de identidad
del visitante y reevalúa el estado en cada petición. La respuesta
lleva `private, no-store`. La entrega de la ficha pública, su
regeneración y la caché externa se califican en EC-F1-05.

## Recorrido en navegador

La ronda abrió Market con una sola cuenta sintética `super_admin`.
Los recursos editoriales se consultaron al abrir **Medios y
publicación**. Las imágenes heredadas del SKU se eligieron del
negocio activo y la importación, orden y texto alternativo
quedaron guardados. La vista previa privada decodificó ambas
imágenes y encajó a 390 px. La captura quedó en
`output/playwright/ecommerce-f1-04-preview-390.png`.

En Naranjo se publicó la revisión 1 y ambos medios respondieron
`200` en su host y `404` en Bruma. Editar el título mantuvo la
versión pública anterior. En dos vistas, la edición más antigua
respondió `409` y conservó el alt escrito hasta que el usuario
eligió cargar la revisión actual. El retiro conservó la revisión
en el historial y el origen pasó a responder `404`.
En Bruma, la carga móvil pasó al estado listo de forma automática
y habilitó Agregar a la galería sin consulta manual. La vista
previa decodificó el JPEG a 96 × 64 px. Una ráfaga del recorrido
activó el límite global de solicitudes (`429`). El formulario
conservó el alt y el reintento guardó con `200`. Bruma publicó
su revisión 1. Después de editar y reabrir la galería, la revisión
publicada conservó su título y la edición siguió disponible.
Su derivado respondió `200` desde Bruma y `404` desde Naranjo.

La sesión cerró con `204`. El navegador, Vite y los recursos
de PostgreSQL y de red del laboratorio se retiraron. El archivo
de fichas se verificó en la integración HTTP posterior.

## Repetición

En `nodia-server`, ejecutar `npm run build` y
`node test/business-ecommerce-store-admin.integration.mjs`. El
fixture crea su PostgreSQL 16 propio, levanta el origen HTTP de
medios y limpia ambos recursos. La instalación y el rollback
aditivo de `1794330000000` preservaron las fichas, imágenes
y grants previos. El rollback protegió los datos editoriales.

En `nodia-ecommerce`, ejecutar `npm run build` y
`npm run test:build` para probar el handler compilado.
Pasaron 22 pruebas de vitrina y los dos recorridos del handler
compilado. La suite de Server registró 7063 pruebas exitosas
y una omitida, con regresiones focales posteriores de
autorización, medios e ingreso multipart.

Client pasó lint, build y 3940 pruebas en 509 archivos. El build
emitió artefactos separados para Publicaciones y su editor
editorial. La prueba de activación confirmó una sola consulta
de tienda después de abrir Ecommerce.
La regresión HTTP de Facturas/Caja conservó el guardado atómico
de la galería privada y el acceso a su portada legada. Pasaron
también los cuatro casos multipart del endpoint anterior.

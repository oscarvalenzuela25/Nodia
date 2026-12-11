# EC-F1-06 — Transferencia de catálogo

Ronda del 2026-12-10 sobre la base `72cf8d74f` de la rama
`codex/nodia-ecommerce-f0-implementation`. Server compilado con
Node.js 24.22.2, PostgreSQL 16 descartable y almacenamiento privado
de prueba. Almacén Naranjo y Casa Bruma usaron SKUs y permisos propios.
[Contrato](../features/nodia-ecommerce/implementation/platform-catalog-inventory.md#ec-f1-06--alta-repetible-e-importaciónexportación-inicial) ·
[Suite](../QA/nodiaEcommerce.md#transferencia-de-catálogo--ec-f1-06).

## Integración HTTP y PostgreSQL

| Caso | Comprobación |
| --- | --- |
| ECO-28 · Alta comercial | La plantilla Shopify exportó código, nombre y barcode de candidatos faltantes. Con moneda explícita CLP preparó 459 de costo base y 900 de venta. Dejó en blanco el costo con impuesto, los importes en USD y los de moneda ausente. El marcador permite recuperar los datos literales al abrir la planilla en Productos. |
| ECO-29 · Ensayo y selección | Pasaron encabezados Shopify actuales y anteriores, agrupación de variantes y referencias de imágenes. La revisión dejó el catálogo intacto hasta confirmar. El worker aplicó los grupos elegidos y permitió retomar el resto desde otra selección. |
| ECO-30 · Recuperación y autoridad | Se recuperó una reserva tras perder la respuesta al subir el archivo. Repetir la misma intención devolvió su identificador. Los bytes distintos con la misma clave se rechazaron. La revocación bloqueó al worker entre confirmación y ejecución. Se retomó desde una sesión autorizada. |
| ECO-31 · SKU y transacciones | Los SKUs ajenos y ambiguos quedaron fuera de la aplicación. Un cambio de versión durante la revisión produjo conflicto y un nuevo ensayo actualizó la referencia. Un fallo de persistencia forzado conservó la ficha y los vínculos previos. |
| ECO-32 · Exportación y reimportación | Bruma reimportó el CSV versionado con sus propios SKUs. Se preservaron opciones, datos ausentes y texto literal. Una repetición conservó las identidades vinculadas. El precio vigente siguió saliendo de Productos, incluida una oferta válida de cero en Naranjo. |

La prueba comprobó el límite de 10.000 filas del lector incremental
con una corrida aislada de 81 ms. La fila 10.001 devolvió `413`.
La duración corresponde al parser local, sin S3, SQL ni tráfico del VPS.

## Recorrido en Market

Edge usó una cuenta sintética `super_admin` y un Server compilado
sobre PostgreSQL 16.15. Market hizo cero lecturas de Ecommerce
antes de abrir su pestaña. La lista de importaciones se cargó al
abrir Transferencia de catálogo.

En Almacén Naranjo, una revisión de Shopify con SKUs faltantes
generó la planilla comercial. El importador nativo de Productos
creó dos SKUs después de completar el costo con impuesto y conservó
`=F106-CAFE` como código literal. Tras preparar una revisión nueva,
se confirmó sólo Café. El CSV editorial lo incluyó y dejó fuera
Avena, que seguía sin seleccionar.

Casa Bruma conservó su historial y su CSV. El código de Naranjo se
mostró como faltante en Bruma. El ancho del documento coincidió con
la ventana a 320, 390, 600 y 900 px. Se abrió también la revisión en
inglés. Las capturas están en
`output/playwright/ecommerce-f1-06-revision-naranjo.png` y
`output/playwright/ecommerce-f1-06-revision-bruma-390.png`.

Client pasó tipado, lint, build y 82 pruebas focalizadas en 14 archivos. El almacén
sintético dejó errores de miniaturas prefirmadas del listado
comercial durante el recorrido. Las solicitudes de transferencia
y la prueba de galería de Pages tienen sus propios resultados.

El cierre de sesión respondió `204`. El navegador, los procesos,
los contenedores y la red de la ronda quedaron retirados.

## Repetición

Compilar `nodia-server` y ejecutar
`node test/business-ecommerce-catalog-transfer.integration.mjs` desde
el mismo package. El harness usa multipart, Server y worker reales y
un almacenamiento temporal incluso para la prueba de respuesta perdida.
La integración pasó en 6,71 s. La migración
`1794360000000-CreateEcommerceCatalogTransfers` rechazó revertirse con
historial. La prueba revirtió su transacción y comprobó el mismo conteo.
La reversión de la migración en vacío conservó las dos tiendas
existentes y permitió reaplicar el esquema. Pasó también la regresión
de caché y retiro de catálogo de EC-F1-05. Los laboratorios de
integración dejaron cero contenedores.

Server completó build y lint. La suite general pasó 7.091 pruebas en
421 archivos, con una omitida. El corte final de parser y reglas
cercanas pasó 37 pruebas tras el ajuste de moneda.

## Dominio de prueba

Cloudflare Pages sirvió una captura estática de Almacén Naranjo con
datos sintéticos y `noindex`. El hostname estable, DNS, TLS,
revalidación y caché del navegador tienen evidencia independiente.
El dominio comercial y su publicación dinámica desde Market se
califican al conectar el origen del piloto.
[Prueba de dominio y CDN](ecommerce-f1-pilot-domain-and-cdn-20261210.md).

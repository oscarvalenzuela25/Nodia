# EC-F1-03 — Catálogo privado, SKU y variantes

Ronda del 2026-12-10 en `codex/nodia-ecommerce-f0-implementation` sobre
`93ae44da8`. PostgreSQL 16 descartable, Server compilado y dos comercios
sintéticos. El alcance es la administración de fichas vinculadas a
Productos y la conservación de la revisión pública.
[Contrato](../features/nodia-ecommerce/implementation/platform-catalog-inventory.md#ec-f1-03--ficha-sku-variante-colección-y-precio) ·
[Casos](../QA/nodiaEcommerce.md#catálogo-privado--ec-f1-03).

## Resultados de Server y PostgreSQL

| Caso | Resultado |
| --- | --- |
| ECO-09 · Ámbito | El listado y el selector respetaron negocio, tienda y permisos. La paginación conservó un ID mayor a `2^53`. El slug se reutilizó en una tienda distinta. Se rechazaron accesos y vínculos a recursos ajenos. |
| ECO-10 · Borrador y precio | Alta y edición persistieron campos editoriales y una variante simple. La respuesta conservó precio regular, oferta de cero y motivo de oferta inválida. Precio, stock y contenido publicado conservaron los valores de sus contratos de origen. |
| ECO-11 · Variantes, conflictos y recibo | Reordenar tres opciones conservó sus UUID. Cambiar el SKU retiró la variante y conservó sus relaciones históricas. Combinación repetida, SKU ya vinculado y asignación incompleta dejaron el agregado intacto. Dos ediciones con la misma revisión obtuvieron un éxito y un `409`. El recibo recuperó la revisión confirmada. |
| ECO-12 · Acceso | El grant de catálogo se comprobó con y sin pertenencia válida. Revocarlo rechazó la lectura, la repetición del comando y el recibo. El bootstrap público conservó su proyección. |

Se probaron altas y ediciones con JSON superior a 100 KiB dentro de
los límites del contrato. Por encima de 600 KiB el parser devolvió
`413`. El esquema pasó la instalación y el rollback sobre tablas
vacías. El rollback protegió los datos de catálogo existentes.
La validación HTTP rechazó un título con selectores Unicode que
excedía el límite de PostgreSQL. La asociación histórica impidió
trasladar un SKU a otro negocio. La API de Productos traduce ese
conflicto a `409 product:business_locked`.

## Recorrido en navegador

Edge 158.0.4370.61 abrió Market con una cuenta sintética
`super_admin`. La ronda usó Client con Vite 8.2.1, Server sobre
Node 24.22.2 y PostgreSQL 16.15 en loopback.

| Caso | Observación |
| --- | --- |
| ECO-09 | Market evitó descargar Ecommerce y consultar su API antes de entrar. Configuración, Dominios, Permisos y Categorías hicieron cero consultas de catálogo. Publicaciones mostró el estado vacío. El selector consultó SKU al abrirse. Casa Bruma mostró su propio SKU y ocultó los de Naranjo. |
| ECO-10 | Se creó la ficha simple de leche a 1490 CLP y se editó a revisión 2 con las variantes 1 L y 2 L. El precio de oferta de la segunda llegó a 1990 CLP desde Productos. Búsqueda por SKU, filtro vacío y recarga conservaron los datos esperados. En 390 × 844 px el diálogo midió 358 px de ancho, igual a su contenido desplazable. |
| ECO-11 | Un slug duplicado devolvió `409`. El modal marcó el campo y conservó el título, el resumen y el SKU seleccionado. |

La navegación rápida de la ronda alcanzó el límite global de
30 solicitudes por 10 segundos. El panel mostró el error y la
lectura de Bruma se recuperó con Reintentar. La captura local se
guardó en `output/playwright/ecommerce-f1-03-variante-390.png`.

El logout devolvió `204`. Se cerraron el navegador y Vite y se
retiraron la red, los contenedores y las credenciales del laboratorio.
La revisión automática bloqueó por política el borrado recursivo
de la copia compilada en `.tmp/ec-f1-03/server-dist-191155`. La
copia está ignorada por Git.

## Repetición

Desde `nodia-server`, compilar con `npm run build` y ejecutar
`node test/business-ecommerce-store-admin.integration.mjs`. El fixture
crea una base de laboratorio, ejecuta el flujo HTTP y limpia sus
recursos. También pasaron el bootstrap público y las 47
comprobaciones de instalación y migración de Server. La suite de
Server ejecutó 7053 pruebas exitosas y una omitida. Después de
la revisión final se repitieron las regresiones de DTO, precio,
autorización y traslados de SKU. Client pasó sus 3933 pruebas,
el lint y el build de producción. La vitrina pasó sus 22 pruebas.
[Integración](../../nodia-server/test/business-ecommerce-store-admin.integration.mjs) ·
[Escenarios](../../nodia-server/test/fixtures/business-ecommerce-catalog.fixture.mjs).

El siguiente ticket prepara revisiones, medios y publicación.
[EC-F1-04](../features/nodia-ecommerce/implementation/platform-catalog-inventory.md#ec-f1-04--medios-y-publicación-editorial).

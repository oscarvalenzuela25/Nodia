# EC-F0-09 — Borrador y categorías de Ecommerce

Candidato del 2026-12-10 en `codex/nodia-ecommerce-f0-implementation`,
base `ac8d96633`. Server y Client usan Node 24.22.2. El laboratorio reutilizó
Almacén Naranjo y Casa Bruma como negocios sintéticos. PostgreSQL 16.15 y
Redis 7.4.11 se aislaron en una red local de Docker Desktop.

[Contrato](../features/nodia-ecommerce/implementation/market-f0.md#ec-f0-09--borrador-de-secciones-y-categorías) ·
[Suite de Negocios](../QA/Negocios.md#ecommerce-en-market).

## Server y PostgreSQL

- Nest compilado y JWT de prueba verificaron la configuración por dueño
  y `super_admin`, la carrera de dos altas y la preservación del ID
  de una tienda de EC-F0-08. El endpoint de lectura anterior siguió
  entregando su proyección de tienda.
- La edición conservó Inicio y Productos obligatorios. Pasaron
  validación de contacto por campo, orden de preguntas, revisión de
  borrador y retención de contenido tras apagar una sección. Se
  admitieron 50 preguntas con respuestas UTF-8 cuyo JSON supera 100 KiB.
  Un cuerpo mayor de 600 KiB obtuvo HTTP 413.
- La prueba cubrió slug repetido y búsqueda paginada en dos negocios,
  multiasignación, rechazo de una categoría ajena, archivo con motivo y
  reactivación. El archivo conservó el vínculo histórico y cerró nuevas
  asignaciones. Los ensayos concurrentes calificaron la revisión del
  conjunto y el orden entre archivo y asignación.
- Los recibos del mismo actor devolvieron el resultado original incluso
  tras otra revisión. Una clave usada para otro cuerpo respondió 409.
  Otro actor no pudo leer el recibo. Revocar la autoridad bloqueó la
  lectura y la escritura.
- Los escritores conservaron filas de producto, stock, precio y
  revisiones comercial y editorial. Las dos migraciones se revirtieron
  y reaplicaron con la base previa vacía de datos nuevos. Se rechazó
  la reversión con borradores y asignaciones guardados.
- La instalación aislada aplicó 104 migraciones. Las regresiones de
  EC-F0-08 y las 47 comprobaciones de Core y Market Lists pasaron.
  El arranque completo comprobó también las altas por HTTP de Negocios
  y Productos tras acotar el parser del borrador.

[Integración HTTP](../../nodia-server/test/business-ecommerce-draft.integration.mjs) ·
[Job de Server](../../.github/workflows/ci.yml).


## Navegador

Edge 158.0.4370.61 con una cuenta sintética `super_admin`. La API
y el preview usaron el mismo origen de loopback. El navegador operó
la ficha y Market por sus entradas habituales.

| Caso | Resultado observado |
| --- | --- |
| NEG-EC-05 | El alta funcionó para Almacén Naranjo y Casa Bruma. Almacén Naranjo abrió Contenido con dos secciones obligatorias y tres switches apagados. Se guardaron textos, se reordenaron preguntas, se rechazó un correo inválido y se conservó Nosotros apagado con su texto tras recargar. Casa Bruma abrió su propia lista vacía. |
| NEG-EC-06 | El detalle de Arroz Naranjo y el menú de acciones se abrieron con cero solicitudes de Ecommerce. La primera apertura del editor solicitó un GET y ofreció configurar la tienda. Se crearon Abarrotes y Bebidas en Market, se guardaron ambas desde la ficha y se archivó Bebidas con motivo. La lista Activo la retiró. El filtro Inactivo la mostró y la ficha conservó el vínculo archivado. La respuesta de detalle del producto fue idéntica antes y después. La vista de categorías se verificó también a 390 px. |
| NEG-EC-07 | Dos pestañas editaron la revisión 3. La primera guardó la 4. La segunda recibió 409 y conservó su texto. Tras comparar, guardó la 5 con los cambios de ambas pestañas. El ensayo interrumpió la entrega de la respuesta ya confirmada y recuperó su recibo con un GET y un solo PUT. Se verificó seguir editando y descartar al salir a Productos. |

La build final `de357ed9ca2e90165936dbfe` mantuvo cero solicitudes
de Ecommerce antes de activar la pestaña, también con la PWA activa.
El manifiesto separó el panel y el editor de asignación del grafo
estático y del precache.

| Chunk diferido | Bytes | Gzip nivel 9 |
| --- | ---: | ---: |
| `EcommerceTab-7QjLd_uh.js` | 49 218 | 16 811 |
| `CategoryAssignmentEditor-BEKBtgTl.js` | 11 347 | 4 755 |

El primer arranque detectó que el parser local reemplazaba al parser
global de Nest por su nombre de middleware. La corrección dejó ambas
rutas operativas. La integración reproduce el montaje del parser
para comprobar tanto el JSON ordinario como el borrador grande.

Build, lint y las pruebas focales pasaron. Client verificó 25 pruebas
de detalle, edición, asignación y recuperación. Server verificó 50
pruebas de autoridad y política HTTP. Actionlint y el compilador de
conocimiento validaron el workflow y las fichas candidatas.

La sesión de prueba cerró con HTTP 204. Se retiraron el preview,
los contenedores, la red y los archivos de sesión del laboratorio.

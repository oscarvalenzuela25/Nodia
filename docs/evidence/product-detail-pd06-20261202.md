# PD-06 · Integración y entrega de ficha de producto

Verificación del 2026-12-02 en la rama `codex/product-detail-cms`, sobre
`135000394` y los cambios de Client y Server del commit de PD-06. El tronco
de referencia fue `origin/development` en `a9bc571af`. La ronda usó
PostgreSQL 16.15, Nest compilado y Edge, con datos y credenciales sintéticos.
La comprobación por interfaz usó `super_admin`. Los actores alternativos
se probaron por HTTP en el laboratorio de autorización.

## Regresiones de Negocios

| Caso | Resultado comprobado |
| --- | --- |
| NEG-21 · Publicación y POS | Productos/POS verificó el alta en prepublicación, la búsqueda y elegibilidad de productos activos en ambos estados, y la confirmación de un carrito abierto antes de publicar. Precio, cantidad y versión comercial conservaron sus efectos. Los productos inactivos se mantuvieron fuera de POS en ambos estados. |
| NEG-22 · Confirmación OCR | Facturas/Caja verificó alta en prepublicación, publicación y despublicación explícitas, omisión, recibo exacto y conflicto de revisión editorial. El rechazo preservó producto, movimientos y factura. Las entradas de OCR fueron extracciones sintéticas revisadas. |
| NEG-23 · Ficha privada | El endpoint autorizó al propietario y a `super_admin`, rechazó colaborador y terceros, y volvió a comprobar el propietario tras firmar. En un producto con diez fotos, el Client anterior recibió una sola portada y Server firmó una URL. Con `gallery=full`, la ficha devolvió diez fotos ordenadas y Server firmó diez URLs. |
| NEG-24 · Edición y galería | La integración confirmó campos, orden y recibo en una sola transacción. Dos escrituras con la misma versión produjeron un éxito y un conflicto. El fallo de persistencia del recibo revirtió los efectos. La portada siguió disponible por el endpoint singular y la limpieza conservó los diez objetos vigentes. |

Pasaron 48 comprobaciones de Productos/POS y 18 de Facturas/Caja y la
ficha privada en PostgreSQL. [Productos/POS](../../nodia-server/test/business-sales.integration.mjs) ·
[Facturas/Caja](../../nodia-server/test/business-cash-invoice.integration.mjs) ·
[Contrato de ficha](../../nodia-server/test/business-product-detail-save.integration.mjs).

## Ensayo de migración y recuperación

Se ejecutaron las 96 migraciones compiladas anteriores a PD-02 y se generó
un archivo con `pg_dump`. La restauración con `pg_restore` se hizo en una
segunda base desechable. Se conservaron tres productos, dos registros
históricos, tres filas de imagen, una factura y una venta fraccionada con
su línea. La comparación conservó identificadores bigint, cantidades,
precios, versiones y portada por los valores exactos de PostgreSQL.

- Las tres migraciones del corte se aplicaron en orden. Un segundo intento
  aplicó cero. Un fallo forzado al confirmar el registro de migraciones
  revirtió el esquema y dejó intactos sus datos y su historial de versiones.
- El ensayo rechazó posición 11, posiciones duplicadas, imágenes todavía
  pendientes, el cruce de negocio y la escritura de portada sin actualizar
  su posición. La consulta del worker nuevo excluyó una imagen secundaria
  vigente donde la consulta anterior la habría seleccionado.
- Las reversiones y la reaplicación funcionaron antes del primer uso.
  Después de guardar publicación, galería y recibo, las tres reversiones
  rechazaron la pérdida de datos y conservaron la galería y el recibo.

Para repetir el ensayo, compilar Server y ejecutar
`node test/business-product-detail-cutover.integration.mjs` desde
`nodia-server`. Usa `PRODUCT_DETAIL_CUTOVER_PORT` en loopback y dos bases
vacías con rol propietario limitado `pd06_cutover`. Las bases
`pd06_snapshot` y `pd06_restore` deben llevar, respectivamente,
`nodia-disposable:pd06-snapshot` y `nodia-disposable:pd06-restore` como
comentario. El directorio de ejecutables PostgreSQL es configurable con
`PRODUCT_DETAIL_CUTOVER_PG_BIN`.
[Prueba reproducible](../../nodia-server/test/business-product-detail-cutover.integration.mjs).

## Interfaz y tráfico observado

- En Edge se comprobaron la tabla y la tarjeta, apertura por icono, menú
  y URL directa, teclado, regreso al foco, conservación de la búsqueda y
  paginación, historial compartido y sus modales. Se usaron anchos de
  1440, 768, 390 y 320 px, español e inglés y ambos temas.
- Al bloquear la primera descarga del módulo de ficha, la navegación
  conservó su ruta y enfocó **Reintentar**. El segundo intento cargó la
  ficha sin recargar el documento. Al volver se restauraron la búsqueda y
  el foco del icono. Antes de abrir la ficha, el catálogo registró cero
  peticiones de galería y cero descargas del módulo de detalle.
- Con el router de producción, Axios y Nest reales del laboratorio se
  editó el nombre y la publicación, se añadió un PNG, se promovió su
  portada y se guardó. La vista previa emitió cero mutaciones. El guardado
  emitió una reserva, una carga y un único PUT de ficha. Se simuló la
  pérdida de la respuesta de ese PUT posterior al 200. El Client recuperó
  el recibo por GET sin reenviar escrituras. Una recarga de la URL
  canónica mostró las dos imágenes y la portada nueva. PostgreSQL
  conservó precio y stock y registró una entrada de historial, un
  recibo y un solo archivo nuevo normalizado. Las lecturas de ficha y
  recibo devolvieron 401 al revocar la sesión de la cuenta de prueba.
- El Client PD-04 de `517b6aaa4` se ejecutó contra ese mismo Server y
  producto con dos fotos guardadas. Entró desde el catálogo, recibió una
  sola imagen al leer la ficha y pudo mostrar la nueva portada.
- La verificación de galería incluyó el límite de diez, retiro individual,
  restauración del foco, confirmación de salida, modo limpio al deshacer,
  edición conservada durante un conflicto y una lectura renovada ante el
  fallo de un archivo de portada.
- El escenario sintético de POS en Edge emitió tres tickets de $1.500,
  antes de publicar, después de publicar y después de despublicar. El
  producto inactivo se rechazó por interfaz. PostgreSQL cubrió ambos
  estados editoriales del producto inactivo y el carrito ya abierto.

## Gates técnicos y entrega

Compilaron Server y Client y pasaron los lint. El compilador de conocimiento
pasó 58 pruebas y mantuvo la ficha candidata fuera del bundle publicado.
En Client pasaron 3.837 pruebas globales. Las únicas cuatro fallidas,
de `DemoRoute`, se reprodujeron en el modo por defecto. Al repetir esa
suite con un modo aislado pasaron sus 15 casos en el candidato y en la
base PD-05. Las pruebas del cargador de ficha pasaron en el modo aislado.
En Server pasaron 6.908 pruebas y una quedó omitida en la corrida global.
Una prueba de artefactos MCP agotó 5 s y los 101 casos de su suite pasaron
al repetirla con un límite de 30 s.

Se cerraron los navegadores y procesos de laboratorio, se retiraron las
bases y roles sintéticos y se conservaron logs y capturas fuera de Git.
La adopción de PD-06 se verificó en los procesos de laboratorio. El
procedimiento de release conserva su aprobación y recibo por entorno
compartido. [Orden de corte](../features/businesses/06-product-detail-publishing-plan.md#9-corte-y-recuperación-de-la-entrega).

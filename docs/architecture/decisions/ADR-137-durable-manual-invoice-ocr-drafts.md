# ADR-137 — Persistencia de borradores manuales de OCR

> Estado: propuesto
> Fecha: 2026-12-16

## Contexto

La revisión manual de OCR necesita guardar una factura a medio revisar y recuperarla
después de cerrar la pestaña o sufrir una caída. Facturas ya tiene un comando de
confirmación que escribe el efecto comercial y su recibo en una transacción. El borrador
contiene datos privados y decisiones todavía editables, con una vida distinta de la factura.

## Opciones consideradas

### Copia en el navegador

Permite recuperar en el mismo dispositivo. Su disponibilidad depende de la sesión
local, la cuota y la conservación del almacenamiento. La retirada después de una
confirmación depende de que el navegador reciba la respuesta.

### Factura provisional dentro del registro comercial

Reutiliza el adjunto de Facturas. Obliga a distinguir borradores en los contratos de
listado, detalle, exportación y Caja, y mezcla reglas parciales y definitivas.

### Recurso propio con original privado y retiro transaccional

Recupera la revisión y el archivo desde cualquier sesión autorizada de la cuenta.
Requiere una tabla y una política de limpieza de adjuntos. Permite editar
el borrador en el mismo commit que guarda un producto.

## Decisión propuesta

Usar el recurso propio. Guardar en PostgreSQL la propiedad por cuenta y negocio, la
versión de concurrencia, los metadatos de lista y una instantánea con versión de esquema.
Guardar el original en una tabla privada de PostgreSQL con un vínculo que permita
eliminarlo junto con el borrador. El listado usa un índice por cuenta, negocio,
fecha de actualización e ID y columnas generadas para folio, proveedor y cantidad.
La consulta de lista lee los metadatos sin abrir la instantánea ni el binario. Mantener el contrato nativo
histórico para confirmaciones directas de factura por OCR y el diario cifrado
de la pestaña.

El alta guarda el original validado, los datos de revisión y el resultado de
idempotencia en una transacción. Cada actualización compara la versión esperada.
El mismo identificador con contenido idéntico devuelve el resultado conocido y
una reutilización con otro contenido se rechaza.

La eliminación manual verifica propiedad y versión del borrador, lo retira y
retira sus bytes en la misma transacción. Usa la misma exclusión
que la confirmación y conserva un resultado recuperable por su clave de idempotencia.
Los datos comerciales quedan fuera de esta operación.

El importador nativo guarda un producto por confirmación. Incluir el ID y la
versión del borrador y la clave estable de la fila cuando se trabaja sobre una
copia guardada. Server bloquea esa versión, verifica la fila y guarda el producto
y el retiro de la fila en la misma transacción que registra el recibo. El resto de
la instantánea permanece como se guardó manualmente. Si era la última fila,
Server elimina el borrador y sus bytes privados en la transacción. El guardado
por fila carece de efectos en Facturas y Caja.

Reutilizar el registro de recibos con la operación `ocr_product_save`. Su
identidad vincula el negocio, la cuenta y el comando normalizado, incluida la
referencia al borrador cuando existe. Consultar el recibo antes de exigir que el
borrador siga activo en un reintento. El resultado guarda el ID del producto y
la referencia del borrador resultante. El recibo histórico `invoice_ocr_confirm`
conserva su contrato, incluida la recuperación de adjuntos en su ruta anterior.

## Consecuencias

- Guardar avance conserva la revisión. El comando comercial por fila aplica
  el cambio de catálogo correspondiente.
- Las pestañas pueden editar en paralelo. Sólo una versión esperada puede actualizar
  o retirar el borrador. Las demás reciben conflicto y conservan su edición local.
- PostgreSQL guarda hasta 10 MiB por borrador. Medir tamaño, cantidad y efectos
  sobre los respaldos. Las copias preparadas para el flujo histórico conservan
  su limpieza externa.
- El borrador permanece hasta guardar el último producto persistido o confirmar
  su eliminación manual. Medir el volumen y tamaño antes de introducir cuotas
  o vencimientos que cambiarían esa garantía.

## Referencias

- [Plan122 — Borradores manuales de OCR](../../mvp/122-invoice-ocr-manual-drafts-plan.md).
- [ADR129 — Diario cifrado del navegador](ADR-129-encrypted-ocr-invoice-draft.md).
- [Confirmación OCR y Caja](../../mvp/109-business-cash-ledger-plan.md).
- [Guardado nativo de factura](../../../nodia-server/src/invoice/use-case/save-cash-invoice.use-case.ts).
- [Preparación de adjuntos](../../../nodia-server/src/invoice/invoice-cash-upload.ts).

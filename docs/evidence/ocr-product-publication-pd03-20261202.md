# PD-03 · Publicación al confirmar facturas OCR

Verificación local del 2026-12-02 en `codex/product-detail-cms`. El tramo
comercial se ejecutó con Nest compilado y PostgreSQL 16.15 desechable. La
publicación se confirmó por la ruta multipart normal con una cuenta de
laboratorio `super_admin`, filas sintéticas y almacenamiento de prueba.

| Comprobación | Resultado observado |
| --- | --- |
| Confirmación | Una coincidencia automática pasó a publicado y un vínculo manual pasó a prepublicación. Una fila nueva empezó en false y una coincidencia sin edición editorial conservó true y su revisión. |
| Efecto comercial | La cantidad facturada 1,25 y el costo de línea CLP 300 se conservaron. El saldo correspondiente pasó de 5 a 6,25 por la compra. El vínculo que sólo editó publicación conservó precio CLP 170, saldo 8 y la revisión comercial. Repetir explícitamente el mismo valor conservó ambas revisiones y el historial. El egreso asociado quedó en CLP 8.000. |
| Historial y recibo | La factura guardó `is_publish` como campo elegido del vínculo manual. Las transiciones quedaron en el historial del producto. El recibo conservó el formato original de ID y versión por producto. Recuperar y reenviar exactamente la misma clave devolvió el mismo resultado y generó una sola carga. Cambiar la marca con esa clave se rechazó. |
| Versionado | Con dos productos en la misma factura, una revisión editorial desactualizada produjo 409. La intención quedó rechazada y la operación conservó ambos productos, historial, facturas y egresos como estaban. |
| Validación | Se rechazaron el booleano en formato de cadena, la revisión sin la marca, la marca sin su revisión y el intento de publicar durante un alta. Ninguno inició carga. |
| Compatibilidad | Un comando fijo de alta, actualización y vínculo manual con los campos editoriales ausentes dio la misma forma normalizada y huella de intención en PD-02 y PD-03 usando el mismo PDF. |

Pasaron 16 comprobaciones de Facturas/Caja y 47 de Productos/POS sobre
PostgreSQL. Pasaron 633 pruebas focalizadas de Server y 164 pruebas de OCR
en Client. Las pruebas del diálogo comprobaron cancelar, conservar el
borrador hasta confirmar, revincular y revisar una edición obsoleta sin
reenviarla automáticamente. El alcance usa el borrador revisado como entrada
y deja fuera el despacho a proveedores de IA y el despliegue.

Se retiraron las dos bases y cuentas de prueba y se detuvo PostgreSQL.

[Pruebas HTTP y PostgreSQL](../../nodia-server/test/business-cash-invoice.integration.mjs) ·
[Contrato PD-03](../features/businesses/06-product-detail-publishing-plan.md#contrato-de-publicación-en-la-confirmación-ocr).

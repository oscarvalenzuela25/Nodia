# ADR-129 — Borrador cifrado de Facturas OCR en el navegador

> Estado: propuesto
> Fecha: 2026-12-05

## Contexto

La revisión de Facturas OCR conserva el archivo, los datos extraídos y los
ajustes de producto en memoria. La recarga pierde esa copia. Una respuesta
perdida al confirmar puede corresponder a un recibo confirmado, por lo
que recuperar el archivo y la identidad exacta del envío evita duplicar
facturas y movimientos de stock o Caja. El alcance es la revisión de un
negocio desde la misma pestaña y sesión autenticada.

## Opciones consideradas

### A. Revisión en memoria e identidad de recibo en la sesión

Permite consultar el estado del envío con pocos datos. Al recargar, la
persona debe reconstruir el archivo y la revisión para reenviar la misma
intención. La revisión que aún no se envió vive en el documento abierto.

### B. Borrador en Server

Permite recuperar el borrador en otras pestañas o dispositivos y
administrar su caducidad en Server. Requiere persistencia privada del
comprobante antes de la confirmación comercial y contratos nuevos de
ownership, edición, concurrencia y limpieza.

### C. Borrador cifrado, ligado a la pestaña y sesión

Permite recargar con el archivo y las ediciones disponibles en la pestaña
original. El navegador administra la capacidad de almacenamiento y la
duración de la clave de pestaña. Los fallos de almacenamiento requieren
una degradación visible a memoria.

## Decisión

Proponer C para la revisión nativa de Facturas OCR. Guardar un borrador por
negocio en la pestaña. Cifrar archivo, revisión y, una vez iniciada la
confirmación, comando y clave exactos con AES-GCM en IndexedDB. Usar un IV
nuevo por cifrado y autenticar el ámbito y la versión del registro. La
pestaña conserva en `sessionStorage` su identificador y un secreto aleatorio
de 256 bits asociados al actor y la sesión. Durante la revisión, el archivo
y los campos se leen en claro en memoria. El contenido de la factura se
escribe cifrado en IndexedDB. La persistencia del borrador usa ese almacén
y la clave de pestaña en `sessionStorage`.

Antes de ofrecer la recuperación, comprobar por el flujo nativo de sesión
y acceso a Negocios la sesión autenticada `sid`, su actor y el negocio
exactos. La renovación de un token de esa sesión mantiene su identidad.
La aplicación utiliza la clave de su pestaña y carece de un canal de
sincronización de borradores. El borrador se actualiza al finalizar una
extracción válida y aceptar ediciones. Antes de emitir el POST, registrar
la intención pendiente con su revisión y el archivo original.

Al retomar una intención pendiente, leer primero el recibo comercial. Un
reenvío requiere acción del usuario y la misma identidad y contenido.
El rechazo definitivo permite corregir y crear una nueva intención. El
recibo confirmado o el descarte autorizado retiran archivo y revisión
del almacén local. El recibo comercial se consulta con las reglas de
autoridad y estado de [Plan109 §6.4](../../mvp/109-business-cash-ledger-plan.md#64-recibos-archivos-y-orden-de-locks).

Al salir o cambiar de sesión, retirar el material de la pestaña y limpiar
sus registros cifrados cuando el navegador lo permita. Cercar escrituras
tardías para impedir que vuelvan a crear un borrador cerrado. Si falla la
lectura o escritura local, informar que la revisión disponible quedará en
memoria. El archivo y la revisión continúan en ese flujo durante el uso.

## Consecuencias

- La persistencia local se comprueba al recargar la pestaña original con
  el mismo ámbito. `sessionStorage` puede venir copiado en una ventana
  con `opener` o ser restaurado como parte de una sesión de navegador.
  La comprobación en otra pestaña se hace con una apertura independiente.
  [Comportamiento de sessionStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage).
- El cifrado protege los registros de disco sin el material de la pestaña.
  El origen web y la sesión abierta siguen siendo parte del perímetro.
  Si cerrar el navegador impide limpiar los registros, pueden quedar
  restos cifrados hasta que se limpien o el navegador los retire.
- IndexedDB y Web Crypto dependen de la disponibilidad de almacenamiento.
  El aviso de degradación distingue un borrador disponible en memoria de
  una copia recuperable tras recargar.

## Referencias

- [Recuperación al recargar](../../mvp/94-business-point-of-sale-and-product-refactor.md#58-recuperar-la-revisión-ocr-al-recargar--2026-12-05).
- [Consistencia del egreso y recibos de Caja](ADR-106-business-cash-invoice-expense-consistency.md).
- [Autoridad del negocio](ADR-081-module-access-and-business-data-scope.md).
- [QA de Negocios, NEG-29](../../QA/Negocios.md#casos).
- [Almacenamiento local de la revisión OCR](../../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoiceOcrDraftStorage.ts).

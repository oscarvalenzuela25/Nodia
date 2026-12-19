---
{
  "schema_version": 1,
  "document_id": "businesses.invoice-ocr-manual-drafts",
  "product_id": "businesses",
  "kind": "feature",
  "revision": 5,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "Borradores nativos del corte local anterior verificados. Esta revisión incorpora el alcance solicitado de guardado de productos por fila en la rama candidata. Adopción operativa pendiente."
  },
  "integration_status": "unregistered",
  "maintainer": "Mantenimiento de Negocios y NodiaAI conforme AGENTS",
  "sources": [
    {
      "path": "docs/mvp/122-invoice-ocr-manual-drafts-plan.md",
      "kind": "specification"
    },
    {
      "path": "docs/architecture/decisions/ADR-137-durable-manual-invoice-ocr-drafts.md",
      "kind": "architecture"
    }
  ],
  "verification": {
    "checked_on": null,
    "evidence_paths": [],
    "notes": "Plan122 conserva la evidencia anterior al guardado por fila. El caso NEG-13 actualizado y NEG-32 especifican las comprobaciones del nuevo alcance."
  },
  "approval": null
}
---

# Borradores manuales de OCR de facturas

## Qué resuelve y qué significa

El flujo nativo de Negocios permite guardar la revisión de un OCR con nombre y
retomarla posteriormente con el archivo original y los productos pendientes.
**Actualizar borrador** conserva las ediciones de las filas. **Guardar** junto
al menú de una fila verde pide confirmación para llevar ese producto al catálogo.
Si la fila pertenecía a un borrador guardado, la confirmación la retira.
El último producto persistido cierra el borrador. Las facturas se registran
manualmente en **Facturas**.
[Plan122](../../../../mvp/122-invoice-ocr-manual-drafts-plan.md).

## Solicitudes en lenguaje natural

| Solicitud ilustrativa | Intención | Orientación |
| --- | --- | --- |
| «Quiero dejar esta factura para mañana» | Guardar la revisión pendiente | Indicar **Guardar borrador** en la revisión OCR cuando la versión esté disponible en su entorno. |
| «Quiero seguir revisando la factura del proveedor» | Recuperar el último guardado | Identificar el negocio y usar nombre o proveedor en **Cargar borrador**. |
| «Quiero borrar esta revisión pendiente» | Eliminar un borrador | Identificar el borrador de la cuenta en el negocio y remitir a **Eliminar** y su confirmación en la lista nativa. |
| «Guarda el producto que ya revisé» | Aplicar los cambios de una fila válida al catálogo | Identificar la fila y orientar a **Guardar** y a la confirmación humana del importador. |
| «Quiero registrar la factura del proveedor» | Registrar el documento comercial | Orientar al editor manual de **Facturas** del negocio correspondiente. |

## Operaciones y contratos

Listar, cargar, guardar, actualizar y eliminar borradores pertenecen al flujo
nativo. La confirmación guarda un producto y retira su fila persistida en una
transacción. Incluye un recibo de la operación. La orientación de NodiaAI remite
a los controles nativos de Negocios. [Contrato](../../../../mvp/122-invoice-ocr-manual-drafts-plan.md#3-datos-operaciones-y-garantías).

## Datos mínimos y resolución de dudas

El nombre y el proveedor ayudan a encontrar la revisión. Restaurar recupera el
original, las filas y los ajustes guardados. La validación de guardado se aplica
al producto elegido y comprueba su referencia al borrador cuando existe.

## Reglas, acceso y restricciones

El ámbito es la cuenta propietaria dentro del negocio con autorización
vigente. Guardar avance conserva la revisión. Guardar el último producto o
confirmar la eliminación manual retira el borrador y su archivo. Reabrir recupera
la revisión persistida sin un nuevo análisis.

## Filtros e informes

El selector admite búsqueda paginada por nombre o proveedor con el último
guardado primero. Los borradores quedan fuera de los informes comerciales.

## Vista previa, confirmación y recuperación

La actualización guarda las ediciones aplicadas a la tabla. La confirmación usa
los datos del producto elegido, comprueba la versión del borrador y deja un recibo
recuperable. Un fallo conserva la fila y el avance anterior. Las ediciones locales
de las otras filas se guardan con **Actualizar borrador**.
[ADR137 propuesto](../../../../architecture/decisions/ADR-137-durable-manual-invoice-ocr-drafts.md).

El punto rojo de **Fila** abre **Editar producto** con foco en el campo asociado
al error. Los precios de producto admiten pesos enteros. La fracción del importe
importado se descarta al llevarlo al editor. [Corrección de filas y precios](../../../../mvp/122-invoice-ocr-manual-drafts-plan.md#corrección-de-filas-y-precios).

La franja de códigos duplicados sigue visible al desplazar la tabla. **Ir a fila**
permite enfocar la fila afectada desde el aviso. Es una interacción de la revisión
nativa. [Aviso fijo](../../../../mvp/122-invoice-ocr-manual-drafts-plan.md#aviso-fijo-de-códigos-de-barras-duplicados).

## Integración y evidencia

- [ ] Validar recuperación de la revisión y del original en el producto.
- [ ] Verificar acceso, concurrencia y confirmación con fallos controlados.
- [ ] Registrar resultados y alcance aceptado.

## Evolución y compatibilidad

Revisión 5 documenta el guardado por producto y el registro manual de facturas.
Los recibos históricos de confirmación de facturas conservan su compatibilidad.
Revisión 4 documentó el aviso fijo y el salto a la fila.

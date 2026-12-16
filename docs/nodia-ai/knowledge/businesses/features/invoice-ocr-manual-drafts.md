---
{
  "schema_version": 1,
  "document_id": "businesses.invoice-ocr-manual-drafts",
  "product_id": "businesses",
  "kind": "feature",
  "revision": 4,
  "document_status": "draft",
  "implementation": {
    "status": "implemented",
    "notes": "Flujo nativo de OCR en Client y Server en la rama local. PostgreSQL desechable verifica el retiro transaccional y el recibo. La adopción operativa queda pendiente."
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
    "notes": "Pruebas focales de Client y recorrido HTTP aislado registrados en Plan122. Aceptación funcional por entorno pendiente."
  },
  "approval": null
}
---

# Borradores manuales de OCR de facturas

## Qué resuelve y qué significa

El flujo nativo de Negocios permite guardar la revisión de un OCR con nombre y
retomarla posteriormente con el archivo original y las ediciones ya aplicadas.
Cada actualización es manual. La última versión guardada dura hasta que se confirma
la factura o se confirma la eliminación desde la lista.
[Plan122](../../../../mvp/122-invoice-ocr-manual-drafts-plan.md).

## Solicitudes en lenguaje natural

| Solicitud ilustrativa | Intención | Orientación |
| --- | --- | --- |
| «Quiero dejar esta factura para mañana» | Guardar la revisión pendiente | Indicar **Guardar borrador** en la revisión OCR cuando la versión esté disponible en su entorno. |
| «Quiero seguir revisando la factura del proveedor» | Recuperar el último guardado | Identificar el negocio y usar nombre, folio o proveedor en **Cargar borrador**. |
| «Quiero borrar esta revisión pendiente» | Eliminar un borrador | Identificar el borrador de la cuenta en el negocio y remitir a **Eliminar** y su confirmación en la lista nativa. |
| «Actualiza y guarda la factura desde aquí» | Ejecutar la confirmación comercial | Remitir al importador de Negocios y a su confirmación humana. |

## Operaciones y contratos

Listar, cargar, guardar, actualizar y eliminar pertenecen al flujo nativo. La
confirmación reutiliza las garantías de Facturas y Caja. Esta ficha describe el diseño
de Negocios. La integración con herramientas y la publicación quedan fuera del alcance
del plan. [Operaciones propuestas](../../../../mvp/122-invoice-ocr-manual-drafts-plan.md#3-datos-operaciones-y-garantías).

## Datos mínimos y resolución de dudas

El nombre distingue la revisión. Folio y proveedor facilitan encontrarla y pueden
estar incompletos durante la revisión. Restaurar recupera el original, los datos de la
factura, las filas y sus ajustes. La validación definitiva ocurre al guardar la factura.

## Reglas, acceso y restricciones

El ámbito es la cuenta propietaria dentro del negocio con autorización
vigente. El borrador carece de efectos comerciales y se retira con el commit de la
factura o con una eliminación manual confirmada. Reabrir recupera la revisión
persistida sin un nuevo análisis.

## Filtros e informes

El selector admite búsqueda paginada por nombre, folio o proveedor con el último
guardado primero. Los borradores quedan fuera de los informes comerciales.

## Vista previa, confirmación y recuperación

La actualización guarda la edición aplicada a la tabla. El guardado definitivo usa
la revisión visible, comprueba la versión del borrador y deja un recibo recuperable.
Un fallo conserva el avance anterior. [ADR137 propuesto](../../../../architecture/decisions/ADR-137-durable-manual-invoice-ocr-drafts.md).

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

Revisión 4 añade la presentación del aviso fijo y el salto a la fila.
La ficha conserva el estado documental de borrador.

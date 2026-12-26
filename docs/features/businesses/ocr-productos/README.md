# OCR de Productos

Piloto para comprobar el trabajo entre GPT y Orca con los pendientes de QA
de **Negocios → Productos → Crear / Actualizar productos desde Factura**.
El alcance cubre extracción, revisión, recuperación de borradores y guardado
por fila. El registro documental se realiza por separado desde Facturas.

## Fuentes

- [Plan 122](../../../mvp/122-invoice-ocr-manual-drafts-plan.md) y
  [ADR 137](../../../architecture/decisions/ADR-137-durable-manual-invoice-ocr-drafts.md).
- [QA de Negocios](../../../QA/Negocios.md#casos) y
  [matriz de IA](../../../QA/README.md#matriz-de-ia).
- [Evidencia de OCR controlado](../../../evidence/nodia-client-editorial-market-product-ocr-20261225.md).
  Esta ronda dejó pendientes las pruebas con proveedores reales.

## Tickets

| Ticket | Entrega |
| --- | --- |
| [NOD-001](tickets/NOD-001-preparar-qa-controlado.md) | Preparar el QA y verificar la base con las pruebas controladas de Client. |
| [NOD-002](tickets/NOD-002-validar-borrador-y-guardado.md) | Validar la revisión, recuperación de borradores y guardado por fila en el entorno de aceptación. |
| [NOD-003](tickets/NOD-003-validar-extraccion-y-cancelacion.md) | Ejecutar los casos de extracción y cierre con selecciones elegibles de IA. |

## Relevo del piloto

GPT toma NOD-001, registra el resultado y lo deja en revisión. Orca revisa
el ticket y sus pruebas en el mismo árbol de trabajo o en la misma revisión
registrada. Si se cumplen los criterios, cierra el ticket. Si hay un faltante,
lo devuelve con el motivo y la comprobación pendiente.

Al cerrar el ticket, seguir la
[regla de continuación](../../README.md#terminar-un-ticket-y-seguir) para el
`next_ticket`. Si hay un siguiente ticket habilitado y la secuencia no
está autorizada, consultar al usuario antes de iniciarlo. El piloto respeta
los permisos y las condiciones de cada entorno de QA.

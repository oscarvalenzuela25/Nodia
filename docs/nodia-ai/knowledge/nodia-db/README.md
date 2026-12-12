---
{
  "schema_version": 1,
  "document_id": "nodia-db",
  "product_id": "nodia-db",
  "kind": "product",
  "revision": 3,
  "document_status": "draft",
  "implementation": {
    "status": "planned",
    "notes": "SPA local de sólo frontend. DB-00 registró el legado y DB-01 prepara la aplicación."
  },
  "integration_status": "unregistered",
  "maintainer": "Proyecto Nodia",
  "sources": [
    {
      "path": "docs/mvp/120-nodia-db-migration-plan.md",
      "kind": "specification"
    },
    {
      "path": "docs/architecture/decisions/ADR-131-nodia-db-standalone-browser-editor.md",
      "kind": "specification"
    }
  ],
  "verification": {
    "checked_on": null,
    "evidence_paths": [
      "docs/evidence/nodia-db-legacy-baseline-20261212.md"
    ],
    "notes": "DB-00 documentó el legado desde un build aislado. La verificación de la futura aplicación queda pendiente."
  },
  "approval": null
}
---

# Nodia DB — contexto de producto para NodiaAI

## Propósito y alcance

Nodia DB permite diseñar diagramas entidad-relación y producir formatos
portables de esquema y documentación. La aplicación propuesta se abre
en db.nodia-tools.cv como frontend estático. El navegador procesa el
modelo y sus formatos y guarda en IndexedDB o en una carpeta autorizada.
El comportamiento, motores y estados pendientes se
detallan en [Plan 120](../../../mvp/120-nodia-db-migration-plan.md).

## Conceptos y relaciones

| Concepto | Significado para el usuario |
| --- | --- |
| Diagrama | Documento editable con tablas, campos, relaciones y otros elementos del editor. |
| Motor | Dialecto que determina los tipos y formatos SQL disponibles en ese documento. |
| Mis diagramas | Lista de documentos de IndexedDB y de una carpeta seleccionada, con acceso y escritura según permiso del navegador. |
| Respaldo | Copia portable que puede incluir metadatos y plantillas de usuario. Una exportación SQL describe el esquema. |
| Timeline | Historial de comandos en la sesión activa de edición. |

## Módulos y autoridad

El uso local se realiza en el navegador y depende de su origen y del
permiso de carpeta. No hay un módulo de Server que otorgue acceso a
los documentos locales ni una herramienta NodiaAI para ellos. Las
dependencias opcionales del legado tienen su alcance local registrado.
La compatibilidad de enlaces históricos depende de un broker existente.
Las demás extensiones remotas quedan en el inventario del legado.

## Índice de funcionalidades

| Función | Ficha | Implementación | Integración NodiaAI | Módulos de destino |
| --- | --- | --- | --- | --- |
| Editar y trasladar diagramas, importar y exportar | [Editor y portabilidad](features/browser-editor.md) | Planificada | Sin registrar | Ninguno para el editor autónomo |

## Interpretación de solicitudes y restricciones

Ante una solicitud sobre un archivo local, distinguir el documento en
el navegador, el JSON en disco y la exportación que la persona puede
tener. La recuperación entre orígenes requiere un respaldo y los
permisos aplicables. El análisis de un adjunto en otra aplicación no
concede acceso directo a Mis diagramas. El DDL se modela y exporta
como texto. Remitir a la ficha para la revisión de los efectos de
importar o reemplazar.

## Evolución y trazabilidad

| Revisión | Cambio | Fuente | Impacto |
| --- | --- | --- | --- |
| 1 | Plan de migración y alcance candidato | [Plan 120](../../../mvp/120-nodia-db-migration-plan.md) | Documentación inicial sin registro de operaciones |
| 2 | Inventario local y formatos de referencia de DB-00 | [Recibo](../../../evidence/nodia-db-legacy-baseline-20261212.md) | Contexto candidato de la aplicación en planificación |
| 3 | Alcance de sólo frontend | [Plan 120](../../../mvp/120-nodia-db-migration-plan.md) | Contexto candidato del editor autónomo |

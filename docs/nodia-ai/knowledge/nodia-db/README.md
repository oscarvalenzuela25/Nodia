---
{
  "schema_version": 1,
  "document_id": "nodia-db",
  "product_id": "nodia-db",
  "kind": "product",
  "revision": 4,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "DB-01 entrega el shell de la SPA local, con rutas y preferencias. Persistencia y edición están planificadas."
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
    "checked_on": "2026-12-12",
    "evidence_paths": [
      "docs/evidence/nodia-db-legacy-baseline-20261212.md",
      "docs/evidence/nodia-db-frontend-shell-20261212.md"
    ],
    "notes": "DB-00 verificó la línea base del legado. DB-01 verificó el shell y las preferencias en un preview estático local."
  },
  "approval": null
}
---

# Nodia DB — contexto de producto para NodiaAI

## Propósito y alcance

Nodia DB tiene un shell estático verificado en local. Ofrece rutas de
trabajo y preferencias de tema, modo e idioma. El editor previsto
permitirá diseñar diagramas entidad-relación y producir formatos
portables de esquema y documentación. El procesamiento y guardado en
IndexedDB o en carpeta se harán en el navegador. La publicación en
db.nodia-tools.cv sigue el [Plan 120](../../../mvp/120-nodia-db-migration-plan.md).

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
| Editar y trasladar diagramas, importar y exportar | [Editor y portabilidad](features/browser-editor.md) | Shell disponible en preview local. Operaciones sobre diagramas planificadas. | Sin registrar | Ninguno para el editor autónomo |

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
| 4 | Shell estático, navegación y preferencias | [Recibo DB-01](../../../evidence/nodia-db-frontend-shell-20261212.md) | Implementación parcial en preview local |

---
{
  "schema_version": 1,
  "document_id": "nodia-db",
  "product_id": "nodia-db",
  "kind": "product",
  "revision": 10,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "El editor autónomo está publicado en db.nodia-tools.cv. El candidato de desarrollo incorpora el acceso desde Client y comparte paleta y modo. La rama de interfaz incorpora drawer, recorrido interactivo y preparación silenciosa. Hay diferencias de plantillas, reversión JSON y enlaces con el sitio anterior."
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
    "checked_on": "2026-12-13",
    "evidence_paths": [
      "docs/evidence/nodia-db-legacy-baseline-20261212.md",
      "docs/evidence/nodia-db-frontend-shell-20261212.md",
      "docs/evidence/nodia-db-local-storage-transfer-20261212.md",
      "docs/evidence/nodia-db-editor-dbml-20261212.md",
      "docs/evidence/nodia-db-formats-20261212.md",
      "docs/evidence/nodia-db-compatibility-20261212.md",
      "docs/evidence/nodia-db-parity-live-20261212.md",
      "docs/evidence/nodia-db-navigation-20261212.md",
      "docs/evidence/nodia-db-workspace-20261213.md"
    ],
    "notes": "DB-05 verificó la pestaña sin red en Chrome, Firefox y WebKit. Los resultados del lector se obtuvieron con respuestas sintéticas."
  },
  "approval": null
}
---

# Nodia DB — contexto de producto para NodiaAI

## Propósito y alcance

Nodia DB ofrece un frontend estático con rutas y preferencias de tema,
modo e idioma. Mis diagramas abre un panel lateral de altura completa
con los documentos de IndexedDB y de la carpeta autorizada. La búsqueda
abarca ambas fuentes. El recorrido guiado destaca controles del inicio
y del editor. La revisión de respaldo
permite trasladar documentos entre orígenes. El editor de esquemas ER
dispone de lienzo, inspector y DBML con historial de sesión. El menú
Archivo revisa y aplica importaciones y prepara exportaciones del
documento activo. El editor se encuentra en [db.nodia-tools.cv](https://db.nodia-tools.cv).
El alcance del acceso desde Client y de las preferencias compartidas
se mantiene en el [Plan 120](../../../mvp/120-nodia-db-migration-plan.md#5-apariencia-idioma-y-modern-web-guidance).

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
Para recuperar un enlace antiguo, pedir una copia JSON o DDB e importarla.
El lector remoto queda desactivado por falta de un servicio acreditado.
La pestaña abierta puede trabajar sin red cuando termina la preparación
en segundo plano. Ante un fallo de preparación muestra el reintento.
La carga inicial y la recarga requieren conexión.
Las demás extensiones remotas quedan en el inventario del legado.

## Índice de funcionalidades

| Función | Ficha | Implementación | Integración NodiaAI | Módulos de destino |
| --- | --- | --- | --- | --- |
| Editar y trasladar diagramas, importar y exportar | [Editor y portabilidad](features/browser-editor.md) | Edición, persistencia, traslado y formatos verificados en preview local. | Sin registrar | Ninguno para el editor autónomo |
| Transferir esquemas preparados por agentes | [Intercambio con agentes](features/agent-schema-handoff.md) | Entrada guiada, guardado y segunda iteración verificados en el candidato local. | Sin registrar | Ninguno para el piloto |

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
| 5 | Mis diagramas, persistencia y traslado local | [Recibo DB-02](../../../evidence/nodia-db-local-storage-transfer-20261212.md) | Operaciones verificadas desde la interfaz local |
| 6 | Lienzo, inspector, historial y DBML | [Recibo DB-03](../../../evidence/nodia-db-editor-dbml-20261212.md) | Edición verificada desde la interfaz local |
| 7 | Importación, exportación y datos sintéticos | [Recibo DB-04](../../../evidence/nodia-db-formats-20261212.md) | Formatos verificados en el editor y consumidores de laboratorio |
| 8 | Uso local sin red y enlaces históricos | [Recibo DB-05](../../../evidence/nodia-db-compatibility-20261212.md) | Copia portable disponible, lectura remota condicionada |
| 9 | Navegación y apariencia compartida | [QA del candidato](../../../evidence/nodia-db-navigation-20261212.md) | Acceso en demo y con sesión, paleta y modo compartidos y selector español/inglés verificados localmente. |
| 10 | Inicio, biblioteca lateral y recorrido | [Plan 120](../../../mvp/120-nodia-db-migration-plan.md#inicio-biblioteca-y-recorrido-guiado--2026-12-13) · [QA local](../../../evidence/nodia-db-workspace-20261213.md) | Experiencia de entrada y acciones locales del editor. |

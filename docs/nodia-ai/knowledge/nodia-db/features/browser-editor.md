---
{
  "schema_version": 1,
  "document_id": "nodia-db.browser-editor",
  "product_id": "nodia-db",
  "kind": "feature",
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

# Editor de diagramas y portabilidad — contexto funcional para NodiaAI

## Qué resuelve y qué significa

Modelar esquemas ER, manipular tablas y relaciones, importar un
esquema existente y producir archivos que otra persona puede abrir.
El origen de almacenamiento elegido determina dónde queda un
guardado. El diagrama no se publica al exportarlo localmente.
[Inventario y alcance](../../../../mvp/120-nodia-db-migration-plan.md#2-inventario-de-paridad).

## Solicitudes en lenguaje natural

| Solicitud ilustrativa | Intención | Aclaración o respuesta esperada |
| --- | --- | --- |
| «Quiero pasar mis diagramas al sitio nuevo». | Traslado con respaldo. | Identificar origen anterior y si los documentos están en el navegador o en una carpeta. |
| «Agrega este esquema al diagrama que tengo abierto». | Importar a un documento existente. | Identificar motor y formato, y confirmar anexar o reemplazar antes de tocar el modelo. |
| «Quiero guardar esta imagen del esquema». | Exportación local. | Elegir imagen o PDF y explicar cómo descargar desde el editor. |
| «Ejecuta el SQL en mi base». | Efecto en una base real. | El flujo del editor genera texto DDL para revisión. La ejecución en una base no es una operación del editor. |

## Operaciones y reglas de acceso

| Operación | Efecto propuesto | Contrato |
| --- | --- | --- |
| Abrir, guardar y duplicar un diagrama | Lee o escribe en navegador o en carpeta. | [Persistencia y compatibilidad](../../../../mvp/120-nodia-db-migration-plan.md#4-migración-de-datos-y-reversión) |
| Editar e importar | Modifica el modelo del documento que la persona tiene abierto. | [Editor y operaciones](../../../../mvp/120-nodia-db-migration-plan.md#32-estado-y-operaciones) |
| Exportar documento y respaldo | Descarga formatos con distinta fidelidad. | [Formatos y traslado](../../../../mvp/120-nodia-db-migration-plan.md#41-qué-viaja-entre-orígenes) |
| Abrir enlace histórico con broker existente compatible | Lee un snapshot externo desde el navegador. | [Rutas y disponibilidad](../../../../mvp/120-nodia-db-migration-plan.md#33-rutas-enlaces-externos-y-disponibilidad) |

Estos flujos se operan desde la aplicación. Las referencias de esta
ficha no registran una herramienta, endpoint operativo o permiso de
NodiaAI. Para la carpeta se requiere permiso explícito del navegador.
DB-00 observó la lectura Gist con respuestas de laboratorio y la
ausencia de acciones IA en el build autónomo. DB-05 comprueba sólo
compatibilidad. La operación normal del producto es local en el
navegador.

## Datos mínimos, búsqueda y recuperación

Identificar documento y fuente, formato, motor y destino. Mis
diagramas busca por título, archivo o motor. La búsqueda del lienzo
localiza tablas, campos y otras entidades del documento. Ambas
búsquedas están circunscritas a la vista local.

Importar sólo tras validar la entrada y seleccionar el efecto.
Al colisionar un ID, mostrar el caso antes de guardar. Ante un error
de parseo o permiso se conserva el borrador y se explica cómo
reintentar. El respaldo se valida con la reapertura y el regreso
al formato anterior en los casos de traslado.

## Integración y evidencia

- [x] Registrar la línea base local del legado con fixtures y navegador.
- [ ] Validar UI, persistencia y formatos desde la entrada normal.
- [ ] Ensayar migración y rollback en perfiles desechables.
- [ ] Documentar servicios externos según la línea base comprobada.

| Revisión | Fuente | Integración |
| --- | --- | --- |
| 1 | [Plan 120](../../../../mvp/120-nodia-db-migration-plan.md) · [Producto](../README.md) | Candidata sin registrar |
| 2 | [Recibo DB-00](../../../../evidence/nodia-db-legacy-baseline-20261212.md) | Línea base del legado, integración candidata |
| 3 | [Alcance frontend](../../../../mvp/120-nodia-db-migration-plan.md) | Compatibilidad de lectura histórica desde el navegador |

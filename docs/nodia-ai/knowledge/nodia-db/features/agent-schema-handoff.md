---
{
  "schema_version": 1,
  "document_id": "nodia-db.agent-schema-handoff",
  "product_id": "nodia-db",
  "kind": "feature",
  "revision": 2,
  "document_status": "draft",
  "implementation": {
    "status": "implemented",
    "notes": "El candidato local incorpora Pegar desde un agente y Copiar instrucciones en el importador DBML. La aplicación valida en el navegador y la persona confirma el destino."
  },
  "integration_status": "unregistered",
  "maintainer": "Proyecto Nodia",
  "sources": [
    {
      "path": "docs/features/nodia-db/intercambio-con-agentes/README.md",
      "kind": "specification"
    },
    {
      "path": "docs/architecture/decisions/ADR-141-nodia-db-agent-schema-handoff.md",
      "kind": "specification"
    },
    {
      "path": "docs/mvp/120-nodia-db-migration-plan.md",
      "kind": "specification"
    }
  ],
  "verification": {
    "checked_on": "2026-12-29",
    "evidence_paths": ["docs/features/nodia-db/intercambio-con-agentes/tickets/NOD-006-verificar-recorrido-con-codex.md"],
    "notes": "Edge verificó la creación, la recuperación y la segunda iteración en dos perfiles locales. El selector de carpeta se simuló con OPFS."
  },
  "approval": null
}
---

# Intercambio de esquemas con agentes — contexto funcional para NodiaAI

## Qué resuelve y qué significa

Un agente prepara un esquema relacional como DBML. La persona lo lleva a
Nodia DB, revisa el resultado y elige dónde guardarlo. **Pegar desde un
agente** prepara la entrada DBML en el modal de importación. **Copiar
instrucciones** copia la solicitud editable. [Plan de la feature](../../../../features/nodia-db/intercambio-con-agentes/README.md).

DBML representa tablas, campos, relaciones y enums. El JSON de exportación
intercambia el documento completo. Elegir el formato según los elementos que
la persona necesite conservar. [Editor y portabilidad](browser-editor.md).

## Solicitudes en lenguaje natural

| Solicitud | Intención | Resolución |
| --- | --- | --- |
| «Haz un esquema para proyectos y tareas» | Preparar un diagrama | Pedir cardinalidad y datos obligatorios si son ambiguos. Entregar DBML para revisión. |
| «Agrega un responsable al esquema que te pasé» | Preparar una revisión | Trabajar sobre el fragmento compartido. Si se devuelve el esquema entero, importarlo como nuevo para comparar. |
| «Mira mi biblioteca y reemplaza el diagrama» | Lectura y modificación local | Pedir que la persona exporte el esquema que quiere compartir y revise la propuesta desde el importador. |

## Operaciones y contratos

| Operación | Efecto | Estado y superficie |
| --- | --- | --- |
| Preparar DBML | Artefacto de texto | El agente externo recibe sólo el contexto compartido. Nodia DB ofrece la validación desde Importar esquema. |
| Revisar y aplicar | Vista previa seguida de una acción nativa | El importador analiza el esquema, señala problemas y prepara la creación, el anexo o el reemplazo desde el mismo modal. |
| Copiar el esquema | Exportación de la estructura | Exportar DBML desde el diagrama abierto. JSON es la vía disponible si se necesita el documento entero. |

Estas operaciones corresponden a la SPA. Su documentación sirve para guiar el
recorrido humano. La integración NodiaAI permanece sin registrar.

## Datos mínimos y acceso

Para generar el esquema se necesita el dominio, sus entidades y las relaciones
que la persona quiera representar. Para importarlo se requiere el DBML y la
elección del destino. El repositorio del navegador administra sus documentos
por origen. La carpeta requiere permiso explícito. Usar esquemas sintéticos
o los fragmentos que la persona decida compartir con el agente.

## Vista previa, confirmación y recuperación

El importador presenta el motor, conteos, tablas y avisos. Reemplazar un
diagrama con contenido tiene confirmación adicional. La persona puede cerrar
antes de aplicar. Ante error de análisis, se conserva el texto para corregir
y volver a revisar. Un cambio de destino invalida la revisión anterior.
El modal de alta o el editor administra el estado de guardado según el destino.
[ADR propuesto](../../../../architecture/decisions/ADR-141-nodia-db-agent-schema-handoff.md).

## Integración y evidencia

- [x] Contrastar la especificación con el editor local y su importador DBML.
- [x] Registrar la creación, reapertura y segunda iteración en el candidato.
- [x] Registrar la confirmación, recuperación y acceso por destino.
- [x] Evaluar CLI o MCP según el piloto. El siguiente caso requiere una tarea recurrente fuera de la pestaña.

La revisión 2 registra el piloto local de transferencia. Los filtros,
informes y herramientas NodiaAI quedan fuera del alcance del piloto.

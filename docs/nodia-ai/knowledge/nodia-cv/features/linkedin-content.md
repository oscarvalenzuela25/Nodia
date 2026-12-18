---
{
  "schema_version": 1,
  "document_id": "nodia-cv.linkedin-content",
  "product_id": "nodia-cv",
  "kind": "feature",
  "revision": 5,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "Esta entrega contiene la V1 manual para cuenta y demo. La V2 tiene QA propio de laboratorio y se publica en otra entrega."
  },
  "integration_status": "unregistered",
  "maintainer": "Nodia",
  "sources": [
    { "path": "docs/mvp/123-nodia-cv-linkedin-content-plan.md", "kind": "specification" },
    { "path": "docs/architecture/decisions/ADR-138-nodia-cv-linkedin-content.md", "kind": "specification" }
  ],
  "verification": {
    "checked_on": "2026-12-18",
    "evidence_paths": ["docs/evidence/nodia-cv-linkedin-v1-local-20261217.md", "docs/evidence/nodia-cv-linkedin-v2-local-20261217.md", "docs/evidence/nodia-cv-linkedin-v2-real-20261218.md"],
    "notes": "CV-LI-01 a CV-LI-04 pasaron en laboratorio para V1. El QA de inferencia de V2 corresponde a su propio candidato."
  },
  "approval": null
}
---

# Contenido de LinkedIn — contexto funcional para NodiaAI

## Qué resuelve

La V1 del candidato local permite redactar, revisar y copiar el Titular y Acerca de desde **Nodia CV → Perfiles → Contenido para LinkedIn**. Se puede agregar o quitar Español e Inglés y conservar al menos una variante. El recurso guarda todas sus variantes juntas. Acerca de admite un enlace opcional que se copia junto al cuerpo. La vista previa refleja el borrador del editor. El aviso de revisión compara con el perfil CV guardado. La persona pega los textos en LinkedIn.

## Solicitudes en lenguaje natural

| Solicitud | Intención y respuesta |
| --- | --- |
| «Quiero preparar mi resumen en inglés» | Identificar el perfil si hay varios y orientar a la variante Inglés y al campo Acerca de. |
| «Escribe mi Acerca de en inglés con este prompt en español» | Aclarar el perfil y orientar a la variante Inglés. En V2, confirmar modelo, uso opcional del perfil y modo Propio o Mixto desde el campo. |
| «Comprueba si mi LinkedIn está al día y publícalo» | Explicar que el indicador revisa cambios en Nodia CV. La comprobación y el pegado corresponden a la persona en LinkedIn. |

## Operaciones y acceso

| Operación | Efecto previsto | Estado de integración |
| --- | --- | --- |
| Leer, editar y copiar | Consulta privada, guardado de ambas variantes y copia local desde el editor. En demo, persistencia IndexedDB. | V1 verificada en laboratorio. Sin herramienta conversacional. |
| Generar una sugerencia | Inferencia de un campo e idioma desde una revisión del perfil. Guardar en el diálogo de IA prepara el borrador. Guardar cambios persiste. | Disponible en el candidato V2 de laboratorio. La entrega V1 sólo ofrece edición manual. |

Se aplican autoridad de `/nodia-cv`, revisiones de contenido y perfil, y validación por campo. La generación usa una selección compatible elegida por la persona. El perfil guardado es opcional. El idioma de salida pertenece a la variante y el prompt editorial puede ser predeterminado, propio o mixto. La copia de un perfil arranca con contenido vacío. Eliminar el perfil retira el contenido asociado. Las variantes de demo y cuenta se almacenan en ámbitos distintos.

## Vista previa, confirmación y recuperación

El usuario ve y copia la versión en edición del idioma elegido. Un conflicto conserva el texto pendiente para revisión. En V2, el envío de datos profesionales y el uso de la conexión requieren confirmación previa. El modal de IA queda bloqueado durante la generación. Cuando termina, se puede ajustar la configuración, generar de nuevo o editar el resultado e incorporarlo al borrador con **Guardar**. **Guardar cambios** en el editor de LinkedIn persiste el borrador. Acerca de añade al texto de copia el enlace configurado, fuera de la inferencia. Los identificadores de evidencia del modelo se validan por separado y se retiran del texto de Acerca de. Los intentos inciertos se observan por su referencia original.

## Integración y evidencia

- [x] Verificar CV-LI-01 a CV-LI-04, aislamiento y guardado compatible con perfiles históricos en el candidato V1.
- [ ] Verificar la selección exacta, resultado y cierre de cada transporte aplicable.

[Plan123](../../../../mvp/123-nodia-cv-linkedin-content-plan.md) ·
[Mockup](../../../../features/nodia-cv/linkedin-mockup.html) ·
[QA y criterios](../../../../QA/nodiaCV.md#contenido-de-linkedin).

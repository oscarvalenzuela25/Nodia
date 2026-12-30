# TODO — núcleo de iniciativas y próximas entregas

Nodia Ecommerce sigue abierto. El intercambio con agentes de Nodia DB tiene
piloto local verificado y publicación pendiente.

## Cómo usar este núcleo

Este archivo es la entrada única para **trabajo futuro planificado**. El detalle
y checklist viven en cada documento canónico. [00-progress](00-progress.md)
conserva el estado operativo y las incidencias; [README](README.md) es el índice
de fuentes. [12-kanban](12-kanban.md) conserva su alcance/historia de MVP, no
se utiliza para reabrir tareas superadas por cortes posteriores.

Al retomar una iniciativa:

1. Leer README, progreso y este TODO; seleccionar la iniciativa que pide el usuario.
   Si no eligió una, la posición en la tabla no decide prioridad automáticamente.
2. Abrir la especificación enlazada, su checklist y dependencias/ADR/fichas.
3. Conciliar código, Git, evidencia y entorno actual. Una rama o un checkbox viejo
   no prueba qué falta hoy; tampoco un merge demuestra aceptación del usuario.
4. Continuar desde el primer paso incompleto real del alcance, conservando lo
   comprobado. No repetir despliegues, migraciones o inferencias inciertas.
5. Registrar resultado/evidencia y siguiente paso **primero en la fuente canónica**;
   actualizar después esta fila y progreso si cambió el estado operativo.
6. Cerrar por entrega/alcance con evidencia; no marcar documentos aprobados por
   haber terminado código. Si cambia una decisión, revisar dependencias y pendientes.

Estados: `especificado` (diseño/plan sin implementación), `implementado con
validación pendiente`, `en implementación`, `bloqueado` (dependencia concreta),
`cerrado por alcance`. El estado documental/aprobación lo conserva cada fuente.

## Cola actual

| ID / iniciativa | Estado comprobado por alcance | Documento para retomar | Primera acción pendiente y dependencia |
| --- | --- | --- | --- |
| **EC — Nodia Ecommerce** | EC-F1-20 pasó CI. La preactivación de EC-F1-21, la recuperación de EC-F1-22 y el primer corte de F2 pasaron en laboratorio. La búsqueda pasó en preview. El dominio estable conserva el catálogo sintético. Compras deshabilitadas y corte estable en pausa. | [Plan118](118-nodia-ecommerce-research-plan.md) · [Recuperación](../evidence/ecommerce-f1-22-recovery-lab-20261213.md) · [Preparación del corte estable](../features/nodia-ecommerce/implementation/verification-and-rollout.md#preparación-del-corte-estable-del-catálogo) | Al reanudar el corte, confirmar comercio, responsables y SKUs, y medir CPU de la Function con el catálogo autorizado. Configurar Fintoc al final y calificar las cuentas con el sandbox oficial antes de habilitar compras. |
| **DB-AGENT — Intercambio con agentes en Nodia DB** | Piloto verificado en local. Incluye pegado guiado, guardado y segunda iteración desde DBML exportado. | [Plan y tickets](../features/nodia-db/intercambio-con-agentes/README.md) | Publicación pendiente. Evaluar CLI o MCP cuando aparezca un caso recurrente fuera de la pestaña. |

## Añadir nuevas ideas sin perder el contexto

Añadir una fila con ID estable, resultado esperado, estado comprobado, documento
canónico, primer pendiente y dependencias. Si sólo existe una idea, escribir
«por especificar» y el problema que resuelve; no fingir que está lista para construir.
No crear una segunda especificación dentro de esta tabla. Cuando haya alcance
funcional, crear/actualizar fichas NodiaAI y enlaces conforme al estándar.

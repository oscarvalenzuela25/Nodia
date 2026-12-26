# Documentación de Nodia

| Carpeta | Qué contiene | Por dónde empezar |
| --- | --- | --- |
| [features/](features/README.md) | Alcance, reglas y tickets de cada feature | Abre la feature del producto o crea su carpeta si te piden planificar una nueva. |
| [guides/](guides/) | Convenciones que aplican a todo el monorepo | Sigue la [guía de documentación y tickets](guides/documentacion-y-tickets.md) para planificar o continuar una entrega. |
| [templates/](templates/) | Moldes para documentos repetibles | Copia la [plantilla de ticket](templates/ticket.md) para cada tarea. |
| [mvp/](mvp/README.md) | Planes vigentes e historial del MVP | Consulta el [TODO](mvp/TODO.md) para iniciativas pendientes y el [progreso](mvp/00-progress.md) para su estado operativo. |
| [QA/](QA/README.md) | Suites, casos y pasos de QA por producto | Abre la suite del flujo. Para funciones con IA, empieza por el [checklist de QA de IA](../QA-IA.md). |
| [evidence/](evidence/README.md) | Recibos duraderos de QA y operación | Aplica la regla de retención antes de agregar un archivo. |
| [architecture/](architecture/) | Decisiones de arquitectura y contratos compartidos | Busca la decisión del área en [decisions/](architecture/decisions/). |
| [design/](design/) | Referencias de diseño compartidas | Empieza por la [guía de diseño del monorepo](../StyleDesign.md). |
| [nodia-ai/knowledge/](nodia-ai/knowledge/README.md) | Fichas de producto y funcionalidades que usa NodiaAI | Sigue el estándar de fichas al especificar o cambiar comportamiento. |

Si te piden «genera un plan para crear X», abre el
[índice de features](features/README.md), crea o actualiza el alcance de X y
divide el plan en tickets enlazados. Si te piden continuar una feature,
abre sus `README.md` y `AGENTS.md`, identifica el primer ticket habilitado
y sigue sus criterios y su plan de QA.

Las instrucciones ligadas a un proyecto, como su `AGENTS.md`, su guía de
diseño y sus comandos de ejecución, se mantienen junto al código.

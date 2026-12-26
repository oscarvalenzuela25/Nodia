# Documentación y tickets Markdown

## Organización

Agrupa el trabajo por producto y feature en `docs/features/<producto>/<feature>/`.
Usa minúsculas y guiones para las carpetas. El `README.md` de la feature
conserva el resultado, el alcance, las fuentes y el orden de los tickets.
El `AGENTS.md` local explica cómo trabajar en esa feature. Los planes y
las decisiones existentes conservan su autoridad y se enlazan desde la
feature. A partir de un nuevo encargo de planificación, usa las
[instrucciones para crear un plan](../features/README.md#crear-un-plan).

## Datos de cada ticket

| Campo | Uso |
| --- | --- |
| `schema_version` | Versión del formato. Usa `1`. |
| `id` | Identificador único y estable, como `NOD-001`. El archivo empieza con el mismo ID seguido de un nombre breve. |
| `title` | Entrega concreta que identifica la tarjeta en el tablero. |
| `projects` | Etiquetas con nombres de directorios del monorepo, como `nodia-client` o `nodia-db`. Incluye cada proyecto afectado. |
| `status` | Columna del tablero. Cambia el valor en el Markdown del ticket. |
| `depends_on` | IDs de los tickets que deben llegar a `done` antes de tomar éste. Usa `[]` si puede empezar por sí solo. |
| `next_ticket` | ID del siguiente paso previsto o `null` al final. Resuelve el ID en el índice de la feature. |
| `assignee` | Persona o agente a cargo. Usa `null` mientras la tarea esté sin asignar. |
| `blocked_reason` | Motivo verificable del bloqueo y condición para resolverlo. Usa `null` cuando esté libre. |

Antes de crear un ticket, revisa los IDs que ya se usan en `docs/features/`
y asigna el siguiente número libre. El ID se mantiene aunque cambie el
título. Las dependencias y los relevos deben apuntar a tickets existentes
y formar una secuencia sin ciclos. Usa la [plantilla](../templates/ticket.md)
para detallar qué hacer, qué resultado observar, cómo probarlo y qué
evidencia entregar.

## Estados del tablero

| Estado | Cuándo usarlo |
| --- | --- |
| `backlog` · Pendiente | Está definido y espera trabajo de preparación, una dependencia o prioridad. |
| `ready` · Listo para tomar | Tiene alcance y QA, sus dependencias están en `done` y puede empezar dentro del entorno autorizado. |
| `in_progress` · En curso | Un agente o persona tomó el ticket y registró su asignación. |
| `review` · En revisión | La implementación y el QA están registrados. Espera la revisión prevista en la feature o en el ticket. |
| `done` · Terminado | Cumplió los criterios y el QA obligatorio, con revisión aceptada cuando corresponda. |

Un bloqueo acompaña al estado. Registra el motivo, la condición para
resolverlo y el último paso comprobado. Para entregar el trabajo a otro
agente, conserva el mismo árbol de trabajo o referencia el commit exacto
y anota cualquier cambio local que necesite.

## QA y relevo

Describe en cada ticket el entorno, los datos o fixtures, los comandos o
casos de QA, los resultados esperados y la limpieza cuando aplique.
Para QA funcional y flujos con IA, sigue las instrucciones de la
[suite de QA](../QA/README.md) y del [checklist de IA](../../QA-IA.md)
dentro del alcance autorizado. Registra qué se ejecutó, qué pasó y qué
quedó bloqueado. Aplica la
[retención de evidencia](../evidence/README.md#regla-de-retención).

`next_ticket` indica el orden previsto. Aplica el
[acuerdo de continuación](../features/README.md#terminar-un-ticket-y-seguir)
para decidir si corresponde seguir, consultar o reportar un bloqueo.

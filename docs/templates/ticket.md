---
schema_version: 1
id: NOD-XXX
title: "Nombre de la entrega"
status: backlog
projects: []
depends_on: []
next_ticket: null
assignee: null
blocked_reason: null
---

# Nombre de la entrega

## Resultado esperado

Explica quién recibe qué resultado al terminar.

## Descripción

Describe el trabajo concreto, la entrada habitual al flujo y los pasos
necesarios para completar este ticket. Enlaza el alcance y las fuentes
que la persona o el agente debe consultar.

## Alcance

Indica proyectos, rutas, contratos y escenarios que cubre esta entrega.
Registra las dependencias y cualquier límite de entorno o autorización.

## Criterios de éxito

- [ ] Describe un resultado observable con sus condiciones.
- [ ] Añade la recuperación, el error o la compatibilidad que corresponda.

## Plan de QA

- **Entorno y datos.** Especifica el entorno, los requisitos y los fixtures.
- **Pasos y casos.** Enlaza la suite y enumera los casos o comandos.
- **Resultado esperado.** Indica qué observar para aprobar cada caso.
- **Evidencia y limpieza.** Indica qué registrar y qué recursos retirar.

## Evidencia y relevo

Pendiente de ejecución. Registra el commit o árbol de trabajo, los casos
ejecutados, su resultado, los bloqueos y los enlaces necesarios.

Usa `next_ticket` para indicar el siguiente ticket por ID o `null` si aquí
termina la secuencia. Al cerrar, aplica «Terminar un ticket y seguir» de
`docs/features/README.md`.
Si hay un siguiente ticket habilitado y el usuario pidió continuar, tómalo
dentro del alcance autorizado. Si no lo indicó, pregunta en el chat antes
de iniciarlo.

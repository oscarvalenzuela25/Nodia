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

## Contexto

Explica qué problema se quiere resolver, cómo funciona hoy, quién recibe
el cambio y qué resultado espera. Delimita el alcance y enlaza las
fuentes y decisiones vigentes.

## Propuesta de solución por proyecto

### Nombre del proyecto

Repite este bloque por cada proyecto en `projects`. Escribe la propuesta
para un agente que abre el proyecto por primera vez.

- **Punto de partida.** Ubica el flujo actual con rutas, archivos, módulos
  o símbolos de referencia. Enlaza una implementación existente cuando
  sirva como patrón para este cambio.
- **Cambio técnico.** Describe el primer paso ejecutable y la secuencia
  de cambios. Indica qué piezas se crean, modifican o reutilizan y qué
  contratos, datos o comportamientos se deben preservar. Si afecta a
  otros proyectos, identifica el contrato compartido y el orden de
  integración cuando importe.
- **Reglas y guías aplicables.** Enlaza el apartado pertinente del
  `AGENTS.md` del proyecto o del directorio, las skills o convenciones
  requeridas y, para UI, la [guía común de diseño](../../StyleDesign.md)
  y la guía local que corresponda. Explica qué exige cada regla para
  este cambio, como el patrón de componente, los tokens o las
  verificaciones obligatorias.
- **Requisitos para empezar.** Identifica las dependencias, cómo
  comprobarlas y los límites de entorno o autorización que correspondan.

## Criterios de éxito

- [ ] Describe un resultado observable con sus condiciones.
- [ ] Añade la recuperación, el error o la compatibilidad que corresponda.

## Casos de QA a probar

- **Entorno y datos.** Especifica el entorno, los requisitos y los fixtures.
- **Casos.** Enumera los casos, indica qué criterio de éxito verifica cada
  uno y describe sus pasos, comandos y resultado esperado. Si ya están
  documentados, enlaza la suite e indica los IDs. Cuando haya comandos,
  especifica desde qué directorio ejecutarlos.
- **Evidencia y limpieza.** Indica qué registrar y qué recursos retirar.

## Evidencia y relevo

Pendiente de ejecución. Registra el commit o árbol de trabajo, los casos
ejecutados, su resultado, los bloqueos y los enlaces necesarios. Si
entregas el ticket en curso, registra el último paso verificado, lo que
falta y la primera acción al retomar.

Usa `next_ticket` para indicar el siguiente ticket por ID o `null` si aquí
termina la secuencia. Al cerrar, aplica «Terminar un ticket y seguir» de
`docs/features/README.md`.
Si hay un siguiente ticket habilitado y el usuario pidió continuar, tómalo
dentro del alcance autorizado. Si no lo indicó, pregunta en el chat antes
de iniciarlo.

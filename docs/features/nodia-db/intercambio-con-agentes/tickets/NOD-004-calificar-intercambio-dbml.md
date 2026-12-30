---
schema_version: 1
id: NOD-004
title: "Calificar la transferencia de esquemas DBML en el importador actual"
status: done
projects: [nodia-db]
depends_on: []
next_ticket: NOD-005
assignee: null
blocked_reason: null
---

# Calificar la transferencia de esquemas DBML en el importador actual

## Resultado esperado

La persona puede transferir un esquema generado por Codex y el equipo cuenta
con una línea base reproducible del flujo que guiará el modal.

## Descripción

Desde Codex, generar un archivo o bloque DBML de un esquema sintético y llevarlo
al importador actual desde portada. Conservar el texto de entrada y los conteos
esperados como fixture del contrato nativo. Repetir con una variante inválida
y con un esquema exportado desde un diagrama de prueba. Documentar los pasos de
la transferencia y qué elementos DBML omite frente al JSON original.
[Alcance y muestra](../README.md#ejemplo-de-instrucción-y-respuesta).

## Alcance

Nodia DB local, agentes externos que devuelvan DBML y formatos existentes.
La línea base incluye creación desde portada y revisión en un editor abierto.

## Criterios de éxito

- [x] El DBML de la muestra genera dos tablas, cinco columnas y la referencia
  de tarea a proyecto. El diagrama reaparece en Mis diagramas tras recargar.
- [x] El caso inválido conserva el texto y deja el diagrama activo intacto.
- [x] Se registran las acciones desde la respuesta de Codex hasta la revisión,
  el efecto del motor y los pasos que la guía debe simplificar.
- [x] La comparación con JSON identifica qué información perdería una copia
  desde DBML y orienta al respaldo existente cuando haga falta fidelidad.

## Plan de QA

- **Entorno y datos.** Build local, perfil de navegador aislado, documentos
  sintéticos y una muestra candidata con relación.
- **Pasos y casos.** Ejecutar P08, P09 y P10 de la [suite](../../../../QA/nodiaDB.md#casos)
  en el alcance de DBML y JSON. Repetir copiando el mismo esquema desde Exportar.
- **Resultado esperado.** Conteos, referencia y motor esperados tras el
  guardado. Un diagnóstico corregible deja la revisión sin aplicar.
- **Evidencia y limpieza.** Adjuntar textos sintéticos, pasos y resultado por
  caso. Retirar los diagramas de prueba o cerrar el perfil descartable.

## Evidencia y relevo

El 2026-12-29 se probó el árbol local sobre `0d06c929a`, antes del cambio
al importador, con Edge a 1.440 px y un perfil desechable. La muestra de
proyectos y tareas del [plan](../README.md#ejemplo-de-instrucción-y-respuesta)
se pegó tras elegir DBML y **Pegar texto**. El motor Genérico mostró dos
tablas, cinco campos y una relación. Continuar abrió el alta y el diagrama
reapareció en Biblioteca tras recargar. Cambiar la referencia a
`proyectos.ausente` produjo un diagnóstico en línea 12, columna 37, y
conservó el texto corregible.

La exportación DBML por el portapapeles mantuvo tablas y referencia. El
JSON además incluyó las coordenadas. Reimportar el DBML exportado desde
Archivo mostró el efecto de anexar cuatro tablas, diez campos y dos
relaciones. Cancelar conservó las dos tablas originales. Se descartó el
perfil de prueba. La muestra válida y la referencia inválida son los
fixtures de NOD-005.

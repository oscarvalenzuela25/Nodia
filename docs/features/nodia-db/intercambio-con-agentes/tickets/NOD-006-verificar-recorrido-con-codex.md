---
schema_version: 1
id: NOD-006
title: "Verificar el intercambio completo con Codex y decidir el siguiente alcance"
status: done
projects: [nodia-db]
depends_on: [NOD-005]
next_ticket: null
assignee: null
blocked_reason: null
---

# Verificar el intercambio completo con Codex y decidir el siguiente alcance

## Resultado esperado

El equipo acredita una creación y una revisión con Codex desde las entradas
normales. La evidencia permite decidir si hace falta automatizar el traslado.

## Descripción

Calificar la transferencia de salida y la devolución de contexto mediante
DBML exportado. Medir pasos y puntos de abandono frente a NOD-004. Probar
el pegado humano y el pegado por un agente con permisos de navegador, si ese
harness está disponible. La confirmación corresponde a la persona. Identificar
si existe una tarea recurrente que requiera acceso programático a archivos.
[Referencia y evolución](../README.md#límites-y-posible-evolución).

## Alcance

Un build local de Nodia DB y diagramas sintéticos. Registrar el agente y la
selección efectiva cuando el harness la exponga. La SPA procesa el mismo
contrato con cualquier fuente de DBML compatible. La decisión sobre CLI o MCP
queda como resultado del piloto, sin implementación en este ticket.

## Criterios de éxito

- [x] Un esquema generado por Codex se revisa, se guarda y se vuelve a abrir.
  Una segunda iteración modifica la copia esperada y preserva el original.
- [x] Una referencia inválida y el cambio de destino entre revisión y aplicación
  dejan el diagrama intacto. El texto sigue disponible para corregir y revisar.
- [x] Se califican teclado, modo claro/oscuro y ES/EN, guardado en navegador y
  en carpeta autorizada si el navegador la admite, y uso sin red tras
  preparar la pestaña. Registrar por caso cualquier bloqueo del entorno.
- [x] La decisión posterior incluye la tarea concreta, la frecuencia observada
  y el paso que falta cubrir. Si el flujo manual la resuelve, cerrar el piloto.

## Plan de QA

- **Entorno y datos.** Perfil aislado en build local, diagrama testigo con
  contenido fuera de DBML, carpeta temporal y respuestas sintéticas sin datos
  privados. Elegir el modelo de Codex disponible de forma explícita cuando
  corresponda, y registrar las selecciones comprobadas.
- **Pasos y casos.** Añadir el caso del modo guiado a la
  [suite de Nodia DB](../../../../QA/nodiaDB.md#casos). Recorrer creación,
  revisión, guardado, reapertura, exportación, iteración y fallo de guardado.
  Comparar con P08, P09 y P10 y con la preparación sin red.
- **Resultado esperado.** Artefacto y destino visibles, decisión humana antes
  de persistir, reintento sin crear duplicados y original verificable.
- **Evidencia y limpieza.** Registrar candidato, acciones y resultados por
  caso, límites del agente observado y decisión sobre continuidad. Retirar
  las copias sintéticas y la carpeta temporal.

## Evidencia y relevo

Verificado el 2026-12-29 en el candidato local sobre `0d06c929a`. Codex
generó la muestra del plan y ejecutó el pegado mediante Playwright con
permiso de portapapeles. El modelo de la sesión no se identificó desde el
editor. Los ensayos usaron únicamente esquemas sintéticos.

En Edge a 320 px en ES oscuro y 1.440 px en EN claro, el DBML válido mostró
dos tablas, cinco campos y una relación. Continuar abrió el alta sin escribir.
Crear guardó un diagrama en IndexedDB y se reabrió por Biblioteca tras
recargar. Exportar DBML sirvió de contexto para agregar `etiquetas` y guardar
una segunda versión de tres tablas y dos relaciones con otra identidad.
Reemplazar pidió confirmación con el nombre del original. Cancelar mantuvo
las dos tablas originales. La referencia inválida conservó el texto y la
prueba del modal bloqueó una revisión con destino obsoleto.

Un fallo de cuota inyectado mantuvo el nombre y dejó cero escrituras.
Reintentar guardó un único diagrama. El perfil de carpeta escribió y reabrió
un JSON real en OPFS con el selector simulado. En otro perfil, la pestaña
preparó los recursos y completó revisión y guardado con la red cortada.
El selector nativo del sistema queda fuera de esta evidencia. Los perfiles
aislados y los datos de laboratorio se descartaron.

El piloto cubrió una creación y una segunda iteración por perfil. No se
observó una tarea recurrente fuera de la pestaña que requiera CLI o MCP.
El [plan](../README.md), la
[ficha candidata](../../../../nodia-ai/knowledge/nodia-db/features/agent-schema-handoff.md)
y el [TODO](../../../../mvp/TODO.md) registran el cierre local.

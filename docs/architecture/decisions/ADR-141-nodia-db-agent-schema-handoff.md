# ADR-141 — Intercambio de esquemas entre agentes y Nodia DB

> Estado: propuesto
> Fecha: 2026-12-29

## Contexto

Nodia DB modela diagramas en una SPA estática. IndexedDB y los permisos de
carpeta pertenecen al origen del navegador. Un agente externo puede producir
un artefacto de texto. Para incorporarlo al editor necesita una entrada que
exprese el formato, el destino y el efecto antes de escribir.
[ADR-131](ADR-131-nodia-db-standalone-browser-editor.md) ·
[Plan 120](../../mvp/120-nodia-db-migration-plan.md).

## Opciones consideradas

- **DBML y modal de importación.** Reutiliza análisis local, diagnóstico,
  revisión, creación y guardado. DBML representa la estructura relacional.
  Un documento completo sigue viajando en JSON.
- **JSON de documento como protocolo para agentes.** Intercambia también el
  diseño del lienzo. El agente tendría que manejar más campos, referencias y
  variantes de almacenamiento. Una operación de edición incremental exigiría
  su propio contrato y su tratamiento de conflictos.
- **CLI o MCP local.** Ofrece lectura y escritura de artefactos desde el
  harness. Requiere que la persona instale o ejecute una pieza local y elija
  su carpeta. El acceso a los documentos de navegador necesitaría una
  transferencia explícita desde la SPA.
- **MCP remoto.** Permitiría llamar operaciones sin una sesión del navegador
  abierta. Requiere un servicio, autenticación y resolver la autoridad y
  persistencia de los documentos antes de exponer herramientas.

## Decisión

Para el piloto se propone DBML como interfaz de intercambio con el agente y
el modal existente como punto de revisión. El navegador valida el texto.
El usuario confirma la operación en el destino elegido. Desde portada se
crea un documento nuevo. En un documento abierto se usan las operaciones de
anexar o reemplazar ya disponibles. La exportación DBML proporciona contexto
para una segunda propuesta y el JSON existente conserva el documento completo.

## Consecuencias

- El piloto depende del editor estático y sus repositorios locales. Una
  persona puede usarlo con cualquier agente que emita DBML compatible.
- El paso entre el agente y la pestaña es un archivo o texto pegado. La
  revisión y el guardado conservan los permisos del destino elegido.
- Si el piloto detecta trabajo recurrente que requiere operar fuera de la
  pestaña, se puede probar una CLI para archivos proporcionados por la
  persona. Un eventual MCP usaría las mismas operaciones y necesitaría su
  propia calificación de acceso y ciclo de vida.

## Referencias

- [Plan de intercambio con agentes](../../features/nodia-db/intercambio-con-agentes/README.md).
- [Suite de Nodia DB](../../QA/nodiaDB.md).

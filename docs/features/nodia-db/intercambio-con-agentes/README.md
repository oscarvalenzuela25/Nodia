# Nodia DB · Intercambio con agentes

Candidato local implementado y verificado el 2026-12-29.

## Resultado esperado

Pedir un esquema a Codex u otro agente, pegar el resultado en Nodia DB, revisar
las tablas y relaciones, y guardarlo con un nombre. Para iterar, copiar el DBML
del diagrama y entregar al agente el fragmento necesario junto con el cambio
pedido. Los datos llegan al agente cuando la persona decide compartirlos.

## Referencia en Codex y punto de partida

En esta sesión, Codex preparó un esquema DBML a partir de un encargo en lenguaje
natural. El parser y el reconciliador actuales produjeron dos tablas, cinco
columnas y una relación. Una referencia a una columna inexistente se rechazó.
La muestra, las pruebas existentes de proyección y las del modal de importación
pasaron en local, 16 pruebas en total. Esta comprobación acredita el formato y el
importador previo. El [recibo de NOD-006](tickets/NOD-006-verificar-recorrido-con-codex.md#evidencia-y-relevo)
acredita el recorrido guiado completo.

El flujo de referencia entrega un archivo o un bloque de código revisable.
En Nodia DB, el usuario traslada ese artefacto a la pestaña, revisa el efecto y
confirma allí. Un agente con acceso autorizado al navegador puede completar el
pegado y abrir la revisión usando los mismos controles. El paso de aplicar y
guardar corresponde a la persona. La elección del modelo ocurre en el agente.

**Importar esquema** recibe DBML, JSON/DDB y DDL por archivo o texto.
Empieza en JSON por archivo. Desde la portada ofrece crear el diagrama tras la
revisión. Desde el editor puede anexar o reemplazar, con confirmación adicional
para reemplazar contenido. El panel DBML vivo puede aplicar al salir del campo o
al guardar, por lo que la entrada guiada usa el modal de importación.
[Plan 120](../../../mvp/120-nodia-db-migration-plan.md#renovación-de-modales-y-editor--2026-12-15) ·
[Importador actual](../../../../nodia-db/src/modules/formats/components/ImportDialog.tsx) ·
[Regresión DBML e importación](../../../QA/nodiaDB.md#casos).

## Primer corte

1. Abrir **Importar esquema** desde la portada o las acciones del editor y
   elegir **Pegar desde un agente** en el mismo modal. La acción selecciona
   DBML y Texto, enfoca el campo y muestra **Copiar instrucciones** con una
   solicitud editable y una muestra corta. Si el portapapeles falla, el texto
   sigue disponible para selección manual.
2. Copiar la respuesta del agente como texto DBML o cargar un `.dbml` por el
   flujo vigente. **Revisar** usa el parser local y muestra el motor efectivo,
   nombres de tablas, conteos y avisos existentes. El importador actual usa
   el motor genérico desde portada y el del diagrama activo desde el editor.
   Al cambiar el texto, formato o documento de destino, se vuelve a revisar
   antes de aplicar. Los errores conservan el texto y muestran la posición
   del diagnóstico cuando exista.
3. Desde portada, **Continuar** abre el alta habitual con título y destino.
   El guardado sólo ocurre al confirmar ese formulario. Desde un diagrama,
   se conserva **Anexar** como opción inicial y la confirmación explícita de
   **Reemplazar**. Se identifica el destino antes de aplicar. Si el agente
   propone revisar un esquema entero, importar desde portada como diagrama
   nuevo para comparar ambas versiones. Aplicar sobre el diagrama activo
   conserva el historial y las reglas de guardado del editor.
4. Para aportar contexto en otra iteración, usar **Exportar → DBML → Copiar**
   sobre el modelo aplicado. DBML representa tablas, relaciones y enums.
   Para áreas, notas de lienzo, vistas, posiciones y respaldo del documento
   completo, usar la exportación JSON existente. Anexar renombra colisiones
   según el importador. Una iteración del esquema entero puede duplicar tablas
   al anexar. La guía de ese caso dirige a la creación de un diagrama nuevo.

DBML es el contrato de entrada recomendado para el agente. JSON/DDB sigue
siendo el formato de intercambio de documentos, y DDL es útil si ya existe el
esquema de un motor admitido. En Markdown, la persona copia el contenido del
bloque DBML. La instrucción pide texto puro para que el agente pueda entregarlo
sin envoltorio. El modal usa `WorkspaceDialog` y los controles editoriales
existentes. La carga del parser sigue siendo bajo demanda.
[Decisión propuesta](../../../architecture/decisions/ADR-141-nodia-db-agent-schema-handoff.md) ·
[Diseño editorial de Nodia DB](../../../../nodia-db/StyleDesign.md).

### Ejemplo de instrucción y respuesta

> Genera un esquema DBML para proyectos y tareas. Un proyecto puede tener
> muchas tareas. Cada tarea tiene un proyecto y un título obligatorio.
> Usa claves primarias y una referencia entre ambas tablas. Devuelve texto
> DBML listo para pegar. Si falta una decisión de cardinalidad, pregúntame.

```dbml
Table proyectos {
  id integer [pk]
  nombre varchar(120) [not null]
}

Table tareas {
  id integer [pk]
  proyecto_id integer [not null]
  titulo varchar(160) [not null]
}

Ref: tareas.proyecto_id > proyectos.id
```

## Límites y posible evolución

El primer corte funciona en la SPA estática y usa la persistencia local
existente. El importador procesa texto y metadatos de esquema, sin conexión a
la base modelada. IndexedDB por origen y el permiso de carpeta administrado
por el navegador siguen siendo las fuentes de acceso. Se reutiliza el límite
actual de DBML de 2 MiB UTF-8 y el control de complejidad del importador.
Una entrada fallida o una revisión obsoleta queda sin aplicar. Un fallo de
escritura conserva el borrador conforme al destino elegido.
[Contrato de persistencia](../../../mvp/120-nodia-db-migration-plan.md#32-estado-y-operaciones) ·
[Límites de entrada](../../../../nodia-db/src/modules/formats/application/formatTypes.ts).

Después del piloto se decide si la transferencia manual cubre los usos reales.
Si una tarea repetida requiere que el agente lea o escriba artefactos sin abrir
la pestaña, el siguiente experimento sería una CLI local para validar DBML o
producir archivos dentro de una carpeta explícita. Primero se calificaría con
Codex sobre documentos sintéticos y con archivos como frontera. Si varios
agentes necesitan invocarla como herramientas tipadas, se evaluaría un adaptador
MCP local sobre esa misma CLI. Una conexión remota o permisos sobre el perfil
del navegador requieren una decisión de arquitectura y autorización propias.

## Tickets y dependencias

| Orden | Ticket | Entrega |
| --- | --- | --- |
| 1 | [NOD-004](tickets/NOD-004-calificar-intercambio-dbml.md) | Reproducir la transferencia actual y fijar ejemplos y contrato. |
| 2 | [NOD-005](tickets/NOD-005-guiar-el-pegado-en-importar.md) | Incorporar el modo de agente al modal actual. |
| 3 | [NOD-006](tickets/NOD-006-verificar-recorrido-con-codex.md) | Calificar la ida y vuelta y decidir si hay un caso para CLI o MCP. |

Los tres tickets están cerrados en el entorno local. El piloto verificó el
guardado en navegador, la segunda iteración, la carpeta de laboratorio y el
uso sin red. La publicación queda pendiente. El piloto no detectó un caso
recurrente fuera de la pestaña que justifique CLI o MCP.
[Instrucciones de la feature](AGENTS.md) ·
[Suite de Nodia DB](../../../QA/nodiaDB.md) ·
[Ficha candidata](../../../nodia-ai/knowledge/nodia-db/features/agent-schema-handoff.md).

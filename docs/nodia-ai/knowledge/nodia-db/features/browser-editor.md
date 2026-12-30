---
{
  "schema_version": 1,
  "document_id": "nodia-db.browser-editor",
  "product_id": "nodia-db",
  "kind": "feature",
  "revision": 40,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "El editor autónomo está publicado en db.nodia-tools.cv. El candidato de desarrollo incorpora el acceso desde Client y comparte paleta y modo. El candidato local reúne el encuadre para JSON históricos, la estructura de edición y el formato de intercambio con el inicio renovado, la biblioteca lateral, el recorrido interactivo y la preparación sin conexión en segundo plano. También incorpora el resumen visible en la cabecera, herramientas flotantes, recuperación de guardado y un panel de tablas y columnas reordenables. La rama de interfaz añade acceso al portal, modales renovados, propiedades de campos e índices y lectura DBML con numeración y diagnósticos. Persisten diferencias de plantillas y enlaces con el sitio anterior."
  },
  "integration_status": "unregistered",
  "maintainer": "Proyecto Nodia",
  "sources": [
    {
      "path": "docs/mvp/124-nodia-db-editorial-ui.md",
      "kind": "specification"
    },
    {
      "path": "docs/mvp/120-nodia-db-migration-plan.md",
      "kind": "specification"
    },
    {
      "path": "docs/architecture/decisions/ADR-131-nodia-db-standalone-browser-editor.md",
      "kind": "specification"
    }
  ],
  "verification": {
    "checked_on": "2026-12-23",
    "evidence_paths": [
      "docs/evidence/nodia-db-legacy-baseline-20261212.md",
      "docs/evidence/nodia-db-frontend-shell-20261212.md",
      "docs/evidence/nodia-db-local-storage-transfer-20261212.md",
      "docs/evidence/nodia-db-editor-dbml-20261212.md",
      "docs/evidence/nodia-db-formats-20261212.md",
      "docs/evidence/nodia-db-compatibility-20261212.md",
      "docs/evidence/nodia-db-parity-live-20261212.md",
      "docs/evidence/nodia-db-navigation-20261212.md",
      "docs/evidence/nodia-db-editor-parity-20261213.md",
      "docs/evidence/nodia-db-workspace-20261213.md",
      "docs/evidence/nodia-db-visual-refresh-20261215.md",
      "docs/evidence/nodia-db-editorial-bases-20261222.md",
      "docs/evidence/nodia-db-editorial-canvas-20261223.md",
      "docs/evidence/nodia-db-editorial-workbench-20261223.md",
      "docs/evidence/nodia-db-editorial-formats-20261223.md",
      "docs/evidence/nodia-db-editorial-delivery-20261223.md",
      "docs/evidence/nodia-db-editorial-adoption-20261223.md",
      "docs/evidence/nodia-db-editorial-dense-canvas-20261223.md"
    ],
    "notes": "DB-05 verificó la pestaña sin red en Chrome, Firefox y WebKit. La revisión del lienzo se comprobó en Chromium y WebKit locales y con el validador del legado. La ronda de interfaz comprobó el inicio, la biblioteca y el recorrido en su rama de origen. Chrome y Chromium verificaron la cabecera y los controles flotantes. Chrome verificó el reintento de escritura con un archivo de laboratorio y permisos simulados. Chrome y WebKit verificaron el arrastre y la reapertura del orden de tablas y campos. La renovación visual se recorrió en Chrome con perfiles aislados y datos sintéticos."
  },
  "approval": null
}
---

# Editor de diagramas y portabilidad — contexto funcional para NodiaAI

## Qué resuelve y qué significa

Mis diagramas reúne la carpeta local y el almacenamiento del navegador
en un drawer de altura completa. DB-02 incorporó guardado con revisión
y vista previa para restaurar JSON, DDB y ZIP. La persona elige el navegador o una
carpeta autorizada como destino de guardado. La descarga JSON y el
respaldo ZIP permiten trasladar documentos. El lienzo y el inspector
permiten editar tablas, campos, relaciones y otras entidades. Un cambio
DBML válido se aplica al modelo en un lote reversible. El borrador
inválido conserva texto y diagnóstico para su corrección. Archivo
permite revisar antes de anexar o reemplazar. El editor prepara
descargas de esquema, documentación, código, imagen y datos de prueba.
Al encuadrar esquemas densos, el lienzo mantiene las tablas,
sus relaciones y su posición. Los campos se muestran en detalle al
ampliar, enfocar o seleccionar una tabla. Esto cambia la presentación,
y la exportación sigue usando el documento completo.
El candidato de DB-UI-06 conserva el archivo o texto al repetir el
análisis de importación. La vista previa extensa limita el texto mostrado
y conserva completa la salida al copiar o descargar. El editor puede
reintentar la preparación offline desde la pestaña abierta.
[Inventario y alcance](../../../../mvp/120-nodia-db-migration-plan.md#2-inventario-de-paridad).

La [evaluación de DB-UI-06](../../../../evidence/nodia-db-editorial-formats-20261223.md)
cubre presentación, foco y recuperación local. El alcance de integración
en NodiaAI figura como `unregistered`.

La [verificación de DB-UI-07](../../../../evidence/nodia-db-editorial-delivery-20261223.md)
cubre la preparación y descarga de JSON con esquemas densos,
accesibilidad y reversión local. La vista previa emplea el mismo
contrato de intercambio y la descarga conserva todos los datos.

El candidato abre el recorrido de portada en un perfil que todavía no lo
ha visto y que carece de diagramas guardados o carpeta local recordada.
La persona puede cerrarlo y volver a abrirlo con **Recorrido del editor**.
[Primera visita](../../../../mvp/120-nodia-db-migration-plan.md#recorrido-en-la-primera-visita--2026-12-29).

La [validación de adopción](../../../../evidence/nodia-db-editorial-adoption-20261223.md)
documenta el editor en preview de Pages, la lectura con Orca,
la reversión de artefactos y el tiempo de primera apertura
de Exportar. Estas observaciones corresponden a la interfaz
y al procesamiento local del editor.

## Solicitudes en lenguaje natural

| Solicitud ilustrativa | Intención | Aclaración o respuesta esperada |
| --- | --- | --- |
| «Quiero pasar mis diagramas al sitio nuevo». | Traslado con respaldo. | Identificar origen anterior y si los documentos están en el navegador o en una carpeta. |
| «Agrega este esquema al diagrama que tengo abierto». | Importar a un documento existente. | Identificar motor y formato, y confirmar anexar o reemplazar antes de tocar el modelo. |
| «Quiero guardar esta imagen del esquema». | Exportación local. | Elegir imagen o PDF y explicar cómo descargar desde el editor. |
| «Ejecuta el SQL en mi base». | Efecto en una base real. | El flujo del editor genera texto DDL para revisión. La ejecución en una base no es una operación del editor. |

## Operaciones y reglas de acceso

| Operación | Efecto propuesto | Contrato |
| --- | --- | --- |
| Abrir, guardar y duplicar un diagrama | Lee o escribe en navegador o en carpeta. | [Persistencia y compatibilidad](../../../../mvp/120-nodia-db-migration-plan.md#4-migración-de-datos-y-reversión) |
| Editar e importar | Editar el documento local o aplicar a su esquema una importación JSON, DDB, DBML o SQL revisada. | [Editor y operaciones](../../../../mvp/120-nodia-db-migration-plan.md#32-estado-y-operaciones) |
| Exportar documento y respaldo | Descarga formatos con distinta fidelidad. JSON intercambia el documento. DDL, DBML, código, documentación e imágenes proyectan partes del modelo. Los datos de prueba salen como SQL, JSON o CSV. | [Formatos y traslado](../../../../mvp/120-nodia-db-migration-plan.md#41-qué-viaja-entre-orígenes) |
| Recuperar un enlace histórico | Importar una copia JSON o DDB. La lectura directa sólo se probó con respuestas simuladas y queda desactivada. | [Rutas y disponibilidad](../../../../mvp/120-nodia-db-migration-plan.md#33-rutas-enlaces-externos-y-disponibilidad) |

Estos flujos se operan desde la aplicación. Las referencias de esta
ficha no registran una herramienta, endpoint operativo o permiso de
NodiaAI. Para la carpeta se requiere permiso explícito del navegador.
DB-00 observó la lectura Gist con respuestas de laboratorio y la
ausencia de acciones IA en el build autónomo. Tras la preparación en
segundo plano, la pestaña abierta permite editar, guardar, importar y
exportar sin red. Esperar a recuperar la conexión antes de recargar.
Si la preparación falla, el editor muestra una acción de reintento.

## Datos mínimos, búsqueda y recuperación

Identificar documento y fuente, formato, motor y destino. Mis
diagramas busca por título, archivo o motor en ambas fuentes. El recorrido
se abre a demanda y resalta los controles que explica. La búsqueda del lienzo
localiza tablas visibles, campos y otras entidades del documento.

El candidato local conserva las posiciones de un JSON histórico y
encuadra el esquema cuando falta una vista guardada. Seleccionar una
tabla resalta sus relaciones. En Estructura se puede abrir y editar
la tabla. Son funciones de la SPA local, con los permisos y el
alcance de ejecución descritos en esta ficha.

La cabecera muestra estado y fecha de guardado. Las herramientas de
archivo y edición flotan dentro del lienzo. Las flechas y el arrastre
con Espacio desplazan la vista. Ante escritura denegada en una
carpeta, el aviso se puede cerrar. El borrador conserva su estado
pendiente y se puede descargar o guardar al autorizar la escritura.

Estructura se abre u oculta desde la esquina superior izquierda del
lienzo. El panel ofrece edición de campos en la fila y un resumen
plegable de índices. Arrastrar una tabla cambia el orden del listado
sin cambiar sus coordenadas. Tablas y campos también se reordenan
desde su menú. [Plan 120](../../../../mvp/120-nodia-db-migration-plan.md#estructura-y-reordenamiento--2026-12-13).

El modal Crear permite elegir motor y destino mediante tarjetas. La
acción Nuevo diagrama del editor guarda primero los cambios en el
documento abierto. Si falla la escritura, se conserva el borrador.
Las nuevas tablas creadas desde el editor traen un id INTEGER como clave
primaria editable. Al elegir archivo local se sugiere el nombre JSON desde
el título. El menú + de la tabla reúne las acciones de comentario,
restricción única, índice y propiedades.
El color se puede editar desde la muestra de Estructura. El lienzo
muestra los puntos de la tabla bajo el puntero durante una conexión por
arrastre.
Cada tarjeta de Mis diagramas abre su documento y el menú de fila
conserva acceso independiente. En
Estructura, el panel anclado de campo permite editar restricciones y
comentario, y el índice presenta sus columnas en orden. En DBML, Problemas
muestra diagnósticos y Copiar permite recuperar el texto visible. El
acceso Inicio de la cabecera vuelve al portal.
[Renovación del editor](../../../../mvp/120-nodia-db-migration-plan.md#renovación-de-modales-y-editor--2026-12-15).

Importar sólo tras validar la entrada y seleccionar el efecto.
La restauración de biblioteca presenta colisiones antes de guardar.
Anexar desde el editor reasigna IDs en colisión y conserva las referencias.
Ante un error
de parseo o permiso se conserva el borrador y se explica cómo
reintentar. El respaldo se valida con la reapertura y el regreso
al formato anterior en los casos de traslado.

## Integración y evidencia

- [x] Registrar la línea base local del legado con fixtures y navegador.
- [x] Verificar las rutas y preferencias del shell en Chrome.
- [x] Verificar persistencia y traslado con dos orígenes de laboratorio.
- [x] Reabrir el JSON exportado desde la entrada normal del editor legado.
- [x] Verificar edición, historial y DBML desde la entrada normal.
- [x] Validar los formatos de DB-04 desde la entrada normal.
- [x] Documentar servicios externos según la línea base comprobada.

| Revisión | Fuente | Integración |
| --- | --- | --- |
| 1 | [Plan 120](../../../../mvp/120-nodia-db-migration-plan.md) · [Producto](../README.md) | Candidata sin registrar |
| 2 | [Recibo DB-00](../../../../evidence/nodia-db-legacy-baseline-20261212.md) | Línea base del legado, integración candidata |
| 3 | [Alcance frontend](../../../../mvp/120-nodia-db-migration-plan.md) | Compatibilidad de lectura histórica desde el navegador |
| 4 | [Recibo DB-01](../../../../evidence/nodia-db-frontend-shell-20261212.md) | Shell verificado en preview local, sin integración NodiaAI |
| 5 | [Recibo DB-02](../../../../evidence/nodia-db-local-storage-transfer-20261212.md) | Persistencia local y traslado verificados, sin integración NodiaAI |
| 6 | [Recibo DB-03](../../../../evidence/nodia-db-editor-dbml-20261212.md) | Edición y DBML verificados, sin integración NodiaAI |
| 7 | [Recibo DB-04](../../../../evidence/nodia-db-formats-20261212.md) | Importación, exportación y datos de prueba verificados, sin integración NodiaAI |
| 8 | [Recibo DB-05](../../../../evidence/nodia-db-compatibility-20261212.md) | Operación local tras perder la red y enlace histórico con recuperación por archivo |
| 9 | [QA del candidato](../../../../evidence/nodia-db-navigation-20261212.md) | Acceso en demo y con sesión, paleta y modo compartidos y selector español/inglés verificados localmente. |
| 10 | [Paridad del lienzo](../../../../evidence/nodia-db-editor-parity-20261213.md) | Apertura, estructura y formato de intercambio verificados en el candidato local. |
| 11 | [Plan 120](../../../../mvp/120-nodia-db-migration-plan.md#inicio-biblioteca-y-recorrido-guiado--2026-12-13) · [QA local](../../../../evidence/nodia-db-workspace-20261213.md) | Biblioteca lateral, recorrido interactivo y preparación en segundo plano verificados en la rama de interfaz. |
| 12 | [QA de cabecera y permisos](../../../../evidence/nodia-db-editor-parity-20261213.md#cabecera-atajos-y-permisos) | Cabecera, herramientas flotantes y recuperación de escritura verificadas en el candidato local. |
| 13 | [QA de Estructura y menús](../../../../evidence/nodia-db-editor-parity-20261213.md#estructura-y-reordenamiento) | Ajustes locales a panel, comandos y arrastre de tablas y columnas. |
| 14 | [Plan 120](../../../../mvp/120-nodia-db-migration-plan.md#renovación-de-modales-y-editor--2026-12-15) · [QA](../../../../QA/nodiaDB.md#regresión-de-modales-y-editor) | Presentación, navegación y edición local. Las operaciones y permisos de NodiaAI siguen con el alcance de la ficha. |
| 15 | [Ajustes de la revisión](../../../../mvp/120-nodia-db-migration-plan.md#ajustes-de-la-revisión-en-la-vista-previa) | Nuevo diagrama guarda antes de abrir el formulario. Mejora la navegación local, sin nuevas operaciones de NodiaAI. |
| 16 | [Alta y acciones de Estructura](../../../../mvp/120-nodia-db-migration-plan.md#alta-de-tablas-y-acciones-de-estructura) | Clave primaria editable al crear tablas, nombre de archivo sugerido y acciones del inspector. |
| 17 | [Color y arrastre de relaciones](../../../../mvp/120-nodia-db-migration-plan.md#color-y-arrastre-de-relaciones) | Selector directo y visibilidad de puntos de conexión. Se reutilizan las operaciones locales de edición de la tabla y relación. |
| 18 | [Favicon de Nodia DB](../../../../mvp/120-nodia-db-migration-plan.md#favicon-de-nodia-db--2026-12-18) | Las letras DB identifican la pestaña. El cambio es visual y conserva el contexto funcional, las operaciones y los permisos. |
| 19 | [Diseño editorial por componente](../../../../mvp/124-nodia-db-editorial-ui.md) | La renovación se verifica por etapa en el candidato local. La representación editorial y el recorte al mover la cámara conservan el contenido del diagrama, la geometría persistida, las acciones y los permisos. NodiaAI conserva el alcance declarado en esta ficha. |
| 20 | [Lienzo editorial](../../../../evidence/nodia-db-editorial-canvas-20261223.md) | Verificación local de zoom, desplazamiento, accesibilidad, geometría y exportación con datos sintéticos. |
| 21 | [Comandos, inspector y edición](../../../../evidence/nodia-db-editorial-workbench-20261223.md) | Comandos y modales del editor local, con confirmación de distribución, retorno de foco y reintento de DBML. Conserva el alcance declarado de NodiaAI. |
| 20 | [Bases editoriales y QA](../../../../evidence/nodia-db-editorial-bases-20261222.md) | Tipografía de portada verificada en laboratorio. Los conceptos, acciones y permisos del editor conservan su alcance. |
| 21 | [Botones de portada y formularios](../../../../evidence/nodia-db-editorial-bases-20261222.md#db-ui-021--botones) | Presentación responsive y foco. Se conservan el envío, la recuperación ante error y las operaciones del editor. |
| 22 | [Iconos y tooltips](../../../../evidence/nodia-db-editorial-bases-20261222.md#db-ui-022--iconos-y-tooltips) | Se ajustan las áreas activas, el foco y la prioridad de Escape. Los conceptos, las operaciones, los permisos y la interpretación de los resultados se mantienen. |
| 23 | [Campos y recuperación](../../../../evidence/nodia-db-editorial-bases-20261222.md#db-ui-023--campos-de-texto-y-recuperación) | El formulario local señala el valor que exige corrección y conserva el borrador. La validación de tamaño usa las reglas del motor. Las operaciones del editor y las capacidades registradas para NodiaAI conservan su alcance. |
| 24 | [Selects y teclado](../../../../evidence/nodia-db-editorial-bases-20261222.md#db-ui-024--selects-simples-y-múltiples) | Rendimiento y presentación verificados en la interfaz local. La opción histórica y el orden de los nombres seleccionados conservan su significado para el documento. Las capacidades registradas para NodiaAI conservan su alcance. |
| 25 | [Tarjetas e iconos de motor](../../../../evidence/nodia-db-editorial-bases-20261222.md#db-ui-025--choicecards-e-iconos-de-motor) | Los radios y sus leyendas presentan los motores y destinos disponibles. Se verificaron el almacenamiento local y la reapertura en el navegador. Las capacidades registradas para NodiaAI conservan su alcance. |
| 26 | [Casillas e interruptores](../../../../evidence/nodia-db-editorial-bases-20261222.md#db-ui-026--formflag-checkbox-y-switch) | Se verificó el foco de teclado, el borrador de propiedades y el bloqueo durante el guardado. Las opciones, acciones y capacidades registradas para NodiaAI conservan su alcance. |
| 27 | [Controles de color](../../../../evidence/nodia-db-editorial-bases-20261222.md#db-ui-027--formcolor-y-tablecolorpicker) | El editor local valida colores nuevos en hexadecimal, conserva valores históricos al editar otros atributos y aplica el color de Estructura en un solo cambio de historial. Se mantienen las capacidades de NodiaAI. |
| 28 | [Diálogos y secciones](../../../../evidence/nodia-db-editorial-bases-20261222.md#db-ui-028--workspacedialog-y-dialogsection) | Los diálogos mantienen el foco y las acciones durante el desplazamiento y el teclado móvil. Durante el guardado impiden otro envío y el cierre accidental. Se mantienen las capacidades de NodiaAI. |
| 29 | [Editor y confirmaciones](../../../../evidence/nodia-db-editorial-bases-20261222.md#db-ui-029--editordialog-y-confirmaciones) | El editor conserva el borrador si un comando falla. La persona confirma de forma explícita el borrado, reemplazo o descarte local. Se mantienen las capacidades de NodiaAI. |
| 30 | [Biblioteca y Estructura](../../../../evidence/nodia-db-editorial-bases-20261222.md#db-ui-0210--drawer-y-panel-persistente) | Estructura conserva filtro, foco, scroll y borrador DBML cuando se acopla o pasa a hoja inferior. Biblioteca conserva acceso a cabecera y acciones durante el scroll. Se mantienen las capacidades de NodiaAI. |
| 31 | [Menús, popovers y Buscar](../../../../evidence/nodia-db-editorial-bases-20261222.md#db-ui-0211--menú-popover-y-autocompletado) | Los menús siguen el disparador durante el scroll. Buscar muestra etiquetas largas y permite cerrar la lista por teclado antes de cerrar el diálogo. Se mantienen las capacidades de NodiaAI. |
| 32 | [Mensajes y progreso](../../../../evidence/nodia-db-editorial-bases-20261222.md#db-ui-0212--mensajes-y-progreso) | Biblioteca conserva filas durante el refresco. Los fallos de lectura y escritura ofrecen recuperación contextual. El borrador local permanece disponible al reintentar. Se mantienen las capacidades de NodiaAI. |
| 33 | [Acceso, biblioteca y archivo activo](../../../../evidence/nodia-db-editorial-access-20261223.md) | Reabrir el archivo activo desde Biblioteca conserva la sesión de edición. La carpeta elegida para una copia se aplica al guardarla. Actualizar una revisión de respaldo pide elegir de nuevo. La recuperación del enlace desactivado permite importar un archivo. Se mantienen las capacidades de NodiaAI. |

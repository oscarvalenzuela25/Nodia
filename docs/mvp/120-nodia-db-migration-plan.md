# Plan 120 — Migrar Nodia DB al repositorio Nodia

> Borrador del 2026-12-11. Solicitud del usuario: conservar las funciones del
> editor actual, adoptar el stack y el sistema visual de Nodia Client, y
> publicar en Cloudflare con CI/CD en **https://db.nodia-tools.cv**.
> Alcance del 2026-12-12: **sólo frontend**, con los flujos de edición,
> archivos y almacenamiento local del editor actual.
> La migración consta de ocho etapas, `DB-00` a `DB-07`. DB-05 verificó
> el trabajo local tras perder la red y el contrato de enlaces con
> respuestas sintéticas. La lectura remota queda desactivada.
> [DB-06](#db-06--encender-ci-y-ensayar-cloudflare) verificó la entrega
> automática en Pages y ensayó la reversión. [DB-07](#db-07--traslado-piloto-promoción-y-cierre)
> cubre el [ensayo sintético en preview](../evidence/nodia-db-preview-20261212.md),
> la publicación del [PR 214](https://github.com/oscarvalenzuela25/Nodia/pull/214)
> y el [comparativo en el dominio canónico](../evidence/nodia-db-parity-live-20261212.md).
> [Recibo DB-06](../evidence/nodia-db-pages-20261212.md).
> [Línea base DB-00](../evidence/nodia-db-legacy-baseline-20261212.md) ·
> [Recibo DB-01](../evidence/nodia-db-frontend-shell-20261212.md) ·
> [Recibo DB-02](../evidence/nodia-db-local-storage-transfer-20261212.md) ·
> [Recibo DB-03](../evidence/nodia-db-editor-dbml-20261212.md) ·
> [Recibo DB-04](../evidence/nodia-db-formats-20261212.md) ·
> [Recibo DB-05](../evidence/nodia-db-compatibility-20261212.md).
> Decisión propuesta en [ADR-131](../architecture/decisions/ADR-131-nodia-db-standalone-browser-editor.md).
> Contexto candidato en [NodiaAI](../nodia-ai/knowledge/nodia-db/README.md)
> y [ficha del editor](../nodia-ai/knowledge/nodia-db/features/browser-editor.md).

## 1. Punto de partida y resultado esperado

- Base de Nodia: rama remota `development`, SHA
  `6fc55a9951f5e99c3d0b3148639081d913108fa3`. Rama del plan
  `codex/nodia-db-migration`. Antes de implementar, actualizar la base y
  comprobar que los contratos y la numeración siguen vigentes.
- Fuente del comportamiento: checkout **Nodia-DB** en el Escritorio,
  **main** en `92882d5eadcc6a6ef2a950d56439fa8667de5a77`. Los paths
  de la tabla de paridad son relativos a ese árbol. Usar ese SHA como
  referencia reproducible y comparar cualquier actualización explícitamente.
  El archivo AGENTS.md del checkout legado ya tenía cambios locales.
- Verificación en una copia aislada del SHA legado: instalación con
  **npm ci --ignore-scripts --no-audit --no-fund**, lint y build correctos
  en Windows con Node 24.20.0 y npm 11.18.0. Vite 8.1.0 produjo un
  JavaScript principal de 16.441,87 kB minificado y 3.019,97 kB gzip,
  y reportó tamaño de chunks y uso de eval en lottie-web. Son cifras
  de build, sin medición de interacción ni QA funcional del despliegue.
- Entrega de la migración: un editor de diagramas ER público y de
  persistencia local, con build independiente bajo `nodia-db/` en el
  monorepo. La entrada normal es el dominio indicado. Se conserva la
  identidad de los diagramas y los formatos que los usuarios ya pueden
  abrir, producir o compartir, según las dependencias comprobadas en DB-00.
- Usar la marca, los presets, los tokens y los controles de Nodia.
  Compartir paleta y modo entre el portal y Nodia DB en el mismo
  navegador. Ofrecer español e inglés en el orden de Client. Ver §5.
- La reconstrucción del editor parte de sus flujos observables y de
  fixtures sintéticos. Registrar procedencia por familia de código, locales,
  plantillas, tipografías, iconos e imágenes antes de reutilizar material
  legado. El árbol auditado carece de un archivo de licencia en la raíz.
  README y metadatos identifican DrawDB y el upstream publica AGPL-3.0.
  Resolver titularidad, licencia y atribución para cada componente derivado
  antes de incorporarlo y publicar. La alternativa para material sin
  procedencia resuelta es una implementación propia desde los contratos
  comprobados. [Licencia de DrawDB](https://github.com/drawdb-io/drawdb/blob/main/LICENSE).

## 2. Inventario de paridad

El [recibo DB-00](../evidence/nodia-db-legacy-baseline-20261212.md)
contrasta la columna «Comportamiento» desde las entradas normales del
legado y documenta los flujos condicionados. Registrar en la
[suite](../QA/nodiaDB.md) las futuras diferencias con ruta, acción,
entrada, resultado y dependencia. Las referencias de este inventario
están fijadas al SHA de §1.

| ID | Comportamiento y alcance observable | Fuente en Nodia-DB |
| --- | --- | --- |
| P01 | Inicio vacío, alta con nombre, motor y destino (navegador o carpeta), recordar último motor, seis plantillas sembradas y tour guiado reiniciable. Rutas directas para inicio, IDs de diagrama, archivos, plantillas, mantenimiento y 404. | `src/routes/index.jsx`, `src/data/seeds.js`, `src/components/EditorCanvas/CanvasEmptyState.jsx`, `src/components/EditorHeader/Modal/NewDiagramModal.jsx`, `src/utils/tour.js` |
| P02 | Mis Diagramas con dos secciones plegables. Búsqueda por título/archivo/motor, orden reciente, indicador activo, alta, abrir, renombrar, guardar, guardar como/duplicar y eliminar con confirmación. Guardado preventivo antes de cambiar de documento; estado y fecha de guardado visibles; autosave configurable. | `src/components/EditorHeader/SideSheet/MyDiagrams.jsx`, `src/components/EditorHeader/Modal/DuplicateDiagramModal.jsx`, `src/components/Workspace.jsx`, `src/components/EditorHeader/ControlPanel.jsx` |
| P03 | Conectar, cambiar, desconectar y refrescar carpeta externa, leer y guardar archivos JSON en disco, reabrir archivos y recuperar permiso. Almacenamiento del navegador mediante Dexie; respaldo ZIP de registros y plantillas personalizadas, limpieza de caché e IndexedDB desde sus acciones explícitas. | `src/utils/fileSystem.js`, `src/data/db.js`, `src/utils/exportSavedData.js`, `src/utils/cache.js`, `src/components/EditorHeader/ControlPanel.jsx` |
| P04 | Tablas y columnas, orden, PK/NN/UNIQUE, incremento, defaults, checks, comentarios, tipos/longitud, índices, constraints únicas simples y compuestas e herencia según motor. Cambiar motor con diagnóstico de conversiones. Editar, duplicar, cortar/copiar/pegar, ocultar, colorear, plegar y bloquear según entidad. | `src/components/EditorSidePanel/TablesTab/`, `src/components/EditorHeader/Modal/ChangeDatabaseModal.jsx`, `src/context/DiagramContext.jsx`, `src/utils/duplicateTable.js` |
| P05 | FK desde lienzo e inspector, una o varias columnas, cardinalidades, color, dirección, compatibilidad de extremos y acciones ON DELETE/UPDATE. Autodetección de relaciones con confirmación, autolayout, conectores ortogonales/curvos. | `src/components/EditorCanvas/Canvas.jsx`, `src/components/EditorSidePanel/RelationshipsTab/RelationshipInfo.jsx`, `src/utils/autoRelationships.js`, `src/utils/autoArrange.js` |
| P06 | Enums, tipos/dominios definidos por diagrama, catálogo configurable de tipos de usuario, notas de texto y áreas redimensionables, vistas por columnas, joins y condiciones, vistas materializadas donde el motor las expone. Diagnósticos de integridad y vista previa de la consulta de una vista. | `src/components/EditorSidePanel/{EnumsTab,TypesTab,NotesTab,AreasTab,ViewsTab}/`, `src/components/EditorHeader/ConfigureCustomTypes/`, `src/utils/{customTypes,views,issues}.js` |
| P07 | Paneo y zoom, cuadrícula/snap, selección simple/múltiple/por región, mover y redimensionar, centrar, ajustar/restablecer vista, pantalla completa, opciones de encabezado/toolbar/panel y ancho de tablas. Búsqueda global por entidad/campo con foco en lienzo, atajos, undo/redo y Timeline del historial de la sesión. | `src/components/EditorCanvas/Canvas.jsx`, `src/components/FloatingControls.jsx`, `src/components/EditorHeader/Modal/GlobalSearchModal.jsx`, `src/components/EditorHeader/SideSheet/Timeline.jsx`, `src/components/EditorHeader/ControlPanel.jsx` |
| P08 | Editor DBML bidireccional para tablas, relaciones y enums. Debounce de 500 ms y aplicación al salir/guardar. Diagnóstico con posición, borrador inválido recuperable, una operación undo por lote, conciliación de IDs y preservación de datos ajenos a la proyección. | `src/components/EditorSidePanel/DBMLEditor.jsx`, `src/components/CodeEditor/`, `src/utils/dbml/` |
| P09 | Importar JSON y `.ddb`, DBML y SQL DDL por archivo/pegado donde se ofrece. SQL propone anexar y ofrece reemplazar. El parseo y las confirmaciones preceden a los cambios. Posición de errores y motor efectivo visibles. | `src/components/EditorHeader/Modal/{ImportDiagram,ImportSource,Modal}.jsx`, `src/utils/{validateSchema.js,importFrom/,importSQL/}` |
| P10 | Exportar SQL, DBML, JSON, Mermaid, Markdown, PNG, JPEG, SVG, PDF y copiar PNG. Generar Prisma, Drizzle, TypeScript, TypeORM, Laravel Eloquent, Django, SQLAlchemy y Kysely. Exportar datos sintéticos SQL/JSON/CSV con selección de tablas, cantidad, opciones, vista previa, copia y descarga. | `src/components/EditorHeader/ControlPanel.jsx`, `src/components/EditorHeader/Modal/SeedDataModal.jsx`, `src/utils/{exportSQL/,exportAs/,mockData/}` |
| P11 | El selector ofrece 51 idiomas en el código legado, con alias y RTL. El alcance vigente del nuevo editor usa español e inglés, más los controles de tema, modo y parámetros de presentación de §5. | `src/i18n/i18n.js`, `src/i18n/utils/rtl.js`, `src/context/{SettingsContext,LayoutContext}.jsx`, `src/utils/queryConfig.js` |
| P12 | La ruta `/?shareId=…` consume un snapshot si responde el servicio Gist. El código contiene diálogo de compartir/actualizar/revocar y opciones de embed, y un adaptador remoto cuyo valor predeterminado es localhost:5000. La distribución autónoma auditada carece de una acción que abra el diálogo. Comprobar qué ruta y servicio se emplean en el entorno usado para paridad. | `src/api/gists.js`, `src/components/EditorHeader/Modal/Share.jsx`, `src/components/Workspace.jsx`, `src/config/.envs.js`, `.env.sample` |
| P13 | Importación SQL con IA tras fallo del parser depende de `importSqlWithAi`. El árbol normal usa el valor vacío de `ExtensionsContext`. Colaboración y funciones `cloudLoad/cloudSave` también dependen de una integración externa; `CollabContext` aporta operaciones vacías en este árbol. Verificar si existe una distribución con estas extensiones antes de clasificarlas como funciones operativas. | `src/components/EditorHeader/Modal/Modal.jsx`, `src/context/{ExtensionsContext,CollabContext}.jsx`, `src/utils/importAiDiagram.js`, `src/providers/AppProviders.jsx` |

### Límites que debe reproducir la verificación

- IDs de motor `generic`, `mysql`, `postgresql`, `sqlite`, `mariadb`,
  `transactsql` y `oraclesql`. Cubrir los seis dialectos en el dominio.
  Probar Oracle mediante un diagrama histórico: existe soporte de parser
  y exportación pero el alta y el cambio de motor actuales no lo ofrecen
  y duplicar preselecciona MySQL en ese caso. El submenú genérico ofrece
  cinco dialectos. Fijar en fixtures las capacidades reales de cada
  importador y exportador; la importación SQL histórica produce tablas y
  relaciones, y tipos/enums según motor. La creación y exportación de
  vistas tiene su propio recorrido.
- El JSON habitual conserva el modelo de diagrama para intercambiar.
  El ZIP de almacenamiento conserva metadatos extra. Timeline refleja
  la pila de operaciones de la sesión. Diferenciar estas tres garantías.
- El módulo de notas accesible en el editor usa texto plano. El árbol
  contiene un RichEditor sin consumidores. Confirmar esta distinción al
  inventariar dependencias y redactar mensajes de la UI. La descarga PNG es fallback de copia cuando la
  plataforma no ofrece escritura de imágenes al portapapeles.
- Separar funciones de defectos del legado. Abrir un destino ausente
  debe dar feedback y dejar claro el documento activo. La falta de
  permiso de archivo no equivale a guardado correcto. El motor y la
  identidad de un documento jamás cambian por un import fallido.

### Interacciones a fijar en la línea base

- **Lazo de edición.** Guardar desde toolbar y Ctrl/Cmd+S. Probar
  Ctrl/Cmd+Z/Y, atajos de portapapeles y borrar, Ctrl/Cmd+K para búsqueda,
  Alt+E para DBML y teclas de pan/zoom con foco fuera de formularios.
  En Monaco, Ctrl/Cmd+S aplica DBML y evita el guardado global doble.
- **Búsqueda y presentación.** Registrar resultados por nombre/campo,
  selección con flechas/Enter/Escape, exclusión de tablas ocultas y
  tope de 30 resultados. Probar el modo de presentación, pantalla
  completa, cuadrícula, comentarios, tipos, cardinalidad, etiquetas,
  tamaños y coordenadas de depuración. El modo estricto del legado
  oculta avisos de estructura y mantiene diagnósticos DBML.
- **Gestos.** Probar la selección aditiva y el arrastre de selección,
  paneo con espacio/botón auxiliar, zoom con Ctrl/Cmd+rueda, y ajuste
  de vista con elementos ocultos, ampliados o bloqueados. Mantener foco
  de teclado, detección de cancelación y opciones táctiles equivalentes.

## 3. Arquitectura y contrato técnico de destino

### 3.1. Aplicación y dependencias

Usar `nodia-db/` como paquete npm independiente, con AGENTS.md que
enlace las guías en `nodia-client/skills/`. Seguir el precedente de
[Nodia Ecommerce](../../nodia-ecommerce/AGENTS.md) para delimitar
paquetes, pruebas y build. El editor entrega una SPA estática y funciona
sin cuenta. El modelado, el parseo de SQL y DBML, las exportaciones y
el guardado se ejecutan en el navegador. El artefacto se sirve desde
Cloudflare Pages y su alcance técnico es frontend, sin API propia,
servicios de Server, base de datos remota ni Pages Functions. La misma
entrada web sirve escritorio y móvil.

Mantener IndexedDB para diagramas y plantillas del navegador. Usar File
System Access API para leer y escribir JSON en la carpeta que la
persona elija y autorice. Los navegadores sin selector de carpeta
mantienen IndexedDB e importación y descarga de JSON/ZIP. Documentar los
permisos y el traspaso entre orígenes según §4.

| Capa | Decisión y ubicación propuesta |
| --- | --- |
| Entrada | `nodia-db/index.html`, `src/main.tsx`, `src/routes/`, `src/providers/` y `src/layouts/`. Rutas lazy con ErrorBoundary, i18n y MUI. Servir **dist/** de esta app. Puerto local 5175. |
| Módulo | `src/modules/editor/` con **pages/**, **components/**, **hooks/** siguiendo [AGENTS de Client](../../nodia-client/AGENTS.md). **domain/** contiene el documento tipado, dialectos, validación, comandos y geometría puros. **application/** coordina abrir/guardar/importar/exportar y las revisiones de edición. **infrastructure/** conecta archivos, Dexie y formato legado. **workers/** contiene Web Workers del navegador para tareas pesadas cuando los fixtures y medidas los justifiquen. |
| Preferencias | `packages/nodia-ui-preferences/` como fuente compartida de catálogo, fábrica de tema, normalización y controles. El paquete tiene exports explícitos y dependencias React/MUI/Emotion como peers. Consumidores **nodia-client** y `nodia-db` con lockfile propio. Cada entrada aporta storage, traducción y layout. |
| Stack | Partir del [lockfile de Client](../../nodia-client/package-lock.json) y de su [manifiesto](../../nodia-client/package.json). En el SHA base: React 19.2.8, Router 8.3.0, TypeScript 6.0.3, Vite 8.2.1, MUI 9.3.1, Emotion 11.14.x, Zustand 5.0.15, React Hook Form 7.86.0 y Zod 4.4.3, i18next 26.3.6/react-i18next 17.0.11, Sileo 0.1.5, boneyard-js 1.9.0, Vitest 4.1.11 y ESLint 10.8.1. Calificar versiones resueltas al ejecutar DB-01 con el Node fijado por Nodia CI. TanStack Query y Axios se evalúan para la lectura histórica de P12 si se califica un endpoint existente. La edición y el guardado local usan los adaptadores del navegador. |
| Especializadas | Calificar Dexie/IndexedDB, DAGRE, Monaco, DBML y parsers SQL por dialecto, ZIP, PDF, imágenes y el componente de interacción DnD. Fijar en el lockfile la versión que pase fixtures y navegador. Evitar cargar en la entrada librerías de un formato que aún no se pidió. Mantener el grafo como nodos DOM/foco e SVG para conexiones como punto de partida, con geometría independiente y medición antes de cambiar de motor de dibujo. |

Para entregar el paquete compartido, empaquetar el directorio como
dependencia local npm versionada en ambos lockfiles. El piloto DB-01
debe instalar desde cero ambos consumidores en Linux y Windows, sin
workspace raíz, y revisar resolución de peers con **npm ls**,
declaraciones, CSS, assets y un único runtime React en cada bundle.
Una instalación **file:../packages/nodia-ui-preferences** empaquetada con
**install-links=true** es la primera prueba. Evitar imports relativos a
archivos privados de `nodia-client/src` desde la app DB. La revisión
incluye los dos builds, la CI que detecta cambios del paquete y la
regresión de las preferencias de Nodia Client.

### 3.2. Estado y operaciones

1. Modelar `DiagramDocument` con esquema versionado y adaptadores de
   lectura/escritura. Separar identidad y metadatos, contenido, viewport
   y preferencias. Usar IDs opacos y estables; normalizar referencias
   numéricas históricas sin confundir **1** con **"1"**. Modelar índices
   y constraints únicas por nombres de columna donde usa ese formato
   el legado, y vistas y relaciones por ID. Normalizar FK simple y
   compuesta en un arreglo ordenado de pares; conservar cardinalidad,
   acciones y agrupación. Preservar `inherits` por nombre y demás
   detalles de motor en fixtures representativos.
2. Editor: un límite de comandos inmutables con precondiciones, lote
   reversible y referencia al documento/revisión. Selección, overlays,
   pan/zoom y gesto provisional no reconstruyen el modelo entero.
   Terminar un drag en un comando. Descartar resultados obsoletos si
   cambió documento, motor o revisión. Confirmar operaciones que
   sustituyan o borren información. Mantener un stack undo/redo por
   sesión, con mensajes traducibles.
3. Validar toda entrada de archivo, DBML, SQL o Gist antes de aplicarla.
   Tratar texto DDL como datos para parseo y generación. Las muestras de
   QA son sintéticas. Acotar bytes, tamaño expandido del ZIP, entradas,
   complejidad y tiempo de worker. Fijar los valores en DB-00/DB-04 con
   fixtures de volumen legítimo y errores verificables. Renderizar
   nombres, comentarios y notas como texto, validar SVG/URLs y evitar
   cargas externas al exportar. Poner parsers, importadores y exportadores en chunks
   diferidos por intención con reintento local, borrador y foco intactos.
4. API del repositorio por destino: listar, abrir, guardar con revisión
   esperada, duplicar y eliminar. La capa de aplicación coordina un
   escritor por documento, confirma éxito después de commit y conserva
   cambios pendientes en error. Para IndexedDB usar transacción y
   control optimista por revisión, incluso entre pestañas. Para archivo
   comprobar permiso y versión base antes de escribir, y cerrar el
   stream antes de confirmar. Distinguir conflicto, permiso, cuota,
   archivo ausente, formato inválido y fallo inesperado. Usar flush antes
   de cambiar de documento y un aviso de salida sólo si quedan cambios
   pendientes. El estado vacío tras borrar el último elemento también
   se guarda. Cancelar picker se trata como una decisión del usuario.
5. Reusar patrones de Client para carga inicial de listados con
   boneyard-js, revalidación discreta, estados vacío/error/reintento,
   formularios RHF/Zod y feedback Sileo internacionalizado. Las
   escrituras de alta, importación aplicada, exportación, renombrado
   o borrado deben responder desde su acción. El autosave informa
   continuamente en el indicador de guardado y notifica fallos sin
   repetir un toast por alta frecuencia. Los modales conservan datos
   y foco al fallar.

### 3.3. Rutas, enlaces externos y disponibilidad

Implementar `/`, `/diagrams/:id`, `/diagrams/file/:filename`,
`/templates/:id`, `/maintenance`, `/404` y fallback de
Router. Navegar directo, refrescar y usar atrás/adelante con la misma
identidad. Validar ID/nombre y decodificar una vez. Conservar
`theme=light|dark`, `hideHeader`, `hideSidebar` y `hideToolbar`
con valores `true|force` y `tour_step` si se verifica su uso.
El modo en URL es un override de presentación de esa vista y queda
fuera de la preferencia guardada. La vista embebida usa una política
de frame acorde con los orígenes confirmados en DB-00. Los flags de
presentación carecen de autoridad de escritura.

- P12: conservar el formato histórico `data.files["share.json"].content`
  y la identidad `loadedFromGistId` para compatibilidad. Habilitar la
  lectura por `GET /gists/:id` desde el navegador sólo si DB-05 acredita
  un broker HTTPS existente y compatible con el nuevo origen. Validar
  respuesta e identidad antes de abrir la copia y tratar timeout, 404 y
  respuesta inválida. Cuando falte el servicio, la recuperación se hace
  por archivo portable. Las credenciales quedan fuera del frontend y
  esta entrega cubre sólo la lectura de enlaces históricos.
  DB-05 encontró únicamente configuración opcional y un destino local.
  El candidato ofrece importar un JSON o DDB. Activar el lector requiere
  calificar explícitamente un origen fijo con HTTPS, CORS y una copia
  sintética desde el dominio de destino. La URL nunca selecciona el servicio.
- P13: documentar los hooks de IA, colaboración y guardado remoto como
  inventario del legado. El SQL se procesa mediante el parser local.
  Ante error, el editor conserva el borrador y muestra el diagnóstico.

## 4. Migración de datos y reversión

### 4.1. Qué viaja entre orígenes

| Origen o formato | Campos y cuidado de compatibilidad | Migración |
| --- | --- | --- |
| `nodiaDB` en IndexedDB versión Dexie 67 | Stores **diagrams** con `++id,lastModified,loadedFromGistId,diagramId` y **templates** con `++id,custom,templateId`. El legado consulta UUID, pero `drawDB` antiguo puede aportar registros con ID numérico y faltantes. | Exportar desde el origen previo e importar con revisión. Mantener UUID existente. Generar ID determinista o persistir el mapeo origen→destino una vez para los registros sin UUID. Persistir metadatos y reconciliar por importación repetida. |
| Archivo de carpeta | `name`, `database`, `lastModified`, `tables`, `references`, `notes`, `areas`, `views`, `pan`, `zoom`, `types/enums` según motor; archivo JSON seleccionado por usuario. | Conectar la carpeta desde el nuevo dominio. Abrir primero y detectar conflictos con cambios externos. Mantener los nombres y el escritor compatible durante la transición. |
| JSON de exportación y copia ZIP | Los formatos de intercambio usan `relationships` y `subjectAreas`. El ZIP legado usa `diagrams/` y `templates/` y nombres con ID local. Una plantilla usa `title` y `templateId`. El JSON del menú carece de parte de los metadatos y viewport. | Leer ambos nombres de campo. Si ambas variantes están presentes y discrepan, mostrar conflicto de formato. Admitir .ddb, un JSON o lote ZIP compatible. Los defaults de campos ausentes se documentan en el decoder. |
| Preferencias y handle de carpeta | El legado conserva `settings`, idioma del detector, `custom_types`, `versions_cache`, `nodia_tour_completed` y `nodia_last_selected_db` en almacenamiento local. `nodia_fs_store/handles/vault_folder_handle` guarda un handle de navegador. El ZIP de “exportar datos guardados” original no incluye toda esta configuración ni las carpetas. | Opción de exportar/importar preferencias ordinarias y tipos de usuario desde el origen legado mediante el puente de respaldo cuando haga falta. Solicitar la carpeta y el permiso de nuevo. Caché reconstruible y handles se quedan en su origen. |

Cada host, esquema y puerto define su almacenamiento. Un redirect,
subdominio hermano, preview o cambio de puerto no mueve IndexedDB ni
localStorage. El picker de carpeta requiere soporte, contexto seguro y
activación por gesto. Mantener siempre el camino JSON/ZIP + navegador
para otros navegadores. [Aislamiento por origen](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy) ·
[Selector de carpeta](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker) ·
[Permiso de archivo](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemHandle/requestPermission).

### 4.2. Runbook para el primer traslado

Si el legado ya usa exactamente **https://db.nodia-tools.cv**, calificar
el caso de reemplazar sólo el build en el mismo origen. Exportar primero.
Mantener los stores que lee la versión anterior y migrar de forma
aditiva con una marca de versión. Probar una pestaña antigua abierta,
transacción abortada y vuelta al build previo en ese origen. Si la URL
anterior es distinta, aplicar el respaldo e importación con dos orígenes
del procedimiento siguiente.

1. Identificar URL, puerto o instalación legada de cada perfil piloto,
   tecnologías de storage y disponibilidad real de “Exportar datos
   guardados”. Abrir el origen de verdad e inventariar conteos de
   diagramas y plantillas de usuario. Usar un perfil/fixture sintético
   primero. Si se detecta `drawDB` sin conversión, conservar original y
   ejecutar el lector en ese origen. Nunca solicitar ni transportar
   perfiles completos, sesiones, cookies o tokens.
2. Exportar ZIP legado desde esa misma sesión y guardar una copia
   aparte. Si el respaldo legado pierde metadatos necesarios
   (preferencias/tipos o IDs), habilitar un exportador explícito en el
   origen anterior con nombre y versión de esquema, metadatos, conteos
   y archivo descargable. El puente sólo lee y produce un backup local.
   Guardar/duplicar aparte los JSON de la carpeta que se va a reutilizar.
3. Abrir **https://db.nodia-tools.cv**, importar desde **Mis diagramas**
   y revisar un resumen con incluidos, saltados, inválidos y colisiones.
   Validar todo el lote elegido antes del commit de IndexedDB, con
   revisión esperada. Cuando el contenido coincide conservar un único
   registro. Si la misma identidad tiene cambios, dar opción explícita de
   omitir, importar copia con nuevo ID o reemplazar tras ver la diferencia.
   El mismo archivo y decisión repetidos recuperan su recibo en vez de
   multiplicar copias. Al fallar, conservar el origen, el destino previo
   y el informe para reintentar.
4. Seleccionar la carpeta desde el dominio nuevo. Abrir en lectura y
   verificar archivo y revisión; pasar a escritura con consentimiento.
   Solo un editor activo por archivo durante el traslado. La comparación previa con el disco detecta
   conflictos observables y debe ir antes de abrir el escritor. Ante cambios de
   disco (incluido sync de Obsidian/Dropbox), reabrir, guardar una copia
   o reintentar tras resolver el conflicto. Usar los permisos de lectura
   y escritura que el navegador efectivamente conceda.
5. Comparar antes/después conteos, IDs, nombres, motores, entidades,
   relaciones, tipos, viewport y plantillas según formato original.
   Reabrir dos documentos y hacer una prueba guardar/recargar y una
   exportación de vuelta sin sobrescribir originales. Verificar dos
   pestañas, una falla de escritura, una restauración doble y un abrir
   desde Firefox/Safari sin acceso a carpeta. Si falta un dato, detener
   el traslado del lote y guardar el respaldo y la diferencia.
6. Conservar origen anterior y sus backups durante la ventana de
   convivencia. Comunicar cómo abrirlo para exportar. Añadir redirección
   sólo tras confirmar uso y accesibilidad del origen anterior.
   Los enlaces a IDs locales se resuelven después de restaurar sus
   documentos. Preservar query y segmento al redirigir enlaces portables
   verificados, y mantener una entrada accesible para migrar.

Preparar exportación inversa **JSON compatible/ZIP** desde el build
nuevo antes de tocar DNS. Para deshacer aplicación, congelar escrituras
críticas en la versión problemática, respaldar cambios hechos en el
origen nuevo, y restaurar release compatible o importar manualmente en
el origen anterior. Un rollback de aplicación no restaura datos ni
permisos. Mantener compatibilidad lectora/escritora en el mismo dominio
mientras haya un release anterior elegible; si una versión de IndexedDB
impide volver al build previo, conservar el schema durante la ventana o
entregar y ensayar una restauración explícita antes de promover.

## 5. Apariencia, idioma y Modern Web Guidance

- Extraer del código real `src/providers/MUIProvider.tsx`, `src/theme/`,
  `src/themes/`, `src/store/configStore.tsx` y
  `src/components/{ThemePresetSelector,ThemeSelector,LanguageSelector}/`
  de Client. El selector carga el catálogo documentado de 44 opciones
  en [Plan108](108-user-theme-presets.md), o el vigente al implementar,
  con la [licencia de tweakcn](../../nodia-client/public/licenses/tweakcn.txt). `themeId` es independiente de
  `themeType` (`light | dark`). Nodia/oscuro es el default para una
  preferencia nueva, y los valores válidos del usuario tienen prioridad.
  Conservar la forma y clave `configStore` en Client y `app_language`
  para ES/EN donde aplica. En DB migrar `settings.mode` al restaurar
  una copia legada. Probar guardado fallido y volver al valor anterior
  con el editor intacto.
- Desde el 2026-12-12, mostrar el selector de idioma antes de paleta y
  modo, con la separación responsive de Client. El menú ofrece
  español e inglés, en ese orden. Si el idioma local ya no está
  disponible, usar el idioma compatible del navegador o español.
  El formato de diagramas, los textos escritos por el usuario y el SQL
  se conservan independientemente del idioma de interfaz.
- La cabecera usa la tipografía y el degradado de producto de CV,
  AI y Teacher. Client coloca el acceso público de Nodia DB
  inmediatamente después de Inicio en su navegación demo y con sesión.
  Ambos accesos tienen nombre accesible y tooltip.
- Los hosts HTTPS del portal y Nodia DB comparten `themeId` y
  `themeType` mediante una [cookie de dominio](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie).
  Una elección compartida válida tiene prioridad al entrar y al volver
  a la pestaña. El portal puede inicializarla al leer una preferencia
  guardada con anterioridad. `?theme=light|dark` afecta sólo la vista
  del editor. Las previews mantienen su almacenamiento local.
  Alternar preferencias con el inspector o DBML abiertos conserva
  selección, texto, foco y undo. La [ADR-131](../architecture/decisions/ADR-131-nodia-db-standalone-browser-editor.md)
  fija el alcance de los valores compartidos.
  [Pruebas del candidato](../evidence/nodia-db-navigation-20261212.md).
- Leer [DESIGN.md](../../nodia-client/DESIGN.md) y las
  [skills de Client](../../nodia-client/AGENTS.md#skills-locales-y-prioridad-sobre-superpowers)
  antes de diseñar la interfaz. Aplicar la
  [matriz de Modern Web Guidance](../../nodia-client/AGENTS.md#modern-web-guidance)
  de Client. Empezar por las guías locales de la
  [skill](../../nodia-client/skills/modern-web-guidance/SKILL.md)
  (GoogleChrome/modern-web-guidance,
  `64a6d708f5a43f2cd3fde5d4d7db3905ba1bdf65`). Para un patrón que
  no cubre la matriz, buscar una guía por comportamiento. Si hace falta
  el CLI, usar la versión publicada que corresponde a la revisión fijada
  en [skills-lock](../../nodia-client/skills/skills-lock.json). Adaptar las
  decisiones a MUI, Emotion y el tema. Aplicar `create-component`,
  `frontend-quality`, `frontend-design`, `composition-patterns`,
  `responsive-design` y `accessibility` según el cambio. Consultar las
  guías de tipos, Vitest, Vite y rendimiento React según alcance.
  Registrar la guía, la decisión y la prueba por interacción.

### Diseño del espacio de trabajo

En escritorio, dar prioridad al lienzo e incluir biblioteca de diagramas,
navegador de entidades plegable e inspector contextual. En móvil,
mantener el lienzo con zoom accesible y abrir biblioteca e inspector en
paneles a demanda. Mostrar una superficie modal por vez y comprobar que
el teclado virtual deja visible el control enfocado. Evitar scroll
horizontal global y acciones que dependan de hover. Mantener los
objetivos táctiles de 44 px, nombres accesibles, foco visible,
contraste WCAG 2.2 AA y uso al 200 % de zoom. Mostrar estado de
guardado, permiso del archivo y diagnósticos con texto breve.

Revisar con datos sintéticos a 1440 y 390 px en claro y oscuro. Incluir
inicio con alta/importación, modelo activo, DBML y diagnósticos, elección
de destino, reautorización de carpeta, importación con vista previa y
error de guardado. La propuesta visual puede expresarse con el mismo
shell MUI del editor. Conservar decisiones y enlaces en el ticket. Guardar capturas fuera de Git según la [política de evidencia](../evidence/README.md).

| Interacción | Regla de diseño y comprobación | Guía local |
| --- | --- | --- |
| Inspector y biblioteca | Componer cada panel para el ancho disponible, con disposición apilada usable como base. Usar consultas de contenedor cuando aporten valor. Estrechar el inspector en escritorio y comprobar foco, acciones, scroll local y selección. | [Estilos por ancho del contenedor](../../nodia-client/skills/modern-web-guidance/guides/css/size-aware-styling.md) |
| Confirmación de borrado y reemplazo | Mantener un diálogo MUI con nombre accesible y foco inicial en la acción segura. Probar tabulación, Escape y retorno al disparador. Si falla una operación, conservar texto, valores y contexto de reintento. | [Diálogos](../../nodia-client/skills/modern-web-guidance/guides/ui-components/dialog.md) |
| Tema e inicio | Declarar los dos esquemas en HTML y aplicar `color-scheme` en la raíz según el modo efectivo de Nodia. Verificar controles nativos, scrollbars y recarga en frío de ambos modos sin reiniciar el editor. | [Tema oscuro](../../nodia-client/skills/modern-web-guidance/guides/visual-design/dark-mode.md) |
| Mover entidades, enlazar y reordenar campos | Dar un asa identificable y limitar a ella el bloqueo de gestos nativos. Limpiar estado del arrastre al perder captura o cancelar. Exponer las mismas operaciones con teclado y botones de clic/toque. Comprobar que seleccionar texto y tocar controles dentro de los nodos conserva su comportamiento. | [Arrastre](../../nodia-client/skills/modern-web-guidance/guides/ui-behaviors/drag.md) · [WCAG 2.2, arrastre](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) |
| Respuesta del editor | Medir apertura del inspector y acciones del lienzo. Separar espera de entrada, procesamiento y presentación para decidir dónde optimizar. Si se difiere el render de listados fuera de pantalla, reservar su tamaño y verificar alcance secuencial por teclado. Mantener reintento local para chunks. | [Diagnóstico de INP](../../nodia-client/skills/modern-web-guidance/guides/performance/identify-inp-causes.md) · [Renderizado diferido](../../nodia-client/skills/modern-web-guidance/guides/performance/defer-rendering-heavy-content.md) |

### Revisión del lienzo y de la apertura JSON — 2026-12-13

- Abrir o reemplazar con un JSON conserva las coordenadas con signo y
  decimales. Si incluye una cámara válida, el editor la usa. Si falta,
  encuadra el contenido inicial con el tamaño medido del lienzo. Las
  ediciones del modelo mantienen ese encuadre hasta el primer ajuste de
  vista, que se guarda según el modo de guardado. Anexar a un esquema
  existente conserva la vista de destino. Ordenar las tablas requiere
  ejecutar el comando de disposición.
- El dibujo y la exportación visual usan las mismas dimensiones y los
  mismos puertos de columna. El conector ortogonal con esquinas
  redondeadas es el inicial. Se respetan las preferencias guardadas.
  El enrutamiento busca bordes enfrentados y carriles libres. Seleccionar
  una tabla resalta sus relaciones y atenúa las demás. Plegar conserva
  las columnas relacionadas.
- Estructura ocupa el lado izquierdo desde 600 px y se abre a demanda
  en móvil. La selección en el lienzo deja la estructura disponible.
  La edición explícita abre la entidad en su categoría. El acordeón
  permite modificar campos y relaciones en contexto. Los controles
  de zoom, búsqueda y conexión siguen disponibles desde el lienzo.
  El arrastre de tablas en Estructura cambia el orden de la lista y
  conserva sus coordenadas. Tablas y columnas ofrecen un menú para
  mover un elemento y guardan el orden elegido.
- JSON de intercambio proyecta los valores que requiere el lector
  histórico. Una extensión versionada recupera los originales cuando
  el campo proyectado se conserva. Los formatos de carpeta y respaldo
  preservan su contrato de almacenamiento.

[Regresión P04, P05, P07, P09 y P10](../QA/nodiaDB.md) ·
[Verificación del candidato](../evidence/nodia-db-editor-parity-20261213.md).

### Inicio, biblioteca y recorrido guiado — 2026-12-13

El área bajo la cabecera muestra la cuadrícula de puntos hasta los
bordes. El inicio pone las acciones Crear diagrama, Importar esquema y
Recorrido del editor junto a una ilustración de un esquema relacional.
La cuadrícula del documento abierto sigue la opción de cuadrícula del editor.

**Mis diagramas** abre un drawer derecho de altura completa, situado
después del selector de modo. El acceso compacto conserva su nombre
accesible. La biblioteca reúne Carpeta local y Almacenamiento del
navegador en secciones plegables, con búsqueda común por nombre, archivo
o motor. Los permisos, la apertura y las acciones de cada fila siguen su
origen. Las filas muestran la cantidad de tablas cuando está disponible
en su metadato. La búsqueda conserva su valor al cambiar de ancho.
Importar archivo y Descargar respaldo ZIP quedan al pie del drawer.

El recorrido a demanda usa Driver.js y destaca controles que se pueden
accionar. En el inicio muestra creación, biblioteca e importación. En el
editor muestra Añadir tabla, Conectar campos y DBML. La persona puede
avanzar, retroceder, cerrar y reiniciar. Escape restaura el foco.
Los scripts diferidos se preparan en segundo plano. Si la preparación
falla, el editor muestra el reintento. La cuadrícula y el drawer
respetan el tema efectivo y el diseño del espacio disponible.
[QA](../QA/nodiaDB.md) · [Resultados del candidato](../evidence/nodia-db-workspace-20261213.md) ·
[Configuración de Driver.js](https://driverjs.com/docs/configuration).

### Recorrido en la primera visita — 2026-12-29

El tour se abre automáticamente en la portada visible si el navegador
todavía no lo ha mostrado y no tiene diagramas guardados ni recuerda una
carpeta local. La aplicación comprueba la biblioteca sin leer los diagramas.
La marca local se guarda cuando Driver.js arranca, incluso si la persona
cierra el primer paso. Si el script falla, la próxima visita puede volver a
intentarlo. **Recorrido del editor** permite iniciar el tour manualmente.
Escape devuelve el foco a ese botón.

El inicio automático queda fuera de los enlaces compartidos, los
documentos, la presentación y las portadas con controles ocultos. Cuando
no se puede comprobar el historial local, el botón permite abrir el
recorrido manualmente. El candidato se verificó en Edge a 320 y 1.440 px.
[Incidente DB-UI-02](../../ERRORES.md#db-ui-02--el-recorrido-de-bienvenida-no-arrancaba-en-la-primera-visita).

### Cabecera y controles flotantes — 2026-12-13

La cabecera común reúne la marca, el título del diagrama, el motor,
los conteos y el estado de guardado. Cuando existe un guardado
confirmado se muestra su fecha y hora localizadas. El resumen está
siempre visible en la cabecera del editor. Los selectores de idioma,
paleta y modo mantienen su orden antes de Mis diagramas.

Archivo, Añadir, Vista y las herramientas de edición flotan al pie del
lienzo. Archivo da acceso a guardar, descargar y abrir los detalles
del diagrama. Los menús identifican sus acciones con iconos, atajos
activos y descripciones cuando el nombre requiere contexto. Los
tooltips de la barra explican para qué sirve cada acceso. La
navegación y el zoom tienen sus propios grupos.
Los grupos se acomodan al ancho del lienzo y el encuadre reserva el
espacio que ocupan. Las flechas desplazan la vista como los botones
de navegación. Mantener Espacio mientras se arrastra activa el
desplazamiento temporal. Los controles muestran los atajos y los
campos y diálogos conservan sus propias teclas.

Abrir un archivo de carpeta requiere permiso de lectura. Guardarlo
requiere permiso de escritura. Si falla el guardado, el editor
conserva el borrador y el estado de cambios pendientes. La X oculta
el aviso, que también ofrece descargar el borrador. La acción
Autorizar y guardar solicita escritura mediante un gesto explícito.
El aviso reaparece si falla un nuevo intento. Las notificaciones
largas ajustan su texto al ancho y conservan el acceso a las acciones.
[Regresión P03 y P07](../QA/nodiaDB.md) ·
[Verificación del candidato](../evidence/nodia-db-editor-parity-20261213.md#cabecera-atajos-y-permisos).

### Estructura y reordenamiento — 2026-12-13

El botón superior izquierdo del lienzo muestra u oculta Estructura
con un tooltip adaptado al estado. El panel presenta entidades en
filas continuas. El chevrón derecho abre y cierra el detalle de cada
entidad. El detalle de tabla agrupa nombre, campos, claves, nulabilidad,
índices y acciones. Las filas de campos se adaptan al espacio disponible.

Al arrastrar un asa, la fila sigue al puntero y las vecinas muestran
el espacio de destino. Soltar dentro de la lista confirma un solo
cambio de orden. Escape, perder la captura o soltar fuera cancela el
movimiento. El foco vuelve al control y el menú permite mover con
clic, toque o teclado. Reordenar tablas modifica la lista, mantiene
sus coordenadas y conserva la selección y el detalle abierto.
[Regresión P04 y P07](../QA/nodiaDB.md) ·
[Verificación del candidato](../evidence/nodia-db-editor-parity-20261213.md#estructura-y-reordenamiento).

### Renovación de modales y editor — 2026-12-15

En el inicio, el botón con el icono Inicio de Client enlaza al portal
Nodia y muestra «Ir a inicio». Con cabecera visible, la portada deja
de mostrar Vista. Con la URL de portada sin cabecera, Mis diagramas
y Vista se alinean a la derecha, en ese orden. En el editor se
mantiene Vista en la barra flotante y se retira de ese menú Cabecera.
Los enlaces existentes con hideHeader conservan su efecto.

La cuadrícula del editor se extiende por el fondo de la página bajo la
cabecera, con un único origen de puntos que sigue el pan y el zoom. La
preferencia de cuadrícula gobierna el área completa. La cabecera,
los paneles de trabajo y las tablas mantienen superficies opacas.

Crear diagrama abre un modal con nombre y tarjetas de motor y destino.
Tiene como referencia la creación del sitio anterior y conserva los
motores, los repositorios y los permisos del candidato. Importar permite
elegir formato, usar archivo o texto, revisar y confirmar. Los demás
modales usan la misma estructura, con cierre visible, encabezado
identificado, cuerpo desplazable y acciones alcanzables en pantallas
estrechas. Editar tabla ofrece selector de color con entrada hexadecimal.
El control de ancho se retira del formulario. El ancho histórico sigue
en el documento y se puede ajustar desde el lienzo.

Estructura agrupa las propiedades de campo y las opciones de índices en
paneles anclados. Los índices muestran sus columnas en orden. El panel
conserva edición completa, confirmaciones y reordenamiento. El editor
DBML añade numeración, resaltado, copia, conteos y diagnóstico plegable.
La copia toma el texto visible, incluido un borrador inválido. La
aplicación sigue usando la revisión y las reglas de guardado de DBML.

El impacto es de presentación e interacción web. Los contratos de
persistencia y permisos de carpeta permanecen como se describen arriba.
[Regresión de interfaz](../QA/nodiaDB.md#regresión-de-modales-y-editor) ·
[Verificación local](../evidence/nodia-db-visual-refresh-20261215.md).

#### Ajustes de la revisión en la vista previa

El lienzo deja de mostrar un marco en reposo y conserva el indicador de
foco del teclado. El acceso a Estructura mide 44 × 44 px y usa el mismo
perímetro circular para el botón y su superficie. La lista de índices tiene
6 px de relleno. El reordenamiento de campos se concentra en el asa de
arrastre, con comandos de teclado disponibles desde esa misma asa.

El listado de Buscar se monta mediante el portal del autocomplete y se
posiciona respecto al campo y al viewport. La cabecera y las tarjetas de
creación usan las marcas de PostgreSQL, MySQL, SQLite, MariaDB y SQL Server.
Los iconos se incluyen en el build para usarlos sin red.
[Devicon v2.16.0](https://github.com/devicons/devicon/tree/v2.16.0/icons) ·
[Aviso de licencia](../../nodia-db/public/licenses/devicon.txt).

Nuevo diagrama está en las acciones del documento. Si hay cambios, el
gesto guarda la revisión activa antes de mostrar el modal, incluso con el
guardado automático desactivado. En carpeta solicita escritura si hace
falta. Ante un fallo deja el borrador en el editor y habilita su
recuperación. En Mis diagramas, toda la tarjeta abre el documento
correspondiente. Su botón de tres puntos opera el menú de forma
independiente.

#### Alta de tablas y acciones de Estructura

Al elegir archivo local, el formulario sugiere el nombre JSON derivado
del título con las reglas de nombres del repositorio de carpeta. La
sugerencia sigue al título hasta que se escribe un nombre propio. Al
borrar el nombre personalizado y salir del campo, vuelve la sugerencia.

Tanto el botón de Estructura como el formulario de la barra del lienzo
crean la tabla con una columna editable id INTEGER marcada como clave
primaria. La tabla y la columna se incorporan en una sola operación del
historial. Los contratos de importación y duplicación usan la definición
de tablas de sus respectivos orígenes.

En el lienzo se arrastra desde el encabezado de la entidad. El mismo
botón permite mover con flechas cuando tiene el foco. La selección
conserva la posición del icono y del nombre en la cabecera. En Estructura,
una línea de color resalta la tabla abierta y el asa del campo solitario
se muestra deshabilitada. El menú + agrupa comentario, restricción
única, índice y propiedades de tabla. El resumen de índices se muestra
cuando hay índices en la tabla. La gestión de índices y restricciones
está disponible al accionar el menú.

#### Color y arrastre de relaciones

Estructura separa el nombre, los campos y las acciones de la tabla
expandida. Su muestra es un selector de color nativo. La vista previa
del control acompaña la selección y el editor registra un cambio al
confirmar el color. El cambio usa el historial de la tabla.

Durante el arrastre de una relación, el lienzo revela los puntos de la
tabla bajo el puntero y mantiene marcado el origen. Los puntos vuelven
a ocultarse al salir de la tabla. Soltar en una columna aplica las
validaciones existentes de relaciones. Escape cancela la interacción
y el siguiente intento empieza desde el gesto nuevo. La ayuda de la
columna deja espacio para alcanzar los puntos al hacer zoom.

### Favicon de Nodia DB — 2026-12-18

La pestaña del navegador distingue Nodia DB con las letras **DB**,
el degradado de Nodia y un fondo transparente. El PNG de 32 × 32 px
se sirve como archivo en desarrollo y se incrusta en el HTML del build.
La comprobación local confirmó que el archivo de salida y el icono
incrustado coinciden con el PNG del candidato. El mockup muestra
su lectura a 16 px en pestañas claras y oscuras.

## 6. CI/CD a Cloudflare

### 6.1. Contrato de CI y CD

Usar **Cloudflare Pages Direct Upload**, proyecto `nodia-db-editor`
con rama de producción `master`. DB-06 comprobó que `nodia-db` ya
pertenece al legado con Git. Reusar la disciplina de artefacto y
comprobación previa de [Nodia CI](../../.github/workflows/ci.yml),
[preview Ecommerce](../../.github/workflows/ecommerce-pages-preview.yml)
y [ops/ci](../../ops/ci/README.md). La decisión y el contraste con
Workers Static Assets están en el ADR-131. Confirmar disponibilidad del
nombre, cuenta y zona durante DB-06. Pages recibe estáticos ya
construidos desde Actions. [CI para Direct Upload](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/).

| Evento | Job y resultado |
| --- | --- |
| PR hacia development/master | Check de Nodia CI. Agregar bandera y job **nodia_db** a `ops/ci/classify-changes.mjs`, `ops/ci/check-results.mjs` y sus tests. `nodia-db/` activa DB; el paquete compartido activa DB y Client. Conservar triggers que permiten emitir el check obligatorio en cambios irrelevantes. PR de forks ejecuta validación sin secretos. |
| Push confiable a development | CI compila y sella candidato. Un workflow separado consume un evento `workflow_run` de CI exitoso, filtrado por repositorio y `head_branch=development`, y despliega a un preview de Pages. Antes del merge, un PR valida en ejecución sin credenciales. Pages preview es un origen distinto y usa sólo fixtures sintéticos. |
| Push a master y promoción | CI genera el candidato del SHA de master si hay cambios de DB en el push o desde el último build público. Tras CI exitosa, un disparador independiente valida el candidato vigente y envía `workflow_dispatch` sobre `master` con `ci_run_id` y `ci_run_attempt`. `nodia-db-production` valida y publica ese artefacto. Una CI manual permite preparar un candidato para intervención operativa. |
| Comprobación y rollback | Job separado obtiene ID, URL y commit y verifica bytes de smoke, también en `https://db.nodia-tools.cv`. Los workflows de producción y rollback comparten exclusión por entorno, sin cancelar envíos activos. Un timeout de envío exige conciliar historial por release, bytes y marcador antes de volver a emitir. |

Crear en nodia-db los comandos de desarrollo, validación y humo del
build. Partir del siguiente recorrido local y reproducirlo en CI con el
Node vigente (24.22.2 en el SHA base). Fijar CLI y Actions siguiendo los
pins existentes.

~~~bash
npm --prefix nodia-db ci
npm --prefix nodia-db run typecheck
npm --prefix nodia-db run lint
npm --prefix nodia-db test
npm --prefix nodia-db run build
npm --prefix nodia-db run test:build
npm --prefix nodia-db run dev
~~~

Usar npm run preview en el paquete para el humo sobre dist. El job de
build de DB no necesita consultar VPS o la versión instalada para
compilar. El agregado de CI existente en master conserva sus propios
controles de publicación de Nodia.

El job CI empaqueta `site/` a partir de dist y `manifest.json`
fuera del sitio con SHA, versiones de build, paths, bytes y SHA-256 por
archivo. Validar que el artefacto publicado sólo contenga estáticos y
configuración de servicio estático. Rechazar Pages Functions y
`_worker.js`. Publica un `nodia-db-build.json` mínimo de identificación
del build con política no-store. El job CD verifica repositorio, workflow
esperado, evento, intento, conclusión, rama, SHA, tamaño y digest del
artefacto desde Actions y manifiesto interno antes de subir. Protege
extracción de ZIP (ruta, enlaces, entradas duplicadas y límites).
Obtiene herramientas de verificación/despliegue desde un checkout
confiable, instala la CLI fijada y trata el artefacto sólo como estáticos.
Aísla `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` de mínimo
alcance y `NODIA_DB_PAGES_PROJECT` en los ambientes operativos de DB.
El token de despliegue no se necesita para build, tests, preview local
ni DNS. Registrar proyecto, entorno, SHA, run, intento, artefacto,
digest, ID/URL/etapa de Pages, candidato anterior y resultado de
smoke. Crear el marcador de envío a partir de SHA, digest del árbol,
run e intento. Registrar la intención y el candidato anterior antes
del POST. Conciliar el mismo marcador en el historial del proyecto y
corroborar los bytes de smoke al recuperarse de un timeout.
Mantener copia del último release sano verificable según el
contrato de retención. [Eventos de Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_run).

### 6.2. Provisionar y promover

1. El operador verifica titularidad de **nodia-tools.cv**, cuenta Pages,
   políticas y registros que ya ocupan **db.nodia-tools.cv** (incluidos
   conflictos y CAA). DB-06 creó el proyecto mediante la API de Pages
   con rama `master`. Las siguientes invocaciones muestran el contrato
   del CLI fijado, una sola subida según el ambiente desde
   el artefacto verificado. SOURCE_SHA y RELEASE_MARKER provienen del
   recibo de CI comprobado en CD.

   ~~~bash
   wrangler pages deploy ./site --project-name nodia-db-editor --branch development --commit-hash "$SOURCE_SHA" --commit-message "$RELEASE_MARKER" --commit-dirty=false
   wrangler pages deploy ./site --project-name nodia-db-editor --branch master --commit-hash "$SOURCE_SHA" --commit-message "$RELEASE_MARKER" --commit-dirty=false
   ~~~

2. Ensayar preview con HTTPS, **noindex**, fixtures sin datos reales y
   smoke en URL inmutable. Si la organización requiere Cloudflare Access,
   preparar su prueba de humo con la política y el medio aprobados.
   Servir deep links mediante fallback SPA de Pages, evitando un
   `404.html` en la raíz que cambie esa resolución. Validar `/404` y
   rutas desconocidas con React Router. Los archivos ausentes de `assets/`
   deben devolver 404 real, sin index.html como JavaScript; calificar
   `assets/404.html` en preview. Validar `_headers` para CSP y
   `nosniff`, workers, Blob/exportadores, MUI/Emotion y política de
   frames. Cachear largo sólo assets con huella y comprobar actualización
   de HTML y recibo mediante requests reales. Verificar límites de
   proyecto, en particular 25 MiB por archivo. [Servicio de Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/) ·
   [Previews](https://developers.cloudflare.com/pages/configuration/preview-deployments/) ·
   [Límites](https://developers.cloudflare.com/pages/platform/limits/).
3. Promover desde master y verificar la URL de despliegue antes de
   asociar **db.nodia-tools.cv** en *Custom domains* del proyecto. Para
   una zona en Cloudflare, comprobar el registro generado al asociar;
   cuando el DNS es externo, asociar primero y añadir después el CNAME
   del subdominio al destino real de Pages. Conservar recibo de la
   configuración y verificar DNS, certificado vigente, HTTPS, rutas,
   cabeceras y marcador desde el dominio canónico. Cualquier redirección
   del host **pages.dev** estable se limita a ese host y conserva
   previews y rutas. [Subdominio personalizado](https://developers.cloudflare.com/pages/configuration/custom-domains/).
4. Si falla la promoción, identificar si fallaron aplicación, DNS o
   datos. Para aplicación, volver al ID productivo sano, exitoso y
   retenido, y repetir humo desde canónico. Si es el primer release
   y aún no hay candidato anterior, asegurar el acceso al origen
   legado y revertir sólo la asociación/registro incorporado según
   el recibo de DNS. Si hay escrituras del piloto, usar §4.2 antes de
   desactivar el nuevo acceso. Conservar los IDs de ambos despliegues
   y el SHA de los artefactos. [Rollback de Pages](https://developers.cloudflare.com/pages/configuration/rollbacks/).

## 7. Orden de ejecución y entregables

### DB-00 — Fijar la línea base y los requisitos de paridad

- [x] Fijar las entradas y el SHA del legado en laboratorio. Repetir
  lint/build y registrar P01–P13 por alcance observado, condicionado o
  pendiente con la [suite de producto](../QA/nodiaDB.md).
- [x] Preparar [fixtures y manifiesto](../../ops/lab/nodia-db/README.md)
  originales de todos los motores, DrawDB histórico, carpeta, ZIP con
  plantilla, DBML inválido, RTL y 100/500 tablas. Registrar procedencia y
  adoptar implementación propia para el material legado sin licencia
  acreditada.
- [x] Medir aperturas, edición, pan, zoom e importación en tres pasadas
  por volumen. Registrar navegador, caché, diferencias de permisos
  y compatibilidad en el [recibo](../evidence/nodia-db-legacy-baseline-20261212.md).

Para reproducir, extraer el SHA de §1 con `git archive` en un directorio
de laboratorio. Instalar con el lockfile y servir el build con
`npm run preview -- --host localhost --port 5175`. Usar un origen distinto
para el build candidato, por ejemplo `http://localhost:5176`. Los casos de
traslado de §4 se ejecutan con perfiles desechables.

**Salida del 2026-12-12.** Quedan fijados el inventario local, la suite,
los fixtures y las medidas de referencia. La comprobación nativa de
carpeta y las variantes de formato siguen en sus fases responsables.
La lectura histórica de Gist se califica en DB-05. Las extensiones
remotas quedan inventariadas. DB-01 avanza con la línea base local.

### DB-01 — Crear app y lenguaje visual

- [x] Crear `nodia-db/` (manifiesto, lockfile, TS estricto, Vite,
  Vitest y scripts), shell, entrypoint, router y páginas de sistema.
  Extraer e integrar el paquete de preferencias y ejecutar ambas
  instalaciones y builds limpios. Conservar controles y catálogos
  en la entrada de Client. Registrar una sola copia de React por app.
- [x] Diseñar el espacio de trabajo según §5. Vincular cada decisión
  de interfaz con la guía local de Modern Web Guidance que la orienta
  y con su prueba. Implementar los tokens del lienzo, los tres
  selectores y un idioma RTL de control. Agregar el catálogo histórico
  según licencia y normalización. Preparar portales, recuperación ante
  fallos de preferencias y reintento de cargas diferidas.

**Salida del 2026-12-12.** La SPA estática y Client comparten los
44 presets, su fábrica MUI y los controles de tema, modo e idioma.
El shell de DB tiene catálogos ES, EN y AR. Las 48 opciones históricas
restantes conservan el identificador seleccionado y declaran que la
interfaz se muestra en inglés. El [recibo DB-01](../evidence/nodia-db-frontend-shell-20261212.md)
registra los builds limpios, regresiones de Client y resultados de
QA-PREF y QA-ROUTE sobre el shell. Las pruebas con documentos y DBML
se completan en las fases correspondientes.

### DB-02 — Habilitar persistencia y traslado

- [x] Implementar decoder/encoder de formatos legacy y almacenamiento
  versionado, repositorios IndexedDB y carpeta, guardado de revisión,
  anti-sobrescritura, restauración ZIP, informe por lote y exportación
  inversa. Integrar Mis Diagramas y alta/duplicar/baja con confirmación.
- [x] Verificar dos orígenes de laboratorio, dos pestañas y recuperación
  de permiso y cuota. Ensayar escritor de carpeta con archivo cambiado
  externamente, cierre fallido y reapertura desde el legado.

**Salida del 2026-12-12.** Mis diagramas abre y guarda en IndexedDB
independiente o en carpeta con permiso. La restauración de JSON, DDB y
ZIP valida primero, resuelve colisiones y guarda cambios y recibo en la
misma transacción. Se comprobó QA-DATA en dos orígenes y la reapertura
inversa desde el legado. El [recibo DB-02](../evidence/nodia-db-local-storage-transfer-20261212.md)
registra los límites del selector, el escritor externo y el importador
anterior. El ensayo del dominio canónico se mantiene en la fase de entrega.

### DB-03 — Implementar editor e interacción

- [x] Completar modelo de esquema de cada dialecto, comandos, inspector,
  canvas, tipos, vistas, notas, áreas, búsqueda, historial de sesión,
  atajos, tour y estados vacíos. Reusar los mismos comandos con mouse,
  teclado y tacto. Vincular DBML y diagnóstico con proyección,
  reconciliación y aborto de trabajos obsoletos.
- **Salida:** QA-EDIT y QA-DBML desde el workspace normal de usuario,
  sin pérdida de modelo o persistencia después de recargar.

**Salida del 2026-12-12.** El editor opera desde diagramas y plantillas con
modelo tipado, historial de sesión y guardado con revisión. DBML usa un
área de texto nativa con diagnóstico de línea y columna y un worker
cargado por intención. Se verificaron recorridos locales de QA-EDIT,
QA-DBML y preferencias en el artefacto estático.
[Recibo DB-03](../evidence/nodia-db-editor-dbml-20261212.md).

### DB-04 — Completar importaciones y exportaciones

- [x] Portar o reimplementar con fixtures JSON/.ddb, DBML y SQL de los
  seis motores, anexar/reemplazar, previews y los exportadores de P10.
  Mapear explícitamente las características de motor que se preservan.
  Medir carga diferida y controlar texto/archivos de entrada de forma
  acotada. Declarar capacidades por generador y fixtures.
- **Salida:** QA-FMT completo, archivos generados legibles por sus
  consumidores, huellas de dominio equivalentes donde aplique y
  dependencias diferidas sin bloquear la edición.

**Salida del 2026-12-12.** Importación revisable de JSON, DDB, DBML y
DDL de seis motores. Anexar y reemplazar preservan la identidad del
diagrama activo y se deshacen en un paso. Se verificaron las 17 salidas
de P10 y los datos de prueba, con carga por intención y recuperación
local. El recibo identifica los consumidores y límites por formato.
[Recibo DB-04](../evidence/nodia-db-formats-20261212.md).

### DB-05 — Calificar compatibilidad del legado

- [x] Comprobar la lectura histórica de P12 con respuestas sintéticas.
  Calificar un broker real sólo si existe y admite el origen nuevo con
  su servicio actual. Registrar los límites de P13 en el inventario.
- [x] Verificar que edición, guardado, importación y exportación siguen
  operativos después de cargar la página y perder la red. La referencia
  DB-00 guardó en IndexedDB sin red y falló al recargar desde Firefox.
- **Salida:** evidencia de compatibilidad y funcionamiento local. La
  disponibilidad de un enlace histórico se informa por servicio.

**Salida del 2026-12-12.** P12 verificado con respuestas interceptadas.
Sin broker HTTPS acreditado, la recuperación disponible es por archivo.
P13 conserva el diagnóstico SQL y el borrador. IA, colaboración y
guardado remoto siguen como extensiones históricas sin proveedor en
la distribución autónoma. La pestaña preparada funciona sin red en
Chrome, Firefox y WebKit. El navegador sigue necesitando red para
cargar la página. [Recibo DB-05](../evidence/nodia-db-compatibility-20261212.md).

### DB-06 — Encender CI y ensayar Cloudflare

- [x] Agregar clasificación, job, agregado, artefacto sellado con
  digest y workflows según §6. Probar PR de código compartido,
  sólo DB, docs, origen no confiable y candidato alterado.
- [x] Aprovisionar Pages y los dos ambientes GitHub restringidos por rama.
- [ ] Configurar los secretos separados de Pages y verificar la primera
  preview automática con el artefacto exacto de development.
- [ ] Calificar SSL, links directos, assets 404, caché y cabeceras.
  Permitir el service worker local `/offline.js` y la lectura de módulos
  del mismo origen. Verificar MIME, integridad de recursos sin reescritura,
  actualización del worker y operación sin red desde la preview.
- [x] Ensayar conciliación y rollback en un destino desechable apto para
  rollback de despliegues productivos de Pages, separado del canónico.
- **Salida:** QA-CD y recibo de build/deploy, DNS/TLS listos para la
  promoción y reversión practicada.

[Operación y recuperación](../../ops/ci/nodia-db/README.md) ·
[Evidencia DB-06](../evidence/nodia-db-pages-20261212.md). Antes del
piloto, verificar los registros DNS con permisos de lectura de la zona.

### DB-07 — Traslado piloto, promoción y cierre

El 2026-12-12, después del ensayo sintético, el usuario autorizó un
piloto con copia, la protección de master, la fusión del PR aislado y la
publicación en Pages tras los controles. La asociación del dominio
canónico se comprobó en el recorrido posterior.

- [x] Ensayar el traslado ZIP sintético entre orígenes de preview con
  restauración repetida, reapertura y recuperación ante errores.
  [Resultados por navegador](../evidence/nodia-db-preview-20261212.md).
- [x] Probar carpeta física sintética en Chrome, escritura, cambio
  externo, reconexión tras reiniciar y nueva selección en otro origen.
- [x] Probar en Safari nativo el aviso de carpeta no disponible,
  restauración sintética en memoria, repetición y reapertura tras recargar.
- [x] Abrir el [PR 214](https://github.com/oscarvalenzuela25/Nodia/pull/214)
  desde master con los cambios de DB y sus dependencias.
- [x] Completar los diálogos nativos de P03 de la [suite](../QA/nodiaDB.md)
  con automatización de accesibilidad. En Safari se seleccionó el ZIP
  desde disco dos veces. En Chrome se canceló y volvió a solicitar el
  permiso desde Guardar, verificando el archivo antes y después.
  [Evidencia de ambas pruebas](../evidence/nodia-db-preview-20261212.md).
- [x] Piloto local de §4.2 sobre una copia de carpeta. Se comprobó la
  integridad del original, la restauración doble, la exportación inversa
  y la recuperación ante cuota agotada y ediciones concurrentes. Mantener
  una vía por documento sin ID. Importar directamente y luego transferir
  una exportación de carpeta del mismo original puede crear dos identidades.
  Conservar la evidencia privada fuera de Git. Este piloto no cubre el
  traslado de un perfil completo ni el dominio definitivo.
- [x] Proteger master y fusionar el PR 214 en `198b69466`. El
  [registro de la configuración de Ecommerce en el VPS](../../ops/production/README.md#configuración-de-ecommerce-y-validación-del-vps--2026-12-12)
  permitió que la consulta inicial pasara en el
  [segundo intento de CI](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49037381778/attempts/2).
- [x] Comprobar la publicación de `198b69466` y su marcador de build
  desde **db.nodia-tools.cv**. La prueba de importación inversa sigue
  pendiente de una salida compatible. Mantener acceso al origen anterior
  durante la convivencia.
  [Publicación en Pages](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49040491165) ·
  [Resultados del dominio canónico](../evidence/nodia-db-parity-live-20261212.md).
- [ ] Actualizar progreso, QA y notas de operación junto con las
  fichas de contexto. Anotar navegadores/dependencias pendientes,
  errores recuperados y limpieza de entorno de prueba. Revisar
  retiro del legado cuando los usuarios puedan recuperar sus datos
  y haya una reversión vigente.
- **Salida:** paridad acreditada según el inventario, release y
  datos recuperables, URLs verificadas y evidencia asociada al SHA.

## 8. Matriz de aceptación para la implementación

El [comparativo en los sitios publicados](../evidence/nodia-db-parity-live-20261212.md)
registra paridad parcial. El ZIP probado se recuperó del origen
anterior en el editor nuevo. La reversión por JSON falló. Conservar
ambos orígenes durante el cierre de las brechas de datos y funciones.

Ejecutar la [suite de Nodia DB](../QA/nodiaDB.md) y registrar SHA
legado y candidato, URL, perfil, navegador, datos de prueba, acción,
esperado, observado y evidencia. Ejecutar por entradas normales. El
editor autónomo se prueba sin sesión, con perfiles de navegador
desechables y el artefacto estático de la aplicación.

| Suite | Ejecución mínima y criterio de cierre |
| --- | --- |
| QA-ROUTE | Abrir y refrescar cada ruta de §3.3, volver/avanzar y abrir UUID inexistente, plantilla y archivo con espacios, acentos y signo %. Validar 404, permiso y error recuperable. Probar presentación URL con **theme** y `hide*`, incluidos enlaces directos. |
| QA-PREF | Recorrer los presets y modos con pruebas de tokens/contraste. Probar ES/EN y 320/390/599/600/900/1440 px. Guardar una paleta en el portal, abrir DB desde Inicio y por URL, y comprobar ambos modos y el regreso. Verificar el override de URL, almacenamiento inválido y borrador abierto. Comparar marca, orden y separación de los selectores con Client. |
| QA-DATA | Abrir, guardar, guardar como, copiar y borrar una copia sintética. Comparar ZIP legado, JSON de carpeta y formatos antiguos. Repetir misma importación, conflicto de ID, ZIP inválido, permisos concedido/denegado/revocado, cuota y dos pestañas. Repetir con sitio sin red después de cargar. Verificar Firefox/Safari con fallback y Chromium con carpeta. Probar que la restauración protege original, destino y conteos. |
| QA-EDIT | Crear `accounts` y `orders`; PK/FK compuestas, índices y constraint única, tipos, dominios, enums, vista y joins, nota y área. Cambiar el motor y validar conversiones. Eliminar campo referenciado y probar undo/redo y Timeline. Zoom, pan, selección rectangular, caja móvil y reordenar/enlazar por teclado y click/tap sin drag. Validar acciones peligrosas sólo tras confirmación. |
| QA-DBML | Editar desde lienzo y desde DBML. Validar formato malformado, debounce/blur/guardar, un undo por lote, renombre con mismo ID, FK compuesta, contenido fuera de proyección y un cambio de documento con worker o import pendiente. Se recupera el borrador inválido y el lienzo conserva su último documento válido. |
| QA-FMT | Por motor, fixture de CREATE TABLE e índices/FK/constraints según alcance, anexar/reemplazar e input inválido con línea/columna; validar JSON/.ddb/DBML y reconstrucción histórica. Por salida P10, descarga/copia con MIME/extensión y contenido verificable. Probar imágenes y PDF legibles, Markdown/Mermaid y los ocho generadores con tipos e identificadores delimitados de cada alcance. Datos sintéticos con cantidades 5/10/25/50/100, NULL, escapes, selección parcial y limitaciones de FK/ciclos documentadas. |
| QA-EXT | Validar datos de enlaces históricos con respuestas 200/404 y caída del servicio. Si existe un broker compatible, calificar su lectura desde el navegador. Ejercitar el error del parser SQL y comprobar que conserva el borrador. Verificar edición, guardado y exportación local con la página cargada y sin red. |
| QA-CD | PR, development, master exacto, archivo alterado, permisos faltantes, dos promociones en cola, envío incierto sin replay y rollback. Comprobar desde URL de preview y canónica: rutas, MIME, marker/digest, 404 de assets, SSL, caché, redirecciones y separación DNS. |
| QA-PERF | Comparar build y navegaciones en frío con §1 y el recibo DB-00. Registrar bytes/gzip de entrada y bytes nuevos por abrir DBML/import/export, ruta, memoria, tareas largas y latencia de arrastre en 100 y 500 tablas sintéticas. Describir perfil y tres pasadas. Como objetivos iniciales, reducir al menos un 60 % el JS gzip de entrada frente al punto de partida y mantener Monaco, parsers y PDF fuera del arranque. Si una medición contradice lo esperado, aislar causa y documentar la decisión antes de promover. |

**Salida final de la migración.** Las pruebas atómicas cubren codecs,
dialectos, reducer, geometría, preferencias y política de reconciliación.
La integración cubre transacciones, concurrencia, compatibilidad de
orígenes y artefactos. El QA por navegador cubre interacción y el release
público. El plan queda completo cuando se puedan recorrer P01–P13 con
evidencia o estado verificado de dependencia, recuperar un respaldo
histórico y revertir la publicación. La revisión documental y las
pruebas del legado registradas aquí preceden a esos hitos.

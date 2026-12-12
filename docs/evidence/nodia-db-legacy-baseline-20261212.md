# Nodia DB — Línea base DB-00

Fecha de la ronda 2026-12-12. [Plan 120](../mvp/120-nodia-db-migration-plan.md) ·
[Suite de producto](../QA/nodiaDB.md) ·
[Fixtures y verificación](../../ops/lab/nodia-db/README.md).

## Release, entorno y alcance

- Nodia `development` `fb3cc1016dd8fca248ffb75011d60ac47d9c46d1`.
  La rama `codex/nodia-db-migration` avanzó por fast-forward antes de
  preparar los materiales de DB-00.
- Legado `92882d5eadcc6a6ef2a950d56439fa8667de5a77`. Se ejecutó un
  archivo de ese commit en Windows, separado del checkout del Escritorio.
  Node 24.20.0, npm 11.18.0 y Vite 8.1.0. `npm run lint` y
  `npm run build` pasaron. Vite reportó un chunk grande y uso
  directo de `eval` en lottie-web.
- Vite preview en `http://127.0.0.1:17457`. Playwright CLI 0.1.26,
  Chromium 158 en modo headless, Edge 158.0.4370.61 y Firefox 162.
  Perfiles sin sesión y datos sintéticos. El acceso a integraciones
  se verificó mediante las capacidades del build y respuestas
  interceptadas para Gist. No se abrió una base operacional.
- El build solicita `/_vercel/insights/script.js`. El preview local
  devolvió 404. Fijar el origen real antes de comparar red con un entorno
  publicado. Capturas, logs y grandes volúmenes van fuera de Git.

## Observación desde el editor

| Caso | Estado del alcance observado | Entrada y resultado |
| --- | --- | --- |
| P01 | Verificado en el arranque y en rutas representativas | El inicio muestra las acciones de alta y biblioteca. El tour pasó de 1/5 a 2/5 y pudo cerrarse y reiniciarse. Alta PostgreSQL en navegador abrió un UUID. El selector mostró MySQL, PostgreSQL, SQLite, MariaDB, MSSQL y Generic. IndexedDB sembró seis plantillas. Blog abrió cinco tablas y cinco relaciones y el legado creó un nuevo UUID. Mantenimiento respondió y una ruta desconocida redirigió a /404. |
| P02 | Verificado en el recorrido principal | En Mis diagramas se observaron búsqueda por nombre y motor, orden reciente e indicador activo. Guardar cambió la fecha de IndexedDB. La copia PostgreSQL tuvo UUID nuevo y conservó la tabla. Se renombró, se canceló y se confirmó el borrado de la copia, con el original intacto. Con autosave apagado, cambiar de diagrama guardó preventivamente la segunda tabla. |
| P03 | Parcial | La ruta de archivo sin handle presenta reautorización. Firefox 162 fue contexto seguro y carecía de `showDirectoryPicker`. El botón de carpeta daba error y la escritura IndexedDB continuó con la página ya cargada y `navigator.onLine=false`. La recarga offline falló con `NS_ERROR_OFFLINE`. La tabla reapareció al restituir la red. Edge abrió el picker, sin seleccionar carpeta. El ZIP real de guardados tenía dos JSON con relationships/subjectAreas y templates vacío. El vaciado confirmado regresó al inicio. La plantilla personalizada pertenece al fixture. La escritura real en disco y sus conflictos quedan para el adaptador. |
| P04 | Parcial | El inspector permitió crear tabla/campo. Duplicar produjo `accounts_copy`. El caso de importación compuesta conservó nombre de tablas, campos y atributos. Las variantes de cada constraint y la conversión de motor quedan en la suite de implementación. |
| P05 | Parcial | El inspector reflejó una FK compuesta, acciones Cascade/Restrict y cambio de estilo de línea. La creación manual y autodetección deben repetirse contra los casos completos de la suite. |
| P06 | Parcial | Un diagrama importado conservó enum, nota, área y vista. El inspector mostró base, alias, joins, condiciones y opción materializada. La autoría y exportación por motor se verifican por caso al portar. |
| P07 | Verificado en los controles ejercidos | Undo/redo cambió el total de tablas 2→1→2. Búsqueda por `email` respondió a flechas y Enter. Zoom 100→120. Los dos volúmenes se panean por teclado, cambian zoom, admiten arrastre y conservan la edición al recargar. |
| P08 | Verificado en el ciclo válido/inválido | Monaco abrió. El prefijo `???` conservó el borrador y elevó Problemas 0→3, con línea 1 y columnas 1–3. Deshacer reparó el texto. Guardar una tabla agregada la puso en el lienzo y preservó la FK compuesta, vista, nota y área. |
| P09 | Parcial por dialecto | .ddb PostgreSQL de IDs mixtos aplicó con aviso de reemplazo. Un SQL PostgreSQL inválido devolvió `SyntaxError [Ln 1, Col 22]` y conservó modal, borrador y las dos tablas. SQL PostgreSQL válido anexó audit_log, llevó el total a cuatro tablas y conservó vista y nota. Los fixtures por dialecto y sus diferencias están en el laboratorio. |
| P10 | Parcial | Se descargó DDL PostgreSQL (1.078 bytes), con enum, tipo compuesto, tres tablas, FK compuesta y vista. Datos sintéticos descargados en SQL (30 filas para tres tablas), CSV y JSON (cinco filas de una tabla). El fixture de FK compuesta produjo valores hijo/padre sin par coincidente. Se descargó un PNG válido de 3616 × 2556 px del viewport. El resto de formatos tiene recorrido propio. |
| P11 | Verificado con límites del legado | El selector presentó 51 idiomas. Cambio EN→AR persistió. Partes de la pantalla aplicaron RTL, aunque `html.lang` conservó `en` y `dir` vacío. Claro/oscuro persistió. `?theme=light` también cambió el valor guardado. Ocultar header/sidebar/toolbar por URL retiró esas superficies y dejó controles flotantes. Hay etiquetas en inglés o español fuera de la traducción activa. |
| P12 | Condicionado | El enlace `/?shareId=db00-ok` emitió GET, aceptó la respuesta 200 de laboratorio y montó el nodo de prueba. La pantalla inicial siguió encima y la barra del editor quedó ausente. Para una respuesta 404, la superficie siguió en el inicio sin mensaje visible de carga. No se acreditó un broker real ni compartir, actualizar o revocar en una distribución externa. |
| P13 | Condicionado | El modal SQL inválido ofreció Cancelar e Importar deshabilitado. La variante IA requiere `importSqlWithAi`, ausente en la distribución auditada. Guardado remoto y colaboración dependen de extensiones que no aporta el entrypoint probado. |

El código y los fixtures revelan limitaciones que no deben convertirse en
contratos de destino. Monaco usó CSS de su CDN. Al exportar el PNG, el navegador informó
SecurityError al inspeccionar ese CSS y la descarga terminó. La edición
local puede comenzar con el alcance observado. Las funciones condicionadas por un servicio o por una API del
navegador conservan su verificación correspondiente en el plan.

## Línea base de rendimiento

Tres pasadas por volumen en Chromium 158 headless, viewport 1440 × 900,
DPR 1, Windows y AMD Ryzen 7 5700X. Caché HTTP desactivada. El mismo proceso
de navegador hizo las pasadas. Se midió tiempo de pared desde la acción
del navegador hasta el estado visible y dos frames. Arrastre de 12
movimientos en 90 × 28 px, paneo por teclado y zoom con el botón.
La edición cambia el nombre de la primera tabla. Cada reapertura confirmó
junto al conteo que el nombre nuevo seguía guardado.

| Operación | 100 tablas, mediana ms | 500 tablas, mediana ms |
| --- | ---: | ---: |
| Abrir inicio | 499 | 637 |
| Alta en navegador | 254 | 292 |
| Seleccionar y validar archivo JSON | 169 | 329 |
| Aplicar importación y mostrar nodos | 764 | 3571 |
| Pan por teclado | 244 | 833 |
| Zoom mediante control | 606 | 3429 |
| Arrastre de tabla | 2534 | 11957 |
| Abrir inspector con doble clic | 910 | 3801 |
| Editar nombre | 604 | 2419 |
| Reabrir documento persistido | 1052 | 3912 |
| Tareas largas por pasada antes de reapertura | 96 | 220 |
| Mayor tarea larga de cada pasada, mediana ms | 681 | 2844 |
| Heap JS estimado al final de edición, mediana bytes | 145232217 | 1372714225 |

El arrastre de la primera tabla cambió la coordenada X de 0 a 68,75
en las seis pasadas. El tiempo incluye automatización y coste de pintura.
Las tareas largas y el heap describen este proceso y esta carga de
trabajo. El ensayo no recopiló INP de campo ni aisló la retención de heap.

El arranque obtuvo 2.951.247 bytes codificados de JavaScript y 55.481 de
CSS en preview. El JavaScript minificado del build mide 16.441.873 bytes
y su SHA-256 es
`db35a151b13f4ca43b5f8fa0ef85c960a3255acbe082d7e5e5f9bc555c98db0c`.
Vite informa 3.019,97 kB gzip en el resumen de build. Para comparar la
mejora, repetir con la misma herramienta y separar bytes de build,
transferencia y carga posterior de editores especializados.

## Continuidad

Reutilizar sólo materiales que tengan procedencia acreditada. Los
fixtures de esta ronda son sintéticos. Las compatibilidades y defectos
de los parsers se conservan en el [laboratorio](../../ops/lab/nodia-db/README.md).
La primera implementación utiliza el
[contrato de DB-01](../mvp/120-nodia-db-migration-plan.md#db-01--crear-app-y-lenguaje-visual).

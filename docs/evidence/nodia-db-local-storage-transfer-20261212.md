# Nodia DB — almacenamiento local y traslado (DB-02)

**Fecha:** 2026-12-12, America/Santiago. **Rama:** `codex/nodia-db-migration`.
Base de implementación `be5e4df1e`. Legado de referencia `92882d5`.
[Plan 120, DB-02](../mvp/120-nodia-db-migration-plan.md#db-02--habilitar-persistencia-y-traslado) ·
[Suite](../QA/nodiaDB.md) · [Fixtures](../../ops/lab/nodia-db/README.md).

## Alcance disponible

- **Mis diagramas** busca por título, archivo y motor. Abre diagramas y
  plantillas guardados. Permite crear, renombrar, duplicar, descargar
  y eliminar tras confirmación. En el documento activo se puede
  guardar, guardar una copia y alternar el guardado automático del
  título. El cambio de ruta espera el guardado pendiente y un fallo
  conserva la edición local.
- IndexedDB usa `nodia-db-library` v1 con documentos, resúmenes y
  recibos. Las claves son `kind` e `id`. Las escrituras comparan la
  revisión esperada en la misma transacción y responden al completar.
  Los listados no cargan el grafo. La base Dexie del legado queda
  disponible para la reversión. [Transacciones IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction).
- Una carpeta se selecciona en contexto seguro. Se consulta el permiso
  vigente en cada operación. El handle recordado pertenece al origen.
  La revisión del archivo usa SHA-256 y la escritura comprueba disco
  antes de abrir y antes de cerrar el stream. El cierre define el éxito
  y un error conserva el borrador. Web Locks y el escritor exclusivo
  coordinan las escrituras soportadas en el navegador.
  [Selector de carpeta](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker) ·
  [Cierre y exclusividad del escritor](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemFileHandle/createWritable).
- El respaldo acepta JSON, DDB y ZIP con entradas de `diagrams/` y
  `templates/`. Conserva UUID, IDs de elementos y tipos distintos de
  ID, FK ordenadas, nombre, metadatos y viewport cuando existen.
  Para un ID local numérico sin UUID genera una identidad estable por
  tipo de documento e ID del registro. Colisiones entre respaldos se
  presentan antes de escribir.
- La revisión por lote muestra nuevos, iguales, inválidos y conflictos.
  Para una colisión se puede omitir, importar una copia o reemplazar
  la revisión vista. El respaldo y las decisiones identifican el
  recibo que se guarda con los documentos. Un cambio concurrente
  aborta el lote y permite actualizar la revisión con las decisiones
  conservadas. El ZIP se procesa en memoria. Admite hasta 64 MiB de
  archivo, 48 MiB expandidos, 8 MiB por documento y 1.000 entradas.
  [Lectura ZIP por entrada](https://gildas-lormeau.github.io/zip.js/api/classes/ZipReader.html).
- La biblioteca conserva las preferencias compartidas de DB-01.
  Los textos nuevos están en ES, EN y AR. El recorrido observó peticiones
  sólo a los orígenes de los estáticos. JSON y ZIP se procesan como
  archivos locales en el navegador.

## Verificación

| Caso | Entorno y resultado observado |
| --- | --- |
| P02 · Biblioteca y revisión | Chrome 158 en Windows. Alta PostgreSQL, búsqueda por motor, guardar copia con nueva identidad, cancelar y confirmar eliminación de la copia. Dos pestañas intentaron escribir la misma revisión. La segunda conservó su título pendiente y pudo guardarlo como copia. Atrás y Adelante conservaron el nombre escrito al salir con autosave desactivado. |
| P03 · Cuota y ausencia de red | Chrome 158. Una excepción de cuota inyectada en IndexedDB conservó datos y borrador. Tras retirarla, el mismo guardado se completó con la página cargada y la red desactivada. |
| P03 · Traslado entre orígenes | Chrome 158. El origen A restauró los dos diagramas y la plantilla de DB-00. Conservó el UUID de `Levantamiento de campo` y reabrió dos tablas y una FK. Repetir el ZIP devolvió el recibo previo. Renombrar y reimportar mostró la diferencia de título. Reemplazar recuperó la revisión del respaldo. El origen B inició vacío e importó los cuatro documentos del ZIP descargado en A. Se abrió la plantilla por su propia ruta. |
| P03 · Carpeta física | Chrome for Testing Canary 161.0.8215.0 en Windows. La UI seleccionó una carpeta sintética mediante el diálogo nativo, abrió JSON, guardó el título en disco y lo reabrió manteniendo ID y nombre de archivo. Un cambio externo produjo conflicto y conservó el archivo y el borrador. Reiniciar el navegador devolvió los permisos a `prompt`. Reseleccionar con la UI recuperó el documento. |
| P03 · Fallo del escritor | Una prueba focal simula fallo de `close` y confirma aborto y conservación de los bytes previos. El mismo fallo se ensayó en el sistema de archivos privado de Chromium con el stream nativo y se recuperó al reintentar. |
| P03 · Alternativa a carpeta | Firefox 162 y WebKit 27.2 de Playwright en Windows. Ambos carecían del selector, mostraron el aviso, restauraron el ZIP en IndexedDB y conservaron un cambio guardado sin red tras recuperar la conexión y recargar. |
| Reversión al legado | Edge 158.0.4370.61 abrió el JSON de intercambio producido por el encoder nuevo desde Archivo → Importar desde → JSON. Tras recargar conservó el título, dos tablas, la FK compuesta con sus dos pares, la vista, nota y área. El importador legado mantuvo el UUID y zoom de su propio documento y reinició el paneo. El archivo exportado sí contiene UUID y viewport. |
| Validación del paquete | TypeScript, ESLint, 73 pruebas, build y verificación del artefacto estático en Windows con Node 24.20.0 y en Linux con Node 24.22.2, desde instalación limpia en Linux. `npm audit` quedó en cero tras actualizar Vite, Zod, Vitest y el linter dentro de sus versiones mayores. [Aviso de Zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) · [Vite 8.4.2](https://github.com/vitejs/vite/releases/tag/v8.4.2). |

Los tests focales incluyen transacción abortada, cuota, revisión obsoleta,
colisión, replay concurrente, archivo cambiado antes y durante la escritura,
cierre fallido, alias incompatibles, ZIP truncado, IDs mixtos y conservación
de los campos al fallar la escritura. El schema del legado también aceptó
las exportaciones de prueba de 100 y 500 tablas.

## Modern Web Guidance

| Guía | Aplicación y comprobación |
| --- | --- |
| [Migración de origen](../../nodia-client/skills/modern-web-guidance/guides/pwa/migrate-web-app-origin.md) | La copia manual ZIP y la reconexión de carpeta respetan el aislamiento de IndexedDB y permisos. El segundo origen de laboratorio empezó vacío. |
| [Diálogos](../../nodia-client/skills/modern-web-guidance/guides/ui-components/dialog.md) · [Menús](../../nodia-client/skills/modern-web-guidance/guides/ui-components/menu.md) | MUI conserva foco y Escape. El foco inicial de la confirmación de borrado cae en Cancelar. Una escritura fallida conserva el formulario. |
| [Anuncio de errores](../../nodia-client/skills/modern-web-guidance/guides/accessibility/accessible-error-announcement.md) | El formulario asocia el mensaje de validación con el campo. Los conflictos y fallos de cuota se anuncian con error visible y mantienen el borrador. |
| [Estilos por ancho](../../nodia-client/skills/modern-web-guidance/guides/css/size-aware-styling.md) · [Adaptación del formato](../../nodia-client/skills/modern-web-guidance/guides/user-experience/form-factor-adaptation.md) | Las filas se apilan según el ancho real del panel. Los controles principales tienen al menos 44 px y el diálogo ocupa toda la pantalla en móvil. Se verificó reflujo de la biblioteca a 390 px en español y 320 px en árabe. |
| [Movimiento](../../nodia-client/skills/modern-web-guidance/guides/ui-behaviors/motion.md) | Diálogos y panel lateral respetan la preferencia de movimiento reducido. |

## Reproducción y límites

1. Generar `legacy-backup.zip` con
   `python ops/lab/nodia-db/generate-backup.py` desde la raíz.
2. Ejecutar `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`,
   `npm run build` y `npm run test:build` en `nodia-db/`. Abrir dos
   previews con puertos diferentes, por ejemplo 17457 y 17471.
3. Usar perfiles desechables y copias de los archivos de carpeta.
   Repetir el respaldo con el mismo archivo, después probar una
   diferencia intencional. Las capturas y logs se guardaron en
   `output/playwright/db02-integrated/`, `output/db02-folder-cdp/`
   y `.tmp/db02-legacy-reopen/`, fuera de Git.

La automatización del selector nativo concedió escritura con una
selección explícita de control. La recuperación desde la UI se
verificó por reselección tras reiniciar. El prompt interno de
`requestPermission` se ejercitó con adaptadores de prueba. La
comprobación de revisión de carpeta es observable antes del cierre.
La API no ofrece una operación atómica de comparación y escritura
frente a un escritor externo entre esa última comprobación y el cierre.
WebKit de Playwright cubre el motor en Windows. La ejecución en Safari
nativo y el ensayo con el dominio canónico forman parte de la
calificación posterior. [Permiso de archivo](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemHandle/requestPermission).

El respaldo estándar contiene documentos y plantillas. Cada origen
gestiona sus preferencias de interfaz y su conexión de carpeta.

DB-03 prueba edición del modelo, sesiones de comandos y DBML sobre estas
rutas y repositorios. Los ensayos actuales usan diagramas y carpetas
sintéticos, con los orígenes históricos y productivos fuera del alcance.

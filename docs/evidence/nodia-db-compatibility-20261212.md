# Nodia DB — compatibilidad histórica y uso sin red (DB-05)

2026-12-12, America/Santiago. Rama `codex/nodia-db-migration`, base
`d1b72f7f2`, referencia del legado `92882d5`. Candidato local con entrada
`index-DZ-2fpy5.js` y manifiesto de herramientas `bbd63cf356991ced`.
[Plan 120](../mvp/120-nodia-db-migration-plan.md#db-05--calificar-compatibilidad-del-legado) ·
[Suite de QA](../QA/nodiaDB.md) · [Línea base](nodia-db-legacy-baseline-20261212.md).

## QA-EXT y compatibilidad

**P12 condicionado por el servicio.** El código de referencia en
`src/api/gists.js` y `src/config/.envs.js` consulta VITE_GIST_BACKEND_URL,
VITE_BACKEND_URL o localhost en el puerto 5000. El ejemplo de configuración
tampoco acredita un servicio HTTPS que admita db.nodia-tools.cv.
El [componente](../../nodia-db/src/modules/legacyShare/SharedDiagram.tsx)
mantiene el origen en null. Abrir un enlace antiguo ofrece pedir un JSON
o DDB e importarlo. En el build servido se comprobaron cero solicitudes
de lectura, incluidas las dirigidas a localhost en el puerto 5000.

- Para reproducir el contrato, servir Vite en 127.0.0.1, puerto 17465.
  En el contexto desechable de Playwright, interceptar sólo para la
  prueba el módulo SharedDiagram y sustituir su constante por el origen
  HTTPS sintético `broker.invalid`. Interceptar también todos sus GET.
  Responder con el sobre JSON de DB-00. El valor
  `data.files["share.json"].content` es un texto JSON de diagrama con
  título, motor, tablas, relaciones, áreas, notas y transformación.
- Chrome 158.0.8127.109, 1280 × 800, ES claro. Con 200 se revisaron
  nombre y conteos y se confirmó la creación en navegador. La copia
  recibió un ID local distinto, mantuvo el tema y salió de la query
  shareId. Tras recargar, la descarga JSON conservó loadedFromGistId
  sin gistId. Un 404 ofreció importar. Otra identidad recibió rechazo.
  El fallo de red admitió reintento explícito y recuperó la copia.
  Se observó un GET por intento sin Referer, cookies ni autorización.
- En 320 × 700, ES oscuro, una respuesta retenida superó los 12 segundos.
  El aviso, reintento e importación quedaron visibles. Volver mantuvo el
  tema y retiró shareId. Se comprobó la recuperación por DDB desde el
  build estático con teclado y sin red. Sin desbordamiento horizontal
  en ES y AR RTL a 320 px ni EN a 390 px.
- El [lector](../../nodia-db/src/modules/legacyShare/reader.ts) permite
  un único identificador de 1 a 128 letras ASCII, cifras, guion o guion
  bajo. Sólo acepta origen HTTPS configurado. El contrato de DB-00 omite
  data.id. Si se entrega, debe coincidir. Comprueba identidad, envoltura,
  JSON, UTF-8, archivo completo, límite de 8 MiB y complejidad del modelo.
  Las [pruebas](../../nodia-db/src/test/legacyShare/reader.test.ts) cubren
  también alias, corte del cuerpo, tamaño declarado incorrecto y cancelación.
  Habilitar el origen requiere verificar lectura y CORS reales desde el
  dominio previsto con un diagrama de laboratorio.

**P13 verificado por alcance.** En el árbol de referencia,
`src/components/EditorHeader/Modal/Modal.jsx` requiere importSqlWithAi.
`ExtensionsContext` queda vacío en AppProviders, CollabContext expone
operaciones vacías y Workspace condiciona cloudLoad y cloudSave a sus
extensiones. La distribución autónoma conserva el parser manual.
SQL inválido mostró línea y columna, mantuvo el texto y bloqueó aplicar.
Al corregirlo se pudo anexar y deshacer en un paso. No se habilitaron IA,
colaboración, almacenamiento remoto ni escrituras en Gist.

## Pestaña preparada y pérdida de red

**Verificado con el build estático en http://127.0.0.1:17457/.** En la
base DB-04, cortar la red antes de abrir Importar esquema produjo el
error de carga del diálogo en Chrome. El candidato prepara los módulos
diferidos en segundo plano tras montar el espacio de trabajo. La
preparación se ejecuta en el build, con contexto seguro, Cache Storage
y un [service worker local](../../nodia-db/public/offline.js).
El aviso de disponibilidad requiere que la pestaña esté controlada y
los recursos guardados. La carga inicial y la recarga requieren red.
Si el navegador bloquea el almacenamiento, la aplicación puede seguir
en línea. La eliminación de la caché por el navegador, la limpieza del
sitio y la rotación de versiones pueden retirar recursos ya preparados.

1. Generar el build y ejecutar `npm run preview -- --port 17457` desde
   nodia-db. Usar un perfil nuevo y esperar el mensaje de disponibilidad.
   Activar `browserContext.setOffline(true)` antes de abrir los formatos.
2. Importar DBML con dos tablas y una relación compuesta. Crear el
   documento, desactivar guardado automático, probar el error SQL de
   P13 y agregar una tercera tabla. Deshacer, rehacer, guardar, volver
   al inicio y regresar mediante historial. Confirmar tres tablas y
   una relación al reabrir desde IndexedDB.
3. Descargar desde Archivo y generar datos de prueba para una tabla.
   Restaurar la red al final. Ninguna solicitud externa en estos casos.

| Navegador y perfil | Resultado tras el corte |
| --- | --- |
| Chrome 158, 1440 × 900, ES claro | Las 17 salidas de DB-04 y datos JSON, CSV y SQL se descargaron. Antes del corte se sustituyó el worker de lectura SQL por bytes alterados. El navegador lo rechazó por integridad y Reintentar completó la preparación sin recarga. |
| Firefox 162 y Playwright WebKit 27.2, 1440 × 900, ES oscuro | Ambos completaron el recorrido, el respaldo ZIP, JSON, SQL, Markdown, SVG y los tres formatos de datos. Sin errores de consola en la pasada final. |
| Chrome 158, 320 × 800, ES oscuro | Se abrió Importar esquema con Enter desde el aviso del enlace histórico. La revisión de drawdb-numeric.ddb y la creación local funcionaron sin red. Se retiró shareId y se mantuvo el tema. |

El [manifiesto del build](../../nodia-db/vite.config.ts) se calcula tras
las transformaciones de Vite. Son 15 archivos JS, 903.001 bytes en disco
y 281.754 bytes al sumar gzip por archivo. Este coste adicional se paga en
frío después de montar el editor. Descargar para caché no ejecuta los
parsers. El worker sólo consulta módulos y workers públicos del mismo
origen con huella y sin query. HTML, enlaces, diagramas, respuestas de
servicios y datos del usuario quedan fuera de esta caché. Se comprobó
su contenido después de guardar. La preparación comprueba tipo MIME,
estado 200 e integridad SHA-256 al descargar. Conserva la versión preparada
y hasta dos anteriores. Se probó la poda y el fallo por cuota con Vitest.
El favicon se incluye en el HTML y el navegador prepara Inter regular
para evitar peticiones tardías observadas en el primer recorrido.

## Comprobaciones y alcance pendiente

- Windows, Node 24.20.0 y npm 11.18.0. Linux limpio en Docker con
  node:24.22.2-bookworm, npm 11.19.1 y npm ci. En ambos pasaron
  typecheck, lint, 197 pruebas en 25 archivos, build y test:build.
  npm audit informó cero vulnerabilidades en ambas instalaciones.
- Modern Web Guidance. Se aplicó [rendimiento](../../nodia-client/skills/modern-web-guidance/guides/performance/performance.md)
  para la caché versionada acotada y [seguridad](../../nodia-client/skills/modern-web-guidance/guides/security/security.md)
  para el origen del lector y la presentación como texto. Una región
  de [anuncio de errores](../../nodia-client/skills/modern-web-guidance/guides/accessibility/accessible-error-announcement.md)
  permanece montada durante la lectura y el reintento.
- Capturas, descargas y registros de laboratorio fuera de Git en
  `output/playwright/db05/` y `output/playwright/db05-share/`.
  Esta ronda cubrió IndexedDB y archivos portables. Quedan fuera de
  su alcance Safari nativo, una carpeta física tras el corte, arranque
  offline y una lectura de un broker real. DB-06 debe repetir el caso
  desde la preview HTTPS con sus cabeceras y probar rotación de versión.

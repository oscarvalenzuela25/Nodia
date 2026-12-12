# Nodia DB — importación, exportación y datos de prueba (DB-04)

Fecha del 2026-12-12 en America/Santiago. Rama `codex/nodia-db-migration`.
Base de implementación `ba90771a3`. Legado de referencia `92882d5`.
[Plan 120, DB-04](../mvp/120-nodia-db-migration-plan.md#db-04--completar-importaciones-y-exportaciones) ·
[Suite de QA](../QA/nodiaDB.md) ·
[Fixtures](../../ops/lab/nodia-db/README.md).

## Importación en el navegador

- Desde inicio, la revisión permite crear un diagrama con el esquema
  validado y elegir nombre y destino en el mismo formulario que usa la
  biblioteca. En un diagrama abierto, Archivo permite revisar JSON, DDB,
  DBML o SQL DDL, por archivo UTF-8 o texto pegado.
- Anexar conserva el motor del diagrama poblado y presenta las conversiones
  cuando la fuente usa otro. Mantiene los IDs de las entidades existentes.
  En las colisiones asigna un ID distinto a la entidad nueva y reconecta
  claves y vistas. Al coincidir nombres de tabla o vista muestra el nombre
  que se usará. Una definición incompatible de tipo o enum bloquea el
  anexado hasta que la persona resuelva el conflicto.
- Reemplazar adopta el esquema y motor de origen con confirmación.
  Mantiene el ID, nombre y destino del diagrama activo. El reemplazo y el
  anexado se deshacen en un paso y usan el guardado con revisión de DB-02.
- Las entradas se validan antes de aplicar. Un error conserva el archivo
  o el texto. La aplicación descarta resultados de trabajos cancelados y
  exige una revisión actual si cambió el esquema de destino.
- JSON/DDB admite 8 MiB. DBML y SQL admiten 2 MiB. La revisión admite hasta
  2.000 tablas, 50.000 campos, 15.000 pares de relaciones y 15.000 entidades
  de nota, área, vista, tipo o enum. Los workers de parseo tienen un plazo
  de 12 segundos. Los esquemas y el DDL se procesan como datos locales.
  [File API](https://developer.mozilla.org/en-US/docs/Web/API/File_API/Using_files_from_web_applications) ·
  [Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers).

## Formatos y capacidades

| Salida | Comportamiento comprobable |
| --- | --- |
| JSON | Intercambio completo con metadata del formato, geometría, viewport, índices y claves. La biblioteca conserva además el ZIP para traslado de registros. |
| DBML | Tablas, relaciones y enums. El texto generado conserva comentarios de identidad de tablas, campos y relaciones. Al reimportarlos, los IDs se conservan salvo colisiones en el destino. |
| SQL | PostgreSQL, MySQL, MariaDB, SQLite, SQL Server y Oracle. Se mantienen pares y orden de claves compuestas en los fixtures, junto con restricciones, tipos, defaults, checks, acciones y opciones de identidad según el motor. Incluye DDL de vistas creadas en el editor. La importación avisa al omitir vistas arbitrarias, índices computados o filtrados y referencias fuera de la entrada. [Matriz SQL](../../nodia-db/src/modules/formats/sql/README.md). |
| Documentación | Mermaid y Markdown. Mermaid conserva la extensión histórica .md y contiene texto ER para pegar en un consumidor Mermaid. |
| Código | Prisma, Drizzle, TypeScript, TypeORM, Laravel Eloquent, Django, SQLAlchemy y Kysely. Las proyecciones de tipos y restricciones se muestran como advertencias. Eloquent representa PK compuestas mediante un modelo abstracto. Django tiene representación para PK compuestas y avisa sobre las FK compuestas. Oracle se proyecta a PostgreSQL para Prisma. [Eloquent](https://laravel.com/docs/12.x/eloquent) · [PK compuesta en Django](https://docs.djangoproject.com/en/5.2/topics/composite-primary-key/) · [Conectores de Prisma](https://www.prisma.io/docs/orm/overview/databases). |
| Imagen y PDF | SVG, PNG, JPEG y PDF con los elementos visibles del esquema, aunque queden fuera del viewport. Conservan los tokens de tema y la dirección RTL. El raster se acota a 4.096 píxeles por lado y 8 megapíxeles. PDF produce una página con el diagrama rasterizado. Copiar PNG descarga la imagen si el navegador rechaza escribir en el portapapeles. [SVG viewBox](https://www.w3.org/TR/SVG2/coords.html#ViewBoxAttribute) · [Canvas toBlob](https://html.spec.whatwg.org/multipage/canvas.html#dom-canvas-toblob) · [ClipboardItem](https://developer.mozilla.org/en-US/docs/Web/API/ClipboardItem). |
| Datos de prueba | SQL, JSON y CSV por selección y cantidades 5, 10, 25, 50 o 100 por tabla. Permite NULL en campos opcionales y regenerar los valores. Una FK compuesta acíclica toma todos sus valores de la misma fila destino. Ciclos, referencias a tablas omitidas y restricciones que requieren revisión se señalan en la vista previa. Un CSV multitabla usa una columna de procedencia y una cabecera común. El generador limita el trabajo a 200.000 celdas y la salida a 8 MiB. [CSV](https://datatracker.ietf.org/doc/html/rfc4180). |

## Verificación

Se usaron datos sintéticos y perfiles desechables sin cuenta. Las pruebas de
consumidor usaron SQLite en memoria o validadores y metadatos propios de cada
biblioteca, sin conexiones a bases operativas.

| Caso | Resultado observado |
| --- | --- |
| P09 · Entrada normal y borrador | Chrome. Crear desde DBML pegado en inicio y reabrir el modelo. SQL inválido mantuvo el borrador y mostró línea y columna. Una entrada válida se anexó, se deshizo, se rehízo, se guardó y reapareció tras recargar. |
| P09 · Dialectos, JSON y DDB | Chrome. Carga por archivo de cada fixture de los seis dialectos. La confirmación de reemplazo enfocó Cancelar. Cancelar mantuvo lista la revisión. Confirmar preservó la ruta y cambió el motor. Deshacer restauró el esquema. Se anexaron DDB con IDs numéricos y JSON de carpeta con FK compuesta, vista, nota y área. |
| P10 · Descargas y datos | Chrome. Los 17 formatos descargaron archivos con su extensión desde el menú Archivo. La vista previa de datos de prueba descargó SQL, JSON y CSV con cinco filas de una tabla seleccionada. Las pruebas focales verificaron las cinco cantidades, NULL, escapes CSV y una FK compuesta en la salida SQL al cargarla en SQLite. |
| P10 · Consumidores | SQL SQLite ejecutó el DDL sintético con claves, índices y autoincremento. Prisma 7.10.1 validó seis perfiles. TypeScript, Drizzle, TypeORM y Kysely compilaron con sus dependencias de prueba. Mermaid 12.4.1 parseó la fuente ER. PHP parser 3.7 aceptó Eloquent. Django 5.2 verificó modelos y SQLAlchemy 2.0 compiló el DDL para los seis perfiles. SQLite con SQLAlchemy aceptó una fila hija válida y rechazó una con FK compuesta inválida. |
| P10 · Salidas visuales | Poppler abrió y renderizó el PDF de prueba. Los cuatro formatos visuales se generaron sin red con el módulo ya cargado. Chrome, Firefox 162 y WebKit 27.2 de Playwright descargaron el PNG al rechazar una escritura simulada de Clipboard. El flujo abierto en ES/claro 390 px y AR/oscuro 320 px no desbordó horizontalmente. |
| Volumen y recuperación | En Chrome, se abortó la primera carga del diálogo y Reintentar lo abrió sin recargar. Después se abortó la primera lectura del worker JSON en otro perfil. La vista mantuvo el archivo de 100 tablas y una nueva revisión funcionó. Se revisaron 500 tablas, se creó el diagrama y se verificó la recarga. Las mediciones puntuales fueron 407 ms para revisar 100 tablas en el reintento, 200 ms para revisar 500 y 177 ms para guardar y abrir 500 en un único recorrido de laboratorio. |
| Validación de paquete | Pasaron TypeScript, ESLint, 184 pruebas en 23 archivos, build y comprobación del artefacto estático. Windows usó Node 24.20.0 y npm 11.18.0. Linux usó Node 24.22.2 y npm 11.19.1 con instalación limpia. La auditoría reportó cero vulnerabilidades en ambos. |
| Carga diferida | El inicio no solicitó el diálogo de formatos ni los workers. Abrir Archivo → Importar solicitó el diálogo. Validar el texto o archivo solicitó únicamente el parser correspondiente. La preparación de exportación solicitó el escritor del formato y cargó el renderer visual sólo al pedir imagen o PDF. Los recorridos de red se mantuvieron en el origen local. |

El diálogo pesa 46,12 kB minificados y 15,41 kB gzip. El motor visual pesa
8,97 kB minificados. Los workers nuevos pesan 10,08 kB para lectura JSON,
32,93 kB para lectura SQL, 5,47 kB para escritura JSON/DBML, 29,40 kB para
escritura SQL, 54,47 kB para Mermaid, Markdown y código, y 10,90 kB para
datos de prueba. La importación DBML usa el mismo worker de 492,68 kB del
editor. Estas cifras describen recursos del build y una pasada funcional.
La comparación completa de rendimiento corresponde a QA-PERF.

## Modern Web Guidance

- La confirmación de reemplazo usa Cancelar como foco inicial. La revisión
  queda disponible si se cancela el reemplazo o si falla la validación.
  [Diálogos](../../nodia-client/skills/modern-web-guidance/guides/ui-components/dialog.md).
- El campo que contiene la entrada inválida recibe foco y una descripción
  accesible. La vista previa se apila según el ancho del diálogo y los
  botones mantienen objetivos táctiles de 44 px.
  [Anuncio de errores](../../nodia-client/skills/modern-web-guidance/guides/accessibility/accessible-error-announcement.md) ·
  [Estilos por ancho](../../nodia-client/skills/modern-web-guidance/guides/css/size-aware-styling.md) ·
  [Adaptación del formato](../../nodia-client/skills/modern-web-guidance/guides/user-experience/form-factor-adaptation.md).
- Los nodos del SVG insertan nombres y notas con textContent. Las cargas
  especializadas ocurren a partir de la acción de análisis o preparación.
  [Seguridad](../../nodia-client/skills/modern-web-guidance/guides/security/security.md).

## Reproducción y límites

- Ejecutar en `nodia-db` los scripts de tipos, lint y pruebas, construir el
  artefacto y servirlo con `npm run preview -- --port 17457`. Crear
  diagramas de laboratorio desde la pantalla de inicio.
- Los logs y capturas están fuera de Git en
  `output/playwright/db04-integrated/`, `output/playwright/db04-visual/`
  y `output/playwright/db04-integrated-export/`. Los consumidores de código
  se verificaron en `.tmp/db04-text-consumers/`. Safari nativo y bases de
  datos distintas de SQLite quedan fuera de la ejecución de esta ronda.
- Parte de los diagnósticos técnicos de parsers y exportadores se muestran
  en inglés. La interfaz, el resumen y el error de recuperación están en
  ES, EN y AR. La compatibilidad del enlace histórico y la prueba de
  operación sin red se retoman en
  [DB-05](../mvp/120-nodia-db-migration-plan.md#db-05--calificar-compatibilidad-del-legado).

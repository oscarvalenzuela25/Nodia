# Fixtures de Nodia DB para DB-00

Estos datos sintéticos fijan contratos del editor en el [Plan 120](../../../docs/mvp/120-nodia-db-migration-plan.md#db-00--fijar-la-línea-base-y-los-requisitos-de-paridad). El contrato se contrastó con el árbol Nodia-DB `92882d5eadcc6a6ef2a950d56439fa8667de5a77` y sus dependencias bloqueadas. Los diagramas, textos, SQL y generadores se escribieron para este laboratorio. El [manifiesto](manifest.json) registra entradas, expectativas de referencia y hashes de salidas generadas.

## Restauración en Safari · DB-07

El [workflow de Safari](../../../.github/workflows/nodia-db-safari.yml)
ejecuta el [ensayo](safari-preview.py) en macOS 26 al cambiar el flujo,
el script o sus entradas en un PR a master o development. Por defecto
comprueba la preview histórica de DB-07. Para otra preview usar el despacho
manual cuando el flujo esté en la rama predeterminada. Indicar los ocho
dígitos hexadecimales del despliegue de Pages, SHA completo, ID de CI
e intento. Deben coincidir con `/nodia-db-build.json`. El flujo sólo
lee la preview pública y utiliza el ZIP generado en el runner.

El [control nativo](safari-picker.swift) usa accesibilidad de macOS
en el runner efímero para abrir el ZIP dos veces desde Import file.
Exige el panel Open, el recibo de repetición y tres elementos únicos
tras cada importación y recarga. La prueba falla si falta acceso a la
interfaz o cambia el hash del ZIP. Para repetir a mano seguir la
[suite](../../../docs/QA/nodiaDB.md).

## Generación y comprobación

Desde la raíz del worktree, con Node 24 y Python 3.

```powershell
node ops/lab/nodia-db/generate-fixtures.mjs scale 100
node ops/lab/nodia-db/generate-fixtures.mjs scale 500
python ops/lab/nodia-db/generate-backup.py
python -m zipfile -t .tmp/nodia-db-fixtures/legacy-backup.zip
```

Los archivos generados quedan en `.tmp/nodia-db-fixtures/`. Cada escala usa una cuadrícula de diez columnas, cuatro campos y un índice por tabla. Las claves foráneas enlazan cada tabla con su predecesora. Las tablas y los campos tienen IDs estables. Importa el JSON de intercambio completo en un diagrama **Genérico** vacío para conservar las coordenadas del fixture antes de medir. Para comparar builds, usa el mismo archivo y registra los hashes del caso, el origen, el navegador y la caché.

Para repetir la comprobación de contratos con la misma copia del legado, prepara el árbol de referencia en un directorio de laboratorio nuevo. Sustituye la ruta del checkout si corresponde.

```powershell
$legacyCheckout = 'C:/Users/Oscar/Desktop/Nodia-DB'
$legacyFixtureTree = Join-Path (Get-Location) '.tmp/nodia-db-fixtures/reference'
$legacyFixtureArchive = Join-Path (Get-Location) '.tmp/nodia-db-fixtures/reference.tar'
New-Item -ItemType Directory -Path $legacyFixtureTree
git -C $legacyCheckout archive --format=tar -o $legacyFixtureArchive 92882d5eadcc6a6ef2a950d56439fa8667de5a77
tar -xf $legacyFixtureArchive -C $legacyFixtureTree
npm ci --prefix $legacyFixtureTree --ignore-scripts --no-audit --no-fund
node ops/lab/nodia-db/verify-legacy.mjs $legacyFixtureTree
```

El verificador usa los módulos puros del legado para esquemas JSON y DDB, parsers, exportadores, diagnóstico DBML y detección RTL. También comprueba extremos de relaciones, nombres de tablas, coordenadas, escalas y hashes. La comprobación pasó en Windows con Node 24.20.0, npm 11.18.0 y Python 3.13.1. La ejecución integrada desde la interfaz y las mediciones de interacción pertenecen a la matriz DB-00.

## Intercambio, almacenamiento y respaldo

| Entrada | Ruta de comprobación | Resultado esperado |
| --- | --- | --- |
| [Genérico](dialects/generic.json) | Importar JSON en Genérico. Exportar SQL a los cinco motores del submenú y reabrir el JSON de intercambio. | Dos tablas con siete campos, PK y FK compuestas con dos pares ordenados, una única compuesta, un índice ordinario, default cero, check, vista, nota y área. El JSON usa `relationships` y `subjectAreas`. Los cinco generadores produjeron tablas, FK y vista en la línea de referencia. |
| [DrawDB con IDs numéricos](drawdb-numeric.ddb) | Importar archivo DDB en Genérico. | Motor ausente adopta `generic`. Dos tablas con IDs 10 y 20. El ID de campo 0 se repite entre tablas y es válido dentro de cada una. La FK 0 resuelve desde tabla 20/campo 1 a tabla 10/campo 0. Los campos opcionales de vistas, tipos y enums están ausentes. |
| [DrawDB con campo sin ID](drawdb-missing-field-id.ddb) | Abrir primero el DrawDB válido. Intentar importar este archivo como reemplazo. | El schema rechaza `tables[1].fields[1].id` y su FK queda irresoluble. La revisión activa y sus datos previos se conservan en el candidato. |
| [Archivo de carpeta](folder/Levantamiento%20de%20campo.json) | Copiar a carpeta de prueba, conectarla y abrir el resultado en Mis Diagramas. Editar, guardar y volver a abrir. | El formato usa `name`, `references`, `areas` y fecha ISO. Conserva la misma semántica del ejemplo Genérico y un viewport explícito de pan (-120, 44), zoom 0,85. Cualquier escritura de QA usa una copia de trabajo. |
| [Archivo Oracle histórico](folder/Catalogo%20Oracle%20historico.json) | Reabrir desde una carpeta desechable. Exportar y ensayar el importador de Oracle bajo el motor existente. | Motor `oraclesql`, dos tablas, cuatro campos y una FK, con pan (-22, 18) y zoom 1,15. La capacidad de servicio histórico se comprueba con esta entrada. El legado ofrece otros cinco motores al crear. |
| `.tmp/nodia-db-fixtures/legacy-backup.zip` | Revisar restauración y duplicar el intento de importación del mismo lote. Abrir un diagrama y la plantilla. | El paquete contiene dos diagramas y una plantilla personalizada. Debe preservar el UUID del registro 41, asignar una identidad estable al 42 y evitar duplicados al reimportar. Conserva ID, categoría custom, título y grafo de la plantilla. |
| [DBML inválido](invalid.dbml) | Introducir en el editor con un grafo válido. Aplicar y guardar, corregir a `[not null]` y volver a aplicar. | Error 3021 en línea 3, columna 24. El candidato conserva el grafo, el borrador y su pila al fallar. Tras corregir, se obtiene la tabla `field_sample` en una operación. |
| [Árabe con texto mixto](rtl-ar.json) | Seleccionar árabe en preferencias, importar en Genérico y cambiar a español. | `ar` activa RTL. El cambio de interfaz conserva los IDs, el nombre árabe, el texto mixto, los números y las coordenadas del diagrama. El fixture contiene una tabla, dos campos y una nota. |
| `.tmp/nodia-db-fixtures/scale-100.json` y `scale-500.json` | Medir apertura, edición, pan y zoom en el build, incluidos los límites de recuperación definidos en DB-00. | 100/500 tablas, 400/2.000 campos, 100/500 índices y 99/499 FK válidas. Tipos del catálogo Genérico. Tamaños de 192.358 y 962.918 bytes. |

La estructura DDB se comprobó contra `src/data/schemas.js` y la revisión de extremos de `src/components/EditorHeader/Modal/ImportDiagram.jsx`. Las rutas de carpeta y backup se derivan de `src/utils/fileSystem.js`, `src/components/Workspace.jsx`, `src/data/db.js` y `src/utils/exportSavedData.js`. El candidato debe resolver identidades y retiros de permisos desde sus flujos de usuario.

El ZIP reproduce la estructura del exportador con orden fijo, fecha fija y método ZIP almacenado. Contiene estas entradas de registros, además de los dos directorios.

- `diagrams/Levantamiento de campo(41).json` conserva fecha, UUID, viewport, vista y extras del registro.
- `diagrams/Muestras antiguas(42).json` ejercita un registro antiguo con `id` numérico y `diagramId` ausente. La ausencia es intencional.
- `templates/Revisión de sitio(7).json` incluye `title`, `templateId` y `custom: 1`. El caso representa un registro de prueba compatible con el escritor de respaldo. El checkout auditado siembra plantillas integradas con `custom: 0`.

En el ZIP las relaciones y áreas viajan como `relationships` y `subjectAreas`. Validar las entradas y los campos antes de la restauración. El ZIP de este laboratorio es una reconstrucción reproducible del formato. La exportación real del editor se verifica por su contenido y metadatos, porque su fecha e ID de almacenamiento se asignan durante la sesión.

## Dialectos y pérdidas observadas

Los archivos SQL son entradas de DDL para el parseador. Abrir cada archivo con su motor indicado. Comprobar «anexar» y «reemplazar» desde un grafo de prueba con marcador. Estos resultados corresponden a módulos del commit de referencia. Usar sus pérdidas para diseñar diagnósticos y mejoras del candidato.

| Motor y entrada | Observado en el legado |
| --- | --- |
| [MySQL](dialects/mysql.sql) | Dos tablas y una FK. Conserva incremento, enum, default y acciones de FK. La salida pierde `UNSIGNED`. |
| [PostgreSQL](dialects/postgresql.sql) | Dos tablas, una FK, enum `trip_state`, tipo compuesto `grid_point` e índice. La importación convierte `TEXT[]` en `BLOB` para este caso. |
| [SQLite](dialects/sqlite.sql) | Dos tablas y una FK. Importa la marca de autoincremento. La salida omite `AUTOINCREMENT` y emite `[object Object]` como nombre de índice. |
| [MariaDB](dialects/mariadb.sql) | Dos tablas y una FK. Conserva comentario de columna, `DECIMAL(8,2)` y valor cero. La salida pierde `UNSIGNED`. |
| [MSSQL](dialects/transactsql.sql) | Dos tablas y cero FK con esta entrada. Conserva la marca de identidad, NVARCHAR y BIT con default cero. La salida omite los parámetros `(7,3)` de IDENTITY. |
| [MSSQL con FK](dialects/transactsql-fk.sql) | El parser de referencia rechaza la FK tabular en línea 6, columna 1. El caso permite reevaluar el parser sin convertir un error en reemplazo del grafo. |
| [Oracle](dialects/oraclesql.sql) | El parser histórico importa dos tablas y una FK. El exportador incluye identificadores entre comillas y `ON UPDATE NO ACTION`. La relectura por el parser histórico falló desde el primer identificador entre comillas. |

Las fuentes de contraste son `src/components/EditorHeader/Modal/Modal.jsx`, `src/utils/importSQL/`, `src/utils/exportSQL/`, `src/data/constants.js` y `src/data/databases.js`. El uso de DBML se contrastó también con `src/utils/dbml/`. Mantener por motor avisos y diferencias medibles cuando el candidato deba transformar un tipo o rechazar una construcción.

## Inventario de procedencia para las siguientes fases

En el árbol legado consultado falta un archivo de licencia de raíz. El README identifica la familia DrawDB. Plan 120 enlaza la declaración pública de licencia del upstream. La ruta del archivo, su historial y los términos del upstream requieren una comprobación por material antes de atribuirlo o incorporarlo a una distribución.

| Familia en el legado | Material de referencia | Siguiente verificación de procedencia |
| --- | --- | --- |
| Carga y edición | `src/components/`, `src/context/`, `src/utils/`, `src/data/`. Se aprovechan contratos observables, nombres de formatos y comportamiento reproducido. | Identificar archivo y commit upstream o cambio propio para cada candidato a port directo. Conservar avisos y obligaciones aplicables. Implementar nuevamente a partir de los contratos cuando falte trazabilidad. |
| Dependencias | `package.json` y `package-lock.json` del legado. Reutilizables como inventario de paquetes y versiones bajo prueba. | Confirmar licencia de las versiones que ingresen al lockfile de destino, incluidas dependencias transitivas y avisos de la distribución. |
| Idiomas | 51 catálogos en `src/i18n/locales/`, códigos e inventario RTL. | Verificar autoría y condiciones de cada catálogo derivado. Mantener códigos y comportamiento mediante traducciones nuevas donde corresponda. El caso árabe de este laboratorio usa texto original. |
| Plantillas | Seis semillas en `src/templates/` y `src/data/seeds.js`, junto con el esquema de plantilla personalizada. | Registrar fuente, titularidad y licencia de cada seed aplicable. Los esquemas sintéticos nuevos permiten probar el recorrido mientras se resuelve la revisión de las semillas. |
| Marca, tipografía e iconos | `public/favicon.*`, `src/assets/fonts/karmatic-arcade.ttf`, `src/icons/` y logotipos del producto y motores en `src/assets/`. | Acreditar origen, licencia de la fuente, permisos de marca y atribuciones de iconos. Usar los componentes y activos de Nodia Client respaldados por su inventario cuando correspondan. |
| Capturas y material auxiliar | `src/assets/screenshot.png`, `src/assets/template_screenshot.png` y otros PNG de uso auxiliar. | Generar capturas propias de QA con datos de este laboratorio y conservarlas en las rutas temporales previstas por el proyecto. |

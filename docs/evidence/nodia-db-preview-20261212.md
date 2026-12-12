# Nodia DB · Entrega automática y ensayo en preview

12 de diciembre de 2026, America/Santiago. [Plan 120](../mvp/120-nodia-db-migration-plan.md) ·
[Suite](../QA/nodiaDB.md) · [Rollback de laboratorio](nodia-db-pages-20261212.md).

## DB-06 · Integración

El [PR 213](https://github.com/oscarvalenzuela25/Nodia/pull/213) dejó
`7362d328db0fe348ee0d7ce0aa1477044dfa1bae` en development. El primer
intento del CD se detuvo antes de escribir por ausencia de credenciales.
Se publicó el ZIP del primer intento de CI con Wrangler local. Tras
configurar las credenciales, [Actions verificó ese mismo envío](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49012036599/attempts/2)
con operación `observe`, sin duplicarlo.

Se repitió el job de DB del [push original, intento 2](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49010666352/attempts/2).
El agregado pasó. Su evento `workflow_run` inició
[Nodia DB Pages](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49013549041)
sin despacho manual del CD. Pasaron gate, deliver y verify.

| Campo | Resultado |
| --- | --- |
| Proyecto | nodia-db-editor, rama development, ambiente nodia-db-preview |
| [ZIP de Actions](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49010666352/artifacts/16633343774) | `nodia-db-7362d328db0fe348ee0d7ce0aa1477044dfa1bae-49010666352-2`, 1.069.962 bytes |
| SHA-256 del ZIP | `7ec00aa76bf3caaad4566582933e19d117a122b60b3ff6c9bbe25bb52713904a` |
| SHA-256 del árbol | `feaccec835d3fde50a8f1c6e5cdb96a7d9bd1843edbc721b238aa170d871d779` |
| [Preview automática](https://0bdc64a1.nodia-db-editor.pages.dev) | `0bdc64a1-a1bd-4f09-b4fa-a1aed69e4bdb`, operación upload, etapa deploy exitosa |
| [Preview previa](https://f989f8d0.nodia-db-editor.pages.dev) | `f989f8d0-1fbd-4d6f-8735-6b9c3de934d1`, intento 1 del mismo SHA |
| Recibo | `nodia-db-receipt-49013549041-1`, verified, 51 archivos, 2.614.516 bytes únicos, 52 respuestas HTTPS |
| Producción de nodia-db-editor | Sin despliegue anterior ni posterior |

Se verificaron identidad, integridad, MIME, CSP, noindex, caché,
nosniff, ruta profunda, worker y 404 de assets. En Chrome 158 a
1440 × 900, ES, tras el aviso de preparación se desconectó la pestaña.
Funcionaron DBML, corrección SQL, deshacer, rehacer, guardado, ZIP,
JSON, SQL, Markdown, SVG, PNG, PDF y datos sintéticos JSON, CSV y SQL.
Al reconectar se recuperó el enlace directo con tres tablas y una
relación. /404 y la ruta desconocida mostraron la página esperada.
La consulta de actualización mantuvo activo el worker, sin otra versión
en espera. El ensayo de sustitución entre builds se hizo en local.

## DB-07 · Ensayo sintético de portabilidad

Se usaron perfiles desechables sin sesión en Windows, ES, 1440 × 900.
Desde Mis diagramas se restauraron dos lotes en la preview automática.
El primero fue exportado por Firefox desde el legado `92882d5` en DB-00.
El segundo procede del [generador de laboratorio](../../ops/lab/nodia-db/README.md).

| Entrada | SHA-256 | Contenido |
| --- | --- | --- |
| 2026-11-6-export.zip | `23812f099ff861083fe50e257a004b9e5a473c7b55fb44a54338cc11c2c9e494` | Dos diagramas con UUID |
| legacy-backup.zip | `80bebc09e9a12963e68a43546b73c4af09ba94db2a319be8477b9cfbe099e1be` | Dos diagramas, uno sin UUID, y una plantilla |

Se volvió a aplicar cada lote y se reabrieron los cinco elementos.
El respaldo conjunto se descargó desde la aplicación y se restauró
dos veces en la preview previa, inicialmente vacía. Se comprobó cada
ruta tras recargar. El cambio de nombre guardado en el segundo origen
no alteró el primero.

| Navegador | Elementos únicos al restaurar | Reapertura y guardado aislado | Errores de página y solicitudes externas |
| --- | --- | --- | --- |
| Chrome 158.0.8127.109 | 4 diagramas y 1 plantilla | Correctos | 0 y 0 |
| Firefox 162.0 | 4 diagramas y 1 plantilla | Correctos | 0 y 0 |
| WebKit 27.2 de Playwright | 4 diagramas y 1 plantilla | Correctos | 0 y 0 |

La comparación de los tres ZIP de vuelta conservó todos los campos
originales, incluidas 11 tablas y 7 relaciones. Para las FK simples
se comprobó además la representación explícita del par de campos.
El registro 42 recibió `legacy-diagram-number-42` y motor generic.
Se completaron listas ausentes y el viewport ausente de la plantilla
con desplazamiento cero y zoom 1. Sin duplicados.

En Chrome se guardaron cambios en dos pestañas con la misma revisión
inicial. La segunda detectó el conflicto, mantuvo el nombre y permitió
guardar una copia con otro ID. Se inyectó QuotaExceededError en la
escritura de IndexedDB del perfil de prueba. Se conservó el borrador y
se recuperó tras reintentar y recargar. Se cerraron los navegadores.
Los registros de prueba están fuera de Git en output/playwright/db07/.

## DB-07 · Carpeta física en Chrome

En Windows se usó Chrome for Testing Canary 161.0.8215.0 con un perfil
aislado. Se copió el [JSON de laboratorio](../../ops/lab/nodia-db/folder/Levantamiento%20de%20campo.json)
a una carpeta temporal con nombre de archivo `synthetic.json` e ID
`native-folder-probe`. Se automatizó el selector de directorio con CDP.

1. En `0bdc64a1` se conectó la carpeta desde Mis diagramas. Tras abrir
   `/diagrams/file/synthetic.json` y recargar, el permiso de lectura era
   `granted` y el de escritura `prompt`.
2. Se concedió escritura en un selector independiente con gesto de usuario
   y `mode: "readwrite"`. La ronda posterior acredita el diálogo desde
   el propio editor. Con autoguardado apagado se modificó el nombre
   y se pulsó Guardar. Se comprobó el JSON en disco y tras recargar.
   Se conservaron ID, tablas, ambos pares ordenados de la FK compuesta
   y viewport (-120, 44) con zoom 0,85. Cambiaron nombre y fecha de edición.
   Las listas ausentes de tipos y enumeraciones se normalizaron a listas vacías.
3. Una edición externa del nombre provocó un conflicto al guardar.
   Se conservaron el borrador y la edición en disco. Tras confirmar el
   descarte y reabrir apareció el nombre externo.
4. Tras reiniciar, ambos permisos volvieron a `prompt` y el editor ofreció
   reautorizar. Se recuperó lectura con Cambiar carpeta. El segundo origen
   `f989f8d0` en el mismo perfil carecía de conexión. Seleccionar allí la
   carpeta permitió abrir el mismo archivo. Se retiró la copia temporal.

## DB-07 · P03, diálogo de escritura de Chrome

**Verificado** en Windows con Chrome estable 158.0.8127.109, ES,
1384 × 805, HTTPS, preview `0bdc64a1` del SHA `7362d328d`. Perfil
aislado, sin sesión. Las acciones del editor se automatizaron con CDP
y los diálogos del sistema con UI Automation, limitados al proceso de
prueba, al origen comprobado y a la carpeta `db07-only-synthetic`.

1. Desde Mis diagramas se pulsó Conectar carpeta, se eligió la carpeta
   en Windows y se aceptó Permitir en Chrome. La carpeta contenía sólo
   la copia sintética anterior. Al abrir y recargar, lectura `granted`
   y escritura `prompt`. Se desactivó el guardado automático.
2. Se cambió el nombre a «DB-07 validación del permiso» y se pulsó
   Guardar. Al cancelar «¿Quieres guardar los cambios en db07-only-synthetic?»
   se vio el error de permiso y el borrador conservó el nombre nuevo
   y el estado de cambios sin guardar. Escritura siguió en `prompt`.
   El SHA-256 en disco se mantuvo en
   `a8b14a1664b5ea34a2fff410c3c8959b567232288524ec688081ef33a01ae1fa`.
3. Se pulsó Guardar de nuevo y Guardar cambios en el diálogo nativo.
   El editor confirmó el guardado. Tras recargar, ambos permisos eran
   `granted` y el título coincidía con el JSON. Se comparó el objeto
   completo. Sólo cambiaron nombre, fecha y normalización de dos listas
   vacías. Persistieron el ID, las dos tablas, la FK compuesta y el
   viewport. SHA-256 del resultado de la última pasada
   `7967e6ef78f721d270c92f4ab98e52cab603bace4c4194a340d08ec8fc0d4bfb`.
   Se cerraron las instancias de prueba y se retiró el JSON de la carpeta.

La cancelación y el reintento también funcionaron en Canary 161.0.8215.0.
En perfiles de laboratorio bajo rutas largas, ambas versiones avisaron de
herramientas sin conexión incompletas. En Canary, una escritura de Cache
Storage en una caché de prueba nueva devolvió `InvalidAccessError`.
Chrome estable con perfil temporal de Playwright y la repetición con ruta
corta de perfil prepararon las 15 herramientas. La causa queda sin aislar.

## DB-07 · Safari nativo

En [macOS 15](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49015906051)
y [macOS 26](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49016049238)
SafariDriver seleccionó el ZIP pero `file.arrayBuffer()` devolvió
`NotReadableError` en un control independiente del importador.

En macOS 26, Safari 27.2 abrió la preview `0bdc64a1` con biblioteca
vacía y mostró el aviso de carpetas no disponibles. Se entregaron al
control del editor los bytes del [ZIP sintético](../../ops/lab/nodia-db/generate-backup.py)
como `File` en memoria. Se importaron dos diagramas y una plantilla.
Al repetir se reconoció el recibo previo. Persistieron tres elementos
únicos. Se comprobó el título y la ruta de cada uno tras recargar,
incluido `legacy-diagram-number-42`.

### P03 · Selector de archivos desde disco

**Verificado** en la [ejecución 49019612957](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49019612957)
del commit `b61e5f933` contra la misma preview. El [ensayo](../../ops/lab/nodia-db/safari-preview.py)
comprobó el marcador de Pages y abrió Safari 27.2 en macOS 26, EN, en
una máquina efímera. La [automatización de accesibilidad](../../ops/lab/nodia-db/safari-picker.swift)
usó el panel nativo de apertura del editor en ambas ocasiones.

Con biblioteca vacía y el aviso de carpeta no disponible, se eligió
`legacy-backup.zip` en Import file. El primer intento mostró «3 imported»
y el segundo «This import was already applied». Se verificó el inventario
exacto después de cada intento y tras recargar cada ruta con su título.

| Título | Ruta verificada |
| --- | --- |
| Levantamiento de campo | `/diagrams/a7f84031-db86-43ab-9d51-9095f060095c` |
| Muestras antiguas | `/diagrams/legacy-diagram-number-42` |
| Revisión de sitio | `/templates/ec19309b-48fc-4b90-a429-09d157166d02` |

El ZIP sintético de 7.817 bytes conservó su SHA-256
`80bebc09e9a12963e68a43546b73c4af09ba94db2a319be8477b9cfbe099e1be`.
Esta prueba sustituye la inyección en memoria en el workflow.

## Operación y límites

Se configuraron dos tokens de cuenta distintos con Pages Write, sin
DNS, válidos hasta el 12 de diciembre de 2027. Rotar antes del vencimiento.
El permiso cubre los proyectos Pages de la cuenta. GitHub limita
nodia-db-preview a development y nodia-db-production a master.
Ambos tokens pudieron consultar el proyecto. Sólo el de preview se
probó con una publicación. El flujo productivo sigue siendo manual.

El panel de la zona mostró cuatro registros, sin nombre db, comodín
ni CAA. No se modificó DNS. Antes de producción se requiere volver
a verificar la zona y resolver la ausencia de protección de master.
El [PR aislado 214](https://github.com/oscarvalenzuela25/Nodia/pull/214)
parte de master `78694c918` e incorpora los aportes de DB de los PR 211
y 213. La preview corresponde al SHA de development indicado arriba.
El PR conserva el código fuente del editor y cambia la instalación de
Client y DB a `npm ci --install-links`. Así se respeta el lockfile sin
incluir archivos `.npmrc` prohibidos en el paquete de producción.

Por alcance del usuario se excluyen perfiles reales, cambios de rama
productiva y asociación del dominio. El PR queda en borrador.
Las preferencias y los permisos de carpeta pertenecen a cada origen.
Conservar el respaldo y el editor anterior. Recargar el legado tras
guardar y antes de exportar, pues su exportador reutiliza el mismo
objeto ZIP durante la sesión.

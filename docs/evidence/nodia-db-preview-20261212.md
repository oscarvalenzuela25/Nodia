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
Las ramas difieren en otros productos. Evaluar la promoción aislada.

Por alcance del usuario se excluyen perfiles reales, cambios de rama
productiva y asociación del dominio. Pendientes de DB-07 quedan la
carpeta con permisos reales de prueba, Safari nativo, el piloto autorizado,
la publicación y la comprobación del dominio. El ensayo cubre ZIP.
Las preferencias y los permisos de carpeta pertenecen a cada origen.
Conservar el respaldo y el editor anterior. Recargar el legado tras
guardar y antes de exportar, pues su exportador reutiliza el mismo
objeto ZIP durante la sesión.

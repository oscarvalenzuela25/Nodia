# Nodia DB · validación de adopción del diseño editorial

Continuación de [DB-UI-07](../mvp/124-nodia-db-editorial-ui.md#db-qa).
La [ronda local anterior](nodia-db-editorial-delivery-20261223.md)
recoge P01–P13 y la prueba de vista previa JSON. Esta ronda cubre
la apertura de Exportar en esquemas densos, integración de
`development`, preview de Pages, lector interactivo y reversión.

## CI e integración

El [PR 292](https://github.com/oscarvalenzuela25/Nodia/pull/292)
pasó [CI completa](https://github.com/oscarvalenzuela25/Nodia/actions/runs/51469284148)
sobre `d69bb8740`. Pasaron DB, Client, Server, Python, Native,
Ecommerce y staging comercial. Se integró en `development` con
`528804424`. El árbol Git del merge coincide con el del candidato
que pasó CI. La compilación de esa rama corresponde al
[run 51471262928](https://github.com/oscarvalenzuela25/Nodia/actions/runs/51471262928),
que pasó todas las verificaciones seleccionadas al primer intento.
El [job de DB](https://github.com/oscarvalenzuela25/Nodia/actions/runs/51471262928/job/159061109588)
generó el artefacto 17720462516 del intento 1. El extractor de CI
verificó sus 68 archivos y su manifiesto. La comparación con el
paquete local encontró un único archivo con bytes distintos,
`nodia-db-build.json`, que identifica el run y el SHA de origen.

## Preview de Pages

El [workflow de Pages 51473114387/1](https://github.com/oscarvalenzuela25/Nodia/actions/runs/51473114387)
pasó gate, publicación y verificación. Se descargó su recibo y se
repitió el smoke por HTTPS sobre la
[URL inmutable](https://cfcf1796.nodia-db-editor.pages.dev).
El marcador devolvió `528804424`, CI `51471262928` e intento 1.
Coincidieron 57 respuestas y 2.997.077 B, incluidos el documento,
la ruta profunda, el worker, el 404 de assets, las fuentes y los
recursos versionados. Pasaron MIME, CSP, caché y `noindex`. El
[alias de development](https://development.nodia-db-editor.pages.dev)
también devolvió el marcador exacto.

En Chrome 159, a 390 × 675 ES oscuro con tacto emulado y
1440 × 900 EN claro, se importó el fixture de 500 tablas,
se reabrió, se desplazó la vista previa JSON con el teclado y
se descargaron 1.031.500 B con las 500 tablas. El texto visible
coincidió con el inicio del archivo completo. Escape devolvió
el foco a Archivo y se conservó la ruta del documento. Recibos en
`output/editorial-db/stage-07-closure/pages-candidate-1/`.

## Apertura de Exportar con 500 tablas

Se midió Archivo → Exportar por teclado en el paquete local
`15f4e037b`, Chrome 159 sobre Windows. Se partió del mismo fixture
reabierto, con la cámara estable, caché HTTP desactivada y service
worker omitido para esta medición. El cuadro de inicio corresponde
a la primera respuesta visible del diálogo. El tiempo hasta
Formato disponible mide la apertura completa.

| Perfil | Primer cuadro en frío | Formato disponible en frío | Formato tras precargar módulo | Formato al reabrir |
| --- | ---: | ---: | ---: | ---: |
| 390 × 675, ES oscuro | 462 ms | 912 ms | 914 ms | 162 ms |
| 1440 × 900, ES claro | 439 ms | 859 ms | 814 ms | 153 ms |

Medianas redondeadas. Se hicieron dos primeras aperturas por
variante y cuatro reaperturas por perfil. Los tiempos de primera
apertura oscilaron entre 826 y 1.002 ms a 390 px y entre 809 y
880 ms a 1440 px, contando ambas variantes. Se insertaron 253–254
reglas de estilo en la primera apertura y cero al reabrir. El
recálculo de estilos duró 616–761 ms y el layout 2–3 ms sobre
aproximadamente 32.180 nodos. La precarga del módulo no eliminó
el cuello de botella. Se conservó el alcance del cambio anterior
de vista previa JSON. Escape devolvió el foco a Archivo en las
reaperturas. Los datos por muestra están en
`output/editorial-db/stage-07-closure/opening/opening.json`.

## Lector de pantalla

Se usó Orca 43.1 con Chromium 156 y Speech Dispatcher en un
laboratorio Debian 12 aislado, con perfiles 390 × 675 ES oscuro
y 1440 × 900 EN claro. Orca generó locuciones reales de
Biblioteca, buscador, importación, diagnóstico, estado de guardado,
preparación de JSON, región de vista previa, controles de salida
y recuperación offline. Se usaron Tab, Escape y la consulta
nativa «¿Dónde estoy?». El foco de Exportar volvió a Archivo y
Orca anunció ese control.

Biblioteca e Importar devolvieron el foco al disparador en ambos
perfiles. Orca no repitió el nombre de esos disparadores de
forma automática en la ronda. El anuncio de cambios sin guardar
varió entre corridas, y Guardado sí se pronunció. La prueba
acredita Orca/Chromium en viewports de laboratorio. El teléfono
físico y los lectores propios de iOS y Android siguen fuera de
esa evidencia.
[Comandos de Orca](https://help.gnome.org/orca/commands_where_am_i.html).

Las locuciones y su relación con cada control están en
`output/editorial-db/stage-07-reader/`.

Se repitió la prueba con el artefacto exacto `528804424` de CI
servido en el laboratorio. En ambos tamaños se escucharon
Biblioteca, diagnóstico, formato JSON, preparación, vista
previa, Copiar, Descargar y recuperación offline. En escritorio,
la consulta nativa permitió leer el título y el selector de
Exportar. El retorno a Archivo conservó el foco en ambos tamaños.
Se pronunció en móvil y quedó silencioso en escritorio.
Registro `orca-ci.json`.

La [preview publicada](https://development.nodia-db-editor.pages.dev)
pasó la repetición focal de Orca con el marcador de CI exigido en
ambos tamaños. Se pronunciaron el diagnóstico, la opción JSON, la
preparación, la vista previa, Copiar, Descargar, el retorno a
Archivo y la recuperación offline. Biblioteca enfocó el buscador.
En la repetición, Orca pronunció «Buscar diagramas» y «Search diagrams».
Escape devolvió el foco al control de Biblioteca, que permaneció
silencioso en ambos tamaños. Registros `orca-pages.json` y
`orca-pages-library.json`.

Se cerraron los procesos de prueba. La revisión automática bloqueó
el borrado recursivo de la copia portátil de NVDA con
`blocked by policy`. La copia queda en `.tmp/stage-07-nvda`.

## Reversión de aplicación

La reversión inmediata y la preeditorial se ensayaron primero en
Chrome 159 con el paquete local. Cada perfil ejecutó candidato,
base y candidato con el mismo origen, conservando ID, revisiones,
dos tablas y su FK, cámara, idioma, modo, preset y bytes del
archivo local. Las ediciones hechas durante la reversión
volvieron a aparecer al aplicar el candidato. La carpeta se
ejercitó con OPFS y un selector simulado.

Se verificó el marcador y los bytes de la [preview base de Pages](https://53197a39.nodia-db-editor.pages.dev)
contra el artefacto CI `50569699527/1` de `3f0e9e4d`. Sus 61
archivos estáticos coinciden con el snapshot preeditorial de
`b5204b25d`. El smoke leyó 53 respuestas y 2.871.075 B por
HTTPS. Cloudflare aplica su operación de rollback a despliegues
de producción. Para este ensayo se alternan los artefactos
inmutables en un mismo origen aislado.
[Reversiones de Cloudflare Pages](https://developers.cloudflare.com/pages/configuration/rollbacks/).

El ensayo final usó los paquetes de CI íntegros
`528804424` → `3f0e9e4d` → `528804424`, con los mismos
perfiles de 390 × 675 y 1440 × 900. Se verificaron el marcador
y el HTML de cada reapertura. Persistieron los IDs, revisiones,
relaciones, cámara, preferencias y bytes de carpeta. Una edición
hecha con la base reapareció al restaurar el candidato. El recibo
está en `output/editorial-db/stage-07-closure/reversal-pages-exact/reversal-4191-reversal.json`.

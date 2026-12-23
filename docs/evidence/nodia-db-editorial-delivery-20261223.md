# Nodia DB · QA y entrega del diseño editorial

Ronda local DB-UI-07 del [Plan 124](../mvp/124-nodia-db-editorial-ui.md#db-qa).
Base congelada `26b0ad915`, con `FormatDialogs-M8W2gZmH.js`.
Referencia visual Portafolio `989c8a7`. Se cotejaron títulos
condensados, separadores finos, superficies y acento de la paleta
activa. Se probaron compilaciones estáticas con datos sintéticos y
perfiles de navegador desechables. La suite aplicable es la de visitante
del [editor autónomo](../QA/nodiaDB.md#casos).

El código entregado corresponde a `15f4e037b`. La compilación
final usa `index-DtqytnEE.js`, `WorkspacePage-w6KKncrl.js` y
`FormatDialogs-f6C-r2Ni.js`. Los recorridos iniciales de editor y
formato compartieron los últimos dos módulos con el cierre. Se
repitieron los recorridos afectados por la corrección de la ruta
en el artefacto final.

## P01 a P13

| Caso | Recorrido y resultado observado |
| --- | --- |
| P01 · Inicio y rutas | Verificado en Chrome móvil y escritorio. Portada, recorrido, alta genérica y PostgreSQL, ruta directa, plantilla, mantenimiento, 404 y recuperación de un recurso ausente. Se corrigió un salto vertical al reintentar una carga. En 11 perfiles, entre 320 y 1440 px y con ES/EN, la posición se mantuvo dentro de 1 px. También pasaron navegación atrás, respuesta tardía descartada y avance al destino. |
| P02 · Mis diagramas | Verificado a 320 y 1440 px. Búsqueda, cierre con retorno de foco, reintento, apertura, duplicado con ID nuevo, baja confirmada de copia y persistencia con guardado automático activo e inactivo. |
| P03 · Almacenamiento y traslado | Verificado con IndexedDB, carpeta de prueba, ZIP/DDB/JSON, ZIP truncado, repetición, conflicto entre pestañas y recuperación a otro origen con plantilla. Pasaron los archivos portables en Firefox 162 y WebKit de Playwright 27.2 a 390 y 1440 px. La selección y los permisos de carpeta se simularon con OPFS. |
| P04 · Tablas, campos y motores | Verificado a 390 y 1440 px. `accounts` y `orders`, nulabilidad, unicidad, clave principal, incremento, comentario, valor cero y restricción compuesta. Retirar un campo quitó su referencia en el mismo paso. Deshacer la restauró y el cambio de motor ajustó las opciones disponibles. |
| P05 · Relaciones y disposición | Verificado en ambos perfiles. FK desde lienzo, FK compuesta en orden, inversión de extremos, cardinalidad, color y acciones referenciales. La autodetección repetida no duplicó relaciones. El conector y el layout reflejaron la selección. |
| P06 · Elementos del modelo | Verificado en ambos perfiles. Enum, dominio, nota, área y vista PostgreSQL con unión y condición. Se cotejó la salida y se reabrió la vista con esos valores. |
| P07 · Interacción | Verificado con 17 recorridos de lienzo, 14 de comandos y cuatro perfiles de inspector. Pan, zoom, encuadre, selección, búsqueda a 1573 px, historial, reordenación con arrastre y alternativa por teclado. Al cruzar 599/600 px persistieron input, selección y foco. |
| P08 · DBML vivo | Verificado en ambos perfiles. Diagnóstico con posición, texto inválido conservado, aplicación válida, fallo del worker, reintento, exclusión de respuesta obsoleta, guardado, deshacer y reapertura. La Biblioteca deja DBML en lectura en escritorio. En móvil se vuelve a abrir desde el editor con el mismo borrador. |
| P09 · Importar | Verificado con JSON y DDB históricos, DBML por archivo y texto, DDL de seis motores, Oracle histórico, error de codificación, reintento de worker, anexo, reemplazo, destino y recarga. |
| P10 · Exportar | Verificado en 390 × 675 ES oscuro y 1440 × 900 EN claro. Los 17 formatos, sus lectores de prueba, MIME y extensión, texto largo, portapapeles PNG con descarga alternativa y datos SQL, JSON y CSV. Incluye la medición específica de JSON descrita abajo. |
| P11 · Preferencias | Verificado a 320, 390, 600 y 1440 px. Orden, paleta, idioma y modo, recarga, preferencia histórica, cookie inválida y override. Se recorrió el enlace de Client y la URL directa mediante dos orígenes HTTPS simulados. El borrador de DBML sobrevivió a cambios de idioma y modo. |
| P12 · Enlace histórico | Verificado en el build estático para el lector deshabilitado y en dev con broker sintético aislado. ID repetido, 200, 404, identidad distinta, caída, timeout, reintento y copia local con ID nuevo. |
| P13 · Extensiones y trabajo sin red | Verificado en una pestaña preparada en móvil y escritorio. SQL inválido con borrador conservado, corrección, aplicación, deshacer, rehacer, guardado, retorno, reapertura, SQL y ZIP. El alcance de la publicación se coteja por separado en el entorno de entrega. |

Las pruebas usan Chrome 159 sobre Windows, salvo las alternativas
portables citadas. Los resultados por recorrido, perfiles y capturas
están en `output/editorial-db/stage-07-storage/`,
`output/editorial-db/stage-07-editor/` y
`output/editorial-db/stage-07-formats/`.

## Vista previa JSON

Chrome recalculaba estilos de más de 31.000 elementos al insertar
reglas de Emotion durante la primera preparación de JSON sobre el
lienzo encuadrado de 500 tablas. El registro de la primera ejecución
capturó 36 reglas nuevas entre la pulsación y la vista previa.
Una segunda preparación en la misma ventana, con las reglas ya
registradas, no volvió a insertarlas.

El diálogo monta la vista previa, la indicación de trabajo y los
controles de salida al abrir. El contenido y los controles siguen
ocultos hasta que exista un resultado válido. La primera preparación
registró cero inserciones en los cuatro perfiles. El foco se mantiene
en Preparar y la prueba focal comprueba que la salida anterior deja de
estar disponible al cambiar de formato. Las operaciones siguen usando
los exportadores diferidos y sus workers.

Se alternaron tres pares por perfil en Chrome 159 sobre Windows,
desactivando el caché HTTP y el service worker para esta medición.
Se reabrió el mismo fixture, con el mismo número de tablas y cámara
entre builds, y se esperaron 850 ms antes de abrir Archivo. Se midió
desde Enter hasta el cuadro posterior a observar el formulario o
la vista previa. El resultado se verificó por teclado y mediante la
descarga de la salida completa.

| Tablas · perfil | Abrir Exportar base / candidato | Vista previa JSON base / candidato | Recálculo de estilos base / candidato |
| --- | ---: | ---: | ---: |
| 100 · 390 px ES oscuro | 139 / 169 ms | 130 / 60 ms | 66 / 4 ms |
| 100 · 1440 px ES claro | 145 / 145 ms | 145 / 77 ms | 68 / 5 ms |
| 500 · 390 px ES oscuro | 939 / 1.054 ms | 911 / 336 ms | 610 / 4 ms |
| 500 · 1440 px ES claro | 846 / 850 ms | 930 / 287 ms | 602 / 4 ms |

Las medianas comparan el corte DB-UI-06 con el primer candidato
de DB-UI-07. En 500 tablas el rango del resultado completo fue
791–998 / 269–353 ms en móvil y 874–1.007 / 285–290 ms en escritorio.
El filtro de primera carga del diálogo sigue siendo caro con el lienzo
completo. La salida JSON mantuvo el límite visual de 32.768 caracteres
y descargó el documento de 500 tablas completo, de 1.031.500 B en este
fixture. Se registró el desplazamiento local con PageDown y se
verificó que el texto mostrado es prefijo de la descarga.

En dos corridas adicionales por perfil sobre la compilación final,
el aviso visible apareció entre 46 y 70 ms en móvil y en 70 ms
en escritorio. La vista completa se pintó en 154–286 ms en móvil
y 280–294 ms en escritorio. El objetivo de 200 ms corresponde a
la respuesta visible. La duración hasta pintar el resultado se
registra aparte en `final-feedback.json`.

Los registros por muestra, la traza de estilos y las capturas están
en `output/editorial-db/stage-07-json/`.

## Accesibilidad y lectura visual

- Chrome en 320, 390, 599, 600, 768, 900, 1200 y 1440 px con
  ES/EN y modo claro/oscuro distribuidos entre perfiles. Buscar
  se comprobó también a 1573 px. La ronda recorrió hoja, filtros,
  modales, lista de formatos y retorno del foco. Se cotejaron
  capturas de la cabecera con DB-UI-06 y la composición editorial
  de Portafolio.
- Zoom nativo de página al 200 % en Chromium. El viewport CSS
  pasó de 1424 × 805 a 712 × 402, con DPR de 1 a 2. Crear
  seguía visible con un blanco de 94 × 44 px, ancho del documento
  igual al viewport y retorno del foco tras Escape. Pasaron
  alto contraste, movimiento reducido y la simulación de
  `visualViewport` para teclado.
- Los árboles accesibles de Chrome y axe comprobaron portada,
  selector, búsqueda, diálogo, drawer, guardado y error de
  preparación offline. La vista previa y las acciones de salida
  están ausentes del árbol y de la secuencia Tab mientras la salida
  está pendiente. El contraste del selector y las opciones se
  verificó tras asentarse la transición. Esta ronda usa AX y
  automatización de teclado en perfiles de laboratorio.
- Axe señaló dos blancos pequeños cuando el lienzo móvil está
  reducido. El área midió 32,6 × 17,3 px y el asa de la nota
  15,6 × 15,6 px. El Inspector proporciona acciones equivalentes
  de altura 44 px para editar las dimensiones sin arrastrar. Las
  medidas nuevas se comprobaron al reabrir. Quedan recomendaciones
  de landmarks en el listbox del portal y el panel de Estructura.
- Una notificación previa puede solaparse brevemente con
  Preparar o con una acción del Inspector en móvil. Las acciones
  se comprobaron tras desaparecer. La evidencia conserva capturas
  de ambos estados.

Los resultados y las capturas están en
`output/editorial-db/stage-07-accessibility/` y
`output/editorial-db/stage-07-editor/`. La verificación con
lector interactivo y teclado nativo de teléfono queda pendiente.

## Reversión local

Se sirvieron los estáticos candidato, base y candidato en el mismo
origen a 390 × 675 ES oscuro y 1440 × 900 EN claro. El mismo perfil
volvió a abrir el documento de IndexedDB y su copia de carpeta. Se
cotejaron identidad, revisión, dos tablas, una referencia, pan, zoom,
preferencias y bytes guardados. Las ediciones efectuadas sobre la
base volvieron a aparecer en el candidato. El selector y los permisos
de carpeta se simularon con OPFS en un perfil aislado. Los escenarios
incluyeron denegación de permiso, reautorización por gesto, conflicto
externo y fallo de escritura con el borrador preservado.
`output/editorial-db/stage-07-storage/reversal-4191-all.json`.

Se confirmó también la baja de un archivo de prueba, con consulta de
bytes antes de cancelar y verificación de IndexedDB tras confirmar.
El inventario histórico contempla desconectar la carpeta. La interfaz
actual ofrece cambiarla, actualizarla y volver a autorizarla. Para
liberar los permisos de laboratorio se cerraron los contextos
desechables.

## Paquete y comprobaciones

La instalación limpia con `npm ci --install-links` pasó después
de detener los previews que mantenían abierto el módulo nativo
de Rolldown en Windows. Pasaron typecheck, lint, build,
`test:build`, 273 tests del editor en 41 archivos, 23 tests
del flujo de entrega y el control documental de NodiaAI.
`test:build` verificó los 15 recursos de preparación offline
del build final, que suman 926.052 B.

El empaquetador de CI produjo un artefacto local de 68 archivos
con marcador del commit de código. El verificador de Pages
comprobó 57 respuestas, incluidas ruta profunda, 404 de asset,
MIME, CSP, `noindex` y caché. Se sirvieron los bytes del paquete
por HTTPS local con un certificado de laboratorio y un modelo
de las reglas de Pages. Chrome abrió ese paquete en 390 y
1440 px. El recibo de la prueba es
`output/editorial-db/stage-07-delivery/pages-preview.json`.
El ZIP entregable en la misma carpeta es
`nodia-db-15f4e037b-local.zip`. La extracción verificó de nuevo
los 68 archivos y la identidad del árbol del paquete.

La aceptación visual, CI remota para el SHA revisado, lector
interactivo, dispositivo físico y reversión en la infraestructura
de Pages quedan para la ronda de adopción. El ensayo de reversión
local utilizó la base congelada y el artefacto de desarrollo final.

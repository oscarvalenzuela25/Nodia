# Nodia DB · referencia visual y bases editoriales

## Entorno

Referencia de producto en `b5204b25d`. Se sirvió el build estático anterior
en `http://127.0.0.1:4184/` y el candidato de `codex/editorial-db-client`
en `http://127.0.0.1:4185/`. Chromium 159.0.8154.113 de Google Chrome,
Windows 10 Pro 19045, Ryzen 7 5700X y GeForce RTX 3060 disponible en el equipo.
Node 24.20.0 y npm 11.18.0.
Perfiles desechables sin extensiones. En ancho de 390 px se emuló tacto
y la secuencia medida se ejecutó con puntero. Las cifras corresponden
al laboratorio con navegador headless y sin limitación de CPU o red.

La referencia editorial es la portada pública de
[Portafolio](https://portfolio.nodia-tools.cv/). Las capturas de
1440 × 900 y 390 × 844 muestran el título condensado, la retícula
asimétrica, la línea fina entre regiones y el uso del acento del preset
para interacciones. El candidato aplica sus familias tipográficas locales.
La composición completa de la portada se revisará en el bloque de portada
y biblioteca del [Plan 124](../mvp/124-nodia-db-editorial-ui.md#db-archivo).

## DB-UI-00 · línea base

Portada limpia, Crear con un nombre largo, Mis diagramas, revisión de
importación, editor con el esquema de referencia y DBML inválido.
Capturas de referencia a 320 × 568 en oscuro, 390 × 844 en claro y
1440 × 900 en claro y oscuro. Los diagramas se importaron y reabrieron
desde el flujo real del navegador. Se verificó que cerrar Crear con
Escape devolviera el foco al botón de origen.

| Fixture | Tablas / campos / relaciones | SHA-256 |
| --- | --- | --- |
| `scale-100.json` | 100 / 400 / 99 | `d0132c19c365a939ae87eebdede24222ff6c270ef156d1e4992de0b3280dc017` |
| `scale-500.json` | 500 / 2000 / 499 | `2c13b87b9f8f6d59a9079cc57ecdaa30ad228c855f265c945864622d4f4e9440` |

La medición abre en frío, importa, espera el lienzo, recarga y ajusta
el diagrama hasta ver todas las tablas. Desde Ajustar se miden cinco
segundos de desplazamiento combinado horizontal y vertical, 2,4 segundos
de rueda y cinco segundos de arrastre de una tabla. Se deshace el
movimiento y se abre DBML como control de continuidad. Cada perfil y
escala tiene tres pasadas con perfiles nuevos. Los intervalos entre
cuadros se obtienen con `requestAnimationFrame`. Se conserva el
registro de cuadros largos mediante Long Animation Frames. Apertura,
entrada a lienzo tras confirmar importación y reapertura son tiempos del
recorrido automatizado, con la espera hasta dos cuadros. La preparación de
exportación, el recorte con cámara ampliada y la memoria retenida
se miden en el bloque de lienzo.

| Viewport | Tablas | Apertura fría / entrada tras importar / recarga, ms | Desplazamiento / rueda / arrastre, p95 ms |
| --- | ---: | --- | --- |
| 1440 × 900 | 100 | 185 / 479 / 479 | 115,2 / 97,0 / 72,8 |
| 1440 × 900 | 500 | 183 / 2385 / 2164 | 624,2 / 648,6 / 496,8 |
| 390 × 844 | 100 | 205 / 542 / 545 | 115,1 / 90,8 / 78,8 |
| 390 × 844 | 500 | 186 / 2631 / 2371 | 618,2 / 927,3 / 509,1 |

La tabla reporta medianas de tres pasadas. El p95 caracteriza la escena
ajustada, con 100 o 500 tablas montadas. Los saltos preceden al cambio
editorial y exceden el objetivo del piloto. El bloque de lienzo debe
atribuir el coste antes de modificar el render.

## DB-UI-01 · tipografía y preferencias

IBM Plex Sans Variable en el contenido y las acciones de portada y Barlow
Semi Condensed 600 en su título. Las familias latinas incluyen tildes y
eñes. La activación está en la raíz de la portada para que los diálogos
y las regiones del editor puedan adoptarla conforme se revisen. Se comprobó la portada con ambas
fuentes bloqueadas a 390 × 675. Crear permaneció accesible y no hubo
desbordamiento horizontal. Los dos WOFF2 editoriales suman **68.696 bytes**
de recursos cargados adicionales en la portada. Se mantienen los recursos
de la barra protegida.

El recorte de cabecera a 320, 390, 600 y 1440 px coincidió píxel a píxel
entre base y candidato. Al abrir idioma y paleta, las dimensiones y
el contenido de los menús coincidieron. Las diferencias de píxeles se
limitaron al fondo visible junto a los bordes redondeados. Se recorrió
ES a EN, foco al cerrar por Escape, cambio de Nodia a Graphite,
alternancia de modo con Espacio, retiro de `?theme=` preservando la
consulta y el fragmento restantes, recarga, configuración inválida y
presentación sin barra. Se registraron los resultados en ambos builds.

La variante con tipografía aplicada a todo el espacio de trabajo dio
estas medianas. El paneo de escritorio con 100 tablas quedó por encima
del rango inicial y la recarga móvil aumentó. Se limitó la activación a
la portada para conservar la tipografía en paneles y lienzo hasta
revisar sus propios componentes.

| Viewport | Tablas | Apertura fría / entrada tras importar / recarga, ms | Desplazamiento / rueda / arrastre, p95 ms |
| --- | ---: | --- | --- |
| 1440 × 900 | 100 | 183 / 502 / 476 | 127,3 / 102,9 / 78,8 |
| 1440 × 900 | 500 | 192 / 2498 / 2157 | 587,9 / 545,5 / 484,9 |
| 390 × 844 | 100 | 189 / 560 / 603 | 109,2 / 103,1 / 72,8 |
| 390 × 844 | 500 | 190 / 2613 / 2544 | 594,0 / 527,3 / 515,1 |

La repetición con activación sólo en portada alternó base, candidato,
candidato y base. Se repitieron las operaciones que mostraron mayor
variación. Los resultados son medianas de dos pasadas por build.

| Caso | Base | Activación sólo en portada |
| --- | ---: | ---: |
| Desplazamiento p95, 100 tablas a 1440 px | 127,2 ms | 124,2 ms |
| Rueda p95, 100 tablas a 390 px | 94,0 ms | 97,0 ms |
| Recarga, 500 tablas a 390 px | 2514 ms | 2402 ms |

La comparación acotada permite pasar a controles. La fluidez absoluta
con diagramas densos queda como objetivo del bloque de lienzo.

La primera comprobación del paquete dio `nodia_db_unexpected_static_file`.
La lista de archivos admitidos carecía de las dos licencias nuevas.
El validador del sitio exige las licencias SIL de Barlow e IBM Plex cuando
se empaquetan sus fuentes. Los artefactos anteriores sin las fuentes
siguen siendo admitidos. Pasaron tipos mediante build, lint, 251 pruebas
de DB, 6 pruebas de empaquetado y validación del build. Client pasó
tipos, build demo y 25 pruebas focales de proveedor de tema, paletas,
contraste, controles y almacenamiento.

Se probaron dos orígenes HTTPS simulados por el navegador con todos
los recursos servidos desde los builds locales. Client guardó
Graphite/claro. DB leyó esa preferencia, cambió a oscuro con el editor
DBML abierto y conservó el borrador inválido y la ruta. Al recargar,
Client recuperó Graphite/oscuro. Se comprobó la cookie segura de dominio
y se bloquearon solicitudes ajenas a los dos builds locales.

Capturas y lecturas crudas en `output/editorial-db/` del worktree.
Las capturas son de un navegador de escritorio con tamaños emulados.
El selector de carpeta del sistema, el lector de pantalla y el tránsito
entre los despliegues publicados quedan pendientes en sus recorridos de aceptación.

## DB-UI-02.1 · botones

La primera captura del pie apilado a 390 × 675 mostró el aviso de
idioma sobre la fila de Cancelar. La reserva móvil de 80 px
correspondía a un pie de una sola fila. El candidato ajusta el espacio
del aviso cuando el diálogo muestra un botón primario de ancho completo.

Se comparó con el build de `8083c3f68` en `http://127.0.0.1:4186/`.
El radio de los botones revisados es de 2,4 px. El botón primario del
formulario midió 262 × 44 px a 320 × 568 y 332 × 44 px a 390 × 675.
El contorno de teclado midió 2 px y se comprobó que el aviso quedaba
por encima del pie. En ambas resoluciones y a 1440 × 900 se enviaron un
nombre vacío y uno válido por el flujo habitual. El inválido conservó el
modal. Hacer doble clic sobre Crear dejó un solo registro en Mis
diagramas. Se verificaron español e inglés, claro y oscuro.

El tiempo desde Enter hasta el botón de formulario pintado, con
movimiento reducido y cinco pasadas alternadas, dio 61 a 68 ms en
390 px y 51 a 52 ms en 1440 px para base y candidato, respectivamente.
Los rangos fueron 53–258 y 53–145 ms en 390 px, y 49–58 y 50–54 ms en
1440 px. La guardia de lienzo repitió zoom de 100 tablas a 390 px
(109 a 103 ms p95) y reapertura de 500 tablas en ese ancho
(2555 a 2472 ms). En escritorio, una pasada de paneo de 100 tablas
llegó a 164 ms p95. La repetición alternada se mantuvo en 127 ms p95
en las dos pasadas del candidato. Queda registrado el valor atípico.

Pasaron build, lint, validación del paquete y 251 pruebas de DB. La
verificación de esta fila cubre los botones de portada y las acciones
del pie de los diálogos compartidos. Los botones de icono se revisan
en la fila siguiente.

## DB-UI-02.2 · iconos y tooltips

En la referencia `f139d6c70`, Escape con la ayuda de Cerrar enfocada
cerraba también el modal Crear diagrama. MUI cierra el modal en su
manejador de teclado, antes del listener de documento del tooltip.
La regresión se reprodujo a 320 × 568 en Chrome.
También se reprodujo al abrir la ayuda con el ratón mientras el foco
permanecía en Nombre. Se protege Escape dentro del diálogo durante la
apertura de la ayuda, con independencia del control enfocado.

En la primera comparación del candidato, el tooltip de acciones de
biblioteca excedió el borde derecho a 320 px. Se añadió un margen de
ocho píxeles al cálculo de límites de Popper.
La ayuda de fila usa una etiqueta breve. El nombre accesible permanece
calificado con el documento correspondiente. Se retiró el mínimo de
36 px del panel DBML para que prevalezca el objetivo de 44 px.

La referencia visual adapta el contorno de foco, los bordes finos y
el radio discreto del [Portafolio](https://portfolio.nodia-tools.cv/).
El cierre de diálogo, la fila de biblioteca, Buscar, Acercar y Cerrar
DBML se comprobaron con un área activa de 44 × 44 px y glifos de 20 px
centrados. Las acciones dentro de nodos conservan el área compacta
para evitar cambios en la geometría del diagrama.
En el preset Nodia, el texto de las ayudas contrasta 21:1 en claro y
16,2:1 en oscuro sobre la superficie. El contorno de foco contrasta
6,3:1 en claro y 5,4:1 en oscuro sobre esa misma superficie.

Se recorrieron cinco perfiles en Chrome. 320 × 568 en oscuro y ES,
390 × 675 en claro y EN, 600 × 820 en oscuro y ES, y
1440 × 900 en claro y EN y en oscuro y ES. Se verificaron foco,
Escape por capas en Crear y DBML, hover en Buscar, retorno de foco
del menú de fila y activación táctil emulada de Buscar y Acercar.
El diálogo de propiedades de campo conservó su foco por capas
y lo devolvió al botón de la fila al cerrarse en escritorio.
Para aislar el lienzo se recargó el documento después de importar
el fixture, de modo que el aviso transitorio de importación no
interceptara los toques. El recorrido conserva el mismo documento.
Capturas y productos de la prueba en `output/editorial-db/icons-qa/`.

En la topbar, los recortes de 320, 390, 600 y 1440 px coincidieron
píxel a píxel con la referencia. Pasaron el build, el lint, la
validación del paquete y 252 pruebas. Se añadió la regresión que
distingue el Escape de la ayuda del Escape del diálogo.
El JavaScript de arranque pasó de 76.856 a 76.855 bytes en gzip.
El chunk del espacio de trabajo sumó 84 bytes en gzip con el mismo
método de compresión.

Para rendimiento se alternaron tres pasadas por build y caso entre
`f139d6c70` (4186) y el candidato (4185). Se usaron los mismos
fixtures sintéticos de 100 y 500 tablas, perfiles nuevos y la vista
ajustada del diagrama. En Buscar se midieron por separado aparición
al posar el puntero y apertura del diálogo al activar el botón.
El retardo de hover de las ayudas de acción es de 200 ms, incluido
al pasar entre controles cercanos.

| Caso | Base | Candidato |
| --- | ---: | ---: |
| Aparición de ayuda de Buscar, 100 tablas a 390 px | 213 ms | 277 ms |
| Activar Buscar hasta ver el campo, 100 tablas a 390 px | 382 ms | 334 ms |
| Paneo p95, 100 tablas a 1440 px | 121 ms | 127 ms |
| Rueda p95, 500 tablas a 390 px | 642 ms | 545 ms |
| Paneo p95, 500 tablas a 1440 px | 636 ms | 612 ms |
| Reapertura con 500 tablas a 390 px | 2366 ms | 2427 ms |

Los valores son medianas. Se mantiene el coste preexistente del
lienzo denso. El paneo de 100 tablas varió un intervalo de refresco y
la reapertura de 500 tablas en móvil varió 61 ms. En el ensayo
previo al ajuste de Escape con ratón, ambas diferencias iban en
sentido contrario. Las mediciones se conservan en
`output/editorial-db/icons-final-performance-qa/` y
`output/editorial-db/icons-performance-qa/`.

## DB-UI-02.3 · campos de texto y recuperación

La referencia es el build de `f5d45e10e` en el puerto 4186. El candidato
en 4185 sirve `index-D95YD2PS.js` y `WorkspacePage-BSHFL8Wb.js`.
Se usaron perfiles desechables sin sesión y el preset Nodia. Las
capturas de referencia y candidato se guardaron en
`output/editorial-db/reference/` y `output/editorial-db/inputs-qa/`.

El campo adapta el radio de 2,4 px y el contorno de foco de 2 px
del [Portafolio](https://portfolio.nodia-tools.cv/). Las etiquetas
siguen visibles con el campo vacío y durante la edición. El texto y
el icono inicial parten de un inset de 12 px. Los controles de
diálogo miden al menos 44 px de alto. Estructura conserva la altura
compacta de escritorio y los 44 px con puntero táctil. El borde de
error usa el tono de error del modo activo para que el mensaje
permanezca legible sobre el panel.

En Chrome se verificó la asociación del error con `aria-invalid` y
`aria-describedby`. En Editar campo se probó nombre vacío, de 140
caracteres y duplicado con espacios y mayúsculas. Aplicar devolvió
primero el foco al nombre y, después de corregirlo, al tamaño con
valor 0. El valor predeterminado 0, la expresión y el comentario
persistieron tras confirmar y reabrir desde el autoguardado.
El comentario de varias líneas se desplazó dentro del textarea.
Se usaron Enter, el portapapeles en escritorio y eventos de
composición de Chrome DevTools para escribir japonés. La edición
compacta conservó el borrador durante la tecla de composición y
permitió cancelarlo con Escape.

Por la entrada de importación se revisó JSON inválido, se confirmó
el foco y el texto preservado y se corrigió el mismo campo.
Un documento con tamaño histórico 0 permitió editar otra propiedad
y conservó ese tamaño. MAX se aceptó en SQL Server. En genérico,
se rechazó en el campo y se recuperó con precisión `10,-2`.
Los recortes de la topbar en 320, 390 y ambos perfiles de 1440 px
coincidieron píxel a píxel entre builds.

Se revisaron 320, 390, 599, 600, 720, 768, 900, 1200 y 1440 px
en Chrome, con perfiles en ES y EN y en ambos modos. El caso de
720 × 450 reproduce el espacio CSS disponible de 1440 × 900 al
200 %. Buscar se revisó también a 1573 px. El campo en Estructura
midió 44 px en el perfil táctil de 599 px y 34 px a 600 px con
puntero de ratón. El formulario permitió guardar al cambiar de
ENUM a INT después de que un área de opciones demasiado larga
impidiera el envío. Firefox 162 y WebKit 27.2 de Playwright
repitieron apertura, error, foco y búsqueda a 390 × 675.
Tacto e IME se automatizaron en navegador. Quedan fuera de
esta ronda el teclado virtual del sistema y el lector de pantalla.

La instalación desde lockfile, los tipos incluidos en el build,
el lint, las 253 pruebas y la validación del artefacto pasaron.
El aviso de tamaño del chunk de WorkspacePage sigue presente.
Medido con gzip nivel 9, el JavaScript de arranque pasó de 76.855
a 76.856 bytes. WorkspacePage pasó de 154.786 a 155.175 bytes.

Chrome 159.0.8154.113 en Windows, Ryzen 5700X y RTX 3060. Se
alternaron cinco pasadas por build y perfil, con la caché HTTP
desactivada para la reapertura y el mismo documento sintético.
La sonda midió desde el evento DOM hasta el estado comprobable
más dos cuadros. Apertura mide el acceso desde las propiedades,
error mide el envío vacío hasta el foco, escritura mide una
pulsación en Comentario y aplicar mide la confirmación corregida.

| Tablas y ancho | Apertura (ms) | Error y foco (ms) | Escritura (ms) | Aplicar (ms) |
| --- | ---: | ---: | ---: | ---: |
| 100 · 1440 px | 251 → 239 | 48 → 31 | 29 → 29 | 224 → 196 |
| 500 · 1440 px | 969 → 986 | 157 → 155 | 207 → 84 | 1030 → 981 |
| 500 · 390 px | 951 → 942 | 67 → 79 | 75 → 45 | 938 → 898 |

Cada par muestra la mediana de base y candidato. Se mantuvieron
el conteo de tablas visibles y el zoom entre apertura y escritura.
La apertura en escritorio con 500 tablas varió 17 ms y el envío
inválido a 390 px varió 12 ms. Los rangos respectivos se
solaparon. La apertura y la confirmación de un editor denso
siguen cerca de un segundo. Las 30 muestras están en
`output/editorial-db/inputs-qa/perf.json`.

## DB-UI-02.4 · selects simples y múltiples

Base `136842b3e` en el puerto 4186 y candidato en el puerto 4185.
El candidato usa `index-owIUuY0u.js` y `WorkspacePage-DNg9BcDA.js`.
La referencia de [Portafolio](https://portfolio.nodia-tools.cv/)
guía el radio de 2,4 px, el borde sutil y el tratamiento de la
selección. Los campos de texto y los selects comparten contorno
y etiqueta. La lista parte del borde del disparador, se ajusta
a la ventana y reserva un espacio para la marca aparte del texto.
Los nombres sin espacios se muestran en varias líneas. En el
inspector compacto el valor conserva una línea y se puede leer
completo al abrir la lista.

Se importó un documento PostgreSQL con un tipo histórico, nombres
largos y una tabla sin columnas. Tipo de dato enfocó la opción
histórica al abrir. Se comprobó Espacio, Enter, flechas, Inicio,
Fin, Tab, Shift+Tab y Escape. El primer Escape devolvió el foco
al select y el segundo cerró el diálogo. Al agregar una relación,
la tabla vacía mostró un mensaje descriptivo asociado con la
lista. Índice y Hereda de conservaron el orden al elegir opciones
fuera del orden del catálogo y reabrir después del autoguardado.

La prueba cambió la ventana de 320 × 568 a 390 × 480 con Hereda
de abierto y desplazó el cuerpo del diálogo. El panel se movió
con el disparador y se mantuvo dentro de la ventana. El ajuste
de ancho limita a 34 rem la expansión por contenido y permite
que una lista cubra el ancho de su disparador. La escucha de
scroll actúa con la lista abierta y agrupa las solicitudes
de posición en un cuadro. La primera variante desmontaba el
menú de inmediato y retrasó el retorno de foco con 499 opciones.
El candidato conserva el cierre de MUI y actualiza la posición
sin renderizar el select al añadir o retirar el listener.

Chrome 159.0.8154.113 completó los recorridos a 320, 390, 600 y
1440 px en ES y EN, con el preset Nodia en claro y oscuro. La
topbar coincidió píxel a píxel en los cuatro perfiles. Firefox
162 y WebKit 27.2 repitieron la apertura del tipo histórico,
su lectura y el retorno de foco con teclado a 390 × 675.
El tacto se emuló en navegador. Capturas y datos de la ronda
en `output/editorial-db/selects-qa/`. Se verificaron tipos, lint,
build, artefacto estático y 254 pruebas.

En gzip nivel 9, `index` pasó de 76.856 a 76.857 bytes,
`WorkspacePage` de 155.175 a 155.045, `FormatDialogs` de
11.989 a 12.000 e `importPlan` de 27.429 a 28.287.

En Chrome con la caché HTTP desactivada se alternaron cinco
pasadas por build y perfil tras un calentamiento. Los documentos
sintéticos tenían 100 y 500 tablas. La lista Hereda de ofrecía
99 y 499 opciones respectivamente. Apertura, Fin, Espacio y
retorno de foco se midieron desde el evento hasta el resultado
observado más dos cuadros. El cierre total mide hasta que la
lista sale del DOM. Los pares son medianas de base y candidato
en milisegundos.

| Tablas y ancho | Abrir | Fin | Espacio | Retorno de foco | Cierre total |
| --- | ---: | ---: | ---: | ---: | ---: |
| 100 · 1440 px | 40 → 46 | 31 → 28 | 35 → 41 | 43 → 43 | 437 → 351 |
| 500 · 1440 px | 197 → 199 | 297 → 244 | 170 → 138 | 113 → 115 | 516 → 438 |
| 500 · 390 px | 124 → 123 | 77 → 76 | 132 → 108 | 74 → 75 | 445 → 394 |

La apertura y el retorno de foco quedaron en rangos comparables
con 500 tablas. El cierre total se redujo en los tres perfiles.
Con 499 opciones, la pulsación de Espacio mostró dispersión
entre pasadas y llegó a 256 ms en una ejecución móvil del candidato.
La vista y el conteo de tablas permanecieron estables en cada
perfil. Las 30 muestras crudas se guardaron en
`output/editorial-db/selects-qa/perf.json`. La ronda inicial
se conserva en `perf-initial.json` en esa misma carpeta.

## DB-UI-02.5 · ChoiceCards e iconos de motor

Base `cc77da7ba` en el puerto 4186 y candidato en 4185.
El candidato sirve `index-CTHtDSnD.js` y
`WorkspacePage-C3T3bN41.js`.

Las tarjetas adaptan el borde de 2,4 px y el acento del filtro de
[Portafolio](https://portfolio.nodia-tools.cv/). El radio nativo
es visible y dibuja la marca de selección. La tarjeta completa
activa el radio y muestra el contorno de foco. Los motores
ocupan dos columnas a 320 y 390 px y tres a 600 y 1440 px.
El destino conserva una fila por opción. Su nombre y descripción
envuelven dentro de la columna de texto y el destino deshabilitado
mantiene su explicación legible.

Los cinco logotipos se cargan desde SVG locales en cajas de
26 × 26 px. Genérico presenta el glifo de almacenamiento dentro
de la misma caja. La ficha del documento conserva la caja de
18 × 18 px. La topbar de Inicio coincidió píxel a píxel con la
base en los cuatro perfiles de Chrome, en claro y oscuro y en ES
y EN.

Se comprobó el foco con Tab, la selección con flechas y Espacio,
y el clic o toque en el área libre de la etiqueta. El destino
local sin soporte de carpetas conservó su descripción, quedó
fuera del recorrido por teclado y mantuvo seleccionado Navegador
al tocarlo. En Firefox y WebKit se repitió el recorrido principal
a 390 × 675. WebKit detiene las flechas en el último motor,
igual que el build base.

En Chrome se creó y reabrió un documento PostgreSQL en el
navegador. Para comprobar el destino local se usó una carpeta
aislada del navegador con un nombre largo, devuelta al formulario
desde el selector simulado. El nombre se leyó completo y el JSON
guardado conservó el título y el motor después de recargar. El
tacto se emuló en el navegador. Las capturas se conservaron
en `output/editorial-db/choices-qa/`. Pasaron la instalación
desde lockfile, los tipos, el lint, las 255 pruebas, el build
y la validación del artefacto.

En gzip nivel 9, `index` pasó de 76.857 a 76.856 bytes,
`WorkspacePage` de 155.045 a 155.097, `FormatDialogs` de
12.000 a 11.999 e `importPlan` de 28.287 a 28.116.

Chrome 159.0.8154.113 en Windows. Cinco pasadas por build y
perfil, alternando el orden tras un calentamiento y con la caché
HTTP desactivada. Se midió desde la tecla hasta el resultado
observable y dos cuadros. En Inicio el resultado fue el
formulario con los logotipos decodificados. En el editor se
midieron los radios de Importar esquema, el cambio de JSON a DBML
y el cambio de archivo a texto. Cada recorrido conservó el zoom
y el conteo de tablas y canceló la importación antes de aplicarla.

| Caso | Apertura (ms) | Motor o formato (ms) | Archivo a texto (ms) |
| --- | ---: | ---: | ---: |
| Crear · 1440 px | 23 → 23 | 13 → 13 | — |
| Importar · 100 tablas · 1440 px | 153 → 164 | 30 → 21 | 35 → 21 |
| Importar · 500 tablas · 1440 px | 688 → 745 | 46 → 73 | 37 → 34 |
| Importar · 500 tablas · 390 px | 693 → 695 | 61 → 78 | 37 → 33 |

Los pares son medianas de base y candidato. Con 500 tablas, los
rangos de apertura se solaparon en ambas anchuras. El candidato
tuvo una mediana superior en escritorio y episodios de más de
800 ms en móvil. Se repitió el ensayo con contadores de Chrome
para distinguir la actividad de JavaScript, estilos y layout.
El recálculo de estilos al abrir en escritorio pasó de 7 a
6 ms de mediana y el layout se mantuvo en 1 ms. Elegir el
formato consumió 4 ms de JavaScript en ambos builds de escritorio.
La apertura completa siguió dominada por actividad de JavaScript.
Una tercera pasada con el orden inicial invertido y muestreo CPU
registró el render de nodos y campos del lienzo en ambos builds.
En esa pasada, la mediana de JavaScript fue de 559 y 551 ms
mientras la apertura total fue de 723 y 781 ms. El coste de
apertura densa sigue registrado para la fila de rendimiento del
lienzo. Las mediciones están en `perf.json`,
`perf-diagnostic.json` y `perf-profile.json` de la carpeta de QA.

## DB-UI-02.6 · FormFlag, checkbox y switch

Base `9f5a45a34` en el puerto 4186 y candidato en 4185.
El candidato sirve `index-Cw9gLaa8.js` y
`WorkspacePage-Du0zcdXZ.js`.
Se adaptó el tratamiento del filtro de [Portafolio](https://portfolio.nodia-tools.cv/)
a los booleanos de Nodia DB. Las etiquetas son pulsables en
todo el control, el borde mide un píxel y el radio es de
2,4 px. La casilla nativa conserva su marca. El interruptor
combina el color activo con el desplazamiento del indicador
16 px. El foco de teclado dibuja un contorno de 2 px en la
etiqueta. Las filas de tablas del generador usan una casilla
nativa con separación baja y foco dentro de la lista.

Chrome verificó PK, nulabilidad y Único con teclado y toque
emulado. Espacio cambió el control con la cámara en reposo.
Cancelar conservó el modelo. Aplicar Único y reabrir después
del autoguardado mantuvo la selección. Arreglo apareció en
PostgreSQL y Sin signo en MySQL. En Opciones del lienzo,
Cancelar conservó la cuadrícula y Aplicar persistió su cambio
al recargar. Se verificó el efecto de Incluir NULL y el bloqueo
de Generar con una selección vacía en la interfaz de datos de
prueba.

En Detalles del diagrama se alternó Guardado automático, se
recargó la preferencia y se demoró la notificación de una
transacción de IndexedDB en un perfil desechable. Mientras el
guardado estuvo pendiente, el interruptor deshabilitado conservó
su valor y su etiqueta siguió legible. Se comprobó el bloqueo
con el valor activo e inactivo. Liberar la transacción restauró
la interacción y confirmó el nombre guardado.

Los cuatro perfiles de Chrome fueron 320, 390, 600 y 1440 px,
con el preset Nodia en claro y oscuro y en ambos idiomas.
La topbar de Inicio coincidió píxel a píxel con la base. Firefox
162 y WebKit 27.2 repitieron el foco por Tab y la activación con
Espacio a 390 × 675. Chrome verificó también el interruptor
activo y bloqueado con colores forzados. Las capturas están
en `output/editorial-db/flags-qa/`. Pasaron la instalación desde
lockfile, tipos, lint, las 257 pruebas, build y verificación
del artefacto estático.

En gzip nivel 9, `index` pasó de 76.856 a 76.867 bytes,
`WorkspacePage` de 155.097 a 154.891 y `FormatDialogs`
de 11.999 a 11.660. El chunk compartido que incluía
`importPlan` pasó de 28.116 a 27.449 bytes y el build
candidato lo nombró `EditorialBooleanControls`.

En Chrome 159.0.8154.113 se alternaron cinco pasadas por build
y perfil, con una pasada de calentamiento y caché HTTP
desactivada. Se midió desde la tecla hasta el resultado
observable y dos cuadros. Las opciones y la selección de datos
de prueba se probaron sin aplicar cambios al diagrama.

| Tablas y ancho | Abrir Opciones (ms) | Cambiar cuadrícula (ms) | Abrir generador (ms) | Cambiar una casilla (ms) | Quitar toda la selección (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 100 · 1440 px | 144 → 147 | 31 → 21 | 173 → 151 | 33 → 22 | 43 → 31 |
| 500 · 1440 px | 647 → 666 | 40 → 32 | 794 → 690 | 134 → 73 | 189 → 81 |
| 500 · 390 px | 642 → 641 | 61 → 28 | 709 → 670 | 117 → 57 | 131 → 76 |

Los pares son medianas de base y candidato. La lista con 500
tablas pasó de 3.501 a 2.000 elementos DOM. Se conservaron
el conteo de tablas visibles y el zoom correspondiente a cada
perfil. La apertura de Opciones con 500 tablas en escritorio
se solapó entre 619–695 ms y 585–705 ms. La apertura del
generador llegó a 995 ms en una pasada del candidato. Se
conservaron las 30 muestras en `output/editorial-db/flags-qa/perf.json`.

## DB-UI-02.7 · FormColor y TableColorPicker

Candidato local de `codex/editorial-db-client` comparado con el build
de `80ac89de0`. El campo y la muestra toman el borde de 1 px, el
radio de 0,15 rem y el foco de 2 px de los controles de Portafolio.
El radio y el foco se contrastaron con la búsqueda de proyectos de
Portafolio a 390 y 1440 px. En Estructura, la muestra mide 32 px con
puntero fino y 44 px con puntero grueso. En el formulario mide 44 px.
Las capturas muestran el borde aun con el mismo color que el fondo
del campo. El foco de Estructura conserva 4 px de separación con la
acción vecina. Los cuatro perfiles de Chrome conservaron la cabecera
píxel a píxel.

| Caso | Resultado observado |
| --- | --- |
| Color histórico | El JSON con `#AbC` carga la muestra `#aabbcc`. Confirmar ese mismo RGB conserva `#AbC` y el historial. Al renombrar una tabla con un token anterior se conserva su texto tras recargar y el lienzo toma el color del tema. Vaciar el campo recupera ese mismo color. |
| FormColor | `#12z` muestra el error vinculado al campo, mantiene el foco y conserva el borrador. Al corregirlo, la muestra cambia en el formulario. Escape descarta el borrador. Aplicar `#1a2b3c80` actualiza el nodo y conserva el valor con transparencia tras recargar. La paleta nativa muestra su proyección RGB. |
| Relación, nota y área | Editar cada entidad desde Estructura. El formulario señala el texto inválido, admite corregirlo y conserva el nuevo color al reabrir tras recargar. |
| Estructura | Los eventos de prueba `input` cambian la muestra sin mutaciones en el subárbol de los nodos ni entradas de historial. Un `change` actualiza tabla e inspector. Un Deshacer recupera `#AbC`, incluso después de recargar. |
| Catálogo | Quitar la fila anterior y renombrar la histórica preserva su color. Una fila nueva rechaza el mismo token histórico y permite corregirlo a `#c3f8`. La configuración guardada contiene sólo tipo y color. |
| Interacción nativa | En Chrome se verificó clic de navegador seguido de Escape, con el diagrama intacto. El recorrido de selección y confirmación usó eventos automatizados del control. El arrastre y la elección de color dentro de la paleta del sistema quedan sin medición. |

El recorrido de tabla pasó en Chrome 159.0.8154.113 a 320, 390,
600 y 1440 px en español e inglés y tema claro y oscuro. También
pasó a 390 px en Firefox 162.0 y WebKit 27.2. La importación, el
guardado y la reapertura se hicieron desde las entradas normales
con perfiles locales aislados. Las capturas quedan fuera del repo
en `output/editorial-db/colors-qa/`.

Pasaron instalación desde lockfile, tipos, lint, 259 pruebas, build
y verificación del artefacto estático. En gzip nivel 9 se midieron
76.867 y 76.866 bytes para `index`, 154.891 y 155.016 bytes para
`WorkspacePage`, 16.246 y 16.337 bytes para traducciones y 4.028
y 4.090 bytes para geometría. Se mantiene el aviso de Vite para
`WorkspacePage` por superar 500 kB antes de comprimir.

En Chrome 159.0.8154.113 se alternaron cinco pasadas por build y
perfil tras una de calentamiento, con caché HTTP desactivada. En
Estructura se midió un evento `input` hasta el cuadro siguiente,
`change` hasta el color observable y dos cuadros, y Deshacer desde
Espacio hasta el retorno del color y dos cuadros. Las celdas muestran
mediana (mínimo–máximo) en ms, de base a candidato.

| Tablas y ancho | Vista previa en Estructura | Confirmar | Deshacer |
| --- | ---: | ---: | ---: |
| 100 · 1440 px | 6,0 (5,2–6,1) → 5,9 (5,6–6,1) | 156,5 (152,9–194,7) → 158,6 (146,6–161,0) | 182,4 (173,0–190,4) → 180,2 (171,5–182,4) |
| 500 · 1440 px | 9,3 (7,7–13,4) → 8,4 (8,2–17,8) | 1.110,6 (790,7–1.165,7) → 808,4 (780,6–1.062,5) | 863,0 (791,0–970,7) → 885,4 (797,4–986,9) |
| 500 · 390 px | 6,0 (4,3–6,1) → 6,1 (5,5–7,2) | 829,1 (693,3–833,7) → 707,0 (690,7–826,5) | 738,9 (703,9–800,0) → 737,9 (719,5–780,6) |

Treinta eventos de vista previa consecutivos ocuparon hasta 1,1 ms
síncronos en el candidato. Se conservaron el número de nodos,
el zoom y el historial durante la vista previa. Con 500 tablas,
confirmar y deshacer siguen sobre el objetivo propuesto de 200 ms
en ambos builds. Los rangos de ambos builds se solapan. Las muestras
están en `output/editorial-db/colors-qa/swatch-perf.json` para vista
previa y en `output/editorial-db/colors-qa/perf.json` para confirmación,
deshacer y la ráfaga de 30 eventos.

En FormColor se midió la escritura de la última cifra de un
hexadecimal válido hasta el cambio de muestra y dos cuadros,
con el diálogo abierto. La mediana a 100 tablas y 1440 px fue
22,9 → 24,3 ms (19,3–25,8 → 19,5–25,9). Para 500 tablas fue
71,4 → 72,1 ms (69,5–76,1 → 70,0–75,8) a 1440 px y
38,4 → 34,0 ms (34,7–40,1 → 33,5–39,3) a 390 px. El
color del diagrama y el historial se mantuvieron durante la
escritura. Las muestras están en
`output/editorial-db/colors-qa/form-perf.json`.

## DB-UI-02.8 · WorkspaceDialog y DialogSection

Candidato local de `codex/editorial-db-client` comparado con el build
de `7e8e8f962`. Se contrastó con Casos de estudio de Portafolio a 390
y 1440 px. El título usa Barlow Semi Condensed y las reglas de 1 px
delimitan el encabezado, el cuerpo y el pie. Con el preset Nodia, las
secciones usan el radio de 0,15 rem de los controles editoriales.
Los cuatro perfiles de Chrome conservaron la topbar píxel a píxel.

| Caso | Resultado observado |
| --- | --- |
| Tamaños y jerarquía | Cambiar nombre, Editar campo y Generar datos mantuvieron máximos MUI de 444, 600 y 900 px. Se comprobó la etiqueta accesible de las secciones con título. |
| Scroll y foco | La rueda y el gesto táctil mueven sólo el cuerpo en Editar campo. El encabezado y el pie permanecen en su sitio. Tab y Mayús+Tab mantienen el foco en el modal. El icono, Escape y el fondo cierran Crear diagrama y devuelven el foco al disparador. |
| Teclado móvil emulado | A 320 × 568 y 390 × 675 se redujo el viewport visual a 276 y 320 px, con desplazamiento de 11 px e insets de 16 arriba, 13 a la derecha, 20 abajo y 18 a la izquierda. El último campo conservó foco y texto. Los pies quedaron por encima del área obstruida y Aplicar siguió alcanzable. En el build de referencia, el pie quedó fuera del viewport visual reducido. Fue una emulación de geometría, foco y gesto táctil en Chrome, sin medición del teclado de un teléfono físico. |
| Escritura retenida | Se retuvo la confirmación de IndexedDB al crear a 320 y 1440 px. El modal expuso `aria-busy`. Escape, fondo, los botones y el envío directo del formulario conservaron un solo guardado. Tras liberarlo se abrió el diagrama y el nombre persistió al recargar. |

Se usaron perfiles aislados en Windows. El recorrido pasó en Chrome
159.0.8154.113 a 320, 390 y 1440 px, con ES/EN y claro/oscuro.
También pasó a 390 y 1440 px en Firefox 162.0 y WebKit 27.2.
Firefox sin interfaz ocultó la barra incluso en un control de
referencia con `scrollbar-width: thin`. El desplazamiento por rueda
siguió operativo. Las capturas se guardaron en
`output/editorial-db/dialogs-qa/`, fuera de Git. Las doce combinaciones
de perfil y build tienen sus medidas de geometría en `visual.json`.

En gzip de nivel 9, `index` pasó de 76.866 a 76.874 bytes y
`WorkspacePage` de 155.016 a 155.022. El chunk compartido de
controles pasó de 27.449 a 27.987 bytes. `workspacePresentation`
y `CheckOutlined` se redistribuyeron entre ambos chunks, con
65.566 bytes combinados en la referencia y 65.358 en el candidato.
Vite mantiene el aviso de tamaño previo de `WorkspacePage`.

Se alternaron cinco pasadas por build y perfil tras un calentamiento,
con caché HTTP desactivada. Las aperturas se midieron desde Enter hasta
el formulario o la lista de tablas visibles y dos cuadros. El scroll
se midió desde la rueda hasta el desplazamiento del cuerpo y dos
cuadros con la misma automatización en ambos builds. Permanecieron
montados los nodos muestreados, se conservaron conteo, zoom e historial
y el scroll no desplazó ni el lienzo ni las acciones del modal.

| Tablas y viewport | Abrir Editar campo (ms) | Scroll del cuerpo (ms) | Abrir Generar datos (ms) |
| --- | ---: | ---: | ---: |
| 100 · 1440 × 640 | 173,8 (166,2–198,2) → 167,7 (159,6–197,4) | 33,9 (31,7–38,2) → 35,2 (25,5–37,7) | 197,6 (192,0–217,0) → 214,3 (196,6–233,0) |
| 500 · 1440 × 640 | 723,6 (681,3–808,6) → 718,9 (682,5–754,9) | 79,0 (53,8–116,4) → 82,1 (54,5–110,6) | 826,9 (765,0–845,2) → 868,3 (811,8–934,3) |
| 500 · 390 × 675 | 726,3 (629,6–755,5) → 669,7 (628,4–719,7) | 57,2 (50,4–84,5) → 82,6 (60,6–84,8) | 749,4 (730,1–870,7) → 759,7 (732,3–821,4) |

Cada celda contiene mediana (mínimo–máximo) de referencia y
candidato. Abrir diálogos con 500 tablas sigue por encima del
objetivo propuesto de 200 ms en ambos builds. Los datos integrales
están en `output/editorial-db/dialogs-qa/perf.json`.

Para examinar el aumento de la mediana móvil, se alternaron doce
gestos por build con el mismo diálogo abierto y 500 tablas a 390 px.
La medición se registró dentro del navegador. La rueda hasta el
primer `scroll` pasó de 9,9 ms (9,1–19,6) a 10,5 ms (8,7–14,1).
Hasta dos cuadros pasó de 35,1 ms (34,0–50,5) a 36,2 ms (34,4–40,3).
El primer ensayo incluye detección externa tras abrir el modal.
Los gestos consecutivos del segundo ensayo dieron medianas cercanas
entre builds. Las muestras están en
`output/editorial-db/dialogs-qa/scroll-perf.json`.

Pasaron instalación desde lockfile, tipos, lint, 260 pruebas, build,
verificación del artefacto estático y validación de la ficha de
NodiaAI. La prueba nueva comprueba que el formulario común rechaza
el envío al guardar y vuelve a admitirlo al salir de `busy`.

## DB-UI-02.9 · EditorDialog y confirmaciones

Candidato local de `codex/editorial-db-client` comparado con el build
de `0f409b87b`. Los títulos condensados, la separación de acciones
y las líneas finas se contrastaron con Portafolio a 390 y 1440 px.
El aviso de error mantiene el texto del preset activo y una línea
de color de estado junto a las acciones. Los botones destructivos
seleccionan un color de texto con contraste suficiente para los
fondos normal y hover.

| Caso | Resultado observado |
| --- | --- |
| Editar tabla y corregir | El comando rechazó el nombre de otra tabla. El aviso apareció junto a Aplicar, con el foco en el botón. Nombre, comentario y color conservaron el borrador y el modelo no cambió. Al corregir el nombre se aplicaron los tres valores y se verificaron al reabrir. |
| Borrado en el editor | La confirmación nombró la tabla e indicó que se puede deshacer en la sesión. Tab y Mayús+Tab permanecieron en el diálogo. Enter sobre Cancelar devolvió el foco al disparador. Eliminar quitó la tabla, dejó el foco en el filtro de Estructura y un único Deshacer la recuperó con su color. |
| Conflicto y descarte | Dos pestañas abrieron la misma revisión de un documento de laboratorio. Por el cambio guardado en una pestaña se rechazó el guardado de la otra. Conservar el borrador volvió al control de origen con el nombre pendiente intacto. Descartar y recargar recuperó la versión guardada y persistió al recargar otra vez. |
| Reemplazo | Cancelar conservó el archivo y la revisión. Reemplazar de forma explícita cambió el esquema y un Deshacer recuperó el anterior. Una prueba de componente verificó que, si se rechaza una aplicación, la confirmación permanece abierta y reenvía el mismo esquema al reintentar. |
| Borrado de biblioteca | La confirmación identificó el documento y el carácter permanente del borrado. Un fallo de laboratorio en IndexedDB conservó el documento y presentó el error. Reintentar quitó el documento elegido y devolvió el foco al buscador. |

El recorrido de tabla pasó en Chrome 159.0.8154.113 a 320, 390
y 1440 px, en claro y oscuro, ES/EN. Pasó también a 390 y 1440 px
en Firefox 162.0 y WebKit 27.2. El contraste de la acción destructiva
en reposo superó 4,5:1 en esos perfiles. Los casos de conflicto,
reemplazo y biblioteca se ejecutaron en Chrome con datos locales
sintéticos. A 390 px con transiciones activas, cancelar la baja de
un campo devolvió el foco a sus acciones. Confirmar movió el foco
al filtro y Deshacer recuperó el campo. La topbar permaneció
idéntica píxel a píxel en los cuatro perfiles de Chrome. Las capturas
quedaron en `output/editorial-db/confirmations-qa/`, fuera de Git.

En gzip nivel 9, `index` pasó de 76.874 a 76.885 bytes,
`WorkspacePage` de 155.022 a 155.404, el chunk de controles
compartidos de 27.987 a 28.440 y `FormatDialogs` de 11.660
a 11.662. Se conserva el aviso de tamaño de Vite para
`WorkspacePage`.

En Chrome se alternaron cinco mediciones por build y perfil tras un
calentamiento, con movimiento reducido y caché HTTP inhabilitada. Se midió desde Enter hasta
que apareció el campo, el aviso, la confirmación o el cambio de
conteo, según el caso, y dos cuadros. Cada borrado se revirtió con
un Deshacer. Se conservaron el conteo inicial y el zoom tras la
reversión. Las celdas muestran mediana (mínimo–máximo) en ms,
referencia seguido de candidato.

| Tablas y viewport | Abrir edición | Rechazo | Abrir confirmación | Confirmar y quitar tabla |
| --- | ---: | ---: | ---: | ---: |
| 100 · 1440 × 900 | 148,8 (148,2–155,8) → 147,3 (142,5–160,2) | 153,9 (147,6–156,6) → 151,3 (146,0–176,6) | 148,8 (147,4–164,4) → 148,6 (139,0–173,7) | 163,8 (144,8–185,8) → 157,2 (136,2–164,6) |
| 500 · 1440 × 900 | 639,1 (620,7–839,1) → 649,7 (611,0–654,2) | 611,4 (598,5–716,7) → 616,7 (604,2–680,0) | 730,8 (671,6–775,6) → 685,8 (670,1–718,6) | 841,3 (748,6–872,3) → 841,2 (790,4–913,3) |
| 500 · 390 × 675 | 559,6 (540,7–582,9) → 547,2 (533,2–582,8) | 582,7 (563,7–590,3) → 568,2 (552,2–598,6) | 554,4 (520,1–561,3) → 569,8 (511,8–655,8) | 769,0 (713,2–874,7) → 731,1 (709,1–957,6) |

Con 500 tablas, abrir la confirmación y aplicar la baja siguen por
encima del objetivo de 200 ms en ambos builds. Los rangos se solapan
y un borrado móvil del candidato llegó a 957,6 ms. Las 30 muestras
están en `output/editorial-db/confirmations-qa/perf.json`.

Pasaron instalación desde lockfile, tipos, lint, 261 pruebas, build,
verificación del artefacto estático y validación de la ficha de NodiaAI.

## DB-UI-02.10 · Drawer y panel persistente

Candidato local de `codex/editorial-db-client` comparado con el
build de `1f54a3e06`. El 23 de diciembre se contrastaron los
títulos, reglas y superficies con Portafolio a 390 y 1440 px.
Biblioteca se abre a la derecha. Estructura aparece desde abajo
hasta 599 px y se acopla al lienzo desde 600 px. El mismo contenido
se mueve entre las dos superficies.

| Caso | Resultado observado |
| --- | --- |
| Estructura · 599 ↔ 600 px | El mismo campo mantuvo el filtro, el foco, la selección y el scroll de la lista en ambos sentidos. Sólo hubo un panel activo. En escritorio Tab pudo salir del panel y el scroll del documento quedó desbloqueado. |
| Teclado y vuelta al editor | Escape cerró la hoja móvil, devolvió el foco al botón de Estructura y conservó el filtro al reabrir. Cancelar Editar tabla devolvió el foco a Más acciones. Al mover DBML se conservaron el mismo textarea, el borrador y la selección. |
| Viewport visual emulado | Con 599 × 675 de layout y 340 px de altura visible a partir de y=12, la hoja móvil dejó a la vista el filtro y el pie. Se usó emulación de viewport visual en Chrome. |
| Biblioteca | Con 24 documentos adicionales de laboratorio se desplazó la lista por gesto táctil a 390 px y por rueda a 1440 px. Cabecera y pie conservaron su posición. Cambiar nombre dejó un solo fondo pintado. Cancelar devolvió el foco a la fila. La búsqueda conservó valor y foco al cambiar entre 599 y 600 px. Escape devolvió el foco a Mis diagramas. |
| Transiciones activas | Tab permaneció dentro de Estructura móvil. Cerrar la hoja y ampliar a 600 px conservó el panel cerrado y liberó el scroll. Editar y guardar un comentario devolvió el foco a Más acciones. El valor se comprobó al reabrir el formulario. Centrar una tabla con Enter cerró la hoja y enfocó la tabla en el lienzo. |

Se probaron Chrome 159.0.8154.113, Firefox 162.0 y WebKit 27.2
en Windows, con perfiles desechables en ES/EN y claro/oscuro.
El teclado del teléfono se representó por la reducción del área
visible. El gesto táctil se ejecutó con emulación de Chrome.
La topbar coincidió píxel a píxel con la base en cuatro perfiles
de Chrome. Las capturas quedan en
`output/editorial-db/panels-qa/`, fuera de Git.

Pasaron instalación por lockfile, tipos, lint, 261 pruebas, build,
verificación del artefacto y validación de la ficha de NodiaAI.
En gzip de nivel 9, `index` pasó de 76.885 a 76.887 bytes,
`WorkspacePage` de 155.404 a 156.099 y el chunk de controles
compartidos de 28.440 a 28.491. `FormatDialogs` mantuvo 11.662 bytes.
El aviso de tamaño de Vite para `WorkspacePage` sigue vigente.

Se midieron los builds estáticos por loopback en Chrome 159 sin
interfaz, Windows 10 Pro (19045), Ryzen 7 5700X y RTX 3060. El
perfil usó tema claro, EN, DPR 1, plan de energía Equilibrado,
movimiento reducido y caché HTTP inhabilitada. Se usaron los
fixtures del plan con 100 y 500 tablas y 24 documentos adicionales
en Biblioteca. Se alternaron cinco pasadas por build y perfil tras
una de calentamiento.

El cronómetro de apertura parte de Enter y llega a la lista de
Estructura o al primer documento visible en Biblioteca, más dos
cuadros. La rueda parte del evento de entrada y llega a su primer
desplazamiento observable, más dos cuadros. Las celdas muestran
mediana (mínimo–máximo) en ms, base seguida del candidato.

| Tablas y viewport | Abrir Estructura | Rueda en Estructura | Abrir Biblioteca |
| --- | ---: | ---: | ---: |
| 100 · 1440 × 900 | 281,9 (265,5–306,1) → 231,1 (219,7–267,5) | 27,6 (26,5–33,2) → 25,3 (23,7–37,7) | 185,4 (174,1–210,3) → 177,1 (166,5–230,4) |
| 500 · 1440 × 900 | 1.300,4 (1.237,3–1.680,5) → 1.070,6 (1.044,7–1.098,9) | 98,6 (58,4–123,2) → 74,3 (49,6–110,4) | 787,7 (736,0–962,2) → 751,4 (720,4–831,1) |
| 500 · 390 × 675 | 825,4 (703,4–1.108,0) → 822,0 (743,6–1.138,6) | 30,2 (25,6–34,1) → 32,8 (27,0–57,0) | 731,9 (685,6–758,4) → 727,5 (696,5–900,3) |

Con 500 tablas, pasar de 599 a 600 px tardó 2.273,8 ms
(2.246,6–2.477,2) en la base y 2.367,2 ms (2.027,3–2.618,8) en
el candidato. La medida abarca desde el cambio de la media query
hasta que el panel acoplado tiene altura y el cuerpo deja de estar
bloqueado, más dos cuadros. La mediana subió un 4,1 % y los rangos
se solapan. Se conserva el recálculo normal del lienzo al cambiar
el ancho disponible.

El candidato mejora la apertura de Estructura en escritorio. En
móvil, las medianas de apertura son cercanas y el peor tiempo de
la rueda pasó de 34,1 a 57,0 ms. Con 500 tablas, las aperturas
siguen sobre el objetivo de 200 ms del plan. En una prueba de
montaje diferido, la primera apertura móvil pasó de 958,4 a
1.674,5 ms. Se descartó esa variante y se conservó la instancia
preparada en el drawer. Queda pendiente el perfilado del lienzo
denso de DB-UI-04. Las muestras están en `perf.json` (36) y
`resize-perf.json` (12), en el directorio local de QA.

## DB-UI-02.11 · Menú, popover y autocompletado

Comparación local del 23 de diciembre contra `974f5d625`. Se
revisó la paleta abierta de Portafolio (`989c8a7`) a 390 y 1440 px.
Los menús del editor y Biblioteca usan el fondo del preset, el
borde fino y los estados de foco de la referencia. Los atajos
tienen espacio propio. Las acciones destructivas se distinguen
cuando están disponibles.

| Caso | Resultado observado |
| --- | --- |
| Más acciones | Enter abrió el menú. Inicio, Fin y flechas recorrieron las acciones disponibles. El menú conservó nombre y atajo accesible. Escape devolvió el foco. Un clic sobre la posición de un control de fondo sólo cerró el menú. |
| Biblioteca | Primera y última fila se mantuvieron dentro del viewport. Al desplazar 28 px una fila intermedia, el menú siguió al disparador y conservó su ancho dentro de 1 px. A 320 px los cuatro rótulos cupieron en una línea, con margen derecho de 16 px. |
| Buscar | La opción con nombre largo se envolvió sin desbordar. La base tenía 781 px de desbordamiento interno a 390 px. El primer Escape cerró las sugerencias y conservó la consulta. El segundo devolvió el foco a Buscar. Enter sobre una coincidencia enfocó el campo del lienzo. |
| Propiedades | Escape conservó el campo original y devolvió el foco. Reabrir, cambiar el comentario y aplicar confirmó el cambio en Estructura. |

Pasaron 16 recorridos Chrome 159.0.8154.113 a 320, 390 y 1440 px,
en claro y oscuro, ES/EN. Biblioteca pasó también a 390 px en
Firefox 162.0 y WebKit 27.2. Los perfiles y documentos fueron
sintéticos. Las capturas y resultados quedan en
`output/editorial-db/overlays-qa/`, fuera de Git.

En Chrome se alternaron cinco pasadas útiles por build, después de
una de calentamiento. Los contextos usaron caché HTTP inhabilitada,
movimiento reducido y el mismo fixture en tema claro. Se midió
desde Enter hasta que apareció el menú o la lista de Buscar, más
dos cuadros. El filtrado partió de una consulta sin coincidencias.
Retroceso quitó el último carácter y dejó visible un campo de la
última tabla del fixture, más dos cuadros. Se repitió el perfil
de 500 tablas a 1440 px tras coincidir con el inicio de otro
recorrido local. La tabla usa esa repetición aislada.

| Tablas y viewport | Abrir menú | Abrir Buscar | Mostrar coincidencia |
| --- | ---: | ---: | ---: |
| 100 · 1440 × 900 | 131,3 (129,1–146,0) → 137,5 (124,1–164,9) | 140,1 (128,2–147,3) → 136,8 (127,7–153,3) | 15,0 (13,8–15,8) → 13,9 (12,7–16,6) |
| 500 · 1440 × 900 | 601,2 (577,4–703,6) → 614,2 (589,6–672,3) | 639,4 (591,9–718,4) → 615,2 (568,9–688,0) | 28,3 (25,2–29,3) → 25,0 (21,4–32,0) |
| 500 · 390 × 675 | 705,4 (581,5–759,7) → 618,2 (573,0–819,9) | 662,1 (611,0–722,1) → 621,2 (606,9–818,5) | 25,6 (21,0–31,2) → 27,5 (21,1–29,3) |

Mediana (mínimo–máximo) en ms, base seguida del candidato. Los
rangos de las aperturas se solapan. Las medianas con 500 tablas
siguen por encima de 200 ms. Filtrar con Buscar ya abierto tardó
hasta 32,0 ms en el candidato. Muestras en `perf.json` (36) y
`repeat-500-1440.json` (12).

Con gzip de nivel 9, `WorkspacePage` pasó de 156.099 a 156.853
bytes y el chunk de controles de 28.491 a 28.536. `index` mantuvo
76.887 bytes y `FormatDialogs` 11.662. Pasaron build, lint y dos
regresiones de seguimiento de ancla.

## DB-UI-02.12 · Mensajes y progreso

Comparación local del 23 de diciembre contra `b873d323b`.
Portafolio (`989c8a7`) usa un espacio estable para los resultados
y borde discontinuo para una búsqueda sin coincidencias. Biblioteca
aplica ese tratamiento al estado vacío y mantiene el área inicial
durante lectura. Una pista reservada por origen permite indicar
refresco sin desplazar las filas.

| Caso | Resultado observado |
| --- | --- |
| Vacío y búsqueda | Con un origen vacío se mostró su estado inicial incluso con filtro. Con documentos y una consulta sin coincidencias apareció el aviso de búsqueda. |
| Fallos de lectura | Se forzó un fallo en la lista IndexedDB y otro al abrir un documento. El reintento desde la superficie afectada recuperó ambos. Un fallo de carpeta conservó las 24 filas y se recuperó con su propio botón. |
| Refresco en curso | Se retuvo la enumeración de carpeta con 24 archivos. Cabecera, filtro, primera fila y pie conservaron posición. La lista anterior permaneció montada y se deshabilitaron sus acciones durante la lectura. |
| Guardado | Un fallo forzado de escritura mantuvo el diálogo y el borrador. Se presentó un aviso contextual. Reintentar persistió el nombre y conservó las tablas al recargar. El aviso de éxito se comprobó fuera de las acciones del diálogo y del dock. |

Recorridos con Chrome 159.0.8154.113 a 320 × 568 (oscuro, ES) y
1440 × 900 (claro, EN). El perfil móvil usó emulación táctil. Se
inyectó un fallo por operación en perfiles desechables. La carpeta
de prueba usó OPFS y un selector de laboratorio. Las capturas
quedan en `output/editorial-db/messages-qa/`, fuera de Git.

El toast de éxito de Biblioteca quedó por encima del pie, incluso
con sus acciones en dos filas a 320 px. El de Detalles quedó fuera
del pie del diálogo y, al cerrar, fuera del dock. Se midieron los
rectángulos con el toast visible.

El refresco se midió en Chrome con los builds estáticos, 24
archivos de laboratorio en carpeta y un diagrama activo de 100 o
500 tablas. La enumeración se demoró 240 ms por prueba para poder
observar el estado intermedio. Se alternaron cinco medidas por
build y perfil tras un calentamiento. El total termina dos cuadros
después de reactivar el disparador y ocultar el progreso. La
medida tras la espera todavía incluye lectura y renderizado.

| Tablas y viewport | Mostrar progreso (ms) | Completar refresco (ms) | Completar tras la espera (ms) | Salto máximo de primera fila |
| --- | ---: | ---: | ---: | ---: |
| 100 · 1440 × 900 | 17,2 (14,3–22,6) → 18,2 (16,5–21,0) | 312,3 (305,8–344,8) → 317,9 (314,3–329,7) | 45,9 (39,4–74,1) → 46,9 (45,5–57,1) | 14 → 0 px |
| 500 · 320 × 568 | 26,2 (23,6–31,2) → 37,3 (31,0–57,2) | 1.261,6 (1.206,8–1.438,8) → 1.309,8 (1.245,0–1.616,3) | 955,5 (888,6–1.110,8) → 990,4 (922,3–1.270,3) | 14 → 0 px |
| 500 · 1440 × 900 | 29,6 (26,2–30,9) → 39,5 (35,8–47,3) | 1.500,4 (1.485,4–1.515,3) → 1.564,5 (1.501,8–1.674,3) | 1.173,0 (1.157,5–1.194,1) → 1.224,4 (1.162,5–1.346,4) | 14 → 0 px |

Mediana (mínimo–máximo), base seguida del candidato. En ambos
builds se mantuvieron montados los 25 registros, incluidos el
documento local y los 24 de carpeta. Las dos rondas del candidato
mostraron que la pista elimina el salto. En la ronda final con 500
tablas, el indicador apareció unos 10–11 ms más tarde en mediana.
El tiempo total también subió en los perfiles densos. La espera
controlada se excluye de la tercera medición de tiempo. Muestras de
cierre en `refresh-perf-100.json` (12) y `refresh-perf-500.json` (24).

En gzip nivel 9, `index` cambió de 76.887 a 77.023 bytes,
`WorkspacePage` de 156.853 a 157.413, el chunk de controles de
28.536 a 28.625 y `FormatDialogs` de 11.662 a 11.664. Se conserva
el aviso de tamaño de `WorkspacePage`.

## Cierre local de DB-UI-02

Se repitió un recorrido por cada fila 02.1 a 02.10 sobre el
candidato de cierre. Pasaron botones, iconos y tooltips, campos de
texto, selects, ChoiceCards, booleanos, color, diálogos,
confirmaciones y el cruce de 599 a 600 px de Estructura. Se hizo
otro recorrido de menú, Buscar, Biblioteca y propiedades tras
integrar mensajes y progreso. La barra superior de la portada se
comparó píxel a píxel con `974f5d625` en 320 oscuro ES, 390 claro EN,
1440 claro ES y 1440 oscuro EN. Coincidió en los cuatro perfiles.
Los resultados del recorrido quedan en
`output/editorial-db/stage-02-smoke/`, fuera de Git.

Pasaron tipos y build, lint, 264 pruebas, verificación del
artefacto estático y el catálogo de NodiaAI en modo de comprobación.

La etapa 02 queda verificada localmente. El perfilado profundo
del lienzo con 500 tablas sigue en DB-UI-04 y el QA de entrega
en DB-UI-07.

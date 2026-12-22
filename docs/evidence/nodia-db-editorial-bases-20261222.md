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

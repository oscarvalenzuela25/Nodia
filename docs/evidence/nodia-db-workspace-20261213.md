# Inicio, biblioteca y recorrido de Nodia DB

El 13 de diciembre de 2026 se sirvió el build local de
`codex/nodia-domain-db-ux` desde `http://127.0.0.1:5187/`. La rama
parte de `origin/development` en `a1a258c4bcc113143b42a9139d26218bc36fb01e`.
La ronda usó perfiles desechables en Windows, Chrome 158.0.8127.109,
Firefox 162 y WebKit 27.2. El editor se abrió como visitante.
[Plan 120](../mvp/120-nodia-db-migration-plan.md#inicio-biblioteca-y-recorrido-guiado--2026-12-13) ·
[Suite](../QA/nodiaDB.md).

| Caso | Resultado observado |
| --- | --- |
| P01 · Inicio | El fondo cubrió todo el ancho y llegó al límite inferior de la ventana, con borde de lienzo de 0 px. Chrome comprobó 320, 390, 599, 600, 899, 900, 1091 y 1440 px sin desbordamiento horizontal. El control Crear diagrama midió 48 px de alto. |
| P01 · Recorrido | Chrome avanzó y retrocedió, cerró con Escape y comprobó retorno de foco al disparador. Tras reiniciar, accionó el botón Crear diagrama resaltado y guardó un documento. En el editor activó Conectar campos y abrió DBML desde sus controles resaltados. Firefox y WebKit verificaron el paso inicial, el paso de biblioteca y el cierre a 320 y 1091 px. |
| P02 · Mis diagramas | El botón contenido quedó a la derecha del selector de modo en escritorio. El drawer midió 528 × 900 px en escritorio y 390 × 844 px en móvil. A 320 × 568 px su contenido desplazó de forma independiente y el pie mantuvo su posición. Escape devolvió el foco a la cabecera. |
| P02 · Búsqueda y filas | Chrome buscó por motor, conservó la búsqueda al redimensionar y plegó la sección del navegador. Abrió un archivo local, renombró un documento de IndexedDB, creó una copia con otro ID y la eliminó tras confirmar. El original siguió en la biblioteca. |
| P03 · Fuente local | Se conectó una carpeta del sistema privado del origen mediante un selector de laboratorio. Dos archivos de los fixtures mostraron su nombre de archivo y dos tablas cada uno. El documento nuevo de IndexedDB mostró cero tablas. El selector de carpetas del sistema operativo y la revocación de permisos quedan fuera de esta ronda. |
| P11 · Tema e idioma | Chrome abrió la interfaz oscura en escritorio y clara en móvil. El selector de idioma cambió de español a inglés y se pudo abrir y buscar en la biblioteca traducida. Firefox y WebKit verificaron la altura completa del drawer en modo claro. |
| DB-05 · Preparación sin red | Chrome comprobó que el worker controlaba la pestaña y el caché contenía los 15 scripts del manifiesto con huella. Desde una pestaña nueva, cortó la red antes de abrir el recorrido y la importación por primera vez. Ambos abrieron. El mensaje permanente de disponibilidad dejó de mostrarse. |

Pasaron lint, TypeScript, build, las 194 pruebas de Nodia DB y la
verificación de manifiesto y licencias de `test:build`. Las capturas
locales del candidato quedaron en `output/playwright/db-ux/`. Los
diagramas de la biblioteca son datos sintéticos. El build de esta rama
queda pendiente de publicación.

La verificación del portal confirmó que sigue pendiente la activación
del origen nuevo en el API. [Diagnóstico y procedimiento](../../ops/production/README.md#origen-del-login-del-portal).

## Integración con el editor de diagramas

La rama `codex/nodia-db-navigation` ya incluía `origin/development`
en `54b1bbf06`. Se incorporó el cambio `f5ed02c94` sobre la revisión
del lienzo `869d72a26`. En Chromium local se verificaron la portada,
la apertura de Mis diagramas y su recorrido guiado. Desde la biblioteca
se reabrió la copia de referencia con 10 tablas y 8 relaciones. El
recorrido del editor destacó y abrió DBML en el panel Estructura.
Pasaron las 212 pruebas, lint, tipado, build y la verificación del
artefacto estático.

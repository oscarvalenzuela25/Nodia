# Plan 125 · NodiaAI

25 de diciembre de 2026. Rama `codex/plan-125-client-editorial` sobre
`4465f1bf3`. [Plan 125 §5.4](../mvp/125-nodia-client-editorial-ui.md#54-nodiaai) ·
[QA de NodiaAI](../QA/nodiaAI.md#casos) ·
[Registro de regresiones](../../ERRORES.md#client-ui-25--nodiaai-perdía-el-foco-y-confundía-estados-de-lectura).

## Referencias y aplicación

- Portafolio `989c8a7`, Casos de estudio. Se tomaron la tipografía
  condensada, los filetes y la jerarquía de una columna de lectura.
  En NodiaAI se aplicaron al historial, la bienvenida, las capas y el
  marco de los resultados. La marca del producto conserva su tipografía
  y la cabecera mantiene «Nuevo chat» y el acceso al historial móvil.
  Las referencias están en `output/playwright/plan125/portfolio-*.png`.
- Codex desktop mantiene el hilo activo entre la navegación y el
  compositor, con la selección visible junto al área de entrada. La
  comparación local previa con Codex CLI `0.173.0` acredita la selección
  explícita de modelo y esfuerzo y la reapertura de un hilo por `resume`.
  NodiaAI conserva conexión, modo, modelo e intensidad como campos
  separados, aplicación manual de la selección y consulta del mismo
  turno o recibo al recuperar. Los recibos y la revisión humana siguen
  en el mensaje que les dio origen.
  [Selector](nodia-client-editorial-ai-providers-20261225.md) ·
  [Reapertura](nodia-client-editorial-market-product-ocr-20261225.md#referencia-codex).
- El tema se activa dentro del chat y la vista previa visitante. En
  móvil, la entrada a Login se presenta antes del fondo inerte. El
  selector usa dos campos por fila a 288 y 358 px de popover y cuatro
  a 576 px. Los avisos y las capas recuperan un foco que sigue disponible.
  El historial de solo lectura carece de compositor y las salidas largas
  conservan desplazamiento local con teclado.

## Hallazgos corregidos

- En la línea base, el detalle fallido mostraba un chat listo y al
  completar el reintento o agotar los mensajes anteriores el foco se
  perdía. La bienvenida espera un detalle válido, y el foco vuelve al
  control existente o a la región de mensajes según el caso. El ancla
  de la última página cambió 0,06 px en móvil y 0,56 px en escritorio.
- Se conserva el cursor durante la búsqueda y se inhabilitan acciones
  sobre resultados pendientes de otra consulta. Archivar abre con foco
  en Cancelar y cierra con Escape. Al recuperar un HTTP 409 de renombrado
  se ve el título actual junto al borrador antes del siguiente guardado.
  A 320 px, el aviso de éxito visible deja pasar el toque al historial.
- El selector devuelve el foco si Cancelar revalida la selección. El
  editor de Preferencias devuelve el foco al cerrar y conserva el valor
  tras un error. El título del carril ocupa una línea a 1440 px en ES y EN.
  La tabla de escritorio llena el bloque y la de móvil conserva su
  ancho legible con desplazamiento propio.
- El informe conserva el grupo desplegado al plegar y reabrir el
  resultado. El canal seguro distingue una lectura pendiente, muestra
  el vencimiento en el idioma activo y conserva la entrada ante HTTP
  422. Las actualizaciones del detalle filtran los eventos de la caché
  por consulta. Abrir actividad o ejecución ya no actualiza ChatPage
  durante el render de un hijo.
- La medición de arranque encontró dos avisos transitorios que movían
  el transcript y el compositor al consultar la selección guardada. El
  progreso de elegibilidad usa el borde del área de lectura. El aviso
  de selección ausente espera a que termine la primera consulta de
  catálogo. La selección todavía requiere validación exacta para enviar.

| Guía local | Aplicación |
| --- | --- |
| `size-aware-styling` · “Use the `@container` rule to apply styles when the container reaches a certain size.” | El popover reorganiza sus campos según ancho disponible y conserva la misma selección. |
| `responsive-table` · “Add a `tabindex="0"` attribute to the container” | El scroll de las tablas e informes se puede enfocar y usar con flechas. |
| `dialog` · “DO put `autofocus` on the safe action” | Archivar enfoca Cancelar y Escape vuelve al disparador. Se conserva el diálogo MUI. |

## Entorno de QA

Edge en Windows, perfiles aislados, tamaños móviles y táctiles emulados.
La ruta privada usó una cuenta sintética `super_admin`, el router real y
respuestas HTTP locales. Las pruebas de detalle de medios, confirmación y
capas usaron además el laboratorio Vite con adaptador de prueba. Los
casos de proveedor de la suite son referencia de presentación y contrato,
con cero despachos durante los recorridos de este corte. La captura de
voz usó reconocimiento y pista sintéticos. Producción, la matriz viva de
proveedores y un micrófono físico quedan como alcances separados.

| Artefacto | Versión PWA | SHA-256 de `index.html` |
| --- | --- | --- |
| Base de Arriendos | `4a85538b9a22c70dd7735b0a` | `a6336fd658c79295b7c113e1d858640f866cf50ca054d8fcb61c3f8c045d5596` |
| Primera revisión con demo | `b8449b40cd85820a23155060` | `792e165af0b26f6b6956e22e52f11bfd49851a45c4b0c354ba53d54eb2ccc552` |
| Candidato final con demo | `c25b496e9317845493276a79` | `8e994c76c93b00a3e06a876603d0c3abaef0da0b1415965c0e23c81d5c653a2f` |
| Candidato final sin demo | `334fc0abe06db94b18ca33b8` | `e12143f9033af01fe389b0c3cc5d018c3aea6c2ad4edc78efdea3546ed3fd5b6` |

El candidato exacto pasó AI-DEMO-01 en 390 y 1440 px en ES y EN y ambos
modos. El acceso móvil quedó antes del fondo inerte, también a 320 px.
Los diez anchos entre 320 y 1440 px mantuvieron el ancho del documento.
A 720×450, el contraste forzado conservó el indicador de foco al cerrar
el historial con Escape. El compositor y el texto quedaron visibles con
ampliación CSS al 120 % y 200 % y con altura móvil reducida en 220 px.
La muestra de texto, editor e icono de envío superó 4,5:1 en ambos modos.
Se comprobaron nombres y estados en el árbol accesible del navegador.
Los estilos de
los controles de la barra superior y de la acción y portal de Ecommerce
coincidieron con la base. Cambiar idioma, preset o modo conservó el
borrador. Revertir y volver a cargar el candidato conservó el mismo chat,
enlace, selección de tema y borrador en el origen de prueba. Con demo
desactivada el visitante llega a Login sin consultas de NodiaAI.
`reads-final.log`, `accessible-final.log`, `scope-final.log` y
`ecommerce-final.log`.

| Caso | Resultado de QA en desarrollo |
| --- | --- |
| AI-DEMO-01 | 390 y 1440, con ES oscuro y EN claro y las combinaciones inversas. El alias llega a `/nodia-ai`. El fondo es inerte. Login conserva `/nodia-ai` como retorno y el visitante realiza cero llamadas privadas. |
| AI-12 | Borrador, tupla aplicada y foco conservados al cancelar la selección. En cuatro perfiles de historial, 35 GET y cinco PATCH sintéticos por perfil. El primero devuelve 409, el segundo renombra sólo al confirmar, el tercero fija, el cuarto archiva y el quinto restaura. Los filtros devuelven fijadas, archivadas y conversaciones autorizadas. La compartida muestra solo lectura. |
| AI-EDITORIAL-01 · Lectura | Carga inicial, vínculo inválido, primera lectura fallida y reintento con el teclado. Carga anterior con ancla y foco conservados, cambio de ancho, tabla y código con scroll local. |
| AI-EDITORIAL-01 · Preferencias, adjuntos y voz | HTTP 503 al leer Preferencias y recuperación. Error al preparar, valor y borrador preservados. Permiso de micrófono denegado y concedido de forma controlada. Rechazo de archivo inválido, error de PUT y retiro de adjunto con borrador intacto. |
| AI-02–07/16 · Presentación de lecturas y propuestas | Resultado guardado consultado desde el chat. Informe exacto y grupos preservados. Se comprueba el recibo parcial por paso y el canal seguro con retorno de foco. Las pruebas de venta histórica conservan solo lectura. |
| AI-08/09/10/13 · Presentación | Se cubren adjuntos, Markdown y contexto largo visible. Las capacidades de imagen, extracción y compactación generativa se acreditan en sus casos de proveedor por separado. |
| AI-11 · Recuperación | El estado incierto bloquea envío. Tres lecturas de detalle consultan el mismo ID al abrir, refrescar y observar el cierre sintético. Detener emite un POST controlado y conserva el estado pendiente. |
| AI-14 · Informe y artefacto | El informe se abre por intención y recarga la misma consulta tras un fallo. El artefacto usa dos GET ante un fallo y reintento, entrega `products.csv` y se elimina la descarga temporal. |
| AI-15 · Revisión y recibo | La confirmación sintética usa la revisión exacta y su respuesta se pierde. Recuperar consulta el recibo tras un único POST de confirmación. |

Capturas de desarrollo y guiones en `output/playwright/plan125-ai-*` y
`.tmp/plan125-ai-*`. Las sesiones, sus datos y las descargas de prueba son
desechables. No se crean registros comerciales ni credenciales reales.

`history-reads-final.log`, `history-actions-final.log` y
`history-rail-final.log` repiten historial y lectura en el artefacto final.
`session-final.log` registra cuatro recorridos
con sesión, borrador, cambio de ancho, lectura compartida, consulta del
turno incierto y recibo asociado. En cada perfil la consulta del recibo
usó 11 lecturas en total y cero despachos. Al resolver el mismo turno
se recuperó el compositor.

`tools-final.log` registra 12 casos en el artefacto exacto. El informe
realiza tres GET en fallo, reintento y reapertura y conserva el grupo.
La descarga realiza dos GET y coincide con el MIME y nombre esperados.
Un cuerpo HTTP interrumpido después de enviar las cabeceras deja la
confirmación incierta. Consultar devuelve el recibo del mismo intento y
el registro mantiene un único POST `/confirm`. Los casos de canal seguro
ejercitan carga, 422, retención del valor, cierre con Escape y campo
limpio al reabrir. Las únicas escrituras se dirigieron a la fixture
aislada bajo los controles explícitos de las pruebas.

## Rendimiento local

Tres pasadas alternadas por perfil en Edge, sin extensiones ni Service
Worker, con caché fría y posteriormente cálida. Los bytes son del
frontend y sus fuentes. Las consultas HTTP del laboratorio se miden por
separado. Cada perfil registró cero recursos de terceros.

| Perfil | FCP frío, ms base a final | LCP frío, ms base a final | TBT, ms base a final | CLS base a final | Bytes fríos base a final | Solicitudes base a final | Fuentes base a final |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Visitante 390 px | 388 a 412 | 524 a 536 | 0 a 0 | 0 a 0 | 2.252.164 a 2.322.598 | 17 a 19 | 3 a 5 |
| Visitante 1440 px | 376 a 364 | 564 a 568 | 0 a 0 | 0 a 0 | 2.258.524 a 2.314.458 | 18 a 19 | 4 a 5 |
| Sesión 390 px | 244 a 280 | 808 a 868 | 1 a 13 | 0,149 a 0,004 | 2.924.443 a 2.963.317 | 52 a 52 | 4 a 4 |
| Sesión 1440 px | 224 a 256 | 800 a 868 | 3 a 0 | 0,064 a 0,015 | 2.924.443 a 3.001.205 | 52 a 54 | 4 a 6 |

Se transfirieron 7.043 bytes en el arranque cálido de cada perfil. El
LCP cálido del chat fue 476 ms en móvil y 464 ms en escritorio. El peso
adicional corresponde principalmente a los archivos de tipografía
editorial. Pulsar Enter sobre el control del historial tomó 48 ms en
móvil y 16,8 ms en escritorio, frente a 40,5 y 17,1 ms en la base.
En el candidato, espera/proceso/presentación fueron 0,7/41,3/6 ms
y 0,3/11,8/4,5 ms respectivamente. Los tiempos son de laboratorio
local. La puntuación Lighthouse y el INP de campo quedan fuera de esta
medición. `perf-final.log`, `perf-exact.log`, `cls.log` y `cls-final.log`.

## Pruebas técnicas

- Node de CI `24.22.2`. Instalación limpia con `npm ci --install-links`,
  comprobación de tipos, ESLint y builds Vite con demo activada y
  desactivada aprobados. Los tres artefactos de referencia tienen 577
  archivos en `assets`. Vite conserva su aviso de chunks superiores a
  500 kB. La instalación mantuvo el paquete compartido de preferencias.
- Suite completa de Client aprobada. 4.241 pruebas en 554 archivos. El
  control de carga de elegibilidad prueba el progreso inicial y conserva
  su acción durante una reconsulta de rechazo. Las regresiones cubren
  también el primer error y retorno de foco, conflicto HTTP 409, acceso
  compartido, borradores, tabla, cancelación y confirmación exacta.
- Contexto NodiaAI compilado en modo `check`, 48 documentos y 50
  fragmentos. El siguiente bloque del Plan 125 es
  [Nodia Teacher §5.5](../mvp/125-nodia-client-editorial-ui.md#55-nodia-teacher).

## Ajuste de historial y compositor · 2026-12-27

Vitest y Chromium sobre el árbol local `codex/docs-tickets-piloto`,
base `0d06c929a`. Sesión sintética por `/nodia-ai`, tema Nodia y español.
El compositor permanece al pie con chat vacío y después de cargar mensajes
anteriores. Se comprobó el desplazamiento hasta ambos extremos sin mover
el formulario ni ensanchar el documento.

| Ventana | Tema | Compositor | Recorrido vertical del historial |
| --- | --- | --- | --- |
| 320 × 568 | Oscuro | Borde en y=412,44 px, 9,31 px antes del bloqueo de la barra móvil | 4.605 px |
| 390 × 844 | Claro | Borde en y=664 px, 33,75 px antes del bloqueo de la barra móvil | 3.648 px |
| 1440 × 900 | Claro | 16 px del borde inferior de la ventana | 2.378 px |
| 1573 × 909 | Oscuro | 16 px del borde inferior de la ventana | 2.369 px |

En escritorio, el carril mide 280 px y «Conversaciones» ocupa una línea
en ambos tamaños. En móvil, el área de mensajes ajusta su mínimo a la
altura disponible. Los cuatro recorridos registraron cero despachos a
proveedores. La prueba de navegador usó tamaños y toque emulados.

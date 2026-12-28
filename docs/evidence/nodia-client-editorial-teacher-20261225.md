# Plan 125 · Nodia Teacher

25 de diciembre de 2026. Rama `codex/plan-125-client-editorial` sobre
`4465f1bf3`. [Plan 125 §5.5](../mvp/125-nodia-client-editorial-ui.md#55-nodia-teacher) ·
[QA](../QA/nodiaTeacher.md#casos) ·
[Regresiones](../../ERRORES.md#client-ui-26--teacher-perdía-el-foco-durante-búsquedas-y-cambios-de-capa).

## Referencias y alcance

- Portafolio `989c8a7`, Casos de estudio. La jerarquía usa titulares
  condensados, filetes entre bloques y una columna de lectura. Teacher
  aplica el patrón a planes, edición por pasos, curso, calendario y
  biblioteca. Los estados de práctica, generación y conflicto siguen
  visibles con texto. Referencias en `output/playwright/plan125/portfolio-*.png`.
- Codex desktop y CLI `0.173.0`, selección explícita y reanudación con
  `codex resume`. Teacher conserva la selección junto al objetivo y la
  revisión correspondiente. Retomar lleva al curso, unidad o intento
  registrado. Las aprobaciones y consultas de recuperación mantienen las
  acciones explícitas y los recibos asociados.
  [Comparación de selección](nodia-client-editorial-ai-providers-20261225.md) ·
  [Reapertura](nodia-client-editorial-market-product-ocr-20261225.md#referencia-codex).
- El tema se aplica dentro del producto y sus capas. El visitante accede
  al calendario y tarjetas manuales y conserva el destino al entrar a
  Login. La copia descargada aplica el preset y modo elegidos aunque
  difieran del sistema. El navegador conserva el tema del sistema
  cuando la preferencia local no se puede leer.

## Correcciones

- Retener una búsqueda quitaba el foco al campo en móvil y escritorio.
  El catálogo mantiene la edición y protege las acciones dependientes
  de la consulta. Las pestañas de la demo identifican sus paneles con los
  mismos atributos de la vista con sesión.
- El diálogo de salida del asistente y el de baja de tarjetas colocan el
  foco en una acción segura y permiten Escape. La preparación distingue
  el estado plegado y conserva texto y borrador. Los controles de revisión
  del curso mantienen objetivo, revisión y unidad junto a la acción.
- La agenda estrecha presenta las jornadas en filas. La cuadrícula
  se puede elegir y desplazar dentro de su área. La edición abre con foco
  en Cerrar y vuelve a la jornada. Una revisión anterior conserva el
  borrador hasta que se consulta el estado vigente.
- La importación grande de tarjetas mantiene las acciones visibles. El
  aviso pasivo de éxito permite tocar el pie y el reintento de una
  calificación recupera el foco sin cambiar la tarjeta ni la marca.
- La biblioteca del lector y los bloques de la lección usan filetes y
  tipografía editorial. Se comprueba el contraste de texto, acento y
  acción primaria en los presets del paquete. El conflicto mantiene los
  títulos de ambos puntos y la resolución permite volver al encabezado.
- La primera revisión del lector importaba el catálogo de presets y
  elevaba de 2 a 110 las precargas del shell. Client guarda los colores
  del preset activo para el lector, que los valida al abrir la copia.
  Así se conserva el mismo tema en una entrada independiente y se
  elimina la dependencia del lector respecto del catálogo completo.
  El candidato intermedio volvió a dos precargas.

## QA local

Edge en Windows con toque y tamaños móviles emulados. Demo sin sesión,
con IndexedDB real. Sesión sintética `super_admin` a través del router
normal y transporte HTTP de prueba aislado. La lectura usa el service
worker y el almacenamiento reales del navegador. Las escrituras con
sesión corresponden a fixtures de contrato. Los casos IA se revisaron
sobre estados y resultados preparados.

| Artefacto | Versión PWA | SHA-256 de `index.html` |
| --- | --- | --- |
| Base NodiaAI | `c25b496e9317845493276a79` | `8e994c76c93b00a3e06a876603d0c3abaef0da0b1415965c0e23c81d5c653a2f` |
| Primera revisión con demo | `5c500f6fa86a32521a41aa35` | `03bfe24533785a9e102437e47f5e90c6e694d94addda74d2133b09e42ed14247` |
| Teacher final con demo | `7de4b44b00eed99f22cc41f7` | `c130178305a3ee1a2d6224b40fda4df4b0e40b20a8e76d779d65bd75406d24fd` |
| Teacher final sin demo | `e3d464be6c99a3a87b99b5a3` | `fe960c83085f5eb3f709ea43d121b57498b65d4a7417455c75254509baf6dd05` |

El artefacto exacto conserva el ancho del documento en diez tamaños entre
320 y 1440 px. La navegación por teclado conserva el estado activo en
contraste forzado a 720×450. La ampliación CSS al 200 % mantiene el ancho
del documento. Los controles de la barra superior y el portal de Ecommerce
coinciden con la base. Cambiar preset, idioma o modo mantiene la ruta, y la
reversión en el mismo origen conserva preferencias y enlace. La entrada
directa de nuevo estudio retorna a `/nodia-teacher/new` tras Login. Con la
demo desactivada, el visitante llega a Login directamente.
`scope-r3.log` y `ecommerce-r3.log`.

| Caso | Resultado comprobado en el laboratorio |
| --- | --- |
| TEA-DEMO-01 | La entrada local y las rutas de generación conservan el bloqueo y el retorno de Login. Calendario y Tarjetas funcionan con teclado y toque. Cero API privada. |
| TEA-DEMO-02 y TEA-12 | Calendario numerado y por fechas, JSON inválido y previo a escritura, intervalo bisiesto, categoría, duplicado independiente, alta, baja lógica, recarga y avance derivado. Una revisión anterior conserva el texto y permite recuperar el estado. Cinco escrituras HTTP controladas por perfil con sesión y cero llamadas privadas en demo. |
| TEA-DEMO-03 y TEA-13 | Set, mazo, General y tarjeta con Blob WebP local. Selección y expansión independientes. Cambio de pertenencia, paginado, repaso, retry HTTP 503 y baja agrupada. Escape conserva el Set. Demo muestra tres tarjetas, dos mazos y una calificación tras recargar. |
| TEA-01, 02 y 06 | Acceso desde el catálogo y por enlace. Retomar conserva UUID, unidad y material. El alta mantiene el borrador ante 503, guarda una vez y recarga el título. La práctica restaura la respuesta con un PATCH. Diagnóstico revisado y sin banco. |
| TEA-08 y casos IA preparados | Historial aprobado de 36/40 y pruebas de umbral, incluido 89,6 sin aprobar. La propuesta histórica y el borrador sobreviven al plegado. Un trabajo incierto consulta tres veces el mismo ID y utiliza cero POST. La propuesta histórica de tarjetas conserva el texto al fallar imagen y se aplica sólo por acción explícita. |
| TEA-11 · Lector y punto de lectura | Descarga desde la lección, recarga del mismo enlace sin red, marca local y comparación de cursores al reconectar. Elegir el punto local devuelve un 409 en la revisión previa y un 200 al confirmar la vigente. Conservar el punto de Teacher mantiene sólo el 409 original. El lector enfoca el bloque elegido. Cero entradas privadas en la caché del worker. |
| TEA-17 | Importación de 30 mazos de 20 tarjetas. Selección del último mazo y exclusión/restauración de sus 20. La revisión realiza cero escrituras. El reintento controlado conserva cuerpo, tipo y clave de idempotencia. |

Guiones y registros en `.tmp/plan125-teacher*` y capturas en
`output/playwright/plan125-teacher*`. Datos, cuentas y descargas de prueba
son desechables. La adopción es local a Client.

- `study-r3.log`, `focus-r3.log`, `fold-r3.log` en
  `.tmp/plan125-teacher-study`. Catorce recorridos HTTP, dos de foco al
  cerrar y dos de plegado y restauración del borrador. Edge 320 ES oscuro
  y 1440 EN claro. `explore-exact.log` registra el ancho de alta, revisión,
  lección, práctica y final en la primera revisión.
- `demo-final-7de.log`, `auth-final-7de.log` y `layout-final-7de.log` en
  `.tmp/plan125-teacher-calendar`. Cuatro perfiles por modo. A 320 px, el
  día en lista mide 254×79,42 px. La cuadrícula usa destinos de 44×44 px en
  una región con scroll local. En escritorio, 106,84×44 px.
- `demo-r3.log`, `auth-r3.log` y `proposal-r3.log` en
  `.tmp/plan125-teacher-cards`. La demo usa cuatro perfiles entre 320 y
  1440 px. Sin sesión, se guardó un Blob WebP de 544 bytes. La vista previa
  de 600 tarjetas muestra seis filas y usa 151 nodos. Al volver al editor,
  el aviso pasivo mantiene el área de revisión disponible para el puntero.
- `offline-r3.log`. El servicio activo guarda 11 entradas públicas,
  incluida la página. Ambos perfiles reabren la copia y esconden material
  al salir de la sesión aunque el lector se recargue sin conexión. El
  manifiesto offline de ambos builds incluye 10 assets y 174.003 bytes
  con el HTML, dentro de los límites de 32 assets y 512 KiB.

| Guía local | Aplicación |
| --- | --- |
| `size-aware-styling` · “Use the `@container` rule to apply styles when the container reaches a certain size.” | Planes, revisión y calendario ajustan su retícula al espacio disponible. |
| `dialog` · “DO put `autofocus` on the safe action” | Las confirmaciones enfocan la acción segura, y Escape devuelve el foco al disparador. |
| `responsive-table` · “Add a `tabindex="0"` attribute to the container” | La cuadrícula de jornadas conserva desplazamiento local con teclado. |
| `dark-mode` · “Apply the `color-scheme` property to the `html` element or the `:root` pseudo-class.” | El lector aplica el modo guardado al elemento raíz, también al abrir el HTML desde el worker. |

## Rendimiento local

Medianas de tres pasadas alternadas en Edge, con caché fría y cálida,
sin extensiones ni service worker para la comparación del arranque.
Las solicitudes y bytes del frontend excluyen la API de prueba. Cada
perfil registró cero recursos externos y CLS 0. El HTML final volvió a
dos precargas y el recuento de `assets` a 577, como en la línea base.

| Perfil | FCP frío, ms base a final | LCP frío, ms base a final | TBT, ms base a final | Bytes fríos base a final | Solicitudes base a final | Fuentes base a final |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Visitante 390 px | 368 a 364 | 500 a 508 | 0 a 0 | 2.253.302 a 2.324.801 | 17 a 19 | 3 a 5 |
| Visitante 1440 px | 356 a 336 | 508 a 512 | 0 a 0 | 2.245.162 a 2.316.661 | 17 a 19 | 3 a 5 |
| Sesión 390 px | 216 a 208 | 792 a 788 | 8 a 18 | 3.173.023 a 3.234.684 | 74 a 75 | 4 a 5 |
| Sesión 1440 px | 208 a 212 | 796 a 712 | 0 a 0 | 3.173.023 a 3.249.288 | 74 a 76 | 4 a 6 |

La carga cálida del candidato transfirió 7.053 bytes. El LCP cálido fue
384/392 ms en demo y 528/428 ms con sesión en 390/1440 px.
Al seleccionar Calendario con sesión, el cambio de la pestaña tomó
23,9/23,3 ms, con espera de entrada 1,1/1 ms, proceso 21,3/21 ms y
presentación 1,3/1,5 ms. El encabezado de Calendario fue visible a
45,8/44,5 ms. El aumento de bytes en frío corresponde principalmente
a las tipografías editoriales. La puntuación Lighthouse y el INP de
campo quedan fuera de esta medición.
`perf-first-final.log` y `perf-r3.log`.

## Pruebas técnicas

- Node de CI `24.22.2`, instalación limpia `npm ci --install-links`, tipos,
  ESLint y builds con demo activada y desactivada aprobados. Vite informó
  el aviso de chunks superiores a 500 kB.
- La primera suite completa de Client registró 4.245 de 4.246 pruebas aprobadas.
  El único fallo fue `ProductDetailEditor.test.tsx` en Negocios. Bajo
  carga, esperaba foco en «Comparar con la versión actual» y lo encontró en
  «Cancelar» al resolver el guardado incierto. La repetición aislada aprobó
  ambas pruebas del archivo. `client-tests.log` y `product-editor-repeat.log`.
- Tras la instalación limpia, la batería de Teacher, guardas de demo,
  PWA y editor de producto verificó 485 pruebas en 86 archivos.
  `teacher-focused-final.log`. Las pruebas de apariencia comprueban todos
  los presets en ambos modos y la degradación del lector con preferencias
  inválidas. El contexto se compiló en modo `check`, con 48 documentos y
  50 fragmentos. `context-check.log`.
- La suite completa del build definitivo registró 4.245 de 4.246 pruebas
  aprobadas en 555 de 556 archivos. El fallo fue la prueba de paginación
  por teclado de `SalesRecords.test.tsx`, que espera el foco en el botón
  Anterior al llegar a la última página. También se reprodujo al repetir
  las dos suites de Negocios. `client-tests-r3.log` y
  `business-repeat-r3.log`. La batería de Teacher y sus recorridos de
  teclado en el navegador pasaron.

## Ajuste de edición de categorías · 2026-12-27

Chromium sobre `codex/docs-tickets-piloto`, base `0d06c929a`, con datos
de demo aislados. En `/nodia-teacher`, el recorrido de Calendario de estudio
creó una categoría sintética, abrió su edición con Enter y canceló. El
foco volvió al botón de la categoría en ambos tamaños.

| Ventana | Tema | Área del botón | Icono | Desfase vertical respecto de la fila |
| --- | --- | --- | --- | --- |
| 390 × 844 táctil | Oscuro | 44 × 44 px | 16 px | 0 px |
| 1573 × 909 con puntero | Claro | 32 × 32 px | 16 px | 0 px |

`CalendarCategoryDrawer.test.tsx` conserva las comprobaciones de edición,
retorno de foco y cambio de actividad.

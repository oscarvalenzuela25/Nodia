# Plan 125 · Nodia CV

Rama `codex/plan-125-client-editorial` sobre `4465f1bf3`.
[Plan 125 §5.6](../mvp/125-nodia-client-editorial-ui.md#56-nodia-cv) ·
[Suite CV](../QA/nodiaCV.md#casos) ·
[Registro de regresiones](../../ERRORES.md#client-ui-27--nodia-cv-perdía-el-foco-y-el-contexto-de-revisión).

## Alcance y referencias

- Portafolio `989c8a7`, Casos de estudio. El espacio de trabajo usa
  un eje común, títulos de sección condensados, líneas finas y una
  retícula que se apila al reducir el ancho. Nodia CV conserva su marca.
  Los controles editoriales se aplican dentro de `/nodia-cv`, tanto en
  demo como con sesión, y llegan a las capas abiertas desde el producto.
- Codex desktop y CLI `0.173.0`. La selección visible precede al
  intento y `codex resume` permite volver a una sesión identificada.
  En CV se distingue el modelo aplicado de la elegibilidad. La
  recuperación muestra la revisión o el recibo de la misma intención.
  La propuesta de edición presenta original y candidato y exige una
  decisión explícita para aplicar el cambio.
  [Comparación de selección](nodia-client-editorial-ai-providers-20261225.md).
- En `/cv/:token`, el lector conserva sus propias preferencias. La
  tipografía y el layout de los documentos se resuelven por plantilla.
  El tema editorial de Client se aplica al espacio de trabajo, con
  independencia de la plantilla PDF Editorial.

## Hallazgos

- Se devolvió el foco al disparador del perfil después de editar, copiar
  o cancelar, esperando a que el listado complete la reconsulta. La
  confirmación de baja enfoca Cancelar y admite Escape. Una baja exitosa
  enfoca el encabezado. El rechazo conserva la confirmación.
- La cabecera de MUI ganaba prioridad sobre la paleta del catálogo.
  Las tablas de perfiles y versiones usan texto y fondo del panel con
  un divisor fino. Las tarjetas conservan las acciones de su fila.
- La revisión de una oferta comparte ancho con preparación y análisis.
  Original y candidato se apilan con poco espacio y forman columnas
  cuando el diálogo dispone de ancho. Al aplicar, el foco pasa a la
  revisión actualizada. Conservar original devuelve el foco a la acción.
- LinkedIn recupera la posición de edición al alternar la vista previa.
  La composición del lector público se adapta cuando aumenta el tamaño
  del texto. Idioma y descarga siguen siendo destinos de foco durante la
  espera. Los dos controles bloquean una segunda activación.
- Volver del editor de un CV guardado recupera la página y el disparador
  de esa versión. El detalle estrecho mantiene las acciones y el
  paginador en el área del visor. Guardar y salir aplica la navegación
  una vez, después de resolver la escritura.

## QA local

Chromium de Playwright sobre Windows, con anchos móviles y toque
emulados. La demo usa
IndexedDB del navegador. La sesión `super_admin` usa el router habitual
y respuestas sintéticas de contrato. El lector y los archivos públicos
se sirven en un origen aislado. Los casos IA usan estados, análisis y
respuestas preparados y registran cero despachos a proveedores.
Las pruebas de autoridad de Server y las inferencias reales conservan
las evidencias vinculadas en la suite.

| Artefacto | Versión PWA | SHA-256 de `index.html` |
| --- | --- | --- |
| Base Teacher con demo | `7de4b44b00eed99f22cc41f7` | `c130178305a3ee1a2d6224b40fda4df4b0e40b20a8e76d779d65bd75406d24fd` |
| Primera verificación integrada de CV | `e46538c1eb82f1ba33617d5d` | `d3454c7d089072e10e8f0e87c00c0270545fb76ebc9d9c4bc6c957d0ba6ee00c` |
| CV final con demo | `27fb35833610c13d977d090b` | `0ab168b65d7056ebe522a76a066184906899df7c2843cb066957fe956dd53683` |
| CV final sin demo | `4a531778ad3a5b9304d8d440` | `c4f3dfc0a4605c9e154abd15482af32a0079551a16d598f9a2621a448b9caae2` |

| Caso | Resultado comprobado en el laboratorio |
| --- | --- |
| CV-DEMO-01, CV-01, CV-02 | Perfiles se abren desde Inicio y por ruta directa. Alta, edición, copia independiente y baja identifican su fila. Un 409 retiene ambos borradores. La recarga explícita habilita una nueva revisión; guardar devuelve el foco a Editar. Escape cancela la baja. Un 503 conserva el diálogo y un 200 posterior enfoca el encabezado. El 403 simulado bloquea el listado de la cuenta. |
| CV-DEMO-04 | Un perfil de demo se conserva al recargar y en otra pestaña del mismo contexto. Queda ausente en otro contexto y al abrir con sesión. Reaparece al cerrar sesión y se elimina al restablecer la demo. Cero lecturas o escrituras privadas de la demo. |
| CV-17, CV-23 y CV-23.1 | Campo integrado con Chile primero. Francia por búsqueda de prefijo y teclado. El número se conserva al cambiar de país. La combinación inválida enfoca el campo y el cambio a Chile permite corregirla. La variante inglesa y WhatsApp se conservan al cancelar el retiro del idioma. |
| CV-DEMO-03, CV-03, CV-04, CV-11, CV-18 y CV-18.1 | Aviso y acceso a Login desde oferta en demo, por toque y teclado. La selección sintética `42 / agentic / fixture-model-first / medium` llega a su primer envío interceptado. La variante incompatible muestra su causa. Una pérdida de respuesta y el 404 transitorio consultan la misma clave. El recorrido bilingüe registra un POST por idioma, con claves distintas, y muestra el estado de guardado mientras espera la variante inglesa. |
| CV-05, CV-06 y CV-21 | Evidencia de requisito y marca de tecnología para estudio. Revisiones 1, 2 y 3 cotejadas en el fixture. La propuesta preparada permite conservar o aplicar, con foco en el documento actualizado al aplicar. El editor y la vista previa conservan el último párrafo de un texto sintético de 7.554 caracteres al reducir el alto a 460 px. |
| CV-DEMO-02, CV-DEMO-05, CV-07, CV-12, CV-15 y CV-16 | Preparación general local, verificación, guardado, nombre y reapertura desde la biblioteca. PDF revisado, guardado, original y abierto tras recarga coinciden por huella. Profesional, Clásica, Compacta, Editorial y Contemporánea producen hashes diferentes para el mismo documento. |
| CV-13 y CV-14 | Regresión automatizada de los 150 logros de 25 experiencias en el PDF general. El editor valida el teléfono de la referencia y el compositor incluye sólo las referencias con permiso explícito en el perfil. Los casos de navegador usan el documento local extenso y comprueban lectura y descarga desde la misma versión. |
| CV-08, CV-09, CV-19.3, CV-20 y CV-20.3 | Navegación de biblioteca en la página 2 y regreso a la fila exacta desde el visor y tras editar. Guardar y salir conserva el Markdown tras 503 y vuelve a página 2 tras 200. La variante inglesa Contemporánea entrega los bytes previstos. El histórico preserva su PDF al faltar el análisis. Publicar abre el enlace con el idioma principal y despublicar enfoca Publicar. Borrar mueve el foco a un registro vecino. |
| CV-20 · Duplicado y sincronización bilingües | La copia tiene identidad propia y conserva ES/EN como versión privada. El reintento después de un rechazo usa la misma clave. Sincronizar retira y vuelve a incorporar Inglés en el mismo registro. En demo, editar el inglés de la copia persiste en IndexedDB y las acciones de IA y publicación quedan bloqueadas. |
| CV-20.1 | Dos pestañas reales a 390 y 1440 px. Mientras una conserva un borrador inglés, la otra retira ese idioma del perfil y sincroniza. Demo bloquea Guardar al recibir el cambio local. Con sesión, el 409 consulta la revisión 2 y conserva el borrador inglés visible para copiar. Sólo la acción explícita de cargar la variante vigente lo descarta. |
| CV-10 | La carta de oferta retiene su edición con un 503 y permite reintentar. Una referencia conserva el marcador de borrador y su PDF adjunto. Se verificaron tres descargas por huella. Retirar el adjunto restituye el foco. |
| CV-19 y CV-19.1 | Lectura pública ES/EN con consulta y token preservados, fondo, tema y tamaño persistentes. Controles por teclado, correo y teléfono copiados, destino de WhatsApp y enlaces externos cotejados. PDF, Markdown y TXT corresponden a la variante inglesa preparada. Una huella incorrecta produce un aviso y conserva el foco. Despublicar en el fixture retira la acción de descarga. |
| CV-LI-01 a CV-LI-03.1 | Demo y cuenta sintética conservan el borrador y el foco. Se probó el alternador a 320 px y la transición 899/900. Copia de Acerca de con un enlace, recuperación del texto guardado y alternativa manual cuando se rechaza el portapapeles. |

El preview del laboratorio necesitó servir los módulos `.mjs` con
`text/javascript` para ejecutar el worker de PDF. El primer intento con
`application/octet-stream` produjo «No se pudo leer el PDF preparado».
Se corrigió el servidor de prueba y se repitió en contextos nuevos.

La comparación de ancho cubrió 320/390, 599/600, 768, 899/900,
1199/1200 y 1440 px. El lector pasó ampliación de texto del 200 % a
320 px. A 720 × 450 px, las flechas y Enter cambian de pestaña con
contraste forzado. El enlace de salto del CV público enfoca el documento.
Los nombres y estados se cotejaron en el árbol de accesibilidad del
navegador. El teclado virtual y el toque se probaron por emulación.

Los controles medidos de la barra superior y la capa de configuración
de Ecommerce coinciden con la base. La reversión en el mismo origen
conservó `/nodia-cv?ref=editorial#perfiles` y la apariencia. El
compilado sin demo lleva al visitante de `/nodia-cv` a Login y permite
abrir `/cv/:token`. Los dos artefactos conservan dos precargas del shell.

## Pruebas técnicas

Node `24.22.2`. Reinstalación con `npm ci --install-links --prefer-offline`,
tipos, ESLint y ambos builds de producción. La suite final de Client
para CV y router pasó 321 pruebas en 57 archivos. Pasaron también la
comprobación del contexto funcional y `git diff --check`.

La corrida global iniciada antes del último ajuste pasó 4.250 de 4.251
pruebas. El único fallo corresponde a
`SalesRecords.test.tsx:198`, «retains keyboard pagination focus on the
available arrow at the last page», ya reproducido durante el loop de
Teacher. La regresión nueva de Guardar y salir se ejecutó en la
corrida final de CV y router.
[Resultado de la base](nodia-client-editorial-teacher-20261225.md).

## Rendimiento local

Tres pasadas por compilado y perfil sobre `/nodia-cv`, con alternancia
de orden. Se usaron contextos nuevos, navegador sin extensiones y el
mismo servidor local. La segunda navegación de cada pasada conservó
la caché HTTP. Cifras base / candidato. Los tiempos están en ms y la
transferencia corresponde al HTML y los recursos propios de Client.

| Perfil | FCP frío | LCP frío | TBT frío | Bytes fríos | LCP con caché | Abrir Nuevo perfil |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Demo 390 | 424 / 408 | 560 / 532 | 0 / 0 | 2.886.806 / 2.956.547 | 396 / 400 | 81,7 / 86,0 |
| Demo 1440 | 372 / 376 | 612 / 576 | 21 / 7 | 2.886.806 / 2.942.047 | 420 / 412 | 88,0 / 94,3 |
| Sesión 390 | 256 / 236 | 768 / 728 | 3 / 8 | 3.011.920 / 3.074.978 | 432 / 440 | 84,1 / 78,3 |
| Sesión 1440 | 240 / 236 | 756 / 760 | 0 / 0 | 3.011.920 / 3.089.582 | 440 / 444 | 87,3 / 88,7 |

CLS mediano de 0 en ambos builds. El candidato suma entre 55.241 y
77.662 bytes fríos según el perfil. Las fuentes locales aportan entre
54.692 y 69.296 de esos bytes. Las solicitudes propias varían entre
57 y 72, con una diferencia máxima de una por perfil. Las externas
fueron cero. Con caché, la transferencia mediana queda en 7.053 bytes
y el FCP del candidato entre 72 y 108 ms.
`perf-r3-idle.log` incluye lecturas individuales y el detalle de espera
de entrada, procesamiento y presentación. Son medidas de laboratorio
local, sin puntaje Lighthouse ni INP de campo.

## Recibos locales

- `.tmp/plan125-cv/root-r3.log`, `isolation-r3.log` y `scope-r3.log`.
  Entrada, historial, errores, foco y formatos públicos, demo aislada,
  retiro de acceso, compilado sin demo y reversión.
- `.tmp/plan125-cv-profiles/receipt-release-*.txt`. Perfiles y LinkedIn
  en el candidato integrado. El humo final vuelve a verificar accesos,
  confirmaciones y retorno al catálogo.
- `.tmp/plan125-cv-generation/{signed,demo}-final-r3.log`. Generación y
  recuperación en el build final. `bilingual-exact.log` y
  `markdown-exact.log` conservan los casos extendidos de la revisión
  integrada.
- `.tmp/plan125-cv-versions/{signed,application}-r3-4423.log`. Visor,
  biblioteca, edición, publicación y documentos descargados. La serie
  `{demo,signed}-concurrent-r3-4423.log` comprueba el conflicto de
  idioma en dos pestañas. `files-r3.log` conserva las huellas y la
  extracción con PDF.js, incluida la sección Proyectos en la segunda
  página de las cinco plantillas de demo.
- `output/playwright/plan125-cv/`, `plan125-cv-profiles/` y
  `plan125-cv-generation/`. Capturas de base, candidato, teclado,
  reflujo y revisión. Los tres archivos públicos descargados son
  sintéticos y su PDF tiene la huella
  `fbd002f4b9a77026ec13b83058ccf6c0948fe80cc385830e174443692bd60628`.

Se restableció el perfil local de prueba y se cerraron las sesiones,
los contextos de navegador y los servidores del laboratorio. Las
capturas, los recibos y los archivos sintéticos quedan en el workspace.

## Ajustes de idiomas y detalle de versiones · 2026-12-27

Chromium y Vitest sobre `codex/docs-tickets-piloto`, base `0d06c929a`.
En `/nodia-cv`, el alta de perfil y el editor de LinkedIn de demo sitúan
la X al ras del borde superior y derecho de cada pestaña. El objetivo
mide 32 px a 320 × 725 con toque y modo oscuro y 26 px a 1573 × 909
con puntero y modo claro. Cancelar la baja en LinkedIn devuelve el foco
a la X y conserva el texto del borrador. Las pruebas de traducción
verifican que las bajas quedan inhabilitadas durante la generación.

En el detalle autenticado sintético a 390 × 844 en oscuro y 1440 × 900
en claro, Ver CV publicado, Sincronizar perfil y Despublicar CV quedan
antes de la vista previa. Duplicar CV, Eliminar CV y Editar CV comparten
el pie. Cambiar nombre queda junto al título y abre su diálogo por
separado, con el nombre accesible del detalle intacto. El recorrido
autenticado no envió mutaciones. En la prueba de demo, la baja explícita
desde el pie cerró el detalle y devolvió el foco al encabezado de
CV guardados. No hubo inferencias reales en este ajuste.

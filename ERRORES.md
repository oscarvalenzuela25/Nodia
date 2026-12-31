# Errores y prevención en Nodia

Registrar cada fallo antes de corregirlo. Incluir el mensaje exacto o
el resultado observable, ramas o versión, causa verificada y alcance.
Anotar después la corrección, la prueba que demuestra el resultado y
la regla que evita repetirlo. Enlazar recibos o ejecuciones concretas.
Usar datos sintéticos y omitir credenciales, sesiones y datos de clientes.

## CLIENT-PWA-01 · Rechazo de red sin capturar al cargar recursos

- **Resultado observado.** Al abrir Inicio, la consola repite `Uncaught
  (in promise) TypeError: Failed to fetch` en `readAsset`
  (`service-worker.js:222:26`). El worker publicado con la versión
  `ad33a8f838b20f8d0b298788` ejecuta `fetch(event.request)` en esa línea.
  Los cuatro recursos enlazados por el HTML de Inicio respondieron HTTP 200
  en la comprobación. La causa del fallo de transporte en el navegador
  del reporte sigue sin determinarse.
- **Causa verificada.** En la base local `0d06c929a`, con caché vacía y
  `fetch` rechazado con `TypeError: Failed to fetch`, la promesa que
  `readAsset` pasa a `respondWith` rechaza con ese error. Los rechazos de
  red escapan del worker para scripts, estilos y fuentes versionados.
- **Corrección.** Convertir el rechazo del transporte en `Response.error()`.
  El navegador conserva la señal de fallo del recurso y las respuestas HTTP
  del origen se entregan tal como llegan.
- **Prueba y prevención.** La regresión falló en la base para JavaScript, CSS
  y WOFF2. Pasó con la corrección y comprobó que el worker entrega un 404
  posterior sin modificarlo. En Chromium, un corte controlado al solicitar
  un script fuera de caché reprodujo `TypeError: Failed to fetch` como
  rechazo sin capturar en la base. Con la corrección sólo se registró el
  fallo de carga del recurso (`net::ERR_FAILED`). El script cargó y se
  ejecutó al recuperar la conexión. El build local `31f74db940baf6d8f035a72d`
  abrió y recargó Inicio con el worker activo, sin fallos de recursos ni
  excepciones de página.
  [Prueba del worker](nodia-client/src/test/pwa/pushWorker.test.ts).

## CLIENT-UI-44 · La oferta JSON perdía datos durante la revisión o el reemplazo

- **Detectado antes de fusionar [PR 340](https://github.com/oscarvalenzuela25/Nodia/pull/340), en `7ca06deda`.** Una tecnología explícita como `Dagger` queda fuera de Tecnologías si no figura en el perfil ni en las sugerencias incorporadas. Reemplazar un adjunto válido con `{` retira el adjunto activo. Un archivo mal codificado puede entrar con `�`. Un cargo con `\u0000` pasa el formulario y recibe `generation_input_too_large` en Server. `CV-24` también quedó asignado a dos casos.
- **Causas verificadas.** El análisis de Tecnologías busca encabezados en texto libre. La interfaz reemplaza el adjunto antes de terminar la lectura y `File.text()` sustituye los bytes mal codificados. El validador JSON comprueba longitud pero no el texto Unicode que Server recibe en campos separados. La rama integrada ya usaba `CV-24` para campos opcionales.
- **Corrección.** Server reconoce la lista JSON y minimiza sus nombres antes de incorporarlos a la revisión. Client conserva el adjunto válido hasta confirmar el reemplazo, decodifica UTF-8 en modo estricto y valida NUL y Unicode antes del envío. Los casos de entrada JSON usan `CV-25` y `CV-25.1`.
- **Prevención.** ESLint rechaza las lecturas con `File.text()` en el lector JSON de CV. Las pruebas cubren tecnologías explícitas, privacidad, rechazo de bytes inválidos, conservación del adjunto y validación de los campos transmitidos. [Caso de QA](docs/QA/nodiaCV.md#entrada-json-de-ofertas).

## DB-UI-01 · La etiqueta del campo se cruza con el anillo de foco

- **Detectado en QA local del 2026-12-24, base `3b7092682`.** Al enfocar
  «Buscar diagramas», el trazo exterior pasa por el texto de la etiqueta.
  Al salir del campo vacío, la etiqueta sigue montada y pierde énfasis.
- **Causa verificada.** `EditorialTextField` mantiene la etiqueta flotante
  y la muesca de MUI. El anillo exterior de 2 px ignora esa muesca y
  cruza la etiqueta transparente. Sin foco, el color vuelve al texto
  secundario de MUI.
- **Corrección.** Dibujar el foco con el borde de 2 px de la propia
  muesca y usar el color de texto principal en la etiqueta en reposo.
- **Prevención.** Comprobar que un campo vacío conserva la etiqueta y
  que el borde distingue foco y reposo. La prueba de `editorialTheme`
  recorre ambos estados y el QA visual los coteja en claro y oscuro.
  [QA de DB](docs/QA/nodiaDB.md#regresión-editorial).

## DB-UI-02 · El recorrido de bienvenida no arrancaba en la primera visita

- **Detectado el 2026-12-29.** Edge, a 390 px y con perfiles limpios,
  abrió `/` en el dominio canónico y en el candidato local sobre `0d06c929a`.
  La portada mostró cero paneles de Driver.js. Pulsar **Recorrido del
  editor** sí abrió el tour en ambos entornos.
- **Causa verificada.** `WorkspacePage` iniciaba el recorrido cerrado y
  sólo el botón activaba su montaje. Driver.js funcionaba al invocarlo.
- **Corrección.** La portada abre el tour cuando puede comprobar que el
  perfil no lo ha visto y no tiene diagramas guardados ni carpeta local.
  La marca se guarda cuando arranca Driver.js. El acceso manual sigue
  disponible y los documentos abiertos usan su recorrido propio.
- **Prueba y prevención.** Edge verificó la primera apertura a 320 px en
  ES oscuro y 1.440 px en EN claro, tres pasos, Escape y retorno de foco.
  Tras recargar, pudo reiniciar el tour por teclado y usar el botón
  resaltado. Una biblioteca existente, presentación y enlace compartido
  quedaron fuera del inicio automático. Al bloquear el script de Driver.js,
  el fallo conservó la primera visita y la recarga recuperó el tour.
  Pasaron 285 pruebas, tipos, lint, build y `test:build`.
  [QA de Nodia DB](docs/QA/nodiaDB.md#casos).

## CLIENT-UI-01 · Las acciones de Notificaciones perdían el foco

- **Detectado en QA local del 2026-12-25, base C5 `2799844d6b3383aaf8f3f28e`.**
  Tras activar, desactivar o reintentar por teclado, `document.activeElement`
  apuntaba a `BODY` en Edge a 390 y 1440 px. El chip de estado quedaba
  junto al título en inglés y debajo en español a 390 px.
- **Causa verificada.** La consulta o escritura deshabilita el botón y el
  estado nuevo puede retirarlo del DOM. La vista carecía de destino de
  retorno. El chip participaba en la misma fila flexible que el título.
- **Corrección.** Mantener el bloqueo nativo, recuperar el foco en el botón
  disponible o el encabezado de dispositivo y dar al estado su propia línea.
  El retorno respeta cualquier otro foco adquirido durante la operación.
- **Prevención.** Probar el destino de foco al desbloquear, reemplazar o
  retirar una acción. Cotejar el eje y la línea de estado en ambos idiomas.
  [Recibo C6](docs/evidence/nodia-client-editorial-notifications-20261225.md).

## CLIENT-UI-02 · El alta ofrecía colaboradores ya asignados

- **Detectado en QA local del 2026-12-25, candidato `db1cf90ffa92605387435d55`.**
  Tras guardar una asignación y reabrir «Agregar colaborador», el selector
  volvió a ofrecer a la misma persona. El QA reprodujo la apertura sin
  enviar otra escritura.
- **Causa verificada.** `GET /business` incluye `collaborators_count`.
  La colección `collaborators` se obtiene en `GET /business/:id`. El editor
  del listado trataba la ausencia de la colección como una lista vacía.
- **Corrección.** Consultar el detalle al abrir el alta del listado,
  bloquear la selección mientras se verifica y excluir las identidades de
  las asignaciones vigentes. Mantener reintento para la lectura fallida.
- **Prevención.** Probar el alta con la forma real del listado, comprobar
  la colección en el detalle y reabrir tras guardar con el mismo negocio.
  [Recibo de Negocios](docs/evidence/nodia-client-editorial-business-directory-20261225.md).

## CLIENT-UI-03 · Las capas del listado perdían su destino de foco

- **Detectado en QA local del 2026-12-25, base `085608d7c79fccaf0a7b0466`.**
  Durante el POST o PUT, X y Escape podían cerrar editores. Después de
  un rechazo, el contenedor recibía el foco de Guardar.
- **Causa verificada.** El estado pendiente bloqueaba acciones del pie,
  pero faltaba propagar el bloqueo del cierre. La acción se deshabilitaba
  durante la petición y el editor carecía de retorno explícito.
- **Corrección.** Bloquear envío y cierre hasta obtener respuesta.
  Recuperar el control válido al terminar o reintentar. En demo, la
  relectura recuperada enfoca el título cuando retira el botón de reintento.
- **Prevención.** Retener una petición de prueba. Comprobar X, Escape,
  doble envío, foco, borrador y desaparición de la tarjeta filtrada.
  [Recibo de Negocios](docs/evidence/nodia-client-editorial-business-directory-20261225.md).

## CLIENT-UI-04 · El visor de Resumen perdía el foco al cambiar el ancho

- **Detectado en QA local del 2026-12-25, base `6c2b6a9fefe3ece2c49a63b9`.**
  En el visor de factura, reintentar una lectura fallida dejaba el foco
  en `BODY`. Abrir desde el menú de tabla, cruzar 1440 a 390 px y cerrar
  con Escape también lo dejaba en `BODY`. Con ancho fijo el retorno
  desde el menú funcionaba.
- **Causa verificada.** Recuperar la lectura retira el botón de
  reintento. Al cambiar el ancho, las tarjetas sustituyen la tabla y
  desmontan el disparador que MUI iba a enfocar.
- **Corrección.** Enfocar el contenido al resolver la lectura. Al cerrar,
  recuperar el disparador todavía disponible o el encabezado de facturas.
- **Prevención.** Probar error y reintento, apertura desde la fila y su
  menú, cruce del breakpoint con visor abierto y cierre con teclado.
  [Recibo de Detalle y Resumen](docs/evidence/nodia-client-editorial-business-detail-20261225.md).

## CLIENT-UI-05 · Facturas cacheadas conservaban acciones tras una lectura rechazada

- **Detectado en QA local del 2026-12-25, base `6c2b6a9fefe3ece2c49a63b9`.**
  Reabrir Resumen después de retener una factura en caché y recibir 403
  mantenía disponible su menú de acciones.
- **Causa verificada.** La consulta retenía datos previos al fallar.
  La vista seguía interpretando esas filas como accesibles.
- **Corrección.** Ante rechazo de autoridad, retirar la lista y cerrar su
  visor. Conservar la recuperación de lecturas transitorias.
- **Prevención.** Forzar el rechazo al regresar a Resumen con resultados
  en caché y comprobar filas, disparadores y diálogo.
  [Recibo de Detalle y Resumen](docs/evidence/nodia-client-editorial-business-detail-20261225.md).

## CLIENT-UI-06 · La tabla de recientes ensanchaba el documento

- **Detectado en QA local del 2026-12-25, candidato `a63e82535f4d3de68b21ed67`.**
  A 600 px, el documento medía 936 px. El panel tenía 552 px
  disponibles y su pista implícita medía 912,16 px.
- **Causa verificada.** El mínimo automático de la pista Grid tomaba
  el ancho de las celdas. La tabla quedaba visible fuera del panel,
  aunque su contenedor tenía scroll horizontal declarado.
- **Corrección.** Limitar la pista del panel a `minmax(0, 1fr)`.
  La tabla conserva su ancho mínimo dentro del contenedor con scroll.
- **Prevención.** Probar nombres e importes largos a 600, 768 y 899 px.
  Comprobar el ancho del documento y el del contenido desplazable.
  [Recibo de Detalle y Resumen](docs/evidence/nodia-client-editorial-business-detail-20261225.md).

## CLIENT-UI-07 · Las capas de Caja perdían el disparador

- **Detectado en QA local del 2026-12-25, base `b6863eb882623873ca06ec2a`.**
  En Edge a 390, 600 y 1440 px, Escape dejaba abierta la confirmación
  de actividad. Cancelar dejaba el foco en `BODY`. Tras el alta de
  una categoría, el drawer dejaba el foco en `BODY` o en el contenedor
  del diálogo. El alta rápida tras 409 o recibo `retryable` perdía
  el foco de Guardar y el estado pendiente carecía de aviso inline.
- **Causa verificada.** La confirmación de Caja no activaba
  `closeOnEscape`. El menú se desmontaba y Caja conservaba el disparador
  de altas, pero no el del registro. Al guardar, la capa deshabilitaba
  el control durante la petición o desmontaba el editor al volver al
  listado, sin destino de retorno.
- **Corrección.** Las confirmaciones libres admiten Escape. Caja recupera
  el control por identidad incluso mientras termina de cerrar su menú.
  Si el registro sale del filtro, enfoca Movimientos. Los editores
  restauran el control disponible y muestran la operación pendiente
  de revisión junto a su resultado.
- **Prevención.** Probar confirmación, cancelación y retorno tras
  revalidación o desaparición del registro. Cerrar la factura de
  inmediato tras abrirla desde una tarjeta. Repetir alta rápida con
  rechazo y recibo pendiente y comprobar foco y datos ingresados.
  [Recibo de Caja](docs/evidence/nodia-client-editorial-business-cash-20261225.md).

## CLIENT-UI-08 · El árbol accesible anunciaba dos regiones Caja

- **Detectado en QA local del 2026-12-25, candidato `5d6b437c3e9ccea798f5f029`.**
  A 390 px, Edge exponía dos regiones anidadas con el nombre «Caja».
- **Causa verificada.** El panel móvil ya identifica la sección como
  región. El contenedor de los controles internos volvía a asignar
  la misma semántica y el mismo nombre.
- **Corrección.** El panel exterior identifica el alcance editorial.
- **Prevención.** Cotejar el árbol accesible de Caja móvil y comprobar
  que la vista conserva una región con nombre, el encabezado de
  Movimientos y la acción de la factura.
  [Recibo de Caja](docs/evidence/nodia-client-editorial-business-cash-20261225.md).

## CLIENT-UI-09 · El menú móvil de Productos repetía acciones

- **Detectado en QA local del 2026-12-25, candidato Vite en `4384`.**
  El menú de una tarjeta a 390 px contenía diez elementos para seis
  acciones. Detalle, Historial, Ajustes OCR y Regla de precios aparecían
  dos veces. La traza registró una sola raíz de menú y la duplicación
  persistió durante más de 700 ms.
- **Causa verificada.** `ProductMobileCard` añadía acciones durante
  el render modificando la lista base que podía conservar el compilador.
- **Corrección.** Componer las acciones del producto sin mutar la
  lista base. QA de navegador confirmó seis elementos en una raíz
  después de cada repintado. El historial recuperó el disparador de
  la tarjeta tras cerrar por Escape.
- **Prevención.** Abrir el menú tras revalidar o expandir un registro.
  Comprobar una opción accesible por acción y el retorno al cerrar.
  [Recibo de Productos](docs/evidence/nodia-client-editorial-business-products-20261225.md).

## CLIENT-UI-10 · Un reemplazo inválido ocultaba la imagen vigente

- **Detectado en QA local del 2026-12-25, base `69714eb48ca4719444d53a3e`.**
  Al seleccionar `falso.txt` desde el visor, desaparecía la imagen
  vigente. Guardar imagen seguía habilitado tras mostrar un error de carga.
- **Causa verificada.** La selección remota se incorporaba al borrador
  antes de validar el archivo. El error de render retiraba la vista
  previa, pero el pie seguía interpretando el borrador como reemplazo.
- **Corrección.** Validar y decodificar el candidato antes de actualizar
  la vista previa. Si se rechaza, conservar la imagen y el estado de
  guardado anteriores. El guardado remoto conserva el archivo original.
- **Prevención.** Probar archivo con firma inválida y archivo válido
  desde el visor. Comprobar la imagen visible, el botón de guardado y
  el regreso a la miniatura.
  [Recibo de Productos](docs/evidence/nodia-client-editorial-business-products-20261225.md).

## CLIENT-UI-11 · Cargar más retiraba el foco del Historial del producto

- **Detectado en QA local del 2026-12-25, base `69714eb48ca4719444d53a3e`.**
  Con 20 registros, Cargar anteriores estaba fuera de la primera vista.
  Al anexar los últimos tres, el foco terminó en un contenedor sin nombre.
  En móvil, Escape dejó el foco en `BODY`.
- **Causa verificada.** El control de paginado estaba en el cuerpo
  desplazable y se desmontaba al acabar las páginas. El disparador
  móvil que MUI intentaba restaurar era una opción transitoria del menú.
- **Corrección.** Mantener el control de paginado en el pie. Al anexar,
  enfocar el primer evento nuevo. Al cerrar, recuperar el disparador
  del registro desde su identidad estable en el catálogo.
- **Prevención.** Usar un historial que cruce días y páginas. Verificar
  el contexto de fecha, el foco al completar la última página y el
  retorno al cerrar desde tarjeta y tabla.
  [Recibo de Productos](docs/evidence/nodia-client-editorial-business-products-20261225.md).

## CLIENT-UI-12 · El archivo de importación masiva no se elegía por teclado

- **Detectado en QA local del 2026-12-25, base `69714eb48ca4719444d53a3e`.**
  El área de carga sólo respondía al clic y al arrastre. La revisión
  distinguía la fila inválida con un punto de color y ayuda emergente.
- **Causa verificada.** El área no tenía un disparador de teclado.
  La celda de estado carecía de texto visible.
- **Corrección.** Exponer el selector mediante una acción de teclado y
  dar nombre al estado de cada fila. Conservar el arrastre y el
  indicador que describe la plantilla.
- **Prevención.** Abrir el selector con Enter, corregir una fila
  inválida y verificar el retorno a su control al cancelar o guardar.
  [Recibo de Productos](docs/evidence/nodia-client-editorial-business-products-20261225.md).

## CLIENT-UI-13 · La ficha privada perdía el foco al recuperar una lectura o una edición

- **Detectado el 2026-12-25, base `22939a28a21d252f2a75f013`.**
  En 390 y 1440 px, Escape dejó abierta la confirmación de actividad.
  Un reintento de lectura exitoso, la revisión de un 409 y la
  comprobación de recibo llegaron a dejar el foco en `BODY`.
  Durante una confirmación de actividad, la recuperación quedó
  detrás de la capa modal. En la galería, al mover la imagen a
  la primera posición, el botón Subir perdió el foco al deshabilitarse.
- **Causa verificada.** La confirmación omitía `closeOnEscape`.
  Los controles desmontados o deshabilitados carecían de destinos
  alternativos. La recuperación de actividad se montaba fuera
  del diálogo que retenía el foco.
- **Corrección.** Habilitar Escape mientras no haya escritura.
  Recuperar el foco en el encabezado, el botón de reintento, la
  miniatura vigente o el control de la siguiente etapa, según el
  caso. Montar la recuperación de actividad dentro de su diálogo.
- **Prevención.** Probar 503 y reintento de módulo, 409 y revisión,
  recibo incierto y reintento, y los límites de la galería con
  teclado. Incluir un reintento que termine en 409 dentro de la
  confirmación y verificar que se conserve su clave de comando.
  [Recibo de la ficha privada](docs/evidence/nodia-client-editorial-business-product-detail-20261225.md).

## CLIENT-UI-14 · Proveedores y Contactos perdían el foco al cambiar de vista

- **Detectado el 2026-12-25, base `c499db33224442f83b5bf874`.**
  En 390 y 1440 px, entrar y volver de Contactos dejó el foco
  en `BODY`. Un 503 seguido de una lectura válida tampoco
  recuperó el foco. Escape mantuvo abiertas las confirmaciones
  de actividad. En escritorio, las instrucciones de mapeo sólo
  se alcanzaban con el puntero.
- **Causa verificada.** Los disparadores desaparecían al cambiar
  de vista, resultado o tamaño. La confirmación omitía
  `closeOnEscape`. El icono de instrucciones era un `span`
  fuera de la secuencia de tabulación.
- **Corrección.** Conservar un ID de acción por registro entre
  tabla y tarjeta, con el título como alternativa cuando la fila
  desaparece. Enfocar el título de Contactos al entrar o recuperar
  una lectura. Habilitar Escape cuando la capa no está escribiendo.
  Exponer las instrucciones como una sección desplegable nativa.
- **Prevención.** Cruzar 599/600 px en ambos sentidos con el menú
  abierto, recuperar un 503 y volver al proveedor. Verificar
  teclado, filtro y borrador. [Recibo](docs/evidence/nodia-client-editorial-market-providers-contacts-20261225.md).
- **Fallo de preparación en CI del PR 299.** El caso de recuperación
  de Contactos falló antes de abrir Contactos. La búsqueda contenía
  `P` y la prueba esperaba una consulta con `Proveedor`. El escenario
  empezaba a teclear apenas desaparecía el diálogo, sin esperar
  el retorno del foco al disparador en el siguiente frame. Al retener
  ese frame hasta la primera letra, la prueba reprodujo el fallo
  original en tres corridas. La preparación ahora espera el foco
  en Gestionar proveedores y pega el término. Conserva las aserciones
  de búsqueda, alerta, reintento e identidad del proveedor.
- **Reincidencia en CI del PR 301.** La prueba recibió
  `AssertionError: expected last "vi.fn()" call to have been called with [ ObjectContaining{…} ]`
  con el buscador vacío. Esperar el foco del disparador puede observar la
  restauración de MUI mientras aún queda pendiente el frame de Proveedores.
  Al ejecutar ese frame después de enfocar el buscador, el foco vuelve al
  botón y el pegado se dirige al botón. Se reprodujo el mecanismo en jsdom.
  [Job fallido](https://github.com/oscarvalenzuela25/Nodia/actions/runs/51973990606/job/160695345816).
- **Corrección de la reincidencia.** La restauración sólo interviene con
  foco en `BODY` o en la capa que se cierra. La regresión avanza el frame
  después de enfocar el buscador y comprueba el foco, la consulta y el
  reintento de Contactos. Antes del arreglo, el frame enfocaba el botón.
  Con el arreglo pasaron 306 pruebas de Proveedores, layouts y rutas.

## CLIENT-UI-15 · El editor de proveedor permitía cerrar un envío y el CSV perdía el foco

- **Detectado el 2026-12-25, base `c499db33224442f83b5bf874`.**
  Con un POST retenido, Cerrar permitió desmontar el formulario
  antes de que un 422 devolviera el error. En el CSV, el foco
  quedaba en `BODY` al sustituir el selector o al corregir una
  fila que cambiaba de posición. Las filas inválidas se distinguían
  mediante un punto de color y ayuda emergente. El carril de
  la tabla quedaba fuera de tabulación.
- **Causa verificada.** Los cierres del alta carecían de una
  guarda común durante el envío. El selector y editor de fila
  perdían su destino cuando la revisión sustituía u ordenaba
  los controles. El carril carecía de foco y el estado de texto
  no formaba parte de la tabla.
- **Corrección.** Bloquear los cierres durante el envío.
  Tras conservar o cambiar la revisión, devolver el foco al
  encabezado, al selector disponible o a la fila por ID.
  Nombrar el carril enfocable y mostrar el estado de la fila
  con texto además de color.
- **Prevención.** Retener un POST antes de 422 y probar Cerrar
  y Escape. Elegir archivo con teclado, corregir la fila y
  verificar el mismo borrador tras un rechazo del CSV.
  [Recibo](docs/evidence/nodia-client-editorial-market-providers-contacts-20261225.md).

## CLIENT-UI-16 · Facturas retenía acciones cacheadas y perdía el foco

- **Detectado en QA local del 2026-12-25, base `2a851350b109003f005ebd5e`.**
  Al volver de Productos con un GET 403, la fila previa
  seguía visible y sus disparadores de visor y menú estaban
  habilitados. Tras reintentar con 200, el foco quedó en
  `BODY`. Escape no cerró la confirmación de actividad en
  390 ni en 1440 px. Quitar Activo desde página 2 mantuvo
  `page=2` en la solicitud sin criterio de actividad.
- **Causa verificada.** El catálogo renderizaba la caché
  después de un rechazo de autoridad. Retirar la alerta y
  sustituir filas o variantes de vista no tenía un destino
  de foco. Los chips actualizaban sólo sus criterios.
- **Corrección.** Retirar filas, filtros y capas al recibir
  un rechazo de alcance. Recuperar el foco en el disparador
  vigente o en el título de Facturas. Habilitar Escape sin
  escritura en curso. Reiniciar la página al quitar un filtro.
- **Prevención.** Volver a una lista cacheada con 403, recuperar
  con 200, alternar tabla y tarjeta con el visor abierto y
  quitar un filtro desde la página 2.
  [Recibo](docs/evidence/nodia-client-editorial-market-invoices-20261225.md).

## CLIENT-UI-17 · El adjunto inválido sustituía al seleccionado y el visor no recuperaba una URL fallida

- **Detectado en QA local del 2026-12-25, base `2a851350b109003f005ebd5e`.**
  Un texto declarado como PDF sustituyó el adjunto válido
  del borrador. Quitar el archivo con Enter dejó el foco
  en `BODY`. Un 404 de la imagen firmada no ofreció
  recuperar una firma nueva. En demo un PDF válido aparecía
  disponible para descarga sin vista en el diálogo.
- **Causa verificada.** El candidato se adoptaba antes de
  validarlo. El disparador visible era un `div` y no recibía
  el foco al retirar el archivo. El error del recurso y la
  lectura de su URL seguían caminos de recuperación separados.
- **Corrección.** Validar antes de reemplazar el adjunto y
  exponer un disparador de teclado. Mantener la selección
  vigente y devolver el foco al selector al quitar. Permitir
  renovar la firma desde el visor cuando falla la imagen y
  presentar vista y descarga del PDF local.
- **Prevención.** Sustituir un PNG o PDF válido por un archivo
  con tipo declarado incorrecto. Probar 503 y 404 en el
  visor y verificar la recuperación y el retorno de foco.
  [Recibo](docs/evidence/nodia-client-editorial-market-invoices-20261225.md).

## CLIENT-UI-18 · El resumen de Facturas desplazaba las filas al cargar

- **Detectado en QA local del 2026-12-25, ON `88d137298a3014395d4f0ab7`.**
  En dos arranques a 390 px con sesión, el bloque de filas
  se desplazó 68 px, con CLS de 0,031546.
- **Causa verificada.** La franja de cantidad e importe y
  su separación sólo ocupaban espacio al recibir datos.
- **Corrección.** Reservar la altura mínima de la franja
  durante la lectura y mostrar sus valores cuando estén
  disponibles.
- **Prevención.** Al comparar builds fríos, identificar las
  fuentes de CLS además de revisar el ancho. Dos repeticiones
  del candidato corregido no registraron desplazamientos.
  [Recibo](docs/evidence/nodia-client-editorial-market-invoices-20261225.md).

## CLIENT-UI-19 · OCR ocultaba la indisponibilidad y perdía el foco al cancelar

- **Detectado en QA local del 2026-12-25, base `c57b2acdbb2ce043a9eeef72`.**
  El motivo del bloqueo sólo aparecía en el tooltip de un indicador sin
  parada de teclado. Un nombre largo de conexión elevó a 139 px el botón
  de análisis a 390 px. La selección de IA desplazaba el documento debajo
  del botón al adjuntar. Cancelar con Enter dejó el foco en `BODY` a 390 y
  1440 px. Productos demo carecía de acceso a Login para OCR.
- **Causa verificada.** La indisponibilidad sólo se exponía en un tooltip,
  el botón interpolaba el nombre de conexión y el bloque de IA se insertaba
  antes del documento. Cancelar retiraba el botón enfocado. El aviso demo
  se montaba en Facturas y faltaba en Productos.
- **Hallazgos del candidato.** La columna fija ocultaba Cantidad al
  recibir foco a 320 px. Guardar un alias retiraba el disparador antes de
  que MUI pudiera devolverle el foco. Con una fila, la clave del
  contador siempre usaba el plural.
- **Corrección.** Mantener el archivo antes de la selección de IA y mostrar
  la indisponibilidad junto a sus acciones. Al cancelar, enfocar la actividad
  del análisis y conservar el archivo y la selección. Exponer el acceso a
  Login en Productos demo. Reservar el ancho de la columna fija al enfocar
  una celda, recuperar el menú si desaparece el disparador e
  internacionalizar singular y plural.
- **Prevención.** Probar un nombre largo con una conexión bloqueada, adjuntar
  con teclado, cancelar durante una ejecución controlada y verificar el foco,
  el GET de disponibilidad y el número de envíos. Comprobar el aviso demo
  desde ambas rutas y verificar cero peticiones de producto.
  [Recibo](docs/evidence/nodia-client-editorial-market-product-ocr-20261225.md).

## CLIENT-UI-20 · Listas perdía el disparador y duplicaba el reintento del Checklist

- **Detectado en QA local del 2026-12-25, base `6f4dc9c5d805dcff97c509a1`.**
  Cerrar Checklist después de cruzar móvil y escritorio enfocaba Nueva
  lista. Escape no cerraba la confirmación de actividad. Con un nombre largo
  a 320 px, la partida quedaba separada de la casilla y el cuerpo del
  drawer medía 32 px en una ventana de 320 × 320. Tras un 409 y un GET
  fallido coexistían dos acciones Reintentar. También se reprodujo el
  copiado de un valor válido `2.250` como `2,250`.
- **Causas verificadas.** El retorno guardaba el nodo de la representación
  anterior; la confirmación omitía las opciones de Escape y foco inicial.
  El ancho se dividía entre identidad, casilla y cantidad. La recuperación
  general y la de partida mantenían estados separados. El formateador
  localizaba el separador sin normalizar los ceros decimales.
- **Corrección.** Resolver el disparador por ID estable, habilitar Escape
  cuando la confirmación está disponible y acercar casilla y nombre.
  Pedir una lectura confirmada posterior al fallo antes de habilitar otra
  escritura. Si otra partida se recupera mientras tanto, conservar la
  generación de la lectura fallida. Normalizar la cantidad al mostrarla y
  copiarla.
- **Prevención.** Cruzar 599/600 px con Checklist abierto. Provocar un 409
  seguido de un GET fallido, recuperar con un solo reintento y exigir
  intención explícita antes de otro PUT. Copiar una partida marcada y
  cotejar cantidad y orden en ambos idiomas.
  [Recibo](docs/evidence/nodia-client-editorial-market-lists-20261225.md).
- **Regresión de foco reproducida antes de integrar.** La prueba del
  409 seguido de una lectura fallida esperaba el botón Reintentar
  de la alerta de lectura, pero MUI enfocaba el panel del drawer.
  La fila podía publicar el fallo antes que el observador de la
  consulta. Su botón Reintentar transitorio recibía el foco y
  desaparecía al aparecer la alerta de lectura del Checklist.
  La fila espera esa alerta antes de restaurar el foco. Una
  regresión automatizada retiene esa notificación hasta después
  de un frame y verifica el foco, una sola lectura de reintento
  y una nueva escritura solo por acción explícita.

## CLIENT-UI-21 · Punto de venta perdía el foco de teclado y dejaba el cobro fuera de alcance inicial

- **Detectado en QA local del 2026-12-25, base `72854c04f3915d7b12556286`.**
  A 320 × 568, Pago y total empezaba en y=1063 sin un salto desde el lector.
  Escape dejaba la vista previa abierta. Enter en una pestaña de venta
  enviaba el foco al lector. Cantidad marcaba `aria-invalid="false"`
  al intentar 4 unidades de un saldo de 3,125. Una lectura 503 recuperada
  eliminaba el botón enfocado y dejaba el foco en `BODY`. En el reparto,
  el importe de cada medio quedaba en 44 px a 320 y el saldo exacto en
  claro tenía contraste de 2,04:1. El alta desde el lector con Precio
  Venta editado devolvía HTTP 400 con
  `property sale_price_edited should not exist` en Server local.
- **Causas verificadas.** La composición apilada no ofrecía navegación
  interna. El POS usaba los valores por defecto de ConfirmDialog y
  clasificaba el clic sintético con teclado como puntero. La cantidad
  validaba su formato sin exponer el error de existencias. La alerta de
  catálogo desmontaba su disparador tras el GET. La retícula y los
  adornos consumían el ancho del importe. El estado exacto usaba el
  color de éxito como texto. El adaptador de alta POS extendía el
  formulario en el cuerpo HTTP e incluía una marca que sólo interpreta
  la recuperación del formulario.
- **Corrección.** Añadir saltos al cobro y al lector, conservar el foco
  en las pestañas activadas con teclado y asociar la cantidad con el
  aviso de stock. Habilitar Escape y foco inicial seguro en las
  confirmaciones disponibles. Devolver el pago combinado a Confirmar
  venta tras cancelar y el catálogo recuperado a su buscador. Dar
  ancho suficiente al importe y usar texto de lectura para el estado.
  En el alta POS, adjuntar la ayuda al diálogo activo y gobernarla
  desde su botón para conservar descripción, foco y activación táctil.
  Retirar la marca de precio editado al enviar alta o actualización.
- **Prevención.** Medir a 320 px, volver al lector con un código
  escrito, comparar los perfiles apilado y en columnas y recuperar
  una lectura fallida. Probar Enter, Escape y regreso del foco con
  ninguna escritura al cancelar. Cotejar una asignación exacta y el
  número de ventas y movimientos con el recibo. Editar el precio al
  registrar un código desconocido y comprobar el cuerpo HTTP y la
  partida resultante contra el Server local.
  [Recibo](docs/evidence/nodia-client-editorial-market-pos-20261225.md).

## CLIENT-UI-22 · El historial de Ventas perdía la búsqueda y el foco al abrir una venta

- **Detectado en QA local del 2026-12-25, base `cef29de33c62095f7440e32a`.**
  Ver venta cambiaba de sección y devolvía el foco a `BODY` en
  escritorio. Volver a Ventas restauraba la búsqueda vacía. El motivo
  de anulación ocupaba una línea y medía 1.021 px de contenido en un
  campo de 226 px a 320. Quitar un filtro, reintentar una lectura o
  pasar de página podía dejar el foco en `BODY`. A 600 px la tabla
  complicaba alcanzar con teclado su carril de acciones. En móvil,
  el panel y el historial compartían el mismo nombre de región.
- **Causas verificadas.** El historial se desmontaba al navegar al
  lector. Las ramas responsivas y las consultas quitaban o
  deshabilitaban el nodo enfocado. El contenedor de tabla carecía de
  destino de teclado y el campo de motivo usaba una sola línea. Al
  activar el estilo editorial se detectó una cabecera oscura con
  texto negro por prioridad del selector MUI.
- **Corrección.** Abrir el detalle histórico en Ventas y restaurar el
  foco por ID de fila o región. Dar destino al reintento, los filtros,
  la paginación y el scroll. Nombrar la región interna Historial de
  ventas y fijar el color de lectura de la cabecera.
  Mostrar el motivo en varias líneas con el límite de 500 caracteres
  y nombrar la anulación confirmada en el aviso. Retirar el pie de
  acciones cuando la venta ya está anulada.
- **Prevención.** Abrir una asignación y cotejar importe, comprobante y
  destino de foco al redimensionar y cerrar. Probar un 503 de lectura,
  un rechazo de anulación y la recuperación por la misma clave tras
  perder la respuesta. Confirmar que el reporte se lee en el
  negocio correcto.
  [Recibo](docs/evidence/nodia-client-editorial-business-sales-reports-20261225.md).

### Reincidencia en el cierre del Plan 125

- **Detectado en el candidato `27fb35833610c13d977d090b`.** El test de
  teclado terminaba en `BODY` al llegar a la última página en la corrida
  global. Al retener la lectura de la segunda página y volver con Enter,
  el test del cierre reprodujo `BODY` a 390 y 1440 px. Chromium mostró
  `BODY` durante la lectura en ambos anchos, con respuestas inmediatas
  y retenidas 300 ms. En la primera corrección, la flecha ganó el foco
  al volver a la página inicial, pero quedó a 4.270 px en una vista de
  844 px y a 1.903 px en una vista de 960 px.
- **Causa verificada.** Al iniciar la lectura, ambos botones nativos
  quedan deshabilitados. Al mismo tiempo, el paginador intenta transferir
  el foco a otra flecha, pero no hay ninguna habilitada. La recuperación
  posterior dependía del momento en que el navegador liberaba el foco
  de la flecha deshabilitada. Al volver a la página larga,
  `preventScroll` conservaba la posición de la página corta y dejaba
  fuera de vista el destino enfocado.
- **Corrección y prevención.** Mantener el foco en el grupo de
  paginación mientras se bloquean las flechas y recuperar el control
  disponible cuando responde la consulta. Permitir que el foco
  desplace la vista al volver a una página más larga. Probar ambas
  direcciones y el Tab voluntario durante la espera.
  [Cierre transversal](docs/evidence/nodia-client-editorial-closure-20261225.md#regresión-de-paginación-en-ventas).

## CLIENT-UI-23 · Finanzas mostraba el total anterior y perdía el foco en reintentos

- **Detectado en QA local del 2026-12-25, base `6468cb701ebf6e935581c9d7`.**
  Al aplicar Inactivo con la lectura retenida, General mostraba el neto
  de Activo. Al reintentar, el foco quedaba en `BODY`. En listados
  ocurría también al paginar, retirar filtros o atravesar 599/600
  con un menú abierto. Tras copiar dos grupos a Movimientos,
  sus etiquetas se mostraban como IDs. En un sobrepago 409 el monto
  quedaba en pantalla con `aria-invalid=false` y sin aviso de campo.
  Con la lectura retenida, el primer candidato de General desplazaba
  «Últimos movimientos» 654 px en móvil y 290 px en escritorio. A 390 px,
  el toast de un DELETE 409 interceptaba Cancelar en la confirmación.
  La segunda iteración recuperó Cancelar, pero un toast largo se solapaba
  con el título y Cerrar a 320×650.
- **Causas verificadas.** El agregado comprobaba el actor para mostrar
  la respuesta anterior. Las consultas y el reflujo desmontaban o
  deshabilitaban el control enfocado. Cada instancia de filtro tenía
  su propia memoria de etiquetas. La validación del formulario sólo
  vinculaba sus errores locales al monto. El resumen de Boneyard carecía
  de reserva de espacio. El toast de error ocupaba el pie del diálogo y
  la primera posición superior seguía compartiendo espacio con su cabecera.
- **Corrección y prevención.** Mantener las cifras en su criterio,
  devolver el foco a encabezado, fila o filtro según el caso, y
  compartir las etiquetas en el ámbito del propietario. Vincular
  el rechazo de sobrepago al monto. Reservar la geometría de General durante
  la carga inicial de cada criterio. Ubicar arriba el toast de borrado
  rechazado en móvil y reservarle espacio hasta cerrar el diálogo. Repetir
  el cambio de filtro retrasado, el traslado y la cancelación con un aviso
  largo visible a 320×650.
  [Recibo](docs/evidence/nodia-client-editorial-personal-finance-20261225.md).

## CLIENT-UI-24 · Arriendos restablecía la ventana y perdía el foco entre capas

- **Detectado en QA local del 2026-12-25, base `8a05a2bcbf3a1ac80123799f`.**
  Cambiar de alojamiento en enero devolvía el calendario a diciembre.
  Volver de Bloqueos enfocaba Administrar aunque el panel se abriera
  desde Agenda. Escape mantenía abierta una previa. En el nuevo corte,
  entrar a una confirmación de estadía desde su ficha podía dejar el
  foco en `BODY` cuando el control seguro seguía esperando una lectura.
  En 320 px un aviso de éxito podía interceptar el botón de cobros.
  Con GET retenido al avanzar, enero aún mostraba entradas de diciembre.
- **Causas verificadas.** El calendario inicializaba la fecha al montar
  el alojamiento. El panel descartaba el disparador. La previa usaba
  rutas distintas según ancho y la confirmación intentaba enfocar una
  sola vez al concluir la transición, aun con Cancelar inhabilitado.
  Sileo colocaba el aviso pasivo sobre la zona de acción táctil.
  La consulta de calendario reutilizaba la ventana anterior como placeholder.
- **Corrección y prevención.** Guardar fecha y modo en la página,
  conservar el origen de Bloqueos y devolver el foco por ID de reserva.
  Repetir foco seguro al habilitar Cancelar si el usuario todavía no
  está en un control de la capa. Dejar pasar el puntero en el aviso
  pasivo de éxito mientras la ficha móvil esté visible. Al cambiar de
  ventana, esperar sus eventos y conservar la caché durante la revalidación
  de esa misma ventana. Repetir con lectura retenida, cambio de ancho y
  capa de origen abierta.
  [Recibo](docs/evidence/nodia-client-editorial-rentals-20261225.md).

## CLIENT-UI-25 · NodiaAI perdía el foco y confundía estados de lectura

- **Detectado en QA local del 2026-12-25, base `4a85538b9a22c70dd7735b0a`.**
  Un fallo inicial de detalle mostraba «El chat está listo para su primer
  mensaje». El foco quedaba en `BODY` al reintentar o agotar la paginación.
  La búsqueda perdía el cursor al consultar. Archivar omitía Escape y
  la revisión de un conflicto de renombrado omitía el título vigente.
  Cancelar la selección dejaba el foco en el contenedor o fuera del chat.
  El informe perdía el grupo desplegado al plegar el visor. La primera
  lectura del canal seguro mostraba un aviso de ausencia mientras cargaba.
  En el candidato, un aviso de éxito bloqueaba el toque en un chat a 320 px
  y el título del carril se partía a 1440 px. A 390 px con sesión, el compositor
  se desplazaba 138 px al completar las consultas de la selección inicial.
- **Causas verificadas.** La bienvenida evaluaba el historial sin el
  detalle. Los botones desaparecían al completar sus lecturas. El
  historial inhabilitaba el campo durante la consulta. El diálogo de
  archivo no conectaba el cierre y el de renombrado escondía el estado
  recuperado al actualizar la revisión. El disparador del selector
  seguía inhabilitado durante una comprobación. Plegar el informe
  desmontaba su estado. El canal seguro confundía la falta de datos
  iniciales con una lectura resuelta. La suscripción a todo `QueryCache`
  notificaba a `ChatPage` al montar una consulta hija de ejecución.
  El aviso pasivo recibía eventos por encima del drawer. El título
  condensado a 22 px superaba el ancho entre sus dos controles.
  El catálogo inicial vacío activaba la advertencia de selección ausente
  y se añadía además un aviso de disponibilidad durante la lectura.
- **Corrección y prevención.** Confirmar el detalle antes de presentar el
  estado vacío. Restaurar el foco con la identidad y el ancla del chat.
  Mantener la edición durante la consulta e inhabilitar las acciones
  sobre resultados obsoletos. Mostrar el título vigente junto al
  borrador tras un conflicto. Distinguir carga de canal ausente y
  conservar el grupo al plegar el informe. Limitar la suscripción a las
  actualizaciones de la consulta de detalle del ámbito vigente. Probar
  con lecturas retenidas, Escape, conflicto HTTP 409, toque y cambio de
  ancho. Mantener el aviso pasivo visible sin interceptar el toque
  mientras el historial móvil esté abierto. Ajustar el título del carril
  a 20 px en escritorio con controles de 44 px. La elegibilidad pendiente
  usa progreso con nombre accesible. El catálogo inicial espera datos
  antes de informar que la selección está ausente.
  [Recibo](docs/evidence/nodia-client-editorial-nodia-ai-20261225.md).

- **Ajuste del 2026-12-27.** En Chromium a 320 × 568 px, después de
  llevar el compositor al pie, su borde inferior quedó en y=439 px.
  El botón de bloqueo de la barra móvil empezaba en y=421,75 px. La
  altura mínima fija de 72 px del historial del chat agotaba el espacio
  disponible y empujaba el formulario hacia la navegación.
- **Corrección y prevención.** Limitar el mínimo del área de mensajes
  según la altura del viewport móvil y conservar el desplazamiento de
  la página para alturas extremas. Repetir a 320 × 568 px con un chat
  vacío y uno con mensajes anteriores. El compositor quedó en y=412,44 px
  y el historial desplazó 4.605 px sin mover el formulario.
  [Comprobación](docs/evidence/nodia-client-editorial-nodia-ai-20261225.md#ajuste-de-historial-y-compositor--2026-12-27).

## CLIENT-UI-26 · Teacher perdía el foco durante búsquedas y cambios de capa

- **Detectado en QA local del 2026-12-25, base `c25b496e9317845493276a79`.**
  Al retener el GET de planes a 390 y 1440 px, el buscador perdía el foco
  y lo dejaba en `BODY`. En el asistente, el diálogo de salida enfocaba su
  contenedor e ignoraba Escape. La conversación de preparación seguía
  visible con `aria-expanded=false`. El diálogo de baja de tarjetas
  abría con foco en su contenedor y tampoco cerraba al pulsar Escape.
  Tras un 503 al calificar, el botón Reintentar aparecía con foco en
  `BODY`. La confirmación de una importación grande quedaba fuera de
  la vista y un aviso pasivo podía cubrir el pie al volver al editor.
  En móvil, un día del calendario medía 32,84 px de ancho. El lector sin
  conexión mostraba el tema claro del sistema con el preset oscuro elegido.
  La primera adopción de ese tema elevó de 2 a 110 las precargas del shell.
- **Causas verificadas.** El listado inhabilitaba la edición al resolver
  su propia búsqueda. Los diálogos carecían de un destino inicial de foco
  y su política de cierre no admitía Escape. El estado de plegado no
  gobernaba la visibilidad de la conversación. La calificación reemplazaba
  el control enfocado al mostrar el reintento. El pie de importación
  desplazaba sus acciones junto con toda la vista previa. La cuadrícula calculaba
  siete columnas en un área estrecha. El lector elegía colores por la
  preferencia del sistema sin leer la preferencia de Nodia. Importar el
  catálogo de presets desde la segunda entrada del build dividía el
  arranque de Client en módulos compartidos adicionales.
- **Corrección y prevención.** Mantener disponible el buscador y bloquear
  acciones dependientes de datos pendientes. Comprobar los destinos
  seguros, Escape y borradores. Enfocar Reintentar si el usuario sigue en
  la misma acción y mantener el pie disponible durante la importación.
  Mantener el layout de jornadas legible
  según el ancho útil y los controles de estado en el orden de lectura.
  Aplicar el modo y el preset compartidos al `:root` del lector estático
  a partir de los colores elegidos que guarda el shell. Conservar el
  tema del sistema cuando falta la preferencia y comparar las precargas
  de ambas entradas en la salida de Vite.
  [Recibo](docs/evidence/nodia-client-editorial-teacher-20261225.md).

## CLIENT-UI-27 · Nodia CV perdía el foco y el contexto de revisión

- **Detectado en QA local sobre `7de4b44b00eed99f22cc41f7`.** Al cambiar
  el idioma o descargar por teclado en el CV público con lecturas retenidas
  de 750 ms, el foco terminaba en `BODY` a 320, 390 y 1440 px. A 320 px con texto al
  200 %, el borde izquierdo de A− llegaba a −13 px. La confirmación de
  eliminar un perfil con sesión abría en su contenedor e ignoraba Escape
  a 1440 px. Al guardar una edición de perfil con sesión tras recuperar
  un conflicto, no se recuperaba el disparador de la fila. En el editor de LinkedIn móvil, al volver de la vista previa
  el cuerpo saltaba de 120 a 0 px de desplazamiento.
- En el candidato `e46538c1eb82f1ba33617d5d` a 1440 px, «Guardar y salir»
  desde la segunda página de CV guardados preservó el borrador con un 503
  y confirmó el reintento con 200. El editor quedó en Generar CV y omitió
  la lectura de la página 2. Al confirmar Despublicar, el disparador del
  detalle desaparecía, dejaba el foco en `BODY` y Escape quedaba fuera de
  la capa.
- **Causas verificadas.** La espera deshabilitaba el interruptor enfocado
  y el disparador al que regresaba el foco del menú de descargas. El mínimo fijo de la segunda columna de la barra pública
  consumía el ancho que necesitaba el grupo de tamaño. El diálogo de baja
  carecía de destino de foco inicial y no admitía Escape. La transición
  de la capa de carga a la de edición no conservaba el disparador durante
  la reconsulta. El cambio de vista de LinkedIn reiniciaba siempre la
  posición del cuerpo. Al guardar y salir, el host volvía a ejecutar
  la protección de borrador mientras el editor aún retenía el cierre.
  La publicación reemplazaba el disparador por el del nuevo estado.
- **Corrección y prevención.** Mantener enfocados los disparadores
  públicos mientras su activación está bloqueada. Dar a los controles
  una fila disponible según el ancho y el tamaño del texto. Recuperar
  el disparador del perfil tras la reconsulta o el encabezado tras
  confirmar su baja. Usar Cancelar como destino inicial y habilitar
  Escape. Guardar la posición del cuerpo por vista en LinkedIn. Comprobar
  los estados ocupados y las transiciones con teclado y lecturas retenidas.
  Aplicar la navegación autorizada por el diálogo sin entrar dos veces
  en su protección. Verificar el regreso a la página y la fila originales.
  Enfocar el control que corresponde al estado confirmado de publicación.
  [Recibo](docs/evidence/nodia-client-editorial-cv-20261225.md).

## CLIENT-UI-28 · Inicio móvil con sesión supera el presupuesto de bloqueo

- **Detectado en Lighthouse 13.5.0 sobre `1b88b002fd85b22f280b2843`.**
  Las tres corridas verificaron Inicio con catálogo autenticado. El
  TBT mediano pasó de 195 a 262 ms frente a la base. La puntuación
  móvil pasó de 66 a 63 y el LCP de 5,55 a 5,74 s. El escritorio
  conservó 97 puntos en ambos builds.
- **Atribución medida.** El LCP corresponde al encabezado de Inicio.
  La fase de render domina su tiempo. Hubo 3.093 bytes adicionales de
  JS comprimido y cero transferencias estáticas duplicadas. La muestra
  de CPU identificó trabajo de arranque y de generación de tema MUI.
- **Ensayo descartado.** Compartir la instancia de tema redujo su
  construcción a una llamada, sin una mejora repetible en el bloqueo
  ni recuperación del presupuesto. La brecha sigue abierta en el
  [Plan 37](docs/mvp/37-web-performance-implementation-plan.md#objetivos-y-condiciones-de-aceptación).
- **Reproducción del Plan 37 (2026-12-26).** El R2 exacto registró
  293, 290 y 291 ms de TBT móvil con sesión. El grafo del build
  confirma que la página de Inicio importa el panel de trabajo demo
  y sus selectores y diálogos también en la entrada autenticada.
  El dock móvil y el catálogo abren dos observadores cada uno sobre
  la misma consulta de autorización, aunque React Query deduplica la
  lectura HTTP. Son costes de arranque evitables de la ruta.
- **Medición intrusiva.** La traza R2 registra 88,2 ms directos de
  layout forzado por el verificador `inspect`. Leer `innerText` y
  `getClientRects()` dentro de la navegación altera el TBT. Para
  comparar candidatos se repite el R2 con un marcador pasivo y se
  valida la geometría fuera de la traza.
- **Corrección parcial verificada.** Inicio separa los módulos de demo
  y sesión y reutiliza la lectura de autorización dentro de su catálogo
  y su dock. La repetición final mide 682.306 → 654.614 bytes de JS y
  5,75 → 5,60 s de LCP en móvil con sesión. Su TBT es de 236 ms
  frente a 233 ms de R2. El objetivo de 200 ms sigue abierto.
  [Nueva matriz](docs/evidence/web-performance/home-session-2026-12-26.md#matriz-de-lighthouse).
- **Control técnico del corte.** ESLint reportó
  `react-refresh/only-export-components` en `routes/index.tsx`.
  La selección de Inicio se declaró como componente en el archivo
  que exporta el router. La extracción a `HomeRoute.tsx` restablece
  el límite de Fast Refresh. El lint pasa con la exclusión habitual
  de `nodia-client/.tmp`, cuyos fixtures preexistentes daban seis
  diagnósticos fuera del código fuente.
- **Continuación del Plan 37.** Tres auditorías nuevas del mismo
  artefacto `ea1fdbaf7e0b291c1893d30f` registran 236, 231 y 384 ms de
  TBT móvil con sesión. La traza del control mide 66,6 ms de montaje
  síncrono de React dentro de la respuesta de `/auth/me`. Una tarea
  posterior de layout del shell coincide con la primera solicitud de
  las fuentes de la barra superior. El montaje y el layout de fuentes
  se comprueban por separado.
- **TBT verificado dentro del presupuesto.** El montaje diferido
  saca el render de Inicio de la actualización síncrona de sesión.
  El candidato exacto registra 300, 169 y 164 ms de TBT móvil con
  sesión, con mediana de 169 ms. El control simultáneo registra
  298, 271 y 278 ms. El layout del shell y el resto de métricas
  móviles siguen en seguimiento. [Recibo](docs/evidence/web-performance/home-session-admission-2026-12-26.md).
  [Recibo](docs/evidence/nodia-client-editorial-closure-20261225.md#lighthouse-en-inicio).

## CLIENT-UI-29 · El paginador de Productos tenía un fondo más claro que la tabla

- **Detectado en QA local del 2026-12-26, rama `codex/compact-tables`.**
  En Productos a 1440 y 768 px con el preset Nodia oscuro, la tabla y
  el marco reportaban `rgb(26, 33, 43)`. El marco también reportaba
  `linear-gradient(rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.05))`
  en `background-image`. El degradado aclaraba el pie transparente.
- **Causa verificada.** El `Paper` de la tabla hereda la capa de elevación
  de MUI. Definir el color de fondo y quitar la sombra exterior deja
  activa la capa `--Paper-overlay`.
- **Corrección.** Fijar `background-image: none` en el marco compacto
  y en el contenedor de tabla para que ambos usen el fondo del preset.
- **Verificación.** Chromium comprobó en Productos que el marco y la
  tabla usan `rgb(26, 33, 43)` a 1440 y 768 px. El pie toma ese fondo
  del marco y la capa computada es `none`. En claro a 1440 px
  se conserva el fondo blanco del preset.
- **Prevención.** Verificar color y capa de fondo con el marco o el
  contenedor renderizados como `Paper` en `MUIProvider.test.tsx`.
  [CORE-09](docs/QA/Core.md#casos) coteja el paginador con las filas.

## CLIENT-UI-30 · La carga inicial mostraba la composición anterior

- **Detectado en Client sobre `722580aa5`.** En Negocios, los fallbacks
  compartidos declaraban radios de 12, 14 y 16 px. La cabecera de carga
  tenía sombra, un avatar de 54 px y dos huesos de botones. El directorio
  calculaba columnas por viewport en la carga y por ancho disponible
  en los resultados.
- **Causa verificada.** Los fallbacks de Negocios mantenían estilos y
  distribución propios. En catálogos Core, Boneyard recibía el vacío con
  su acción como hijo durante la primera carga. En Reservas y Finanzas,
  rectángulos genéricos sustituían tablas o tarjetas. Perfiles y versiones
  de CV usaban un `Paper` vacío de 168 px en escritorio y móvil.
- **Corrección.** Compartir superficie y retícula entre los resultados y
  su fallback. Los catálogos usan una tabla compacta o tarjetas de carga
  según el ancho. Los controles superiores conservan su sitio y quedan
  inhabilitados cuando dependen de la consulta.
- **Verificación.** Con respuesta retenida en Chromium, el directorio
  de Negocios conservó fondo, borde y ancho a 1440 px en oscuro y 390 px
  en claro. Durante una reconsulta mantuvo las tarjetas visibles.
  Productos mostró tabla o tarjetas según el ancho y mantuvo el pie
  fuera del carril desplazable.
- **Prevención.** Cotejar carga inicial y contenido con el mismo tamaño
  y preset. Probar la reconsulta con datos previos.
  [CORE-10](docs/QA/Core.md#casos).

## CLIENT-UI-31 · Inicio podía mostrar descripciones desactualizadas al volver

- **Detectado en Client sobre `722580aa5`.** Con el catálogo en caché y
  una descripción cambiada desde otro navegador, Inicio conservaba la
  versión anterior. La prueba de navegación reprodujo el dato anterior
  y falló con `expected "vi.fn()" to be called 1 times, but got 0 times`.
- **Causa verificada.** La consulta compartida del catálogo de autorización
  desactivaba `refetchOnMount`. La invalidación al guardar un módulo sólo
  llega a la caché del cliente que hizo el cambio. La API envía
  `Cache-Control: no-store`. Las lecturas principales de tienda y categorías
  de Ecommerce también reutilizaban una caché reciente de 30 segundos.
- **Corrección.** Inicio solicita el catálogo en cada montaje desde su
  propio observador. Tienda y categorías de Ecommerce revalidan al montar
  sus vistas. Las consultas de ruta conservan los datos previos durante
  la actualización.
- **Verificación.** La prueba de Inicio comprueba una lectura por entrada,
  datos previos visibles mientras llega la respuesta y la descripción
  nueva al volver por el historial. La de Ecommerce comprueba la tienda
  y categorías actualizadas al volver antes de vencer la caché.
  En el entorno local aislado con Client y Server sobre `722580aa5`
  y los cambios de Client, Edge guardó las dos descripciones de Usuarios
  (`PUT /api/v1/module/3`, 200). El navegador de GPT volvió desde Roles
  antes de cinco minutos y cargó el catálogo actualizado con
  `GET /api/v1/authorization/context` (200). La restauración de ambas
  descripciones también se reflejó al volver por el historial.
- **Prevención.** Verificar las consultas principales con datos recientes
  al volver a la ruta. [CORE-11](docs/QA/Core.md#casos).

## CLIENT-UI-32 · Ajustes de paneles y estados en Login, Negocios y Teacher

- **Detectado en la revisión local de Client.** Login mostraba sólo un
  divisor superior. Nuevo Negocio situaba Activo antes del nombre. En
  Negocios demo, Catálogo de Productos, Proveedores y Listas aparecían
  como renglones. El aviso de acceso de Facturas tenía esquinas redondeadas.
  En Punto de venta el medio seleccionado siempre usaba el mismo acento.
- **Causa verificada.** Login reutilizaba la columna de páginas públicas
  sin la superficie de panel. `BusinessModal` montaba el switch antes de
  los campos de texto. `DemoOverviewStats` daba sólo un divisor superior
  a cada métrica. `BusinessNotice` fijaba un radio propio. El estilo
  editorial de `MethodButton` escogía `palette.primary` para todo medio
  y omitía el fondo y el borde semánticos del estado sin seleccionar.
  En ambos modos editoriales, la prueba de los tres fondos distintos
  falló con `AssertionError: expected 1 to be 3`.
- **Teacher.** La vista previa de Mis planes conservaba radios en su
  marco exterior y en la superficie interior. `DemoRoutePreview` fijaba
  esos radios en sus estilos compartidos. El fallback de Calendario
  usaba la variante de página de `RouteLoader`, alineada al inicio y en fila.
- **Corrección.** Login, las tres métricas del Resumen demo y el aviso
  de Facturas adoptan el panel actual. Activo queda debajo de Descripción.
  El POS recupera los tonos de su paleta por medio de pago. Teacher
  aplica paneles rectos en Mis planes y centra el spinner y el mensaje
  en columna durante la entrada a Calendario.
- **Verificación.** Edge en demo local a 1573 × 909 en oscuro y 390 × 844
  en claro. Se comprobaron el marco de Login y Facturas, el orden de
  alta y edición, las tres métricas alineadas o apiladas y los colores
  distintos al elegir cada pago. Con el import de Calendario retenido,
  el grupo de carga quedó centrado en ambos ejes y dio paso al calendario.
  Pasaron las pruebas focalizadas de los flujos, ESLint y el build.
- **Prevención.** Comprobar los estados de carga y acceso restringido
  además de los datos visibles. En controles que identifican métodos,
  probar el contraste y la selección con el tema editorial activo.

## CLIENT-UI-33 · Buscador y ayuda de Impuesto en Proveedores

- **Detectado en el QA local.** Al escribir en la búsqueda aparecía
  un contorno blanco dentro del buscador. Filtro y búsqueda quedaban
  en la misma fila y el campo ocupaba el ancho sobrante. La explicación
  de Impuesto aparecía debajo del campo y alargaba la primera fila.
  Al llegar a Proveedores desde Productos en Edge, el contorno computó
  `2px solid rgb(255, 255, 255)`. La prueba de orden del filtro falló
  con `AssertionError: expected +0 to be truthy`.
- **Causa verificada.** La regla `:focus-visible` de `CatalogSurface`
  aplicaba el contorno de sistema al input nativo de `InputSearch`,
  además del subrayado de foco de MUI. El buscador crecía con flex y
  el filtro se montaba después dentro de esa barra. `ProviderModal`
  enviaba la ayuda de Impuesto como `helperText` en el estado válido.
- **Corrección.** El filtro va antes que la búsqueda y ocupa una fila
  propia. La búsqueda usa el ancho de 20 rem de los catálogos en
  escritorio y el ancho disponible en móvil. `InputSearch` estándar
  muestra el foco en el subrayado, con color de sistema en modo de
  contraste forzado. Impuesto abre su ayuda desde un icono junto a
  la etiqueta y mantiene los errores de validación bajo el campo.
- **Verificación.** En Edge, desde Productos, la búsqueda conservó
  subrayado de 2 px y quedó debajo del filtro. Midió 320 px en un
  viewport de 1573 px y 358 px en uno de 390 px, sin desborde.
  En Editar Proveedor, Tab y clic abrieron la ayuda. Escape cerró
  el tooltip y conservó el diálogo. El valor 101 mostró el error
  del impuesto. Pasaron 49 pruebas focalizadas, ESLint y compilación.

## CLIENT-UI-34 · Login omitía el selector de paleta y el padding de Volver al inicio

- **Detectado en la vista local sobre `890ffdcbc`.** En Edge a 1573 × 909 px,
  «Volver al inicio» tenía `0px` de padding en ambos lados y el encabezado
  carecía del botón «Elegir tema».
- **Causa verificada.** `BackButton` anulaba el padding de `ActionButton`.
  `PublicLayout` montaba únicamente el selector de idioma y el interruptor
  de modo. La prueba de Login reprodujo la ausencia de «Elegir tema».
- **Corrección.** `BackButton` usa el padding de `ActionButton`. El encabezado
  público monta el selector de paleta compartido entre idioma y modo.
- **Prueba y prevención.** Edge midió `16px` por lado a 320, 390 y 1573 px.
  En ES y EN comprobó el retorno del foco con Escape, la persistencia de
  paleta y modo por separado y la navegación a Inicio. La prueba de Login
  cambia ambos controles y conserva la misma instancia del SDK de Google.
  [QA de Core](docs/QA/Core.md#casos).

## CLIENT-UI-35 · El historial de una obligación quedaba debajo de Desactivar

- **Detectado en producción sobre `1020e54c`.** Al abrir el menú de una
  obligación activa, Desactivar aparecía antes de Ver historial de
  movimientos. La prueba con flecha abajo desde Actualizar recibió el
  foco en `finance:deactivate` cuando esperaba `finance:movement_history`.
- **Causa verificada.** `FinanceTable` montaba la acción de historial
  después del cambio de actividad en el mismo menú.
- **Corrección.** El historial se monta entre Actualizar y la acción de
  cambiar la actividad. Conserva el mismo destino y filtro de obligación.
- **Prueba y prevención.** La prueba navega con flecha abajo desde Actualizar
  y abre el historial con Enter. Pasaron 17 pruebas de Finanzas. Edge confirmó
  el orden a 1440 y 390 px y abrió Movimientos desde la demo móvil.

## CLIENT-UI-36 · La importación OCR ocultaba la vista previa y la consola

- **Detectado en producción sobre `1020e54c`.** Las imágenes se reducían
  a una miniatura de hasta 64 px de alto. Durante la consulta de proveedores,
  la zona de carga aún invitaba a seleccionar un original. La selección de
  IA aparecía como cuatro campos y no había consola a la derecha en reposo.
- **Causa verificada.** El importador montaba el lector de archivo dentro
  del botón de carga, usaba un indicador de 12 px junto al texto y sólo
  mostraba `AnalysisConsole` debajo de la configuración al comenzar el
  análisis. El selector se componía localmente.
- **Corrección.** El desplegable de NodiaAI recibe la selección de OCR.
  El importador anuncia la carga inicial de proveedores y muestra la vista
  previa de una imagen o los datos del PDF. Mantiene visible la consola.
- **Prueba y prevención.** Pasaron los 65 casos del importador. Edge verificó
  la consulta de proveedores retenida, arrastre de imagen, vista previa de
  160 px y retorno de foco del selector con Escape. La consola quedó a la
  derecha a 1573 px y debajo a 390 px. El recorrido usó respuestas simuladas
  y registró cero peticiones de análisis o mutación.

## CLIENT-UI-37 · Facturas separaba los totales y las cantidades desplazaban el carrito

- **Detectado en producción sobre `1020e54c`.** Facturas mostraba los
  totales bajo la barra de búsqueda y un desplegable de ayuda junto a ellos.
  Las filas repetían el texto Activo. En Edge a 1573 px, el buscador quedó en
  `y=397.47` y el resumen en `y=452.03`. En POS a 390 px y 110 %, al pasar
  de 1 a `1000000,123`, el subtotal se movió 37 px y el renglón creció 26 px.
- **Causa verificada.** El resumen de Facturas se montaba fuera de la barra
  de tabla y la celda colocaba punto y texto después del código. El selector
  de cantidad recalculaba su ancho con cada cambio de dígitos y compartía
  con el subtotal una fila flexible que admitía saltos de línea.
- **Corrección.** Los totales visibles van entre el buscador y Nueva factura
  cuando hay espacio. Se retira la ayuda desplegable y se muestra el estado
  a la izquierda del código con texto al enfocar o pasar el puntero. El
  carrito reserva el espacio de la cantidad y adapta el subtotal al ancho.
- **Prueba y prevención.** Pasaron 62 pruebas de Facturas y POS. En Edge se
  comprobó la barra y el carrito de 320 a 1573 px y con ampliación hasta
  200 %. El subtotal conservó su posición al incrementar a `2147483646,123`
  a 390 px y 110 %, y a 1573 px y 200 %.
- **Carga en Facturas.** A 600 px, la segunda línea del resumen desplazaba
  4,03 px el inicio del área de resultados porque su separación superaba el
  espacio reservado. Con 8 px entre líneas y 52 px de reserva, el área
  conservó su posición al liberar la consulta en los cinco anchos probados.
  La paginación y la búsqueda por código mantuvieron sus totales exactos.

## CLIENT-UI-38 · Las asignaciones estiraban las filas de Usuarios

- **Detectado sobre `1020e54c`.** En Edge a 1440 px y modo claro, una fila
  con 9 roles y 12 módulos medía 1121 px de alto. Contenía 22 etiquetas,
  incluida la del estado. Activo e Inactivo usaban `rgb(0, 0, 0)`.
- **Causa verificada.** `renderAssignments` montaba una etiqueta por cada
  relación en un contenedor que pasaba a nuevas filas. `renderStatus`
  forzaba `text.primary` para ambos estados.
- **Corrección.** La tabla y la tarjeta muestran recuentos que abren el
  listado completo de roles o módulos. El estado usa verde o rojo con
  texto, icono y contraste adaptado a la paleta.
- **Prueba y prevención.** Edge verificó 9 roles, 12 módulos y devolución
  de foco con Escape al cambiar de ancho. La fila midió 65 px a 1440 px
  y la tarjeta 303 px a 390 px. El contraste mínimo medido fue 4.80:1.
  La cobertura de Client comprueba los listados y la recuperación del foco.

## CLIENT-UI-39 · Los switches de conexión de IA tenían la pista desalineada

- **Detectado sobre `1020e54c`.** En Edge, con API key apagado y Agentic
  encendido, la raíz de ambos switches medía 44 px. A 1440 px en claro y
  390 px en oscuro, el centro de la pista quedaba 3 px debajo del pulgar.
- **Causa verificada.** `StyledFormControlLabel` fijaba 44 px de alto mínimo
  en `.MuiSwitch-root` y `SwitchWrapper` repetía la regla en móvil. MUI
  expandía la pista y mantenía el pulgar en su posición nominal.
- **Corrección.** La etiqueta conserva el alto táctil de 44 px y el switch
  usa la geometría propia de MUI.
- **Prueba y prevención.** Edge midió pista de 14 px, pulgar de 20 px y
  centros alineados en ambos tamaños. La etiqueta activa su control y
  cerrar sin guardar conserva las opciones. Una prueba de Client cubre
  la etiqueta y un modo deshabilitado por catálogo.

El importador, los indicadores de Facturas, el carrito y el formulario de
proveedores cambian de presentación. Se conservan las capacidades y los
contratos de IA publicados. La validación visual usó datos sintéticos y no
ejecutó inferencias.

## CLIENT-UI-40 · El POS demo ocultaba el producto recién creado sin stock

- **Detectado el 2026-12-29.** En el candidato local sobre `0d06c929a`,
  el producto creado desde Productos apareció en su catálogo. Al abrir
  Punto de venta en el mismo negocio, el selector mostró sólo el producto
  de control con saldo 2. Buscar el nombre exacto del producto nuevo mostró «No hay
  productos disponibles para mostrar. Revise el catálogo y su disponibilidad.»
  Edge reprodujo el resultado a 390 px en ES y 1440 px en EN. Las dos
  variantes registraron cero solicitudes a la API.
- **Causa verificada.** El alta conserva los valores iniciales del Plan 94
  §51, con control de stock, saldo 0 y venta con saldo cero deshabilitada.
  `usePosCatalog` pasaba `sellable_stock_eq: true` al lector local, que
  excluía ese registro antes de paginar. La escritura en IndexedDB sí se
  completaba.
- **Corrección.** El selector demo muestra los productos activos del
  negocio y anuncia los agotados que no se pueden añadir. La lectura de
  cuenta y la validación de stock al preparar y confirmar la venta
  conservan su contrato.
- **Prueba y prevención.** La regresión de `PosProductCatalog` falló al
  buscar la opción antes del cambio y pasó con el lote de 60 pruebas de
  catálogo, POS y ventas locales. Edge en las dos variantes confirmó el
  alta, la búsqueda, el aviso al recorrer con teclado y la persistencia
  tras recargar. En una segunda pestaña se repuso el stock en ES o se
  habilitó la venta con saldo cero en EN. Ambos cambios habilitaron la
  opción y permitieron añadir una sola unidad. El otro negocio quedó fuera
  y no hubo solicitudes API. Los perfiles de prueba se descartaron.
  El build y la suite completa de Client pasaron con 4.280 pruebas en
  562 archivos. ESLint pasó al excluir los fixtures locales de `.tmp`.
  [Caso NEG-DEMO-11](docs/QA/Negocios.md#casos).

## CLIENT-UI-41 · La foto guardada sólo aparecía en el editor demo

- **Detectado el 2026-12-29.** En Edge a 1440 px, un producto de prueba
  creado con PNG recuperó la imagen al reabrir el editor tras recargar.
  Su fila en Productos, la opción del POS y la línea del carrito
  presentaron cero elementos `img`. La traza registró cero solicitudes API.
- **Causa verificada.** IndexedDB persistía la foto normalizada como
  `Blob`. El formulario usaba `getDemoProductImage`, pero la lectura
  paginada omitía la foto y el POS sólo pintaba la URL de una imagen
  autenticada.
- **Corrección.** La lectura local entrega el `Blob` de las fotos de la
  página o selección solicitada. La miniatura, el visor y el POS muestran
  la foto. Las URLs se revocan al reemplazarlas o desmontar la vista.
- **Prueba y prevención.** Edge a 390 y 1.440 px comprobó el alta,
  la reapertura, la ampliación con teclado, el reemplazo por WebP y el
  rechazo de un archivo inválido. El selector y el carrito mostraron la
  foto nueva tras guardar en otra pestaña y conservaron el producto tras
  retirarla. Los perfiles aislados no hicieron peticiones a la API.
  Pasaron las 1.204 pruebas de Negocios y demo, el build y el lint sin los
  fixtures locales de `.tmp`. [Caso NEG-DEMO-05](docs/QA/Negocios.md#casos).

## CLIENT-UI-42 · La revisión de una oferta ocultaba o duplicaba acciones y estados

- **Detectado sobre `4576d16b9`.** En Tecnologías por confirmar, el
  checkbox de una sugerencia estaba deshabilitado. «Añadir experiencia»
  abría un modal y «Marcar para estudiar» dejaba la sugerencia fuera del CV.
  La prueba de selección directa falló con `nodiaCv:invalid_draft_review`.
  «Confirmar cambios» con evidencia del perfil dejaba «Por confirmar».
  Con un aporte escrito se mostraban «Con evidencia» y «Confirmada por ti».
  Al pulsar «Editar con IA» en un CV guardado, el selector aparecía
  después del editor Markdown y su vista previa.
- **Causa verificada.** Client habilitaba el checkbox sólo para el perfil
  o una declaración previa. Server rechazaba un nombre de la lista de la
  oferta cuando faltaba esa declaración.
  La revisión guardaba los hechos elegidos, pero carecía de una marca
  de confirmación por requisito. La fila mostraba siempre el estado del
  análisis y agregaba un segundo estado si había un aporte escrito.
  El editor guardado montaba el selector como hermano posterior de todo
  el editor Markdown.
- **Corrección.** Guardar en la revisión las tecnologías marcadas de la
  oferta e incluirlas en Habilidades técnicas. Presentar una sola etiqueta
  para la evidencia confirmada y conservar la confirmación de hechos
  vinculados por requisito. Montar el selector de IA bajo la cabecera del
  CV guardado y devolver el foco al cancelar.
- **Prueba y prevención.** La regresión del selector falló en la base por
  el orden del DOM. Edge comprobó la revisión a 390 y 1.440 px con HTTP
  simulado, teclado y toque. Chromium verificó el selector a 320 px en
  ES oscuro y 1.440 px en EN claro. Los tests comprueban la confirmación
  tras el guardado, la selección aplicada y el orden con retorno de foco.
  La integración HTTP con PostgreSQL comprobó la habilidad en el texto
  extraído del PDF y la confirmación al archivar y reabrir el borrador.
  [Casos CV-05 y CV-21](docs/QA/nodiaCV.md#casos).

## CLIENT-UI-43 · El editor de perfil mostraba dos divisores al pasar de sección

- **Detectado en el editor de Nodia CV.** Entre el último ítem de
  Experiencia laboral y el encabezado de Proyectos se veían dos reglas.
- **Causa verificada.** `ProfileCollectionEditor` dibujaba el borde
  inferior de cada ítem, incluido el último. La sección siguiente
  añadía su propio borde superior.
- **Corrección.** Mantener la regla entre ítems y usar la cabecera
  siguiente como separador al cambiar de sección.
- **Prueba y prevención.** Edge verificó a 320 y 1.440 px que el ítem
  intermedio conserva un borde inferior de 1 px, el último tiene 0 px
  y la sección siguiente conserva su borde superior de 1 px.
  [Caso CV-24](docs/QA/nodiaCV.md#casos).

## REL-024 · El recambio de Nodia CV podía perder preferencias del perfil

- **Detectado al simular la promoción sobre `f7815e090`.** La petición
  de tecnologías del Client desplegado falló con `nodiaCv:invalid_draft_review`.
  Su actualización de perfil omitió los interruptores que debían seguir
  en `false`. El análisis del contrato detectó además que el esquema
  estricto de idiomas del Client anterior rechaza campos nuevos en una traducción.
- **Causa verificada.** El Client anterior omite `placements` al aplicar
  tecnologías y descarta los campos desconocidos del perfil. Server
  exigía un destino nuevo y reemplazaba los valores de visibilidad omitidos.
- **Corrección.** Conservar los interruptores omitidos por idioma e ID del
  ítem. La respuesta HTTP expone la visibilidad del stack traducido en
  `translated_include_main_stack` para que el esquema de idioma anterior
  mantenga su forma. El cliente actual rehidrata ese dato y envía los
  destinos explícitamente. El payload anterior conserva su selección en
  un stack activo cuando el nombre ya figura en perfil o aporta evidencia.
- **Prevención.** Cubrir conjuntamente el Client desplegado y el candidato
  al preparar actualizaciones de formato. Las regresiones verifican la
  preservación de los interruptores, la respuesta de idiomas y la validación
  de destinos con ambos formatos.

## REL-012 · La prueba de LinkedIn asumía un prefijo de API fijo

- **Detectado el 2026-12-18.** La CI de producción V1 en `3f55e6d7f`
  esperaba `/api/v1/nodia-cv/profiles/…/linkedin-content` en el mock de
  Axios. Recibió `/nodia-cv/profiles/…/linkedin-content` y no activó el CD.
  [Integración fallida](https://github.com/oscarvalenzuela25/Nodia/actions/runs/50233027141/job/154927865463).
- **Causa verificada.** `apiPath` deja una ruta relativa al prefijo
  cuando `VITE_API_URL` ya termina en `/api/v1`. La prueba fijó la forma
  que corresponde a una base sin prefijo. El conflicto afecta la
  aserción del mock, con el mismo destino HTTP en ambas configuraciones.
- **Corrección.** La prueba de recuperación de guardado cubre ambas
  formas de URL base y comprueba el `PUT` y la lectura posterior con la
  misma sesión. La corrida focalizada de V1 reprodujo primero el fallo
  con una base prefijada y luego pasó las 13 pruebas.
- **Prevención.** Los tests de transporte deben comprobar ambas formas
  cuando fijan el prefijo o derivar la ruta de la configuración del
  test cuando su propósito es comprobar otra garantía. Antes de
  promover Client, reproducir la forma de la configuración pública que
  afecte al flujo, con valores sintéticos y sin credenciales.

## REL-013 · La siguiente entrega ya estaba integrada cuando falló la anterior

- **Detectado el 2026-12-18.** La V2 estaba en `development` tras el
  [PR #256](https://github.com/oscarvalenzuela25/Nodia/pull/256)
  cuando la CI de producción detuvo la V1. Una nueva promoción desde
  ese estado habría incluido V2 en la primera entrega.
- **Corrección.** Revertir la integración V2 en `development` y corregir
  sólo la prueba del corte V1. Conservar la rama de V2 y su evidencia
  para la promoción posterior.
  [PR #258](https://github.com/oscarvalenzuela25/Nodia/pull/258).
- **Regla preventiva.** En entregas separadas, la CI puede validar la
  siguiente rama en paralelo. Integrar la siguiente a `development`
  después del recibo de publicación y el smoke del corte anterior.

## REL-014 · La salida de LinkedIn aceptada incluía marcadores internos

- **Detectado el 2026-12-18.** Acerca de EN de Luna quedó `ready` con
  marcadores como `[fact-1]` en el texto para copiar. La prueba ES
  devolvió `generation_invalid_output`; el recibo confirmó el cierre
  y la causa concreta del rechazo quedó indeterminada.
- **Causa verificada de los marcadores.** El contrato pedía IDs de
  evidencia, pero el flujo aceptaba esos identificadores dentro de
  `value`. La validación del objeto no comprobaba el texto para copiar.
- **Corrección y prevención.** Fijar el idioma y la forma del objeto
  en el prompt. Reservar los IDs internos para sus metadatos y comprobar
  el texto que recibe el usuario en su idioma, además del estado del
  recibo y su cierre. Verificar la limpieza con un caso que incluya los
  marcadores observados.
  [QA real de la corrección](docs/evidence/nodia-cv-linkedin-v2-real-20261218.md#qa-real-de-la-corrección).

## REL-015 · Codex no inicializó SQLite con el disco raíz del laboratorio lleno

- **Detectado el 2026-12-18.** Codex devolvió `SQLITE_FULL` antes de
  admitir una generación. El perfil ya estaba en el volumen de QA
  y `/tmp` y `/var/tmp` seguían en el disco raíz sin bloques
  disponibles.
- **Corrección verificada.** Los servicios de QA usaron directorios
  temporales del volumen aislado y confirmaron la sesión y la
  elegibilidad del modelo. El ensayo de entrega también comprobó las
  dependencias del worker contra el lock al reutilizar la VM histórica.
- **Regla preventiva.** Verificar el espacio del perfil y de los
  directorios temporales visibles al proceso. Verificar las
  dependencias del candidato antes de iniciar sus servicios en un
  laboratorio reutilizado. Conservar el aislamiento de credenciales
  y retirar los recursos de la ronda.
  [Reanudación de OpenAI Agentic](docs/evidence/nodia-cv-linkedin-v2-real-20261218.md#reanudación-de-openai-agentic).

## REL-001 · Historiales divergentes al promover a producción

- **Detectado el 2026-12-13.** `development` en `5deecdaa4` y
  `master` en `b81eddaf2`. La simulación `git merge-tree --write-tree`
  devolvió código `1` y 188 archivos en conflicto.
- **Causa confirmada.** Las ramas tenían 81 y 132 commits exclusivos,
  respectivamente. Su ancestro común era `4ff848bfb`. La línea de
  producción había recibido promociones directas con historial propio.
- **Corrección.** Reconciliar el `master` exacto en una rama desde
  `development`, validar los contratos de ambos lados e integrar por
  PR a `development`. Añadir a CI la validación de origen para los
  PR dirigidos a `master`. La prueba de la condición aceptó
  `development` del repositorio y rechazó una rama de trabajo y un fork.
- **Regla preventiva.** Simular el merge antes de abrir la promoción.
  Resolver divergencias en `development` y conservar el historial con
  un merge commit. La CI debe acreditar la revisión que se va a fusionar.

## REL-002 · Configuración de npm dentro de un artefacto publicable

- **Diagnóstico previo.** `development` seguía versionando
  `nodia-client/.npmrc` y `nodia-db/.npmrc` para instalar preferencias
  compartidas. El control del archivo de fuentes rechaza esos archivos
  con `source_credentials_file_denied`. El commit `8158e6eca` corrigió
  el caso en la línea de producción.
- **Corrección.** Usar `npm ci --install-links` en los consumidores
  y conservar la prueba que busca archivos `.npmrc` versionados.
- **Regla preventiva.** Pasar las opciones públicas del instalador como
  argumentos. Verificar el árbol de fuentes y el paquete sellado en CI.

## REL-003 · Inventario de systemd al reconciliar verificadores

- **Diagnóstico previo.** El verificador de `development` incorporó
  el pin exacto de Ecommerce. El de `master` ya validaba las extensiones
  de Nodia CV instaladas. Elegir íntegro cualquiera de los dos lados
  deja fuera una extensión registrada. El rechazo observado para
  Ecommerce fue `installed_service_changed_or_overridden`.
  [Primer intento de CI](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49037381778/attempts/1).
- **Corrección.** Conservar ambos contratos de inventario, sus huellas y
  las pruebas sobre permisos, bytes e identidad del servicio.
- **Regla preventiva.** Probar las extensiones por separado y juntas al
  modificar la admisión del VPS. El operador histórico tiene huellas
  propias. Una reconciliación de código conserva la evidencia de la
  intervención original. La suite Linux verificó 277 casos, incluido
  el inventario con Ecommerce y Nodia CV simultáneamente.

## REL-004 · Promoción con un runtime de Gemini sin acreditación

- **Diagnóstico previo.** El árbol Git de `nodia-gemini-microservice`
  de la promoción es `2997d06be8c116be445daa831875e5c8728fd5cc`.
  En `master` y en el origen de la adopción productiva de Nodia CV es
  `39aee4bccd178dbf1403460763eec5a1b2024ab8`.
- **Causa confirmada.** `development` integra el candidato de chat por
  SDK. CD exige que la atestación de Gemini corresponda al árbol
  exacto y que su prueba SDK corresponda a la imagen activa. Un árbol
  distinto produce `unmanaged_runtime_change_requires_coordinated_rollout`.
  Ejecutar localmente el selector de CD sobre la reconciliación
  `7c17446e2` con la atestación del último CD exitoso reprodujo ese
  rechazo. Con `master` como control, el selector aceptó la línea
  base. [Último CD confirmado](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49056748640).
  El [Plan 119](docs/mvp/119-gemini-agentic-tool-calling-plan.md#4-entregas-y-primer-pendiente)
  conserva la calificación y adopción pendientes.
- **Resolución pendiente.** Acreditar el runtime exacto y su
  compatibilidad en el flujo coordinado, o acordar una promoción que
  preserve el árbol ya acreditado. CI de aplicación por sí sola
  no autoriza esa adopción.
- **Regla preventiva.** Antes de fusionar una promoción, comparar sus
  árboles de runtime con los recibos de producción. Exigir la
  atestación exacta para todo runtime que cambia.

## REL-005 · Pruebas de Server sin políticas generadas

- **Detectado antes de corregir.** En un worktree limpio, Vitest
  devolvió `Cannot find module '../nodia-ai-runtime/config/runtime-policy.json'`
  y `ENOENT` para `nodia-ai-tools/config/common-schema.json`.
- **Causa y solución.** Las pruebas se ejecutaron antes de generar los
  assets que consume Server. Usar el build normal o `npm run prepare:chat`
  para preparar el entorno de esas pruebas. Tras el build aprobaron 834
  pruebas unitarias en el ensayo focalizado, con una omitida.
- **Regla preventiva.** Ejecutar la preparación en worktrees limpios
  antes de correr suites que lean esos assets. Mantener los archivos
  generados fuera de Git.

## REL-006 · Plazo agotado en OCR conversacional de Gemini

- **Diagnóstico.** El flujo de facturas mostró `nodia_ai:outcome_unknown`
  en dos etapas distintas. En planificación, el plazo venció después
  de consultar proveedores y antes de registrar la solicitud de
  extracción. En PDF, el planificador llegó a cerrar con ACK y la
  extracción venció después de que el proveedor abriera la respuesta
  HTTP 200 y enviara datos parciales. Un control sin streaming hacia
  el proveedor agotó el mismo plazo antes de recibir cabeceras.
- **Corrección verificada.** El [PR #226](https://github.com/oscarvalenzuela25/Nodia/pull/226)
  resuelve en Server el nombre explícito dentro del negocio y fija la
  identidad para la extracción. El ensayo real completó la planificación
  y el OCR de PNG en Carbon, Agentic y Medio. La extracción de PDF
  sigue pendiente. [Recibos de laboratorio](docs/evidence/gemini-runtime-pr225-validation-20261213.md).
- **Regla preventiva.** Registrar por separado los permisos, los
  terminales y los ACK de planificación y extracción. Validar cada
  formato original con un borrador y valores cotejados. Después de
  un timeout posterior al despacho, conciliar el intento y conservar
  el resultado remoto desconocido sin reenviar.

## REL-007 · Notificación de React Query después de finalizar la prueba

- **Diagnóstico previo.** La CI del PR #227 reportó
  `ReferenceError: window is not defined` en
  `AgenticLoginModal.test.tsx`. Las 4.001 pruebas de Client
  pasaron. Vitest rechazó la ejecución por una excepción no capturada
  en el temporizador de `notifyManager` que llamó a React sin DOM.
  [Log del primer intento](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49160630699/job/151228645404).
- **Corrección.** La suite usa un `QueryClient` por caso y limita
  sus notificaciones a microtareas mientras está montada. Desmonta
  la interfaz, cancela las lecturas, limpia sus cachés y restaura el
  planificador. Los dos cambios de estado controlados por la prueba
  esperan a React mediante `act`.
- **Regla preventiva.** Cerrar consultas, suscripciones y cachés de
  prueba dentro del ciclo de vida del DOM. Mantener activada la
  detección de excepciones no capturadas.

## REL-008 · Renovación del recibo SDK de Gemini

- **Diagnóstico previo.** El recibo CV del árbol `39aee4bc` quedó
  desactualizado tras reiniciar el mismo contenedor. El verificador
  devolvió `gemini_cv_attestation_generation_changed`. La imagen,
  la época OAuth, el ID del contenedor y las cuatro huellas de
  material coincidían con el recibo. El comando de primera instalación
  rechazaba reutilizar un perfil, helper o recibo existente.
- **Corrección.** El operador incorpora `renew-cv` para comprobar el
  recibo previo por SHA-256 y renovar la imagen con el perfil existente.
  La validación del candidato ocurre antes de restaurar el tráfico.
  Si falla el cambio y ambas identidades siguen verificables, se
  conserva el candidato y se acredita la generación restaurada.
- **Regla preventiva.** Antes de promover un árbol Gemini, cotejar
  sus recibos con la generación actual. Una renovación exige volver
  a observar esa generación y preservar el perfil y la evidencia
  previa. Validar el estado otra vez con el bloqueo de despliegue
  antes de cambiar la imagen.

## REL-009 · CORS del portal de autenticación

- **Detectado el 2026-12-14.** Con el release `3174db6ad`, el API
  respondió 204 al preflight de login y refresh desde
  `https://nodia-tools.cv` sin `Access-Control-Allow-Origin`. Las mismas
  peticiones desde `https://nodia-1ge.pages.dev` recibieron el encabezado.
- **Causa confirmada.** El API activo sólo reconocía el origen de Pages
  entre los dos portales. El despliegue de la aplicación conserva la
  configuración del VPS. El origen del editor DB queda fuera de auth.
- **Corrección preparada.** El aprovisionamiento acepta una lista de
  orígenes HTTPS exactos y conserva los defaults históricos con un solo
  origen. Siete pruebas de configuración y tres del verificador externo
  pasaron localmente. CI ejecuta ambas suites. Queda pendiente aplicar
  el valor en el VPS y verificar la sesión desde el portal.
- **Regla preventiva.** Antes de cerrar el alta de un portal, probar
  preflight y refresh anónimo con CORS exacto para cada origen de
  autenticación. Comprobar también el rechazo de un origen externo.
  [Procedimiento](ops/production/README.md#origen-del-login-del-portal).

## REL-010 · Nodia DB quedó rezagado después de una CI verde

- **Detectado el 2026-12-14.** La CI del commit `3174db6ad` produjo el
  artefacto de Nodia DB. El dominio público seguía en `b81eddaf2`. La
  publicación manual de [49407269637](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49407269637)
  llevó el marcador público a `3174db6ad`.
- **Causa confirmada.** El flujo de DB sólo se disparaba automáticamente
  en desarrollo. Además, el filtro de CI comparaba el push anterior.
  Si una nueva revisión sin cambios de DB reemplazaba al candidato
  pendiente, el candidato anterior quedaba obsoleto.
- **Corrección.** Un disparador independiente valida la CI exitosa de
  master y envía sólo el candidato vigente a Pages. CI compara los
  cambios con el marcador público para recuperar candidatos rezagados.
  Las pruebas cubren el push posterior de documentación, los candidatos
  obsoletos y el dominio canónico con un marcador atrasado. El smoke
  HTTPS cotejó 53 archivos del build público `3174db6ad`.
- **Regla preventiva.** Comparar con lo publicado antes de omitir un
  candidato de producción. Acreditar la entrega en el dominio público
  con los bytes del artefacto exacto.
  [Procedimiento](ops/ci/nodia-db/README.md#operación).

## REL-011 · El laboratorio de inventario no podía iniciar Facturas

- **Detectado el 2026-12-16.** [CI del PR #251](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49955760942/job/153978946194)
  falló en `business-ecommerce-inventory.integration.mjs` para `d79230057`
  con `UnknownDependenciesException` al resolver `InvoiceOcrDraftsUseCase`
  en el índice 4 del constructor de `SaveCashInvoiceUseCase`.
- **Causa confirmada.** El laboratorio registra el caso de uso compilado sin
  importar `InvoiceModule`. Su lista explícita de proveedores no incluía la
  dependencia introducida por los borradores manuales.
- **Corrección verificada.** El laboratorio registra el proveedor real de
  borradores. Pasó la integración de inventario contra PostgreSQL 16 aislado,
  incluida la confirmación OCR histórica y sus garantías de stock.
- **Regla preventiva.** Al cambiar la dependencia de un caso de uso, buscar
  dónde se registra de forma explícita y ejecutar el arranque de esos
  laboratorios con las clases compiladas.

## REL-020 · Palabras partidas en la tabla financiera de Market

- **Detectado el 2026-12-17.** En el piloto de Ecommerce basado en
  de5fe251d, la tabla de conciliación partió «Fila», «Contabilización»,
  «Reembolso» y «Coincide» dentro de las palabras a 1.440 px.
- **Causa confirmada.** Las celdas usaban overflow-wrap: anywhere. El
  tamaño intrínseco de las columnas incluía esos saltos de emergencia.
- **Corrección.** FinanceLedger aplica overflow-wrap: break-word en las
  celdas. El cálculo del ancho mínimo intrínseco conserva las palabras.
- **Regla preventiva.** Al ajustar tablas, comprobar palabras completas,
  desplazamiento local con teclado y tarjetas sin desbordar la página.
  [Prueba en el navegador de GPT](docs/features/nodia-ecommerce/implementation/verification-and-rollout.md#legibilidad-de-la-tabla-de-conciliación).

## REL-021 · Guardar categorías pierde el primer clic después de Escape

- **Detectado el 2026-12-18.** En el worktree del piloto desde de5fe251d,
  se añadió Aceites al borrador de atún en el formulario de categorías.
  Tras Escape, Guardar estaba habilitado y el primer clic dejó el
  diálogo abierto con el cambio pendiente.
- **Causa confirmada.** El navegador de GPT detectó el backdrop invisible
  de MUI sobre Guardar después de que el selector se cerrara. El
  SelectMultipleInput seguía interceptando el puntero durante la salida
  animada de su Popover. Con una opción seleccionada tras filtrar, una
  segunda comprobación confirmó que Guardar se deshabilitaba al
  reiniciar el filtro, durante el plazo local previo a la consulta.
  Se descartaron los cambios de reproducción.
- **Corrección.** El Popover cerrado deja de recibir el puntero durante
  la transición. Guardar conserva la protección durante una consulta
  activa o una escritura y permite guardar mientras se reinicia el
  texto de búsqueda antes de iniciar una consulta.
- **Regla preventiva.** Probar Escape, retorno de foco y un único clic
  inmediato, tanto con búsqueda como sin ella.
  [Prueba en el navegador de GPT](docs/features/nodia-ecommerce/implementation/verification-and-rollout.md#guardado-de-categorías-al-cerrar-el-selector).

## REL-022 · La carga de categorías interrumpe el tecleo

- **Detectado el 2026-12-18.** En el navegador de GPT, al escribir
  «Aceites» seguido en la búsqueda del selector de categorías del atún,
  sólo entró «A». El campo perdió el foco y se deshabilitó durante la
  carga. La ficha siguió en borrador.
- **Causa confirmada.** SelectMultipleInput usaba loadingOptions para
  deshabilitar el campo de búsqueda. La primera letra activaba ese
  estado desde la espera de la búsqueda remota y el campo dejaba de
  recibir las siguientes pulsaciones.
- **Corrección.** El editor activa `searchWhileLoading` para aceptar cambios
  durante la búsqueda. La lista
  anuncia la carga y conserva las protecciones contra seleccionar opciones
  pendientes. Una regresión con una consulta pendiente verifica que se
  pueda seguir escribiendo y luego guardar tras Escape.
- **Regla preventiva.** Probar pulsaciones sucesivas y continuidad de
  foco con resultados pendientes en selectores de búsqueda remota.
  [Prueba en el navegador de GPT](docs/features/nodia-ecommerce/implementation/verification-and-rollout.md#tecleo-continuo-en-la-búsqueda-de-categorías).
- **Al integrar `development`.** La prueba de categorías falló con
  `Unable to find role="menuitem" and name "Despensa"`. El selector
  editorial representa los resultados con `role="option"` dentro del
  `listbox`. El texto, el foco y el estado de carga llegaron al punto
  de selección. Se actualizó la consulta al rol vigente y pasaron las
  tres pruebas de `categoryAssignment.test.tsx`, incluida la selección
  y el guardado tras Escape.

## REL-023 · El panel de Entrega no podía leer ubicaciones activas

- **Detectado en la integración del 2026-12-18.** La nueva consulta
  administrativa de ubicaciones de Entrega respondió HTTP 403
  MODULE_ACCESS_REQUIRED en PostgreSQL descartable.
- **Causa confirmada.** La ruta de ubicaciones era nueva y faltaba
  registrarla en la política HTTP de Negocios. El permiso de gestión de
  tienda del controlador seguía vigente.
- **Corrección.** Se añadió la ruta exacta a la política HTTP de Negocios.
  La integración comprobó gestión limitada al negocio de la tienda,
  rechazo sin permiso y exclusión de ubicaciones inactivas.
- **Regla preventiva.** Probar los endpoints nuevos con los guards
  completos y un actor sin privilegios globales.
  [Verificación de Entrega](docs/features/nodia-ecommerce/implementation/verification-and-rollout.md#pantalla-entrega-y-horarios-por-zona).

## REL-016 · Un aviso de Sileo intercepta el primer clic en Conciliación

- **Detectado el 2026-12-21.** En el navegador de GPT con el piloto
  basado en `b5204b25d`, el primer clic en Ver diferencia y Ver
  liquidación dejó visible la lista. Los botones estaban habilitados.
- **Causa confirmada.** El registro de eventos del navegador mostró
  el cuerpo expandido de una notificación pasiva de Sileo como
  destino del puntero sobre ambos botones. En una repetición sin
  ese aviso, Ver liquidación abrió el detalle al primer clic.
- **Corrección.** Conciliación permite que el puntero atraviese
  la descripción de los avisos pasivos. El encabezado y los
  avisos con acciones conservan su interacción.
- **Regla preventiva.** Probar los dos detalles con un aviso
  superpuesto y una sola activación. Comprobar escritorio,
  tarjetas móviles y la entrada por teclado.
  [Prueba en el navegador de GPT](docs/features/nodia-ecommerce/implementation/verification-and-rollout.md#primer-clic-en-los-detalles-de-conciliación).

## REL-017 · El selector Disposición no abrió con clic en una recepción

- **Detectado el 2026-12-21.** En el navegador de GPT, con el piloto
  basado en `b5204b25d`, el selector Disposición de Registrar recepción
  conservó `aria-expanded="false"` tras dos intentos de clic. La opción
  Reintegrar a stock apareció al abrir el selector con Enter y se
  completó la devolución.
- **Causa confirmada.** A 597 px, el aviso pasivo «Movimiento de
  posventa registrado» ocupaba el centro del selector habilitado y
  recibía el clic. El selector permanecía cerrado.
- **Corrección.** Los avisos sin acciones dejan pasar el puntero mientras
  está abierto Registrar recepción. El aviso permanece visible.
- **Regla preventiva.** Probar un solo clic con el aviso superpuesto.
  Comprobar la recepción en móvil y que Escape devuelva el foco al
  selector y conserve la cantidad.
  [Verificación del primer clic](docs/features/nodia-ecommerce/implementation/verification-and-rollout.md#primer-clic-de-disposición-en-registrar-recepción).

## REL-018 · El aviso de cotización intercepta Solicitar reembolso

- **Detectado el 2026-12-21.** En el navegador de GPT a 597 px, con el
  piloto basado en `b5204b25d`, «Cotización lista para confirmar»
  ocupó el centro de «Solicitar reembolso». El botón estaba habilitado
  y el primer clic dejó abierta la revisión. Enter envió la solicitud.
- **Causa confirmada.** La comprobación bajo el puntero identificó
  el aviso pasivo de Sileo como destino del clic sobre el botón.
- **Corrección.** La revisión de la cotización aplica la misma regla de
  puntero que Registrar recepción. El aviso pasivo sigue visible y
  deja pasar el clic. El diálogo conserva la interacción de los avisos
  con acciones.
- **Prueba.** En el navegador de GPT a 597 px, un clic en la zona del
  botón cubierta por el aviso registró una sola solicitud de reembolso.
  [Verificación](docs/features/nodia-ecommerce/implementation/verification-and-rollout.md#primer-clic-de-reembolso-y-mensaje-de-sku-suspendido).

## REL-020 · Las notas de interfaz alteraron fichas firmadas

- **Detectado el 2026-12-27, base `0d06c929a`.** `npm --prefix nodia-server
  run knowledge:check` devolvió `{"task":"AI-06","error":"approval_hash_mismatch"}`.
- **Causa verificada.** Dos notas de la interfaz de Finanzas quedaron en el
  cuerpo aprobado de las fichas de categorías y obligaciones, revisión 5.
  Sus aprobaciones siguen vinculadas al cuerpo de esa revisión.
- **Corrección.** Registrar los recorridos en el
  [Plan Client 24](docs/mvp/24-personal-finance-client-plan.md#identificador-sugerido-e-historial-de-obligaciones--2026-12-27)
  y su evaluación en el índice de Finanzas. Se restauró el cuerpo aprobado.
- **Prueba y prevención.** `knowledge:check` pasó con 48 documentos y 50
  fragmentos. `git diff --exit-code` confirmó ambas fichas idénticas a la base.
  Las notas de interfaz se documentan en el plan y el índice cuando el
  contrato firmado sigue vigente. Verificar el corpus al cambiar sus fuentes.

## REL-019 · El bloqueo de reintegro aparece como error de consulta

- **Detectado el 2026-12-21.** Resolver inspección con un SKU suspendido
  devolvió HTTP 409 `INVENTORY_NOT_ELIGIBLE`. El diálogo mostró
  «No se pudo consultar el inventario. Inténtalo de nuevo».
- **Corrección.** Para la posición suspendida, Server conserva HTTP 409
  y `INVENTORY_NOT_ELIGIBLE` y devuelve un mensaje específico. Market
  explica la suspensión y ofrece reactivar el inventario o elegir Dar
  de baja.
- **Prueba.** El diálogo conservó la cantidad y la disposición. La
  unidad siguió en inspección hasta reactivar el SKU. El siguiente
  reintegro registró un solo movimiento.
  [Verificación](docs/features/nodia-ecommerce/implementation/verification-and-rollout.md#primer-clic-de-reembolso-y-mensaje-de-sku-suspendido).

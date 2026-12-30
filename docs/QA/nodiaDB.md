# QA de Nodia DB

La suite verifica el editor autónomo desde sus entradas habituales y sirve
como contrato de paridad entre el legado y el candidato de Nodia.
[Plan 120](../mvp/120-nodia-db-migration-plan.md) ·
[Fixtures sintéticos](../../ops/lab/nodia-db/README.md).

## Entorno y preparación

1. Registrar el SHA de cada aplicación, el build, la URL, el navegador y el
   tamaño de ventana. El legado de referencia es `92882d5`.
2. Ejecutar como visitante con perfiles desechables. Usar dos orígenes
   distintos para probar un traslado. Usar una carpeta de laboratorio y
   separar su respaldo de cualquier archivo que se vaya a sobrescribir.
3. Generar los fixtures con el laboratorio de Nodia DB. Usar estado de
   navegador limpio para rutas, dialectos y almacenamiento. Mantener el
   mismo perfil para verificar recarga, permisos, borradores e identidad.
4. Comprobar que la edición, persistencia, importación y exportación
   funcionan con los estáticos servidos y sin servicios de aplicación.
   Para lectura histórica, usar respuestas interceptadas y datos
   sintéticos. Registrar por separado un broker ya operativo si se acredita.

## Casos

La columna de resultado define la aceptación del candidato. Cotejar cada
fila con el legado y registrar sus límites en el recibo de la ronda.
DB-01 registró las rutas del shell y el subconjunto de preferencias de
P11. Completar P01 y P11 con documentos y DBML en las fases que los
implementan. [Recibo DB-01](../evidence/nodia-db-frontend-shell-20261212.md).
DB-02 cubre P02, P03 y la reapertura de documentos en P01. Para una
regresión de traslado, usar un ZIP válido y otro truncado. Repetir el
válido y forzar un conflicto entre pestañas antes de aplicar. Verificar
recuperación de permiso con una carpeta sintética y salida portable en
un segundo origen. [Recibo DB-02](../evidence/nodia-db-local-storage-transfer-20261212.md).
DB-03 registra los recorridos P04–P08 y controles de preferencias con
el editor abierto. Para la regresión de DBML, comprobar guardado con
autosave apagado, salida de campo, errores con posición y deshacer en
un lote. [Recibo DB-03](../evidence/nodia-db-editor-dbml-20261212.md).
DB-04 registra P09 y P10. La regresión de importación aborta la primera
lectura del worker y reintenta con el mismo archivo. La ronda de
exportación revisa la descarga desde Archivo y la validez en los
consumidores de prueba. [Recibo DB-04](../evidence/nodia-db-formats-20261212.md).
DB-05 cubre P12, P13 y la pérdida de red en la pestaña abierta.
En un perfil nuevo, servir el build y comprobar que el worker controla
la pestaña y que el caché de herramientas contiene los assets públicos
con huella del manifiesto. Cortar la red antes de abrir Archivo, DBML
o el recorrido por primera vez. Importar, corregir SQL inválido, aplicar,
deshacer, rehacer, guardar, volver al inicio, reabrir por historial y
descargar formatos y respaldo. Repetir con un recurso alterado durante
la preparación. El fallo debe mostrar un reintento y el aviso debe
desaparecer cuando la preparación termine correctamente.

### DB-UI-06 · formatos y recuperación offline

- P09. Desde portada y Archivo, bloquear el recurso diferido de Formatos
  en un perfil limpio. Comprobar posición y título de la ventana durante
  carga, error y reintento. Usar Escape y volver a la portada con otra
  carga pendiente. Soltar la respuesta y comprobar que no aparece otro
  diálogo. Repetir a 390 y 1440 px y comprobar el ajuste a 320 px.
- P09. Usar archivo y texto, error del worker y SQL corregido. La revisión
  recibe el foco si sigue en el envío, y conserva el foco que la persona
  haya movido. Confirmar anexar y reemplazar por separado. Cerrar durante
  el análisis y comprobar que se conserva el esquema activo.
- P10. Recorrer las cuatro familias de exportación y los tres formatos de
  datos de prueba. Desplazar una vista previa larga mediante teclado y
  comparar el texto completo copiado y descargado. Forzar rechazo de copia
  de PNG y comprobar una sola descarga alternativa. Repetir tras cambiar
  de formato mientras la escritura sigue pendiente.
- P13. Verificar preparación silenciosa en la primera visita. Ante
  un recurso de prueba truncado, comprobar el aviso, el foco, el estado
  anunciado y el reintento por teclado. Confirmar el control del worker
  y la presencia de sus recursos antes de cortar la red en la pestaña.
- Rendimiento. Alternar base y candidato a 390 y 1440 px con 100 y 500
  tablas. Registrar apertura, revisión, vista previa y selección por
  teclado con el mismo perfil. Medir la precarga offline aparte en
  contextos limpios con el worker activo.

### DB-UI-07 · comparación y reversión de la entrega

- En P10, partir con el editor reabierto y el lienzo estabilizado.
  Medir por separado la apertura, el primer estado visible de
  preparación y el JSON pintado. Registrar estilos, cantidad
  de tablas y cámara. Comprobar que el texto es prefijo del
  archivo y que las acciones de salida quedan fuera de Tab
  hasta que existe un resultado válido.
- En P01, retrasar el módulo y abortar la primera solicitud.
  Comprobar que el marco de recuperación a dos líneas conserva
  su posición cuando cambia de error a reintento. Salir con otra
  solicitud pendiente y confirmar que el resultado tardío queda
  descartado.
- En P03, servir el candidato, su base y el candidato de nuevo
  en el mismo origen aislado. Reabrir las mismas copias por
  URL. Cotejar revisión, ID, referencias, cámara, preferencias
  y bytes del archivo. Confirmar también que reaparece lo
  editado durante la reversión.
- Probar el artefacto empaquetado, con su marcador y MIME. Separar
  los resultados del transporte HTTPS local, la emulación de las
  reglas de Pages y el proveedor real. El recibo identifica qué
  variantes de accesibilidad usan árbol AX, zoom de navegador,
  dispositivo o lector interactivo.

En la [ronda de adopción](../evidence/nodia-db-editorial-adoption-20261223.md)
se contrastó el marcador de Pages con el SHA, run e intento de CI.
La prueba de lector registró por separado locuciones y foco.
El ensayo de reversión alternó los dos paquetes de CI en el
mismo origen. Para Exportar con 500 tablas se midieron el primer
cuadro, la disponibilidad de Formato y la reapertura.

### Cierre de diagramas densos

- En P07, encuadrar 100 y 500 tablas. Comprobar que la vista general
  conserva su posición, títulos y trayectorias de FK. Ampliar hasta
  leer los campos y volver a encuadrar. Comprobar que seleccionar,
  enfocar y localizar una tabla permite inspeccionar sus campos.
  Seleccionar varias y entrar en el modo de relación para comprobar
  que aparecen los puntos de enlace. Guardar, recargar y cotejar
  la cámara y el contenido.
- En P10, abrir Exportar por teclado después de recargar el fixture de
  500 tablas. Medir la primera apertura y la reapertura por separado.
  Preparar JSON, desplazar la vista previa, descargar el documento
  completo y comprobar el retorno del foco a Archivo. Repetir a 390
  y 1440 px con la misma cámara y el mismo número de relaciones.
- Comparar el lienzo y las capas con la referencia de Portafolio.
  Revisar claro y oscuro, etiquetas largas, contraste, recorte y
  posición de modo, idioma y paleta. El cierre visual de este plan
  usa Chrome de escritorio y un viewport móvil con tacto emulado.

### Regresión de paridad del lienzo

1. Abrir un JSON histórico con coordenadas negativas, decimales y
   relaciones que apunten a tablas de ambos lados. Verificar que el
   encuadre inicial incluye el esquema cuando falta cámara. Comparar
   coordenadas e IDs al exportar. Repetir con cámara explícita y
   confirmar la vista tras recargar.
2. Seleccionar una tabla con el puntero y con teclado. Comprobar
   relaciones incidentes resaltadas, relaciones ajenas atenuadas y
   edición disponible explícitamente desde la tabla o Estructura.
   Plegar columnas sin relación, bloquear y desbloquear, arrastrar,
   enlazar por columna y deshacer. Verificar las anclas en los dos
   estilos de conector.
3. Buscar una columna, alternar Estructura y DBML y confirmar la
   edición de campos desde la fila expandida. Repetir en escritorio,
   tablet y móvil. Arrastrar una tabla plegada, una expandida y una
   columna. Comprobar que la fila sigue al puntero y las vecinas
   muestran el hueco antes de soltar. Probar autodesplazamiento y
   cancelar con Escape o soltando fuera. Verificar un solo deshacer
   por movimiento y reordenar con el menú. Comparar el orden guardado
   y las coordenadas al reabrir. Mantener vista y selección al cambiar
   de tema.
4. Descargar JSON desde el documento. Validar con el lector histórico
   y reimportar en el candidato. Incluir algún color abreviado, una
   anotación con ID de texto y una relación compuesta. Verificar la
   recuperación de extensiones y la conservación de una edición
   realizada en el archivo proyectado.
5. Mostrar y ocultar Estructura desde el botón superior izquierdo del
   lienzo con puntero y teclado. Comprobar que la cabecera conserva
   el título y estado y que el foco vuelve al botón. Acceder a
   Archivo, Añadir y Vista desde las barras flotantes. Verificar
   iconos, tooltips, descripción de descarga y exportación, y el
   atajo de guardado. Ajustar el esquema en escritorio y móvil y
   verificar que los controles caben y las tablas encuadradas quedan
   por encima de las barras inferiores.
6. Pulsar un botón de navegación y usar su flecha de teclado desde
   el lienzo. Comparar el desplazamiento y las coordenadas de la
   tabla seleccionada. Mantener Espacio y arrastrar desde una tabla.
   Verificar los tooltips, la vuelta al modo anterior y las teclas
   propias de un campo de texto o diálogo.
7. Con una copia de laboratorio, abrir con permiso de lectura y
   rechazar la escritura. Comprobar que el snackbar largo cabe en
   móvil. Cerrar el aviso, seguir editando y descargar el borrador
   desde Archivo. Verificar que el destino sigue intacto y
   reaparece el aviso si se rechaza otro guardado. Otorgar permiso
   con Autorizar y guardar y comprobar que se escribe la última
   revisión y se actualiza el estado de la cabecera.

[Verificación del candidato](../evidence/nodia-db-editor-parity-20261213.md).

### Regresión del lienzo editorial

- Ejecutar el [procedimiento de DB-UI-04](../mvp/124-nodia-db-editorial-ui.md#db-lienzo)
  con 100 y 500 tablas, en ajuste completo y recorte de detalle. Repetir
  desplazamiento por ambos ejes, zoom y movimiento de una tabla con FK
  desde el mismo punto de cámara. Registrar tareas largas, intervalos entre
  cuadros y entidades montadas frente al total del documento.
- Probar una nota larga con rueda y teclado. La nota recibe el
  desplazamiento mientras tiene contenido desplazable o foco. El fondo
  del lienzo conserva el zoom con rueda. Retener el foco de un nodo o
  vínculo al cambiar el recorte y conservar las conexiones que lo crucen.
- Girar de 390 px en retrato a 675 × 390 px. Verificar el dock completo,
  incluyendo búsquedas, niveles de zoom y encuadre. Repetir el cambio de
  composición a 479 y 480 px de lienzo con y sin Estructura.
- Comparar JSON, SVG, PNG, JPEG y PDF con una entidad fuera de cámara.
  Verificar coordenadas, campos, FK compuesta y color histórico. Política
  de medida y resultados en el [QA editorial](../evidence/nodia-db-editorial-canvas-20261223.md).

### Regresión de modales y editor

- DB-UI-05. Medir desde Enter hasta la primera pintura de Más acciones,
  Opciones, Buscar y Añadir tabla. Usar el mismo diagrama con 100 y
  500 tablas a 390 y 1440 px en ambos builds. Verificar límite de
  30 resultados y foco en el campo elegido. Las descripciones del dock
  conservan su relación accesible y dejan pasar el puntero hacia los
  controles vecinos.
- DB-UI-05. Desde Opciones, guardar un ancho de tabla fuera de 160–640 px.
  Comprobar foco, borrador y mensaje. Corregir, fallar una escritura de
  preferencias y reintentar en el mismo diálogo. Desde Más, cancelar
  distribución y corte, confirmar uno y volver con Deshacer. Si se elimina
  el elemento que abrió el diálogo, probar Deshacer desde el control que
  recibió el foco. Rechazar el portapapeles del navegador y pegar desde el
  portapapeles interno.
- DB-UI-05. Diferenciar carga fría y reapertura de DBML. Bloquear el
  módulo, reintentar por teclado y descartar una respuesta tardía tras
  salir. Probar error de parser y recuperación conservando el borrador.
  Abrir Biblioteca con DBML activo y verificar sólo lectura y retorno.
  Probar guardado manual, deshacer, rehacer y recargar.
- DB-UI-05. En relación, vista y tipo compuesto, quitar una fila central
  con teclado. Verificar el foco en una fila vecina y los valores
  asociados a cada identidad. En el catálogo, fallar su escritura y
  reintentar. Comparar resultados por ventana en el
  [recibo del editor](../evidence/nodia-db-editorial-workbench-20261223.md).

- P01/P11. Desde Mantenimiento, fallar la precarga y la descarga
  inicial del chunk de Workspace en el preview estático. Reintentar
  por teclado y retener la respuesta. Comprobar que el panel conserva
  posición y alto. Volver a Mantenimiento antes de recibir la respuesta.
  Adelante abre la portada con la preferencia anterior.
- P02/P04. Fallar un guardado preventivo antes de Nuevo diagrama.
  Reintentar y abrir Biblioteca. Elegir la fila del archivo activo y
  comprobar que conserva la misma instancia, Deshacer y el foco al
  salir. Recargar después de guardar, con autosave activo e inactivo,
  y verificar nombre, contenido y preferencia.
- P03/P09. Desde Guardar copia, elegir otra carpeta y cancelar.
  Comprobar que siguen activos el archivo y el borrador anteriores.
  Al actualizar una revisión de respaldo tras un conflicto, elegir
  de nuevo antes de aplicar. Probar plantilla entre orígenes y que
  el aviso de éxito mantiene libres las acciones.
- P12. En el build sin broker, registrar que no se solicita un gist.
  Importar la copia de recuperación y reabrir sin el identificador
  histórico en la URL. Simular el broker en un perfil separado para
  comprobar reintento, timeout y procedencia exportada.

- P02/P03. En Biblioteca, comprobar el vacío real con el buscador activo.
  Con documentos guardados, una consulta sin resultados muestra su aviso.
  Simular un fallo de lectura en el origen local. Reintentar y comprobar
  que se recupera el listado o el documento. Retener un refresco de
  carpeta y verificar que las filas conservan posición y siguen montadas.
- P04. Desde Detalles del documento, forzar un fallo de escritura local.
  Comprobar un aviso de error, el nombre pendiente intacto y las acciones
  alcanzables. Reintentar, recargar y comparar nombre, tablas y relaciones.
  Revisar los mensajes en ES y EN a 320 y 1440 px.

- P02/P03/P04/P07. Abrir Más acciones con Enter y recorrer con flechas,
  Inicio y Fin. Comprobar icono, atajo y salto de acciones deshabilitadas.
  Probar la primera y última fila de Biblioteca con scroll y cambio de
  ancho. Cerrar con Escape y comprobar el retorno del foco. Un clic
  fuera cierra el menú sin activar un control del fondo.
- P04/P07. En Buscar, verificar el nombre de campo completo con una opción
  larga, una consulta sin resultados y Enter sobre un resultado. Comprobar
  que la selección enfoca el campo en el lienzo. Escape cierra primero
  la lista y luego el diálogo. En el popover de un campo, probar descarte
  con Escape y volver a abrir para aplicar un cambio.

- P02/P04/P07/P08. Abrir Estructura por teclado a 599 × 675. Filtrar
  tablas, desplazar la lista y seleccionar texto en el filtro. Pasar
  a 600 px y volver a 599 px con el panel abierto. Comprobar la misma
  selección, foco y scroll. En escritorio, Tab puede salir del panel.
  En móvil, Escape devuelve el foco al disparador y libera el scroll
  de la página. Repetir el cruce con un borrador DBML sin aplicar y
  con un viewport visual reducido para el teclado. Identificar la
  emulación en los resultados.
- P02/P03. En Mis diagramas, filtrar y desplazar una biblioteca de
  laboratorio con rueda en escritorio y gesto táctil en móvil.
  Comprobar que cabecera y pie permanecen disponibles. Abrir Cambiar
  nombre y verificar una sola atenuación visible. Cancelar y comprobar
  foco en la acción de la fila y búsqueda conservada. Cambiar entre
  599 y 600 px con el buscador enfocado y cerrar con Escape.

- P02/P03/P04/P10. Abrir Crear diagrama, Renombrar, Editar campo
  y Generar datos de prueba. Verificar los anchos pequeño, medio
  y grande. A 320 × 568 y 390 × 675, desplazar el cuerpo con
  gesto táctil y repetir con rueda en escritorio. Confirmar que
  el encabezado y el pie permanecen accesibles, que los títulos
  nombran las secciones y que el lienzo conserva su posición.
  Reducir sólo el viewport visual con el último campo de Editar
  campo enfocado. Comprobar el borrador, el anillo de foco, el
  espacio seguro y las acciones. Registrar si se usa emulación
  o teclado del dispositivo.
- P02/P03. Recorrer el modal con Tab y Mayús+Tab. Probar botón de
  cierre, Escape y fondo con retorno al disparador. Retener una
  escritura de laboratorio durante Crear diagrama. Intentar
  cierre y segundo envío por teclado, puntero y formulario.
  Comprobar una sola escritura y reabrir el documento guardado.

- P03/P04/P07/P09. Editar una tabla, conservar un comentario y un
  color de prueba y escribir el nombre de otra tabla. Aplicar y verificar
  el error visible junto al pie, el foco y el borrador intacto. Corregir
  el nombre, aplicar de nuevo y reabrir para comprobar los valores.
  Abrir Eliminar, revisar objeto y consecuencia y pulsar Enter con
  Cancelar enfocado. Repetir activando Eliminar de forma explícita.
  Verificar el foco posterior y un único Deshacer. Repetir en la
  biblioteca con un fallo temporal y reintentar sobre el mismo documento.
- P03/P09. Provocar un conflicto de guardado entre dos pestañas del
  laboratorio. Conservar el borrador desde la confirmación y comprobar
  el retorno al diálogo de origen. Confirmar después Descartar y
  recargar y comprobar la versión guardada. En una importación sobre
  un diagrama, cancelar Reemplazar y confirmar que sigue disponible
  la revisión. Reemplazar explícitamente y comprobar Deshacer.

- P04/P05/P07. Abrir una tabla en Estructura y verificar la separación
  de nombre, campos y acciones. Verificar el borde de la muestra con
  un color igual al fondo en ambos temas. Abrir un JSON con `#AbC` y
  comprobar que la muestra proyecta `#aabbcc`. Durante la vista previa,
  comprobar que el lienzo y el historial conservan el valor anterior.
  Confirmar el nuevo color en la muestra y comprobar un único Deshacer,
  el color histórico exacto y su recuperación al recargar. Registrar
  por separado los eventos automatizados y las acciones en la paleta
  nativa.
- P04/P05/P06. En un diálogo con FormColor, introducir `#12z` y
  pulsar Aplicar. Verificar el mensaje asociado, el foco y el borrador.
  Corregir a `#1a2b3c80`, revisar la muestra RGB y cancelar. Repetir
  con Aplicar y recargar para comprobar el valor con transparencia.
  Al editar otro atributo, conservar un token histórico sin cambiarlo.
  Vaciar el campo para recuperar el color del tema. En el catálogo de
  tipos, repetir con la eliminación de una fila anterior a la histórica.
- P05/P07. Arrastrar desde un punto de una columna hasta el encabezado de otra
  tabla. Comprobar ambas puntas de cada fila de destino, salir, volver
  y soltar en un punto. Repetir con Escape y comprobar que no quede
  armado el origen. Verificar el ciclo de dos activaciones y el tooltip
  de datos de la columna.

- P02/P03/P04/P07. Elegir Archivo local y comprobar nombre sugerido,
  cambio de título, nombre personalizado y vuelta a la sugerencia.
  Crear tablas desde Estructura y desde la barra del lienzo. Comprobar
  una columna id INTEGER con PK en ambos flujos, editarla y deshacer
  el alta en un solo paso. Arrastrar desde el encabezado del lienzo y
  mover el mismo nodo con las flechas desde el foco. Seleccionar la tabla
y comprobar que el icono y el inicio del nombre conservan su posición.
Abrir una tabla
  en Estructura y revisar el color, el asa deshabilitada de un campo y
  las acciones +. Crear comentario, índice y restricción única. Confirmar
  que el panel de índices aparece con su primer índice.

- P02/P03/P07. Con guardado automático desactivado, editar un diagrama y
  elegir Nuevo diagrama en sus acciones. Verificar el estado guardado,
  cancelar con Escape y comprobar que vuelve el foco. Crear otro
  documento y reabrir el original para comprobar la edición. En carpeta,
  denegar y conceder escritura desde ese control. Ante la denegación o un
  conflicto, verificar que siga el borrador en el editor. En biblioteca,
  pulsar el borde interior de la tarjeta y el botón de tres puntos por
  separado. Verificar la navegación, el menú y el retorno de foco.
- P04/P07. Abrir Buscar con suficientes entidades para que el listado
  rebase el diálogo. Seleccionar con clic y teclado a 1573 y 390 px.
  Comprobar el borde del lienzo con puntero y con foco de teclado, el
  control circular de Estructura, el relleno de 6 px de los índices y el
  movimiento de un campo desde el asa. Cotejar las cinco marcas del
  selector y el motor mostrado junto al título en un documento.

- P01/P02. Abrir la portada con y sin cabecera. Comprobar destino, tooltip
  y teclado del enlace al portal, el orden Mis diagramas/Vista y la
  ausencia de Cabecera en el menú. Abrir y cerrar Crear con X y Escape y
  verificar el foco. Crear en el navegador con dos motores y abrir la
  selección de carpeta. Probar a 320–390 px un formulario con scroll.
- P03/P09/P10. Abrir los modales de biblioteca, importar por archivo y
  texto, revisar un error y corregirlo. Verificar que sigue el mismo
  borrador. En un documento, contrastar anexar/reemplazar. Abrir
  exportación y generación de datos, y comprobar que la salida sigue
  disponible con escalado y tema claro/oscuro.
- P04–P07. Abrir los diálogos del documento y entidades. Editar color
  desde el selector y con hexadecimal. Guardar otro atributo de una tabla
  histórica con ancho propio y comprobar que el ancho persiste. Desde
  Estructura, modificar propiedades de un campo y de un índice compuesto,
  verificar el orden de columnas y probar el movimiento por teclado. El
  fondo cuadriculado llega al borde, responde al desplazamiento y al zoom,
  y se oculta entero con la preferencia existente.
- P08. Alternar Estructura y DBML con teclado. Revisar que el número de
  línea y el texto siguen alineados al desplazar o redimensionar. Copiar
  texto inválido, verificar que permanece sin aplicar y abrir el panel
  Problemas. Corregirlo, aplicar, deshacer y reabrir el diagrama.

| Caso | Recorrido por la interfaz | Resultado que debe comprobarse |
| --- | --- | --- |
| P01 · Inicio y rutas | Abrir `/` en perfil limpio. Verificar fondo de puntos hasta los bordes. Iniciar el recorrido, avanzar, retroceder, cerrar con Escape y reiniciar. Accionar un control resaltado en el inicio y otro en el editor. Crear un diagrama genérico y uno PostgreSQL. Abrir rutas de diagrama, plantilla, mantenimiento, 404 y un ID desconocido. Probar recarga, Atrás y Adelante. | Las rutas válidas conservan documento y estado. El recorrido destaca controles reales, permite usarlos y restaura el foco al cerrar. Un ID ausente o una ruta inválida tiene recuperación visible. Las opciones de motor coinciden con el alcance validado. |
| P01 · Tour en la primera visita | Abrir `/` con un perfil limpio. Avanzar, cerrar con Escape, recargar y reiniciar desde **Recorrido del editor**. Repetir con un diagrama ya guardado, con presentación y con enlace compartido. Bloquear el script de Driver.js en un perfil limpio y restaurarlo antes de recargar. | La portada arranca en el paso de creación y conserva los tres destinos. Escape devuelve el foco y la recarga deja disponible el inicio manual. La biblioteca existente, la presentación y el enlace no lanzan el recorrido. El fallo de carga no consume la primera visita. |
| P02 · Mis diagramas | Abrir Mis diagramas junto al selector de modo. Probar drawer de altura completa, paneles plegables, scroll independiente y retorno de foco. Crear, buscar por título/archivo/motor, abrir, renombrar, duplicar y borrar una copia tras confirmar. Cambiar de diagrama con cambios pendientes y volver. Recargar con autosave activo y desactivado. | La búsqueda abarca ambos orígenes y se conserva al redimensionar. Identidades y destino estables. Duplicar asigna una identidad nueva. El original sobrevive si falla la copia. Borrador y estado de guardado son verificables. |
| P03 · Almacenamiento y traslado | Crear y abrir en navegador y en carpeta. Abrir el archivo sin permiso, reautorizar y modificar una copia de laboratorio. Simular cambio externo, error de escritura y baja confirmada. Exportar el ZIP de datos guardados. Importarlo en un origen nuevo y repetir. Ensayar reversión. | Los permisos se piden por gesto. El destino anterior se conserva si falla una escritura. Se recuperan diagramas y plantillas compatibles. Un conflicto se muestra antes de reemplazar. Firefox y Safari disponen de navegador + archivo de intercambio si falta el selector. |
| P04 · Tablas, campos y motores | Crear `accounts` y `orders`. Editar campos, orden, PK, NN, UNIQUE, índice y constraint compuesta, comentarios, default y autoincremento donde aplica. Duplicar, plegar, bloquear y borrar un campo referenciado. Cambiar de motor. | Cambios atómicos, diagnóstico de tipos y referencias coherentes al borrar, deshacer y rehacer. Las opciones no aplicables dependen del dialecto. |
| P05 · Relaciones y disposición | Crear una FK desde el lienzo y una compuesta desde inspector. Cambiar cardinalidad, dirección, color y acciones referenciales. Ejecutar autodetección dos veces y autolayout. Alternar curva/ortogonal. | La FK mantiene orden de pares y extremos válidos. No duplica por reintento. El layout y el conector siguen el estado visible. |
| P06 · Elementos del modelo | En PostgreSQL, crear enum, tipo o dominio, nota, área y vista. Configurar un join y una condición. Consultar diagnóstico y vista previa de consulta. Reabrir y comprobar contenido. | El modelo, geometría y proyecciones conservan su significado. La creación de vistas se verifica separada de la importación SQL. |
| P07 · Interacción | Probar pan, zoom, ajustar, selección múltiple, snap, ancho de tabla, búsqueda global y detalle desde el canvas. Usar `Ctrl/Cmd+K`, flechas, Enter y Escape. Mover/reordenar con teclado y puntero. Deshacer, rehacer y consultar Timeline. | Lienzo e inspector permanecen coordinados. Los controles equivalentes por teclado y toque conservan el efecto. Timeline representa la sesión activa. |
| P08 · DBML vivo | Abrir con `Alt+E`. Editar texto válido e inválido y aplicar por blur/guardar. Renombrar con IDs existentes, cambiar entre documento y borrador con una carga pendiente y deshacer el lote. | El texto inválido conserva el modelo y presenta línea/columna. Una edición válida actualiza sólo la proyección DBML y conserva el resto del documento. Un resultado obsoleto queda descartado. |
| P09 · Importar | Importar JSON, .ddb, DBML y DDL por archivo/pegado según motor y menú. Probar anexar, reemplazar y archivo que falla validación. Para Oracle, abrir por formato histórico. | El efecto visible coincide con lo confirmado. El origen queda intacto ante error. Comparar referencias, tipos y restricciones después de cada conversión; registrar diferencias por dialecto. |
| P09 · Pegar desde un agente | Abrir **Importar esquema** desde portada y editor. Activar el modo de agente con teclado, editar y copiar la solicitud. Simular un fallo del portapapeles. Pegar el DBML válido e inválido de la muestra, revisar el destino, confirmar el alta, recargar y reabrir. Exportar DBML y guardar una segunda iteración por separado. | Se eligen DBML y texto y el foco pasa al campo. Las instrucciones se pueden seleccionar si falla la copia. Una referencia inválida conserva el borrador. Sólo el guardado confirmado crea el diagrama. Reemplazar solicita confirmación y la segunda versión conserva el original. [Recorrido verificado](../features/nodia-db/intercambio-con-agentes/tickets/NOD-006-verificar-recorrido-con-codex.md#evidencia-y-relevo). |
| P10 · Exportar | En un esquema pequeño, exportar SQL, JSON, DBML, Mermaid, Markdown, PNG, JPEG, SVG, PDF y los generadores de ORM. Copiar PNG. Generar datos SQL/JSON/CSV para una selección de tablas. | El archivo se descarga y resulta usable en su lector. La vista, el tipo y la estructura corresponden al alcance del formato. Se conservan cantidades, escapes y límites de generación comprobados. |
| P11 · Preferencias | Cambiar idioma, preset y modo con inspector o DBML abierto. Desde una página de Client, elegir otro preset y modo y entrar a DB por el acceso y por URL directa. Cambiar el modo en DB y volver al portal. Probar recarga, preferencia histórica, cookie inválida, override por URL y ventanas de 320 a 1440 px. | El título usa marca y paleta de producto. Idioma, paleta y modo aparecen en el orden de Client. El menú ofrece español e inglés. Portal y DB reflejan el preset y modo compartidos, con persistencia local en preview. El canvas, borrador, selección y foco mantienen su estado. Ver [Plan 120, §5](../mvp/120-nodia-db-migration-plan.md#5-apariencia-idioma-y-modern-web-guidance). |
| P12 · Enlace histórico | Abrir `/?shareId=…` sin servicio y con un ID repetido. En laboratorio interceptar 200, 404, identidad distinta, caída, reintento y timeout. Crear una copia, recargarla y descargar JSON. | El lector deshabilitado no hace solicitudes. La copia confirmada conserva `loadedFromGistId`, recibe ID local nuevo y mantiene el tema al salir del enlace. Los fallos permiten importar un archivo. Separar los resultados simulados de cualquier prueba de un servicio real. |
| P13 · Extensiones del legado | Usar SQL con error del parser y comprobar que el alcance de la aplicación publicada coincide con el editor autónomo. | El editor manual muestra el diagnóstico y conserva el borrador. IA, colaboración y guardado remoto constan en el inventario histórico. |

## QA-CD de DB-06

Validar en PR los cambios del editor, del paquete compartido y de
documentación aislada. Comprobar que una rama ajena, un intento distinto
o un ZIP alterado impiden el envío. En la URL inmutable de preview
comprobar noindex, HTTPS, rutas profundas, MIME, cabeceras y 404 de
assets. Repetir el caso de pérdida de red con datos sintéticos. Ensayar
dos versiones productivas en un proyecto aislado, conciliar por marcador
y volver al ID anterior sin escribir de nuevo ante una respuesta incierta.
[Recibo DB-06](../evidence/nodia-db-pages-20261212.md).

## Regresión editorial

Usar los builds base y candidato del [Plan 124](../mvp/124-nodia-db-editorial-ui.md).
Repetir en el mismo navegador con el mismo tema, idioma y dato sintético.

| Caso | Pasos | Resultado esperado |
| --- | --- | --- |
| Bases de portada y P11 | Abrir Inicio a 320, 390, 600 y 1440 px. Comparar cabecera cerrada y menús, alternar idioma, preset y modo con teclado. Bloquear la carga de las fuentes editoriales y volver a abrir Crear. | La cabecera conserva orden, posición y foco. La portada conserva acciones alcanzables y texto legible con las fuentes de reserva. |
| Botones de portada y formulario | Revisar hover y foco de teclado a 320 × 568, 390 × 675 y 1440 × 900, en ambos modos e idiomas. Abrir Crear inmediatamente después de cambiar idioma. Enviar el nombre vacío, corregir y hacer doble clic en Crear. Buscar el registro en Mis diagramas. | El pie conserva foco visible, botón principal de al menos 44 px de alto y ancho completo en móvil. El aviso queda por encima de las acciones. El error mantiene el modal y sólo queda un registro tras la creación. |
| Iconos y tooltips | En Crear, enfocar Cerrar y pulsar Escape con la ayuda visible. Repetir desde Cerrar DBML. En un documento de prueba, enfocar el menú de fila de Mis diagramas, abrirlo y cerrar con Escape. En el lienzo, pasar por Buscar con ratón y activar Buscar y Acercar con tacto. Repetir a 320, 390, 600 y 1440 px en claro y oscuro y en ES y EN. | El primer Escape retira la ayuda con el foco en el icono. El siguiente cierra la capa. El menú devuelve el foco a su fila. Las ayudas permanecen dentro del viewport. Buscar y Acercar se activan con un toque y conservan un área de 44 × 44 px. |
| Campos y recuperación | Abrir Editar campo. Dejar el nombre vacío, introducir un nombre largo y luego duplicado. Cambiar tamaño a 0, salir del control y enviar. Corregir en el orden de foco. Usar 0 como valor predeterminado. Pegar un comentario largo, añadir un salto con Enter y confirmar texto con IME. Aplicar y reabrir tras el autoguardado. | La ayuda y el error se asocian al control. El primer campo inválido recibe foco. El borrador mantiene valor, saltos y composición. Se persiste el cero válido. El área de texto tiene scroll local y el pie sigue alcanzable. |
| Etiqueta y foco de Biblioteca | En Mis diagramas, enfocar Buscar diagramas vacío, escribir y borrar el filtro, y salir con Tab. Repetir en claro y oscuro. | La etiqueta permanece legible. El foco se distingue por el borde de 2 px de la muesca. El texto y el borde permanecen separados. |
| Cierre y filas de Estructura | Abrir una tabla con varios campos en escritorio. Recorrer el tirador, nombre, tipo y tres acciones. Reordenar con teclado y deshacer. Cerrar con el botón del lienzo. Repetir el cierre en 599 px y revisar objetivos táctiles en 390 y 320 px. | El panel persistente ofrece un solo control para colapsar. El drawer conserva Cerrar y devuelve el foco. La fila se mantiene en una línea si cabe. En el ancho táctil más estrecho las acciones pasan a la segunda línea y conservan sus objetivos de 44 px. |
| Navegación en Presentación | Entrar desde Vista con 100 y 500 tablas. Desplazar con flechas y botones, acercar y ajustar. En móvil, abrir el menú compacto de desplazamiento y elegir una dirección. Salir y volver al editor. | Solo se muestran los controles de cámara y salida. La cámara cambia y la geometría del esquema se conserva. El menú compacto devuelve el foco a su disparador. |
| Formatos y dialectos de campos | Revisar JSON pegado con un error y corregir en el mismo campo. Importar un documento que ya contiene tamaño 0, editar otro atributo y volver a abrir el campo. Probar MAX en SQL Server y genérico. Comparar Estructura y Mis diagramas a 599 y 600 px. | El importador vuelve al textarea y conserva la entrada. El tamaño histórico permanece intacto al editar otro atributo. MAX se acepta en SQL Server. El selector de motor y los controles de texto son alcanzables con teclado y tacto. |
| Rendimiento de edición de campo | Con 100 y 500 tablas, alternar builds y medir el clic que abre Editar campo, el envío inválido hasta el foco, una pulsación en Comentario y la confirmación corregida. Registrar cantidades visibles y zoom. | Comparación con filas y cámara equivalentes. Investigar un aumento sostenido antes de avanzar. |
| Selects simples y múltiples | Abrir Tipo de dato con Espacio y Enter. Usar flechas, Inicio, Fin, Tab y Escape. Abrir un documento con un tipo histórico y nombres de tabla y columna largos. Elegir las columnas de un índice y las tablas de herencia fuera del orden de la lista. Guardar y reabrir. Seleccionar una tabla sin campos al añadir una relación. | El foco inicial refleja la selección. Escape cierra primero la lista y devuelve el foco al control. La opción larga envuelve dentro de la lista. Texto y marca muestran la selección. El orden se conserva tras reabrir. La lista vacía explica que faltan opciones. |
| Posición y rendimiento de selects | Abrir Hereda de, cambiar el ancho y la altura de la ventana y desplazar el cuerpo del diálogo con la lista abierta. Repetir apertura, Fin, selección con Espacio y Escape en los builds base y candidato con 100 y 500 tablas. | La lista sigue al control y mantiene sus límites dentro de la ventana. El conteo de opciones y la cámara corresponden al mismo documento. Registrar medianas y rangos por perfil. |
| Tarjetas y motores | En Crear diagrama, entrar a Motor con Tab. Recorrer con flechas y Espacio. Pulsar el borde interior de una tarjeta con ratón o toque. Probar un navegador sin selector de carpetas y una carpeta conectada de nombre largo. Comparar claro y oscuro en móvil y escritorio. | Los radios comparten su leyenda y mantienen un único paso de Tab por grupo. La tarjeta enfocada muestra su contorno. El destino deshabilitado conserva la explicación, queda fuera de la navegación y no cambia el destino. Los nombres envuelven sin invadir el radio. Los cinco logotipos locales y Genérico conservan el espacio previsto. |
| Rendimiento de tarjetas | Alternar dos builds desde la portada y medir Crear hasta disponer de los controles y sus iconos. Medir el cambio de motor con flecha. Con 100 y 500 tablas, repetir la apertura de Importar esquema y el cambio de formato y entrada. Cancelar antes de aplicar. | Registrar tiempos, mantener el mismo conteo y zoom y comprobar que cada interacción elige una opción del grupo correspondiente. |
| Casillas e interruptores | En Editar campo, quitar PK y No admite NULL con Tab y Espacio, y pulsar el margen de la etiqueta de Único. Cancelar y reabrir. Comprobar Arreglo en PostgreSQL y Sin signo en MySQL. En Opciones del lienzo, cambiar Cuadrícula, cancelar, repetir y aplicar. En Detalles, alternar Guardado automático y demorar una escritura de laboratorio. | El foco es visible y Espacio cambia sólo el control. Cancelar preserva el documento y la cuadrícula. Aplicar persiste el valor. Guardado automático queda deshabilitado durante la escritura y recupera la interacción al terminar. |
| Rendimiento de booleanos | Con 100 y 500 tablas, alternar builds. Medir la apertura de Opciones y el cambio de Cuadrícula. En Generar datos de prueba medir apertura, cambio de una casilla y quitar toda la selección por teclado. | La cámara y el conteo de tablas permanecen estables. Generar se deshabilita con selección vacía. Registrar medianas, dispersión y cantidad de elementos de la lista. |
| Tiempo hasta mostrar el formulario | Alternar los builds con la portada ya lista. Enfocar Crear, pulsar Enter y medir hasta que el botón del pie esté disponible y se pinte. Hacer cinco pasadas por build y ancho. Repetir los gestos relevantes del lienzo con los fixtures de escala. | Registrar medianas y dispersión. Investigar un aumento sostenido y sus efectos antes de seguir con el componente siguiente. |

[Recibo de bases y botones](../evidence/nodia-db-editorial-bases-20261222.md).

**Seguimiento de QA del piloto MUI, 2026-12-24.** Se revisaron en la
vista local los ajustes sobre la base `3b7092682`.
Se verificaron el foco en Biblioteca, la fila en 600 y 1440 px, el
cambio 599/600 px y el ancho táctil emulado de 320 y 390 px. Pasaron
las 280 pruebas, lint, build y comprobación de artefactos.

En Presentación, seis pulsaciones alternadas de flecha por build a
1440 × 900, con encuadre completo y los mismos fixtures sintéticos.
Se midió desde el envío de la tecla hasta la lectura de la nueva
transformación. Los tiempos incluyen automatización de navegador.

| Tablas | Base mediana y rango | Candidato mediana y rango |
| --- | --- | --- |
| 100 | 53 ms (50–60) | 50,5 ms (48–72) |
| 500 | 93 ms (90–96) | 100,5 ms (93–142) |

## Rendimiento y evidencia

La [prueba comparativa de los sitios publicados](../evidence/nodia-db-parity-live-20261212.md)
registra resultados por familia de función. La [ronda del candidato](../evidence/nodia-db-navigation-20261212.md)
verifica navegación, marca, apariencia entre hosts e idioma.
La [ronda de interfaz del 2026-12-13](../evidence/nodia-db-workspace-20261213.md)
registra el fondo, el drawer, el recorrido y la preparación silenciosa.

- Usar `scale-100.json` y `scale-500.json`, tres pasadas
  por volumen con caché HTTP desactivada, mismo navegador y viewport.
  Medir inicio y reapertura, archivo validado, aplicación de importación,
  pan, zoom y una edición real. Registrar modo de entrada, memoria si
  está disponible y tareas largas junto con bytes de JS/CSS iniciales.
- En un recorrido separado, abrir DBML, importadores y exportadores
  diferidos y anotar recursos nuevos y su recuperación. Mantener comparables
  perfil, caché, red y volumen. Las cifras de laboratorio se vinculan
  al build y al perfil que las produjo.
- Cerrar la ronda con esperado, observado, entorno y estado por caso.
  Usar **verificado**, **parcial**, **condicionado** o **bloqueado** con
  evidencia del paso. Conservar capturas y temporales fuera de Git.

[Recibo DB-00 del legado](../evidence/nodia-db-legacy-baseline-20261212.md) ·
[Recibo DB-01 del shell](../evidence/nodia-db-frontend-shell-20261212.md) ·
[Recibo DB-02 de persistencia y traslado](../evidence/nodia-db-local-storage-transfer-20261212.md) ·
[Recibo DB-03 del editor y DBML](../evidence/nodia-db-editor-dbml-20261212.md) ·
[Recibo DB-04 de formatos](../evidence/nodia-db-formats-20261212.md) ·
[Recibo DB-05 de compatibilidad](../evidence/nodia-db-compatibility-20261212.md).

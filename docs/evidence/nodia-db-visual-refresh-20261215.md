# Verificación local de la renovación visual de Nodia DB — 2026-12-15

Candidato de `codex/nodia-db-visual-refresh` sobre `da0051dc6` de
`origin/development`. Chrome 158.0.8127.109 en Windows, con perfiles
desechables, datos sintéticos e interfaz en español. Vista de desarrollo
en localhost:5187 y build estático local en localhost:5188. Como
referencia se abrió el modal de creación del sitio anterior.
[Sitio anterior](https://nodia-db.pages.dev/) ·
[Plan 120](../mvp/120-nodia-db-migration-plan.md#renovación-de-modales-y-editor--2026-12-15) ·
[Suite](../QA/nodiaDB.md#regresión-de-modales-y-editor).

| Alcance | Resultado observado |
| --- | --- |
| Inicio y navegación | El enlace Inicio precede a la marca, tiene nombre y tooltip al enfocarse y apunta al portal. Con cabecera oculta, Mis diagramas precede a Vista en el extremo derecho. La portada con cabecera omite Vista y el menú omite Cabecera. |
| Creación y biblioteca | Se creó un diagrama PostgreSQL con teclado y se creó un diagrama genérico al importar DBML. Se abrió Crear desde biblioteca y Escape devolvió el foco al disparador. Renombrar conservó la ruta. Duplicar y guardar una copia generaron IDs nuevos. Se confirmó el borrado de una copia y se revisó un traslado JSON con recibo persistido. |
| Importación y salida | El importador retuvo DBML inválido, permitió corregirlo, presentó la revisión y abrió el diagrama con dos tablas y una relación. La exportación descargó SQL con la definición de la tabla y el generador produjo diez filas. |
| Editor | Se abrieron los diálogos de motor, tabla, campo, restricciones, relación, vista, nota, área, enum, tipo, opciones, catálogo, diagnóstico, historial, búsqueda y borrado. Se verificaron selección de color, hexadecimal, clave primaria, índice y Cancelar de borrado con movimiento normal y reducido. |
| Documento | Se abrió Detalles del diagrama. Un conflicto de escritura simulado retuvo el nombre en edición, enfocó Conservar el borrador en la confirmación y permitió recargar la versión guardada. |
| Cuadrícula | El patrón ocupa todo el ancho del área de trabajo y responde al desplazamiento y al zoom. El atajo de cuadrícula oculta y restaura el patrón completo. Los datos del diagrama persistieron después de guardar y recargar. |
| Estructura y DBML | Se editaron propiedades de un campo y de un índice manteniendo la identidad y las referencias. Se comprobó el movimiento por teclado. El texto copiado conserva su contenido, y se verificaron numeración, colores de sintaxis, selección desde el diagnóstico y reapertura. |
| Pantallas estrechas | Crear cabe a 390 × 675 y 320 × 568, con acciones accesibles. Editar campo conserva desplazamiento interno y pie a 390 × 740 y 320 × 580. A 390 × 844 en claro, el código conserva líneas y diagnóstico y su panel de campo cabe en 336 px. |

Pasaron tipos, ESLint, 236 pruebas de Nodia DB, build y verificación del
paquete estático. El manifiesto de trabajo sin conexión verificó
15 archivos y 923.012 bytes. También pasó `knowledge:check` del Server.

El selector de carpeta del sistema queda pendiente en dispositivo real.
La prueba de componente verificó que se puede elegir y conectar el
destino sin perder el nombre ni el motor. Las comprobaciones visuales
móviles corresponden a tamaños emulados en Chrome. Las capturas de la
ronda están fuera de Git en `output/nodia-db-visual/`. Se usaron perfiles
aislados para las escrituras de QA.


## Ajustes de la revisión en la vista previa

- Chrome aislado verificó el buscador a 1573 × 909 y a 390 × 675.
  La lista rebasa el papel del diálogo, cabe en la ventana y permite
  seleccionar con puntero y con teclado.
- Desde el editor, con guardado automático desactivado, Nuevo diagrama
  guardó la última tabla antes de abrir el formulario. Escape devolvió
  el foco al control. La creación abrió otro ID y la tabla se recuperó
  en el documento anterior. Un fallo simulado de IndexedDB impidió
  abrir el formulario y conservó el borrador. Reintentar guardó la
  revisión. Una prueba de componente verificó denegación y autorización
  del permiso de carpeta por gesto.
- Chrome verificó borde del lienzo de 0 px en reposo, foco visible con
  teclado, botón circular de 44 px, 6 px de relleno de índices y
  reordenamiento de campos desde el asa. En Mis diagramas, el borde
  interior de la tarjeta abrió su documento. El menú de fila se abrió
  de forma independiente y devolvió el foco con Escape.
- Los cinco iconos de motor cargaron como datos locales diferenciados
  en modo oscuro a 1573 × 909 y modo claro a 320 × 675. PostgreSQL
  mostró en la cabecera la misma marca que en creación.
  [Recursos](https://github.com/devicons/devicon/tree/v2.16.0/icons).

Pasaron 241 pruebas de Nodia DB, cinco pruebas del paquete estático,
tipos, ESLint, build y manifiesto offline. El selector nativo de carpeta
sigue pendiente de una prueba con el diálogo del sistema.


## Revisión de alta de tablas y acciones de Estructura

- La creación mostró el nombre JSON sugerido, siguió las ediciones del
  título, respetó el nombre personalizado y volvió a la sugerencia al
  borrar el campo. Se recorrió desde la interfaz con una carpeta
  simulada y se conservaron las pruebas del repositorio de carpeta.
- Ambos accesos crearon id INTEGER como clave primaria. La creación se
  deshizo en una sola operación y Rehacer restauró la tabla con el mismo
  campo. El modelo sobrevivió a la recarga. La prueba de dominio
  comprobó los siete dialectos y la edición del campo inicial.
- El título mueve la tabla con puntero y flechas. El recorrido
  comprobó arrastre, deshacer, bloqueo y doble clic para abrir la tabla
  en Estructura.
- En Chrome a 1573 × 909 y 390 × 740 se verificaron el borde de la tabla
  expandida, el asa deshabilitada de un campo y el menú + dentro del
  viewport. Los recorridos de escritorio crearon comentario, índice y
  restricción única. El resumen apareció al crear el índice. Escape
  devolvió el foco al botón del menú. Los perfiles de QA se cerraron.

Pasaron 249 pruebas, ESLint, tipos, build, manifiesto offline y
knowledge:check. El diálogo nativo del selector de carpetas permanece
pendiente de validación.


## Selector de color y puntos durante el arrastre

- En Chrome, el inspector en oscuro a 1440 × 900 dejó 24,7 px entre
  Nombre y campos, y 18 px entre campos y la muestra de color. En
  claro a 390 × 844 con toque emulado, el selector midió 44 × 44 px.
  Los eventos del selector nativo comprobaron la vista previa,
  la confirmación, un único deshacer con recuperación del valor
  hexadecimal histórico y la persistencia tras reabrir.
- Con tres tablas sintéticas en Chrome a 1573 × 909, los puntos de ambas
  columnas de destino aparecieron al llegar al encabezado con el
  puntero capturado. Salir y volver actualizó el destino. Escape
  canceló sin seleccionar un origen y el siguiente arrastre pudo
  soltar sobre el punto izquierdo y guardar la relación. También
  funcionó la conexión de dos clics. La ayuda deja espacio al extremo
  aunque ya se haya mostrado en el mismo campo.
- Pasaron 251 pruebas con cuatro workers, tipos, ESLint, el build,
  el manifiesto offline y knowledge:check. Los perfiles de prueba
  se cerraron. El selector se verificó con eventos del control y foco
  por teclado. La paleta emergente del sistema queda pendiente de
  validación manual.

## Icono del encabezado al seleccionar una tabla

En el build local, Chrome confirmó que el icono conserva su tamaño y
posición y que el título mantiene su alineación al seleccionar una
tabla a 1573 × 909 y 390 × 720. Las acciones de la tabla siguieron
disponibles. Pasaron 251 pruebas, ESLint, tipos, el build y la
verificación del artefacto estático.

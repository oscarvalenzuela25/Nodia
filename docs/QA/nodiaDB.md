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
En un perfil nuevo, servir el build y esperar el mensaje de disponibilidad
sin conexión. Cortar la red antes de abrir Archivo o DBML por primera vez.
Importar, corregir SQL inválido, aplicar, deshacer, rehacer, guardar,
volver al inicio, reabrir por historial y descargar formatos y respaldo.
Repetir con un recurso alterado durante la preparación. Debe faltar el
aviso de disponibilidad hasta reintentar con el recurso correcto.
Comprobar que la caché contiene sólo módulos públicos con huella.

| Caso | Recorrido por la interfaz | Resultado que debe comprobarse |
| --- | --- | --- |
| P01 · Inicio y rutas | Abrir `/` en perfil limpio. Cerrar, avanzar y reiniciar el tour. Crear un diagrama genérico y uno PostgreSQL. Abrir rutas de diagrama, plantilla, mantenimiento, 404 y un ID desconocido. Probar recarga, Atrás y Adelante. | Las rutas válidas conservan documento y estado. El tour se puede omitir y reiniciar. Un ID ausente o una ruta inválida tiene recuperación visible. Las opciones de motor coinciden con el alcance validado. |
| P02 · Mis diagramas | Desde el botón y el inicio, crear, buscar por título/archivo/motor, abrir, renombrar, duplicar y borrar una copia tras confirmar. Cambiar de diagrama con cambios pendientes y volver. Recargar con autosave activo y desactivado. | Identidades y destino estables. Duplicar asigna una identidad nueva. El original sobrevive si falla la copia. Borrador y estado de guardado son verificables. |
| P03 · Almacenamiento y traslado | Crear y abrir en navegador y en carpeta. Abrir el archivo sin permiso, reautorizar y modificar una copia de laboratorio. Simular cambio externo, error de escritura y baja confirmada. Exportar el ZIP de datos guardados. Importarlo en un origen nuevo y repetir. Ensayar reversión. | Los permisos se piden por gesto. El destino anterior se conserva si falla una escritura. Se recuperan diagramas y plantillas compatibles. Un conflicto se muestra antes de reemplazar. Firefox y Safari disponen de navegador + archivo de intercambio si falta el selector. |
| P04 · Tablas, campos y motores | Crear `accounts` y `orders`. Editar campos, orden, PK, NN, UNIQUE, índice y constraint compuesta, comentarios, default y autoincremento donde aplica. Duplicar, plegar, bloquear y borrar un campo referenciado. Cambiar de motor. | Cambios atómicos, diagnóstico de tipos y referencias coherentes al borrar, deshacer y rehacer. Las opciones no aplicables dependen del dialecto. |
| P05 · Relaciones y disposición | Crear una FK desde el lienzo y una compuesta desde inspector. Cambiar cardinalidad, dirección, color y acciones referenciales. Ejecutar autodetección dos veces y autolayout. Alternar curva/ortogonal. | La FK mantiene orden de pares y extremos válidos. No duplica por reintento. El layout y el conector siguen el estado visible. |
| P06 · Elementos del modelo | En PostgreSQL, crear enum, tipo o dominio, nota, área y vista. Configurar un join y una condición. Consultar diagnóstico y vista previa de consulta. Reabrir y comprobar contenido. | El modelo, geometría y proyecciones conservan su significado. La creación de vistas se verifica separada de la importación SQL. |
| P07 · Interacción | Probar pan, zoom, ajustar, selección múltiple, snap, ancho de tabla, búsqueda global y detalle desde el canvas. Usar `Ctrl/Cmd+K`, flechas, Enter y Escape. Mover/reordenar con teclado y puntero. Deshacer, rehacer y consultar Timeline. | Lienzo e inspector permanecen coordinados. Los controles equivalentes por teclado y toque conservan el efecto. Timeline representa la sesión activa. |
| P08 · DBML vivo | Abrir con `Alt+E`. Editar texto válido e inválido y aplicar por blur/guardar. Renombrar con IDs existentes, cambiar entre documento y borrador con una carga pendiente y deshacer el lote. | El texto inválido conserva el modelo y presenta línea/columna. Una edición válida actualiza sólo la proyección DBML y conserva el resto del documento. Un resultado obsoleto queda descartado. |
| P09 · Importar | Importar JSON, .ddb, DBML y DDL por archivo/pegado según motor y menú. Probar anexar, reemplazar y archivo que falla validación. Para Oracle, abrir por formato histórico. | El efecto visible coincide con lo confirmado. El origen queda intacto ante error. Comparar referencias, tipos y restricciones después de cada conversión; registrar diferencias por dialecto. |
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

## Traslado por ZIP y carpeta en preview · DB-07

1. Usar dos orígenes de preview independientes y un perfil vacío por
   navegador. Cargar el ZIP sintético exportado desde el legado y el
   [lote con plantilla](../../ops/lab/nodia-db/README.md). Repetir ambos
   lotes. Abrir cada elemento desde Mis diagramas y recargar.
2. Descargar el respaldo conjunto, restaurarlo dos veces en el segundo
   origen y comprobar identidades, contenido y conteos. Comparar los
   pares ordenados de campos de las FK y los metadatos del original.
   Cambiar un nombre, guardar, recargar y verificar que el otro origen
   conserva el nombre anterior.
3. Abrir el mismo documento en dos pestañas, provocar una revisión
   obsoleta y recuperar el borrador en una copia. Simular cuota agotada,
   comprobar el borrador y reintentar tras retirar el fallo.
4. En Chromium conectar una carpeta temporal con una copia del JSON
   de laboratorio. Conceder sólo lectura, recargar, desactivar autoguardado
   y cambiar el nombre. Pulsar Guardar y cancelar el permiso nativo.
   Verificar error, borrador intacto, SHA-256 original y escritura en
   `prompt`. Reintentar desde Guardar y aceptar en el diálogo de Chrome.
   Tras recargar, comprobar escritura `granted` y nombre nuevo.
   Contrastar ID, FK compuesta y viewport en disco. Cambiar
   el nombre externamente antes de un segundo guardado y comprobar que
   persisten el cambio externo y el borrador. Reiniciar y repetir la
   conexión desde otro origen con el mismo perfil. Retirar la copia.
5. En Safari nativo con perfil vacío abrir Mis diagramas y verificar
   el aviso de carpeta no disponible. Seleccionar desde disco el ZIP de
   [laboratorio](../../ops/lab/nodia-db/README.md) con el selector del
   editor. Aplicar dos veces. Esperar tres importados, después el aviso
   de operación ya aplicada. Reabrir ambos diagramas y la plantilla,
   recargar y contrastar sus rutas y títulos. Comprobar el inventario
   tras cada operación y el hash original del ZIP. Exigir el selector
   nativo para acreditar la prueba. Cerrar y retirar el perfil de laboratorio.

[Recibo y límites del ensayo](../evidence/nodia-db-preview-20261212.md).

## Rendimiento y evidencia

La [prueba comparativa de los sitios publicados](../evidence/nodia-db-parity-live-20261212.md)
registra resultados por familia de función. La [ronda del candidato](../evidence/nodia-db-navigation-20261212.md)
verifica navegación, marca, apariencia entre hosts e idioma.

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

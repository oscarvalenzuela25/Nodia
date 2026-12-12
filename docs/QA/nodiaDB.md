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
4. Para red o integraciones, usar el broker de pruebas y snapshots sintéticos.
   La prueba de disponibilidad remota depende del entorno autorizado y
   queda registrada por separado. La evaluación de IA sigue la
   [matriz de QA](README.md#matriz-de-ia) cuando exista un flujo operativo.

## Casos

La columna de resultado define la aceptación del candidato. Cotejar cada
fila con el legado y registrar sus límites en el recibo de la ronda.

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
| P11 · Preferencias | Cambiar idioma, preset y modo con inspector o DBML abierto. Recargar. Probar ES/EN, RTL, claves históricas, overrides por URL y ventanas de 320 a 1440 px. | La preferencia válida persiste por origen. El canvas, borrador, selección y foco mantienen su estado. Verificar el contrato de tokens y navegadores del [Plan 120, §5](../mvp/120-nodia-db-migration-plan.md#5-apariencia-idioma-y-modern-web-guidance). |
| P12 · Enlace histórico | Abrir `/?shareId=…` contra respuestas controladas 200, 404 y caída de broker. Si el servicio legítimo está confirmado, ensayar su contrato de acceso y revocación. | El snapshot válido se abre de forma visible. Fallos y revocación se distinguen del documento vacío. Registrar si se comprobó un broker real o una respuesta interceptada. |
| P13 · Extensiones | Usar SQL con error del parser. Verificar cuándo se ofrece el carril IA. Si existe distribución autorizada que lo monta, ejecutar su matriz por modo/modelo y verificar la revisión del resultado. | Una distribución sin extensión mantiene el editor manual y su diagnóstico. La disponibilidad de IA, colaboración y guardado remoto se clasifica por integración real. |

## Rendimiento y evidencia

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

[Recibo DB-00 del legado](../evidence/nodia-db-legacy-baseline-20261212.md).

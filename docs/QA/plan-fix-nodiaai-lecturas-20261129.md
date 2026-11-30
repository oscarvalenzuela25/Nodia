# Plan de corrección y retest de consultas de NodiaAI · 29 de noviembre de 2026

[Incidencias de la ronda](../evidence/qa-nodiaai-lecturas-produccion-20261129.md) ·
[Casos AI-16](nodiaAI-lecturas.md).

Ejecutar los canarios y la matriz de AI-16 en **Agentic**. Las
incidencias previas de API key se conservan como antecedentes de
producción y de conciliación operativa.

| Prioridad | Trabajo | Criterio de aceptación |
| --- | --- | --- |
| Alta · LEC-02 | Correlacionar por separado los intentos de Carbon en Market y Hydrogen en Proveedores con el Worker, los procesos nativos de Gemini, los recibos de herramienta y el plazo efectivo de síntesis. Usar la CLI de conciliación para comprobar el cierre nativo del intento original y su acuse. | Cada turno histórico conserva su número original de despachos y el resultado remoto comprobado. La capacidad se libera sólo tras prueba nativa. Cada canario nuevo con la selección exacta ejecuta los lectores del caso, publica una respuesta final que coincide con el módulo nativo y conserva el cierre. Si vuelve a fallar, quedan identificados la fase y el motivo observables. |
| Alta · LEC-01 | Coordinar el sondeo de mensajes, detalle y eventos. Cuando llegue HTTP 429, respetar el `Retry-After` observado, conservar el contenido conocido e informar que la lectura está temporalmente limitada. Revisar cómo distingue Server este caso de un error genérico e incluir el 429 al guardar la selección Agentic. | En un ensayo de turno largo y ráfaga controlada, el chat conserva borrador, mensajes y recibos. La lectura se reanuda tras el plazo indicado y muestra el mismo estado terminal. Si el guardado de la selección recibe 429, recuperar el estado vigente y preservar la selección elegida para un reintento explícito. Ningún reintento de lectura genera otro POST de inferencia. |
| Alta · LEC-03 | Correlacionar las referencias del 500 de Teacher con el evento persistido, su descriptor de lector y la versión del contrato. Reproducir en laboratorio con un calendario sintético y revisar la proyección segura de observación. | Un turno de Teacher por Agentic devuelve un resultado comprobable y sus eventos siguen legibles al reabrir. Un evento inválido falla de manera explícita y conserva la autoridad vigente. |
| Media · LEC-04 | Comprobar el recibo de calificación de las selecciones Codex y Hydrogen Alto. Revisar conexión, perfil, modo, modelo y esfuerzo antes de cualquier habilitación. | Una selección calificada publica el soporte que realmente ofrece y ejecuta las lecturas de Market con los dos recibos esperados. Las selecciones sin calificar conservan su clasificación explícita. |

## Cierre automático del resultado incierto

Proponer una conciliación automática acotada en el Worker para los
turnos `unknown` con un comprobante terminal nativo verificable.
Codex consulta su journal. Gemini utiliza el verificador privado
existente, que puede emitir el recibo cuando demuestra el cierre
del intento original. Ninguno ejecuta inferencia ni detiene procesos. La política debe vincular la identidad
del intento, perfil, descriptor, referencia, fence y slot, verificar
el cierre local, guardar el terminal con el resultado remoto observado
y completar el acuse idempotente. Registrar origen y motivo de la
operación sin simular una sesión humana.

Probar comprobante válido, ausente, de otro intento, no verificable, cambio
de fence, recuperación tras reinicio y fallo del acuse. La observación
sin prueba preserva el bloqueo y permite escalamiento a la CLI. El
reloj sólo programa la siguiente consulta. Las cuarentenas de
restauración conservan su ruta específica.

## Retest

En la release vigente, Carbon completó el conteo y los cinco precios
de Market en un turno nuevo. La reapertura recuperó sus recibos tras
repetirse los 429. Neon reprodujo el 500 de Teacher y Hydrogen
reprodujo un resultado incierto después de un recibo de Proveedores.
Se verificó la conciliación operativa de ambos intentos inciertos.
El retest de aceptación se ejecutará con el candidato de corrección.

1. Verificar el cierre nativo de los intentos inciertos de Carbon y
   Hydrogen. Si falta evidencia de cierre, conservar su estado y
   registrar las filas que dependan del mismo cupo. [Conciliación operativa](../mvp/57-nodia-ai-ai11-durable-worker.md#conciliación-operativa-sin-replay).
2. Reproducir LEC-01 con un turno controlado y un 429 en cada lectura
   afectada. Verificar los casos de detalle, mensajes y eventos, incluido
   el error de autorización real y la transición al estado terminal.
3. Con un candidato verificado, probar en producción un nuevo turno de
   Market con Carbon Agentic, de Proveedores con Hydrogen Agentic
   y de Teacher con Neon Agentic. Cotejar los recibos del gateway y
   los valores nativos. Usar una intención nueva y un chat identificado
   para cada prueba.
4. Una vez disponible el cupo y validada la lectura en vivo, continuar
   AI-16 con las selecciones de la matriz. Probar cada familia de
   módulos con datos autorizados o fixtures sintéticos, archivar o
   desactivar únicamente los fixtures de QA y comprobar su estado
   final. Registrar por separado los casos con catálogo publicado,
   limitación de producto y disponibilidad de la selección.

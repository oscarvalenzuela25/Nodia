# Incidencias de QA en producción · 28 de noviembre de 2026

**Ronda QA-PROD-20261128** · 23:21–23:36, America/Santiago.

**Entorno** [Nodia en producción](https://nodia-1ge.pages.dev). Backend y Client desplegados desde `4582da7c4e797fcb8bdc233218ef6a718a023274`, con versión PWA observada `6d2173a4bfcd8219659efb8b`, según el [recibo de entrega](https://github.com/oscarvalenzuela25/Nodia/actions/runs/46192134720/artifacts/15281902778).

**Cuenta** La cuenta indicada por el solicitante, verificada en el menú de sesión. El alcance de administrador se observó con **Ver todos los negocios**. Navegador integrado, interfaz en español.

La ronda recorrió los diez módulos del [índice de QA](../QA/README.md). En producción se hicieron lecturas, cambios de filtros, navegación y cuatro envíos cortos con texto sintético en tres chats de QA. Se siguieron las precondiciones de cada suite para operaciones de negocio, generación con fixtures y fallos controlados. Los estados de inferencia son los visibles en la aplicación. La prueba carece de ACK de transporte y de telemetría interna del Worker.

## Incidencias y bloqueos

### INC-01 · Continuidad Agentic pendiente de conciliación

**Prioridad alta · Continuidad bloqueada.** En NodiaAI, seleccionar ChatGPT, Agentic, `gpt-6.1-sol` y Medio en un chat nuevo. El primer mensaje «Escribe únicamente NODIA-QA-731» devolvió exactamente el marcador. Al pedir el mismo marcador en el segundo turno, la pantalla mostró **Resultado pendiente de conciliación**. La reapertura preservó el primer resultado y mantuvo el segundo pendiente. **Actualizar estado** conservó la barrera de envío y no se reenvió la intención.

La selección equivalente de CV mostró **La conexión de Codex está en uso** y deshabilitó **Aplicar configuración**. Es un bloqueo observado en otro consumidor, pendiente de correlacionar con el intento del chat. Referencia de conversación sintética `bb12667d`. El primer turno ocurrió entre las 23:21 y las 23:22. La conciliación seguía pendiente al reabrir a las 23:36. [AI-01 y AI-11](../QA/nodiaAI.md) · [Contrato de conciliación](../mvp/50-nodia-ai-ai04-runtime-policy.md).

### INC-02 · Dos canarios independientes pasaron de la cola a un error terminal

**Prioridad alta · Error terminal confirmado en las dos selecciones.** ChatGPT, API key, `gpt-6.1-terra` y Medio admitió el marcador a las 23:25. Mostró **Turno en cola** con **Mensaje admitido**. Al reabrir, el historial del chat mostró **El turno terminó con un error**, sin respuesta al marcador ni motivo verificable en esa vista. Referencia `aaef8cc4`. El chat se etiquetó, se archivó y quedó visible en **Archivadas**.

En otro chat, Gemini, Agentic, `gemini-4-carbon-medium` y Medio admitió el mismo canario a las 23:29. A las 23:33 seguía en cola con un paso de admisión. Al reabrir a las 23:36 mostró el mismo error terminal, también visible en la pestaña original. Referencia `6918387a`. Se etiquetó y se confirmó en **Archivadas** junto con el anterior.

La política concede un turno activo por propietario y 300 segundos de espera. La selección de trabajos cuenta un turno incierto como activo. Esto explica cómo un turno pendiente puede impedir el despacho de los siguientes, incluso en otra conexión. La correlación operativa de esos intentos y su número de despachos siguen por verificar. [PROV-06](../QA/ProveedoresIA.md) · [Política de cola](../mvp/nodia-ai-v1-runtime-policy.json) · [Selección de trabajos](../../nodia-server/src/nodia-ai-runtime/nodia-ai-runtime.service.ts).

### INC-03 · Estado de salud de Codex sugiere iniciar sesión sin observación suficiente

**Prioridad media · Mensajes de diagnóstico inconsistentes.** La barra superior pasó de «Sesión disponible» a «Sin verificar». La tarjeta de ChatGPT presentó «REQUIERE INICIAR SESIÓN» y «Runtime Codex no disponible» en el mismo corte en que un canario de esa conexión logró responder. Una sesión de la barra, un resultado ya observado y un snapshot de salud describen señales distintas. El código actual convierte una instantánea fría con autenticación desconocida en el mensaje de sesión requerida. La evidencia no demuestra una caída completa de Codex ni justifica forzar un nuevo login. [Snapshot de Codex](../../nodia-server/src/common/ai/codex/codex-runtime.service.ts) · [Resumen de salud](../../nodia-server/src/ai-provider/use-case/get-ai-providers-health.use-case.ts) · [Cabecera](../../nodia-client/src/layouts/components/Topbar/components/AiProviderIndicators/hooks/useIndicatorHealth.ts).

### INC-04 · Web Push no disponible para la cuenta

**Prioridad media · Bloquea activación y verificación de entrega.** En **Notificaciones → Este dispositivo** apareció «No disponible. El servicio de avisos push no está disponible en este momento». La lectura se repitió tras navegar y con **Volver a comprobar**; el estado persistió. Ese resultado del Client corresponde a la configuración pública de Web Push deshabilitada. Falta confirmar la causa productiva y si la desactivación es intencional. [NOT-01](../QA/Notificaciones.md) · [Estado del dispositivo](../../nodia-client/src/modules/notifications/infrastructure/pushInstallation.ts) · [Publicación PWA-004](../mvp/103-pwa-progressive-implementation-plan.md#68-publicación-de-proveedores-y-web-push--2026-11-21).

### INC-05 · El importador OCR sigue pidiendo proveedor después de elegirlo

**Prioridad baja · Mensaje incorrecto reproducido.** En Minimarket Inés → Market → Productos → Administrar productos → Agregar/Actualizar con factura, elegir un proveedor comercial habilitado. El selector mostró el proveedor elegido y habilitó la carga de PDF e imágenes. El texto «Debes seleccionar un proveedor para poder cargar y analizar la factura» permaneció debajo del campo. El texto de ayuda se configura de forma incondicional. La comprobación termina en la carga habilitada. [NEG-12](../QA/Negocios.md) · [Importador](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/ProductInvoiceImport.tsx).

## Cobertura por módulo

| Módulo | Evidencia productiva | Pendiente |
| --- | --- | --- |
| Core | Inicio, Usuarios, Roles, Acciones y Módulos abrieron. El alias de Usuarios preservó consulta y fragmento. El filtro ofreció Activo, Inactivo y Todos. | Variante anónima, escritura administrativa y fallos inducidos. |
| Proveedores de IA | Se vieron ChatGPT y Gemini en los dos modos. Se contrastaron el estado de la cabecera, la ficha y el selector del chat. | Matriz completa, rotación, sincronización y cambios de credenciales. |
| NodiaAI | Marcador persistido, seguimiento sin respuesta conciliada, fallos API y Gemini persistidos y archivados. | Evidencia interna de cierre, canal de herramientas, adjuntos y otras selecciones. |
| Nodia Teacher | Abrieron planes, calendario y tarjetas. El asistente avanzó con texto sintético hasta Revisar y preparar. Se comprobó la confirmación de salida y se descartó el formulario local. | Continuidad de un estudio de QA, generaciones y guardados propios del laboratorio. |
| Nodia CV | Abrieron Perfiles, Generar CV y CV guardados. Se leyó la elegibilidad de Codex en Medio y se canceló el selector. | Generación, edición con IA y PDF de fixture. |
| Negocios | Acceso mediante alcance administrador, Market, Caja, POS, Ventas y Reportes. El filtro Todos se conservó al reabrir y se ejecutó Limpiar filtros. El importador aceptó un proveedor y habilitó la carga. | Cotejo completo de agregados, análisis de factura y confirmación con fixtures. |
| Arriendos | La vista de reservas abrió y mostró el estado vacío de alojamientos para la cuenta. | Agenda, calendario y reserva con un alojamiento autorizado de prueba. |
| Finanzas personales | Abrieron General, Movimientos y Préstamos y deudas. **Ver todos los movimientos** activó Movimientos. Las tablas observadas informaron el estado vacío del filtro. | Totales exactos con movimientos, obligaciones y casos de escritura del fixture. |
| Noticias | Abrieron Mis noticias, Tus fuentes y Tu lectura. La cuenta mostraba estado sin fuente y daily.dev pendiente de habilitación. | Snapshot y filtros con fuente habilitada para QA. |
| Notificaciones | Abrieron Este dispositivo y Por negocio. El estado de Web Push permaneció «No disponible» tras volver a consultar. | Suscripción, entrega, apertura y baja en instalación de prueba. |

## Matriz de inferencia al corte

| Conexión y modo | Modelo y esfuerzo | Registro |
| --- | --- | --- |
| ChatGPT · Agentic | `gpt-6.1-sol`, Medio | Marcador válido y persistido. Continuidad bloqueada por conciliación. |
| ChatGPT · API key | `gpt-6.1-terra`, Medio | Falla. Turno terminal con error tras la cola. |
| Gemini · Agentic | `gemini-4-carbon-medium`, Medio | Falla. Turno terminal con error tras la cola. |
| ChatGPT · Agentic | `gpt-6-luna`, `gpt-6.1-terra`, `gpt-6.2-sol` | Pendientes. Son entradas visibles en el inventario, con propósito y Medio por verificar. |
| ChatGPT · API key | `gpt-6.2-sol`, `gpt-6-luna` | Pendientes. Medio visible en Ajustes en el inventario previo. |
| Gemini · Agentic | Gemini 4 Neon y Gemini 4 Hydrogen | Pendientes. El inventario previo mostró variantes asignadas en Alto. Falta fijar los ID efectivos de Medio en el consumidor. |
| Gemini · API key | `gemini-4-hydrogen` | Pendiente de acreditar una credencial operativa compatible con la política del proyecto y de la prueba exacta. |

De las 11 entradas del inventario preliminar, tres selecciones exactas llegaron a admisión de chat. Se observaron cuatro intenciones: una respuesta válida, dos errores terminales y un resultado pendiente de conciliación. El marcador positivo queda a nivel funcional. Las ocho entradas restantes y las modalidades o propósitos adicionales conservan sus propias filas pendientes. No se añadieron envíos tras los bloqueos observados. Se preservó la conversación con resultado pendiente para su diagnóstico.

[Plan de corrección y aceptación](../QA/plan-fix-produccion-20261128.md).

## Diagnóstico operativo · 29 de noviembre de 2026

Una lectura acotada de producción confirmó la sesión PostgreSQL por TLS y la transacción de sólo lectura. La correlación se limitó a los chats sintéticos de la ronda.

| Intento | Evidencia persistida |
| --- | --- |
| Primer turno Codex, run `fcf28ae7` | Completado con respuesta guardada y un despacho. |
| Continuidad Codex, run `f52ffbf4` | Dos rechazos previos por runtime ocupado y un despacho en el intento posterior. Run y job en estado incierto. El slot físico correspondiente permanecía en `unknown` con referencia externa. |
| ChatGPT API Terra, run `8cc3bbc0` | Venció en cola con cero claims y cero despachos. |
| Gemini Agentic Carbon, run `ecba20c8` | Venció en cola con cero claims y cero despachos. |

El trabajo incierto de Codex ocupaba la capacidad única de la cuenta según la [política de cola](../mvp/nodia-ai-v1-runtime-policy.json). Los errores de Terra y Carbon ocurrieron antes de llamar a sus proveedores. El registro operativo identifica el intento original y el comprobante necesario para liberar capacidad.

La lectura del recibo del job `bf1126fd` confirmó la identidad del intento `16350cdb` y un registro terminal `abandoned_unknown`, con identificador de prueba y hora de observación. El acuse seguía pendiente. El recibo acredita el cierre local y conserva el resultado remoto desconocido. La release productiva `4582da7c4e79` carece de la CLI administrativa. La conciliación requiere ejecutar el comando corregido con una sesión vigente de superadministrador. [Contrato de la operación](../mvp/57-nodia-ai-ai11-durable-worker.md#conciliación-operativa-sin-replay).

La conciliación administrativa terminó a las 01:25 en Chile. La CLI informó resolución y acuse completado. Una consulta posterior por TLS y en modo de sólo lectura confirmó que el run `f52ffbf4` quedó terminal como `nodia_ai:outcome_unknown`, conservó un despacho y dejó de ocupar el slot. Los dos canarios vencidos conservan cero despachos. La API y el Worker permanecían activos en la release instalada. Queda pendiente la aceptación con turnos nuevos después de publicar los cambios de la rama.

La API y el Worker carecen de las cinco variables operativas de Web Push. La base registró cero instalaciones. El aviso de disponibilidad refleja ese estado de configuración. La decisión de habilitar y comprobar una entrega real se mantiene separada de la corrección de presentación.

[Correcciones y criterios de aceptación](../QA/plan-fix-produccion-20261128.md).

## Retest en producción · 29 de noviembre de 2026

Se verificó el commit `2f3bf38ec93e82638afe0d70a2837f60baa86003` con API y Worker activos en `backend-2f3bf38ec93e-da3b94349a90`. El cliente activo en la pestaña de QA tenía la versión `d7042eb9a46589235c153520`. La cuenta indicada se confirmó en el menú de sesión. [PR a development](https://github.com/oscarvalenzuela25/Nodia/pull/162) · [PR a master](https://github.com/oscarvalenzuela25/Nodia/pull/163) · [CI](https://github.com/oscarvalenzuela25/Nodia/actions/runs/46227107206) · [CD](https://github.com/oscarvalenzuela25/Nodia/actions/runs/46228144591) · [Recibo de entrega](https://github.com/oscarvalenzuela25/Nodia/actions/runs/46228144591/artifacts/15297435732).

| Selección exacta | Turnos | Evidencia tras reabrir |
| --- | --- | --- |
| ChatGPT API key · `gpt-6.1-terra` · Medio | `e221fc8d` completó y devolvió `QA-TERRA-1129-MENTA`. | Mismo turno, respuesta visible y un despacho. |
| Gemini Agentic · `gemini-4-carbon-medium` · Medio | `1e5a64a3` completó y devolvió `QA-CARBON-1129-CEDRO`. | Mismo turno, respuesta visible y un despacho. |
| Codex Agentic · `gpt-6.1-sol` · Medio | `f66890ec` devolvió `QA-CODEX-1129-LISTO` y `22749283` recuperó `QA-CODEX-1129-LIMA` en el mismo chat. Ambos quedaron completados con un despacho cada uno. | Las dos respuestas quedaron visibles. El último turno conservó su identificador y su único despacho. |

La interfaz acreditó los marcadores y la respuesta de detalle del API confirmó el estado, la selección y el presupuesto. Los tres chats sintéticos quedaron visibles en **Archivadas**.

El retest cubrió texto y continuidad (AI-01). Las consultas de datos
entre productos por MCP, herramientas dinámicas de Codex o function
calling de API key quedaron pendientes en esta release. Las lecturas
previas de Market cubren selecciones y entornos específicos.
[Suite AI-16](../QA/nodiaAI-lecturas.md) ·
[Lecturas Agentic del 21 de noviembre](nodia-ai-products-agentic-20261121.md) ·
[Lecturas API key del 21 de noviembre](nodia-ai-products-real-api-20261121.md).

La ronda AI-16 posterior verificó lecturas de producción en Agentic.
[Informe de AI-16](qa-nodiaai-lecturas-produccion-20261129.md).

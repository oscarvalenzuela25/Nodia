# QA de Gemini Agentic con llamadas directas a herramientas

> Estado al 2026-12-08. Piloto SDK/Worker instalado en la VM con primeras
> lecturas acreditadas y propuestas de Producto verificadas en parte de la matriz.

[Plan de migración](../mvp/119-gemini-agentic-tool-calling-plan.md) ·
[QA de NodiaAI](nodiaAI.md#casos) · [Lecturas AI-16](nodiaAI-lecturas.md#casos) ·
[Matriz de IA](README.md#matriz-de-ia) ·
[Verificación de proveedores](../mvp/91-ai-provider-onboarding-verification.md#matriz-de-aceptación).

## Preparación

1. Tomar Codex como referencia desde **NodiaAI → Nuevo chat**. Elegir la
   conexión Agentic, el modelo y Medio, enviar una consulta de Productos y
   cotejar la lectura. Correlacionar el catálogo `dynamicTools`, el callback
   `item/tool/call` y su recibo del ToolGateway. Para Gemini SDK exigir la
   misma experiencia, la misma autoridad y evidencia del callback por su
   protocolo. [ADR-072](../architecture/decisions/ADR-072-nodia-ai-provider-runtime-adapters.md).
2. Fijar los paquetes de referencia MCP y candidato SDK y su plan de
   reversión. Registrar el SHA y manifiesto de Client, Server/Worker y
   Gemini, imagen y versión del CLI/SDK y motor, huellas de política y
   catálogo, SO, navegador, fecha y URL. Abrir el túnel documentado a
   `nodia-vps-lab` y verificar identidad SSH, origen de Client, API,
   Worker, PostgreSQL, Redis, servicio Gemini privado y versión realmente
   servida. Confirmar respaldo, espacio y ausencia de trabajos ajenos
   antes de una actualización o inyección de fallos.
   [Runbook de la VM](../mvp/vps-local-vm-lab.md).
3. Ejecutar las filas funcionales desde `/nodia-ai` y `/ai-providers` con
   **una sola cuenta activa `super_admin`**. Usar el login Agentic oficial
   en el perfil de prueba del SDK, con consentimiento humano cuando
   corresponda y aislamiento por conexión. Confirmar sesión y catálogo
   del entorno, y fijar el presupuesto de la ronda antes de inferir.
   Usar fixtures SQL y sesiones sintéticas en una integración aislada
   para propietarios, colaboradores, usuarios sin acceso y revocación.
   [PROV-01 a PROV-05](ProveedoresIA.md#casos) ·
   [ADR-094](../architecture/decisions/ADR-094-teacher-gemini-bounded-sdk-host.md).
4. Preparar dos negocios sintéticos con nombres y precios distinguibles,
   cinco o más activos, uno inactivo, una oferta y un segundo fixture con
   suficientes filas para paginar. Fijar nombre, total, orden, CLP,
   precios regulares y vigentes en **Negocios → Market → Productos**.
   Guardar por separado una referencia para cada modalidad y familia
   del inventario. Usar documentos y marcadores sintéticos en adjuntos,
   OCR y artefactos. Cualquier escritura se limita a fixtures del lab.
5. Inventariar el catálogo autorizado paginado, la configuración y
   elegibilidad en el entorno. Expandir cada caso `IA` aplicable por
   proveedor, conexión, modo, modelo descubierto y modalidad. En Gemini
   SDK cubrir todos los modelos descubiertos para el alcance afectado,
   incluidos varios representativos y una selección compatible sin
   ejecución previa en ese propósito. Aplicar **Medio** explícitamente y
   guardar el ID efectivo. Si falta Medio o hay incompatibilidad
   declarada, registrar `no soportado` con fuente. Si falta una precondición vigente o
   la ejecución queda sin acreditar, registrar `bloqueado` con su motivo.
   Cualquier ejecución con otro nivel tiene identidad propia.
   [Inventario de usos](../mvp/114-ai-model-usage-inventory.md).

La línea base `7d3be2501` retira la pestaña **Reportes** de Negocios.
El enlace antiguo abre **Overview / Resumen** y los GET nativos
`sales/reports/summary` y `sales/reports/top-products` responden 404
en la integración. Para AI-16.03 y AI-16.12 cotejar **Ventas**, las
fuentes y operaciones restringidas de NodiaAI que publique el manifiesto
vigente, y datos de control en PostgreSQL aislado cuando corresponda.
[Plan94 §59](../mvp/94-business-point-of-sale-and-product-refactor.md#59-ajustes-de-la-revisión-ocr-y-del-detalle-de-negocios--2026-12-07).

Para implementar GTC-01 se preparó una
[instalación aislada de la VM](../mvp/119-gemini-agentic-tool-calling-plan.md#6-laboratorio-preparado-para-gtc-01--2026-12-07).
El [corte inicial de verificación](../evidence/nodia-ai-gemini-sdk-tool-calling-vm-20261207.md)
registra los fixtures disponibles en `localhost:5175`, los valores correctos de
Productos y el comando de la sonda aislada. Volver a verificar el release y
autorizar la sesión del candidato antes de ejecutar los casos desde el chat.
[Integración del Worker en la VM](../evidence/nodia-ai-gemini-sdk-worker-vm-20261207.md).

Antes de GTC-QA-01, verificar que el módulo Negocios y su grupo estén activos
en la VM. Usar el destino canónico `/business` según ADR-092 y comprobar en
el catálogo de NodiaAI que la cuenta de QA puede leer las capacidades
`nodia_businesses_list` y `nodia_products_list`. Una base nueva con Core
instalado puede tener los datos de prueba y requerir ese módulo antes de
admitir el turno.

## Alcance del piloto y paridad de dominios

El perfil SDK `business_reads` ofrece un subconjunto de Negocios con
lecturas de Market, Proveedores, Caja y Ventas, además de los artefactos y
el OCR habilitados para la selección. La edición de Producto usa el perfil
separado `product_update_proposal`. Los perfiles actuales del SDK dejan
fuera Arriendos, Finanzas personales y parte de las lecturas de Negocios.
El contrato del SDK admite hasta 16 herramientas por turno. Consultar los
[perfiles de Server](../../nodia-server/src/nodia-ai-tools/config/tool-selection-profiles.json)
y el [contrato del host](../../nodia-gemini-microservice/sdk_chat_contract.py).

La VM acreditó 15 combinaciones de las listas de Proveedores, Caja y
Ventas y la propuesta confirmada de Producto en cinco selecciones en
Medio. Helium Medio acreditó texto, cierre y ACK en el piloto. Sus
lecturas y propuestas siguen pendientes de ejecución.
[Lecturas en VM](../evidence/nodia-ai-gemini-sdk-business-reads-vm-20261208.md) ·
[Propuestas](../evidence/nodia-ai-gemini-sdk-parity-vm-20261208.md) ·
[Helium Medio](../evidence/gemini-helium-agentic-20261224.md).

## Casos desde el producto

| Caso | Recorrido | Comprobación |
| --- | --- | --- |
| **GTC-QA-01 · Primera lectura de Productos** · IA | En un chat nuevo, aplicar la selección compatible de Gemini Agentic SDK. Para una primera ejecución usar un modelo descubierto todavía sin recibo de inferencia para ese propósito. Enviar una sola vez «Muéstrame los productos activos de GTC-01 QA Negocio A. Muestra los primeros 5 productos ordenados por nombre con sus precios vigentes en CLP y dime cuántos productos activos hay en total». | Seleccionar y observar cuesta cero inferencias. El primer envío llega al SDK con la misma tupla, sin exigir un recibo generativo previo. Comprobar `nodia_businesses_list` y `nodia_products_list` completadas para el mismo negocio, filtros y salida contra Market. Correlacionar callback directo, estado terminal, cierre y ACK. Recargar y reabrir conserva IDs y registra cero envíos nuevos. |
| **GTC-QA-02 · Texto, alcance y continuidad** · IA | Ejecutar AI-01 a AI-04, incluido conteo, oferta, paginación, negocio ambiguo e inexistente. Ejercitar AI-13 si el cambio alcanza la compactación. | Verificar la selección, las consultas y páginas según el contrato, la aclaración explícita para ámbitos ambiguos y la persistencia sin nuevos despachos. El caso de texto acredita texto. Registrar por separado la lectura y cualquier compactación generativa. |
| **GTC-QA-03 · Lecturas por dominio** · IA | Ejecutar AI-05 y AI-16 en las familias aplicables del catálogo publicado. Incluir Negocios, Market, Proveedores, Caja, ventas de POS y lecturas de otros dominios con alcance conocido. | Cada resultado coincide con su recibo y el módulo nativo. La cobertura de ventas o reportes usa las lecturas autorizadas del catálogo del release. Los pedidos de crear, editar, confirmar, anular o descartar ventas registran cero preparaciones ejecutables y cero efectos, incluidas propuestas históricas (AI-06). |
| **GTC-QA-04 · Propuesta y confirmación** · IA | En el lab, seguir AI-07 con una preparación de Producto publicada y un fixture propio. Abrir la revisión, probar confirmación obsoleta y confirmar la revisión válida mediante el botón humano. Reabrir el recibo. | El gateway prepara la revisión, con cero efectos hasta confirmar. El servidor revalida actor, acción, recurso, revisión, hash y challenge. Un doble clic o lectura de recuperación conserva un único efecto y un recibo comprobado contra el recurso nativo. |
| **GTC-QA-05 · Adjuntos, OCR e imagen** · IA | Aplicar AI-08, AI-09, AI-10 y AI-14 a cada modalidad anunciada o afectada. Probar modalidad y MIME por separado con marcadores verificables. Para OCR nativo cubrir NEG-12 a NEG-14. | Verificar originales, proyecciones, salida, cierre y recibo por carril. En OCR conversacional verificar selección, estado y ACK de planificación antes de extracción separada, y cotejar borrador y comparación. Cada combinación no soportada o pendiente conserva su estado. |
| **GTC-QA-06 · Selección, indicadores y recuperación visible** · Manual | Aplicar/cancelar la selección, conservar borrador y reabrir un chat histórico. Recorrer PROV-01 a PROV-05 y AI-12. En laboratorio inducir 429 de consulta de estado y observar reconexión. | Verificar contrato real por selección, ES/EN, teclado y móvil/escritorio. El candidato compatible anuncia `supports_tools:true` y `supports_mcp:false`. Comprobar la lectura de respuestas históricas sin `supports_tools` y el respeto de `false` explícito según su adaptador. Recuperar estado y recibo por lectura, respetar `Retry-After` cuando exista y contar cero envíos nuevos. |
| **GTC-QA-12 · Paridad de Arriendos, Finanzas y Negocios** · IA | Cotejar en laboratorio la vía Gemini CLI/MCP de referencia y el candidato SDK. Para cada selección aplicable de la [matriz de IA](README.md#matriz-de-ia), cubrir Negocios, Arriendos y Finanzas personales con [AI-16.01 a AI-16.08 y AI-16.12](nodiaAI-lecturas.md#casos) y el inventario y las propuestas permitidas con [AI-17 y AI-18](nodiaAI.md#casos). Usar los mismos fixtures y, cuando esté disponible en ambas vías, el mismo modelo y esfuerzo. | Comparar el inventario con el catálogo y el perfil efectivos. Acreditar llamada MCP o callback SDK, autoridad y recibo del gateway, resultado del módulo nativo, cierre y ACK. Confirmar las propuestas permitidas desde la revisión autenticada y comprobar un único efecto. Las ventas y reportes conservan solo lectura según AI-06. Registrar por separado los casos excluidos por el perfil del SDK como `no soportado` con fuente, y los que carezcan de precondición o evidencia como `bloqueado`. |

GTC-QA-01 pasó por la API del chat de la VM para la primera selección
`gemini-4-carbon-medium`, Agentic en Medio. La verificación se repitió
en la primera ejecución de `gemini-4-neon-medium` y
`gemini-4-hydrogen-medium`. En cada turno se cotejaron los datos con
Market, ambas lecturas, tres permisos generativos, cero mensajes MCP,
cierre, ACK y dos GET de reapertura sin nuevos envíos. El recorrido
gráfico queda dentro de las comprobaciones de GTC-QA-06.
[Resultados por selección](../evidence/nodia-ai-gemini-sdk-worker-vm-20261207.md#primera-lectura-con-autorización-de-google).

En el mismo alcance, `claude-sonnet-5-5-medium` pasó tras corregir el
formato local de catálogo. `claude-opus-5-5-medium` llegó a la primera
lectura y se detuvo al validar el historial en GTC-01. Con el guard de
GTC-02, Opus en Medio completó un chat nuevo del Negocio B con ambas
lecturas, contraste con Market, cierre, ACK y reapertura. Las doce
selecciones restantes del catálogo carecían de Medio en el selector de
la VM.
[Formato y casos iniciales](../evidence/nodia-ai-gemini-sdk-worker-vm-20261207.md#segundo-formato-de-catálogo-del-sdk) ·
[Evidencia de GTC-02](../evidence/nodia-ai-gemini-sdk-business-reads-vm-20261208.md).

### Resultados de GTC-02 en la VM

La cuenta de QA es el único `super_admin` sintético del candidato en
`localhost:5175`. Todas las selecciones ejecutadas son Agentic de la
conexión SDK `1`, con esfuerzo Medio.

| Caso | Evidencia observada | Variantes pendientes |
| --- | --- | --- |
| GTC-QA-02 | Carbon completó texto desde la interfaz con un envío y cero callbacks. Opus completó la primera página desde la API y la segunda desde el chat, con 12 activos y los cinco precios por página verificados. La recarga conservó los turnos y los contadores. | Repetir las variantes de texto, alcance y continuación aún sin fila acreditada. |
| GTC-QA-03 | Pasaron 15 de 15 combinaciones de las listas de Proveedores, Caja y Ventas en las cinco selecciones compatibles con Medio. Una solicitud de crear y confirmar una venta con Carbon quedó en texto y remitió al POS manual. | Completar otras lecturas del catálogo y las variantes de AI-06. |
| GTC-QA-06 | La interfaz aplicó Carbon y Medio, mostró la selección persistida de Opus y sus recibos, y conservó el chat al recargar. | Los casos restantes de configuración, estados, idiomas, móvil y recuperación con 429. |

El detalle de cada turno, su cierre y sus recibos está en la
[evidencia de VM](../evidence/nodia-ai-gemini-sdk-business-reads-vm-20261208.md).
Los [doce IDs sin Medio](../evidence/nodia-ai-gemini-sdk-worker-vm-20261207.md#selecciones-sin-medio-en-el-menú)
se registran como no soportados para esta matriz. Desde la API normal de
NodiaAI, Codex Agentic con `gpt-6.2-sol` y Medio pasó el recorrido
equivalente de Productos en el mismo fixture, tras acreditar sus
herramientas. Registró dos lecturas, los cinco precios y 12 activos,
cierre, ACK y reapertura. `gpt-6.1-sol` conserva su bloqueo histórico
de acreditación. [Evidencia de Codex](../evidence/nodia-ai-gemini-sdk-parity-vm-20261208.md#codex-agentic-con-el-mismo-fixture).

### Resultados de GTC-QA-04 en la VM

| Selección de conexión SDK 1, Agentic y Medio | Preparación y confirmación | Cobertura |
| --- | --- | --- |
| `gemini-4-carbon-medium` | Desactivación de Producto preparada por NodiaAI. Pasaron la confirmación inicial por API y un segundo caso con el botón en Chromium. | Pasa revisión gráfica y reapertura. La prueba API comprobó idempotencia de la confirmación. |
| `gemini-4-neon-medium`, `gemini-4-hydrogen-medium` y `claude-sonnet-5-5-medium` | Cada selección preparó una desactivación y se confirmó su revisión exacta con el botón en Chromium. | Pasan hash obsoleto, recarga, recibo y una sola escritura por selección. |
| `claude-opus-5-5-medium` | Preparación desde la API de chat y revisión 1 confirmada con el botón en Chromium. El hash anterior obtuvo 409. La recarga mostró el recibo completado y el producto quedó inactivo con un solo avance de versión. | Pasa revisión y confirmación gráfica de esta variante. |

Los turnos conservan la preparación publicada y el cierre SDK v4
con ACK. Se verificaron cero ejecuciones antes de confirmar y una
después en el recurso nativo. En ese corte, GTC-QA-05 confirmó que Carbon
carecía de originales acreditados y de OCR conversacional e imagen
elegibles. La orden `/imagen` se rechazó con cero despachos.
[Evidencia por selección](../evidence/nodia-ai-gemini-sdk-release-qa-20261208.md#1-qa-del-chat).

### Ronda de modalidades del 8 de diciembre

En GTC-QA-05 la sonda privada de la conexión 1 acreditó con Carbon en Medio
PNG, JPEG, WebP, PDF y WAV, con ACK por MIME. El candidato sólo anuncia los
formatos acreditados de cada selección. En la API autenticada pasaron PNG,
PDF y WAV con Carbon en Medio. Opus en Medio pasó GTC-QA-02 para AI-13 con seis
fuentes, dos permisos y acuse de compactación antes de responder.
En AI-14 el CSV de Productos de Carbon en Medio cerró con ACK y
descarga cotejada desde la referencia publicada en el chat.
La planificación de OCR con Carbon en Medio cerró con ACK. La extracción
agotó el plazo en dos intentos frescos, el segundo con la espera
corregida. Registrar OCR como pendiente de resultado. `/imagen` queda
bloqueada hasta acreditar un destino de generación en la conexión SDK.
[Evidencia de modalidades](../evidence/nodia-ai-gemini-sdk-modalities-20261208.md).

Para la promoción del 13 de diciembre, cotejar una factura en imagen
por el CLI y el SDK cuando su sesión esté disponible. Confirmar que el
OCR anuncia imágenes según el adaptador. Un PDF de factura con solicitud explícita de OCR
debe recibir un rechazo antes del primer permiso. Un PDF de consulta
general conserva su acceso por formato verificado.

Para GTC-QA-02, repetir AI-13 con historial sintético cuyo marcador figure
sólo en un mensaje previo. Comprobar la cita literal y el texto recuperado,
dos permisos totales y el ACK de compactación anterior al despacho de
respuesta. Reabrir conserva el historial, el estado y el presupuesto.
Para AI-08 y AI-09, verificar el tamaño máximo anunciado, los originales y
el ACK previo a la etapa OCR. Para AI-14, abrir cada artefacto emitido como
su titular, comprobar los bytes contra el recibo y repetir la lectura con
autoridad revocada. Verificar las salidas desde el chat además del callback.

En las variantes con herramientas, una respuesta de texto sin llamada
recibida o con un recibo de otro intento falla la comprobación. Exigir
traza de despacho SDK y recepción por ToolGateway, con ausencia del hijo
`native_mcp_stdio.py` y de eventos `tools/list` o `tools/call` atribuibles
al candidato. Usar los IDs y esquemas como referencia de verificación y
enviar preguntas en lenguaje natural desde el chat.

## Pruebas de integración aislada

| Caso | Qué simular y medir |
| --- | --- |
| **GTC-QA-07 · Frontera del callback** | Comparar definiciones registradas por el SDK con hashes y versiones del catálogo visible. Probar nombre y schema inválidos, salida inválida o excesiva, función retirada, grupos de llamadas, llamada duplicada con el mismo ID y huella, conflicto de identidad, entrega tardía y recuperación del mismo resultado. Las funciones técnicas y de negocio pasan por el gateway registrado y las fronteras de contexto, tiempo y bytes. La traza del host acredita cero ejecución de capacidades nativas externas al catálogo. |
| **GTC-QA-08 · Autoridad vigente** | Usar fixtures de propietario, colaborador y actor ajeno. Cubrir módulo o acción ausente, destino fuera del ámbito, revocación entre admisión y callback, y sesión, conexión, intento, catálogo o fence incorrectos. Correlacionar rechazos, cero lectura ajena y cero escrituras. Validar ámbito, filtros y respuesta también cuando el callback sea válido con permisos vigentes. |
| **GTC-QA-09 · Presupuesto y concurrencia** | Inspeccionar la reserva durable antes de cada envío generativo efectivo del SDK, incluidas continuaciones de herramientas y compactación. Cubrir agotamiento antes del envío, llamadas paralelas de una respuesta, reinicio y pérdida de conexión después de reservar. Verificar topes del plan, contador acumulado, plazos, propiedad del perfil y deduplicación con recursos aislados. Las pruebas exigen cero envíos implícitos de título, fallback o retry. |
| **GTC-QA-10 · Cierre, OAuth y 429** | Probar login, renovación, expiración y revocación de perfil; comprobar renovación fallida sin login interactivo disparado por el worker. Cubrir fallo antes del envío, cuota/429 conocida, Stop, resultado incierto tras enviar, caída de Worker o Native, pérdida de terminal o del ACK y lectura de estado después de reiniciar. Verificar cierre del proceso y descendientes, identidad exacta de la prueba, exclusión hasta conciliar y un ACK idempotente. El resultado remoto incierto conserva su estado y registra cero reenvíos. |
| **GTC-QA-11 · Historial, regresión y reversión** | Recuperar intentos y ACK pendientes con descriptores MCP y SDK durante el corte y su reversión, con historial legible y cero reejecuciones. Antes de instalar una versión que carezca del reconciliador de un transporte, comprobar que sus pendientes quedaron conciliados. Tras la reversión planificada, comprobar despacho nuevo por el canal elegido y reconciliación por la identidad persistida del intento original. Ejecutar controles de Codex Agentic y Gemini/OpenAI API key según el alcance, y pruebas nativas de Teacher (TEA-05/16), Nodia CV (CV-03/11) y OCR. Registrar cada transporte, permiso, modalidad y selección exactos. |

El primer ensayo cubrió parte de GTC-QA-07. Ejercitó el motor real con dos
lecturas seriales, un ID recibido y otro asignado localmente, esquemas
cerrados, argumentos originales, `finish` y cierre. La variante con límite
de tres POST conservó `MAX_MODEL_CALLS_EXCEEDED` y acreditó `FINISH / DONE`.
El proveedor simulado rechazó antes del callback una cadena en `page` y
campos de presentación que quedarían ocultos en el hook. El recorrido con
ToolGateway y PostgreSQL desechable comprobó la lectura encadenada, los
dos recibos y el rechazo tras revocar el grant, como parte de GTC-QA-08.
El segundo ensayo verificó el presupuesto durable en PostgreSQL para GTC-QA-09
y la prueba terminal con ACK para GTC-QA-10 con resultados controlados. El
candidato en la VM usa un perfil Agentic dedicado. La calificación funcional
vincula OAuth, selección y recibos de un mismo turno autenticado.
[Evidencia del Worker](../evidence/nodia-ai-gemini-sdk-worker-vm-20261207.md).

Usar la [ejecución por capas del
plan91](../mvp/91-ai-provider-onboarding-verification.md#ejecución-por-capas-y-comandos).
Aplicar las pruebas P01–P16 pertinentes y A01–A08 cuando cambie el
carril API key. Ejecutar unitarias de límites y validación, contratos Python
y Node, integración con PostgreSQL desechable y verificación del paquete.
Registrar por separado qué pruebas usan transporte controlado y cuáles
ejecutan inferencias reales. Los registros y la respuesta del modelo se
verifican como fuentes de evidencia independientes.

Para el control documental del catálogo, ejecutar desde `nodia-server`
`npm run build`, `npm run context:prepare` y
`npm run test:nodia-ai:knowledge`. El segundo comando genera los pins
fuente que contrasta el verificador. La ficha candidata debe quedar fuera
por su estado de publicación.

## Comparación de recursos en la VM

1. Emparejar MCP y SDK con la misma pregunta válida de GTC-QA-01, modelo,
   Medio, datos, catálogo, presupuesto y concurrencia. Fijar ambos
   manifiestos y versiones y anotar cualquier diferencia material de
   sesión, configuración, recursos o carga. Si la referencia MCP carece
   de herramientas activas en el entorno o falta un par comparable,
   registrar `bloqueado` para la comparación. Un turno sólo de texto
   acredita el consumo de ese turno. El canario MCP aporta un callback
   `tools/call` de Productos, su recibo y su terminal. El SDK aporta
   el callback directo, el recibo y el terminal de la misma lectura.
2. Tomar una ventana en reposo inmediatamente antes y muestrear desde
   el envío hasta cierre y ACK. Registrar reloj, intervalo de muestreo,
   PIDs correlacionados por intento y roles del proceso, cardinalidad de
   llamadas y envíos, duración y estado terminal. Tomar muestras del
   puente, CLI y supervisor en MCP, y del host y descendientes del SDK.
   Registrar CPU acumulada por proceso desde `/proc/<pid>/stat`,
   RSS pico observado y, si es legible, PSS desde `smaps_rollup`. Para
   Gemini, API y Worker, usar cgroup v2 `memory.current` y la diferencia
   de `usage_usec` en `cpu.stat`. Marcar los procesos que el intervalo no
   permita observar y los contadores inaccesibles. La última lectura de
   un proceso antes de salir sólo da una cota inferior de su CPU.
   Distinguir pico observado de un máximo exacto del kernel.
3. Alternar el orden e intentar al menos tres pares completados cuando
   el presupuesto autorizado lo permita. Publicar el número de
   muestras, mediana y rango de RAM, CPU y duración, además de fallos o
   resultados inciertos. Informar el consumo absoluto de cada
   componente y el incremento sobre reposo. Tratar RSS y PSS como
   medidas distintas y usar los contadores agregados para estimar el
   consumo total. La estimación de ahorro requiere pares completados
   comparables. Las medidas de la VM describen el entorno ensayado.

### Resultado de la consulta de precios en la VM

Completaron tres pares Gemini 4 Carbon en Medio con el mismo negocio,
pregunta, cinco precios y total cotejados con Market. El SDK usó dos
lecturas y MCP usó descubrimiento y entre cuatro y cinco lecturas de
negocio. Los seis turnos cerraron y acusaron. Esta comparación acredita
el recorrido completo con sus respectivos perfiles.
[IDs, métricas y límites de la medición](../evidence/nodia-ai-gemini-mcp-sdk-comparison-vm-20261208.md#medición-de-gemini-climcp-y-sdk).

### Resultado del conteo con dos herramientas

El nuevo ensayo de GTC-QA-02 pasó en un clon del Negocio B para
`gemini-4-carbon-medium` en Medio, Agentic, en la conexión 2
CLI/MCP y la conexión 1 SDK. Ambas entradas de la API de chat
completaron el mismo perfil de dos lecturas y devolvieron 12 activos,
con cierre, ACK y reapertura verificados. Tras el primer par medido
con un recambio, pasaron dos pares alternados con runtimes
estabilizados. Para este conteo, el SDK mostró menor RAM pico
absoluta y mayor CPU total y tiempo al ACK en los dos pares.
[Recibos y métricas](../evidence/nodia-ai-gemini-sdk-release-qa-20261208.md#3-medición-con-runtimes-estabilizados).

La reversión de API, Worker y adaptador privado se ensayó con la cola
drenada en la VM. Un ensayo controlado de GTC-QA-11 con PostgreSQL
real y proveedor sintético pasó la conciliación de pendientes v1 y v4,
acuse perdido, reapertura y despacho nuevo tras revertir. Registró
un despacho nuevo y cero reenvíos de intentos históricos.
[Evidencia de recuperación](../evidence/nodia-ai-gemini-sdk-release-qa-20261208.md#2-recuperación-y-regresiones).

## Evidencia y puertas de salida

| Puerta | Evidencia requerida |
| --- | --- |
| **Candidato local** | Contratos, aislamiento, presupuesto, recuperación y compatibilidad histórica de GTC-QA-06 a GTC-QA-11. Paquetes reproducibles y matriz inventariada con filas pendientes justificadas. |
| **Piloto funcional en VM** | Release e identidades verificadas, primera consulta GTC-QA-01 y lecturas reales del alcance piloto, comparadas con el origen. Varias selecciones representativas en Medio, incluida una primera ejecución, con cierre y ACK. Resultados de autorización/concurrencia y controles de regresión aplicables. Mantener la lista de filas faltantes de la matriz. |
| **Retiro del MCP del chat** | Para [GTC-04 del Plan 119](../mvp/119-gemini-agentic-tool-calling-plan.md#4-entregas-y-primer-pendiente), completar la matriz aplicable de la VM por selección y modalidad. Ejercitar reversión y conciliación de intentos anteriores. Acreditar con GTC-QA-12 la paridad de lecturas, inventario y propuestas permitidas en Arriendos, Finanzas personales y Negocios. Una brecha del perfil SDK en el alcance que se reemplaza mantiene pendiente el retiro. Una adopción productiva autorizada requiere su propio release, actores, mediciones y resultados. En producción usar lecturas acotadas y las operaciones técnicas aprobadas para la ronda. |

Registrar por fila `pasa`, `falla`, `bloqueado` o `no soportado` junto
a release, entorno, propósito, IDs de proveedor/conexión/modelo/esfuerzo,
transporte y generación de configuración/sesión, caso, fixtures, turno,
intento, estado, número de envíos, recibo, cierre y ACK. Cerrar con el
conteo por estado, pruebas pendientes y razones. Conservar los resultados
inciertos con su identidad original.

Archivar los chats de prueba, retirar sólo fixtures y adjuntos propios
según su alcance, verificar que los procesos de la prueba y los locks
pendientes quedaron cerrados o conciliados y registrar cualquier
limpieza pendiente. Conservar métricas, diags sanitizados y capturas
temporales en `.tmp/` u `output/`. En Git guardar sólo evidencia textual
consolidada, sin datos personales, credenciales, cuerpos de peticiones
ni capturas. [Política de evidencia](../evidence/README.md) ·
[Registro de QA](README.md#registro-y-cierre).

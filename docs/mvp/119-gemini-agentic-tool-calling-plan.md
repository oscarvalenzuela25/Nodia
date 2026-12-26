# Retiro de MCP del chat Gemini Agentic y llamadas directas a herramientas

> Estado al 2026-12-08. GTC-03 en verificación sobre el piloto SDK de la VM. La adopción y el retiro del puente siguen sujetos a la puerta de salida de QA.
> Rama: `codex/gemini-agentic-tool-calling`, desde `origin/development` en `7d3be2501`.
> Decisión: [ADR-130 propuesto](../architecture/decisions/ADR-130-gemini-agentic-native-tool-calls.md). Aceptación: [plan de QA](../QA/gemini-agentic-tool-calling.md). Contexto: [ficha candidata](../nodia-ai/knowledge/nodia-ai/features/gemini-agentic-tool-calling.md).

La [ronda de modalidades del 8 de diciembre](#9-modalidades-multimodales-y-artefactos--2026-12-08)
registra el alcance del candidato y las comprobaciones pendientes.

## 1. Resultado esperado

Las herramientas de NodiaAI se registran como funciones del runtime Agentic
en ambos proveedores. Gemini usa funciones Python del SDK de Antigravity.
Codex usa las herramientas dinámicas del App Server. Ambos reciben el
catálogo autorizado del turno y consultan los datos a través de
`ToolGateway`. Al completar la transición, el chat Gemini Agentic deja de
iniciar el CLI para operar herramientas y retira su puente MCP por `stdio`.

La persona inicia una conversación desde `/nodia-ai`, elige Gemini Agentic,
modelo y esfuerzo compatibles, y pregunta por un negocio al que tiene acceso.
La misma entrada permite ver la respuesta, el resultado de la consulta, sus
referencias y el estado al reabrir. Si hace falta autenticar el perfil SDK,
el producto lo indica antes del envío y usa el flujo seguro de conexión.
Una cuenta con sesión válida puede elegir un modelo compatible descubierto que
todavía no se ha usado en Nodia.

El alcance abarca el chat, su contexto y las modalidades que usan este
adaptador. Se mantienen las reglas de Gemini API key, OpenAI, Teacher, CV y
el OCR nativo fuera de la conversación. El plan no incorpora un servidor MCP
externo ni una nueva capacidad comercial.

## 2. Referencia de Codex y punto de partida

| Paso | Codex Agentic en Nodia | Gemini Agentic actual | Gemini SDK propuesto |
| --- | --- | --- | --- |
| Iniciar con la selección explícita | App Server abre hilo con modelo y esfuerzo efectivos. | Antigravity CLI usa sesión y catálogo propios. | El SDK recibe el destino exacto de la conexión descubierta y el host comprueba el destino antes del envío. |
| Presentar herramientas | Server pasa descriptores como `dynamicTools`. | El CLI descubre el MCP privado con `tools/list`. La descripción del catálogo también puede formar parte del contexto. | El host registra los descriptores como funciones Python con esquemas explícitos. |
| Consultar Productos | El App Server entrega `item/tool/call` al adaptador y éste llama al gateway. | `tools/call` pasa por el puente Python y un intercambio privado con Server. | Un callback del SDK entrega la llamada al mismo gateway a través del canal privado existente. |
| Terminar y reabrir | Recibo del turno y prueba de salida del proceso, con conciliación y acuse. | Recibo del gateway, terminal propio y acuse de Gemini. | Se mantiene la misma experiencia y se registra la identidad de la ejecución SDK para conciliación. |

La referencia para el flujo es el [App Server de Codex documentado por OpenAI](https://learn.chatgpt.com/docs/app-server#dynamic-tool-calls-experimental)
y el [corte AI-39 de Nodia](85-nodia-ai-ai39-codex-runtime.md), que usa el
catálogo y el gateway comunes. La verificación del candidato parte del
[caso AI-02](../QA/nodiaAI.md#casos) desde la interfaz habitual. No se
deduce la disponibilidad del modelo por su nombre.

El [SDK documenta funciones Python y esquemas explícitos](https://antigravity.google/docs/sdk/tools/#provide-an-explicit-json-schema-toolwithschema).
Su [autenticación pública](https://antigravity.google/docs/sdk/authentication/)
enumera claves, credenciales de Google Cloud y modelos locales. Nodia ya
verificó un host acotado con OAuth personal para Teacher y texto en CV.
Ese antecedente usó un perfil separado del CLI y un control `finish`.
Queda por verificar que el paquete fijado permita registrar y ejecutar
herramientas de negocio con el acceso Agentic acordado. [Teacher SDK](../architecture/decisions/ADR-094-teacher-gemini-bounded-sdk-host.md) ·
[CV en VM](../evidence/nodia-cv-agentic-baseline-vm-20261125.md#paso-5-gemini-agentic-en-el-piloto-aislado-de-la-vm).

La ronda anterior de [lecturas reales](../evidence/qa-nodiaai-lecturas-produccion-20261129.md)
verificó resultados de Productos y también turnos inciertos después de
lecturas completadas. El [diagnóstico de Productos](../evidence/nodia-ai-gemini-products-recovery-20261121.md#frontera-del-timeout-observado)
registra otra espera antes de la primera llamada, con causa indeterminada.
En el muestreo del 2026-12-07 en Truobox hubo tres turnos de texto, con
Carbon, Neon e Hydrogen en Medio, que informaron que carecían de herramientas.
El muestreo no observó un proceso MCP. La mediana del contenedor Gemini en
reposo fue 172,46 MiB en una ventana de 8,01 s. Falta una comparación de
consultas efectivamente ejecutadas para estimar el costo del puente.

## 3. Integración propuesta

### 3.1 Sesión Agentic, selección y disponibilidad

- Fijar hashes del SDK, motor, host, puente OAuth y configuración. Reutilizar
  las piezas verificadas de Teacher/CV cuando sus contratos sean compatibles.
  Documentar qué perfil OAuth se vincula a la conexión Gemini y cuándo requiere
  autorización humana. Probar alta, renovación, desconexión y cambio de época.
  La inferencia no puede abrir un login interactivo inesperado. Si compartir un
  perfil está autorizado, todos sus consumidores coordinan la misma exclusión
  física y conservan sus políticas de ejecución por propósito.
- Usar el catálogo descubierto o configurado y la selección guardada para
  cada intento. Comprobar compatibilidad estructural del paquete, modelo,
  esfuerzo, modalidad, credencial y permisos. Una selección compatible de
  primera vez entra al flujo normal sin una inferencia anterior como requisito.
  Generar el recibo real con el resultado del intento y registrar la selección
  exacta. La evidencia necesaria para publicar el adaptador se verifica por
  alcance antes de la adopción, conforme al [Plan91](91-ai-provider-onboarding-verification.md).
- Separar elegibilidad de herramientas de verificación empírica. La
  observación del candidato expresa `supports_tools` según el contrato de
  ejecución y `supports_mcp: false`. Actualizar la resolución común por
  contrato de adaptador para reconocer esas herramientas en Agentic.
  Preservar la lectura del contrato histórico de Gemini y la marca heredada
  que Codex usa hoy para sus herramientas dinámicas. Mantener el contrato del
  chat API key. Un error de autenticación, incompatibilidad o falta de
  autorización se muestra con su motivo. Elegir el SDK no cambia el modo,
  modelo, esfuerzo o credencial por un error.

### 3.2 Catálogo y callback de funciones

- Mantener un solo registro de publicaciones y esquemas. Nodia Server calcula
  el catálogo permitido por chat, permisos, versión y contratos. El proceso
  Python recibe esa instantánea y registra funciones en memoria con esos
  nombres, descripciones y esquemas. Comprobar en el binario fijado que conserva
  los tipos, restricciones y argumentos JSON sin coerciones que cambien el
  contrato. Usar el equivalente público a `ToolWithSchema` si existe en ese
  paquete. Registrar desviaciones por contrato y detener la migración de una
  capacidad que no se pueda representar o validar fielmente.
- Reutilizar el canal privado iniciado por Nodia Server y su credencial de
  servicio. El adaptador propone un contrato versionado para inicio, progreso,
  solicitud/resultado de función, cancelación, observación y acuse. El worker
  sigue consumiendo ese canal desde su proceso existente. El runtime SDK
  entrega argumentos originales y recibe una salida acotada ya validada.
- Ligar cada llamada a intento, operación, selección y contrato congelado.
  Exigir un ID estable dentro de esa operación y límites de tamaño, cantidad,
  plazo y concurrencia. El gateway revalida sesión, grant, módulo y pertenencia
  del recurso en cada checkpoint, aplica esquema de entrada y salida, y conserva
  el recibo de la operación. Rechazar callbacks ajenos, tardíos o duplicados con
  argumentos cambiados. Limitar la ejecución concurrente del SDK según la
  política común y conservar orden/resultados cuando aplique.
- Admitir sólo las funciones autorizadas. Aislar cuenta, directorio y
  dependencias del host. Deshabilitar herramientas nativas de shell, archivos,
  red, subagentes, descubrimiento de skills y servidores externos. Cuando un
  carril habilite un original de archivo, conservar su contrato y alcance
  exactos. La generación recibe las proyecciones del gateway y no el acceso a
  PostgreSQL, credenciales o endpoints arbitrarios.

### 3.3 Presupuesto, propuestas y recuperación

- Reservar antes de cada envío efectivo al proveedor, incluidas continuaciones
  y compactación. El total del SDK y su guard se concilia con el presupuesto
  durable del worker. Usar los topes vigentes de
  [política50](50-nodia-ai-ai04-runtime-policy.md) y medir el contexto generado
  por los constructores que realmente envían la inferencia. Mantener una cota
  separada para bytes de catálogo y resultados. Sin retries implícitos del
  transporte o SDK tras un envío incierto.
- Mantener la preparación de propuestas y su revisión, hash, confirmación
  humana e idempotencia. El SDK sólo consulta o prepara. Las ventas y fuentes
  de reportes publicadas siguen en solo lectura. El ajuste
  [Plan94 §59](94-business-point-of-sale-and-product-refactor.md#59-ajustes-de-la-revisión-ocr-y-del-detalle-de-negocios--2026-12-07)
  retira las rutas nativas de Reportes del detalle de Negocios. Este plan
  conserva los contratos de consultas de NodiaAI vigentes sin restaurarlas.
- La primera ampliación de propuestas del SDK cubre solicitudes explícitas de
  actualización de Producto. Congela un perfil con el preparador publicado y
  las lecturas de Negocios y Productos que autorice el gateway. Conserva dos
  callbacks por turno y un envío de finalización. Con negocio y producto
  resueltos, el preparador puede crear la propuesta. Cuando resolver ambos
  consume el turno, se pide una nueva instrucción explícita sobre el producto
  identificado. El resultado se revisa y confirma por el flujo común de Nodia.
- Versionar la identidad de operación para distinguir ejecución y recuperación
  de Gemini CLI/MCP y Gemini SDK. Continuar conciliando y acusando intentos
  anteriores por su runtime original. El terminal del SDK debe acreditar
  selección y operación exactas, salida válida cuando corresponde y cierre
  comprobable del host y sus procesos. Tras el commit local, procesar el ACK
  idempotente por su runtime. Timeout, desconexión y Stop conservan el estado
  remoto desconocido cuando carece de evidencia. Reabrir, conciliar o revertir
  un release no vuelve a enviar una inferencia ni repite un efecto.

## 4. Entregas y primer pendiente

| ID | Entrega | Criterio de salida |
| --- | --- | --- |
| GTC-01 | Viabilidad del host en VM. Verificar SDK, herramienta dinámica con esquema cerrado, OAuth Agentic y lectura de Productos mediante el gateway. | Una selección descubierta de primera vez, con esfuerzo Medio aplicable, completa la lectura bajo autoridad, devuelve el dato contrastable y deja prueba terminal y ACK. Validar entrada inválida y revocación en ensayos aislados. Si el paquete, OAuth o el contrato fallan, registrar el bloqueo exacto y conservar el transporte vigente. |
| GTC-02 | Candidato de chat con texto, selección, continuación y catálogo de lecturas. | Pasan las lecturas de matriz por selección, varios modelos representativos y caso de primera vez. Se comparan los resultados con el flujo de Codex y las vistas nativas. Se registran presupuesto, callbacks, cierre tras caída e incertidumbre sin reenvío. |
| GTC-03 | Paridad del alcance de chat publicado. | Pasan propuestas confirmables humanas, recuperación, compactación, referencias/artefactos, adjuntos y modalidades habilitadas del candidato, así como las regresiones del resto de consumidores. Se comparan RAM, CPU y comportamiento del mismo flujo CLI/MCP y SDK. |
| GTC-04 | Transición y retiro del puente del chat Gemini. | Aceptación completa de laboratorio y adopción autorizada. El nuevo tráfico de chat usa SDK. Los intentos históricos quedan conciliados o gobernados por su ruta versionada. Una vez drenado el runtime legado, retirar los puntos de inicio MCP, los descriptores y el puente dedicados que ya no tienen consumidores. Verificar ausencia de proceso `native_mcp_stdio.py` y tráfico `tools/list`/`tools/call` en el nuevo chat, historial legible y reversión ensayada. |

El candidato de **GTC-02** está instalado en la VM. Corrige la
continuación de Opus en el SDK y ofrece texto más doce lecturas publicadas
de Negocios, Market, Proveedores, Caja y Ventas. Se cotejó con Market el
primer turno de Opus y su paginación desde la interfaz. El caso de texto
desde la interfaz usó Carbon con cero callbacks. Pasaron las 15
combinaciones de Proveedores, Caja y Ventas con cinco selecciones en
Medio y el cotejo con el módulo nativo. [Evidencia de GTC-02](../evidence/nodia-ai-gemini-sdk-business-reads-vm-20261208.md).

Quedan variantes de GTC-02 por selección en la matriz. Codex Agentic
con `gpt-6.2-sol` y Medio pasó la acreditación de herramientas y la
misma consulta del Negocio B. Leyó cinco precios y 12 activos mediante
dos funciones dinámicas, con cierre y ACK. Esta prueba acredita la
selección exacta ejecutada. [Evidencia de Codex](../evidence/nodia-ai-gemini-sdk-parity-vm-20261208.md#codex-agentic-con-el-mismo-fixture).

GTC-03 verificó la desactivación sintética con el botón de revisión
en las cinco selecciones compatibles con Medio y midió el conteo
con runtimes estabilizados. La reversión con pendientes de ambos
transportes pasó con PostgreSQL y un proveedor sintético. El corte
general depende de las modalidades y variantes de chat pendientes
y de separar las rutas nativas que importan utilidades del puente.
[Evidencia](../evidence/nodia-ai-gemini-sdk-release-qa-20261208.md) ·
[QA](../QA/gemini-agentic-tool-calling.md).

Se estimaron 3–5 días de trabajo para la viabilidad, 8–12 acumulados para el piloto
de lecturas y 18–30 para paridad y retiro. Son rangos de planificación para una
persona y dependen de reutilizar la vía autorizada de OAuth y aclarar las
modalidades del chat en el laboratorio.

## 5. Medición y decisión de retiro

Comparar en la VM interna dos cortes identificados, con el mismo fixture
sintético de Productos servido por la aplicación, modelo, esfuerzo Medio,
contexto inicial, sesión equivalente y consulta. Separar arranque frío y
turnos sucesivos, controlar concurrencia y registrar el tiempo de la consulta
hasta el resultado y el acuse. Preservar intentos fallidos y registrar su
fase. La comparación de costo sólo incluye consultas con recibo de lectura y
resultado verificable. Una respuesta sin herramientas se clasifica como un
caso distinto y no mide MCP.

Tomar una ventana de reposo, muestrear el grupo del adaptador y sus procesos,
y registrar RSS por proceso, PSS si es legible, pico de memoria del contenedor,
CPU de usuario/sistema acumulada, bytes de contexto, envíos al proveedor y
latencia. Identificar por separado el puente, los hooks y el CLI o host SDK.
Informar unidades, ventana, límite de la frecuencia de muestreo y carga
ajena. Calcular el ahorro con pares verificados. La condición de adopción es
uniformidad del flujo con paridad comprobada, recuperación segura y recursos
dentro del presupuesto del laboratorio acordado en el [plan de QA](../QA/gemini-agentic-tool-calling.md).

En tres pares del Negocio B, la mediana de CPU del conjunto medido
bajó de 13,83 a 7,55 s y el tiempo hasta ACK de 141,81 a 53,93 s.
La RAM pico de Gemini bajó de 363,6 a 351,1 MiB. El incremento sobre
reposo fue de 142,0 MiB con MCP y 148,8 MiB con SDK. La misma pregunta
activó un perfil acotado en SDK y descubrimiento con más lecturas en
MCP. El primer ensayo de conteo terminó con resultado indeterminado
en MCP.
[Resultados de VM](../evidence/nodia-ai-gemini-mcp-sdk-comparison-vm-20261208.md).

El nuevo ensayo de conteo congeló las dos mismas lecturas. Carbon en
Medio devolvió 12 activos con ambos transportes y ACK nativo.
En este par, MCP y SDK usaron 4,74 y 7,90 s de CPU total. El pico de
Gemini fue de 355,59 y 201,38 MiB. El SDK se acababa de reemplazar y
su base de reposo era menor. El incremento de Gemini sobre reposo
fue de 132,76 y 147,59 MiB. El puente MCP alcanzó 16 MiB RSS en la
muestra. Pasaron dos pares nuevos con runtimes estabilizados y
orden alternado. El SDK midió 210,17 MiB de pico de Gemini frente a
359,97 MiB de MCP, con 8,02 frente a 4,56 s de CPU total en
medianas. La RAM de Gemini sobre reposo fue 147,68 frente a
135,79 MiB. La decisión de retiro requiere paridad del chat.
[Cotejo y métricas](../evidence/nodia-ai-gemini-sdk-parity-vm-20261208.md#cotejo-de-conteo-entre-gemini-climcp-y-sdk).
[Medición estabilizada](../evidence/nodia-ai-gemini-sdk-release-qa-20261208.md#3-medición-con-runtimes-estabilizados).

En una reversión, detener nuevos envíos del candidato y resolver sus
operaciones con el descriptor SDK original. Restaurar el bundle anterior sólo
para nuevas intenciones. Verificar persistencia de conversaciones, grants,
propuestas y recibos en los dos sentidos. La eliminación final exige revisar
referencias compartidas de OCR, Teacher, CV, pruebas y cualquier consumidor
independiente del puente; preservar los contratos históricos hasta confirmar
su recuperación.

## 6. Laboratorio preparado para GTC-01 — 2026-12-07

Se arrancó `nodia-vps-lab` con el
[helper de Hyper-V](../evidence/scripts/start-nodia-ai-lab-vm.ps1) y se
aplicó el procedimiento de arranque y acceso documentado en la nota
**Levantar y actualizar la VM interna** del vault Nodia de Obsidian.
La raíz anterior tenía 166 MiB libres. La instalación nueva se preparó
en un volumen ext4 separado con 30 GiB libres tras el despliegue, con la
base y el release anteriores disponibles para los trabajos existentes.

| Control | Resultado comprobado |
| --- | --- |
| Fuente y build | Server y Client construidos en Linux desde `7d3be2501f635ee1715f2297108a9923755b5708`. |
| Procesos y dependencias | API, Worker y nginx activos. PostgreSQL 16 y Redis aislados en loopback. PostgreSQL registró 100 migraciones hasta `1794240000000`. |
| Acceso desde Windows | [NodiaAI del laboratorio actualizado](http://localhost:5175/nodia-ai), con túnel SSH estricto hacia el nginx de la VM. Web y API devuelven 200. `/api/v1/auth/me` devuelve 401 sin sesión. La cabecera `X-Nodia-Lab-Source` corresponde al SHA fijado en las cuatro rutas comprobadas. |
| Alcance de IA | La instalación aislada empieza con una base nueva y configuración de prueba. Gemini nativo del laboratorio se conservó como referencia. Quedan preparar la cuenta de QA, autorizar el perfil Agentic SDK y ejecutar GTC-QA-01. |

Se volvió a ejecutar la reanudación documentada en Obsidian con el
candidato activo. El ayudante confirmó el volumen, el ledger, las unidades
y HTTP 200 con el mismo SHA. Queda por verificar la reanudación tras apagar
la VM por completo.

La rama pasó el build de Server y las 58 pruebas del compilador de
conocimiento. El verificador confirmó los pins de fuente y distribución,
48 documentos y 50 fragmentos publicados. La ficha candidata quedó fuera
de la publicación. La calificación del adaptador, los casos funcionales y
la comparación de consumo siguen en las fases del plan.

## 7. Primera ejecución de GTC-01 en la VM — 2026-12-07

El SDK `0.1.23` y el binario `localharness` fijados ejecutaron las funciones
`nodia_businesses_list` y `nodia_products_list` con respuestas de modelo
simuladas por loopback. Los descriptores se obtuvieron del catálogo compilado
de Nodia Server. Los dos callbacks encadenaron una lectura de negocio y otra
de Productos por el gateway real en PostgreSQL desechable. La
[evidencia reproducible](../evidence/nodia-ai-gemini-sdk-tool-calling-vm-20261207.md)
registra los recibos, las pruebas de contrato y revocación, y los hashes del
entorno.

- El motor local declara `NONE`, agrega `toolAction` y `toolSummary` como
  requeridos y omite listas `required: []` en definiciones internas. La
  composición experimental compara esa forma exacta y restaura los esquemas
  originales con `AUTO` en la solicitud que consumiría el proveedor. Una
  forma diferente se rechaza.
- El callback Python entrega valores que pueden haber cambiado de tipo. En la
  prueba, el transporte local representó `page: 1` como `1.0`. La frontera
  valida el JSON de la respuesta antes de entregarla al motor, liga la llamada
  al hook previo y usa un identificador efímero de un solo uso para entregar
  los argumentos originales. El ID generado cuando el proveedor omite el suyo
  sólo identifica la llamada dentro del intento. Se probaron una página con
  tipo inválido y los campos de presentación indebidos antes del callback.
- Un turno con Negocios, Productos y cierre necesita tres envíos. Server ya
  reserva el primero al armar el intento y el nuevo canal deberá autorizar los
  ordinales siguientes en el ledger con los fences vigentes. El permiso de
  envío es una cota de consumo cuando se pierde la respuesta. `finish` exige
  evidencia de la respuesta original, historial `FINISH / DONE` y cierre
  local incluso si el SDK alcanza su límite de llamadas.
- El cliente ya muestra herramientas con `supports_tools: true` y usa el
  indicador MCP como compatibilidad histórica. La integración debe distinguir
  el runtime SDK en la observación, descriptor, prueba y ACK. El worker debe
  reconciliar cada intento por su identidad persistida.

La base de `localhost:5175` quedó preparada con una cuenta `super_admin`
sintética y 20 productos. La sesión de pruebas de la API quedó revocada. La
conexión Agentic del candidato requiere un perfil propio, autorización humana
de Google y catálogo observado. Luego se mide la consulta desde `/nodia-ai`
con el modelo exacto, Medio, recibos del gateway, prueba de cierre y ACK. El
muestreo de RAM/CPU se mantiene en GTC-03.

## 8. Worker integrado y candidato de la VM — 2026-12-07

El runtime `nodia-ai-gemini-sdk-chat/1` se selecciona para una conexión
Agentic indicada por `NODIA_AI_GEMINI_SDK_CONNECTION_ID`. Este corte admite
la consulta de texto de Productos mediante el perfil `product_catalog_reads`.
El gateway conserva la autorización de las dos operaciones publicadas. El
Worker comprueba los locks, el fence, la selección y el grant para conceder
cada ordinal de despacho. El primero usa la reserva que ya se cargó al armar
el intento. Los siguientes se cargan antes de responder al host privado.

El canal del SDK recibe callbacks y respuestas por la conexión privada que
inicia Server. El host recompone las declaraciones fijadas, valida el JSON
original y comprueba el resultado y el cierre local. El descriptor v4
distingue el perfil y época del SDK y lleva el ACK al mismo runtime. El
supervisor usa el cgroup del candidato para demostrar cierre, incluida la
conciliación de un resultado remoto desconocido tras reemplazar el
contenedor. La autorización no se transfiere a otra conexión, modelo o modo.

Las pruebas del host con motor real y del Worker con PostgreSQL desechable
acreditaron sus contratos con entradas controladas. El Server y el Worker
del piloto están instalados en `localhost:5175` y su adaptador escucha en
loopback de la VM. [Evidencia de integración](../evidence/nodia-ai-gemini-sdk-worker-vm-20261207.md).

El perfil dedicado quedó autorizado por su titular y el catálogo devolvió
17 identificadores. Los primeros turnos reales de Gemini 4 Carbon, Neon e
Hydrogen se ejecutaron en Medio. Cada uno tuvo tres envíos al proveedor,
dos lecturas del gateway y cero mensajes MCP. Las respuestas informaron
siete productos activos y los cinco precios vigentes de la primera
página. Los recibos, cierre y ACK corresponden a cada intento.
Sonnet completó el mismo recorrido tras validar el catálogo local
Protobuf. El intento de Opus de GTC-01 se detuvo después de la primera
lectura y el Worker concilió su cierre sin reenviar. El candidato GTC-02
corrige ese caso. La revisión del ADR y los criterios de transición
siguen pendientes.

## 9. Modalidades multimodales y artefactos — 2026-12-08

El candidato de GTC-03 incorpora originales, OCR de facturas desde el
chat, compactación y artefactos privados. El modelo recibe sólo los
formatos acreditados para la selección activa. La primera acreditación
real de Carbon en Medio verificó PNG, JPEG, WebP, PDF y WAV en la
conexión 1 de la VM. El máximo probado es cuatro originales de hasta
20 MiB por archivo y 24 MiB en conjunto.

Por la API del chat, Carbon completó PNG, PDF y WAV originales en Medio.
Opus en Medio compactó seis fuentes, conservó los originales y respondió
con el dato validado del historial. La reapertura de esos chats conservó
los recibos y los permisos ya consumidos.

El OCR planifica con una referencia y extrae el original en un segundo
intento con el mismo modelo y esfuerzo, tras el ACK de planificación.
La compactación usa el mismo contrato de referencia del historial, con
citas verificadas y ACK antes de continuar. Los CSV de Productos y
Proveedores y el archivo de factura conservan acceso privado y pasan
por ToolGateway según los permisos vigentes. Las pruebas de transporte,
el producto autenticado y las inferencias reales tienen evidencia por
separado.

Carbon en Medio completó la planificación de OCR por la API del chat.
La extracción agotó el plazo incluso después de usar el tiempo restante
de la etapa. Ambos intentos se conciliaron sin reenvío. El Server y el
Worker del candidato se validaron en entornos desechables de la VM y su
paquete queda preparado hasta acreditar la extracción.

El SDK de la VM carece de un destino de generación de imagen acreditado
para esa conexión. La disponibilidad de `/imagen` sigue bloqueada, con
cero despachos por esa orden en el candidato. Los módulos nativos de
OCR, imagen y contexto ya importan validadores separados del puente.
Para GTC-04 sigue pendiente demostrar la paridad funcional por selección
y conciliar los recibos de ambos transportes durante el corte.
[GTC-QA-12](../QA/gemini-agentic-tool-calling.md#casos-desde-el-producto) exige contrastar
lecturas, inventario y preparaciones permitidas de Arriendos, Finanzas
personales y Negocios frente al carril CLI con MCP. El perfil SDK vigente
ofrece un subconjunto de Negocios y la propuesta acotada de Productos.
[Evidencia de modalidades](../evidence/nodia-ai-gemini-sdk-modalities-20261208.md) ·
[Matriz de QA](../QA/gemini-agentic-tool-calling.md).

### Calificación del candidato de producción — 2026-12-13

El [PR #226](https://github.com/oscarvalenzuela25/Nodia/pull/226)
quedó en `development` con CI aprobada. En NodiaAI, Carbon en Medio
cerró la planificación por nombre de proveedor y completó el borrador
OCR de un PNG. El PDF original agotó el plazo en la etapa independiente
de extracción. El usuario acotó el OCR conversacional de Gemini Agentic
a imágenes para la promoción [PR #225](https://github.com/oscarvalenzuela25/Nodia/pull/225).
La restricción se aplica al CLI activo y al SDK. Server anuncia PNG,
JPEG y WebP dentro de los formatos admitidos por cada adaptador. El PDF
queda disponible para el chat general según su comprobación de formato.
Una solicitud explícita de OCR con PDF se rechaza antes de la admisión
y los intentos antiguos se revalidan antes del despacho. La promoción
requiere CI y acreditación productiva exacta del árbol Gemini y el SDK activos.
[Evidencia del candidato](../evidence/gemini-runtime-pr225-validation-20261213.md).

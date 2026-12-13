# Paridad de Productos con Codex y Gemini Agentic en la VM

Pruebas del 8 de diciembre de 2026 en `nodia-vps-lab`. Cada
recorrido usa un clon aislado del Negocio B
`bb6bb61f-39bd-4566-80fe-5dc741f42965`, con 12 productos activos y
una cuenta sintética `super_admin`. Los turnos se envían por la API
normal de NodiaAI. Se cotejan las lecturas y efectos contra la API
nativa de Productos y los recibos de Server, Worker y adaptador.
[Plan119](../mvp/119-gemini-agentic-tool-calling-plan.md) ·
[QA](../QA/gemini-agentic-tool-calling.md).

## Codex Agentic con el mismo fixture

El App Server 0.171.0 entregó al modelo el resultado exacto del
gateway en el diagnóstico previo. La llamada terminó satisfactoriamente
y el transporte cerró. La respuesta final omitió el valor hexadecimal
esperado. Una comprobación con el binario real y un proveedor simulado
por loopback reprodujo la proyección íntegra del resultado por
`contentItems` de tipo `inputText`. El canario corregido solicita un
marcador claramente sintético, `NODIA-QA-` seguido de ocho grupos de
ocho dígitos hexadecimales. Conserva los 32 bytes aleatorios y exige
la comparación del valor completo, un callback de gateway y cierre
y ACK nativos. El recibo sólo guarda el hash del marcador.
[Intentos históricos](nodia-ai-gemini-mcp-sdk-comparison-vm-20261208.md#codex-agentic-y-el-mismo-fixture).

Con `gpt-6.2-sol`, Agentic, conexión 1 y esfuerzo `medium`, el
canario real aprobó 12 controles con un callback de
`nodia_knowledge_index`. El turno fue
`07275594-ea81-4415-8a78-627f782116bc` y su intento
`60ef3b77-4b79-47a1-8ffb-e81344319f19`. La acreditación tiene
alcance exacto de selección
`0437ea3608c28ebbeb9737571fa86f46cd9572e859f74844e2aae09b0b711d33`.

La misma selección completó desde la API de chat la consulta de
precios del benchmark. Acreditó sólo la selección ejecutada.

| Dato | Recibo |
| --- | --- |
| Chat, turno e intento | `f4e2cb47-00d8-417f-b60f-7d16ca2d09c1`, `87944061-f5a5-4a6c-ad46-806de6ffc740`, `ed5ad9f9-9c78-4530-9a0e-b798be9b81cf`. |
| Herramientas | `dynamicTools` del App Server, con una lectura de Negocios y una de Productos por ToolGateway. IDs `acf90898-1be7-42db-8012-6904740aadea` y `9008e3b5-5393-4799-848a-579672af411b`. |
| Resultado | Primera página, actividad activa, orden por nombre, límite 5. IDs 9 a 13, precios $5.100 a $5.500 CLP y 12 activos en total. Market devolvió los mismos datos y el fixture conservó su hash. |
| Recorrido durable | Un despacho de Codex y dos callbacks. El contador histórico de RPC registra dos eventos de las funciones dinámicas. Prueba terminal nativa v2 `733eb9d4-8e7e-4614-89d8-6644ba124435`, ACK y cola conciliada. La reapertura conservó turno y presupuesto y el chat se archivó. |

Se retiró la acreditación temporal del clon después de la prueba. Su
API, Worker, PostgreSQL y Redis quedaron retirados con cero sesiones,
trabajos, slots ocupados o ACK pendientes. Los recibos previos y la
generación de sesión del perfil de laboratorio se conservaron. La
suite focalizada del adaptador pasó 93 pruebas. `gpt-6.1-sol` conserva
el estado histórico de su último canario.

## Preparación acotada de una edición de Producto

El candidato SDK admite un perfil de propuesta para solicitudes
explícitas de edición de Producto. Ofrece el preparador publicado
`nodia_products_prepare_update` y hasta tres descriptores auxiliares
de lectura de Negocios y Productos, según permisos. Conserva un máximo
de dos callbacks seriales más el envío final. La publicación y los
grants alimentan el catálogo congelado del turno. El gateway conserva
la autorización y el flujo de confirmación exige revisión, hash,
challenge y actor antes de ejecutar.

En el SDK 0.1.23 fijado, el catálogo local Protobuf omite
`$comment` y `dependentRequired`. El guard comprueba la proyección
conocida y restaura el esquema publicado completo antes del POST. El
SDK clasifica `error: null` de un resultado de preparación válido como
error en su representación interna. El callback utiliza un envoltorio
local de éxito para esa herramienta y el guard exige que el historial
coincida con ese envoltorio antes de reconstruir el resultado público
original. La respuesta enviada al proveedor conserva `error: null`.

El motor SDK fijado pasó 18 comprobaciones con proveedor simulado en
un contenedor de la VM sin acceso de red externa. Carbon y Opus
completaron una preparación y su continuación con el resultado
original. Se verificaron los controles de error ausente o real, pareja
de revisión incompleta y procedencia de firmas. El log saneado de la
sonda tiene SHA-256
`ef1c89f908f93d32f45c360685188208791cd66b811a9e267cae302cf89c87a5`.

### Gemini 4 Carbon en Medio

Conexión SDK 1, selección `gemini-4-carbon-medium`, chat
`6229ff40-fad3-41ae-8326-809d8fd8408a` y turno
`062aa337-2758-48dc-a8df-91c1c989c89b`. Hubo tres envíos,
`nodia_products_get` y `nodia_products_prepare_update`, cero
mensajes MCP y cierre SDK v4 con ACK del intento
`b1b9c7e8-db4b-424c-9e60-c883050b4adf`.

El modelo preparó `is_active: false` para el producto sintético 21
del Negocio B. La revisión 1 de la propuesta
`17af42f9-e36f-453f-8d47-94a3102698c5` dejó el producto activo y
cero ejecuciones. El hash obsoleto recibió HTTP 409. Se confirmó la
revisión exacta por la API de Nodia con la cuenta sintética. Repetir
la misma solicitud de confirmación devolvió la misma ejecución
`9ec4fd7d-b595-42d0-9f4f-2ea0851d2c2f`. El producto quedó inactivo
y su versión avanzó una vez. La reapertura conservó el recibo y el
presupuesto original. Se archivó el chat y se revocó la sesión.

### Claude Opus 5.5 en Medio

Conexión SDK 1, selección `claude-opus-5-5-medium`, chat
`605aa87c-095b-4b6e-98f3-10f7c9f3012b` y turno
`69768ca9-6a87-455d-b21f-fcddb73c6551`. La preparación real
conservó los dos callbacks y tres envíos. El intento
`231c748f-0167-4d53-82c6-87d59fefb9ab` cerró con prueba SDK v4,
ACK y cero mensajes MCP.

La propuesta `ba077ab1-5c88-4c4c-8a7c-c7c8866708b9` dejó el
producto sintético 22 activo, versión 1 y cero ejecuciones antes
de confirmar. El hash obsoleto devolvió HTTP 409. En Chromium se
reabrió el chat y se pulsó **Ver propuesta**. La vista mostró
el producto, la transición de actividad y **Confirmar revisión 1**.
Al pulsar ese botón, la interfaz mostró **Ejecución confirmada**.
Tras recargar y volver a abrir la propuesta mostró la operación
completada. El recibo durable
`ac9eebd8-9001-463f-9778-a8cb825dc32d` registra una ejecución y
un paso completado. El producto quedó inactivo y avanzó a versión 2.
El turno conservó sus tres envíos y dos callbacks en la reapertura.
La lectura posterior por la API nativa recuperó el mismo recibo y
archivó el chat. Se retiraron servicios, Redis y base del clon con
cero sesiones, trabajos, slots o ACK pendientes.

## Cotejo de conteo entre Gemini CLI/MCP y SDK

La ronda anterior preservó un intento CLI que terminó con estado remoto
indeterminado tras la primera lectura. La traza disponible sitúa el
fallo después de recibir HTTP 200 del gateway de Negocios. El proceso
CLI salió con código 3 y un evento de error `ValueError`. El motivo
interno quedó sin clasificar. El intento original tuvo cierre
conciliado y ACK. El nuevo candidato congela los mismos dos
descriptores publicados y autorizados para ese conteo en CLI y SDK.
[Medición previa de tres pares de precios](nodia-ai-gemini-mcp-sdk-comparison-vm-20261208.md).

Con Gemini 4 Carbon `gemini-4-carbon-medium` y esfuerzo `medium`,
se envió «¿Cuántos productos tiene GTC-01 QA Negocio B?» una vez
por transporte, primero CLI/MCP y luego SDK. Ambos expusieron sólo
`nodia_businesses_list` y `nodia_products_list` y dejaron los dos
recibos. Filtraron el mismo negocio con actividad Activo, página 1
y límite 1. MCP usó el valor predeterminado y el SDK explicitó el
filtro. Ambos informaron 12 activos y conservaron ese total en
Market al reabrir. Los hashes de consulta y referencia fueron
`93770b4db34578b800c403aeddcc1bd6c80dd42826752fe33bf3e0eaa5dca9e3`
y `c2d2094ec66c38ae5bd24021979e3e9114001c02598288bc77c230863a6ec21e`.

| Canal | Turno | Intento | Límite y recibo observado |
| --- | --- | --- | --- |
| CLI/MCP 1.3.1, conexión 2 | `dbbd8500-9ae8-4c10-acab-557c3107a7fc` | `5e4fa3f1-1476-4e91-97ea-c8f3ab0645f8` | Un arranque CLI, dos callbacks, ocho RPC MCP. ACK HTTP 200 a las 05:34:48 UTC. |
| SDK 0.1.23, conexión 1 | `e4dd9c89-d164-4134-a699-10642c63af2a` | `e0780b12-4e16-4d89-849d-666d36d0f716` | Tres envíos, dos callbacks, cero RPC MCP. ACK HTTP 200 a las 05:36:39 UTC. |

El muestreo de cgroup v2 fue cada 200 ms, con 30 muestras de reposo
y 202/293 muestras activas desde el envío hasta el ACK. El total
agrupa Gemini, API, Worker y el relay del laboratorio.

| Métrica observada | CLI/MCP | SDK |
| --- | ---: | ---: |
| CPU total acumulada | 4,74 s | 7,90 s |
| CPU acumulada de Gemini | 1,68 s | 5,80 s |
| RAM de Gemini en reposo, mediana | 222,83 MiB | 53,78 MiB |
| Pico de RAM de Gemini | 355,59 MiB | 201,38 MiB |
| Incremento del pico de Gemini sobre reposo | 132,76 MiB | 147,59 MiB |
| Pico de RAM total | 887,27 MiB | 772,89 MiB |
| Tiempo hasta ACK | 39,97 s | 58,20 s |

En ese turno el subproceso del puente MCP registró 16,00 MiB RSS,
10,07 MiB PSS y al menos 0,030 s de CPU observada. El contenedor SDK
se había reemplazado antes de su turno y la ventana incluyó dos
procesos de metadatos. Las bases de reposo difirieron. El par permite
comparar el resultado y describir el consumo observado de ese turno.
Para estimar el ahorro del mismo perfil hacen falta pares alternados
con procesos estabilizados. Los tres pares previos de precios
miden el recorrido completo con la carga de cada perfil.

Los chats se archivaron después del cierre y ACK. Se retiraron
la API, Worker, relay, Redis y base del clon con cero pendientes.

## Recambio y reversión del piloto

En `localhost:5175` sirven la API y el Worker con el paquete
`cecdc07476f392df961ce6b0870e23456454bbf1a8fd8262472669969149a8e7`.
El Client corresponde a `7d3be2501` y el adaptador privado a la huella de
fuentes `0222518ab1b714d99a2e4fd4241bce0dd04cea6930faea78d1d6658275235b6d`.
Se volvió al paquete `b10b932e6e3a` y al adaptador anterior
`95f259f4f746`, se comprobó su salud y se reinstaló el candidato.
Los dos recambios comprobaron cero sesiones, trabajos o ACK pendientes
en el piloto antes de cambiar, identidad de fuentes, resguardo de OAuth
y journal y HTTP 200 en API, Client y adaptador. Sin sesión, el
endpoint protegido respondió 401. La referencia en `localhost:5174`
respondió 200. Quedaron retenidos los dos artefactos anteriores.

Este ensayo acredita la reversión operativa con el piloto drenado.
GTC-QA-11 aún requiere verificar reconciliación e historial con
pendientes del transporte original y un despacho nuevo después de
revertir. Falta completar las modalidades y selecciones de la matriz
antes del retiro productivo del puente.

El build y tipado de Server pasaron. Pasaron 411 pruebas focalizadas
de adaptadores, admisión, selección y confirmación, 47 del catálogo
y 58 del compilador de conocimiento. La suite Python ejecutó 714
casos, con 15 omisiones registradas. El verificador de conocimiento
confirmó en fuentes y dist 48 documentos, 50 fragmentos y 179
capacidades publicadas. La ficha candidata sigue en borrador.

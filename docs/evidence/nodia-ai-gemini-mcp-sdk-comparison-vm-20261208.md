# Productos con Codex y medición de Gemini Agentic en la VM

La ronda usa la VM interna `nodia-vps-lab` y el candidato de Server y
Worker `b10b932e6e3ab82ffc8dc5ec4935cd414b3f89b28f0502fe9abaf2e9095c63bc`.
Se hizo una copia aislada del Negocio B para cada prueba, con el mismo
ID, datos y 12 productos activos. Se usó la cuenta sintética
`super_admin` de la entrega previa. [Plan119](../mvp/119-gemini-agentic-tool-calling-plan.md) ·
[QA](../QA/gemini-agentic-tool-calling.md) ·
[Fixture de GTC-02](nodia-ai-gemini-sdk-business-reads-vm-20261208.md).

La [ronda posterior](nodia-ai-gemini-sdk-parity-vm-20261208.md)
registra la acreditación de Codex en el mismo fixture y el nuevo
ensayo de conteo con catálogo acotado.

## Codex Agentic y el mismo fixture

La copia de Codex cotejó el hash de las filas de Negocio B y de todo su
catálogo con el origen. El hash coincidió en
`5e9072de621ca6f2df7520ce9b19e22d0dabedb58541eb5e84ac6b4732f00e76`.
El candidato usó Codex App Server 0.171.0, la conexión Agentic 1 y
la sesión existente del perfil de laboratorio. El selector normal
reconoció las selecciones en Medio y la sesión respondió disponible.

La acreditación de herramientas del adaptador exige el callback de
`nodia_knowledge_index`, el valor exacto obtenido del resultado y
el cierre y ACK originales. Se usó su canario real con SQL desechable.
Cada fila corresponde a una generación y al callback del Gateway.

| Selección en Medio | Turno de canario | Resultado |
| --- | --- | --- |
| `gpt-6.1-sol` | `2fd68430-daa1-40d1-a4bf-16dad878477d` | `mcp_probe_unverified` |
| `gpt-6.1-sol` | `e486204e-92da-4782-a05f-9060bf0639ad` | Nuevo canario con la instrucción de salida aclarada. `mcp_probe_unverified` |
| `gpt-6.2-sol` | `a0bb1b77-ce1e-41a7-9bf5-a2b626a40b43` | El resultado incluía el valor de 64 caracteres en un JSON de 2.007 bytes. La respuesta nativa de 158 bytes lo omitió. `mcp_probe_unverified` |

Las dos selecciones quedaron sin acreditación de herramientas. La
prueba del catálogo desde el chat de Codex queda bloqueada en esta
configuración. Los tres intentos nativos quedaron cerrados y acusados.
Se retiraron las unidades, la base y el Redis desechables de Codex.
La sesión y el recibo histórico del perfil se conservaron. La
verificación con el binario 0.161.0 conservado y 54 releases instalados
no encontró una huella coincidente con ese recibo.
La [consulta de Codex del 2026-11-21](nodia-ai-products-agentic-20261121.md#codex-agentic-y-herramientas-nativas)
aporta evidencia de otro corte.

## Medición de Gemini CLI/MCP y SDK

Ambas conexiones usan Gemini 4 Carbon `gemini-4-carbon-medium` y
esfuerzo `medium`, bajo el mismo Server, Worker, catálogo y cuenta
del clon de comparación. Se usaron dos perfiles Google Agentic
autorizados, uno de CLI 1.3.1 y otro del SDK 0.1.23. Un relay de
loopback de laboratorio distribuye sólo las rutas privadas de cada
transporte, conserva el token de cada servicio y evita reintentos.
El relay se mide aparte.

La pregunta fija fue «Muéstrame los productos activos de GTC-01 QA
Negocio B. Muestra los primeros 5 productos ordenados por nombre con
sus precios vigentes en CLP y dime cuántos productos activos hay en
total». La referencia por la API nativa de Market son 12 activos y
cinco precios de $5.100 a $5.500 CLP en la primera página.

La VM tiene 4 vCPU. Ambos contenedores Gemini tienen una cuota de 2
vCPU. El límite de RAM es 2 GiB para CLI/MCP y 1 GiB para SDK; los
límites de procesos son 256 y 128 respectivamente. La comparación
muestrea `memory.current` y `cpu.stat` de cgroup v2 cada 200 ms.
Usa seis segundos de reposo antes del envío y cubre el turno hasta
observar su cierre y ACK. Registra RSS y PSS por proceso cuando se
pueden leer. La CPU por proceso es una cota inferior si el proceso
desaparece entre muestras. La CPU acumulada del cgroup incluye los
hijos que alcanzaron a consumir CPU entre muestras.

### Control de comparabilidad

El canario `8faf110d-29e2-4b03-ba6d-9bd96b9689fc` acreditó el
carril MCP para Carbon en Medio con un callback, siete mensajes RPC,
cierre y ACK. Se apartó esa generación de las mediciones comerciales.

El primer turno comercial MCP, `882c91a4-c0f5-482c-bec1-15ef29c709da`,
completó con un paso de descubrimiento, una lectura de Negocios y
cuatro llamadas a Productos. La lectura de la primera página con
límite cinco devolvió los cinco importes y el total esperados. Se
confirmaron ambos ACK nativos por HTTP 200. Esta muestra se excluyó
del cálculo porque el muestreador esperaba el campo de ACK de SDK.
En MCP la confirmación retira el trabajo de acuse y se verifica con
la respuesta HTTP y la prueba terminal original.

El caso «¿Cuántos productos tiene GTC-01 QA Negocio B?» activa el
mismo perfil acotado de Productos. El turno MCP
`16fa3408-28cb-4fae-80fa-1049e713ad01` llegó a Negocios y terminó
en `nodia_ai:outcome_unknown` antes de una lectura de Productos.
El cierre local del intento original
`377d6c79-fead-4878-b7fd-f7f7c4170efa` quedó conciliado y acusado por
HTTP 200. El resultado remoto quedó indeterminado y se conservó el
único envío.
La comparación funcional de ese conteo permanece bloqueada.

### Tres pares de la consulta de precios

Se ejecutó la misma pregunta de precios en seis chats nuevos, uno por
vez y con servicios ya en marcha. En cada turno coincidieron el
Negocio B, el filtro de actividad, los cinco precios, su orden y el
total de 12. Cada chat quedó archivado mediante la API tras observar
cierre, ACK y reapertura sin despachos nuevos. Hubo seis ACK HTTP 200
de MCP y tres de SDK, correspondientes a los intentos originales.

| Par | Orden | Turno MCP | Turno SDK | Llamadas al gateway MCP / SDK | RPC MCP / SDK |
| --- | --- | --- | --- | --- | --- |
| 1 | SDK → MCP | `d9f96794-3d20-4044-b025-d14e9d2dfee1` | `2fdfd529-e443-46d7-bd91-41c3c0031c49` | 6 / 2 | 18 / 0 |
| 2 | MCP → SDK | `1c6615d6-ac51-47fb-ac31-ab60806c2cca` | `55e1bb19-7c7a-4fca-9e5e-69e10301043e` | 5 / 2 | 17 / 0 |
| 3 | SDK → MCP | `a15e78cb-3a15-497f-abf7-f9dfa90eeb4b` | `fe798533-4990-46a6-a4b4-ac9dd38d0853` | 6 / 2 | 18 / 0 |

La pregunta y el resultado de referencia por Market conservaron sus
hashes `160e6678d33cf8076a7f38c28d839868f32b22e92d18217b094dda90da89395c`
y `0c8ec455692699a5a26c9a5a3908b2dbd04b06fca8ab77b67222fe79a1034f46`.
MCP ejecutó descubrimiento y luego leyó el negocio e hizo tres o
cuatro lecturas de Productos. El Worker contó dos arranques CLI por turno.
El SDK usó el perfil acotado, leyó Negocios y la primera página de
Productos, y autorizó tres envíos al proveedor por turno. El contexto
persistido final fue de 32.543 bytes en MCP y 10.825 bytes en SDK.
Esta comparación mide el recorrido completo de la misma pregunta,
con el trabajo adicional de descubrimiento y paginación de MCP.

### Resultados de recursos

Cada celda presenta la mediana y el rango observado. El conjunto
medido suma Gemini, API, Worker y relay. El incremento de RAM se
calcula frente al reposo de cada turno.

| Métrica | CLI/MCP, mediana [mín.–máx.] | SDK, mediana [mín.–máx.] |
| --- | --- | --- |
| RAM en reposo de Gemini, MiB | 221,2 [218,7–222,6] | 202,4 [201,5–202,4] |
| Pico de RAM de Gemini, MiB | 363,6 [363,3–369,3] | 351,1 [350,9–351,2] |
| Incremento de RAM de Gemini, MiB | 142,0 [141,0–150,6] | 148,8 [148,5–149,7] |
| CPU de Gemini, s | 6,64 [4,70–6,68] | 5,65 [5,56–5,73] |
| CPU de Gemini descontando reposo, s estimados | 6,43 [4,56–6,47] | 5,56 [5,48–5,66] |
| RAM en reposo del conjunto medido, MiB | 919,0 [856,3–934,3] | 909,7 [835,9–909,9] |
| Pico de RAM del conjunto medido, MiB | 1070,8 [1056,8–1076,3] | 1058,5 [989,0–1062,6] |
| Incremento de RAM del conjunto medido, MiB | 151,7 [142,1–200,6] | 152,8 [148,6–153,1] |
| CPU del conjunto medido, s | 13,83 [9,17–14,24] | 7,55 [7,27–7,59] |
| CPU del conjunto descontando reposo, s estimados | 13,07 [8,78–13,62] | 7,28 [6,99–7,35] |
| CPU de API, s | 1,13 [0,81–1,14] | 0,65 [0,63–0,72] |
| CPU de Worker, s | 4,73 [2,93–5,10] | 0,95 [0,89–1,01] |
| CPU del relay, s | 1,28 [0,74–1,38] | 0,19 [0,19–0,24] |
| Envío a ACK, s | 141,81 [83,79–150,19] | 53,93 [52,41–62,14] |

El SDK redujo la CPU total en los tres pares. La mediana del ahorro
por par fue 45,1 % y la del tiempo hasta ACK fue 62,0 %. La CPU del
contenedor Gemini varió entre pares. Su RAM pico bajó unos 12,5 MiB
al comparar medianas y su incremento sobre reposo subió unos 6,7 MiB.
Los picos del conjunto medido reflejan también la memoria de los
servicios Node. Los límites de RAM quedaron por encima de los
picos absolutos de ambos contenedores Gemini.

Los hijos `native_mcp_stdio.py` registraron por turno picos de 16,0
a 16,3 MiB RSS y 10,0 a 10,2 MiB PSS. Su CPU observada acumuló entre
0,05 y 0,06 s por turno. El hook corto fue visible en dos de los tres
turnos. El CLI registró 223,2 a 231,9 MiB PSS por proceso. En SDK,
el host registró 90,3 a 90,6 MiB PSS y su motor 148,4 a 149,0 MiB.
Son picos por proceso y ocurren en instantes distintos.

### Capturas y cierre

Las series numéricas sanitizadas y los recibos quedaron en
`.tmp/gtc03-measure` del checkout local. Los hashes corresponden a
las series originales. El muestreador se validó previamente con
fixtures Linux de cgroup y procesos.

| Captura | Muestras en reposo / activas | SHA-256 |
| --- | --- | --- |
| `precio1-MCP` | 30 / 711 | `44a6a1f41ce070697911a2a83308be7ad57f09dd8c3fdf6e50b9adf06d2a23f4` |
| `precio1-SDK` | 30 / 272 | `b3c553df2fec1769c8fe29cfb24ffb7bf07e6d79023168854faf8f1d6492d7e8` |
| `precio2-MCP` | 30 / 421 | `df01e41e5febaa1e4ae8ae39e5ad70239f6f134b7df30166a18c3cfe80b863c1` |
| `precio2-SDK` | 30 / 312 | `3c764b1be7a5a59fde06c11a8df929e4856da978f99ceeb65d2a80e5588a7b99` |
| `precio3-MCP` | 30 / 753 | `b5e01fbd1b547d691e075ee05c75af95fa1f45b24b3128d40415bab458fb4b5c` |
| `precio3-SDK` | 30 / 264 | `c29aa535f2ad529f1ebcb888bb86cbf466052acd2be9e59908bb38efd1fb0833` |

Se archivaron los nueve chats de la comparación y del diagnóstico
Gemini, incluido el chat vacío de una preparación detenida antes del
envío. Se retiraron la base, Redis, relay y unidades temporales.
La referencia y el piloto conservaron los procesos previos y
respondieron HTTP 200. La base original quedó con los 12 productos,
cero sesiones, cero trabajos activos y cero slots ocupados.

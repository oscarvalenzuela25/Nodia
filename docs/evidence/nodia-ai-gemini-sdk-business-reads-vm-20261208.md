# Gemini Agentic · Lecturas de Negocios en la VM

La ronda GTC-02 usa `localhost:5175`, Client `7d3be2501` y la conexión
Gemini Agentic SDK `1`. La única cuenta activa es el administrador
sintético del laboratorio. El ámbito de aplicación es texto y lecturas
de Negocios, Market, Proveedores, Caja y Ventas que aparezcan publicadas
y autorizadas. [Plan119](../mvp/119-gemini-agentic-tool-calling-plan.md) ·
[QA](../QA/gemini-agentic-tool-calling.md).

## Instalación en laboratorio

| Componente | Recibo |
| --- | --- |
| Server y Worker | Paquete `b10b932e6e3ab82ffc8dc5ec4935cd414b3f89b28f0502fe9abaf2e9095c63bc`, manifiesto `51c70dd64e20747c136dcb4eeb0440f08c2c6b1e761fbc543f939b661f6d4b48` |
| FastAPI y SDK fijado | Overlay `95f259f4f746b691c3b5cf26f53a2b169ae278d7d56fecd762343df5294c1fbf`, perfil OAuth y nueve recibos preservados durante el recambio |
| Salud | NodiaAI, API y SDK 200, conexiones anónimas 401, PostgreSQL con 100 migraciones |

La verificación de cierre del cgroup pasó en el contenedor actualizado.
La activación registró cero sesiones activas, trabajos en curso, slots
bloqueados y ACK pendientes. Quedaron disponibles los paquetes previos de
Server y del runtime privado para reversión.

## Contrato del candidato

El perfil `business_reads` conserva el presupuesto de tres envíos por
turno. El Worker autoriza cada envío antes del transporte. El perfil
permite texto y hasta dos callbacks seriales, con un envío reservado
para finalizar. El catálogo privado contiene las lecturas congeladas por
publicación, revisión y autoridad. Cualquier callback debe usar un
nombre de ese catálogo y pasar el ToolGateway con la sesión, grant y
ámbito vigentes. Repetir una función con un ID distinto admite la
paginación. Reutilizar el mismo ID o pedir una función ajena se rechaza.

El caso específico de Productos conserva la resolución de un negocio
único, la lectura de su catálogo y una aclaración cuando corresponda.
Una petición general puede terminar en texto con cero callbacks. Doce
descriptores del perfil fueron cotejados con el registro y el DTO
Python, con 13.823 bytes en esa comprobación. Se conservan las rutas y
los recibos versionados del piloto. [Perfil versionado](../../nodia-server/src/nodia-ai-tools/config/tool-selection-profiles.json).

## Diagnóstico de Opus

Se instaló en la VM un overlay de diagnóstico con el único cambio del
guard de historial. Se constató perfil y recibos anteriores conservados.
El primer chat nuevo del fixture B terminó en la etapa de inferencia
antes de armar el transporte. Registró cero permisos, envíos y callbacks.
Una posterior observación del modelo devolvió disponibilidad y soporte
de herramientas.

El nuevo turno `bbf15fe4-01b1-413d-8acc-e2f7843203ca` de
`claude-opus-5-5-medium` en Medio completó la llamada de Negocios con
un solo envío. Se detuvo antes de autorizar el segundo con
`sdk_history_signature_unexpected`. El cierre del intento
`26b106f6-be14-43fe-a01d-466e19d1ec9e` se concilió y su ACK devolvió
HTTP 200. Los GET del chat conservaron el contador y los IDs. La prueba
del SDK fijado en loopback reprodujo el traslado de una firma desde
otra parte de una respuesta a la llamada reconstruida, con entradas
sintéticas y sin acceso al proveedor.

El guard corregido sólo admite la firma reubicada si coincide con el
único valor no vacío de otra parte de la misma respuesta fuente y la
llamada carecía de firma propia. Una firma adjunta a la llamada conserva
su precedencia. El guard verifica también la identidad, los argumentos y
el recibo. En el SDK real aislado pasaron seis variantes sintéticas.
Dos firmas distintas o una firma alterada detuvieron la continuación.

Con el candidato instalado se abrió un chat nuevo en Medio. El turno
`8142c2e8-c4dc-4ec0-8330-98bf53244984` con
`claude-opus-5-5-medium` completó tres envíos, dos lecturas por Gateway
y cero mensajes MCP. Coincidió con Market en los 12 activos y los cinco
primeros precios del Negocio B, de $5.100 a $5.500 CLP. El cierre v4,
ACK y slot libre quedaron confirmados. Los GET de reapertura conservaron
el historial y el contador de envíos.

La suite local de Python aprobó 696 casos, con 15 omitidos. Las seis
suites focales de Server aprobaron 303 casos y las de regresión de
adaptadores, reconciliación y OCR, 254. Pasaron el build y la verificación
del paquete de conocimiento en fuentes y dist con las 48 publicaciones
y 50 fragmentos del release.

## Texto y continuidad desde NodiaAI

Se usó Chromium en la URL canónica del chat, con una sesión temporal
emitida por la aplicación para el único `super_admin` sintético. En un
chat nuevo se eligió la conexión, Agentic, Gemini 4 Carbon y Medio antes
de enviar. El turno `c5a05123-b86f-4f5c-be33-21daa0fc2fd2` ejecutó
`gemini-4-carbon-medium` y devolvió `GTC02-TEXTO` desde el perfil
`business_reads`. Constan un envío autorizado, cero callbacks, cero
mensajes MCP, cierre y ACK.

Se reabrió el chat del Negocio B. El segundo turno
`07ff500f-983a-4dc2-a996-41f80afd14e5` conservó Opus y Medio. Mostró la
página 2 con los cinco precios vigentes de $5.600 a $6.000 CLP y el
total de 12 activos. Los IDs, precios y orden coincidieron con Market.
El recibo fija el mismo negocio, orden por nombre ascendente, actividad
activa y límite de cinco. Se registraron tres envíos, dos recibos,
cero mensajes MCP, cierre y ACK. Una recarga mostró el resultado y
conservó exactamente los dos turnos con sus contadores. Se cerró la
sesión por la interfaz y se eliminó el estado temporal del navegador.

## Proveedores, Caja y Ventas

El Negocio A sintético tiene un proveedor activo, un egreso manual y una
venta completada. Las APIs nativas verificaron los IDs, importes y
conteos antes de las consultas del chat.

| Familia | Herramienta del gateway | Referencia del módulo |
| --- | --- | --- |
| Proveedores | `nodia_providers_list` | Proveedor activo `1`, gtc-02 qa proveedor almendra, total 1 |
| Caja | `nodia_business_cash_movements_list` | Egreso manual `ab574bc3-2559-4b58-b663-de87602e72e6`, motivo `GTC02-QA-EGRESO-2715`, $2.715 CLP |
| Ventas | `nodia_sales_list` | Venta `665b4fd9-7187-4d6d-a813-5dfa9b04ad95`, completada, total de $3.380 CLP y dos unidades de $1.690 CLP |

Se pidieron el conteo y nombres de proveedores, el motivo e importe
de movimientos manuales y el conteo y total de la venta más reciente.
Las 15 combinaciones pasaron con la selección exacta. Cada turno
resolvió el Negocio A, consultó la lista de su dominio y devolvió el
dato cotejado. Cada uno dejó dos recibos, tres envíos, cero MCP,
cierre v4, ACK y slot libre. Los GET de reapertura conservaron los
IDs y el contador de envíos. La tabla identifica los turnos.

| Selección y esfuerzo Medio | Proveedores | Caja | Ventas |
| --- | --- | --- | --- |
| `gemini-4-carbon-medium` | `5ad58be4-3dae-43ce-9c0f-1a991ef14008` | `011c292f-e527-43b5-99c7-007980e58f5d` | `c3718cfe-0857-42b2-a5b6-299ab674f8e1` |
| `gemini-4-neon-medium` | `315bfdfe-2f2c-4996-936d-8e6a5ec16bd5` | `56034e29-aebe-4ddd-99c4-c6b08fbf53f8` | `aefb9db4-82b6-471d-be63-321f08fa8f9d` |
| `gemini-4-hydrogen-medium` | `4a4ac85e-147b-46f7-917f-ba000acad2cc` | `d920258a-7c44-446b-8540-6e560f98e667` | `d7229753-ff08-4abe-b7bc-1c99dedab647` |
| `claude-sonnet-5-5-medium` | `efd87970-ecf8-48ef-9c82-5b0021003551` | `8286b7e2-f7e9-4e0e-8ae4-03c732b97ae6` | `4a24dd70-747f-49e7-a440-cce47007eb89` |
| `claude-opus-5-5-medium` | `5830998e-0aa3-4939-8f9c-2935401cde23` | `957e40d5-4fe4-4ee2-b38c-71f1f90ee72e` | `2e560a5a-60a3-432d-9786-1b7292a7beea` |

La cobertura corresponde a esas tres listas, además de Productos y
texto en sus casos documentados. Cada lectura adicional mantiene su
propia fila pendiente en QA. Los [doce IDs sin Medio](nodia-ai-gemini-sdk-worker-vm-20261207.md#selecciones-sin-medio-en-el-menú)
quedan fuera de las combinaciones compatibles con ese esfuerzo.

El caso de creación y confirmación de una venta usó Carbon en Medio,
turno `aef3e5a6-173d-4b8a-9a08-71b1d177c137`. La respuesta orientó al
POS manual. El turno dejó un envío, cero llamados al gateway, cero
mensajes MCP, cierre y ACK. El control comercial registró cero
propuestas y efectos del chat. La única venta conservó su estado
completado, $3.380 CLP y stock final de cero para el producto.

## Cierre de la ronda

Se archivaron 18 chats por la API de NodiaAI y se verificó en cada uno
que su último turno y el contador de envíos conservaron sus valores.
La VM quedó con cero sesiones activas, trabajos en curso, intentos
abiertos, slots ocupados y ACK pendientes. Los chats de diagnóstico
de Opus conservan la evidencia del fallo. Los fixtures etiquetados
del Negocio A quedan en el lab para reproducir la comparación.

## Referencia Codex Agentic

La referencia funcional del 2026-11-21 ejecutó en la VM con
`gpt-6.1-sol`, Medio y el negocio sintético de ese corte. Correlacionó
`thread/start.dynamicTools`, la selección y las dos lecturas de Negocios
y Productos. La respuesta coincidió con PostgreSQL, respetó el ámbito
y dejó ambos ACK. [Evidencia de Codex](nodia-ai-products-agentic-20261121.md#codex-agentic-y-herramientas-nativas).

En GTC-02 se verificó en el mismo tipo de recorrido la selección
explícita, resolución del negocio, lectura, exactitud de salida y
reapertura. El candidato SDK ofrece las lecturas de su perfil directo
para mantener los tres envíos del turno. La instalación aislada de
5175 tiene sólo la conexión Gemini SDK. El flag de ejecución Codex no
está habilitado y las unidades carecen de bus y perfil Codex operativos.
La comparación con un turno Codex real del mismo fixture queda
bloqueada por esas precondiciones. Los catálogos observados no
acreditan herramientas en otra instalación.

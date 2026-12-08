# Verificación del retiro del puente de Gemini Agentic

Ronda del 8 de diciembre de 2026 en la rama
`codex/gemini-agentic-tool-calling`. Las pruebas funcionales y la
medición usan el piloto `cecdc07476f3` y SDK `0222518ab1b7`
en clones de `nodia-vps-lab`. El Negocio B conserva 12 productos
activos en el fixture de conteo. Cada clon funcional usa una cuenta
sintética con rol `super_admin` y selecciones en Medio.
[Plan de QA](../QA/gemini-agentic-tool-calling.md) ·
[Ronda previa](nodia-ai-gemini-sdk-parity-vm-20261208.md).

## 1. QA del chat

En la conexión SDK 1, Agentic y Medio, las cuatro selecciones
prepararon la desactivación por la API normal de chat. Cada revisión
dejó el recurso activo y cero ejecuciones. El hash obsoleto devolvió
409. Se confirmó la revisión exacta desde Chromium, se reabrió el
recibo tras recargar y se cotejó un único efecto con Productos. Cada
producto sintético quedó inactivo y avanzó de versión 1 a 2. Los
cuatro turnos cerraron con ACK SDK v4 y cero mensajes MCP.

| Modelo | Turno | Envíos y callbacks | Ejecución |
| --- | --- | --- | --- |
| `gemini-4-carbon-medium` | `8574988f-fe5e-4e0c-ae5e-f6a05596d03f` | 3 y 2 | `b37f4304-9f12-421b-9ffa-3aa1f56b70f6` |
| `gemini-4-neon-medium` | `54ca3b3b-2b78-43dc-8b8b-55cf208e171f` | 3 y 2 | `aaff038e-f30c-445e-8066-73fb55e0b875` |
| `gemini-4-hydrogen-medium` | `d116eda3-5b39-4ab3-a656-3bb508ce7651` | 3 y 2 | `9d2080b1-8bbb-4787-afdb-bea4d446c548` |
| `claude-sonnet-5-5-medium` | `884f3925-7d68-4d27-aa54-ea5ca8c07d12` | 2 y 1 | `54b67e86-fc9e-4840-b7d9-9deb2fc8197d` |

Con el [resultado previo de Opus](nodia-ai-gemini-sdk-parity-vm-20261208.md#claude-opus-55-en-medio)
quedó cubierta la desactivación de Producto desde la revisión
gráfica en las cinco selecciones compatibles con Medio. Se archivaron
los chats, se revocaron las sesiones y se retiró el clon con cero
trabajos, acuses y slots pendientes. La instalación de referencia,
el piloto y el adaptador SDK respondieron HTTP 200 tras la limpieza.

El SDK de este corte admite texto, lecturas y la preparación publicada
de edición de Producto. El código de admisión y contexto deja sin
soporte en este corte los originales nativos, la salida de imagen,
OCR conversacional y compactación generativa. El catálogo SDK queda
acotado a lecturas y al preparador de Producto, con los artefactos
privados fuera de los perfiles.
[Admisión](../../nodia-server/src/nodia-ai-context/use-case/prepare-nodia-ai-admission.use-case.ts) ·
[Procesamiento](../../nodia-server/src/nodia-ai-context/use-case/process-nodia-ai-stage.use-case.ts).

La API confirmó el límite con `gemini-4-carbon-medium` en Medio.
La selección estuvo disponible con herramientas directas. La
elegibilidad omitió OCR conversacional y el endpoint de capacidades
de adjuntos devolvió cero MIME nativos, con imagen, PDF y audio
sin acreditar. La orden `/imagen` llegó al turno
`af1d8d11-4e66-419f-aa5f-2ea485cec793` y quedó en
`nodia_ai:modality_unavailable` con cero envíos, callbacks e
intentos remotos. El chat se archivó y la sesión se revocó.

## 2. Recuperación y regresiones

Las regresiones controladas de Server y Python cubrieron Codex Agentic,
Gemini/OpenAI API key, Teacher, CV, OCR y los contratos de reconciliación
de Gemini CLI/MCP y SDK. Las pruebas de PID de Linux y de enlaces POSIX
se omitieron en Windows. Los resultados se registran por alcance
controlado en el release `37a59eedd`.

El ensayo GTC-QA-11 usó el Server compilado de ese commit, PostgreSQL
16.15 con las migraciones y HTTP de loopback a un Native sintético.
Se ejercitaron MCP → SDK y SDK → MCP con un intento incierto y un
acuse pendiente de cada origen. Los descriptores persistidos v1 y v4
eligieron su ruta original tras el cambio. Se descartaron cuatro
respuestas de acuse y se verificaron los cinco acuses finales HTTP
200, cuatro historiales idénticos, cero inferencias repetidas, dos
despachos obsoletos rechazados antes de red y un nuevo despacho por
`/mcp/start` tras revertir. Quedaron cero trabajos, slots y acuses
pendientes. La prueba controlada complementa el recambio operativo de
la VM que se había ensayado con la cola drenada.

Los ACK v1 se verificaron por HTTP y por la desaparición de su
trabajo de acuse. Los ACK v4 comprobaron además la persistencia del
acuse SDK. El log saneado tiene SHA-256
`c4dab87086870a71158aded57c104f9408df8f7e6244fb0b499ed93d51349d06`.

## 3. Medición con runtimes estabilizados

La referencia es el mismo conteo de Productos y dos callbacks, con
`gemini-4-carbon-medium` en ambas conexiones, `medium` y resultado
cotejado con Market.

Pasaron dos pares alternados, primero SDK → MCP y luego MCP → SDK,
sin reinicios. Cada turno devolvió 12 activos, hizo dos lecturas y
cerró con ACK HTTP 200. El muestreo de cgroup fue cada 200 ms.

| Par | Turno CLI/MCP | Turno SDK |
| --- | --- | --- |
| 1 | `5e135765-818c-422f-9447-c838ed6625ba` | `20f4d000-e683-4556-b217-d62973559c0f` |
| 2 | `d39dbcac-257c-438f-b440-0b630796d8ed` | `463d15a8-02db-42eb-a67e-0ee12adf68ee` |

| Desempeño | CLI/MCP, mediana (rango) | SDK, mediana (rango) |
| --- | ---: | ---: |
| CPU total | 4,56 s (3,47–5,66) | 8,02 s (7,52–8,52) |
| RAM pico de Gemini | 359,97 MiB (357,25–362,69) | 210,17 MiB (210,05–210,30) |
| RAM pico de Gemini sobre reposo | 135,79 MiB (132,91–138,67) | 147,68 MiB (147,24–148,11) |
| RAM pico total | 943,11 MiB (927,99–958,23) | 780,08 MiB (725,90–834,27) |
| Envío a ACK | 42,77 s (35,64–49,90) | 65,26 s (58,23–72,29) |

El total incluye Gemini, API, Worker y relay. El reposo mediano de
Gemini fue 224,18 MiB en MCP y 62,50 MiB en SDK. El puente MCP
alcanzó 15,88 MiB RSS y 9,94–9,96 MiB PSS. Los dos hosts de
metadatos del SDK se iniciaron en cada turno aun con el runtime ya
estabilizado. El muestreo por proceso observó una cota inferior de
2,94–3,20 s de CPU conjunta de esos hosts. Se retiró el clon de
comparación con cero pendientes y los dos runtimes activos.
SHA-256 del resumen saneado
`7808fab1ce5f99c143359b9d605691b4cfef42b04d5d7c2072682bb4ab8be889`.

## 4. Corte y retiro

El piloto conserva la conexión 1 en SDK. La resolución global aún
permite el carril CLI/MCP para otras conexiones Agentic de Gemini.
El corte general queda bloqueado por las modalidades y contratos
pendientes de la matriz. El archivo `native_mcp_stdio.py` conserva
cinco importadores de producción. `native_mcp_sessions.py` inicia
el puente y cuatro módulos usan validadores o límites compartidos
para presupuesto de contexto, imagen, contrato de factura y OCR.
La extracción de esas dependencias es necesaria para borrar el archivo.
[Resolución de adaptador](../../nodia-server/src/nodia-ai-adapter/use-case/resolve-nodia-ai-adapter.use-case.ts) ·
[Registro de rutas nativas](../../nodia-gemini-microservice/main.py).

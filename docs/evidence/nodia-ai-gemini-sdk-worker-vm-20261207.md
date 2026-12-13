# GTC-01 · Worker y canal privado del SDK en la VM

El 2026-12-07 se integró el candidato del SDK con el Worker. El lanzamiento
se limita a la conexión de laboratorio `GTC-01 Gemini SDK`. GTC-QA-01
completó su recorrido por la API del chat con Google autorizado.
[Plan119](../mvp/119-gemini-agentic-tool-calling-plan.md) ·
[QA](../QA/gemini-agentic-tool-calling.md).

## Confirmaciones por capa

| Capa | Resultado comprobado |
| --- | --- |
| Admisión | La conexión explícita usa el descriptor Gemini SDK v4. Los ensayos de Server fijaron las dos lecturas vigentes de Negocios y Productos, descartaron un cambio de configuración entre admisión y despacho y comprobaron la ruta de conciliación por identidad persistida. |
| Worker y PostgreSQL | La prueba con base desechable otorgó tres permisos en el turno completo. El ordinal 1 consumió la reserva ya armada y los otros dos quedaron registrados antes del envío. Un duplicado concurrente obtuvo un solo permiso. Se rechazaron los ordinales fuera de orden, los fences distintos y la continuación tras revocar el grant. El cierre y la reentrega del ACK se verificaron para un resultado desconocido con recibo sintético. [Integración de Server](../../nodia-server/test/nodia-ai-gemini-sdk-dispatch.integration.mjs). |
| SDK y servidor simulado | En Linux se ejecutó el host real con el paquete `0.1.23` fijado y un servidor de respuestas de prueba. Se verificaron tres envíos separados, JSON original, respuesta `finish`, cierre, argumentos inválidos, permiso denegado antes de enviar y HTTP 429 sin repetición. Hubo controles con y sin firma de reflexión sintética. |
| FastAPI y contención | Los ensayos del dueño con hijo sintético usaron un cgroup real y cerraron un descendiente separado. Un reemplazo del contenedor en el mismo arranque permitió conciliar el intento anterior como `abandoned_unknown`, recuperar por su raíz atestada y completar el ACK. El endpoint de observación y el de catálogo devolvieron `session_required` en el candidato con perfil vacío. |
| Build y conocimiento | Se reconstruyó Server y se actualizaron las cinco huellas técnicas de los módulos compartidos que referencia el registro de OCR. El build emitió 48 documentos y 50 fragmentos. Los esquemas y las revisiones firmadas conservaron sus bytes y la ficha SDK quedó excluida. |

El runner Python verificó 692 casos, con 677 aprobados y 15 omitidos. Una
corrida anterior tuvo un fallo intermitente en el fixture de transporte MCP
heredado. Su repetición focal pasó 48 de 48 y la suite final quedó verde.
En Server pasaron 1.017 pruebas de las suites afectadas y quedó una omitida.
La verificación del paquete de conocimiento pasó sus 58 pruebas, con la
ficha candidata fuera de las publicaciones.

## Estado instalado en la VM interna

- `localhost:5175/nodia-ai` sirve el Client de `7d3be2501` y el Server y
  Worker candidatos de `server-05f2e7d72184`. El archivo de Server montado
  tiene SHA-256 `05f2e7d721849556a4541d6179ca2ccb181bb0d366099056a988b59f6d9b75de`.
  La API respondió 200 y el endpoint de conexiones respondió 401 sin sesión.
- El FastAPI privado escucha en `127.0.0.1:18037` dentro de la VM. Usa la
  imagen local `69b2120f755791ba5838355440bf183dc4af8fd3b2a48e94a863d2944107d649`,
  el manifiesto SDK `fe412d1059c2f9ac9d8637cc90b2007c72a664175f73b5246a27ebf6e7e7ccfa`
  y un montaje de módulos Python de solo lectura. La imagen contenía fuentes
  anteriores que fallaron al importar el contrato de logout. El overlay de
  todos los módulos raíz del release resolvió ese desajuste. Health devolvió
  200. Sin credencial o con una incorrecta, la ruta privada devolvió 401.
- La base aislada tiene el único administrador sintético, dos negocios,
  20 productos y la conexión Agentic candidata `1`. El valor
  `NODIA_AI_GEMINI_SDK_CONNECTION_ID=1` dirige esa conexión al SDK. Tras
  autorizar el perfil se configuraron los 17 identificadores devueltos por
  el catálogo. La observación y la configuración de esa lista consumieron
  cero envíos de inferencia.
- El directorio de prueba y los journals de contención viven en el volumen
  ampliado, bajo `/mnt/nodia-dev-7d3be2501`. El contenedor candidato usa la
  cuenta de sistema `10001`, el perfil privado `/private/sdk-profile` y los
  archivos de custodia del laboratorio con acceso restringido al servicio.
  La referencia de la VM sigue accesible en `localhost:5174`.
- El reemplazo del contenedor candidato activó el overlay
  `5dbd3e2b361c586dac3a9174e8b110de5e6e374a99895bb6975a17d44fd5ad5f`.
  El único módulo cambiado fue `sdk_chat_catalog.py`, SHA-256
  `9a9609e57c35a99ef85d2ebcf4af8d03d953f3b8f14909a77a081dcae365a35c`.
  Se verificaron salud, rechazo sin credencial, cierre de cgroup,
  17 modelos sin inferencia y los mismos cinco recibos del runtime anterior.
  El perfil autorizado conservó su sesión. El contenedor anterior quedó
  detenido para reversión. La prueba de reversión del piloto sigue pendiente.

## Primera lectura con autorización de Google

El titular completó Google Antigravity con un código de autorización,
PKCE y callback por túnel al perfil dedicado. El host devolvió
`login_completed` con `authenticated: true` y `generative: false`.
Se cerró el túnel temporal y se retiró el desafío de autorización.

El primer enlace se abrió en Google Antigravity con un callback por túnel
SSH y venció a las 23:15 de Santiago sin autorización. Se confirmó que el
perfil seguía sin credencial y se retiraron el túnel y el desafío temporales.
El enlace renovado completó la autorización.

En la base recién instalada faltaba el módulo canónico `/business`.
La primera admisión fue denegada con HTTP 403. La base confirmó cero
turnos y cero operaciones generativas para esa admisión. Se dio de alta
el módulo Negocios en un grupo de QA mediante la API normal de Core.
La API de NodiaAI volvió a listar las dos capacidades requeridas dentro
del alcance de la única cuenta sintética `super_admin`.

Se enviaron la conversación y el mensaje por las rutas HTTP normales
del chat. La cuenta de Nodia de prueba obtuvo una sesión temporal emitida
por Server. La primera selección fue `gemini-4-carbon-medium` con
esfuerzo `medium` y modo `agentic`, sin un recibo generativo previo.
El presupuesto del turno admitido empezó con cero envíos.

| Selección Agentic en Medio | Resultado del chat | Envíos autorizados | Gateway | MCP | Cierre y ACK |
| --- | --- | ---: | --- | ---: | --- |
| `gemini-4-carbon-medium` | Completado. Cinco precios y siete activos, cotejados con Market. | 3 | 2 lecturas completadas | 0 | Descriptor y terminal v4, slot libre, ACK confirmado en una lectura posterior. |
| `gemini-4-neon-medium` | Completado. Cinco precios y siete activos, cotejados con Market. | 3 | 2 lecturas completadas | 0 | Descriptor y terminal v4, slot libre, ACK confirmado. |
| `gemini-4-hydrogen-medium` | Completado. Cinco precios y siete activos, cotejados con Market. | 3 | 2 lecturas completadas | 0 | Descriptor y terminal v4, slot libre, ACK confirmado. |

El turno `5e050036-a7cb-4e28-ac09-47300159e421` guardó los recibos
`d13d2911-43cf-42b6-afb5-d011dd5c0a39` y
`b087315c-f96d-468c-8d92-8bbd3c389b30`. La primera llamada resolvió
Negocio A. La segunda usó ese mismo ID, estado activo, orden por nombre,
página 1 y límite 5. El resultado y la lectura HTTP de Market coincidieron
en Almendras 1.690, Arroz 1.890 en oferta, Avena 2.190, Cafe 4.790 y
Harina 1.590 CLP. La respuesta del chat conservó esos precios y el conteo.

Reabrir las conversaciones y sus mensajes por GET conservó los IDs y el
contador de cada turno en tres. El ACK se confirmó después del cierre del
perfil. Los intentos de Carbon, Neon e Hydrogen duraron 46,043 s, 49,538 s
y 35,783 s en el Worker. Son observaciones de un turno por selección.
La interfaz gráfica y la comparación emparejada de RAM/CPU conservan sus
casos propios. Cada sesión temporal de Nodia quedó revocada.

### Segundo formato de catálogo del SDK

En el primer corte, `claude-sonnet-5-5-medium` y
`claude-opus-5-5-medium` se observaron en la conexión con Medio. Sus
turnos `565f31de-dae9-4d7c-b13d-7c42fafd1795` y
`1e16b5a9-e80f-4e4f-83fc-15964e85f53f` terminaron con
`sdk_catalog_mismatch` en el host. Cada turno armó una reserva, con cero
permisos, cero POST y cero lecturas. El Worker recuperó los dos cierres
y confirmó los ACK. Reabrir conservó los intentos originales. El estado
final de ambos chats fue `failed` con `nodia_ai:outcome_unknown`.

El motor `0.1.23` reprodujo sin red dos formatos de catálogo. Para
Carbon emitió `parametersJsonSchema`. Para las dos selecciones Claude
emitió `parameters` en toda la lista. Esta representación Protobuf
conserva nombres y descripciones y cambia los tipos a mayúsculas.
También omite vocabulario JSON Schema, incluidas las referencias. Por
eso `q` llegó como un objeto vacío en la declaración local.

El compositor comprueba el catálogo completo contra una sola forma
observada. Al proveedor se le entregan los esquemas cerrados de Server
con sus referencias y validadores vigentes. Los casos focales rechazaron
formas mezcladas y cambios de campos. En VM sin red, cuatro turnos del
SDK con respuestas controladas verificaron los argumentos originales de
`q`, ambos callbacks, la serialización de los resultados y el cierre.

Con el overlay corregido se abrieron dos conversaciones de prueba nuevas
para las mismas selecciones. Fue su primer envío efectivo al proveedor.

| Selección Agentic en Medio | Turno nuevo | Resultado | Envíos autorizados | Recibos | MCP | Cierre |
| --- | --- | --- | ---: | --- | ---: | --- |
| `claude-sonnet-5-5-medium` | `ffd16f25-1a09-4b6d-86b3-7e4db1b3e3c2` | Completado. Cinco precios y siete activos, cotejados con Market. | 3 | Negocios y Productos | 0 | Terminal v4, slot libre y ACK. |
| `claude-opus-5-5-medium` | `b86afa9b-b280-4fe4-b778-f6bc5efbdd1f` | Interrumpido al verificar el historial de la continuación, `sdk_history_invalid`. Productos queda pendiente. | 1 | Negocios | 0 | Cierre conciliado y ACK confirmado. Resultado remoto conservado como desconocido. |

Sonnet completó en 30,919 s. Opus recibió el negocio correcto en la primera
llamada, y se detuvo al verificar la solicitud local antes de autorizar
la segunda. La API cerró el intento como `failed` con
`nodia_ai:outcome_unknown`. Las rutas privadas de conciliación y ACK del
intento original devolvieron HTTP 200. Los GET de reapertura conservaron
los IDs y el contador de ambos turnos. La revisión de Opus requiere
identificar la diferencia exacta de historial en una prueba controlada.

Como control de regresión, Carbon completó en el overlay corregido
el turno `67b223b6-69cf-4f03-9115-a92190dd231f`. Conservó tres
permisos, dos lecturas y el mismo resultado de Market, con cierre v4,
ACK, slot libre y cero mensajes MCP. La reapertura volvió a conservar
el historial y el contador.

El cierre de la ronda registró cinco turnos completados, cinco ACK en
esos turnos y tres fallos conciliados. PostgreSQL comprobó cero trabajos
pendientes, cero slots bloqueados y cero sesiones de QA activas. Los dos
negocios y 20 productos se conservaron en la base aislada para GTC-02.
La API y el SDK seguían devolviendo HTTP 200.

### Selecciones sin Medio en el menú

Las siguientes selecciones se descubrieron en la conexión Agentic de la
VM. El selector no ofreció Medio para esas filas y quedaron fuera de
la ejecución exigida en Medio.

| Familia | IDs observados sin Medio |
| --- | --- |
| Gemini 4 Carbon | `gemini-4-carbon-low`, `gemini-4-carbon-high` |
| Gemini 4 Neon | `gemini-4-neon-low`, `gemini-4-neon-high`, `gemini-4-neon-xhigh` |
| Gemini 4 Hydrogen | `gemini-4-hydrogen-low`, `gemini-4-hydrogen-high`, `gemini-4-hydrogen-xhigh` |
| Claude Sonnet 5.5 | `claude-sonnet-5-5-low`, `claude-sonnet-5-5-high` |
| Claude Opus 5.5 | `claude-opus-5-5-low`, `claude-opus-5-5-high` |

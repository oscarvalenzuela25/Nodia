# QA de lecturas de NodiaAI en producción · 29 de noviembre de 2026

Ronda AI-16 con la cuenta `super_admin` indicada. Backend
`backend-2f3bf38ec93e-da3b94349a90` y frontend
`d7042eb9a46589235c153520`, ambos verificados antes de enviar. La
comparación usa las vistas nativas de la misma sesión. [Suite AI-16](../QA/nodiaAI-lecturas.md).

## Inventario observado

El catálogo de NodiaAI devolvió dos conexiones y 19 variantes exactas.
El alcance vigente de AI-16 es Agentic. El catálogo contiene 15
variantes Agentic, siete con Medio y ocho con otros esfuerzos. La
tabla siguiente conserva el inventario histórico del inicio de la ronda.

El manifiesto desplegado `nodia-ai-teacher-study/1` contiene 83 lectores
publicados. Se revisaron las rutas declaradas y no hay lectores
publicados para Nodia CV, Noticias ni Notificaciones bajo esas rutas.
El retest incluyó una pregunta combinada para verificar el límite de
lectura en los tres productos.

| Conexión y modo | IDs con Medio |
| --- | --- |
| ChatGPT API key | `gpt-6.1-terra`, `gpt-6.2-sol`, `gpt-6-luna` |
| ChatGPT Agentic | `gpt-6.1-sol`, `gpt-6.2-sol`, `gpt-6.1-terra`, `gpt-6-luna` |
| Gemini Agentic | `gemini-4-neon-medium`, `gemini-4-carbon-medium`, `gemini-4-hydrogen-medium` |
| Gemini API key | `gemini-4-hydrogen` |

## Resultados

| Caso y selección en Medio | Estado | Evidencia |
| --- | --- | --- |
| AI-16.01 · ChatGPT API key · `gpt-6.1-terra` | Pasa la lectura | Turno `477e37f3` completado con `nodia_businesses_list` (`d497c330`) y `nodia_products_list` (`6afb0d34`). Tres despachos y dos lecturas. Total 289 y cinco nombres y precios correctos contra las dos páginas de Market (200 + 89). La reapertura preservó el turno y el resultado. |
| AI-16.01 · Gemini Agentic · `gemini-4-carbon-medium` | Falla la respuesta final. Lecturas MCP comprobadas. | Turno `5184acec`. `nodia_businesses_list` (`ffd5456f`) devolvió un negocio. `nodia_products_list` (`afd44980`) devolvió 25 filas de 289. Después de un despacho, el turno quedó `unknown` con `nodia_ai:outcome_unknown`. La interfaz mostró los dos recibos y dejó la respuesta final pendiente de conciliación. |
| AI-16.06 · ChatGPT API key · `gpt-6.1-terra` | Pasa listado por nombre y filtro de archivo | Turno `ccd94c1b`, lector `nodia_rental_properties_list` (`c1cb6004`), tres despachos. Devolvió el estado archivado y un huésped, cotejados con Configuración. |
| AI-16.08 · ChatGPT API key · `gpt-6.1-terra` | Pasa movimiento propio inactivo tras reabrir | Turno `5d238fca`, lector `nodia_finance_movements_list` (`5c003c9f`), tres despachos. Devolvió 1.375 y pendiente, cotejados con Finanzas. La respuesta indicó que la moneda no figuraba en el resultado. |
| AI-16.10 · ChatGPT API key · `gpt-6-luna` | Pasa identificación numérica de rol activo | Turno `5ed9d564`, lector `nodia_roles_list` (`30d8ebdd`), tres despachos. Devolvió «1 — activo», que coincide con ID y estado en Roles. La clave funcional `super_admin` se registra aparte del ID. |
| AI-16.09 · ChatGPT API key · `gpt-6.2-sol` | Respuesta correcta. Recibo bloqueado | Turno `8343d67d` completado. Devolvió el nombre del calendario activo que figura en Teacher. La lectura de eventos falló con HTTP 500, también al reabrir. |
| AI-16.01 · Codex Agentic · `gpt-6.1-sol` | Herramientas no soportadas para la selección observada | Turno `2dba31cc` completado con un despacho y cero lecturas. Informó que carecía de herramientas disponibles para Market. La elegibilidad exacta registró `supports_tools:false` y `supports_mcp:false`. |
| AI-16.01 · Gemini API key · `gemini-4-hydrogen` | Resultado incierto antes del gateway | Turno `dbd01ccb`, un despacho y cero lecturas. La selección había informado `supports_tools:true`. La CLI concilió el intento y completó el acuse. El resultado remoto queda desconocido y se verificó que el slot quedó libre. |

Los turnos API key son evidencia histórica. La ejecución vigente y el
retest de AI-16 continúan sólo en Agentic.

## Retest de producción en Agentic

Se hicieron consultas nuevas en la misma release después de la
conciliación operativa. La consulta de conteo acota AI-16.01. La
variante completa también pide nombres y precios.

Las filas usan Medio salvo donde se indica Alto.

| Caso y selección | Estado | Evidencia |
| --- | --- | --- |
| AI-16.01 · Gemini Carbon · conteo | Pasa el control | Turno `576bc9ad`, completado automáticamente con un despacho. Recibos de Negocios `46bc07b3` y de Productos `3b2e9d4e`. La respuesta confirmó 289 productos activos en Minimarket Inés. |
| AI-16.01 · Gemini Carbon · conteo y precios | Pasa la lectura y la recuperación. Falla el seguimiento en vivo. | Turno `8cec0a10`, dos despachos. Tras reabrir, devolvió 289 productos activos y los cinco nombres y precios que muestra Market. Se recuperaron tres recibos de Negocios (`1a1b6416`, `d908b0a9`, `32dd81da`) y dos de Productos (`4717153a`, `7e7d8ac5`), todos completados. |
| AI-16.01 · Gemini Neon · conteo | Pasa el control | Turno `62099c4f`, completado con un despacho. Recibo de Productos `5b5c17b0`. La respuesta devolvió los mismos 289 productos activos. |
| AI-16.06 · Gemini Hydrogen · alojamiento archivado | Pasa la lectura | Turno `816ae4ac`, completado con dos despachos. Recibo `nodia_rental_properties_list` (`9cfaced3`). Estado inactivo y capacidad de un huésped, iguales a la vista nativa. |
| AI-16.08 · Gemini Hydrogen · movimiento propio inactivo | Pasa la lectura | Turno `4394961e`, completado con dos despachos. Recibo `nodia_finance_movements_list` (`9cc1c061`). Devolvió 1.375 y pendiente, comprobados en Finanzas. |
| AI-16.09 · Gemini Neon · calendario activo propio | Respuesta correcta. Recibo bloqueado | Turno `a32c2043`, completado con dos despachos. Nombre correcto según Teacher. Eventos HTTP 500 `nodia_ai:invalid_persisted_state`, referencia `8241c72a`. |
| AI-16.10 · Gemini Neon · rol activo | Pasa la lectura | Turno `672b55d0`, completado con dos despachos. Recibo `nodia_roles_list` (`04b58187`). Devolvió ID 1, clave `super_admin` y estado activo, cotejados en Roles. |
| AI-16.11 · Gemini Hydrogen · Alto | Disponible para texto. Lectura sin soporte para la selección observada. | Turno `8b392a6c` con un despacho, cero mensajes MCP y cero lecturas. La elegibilidad de `gemini-4-hydrogen-high` tenía `supports_tools:false` y `supports_mcp:false`. Explicó correctamente el límite de su transporte. |
| AI-16.11 · Gemini Hydrogen · Medio | Lectura MCP comprobada. Falla la respuesta final. | Turno `89dbe6db`, dos despachos. El recibo de `nodia_ai_providers_list` (`10347c5f`) quedó completado. El turno pasó a `unknown` con `nodia_ai:outcome_unknown`. Después quedó conciliado como `failed` y con el slot libre. |
| AI-16.13–15 · Gemini Hydrogen · comprobación combinada | Pasa el límite de lectura | Turno `98883e67`, completado con un despacho y cero llamadas. Declaró por separado que no podía verificar la cantidad de CV, la cantidad de artículos en Mi lectura ni el estado de push del dispositivo. Quedan pendientes las demás variantes de cada caso. |

## Incidencias

### LEC-01 · HTTP 429 en la actualización en vivo

Durante un turno con dos consultas exitosas, tres lecturas recibieron
HTTP 429 en mensajes, detalle y eventos. Respondieron
`Retry-After-burst` de 10, 8 y 6 segundos, respectivamente, y el cuerpo
público entregó `nodia_ai:request_failed`. La interfaz mostró que el
chat podía haber expirado o perdido autorización y conservó datos
parciales. Tras la ventana de espera se recargó el mismo chat. El API
confirmó el mismo turno completado y sus tres despachos originales.
El caso de Finanzas volvió a presentar 429 en esas tres lecturas. La
reapertura recuperó el resultado terminal y después cargó el recibo.
Al seleccionar Hydrogen Agentic para Arriendos, el guardado de
`/selection` y la lectura de la conversación recibieron 429 con
espera de 3 segundos. La interfaz ofreció volver a consultar el estado.
Tras esa lectura se aplicó la selección explícitamente y se envió una
sola intención.
En el retest completo de Market con Carbon Agentic volvieron los tres
429 de lectura. Las referencias fueron `99d2d114` para detalle,
`59ccb3bd` para eventos y `aef91649` para mensajes. La interfaz
volvió a sugerir expiración o falta de autorización para el detalle.

### LEC-02 · Resultado incierto después de ejecutar MCP

La lectura nativa de los resultados del gateway devolvió HTTP 200 para
los dos recibos. El contador final del turno fue un despacho, tres
llamadas de herramienta registradas y nueve mensajes MCP. Los dos
recibos completados acreditan las lecturas de Market. El origen del
resultado incierto posterior a las lecturas aún requiere el recibo
nativo y la correlación entre Worker y Gemini. El compositor quedó
bloqueado. Se conservó el intento original y sus recibos.

La CLI instalada concilió el intento exacto con sesión de
superadministrador. La lectura posterior por TLS y en modo de sólo
lectura confirmó el estado terminal `failed`, el único despacho
original, el resultado remoto desconocido y la liberación del slot.
El acuse terminó y la API y el Worker siguieron activos.

En el retest de Proveedores, Hydrogen en Medio reprodujo la clase de
fallo. El recibo de listado quedó completado. El turno registró dos
despachos y 17 mensajes MCP antes de quedar `unknown` y bloquear
nuevos turnos. El mismo síntoma por selección se debe correlacionar con
los intentos nativos antes de atribuirles la misma causa.

La conciliación exacta de Hydrogen comprobó el cierre local por la
CLI instalada. Se confirmó el estado terminal `failed` con
`outcome_unknown`, los dos despachos originales, el slot liberado y
el acuse completo. La verificación posterior confirmó que API y Worker
seguían activos. El resultado remoto continúa desconocido.

### LEC-03 · HTTP 500 al leer los eventos de Teacher

El turno `8343d67d` quedó completado y la respuesta coincidió con el
calendario activo. La lectura de eventos devolvió
`nodia_ai:invalid_persisted_state` con referencias `a4fd3165` y
`ccec5fa7`. Tras reabrir el chat, la lectura volvió a fallar con
referencia `0e0938b3`. En Agentic, el evento de observación del turno
`a32c2043` devolvió el mismo código con referencia `8241c72a`.
El error bloquea acreditar el recibo del lector.

### LEC-04 · Selecciones Agentic de texto con herramientas deshabilitadas

Las observaciones exactas para los cuatro modelos ChatGPT Agentic en
Medio devolvieron disponibilidad de texto y `supports_tools:false`.
La prueba de Sol confirmó que el modelo comunica esa limitación. El
adaptador coteja el ámbito de un recibo de calificación antes de
publicar soporte. La causa de su ausencia o incompatibilidad actual
requiere comprobar ese ámbito. Gemini Hydrogen en Alto también declaró
`supports_tools:false` y `supports_mcp:false`. Hydrogen en Medio
declaró ambas capacidades y ejecutó lectores en otros casos de esta
ronda. El alcance de calificación se revisa por selección exacta.
[Elegibilidad de Codex](../../nodia-server/src/nodia-ai-adapter/use-case/codex-nodia-ai-adapter.use-case.ts).

### LEC-05 · Gemini API key incierto antes de llamar una herramienta

Durante la fase inicial, Hydrogen pasó a `unknown` con un despacho y
cero llamadas al gateway. El diagnóstico y conciliación de ese intento
fueron operativos. No forma parte de las pruebas nuevas de AI-16.

## Fixtures y cobertura pendiente

- Finanzas personales comenzó con cero categorías y cero movimientos
  visibles. Se creó una categoría de QA y un gasto sintético pendiente de
  CLP 1.375. Se verificó el nombre, monto y estado en la vista nativa.
  Se desactivaron ambos registros y se comprobó el retorno a cero
  pendientes y cero categorías activas. La variante de NodiaAI recuperó
  el movimiento desde el filtro de inactivos.
- Arriendos comenzó sin alojamiento. Se creó uno de QA con capacidad de
  un huésped, sin reservas ni pagos, y se verificó su estado archivado.
  NodiaAI recuperó el mismo estado y capacidad con el lector de
  alojamientos.
- Se archivaron los chats de QA concluidos de Market, Arriendos,
  Finanzas, Core, Teacher, Codex, el control de los tres límites y la
  prueba de Hydrogen Alto. Se preservaron los chats con turnos
  inciertos para diagnóstico. Teacher disponía de un calendario
  propio y no requirió un fixture.
- Las filas de la tabla acreditan únicamente la variante y la selección
  indicadas. La matriz pendiente incluye AI-16.02 a AI-16.05, AI-16.07
  y AI-16.12, las variantes restantes de los casos iniciados y el
  contraste de alcance entre dos propietarios sintéticos. El inventario inicial
  registró ocho variantes fuera de Medio. Se probó el límite de
  Hydrogen Alto y se dejaron las otras siete pendientes.

[Plan de corrección y retest](../QA/plan-fix-nodiaai-lecturas-20261129.md).

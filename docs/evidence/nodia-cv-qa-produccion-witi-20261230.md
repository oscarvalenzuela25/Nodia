# QA en producción de Nodia CV para la oferta de WiTi

Ronda del 30 de diciembre de 2026. Se ejecutaron CV-03 y CV-04 desde
[Nodia CV](https://nodia-tools.cv/nodia-cv) en el navegador integrado de GPT.
Client cargó `/assets/main-D0LVAD1y.js`. Se usó una sesión activa del titular,
la revisión `14` de su perfil y la oferta completa proporcionada, en español.
Los resultados corresponden al release público que atendió la ronda.

## Ejecuciones

Las nueve combinaciones del catálogo con esfuerzo `medium` entregaron un
borrador. Siete completaron en el primer intento. Dos requirieron un nuevo
envío después de un fallo terminal. Las cifras indican los requisitos con
evidencia, por confirmar y con brecha que devolvió cada ejecución.

| Conexión | Modo | Modelo | Estado | Evidencia / confirmar / brecha | Recibo |
| --- | --- | --- | --- | --- | --- |
| Gemini `1` | Agentic | `gemini-4-neon-medium` | Listo | 2 / 11 / 4 | `237c2e50-f77b-4c13-a074-de144b3c08f1` |
| Gemini `1` | Agentic | `gemini-4-carbon-medium` | Listo | 5 / 11 / 5 | `6bb92177-c65e-43a3-88a4-53b3114f1e83` |
| Gemini `1` | Agentic | `gemini-helium-medium` | Listo | 3 / 10 / 4 | `81d92662-bb02-422c-bd2d-07333b2bd3d9` |
| Gemini `1` | API key | `gemini-4-hydrogen` | Listo | 2 / 10 / 4 | `94f06bac-5f4e-4664-be8a-172d43f02f21` |
| ChatGPT `2` | API key | `gpt-6.1-terra` | Listo | 4 / 11 / 7 | `7904f2f7-b424-4597-befa-f57bf2389de5` |
| ChatGPT `2` | API key | `gpt-6.2-sol` | Listo | 9 / 15 / 9 | `4a408185-814a-485e-ae33-e08822959cdf` |
| ChatGPT `2` | API key | `gpt-6-luna` | `generation_invalid_output` | — | `b8f372ca-4110-41d6-9017-978f59f3575f` |
| ChatGPT `2` | API key | `gpt-6-luna` | Listo en segundo intento | 2 / 11 / 6 | `33ea2fc6-156d-4d23-a55a-441e4625b9ab` |
| ChatGPT `2` | Agentic | `gpt-6.1-terra` | Listo | 2 / 12 / 5 | `0d46dbc1-af2d-4821-957a-c3f8cf7f4a9c` |
| ChatGPT `2` | Agentic | `gpt-6.2-sol` | `generation_worker_lost_before_dispatch` | — | `556427c9-8e39-4c30-a71d-e00720f39164` |
| ChatGPT `2` | Agentic | `gpt-6.2-sol` | Listo en segundo intento | 9 / 15 / 10 | `8c80e38d-27a8-4323-917e-9d035d9ff984` |

El catálogo contiene ocho variantes Agentic de Gemini sin esfuerzo Medio.
La ronda las registró como incompatibles con ese esfuerzo y no las ejecutó.

- `gemini-4-neon-low`, `gemini-4-neon-high`, `gemini-4-neon-xhigh`
- `gemini-4-carbon-low`, `gemini-4-carbon-high`
- `gemini-helium-low`, `gemini-helium-high`, `gemini-helium-xhigh`

## Calidad y alcance

- Las 198 citas de los nueve borradores se encontraron en la oferta al
  normalizar espacios. Los IDs de evidencia resuelven a hechos del borrador.
  La revisión de relevancia se centró en los requisitos destacados abajo.
- El perfil documenta NestJS, React, Next.js, Docker, TanStack Query,
  TypeORM y servicios AWS como SQS, SNS, Lambda y RDS. En la variante
  probada no se encontraron Kubernetes, Terraform, Redis, BullMQ, API
  Gateway, EventBridge ni Step Functions. El borrador de Sol Agentic dejó
  Kubernetes, Terraform y Redis/BullMQ como brechas y la arquitectura AWS
  orientada a eventos como requisito por confirmar.
- El perfil indica Chile en contacto. Sol Agentic marcó «Residir en Chile»
  como brecha y Neon lo dejó por confirmar vinculando una institución.
  La evidencia disponible para el análisis merece revisión para ese requisito.
- El recibo de Luna indica una respuesta inválida. El de Sol indica que
  se perdió el worker antes del despacho. La ronda comprobó ambos
  estados terminales en la API del producto y repitió una vez cada caso
  con otro recibo y la misma selección. La observación se limita al
  estado y contenido que devuelve producción al navegador.

Quedó abierto el borrador temporal de Sol Agentic para revisión.
[Casos CV-03 y CV-04](../QA/nodiaCV.md#casos).

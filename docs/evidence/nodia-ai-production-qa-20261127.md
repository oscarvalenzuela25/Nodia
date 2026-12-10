# QA de lecturas de NodiaAI y Teacher en producción — 2026-11-27

La ronda registró resultados del backend `6aa8b7ace533` con el catálogo
`nodia-ai-teacher-study/1`. Se usó la interfaz habitual y una sesión
`super_admin` para las lecturas de NodiaAI. Las respuestas se cotejaron
con el módulo nativo o PostgreSQL de solo lectura. Los resultados
corresponden a las selecciones y al release de esa fecha.
[Calificación por proveedor](../mvp/91-ai-provider-onboarding-verification.md) ·
[Suite de lecturas](../QA/nodiaAI-lecturas.md) · [Suite Teacher](../QA/nodiaTeacher.md).

## Lecturas y recuperación

| Prueba histórica | Resultado observado |
| --- | --- |
| Selecciones de razonamiento Medio | En la continuación completaron al menos una lectura de dominio 10 de 11 selecciones. Se cotejaron 11 respuestas con el recibo y los datos de lectura. |
| Gemini API key | Se reprodujo un resultado remoto incierto antes de llamar a herramientas. La conciliación comprobó el cierre local y liberó el slot sin reenvío. |
| Market por nombre de negocio | Dos búsquedas por nombre devolvieron cero coincidencias y GPT-6.1 Terra API key agotó el presupuesto de tres despachos. El resultado remoto quedó incierto. La conciliación conservó los despachos y cerró la actividad local. |
| Market con el negocio ya resuelto | La llamada a Productos completó y el total del recibo coincidió con la lectura de Negocios. |
| CV guardados | El chat dirigió al flujo nativo de Nodia CV. El turno completó con un despacho y cero herramientas. |

La limpieza de la continuación archivó las 21 conversaciones de prueba
con recibo confirmado. El cierre conservó íntegros los resultados remotos
inciertos observados antes de la conciliación.

## Catálogo de Productos tras la corrección

Antes de la reparación, GPT-6.2 Sol Agentic completó inferencia sin
llamadas a herramientas y la comprobación de la selección efectiva
devolvió `supports_mcp:false`. Se encontró una calificación previa fuera
de la huella vigente.

En la verificación del release corregido, GPT-6.1 Terra por API key y
GPT-6.2 Sol Agentic completaron la lectura de Negocios y la de Productos
con razonamiento Alto. En Agentic la selección efectiva acreditó
`supports_mcp:true` y `supports_tools:true`. Los cinco nombres y precios
se cotejaron con Market. Cada total activo coincidió con su recibo.
El recibo de Productos de Agentic se recuperó al recargar el chat.
Los chats de confirmación se archivaron.

## Teacher Agentic

Siete selecciones en Medio ensayaron un estudio sintético. Tres guardaron
la propuesta inicial y cuatro entregaron al menos un resultado útil al
incluir las conversaciones de planificación. Los ocho propósitos
Agentic tuvieron alguna evidencia válida en el conjunto de la ronda.
La cobertura por propósito y selección quedó abierta.

| Selección | Propuesta inicial |
| --- | --- |
| ChatGPT `gpt-6.1-sol`, Gemini `gemini-4-neon-medium` y Gemini `gemini-4-carbon-medium` | Propuesta guardada. |
| ChatGPT `gpt-6.1-terra`, ChatGPT `gpt-6.2-sol` y Gemini `gemini-4-hydrogen-medium` | Resultado remoto incierto con cierre local observado. |
| ChatGPT `gpt-6-luna` | Fallo previo al despacho con `codex_preflight_failed`. |

La ronda también ejercitó planificación y ajuste, lección, tarjeta
desde una cita, práctica y examen final. Gemini Neon guardó una
corrección escrita con su desglose. Se archivaron los siete estudios
sintéticos y se conservaron los estados de los trabajos inciertos.

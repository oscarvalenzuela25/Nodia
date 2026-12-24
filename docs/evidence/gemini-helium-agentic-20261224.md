# QA de la rotación de modelos Agentic

El cambio actualiza catálogos configurados y preferencias guardadas
de conexiones existentes. La verificación separa la persistencia
de las comprobaciones de descubrimiento e inferencia.
[Contrato de rotación](../mvp/ai-provider-feature-contract.md#rotación-del-catálogo-agentic--2026-12-24).

## Antigravity CLI

El catálogo de Antigravity CLI 1.6.3 en Windows devolvió los IDs
`gemini-helium-low`, `gemini-helium-medium`, `gemini-helium-high`
y `gemini-helium-xhigh`. La consulta de los cuatro IDs confirmó
sus niveles en el parser de Nodia, sin inferencia. El
[catálogo público](https://antigravity.google/docs/cli/headless/)
documenta los mismos identificadores.

Una sesión nueva del CLI en un directorio sintético recibió
`--model gemini-helium-medium` como selección explícita. La
única solicitud devolvió `NODIA-QA-731` y terminó en estado
`SUCCESS`, con código de salida 0, después de 8,69 s. El
recibo terminal del CLI carece de un campo con el ID del modelo.
La opción suministrada y el catálogo identifican la selección.
Este recorrido acredita inferencia y cierre del CLI. La
verificación de Nodia usa sus propios recibos de admisión y cierre.

## Observación del adaptador SDK en Linux

En la VM de laboratorio, el piloto devolvió un catálogo autenticado
de 21 modelos. Incluyó las cuatro variantes de Helium y aceptó
la observación de `gemini-helium-medium` con esfuerzo `medium`,
sesión ligada y soporte de herramientas anunciado. La opción
`gemini-helium` sin variante devolvió `model_unavailable` en
esa sesión. Esta observación no despachó una inferencia.

En un clon de PostgreSQL del piloto se aplicó la migración compilada.
El principal y la lista permitida pasaron de `gemini-4-hydrogen-medium`
a `gemini-helium-medium`. La selección conservó Medio y el ID
anterior salió de la lista. Esta prueba usó el build anterior al
ajuste de precedencia de preferencias de Codex.

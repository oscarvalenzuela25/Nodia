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

## Chat real de Nodia en la VM de laboratorio

El clon ejecutó API y worker del piloto `cecdc07476f3`. La ruta
`/nodia-ai/connections` mostró Helium Medio y excluyó Hydrogen.
La elegibilidad confirmó la conexión aislada, modo Agentic,
`gemini-helium-medium` y nivel `medium`.

El chat envió una sola solicitud sintética por el SDK. El modelo
respondió con `NODIA-QA-731` en 50,592 s. El trabajo quedó en
`done`, el intento en `closed` y su resultado remoto en
`completed`. La prueba terminal versión 4 y el ACK quedaron
guardados y el slot del SDK quedó libre. Al reabrir, Nodia
conservó el resultado y los contadores. El recorrido cubrió
texto y cierre, con cero llamadas a herramientas y cero RPC MCP.
La sesión de prueba se revocó.

- Run `4cbda6ec-ffb6-47df-8330-66c7b26551ad`.
- Intento `38d1a539-7463-4f40-b351-fac39e360949`.

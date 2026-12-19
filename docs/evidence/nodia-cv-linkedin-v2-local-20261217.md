# QA local de Nodia CV · LinkedIn V2

Ronda del 2026-12-17. Candidato local en `codex/nodia-cv-linkedin` sobre
`3674c7320`, Client `d920f41ffb645f824746e6d7`. Chrome 159.0.8154.60,
Node 24.20.0, PostgreSQL 16 y Redis 7
desechables. Una cuenta sintética `super_admin` para el recorrido funcional.
La verificación de Google se sustituyó por un fixture de identidad. El sitio
usó las rutas habituales, sesión de Nest y los datos locales del candidato.

## Referencia de Codex

Codex 0.173.0 descubrió el catálogo con `model/list`. Dos hilos efímeros
completaron el primer turno de cada hilo con la selección explícita
`gpt-6.3-astra` y `gpt-6.2-astra`, esfuerzo `medium`. El prompt en español
pidió un titular en inglés con datos sintéticos. Ambos devolvieron JSON
válido y «Full Stack Developer | TypeScript | PostgreSQL | Web Applications».
Se comprobó el modelo devuelto al iniciar cada hilo y el estado terminal
`completed`. [Protocolo Codex App Server](https://learn.chatgpt.com/docs/app-server).

## Inferencia por selección en Nodia

El inventario aislado de Nodia contenía los catálogos de OpenAI y Gemini sin
conexiones operativas. CV-LI-05 y CV-LI-06 con inferencia real quedan
bloqueados para OpenAI y Gemini, en Agentic y API key, sin modelos reales
publicados en ese entorno. La inferencia de referencia se ejecutó con la
cuenta del harness Codex.

Las integraciones controladas de Agentic usaron `fixture-codex-linkedin-first`
de OpenAI y `fixture-gemini-medium` de Gemini, ambos en `medium`. Cada
ejecución comprobó primer envío, propósito, un intercambio, cierre y ACK.
La restauración purgó entradas y resultados y conservó el recibo técnico.

La integración con Nest, JWT y PostgreSQL comprobó 401/403, alcance de
perfil y sesión, control de versión, 409 por colisión, una sola admisión
con dos POST simultáneos y recuperación por clave tras un 404 inicial.
También verificó que los recibos de LinkedIn quedan fuera de los endpoints
de borradores y que la baja del perfil elimina el acceso al recibo.

## Resultados por caso

| Caso | Resultado local |
| --- | --- |
| CV-LI-03 · Demo | Pasó en Chrome. El editor manual guardó el titular sin controles de IA ni peticiones a Server. |
| CV-LI-05 · Selector, modos y resultado | Pasó el recorrido controlado en Chrome con la conexión OpenAI API key de prueba, `linkedin-qa-first` y `linkedin-qa-second` en `medium`. Verificó el selector compartido, cierre con cero envíos, tooltip, bloqueo de controles y Escape, cambio de modelo, los tres modos, redimensionado nativo del prompt, edición del resultado y guardado en dos pasos. Inferencia real bloqueada. |
| CV-LI-06 · Idioma, hechos y enlace | Pasó el recorrido controlado en Chrome con las mismas selecciones. Comprobó salida EN con prompt en ES, salida ES con prompt en EN, procedencia ES cuando el perfil carecía de EN, exclusión de perfil en Propio, bloqueo de Predeterminado sin perfil y enlace incluido una vez al copiar Acerca de. El transporte recibió el límite efectivo sin etiqueta ni URL. La prueba HTTP completó también Acerca de ES con un prompt en EN. Inferencia real bloqueada. |
| CV-LI-07 · Recuperación y presupuesto | El navegador recuperó la admisión perdida y un 404 transitorio mediante la misma clave, con un solo envío. Los casos de HTTP y Agentic comprobaron admisión concurrente, custodia, presupuesto de un intercambio y restauración. El worker rechazó un titular de 221 caracteres. Una caída remota devolvió `unknown`, conservó el recibo al repetir la clave y devolvió 429 ante otra clave, con un solo envío y cierre local documentado. |
| CV-LI-08 · Cambios concurrentes y sesión | Pasó en Chrome el cambio paralelo de otro campo, el bloqueo del resultado si cambió el destino y el cierre de sesión en otra pestaña durante una generación admitida. La integración HTTP rechazó una revisión fuente obsoleta y el acceso con otro perfil o sesión. Cambiar el perfil después del despacho retiró la autoridad para publicar el resultado. |

El ledger de API key registró `medium`, un intercambio, cierre local y
acuse en las solicitudes de ejemplo siguientes. Los IDs corresponden a
datos de QA desechables.

| Campo e idioma | Modo editorial | Modelo de prueba | Recibo |
| --- | --- | --- | --- |
| Titular EN | Predeterminado | `linkedin-qa-first` | `baf79875-f739-4247-91fe-5f630935a2a9` |
| Titular EN | Propio | `linkedin-qa-second` | `4cd754c3-893f-4646-9627-97c8e4f527e3` |
| Acerca de EN | Mixto | `linkedin-qa-first` | `99389848-c15e-4b99-9609-e4ab44a299c5` |
| Titular ES | Propio, admisión recuperada | `linkedin-qa-second` | `4524a168-3931-4971-9f94-9fefa66128e9` |
| Acerca de ES | Propio, prompt EN | `linkedin-qa-second` | `9c04b778-ebd4-49be-945c-61df6f7b68e6` |

La salida inválida y la pérdida remota quedaron registradas en
`80bad3c9-19c9-4151-8ab7-ee39f6389d81` y
`6e435cda-b39a-4013-a541-322c5ddeae05`. Se verificó el rechazo de nueva
admisión ante un resultado incierto sobre la compilación final de Server.

Las regresiones de perfiles, CV Agentic, PDF y versiones pasaron en
PostgreSQL aislado. Pasaron los builds de Client y Server, `knowledge:check`,
el lint de Client y Server, y 177 pruebas de Client y 342 de Server
en las suites enfocadas. El lint de Server informó avisos preexistentes.
La ronda revocó las sesiones sintéticas, cerró Chrome, Server y worker y
retiró los contenedores PostgreSQL y Redis del fixture.

[Suite de Nodia CV](../QA/nodiaCV.md#contenido-de-linkedin) ·
[Plan123](../mvp/123-nodia-cv-linkedin-content-plan.md#4-implementación-y-cierre).

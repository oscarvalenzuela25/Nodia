# QA real de Nodia CV · Traducción de LinkedIn V3

Ronda del 18 de diciembre de 2026 en America/Santiago. Se probó el
candidato `codex/cv-published-link-db-favicon` sobre development
`ba256b8e1`. Chrome 159.0.8154.112 recorrió Perfiles en el Client
`5984a89323ec6487b09c68c8`, con Nest, PostgreSQL 16 y Redis aislados
en `nodia-vps-lab`. El paquete de Server tuvo SHA-256
`a6092f71732e5a3c936c48c80d7e357ae20b3635b5ba57966762ca2712fc6249`.

## Resultado

CV-LI-09 pasó en ambos sentidos con una cuenta sintética `super_admin`,
identidad de Google de prueba y sesión emitida por Nodia. El selector
descubrió OpenAI, conexión `1`, modo API key y modelo `gpt-6.1-terra`.
Se aplicó **Medio** (`medium`) desde el primer intento. El worker realizó
las dos inferencias reales en OpenAI.

| Dirección | Clave de solicitud | Recibo |
| --- | --- | --- |
| ES a EN | `7ffe2010-8066-4dcb-ad0a-e260e77ba177` | `895494c6-518c-4a3f-8444-fc94b4e839f6` |
| EN a ES | `95bf431a-416d-486e-8804-73439db8540e` | `7160f2b5-27f2-42c3-a5ad-658d152670e4` |

Ambos recibos terminaron en `ready` con un intercambio de un permitido.
El ledger confirmó la selección exacta, la versión
`cv-linkedin-translation/1`, resultado remoto `completed`, fase `closed`,
cierre local y ACK. La cancelación del reemplazo conservó el contador
de solicitudes. Tras confirmar, el navegador comprobó los controles
bloqueados durante la traducción y el cierre impedido por Escape.

La revisión comprobó el idioma de Titular y Acerca de, la etiqueta
traducida, los nombres de las tecnologías y la URL de origen intacta.
Los textos aparecieron en el borrador de destino y persistieron tras
**Guardar cambios**. La acción apareció a 390 px. En demo se pudo
editar manualmente y se observaron cero solicitudes de traducción.

El alcance solicitado cubrió un modelo real en ambos sentidos. La
cuenta de QA cerró sesión con HTTP 204. Quedaron cero sesiones activas
y cero ACK pendientes. Se detuvieron las dos unidades del candidato y
se retiraron el donante de sólo lectura, PostgreSQL, Redis y los túneles
de la ronda.

[Plan123 §5](../mvp/123-nodia-cv-linkedin-content-plan.md#5-v3--traducción-esen-del-borrador) ·
[QA de LinkedIn](../QA/nodiaCV.md#contenido-de-linkedin).

# Checklist de QA de IA de Nodia

Usa este archivo para elegir los casos cuando se solicite QA de una sección
con IA integrada. Empieza por el flujo pedido e incluye las capas que
participan en su ejecución. Las suites enlazadas contienen los pasos,
datos de prueba y resultados esperados.

## Casos por flujo

| Flujo | Casos | Comprobación |
| --- | --- | --- |
| Ajustes IA y primer uso de un modelo | [PROV-01 a PROV-09](docs/QA/ProveedoresIA.md#casos) · [Plan 91](docs/mvp/91-ai-provider-onboarding-verification.md) | Inventariar conexiones, modos y modelos. Probar el primer envío con el modelo explícito y acreditar cada propósito y modalidad aplicables. |
| NodiaAI · Chat y herramientas | [AI-01 a AI-07, AI-12, AI-14, AI-17 y AI-18](docs/QA/nodiaAI.md#casos) · [AI-16 por producto](docs/QA/nodiaAI-lecturas.md#casos) | Cotejar el inventario del turno y las lecturas de Finanzas, Arriendos y Negocios con sus pantallas. Comprobar las propuestas autorizadas y su confirmación humana. Ventas y reportes son de solo lectura. |
| NodiaAI · Adjuntos, imágenes, OCR conversacional y contexto largo | [AI-08 a AI-15](docs/QA/nodiaAI.md#casos) | Registrar el MIME y el cierre por etapa. Cotejar originales y separar planificación, extracción y propuesta cuando corresponda. |
| Gemini Agentic · CLI con MCP y candidato SDK | [GTC-QA](docs/QA/gemini-agentic-tool-calling.md#casos-desde-el-producto) | Acreditar el transporte efectivo. Antes de retirar la vía CLI con MCP, comprobar la paridad de Arriendos, Finanzas y Negocios según GTC-QA-12. |
| Nodia Teacher · Estudio | [TEA-03 a TEA-05, TEA-07, TEA-09/10 y TEA-14 a TEA-16](docs/QA/nodiaTeacher.md#casos) | Cubrir primera propuesta, ajuste, materiales, evaluación y tarjetas según el propósito. Registrar la selección y el cierre de cada generación. |
| Nodia CV · Oferta, edición y LinkedIn | [CV-03/04/06/11/18/21](docs/QA/nodiaCV.md#casos) · [CV-LI-05/06/09](docs/QA/nodiaCV.md#contenido-de-linkedin) | Verificar variantes, campos, idiomas y recuperación. Para CV general y PDF local, ejecutar CV-12 y CV-DEMO-02 con cero inferencias. |
| Negocios → Productos · OCR | [NEG-12/13/14/29/32](docs/QA/Negocios.md#casos) | Cotejar cada original admitido, la extracción, el borrador y el guardado por fila. Comprobar el cierre al cancelar. |

## Ejecución y entrega

- [ ] Registrar el entorno, release y alcance. Entrar por la ruta habitual
  con una sola cuenta activa `super_admin` en el QA funcional.
- [ ] Preparar la [matriz de IA](docs/QA/README.md#matriz-de-ia) por caso,
  proveedor, conexión, modo, modelo y modalidad. Elegir **Medio** y
  comprobar la selección efectiva. Registrar el motivo de cada fila
  bloqueada o sin soporte.
- [ ] Cotejar la salida con los datos de prueba o el módulo de origen.
  Registrar el transporte, la llamada real cuando corresponda, los
  recibos, el estado terminal, el cierre local y el acuse aplicable.
- [ ] Consolidar [resultados y evidencia](docs/QA/README.md#registro-y-cierre)
  por fila. Distinguir pruebas controladas de inferencias reales.
  Conservar la identidad de intentos inciertos para conciliarlos y
  limpiar los recursos creados en la ronda.

Aplicar las [reglas de ejecución](docs/QA/README.md#ejecución) y consultar
el [catastro de usos de IA](docs/mvp/114-ai-model-usage-inventory.md)
para localizar las entradas y los propósitos vigentes.

## Guías por proyecto

- [Nodia Client](nodia-client/QA-IA.md) para los recorridos de interfaz.
- [Nodia Server](nodia-server/QA-IA.md) para admisión, herramientas y recibos.
- [Microservicio Gemini](nodia-gemini-microservice/QA-IA.md) para Agentic.

# QA de IA en Nodia Server

Selecciona las filas aplicables del [checklist de IA](../QA-IA.md#casos-por-flujo)
y correlaciona el recorrido del producto con su ejecución en Server.

- [Proveedores y modelos](../docs/QA/ProveedoresIA.md#casos). Coteja la
  admisión con la selección explícita, la elegibilidad y el primer envío.
- [NodiaAI](../docs/QA/nodiaAI.md#casos). Verifica el catálogo del turno,
  el callback real y el recibo de ToolGateway. Distingue Codex App Server,
  Gemini Agentic y function calling en API key. Coteja el efecto de las
  propuestas con la confirmación humana exacta y la lectura posterior.
- [Teacher](../docs/QA/nodiaTeacher.md#casos), [CV](../docs/QA/nodiaCV.md#casos)
  y [OCR de Productos](../docs/QA/Negocios.md#casos). Comprueba propósito,
  persistencia, estado terminal y cierre. En OCR, coteja el formato
  efectivo y el recibo de cada fila confirmada.
- Para Gemini Agentic, cruza los recibos de Server con el
  [checklist del microservicio](../nodia-gemini-microservice/QA-IA.md).

Para pruebas que consuman assets generados, prepara Server conforme a
[REL-005](../ERRORES.md#rel-005--pruebas-de-server-sin-políticas-generadas).
Para incorporar o modificar proveedores, aplica el
[Plan 91](../docs/mvp/91-ai-provider-onboarding-verification.md).

# QA de IA en el microservicio Gemini

Selecciona las filas aplicables del [checklist de IA](../QA-IA.md#casos-por-flujo).
Comprueba Gemini Agentic a través de Nodia Server y correlaciona la traza
del microservicio con el recibo del producto.

- [Ajustes IA](../docs/QA/ProveedoresIA.md#casos). Verifica sesión,
  modelo descubierto y esfuerzo aplicado para el perfil de prueba.
- [NodiaAI y paridad de Gemini](../docs/QA/gemini-agentic-tool-calling.md#casos-desde-el-producto).
  Identifica CLI con MCP privado o el candidato SDK. Coteja la llamada
  efectiva, el recibo del gateway, el cierre local y el acuse.
- [Teacher](../docs/QA/nodiaTeacher.md#casos), [CV](../docs/QA/nodiaCV.md#casos)
  y [OCR de Productos](../docs/QA/Negocios.md#casos). Para los carriles
  Gemini Agentic aplicables, verifica el propósito, la selección exacta,
  el contenido devuelto y el cierre de cada etapa.
- Contrasta recuperación y resultados inciertos con la
  [evidencia de Server](../nodia-server/QA-IA.md). Conserva el intento
  original y comprueba el presupuesto y el cierre aplicables.

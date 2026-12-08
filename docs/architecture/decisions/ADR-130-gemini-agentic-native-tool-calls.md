# ADR-130 — Herramientas directas para Gemini Agentic en NodiaAI

> Estado: propuesto. Revisión documental y verificación del candidato pendientes.
> Fecha: 2026-12-07.

## Contexto

El chat Gemini Agentic ejecuta Antigravity CLI con un MCP privado por
`stdio`. Codex Agentic registra `dynamicTools` en App Server y reenvía
`item/tool/call` al mismo gateway. Se solicita uniformar la integración
de herramientas del chat y retirar el puente específico de Gemini una vez
comprobado el reemplazo. [Plan119](../../mvp/119-gemini-agentic-tool-calling-plan.md) ·
[ADR-041](ADR-041-nodia-ai-private-mcp-supervisor-and-terminal-proofs.md) ·
[ADR-072](ADR-072-nodia-ai-provider-runtime-adapters.md).

El SDK de Antigravity documenta llamadas a funciones Python con esquema.
Nodia ya tiene un antecedente acotado de OAuth personal y cierre de texto en
Teacher y CV. Autorización, determinación del destino y ejecución en el chat
con funciones deben comprobarse independientemente en el SDK fijado.
[SDK](https://antigravity.google/docs/sdk/tools/#custom-python-tools) ·
[ADR-094](ADR-094-teacher-gemini-bounded-sdk-host.md).

## Opciones consideradas

- **Conservar Gemini CLI/MCP.** Aprovecha el recorrido desplegado y su rollback.
  Mantiene el puente, un subproceso de Python y la verificación específica del
  transporte para herramientas.
- **Integrar Gemini SDK con callbacks directos.** Comparte el patrón de registro
  y callback de Codex en la frontera de Server. Requiere validar OAuth Agentic
  y versiones del SDK, el presupuesto por envío y el ciclo durable de intentos.
- **Añadir MCP para Codex.** Uniformaría el protocolo entre agentes. Cambiaría
  el transporte Codex ya comprobado y ampliaría el trabajo de migración a
  ambos proveedores.

## Decisión propuesta

Adoptar callbacks directos del SDK para Gemini Agentic en NodiaAI de forma
escalonada. Nodia Server mantiene `ToolGateway`, las proyecciones de dominio,
los contratos de entrada/salida, las autorizaciones por operación y la
confirmación humana. Cada adaptador conserva sus propias sesiones y su
protocolo nativo. Se reutilizan el servicio Gemini privado y el canal saliente
de Server, sin otro listener entrante para el worker.

Iniciar selecciones compatibles con modelo y esfuerzo descubiertos y credencial
vigente, incluidas las de primera vez. Registrar la evidencia real por
selección y modalidad. Tratar disponibilidad, soporte de funciones y presencia
efectiva de MCP como observaciones distintas. El paquete Gemini SDK declara
`supports_tools` por su contrato y `supports_mcp: false`. La compatibilidad
de clientes, del Codex actual y de jobs históricos se conserva por
discriminante/versionado.

Mantener un descriptor durable por runtime, reconciliar el intento original,
y verificar el cierre local antes de liberar su perfil. El tráfico nuevo
entra al SDK sólo al pasar la matriz de laboratorio y con una adopción
autorizada. Durante la transición el worker recupera los intentos MCP
anteriores con su contrato previo. Retirar el puente dedicado cuando ya no
tenga consumidores ni operaciones pendientes y exista reversión verificada.

## Consecuencias

- Una política común cubre llamadas de funciones, permisos, presupuestos y
  resultados, con integración nativa por proveedor.
- Se reducen pasos del transporte dentro de Gemini. El cambio en RAM, CPU,
  frecuencia de fallos y latencia se medirá con el mismo escenario.
- Se añade mantenimiento del host de chat SDK y su credencial versionada.
  Las pérdidas de respuesta del proveedor conservan incertidumbre y requieren
  pruebas de cierre y recuperación antes del retiro.
- [QA de la migración](../../QA/gemini-agentic-tool-calling.md) verifica
  primera selección, compatibilidad, rotación, paralelismo, modalidades y
  reversión. El primer corte se prueba en la VM interna.

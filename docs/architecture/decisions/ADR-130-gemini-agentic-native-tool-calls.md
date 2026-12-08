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

## Hallazgos del primer corte en VM

El registro público `ToolWithSchema` conserva el descriptor al entregar la
función al SDK `0.1.23`. El binario agrega campos de presentación y emite
`NONE` en la solicitud local. El candidato compara ambas formas con el
catálogo congelado y compone un catálogo cerrado con `AUTO` en la frontera
HTTP propia. La comprobación fija las transformaciones observadas para ese
paquete. [Evidencia de GTC-01](../../evidence/nodia-ai-gemini-sdk-tool-calling-vm-20261207.md).

El SDK fijado usa `parametersJsonSchema` o la representación Protobuf
`parameters` para el catálogo local, según la selección. El compositor
comprueba una forma uniforme y exacta para todas las declaraciones.
Reenvía los esquemas completos de Server y conserva los argumentos del
JSON original para validación en la frontera del gateway.
[Verificación de las dos formas](../../evidence/nodia-ai-gemini-sdk-worker-vm-20261207.md#segundo-formato-de-catálogo-del-sdk).

El host liga la respuesta del proveedor al hook previo y al callback de
un solo uso. El gateway recibe los argumentos del JSON original. El SDK
puede transformar tipos y retirar campos antes de entregar sus `kwargs`.
La identidad de la llamada se conserva dentro del intento, y la de la
ejecución se persiste con los fences de Server. El Worker autoriza cada POST
antes de enviarlo. El primero usa la reserva armada y los demás se cargan como
continuaciones. Los ensayos del host usaron un proveedor simulado. En PostgreSQL
desechable se observaron los permisos durables y el ACK. El supervisor de la VM
reconcilió el cierre tras reemplazar el contenedor en el mismo arranque. El
descriptor v4 conserva la identidad del SDK en ambos recorridos.
[Evidencia del Worker](../../evidence/nodia-ai-gemini-sdk-worker-vm-20261207.md).

## Hallazgos del candidato de lecturas

El catálogo candidato usa sólo lecturas publicadas y autorizadas. Admite
texto en un envío y consultas con hasta dos callbacks seriales más un
envío de cierre. Cada lectura vuelve a pasar por la autorización del
gateway. El perfil específico de Productos conserva sus reglas de ámbito,
paginación y proyección. Al retomar una conversación, el nuevo turno
puede consultar otra página bajo el mismo alcance.

En Opus, el SDK fijado pudo mover una firma desde otra parte de la
respuesta a la llamada en el historial de continuación. El guard acepta
ese valor cuando procede de la misma respuesta, es inequívoco y la
llamada carecía de firma propia. La comprobación de ID, argumentos y
recibo se conserva antes del despacho siguiente. La prueba real en la
VM completó la lectura y una continuación gráfica con el mismo modelo en
Medio. [Evidencia del candidato](../../evidence/nodia-ai-gemini-sdk-business-reads-vm-20261208.md).

El candidato de propuestas añade el preparador publicado de edición de
Producto sólo para solicitudes explícitas. Conserva las cotas del turno y
el contrato de revisión, confirmación y ejecución de Nodia. El formato
Protobuf local omite dos palabras clave más del esquema de esa función,
`$comment` y `dependentRequired`. La frontera HTTP restaura el esquema
completo después de validar la proyección del motor fijado. Para
continuar con un resultado válido cuyo campo `error` es `null`, el host
usa un envoltorio local de éxito, verifica la continuación y restaura el
resultado original para el proveedor. [Evidencia de paridad](../../evidence/nodia-ai-gemini-sdk-parity-vm-20261208.md).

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

# QA de Proveedores de IA

[Volver al índice de QA](README.md) · [Matriz de IA](README.md#matriz-de-ia)

## Preparación

- Abre Proveedores de IA en `/ai-providers` con la cuenta `super_admin`. Registra entorno, versiones e inventario de conexiones visible al comenzar. Comprueba qué operaciones ofrece realmente cada conexión en el producto que la consume.
- En producción, observa las conexiones configuradas y usa sólo las selecciones y el presupuesto autorizados para la corrida. Altas, rotaciones, cierres de sesión, cambios de catálogo y fallos inducidos requieren conexiones de prueba en un entorno aislado.
- En laboratorio, prepara dos conexiones de prueba para distinguir catálogos, credenciales y observaciones por instancia con la misma cuenta. Cuando el contrato lo permita, prepara una conexión con Agentic y API key habilitados para verificar que se administran de forma independiente.
- Para calibrar errores, usa señales conocidas del transporte de prueba. Registra por separado configuración guardada, autenticación, descubrimiento, capacidad anunciada e inferencia válida. Identifica si el transporte de la observación fue real o simulado y recoge estados y correlaciones sanitizadas.

## Casos

| Caso | Ejecución | Preparación y pasos | Resultado y evidencia |
| --- | --- | --- | --- |
| **PROV-DEMO-01 · Visitante sin proveedores ni indicadores de IA** | Manual | En el candidato con demo activa, abrir `/ai-providers` y `/settings/ai-providers?qa=demo#providers` sin sesión. Navegar por el shell y comprobar el CTA a Login. | El alias conserva consulta y fragmento al resolver el destino. El aviso ofrece Login y los indicadores autenticados de IA quedan fuera del shell. La traza queda sin tráfico de proveedores, catálogo ni ejecución. [DEMO-06](../mvp/117-browser-demo-mode-plan.md#6-qa-y-criterios-de-aceptación). |
| **PROV-01 · Inventario de conexiones y modos** | Manual | Abre cada conexión configurada. Anota proveedor, ID público de instancia, estado, modos habilitados y acceso efectivo por producto. Reabre una conexión histórica con modo retirado si el entorno aislado la tiene. | El inventario coincide con las conexiones y sus modos publicados. Agentic y API key se muestran según la instancia. Web se lee como histórico cuando corresponda y permanece retirado de los selectores ejecutables. |
| **PROV-02 · Catálogo y Medio** | Manual | En cada instancia y modo de PROV-01, usa su lista de modelos y la acción de sincronización cuando esté autorizada. Revisa el selector de cada propósito aplicable, incluido un modelo compatible que se use por primera vez. Registra ID exacto, opciones efectivas y equivalencia declarada para Medio. | El selector conserva modelo y nivel de la misma instancia. Identifica opciones sin Medio, sin metadata verificable o sin soporte del propósito, con su fuente. Si el proveedor declara una variante como representación de Medio, registra su ID exacto y el nivel aplicado. La observación del catálogo se clasifica aparte de la inferencia. |
| **PROV-03 · Gestión de API key** | Manual | En la conexión API aislada, guarda una credencial de prueba por el flujo seguro. Reabre el detalle, revisa la máscara, selecciona la credencial y revócala al terminar. Revisa la otra conexión durante el recorrido. | La UI y las respuestas administrativas muestran sólo etiqueta, máscara y estados permitidos. El secreto permanece en el canal previsto. La selección y revocación se aplican a su instancia y la otra conserva su estado. |
| **PROV-04 · Sesión Agentic** | Manual | En laboratorio, inicia el login oficial del proveedor cuando corresponda. Observa el estado sin sesión, login completado, cancelación del flujo cuando proceda y desconexión. Abre otra conexión con la misma cuenta. | Cada observación pertenece al perfil correcto. Cancelar o desconectar deja la instancia en su estado declarado y preserva las observaciones de las demás. El estado de sesión se registra aparte de MCP e inferencia. |
| **PROV-05 · Estado e indicadores** | Manual | Abre Ajustes y el indicador superior. Refresca por el control visible. En laboratorio, verifica una instancia sin credencial, un dato de cuota desconocido, un cero comprobable y una observación caída. | API key informa configuración guardada y Agentic informa el estado observado de sesión. Desconocido y cero se distinguen. La recarga conserva las identidades de modos y conexiones. El contador de inferencias queda intacto por las lecturas de estado. |
| **PROV-06 · Inferencia real por selección** | IA | Para cada fila compatible de la matriz, abre un chat nuevo en NodiaAI con conexión, modo, modelo y Medio explícitos. Envía «Escribe únicamente NODIA-QA-731» y reabre el turno al finalizar. Si NodiaAI carece de ese propósito para la selección, usa el punto de entrada compatible indicado por el catastro y conserva su comprobación propia. | Se acredita una salida válida, persistida y asociada al intento exacto. En chat se comprueba el marcador. En otro propósito se aplica el criterio de su suite. Registra estado terminal, cierre y evidencia permitida. La reapertura conserva el recibo y el contador. |
| **PROV-07 · Canal de herramientas y modalidades** | IA | En la misma selección, prueba la lectura autorizada de NodiaAI con AI-02 o AI-05. Para comprobar los productos, ejecutar AI-16 y los casos de inventario y propuestas AI-17/18 de la [suite NodiaAI](nodiaAI.md#casos). Para propósitos adicionales y MIME compatibles, ejecutar sus casos de producto según la matriz. Reutilizar un recibo sólo si acredita el mismo caso, propósito, selección, entorno y versión. | Registrar el canal efectivo y el recibo del gateway. Codex Agentic acredita herramientas dinámicas, Gemini CLI acredita MCP privado y el candidato Gemini SDK acredita callbacks directos. API key acredita function calling y conserva `supports_mcp:false`. Registrar evidencia propia por capacidad ejercida. Un resultado de texto acredita el recorrido de texto. |
| **PROV-08 · Credencial, modelo o razonamiento no disponible** | Manual | En laboratorio, deshabilita la conexión aislada, retira un modelo de su catálogo de prueba y simula sesión expirada o clave revocada en casos separados. Para un modelo sin Medio, revisa sus opciones en el selector. Observa admisión y contador de despachos con el mismo contexto. | El producto ofrece diagnóstico o reconfiguración para el motivo observado. Una selección rechazada antes de inferir conserva cero envíos y conserva el borrador cuando corresponda. Una configuración ajena permanece intacta. |
| **PROV-09 · Fallos después del despacho** | IA | En laboratorio, usa la selección exacta y un transporte instrumentado. Simula rate limit y respuesta perdida en corridas separadas. Observa el estado, recarga y comprueba los contadores de la conexión original y otra disponible. | El rechazo conocido y el resultado remoto incierto quedan diferenciados. El cierre local y ACK siguen el contrato de Agentic o API. Se respeta el presupuesto, con cero sustituciones de destino y cero reenvíos de un intento incierto. |
| **PROV-UI-01 · Recorrido editorial C5** | Manual | A 320, 390, 600 y 1440 px alterna General y dos conexiones de la misma familia. Abre un aviso de la segunda, provoca un rechazo de guardado y revisa el foco al volver. En claves, cambia página y ancho. En descubrimiento, provoca fallo seguido de vacío y comprueba Escape. Revisa un modelo histórico ausente, un esfuerzo anunciado y el selector de NodiaAI. | Cada acción mantiene su ID de instancia. Cero y desconocido se distinguen. Los editores preservan sus borradores. Los avisos de clave mantienen el contenido protegido. Las preferencias ausentes se resuelven explícitamente y el selector conserva el ID y esfuerzo elegidos. [QA C5](../evidence/nodia-client-editorial-ai-providers-20261225.md). |
| **PROV-UI-02 · Interruptores de conexión** | Manual | Abrir Configurar desde el detalle de una conexión aislada en escritorio y móvil. Revisar los interruptores encendidos, apagados y deshabilitados por catálogo. Alternar uno habilitado con el texto de su etiqueta y con Espacio. Cerrar sin guardar. | Pista y pulgar quedan centrados en vertical. La etiqueta completa tiene al menos 44 px de alto y activa el mismo control. Las restricciones del catálogo se mantienen y el cierre conserva la configuración guardada. |

## Cobertura por proveedor

El inventario observado del entorno determina las filas de esta suite.
Una propuesta, una entrada de catálogo y una integración adoptada tienen
evidencias distintas. Consulta OpenCode y FreeLLMAPI en sus planes y usa
la [matriz de IA](README.md#matriz-de-ia) para declarar lo soportado o
bloqueado. Al incorporar o cambiar un adaptador, ejecuta también P01–P16
y, para chat API, A01–A08 según corresponda. Los casos funcionales de este
archivo se complementan con esa aceptación técnica por transporte.

### Rotación Hydrogen a Helium

Ejecutar PROV-02 con una conexión Gemini Agentic de laboratorio que
tuviera Hydrogen activo y principal. Aplicar la migración, sincronizar
y reabrir Ajustes. Confirmar que los IDs exactos de Helium aparecen
cuando el catálogo vivo los anuncia, que Hydrogen queda excluido
y que se conserva el nivel asociado a la nueva variante. Comprobar
una conexión con Neon o Carbon como principal y un selector que
reciba una selección Hydrogen histórica. La versión API key de la
conexión tiene su propio catálogo.

Para PROV-06 usar Helium Medio con un mensaje sintético y registrar
el ID, la variante, el terminal y la reapertura. Separar los
resultados de CLI de los obtenidos por las rutas de Nodia.
[Evidencia de esta ronda](../evidence/gemini-helium-agentic-20261224.md).

## Fuentes

- [Contrato de Proveedores de IA](../mvp/ai-provider-feature-contract.md) · [Modos operativos](../architecture/decisions/ADR-083-agentic-and-api-only-ai-modes.md) · [Indicadores de estado](../features/ai-providers/topbar-mode-health.md).
- [Verificación obligatoria](../mvp/91-ai-provider-onboarding-verification.md) · [Runtime común de API key](../mvp/92-nodia-ai-api-chat-parity.md) · [Catastro de usos de IA](../mvp/114-ai-model-usage-inventory.md).
- [Plan OpenCode](../mvp/115-opencode-provider-implementation-plan.md) · [Plan FreeLLMAPI](../mvp/116-freellmapi-integration-plan.md) · [Suite de NodiaAI](nodiaAI.md#casos).

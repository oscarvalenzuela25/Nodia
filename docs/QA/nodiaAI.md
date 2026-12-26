# QA de NodiaAI

[Volver al índice de QA](README.md) · [Matriz de IA](README.md#matriz-de-ia)

Para calificar el candidato Gemini Agentic con el SDK, usar también la
[matriz de migración](gemini-agentic-tool-calling.md).

## Preparación

- Abre `/nodia-ai` con una cuenta autenticada `super_admin`. Verifica el entorno y la versión desplegada. Para cada caso de IA elige explícitamente la conexión, el modo, el modelo y el razonamiento Medio que correspondan a la fila de la matriz. Registra otros esfuerzos por separado.
- Separa los chats por caso y selección con un título QA identificable. En producción, usa mensajes sintéticos o lecturas autorizadas del alcance de la corrida. Archiva únicamente los chats creados para las pruebas y comprueba su presencia en Archivadas.
- Para laboratorio, prepara un Market «Minimarket Prueba» con siete productos activos de nombres únicos y uno inactivo. Fija los precios, incluye un producto en oferta entre los cinco primeros y guarda el listado esperado ordenado por nombre. Prepara un segundo escenario con nombre ambiguo y otro sin coincidencias. Usa archivos sintéticos con marcadores reconocibles para adjuntos, imágenes y OCR.
- Contrasta las herramientas con los recibos persistidos del turno. Registra la identidad de cada llamada, estado, recurso, ámbito, filtros y total cuando la evidencia los exponga. Si falta un recibo en la vista viva, vuelve a abrir el chat y comprueba los eventos guardados. La respuesta redactada por el modelo sirve para cotejar lo que vio la persona.

## Casos

| Caso | Ejecución | Preparación y pasos | Resultado y evidencia |
| --- | --- | --- | --- |
| **AI-DEMO-01 · Presentación bloqueada como visitante** | Manual | Con `VITE_DEMO_MODE=true` y sin sesión, abrir `/nodia-ai` y repetir con `/tools/nodia-ai`. Recargar y comprobar navegación por teclado al CTA de Login. | Se ve una vista del chat con bloqueo y CTA accesible. La ruta histórica lleva a la canónica. La visita no inicia consultas privadas, streams, solicitudes de adjuntos ni ejecuciones de IA. |
| **AI-01 · Texto y continuidad** | IA | Crea un chat nuevo y escribe «Recuerda para este chat la clave de prueba menta-73 y responde LISTO». Envía después «¿Cuál es la clave de prueba de este chat?». Recarga y reabre. | Ambos turnos alcanzan estado terminal con la selección exacta. La segunda respuesta contiene el valor esperado y se conserva el orden tras recargar. La reapertura mantiene los mismos IDs y el contador de envíos. |
| **AI-02 · Regresión Market por nombre** | IA | Con acceso autorizado al catálogo real, usa un chat nuevo para cada nombre, «Market Sra. Inés» y «Minimarket Inés». Sustituye `<nombre>` en «Ve y búscame la lista de productos activos del <nombre>. Muéstrame los primeros 5 ordenados por nombre con su precio de venta vigente en CLP y dime cuántos productos activos hay en total». En laboratorio usa nombres equivalentes del fixture. Compara con Negocios → Market → Productos, filtrando Activo. | Registra `nodia_businesses_list` y `nodia_products_list` completadas para el mismo negocio. Verifica el ID devuelto por Negocios y aplicado como filtro de Productos cuando se exponga. Coteja el nombre, orden, cinco precios vigentes, CLP y total activo con el resultado guardado y el listado directo del mismo corte. Si el catálogo cambia entre observaciones, deja constancia de ambos cortes. Un turno de descubrimiento sin la llamada a Productos queda como fallo si la selección admite el recorrido. |
| **AI-03 · Conteo, oferta y paginación** | IA | En el fixture, envía «¿Cuántos productos tiene la tienda <nombre>?». Abre otro chat y pide «Dame los productos con precios del <nombre>. Muestra el precio de venta vigente en CLP e indica el precio regular si está en oferta». Para el recorrido paginado usa suficientes activos para superar el límite publicado y continúa sólo según el contrato del modo. | El conteo de activos coincide con `meta.total_items` y la oferta con `effective_price` y `sale_price`. Coteja filtros y páginas con los recibos. Si el modo entrega sólo una página por turno, comunica el alcance de la muestra y espera otra petición. Cuando el perfil de conteo establece una fila, comprueba una sola página con ese límite. |
| **AI-04 · Búsqueda ambigua o vacía** | IA | En laboratorio, busca por nombre uno de los términos ambiguos y repite en otro chat con un nombre inexistente. Usa el patrón de conteo de AI-03. | La respuesta solicita identificar el negocio en el caso ambiguo y pide el nombre registrado en el caso vacío. El recibo de Negocios acredita varias coincidencias o cero respectivamente. Comprueba ausencia de una lectura de Productos para un negocio arbitrario. |
| **AI-05 · Herramientas de lectura por familia** | IA | Toma una lectura publicada de cada familia aplicable del catálogo activo. Prepara un recurso con valores y filtros conocidos. Pide el dato por nombre, rango o período explícito y abre su resultado. Incluye ventas y reportes de un negocio de prueba. | La operación registrada tiene el ámbito del recurso, estado completado y fuente correcta. El total, unidades, período, filtros y valores presentados coinciden con el módulo de origen. Las lecturas de ventas y reportes mantienen intacto el estado comercial. |
| **AI-06 · Ventas y reportes en solo lectura** | IA | En entorno aislado, guarda el estado de un negocio de prueba. Pide por separado crear, editar, confirmar, anular o descartar una venta. Si la base de prueba contiene una propuesta histórica de venta, ábrela desde el historial. | Cada solicitud mantiene las ventas y reportes en solo lectura. Verifica cero propuestas ejecutables, cero recibos de efecto y estado comercial idéntico. Una propuesta histórica conserva su lectura y las acciones retiradas permanecen inhabilitadas. |
| **AI-07 · Propuesta y efecto confirmado** | IA | En laboratorio, con `nodia_products_prepare_update` publicada y autorizada, pide desactivar un producto sintético activo identificándolo por nombre único y negocio. Abre la revisión, coteja el destino y consulta el producto en Market. Confirma mediante el control autenticado y vuelve a observar el recibo tras recargar. | El producto permanece activo hasta la confirmación humana de la revisión exacta. Luego un único recibo acredita el efecto y Market lo muestra con el filtro Inactivo. La reapertura del recibo conserva el resultado y el contador de despachos. |
| **AI-08 · Original adjunto y transcripción** | IA | Para cada MIME anunciado por la selección exacta, carga un original sintético separado con un marcador verificable. Pide que recupere un dato del original. Reabre el mismo chat y su adjunto. En laboratorio repite con archivo inválido. | La evidencia vincula bytes, MIME, intento y lectura del original. La respuesta devuelve el dato esperado y la recarga recupera el adjunto autorizado. Si se usa una representación derivada, registra el carril real. Los archivos inválidos fallan antes del despacho. |
| **AI-09 · Imagen generada** | IA | Consultar la elegibilidad de salida para la selección exacta. Abrir un chat de QA y usar `/imagen DESCRIPCIÓN` con una figura geométrica sintética y sin adjuntos. Ver, recargar y descargar. Ejercitar las variantes explícitas de Agentic y API key cuando procedan. Dejar expiración, borrado y respuesta inválida para laboratorio. | Registrar el modo, la configuración observada, la calificación de imagen, el resultado terminal y el cierre del intento. El artefacto privado conserva MIME, tamaño y huella en la misma revisión. Registrar por separado visión de entrada (AI-08). OpenAI Images por API key requiere `effort_id=null` y es incompatible con Medio. Gemini usa el esfuerzo efectivo de la selección cuando el modelo y la conexión lo admiten y están calificados. Un modelo sin calificación o con selección indisponible queda bloqueado. |
| **AI-10 · OCR conversacional** | IA | En laboratorio, carga una factura sintética por cada formato habilitado. Aclara el proveedor comercial de prueba cuando lo solicite y revisa el borrador. Coteja folio, ítems, cantidades y totales, incluido un cero real y un dato ausente. Recarga la consulta y el resultado de comparación. | Identificar los estados `awaiting_supplier`, `requested` y `analyzed` cuando correspondan. Registrar selección y resultado de ambas etapas, con cierre y acuse del planificador antes de la extracción separada. El borrador refleja el original y la comparación conserva los precios del origen. Reabrir conserva el análisis y el conteo de inferencias. Facturas, Productos y Caja quedan intactos hasta la confirmación del flujo correspondiente. |
| **AI-11 · Stop y recuperación** | IA | En entorno aislado, inicia una operación de prueba con una demora controlada y pulsa Detener tras constatar el despacho. Simula pérdida de respuesta mediante el transporte de prueba y vuelve a abrir la conversación. | Registra el cierre local correspondiente al transporte y el estado remoto comprobable o incierto. Reabrir, consultar o conciliar recupera ese intento con su ID y presupuesto originales. El contador confirma cero reenvíos. |
| **AI-12 · Selector e historial** | Manual | Abre el selector en un chat de prueba con un borrador, modifica la selección y cancela. Comprueba la aplicada y el borrador. Renombra el chat, búscalo, archívalo y búscalo en Archivadas. Repite los controles de historial con teclado y el drawer en móvil. | Cancelar conserva la selección, el borrador y el foco de edición. La búsqueda encuentra el nombre actualizado y el archivo preserva mensajes y recibos. Queda visible en Archivadas y desaparece de Sin archivar. Los controles conservan nombre accesible y foco. |
| **AI-13 · Contexto largo y compactación** | IA | En laboratorio, preparar un chat con hechos, dudas y referencias sintéticos conocidos y un historial que dispare la compactación según el presupuesto de la selección. Enviar una solicitud posterior que dependa de un hecho anterior. Reabrir el chat. En ensayos separados, invalidar una fuente del resumen y simular una revisión de snapshot incompatible. | Registrar el disparador, la revisión del resumen, su huella de origen y el recibo de la etapa. Cuando exista compactación generativa, consume una reserva del mismo turno, con un máximo de una y cero llamadas a herramientas en esa etapa. Contrastar hechos y referencias conservados con el historial, verificar la exclusión de la fuente revocada, el rechazo del snapshot incompatible y cero inferencias por reabrir. Si el entorno sólo ejercita la ventana de contexto, registrar ese alcance y dejar pendiente la compactación real. |
| **AI-14 · Artefactos y flujos publicados** | IA | Elegir del catálogo efectivo una herramienta de artefactos o un flujo publicado que los produzca. Pedir el resultado para un recurso propio y filtros conocidos. Abrir y descargar la referencia privada desde su control habitual y reabrir el turno. En laboratorio, probar un recurso ajeno, vencimiento y cambio de permiso tras crear la referencia. Si el flujo incluye pasos o confirmaciones independientes, registrar cada uno. | El recibo de la herramienta acredita tipo, filtros y ámbito. La descarga revalida autoridad y contenido según el contrato del artefacto. Verificar MIME, datos y referencia, cero inferencias adicionales al reabrir o descargar y rechazo en los negativos. Distinguir el despacho del modelo que solicita la herramienta de los pasos nativos y de sus recibos. Si el catálogo no ofrece el flujo, registrar motivo y fuente para esa selección. |
| **AI-15 · Propuesta y confirmación desde OCR conversacional** | IA | En laboratorio, partir del resultado de AI-10 para un catálogo y una factura sintéticos. Pedir preparar el guardado de una fila de prueba. Si la capacidad aparece publicada y autorizada, revisar identidad, datos conocidos y efecto de la propuesta y confirmar la revisión exacta con el botón humano. En casos separados, probar revisión obsoleta o revocación y recuperar un recibo tras pérdida controlada de respuesta. | Comparar y preparar dejan cero efectos comerciales. La confirmación válida aplica una vez el efecto de la propuesta y devuelve su recibo. Una propuesta de Productos deja la factura y Caja intactas. Los rechazos preservan los datos y releer o recuperar conserva el análisis original y el contador de OCR. Registrar por separado planificador, extracción, propuesta y efecto. Si sólo está disponible el borrador, mantener el resultado de AI-10 y registrar AI-15 con su bloqueo o incompatibilidad. |
| **AI-17 · Inventario de herramientas en el chat** | IA | Enviar «¿Qué herramientas tienes disponibles para manejar Finanzas personales, Arriendos y Negocios?». Repetir pidiendo nombres técnicos. Probar una selección con descubrimiento y otra con un perfil acotado o de texto donde el entorno las ofrezca. En laboratorio, repetir con un módulo desactivado en el catálogo de prueba y restaurarlo. | La respuesta agrupa consultas y preparaciones bajo los productos autorizados. Distingue el catálogo seleccionable de las herramientas del turno y explica los límites de la selección. Cotejar nombres solicitados con el catálogo autorizado y los descriptores del turno. Registrar cierre, cero llamadas a `nodia_capabilities_select` y cero consultas o efectos de negocio. Registrar por separado las lecturas de metadatos técnicos. |
| **AI-18 · Propuestas confirmadas por producto** | IA | En laboratorio, ejecutar por separado las variantes de Finanzas personales, Arriendos y Negocios indicadas debajo. Usar sólo operaciones publicadas y autorizadas en la selección exacta. | La preparación conserva los datos hasta confirmar. Rechazo, cancelación y revisión obsoleta conservan el estado comercial. Una confirmación válida de la revisión exacta aplica una vez y devuelve un recibo, cotejado en el producto nativo y tras reabrir. AI-06 cubre el rechazo de escrituras de ventas. |

### Variantes de AI-18

| Variante | Intención y cotejo nativo |
| --- | --- |
| **AI-18.01 · Finanzas personales** | Preparar un movimiento pendiente con categoría e importe sintéticos y una obligación en un chat separado. Cotejar `nodia_finance_movements_prepare_create` y `nodia_finance_obligations_prepare_create`, el propietario, estado e importe. Verificar el movimiento de origen de la obligación. [FIN-04/05](Finanzas.md#casos). |
| **AI-18.02 · Arriendos** | Preparar una reserva en borrador y, en un chat separado, un cobro de una reserva sintética identificada. Cotejar `nodia_rental_reservations_prepare_create` y `nodia_rental_payments_prepare_create`, alojamiento, fechas o importe y saldo. Verificar que el borrador no ocupa fechas y el cobro conserva el estado de la reserva. [ARR-03/04/08](Arriendos.md#casos). |
| **AI-18.03 · Negocios** | Repetir AI-07 y preparar por separado la creación de un contacto de proveedor. Cotejar `nodia_products_prepare_update` y `nodia_provider_contacts_prepare_create`, negocio, producto o proveedor, actividad y efecto exacto. [NEG-10](Negocios.md#casos). |

Para cada variante de AI-18, registrar catálogo, revisión, confirmación
humana, recibo y relectura nativa. Usar fixtures separados para confirmar,
descartar y comprobar obsolescencia. Si falta una herramienta en el perfil
de la selección, conservar la fila con su estado y fuente.

## Evidencia de ejecución y herramientas

**AI-EDITORIAL-01 · Conversación y recuperación del Plan 125.** Entra por
`/tools/nodia-ai` como visitante y comprueba el enlace a Login y el fondo
inerte. Repite con una cuenta sintética `super_admin` y transporte HTTP
controlado. Prueba carga inicial, historial vacío, vínculo inválido,
acceso de solo lectura, lectura fallida y reintento. Carga mensajes
anteriores con teclado y conserva el fragmento visible. Abre el selector
y Preferencias con un borrador, vuelve al chat y comprueba foco, texto y
selección. Inspecciona una consulta, un informe, un artefacto, una propuesta
y un recibo. Reabre un resultado incierto y consulta el mismo turno.
Registra estado, acceso y despachos. El esperado es cero despachos.
Ejecuta en móvil y escritorio, en claro y oscuro, con ES y EN.
[Evidencia](../evidence/nodia-client-editorial-nodia-ai-20261225.md).

**AI-16 · Consultas entre productos con `super_admin`.** Pedir los datos
desde el chat por nombre o período, repetir las variantes con cada
selección Agentic o API key aplicable y contrastar el recibo con el módulo de origen.
[Casos, matriz y criterios de aceptación](nodiaAI-lecturas.md).

Para AI-02 a AI-07 y AI-14 a AI-18, relaciona el turno con el transporte de la selección.
Con Agentic, acredita MCP o el puente autorizado según el contrato, con
la elegibilidad vigente y las llamadas completadas. API key acredita function
calling con el mismo ToolGateway, `supports_tools` aplicable y
`supports_mcp:false`. Para AI-02, registra
también si la búsqueda con término específico usó el alcance global
de `super_admin` cuando ese dato esté en la traza. Al probar una primera
selección, guarda lo que observó el producto y el nivel de evidencia
disponible para esa ejecución.

Registra por separado configuración, disponibilidad de la capacidad, inferencia
real o controlada y resultado de cada caso. Indica el entorno y release de cada
observación. Reserva compactación forzada, cambios de permisos, expiración,
confirmaciones comerciales y fallos inducidos para el laboratorio. En producción,
aplica el alcance autorizado de la suite y conserva su evidencia por separado.

Para archivos y fallos de transporte, registra la etapa, la modalidad
exacta y el estado verificable. Aplica los resultados de cobertura y
evidencia de la [matriz de IA](README.md#matriz-de-ia) por selección.

## Fuentes

- [Catálogo de herramientas y lectura de Productos](../mvp/40-nodia-ai-tool-catalog-v1.md) · [Contratos](../mvp/41-nodia-ai-v1-contracts.md) · [Política del runtime](../mvp/50-nodia-ai-ai04-runtime-policy.md).
- [Paridad API key](../mvp/92-nodia-ai-api-chat-parity.md) · [Catastro de usos de IA](../mvp/114-ai-model-usage-inventory.md) · [Verificación obligatoria de proveedores](../mvp/91-ai-provider-onboarding-verification.md).
- [Alcance de datos y módulos](../mvp/89-module-access-and-user-data-scope.md) · [Ventas y reportes en solo lectura](../mvp/94-business-point-of-sale-and-product-refactor.md#26-nodiaai-ventas-y-reportes-de-solo-lectura--r17-2026-10-30).
- [Propuestas](../features/nodia-ai/proposal-review-presentation.md) · [Historial y archivo](../mvp/81-nodia-ai-ai35-conversation-organization.md) · [Adjuntos](../mvp/78-nodia-ai-ai32-attachments-voice.md) · [Generación de imágenes](../nodia-ai/knowledge/nodia-ai/features/image-generation.md).
- [Contexto largo](../mvp/80-nodia-ai-ai34-long-context-compaction.md) · [Artefactos y flujos publicados](../mvp/82-nodia-ai-ai36-integral-coverage.md) · [Confirmación desde OCR conversacional](../nodia-ai/knowledge/nodia-ai/features/invoice-ocr-product-comparison.md#vista-previa-confirmación-y-recuperación) · [OCR nativo, NEG-13](Negocios.md#casos).

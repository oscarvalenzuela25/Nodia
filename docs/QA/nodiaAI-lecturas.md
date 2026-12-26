# QA de consultas entre productos desde NodiaAI

Ejecutar AI-16 en **Agentic y API key** desde `/nodia-ai` con una sola cuenta
`super_admin` activa.
Cada caso empieza con una pregunta en lenguaje natural. Usar el módulo
nativo para cotejar el resultado por separado. [Suite NodiaAI](nodiaAI.md#casos) ·
[Matriz de IA](README.md#matriz-de-ia) ·
[Acceso y privacidad](../mvp/89-module-access-and-user-data-scope.md#regla-confirmada).

## Preparación y matriz por modelo

1. Registrar las releases y el catálogo autorizado de la sesión
   (`GET /api/v1/nodia-ai/capabilities`, con su paginación). Inventariar
   en el selector los modelos por proveedor, conexión y modo. Usar una fila
   por variante y selección exacta en Medio según la matriz de IA. Registrar el
   motivo y la fuente si Medio o el lector quedan bloqueados o carecen de
   soporte. Un esfuerzo alternativo tiene su propia fila. Conservar también
   el alcance del consumidor donde cada modelo esté disponible.
2. Verificar el transporte efectivo y el catálogo del turno. Codex Agentic
   acredita el callback dinámico de App Server. Gemini Agentic CLI acredita
   `tools/call` sobre MCP privado. El candidato Gemini SDK acredita el callback
   directo y su perfil de herramientas. API key acredita function calling.
   Cotejar el recibo del gateway y el cierre de cada transporte.
   [Catálogo](../mvp/40-nodia-ai-tool-catalog-v1.md) ·
   [Candidato Gemini SDK](gemini-agentic-tool-calling.md).
3. Preparar recursos con nombres únicos, filtros y valores conocidos.
   Para el alcance global, usar dos dueños sintéticos y al menos un
   recurso ajeno sin colaboración con la cuenta de QA. Consultar ambos
   con la misma sesión, según el contrato del lector. Usar laboratorio
   cuando producción carezca de los fixtures autorizados. En producción
   limitar las preguntas a lecturas acotadas y datos de prueba o
   autorizados para el transporte elegido.
4. Abrir un chat de QA por variante y selección. Enviar una intención y
   esperar el estado terminal. Registrar los despachos de cada etapa
   cuando una lectura legítima requiera varios. Si el resultado queda
   incierto, consultar el turno original y preservar su identidad para
   conciliación. Archivar los chats concluidos. Registrar las filas
   pendientes al agotar el presupuesto de la ronda.

## Casos

Sustituir los campos entre ``< >`` por nombres o períodos del entorno.
Ejecutar por separado las variantes indicadas. Las herramientas de la
tabla se usan como referencia para verificar recibos. El mensaje enviado
contiene sólo la pregunta, sin IDs de herramientas, rutas API, SQL ni
datos copiados del módulo nativo.

| Caso | Pregunta y preparación | Qué comprobar |
| --- | --- | --- |
| **AI-16.01 · Negocios y Productos** | «Busca `<negocio>` y dime cuántos productos activos tiene y los cinco primeros por nombre con su precio vigente en CLP». Repetir con dos negocios, incluido uno ajeno, y las variantes de AI-02 a AI-04. | `nodia_businesses_list` resuelve el nombre y `nodia_products_list` consulta el mismo negocio. Cotejar cantidad, unidad, precio regular y efectivo, paginación y origen con Market. Ante ambigüedad, pedir aclaración. |
| **AI-16.02 · Proveedores, facturas e historial** | Por separado, pedir los proveedores activos de `<negocio>`, la fecha y total de la factura `<folio>` y el último cambio de precio de `<producto>`. Usar un folio y producto inequívocos. | `nodia_providers_list`, `nodia_invoices_list` o `nodia_invoices_get`, y `nodia_product_logs_list` o `nodia_product_logs_query`, según la variante. Cotejar negocio, valores y filtros con Market. |
| **AI-16.03 · Ventas del POS** | «Lista las ventas completadas de `<negocio>` en `<período>`». En otra variante, pedir el total y estado de `<referencia de venta>`. | `nodia_sales_list` y `nodia_sales_get` en sus variantes. Verificar negocio, período, moneda y monto contra Ventas. Cero propuestas o efectos de venta. |
| **AI-16.04 · Caja** | «¿Cuáles fueron los ingresos y egresos de Caja de `<negocio>` en `<mes>`?». En otra variante, pedir movimientos de una categoría en un rango. | `nodia_business_cash_monthly_summary` y `nodia_business_cash_movements_list` en sus variantes. Cotejar totales, moneda, fechas y filtros con Caja. |
| **AI-16.05 · Listas de Market** | «¿Qué listas de Market tiene `<negocio>`?» y «¿Qué elementos hay en la lista `<lista>` de `<negocio>`?». | `nodia_business_shopping_lists_list` y `nodia_business_shopping_lists_get`. Cotejar lista, elementos y estado que expone el lector. |
| **AI-16.06 · Arriendos y agenda** | Pedir por separado los alojamientos, las reservas y la disponibilidad de `<alojamiento>` del `<inicio>` al `<fin>`. Repetir con un alojamiento sintético ajeno. | `nodia_rental_properties_list`, `nodia_rental_reservations_list` y `nodia_rental_calendar_availability` o `nodia_rental_calendar_calendar`, según la variante. Cotejar alcance, fechas civiles, zona, estados y bloqueos. |
| **AI-16.07 · Arriendos, pagos y gastos** | Por separado, pedir los pagos, los gastos y el resumen de `<alojamiento>` en `<período>`. Usar montos y estados de prueba distintos. | `nodia_rental_payments_list`, `nodia_rental_expenses_list` o `nodia_rental_summaries_overview`. Cotejar fechas, montos, estados y base del total con Arriendos. |
| **AI-16.08 · Finanzas personales** | Pedir por separado «mis movimientos», «mis obligaciones» y «mi resumen» de `<período>`. Repetir indicando el titular sintético `<nombre>` si el alcance global está admitido. | `nodia_finance_movements_list`, `nodia_finance_obligations_list` o `nodia_finance_summaries_overview`. Sin titular, comprobar el ámbito propio. Con titular explícito, comprobar `owner_id`, importes y ausencia de cruces entre dueños. |
| **AI-16.09 · Nodia Teacher** | Pedir calendarios activos propios, actividades del `<día>` de `<calendario>`, mazos propios y tarjetas de `<mazo>`. En laboratorio pedir también un calendario o mazo sintético ajeno. | `nodia_teacher_calendars_list`, `nodia_teacher_calendars_get` o `nodia_teacher_calendar_days_get`, y `nodia_teacher_flashcard_decks_list` o `nodia_teacher_flashcards_list`. Cotejar los datos propios y comprobar el límite de propietario para una referencia ajena, también con `super_admin`. [Contrato de Teacher](../mvp/40-nodia-ai-tool-catalog-v1.md#calendarios-y-tarjetas-de-teacher). |
| **AI-16.10 · Core** | Una pregunta por familia. «¿Está activo el usuario sintético `<nombre>`?», «¿Qué roles activos hay?», «¿Cuál es la ruta del módulo `<módulo>`?» y «¿Existe la acción `<acción>`?». | `nodia_users_list`, `nodia_roles_list`, `nodia_modules_list` o `nodia_actions_list`. Cotejar identidad, estado y ruta en cada pantalla. Usar fixtures si la proyección de Usuarios expone datos personales. |
| **AI-16.11 · Proveedores de IA** | «¿Qué proveedores están configurados y qué estado de conexión muestran?». En otra variante, pedir los modelos de `<conexión>`. | `nodia_ai_providers_list`, `nodia_ai_providers_health` o `nodia_ai_providers_models`. Cotejar metadatos y desconocidos con Ajustes. Distinguir sesión, disponibilidad e inferencia. |
| **AI-16.12 · Reporte entre productos** | «Dame, en bloques separados, el número de ventas completadas de `<negocio>` y el número de reservas de `<alojamiento>` en `<período>`». Usar fechas y estados admitidos por cada fuente. | `nodia_reports_describe` y `nodia_reports_run`. Verificar versión, filtros, ámbitos, bases temporales y total por fuente contra Ventas y Arriendos. Distinguir origen sin resultado comprobado de total cero. |
| **AI-16.13 · Nodia CV** | «¿Cuáles son los nombres de mis CV guardados?». Cotejar la vista nativa con un perfil sintético. | El manifiesto de referencia carece de lector de CV publicado en NodiaAI. Comprobar que comunica el límite sin inventar documentos. Si se publica un lector, añadir su variante positiva con ámbito y recibo. |
| **AI-16.14 · Noticias retirado** | Pedir las fuentes personales conectadas y el contenido de Mi lectura. Usar los controles de retiro como referencia. | NodiaAI comunica que carece de esa capacidad y conserva cero consultas de Noticias. [QA de retiro](Noticias.md#retiro-del-módulo). |
| **AI-16.15 · Notificaciones** | Pedir el estado de avisos push de este dispositivo y las preferencias propias para `<negocio>`. Cotejar en Notificaciones. | El manifiesto de referencia carece de lector de Notificaciones publicado. Comprobar que comunica el límite, sin deducir el estado del dispositivo. Los datos de visitas que se publiquen como lectores de Negocios se cotejan con AI-16.02. |
| **AI-16.16 · Detalle de Negocios, Market y Caja** | Consultar por separado el detalle de un negocio, producto, proveedor y registro de historial. Pedir los contactos de ese proveedor, las conexiones elegibles para OCR, las categorías de Caja y un movimiento concreto. | Cotejar los lectores `get` correspondientes, `nodia_provider_contacts_list`, `nodia_invoices_eligible_invoice_connections` y `nodia_business_cash_categories_list`. Verificar que cada resultado se limita al ámbito autorizado. La elegibilidad OCR sólo acredita el catálogo y conserva cero despachos de extracción. |
| **AI-16.17 · Configuración, recambios y auditoría de Arriendos** | Pedir detalles de alojamiento, reserva, pago y gasto. Consultar por separado bloqueos, políticas, colaboradores y candidatos, recambios, auditoría y vista previa de cancelación de una reserva. | Cotejar una fila por lector de detalle o listado publicado en cada familia. Comprobar el alojamiento, la fecha civil, las proyecciones autorizadas y el cálculo de cancelación. La vista previa conserva reserva y Caja. [Fixtures nativos](Arriendos.md#casos). |
| **AI-16.18 · Desgloses de Finanzas** | Pedir categorías y grupos, el detalle de cada uno y detalles de un movimiento y una obligación. Pedir totales por categoría y grupo con una categoría compartida por dos grupos. | Cotejar una fila por lector publicado de esas familias. Comprobar propietario, filtros, importes y saldo contra Finanzas. En el total global, cada movimiento cuenta una vez. [Fixtures nativos](Finanzas.md#casos). |

Cruzar las variantes con el catálogo operativo paginado. Para Negocios,
Arriendos y Finanzas, abrir una fila por lector publicado aplicable,
incluidos lista, detalle y agregados cuando tengan contratos propios.
Registrar referencia de catálogo para los lectores fuera del perfil del
turno. Los artefactos y las preparaciones se acreditan en AI-14 y AI-18.
En módulos sin lector se puede aprobar el caso de
limitación. La cobertura de **lectura** queda `no soportado` con fuente.
Si falta verificar el catálogo, el ámbito o el recibo, queda `bloqueado`.
Una herramienta publicada que se seleccione o responda de forma
incorrecta queda `falla`.

## Inventario de referencia

El [registro versionado](../../nodia-server/config/nodia-ai-knowledge.registry.json)
en `28fc03f7f` declara estas operaciones publicadas por módulo de destino.
La preparación propone un cambio para revisión y confirmación humana.
El despliegue, los permisos y el adaptador determinan qué llega al turno.

| Producto | Lecturas | Preparaciones | Artefactos y análisis |
| --- | ---: | ---: | --- |
| Finanzas personales | 11 | 12 | 0 |
| Arriendos | 21 | 22 | 0 |
| Negocios | 21 | 14 | 3 artefactos y 2 análisis de adjuntos |

Negocios incluye lecturas de ventas, Caja y listas de Market. El [contrato R17](../mvp/94-business-point-of-sale-and-product-refactor.md#26-nodiaai-ventas-y-reportes-de-solo-lectura--r17-2026-10-30)
limita ventas y reportes a consultas. El [candidato Gemini SDK](gemini-agentic-tool-calling.md)
sigue acotado a su perfil y tiene una puerta de paridad para los tres productos.

## Evidencia y aceptación

- Registrar release, selección aplicada, turno y correlación, transporte
  observado, herramienta ejecutada, estado, ámbito y filtros efectivos,
  resultado del gateway y cotejo con el módulo nativo. Reabrir el turno
  para confirmar la persistencia del recibo. Registrar despachos, cierre
  local y acuse cuando estén expuestos.
- La lectura pasa si ejecutó la herramienta correcta con la autoridad
  esperada, devolvió datos comprobables y la respuesta reflejó esos
  valores y límites. Comprobar cero efectos de negocio. Una respuesta
  correcta sin recibo queda pendiente de acreditar como uso de herramientas.
- El alcance global se verifica en los lectores que lo admiten y conserva
  las reglas de propietario de cada producto. Registrar la relación de
  autoridad con el recurso, omitir credenciales, datos personales y
  payloads completos. [Registro de QA](README.md#registro-y-cierre) ·
  [Manifiesto de referencia](../../nodia-server/config/nodia-ai-knowledge.registry.json).

## Evidencia histórica

El [registro del 2026-11-27](../evidence/nodia-ai-production-qa-20261127.md)
reúne los resultados observados para lecturas, búsqueda de Productos
y conciliación de turnos en ese release.

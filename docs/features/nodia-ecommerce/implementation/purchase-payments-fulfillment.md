# Compra, pagos y operación de pedidos

Especificación de implementación propuesta del 2026-12-05. Depende del [Plan118](../../../mvp/118-nodia-ecommerce-research-plan.md), la [secuencia de ejecución](README.md), el [ADR-128](../../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md) y la [calificación de integraciones](../integrations-and-chile.md). Los identificadores de cobertura corresponden a la [matriz Shopify](../shopify-capability-matrix.md). Aplican también los [contratos de plataforma e inventario](platform-catalog-inventory.md) y los [trabajos, políticas y datos compartidos](shared-runtime.md).

F1 abarca productos físicos con unidades enteras en tienda web, invitado, una ubicación operativa por tienda, tarifa por zona o retiro, un PSP alojado y un cumplimiento por pedido. Chile y CLP son la hipótesis de calificación. Los tickets conservan moneda y precisión explícitas y ejecutan sólo los métodos, políticas y flujos fiscales aprobados para el comercio. Los recursos nuevos pertenecen al módulo vertical `nodia-server/src/ecommerce`. El pedido, pago y devoluciones web tienen identidad propia. Inventario usa el contrato de Product del EC-F1-09. Guardar pasarela, condiciones comerciales y fiscales del piloto en EC-F0-05 y EC-F0-06 antes de habilitar compras reales.

El [cierre comercial EC-F0-07](f0-commerce-handoff.md) fija el alcance de laboratorio.
El [perfil EC-F0-06-lab-1](commerce-pilot-profile.md) aporta entradas y
resultados esperados para despacho, retiro, oferta, IVA, devoluciones,
avisos y conciliación. Confirmar antes de publicar precios si aplica el
precio por unidad de medida. Las pruebas de compra real requieren
acreditar las condiciones del vendedor y su emisor.

**Entrada de EC-F1-10 en laboratorio.** El [resultado de EC-F1-09](../../../evidence/ecommerce-f1-09-shared-inventory-20261212.md)
permite consultar `readAvailability` por lote de SKU dentro del ámbito
autorizado. Una lectura con saldo insuficiente o desconocido impide
ofrecer esa cantidad como disponible. La consulta no retiene unidades.
En F1-11, revalidar cotización y líneas e invocar `reserve` dentro de la
misma transacción READ COMMITTED de pedido e intento. Mantener pedidos
reales deshabilitados.

## Contratos comunes

| Tema | Requisito aplicable a los tickets de este documento |
| --- | --- |
| Superficies | Tienda pública `/api/v1/ecommerce/storefront`, administración `/api/v1/ecommerce/stores/:storeId` y señales de pago `/api/v1/ecommerce/payment-callbacks`. Las tablas de rutas usan paths relativos a esas bases. Registrar el prefijo de Server una sola vez. Usar DTOs Nest con validación en runtime, OpenAPI, controladores delgados y casos de uso. |
| Ámbito | Resolver `{businessId,storeId}` de host confiable o de autorización de sesión más tienda. Las queries, auditoría, FKs compuestas, UNIQUE, cursores y trabajos usan el ámbito resuelto. Un callback usa la integración y el intento persistidos como anclas. A y B con mismos slugs, referencias comerciales y recursos deben devolver sólo su ámbito. |
| Autoridad | Administración verifica producto canónico, pertenencia y acción efectiva en Server. Las decisiones manuales conservan actor, fecha y motivo. El worker termina efectos admitidos en el ámbito original, revalida conexión y revisiones pertinentes antes de llamar y distingue una credencial restringida de una autorización de operador. `acceptsNewOrders` se calcula con estado activo de tienda, `checkoutEnabled`, política y PSP calificados por entorno. F1.1 puede publicar catálogo con compra deshabilitada. La pausa comercial deja lectura de catálogo y operaciones de cierre. |
| Visitante | Cookie de sesión de carrito host-only, `HttpOnly`, `Secure` y `SameSite=Lax`. Guardar hash del secreto aleatorio y vigencia en Server. Aplicar Origin y el mecanismo CSRF acordado para escrituras del storefront. Callback externo independiente de cookie y CSRF de comprador, con validación propia. Respuestas privadas, retorno y launch con `Cache-Control: no-store` y `Referrer-Policy: no-referrer`. Los IDs de carrito, intento y pedido sirven como referencias públicas opacas. La autorización se verifica adicionalmente. |
| Dinero | JSON camelCase. Un importe aislado es `{currency,amountMinor}` con ISO 4217 y cadena decimal entera canónica. En un desglose las líneas heredan la moneda explícita del total. Para CLP la unidad menor es el peso. Guardar en PostgreSQL `bigint` o `numeric(18,0)` con límite coherente en DTO, DB y adaptador. Hacer suma, escala, descuento, impuestos y prorrateo con enteros o decimal exacto y versiones de regla. Cero se conserva y dato no observado es `null`. Los cobros/reembolsos tienen importe positivo, y las liquidaciones pueden llevar deltas con signo. |
| Fechas | Instantes UTC en DB y API, ISO 8601 con `Z`. Convertir fechas civiles de tienda a ventanas `[from,to)` usando `timeZone`. Guardar fecha civil, zona y tipo de día de la promesa de despacho si aplica. Verificar vencimiento con hora de DB después del lock relevante. Persistir vencimientos absolutos y versión de política al crear cada recurso. |
| Revisión | `version` es contador entero monotónico, serializado como cadena. Carrito usa `ETag` e `If-Match` fuerte, `412 VERSION_CONFLICT` para valores vencidos y `428` si falta. Comandos administrativos con cambios usan `expectedVersion` en JSON y `409 VERSION_CONFLICT`. El recibo idéntico se recupera después de comprobar ámbito/autoridad y antes de comparar una precondición ahora vencida. |
| Idempotencia | `Idempotency-Key` UUID v4 para alta o efecto recuperable. Guardar hash de comando canónico, identificación de actor o sesión, operación, agregado, clave y recibo dentro de la transacción de admisión. Igual comando y clave devuelve el recibo original, incluso si el efecto remoto sigue en curso y tiene consulta propia. Reutilización con otra intención devuelve `409 IDEMPOTENCY_KEY_REUSED`. La unicidad de intenciones financieras se conserva junto al pedido e historial para que purgar payloads temporales no habilite replays. |
| Transacción | En todas las escrituras indivisibles usar el mismo `EntityManager`. Mantener el orden de barreras de autoridad, agregado propio, filas de Product por `productId` ascendente, reservas y movimientos. Para varios agregados de comercio en una operación, fijar orden carrito → pedido → intento → devolución/reembolso antes de Product. Corroborar concurrencia con EC-F1-09. Liberar locks y transacciones antes de red o render. Usar `Relation<T>` en relaciones bidireccionales. |
| Trabajo durable | Usar el [outbox y lease comunes](shared-runtime.md#persistencia-y-ejecución-de-trabajos-de-f1-01-y-f1-02). Persistir tareas en la misma transacción que su hecho causal y registrar la semántica del efecto remoto en el consumidor. Recuperar por identidad del efecto y observar antes de reintentar un envío incierto. |
| Errores y límites | Usar cuerpo de error con `code`, `message`, identificador de correlación y detalles permitidos por código. `400` para DTO inválido, `404` para recurso ajeno o inaccesible del comprador, `409` para transición o cotización incompatible, `429` para límite y `503` si una dependencia evita admitir la operación. Si ya se admitió un efecto incierto, devolver su recibo en curso. Configurar límites de cuerpo, filas, campos, concurrencia y plazos antes de entrar a DB/PSP. Dejarlos explícitos en el perfil de calificación y comprobar el borde en pruebas. |

Registrar métricas por tipo de trabajo, integración, entorno y resultado, con dimensiones acotadas. Logs internos de correlación pueden incluir IDs opacos de orden/intento/efecto. Disociar por completo tokens de sesión y callback, URLs de pago, datos de tarjeta, dirección, correo y contenido de reportes de los logs HTTP, auditoría genérica y analítica. El acceso a valores sensibles se registra en el recurso que los protege.

Las altas son migraciones aditivas. Backfill sólo para datos de Ecommerce previamente creados en el mismo alcance con fuente comprobable. Conservar históricos de ventas POS, facturas, reportes y stock según su contrato. Toda reconstrucción declara origen, versión, rango, conteos y modo de sólo lectura en lo que respecta a efectos externos.

### Persistencia mínima

Usar IDs UUID en agregados nuevos y tipos explícitos en estados y monedas. Mantener las columnas de ámbito y FKs hacia padres con ese mismo ámbito incluso si la PK es un UUID. Las tablas propuestas fijan la cardinalidad que las migraciones deben respaldar.

| Corte | Registros mínimos y garantías |
| --- | --- |
| EC-F1-10 y 11 | `ecommerce_guest_sessions`, `ecommerce_carts`, `ecommerce_cart_lines` y `ecommerce_checkout_quotes`. Sesión lógica, hash y expiración. Carrito actual por sesión con versión, último intento y recibo en curso. Cotización con `cartId,cartVersion,policyRevisionIds,expiresAt,snapshot,fingerprint`, estado de uso y UNIQUE sobre el vínculo consumido. |
| EC-F1-11 y 12 | `ecommerce_orders`, `ecommerce_order_lines`, `ecommerce_payment_attempts`, `ecommerce_payment_signals`, `ecommerce_payment_effects`, `ecommerce_order_access_grants`. Número por tienda, revisión de orden y ejes de estado, FK del intento a la orden, snapshots y referencias remotas. Incluir `UNIQUE(business_id,store_id,id,order_id)` en el intento como destino de la FK de la reserva. La consulta inversa usa propósito e intento. UNIQUE por intento/acción, referencia remota de conexión y entorno, más índice parcial de intento activo por carrito. Conservar `nextObservationAt` e índice de vencimientos. Los tokens trazables se guardan con digest o cifrado según se necesite presentarlos al PSP. |
| EC-F1-14 y 15 | `ecommerce_fulfillments`, `ecommerce_order_events`, `ecommerce_returns`, `ecommerce_return_lines`, recepciones, `ecommerce_refund_quotes` y `ecommerce_refunds`. Cumplimiento único por pedido. Devoluciones y recepción parcial por línea con cantidades exactas y referencia a decisión de inventario. Asociar el reintegro y el reembolso a sus propias fuentes. Restringir unicidad de efecto contable por operación, y de reembolso por cuenta, entorno y referencia del PSP. |
| EC-F1-16 y 17 | Importaciones, filas, casos, `ecommerce_settlement_entries`, `ecommerce_notifications` y `ecommerce_fiscal_documents`. Registrar hash, cuenta, entorno y referencia de fuente, tipo, moneda y estado. Guardar UNIQUE sobre hecho importado, aviso causal y documento tributario. Tablas de trabajo durable y recibos por intención comunes a los cortes. |

Cada ticket enlaza el acceso a las acciones del catálogo de Server del EC-F1-02. Usar permisos diferenciados para lectura de PII, gestión de pedido, cancelación, devolución, reintegro, reembolso, observación de pagos, importación, resolución, exportación financiera, reenvío y registro fiscal. El perfil de pruebas define límites y expiraciones explícitos. La calificación del comercio llena las vigencias fiscales y comerciales y la del PSP llena los tiempos de sesión y observación que correspondan a cada medio.

## EC-F1-10 · Carrito y cotización reproducible

**Cobertura** CHK-01, CHK-02, SHP-01, TAX-01. **Precondiciones** de tienda, catálogo, publicación y lectura de inventario en EC-F1-02, 03, 05 y 09, con un SKU rastreado por `variantId`, fuentes vigentes de precios, IVA, política contractual y zonas habilitadas. F1 usa ofertas de catálogo válidas y guarda su revisión. Cupones y combinaciones siguen MKT-02.

La [configuración de entrega, fiscalización y conectores](shared-runtime.md#configurar-entrega-fiscalización-y-conectores-para-f1-10-a-f1-17)
define cómo Server y el operador fijan esas revisiones antes de cotizar.

| Entrada pública | Comando y respuesta |
| --- | --- |
| `GET /cart` | Devuelve `{cart:null}` sin carrito vigente y asegura cookie de contexto de invitado mínima para la siguiente alta. Con carrito, devuelve `{cart:CartDto}` y `ETag`. Conserva líneas no vendibles para que el comprador ajuste o elimine. |
| `POST /cart` | Cuerpo vacío y `Idempotency-Key`, bajo el contexto de invitado establecido. Crea o recupera carrito del mismo invitado. Devuelve `201` inicial o `200` para el carrito vigente con `{cart:CartDto}` y `ETag`. Si se pierde respuesta, el mismo contexto y clave recuperan el recibo. |
| `PUT /cart/items/:variantId` | `{quantity}` con entero positivo de unidades comerciales y `If-Match`. Guardar cantidad absoluta por variante. Devuelve `{cart:CartDto}` recalculado y su `ETag`. Repetir una precondición ya consumida exige sincronizar antes de editar otro valor. |
| `DELETE /cart/items/:variantId` | `If-Match`. Elimina de forma acotada al carrito propio. Responde con `{cart:CartDto}` y `ETag`, también para estado vacío. |
| `POST /checkout/delivery-options` | `{cartVersion,destination?}`. `destination` contiene `countryCode,regionCode,communeCode`. Devuelve opciones vigentes de retiro o envío, con ID, costo, intervalo de promesa, unidad de día, y estados explícitos para zona no cubierta. Sin modificación de carrito. |
| `POST /checkout/quotes` | `{cartVersion,deliveryOptionId,delivery}`. `delivery` es `{kind:'shipping',address:{countryCode,regionCode,communeCode,street,houseNumber,addressExtra?}}` o `{kind:'pickup',pickupPointId}`. Devuelve `201 QuoteDto`. Es una cotización efímera privada, sin reserva ni efecto económico. |

`CartDto` contiene `cartId,version,status,expiresAt,activeAttemptId,lastAttemptId,lines` y subtotales estimados `currency,subtotalMinor,discountMinor`. `activeAttemptId` expone el UUID propio en curso o `null`. `lastAttemptId` permite recuperar un resultado que cerró antes de reabrir la tienda o cuando se perdió la respuesta de confirmación. Mantener un carrito bloqueado para observación y retener el resultado reciente del carrito convertido bajo sesión de invitado vigente. Cada línea contiene `variantId,quantity,title,optionValues`, presentación autorizada, importe unitario y disponibilidad `available|insufficient|unavailable`.

`QuoteDto` contiene `quoteId,cartVersion,expiresAt,lines,delivery,totals,policyRevisionIds`. Cada línea congela `variantId,quantity,unitBaseMinor,unitEffectiveMinor,discountMinor,netMinor,taxMinor,totalMinor`. `totals` contiene `currency,subtotalMinor,discountMinor,shippingMinor,netMinor,taxMinor,totalMinor`. `subtotalMinor` suma productos brutos a precio base. `discountMinor` suma descuentos brutos en productos. `shippingMinor` es precio bruto de entrega y se desglosan su base e impuesto en `delivery`. Mantener `subtotalMinor - discountMinor + shippingMinor = netMinor + taxMinor = totalMinor`. Guardar estado y revisión de la fuente, incluso para precio gratuito permitido de una línea. F1 requiere total positivo si el carril sólo procesa cobros positivos.

1. Crear carrito y líneas con unicidad por `scope,cartId,variantId`. Estados `open → checkout_locked → converted`, `checkout_locked → open` tras desenlace que confirma ausencia de cobro, y expiración de carrito abierto. El carrito guarda cantidades y referencias. Un precio mostrado en sesión anterior se recalcula al abrir.
2. En mutaciones verificar tienda y variante publicadas, cantidad y stock observado. Las lecturas del carrito mantienen las líneas retiradas con motivo. Usar `readAvailability` en lote y requerir stock de nuevo al cotizar y confirmar. Mapear `quantity` a `quantityMillis = quantity × 1000` para Inventario y respetar los límites acordados por SKU y carrito. La política deshabilitada responde `409 CHECKOUT_UNAVAILABLE` al pedir una cotización apta para compra.
3. Determinar zona desde códigos normalizados usando la ubicación F1 y la revisión de reglas. Guardar rango, unidad y días de entrega, método, coste y punto. Validar que domicilio y opción estén en el mismo país, región y comuna autorizados. Tarifa cero explícita y zona sin tarifa conocida tienen respuestas distintas. Los candidatos de retiro requieren punto habilitado.
4. Calcular líneas vigentes, descuento de oferta, flete, base e impuesto de acuerdo con las reglas de la tienda. Para F1 CLP, reutilizar `catalogPrice` sobre los campos comerciales de Product y adaptar su entero validado a unidades menores. Un precio indefinido queda como una variante que requiere corrección. Para precios con impuesto incluido y tasa en puntos base, una regla de prueba puede calcular `taxMinor = round(grossMinor × rateBps / (10000 + rateBps))` en el nivel acordado por Fiscal. Versionar base, clase, tasa, nivel y regla de redondeo. Definir el reparto determinista en enteros menores para devoluciones por unidad, con restos distribuidos por ordinal en cada línea. [Precio de catálogo vigente](../../../../nodia-server/src/product/product-catalog.ts).
5. Persistir la cotización inmutable con IDs y revisiones de oferta/ubicación/política/reglas fiscales, desglose y promesa, vigencia y hash canónico del resumen presentado. Restringir campos, expiración y almacenamiento de cotizaciones con dirección. Purgar las no aceptadas al finalizar su retención. Confirmadas referencian snapshots del pedido. Retener separado lo imprescindible para generar la evidencia legal.

**Recuperación.** La UI reconsulta el estado de carrito cuando pierde una respuesta. Crear altas con límites por host/sesión/origen. Ante una sesión vencida, ofrecer crear otro carrito con confirmación de cantidades válidas y cotización vigente. `CART_LOCKED` incluye el intento propio recuperable. El cron de cotizaciones ignora las aceptadas que aún participan en una orden pendiente. El backfill de carrito/cotización queda vacío porque son agregados nuevos.

**Verificación.** Pruebas atómicas de redondeo y restos, precio incluido/exento, flete cero y zona ausente, límites, opción inválida, cambio de tarifa/política y oferta vencida. Integración aislada de dos sesiones y dos tiendas, revisión concurrente, ocultación de SKU, TTL y carrito recuperado. Conservar resumen exacto de compra y prueba de cada método en evidencias con datos sintéticos.

### Implementación de EC-F1-10 en laboratorio · 2026-12-12

[Resultados por caso](../../../evidence/ecommerce-f1-10-cart-quotes-20261212.md) ·
[API de visitante](../../../../nodia-server/src/ecommerce/checkout/guest-cart.controller.ts) ·
[Administración](../../../../nodia-server/src/ecommerce/checkout/config.controller.ts) ·
[Reglas](../../../../nodia-server/src/ecommerce/checkout/quote-rules.ts).

El Server normal conserva `CartPilot.enabled=false`. La lectura inicial de
un host autorizado devuelve `cart:null` sin crear sesión y las escrituras
válidas responden `409 CHECKOUT_UNAVAILABLE`. Sólo el módulo de ensayo
sustituye el proveedor para cotizar. `acceptsNewOrders` sigue en falso en
ambos casos. No se añadió un puente de compra al renderer. La entrada de
comprador en navegador corresponde a EC-F1-13.

- El renderer de confianza identifica el host canónico. En ensayo, GET
  establece `__Host-nodia-cart` con Path=/, Secure, HttpOnly y SameSite=Lax
  y entrega `X-CSRF-Token` en cabecera. Toda escritura exige origen HTTPS
  exacto y esa cabecera. Un identificador de carrito no autentica al visitante.
  Los dos POST de alta y cotización exigen `Idempotency-Key` UUID v4. El
  primero responde 201 al crear y 200 al recuperar. Cotización repite el
  201 con el resumen original aún vigente. Una cotización vencida devuelve
  `QUOTE_EXPIRED` y exige intención nueva. Las opciones se consultan sin
  clave de intención. `If-Match` utiliza el contador entre comillas dobles.
  La siguiente alta en una sesión arranca por encima de la versión previa.
- Límites de ensayo elegidos para acotar trabajo y datos efímeros. Sesión
  de 24 h, carrito de 12 h como máximo y cotización de 5 min, sin extender
  la vigencia del padre. Hasta 50 líneas, 99 unidades por variante y 500 en
  total. Ventana fija de un minuto con 1200 solicitudes por host y 120
  operaciones admitidas por sesión. El origen autorizado coincide con el
  host. Revisar estos parámetros y las protecciones de ingreso antes del piloto.
- Se recalculan título, opciones, precio y disponibilidad desde la publicación
  vigente y Product. Una línea retirada conserva la referencia y cantidad.
  El precio ausente queda en null y suspende el total estimado. La oferta se
  comprueba por `is_offer_enabled` y revisión de Product. No existe fecha de
  vencimiento de oferta en el contrato nativo. El catálogo y el inventario
  se leen por lote con bloqueo compartido de SKU en orden numérico.
- La opción de entrega identifica una revisión, tarifa, destino o punto y
  promesa civil. Cotizar con otra zona, hora de corte o tarifa exige elegir
  de nuevo. La entrega guarda inicio y fin UTC, fechas locales, zona y días
  hábiles. El importe incluye impuestos con redondeo por línea y flete.
  `unitTaxMinor` asigna los pesos restantes por ordinal. Se rechaza un
  total sin cargo en el carril de prueba. Los adaptadores posteriores deben
  validar también el rango de importe que admita cada conexión.
- El resumen guarda los IDs de entrega, fiscalidad y términos, fuentes de
  precio, cantidad en milésimas, publicación, ubicación y huella canónica.
  Sólo se acepta el cambio de estado de abierta a aceptada con referencia
  única de pedido. La dirección se guarda aparte, cifrada con AES-256-GCM
  bajo clave derivada del secreto de sesión y vinculada a la huella.
  El servidor conserva el hash del secreto. Los recibos de cotización
  guardan la referencia y un digest autenticado del comando. El worker
  retira por lotes las abiertas vencidas y limpia sesiones sin trabajo
  pendiente. Preserva aceptadas, carritos bloqueados e intentos previos.

[ADR-135 propuesto sobre sesión y dirección](../../../architecture/decisions/ADR-135-ecommerce-guest-quote-custody.md).

**Entrada a F1-11.** Tras autenticar a la misma sesión y bloquear el
carrito, comprobar reloj, versión y revisiones vigentes. Recuperar y
validar la dirección contra la huella con el secreto de esa sesión.
Conservar los datos necesarios en la instantánea protegida del pedido
antes de perder el secreto. Incorporar relaciones compuestas de pedido
e intento, enlazar la aceptación y reservar en la misma transacción.
Las revisiones de términos del ensayo son sintéticas. Exigir la política
real y permisos correspondientes antes de admitir pedidos comerciales.

## EC-F1-11 · Confirmación invitada, pedido y reserva

**Cobertura** CHK-01, CHK-02, CHK-03, INV-01, CUS-01, CUS-02. Requiere EC-F1-09 y EC-F1-10, autoridad vigente de Product, cotizaciones inmutables, términos publicados y conexión PSP por tienda y entorno. EC-F0-05 fija tiempos de transacción y calificadores de medio. Usar el adaptador sintético con su propia etiqueta en pruebas deterministas.

| Entrada pública | Comando y respuesta |
| --- | --- |
| `POST /checkout/attempts` | `{quoteId,cartVersion,contact:{name,email,phone?},acceptedPolicyRevisionIds}` con `Idempotency-Key`. La cotización referencia la revisión de política de cobro, entrega y total. Devuelve `202` con `{attemptId,orderId,status,reservationExpiresAt}`. |
| `GET /checkout/attempts/:attemptId` | Sesión original o acceso de pedido con permiso de observación. Devuelve `{attemptId,orderId,status,reservationExpiresAt,continueUrl?,nextCheckAfterSeconds?}`. `continueUrl` es la ruta relativa propia de lanzamiento. Sólo existe con `status=payment_ready`, sesión original vigente y sin conflicto previo. |
| `POST /checkout/attempts/:attemptId/launch` | Formulario de navegación superior al mismo origen tras acción voluntaria. Exigir sesión original, Origin y CSRF. La propia identidad del intento y la sesión deduplican esta entrega no recuperable, sin clave adicional en el formulario. Revalidar las condiciones bajo lock. Entregar el formulario mínimo de Server para POST con `token_ws` al destino verificado. Responde sin caché y con CSP restrictiva. Sólo entrega la sesión PSP ya preparada. |
| `POST /order-access/redeem` | `{token}` opaco de un aviso de pedido, bajo mismo host. Canje de una vez, con hash y vencimiento. Devuelve `{orderId}` y cookie de sesión corta limitada al pedido. Verificar consumo, rate limit y respuesta indistinguible ante token ajeno. |

1. Derivar tienda y sesión. Verificar intención duplicada, `acceptsNewOrders`, carrito vigente, revisión, pertenencia y TTL de la cotización y versiones de políticas que requieren aceptación. Un recibo previamente admitido se puede recuperar durante una pausa bajo la misma autorización. Canonicalizar contacto y dirección con validadores por país. Reservar número operativo dentro del ámbito de forma concurrente y permitir huecos. Capturar aceptación de contrato como hecho separado del registro de marketing y aplicar [tratamiento y retención de EC-F1-22](shared-runtime.md#privacidad-retención-y-salida-de-f1-17-a-f1-22).
2. Bajo transacción, serializar el carrito y fijar la versión de configuración. Resolver oferta, SKU, precio, regla fiscal/entrega, términos y disponibilidad vigentes de cada línea con barreras comunes. Si algún dato que requiera nueva aceptación difiere, deshacer y responder `409 QUOTE_CHANGED` con nueva cotización cuando sea calculable. Una cotización vencida nunca aprueba el cargo. Si falta stock, devolver `409 INVENTORY_UNAVAILABLE` con variantes afectadas. Si la sesión ya tiene ese carrito bloqueado por un intento distinto, devolver `409 CART_LOCKED` con su referencia propia.
3. Construir IDs de pedido, intento, reserva inicial y línea. Insertar pedido `pending_payment` y snapshots de vendedor, contacto, catálogo, precio, impuestos, políticas, entrega, ubicación y moneda. Insertar intento local `queued` con `connectionId,credentialGeneration,mode,environment`, referencia externa estable por intento y presupuesto/fecha de apertura. Ejecutar `reserve(tx,scope,{orderId,checkoutAttemptId,reservationId,expiresAt,lines})` con `lines={variantId,productId,quantityMillis}[]`, `Product` y todas las cantidades exactas del snapshot. Inventario mantiene sus restricciones y toma los locks de todos los Product en orden.
4. Marcar carrito `checkout_locked`, guardar recibo de creación y tarea de crear sesión PSP, todo en el mismo commit. Un fallo de validación o reserva revierte pedido, intento y tarea. Proteger con constraints una sola cotización consumida y un intento activo por carrito. El resto de intentos quedan trazables. Un nuevo intento tras rechazo requiere una cotización nueva y confirmación explícita del comprador.
5. Mantener vigencias independientes para carrito, cotización, reserva, lanzamiento PSP, plazo de observación y acceso de invitado. Para el laboratorio usar cotización de cinco minutos y los tiempos locales del [ADR-134](../../../architecture/decisions/ADR-134-ecommerce-first-payment-lane.md#decisión-propuesta). F0 no acreditó expiración terminal del PSP. F1-10 a 12 deben fijar y probar las demás vigencias y el presupuesto de observación por ambiente antes de su uso. Configurar vencimiento de credencial guest y cómo volver a un intento en curso. Los vencimientos se registran en UTC junto con modo, valores efectivos y versión de política.
6. El acceso por invitado pertenece al ID estable de la sesión, con permisos y expiración del intento/pedido propios. Una rotación del secreto de carrito mantiene el ID lógico y revoca el secreto anterior. Ni el reemplazo del carrito convertido ni su expiración acortan un acceso al pedido vigente bajo sesión válida. Si se pierde o vence la sesión, el enlace del aviso puede otorgar un acceso corto al pedido de forma independiente, sin recuperar facultad de pagar.
7. Serializar la apertura por carrito, pedido e intento. Revalidar habilitación, ausencia de contradicciones en intentos anteriores, ventana, reserva y destino. Guardar `launchIssuedAt` antes de exponer el formulario. La clave de esta transición es el intento autenticado. Una repetición o una respuesta perdida conduce a observar ese intento sin volver a exponer el formulario. La apertura no crea una sesión de pago. Tras exponerla o perder su respuesta, retirar `continueUrl` y proyectar verificación o revisión según la evidencia. Un GET de la ruta de apertura no admite la transición. La pausa impide nuevas entregas y mantiene observación de sesiones previamente expuestas. Los estados inciertos y vencidos continúan en el verificador con la referencia original. `launch` sólo entrega la sesión ya preparada.

| Proyección pública del intento | Resultados persistidos que la justifican |
| --- | --- |
| `preparing_payment` | Tarea admitida, creación pendiente. |
| `payment_ready` | Sesión verificada, sin lanzamiento previo ni conflicto, reserva y ventana aptas para la primera apertura. |
| `verifying_payment` | Redirección abierta, estado remoto pendiente o resultado incierto dentro de la ventana de observación. Una reserva liberada puede seguir en observación. |
| `confirmed` | Cobro verificado, stock convertido y pedido confirmado. |
| `payment_failed` | Rechazo o cancelación verificados conforme a la pasarela y cierre local consistente. |
| `expired` | Expiración local con prueba de que no se envió la creación, o expiración remota confirmada. Liberar la reserva una sola vez. |
| `attention_required` | Excepción que exige seguimiento, por ejemplo cobro sin stock, evidencia en conflicto o resultado incierto que agotó la observación automática. |

En Webpay, un alta de resultado desconocido (`creation_unknown` en
el simulador) se registra como `uncertain` con fase de creación.
Mostrar `verifying_payment` mientras existe una vía de observación
automática y `attention_required` cuando falte o se agote. Sin token
recuperable, remitir a conciliación. Bloquear un segundo enlace mientras
el primero pueda cobrar. Una contradicción posterior al rechazo detiene
cualquier apertura sustituta pendiente y la preparación. Si la apertura
ya ocurrió, observar los dos intentos y conservar cada hecho financiero.

**Recuperación.** Una pérdida tras commit devuelve el mismo recibo por clave y permite observar por el ID original. Crear worker de expiración que busca IDs candidatos con índice por estado/vencimiento y reabre cada operación en orden de locks. `release(tx,scope,{reservationId,reason,effectId})` usa efecto determinista. Si vence mientras el resultado remoto es incierto se libera stock y se bloquea un nuevo intento de ese carrito hasta resolución suficiente. Registrar dominio canónico autorizado del pedido para retornos. Cambio de dominio requiere resolver desde la configuración vigente del mismo store y preservar acceso propio. El backfill de pedidos queda vacío en F1.

**Verificación.** Integración con el EntityManager real en PostgreSQL de rollback antes/después de reserva, último SKU web/web y web/POS, dos vistas de misma tienda, error al confirmar precio concurrente, expiración en competencia con cobro, sesión ajena y pérdida de respuesta entre commit y navegador. Comprobar pedido/recibo/outbox únicos y que un return URL con datos de otro comercio no establece acceso a éste. Evidencia con queries de estados y movimientos por SKU, ocultando PII.

### Implementación de EC-F1-11 en laboratorio · 2026-12-12

La [prueba HTTP y SQL](../../../evidence/ecommerce-f1-11-guest-attempts-20261212.md) recorre las cuatro rutas
con dos tiendas. La migración `1794440000000` incorpora pedido, líneas,
numeración por tienda, recibo de intención por sesión, intento, acceso de
observación y tareas. Se usa `ecommerce_order_access` para almacenar sólo
hashes del enlace y la cookie con caducidades independientes. El canje
requiere el host canónico vigente de la misma tienda. El dominio original
queda en el pedido. Tras cambiar de dominio, emitir un enlace nuevo por
el canal autorizado sin transferir cookies entre dominios.

La política sintética `lab-1` da 720 s de reserva, 30 s de apertura y
exige 690 s restantes. El presupuesto de ensayo fija 12 observaciones
en 24 h y una primera revisión a los 5 s. El plazo de consulta del
invitado es de 24 h con sesión vigente. El enlace dura 10 min y permite
un canje por 15 min de lectura. La aceptación conserva fecha, huella
y revisiones. El [ADR-136](../../../architecture/decisions/ADR-136-ecommerce-guest-order-and-payment-outbox.md)
explica el retiro del domicilio efímero y la custodia del pedido.

La preparación sintética sólo existe por inyección en el laboratorio.
El vencimiento sin envío confirmado reabre un carrito vigente. Si
hubo posible envío, libera al vencer la reserva y mantiene el bloqueo.
Desde [la regresión de EC-F1-12C](../../../evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md),
checkout decide el cierre tras bloquear los SKU. Comparte con Inventario
el efecto de expiración por reserva si ya venció y usa liberación para
una cancelación anticipada.
La proyección remite a revisión cuando falta token recuperable o se
agota la ventana. EC-F1-12 debe implementar la observación remota,
consumir el presupuesto y documentar los tiempos del entorno real.
El bootstrap sigue cerrado y el formulario usa un destino reservado.

## EC-F1-12 · PSP, señales y conciliación técnica

**Cobertura** PAY-01, PAY-02, CHK-03, INV-01. Requiere EC-F1-11, configuración de cuenta y contrato versionados, habilitación de pruebas por cuenta y dueño del diagnóstico. EC-F0-05 elige una modalidad y mantiene evidencia de las demás estudiadas. Esta entrega pone en funcionamiento sólo la modalidad elegida.

### EC-F1-12A · Fintoc en laboratorio local

**Prioridad del 2026-12-12.** El usuario pidió implementar Fintoc primero
tras un laboratorio local. Reservar la configuración del proveedor para
el final del desarrollo. Mantener sin credenciales, sin sandbox externo,
sin entrega de enlaces al comprador y sin compras en estable, demo o
vitrina privada. [Evidencia de EC-F1-12A](../../../evidence/ecommerce-f1-12a-fintoc-local-20261212.md).

El adaptador de sesiones de Server usa el contrato v2 de Fintoc con
`Fintoc-Version: 2026-02-01`, `flow=payment` y CLP entero. Por cada
intención de prueba exige negocio, tienda, conexión y generación exactos.
Calcula una referencia opaca y una clave distinta por efecto. El alta
toma la hora absoluta de la reserva menos 60 s, comprueba que restan
más de diez minutos para la sesión y respeta la ventana local de
apertura. Son parámetros de ensayo. La ventana limita la creación y
la entrega, sin bloquear la consulta posterior.

Se ensayan `POST /v2/checkout_sessions`, consulta por ID y expiración
explícita de una sesión comprobada como propia en estado `created`.
La respuesta de alta puede ser histórica. Leer el estado actual antes
de entregar una referencia y volver a verificarlo al abrir el checkout
en una etapa posterior. El fin de sesión con `requires_action` sigue
pendiente. La consulta del intento financiero aporta evidencia para
la conciliación y no produce efectos de inventario desde el adaptador.
[Contratos oficiales de Fintoc](../integrations-and-chile.md#fintoc-en-chile).

| Etapa | Alcance y estado |
| --- | --- |
| EC-F1-12A | Adaptador interno e integración HTTP simulada con pedidos de dos tiendas. Completado en local. |
| EC-F1-12B | [Tarjeta y transferencia simuladas](../../../evidence/ecommerce-f1-12b-fintoc-payments-local-20261212.md). Completado en local. |
| EC-F1-12C | [Webhooks y conciliación](../../../evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md). Completado en local. |
| EC-F1-12D | [Reembolsos, comisión y saldo](../../../evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md). Verificado en local. La operación de postventa y las liquidaciones se completan en F1-15 y F1-16. |
| EC-F1-12E | [Consumidor, observaciones y reserva](../../../evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md). Verificado en local con compras deshabilitadas. |

Al final configurar las cuentas, probar el sandbox oficial y validar
medios, costos, abono, devolución y condiciones del comercio. Registrar
esa evidencia aparte antes de cualquier activación autorizada.

### EC-F1-12B · Tarjeta y transferencia simuladas

Server comprueba el vínculo del pedido con la sesión antes de consultar
`GET /v2/payment_intents/{id}`. Toma el identificador del intento financiero
desde la sesión verificada. Si ya se conoce un intento, exigir el mismo
identificador y medio. Releer la sesión tras consultar el pago para detectar
cambios de intento, estado o medio durante la lectura. Ante divergencias
conservar la incertidumbre hasta una nueva consulta. Las lecturas son
evidencia puntual y carecen de autoridad para liquidar un pedido.

Separar el estado de la sesión del resultado financiero. El cierre del
navegador por sí solo deja la evidencia intacta. En transferencia,
`widget_closed` o `user_left` con fallo o expiración permiten identificar
abandono del intento. Si el proveedor informa `unresolved_final_status`,
mantener el resultado incierto incluso ante un fallo declarado.
[Pruebas locales en dos tiendas](../../../evidence/ecommerce-f1-12b-fintoc-payments-local-20261212.md).

EC-F1-12C cubre recepción de webhooks simulados, firma, deduplicación,
plazos, recuperación y conciliación. La aplicación del resultado al pedido
y la reserva corresponde a EC-F1-12E. Configurar las cuentas al final.

### EC-F1-12C · Webhooks y conciliación local

El laboratorio monta `POST /api/v1/ecommerce/payment-callbacks/fintoc/:connectionRef/webhooks`
únicamente en loopback. El receptor verifica los bytes originales y el
secreto de la generación del endpoint. Acepta eventos de prueba de
sesión y de intento financiero. La identidad surge de la referencia
registrada y del recurso ya vinculado por Server. Una notificación
temprana sin vínculo recibe 503 para permitir su reentrega.

La migración `1794450000000` añade observaciones, señales y un historial
por intento de laboratorio. La sesión queda cifrada y se busca por huella.
Cada evento se guarda una vez por conexión y entorno, con tipo y huella de
recurso. Se responde 204 tras el commit o ante una repetición idéntica
en esos campos. Reutilizar el ID con otro recurso o tipo abre revisión.
La firma y el cuerpo quedan fuera del historial.

El observador toma una tarea con exclusión en PostgreSQL, registra la
generación y consume presupuesto antes de consultar. La ventana y el
presupuesto parten de la política sintética de EC-F1-11. Los GET de B
ocurren fuera de la transacción. Una generación vencida impide aplicar
un resultado tardío. Se recuperan tareas sin aviso y consultas interrumpidas.
Una señal nueva durante la consulta exige otra lectura respetando
`Retry-After`. Una contradicción entre resultados terminales se conserva
para revisión. No se liquida el pedido ni se convierte su reserva en C.

[Evidencia](../../../evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md) ·
[Contrato de avisos](../integrations-and-chile.md#fintoc-en-chile).

### EC-F1-12D · Reembolsos simulados

El adaptador interno verifica el pago e identifica cada reembolso en CLP
por cuenta, intento, operación y parámetros. Bajo bloqueo del intento,
descuenta del importe reembolsable lo ya devuelto y lo pendiente, incluido
un resultado incierto. Tras guardar el compromiso, ejecuta la petición
fuera de la transacción. Sólo una consulta actual del reembolso permite
cerrarlo. La recuperación explícita sin ID conserva la clave y los
parámetros durante la ventana de laboratorio. La comisión y el saldo
se calculan con entradas sintéticas por medio de pago. Sin entradas se
conserva el valor desconocido. El flujo de postventa, la reposición física
y las liquidaciones siguen en EC-F1-15 y EC-F1-16.
[Ensayo y límites](../../../evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md#ec-f1-12d).

### EC-F1-12E · Aplicación del pago al pedido

El consumidor de la cola de checkout comprueba el proveedor del pedido
contra la conexión de ensayo. Persiste la intención, su clave y huella
antes de salir de la transacción. El laboratorio obtiene la sesión con
transporte local y la registra cifrada para la consulta de C. El comprador
no recibe un enlace. Una creación perdida sin referencia verificable abre
revisión sin reenvío automático.

Un consumidor transaccional toma la observación vigente con exclusión
en PostgreSQL. Conserva el pago verificado una vez por intento y por
transacción del proveedor. Confirma sólo al convertir la reserva,
descontar las líneas de stock y cerrar el carrito en el mismo commit.
Registra tareas internas de aviso y revisión fiscal sin emitir documentos
ni mensajes. El rechazo de un pago con sesión abierta conserva la reserva
hasta resolver la sesión. Un cierre negativo definitivo permite reabrir
el carrito vigente. Un fallo SQL conserva la observación para reintentar
la aplicación sin otra solicitud de pago.

Si la reserva venció se prueba una única reasignación con las líneas
congeladas. Una diferencia de inventario o falta de stock conserva el
pago y abre revisión. Un cobro tras cancelación registra revisión de
reembolso. El flujo de cancelación se ensayó con un estado inyectado en
la base descartable. La operación de cancelación corresponde a EC-F1-14.
[Resultados](../../../evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md#ec-f1-12e).

[EC-F1-13](../../../evidence/ecommerce-f1-13-storefront-purchase-local-20261212.md) verificó carrito, pago simulado y consulta privada.
[EC-F1-14](../../../evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md) verificó permisos, pedidos, entregas y cancelación.
[EC-F1-15](../../../evidence/ecommerce-f1-15-aftercare-local-20261212.md) verificó devoluciones, reintegros y reembolsos en laboratorio.
[EC-F1-16](../../../evidence/ecommerce-f1-16-settlements-local-20261212.md) verificó liquidaciones, diferencias y reportes con extractos sintéticos.
[EC-F1-17](../../../evidence/ecommerce-f1-17-communications-local-20261212.md) verificó la copia del contrato, los avisos y el registro fiscal con dos tiendas sintéticas.
Sigue [EC-F1-18](client-and-storefront.md#ec-f1-18--panel-de-pedidos-y-operación).
Mantener el corte estable en pausa y las compras deshabilitadas. Reservar
para el final las cuentas, la suscripción y la calificación externa.

### Alternativa calificada en EC-F0-05

La calificación EC-F0-05 propuso Webpay Plus estándar, Chile, CLP y
REST v1.2 como primer carril. Confirmar el retorno normal y recuperar
por el token original. Sólo el retorno normal con `token_ws` correlacionado habilita el
`commit` automático. Ante abandono, campos mezclados o falta de retorno,
observar si hay identidad comprobable. `INITIALIZED` por sí solo no
autoriza el `commit`. La creación repetida en sandbox devolvió tokens
distintos. Conservar la intención y consultar evidencia ante un alta
incierta. Pasar a F1-12 con la política y límites del
[ADR-134 propuesto](../../../architecture/decisions/ADR-134-ecommerce-first-payment-lane.md) y la
[evidencia de integración](../../../evidence/ecommerce-f0-05-payment-qualification-20261212.md).

| Entrada | Contrato |
| --- | --- |
| `GET/POST /:provider/:connectionRef/return` bajo callbacks | Métodos y campos admitidos por la versión y el ambiente exactos. Extraer referencia y registrar una señal duradera para el intento correlacionado. Validar y atender el paso de confirmación Server-to-Server que exige el carril. Redirigir `303` a una ruta conocida de observación de esa tienda. Resultado ambiguo devuelve recuperación genérica con soporte y correlación. |
| `POST /:provider/:connectionRef/webhooks` bajo callbacks | Disponible sólo en modalidades suscritas. Validar identidad y firma con la documentación exacta. Registrar señal mínima con dedupe de proveedor y entorno antes del ack. Responder el código documentado. En fallos transitorios conservar la vía de reentrega. |
| `POST /payment-attempts/:attemptId/reconcile` bajo administración | `{expectedVersion,reason}` con `Idempotency-Key`. Admite una observación remota autorizada que devuelve `202` y referencia. Las actualizaciones resultan del verificador, incluida evidencia incompleta. |

El puerto de Server recibe scope y versión de cuenta persistidos. `createHostedSession(command)` devuelve referencia validada y lanzamiento, rechazo definitivo o resultado incierto. `interpretReturn(request)` y `verifyWebhook(request)` identifican señales, vínculo y posibles pasos posteriores. `confirmReturn(attempt,signal)` existe si la modalidad lo requiere. `observePayment(attempt,observedRef?)` devuelve estado, código fuente conocido, importes y moneda cuando apliquen, identificación remota y evidencia de cobro, todos tipados. `refund(command)` y `observeRefund(command,evidence?)` forman parte del contrato de EC-F1-15. Cancelación remota y recuperación de alta por referencia sólo se ofrecen si se califican para el carril. Los adaptadores devuelven estados conocidos, errores de transporte o resultado desconocido. Un 2xx con payload incoherente abre revisión.

| Carril | Creación, observación y devolución que se deben calificar |
| --- | --- |
| Fintoc Checkout Sessions v2 | Validar la sesión y el pago asociado por separado. Conservar el intento ante resultado incierto. Registrar la referencia original y comprobar cada efecto. [Alcance actual](#ec-f1-12a--fintoc-en-laboratorio-local). |
| Webpay Plus REST | Crear con `buy_order`, `session_id`, monto, return URL y código de comercio persistidos. Validar URL/token y método de envío por versión. Clasificar retorno normal, anulación, vencimiento y formulario con resultado ambiguo. Confirmar `token_ws` de flujo normal mediante `commit` desde Server según el contrato, y consultar `status` cuando corresponda. Validar referencia, monto, moneda por soporte/credencial exacta cuando la respuesta carece de campo, código y estado aceptados. Llamar `refund` desde el código de comercio original y distinguir reversa y anulación. Calificar qué recuperación permite el producto si se perdió el retorno o el token de alta. Conservar desconocido si agotó vías verificables. [Flujo](https://github.com/TransbankDevelopers/transbank-developers-docs/blob/master/documentacion/webpay-plus/README.md) · [Referencia](https://github.com/TransbankDevelopers/transbank-developers-docs/blob/master/referencia/webpay/README.md). |
| Checkout Pro Preferencias | Crear preferencia con referencia externa y redirigir a la URL del checkout del ambiente calificado. El retorno es señal para consultar. Configurar webhook de pagos y verificar la firma según integración. Consultar el pago por ID y credencial del comercio, o buscar por referencia acotada según contrato, comprobando el recurso exacto. Crear devolución sobre la referencia del pago con el contrato de idempotencia del endpoint. Para alta usar replay remoto sólo si la versión lo documenta y la prueba lo demuestra. [Creación y consulta](https://www.mercadopago.cl/developers/en/reference/online-payments/checkout-pro-preferences/overview) · [Notificaciones](https://www.mercadopago.cl/developers/en/docs/checkout-pro-preferences/payment-notifications?scope=prod) · [Reembolsos](https://www.mercadopago.cl/developers/en/reference/online-payments/checkout-pro-preferences/create-refund/post). |
| Checkout Pro Orders | Crear recurso `online` de procesamiento `manual` de Checkout Pro y devolver su `checkout_url` verificada. Usar la misma clave remota documentada por operación y UUID interno. Validar la firma del tópico de órdenes y consultar por el recurso `Order`, sus transacciones, importes, cuenta y ambiente. El `Order` de Mercado Pago se registra como referencia remota, y el agregado Nodia conserva su propia identidad. Calificar credenciales de prueba y entorno aplicado, incluido el caso en que las páginas oficiales difieran. Seguir API Orders en cancelación y devolución. [Creación](https://www.mercadopago.cl/developers/es/docs/checkout-pro-orders/create-order?scope=prod) · [Contrato HTTP](https://www.mercadopago.cl/developers/es/reference/online-payments/checkout-pro/create-order/post) · [Notificaciones](https://www.mercadopago.cl/developers/es/docs/checkout-pro-orders/notifications?scope=prod) · [Reembolsos](https://www.mercadopago.cl/developers/es/docs/checkout-pro-orders/refunds-cancellations?scope=prod). |

1. Registrar paso de salida durable antes del transporte con ID de operación, referencia, huella del payload, revisión de integración y deadline. Reclamar presupuesto de red por cuenta/entorno, con límites de conexión y lectura/escritura. Persistir token y URL de lanzamiento cifrados y con caducidad. Un cierre de transporte tras envío con respuesta perdida queda como `uncertain`. Obtener referencia existente mediante vía autorizada o poner en revisión. Una colisión de idempotencia en PSP activa conciliación con el mismo intento.
2. Aceptar señales sobre el intento de identidad exacta. Verificar firmas con comparación adecuada y secreto de la generación habilitada cuando la modalidad lo exige. Combinar referencia/token o ID de evento con `connectionId,environment,eventKind` para persistir una sola recepción lógica. Resultados verificados se deduplican además por transacción y efecto. Mantener request/response crudos fuera de logs y almacenar sólo campos necesarios del evento. Preservar carriles separados para retorno, webhook y lectura programada.
3. Procesar trabajos con tabla de próximas observaciones y ventanas por carril. Webpay normal prioriza su `commit` dentro del contrato. El worker usa consultas read-only con backoff y jitter, `Retry-After` validado y límite total. Cada escritura se reintenta sólo con la evidencia y garantía del contrato exacto. Una señal puede repetirse, aparecer fuera de orden o faltar. Aplicar la transición al agregado tras verificar el recurso remoto actual y correlacionar con ID, semántica del estado, monto, moneda, cuenta y entorno. Cobro validado significa cobro utilizable bajo el contrato del medio y la política aprobada.
4. En una transacción de observación, bloquear carrito, pedido e intento en ese orden. Con el cobro verificado y el pedido elegible, llamar `convert(tx,scope,{reservationId,orderId,effectId})`. Convierte la reserva a descuento único en Product. Si la reserva expiró, liberar la original si procede y probar una nueva reserva con `purpose:'late_payment'`, ID estable de reasignación y las líneas e importes congelados del pedido. No consumir otra cotización, recalcular la venta ni emitir otro cargo. Si falla la correspondencia de SKU, unidad o elegibilidad, conservar el cobro y abrir revisión sin despacho. Convertir la nueva reserva en la misma transacción si existe disponibilidad. Ante falta de stock conservar el cobro verificado, dejar `attention_required`, abrir incidente `PAID_WITHOUT_STOCK` y mantener fulfillment bloqueado. Un fallo esperado de inventario usa resultado de dominio que permita persistir la evidencia financiera de este caso. Si una escritura DB aborta la transacción, recuperar mediante observación y el mismo efecto.
5. Cuando corresponda, persistir cobro, pedido confirmado, movimiento de stock, carrito convertido y efectos de aviso/fiscal en un commit. Ante rechazo/cancelación/expiración verificados registrar evidencia y liberar una sola vez. Actualizar el carrito sólo cuando se sabe que no se cargó. Un pago verificado se conserva en el ledger aunque la orden haya entrado en cancelación. Si compite con cancelación admitida, la orden queda no despachable y entra al circuito de devolución.
6. Guardar cada operación del adaptador en torno a estados `queued → creating → ready → checking`, con salidas `paid|declined|cancelled|expired|uncertain`. Permitir `uncertain → checking` y posterior resolución por evidencia. Si una observación contradice el registro previo, conservar ambos hechos y abrir diferencia. Una reversa o devolución se registra por su efecto financiero propio. Una versión de credencial nueva debe comprobarse apta para observar el intento previo o deja una excepción atendible. Para el cierre, distinguir "no se despachó una escritura", "medio rechazó", "reserva local vencida" y "resultado remoto desconocido".

**Recuperación.** Operador con permiso puede reprogramar una lectura o adjuntar referencia de conciliación. Una diferencia de identidad o monto bloquea fulfillment y concilia con la cuenta exacta. Puesta en pausa mantiene callbacks, observación, reversa y reembolso. Un trabajo todavía sin haber expuesto pago puede cerrarse localmente si se acredita que el PSP no puede cobrar ese enlace. Retención de señales y guardas de dedupe cubre la ventana contractual de reentrega, devolución y conciliación. Restauración por tienda reabre sólo observaciones de efectos remotos pendientes antes de reactivar escrituras.

**Verificación.** Unidad de parsing/mapeo con fixtures por modalidad y versión. Integraciones con red simulada al perder respuesta antes/después de alta y después de `commit`, reinicio de worker, carrera entre vencimiento y confirmación, referencia ajena, evento repetido/antiguo, monto o moneda incorrectos, `429`, retorno ausente y pago tardío con/sin stock. En sandbox verificar el recorrido desde el host de tienda y copiar evidencias saneadas de consulta, estados y eventos. Para producir piloto cobrable, adjuntar configuración efectiva, cargo real autorizado, cierre/abono, reversa o devolución real acordada y responsable de conciliación. Distinguir capacidad verificada, contractual y pendiente.

## EC-F1-14 · Órdenes, despacho, retiro y cancelación

**Alcance adelantado en [EC-F1-13](../../../evidence/ecommerce-f1-13-storefront-purchase-local-20261212.md).**
La lectura de pedido en storefront ya comprueba tienda y acceso original
o canjeado, proyecta el resumen congelado y distingue dinero, pedido y
entrega. El historial mínimo registra creación y captura acreditada.
En esta fase el cumplimiento sólo representa pendiente o cancelado.
Quedan la operación administrativa, las transiciones de cumplimiento y
la ampliación de la proyección con esos eventos.

**Cobertura** ORD-01, ORD-02, SHP-01, SHP-02, CUS-01. Requiere EC-F1-11 y EC-F1-12, origen y opciones de tienda habilitados, aceptación de política y operadores con permisos de lectura y operación. El estado financiero sólo cambia mediante el verificador de pago y el circuito de reembolsos.

| Entrada | Comando y respuesta |
| --- | --- |
| `GET /orders` bajo administración | `{cursor?,limit?,from?,to?,orderState?,paymentState?,fulfillmentState?,orderNumber?,contactEmail?}`. Orden estable por `createdAt DESC,id DESC`. Búsqueda exacta de correo sólo con permiso de datos privados. Límite predeterminado 25, máximo 100. Devuelve `{items,nextCursor}` con resumen monetario y estados. |
| `GET /orders/:orderId` bajo administración | `OrderDetailDto` con `orderId,orderNumber,version,orderState,paymentState,fulfillmentState,returnState,lines,totals,delivery,timeline` y links a intentos, avisos y documentos según permisos. Los campos privados exigen autoridad de lectura correspondiente. |
| `GET /orders/:orderId` bajo storefront | `{orderId,orderNumber,orderState,paymentState,fulfillmentState,returnState,lines,totals,deliverySummary,events}` proyectado con sesión invitada autorizada o acceso a ese pedido canjeado. Sin datos de contacto completos por defecto, referencias financieras internas ni dirección completa en historial. |
| `POST /orders/:orderId/fulfillment/start` | `{expectedVersion}`. Pasa a preparación con pedido confirmado, cobro validado y stock convertido. |
| `POST /orders/:orderId/fulfillment/dispatch` | `{expectedVersion,carrier,trackingCode,trackingUrl?}`. Sólo despacho del origen elegido y con preparación iniciada. Guardar tracking acotado y URL HTTPS aprobada o plantilla oficial de transportista. |
| `POST /orders/:orderId/fulfillment/deliver` | `{expectedVersion,occurredAt,evidenceReference?}`. Registrar entrega real de despacho y su fuente. |
| `POST /orders/:orderId/fulfillment/ready-for-pickup` | `{expectedVersion}`. Sólo retiro con preparación y punto del pedido. Emite aviso de disponibilidad. |
| `POST /orders/:orderId/fulfillment/collect` | `{expectedVersion,occurredAt,verification}`. `verification` es `{kind:'pickup_code',code}` o `{kind:'manual',evidenceReference}`, según política del punto. Registrar método y constancia mínima bajo acceso restringido. |
| `POST /orders/:orderId/cancellation` | `{expectedVersion,reason}`. `200` si el cierre sin cobro quedó probado y aplicado. `202` si necesita observación o reembolso. `409 FULFILLMENT_ALREADY_HANDOFF` después de despacho/retiro efectivo. |

Las rutas de escritura administrativa reciben `Idempotency-Key`, comprueban la transición en el mismo lock, y devuelven nueva revisión y estado del agregado o el recibo del efecto pendiente. `occurredAt` es fecha observada validada contra creación, secuencia y reloj. `recordedAt` procede de Server. Para corregir una referencia o error humano, conservar historial y registrar el dato efectivo con autoridad y evidencia en un incidente. El producto F1 procesa un cumplimiento por pedido y el transportista se registra manualmente.

| Eje | Transiciones clave |
| --- | --- |
| Pedido | Desde `pending_payment` se confirma, cancela o pasa a `attention_required`. `confirmed → closed` al entregar o recoger. La cancelación pendiente pasa a `cancelled` tras resolver el flujo. `closed` conserva trazabilidad y admite devolución. |
| Pago | Desde `pending` pasa a `paid`, `declined`, `expired` o `uncertain`. `uncertain` se reconcilia por EC-F1-12. `paid → partially_refunded → refunded` y `paid → refunded` según cobros y reembolsos verificados. Devolver explícitamente desconocido para situaciones no resueltas. |
| Cumplimiento | `unfulfilled → preparing → dispatched → delivered` para despacho. `unfulfilled → preparing → ready_for_pickup → collected` para retiro. Registrar `cancelled` antes del traspaso cuando se acepta cancelación. Una excepción mantiene estado operativo anterior más motivo y bloqueo para el siguiente paso. |
| Devolución | `none`, `open`, `partially_received`, `received` o `closed`, independiente de fecha de pedido, desembolso y reposición. Véase EC-F1-15. |

1. Crear índices según filtros, scope y orden. Listar proyecciones con carga por conjuntos y revisar el plan con datos representativos. Consultar detalle bajo autorización de recurso y subcampos. Las lecturas públicas quedan restringidas a una orden de ese invitado. Una referencia visible por courier sólo contiene lo imprescindible.
2. Anexar cambios y pruebas de entrega a la línea de tiempo con actor/rol, marca de tiempo y revisión. Tener una fila de fulfillment por pedido con origen, método, opción y promesa del snapshot. Guardar `shipping|pickup` inmutable. Persistir evento de aviso en el mismo commit que la transición. Evitar representación duplicada si cambia sólo el estado del aviso.
3. Para cancelar, tomar carrito, pedido e intento en ese orden. En un intento sin envío posible probado, cerrar una sola vez, liberar reserva original y reabrir carrito cuando proceda. Cuando la pasarela pudiera haber recibido la solicitud o el comprador retenga un enlace activo, bloquear entrega, entrar en `cancellation_pending` y encolar observación. Una cancelación remota se usa sólo si existe en el carril confirmado y queda verificada.
4. Para pedido cobrado antes del traspaso, admitir cancelación y bloquear próximos pasos. El reembolso requiere autoridad y recibo de EC-F1-15. Si las unidades ya salieron de Product, una decisión de reintegro registra líneas internas de devolución por cancelación y llama la misma operación `restock`, después de confirmar ubicación y condición. Liberar una reserva y reintegrar un débito pertenecen a efectos mutuamente excluyentes sobre cada unidad. Cerrar cancelación con el reembolso acordado verificado y el destino del stock registrado. Después de despacho o retiro, abrir devolución en el flujo habilitado.

**Recuperación.** En concurrencia entre cancelación, despacho y confirmación de pago, una sola transición gana por versión y guardas. Incluir la autorización de reembolso por separado. Una pausa de ventas conserva lectura de pedidos y entrega de los ya comprometidos bajo la política. Se puede perder un aviso y recuperar su job por la transición exacta. El backfill de fulfillment sólo puede reconstruirse a partir de pedidos web y hechos comprobados, con etiqueta y fuente.

**Verificación.** Unidad de transiciones y permisos por estado. Integración entrega/retira dos pedidos pagados, impide entrega de cobro incierto, rechaza pickup en despacho y cancelación tras traspaso, recupera cancelación concurrente con dos comandos, verifica reintegro único y confirma que logs y vistas de otra tienda carecen de dato privado. QA desde administración y consulta invitada con evidencias de estados, evento de entrega, stock y aviso.

### EC-F1-14 · Resultado de laboratorio del 2026-12-12

[Verificación y límites](../../../evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md) · [QA](../../../QA/nodiaEcommerce.md#ec-f1-14--pedidos-y-entregas).
Migración `1794480000000`. Las rutas administrativas parten de
`/ecommerce/stores/:storeId/orders` con `businessId` en query de lectura
y cuerpo de comando. El ámbito se comprueba antes de consultar el recibo.
Los permisos delegables requieren la base `store:read`. `orders:read`
permite listar y ver el detalle. `orders:read_private` añade contacto,
dirección, evidencias restringidas y filtro por correo a esa lectura.
`payments:read` añade la referencia del intento. `orders:fulfill` y
`orders:cancel` autorizan por separado las respectivas escrituras.
Las dos primeras fechas de filtro definen el intervalo desde `from`
inclusive hasta `to` exclusivo. Un índice HMAC por tienda permite
buscar el correo exacto. Sin clave válida o con históricos no indexados,
la búsqueda falla con 503 y el detalle conserva la parte no privada.

La entrega habilitada en la prueba es manual, con una sola ubicación y
método congelados por pedido. El retiro exige constancia manual. Falta
un emisor de códigos para otros puntos. El enlace opcional de seguimiento
se restringe a la plantilla de prueba y al mismo código del despacho.
El cierre de la cancelación sin exposición libera la reserva. Una
solicitud expuesta queda en observación y bloquea el traspaso.
Un cobro anterior o tardío exige revisión de reembolso. F1-15 cubre en laboratorio
la autorización del reembolso y el destino de las unidades debitadas.
Los avisos se guardan con la transición para F1-17. F1-18 crea el panel.

## EC-F1-15 · Devoluciones, reembolsos y reintegro a stock

**Cobertura** ORD-02, PAY-02, INV-01, TAX-01. Requiere EC-F1-12 y EC-F1-14, condiciones operativas y legales configuradas y devoluciones totales o parciales calificadas por medio. El administrador debe tener las acciones separadas de postventa, reintegro y reembolso según su rol. Los flujos de autoservicio y cambio de artículos corresponden a ORD-04.

| Entrada administrativa | Comando y respuesta |
| --- | --- |
| `POST /orders/:orderId/returns` | `{expectedVersion,reasonKind,reason,requestedAt?,lines:[{orderLineId,quantity}]}`. `reasonKind` distingue retracto, garantía, condición comercial y cancelación. Devuelve `201` con `returnId`, líneas y revisión. |
| `POST /orders/:orderId/returns/:returnId/receive` | `{expectedVersion,occurredAt,lines:[{returnLineId,quantity,disposition}]}`. `disposition` admite `restock`, `write_off` o `inspection_pending`. Permite recepción acumulada bajo límite por línea. Reintegro exige constancia de inventario y autoridad. |
| `POST /orders/:orderId/returns/:returnId/resolve` | `{expectedVersion,decision,reason,lines:[{returnLineId,quantity,disposition}]}`. `decision` admite `resolve_inspection`, `reject_remaining` o `close`. Las transiciones comprueban cantidades en inspección, no recibidas o ya resueltas, respectivamente. |
| `POST /orders/:orderId/refunds/quotes` | `{expectedVersion,reason,returnId?,lines:[{orderLineId,quantity}],includeShipping}`. Devuelve `201` con `refundQuoteId,expiresAt,orderVersion,amount,breakdown`. La vista confirma el desglose exacto de Server. Sin reserva de fondos ni llamada al PSP. Para devolución sólo de entrega, lista vacía, `includeShipping=true` y motivo permitido. |
| `POST /orders/:orderId/refunds` | `{expectedVersion,refundQuoteId}`. Confirmar la cotización vigente con `Idempotency-Key`. Devuelve `202` con `refundId,amount,status`. Si cambió el saldo, revisión o elegibilidad, devolver conflicto y calcular otro resumen antes de admitir. |
| `POST /refunds/:refundId/reconcile` | `{expectedVersion,reason}`. Devuelve `202` y referencia de nueva observación bajo el mismo medio y efecto. |

1. Agregar cabecera y líneas de devolución con snapshots de titular, razón, pedido, política y unidades solicitadas, recibidas y resueltas. Para cada `orderLineId`, sumar compromisos de devolución vigentes y su ejecución para evitar exceso. La unidad ya resuelta mantiene efecto estable. Cada disposición de reintegro define una línea de recepción con identidad propia, incluso cuando se recibe parcialmente el mismo renglón de solicitud. Llamar `restock(tx,scope,{orderId,orderLineId,receiptDispositionId,productId,quantityMillis,effectId})` con el ID de esa decisión física y guardar su único efecto. El `returnLineId` de la solicitud puede tener varias decisiones. Al resolver una inspección releer línea, cantidad disponible para disponer y unidad comercial vigente.
2. Para reembolsar, usar snapshots de unidades y cálculo original. La previsualización congela revisión, actor, cálculo, moneda y vigencia. Al confirmar, recomputar consumo de cantidades, porciones de descuento, impuesto, flete autorizado y acumulado reembolsable bajo locks de pedido, intento y efectos financieros. La suma de confirmados más pendientes o inciertos consume capacidad. Rechazar importes y líneas fuera de la orden o de la unidad/total restante con `409 REFUND_LIMIT_EXCEEDED`. Si el cálculo vigente difiere del congelado, devolver `409 REFUND_QUOTE_CHANGED`. Registrar importe y moneda, desglose y razón para el circuito fiscal. Permitir devoluciones monetarias antes o después de recepción según la política y mantener estados independientes.
3. Persistir `refund` en `requested` y su único job remoto antes de responder. Incluir `providerPaymentId`, tipo de efecto previsto, cuenta y generación, referencia, hash y clave remota si el medio la ofrece. Transiciones `requested → submitting → pending|confirmed|failed|uncertain`. `uncertain` vuelve a evaluación por observación. Verificar monto aplicado, moneda, recurso y evidencia de confirmación antes de afectar totals. Si el proveedor reporta un monto distinto, conservar valor observado y crear excepción para revisión sin duplicar devolución.
4. Mientras un reembolso de Webpay siga incierto, bloquear otro envío sobre el mismo token incluso si queda saldo. Webpay transacciona con el token y código originales y guarda si respondió reversa o anulación. Frente a respuesta perdida, usar la evidencia permitida de estado, saldo o confirmación de operación del contrato. El saldo final identifica la devolución concreta cuando se ha demostrado una correspondencia inequívoca. Mercado Pago usa endpoint de refund de la modalidad seleccionada, identidad remota y garantía exacta de idempotencia. Cuando sólo exista flujo manual admisible, incorporar evidencia externa del comercio en un caso de conciliación, con cuenta, referencia, monto y observación comprobables. Registrar su origen y actualizar el libro de movimientos una vez.
5. Al confirmar el resultado terminal, persistir el delta, proyección financiera, evento de aviso y ajuste fiscal requerido. La reposición se activa con la decisión de inventario. Un fallo de notificación, emisión o índice tiene su propia recuperación. Si un SKU retirado ya no admite reintegro estable, conservar recepción y dejar caso para inventario autorizado, manteniendo la devolución financiera comprobada.

**Disponibilidad en el detalle de Market.** El detalle expone `refundAvailability`
sólo con `refunds:manage`. Devuelve cantidades positivas disponibles por
línea y si queda flete reembolsable. La proyección por devolución también
requiere `returns:manage` y aplica ambos límites, el del pedido y el de la
devolución vinculada. Usa los importes ya asignados a reembolsos no fallidos
en la revisión leída. La cotización y su confirmación vuelven a comprobar
el saldo en el servidor.

**Recuperación.** Para timeout con resultado incierto, mantener fondos en estado pendiente del cupo y asignar siguiente observación. Reabrir intento seguro sólo con rechazo definitivo o garantía remota de reaplicar la misma intención. Incluir índices `scope,orderId`, `scope,nextObservationAt`, dedupe por `connectionId,environment,providerRefundId` y efecto contable por `refundId`. Reproyectar estados desde ledger sin reemitir trabajos de cobro, reposición, correo o fiscal. Guardar historial de resolución y referencias saneadas.

**Verificación.** Pruebas de reparto de restos, reembolso sucesivo, descuento, flete, exención, máximo, rechazo, reversa vs devolución, lote parcial, reintegro único, refund aprobado sin reposición y recepción sin refund. PostgreSQL aísla dos operadores refund de la última cuota, devolución concurrente, pérdida de respuesta y restauración. Evidencia de monto solicitado y aplicado, contra PSP y registro fiscal, para devolución total y parcial si el medio contratado las ofrece. Si una modalidad no ofrece una capacidad requerida, registrar su bloqueo explícito antes de aprobar el piloto.

### EC-F1-15 · Resultado de laboratorio del 2026-12-12

[Pruebas de posventa](../../../evidence/ecommerce-f1-15-aftercare-local-20261212.md) con las migraciones
`1794490000000` y `1794500000000`. Todas las escrituras requieren
negocio, tienda, versión e `Idempotency-Key`. El detalle administrativo
incorpora `orderLineId`. Con `orders:read` muestra las devoluciones al
gestor de devoluciones y los reembolsos a quien puede solicitarlos o
conciliarlos. La vista invitada sólo amplía estados e historial.

- `returns:manage` permite abrir, recibir y resolver. `inventory:restock`
  se exige adicionalmente para reponer. En `reject_remaining` se indica
  `write_off` y se registra rechazo sin movimiento. Una unidad comprometida
  en un reembolso vinculado impide ese rechazo mientras conserve efecto.
  Para cerrar se envía `lines: []`. Un SKU suspendido al recibir queda en
  inspección y puede resolverse después de recuperar su elegibilidad.
- `refunds:manage` permite cotizar y confirmar. En el laboratorio, la
  cotización dura cinco minutos. Admite pago acreditado de pedido cerrado
  o en cancelación y captura tardía comprobada tras cancelar. Se permite
  reembolsar antes o después de la recepción. El flete se devuelve completo
  una vez. Para devolver sólo flete se usa `shipping_adjustment`.
- `refunds:reconcile` usa la versión del reembolso. Programa la observación
  del mismo efecto. Con identidad remota se consulta por GET. Sin ella,
  recuperar un envío registrado requiere orden explícita y la misma clave
  dentro de la ventana local de 23 horas. Una diferencia de importe suspende
  nuevas cotizaciones hasta verificar el resultado. Los totales de estos
  reembolsos salen del libro confirmado.
- Para cancelar con cobro se comprueban reembolso total y resolución física
  de todos los débitos, incluido el cierre de las devoluciones. La captura
  tardía sin débito no crea un reintegro. El aviso y el ajuste fiscal quedan
  registrados para F1-17, sin envío ni emisión.

Sólo Fintoc simulado. Faltan las condiciones operativas, legales y fiscales
por comercio, la calificación externa por modalidad y la activación de los
consumidores. Webpay, Mercado Pago y conciliación manual externa quedan sin
calificar para esta operación. El panel de posventa corresponde a F1-18.

El 17 de diciembre se verificó el reembolso total por transferencia
contra la cuenta autorizada en el sandbox oficial de Fintoc. El pedido
1 de Market Nodia quedó reembolsado y su devolución cerrada. La recepción
reintegró una unidad y el saldo volvió a 18. El resultado queda acotado
a esa conexión, modalidad e instalación.
[Recibo del piloto](verification-and-rollout.md#piloto-de-market-con-checkout-de-prueba).

## EC-F1-16 · Conciliación de liquidaciones, diferencias y reportes

**Cobertura** ANA-01, PAY-02, TAX-01, OPS-02. Requiere EC-F1-12 y EC-F1-15, referencias durables de cobro, devolución y cuenta. EC-F0-05 recoge un formato de reporte real o de prueba del producto contratado, calendario, moneda, corte y alcance del identificador por cuenta.

| Entrada administrativa | Comando y respuesta |
| --- | --- |
| `POST /settlement-imports` | Multipart acotado con `connectionId,formatVersion,file` y `Idempotency-Key`. Autorizar tienda y cuenta antes de admitir archivo. Devuelve `202` con `importId,version,status`. |
| `GET /settlement-imports/:importId` y `GET /settlement-imports` | Devuelve lote, alcance, versión detectada, conteos y moneda, desglose verificable y cursor para incidencias. Fuente privada de acceso restringido. |
| `GET /reconciliation/cases` | Filtros por alcance, `from,to,caseKind,status,orderNumber,cursor,limit`, con autorizaciones para datos financieros y privados. |
| `POST /reconciliation/cases/:caseId/resolve` | `{expectedVersion,decision,reason,evidenceReference?}` con `Idempotency-Key`. Revalida autoridad, referencia y condiciones de cierre. Registra `reobserve`, `verified_match` o `external_resolution` con evidencia del hecho. Las diferencias sin resolver permanecen abiertas. |
| `GET /reports/financial-summary` | `{from,to,axis,currency}`. `axis` admite `ordersCreated`, `paymentsOccurred` o `settlementsPosted`. Agregados y conteos, `asOf`, fechas inclusiva/exclusiva y zona de presentación. |
| `GET /reports/financial-export` | Mismos filtros autorizados con límite de periodo y filas por perfil. CSV acotado y seguro. Cuando exceda el límite, responder con código estable y acotar el rango. |

1. Ingestar filas por versión de formato y ámbito de conexión. Guardar huella, origen, ventanas, encabezados, cantidad, importes, ID de lote, uso de moneda y resultado por fila. Usar staging privado con límite en admisión, retención del reporte y huella canónica por fila importada. Cambios de esquema desconocidos suspenden la interpretación y conservan evidencia. Un duplicado de archivo o fila conserva un solo hecho. Registrar transferencias que no se pueden atribuir con identidad suficiente.
2. Registrar cobros, reembolsos, reversas, comisiones, retenciones y abonos como hechos de fuentes distintas y con signo/tipo explícitos. Un lote puede agrupar varios movimientos. La conciliación asigna por `connectionId,environment,currency,providerTransactionId` y tipo, y sólo usa clave alterna verificada por la modalidad. Un importe idéntico o fecha próxima carecen de autoridad para asignar un abono.
3. Comparar bruto, devoluciones, comisión, retenciones, ajustes y neto si la fuente los ofrece. Para signos normalizados, `net = captured - refunded - fees - withholdings + adjustments`. Si un componente necesario falta, comparación `unverified` con `null` en ese componente. Clasificar `matched|unmatched_provider|unmatched_local|amount_mismatch|currency_mismatch|duplicate|unverified`. Resolver reconciliación y diferencias de pago tardío mediante caso con evidencia verificable. Un abono importado no convierte por sí mismo un pedido a pagado. Si un proveedor sólo ofrece prueba alternativa para un hecho, su adaptación y verificación pasan por EC-F1-12 o EC-F1-15.
4. Mostrar importes y conteos separados de pedidos, cobros, devoluciones, pendientes, comisiones observadas y neto liquidado, con fecha y moneda de su fuente. Acotar el rango en índices por `scope,axis,occurredAt,id`, agrupar una vez por hecho y ventana, conservar precisión y explicar conciliación repartida entre períodos. Resumen y export parten de la misma lectura acotada coherente. Usar CSV seguro para celdas que abren hojas de cálculo y minimizar PII.
5. El operador puede revisar explícitamente una diferencia, reintentar únicamente observaciones y conservar referencias del proveedor o criterios que la resuelven. Un reporte de pago incluye saldos faltantes explícitos. Un reembolso o ajuste con evidencia fuera de Server ingresa como hecho con fuente y control de duplicado. Se excluye de los registros de venta web el histórico POS por contrato. Si se crea una proyección combinada en otro alcance, referenciar ambos orígenes sin duplicar efectos.

**Recuperación.** Importación `queued → parsing → applied|applied_with_issues|failed`. Procesar por lotes acotados, sin doble aplicación tras un fallo. Backfill reproduce proyecciones sólo desde hechos durables y manifiesto revisado de datos del comercio. La reconciliación de una copia restaurada verifica alcance, fecha de exportación y abonos ya procesados antes de reactivar jobs financieros. Borrar temporales según TTL, conservar importación, huella y trazabilidad durante la retención permitida.

**Verificación.** Unidad de lectura por versión, signo, ceros y nulos, moneda, duplicados y límite de exportación. PostgreSQL con un abono para varios cobros, devolución en período distinto, lote repetido, fila inválida, caída intermedia, dos tiendas con IDs remotos similares, periodo con cambio de zona civil y verificación de ventas POS sin afectación. Para piloto, adjuntar control de caja contra reporte del PSP, saldo y documento de devolución. Las cifras exportadas conservan desgloses y fuente.

### EC-F1-16 · Resultado de laboratorio del 2026-12-12

[Migración 1794510000000](../../../../nodia-server/src/migrations/1794510000000-CreateEcommerceSettlements.ts)
y [verificación en PostgreSQL](../../../evidence/ecommerce-f1-16-settlements-local-20261212.md). El único formato
admitido por el lector actual es `lab-v1`, diseñado para el ensayo.
Falta contrastarlo con el reporte autorizado de cada cuenta externa.
Se conservan las compras cerradas y la configuración externa para el final.

**Admisión y alcance.** Las siete rutas administrativas usan el prefijo
`/ecommerce/stores/:storeId`. Las consultas llevan `businessId`.
El POST multipart lo lleva en la consulta junto con `connectionId` para
comprobar autoridad antes de recibir bytes. El campo de cuenta del cuerpo
debe coincidir. Se revalida bajo bloqueo antes del alta. El POST de
resolución lleva negocio y versión de caso en el cuerpo. Ambos comandos
usan clave de idempotencia. Los permisos por tienda son `settlements:import`,
`finance:read`, `settlements:resolve` y `finance:export`. La exportación
queda auditada. Ninguna ruta entrega el archivo original o datos de contacto.

**Extracto.** UTF-8, fila de cabecera exacta, delimitador coma, una línea por
hecho y referencias sin texto libre. Contrato del [lector](../../../../nodia-server/src/ecommerce/settlements/statement.ts).

```csv
connectionId,environment,windowFrom,windowTo,batchId,entryKey,kind,providerId,currency,amount,fee,withholding,net,occurredAt,postedAt
```

- Entorno `lab`, una cuenta y una ventana de ocurrencia por archivo,
  `[windowFrom,windowTo)` de hasta 93 días. Fechas con offset explícito.
  `postedAt` puede pertenecer a otro período. Se aceptan fechas futuras
  para los escenarios de cambio de hora del simulador.
- Valores enteros en unidades menores. `capture`, `refund`, `reversal`
  y `payout` declaran importe positivo. `adjustment` lleva signo propio.
  Comisión y retención son deducciones. El neto por movimiento ya tiene
  signo. Vacío significa desconocido en los componentes opcionales.
- Clave de fila por cuenta. Para cobro y reembolso se exige el tipo y el
  ID remoto exactos para vincular el asiento local. Las reversas sin
  fuente local equivalente quedan pendientes. Un ajuste explícito
  queda como hecho del extracto sujeto a revisión. El abono global se
  compara con la suma de netos del lote sin sumarlo otra vez. Un movimiento
  posterior que altera esa suma obliga a revisar la comparación anterior.
- Dos cargas simultáneas por proceso, 1 MiB y 2.000 filas por archivo.
  El consumidor aplica el lote en una transacción. Si más de 2.000 hechos
  locales quedan sin fila en la ventana, exige acotarla. El archivo privado
  se cifra por cuenta y generación. La purga quita hasta cien fuentes
  vencidas por ejecución tras 24 horas. La huella, los resultados y el
  historial se conservan. Un trabajo interrumpido vuelve a ser elegible a
  los dos minutos. Un archivo fallido admite nueva intención. Los recibos
  anteriores conservan el resultado original.
- El detalle pagina por línea y permite `issuesOnly=true`. Las listas
  aceptan `connectionId`. Casos admite además `importId` y los filtros
  del contrato sobre su fecha de apertura. `reobserve` relee evidencia
  local sin ejecutar operaciones remotas y deja el caso abierto.
  Ambas decisiones finales requieren referencia de evidencia.
  `verified_match` comprueba de nuevo el hecho y su identidad.
  `external_resolution` registra el criterio humano sin cambiar importes,
  confirmar cobros ni borrar la diferencia original.

**Reportes.** Ambos usan la misma relación SQL y límites de fecha
inclusivo y exclusivo, en CLP. `ordersCreated` sigue la cohorte de pedidos
incluso para devoluciones posteriores. `paymentsOccurred` mide cada
movimiento en su fecha de registro y los pendientes actuales por fecha
de creación. En ambos ejes sólo se asocian filas verificadas.
`settlementsPosted` incluye el extracto por fecha de contabilización
con las diferencias aún abiertas y los abonos por separado. El resumen
acepta 93 días y devuelve importes como cadenas o nulos. El CSV admite
31 días y 5.000 hechos. El exceso devuelve `422 FINANCIAL_EXPORT_LIMIT`.
La venta presencial queda fuera de estos reportes.

El consumidor de ensayo se ejecuta explícitamente. Para un comercio real
quedan la calificación del formato y calendario, la revisión del manifiesto
de restauración, la retención autorizada y la comprobación contra banco,
proveedor y documento fiscal. La interfaz administrativa sigue en F1-18.

## EC-F1-17 · Avisos y documentos fiscales

**Cobertura** MKT-01, CUS-01, CUS-02, TAX-01, SHP-02, CHK-03. Requiere EC-F1-11, 12, 14 y 15 según el hecho. Configurar remitente y plantillas por tienda, proveedor de correo, condiciones de confirmación del contrato y circuito fiscal del comercio. EC-F0-06 acredita modelo de boleta/voucher, RUT emisor, documentos, responsables, entrega, plazos y conciliación.

| Entrada administrativa | Comando y respuesta |
| --- | --- |
| `GET /orders/:orderId/notifications` | Lista paginada de avisos con `notificationId,kind,status,occurredAt,sourceEventId,attempts,deliveredAt,version`. Destinatario enmascarado y razón clasificada según autoridad. |
| `POST /orders/:orderId/notifications/:notificationId/resend` | `{expectedVersion,reason}` con `Idempotency-Key`. Admite reintento o reenvío explícito bajo reglas de certeza de entrega. Devuelve `202` con referencia de trabajo y revisión. |
| `GET /orders/:orderId/fiscal-documents` | Documentos de cobro y ajustes, referencias externas, estado y vínculos autorizados al comprobante. |
| `POST /orders/:orderId/fiscal-documents` | `{expectedVersion,kind,issuerTaxId,issuedAt,totalMinor,evidenceReference,refundId?}` con `Idempotency-Key`. Para DTE requiere `folio`, y para comprobante equivalente la referencia externa del comprobante. Registra origen y calidad de constatación según evidencia. Devuelve `201` con ID y estado. |

1. Definir tipos de aviso `order_confirmed,payment_review,dispatched,ready_for_pickup,delivered,cancelled,refund_confirmed` habilitados por transición. Consumir el evento publicado por el caso de uso con clave lógica `scope,orderId,sourceEventId,notificationKind,recipientKey`. Guardar marca, idioma, plantilla y contacto válidos para esa intención. El aviso inicial incluye términos aceptados y copia legible y persistible del contrato según la regla de F0. El aviso de retiro incluye las instrucciones del punto y la ventana local de la copia aceptada del pedido cuando se puede verificar. Los pedidos históricos sin esa copia conservan el enlace de seguimiento. El flujo de estado usa canje de enlace limitado del EC-F1-11. El enlace lleva un token opaco mediante un canal que minimice registro y reenvío, por ejemplo fragmento consumido por el cliente y borrado de la URL antes de llamar al canje.
2. Persistir `queued → sending → submitted → delivered|bounced|failed|uncertain`. Una respuesta aceptada por proveedor acredita envío aceptado por el transporte, y la entrega se proyecta con su evento verificado cuando está disponible. La reentrega de job/evento no genera un correo independiente. Con resultado incierto, observar por referencia o usar sólo transporte con dedupe calificado. Un reenvío autorizado tiene su propio recibo y estado, registra actor/motivo y puede emitir otro token de acceso con caducidad auditada. Conservar condiciones de supresión, contacto y autoridad. Separar comunicaciones de servicio y marketing y aplicar retención mínima.
3. Para fiscal, definir triggers y responsables por modelo. Dejar un registro de resolución por cada obligación de venta y ajuste, con `pending|in_review|documented|failed`, tipo, moneda, neto, impuesto, total, evento de origen, configuración fiscal y fuente efectiva. Cuando el modelo exige validar un voucher en lugar de emitir boleta, conservar la prueba exacta que la acredita. Un recibo operativo y un documento fiscal tienen tipos separados. Antes de registrar un DTE, comprobar emisor, tipo, folio, alcance temporal, monto, vínculo con pedido/reembolso y fuente permitida. El folio identificado tiene unicidad por emisor, tipo y entorno, preservando el scope de tienda.
4. En F1, implementar primero el registro y conciliación del circuito fiscal existente si es el modelo calificado. Habilitar emisión automática sólo con un integrador o emisor aprobado. Si hay API, usar un puerto para solicitar, observar y recuperar una clave causal por obligación. Un timeout después de emisión deja `in_review` y se concilia por referencia antes de repetir. Evitar provocar boleta adicional cuando el modelo se satisface con voucher. Para cancelación/devolución, calcular y registrar nota u otro ajuste de acuerdo con el modelo validado. Preservar la asociación al documento base y al reembolso efectivo.
5. Guardar constancia de confirmación/entrega fiscal, plazos y datos mínimos por tratamiento. Una falla de aviso o fiscal no borra el pago, inventario ni orden. Publicar excepciones con responsable y siguiente acción. Separar exportación, supresión, tratamiento de incidencias y resguardo tributario según las políticas verificadas. [Integraciones y normativa consultada](../integrations-and-chile.md).

**Recuperación.** Verificar eventos de correo según el prestador. Si la identidad del remitente falla, conservar el efecto en revisión y validar de nuevo la misma tienda al corregir configuración. Usar retenciones distintas para tokens, cuerpos de mail, metadatos de entrega, pruebas fiscales y auditoría. Backfill importa sólo documentos y avisos efectivamente acreditados. En restauración comprobar qué efectos quedaron externos antes de activar consumidores. Limitar y auditar descargas de documentos y escrituras manuales.

**Verificación.** Unidad de plantillas según tienda, selección de modelo, dedupe e importes. Integración con caída, duplicado, entrega desconocida, rebote, reenvío, corrección fiscal, emisión confirmada con respuesta perdida y documentos de otra tienda. Validación de correo con remitente y buzones autorizados, copia de contrato, aviso de despacho/retiro y acceso expirado. Piloto con documento válido por venta y ajuste si aplica, entrega al comprador y evidencia de conciliación del comercio. Mantener evidencias saneadas y registrar finalidad y retención.

### EC-F1-17 · Resultado de laboratorio del 2026-12-12

[Prueba integrada](../../../evidence/ecommerce-f1-17-communications-local-20261212.md) con migraciones
[1794520000000](../../../../nodia-server/src/migrations/1794520000000-CreateEcommerceFiscalDocuments.ts)
y [1794530000000](../../../../nodia-server/src/migrations/1794530000000-CreateEcommerceNotifications.ts).
Las cuatro entradas usan el prefijo `/ecommerce/stores/:storeId`. Exigen
`businessId` en la consulta GET o el cuerpo POST. Los permisos son
`notifications:read`, `notifications:resend`, `fiscal:read` y `fiscal:register`.
Cada POST valida `Idempotency-Key`, autoridad vigente y revisión.
La lista de avisos usa `limit` y `cursor` por tienda y pedido.

**Contrato y eventos.** La cotización incorpora `sellerName`, `supportEmail`,
`termsLocale` y `termsText` en la huella. El pedido conserva la oferta y
aceptación. Las copias se componen con esos datos. Si falta el texto
histórico, la confirmación queda pendiente de revisión operativa.
La cola nace dentro de la transacción que publica el hecho. Consume
`order_notice` tras la asignación del inventario, la entrada en revisión
de pago y los eventos de entrega, cancelación y reembolso confirmado.
El retiro completado usa `delivered`. La preparación y la mera solicitud
de reembolso no generan mensajes. No se encolan avisos históricos al migrar.

**Correo.** El [consumidor](../../../../nodia-server/src/ecommerce/notifications/notification-worker.ts)
se ejecuta explícitamente. El remitente verificado y los buzones de ensayo
usan `.invalid`. La cuenta, el contacto original, la tienda y el dominio
canónico se validan antes de enviar. El enlace lleva un token en el
fragmento. La base conserva la huella y caducidad. El mensaje sólo existe
en memoria. Cada trabajo conserva idioma, plantilla, marca, remitente y
huellas al preparar el envío. El transporte queda fuera de la transacción.
El arrendamiento de 60 segundos se protege por revisión. Al perder una
respuesta sólo se consulta la referencia. La observación verifica firma,
cuenta, trabajo y estado. Tras doce observaciones inconclusas,
Operaciones revisa la referencia. No hay repetición automática del envío.
Un rebote suprime futuros envíos a ese contacto en la tienda. Sólo se
acepta reenvío explícito de un aviso entregado o fallido, con revisión
del aviso, actor, motivo, identidad válida, trabajo y enlace nuevos.

**Fiscal.** El [registro](../../../../nodia-server/src/ecommerce/fiscal/fiscal.ts)
usa la revisión del pedido y mantiene intacto su estado comercial.
Una vista obtiene las obligaciones de las capturas y los reembolsos
efectivos, incluidos hechos anteriores. Contabilidad revisa fuente,
modelo, emisor, plazo y documento original antes de asociar un ajuste.
Naranjo usa boleta y nota de crédito. Bruma verifica voucher y reversa.
Se conserva la referencia al comprobante verificado y la constancia de
entrega. La ventana de emisión del perfil de prueba es de 24 horas.
Es posible acreditar después una emisión oportuna. Una prueba rechazada
no modifica la obligación. No se ofrece descarga ni emisión desde Server.

**Límite.** Faltan validación del texto y emisor por el comercio, dominio,
SPF, DKIM, DMARC, proveedor, entrega externa, evidencia y plazos fiscales
reales, retención y restauración. Los puertos de ensayo permanecen cerrados
fuera de los módulos de prueba. Compras deshabilitadas, configuración de
Fintoc al final y corte estable en pausa.

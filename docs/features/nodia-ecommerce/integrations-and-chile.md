# Integraciones, cumplimiento y migración para Nodia Ecommerce

Investigación del 2026-12-04 · Anexo del [plan de Nodia Ecommerce](../../mvp/118-nodia-ecommerce-research-plan.md).

Chile, CLP, venta directa de productos físicos y una cuenta de cobro del comercio son hipótesis del primer piloto (F1). La documentación pública acredita los flujos de los proveedores. Las capacidades habilitadas, condiciones comerciales y obligaciones específicas se verifican con la empresa piloto, su cuenta y su operación. F2 incorpora integraciones según volumen y necesidad comprobados.

## Pagos en Chile

| Alternativa | Flujo documentado | Evidencia requerida por comercio |
| --- | --- | --- |
| Transbank Webpay Plus REST | El comercio crea la transacción. Webpay entrega URL y token para el formulario de pago alojado. En el retorno, Nodia Server confirma con `commit` y consulta con `status` según el flujo. El abandono, anulación en formulario y vencimiento tienen retornos distintos. `refund` puede resultar en reversa o anulación. Las restricciones dependen del medio, la modalidad y la versión. [Flujo y devoluciones](https://github.com/TransbankDevelopers/transbank-developers-docs/blob/master/documentacion/webpay-plus/README.md) · [Referencia API](https://github.com/TransbankDevelopers/transbank-developers-docs/blob/master/referencia/webpay/README.md). | Código de comercio, modalidad CLP contratada, validación de integración, credenciales productivas separadas, medios permitidos, abonos y devolución total o parcial según el contrato. Confirmar la gestión del contracargo y el reporte de conciliación disponible. [Puesta en producción de Transbank](https://github.com/TransbankDevelopers/transbank-developers-docs/blob/master/documentacion/como_empezar/README.md). |
| Mercado Pago Checkout Pro con Preferencias | Server crea una preferencia y deriva al checkout alojado. Las `back_urls` devuelven al comprador. Las notificaciones configuradas en la aplicación generan una señal de cambio. Server valida su origen y consulta el pago con la credencial de la integración. La API de pagos contempla devolución total y parcial. [Preferencias](https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/overview) · [Retorno](https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/configure-back-urls) · [Notificaciones](https://www.mercadopago.cl/developers/en/docs/checkout-pro-preferences/payment-notifications?scope=prod) · [Reembolso](https://www.mercadopago.cl/developers/es/reference/online-payments/checkout-pro-preferences/create-refund/post). | Cuenta vendedora y aplicación habilitadas, credenciales productivas, modo de notificaciones, moneda, medios, liquidación, plazos de disponibilidad, devoluciones y gestión de contracargos. [Salida a producción](https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/go-to-production?scope=prod). |
| Mercado Pago Checkout Pro con Orders API | Server crea una orden del PSP y deriva a su `checkout_url`. La configuración documentada usa el tópico de órdenes y consulta la orden desde el backend. Cuenta con documentación propia de reembolso y cancelación. [Retorno](https://www.mercadopago.cl/developers/es/docs/checkout-pro-orders/web-integration/configure-back-urls?scope=prod) · [Notificaciones](https://www.mercadopago.cl/developers/es/docs/checkout-pro-orders/notifications?scope=prod) · [Reembolsos](https://www.mercadopago.cl/developers/es/docs/checkout-pro-orders/refunds-cancellations?scope=prod). | Confirmar habilitación para la cuenta piloto y fijar el contrato exacto del adaptador, incluidos identificadores y eventos. Registrar el medio y sus condiciones efectivas tras pruebas y activación del proveedor. [Salida a producción con Orders](https://www.mercadopago.cl/developers/es/docs/checkout-pro-orders/go-to-production?scope=prod). |
| Stripe Payments | Chile no figura entre los países habilitados para alta directa de comercios en la lista pública consultada. Para F1 se comparan las alternativas con oferta local documentada. [Disponibilidad oficial de Stripe](https://stripe.com/global). | Si en una fase internacional el comercio opera con una entidad de otro país, validar elegibilidad, moneda, cuenta de abono y régimen fiscal para esa entidad. |

### Contrato propuesto

- Un proveedor de pagos alojado para F1 con credenciales por cuenta de comercio y entorno conservadas en Server. La configuración de la tienda referencia la integración permitida. Si un negocio opera más tiendas, explicitar qué tiendas pueden usar la misma cuenta. Guardar la cuenta y el modo de integración efectivos en cada intento para que una rotación o un cambio posterior preserve su conciliación.
- Server guarda el importe, moneda, compra, referencia interna y reserva antes de crear el intento remoto. Persiste la referencia remota al obtenerla. El retorno visual puede decir que el pago se está verificando mientras se resuelve el resultado. En Webpay se aplica la confirmación correspondiente al tipo de retorno y se consulta el estado según el contrato. En Checkout Pro se usa el recurso autoritativo de la modalidad habilitada. En ambos se comprueban cuenta, referencia, importe, moneda, entorno y estado antes de confirmar el pedido. [Webpay Plus REST](https://github.com/TransbankDevelopers/transbank-developers-docs/blob/master/documentacion/webpay-plus/README.md) · [Consulta del recurso notificado en Mercado Pago](https://www.mercadopago.cl/developers/es/docs/checkout-pro-orders/resources/notifications/webhooks?scope=prod).
- Para cada notificación, validar su firma conforme al proveedor y correlacionar el recurso con el intento del comercio. Persistir la recepción idempotente antes de responder y procesar de forma asíncrona. Tratar duplicados y eventos desordenados. Cuando exista resultado incierto tras un corte, reconciliar mediante consulta autorizada o revisión operativa con la referencia existente. La repetición de una acción con efecto financiero queda sujeta a la garantía documentada de cada proveedor.
- Definir la vigencia de la reserva y los medios pendientes como una sola política. F1 usa medios con resultado compatible con la reserva. Si un pago confirmado llega después de que la reserva se liberó, bloquear el despacho, registrar la excepción y resolver disponibilidad o devolución con auditoría. Probar ese caso junto a la compra simultánea de la última unidad.
- Separar autorización o cobro, comisión, liquidación, devolución, contracargo, movimiento de stock y documento tributario. Registrar el reembolso con su referencia, montos solicitados y efectivos, motivo, actor y estado. Un pendiente se concilia con el PSP. La reposición requiere recepción o decisión de inventario, y el ajuste tributario se gestiona según el circuito del comercio.
- Externalizar la captura de tarjetas. Mantener PAN, CVV y datos de autenticación fuera de formularios, DB, logs, analítica, reportes y pruebas de Nodia. Usar identificadores operativos y datos mínimos del pago. Confirmar la elegibilidad y obligaciones de SAQ A con el adquirente o programa aplicable. PCI SSC distingue el requisito de protección de scripts para formularios embebidos del caso de redirección. Su FAQ también explicita escaneos ASV para comerciantes de ecommerce que completan SAQ A, incluidos los que redirigen. Acordar el alcance de la propia plataforma SaaS y, si corresponde, su validación como proveedor de servicios. [PCI SSC sobre redirección y scripts](https://www.pcisecuritystandards.org/faqs/1588/) · [PCI SSC sobre ASV](https://www.pcisecuritystandards.org/faqs/1604/).

### Comparación con la cuenta piloto

Solicitar oferta o contrato por fecha, entidad y modalidad para contrastar comisiones por medio, cargos fijos, impuestos sobre comisiones, cuotas financiadas, costo y reversibilidad de reembolsos, reglas de contracargo, plazos y archivo de liquidación. Estimar costo por venta a partir de una canasta del comercio, volumen y tasa esperada de devolución documentados. Las cotizaciones, el sandbox y la ficha pública aportan evidencia diferente. La tarifa productiva se acredita con el contrato y la liquidación del comercio.

El concepto de F1 es un comercio por compra con liquidación en su propia cuenta. Pagos repartidos entre vendedores, retención o movimiento de fondos, suscripciones, tarjetas guardadas y captura diferida requieren sus propios análisis de contrato, riesgo, alcance y ciclo de vida.

### Fintoc en Chile

EC-F1-12A prioriza Fintoc por solicitud del usuario. El [laboratorio](../../evidence/ecommerce-f1-12a-fintoc-local-20261212.md)
usa un servidor local con datos inventados y reproduce las formas de
tarjeta y transferencia en la solicitud. Se aplaza la configuración
de cuentas hasta el cierre del desarrollo. No hay coste, abono, límite
ni método habilitado acreditado para un cliente de Nodia.

- La [versión de API](https://docs.fintoc.com/api/fintoc-api/authentication)
  se envía por solicitud. Las [claves de prueba](https://docs.fintoc.com/guides/resources/test-mode)
  determinan el entorno. El adaptador no admite modo real.
- El [alta](https://docs.fintoc.com/api/payments-api/checkout-sessions/checkout-sessions-create)
  fija vencimiento explícito. Fintoc admite [idempotencia de POST](https://docs.fintoc.com/api/fintoc-api/idempotent-requests)
  y puede retirar la clave después de 24 h. Evitar recreaciones tardías.
- La [lectura actual](https://docs.fintoc.com/api/payments-api/checkout-sessions/checkout-sessions-get)
  comprueba identidad e importe antes de [expirar](https://docs.fintoc.com/api/payments-api/checkout-sessions/checkout-sessions-expire).
  El [estado del pago](https://docs.fintoc.com/guides/payments/accept-a-payment)
  puede seguir pendiente tras terminar el checkout. Los [reembolsos](https://docs.fintoc.com/guides/payments/fintoc-collect-payments/payment-initiation-refunds)
  requieren verificación independiente.
- [EC-F1-12B](../../evidence/ecommerce-f1-12b-fintoc-payments-local-20261212.md) consulta el
  [intento de pago](https://docs.fintoc.com/api/payments-api/payment-intents/payment-intents-get)
  que indica la sesión. Conserva el estado de origen junto con el resultado
  normalizado. Se limita a `card` y `bank_transfer` en CLP de prueba.
  Entre los [motivos de error](https://docs.fintoc.com/api/payments-api/payment-intents/payment-intent-error-reason),
  `unresolved_final_status` exige conciliación. El abandono del navegador
  sin respuesta del proveedor deja el resultado pendiente de verificación.

En [EC-F1-12C](../../evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md), la
[firma](https://docs.fintoc.com/guides/resources/webhooks-walkthrough/webhooks-validating)
se calcula con HMAC-SHA256 sobre el tiempo Unix, un punto y el cuerpo
original. El laboratorio admite cinco minutos de desfase en ambos sentidos.
Se filtran los [eventos](https://docs.fintoc.com/api/main-resources/events-reference/types-of-events)
de sesión finalizada o expirada y de intento pendiente, aprobado,
rechazado, fallido o expirado. El [contrato de entrega](https://docs.fintoc.com/guides/resources/webhooks-walkthrough/webhooks-creating-guide)
exige una respuesta 2xx. En modo de prueba contempla hasta tres intentos
en tres horas. El ensayo controla el momento de las reentregas y verifica
[deduplicación](https://docs.fintoc.com/guides/resources/webhooks-walkthrough/webhooks-good-practices)
sin suscribir cuentas.

El [ensayo de D y E](../../evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md) utiliza
[alta de reembolsos](https://docs.fintoc.com/api/payments-api/refunds/refunds-create)
y [consulta por ID](https://docs.fintoc.com/api/payments-api/refunds/refunds-get)
bajo `/v1/refunds`, manteniendo sesiones e intentos en v2. La
[guía de reembolsos](https://docs.fintoc.com/guides/payments/fintoc-collect-payments/payment-initiation-refunds)
describe saldos separados para tarjeta y transferencia. El laboratorio
trata `created`, `pending` e `in_progress` como no definitivos.
El límite de recuperación de 23 horas y los importes de las comisiones
son parámetros de prueba. Quedan pendientes los costos, el calendario
de abonos y la reconciliación con datos reales por cuenta.

### Calificación EC-F0-05

Webpay Plus estándar REST v1.2 pasó alta, retorno alojado,
confirmación, consulta, rechazo, reversa y anulación parcial en el
sandbox de Transbank. Repetir el alta produjo otro token. Se eligió
como candidato de EC-F1-12. La caducidad local conserva la
observación hasta resolver el intento. El sandbox conservó el estado
`INITIALIZED` a los 680 s.
[Resultados](../../evidence/ecommerce-f0-05-payment-qualification-20261212.md) ·
[Decisión propuesta](../../architecture/decisions/ADR-134-ecommerce-first-payment-lane.md).

| Etapa | Checkout Pro Preferencias | Checkout Pro Orders |
| --- | --- | --- |
| Alta y lanzamiento | `POST /checkout/preferences` con `external_reference` e ítems CLP. La referencia indica `init_point` también en prueba. La creación carece de una clave de idempotencia documentada. | `POST /v1/orders` con `X-Idempotency-Key`, referencia externa, modo `manual` y `type=online`. Guardar `Order.id` y `checkout_url`. El contrato de alta describe un conflicto de clave ya usada; recuperar con la misma intención. |
| Vigencia y medios | `expires` y `expiration_date_from/to` definen el intervalo de la preferencia. Calificar medios, cuotas e intentos pendientes por cuenta. | `expiration_time` admite una duración ISO 8601. Si falta, la referencia documenta 1 h en sandbox y 24 h en producción para `created`. Calificar la duración de cobro y los medios que permita la cuenta. |
| Señales y estado | El retorno GET y el webhook `payment` permiten iniciar lectura por `GET /v1/payments/{id}`. Buscar por referencia y confirmar con GET. La guía indica usar el simulador del panel para notificaciones de pago de prueba. | El retorno GET y el webhook de órdenes permiten iniciar lectura por `GET /v1/orders/{id}`. La búsqueda acota por fechas y referencia. Obtener orden, transacciones, cuenta, moneda, estado e importe. |
| Cierre y devolución | Cancelar el pago elegible con `PUT /v1/payments/{id}`. `POST /v1/payments/{id}/refunds` con clave y monto oportuno, y consulta del efecto por ID. | Cancelar con `POST /v1/orders/{id}/cancel` en estado admitido. `POST /v1/orders/{id}/refund` total o parcial con clave por efecto. Las referencias ES y EN difieren en el código HTTP del reembolso. |

[Alta de Preferencias](https://www.mercadopago.cl/developers/es/reference/online-payments/checkout-pro-preferences/create-preference/post) ·
[Notificaciones de Preferencias](https://www.mercadopago.cl/developers/en/docs/checkout-pro-preferences/payment-notifications?scope=prod) ·
[Alta de Orders](https://www.mercadopago.cl/developers/es/reference/online-payments/checkout-pro/create-order/post) ·
[Guía de Orders](https://www.mercadopago.cl/developers/es/docs/checkout-pro-orders/create-order?scope=prod) ·
[Consulta de Orders](https://www.mercadopago.cl/developers/es/reference/online-payments/checkout-pro/get-order/get) ·
[Reembolsos de Orders](https://www.mercadopago.cl/developers/es/docs/checkout-pro-orders/refunds-cancellations?scope=prod).

La cuenta de Mercado Pago requiere credencial de prueba ligada a su
aplicación y modo de prueba comprobable. Las guías de Orders difieren
en credenciales, obligatoriedad de referencia, captura y reembolso.
Los dos carriles conservan la calificación por cuenta pendiente.
Confirmar firma por aplicación y el tópico emitido antes de
acreditar un webhook. Correlacionar el recurso autoritativo con
cuenta, entorno, moneda, importe y referencia. Comisiones, abonos,
liquidación y contracargos requieren el contrato y los reportes del
comercio.
[Pruebas Orders](https://www.mercadopago.cl/developers/es/docs/checkout-pro-orders/integration-test-introduction?scope=prod) ·
[Firma y notificaciones](https://www.mercadopago.cl/developers/es/docs/checkout-pro-orders/resources/notifications/webhooks?scope=prod) ·
[Reportes](https://www.mercadopago.cl/developers/es/docs/checkout-pro-orders/additional-content/reports/introduction?scope=prod).

## Despacho, retiro y devoluciones

F1 puede operar con un origen de stock por tienda, tarifas configuradas por comuna o zona y opción de retiro propia si el comercio dispone de un punto operativo. Antes de confirmar, mostrar método, costo desglosado, rango de entrega con unidad de días y fecha de disponibilidad para retiro cuando corresponda. Guardar dirección, origen, tarifa, promesa y versión de la política en el pedido. Una comuna sin cobertura debe quedar claramente identificada antes del pago. Si cambia el carrito, domicilio o método, recalcular la cotización y presentar el total para confirmación. [Decreto 6, arts. 9 a 13](https://www.bcn.cl/leychile/navegar?idNorma=1165504).

Para despacho manual, el operador registra transportista, código de seguimiento y entrega desde la operación normal del comercio. Para retiro registra punto, horario disponible, aviso, identidad o código acordado y constancia de entrega. Distinguir devolución solicitada, en tránsito, recibida, reintegrada al stock y resuelta financieramente. Registrar entregas fallidas, reintento, pérdida, diferencia de tarifa y retorno al origen como casos operativos.

| Candidato para cotización o integración | Evidencia pública | Prueba requerida |
| --- | --- | --- |
| Chilexpress | Portal de APIs y planes de acceso. [Catálogo](https://developers.wschilexpress.com/apis) · [Preguntas frecuentes](https://developers.wschilexpress.com/faq). | Obtener el plan y credencial del comercio. Verificar cobertura, cotización por origen y destino, emisión o anulación de orden de transporte, etiqueta, seguimiento y devoluciones en los servicios habilitados. |
| Blue Express | Ofrece integración por API o plugin y soluciones de retiro y devolución. [Soluciones ecommerce](https://www.blue.cl/empresas/soluciones-ecommerce) · [Devoluciones](https://www.blue.cl/empresas/devoluciones). | Confirmar especificación, credenciales, disponibilidad de puntos, condiciones de retiro, impresión y conciliación de tarifas para el comercio. |
| Starken | Publica un servicio de integraciones para ecommerce. [Integraciones de Starken](https://starken.cl/integraciones). | Solicitar contrato técnico de cotización, envío, etiqueta y seguimiento para el plan y ubicaciones del cliente. |

F2 puede añadir cotización, etiquetas, estados y devoluciones mediante conectores. La tarifa se ofrece con origen, destino, bulto, peso o dimensiones aplicables, moneda y caducidad. Durante una caída se presenta un método alternativo configurado que respete la promesa del comercio o se inhibe ese método. Probar comuna remota, bulto fuera de regla, retraso, evento repetido y cambio de peso en la factura. La etiqueta válida y el seguimiento físico hasta entrega o devolución se verifican en una operación autorizada con el courier.

## IVA, boleta, factura y notas de crédito

- El SII identifica 19 % como tasa general de IVA. Validar afectación o exención de los productos y del despacho, redondeo, descuentos y devoluciones con el responsable tributario del comercio. La cotización y el pedido fijan moneda, base, tasa, impuesto y total por componente para poder reconciliar el documento. [Tasa general](https://www.sii.cl/preguntas_frecuentes/impuestos_mensuales/001_130_0572.htm).
- El SII contempla dos modelos declarados de boleta y comprobante de pago electrónico. El documento que corresponde depende del modelo, la modalidad de pago y la validez del comprobante. Verificar con el comercio qué se emite, quién reporta, cómo se entrega el documento y cómo aparece en el Registro de Compras y Ventas. Un comprobante de confirmación de Nodia queda identificado como tal. [Modelo de emisión](https://www.sii.cl/destacados/boleta_electronica_voucher/index.html) · [Res. Ex. SII 176](https://www.sii.cl/normativa_legislacion/resoluciones/2020/reso176.pdf) · [Duplicaciones en el Registro de Compras y Ventas](https://www.sii.cl/preguntas_frecuentes/bol_electr_vtas_serv/001_380_7865.htm).
- Para F1, aceptar el circuito tributario que ya opera el comercio si se comprueba emisión o documentación en plazo, entrega, conciliación, anulaciones y corrección. Automatizar con la solución del comercio o un emisor habilitado cuando el volumen lo justifique. El SII distingue sus sistemas gratuitos y los de mercado o propios. En estos últimos se certifican los DTE que se pretende emitir. Evaluar por separado boletas, facturas, notas de crédito o débito y guías de despacho según la operación piloto. [Facturación electrónica](https://www.sii.cl/servicios_online/1039-como_fact_elect-1182.html) · [Certificación de DTE](https://www.sii.cl/portales/facturaelectronica_inf/inscripcion_fe016.html).
- Referenciar en Nodia el documento efectivo y su estado con RUT emisor, tipo, folio, total, identificador externo, entregado al comprador y vínculo a ajustes. Probar pedido con documento válido, rechazo, duplicado, timeout tras emisión y devolución total o parcial. Usar idempotencia según proveedor y conciliar antes de volver a emitir. Para el alcance omnicanal, validar también las reglas de representación en ventas presenciales y el caso de pedido online pagado al retirar si se incorpora. La [Res. Ex. SII 53 de 2025](https://www.sii.cl/normativa_legislacion/resoluciones/2025/reso53.pdf) dejó sin efecto la 12 de 2025.

### Contrastes para el perfil comercial del 2026-12-12

- Registrar el modelo vigente a la fecha de cada venta con constancia del comercio. La [nómina del SII](https://www.sii.cl/servicios_online/3532-administradores_operadores.html) identifica al operador. Para compras a distancia verificar la representación efectiva del comprobante, emisor, fecha y total, considerando las menciones que se pueden omitir. Un estado de autorización del PSP no acredita entrega ni validez fiscal. [Res. 76 de 2021, apartado 1 e)](https://www.sii.cl/normativa_legislacion/resoluciones/2021/reso76.pdf#page=3).
- Comprobar tipo de comprador y operación para resolver procedencia de factura antes de aceptar el pago. [Criterio del SII sobre el artículo 53](https://www.sii.cl/normativa_legislacion/jurisprudencia_administrativa/ley_impuesto_ventas/2017/ja1788.htm). Distinguir traslado posterior a boleta, documento emitido junto a la entrega y retiro directo. Verificar guía sin venta vinculada en el primer caso y revisar transporte propio o de terceros. [Circular 19 de 2022, II.2](https://www.sii.cl/normativa_legislacion/circulares/2022/circu19.pdf#page=2) · [Res. 144 de 2026, apartados 14 a 19](https://www.sii.cl/normativa_legislacion/resoluciones/2026/reso144.pdf#page=6).
- Documentar la anulación del voucher o la nota de crédito aplicable y comprobar el RCV. Separar el ajuste por devolución de la corrección por duplicidad boleta/voucher. Para rebaja de débito por bienes devueltos con restitución, validar el plazo general de seis meses desde entrega acreditada y las excepciones. [Res. 176 de 2020, 1 B](https://www.sii.cl/normativa_legislacion/resoluciones/2020/reso176.pdf#page=3) · [Res. 76 de 2021, 1 b](https://www.sii.cl/normativa_legislacion/resoluciones/2021/reso76.pdf#page=2) · [Circular 19 de 2022](https://www.sii.cl/normativa_legislacion/circulares/2022/circu19.pdf).

## Consumo, privacidad y comunicaciones

| Comprobación | Implicación para F1 |
| --- | --- |
| Información precontractual en ecommerce | Publicar la identidad y contacto del vendedor, consignar el rol del operador cuando proceda, presentar características esenciales, precio total, costos y plazo de entrega o retiro, disponibilidad, garantía, retracto y soporte. Permitir revisar y corregir el resumen antes de aceptar, y acceder a los términos en formato almacenable o imprimible. Conservar la versión aceptada y remitir confirmación escrita con copia íntegra y legible del contrato según el art. 12 A. [Decreto 6](https://www.bcn.cl/leychile/navegar?idNorma=1165504) · [DFL 3, texto de la Ley 19.496](https://www.bcn.cl/leychile/navegar?idNorma=1160403). |
| Precio por unidad de medida | Validar tamaño del vendedor, presentación y excepciones por producto. El reglamento exceptúa a vendedores microempresa. Cuando aplica, usar la misma unidad comparable por tipo, con las reglas especiales de categoría. Mostrar el precio por medida junto al de venta en el mismo campo visual y en plataformas con caracteres de al menos la mitad de su altura. Comprobar cada oferta vigente sin alterar la unidad de stock. [Decreto 38, arts. 2 a 11](https://www.bcn.cl/leychile/navegar?idNorma=1209198). |
| Retracto en compras a distancia | En la regla general de venta de productos, contabilizar desde la recepción y permitir ejercerlo por el mismo medio empleado para contratar. El plazo general es de 10 días y se extiende a 90 cuando falta la confirmación escrita del art. 12 A. Las excepciones se revisan por categoría y se comunican antes del contrato y el pago según corresponda. Registrar solicitud, fecha de entrega y resolución. Restituir sin retenciones cuanto antes y antes de 45 días desde la comunicación cuando proceda. [Art. 3 bis](https://www.bcn.cl/leychile/navegar?idNorma=1160403) · [Decreto 52 sobre exclusiones](https://www.bcn.cl/leychile/navegar?idNorma=1206144). |
| Garantía legal | Para bienes y causales cubiertas, el consumidor puede optar por reparación, cambio o devolución dentro del plazo legal de seis meses desde la recepción, con las reglas específicas del art. 21. Revisar en particular los plazos para perecibles y la regla de cómputo para devolución del precio. Un reclamo registra la opción solicitada, la evidencia, el responsable y el seguimiento. Usar motivos y plazos diferenciados para garantía, retracto y política comercial. [Arts. 19 a 21](https://www.bcn.cl/leychile/navegar?idNorma=1160403) · [Fiscalización de SERNAC](https://www.sernac.cl/portal/604/w3-article-89178.html). |
| Protección de datos y transición legal | Aplicar el régimen vigente de la Ley 19.628 y sus derechos. La reforma de la Ley 21.719 fue diferida al **15 de octubre de 2027** por la Ley 21.855, publicada el 23 de noviembre de 2026. Preparar desde F1 un inventario de tratamientos y proveedores, roles, finalidades, bases, plazos de retención, responsables de solicitudes, transferencias internacionales y respuesta a incidentes. Definir y acordar los encargos, acceso, subencargos y eliminación. Evaluar el impacto cuando el perfil de riesgo lo requiera. [Régimen previo de la Ley 19.628](https://www.bcn.cl/leychile/navegar?idNorma=141599&idVersion=2023-05-09) · [Ley 21.719 consolidada](https://www.bcn.cl/leychile/navegar?f=2026-12-01&i=1209272) · [Ley 21.855](https://www.bcn.cl/leychile/navegar?idNorma=1230520&idParte=10619184&idVersion=2026-11-23). |
| Correo transaccional | Plantillas y remitente por tienda, dominio verificado, DKIM, SPF y alineación DMARC, envíos duraderos desde Server y trazabilidad del documento o estado comunicado. Validar entrega, rebote, reenvío autorizado y supresión operativa. Amazon SES documenta identidades verificadas, eventos y salida del sandbox. La selección se hace tras evaluar el servicio que ya usa Nodia y la necesidad de identidad por marca. [Identidad, autenticación y acceso productivo en SES](https://docs.aws.amazon.com/ses/latest/dg/getting-started-sending.html). |
| Marketing, SMS y mensajería | Diferenciar mensajes imprescindibles para cumplir la compra de campañas y recuperación comercial. Guardar evidencia de la habilitación del canal, identificar al remitente y aplicar solicitudes de suspensión antes del siguiente envío promocional. F2 califica SMS o mensajería con un remitente autorizado y las condiciones de la red y del prestador en Chile. [Art. 28 B y suspensión](https://www.sernac.cl/portal/609/w3-article-52798.html) · [SUBTEL sobre comunicaciones masivas](https://www.subtel.gob.cl/prefijos-unicos/). |

El [perfil EC-F0-06](implementation/commerce-pilot-profile.md#datos-y-avisos)
separa acceso, destino y conservación por finalidad. Acreditar habilitación
legal o autorización expresa e informada por escrito cuando corresponda y
documentar el mandato de tratamiento. Escalar antes de dos días hábiles
sin pronunciamiento, supuesto que habilita el recurso del artículo 16.
[Ley 19.628, arts. 4, 8 y 12 a 16](https://www.bcn.cl/leychile/navegar?idNorma=141599).

Resolver con el comercio y sus responsables qué datos hacen falta para entregar, cobrar, emitir documentos, atender devoluciones y responder derechos. La compra invitada puede tener seguimiento con acceso limitado al pedido y caducidad. Las solicitudes de acceso, rectificación y eliminación requieren autenticación del solicitante y trazabilidad. Cuando un dato deba conservarse por una obligación aplicable, restringir el acceso y registrar su plazo. Al salir un cliente, exportar con autorización por negocio y aplicar el calendario pactado a copias de trabajo y respaldos.

## Migración y portabilidad desde Shopify

| Datos | Extracción documentada | Propuesta para Nodia |
| --- | --- | --- |
| Catálogo, variantes, imágenes e inventario | CSV de productos e inventario. Las imágenes referenciadas por URL requieren plan de transferencia y verificación. [CSV de Shopify](https://help.shopify.com/en/manual/shopify-admin/productivity-tools/csv-files) · [Copias de tienda](https://help.shopify.com/en/manual/shopify-admin/duplicate-store/). | F1 prioriza productos, variantes, medios, precios y balance al corte en el origen habilitado del comercio. Cargar en estado borrador. Resolver SKUs o URLs duplicadas y conciliar fotos, inventario y precios antes de publicar. |
| Clientes y pedidos | Shopify permite exportar perfiles y pedidos desde Admin con los permisos correspondientes. El CSV de pedidos conserva información de cuando se creó cada pedido. [Permisos de tienda](https://help.shopify.com/en/manual/your-account/users/roles/permissions/store-permissions) · [Clientes](https://help.shopify.com/en/manual/customers/import-export-customers) · [Pedidos](https://help.shopify.com/en/manual/fulfillment/managing-orders/exporting-orders). | Importar datos de clientes necesarios con autoridad y reglas de privacidad verificadas. Si se migra historia, documentar propósito y autorización. Representarla como historial con referencias de origen, sin volver a cobrar, alterar stock, emitir documentos ni enviar correos. Crear acceso nuevo por invitación o verificación. |
| Automatización de exportación | GraphQL Admin permite consultas masivas asíncronas. El objeto Order da 60 días por defecto y requiere permiso adicional para pedidos anteriores. Los campos protegidos requieren el acceso correspondiente, que depende de la distribución y configuración de la app. [Operaciones masivas](https://shopify.dev/docs/apps/build/apis/graphql-admin/bulk-operations/queries) · [Acceso a Order](https://shopify.dev/docs/api/admin-graphql/latest/objects/Order) · [Datos protegidos](https://shopify.dev/docs/apps/launch/protected-customer-data). | F2 utiliza integración autorizada con alcances mínimos de lectura, versión de API fijada, revocación y procesamiento incremental de resultados. Verificar cobertura de los CSV antes de levantar el conector. |
| Configuración comercial y activos intangibles | Shopify describe límites de copia para descuentos, tarjetas emitidas, tráfico y reportes. CSV y APIs cubren conjuntos distintos. [Consideraciones al duplicar tiendas](https://help.shopify.com/en/manual/shopify-admin/duplicate-store/). | Mapear descuentos elegidos, saldos de tarjetas o créditos sólo con autorización y conciliación del pasivo. Revisar contratos/licencias de temas, imágenes y apps. Reconstruir navegación, redirects y políticas con contenido autorizado. Dejar pedidos abiertos, reclamaciones y suscripciones con un dueño explícito durante el corte. Excluir credenciales, contraseñas, tarjetas y tokens de PSP del proceso de importación. |

### Protocolo del corte

1. Acordar recursos, finalidad, filtros, ventana y usuario autorizado de origen. Obtener un manifiesto por tienda con fecha, versión, identificadores, conteos, sumas por moneda y huella de archivos. Cifrar y limitar acceso y caducidad de los archivos.
2. Ejecutar un ensayo repetible con previsualización, filas rechazadas y referencias externas por tienda, entidad e ID. Fijar el mapa de opciones, ubicaciones, unidades, redondeos y categorías. Aplicar límites de archivos y medios, controles de URL de origen, descarga aislada y validación de formato. Validar consentimiento promocional antes de activar campañas.
3. Para tiendas activas, acordar un solo sistema que acepta compras por canal durante el corte. Congelar o reconciliar el delta de stock, pedidos y devoluciones. Comparar muestras, cantidades, totales, variantes, medios, redirects y stock antes de cambiar el dominio. Probar un recorrido por destino y dejar un responsable del historial y pagos anteriores.
4. La reversión antes de aceptar compras permite recuperar el dominio y publicación previos. Después de aceptar compras, conciliar explícitamente las ventas nuevas, pagos y stock antes de volver al sistema original. Documentar destino de incidencias, revocar la integración temporal y eliminar los archivos de trabajo conforme a la retención acordada.
5. Proveer una salida del propio Nodia con catálogo, variantes, inventario, pedidos, clientes autorizados, configuración y referencias operativas en formatos versionados. Verificar una exportación y una restauración de prueba por cliente para demostrar que los datos pueden recuperarse.

## Evidencia para habilitar el piloto

| Frente | Escenario de laboratorio | Evidencia con el comercio piloto |
| --- | --- | --- |
| Pago | Aprobado, rechazo, abandono, retorno perdido, notificación repetida, estado incierto y reembolso. Comprobar que cada compra tiene sólo los cargos y movimientos correspondientes. | Validación o alta técnica del PSP, cuenta exacta, compra real de importe acordado, abono conciliado con comisión, devolución comprobada y dueño de contracargos. |
| Despacho y retiro | Cotización, destino no cubierto, corrección de dirección, expiración, pedido listo, entrega y devolución. | Promesa de entrega y tarifas aprobadas por el comercio, envío rastreado o retiro real, y respuesta operativa a pérdida, retraso o devolución. |
| Documentos tributarios | Afecto o exento según reglas acordadas, emisión, reversión y fallo recuperable. | Modelo declarado, emisor o operador habilitado y conciliación de una venta y devolución con los documentos y registros del comercio. |
| Atención y privacidad | Confirmación con contrato, ejercicio de retracto y garantía, solicitud de acceso a datos, restauración y aislamiento. | Políticas vigentes, contacto que atiende solicitudes, acuerdo de tratamiento y responsabilidades, inventario de transferencias y retención aplicada. |
| Mensajería | Validación de eventos, envíos duplicados y rebotes en entorno de pruebas. | Remitente autorizado, correo transaccional recibido en bandejas representativas, seguimiento de un rebote y canal de resolución. |
| Migración | Ensayo con datos sintéticos, filas inválidas, ejecución repetida y control de diferencias. | Autorización, inventario conciliado, verificación de referencias y stock. Corte o simulación con condiciones y responsables acordados. |

El registro operativo del piloto debe identificar negocio y tienda, ambiente, integración y modalidad, cuenta por identificador protegido, fecha, importe y moneda, referencias, estado verificado, responsable e incidencias. Incluir también el proceso de alta, suspensión y revocación de cada integración. Las tarifas, disponibilidad de la cuenta, domicilio de despacho, modelo tributario y políticas del comercio siguen pendientes de confirmación. Esta investigación documenta capacidades públicas y pruebas por ejecutar.

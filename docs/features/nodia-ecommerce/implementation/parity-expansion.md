# Nodia Ecommerce — expansión de paridad

> Backlog técnico propuesto. Iniciar cada ticket cuando haya evidencia de sus dependencias en el ambiente del alcance elegido.

La numeración mantiene los IDs de la [matriz Shopify](../shopify-capability-matrix.md) como referencias de producto y agrega IDs de entrega propios. Consultar el [índice de implementación](README.md), el [Plan118](../../../mvp/118-nodia-ecommerce-research-plan.md), la [auditoría de Nodia](../nodia-reuse-audit.md), los [carriles de integración](../integrations-and-chile.md) y el [ADR-128](../../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md).

## Punto de partida y contratos comunes

F1.1 aporta la base de tiendas, publicaciones, fichas, variantes y
regeneración que usa el primer corte de catálogo de F2. La expansión
de inventario, compra y operación se apoya en sus recorridos
verificados de F1.2 y F1.3. Al iniciar un ticket, registrar el
commit que acredita las dependencias de su alcance y los carriles
habilitados por tienda. [Secuencia confirmada](f1-scope.md#secuencia-confirmada).

- Aplicar los cambios al módulo Ecommerce de `nodia-server`, al admin en `nodia-client` y al storefront `nodia-ecommerce` donde se indiquen. Reutilizar DTOs y políticas de F1. Cada entrada administrativa verifica autorización por acción, negocio y tienda. La entrada pública resuelve la tienda desde su dominio vigente y limita los datos a la proyección pública o a la cuenta de comprador verificada.
- Conservar autoridad de inventario y contabilidad de pedidos de F1. Una operación que toca dinero o saldo persiste su intención, recibe una clave de idempotencia por ámbito, compara la huella ante repetición y entrega un recibo. Los bloqueos se ordenan de forma estable. Las llamadas remotas salen de la transacción y se observan antes de reintentar efectos inciertos.
- Para efectos asincrónicos, agregar hechos al outbox de F1 en la transacción del cambio de dominio. Versionar tipos y payloads mínimos, con identidad, tienda, fecha, clave de correlación y secuencia por agregado cuando afecte al consumidor. Cada consumidor registra deduplicación, progreso y fallos terminales. Las importaciones o backfills tienen origen explícito y generan los efectos históricos permitidos por su alcance.
- Mantener aislamiento en FKs, claves de idempotencia, exportaciones, jobs, conexiones, índices de búsqueda, media y caché. Versionar proyecciones y contratos. Adoptar migraciones aditivas, backfill por lote y conciliación antes de cambiar lectura/escritura por alcance. Registrar cómo apagar la expansión, drenar trabajos y preservar observación de pedidos, disputas o dinero en curso.
- Incluir pruebas unitarias de las políticas de cada ticket e integración PostgreSQL/HTTP para las garantías transaccionales y de aislamiento que las unidades no demuestran. El cierre ejecuta los recorridos afectados desde las entradas normales, con alcance, release y ambiente confirmados según [QA por producto](../../../QA/README.md). Para obligaciones de acceso se usan fixtures de actores y revocaciones. Conservar evidencia textual de éxito, error, reintento y limpieza con dos tiendas sintéticas. Vincular resultados y pendientes al ID del ticket.
- Para un conector, guardar por tienda, credencial, modalidad, versión y ambiente la fuente primaria y las pruebas de capacidad efectiva. Sandbox, cuenta operativa y producción autorizada son estados distintos. Usar el [procedimiento de integraciones](../integrations-and-chile.md) para cierres con terceros. La evaluación de cambios de comportamiento actualiza las fichas candidatas de producto según el [estándar de conocimiento](../../../nodia-ai/knowledge/README.md).

## F2 · Madurez local y omnicanal

Validar el primer corte de catálogo y navegación sobre F1.1. Para
los demás tickets, aplicar las dependencias por capacidad. Inventario
y cotización preceden a envío dividido y POS. Cuenta, consentimiento y
métricas fundan la operación de retención. El corte de migración reúne
los contratos que el comercio realmente adoptará.

| Ticket | Filas de matriz | Entrega |
| --- | --- | --- |
| EC-F2-01 | OPS-04 | Operación móvil, accesos y ciclo de vida del comercio |
| EC-F2-02 | INV-02 | Inventario por ubicación, conteos, transferencias y compras |
| EC-F2-03 | INV-03 | Asignación por ubicación y excepciones |
| EC-F2-04 | CAT-05, CAT-06 | Catálogo extendido, atributos, medios y cambios masivos |
| EC-F2-05 | WEB-06 | Editor de contenido, revisiones, blog y redirecciones |
| EC-F2-06 | WEB-07 | Relevancia, facetas y recomendaciones |
| EC-F2-07 | SHP-03 | Perfiles y tarifas de despacho calculadas |
| EC-F2-08 | SHP-04 | Entrega local, paquetes y preparación parcial |
| EC-F2-09 | CHK-04 | Políticas avanzadas del checkout |
| EC-F2-10 | CUS-03 | Cuentas de comprador y recompra |
| EC-F2-11 | CUS-04 | Segmentos y portabilidad de clientes |
| EC-F2-12 | MKT-02 | Motor de promociones y prorrateos |
| EC-F2-13 | CAT-07 | Tarjetas de regalo y paquetes |
| EC-F2-14 | PAY-03 | Métodos de cobro y captura diferida |
| EC-F2-15 | PAY-04 | Revisión de riesgo y contracargos |
| EC-F2-16 | ORD-03 | Pedidos en borrador, edición y exportación |
| EC-F2-17 | ORD-04 | Devolución de autoservicio y cambios |
| EC-F2-18 | POS-01, POS-02 | Operación web y presencial |
| EC-F2-19 | MKT-03 | Campañas y suscripciones por canal |
| EC-F2-20 | MKT-04 | Recuperación de carritos y automatización de retención |
| EC-F2-21 | ANA-03 | Eventos de medición con consentimiento |
| EC-F2-22 | ANA-02 | Informes, cohortes y atribución |
| EC-F2-23 | CHN-01 | Feed de canales y recepción de órdenes calificadas |
| EC-F2-24 | OPS-03 | Migración controlada y corte |

### Primer corte de F2

El 2026-12-07 el usuario priorizó **catálogo y navegación** como
ampliación de la vitrina F1.1. Este corte va antes del modelo de
checkout, pago, despacho y operación de F1.2/F1.3. Validar la
publicación versionada, autoridad por tienda e invalidación de F1.1
antes de abrir su desarrollo. [Secuencia confirmada](f1-scope.md#secuencia-confirmada).

| Capacidad | Resultado del primer corte propuesto | Ticket |
| --- | --- | --- |
| Colecciones manuales | El comercio crea una selección de fichas de su tienda, les asigna un orden, revisa el borrador y publica una página propia. Las categorías de Productos siguen organizando la navegación general. | EC-F2-04 y [contrato de colecciones](platform-catalog-inventory.md#ec-f1-03--ficha-sku-variante-colección-y-precio). |
| Atributos | El comercio agrega datos tipados de ficha o variante y define qué campos son públicos y filtrables. Reutilizar opciones como talla y color cuando ya estén definidas por las variantes de F1. | EC-F2-04. |
| Filtros de catálogo | El comprador combina atributos en una categoría o colección publicada. El orden y la paginación se conservan al volver. El primer ensayo usa la proyección y la búsqueda de PostgreSQL de F1. | Facetas de EC-F2-06. |

El ejemplo de aceptación combina una colección ordenada, una ficha
incluida en varias categorías y dos filtros sobre el listado público.
Al actualizar o retirar una ficha, sus resultados, facetas y rutas
publicadas convergen con la versión vigente. Repetir en una segunda
tienda con slugs y atributos coincidentes y catálogo independiente.
Aplicar la política de URLs para filtros de
[SEO](storefront-seo.md#rutas-y-reglas-de-indexación).

El [discovery de catálogo de F2](f2-catalog-discovery.md) propone la
colección manual Para la once, atributos Marca y Presentación y
su combinación en Almacén Naranjo. Define el flujo candidato de
edición, proyección, publicación y navegación que se debe validar con
el piloto. Las colecciones automáticas, cambios masivos, recomendaciones y
los demás carriles se priorizan con la evidencia de la vitrina o del
piloto comercial según el contrato que usen. El despliegue se evalúa
con el presupuesto de infraestructura vigente.

### EC-F2-01 · Operación móvil y ciclo de vida

**Entrada** · Cierre F1, incluidos provisión, recuperación, exportación y cuenta operativa.

1. Inventariar acciones de alta, delegación, suspensión, reactivación, rotación y exportación. En Server, ampliar el modelo de grants vigente con las restricciones de tienda o ubicación necesarias y su trazabilidad. Agregar comandos de cambio separados con precondiciones por revisión. Mantener el dueño comercial y los grants históricos al presentar grupos. Revalidar la autoridad para escrituras y exportaciones si hay revocación concurrente.
2. Registrar revisión de credencial y estado de cada conexión sin exponer secretos. Probar la nueva credencial en su ambiente, activarla explícitamente y drenar el circuito anterior según los eventos aceptados. En el admin mostrar conexiones vigentes, en verificación, pausadas y revocadas, con acciones y recibos. La suspensión detiene compras nuevas en storefront, habilita atención al comprador y deja abiertos los canales de conciliación que correspondan.
3. Adoptar campos aditivos con la configuración F1 efectiva para comercios previos. Ejecutar alta y suspensión desde móvil y teclado en Client. Probar que un grant revocado deja de operar, que otro negocio no ve datos ni archivos y que un pago previamente iniciado se concilia durante el cambio de credencial o la pausa. Registrar estados, tiempos y procedimiento de recuperación.

### EC-F2-02 · Inventario por ubicación

**Entrada** · EC-F2-01 y la decisión de autoridad de inventario respaldada en F0/F1.

1. Auditar escritores activos de POS, Producto, OCR y Ecommerce. Si F1 usa saldo por SKU, migrar a `InventoryBalance` por negocio, SKU y ubicación, con FK del mismo negocio y constraints de precisión. Iniciar la ubicación histórica definida por negocio. Backfill por lote con marca de transición, conservar reservas/compromisos y reconciliar físico, reservado y disponible. Adoptar lecturas/escrituras de forma conjunta por negocio con conciliación durante el corte.
2. Añadir `StockCount`, `StockTransfer`, `PurchaseOrder` y recepciones con líneas. Guardar ajustes por diferencia registrada, traslado salida/en tránsito/entrada y recepción parcial con movimiento único por línea. Las correcciones generan movimientos de compensación. Reservas y ventas respetan el mismo orden de locks y sirven a todos los escritores de stock.
3. Implementar en Client mantenedores de ubicación, conteos, transferencias, recepciones y detalle de movimientos. Mantener en storefront una única disponibilidad pública agregada según ubicaciones elegibles. Verificar conciliación de SKUs históricos, transferencia parcial repetida, conteo durante reserva activa, recepción concurrente de OC, retiro de una ubicación con pendientes y que OCR/POS mantienen los contratos ya adoptados.

### EC-F2-03 · Enrutamiento por ubicación

**Entrada** · EC-F2-02.

1. Guardar `FulfillmentLocationPolicy` por tienda con ubicación, métodos habilitados, zonas y prioridad. Separar disponibilidad de una variante de su capacidad de cumplir una cotización para un destino. Implementar la resolución determinista y acotada en un caso de uso. Cotizar con instantánea de candidatos y fijar una asignación verificable al comprometer la reserva.
2. Extender líneas de reserva y preparación con ubicación asignada. Publicar la versión aditiva de la opción de entrega. Agregar acción de reasignación con bloqueo de inventario, motivo, control de concurrencia y registro de movimientos. En Client, permitir priorizar ubicaciones y resolver falta de stock con datos efectivos. En storefront, mostrar sólo entregas que puedan volver a validarse en Server.
3. Migrar tiendas F1 con su ubicación operativa y política actual. Probar preferencia, empate, stock movido entre cotización y aceptación, fallo parcial bajo concurrencia y ausencia de inventario en el origen. Cubrir acceso cruzado por ID de ubicación y conservar preparados existentes al cambiar prioridades.

### EC-F2-04 · Atributos, catálogo y edición masiva

**Entrada** · Publicación, autoridad por tienda e invalidación de F1.1
para colecciones manuales y atributos públicos. Los cambios que usan
grants de ubicación, conexiones o ciclo operativo requieren el
alcance correspondiente de EC-F2-01.

1. Incorporar la colección manual según el alcance del primer corte.
   Definir `AttributeDefinition` tipada y valor por ficha o variante.
   Validar límites y ámbito en Server y construir la proyección por
   revisión con campos autorizados. En la ampliación de colecciones
   automáticas, añadir etiquetas, entidades editoriales reutilizables y
   reglas versionadas, con recálculo por evento de catálogo reintentable.
2. Añadir precio comparativo y vigencia, metadatos de disponibilidad por canal y trabajos de edición masiva con simulación previa, revisión por fila y efectos idempotentes. Preservar la precedencia F1 de precio base y oferta y conservar el precio confirmado de cada pedido. Normalizar video o modelos aprobados según tipo y publicar sólo derivados, con cuota y invalidación.
3. En Client, agregar formulario de esquema, reglas, medios y vista previa de cambios en lote. En storefront, usar únicamente atributos visibles y medios compatibles, con alternativa textual y carga por intención para formatos pesados. Adoptar metadatos vacíos y publicación existente como base de migración. Probar duplicados, cambios masivos conflictivos, indexación/retirada, precios fuera de vigencia y enlaces privados que no aparecen en la proyección.

### EC-F2-05 · Composición editorial y blog

**Entrada** · EC-F2-04 y método de render e invalidación comprobado en F1.

1. Versionar `PageRevision`, bloques permitidos y `RedirectRule` por tienda. Validar JSON y estructura en Server, controlar tamaños, limpiar contenido enriquecido y respetar URLs internas canónicas. Modelar borrador, vista previa privada, publicación y vuelta a revisión anterior con control de versiones. Registrar eventos de publicación, actualización de sitemap e invalidación.
2. En Client, agregar editor de bloques y artículos con vista previa de borrador, rutas y fechas de agenda. En storefront, renderizar bloques del esquema vigente, blog, índices paginados y redirecciones con política de destinos y prevención de bucles. Migrar páginas de F1 como primera revisión publicable mediante mapeo explícito de plantilla.
3. Verificar cambios simultáneos, rollback de revisión, URL antigua, 404 real, sitemap/SEO y navegación por teclado. Probar contenido borrador invisible con caché fría y caliente y que los recursos de una tienda no pueden aparecer en la de otra. Evaluar WEB-09 después de verificar el editor.

### EC-F2-06 · Búsqueda, facetas y recomendaciones

**Entrada** · Atributos públicos de EC-F2-04 para filtros. EC-F2-05
se requiere para los bloques editoriales de recomendaciones. El
filtro por inventario reservable pertenece al alcance comercial
después de EC-F1-09.

1. Medir relevancia y latencia del índice F1. Añadir diccionario versionado de sinónimos, prioridad por término y relación editorial de productos. Construir proyección paginada por tienda, canal y revisión con atributos públicos y políticas de disponibilidad. Medir antes de decidir si se amplía PostgreSQL o se adopta un motor especializado.
2. En Client, exponer términos, reglas de relevancia y bloques de artículos relacionados con simulación sobre publicaciones activas. Storefront consume resultados, facetas y sugerencias con filtros saneados, enlaces pertinentes y métricas de búsqueda sujetas a EC-F2-21. Mantener la búsqueda básica mientras se construye el nuevo índice y cambiar alias sólo tras comparar recuentos y documentos.
3. Para el corte de vitrina, probar filtrado por atributo, paginado estable, retiro de datos y reconstrucción después de un evento perdido. En sus ampliaciones probar sinónimos, inventario reservable y multitema. Registrar consultas de referencia, latencia y aislamiento con el mismo producto publicado de manera diferente en dos tiendas.

### EC-F2-07 · Perfiles y tarifas de despacho

**Entrada** · EC-F2-03, EC-F2-04 y contrato de despacho F1.

1. Modelar `ShippingProfile`, `PackageType` y reglas por zona, peso, distancia, monto y ubicación. Persistir `ShippingQuote` con importe en unidades menores, plazo, moneda, fuente, elegibilidad y expiración. Resolver reglas locales primero según la configuración y usar el puerto de carrier sólo con cobertura demostrada. Conservar en la cotización la regla de respaldo si se utiliza.
2. Implementar en Client configuración de perfiles, pesos y tiempos, simulador de cotización y diagnóstico por conexión. Storefront muestra método, importe y plazo confirmables y Server vuelve a validar al aceptar checkout y exige aceptación de una recotización que cambie el total. Migrar la tarifa F1 de cada zona a un perfil fijo y comparar resultados antes de activarlo.
3. Verificar límites de peso y geometría, paquete sobredimensionado, timeout, cobertura ausente, fecha de corte y expiración concurrente. Probar que el precio de un pedido anterior se preserva tras recotizar uno nuevo. Para producción con carrier, registrar material de sandbox y validación por cuenta/origen/destino.

### EC-F2-08 · Fulfillment parcial y entrega local

**Entrada** · EC-F2-03 y EC-F2-07.

1. Evolucionar preparación F1 a `FulfillmentGroup` con modalidad, ubicación, ventana y estado. Modelar `Package` y sus líneas con cantidad y tracking. Validar que la suma de cantidades despachadas, retiradas o canceladas no exceda el compromiso por línea. En checkout, cotizar grupos mixtos y guardar su desglose e impuestos según reglas confirmadas.
2. Agregar en Server acciones de planificar, preparar, despachar, entregar, marcar retiro listo y gestionar incidentes. En Client, presentar grupos y evidencia por paquete, con acciones en su origen. Storefront muestra opciones y estado por parte y recibe avisos deduplicados. Migrar una preparación F1 a grupo único con su referencia histórica y conservar lectura compatible.
3. Probar despacho de dos paquetes en orden inverso, retiro con despacho, ventana agotada concurrentemente, anulación de una parte, devolución de una línea y evento tardío de transportista. Conciliar sumas por pedido, estado de la parte, evento y movimiento de stock. Para integración de etiquetas/3PL, abrir EC-E-04.

### EC-F2-09 · Política de checkout

**Entrada** · EC-F2-07 y cotización de F1 estabilizada.

1. Incorporar `CheckoutPolicyRevision` por tienda con límites por variante/pedido, campos de dirección por región, configuración de propina y textos publicados con idioma. Validar totales y elegibilidad de propina en Server. Registrar importes y orden de cálculo, tratamiento fiscal aprobado, política e idioma como instantánea al contratar.
2. Exponer ajuste, vista previa y revisión en Client. En storefront, validar campos para orientar al comprador, mostrar políticas y errores de Server y pedir nueva aceptación al cambiar campos o totales. Adoptar los valores de F1 para las tiendas existentes. Conservar pedidos abiertos y cotizados mediante su revisión y el período de vigencia comprobado.
3. Probar límites por lote, exactitud del redondeo, entradas inválidas, cambio de dirección, contenido de política retirado y fuente de traducción faltante. Habilitar la propina para un comercio después de acordar su tratamiento y comprobar cálculo, conciliación y devolución.

### EC-F2-10 · Cuenta de comprador y recompra

**Entrada** · EC-F2-01 y compra invitada y acceso seguro F1.

1. Implementar identidad de comprador, `CustomerStoreAccount`, desafío de acceso y sesiones revocables por tienda. El acceso por correo verifica posesión con token de un solo uso y vigencia, protección contra intentos y respuestas que eviten enumeración. Vincular un histórico de invitado únicamente mediante el mecanismo de verificación y la política de retención aplicables. Mantener separado del acceso del personal.
2. En storefront, presentar perfil, direcciones, historial y recopiar artículos de recompra en una cotización vigente. Usar acciones separadas para actualizar dirección personal y datos históricos del pedido. Exponer en Client estados de cuenta y acciones de soporte autorizadas con auditoría. Preparar el acceso de postventa que usa EC-F2-17. Migrar contactos F1 como registros verificables y permitir que el invitado siga comprando.
3. Probar invitado que reclama un pedido, dirección nueva, correo cambiado, sesión revocada, token caducado/repetido, producto retirado al recomprar y ausencia de pedidos de otra tienda con el mismo correo. El caso se ejecuta desde el enlace recibido hasta la recuperación de estado.

### EC-F2-11 · Segmentación y clientes

**Entrada** · EC-F2-10 y reglas de consentimiento F1.

1. Añadir `CustomerTag`, `CustomerSegmentRevision`, esquema tipado de predicados, membresía paginada, jobs de importación y exportación. Limitar la edición de segmentos a predicados del catálogo validado. Aplicar por ámbito origen, normalización, identidad externa y regla de deduplicación. Si hay conflicto de consentimiento, conservar evidencia y exigir resolución según política.
2. En Client, crear simulación de segmento, conteo y previsualización de CSV con resultados por fila. Entregar exportaciones de vigencia limitada a operadores autorizados, con columnas por alcance y sin fórmulas CSV ejecutables. Alimentar campañas con un segmento candidato y revalidar consentimiento al enviar. Exponer en storefront la actualización y revocación de preferencias donde corresponda.
3. Probar imports repetidos, cambio de membresía tras una venta, perfiles con encuentros de identidades, baja concurrente, solicitud de exportación con permiso revocado, columnas no autorizadas y grandes segmentos. Registrar reconciliación de registros aceptados, rechazados y excluidos.

### EC-F2-12 · Promociones combinables

**Entrada** · EC-F2-04, EC-F2-09 y EC-F2-11 para descuentos por segmentos.

1. Añadir campaña y revisión, cupón, regla por producto/pedido/envío, elegibilidad y límite de redenciones por tienda y comprador. Definir orden determinista y matriz de combinación, porcentaje/cantidad, mínimo y reglas de «compra X, recibe Y». Aplicar la política al motor F1 con importes menores, asignación por línea y redondeo determinista. Reservar y materializar el uso de cupón con transacciones e idempotencia.
2. Implementar en Client editor de reglas, vigencia, previsualización de precio final y motivo de rechazo. Storefront aplica o quita código y recibe desglose de Server. Guardar la campaña, montos asignados y moneda en las líneas. La devolución utiliza ese desglose para evitar saldo excedente. Migrar ofertas F1 como precio de catálogo y habilitar promociones por tienda con su propia versión.
3. Probar uso máximo concurrente, combinación prohibida, cupón expirado entre cotizaciones, promociones con desajuste de centavos, devolución de una línea promocionada y segmento cambiado. Comparar totales con carrito F1 sin promoción y mantener porcentajes y montos de pedidos históricos.

### EC-F2-13 · Tarjetas de regalo y bundles

**Entrada** · EC-F2-02, EC-F2-03 y EC-F2-12. El piloto de saldo prepago exige revisión contable y comercial antes de emitir valor real.

1. Crear `GiftCard` con código protegido y `GiftCardLedgerEntry` por tienda y moneda, con movimientos de emisión, reserva, redención, liberación y devolución. Almacenar códigos como secretos recuperables sólo según el flujo de entrega acordado y validar por una representación segura. Implementar abono parcial y pago alojado por diferencia, con revisión de política de devolución y conciliación separada del ingreso de ventas.
2. Crear `BundleDefinitionRevision` con SKUs y cantidades por componente. Calcular disponibilidad por capacidad del componente limitante. Reservar todos los componentes en una transacción, fijar composición por línea y devolver/reposicionar los componentes según recepción inspeccionada. Conservar el precio y el desglose fiscal de la compra.
3. En Client, operar emisión, saldos y composición por revisión. En storefront, mostrar el bundle y la aplicación de valor como medio diferenciado. Añadir el esquema con colecciones vacías para tiendas F1 y probar dos redenciones sobre el último saldo, una compra exactamente cubierta, el fallo del PSP por diferencia, dos bundles que compiten por un componente y devoluciones parciales con el registro contable correcto.

### EC-F2-14 · Métodos alternativos y captura

**Entrada** · EC-F2-09 y adaptador de pago F1 calificado.

1. Por modalidad, declarar contrato de estados y operaciones observadas de autorización, captura, anulación, vencimiento, reembolso o transferencia. Extender `PaymentAttempt` y comandos del agregado con tipos, importe autorizable y ventana confirmada. Transferencia exige referencia y reconciliación contra una fuente de abono o comprobación humana autorizada. Las billeteras se incorporan bajo el contrato de un proveedor habilitado.
2. En Client, habilitar métodos verificados, mostrar referencias y abrir una acción explícita de captura o revisión. Storefront muestra opciones disponibles, fecha límite o rechazo con reanudación. Mantener los intentos históricos con su método alojado y observador original. Confirmar qué hecho activa la preparación en cada modalidad y proteger el comando con la política de riesgo aplicable.
3. Ejecutar caso pago autorizado y captura, expiración, intento duplicado, estado remoto incierto, cancelación mientras llega una captura y abono tardío de transferencia. Probar que el comprobante del comprador mantiene el abono pendiente hasta una verificación autorizada. Registrar prueba por conexión, medio, capacidad y ambiente, incluida liquidación.

### EC-F2-15 · Riesgo y disputas

**Entrada** · EC-F2-14 y conciliación F1.

1. Modelar `RiskReview`, `Dispute` y evidencias privadas por pago y cuenta. Consumir los hechos documentados del proveedor con firma o consulta verificable, deduplicación y orden de estado. Las fuentes desconocidas se muestran como desconocidas. Separar riesgo, decisión de preparación y resultados financieros de la disputa. Registrar plazos, importe, fees y decisión final como parte de la conciliación aplicable.
2. En Client, implementar bandeja con filtros, estado de revisión manual, motivos y envío de evidencia sólo para el flujo autorizado por PSP. Descargar adjuntos con controles de ámbito y vigencia. En storefront, mostrar estados permitidos del pedido sin publicar señales internas de riesgo. Adoptar pagos previos con fuente de riesgo sin observar.
3. Probar aviso duplicado, cancelación/fulfillment concurrentes con revisión, carga de evidencia, expiración y liquidación con contracargo ajustado. Los movimientos de stock operan mediante la decisión de postventa. Un resultado comercial de protección se habilita en EC-E-03 tras verificar elegibilidad.

### EC-F2-16 · Borradores, edición y exportación de órdenes

**Entrada** · EC-F2-08, EC-F2-12 y EC-F2-14.

1. Añadir `DraftOrder` y revisiones con comprador, líneas, condiciones y token de enlace por tienda, revocable y de vigencia limitada. Pasar de borrador a checkout por transacción de cotización y reserva de F1 y convertirlo una vez con recibo. Registrar revisión de pedido y un cálculo de diferencia con autorización explícita de cargos, créditos, disponibilidad y preparación comprometida.
2. En Client, editar borrador y compartir enlace, explicar antes de aplicar el delta de una edición y mostrar estados de autorización de cobro/reembolso. Agregar exportación asíncrona con filtros congelados, formato y auditoría. En storefront, el enlace muestra el detalle validado y revoca otras sesiones cuando corresponda. Pedir confirmación ante cambios de precio o cobertura.
3. Mantener la orden F1 como revisión inicial y no recalcular su neto previo. Probar dos redenciones de enlace, borrador vencido, SKU agotado tras emitir vínculo, edición durante preparación parcial, fallo de cobro de diferencia y exportación delimitada frente a cambio de permisos. Conciliar documento, pedido y pagos resultantes.

### EC-F2-17 · Devolución de autoservicio y cambios

**Entrada** · EC-F2-08, EC-F2-10, EC-F2-12 y EC-F2-14.

1. Extender la devolución por líneas de F1 con `ReturnRequest`, versión de política, motivos y estados solicitado, resuelto, en tránsito, recibido e inspeccionado. Modelar reposición y diferencia por reemplazo como acciones explícitas con reserva propia y recibo de reembolso. Calcular la elegibilidad con las líneas entregadas y cantidades ya reclamadas en transacción.
2. En storefront, habilitar solicitud y seguimiento para el comprador verificado. Client permite aprobar o declinar motivadamente y gestionar recepción, decisión de reposición, reemplazo y ajustes. Mantener el mecanismo de devoluciones operativas de F1 y su historial. Cargar políticas vigentes por tienda con ruta de atención aplicable a órdenes anteriores.
3. Probar solicitudes simultáneas para la misma línea, reingreso repetido, inspección de unidad dañada, reemplazo agotado, devolución parcial con promoción, notificación tardía y plazo límite. Conciliar cantidad disponible, reembolso autorizado y registrado, documento fiscal aplicable y estados terminales del pedido.

### EC-F2-18 · POS y atención omnicanal

**Entrada** · EC-F2-03, EC-F2-08, EC-F2-12 y EC-F2-17.

1. Extender el contrato común de inventario con contexto explícito de canal y ubicación. Enlazar ventas, órdenes, retiro y devolución por referencias de origen dentro del negocio. Los reportes consumen hechos por canal. Revisar los casos de uso POS y sus recibos actuales antes de agregar acciones, proyectar sólo los clientes asociados de forma autorizada y conservar semántica de Caja y `Sale` histórica.
2. En Client, dar al personal de su local acceso a retiro, cambios entre canales y descuentos de alcance local. Las acciones vuelven a verificar pertenencia del local y permisos durante la escritura. Storefront informa estados de retiro y cambios derivados del flujo común. Backfill del canal y la ubicación a partir de origen comprobable, dejando un estado histórico cuando el dato no existe.
3. Ejecutar última unidad entre POS y web, retiro abonado por PSP, devolución/cambio de la compra web desde POS y dos tiendas del mismo comercio si el corte lo habilita. Verificar que un operador de otra ubicación o negocio no resuelve el movimiento. Comparar reportes y documentos con ventas históricas. La validación de hardware o venta sin red va en EC-E-06.

### EC-F2-19 · Campañas y suscripciones

**Entrada** · EC-F2-11 y notificaciones de transacción F1.

1. Crear `MarketingCampaign`, `MarketingTemplateRevision`, `ConsentRecord` y `MarketingDelivery` por tienda, propósito y canal. Registrar evidencia de opt-in y baja, remitente autorizado, segmento y recuento candidato. Revalidar contacto, consentimiento y frecuencia antes de cada envío. Usar cola durable con límites y recibos/eventos por proveedor.
2. En Client, agregar editor de campaña, envío de prueba al destinatario controlado, revisión de lista, habilitación y pausa. Storefront presenta formulario y preferencias de contacto, con origen, política y acción de baja. Preservar los hechos de notificaciones F1. Migrar consentimientos con evidencia suficiente. Las demás preferencias esperan acreditación antes del uso promocional.
3. Probar formulario, suscripción, envío a fixture permitido, baja mientras el lote espera, rebote, proveedor caído y reintento duplicado. La salida en email, SMS o WhatsApp requiere las pruebas exactas de remitente, cuenta, plantilla, zona y propósito del proveedor. Se pueden activar canales uno a uno.

### EC-F2-20 · Recuperación y automatización de retención

**Entrada** · EC-F2-10 y EC-F2-19.

1. Consumir hechos de checkout iniciado/inactivo, compra confirmada, expiración y consentimiento. Añadir `MarketingSequenceRevision`, `ScheduledMarketingStep` y reglas de cancelación por compra, baja, derecho de datos, frecuencia, pausa y período de silencio. Deduplicar por tienda, automatización, carrito y paso. Volver a verificar el estado al ejecutar.
2. Emitir enlaces de recuperación acotados por tienda y vigencia. Storefront recotiza y aplica las reglas de inventario, descuento y envío vigentes al reabrir. En Client, habilitar las secuencias, revisar su calendario, mirar métricas de entrega y atribución y efectuar pausa o baja. Incorporar un modo de simulación antes del primer envío de una tienda.
3. Probar abandono, compra justo al enviar, consentimiento revocado, enlace expirado, reintento tras respuesta incierta y límites por audiencia. Históricos importados y carritos de pruebas usan origen distinguible y quedan excluidos de recuperación operativa según la política revisada. Las reglas transversales avanzadas dependen de EC-F3-12.

### EC-F2-21 · Medición consentida

**Entrada** · EC-F2-01, consentimiento F1 y EC-F2-19 para preferencias multicanal.

1. Versionar `CustomerEvent` con tipo, versión, tienda, sesión seudónima, origen, tiempo y estado de consentimiento. Mantener registro de compra del Server como origen para importes y deduplicar mediciones del cliente contra su correlación. Aceptar sólo nombres y campos permitidos con rate limit y medidas de retención. Propagar la baja a envíos opcionales y destinos que la admitan.
2. En Client, publicar por tienda un catálogo de destinos permitidos con propósito, scopes y estado de entrega. Storefront inicializa tracking opcional tras consentimiento, maneja revocación y conserva funciones de compra. Añadir tablas y configuración sin destinos activos como valor inicial. Usar un conector aprobado para la primera integración de pixel antes de considerar más extensiones.
3. Probar eventos antes y después de consentir/retirar, bloqueo de un destino, login o cambio de host, carrito invitado y pedido pagado repetido. Reconciliar el evento de compra y comprobar que en Proveedor A no aparecen cuerpos ni eventos de Tienda B. Registrar los datos autorizados y resultados de retención.

### EC-F2-22 · Informes y atribución

**Entrada** · EC-F2-18, EC-F2-20 y EC-F2-21. El primer informe puede limitarse a fuentes que ya emitan datos comprobados.

1. Documentar grano, fórmula, fuente, zona horaria, moneda y período para venta bruta/neta, pagos, conversión, valor medio, devoluciones, inventario, cohortes y atribución. Separar hechos de dinero, operación y sesiones consentidas. Proyectar eventos con deduplicación, checkpoint y actualización por datos tardíos en `ReportFact` o vistas existentes. Efectuar reconciliación con pedidos y PSP por tienda y día.
2. En Client, implementar vista paginada, comparaciones, filtros y exportación con estimación de tamaño. Mostrar cobertura, estado pendiente y 0 comprobado de manera distinta. Aplicar las reglas de autorización a exploración, exportación y descargas. Migrar sólo los históricos con origen y zona explícitos y mantener los reportes de F1 durante la comparación.
3. Usar ventas fixtures con descuentos, impuestos, envíos, devoluciones y moneda separada, y comprobar fórmulas y documentos correspondientes. Medir plan de consultas, tiempo de backfill y atraso de lecturas por volumen. Verificar revocación de permisos y una fuente demorada de PSP. Un cambio de regla contable requiere especificación y revisión con Finanzas.

### EC-F2-23 · Canales externos y feeds

**Entrada** · EC-F2-04, EC-F2-07 y EC-F2-18. Para medición externa, EC-F2-21.

1. Calificar un conector por vez con su documentación de cuenta, catálogo, formato, país y políticas. Crear `SalesChannelConnection`, `ChannelListing`, correspondencia de identificadores y una cola para alta, reemplazo y baja. Proyectar sólo ofertas activas y atributos requeridos, con versionado, precio/stock vigentes, paginado de feeds y límites por canal.
2. En Client, publicar/retirar por canal, sacar muestras, ver rechazos específicos y revocar una conexión. Si el canal admite pedidos, comprobar la cuenta, deduplicar evento y orden remota, fijar el origen e invocar la autoridad de inventario y el flujo de fulfillment acordado. La publicación nueva exige revisión por catálogo y permisos. El storefront conserva su propio flujo y puede atribuir el origen verificado visible.
3. Probar actualización fuera de orden, agotamiento de cuota, SKU retirado, credencial rotada, webhook duplicado, precio distinto y devolución externa cuando corresponda. Conciliar artículos, pedidos y stock que aparecen en ambos lados y cerrar con caída/salida del conector sin afectar ventas propias. Habilitar por alcance de cuenta y país probado.

### EC-F2-24 · Migración y corte

**Entrada** · Cierre de F1 y tickets F2 que vaya a usar el comercio. EC-F2-04 y EC-F2-11 se aplican a sus respectivos dominios.

1. Añadir `MigrationRun`, checksum de manifiesto, staging y `ExternalIdentityMap` por tienda, sistema y entidad. Importar por orden de dependencia catálogo/medios, clientes y consentimiento acreditado, saldos, redirecciones y pedidos históricos. Un pedido histórico representa datos de referencia. Stock, dinero y avisos reciben sólo los efectos seleccionados para el corte. Documentar conversiones de moneda, descuentos, fechas e información ausente.
2. Desde Client, ofrecer simulación, resultados por fila, selección de lote, observación tras aplicar y vía de resolución para cruces ya existentes. En storefront probar enlaces de dominios y slugs, activar el acceso del comprador por verificación y mantener la trazabilidad de pedidos importados. Los archivos se exportan de modo autorizado, cifrado y con retención definida.
3. Ensayar una migración de dos tiendas con recuentos, claves, totales, saldo, consentimientos y reportes. Planificar corte incremental con delta y fuentes congeladas, publicación de dominio, libro de pendientes y reversión del dominio o acceso cuando haya divergencias. Confirmar destino de escrituras y cobros que ocurran después del corte y registrar cierre sin duplicados.

## F3 · Mercados y extensibilidad

F3 se divide en tres carriles. Mercados abre el localizador y los impuestos antes de aprobar B2B. La extensión comienza con API, eventos y control de instalaciones. Opciones de compra pueden avanzar sobre el catálogo, los pagos y la política tributaria de los mercados habilitados. Un carril puede cerrar su primer caso sin esperar la paridad de los demás.

| Ticket | Fila de matriz | Entrega |
| --- | --- | --- |
| EC-F3-01 | MKTG-01 | Mercado, catálogo y elegibilidad |
| EC-F3-02 | MKTG-02 | Idiomas, URLs y moneda |
| EC-F3-03 | TAX-02 | Impuesto, exenciones y arancel |
| EC-F3-04 | B2B-01 | Empresa, sedes y precios mayoristas |
| EC-F3-05 | B2B-02 | Compras a plazo y pagos por etapas |
| EC-F3-06 | CAT-08 | Digital, preventa, prueba y suscripción |
| EC-F3-07 | EXT-01 | APIs versionadas y alcances de integrador |
| EC-F3-08 | EXT-02 | Suscripciones y entrega de eventos |
| EC-F3-09 | EXT-04 | Instalación y revocación de extensiones |
| EC-F3-10 | WEB-08 | Frontends headless y extensiones de tema |
| EC-F3-11 | CHK-05 | Puntos de extensión del checkout |
| EC-F3-12 | EXT-03 | Automatizaciones comerciales controladas |
| EC-F3-13 | CHN-02 | Marketplaces y compra embebida |

### EC-F3-01 · Mercados y catálogo

**Entrada** · EC-F2-03, EC-F2-04 y EC-F2-23.

1. Definir `Market` con tienda, territorios, tipo, destinos, moneda/idioma base y publicación. Añadir `MarketCatalogRevision` y reglas deterministas de precio, visibilidad y stock vendible usando listados y ubicaciones autorizados. Resolver mercado por host y destino comprobado, aplicarlo a cotización, reserva y snapshots. Una selección de interfaz se vuelve elegible al validar dirección y sesión.
2. Implementar en Client una comparación entre mercado borrador y activo, simulación de cobertura, publicación y reversión. Storefront recibe contexto de mercado en la proyección y tiene selector explícito o destino reconocido. Ampliar cache key de F1 a mercado/revisión y limitar respuestas privadas. Migrar cada tienda a un mercado primario derivado de su configuración vigente.
3. Probar una tienda con dos mercados y otra con el mismo SKU, catálogo retirado, dirección incompatible y compra con cambio de mercado. Verificar que cotización previa, reporte y devolución ya confirmados mantienen su contexto. Sólo abrir un nuevo mercado productivo tras aprobar medios, tributación, entregas y atención de ese destino.

### EC-F3-02 · Localización y moneda

**Entrada** · EC-F3-01 y EC-F2-05.

1. Modelar traducciones versionadas de producto, página, ruta, checkout y correos con estado de publicación y lógica de fallback aprobada. Identificar dominios/rutas localizadas y reglas de precedencia. Introducir `CurrencyQuote` con origen, vigencia, redondeo y monedas de catálogo, presentación, cobro y liquidación cuando correspondan. Registrar referencias de conversión y elegibilidad por PSP.
2. Construir en Client panel de cobertura de traducción, simulación de precios localizados y estado de dominios. Storefront renderiza idioma y moneda correspondientes, canónicos y `hreflang` recíprocos sólo para equivalentes publicados y sitemap por dominio. Los precios aceptados se crean desde Server según revisión, moneda y método habilitado. Preservar IDs, slugs anteriores y orden histórica con valores canónicos.
3. Probar con dos locales, rutas antiguas, cambio de moneda que exige recotizar, tipo de cambio vencido o ausente, moneda de liquidación distinta y devolución sin recalcular el histórico. Medir invalidación de proyecciones al cambiar idioma o precios. Validar cada moneda y método ante el PSP del comercio.

### EC-F3-03 · Impuesto y arancel por mercado

**Entrada** · EC-F3-01 y EC-F3-02, con política y respaldo fiscal del mercado elegido.

1. Confirmar con el comercio quién emite, qué evidencia de exención acepta, origen de bienes, clasificaciones, importador y condiciones de entrega. Modelar `TaxProfileRevision` y `TaxQuote`/componentes por línea y envío, jurisdicción, monto, moneda, base, revisión y evidencia. Implementar versión local y conector de cálculo o emisión sólo para los carriles comprobados.
2. Definir cómo tratar precios con impuestos incluidos, promociones, reembolsos parciales y aranceles en la cotización final. En Client, activar régimen por mercado, revisar documento y gestionar excepciones con permisos. En storefront, desglosar cálculo confirmado y cuándo se pagan importes asociados al despacho. Migrar F1 a un régimen inicial y conservar snapshots y documentos por su revisión histórica.
3. Con casos del comercio, reconciliar cotización, documento y devolución para venta normal, exenta, con rebaja, con arancel y sin respuesta del proveedor. Probar cambios de régimen con órdenes abiertas. Activar un país sólo con resultados de la misma modalidad, reglas del responsable fiscal y procedimiento ante divergencia.

### EC-F3-04 · Empresas y catálogos mayoristas

**Entrada** · EC-F3-01, EC-F2-10 y EC-F2-12.

1. Modelar `BuyerCompany`, `CompanyLocation`, vínculo de contacto, acción autorizada, `B2BCatalogRevision` y precios por tramo con mínimos, máximos e incrementos. Vincular empresa compradora al comercio vendedor y adjudicar el ámbito desde identidad verificada y sede autorizada. Validar precios y cantidades en Server, incluidas combinaciones con promociones permitidas.
2. En Client, habilitar alta, invitación, límites, asignación de catálogo y vista previa por sede. En storefront, el comprador elige entre las sedes verificadas y consulta su catálogo privado y reglas de cantidad. Mantener proyecciones y caché B2B separadas del ámbito D2C público. Añadir el nuevo canal por tienda con membresías inicialmente vacías.
3. Probar escalones de cantidad, comprador con dos sedes, retiro de asignación entre cotización y compra, autorización de contacto expirada y relación de empresa de otra tienda. Verificar que CDN y sesiones invitadas entregan exclusivamente precios públicos y que las órdenes D2C siguen cotizando por su carril.

### EC-F3-05 · Pedidos a plazo y pagos por etapas

**Entrada** · EC-F3-03, EC-F3-04, EC-F2-14 y EC-F2-16.

1. Modelar `B2BPaymentTermRevision`, número de OC, cuota/anticipo, `PayableInstallment`, aplicación de pago y estado de saldo. Especificar reglas de aceptación de pedido, crédito y liberación de fulfillment. Ejecutar movimientos por intención y validar exposición, moneda y vencimiento. Resolver la duplicidad de OC según política de cada cliente y sede.
2. Implementar en Client revisión de borradores, aprobación comercial, conciliación de anticipos y saldo, vencimientos y cobro de diferencias. En storefront, añadir lista de pedido rápido y recompra recalculada, envío a aprobación, plazos y abono. Mantener pedidos confirmados con términos originales al editar una política y aprovechar los recibos de captura de EC-F2-14.
3. Verificar orden por OC repetida, crédito simultáneo contra el límite, pago parcial/repetido/tardío, varias entregas y cancelación con anticipo. Conciliar pedidos, cobros y documentos. Autorizar una condición comercial nueva sólo tras acordar responsabilidades y demostrar seguimiento, vencimiento y recuperación.

### EC-F3-06 · Digital, preventa, prueba y suscripción

**Entrada** · EC-F2-04, EC-F2-13, EC-F2-14, EC-F2-17 y EC-F3-03 en los mercados que se habiliten.

1. Añadir un tipo de compra explícito por variante y `PurchasePlanRevision`, con oferta física F1 como migración inicial. Primer corte digital con `DigitalEntitlement` y almacenamiento privado, salida tras pago confirmado, vencimiento, revocación por devolución y descarga verificada por tienda/orden. En Client registrar archivo y vigencia, y en storefront exponer el acceso en la cuenta o enlace protegido.
2. Segundo corte de preventa/prueba con cupo, fecha de despacho o fin de prueba, política de reserva, autorización y cobro posterior según medio. Fijar en checkout la política aceptada, fecha y cancelación. En Client mostrar cupo y excepciones, con transición de compromiso y confirmación cuando la modalidad lo permita.
3. Tercer corte con `SubscriptionAgreement` y `BillingCycle`, referencias del PSP tokenizado autorizado, frecuencia, renovación, pausa, cancelación, reintento y alerta. Registrar contrato y prueba de consentimiento, conservar importes por ciclo y exponer gestión en ambas superficies. Integrar renovaciones con stock, cumplimiento y fiscalización.
4. Cerrar cada corte por separado con acceso fuera de ámbito y expiración, carrera de cupo y vencimiento, renovación idempotente y estado incierto, devolución y calidad del mensaje al cliente. Calificar explícitamente combinaciones con bundle, promociones, pagos diferidos y mercados. Activar sólo las que tengan contrato y pruebas propias.

### EC-F3-07 · Superficies API

**Entrada** · Contratos F1 estables y EC-F2-01. La primera API puede exponer un subconjunto comprobado.

1. Inventariar operaciones públicas, de comprador y de integrador. Diseñar OpenAPI versionado con DTOs de proyección, paginación por cursor, límites, precondiciones, errores e idempotencia. Reusar los casos de uso de dominio. Agregar identidad de integración y registro de grants por tienda, actor, recursos, acciones, expiración y revisión.
2. Implementar autenticación, rotación, revocación y cuota por tienda/credencial y clase de operación. Las credenciales públicas limitan acceso a proyecciones. Las acciones de cuenta usan la sesión verificada y scopes propios. En Client, permitir gestión de tokens con presentación acotada y auditada y consultar uso. Mantener los contratos HTTP internos de F1/F2 mediante adapters de versión.
3. Publicar ejemplos reproducibles con datos sintéticos, verificar schemas y planes de consulta y probar un integrador con permisos insuficientes, cursor de otra tienda, límite excedido y token revocado. Mantener calendario de compatibilidad y prueba de cliente vigente y anterior por cambio de versión.

### EC-F3-08 · Eventos y webhooks de salida

**Entrada** · EC-F3-07 y outbox F1 con recuperación comprobada.

1. Definir catálogo de `IntegrationEvent` versionado, evento mínimo, filtros y `WebhookSubscription`, `WebhookDelivery` con historial y clave deduplicable. Validar destinos autorizados y control del receptor, referencias por tienda y secretos rotables para firma. Aplicar límites de frecuencia, tiempo e intentos. Registrar carga útil mínima y política de retención.
2. Integrar worker desde el outbox sin bloquear la orden confirmada. Habilitar por tipo de evento, manejar alta/baja, reintentos, cola de fallas y reentrega explícita desde Client con comprobación de la suscripción activa. Exponer cursor de reconciliación y pruebas en modo sandbox para el integrador. Migrar suscripciones vacías y permitir consumo de versiones aprobadas durante transición.
3. Simular destinos que responden éxito, caen o tardan, reentrega de evento ya aplicado, desorden por negocio y revocación concurrente. Registrar persistencia y recuperación tras reiniciar worker. Probar destinos restringidos, firma/rotación y ausencia de datos de otra tienda en cuerpo o log.

### EC-F3-09 · Instalación de extensiones

**Entrada** · EC-F3-07 y EC-F3-08.

1. Crear `ExtensionManifestRevision`, `ExtensionInstallation` y `ExtensionGrant`. Un manifiesto define versión, superficies permitidas, API, datos, conexiones, scopes y política de actualización. Validar compatibilidad y el propósito de cada scope al instalar. Persistir auditoría y delegar a la misma autorización por tienda de la API.
2. En Client, mostrar revisión de cambios de permiso, activar, pausar, rotar, desinstalar y ver estado del conector. Definir slots de UI y componentes permitidos en admin, storefront y cuenta. Aislar contenido de terceros, fijar las capacidades del cargador y revocar credenciales, jobs y webhooks al quitar una instalación. Mantener un job de exportación/borrado acordado con el responsable de datos.
3. Probar instalación repetida, actualización que amplía permisos, revocación durante procesamiento, fallo de extensión y tienda no autorizada. Verificar el regreso a superficie base. La apertura a integradores públicos requiere modelo de soporte y publicación aprobado tras el piloto con una extensión propia.

### EC-F3-10 · Headless y tema extensible

**Entrada** · EC-F2-05, EC-F3-07 y EC-F3-09.

1. Documentar consultas y mutaciones útiles de catálogo y carrito por mercado, con tokens limitados, referencias de sesión compatibles y transferencia a checkout canónico verificado. Incorporar paquetes de bloques con schema, versión y previsualización desde el editor de Client. Los bloques reciben datos de su slot por proyección y entregan markup permitido.
2. Implementar un storefront de demostración con la API de integrador y el stack de Nodia. Medir SSR/prerender, caché por host/mercado, SEO, accesibilidad y errores de sesión. Introducir registro de frontend por tienda y dominio con verificación. Migrar temas existentes al esquema de bloques base sin exigir una instalación adicional.
3. Demostrar catálogo, carrito compartido por su transferencia autorizada, compra desde la experiencia alternativa, desactivación de bloque sin afectar navegación y cierre de credenciales. Probar accesos cruzados, upgrade de esquema, retirada de una ruta y límite de API. Las vías de distribución de temas se evalúan en EC-E-01.

### EC-F3-11 · Extensiones de checkout

**Entrada** · EC-F2-09, EC-F3-07 y EC-F3-09.

1. Definir un catálogo inicial de slots y reglas, por ejemplo información adicional, aviso de despacho y contenido de agradecimiento. Agregar `CheckoutExtensionConfigRevision` y schema versionado de cada entrada o acción. Validar en Server datos, permiso de instalación y tope de tiempo. Las reglas de precios y elegibilidad se ejecutan con los casos de uso de cotización y tienen un resultado observable.
2. En Client, probar, publicar, apagar o revertir la configuración de una tienda con vista previa. En storefront, cargar los slots compatibles con controles de accesibilidad, consentimiento y datos permitidos. Extender snapshot de cotización con el contrato de la extensión que intervino. Poscompra con cambio monetario usa una nueva aprobación y el carril de cobro válido.
3. Verificar entrada inválida, extensión lenta, configuración revocada mientras se paga, versión anterior, entrega posterior y bloqueo de acceso a datos de otra tienda. Ensayar recuperación al checkout base durante caída. Diferenciar extensiones informativas degradables y reglas obligatorias que exigen un estado de compra comprensible al fallar.

### EC-F3-12 · Automatizaciones comerciales

**Entrada** · EC-F2-20, EC-F3-08 y EC-F3-09.

1. Añadir `WorkflowRevision`, `WorkflowRun` y acciones con catálogo, schemas, permisos y alcance. Reusar outbox para disparadores de catálogo, postventa, cumplimiento o riesgo. Definir condiciones tipadas, simulación con eventos sintéticos, límite de ejecución, prevención de ciclos y deduplicación por evento, paso y revisión.
2. En Client, editar y versionar flujo, indicar impacto, simular y activar con permisos. En Server, volver a verificar política al ejecutar y registrar resultado, excepción, pausas y reanudaciones. Las acciones remotas trabajan con intentos durables y destinos homologados. Mantener las secuencias existentes de F2. Migrarlas sólo mediante correspondencia y comparación de resultados.
3. Ejecutar disparador repetido o tardío, acción demorada, revocación del actor o instalación, caída en la mitad y cambio de revisión. Verificar rastro, recuperación, aislamiento y tasa máxima por tienda. Cada acción comercial usa los permisos y precondiciones del caso de uso existente.

### EC-F3-13 · Marketplace y compra embebida

**Entrada** · EC-F2-23 y EC-F3-07 a EC-F3-09. Aplicar EC-F3-01 cuando el conector opere por mercados.

1. Seleccionar una integración con documentación de cuenta, mercados, impuestos, envío, autorización y devolución. Extender `SalesChannelConnection` y `ExternalIdentityMap` con productos, órdenes, pagos y ubicaciones remotos. Conservar deduplicación desde feed hasta facturación y adaptar pedido al mismo inventario. Diseñar un embed limitado a oferta y dominio autorizado que derive a la URL canónica de compra.
2. En Client, configurar venta y mapeos, detectar rechazos, devoluciones, comisiones o disputas y suspender la sincronización. Storefront preserva la atribución validada y continúa el checkout propio cuando corresponde. Importar balances y órdenes previas sólo mediante manifiesto revisado y conciliación por corte acordado. Mantener estado honesto de qué medio acreditó fondos.
3. Demostrar actualización, pedido externo, medios atribuibles, devolución/tracking y consulta del embed en navegador con restricciones de sesión. Probar evento de otra cuenta, suspensión con pedido en curso, import repetido y recalificación de permisos. Homologar cada marketplace y modo de venta para el comercio y país donde se activa.

## E · Expedientes de ecosistema

Las capacidades E se califican por caso comercial y proveedor. Abrir el expediente una vez que el responsable del comercio documente demanda y el ticket base disponga de contratos de prueba. Cada expediente registra un resultado individual por combinación de proveedor, cuenta, tienda, país, modalidad y ambiente.

Entregar el expediente con los siguientes pasos en orden:

1. Registrar la tarea, proveedor y respaldo primario vigente con fecha, versión, disponibilidad por país y condiciones de acceso. Identificar contrato, costo, responsable del comercio y del soporte, y evidencia aceptada por el área competente. Registrar con precisión lo que se puede observar y lo que el proveedor declara sin prueba propia.
2. Especificar la integración por puerto y efectos. Incluir dirección de datos, campos, propósito, consentimiento y retención cuando aplique, secretos, permisos, autoridad de saldos/catálogo/orden, claves de deduplicación, plazos y recuperación. Delimitar qué se muestra en Client y storefront, incluyendo estados inciertos y mecanismo de desactivación. Documentar migración y salida.
3. Ejecutar con datos sintéticos el intercambio exacto, aislamiento por tienda, revocación y conciliación de fallas. Medir incidentes y costos relevantes. Para la primera ejecución productiva, registrar autorización del comercio, credenciales habilitadas, casos exitosos y adversos, observabilidad y reversión. El expediente puede cerrar como elegible, limitado, bloqueado o descartado, con alcance y próximas comprobaciones. La activación productiva se concede a las capacidades verificadas por el circuito que aplica al proveedor.

| Ticket | Fila de matriz | Expediente |
| --- | --- | --- |
| EC-E-01 | WEB-09 | Temas, diseño y edición asistida |
| EC-E-02 | CAT-09 | Sourcing, dropshipping e impresión bajo demanda |
| EC-E-03 | PAY-05 | Pago acelerado, financiación y protección antifraude |
| EC-E-04 | SHP-05 | Etiquetas, 3PL, tarifas y promesas de envío |
| EC-E-05 | MKT-05 | Soporte, confianza, fidelización y adquisición |
| EC-E-06 | POS-03 | Terminales, periféricos y contingencia |
| EC-E-07 | CHN-03 | Redes de distribución, captación y catálogos externos |
| EC-E-08 | MKTG-03 | Comercio de registro y expansión transfronteriza |
| EC-E-09 | OPS-05 | Modelo de plataforma, facturación y suspensión |
| EC-E-10 | EXT-05 | Asistencia comercial y generación de contenido |
| EC-E-11 | EXT-06 | Finanzas, crédito y pago a proveedores |

### EC-E-01 · Temas, diseño y edición asistida

**Entrada** · EC-F2-05 y, para paquetes instalables, EC-F3-09 y EC-F3-10.

1. Comparar paquetes propios versionados y servicio de diseñadores, con licencia, mantenimiento, reventa autorizada, compatibilidad de revisiones y responsabilidad sobre assets. Para un catálogo elegir criterios de elegibilidad de tema, versión, compra, descarga y soporte antes de diseñar la selección en Client.
2. Probar importación del manifiesto y recursos autorizados, vista previa en dos tiendas, rollback, publicación a través del mismo binario, tamaño y accesibilidad. Cliente conserva configuración portable del tema y el storefront resuelve una versión aprobada por tienda. Registrar efecto de retirar un paquete y validar redirecciones del tema anterior.
3. Evaluar asistencia editorial, como la referencia de Canvas, en el expediente EC-E-10. Habilitar distribución o diseño externo tras verificar su cadena de derechos, tema compatible y procedimiento de retiro con contenido exportable.

### EC-E-02 · Sourcing y catálogo de proveedor

**Entrada** · EC-F2-04, EC-F2-08 y EC-F2-23.

1. Abrir un expediente por compra de proveedor, dropshipping o impresión bajo demanda. Verificar vendedor, ubicación, plazos, mínimos, derechos de uso de catálogo, responsabilidades de envío, fabricación, reembolsos y variación de costos. Definir en Server correspondencia de SKU/proveedor por tienda, referencias de pedido externo, inventario/deadline observables y estados de aceptación.
2. Ensayar importación de un SKU, actualización de costo y stock, confirmación de pedido externo y seguimiento. Client expone mapeo, margen observacional, excepciones y pausa, y el storefront muestra fecha y disponibilidad respaldadas. Acordar corte de SKUs existentes, reserva, fallback de disponibilidad, y manejo de pedidos cuando el proveedor cambia su catálogo o se desconecta.
3. Para producción, conciliar costo, liquidación, envío y devolución por pedido, medir rechazos, soporte y plazo. Probar último stock mal informado, pedido cancelado, callback tardío y objeto asociado a otra cuenta. Activar por catálogo y ubicación calificados.

### EC-E-03 · Medios acelerados, financiación y cobertura de riesgo

**Entrada** · EC-F2-14 y EC-F2-15.

1. Separar expediente de wallet o pago acelerado, cuotas bajo un proveedor financiero y cobertura de contracargo. Registrar elegibilidad de cuenta, país, instrumento, costos, contrato del comercio, flujo de identidad y responsabilidades ante rechazos o disputas. Un método rápido utiliza la integración alojada o tokenizada aprobada y sus capacidades observadas.
2. Diseñar el mapeo de capacidad, estado, referencia, moneda, monto, comisión, liquidación y vencimiento sobre `PaymentAttempt`, `Dispute` y conciliación. Client habilita un medio confirmado y muestra excepciones. Storefront sólo presenta modalidades válidas para el carrito y las condiciones que devuelve el proveedor. Mantener método y recibos de operaciones históricas al desactivar.
3. Calificar compra, duplicado/reversión, cuotas y comisión desglosadas, resultado incierto, devolución parcial y disputa según la modalidad. Admitir producción después de constatar liquidación y quién responde al comprador. Para cobertura, exigir evidencia contractual de alcance y resultado cuando aplique.

### EC-E-04 · Etiquetas, 3PL y promesas de envío

**Entrada** · EC-F2-07 y EC-F2-08.

1. Levantar por origen/destino y cuenta acceso a cotización, etiqueta, retiro, seguimiento, anulación y logística inversa. Distinguir etiqueta como documento, envío como obligación y promesa con garantía del transportista. Definir referencia e idempotencia por `FulfillmentGroup`, paquete y conexión y determinar qué identifica la cuenta del evento.
2. Ensayar Server con credenciales de prueba y observar la operación hasta estado terminal. En Client enlazar etiquetas privadas, cancelar antes de retiro, reenviar sólo un pedido no aplicado y presentar diferencias de cargo. Storefront muestra seguimiento y plazo basados en dato comprobado. Establecer traspaso operativo con las guías manuales F1 y pedidos ya divididos.
3. Requerir caso elegible de ida y vuelta, doble intento, carrier caído, devolución, cobro de etiqueta y anulación tardía. Acreditar una promesa o tarifa negociada por servicio concreto y ruta. La alternativa de despacho se conserva disponible conforme a la política de tienda.

### EC-E-05 · Soporte, confianza, fidelidad y adquisición

**Entrada** · EC-F2-10, EC-F2-19 y EC-F2-21. Para bloques e instalaciones, EC-F3-09.

1. Construir una ficha por caso. Soporte/chat define identidad, alcance de pedido y registro de atención. Reseñas exige señales de compra y política de moderación. Wishlist define conservación y exportación por comprador. Fidelidad, referidos y afiliación definen emisión, atribución, reversión y responsabilidad por incentivos.
2. Para ads, partners, ventas sugeridas o upselling, fijar el evento, consentimiento, destino, autorización, cálculo de importe y postventa. En Client, habilitar sólo componentes y métricas de integraciones aprobadas. Storefront usa slots revocables con degradación comprobada y el checkout de Nodia conserva recálculo y confirmación. Migrar preferencias y cuentas sólo con sus evidencias.
3. Simular el caso de principio a fin, con baja de consentimiento, desinstalación, reseña de otra cuenta, puntos revertidos por devolución o atribución disputada según la ficha. Acreditar proveedor, cruces de cuenta y cierre del contrato antes de activar producción.

### EC-E-06 · Terminales, periféricos y operación sin red

**Entrada** · EC-F2-18.

1. Inventariar terminal, lector, impresora u otro equipo por país, adquirente, sistema operativo y versión. Verificar contrato, responsabilidad por hardware, certificación, acceso a medios y transacciones sin red cuando se ofrezcan. Registrar el vínculo tienda/ubicación/dispositivo y sus revisiones.
2. En laboratorio, ejecutar venta, comprobante, devolución, falla de red y conciliación del pago y movimiento. Client muestra estado del dispositivo y cierre pendiente por local. Propagar al storefront sólo hechos confirmados de stock y pedido. Si una operación offline resulta viable, especificar cola local durable, vencimiento, límites y reconciliación tras recuperar conexión.
3. Autorizar versión y lugar específicos tras demostrar desinstalación, revocación, doble terminal por última unidad, duplicado al sincronizar y diferencias de liquidación. Mantener alternativa operativa acordada para equipos incompatibles y registrar lote/versión homologada.

### EC-E-07 · Redes de distribución y catálogos externos

**Entrada** · EC-F2-23 y, si se integra venta, EC-F3-13.

1. Clasificar cada red por publicación de catálogo, remisión, recepción de pedido o checkout de tercero. Verificar derecho de acceso del comercio, términos, catálogo admitido, necesidad de consentimiento, evento de retiro, identidad del canal y control de pedidos y devoluciones.
2. Para la modalidad calificada, probar publicación controlada, revisión, atribución, retiro y conciliación de la orden si el tercero la admite. Usar el contrato de canal y el checkout verificado. Client expone estado y alcance del acceso. Storefront preserva canónico, reglas de cobro y derechos del comprador.
3. Registrar salida del programa y efectos pendientes, comparar atribución y disponibilidad. Los canales comerciales que Shopify distribuye a través de asistentes son una referencia de distribución. Cualquier interacción nueva con IA necesita su propia iniciativa conforme a EC-E-10.

### EC-E-08 · Comercio de registro y expansión

**Entrada** · EC-F3-01, EC-F3-02 y EC-F3-03.

1. Por ruta y socio, identificar vendedor contractual, merchant of record, emisor, importador, Incoterms aplicables, pagos, impuestos, aranceles, devolución y tipo de cambio. Acreditar canal, entidades, mercados y política de disponibilidad con fuente y contrato. Definir IDs de pedido, documento, payout y cargo de devolución entre ambas partes.
2. Ensayar una cotización y orden con aceptación, cumplimiento, incidencia aduanera y devolución. Server verifica importe, moneda, responsabilidad y estado con el socio. Client hace visible conciliación y excepciones. Storefront presenta quién le vende al comprador, el total disponible y la política de cobros y devolución validada. Preservar historial y flujo de cierre al discontinuar corredor.
3. Activar ruta tras reconciliar cobro, impuestos, documento y liquidación de ejemplo y recibir validaciones del comercio y responsables fiscal y contractual. Repetir para una ruta adicional antes de extender la cobertura.

### EC-E-09 · Cobro de la plataforma

**Entrada** · EC-F2-01 y una hipótesis de coste y cobro aprobada por producto.

1. Medir coste por tienda, plan, pedidos, temas, dominio, conectores y uso de infraestructura. Separar contabilidad de la suscripción de plataforma de los pagos y liquidaciones de compradores. Evaluar facturación de propio Nodia o proveedor y distinguir estados de prueba, vigente, en mora, suspensión y baja.
2. Diseñar `TenantSubscription`, revisiones de contrato, `UsageMeter` y recibo de facturación con clave de período y empresa. Client presenta precio confirmado, historial y permisos de contratación. Server aplica cambios y accesos con reglas de transición y protección de soporte y exportación al suspender tiendas. El estado público aplica únicamente la política comercial aprobada.
3. Probar alta, cambio de plan en mitad del período, suspensión, pago/reconciliación y exportación de datos, con orden abierta y dos negocios. Acreditar responsabilidad tributaria y contractual de la plataforma y cargos reales de un comercio autorizado antes de automatizar la facturación.

### EC-E-10 · Asistencia comercial

**Entrada** · Una solicitud explícita de la capacidad. Las fichas Ecommerce candidatas y la matriz son evidencia de alcance.

1. Registrar la tarea, actor, información necesaria, efecto esperado y condiciones de la referencia Shopify. Evaluar con los recorridos y datos operativos comprobados, dejando responsable y decisión de producto. Separar la asistencia sobre textos/contenido de las acciones sobre transacciones.
2. Conservar el contrato de NodiaAI de sólo lectura en ventas y reportes. Una solicitud posterior de flujo de IA se especifica de forma independiente, primero con la comparación del recorrido equivalente en Codex y luego con la publicación de conocimiento y la calificación aplicable por modalidad mediante Plan91. Este expediente evalúa la función y conserva la política vigente.
3. Cerrar la evaluación con evidencia de la tarea y resolución de producto. Una futura activación requiere especificación aprobada, autorización por herramienta, pruebas por el alcance y evidencia real. [Política de ventas](../../../mvp/94-business-point-of-sale-and-product-refactor.md#26-nodiaai-ventas-y-reportes-de-solo-lectura--r17-2026-10-30) · [Plan91](../../../mvp/91-ai-provider-onboarding-verification.md).

### EC-E-11 · Banca, crédito y pago a proveedores

**Entrada** · Conciliación F1, EC-F2-14 y, para impuestos internacionales, EC-F3-03.

1. Separar expediente de banca/depósitos, crédito/anticipo, pago a proveedores y servicios fiscales. Revisar proveedor regulado aplicable, jurisdicción, elegibilidad, desembolsos, límites, comisiones, información financiera tratada y responsabilidad por disputas. Diseñar proceso con el área de Finanzas antes de publicar funciones.
2. Definir el puerto de observación y, para acciones explícitamente aprobadas, la transición por referencia externa y recibo. Registrar un asiento o proyección compatible con la autoridad de Caja acordada y mantener el origen. En Client, mostrar cifras conocidas y referencias de conciliación. En storefront, exponer sólo las condiciones contractuales asociadas al pedido cuando corresponda.
3. Probar autorización, consentimiento, duplicado, cancelación incierta, costo de intermediación, abono, débito o liquidación por modalidad. Diferenciar expedientes por regulación y proveedor. Los flujos productivos requieren un proveedor acreditado y cierre coordinado de obligaciones de dinero ya iniciadas.

## Cierre de expansión

Para cada ID registrar estado, commits, ruta normal, fixture o cuenta de comercio autorizada, entorno, casos y evidencia textual en la ubicación establecida por el [índice de implementación](README.md). Indicar qué migración se adoptó, cómo se concilió, qué flags se activaron y cómo volver a la versión operativa bajo pedidos abiertos. Tras el primer corte de cada carril, revisar sorpresas de costo o soporte, actualizar su primer pendiente real y enlazar el resultado con el [Plan118](../../../mvp/118-nodia-ecommerce-research-plan.md) y [TODO](../../../mvp/TODO.md).

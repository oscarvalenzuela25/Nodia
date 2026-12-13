# Nodia Ecommerce — especificación de implementación

> Borrador del 2026-12-05 para ejecución por etapas. Los nombres de tablas, DTOs,
> rutas y acciones nuevas son propuestas de trabajo. Este documento registra
> lo que se debe construir y comprobar. EC-F0-07 reúne el cierre técnico
> de administración y preparación de vitrina en el candidato local.

La [revisión de Market del 2026-12-07](market-f0.md) incorpora la
administración inicial en F0. El dueño o `super_admin` guarda borradores
de una plantilla con secciones fijas y gestiona categorías planas. La
asignación de categorías se realiza desde la ficha del producto. La
investigación partió de `a07c0e086` y esta revisión de `0e826d7d6`.

El [contrato de render y SEO](storefront-seo.md) usa la build de React
Router para regenerar las páginas afectadas y servir su HTML desde
Nginx. EC-F0-03 lo calificó frente a SSR y caché HTTP.
La [viabilidad de despliegue](deployment-feasibility.md) documenta el
encaje con Pages, Truobox y Nginx, las cuotas de Cloudflare y la prueba
local de Next.js estático y con ISR.
El [discovery de F1](f1-scope.md) registra el catálogo como primera
salida pública, los productos simples y variantes, las categorías
de F0 y el dominio inicial en Pages. El
[boceto de la vitrina](storefront-design.md) compara la misma plantilla
en Casa Bruma y Almacén Naranjo. El [discovery de F2](f2-catalog-discovery.md)
especifica el corte candidato de colecciones, atributos y filtros.
El [recorrido editorial de Market](market-editorial-flow.md) detalla
la configuración, borrador, vista previa y publicación para el dueño.

## 1. Punto de entrada

El [cierre técnico EC-F0-07](f0-handoff.md) reúne la evidencia y las
condiciones de adopción. [EC-F1-01](client-and-storefront.md#base-implementada)
comprobó la base de Server y vitrina con los
[dos perfiles sintéticos](storefront-pilot-profile.md).
[EC-F1-02](platform-catalog-inventory.md#corte-de-vitrina) amplía la administración de tienda,
dominio y permisos verificados en laboratorio.
[EC-F1-03](platform-catalog-inventory.md#ec-f1-03--ficha-sku-variante-colección-y-precio)
guarda fichas y variantes privadas ligadas a SKUs de Market.
[EC-F1-04](platform-catalog-inventory.md#ec-f1-04--medios-y-publicación-editorial)
incorpora galería privada, publicación por revisión y retiro de medios.
[EC-F1-05](platform-catalog-inventory.md#ec-f1-05--api-pública-búsqueda-y-caché)
sirve catálogo, búsqueda y fichas públicas y consume eventos de
invalidación en la caché local.
[EC-F1-07](client-and-storefront.md#ec-f1-07--administración-de-tienda-y-catálogo)
completa el flujo de borrador, vista previa, publicación y restauración de
contenido en Market.
[EC-F1-08](client-and-storefront.md#ec-f1-08--tienda-pública-y-descubrimiento)
valida identidad, navegación por categorías, búsqueda y fichas con
ambos comercios y un build.
[Evidencia de los dos tickets](../../../evidence/ecommerce-f1-07-08-editorial-storefront-20261210.md).
[EC-F1-06](platform-catalog-inventory.md#ec-f1-06--alta-repetible-e-importaciónexportación-inicial)
completa la transferencia por CSV, revisión por grupo, aplicación
selectiva y export entre tiendas.
[Resultados de transferencia](../../../evidence/ecommerce-f1-06-catalog-transfer-20261210.md).
El dominio estable de Pages sirve la captura sintética de Naranjo.
EC-F1-19 incorpora el carril de CI y el QA integrado de F1.1.
EC-F1-20 publicó y verificó el preview con el artefacto exacto de CI.
El entorno de preview tiene la credencial dedicada de Pages. La primera
entrega automática quedó verificada al integrar el PR #212 en `development`.
La [revisión de EC-F1-21 del 2026-12-12](reference-template-and-demo.md)
propone una plantilla comercial con demo y una tienda privada de prueba.
El corte del catálogo real en el host de referencia queda en pausa.
[Recibo de preview](../../../evidence/ecommerce-f1-20-pages-preview-20261211.md).
[QA integrado](../../../evidence/ecommerce-f1-19-integrated-f11-20261210.md) ·
[Resultados de DNS, TLS y CDN](../../../evidence/ecommerce-f1-pilot-domain-and-cdn-20261210.md).
EC-F0-04 dejó las condiciones de inventario para EC-F1-09 y
EC-F0-05 calificó Webpay Plus en integración como alternativa inicial.
EC-F0-06 dejó el [perfil comercial sintético](commerce-pilot-profile.md).
Tras el [cierre comercial EC-F0-07](f0-commerce-handoff.md), el
[inventario compartido EC-F1-09](../../../evidence/ecommerce-f1-09-shared-inventory-20261212.md)
quedó verificado en laboratorio. [EC-F1-10](../../../evidence/ecommerce-f1-10-cart-quotes-20261212.md)
verificó sesiones de carrito, métodos de entrega y cotización en el mismo entorno.
[EC-F1-11](../../../evidence/ecommerce-f1-11-guest-attempts-20261212.md) vinculó el pedido invitado,
el intento sintético y la reserva. [EC-F1-12A](../../../evidence/ecommerce-f1-12a-fintoc-local-20261212.md)
probó el adaptador de Fintoc en local. La configuración queda para el final.
[EC-F1-12B](../../../evidence/ecommerce-f1-12b-fintoc-payments-local-20261212.md) verificó tarjeta y transferencia simuladas.
[EC-F1-12C](../../../evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md) verificó señales firmadas y recuperación local.
[EC-F1-12D y E](../../../evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md) verificaron reembolsos simulados,
aplicación del pago al pedido y conversión de reservas.
[EC-F1-13](../../../evidence/ecommerce-f1-13-storefront-purchase-local-20261212.md) verificó carrito, pago simulado y consulta privada.
[EC-F1-14](../../../evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md) verificó permisos, pedidos, entregas y cancelación.
[EC-F1-15](../../../evidence/ecommerce-f1-15-aftercare-local-20261212.md) verificó devoluciones, reintegros y reembolsos en laboratorio.
[EC-F1-16](../../../evidence/ecommerce-f1-16-settlements-local-20261212.md) verificó liquidaciones, diferencias y reportes con extractos sintéticos.
[EC-F1-17](../../../evidence/ecommerce-f1-17-communications-local-20261212.md) verificó la copia del contrato, los avisos y el registro fiscal con dos tiendas sintéticas.
[EC-F1-18](../../../evidence/ecommerce-f1-18-market-operations-local-20261212.md) incorporó el panel operativo de Market.
[EC-F1-19 comercial](../../../evidence/ecommerce-f1-19-commercial-candidate-local-20261212.md) verificó el candidato F1.2/F1.3 en laboratorio.
[EC-F1-20 comercial](../../../evidence/ecommerce-f1-20-commercial-staging-20261212.md) verificó el paquete SSR, la migración y el staging en CI.
[EC-F1-21 preactivación](../../../evidence/ecommerce-f1-21-catalog-preflight-20261213.md) verificó publicación, retiro y recuperación del catálogo sintético.
[EC-F1-22 recuperación](../../../evidence/ecommerce-f1-22-recovery-lab-20261213.md) verificó la restauración y conciliación de operaciones pendientes en laboratorio.
Las compras siguen deshabilitadas y el corte estable en pausa.
[Orden comercial confirmado](f1-scope.md#secuencia-confirmada).
[Calificación de pago](../../../evidence/ecommerce-f0-05-payment-qualification-20261212.md).
El [Plan118 §7](../../../mvp/118-nodia-ecommerce-research-plan.md#7-decisiones-pendientes-y-primer-paso)
conserva el estado general. El commit de investigación es `3b6631335`, que
parte de `origin/development` en `a07c0e086`. Si cambia la base de
implementación, revisar el alcance afectado con
[EC-F0-01](feasibility.md#ec-f0-01--fijar-baseline-y-laboratorio).
Usar un entorno aislado por rama o checkout cuando otro trabajo tenga
cambios en curso.

1. Leer [AGENTS raíz](../../../../AGENTS.md), [MVP](../../../mvp/README.md),
   [progreso](../../../mvp/00-progress.md) y el ticket con sus dependencias.
   Abrir [reglas Server](../../../../nodia-server/AGENTS.md) y
   [reglas Client](../../../../nodia-client/AGENTS.md) o
   [reglas de la vitrina](../../../../nodia-ecommerce/AGENTS.md) según
   los archivos afectados. Antes de adoptar una propuesta, contrastar
   el contrato aprobado, el código ejecutado y la [auditoría](../nodia-reuse-audit.md).
2. Confirmar las condiciones de entrada del ticket. Usar la evidencia de F0
   para fijar alternativas técnicas. Cuando falte un dato comercial,
   registrar qué acción depende de él y avanzar con los alcances sintéticos
   e independientes. Identificar cualquier contradicción con una fuente aprobada.
3. Entregar por ticket o conjunto indivisible de escritor, esquema y
   consumidor. Si hay trabajo paralelo, asignar archivos, dependencias y un
   responsable de integración. Compartir contratos y migraciones en orden.
   Montar el flujo desde endpoints y rutas normales. Aplicar los cambios de
   esquema de F1 de forma aditiva y calificar la compatibilidad por release.
4. Ejecutar la aceptación del ticket y la [matriz de verificación](verification-and-rollout.md).
   Registrar revisión, entorno, caso, resultado observado, referencias y
   limpieza. Actualizar la continuidad del Plan118 y las
   [fichas candidatas](../../../nodia-ai/knowledge/nodia-ecommerce/README.md)
   cuando cambie un comportamiento o contrato.

## 2. Orden de ejecución

| Ticket | Entrega | Depende de | Documento |
| --- | --- | --- | --- |
| EC-F0-01 | Baseline, versiones, SQL y laboratorio | Rama de implementación | [Viabilidad](feasibility.md#ec-f0-01--fijar-baseline-y-laboratorio) |
| EC-F0-02 | Dos negocios, identidad y resolución de dominios | F0-01 | [Viabilidad](feasibility.md#ec-f0-02--probar-ámbito-y-dominio) |
| EC-F0-03 | Calificación de regeneración selectiva, SSR con caché y publicación por host | F0-02 | [Viabilidad](feasibility.md#ec-f0-03--comparar-render-y-caché) · [Contrato SEO](storefront-seo.md) |
| EC-F0-04 | Escritores, orden de locks y candidato de reserva probados en PostgreSQL. Integración en F1-09. | F0-01, F0-02 | [Viabilidad](feasibility.md#ec-f0-04--probar-inventario-con-pos-y-ocr) · [Evidencia](../../../evidence/ecommerce-f0-04-shared-inventory-20261212.md) |
| EC-F0-05 | Webpay Plus estándar calificado en integración. Candidato inicial de F1-12. Checkout Pro con evaluación documental. | F0-01 y prueba de reserva F0-04 | [Viabilidad](feasibility.md#ec-f0-05--calificar-carriles-de-pago) · [Evidencia](../../../evidence/ecommerce-f0-05-payment-qualification-20261212.md) |
| EC-F0-06 | Perfiles editoriales y comerciales sintéticos preparados. Confirmaciones reales pendientes. | F0-01. Validación del piloto para el alta real. | [Perfil editorial](storefront-pilot-profile.md) · [Operación](commerce-pilot-profile.md) · [Ensayo](../../../evidence/ecommerce-f0-06-commerce-profile-20261212.md) |
| EC-F0-08 | Pestaña Ecommerce en Market, autorización y carga por activación implementadas en el candidato local | F0-01 y fixtures de ámbito F0-02 | [Entrada de Market](market-f0.md#ec-f0-08--entrada-y-carga-exclusiva-por-activación) |
| EC-F0-09 | Borrador, categorías y asignación desde la ficha, comprobados en el candidato local | F0-08 y plantilla inicial definida | [Administración inicial](market-f0.md#ec-f0-09--borrador-de-secciones-y-categorías) |
| EC-F0-07 | Cierre de administración, vitrina y preparación comercial de laboratorio. | F0-01 a F0-03, perfil editorial F0-06 y F0-08 a F0-09. Para compra, F0-04 a F0-06 comercial. | [Vitrina](f0-handoff.md) · [Compra](f0-commerce-handoff.md) |
| EC-F1-01 | Base de vitrina, contrato de Server y CI inicial. Dos perfiles comprobados con un build en laboratorio. | Cierre técnico F0-07 y dos perfiles sintéticos | [Aplicaciones](client-and-storefront.md#ec-f1-01--crear-la-base-de-las-aplicaciones) |
| EC-F1-02 | Configuración, permisos y dominios con TXT/HTTPS verificados en laboratorio | F1-01, F0-02 | [Plataforma](platform-catalog-inventory.md#ec-f1-02--tienda-dominio-autoridad-y-configuración) |
| EC-F1-03 | Borrador de ficha web, variantes básicas, SKU y precio verificados en laboratorio | F1-02 | [Plataforma](platform-catalog-inventory.md#ec-f1-03--ficha-sku-variante-colección-y-precio) |
| EC-F1-04 | Publicación, medios derivados y retiro verificados en laboratorio | F1-03, decisiones F0-03 | [Plataforma](platform-catalog-inventory.md#ec-f1-04--medios-y-publicación-editorial) |
| EC-F1-05 | API pública, búsqueda, categorías y caché | F0-09, F1-02 a F1-04. F1-09 para disponibilidad reservable | [Plataforma](platform-catalog-inventory.md#ec-f1-05--api-pública-búsqueda-y-caché) |
| EC-F1-06 | Importación comercial desde Productos y vínculos editoriales/export de tienda | F1-02, F1-03 | [Plataforma](platform-catalog-inventory.md#ec-f1-06--alta-repetible-e-importaciónexportación-inicial) |
| EC-F1-07 | Ampliar la administración en Market → Ecommerce | F0-09 y F1-02 a F1-06 por vista | [Aplicaciones](client-and-storefront.md#ec-f1-07--administración-de-tienda-y-catálogo) |
| EC-F1-08 | Inicio, sección Productos, categorías, resultados y ficha pública | F1-05, F0-03 | [Aplicaciones](client-and-storefront.md#ec-f1-08--tienda-pública-y-descubrimiento) |
| EC-F1-09 | Reservas, conversión, devolución de stock y escritores de Negocios | F1-02, F1-03, evidencia F0-04 y [traspaso de F0-07](f0-commerce-handoff.md#orden-de-integración-y-límites) | [Plataforma](platform-catalog-inventory.md#ec-f1-09--inventario-transaccional-compartido) |
| EC-F1-10 | Carrito, métodos de entrega y cotización | F1-03, F1-05, lectura de F1-09, datos aplicables F0-06 | [Compra](purchase-payments-fulfillment.md#ec-f1-10--carrito-y-cotización-reproducible) |
| EC-F1-11 | Orden e intento de pago con reserva indivisible | F1-09, F1-10 | [Compra](purchase-payments-fulfillment.md#ec-f1-11--confirmación-invitada-pedido-y-reserva) |
| EC-F1-12 | Fintoc primero. A a E verificados en laboratorio. Configuración y calificación externa al final | F1-11 y contratos por proveedor | [Compra](purchase-payments-fulfillment.md#ec-f1-12--psp-señales-y-conciliación-técnica) |
| EC-F1-13 | Compra pública, pasarela, seguimiento y recuperación | F1-08, F1-10 a F1-12. Lectura de pedido F1-14 y aviso con enlace F1-17 para esos recorridos | [Aplicaciones](client-and-storefront.md#ec-f1-13--carrito-pago-y-seguimiento) |
| EC-F1-14 | Pedidos, despacho, retiro y cancelación | F1-11, F1-12 | [Compra](purchase-payments-fulfillment.md#ec-f1-14--órdenes-despacho-retiro-y-cancelación) |
| EC-F1-15 | Devoluciones, reembolsos y reposición | F1-09, F1-12, F1-14 | [Compra](purchase-payments-fulfillment.md#ec-f1-15--devoluciones-reembolsos-y-reintegro-a-stock) |
| EC-F1-16 | Conciliación de liquidaciones, reportes y export | F1-12, F1-14, F1-15 | [Compra](purchase-payments-fulfillment.md#ec-f1-16--conciliación-de-liquidaciones-diferencias-y-reportes) |
| EC-F1-17 | Avisos, contrato de compra y documento fiscal | F1-11, F1-12, F1-14, F1-15, F0-06 | [Compra](purchase-payments-fulfillment.md#ec-f1-17--avisos-y-documentos-fiscales) |
| EC-F1-18 | Panel operativo y soporte | F1-07, F1-14 a F1-17 por vista | [Aplicaciones](client-and-storefront.md#ec-f1-18--panel-de-pedidos-y-operación) |
| EC-F1-19 | Integración y QA desde entradas normales | Alcance F1.1, F1.2 o F1.3 del candidato | [Verificación y release](verification-and-rollout.md#ec-f1-19--integración-y-qa-por-alcance) |
| EC-F1-20 | Paquete, staging, migraciones y recuperación | F1-01, candidato y resultados de F1-19 | [Verificación y release](verification-and-rollout.md#ec-f1-20--paquete-staging-y-migración) |
| EC-F1-21 | EC-F1-21A a D comprobados en laboratorio. EC-F1-21E calificó las dos variantes en Cloudflare Pages preview y midió la CPU. | El corte estable sigue en pausa. Continúa F2 para descubrimiento de catálogo. | [Revisión propuesta](reference-template-and-demo.md#entregas-y-aceptación) · [QA y CPU de Pages](../../../evidence/ecommerce-f1-21e-reference-pages-preview-20261212.md) · [Corte previo](verification-and-rollout.md#preparación-del-corte-estable-del-catálogo) |
| EC-F1-22 | Soporte, observabilidad, salida y restauración por comercio | F1-16 a F1-20 para ensayos, F1-21 para operación real | [Verificación y release](verification-and-rollout.md#ec-f1-22--operar-y-recuperar-por-tienda) |
| EC-F2-04 y EC-F2-06 · primer corte | Colecciones, atributos y filtros verificados en laboratorio. | Corte estable en pausa. Sigue el bloque comercial de la secuencia. | [Discovery y contrato](f2-catalog-discovery.md) · [QA y medición](../../../evidence/ecommerce-f2-first-catalog-20261212.md) |
| Ampliaciones EC-F2, EC-F3 y EC-E | Madurez de catálogo, operación, mercados y ecosistema | Contratos de compra y operación según ticket. | [Expansión y paridad](parity-expansion.md) |

F1.1 entrega F1-01 a F1-08 y publica en el [dominio estable de Pages](f1-scope.md#dominio-estable-en-pages).
Usa disponibilidad informativa cuando hay fuente con vigencia comprobada.
El primer corte de F2 completa la vitrina sobre F1.1.
Después se define el modelo de checkout, pagos y despacho. En ese
bloque, F1.2 prueba en sandbox el recorrido de compra con
F1-09 a F1-13 y la lectura privada básica de F1-14. La operación de despacho
y retiro, reembolso desde el panel y entrega por correo del acceso a pedido
se verifican en F1.3, que completa F1-14 a F1-22. Aplicar F1-19 y F1-20 a cualquier
entrega que se adopte en un entorno. La configuración de pago real se
mantiene deshabilitada hasta que la etapa F1.3 y el comercio cumplan sus
condiciones de habilitación.
[Secuencia confirmada](f1-scope.md#secuencia-confirmada).

La [especificación de trabajos, contenido y datos](shared-runtime.md)
completa F1-01/F1-02 para el worker y el control editorial, y
F1-10 a F1-17 para configuración de entrega, impuestos y conectores.
Las tareas F1-17 a F1-22 incluyen el ciclo de datos y retención. El
storefront puede publicar catálogo y contenido antes de habilitar compras.

## 3. Contratos compartidos

| Tema | Convención para los tickets |
| --- | --- |
| Identidad | `businessId` y `storeId` son UUID. Los bigint existentes, incluido `Product.id`, cruzan TypeScript y JSON como texto. Las entidades nuevas con ID público usan identificadores opacos. El slug o el número de pedido sirven para navegación o soporte con comprobación de ámbito. |
| HTTP | Server conserva `/api/v1`. La administración usa `/ecommerce/stores` y `/ecommerce/stores/:storeId/...`. La tienda pública usa `/ecommerce/storefront/...` en el origen de la tienda. Los retornos y eventos del PSP tienen rutas específicas del contrato de pago. Registrar DTOs, errores y respuestas en Swagger y verificar los del código ejecutado. |
| Ámbito | El operador abre `/business/:id?section=ecommerce` desde Market, con sesión vigente, autoridad `/business`, negocio y acción autorizada. El visitante toma la tienda del host verificado por la entrada de confianza. Carrito e historial propio requieren autorización adicional del comprador. El vínculo comercio, tienda, recurso y credencial se valida otra vez al leer, mutar o conciliar. |
| Cantidades y dinero | Usar milésimas enteras en texto dentro de la interfaz de inventario y cantidades exactas en los contratos. Importes en unidades menores como cadenas de enteros con moneda explícita. Documentar redondeo por línea, reparto y sumas. Mantener conversiones de unidades bajo test. |
| Tiempo y estados | Guardar instantes UTC y representar la zona IANA o fecha civil del contexto del comercio cuando corresponda. La UI toma transiciones desde Server. Los estados del pedido, pago, reserva, preparación, devolución y fiscalización se proyectan con significados propios. |
| Versiones | JSON camelCase y revisiones monotónicas en texto decimal en los recursos nuevos. `expectedVersion` protege los comandos administrativos y un conflicto devuelve `409 VERSION_CONFLICT`. El carrito usa `If-Match` de su versión y devuelve `412 VERSION_CONFLICT` cuando se trabaja sobre una lectura obsoleta. |
| Repetición | `Idempotency-Key` UUID v4 por alta o efecto recuperable. Persistir actor o sesión, tienda, operación, clave, hash del comando normalizado y recibo. Igual clave y comando recuperan el resultado con autoridad vigente, y una intención distinta devuelve conflicto. La duración del registro considera conciliación y la obligación de conservación de cada efecto. |
| Trabajo remoto | Persistir el trabajo y sus referencias desde la transacción local. Hacer red fuera de locks. Registrar intento, estado, próximo paso y vencimiento. Cuidar la reanudación frente a dos workers y evitar repetir efectos de resultado desconocido. |
| Errores | Mapear `{code,message,details?}` con códigos estables en mayúsculas, mensaje seguro y detalles admitidos por cada caso. Usar `401` para sesión requerida, `403` para autorización general insuficiente y `404` para recurso fuera del ámbito, según la política de la ruta. Los datos inválidos, limitación de tráfico y caídas usan estados diferenciados. Registrar un ID de correlación seguro. |
| Datos y caché | El panel de Ecommerce y sus lecturas se activan al seleccionarlo en Market. La ficha de Productos carga sus vínculos al abrir el selector de categorías. El DTO público usa campos permitidos y caché por tienda, host, locale, moneda, revisión y ruta donde aplique. Las rutas privadas, preview y señales de pago se sirven sin caché compartida. Separar objetos de catálogo publicados de los originales de Negocios. |
| Operación | Mantener pausa de compras con consulta, cumplimiento, eventos y conciliación activos según su tipo. La baja del host tiene recuperación por operación autorizada y un flujo para pedidos en curso. Las banderas pertenecen a cada tienda/ambiente y su estado se lee de la fuente efectiva. |

Cuando un ticket amplíe estos contratos, registrar primero la precondición y el
consumidor afectados. Mantener la compatibilidad de contratos existentes de
Negocios durante su migración. F1-09 y F1-11 comparten el [orden de locks](f0-commerce-handoff.md#contratos-de-entrada)
y la relectura de compromisos después de bloquear Product.

## 4. Trazabilidad F1 de la matriz Shopify

| Familias F1 | Tickets que entregan su resultado |
| --- | --- |
| WEB-01, WEB-04, WEB-05 | F0-03, F1-04, F1-05, F1-08, F1-19 |
| WEB-02, WEB-03 | F1-02, F1-05, F1-07, F1-08, F1-21 |
| CAT-01, CAT-02, CAT-03 | F1-03, F1-04, F1-05, F1-07, F1-08 |
| CAT-04, OPS-02 | F1-06, F1-07, F1-13, F1-16, F1-20, F1-21 |
| INV-01 | F0-04, F1-09, F1-11, F1-12, F1-15, F1-19 |
| CHK-01, CHK-02, CHK-03 | F1-10, F1-11, F1-12, F1-13, F1-19 |
| PAY-01, PAY-02 | F0-05, F1-12, F1-13, F1-15, F1-16, F1-21 |
| TAX-01 | F0-06, F1-10, F1-17, F1-21 |
| ORD-01, ORD-02 | F1-13, F1-14, F1-15, F1-18 |
| SHP-01, SHP-02 | F1-10, F1-13, F1-14, F1-17, F1-18 |
| CUS-01, CUS-02 | F1-10, F1-13, F1-17, F1-18, F1-22 |
| MKT-01 | F1-17, F1-18 |
| ANA-01 | F1-16, F1-18, F1-22 |
| OPS-01 | F1-01, F1-02, F1-07, F1-19 a F1-22 |

La [matriz de paridad](../shopify-capability-matrix.md) contiene 76
capacidades. Estas 26 filas corresponden a F1. La
[especificación de expansión](parity-expansion.md) conserva la asignación
de las 50 restantes a F2, F3 y ecosistema, con las condiciones de cada entrega.

## 5. Recibo por ticket

Guardar en el checklist del plan el ID de ticket y un enlace a evidencia
duradera si cambia el estado. El recibo debe identificar commit, release,
versiones de Server, worker y storefront, alcance y ambiente. Incluir caso,
observación, artefacto reproducible, resultados, restricciones por comercio
o proveedor y primer pendiente. En fallos, registrar si hubo efecto local o
remoto, qué se concilió y cómo continuar con la misma referencia.

Usar `.tmp/` o `output/` para capturas, resultados intermedios y datos
sintéticos. Evidencia duradera textual y sanitizada en `docs/evidence/` cuando
corresponda. Marcar como comprobados sólo los alcances ejecutados. El resultado
de una prueba de laboratorio, una activación, un cobro real y una aprobación
documental son evidencias distintas.

---
{
  "schema_version": 1,
  "document_id": "nodia-ecommerce",
  "product_id": "nodia-ecommerce",
  "kind": "product",
  "revision": 39,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "EC-F1-21E verificó ambas vitrinas de referencia en Pages preview. El primer corte F2 verificó colecciones, atributos y filtros en laboratorio. EC-F1-09 integra las reservas con los escritores nativos en laboratorio. EC-F1-10 comprobó el carrito y las cotizaciones en Server. El corte estable sigue en pausa. EC-F1-11 verificó el pedido invitado, la reserva y el lanzamiento sintético en laboratorio. Cobro y despacho siguen pendientes. EC-F1-12A implementó sesiones Fintoc en laboratorio local. Sin cuentas configuradas ni pagos. EC-F1-12B verificó tarjeta y transferencia simuladas sin efectos comerciales. EC-F1-12C verificó señales firmadas y recuperación local de observaciones sin liquidar pedidos. EC-F1-12D y E verificaron reembolsos y confirmación de pedidos en laboratorio. Sin cuentas configuradas, cobros ni despachos reales. EC-F1-13 integra compra invitada y consulta privada sólo en laboratorio. Compras comerciales deshabilitadas. EC-F1-14 añade API administrativa, permisos y seguimiento de entrega en laboratorio. EC-F1-15 incorpora posventa en laboratorio con Fintoc simulado y compras reales deshabilitadas. EC-F1-16 incorpora conciliación y reportes por API en laboratorio con extractos sintéticos. EC-F1-17 registra obligaciones fiscales y avisos por pedido en laboratorio. Sin correo ni emisión reales. EC-F1-18 integra el panel de pedidos, finanzas y privacidad de ensayo en Market. EC-F1-19 verificó el recorrido comercial entre dos vitrinas y Market en laboratorio. Compras deshabilitadas y corte estable en pausa."
  },
  "integration_status": "unregistered",
  "maintainer": "PENDIENTE de designación por el proyecto Nodia",
  "sources": [
    {
      "path": "docs/evidence/ecommerce-f1-18-market-operations-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-client/src/modules/business/pages/BusinessDetail/components/EcommerceTab/Operations/OrderWorkspace.tsx",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-17-communications-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/communication.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/notifications/notification-worker.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/fiscal/fiscal.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/cart-pilot.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-16-settlements-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/settlement.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/settlements/apply-statement.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/settlements/financial-report.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/settlements/reconcile-case.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-15-aftercare-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/aftercare.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/aftercare/refund-admission.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/aftercare/refund-worker.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/aftercare/returns.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/order-command.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/order-read.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-client/src/modules/business/pages/BusinessDetail/components/EcommerceTab/StorePermissionsView.tsx",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-13-storefront-purchase-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/guest-order.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/fintoc/refunds.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/fintoc/fintoc-settlement.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/fintoc/settle-inventory.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/fintoc/fintoc-inbox.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/fintoc/fintoc-reconciliation.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-12b-fintoc-payments-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/fintoc/session-contract.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-12a-fintoc-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/fintoc/fintoc-sessions.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-11-guest-attempts-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/create-attempt.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/attempt-access.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-10-cart-quotes-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/guest-cart.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-09-shared-inventory-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/f0-commerce-handoff.md",
      "kind": "specification"
    },
    {
      "path": "docs/evidence/ecommerce-f0-07-commerce-handoff-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/commerce-pilot-profile.md",
      "kind": "specification"
    },
    {
      "path": "docs/evidence/ecommerce-f0-06-commerce-profile-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "docs/evidence/ecommerce-f2-first-catalog-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "docs/evidence/ecommerce-f1-21e-reference-pages-preview-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "docs/evidence/ecommerce-f1-21d-reference-settings-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/reference-template-and-demo.md",
      "kind": "specification"
    },
    {
      "path": "nodia-server/src/ecommerce/publications/ecommerce-publications.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/ecommerce-listings.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/market-f0.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/README.md",
      "kind": "specification"
    },
    {
      "path": "docs/mvp/118-nodia-ecommerce-research-plan.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/nodia-reuse-audit.md",
      "kind": "specification"
    },
    {
      "path": "docs/architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md",
      "kind": "specification"
    },
    {
      "path": "nodia-client/src/modules/business/pages/BusinessDetail/BusinessDetail.tsx",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/ecommerce.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/f0-handoff.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/client-and-storefront.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/platform-catalog-inventory.md",
      "kind": "specification"
    },
    {
      "path": "nodia-server/src/ecommerce/content/ecommerce-storefront-content.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/shared-runtime.md",
      "kind": "specification"
    },
    {
      "path": "nodia-server/src/ecommerce/catalog-transfer/catalog-transfer.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/verification-and-rollout.md",
      "kind": "specification"
    }
  ],
  "verification": {
    "checked_on": "2026-12-12",
    "evidence_paths": [
      "docs/evidence/ecommerce-f1-19-commercial-candidate-local-20261212.md",
      "docs/evidence/ecommerce-f1-18-market-operations-local-20261212.md",
      "docs/evidence/ecommerce-f1-17-communications-local-20261212.md",
      "docs/evidence/ecommerce-f1-16-settlements-local-20261212.md",
      "docs/evidence/ecommerce-f1-15-aftercare-local-20261212.md",
      "docs/evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md",
      "docs/evidence/ecommerce-f1-13-storefront-purchase-local-20261212.md",
      "docs/evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md",
      "docs/evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md",
      "docs/evidence/ecommerce-f1-12b-fintoc-payments-local-20261212.md",
      "docs/evidence/ecommerce-f1-12a-fintoc-local-20261212.md",
      "docs/evidence/ecommerce-f1-11-guest-attempts-20261212.md",
      "docs/evidence/ecommerce-f1-10-cart-quotes-20261212.md",
      "docs/evidence/ecommerce-f1-09-shared-inventory-20261212.md",
      "docs/evidence/ecommerce-f0-07-commerce-handoff-20261212.md",
      "docs/evidence/ecommerce-f0-06-commerce-profile-20261212.md",
      "docs/evidence/ecommerce-f1-21c-market-demo-20261212.md",
      "docs/evidence/ecommerce-f0-08-market-activation-20261210.md",
      "docs/evidence/ecommerce-f0-09-market-draft-20261210.md",
      "docs/evidence/ecommerce-f1-01-two-stores-20261210.md",
      "docs/evidence/ecommerce-f1-02-store-domains-20261210.md",
      "docs/evidence/ecommerce-f1-03-catalog-drafts-20261210.md",
      "docs/evidence/ecommerce-f1-04-editorial-publication-20261210.md",
      "docs/evidence/ecommerce-f1-05-public-catalog-cache-20261210.md",
      "docs/evidence/ecommerce-f1-07-08-editorial-storefront-20261210.md",
      "docs/evidence/ecommerce-f1-06-catalog-transfer-20261210.md",
      "docs/evidence/ecommerce-f1-pilot-domain-and-cdn-20261210.md",
      "docs/evidence/ecommerce-f1-20-pages-preview-20261211.md"
    ],
    "notes": "Transferencia, publicación e aislamiento A/B comprobados. La entrega de preview en Pages conserva la captura sintética del dominio estable. El intento de EC-F1-11 se preparó sin pasarela externa y las compras siguen deshabilitadas. El adaptador de Fintoc sólo se probó contra HTTP local. Diez escenarios con dos tiendas y PostgreSQL, sin llamadas al proveedor. Las pruebas de webhooks usaron un receptor aislado y PostgreSQL descartable. En el simulador de dos comercios se conciliaron devoluciones y se verificó la conversión de stock con pago tardío. En dos vitrinas locales se probaron cotización, pago simulado, recuperación y aislamiento del pedido. Probados despacho, retiro manual, aislamiento, cancelación y captura tardía en PostgreSQL. Verificados reintegros, devolución por lotes, reembolsos parciales y totales, concurrencia, recuperación y seguimiento privado. Verificados control de Bruma por 32.570 CLP, recuperación, diferencias, aislamiento y exportación acotada. Verificados contrato descargable, siete avisos de servicio y dos modelos fiscales con ajustes en laboratorio. EC-F1-18 incorpora pruebas de navegador y contratos HTTP de operaciones por tienda en laboratorio. EC-F1-19 verificó tres pedidos y restauración de un intento con Fintoc simulado. La evidencia corresponde a los contratos vigentes del producto."
  },
  "approval": null
}
---

# Nodia Ecommerce — contexto de producto para NodiaAI

El índice de implementación fija orden, contratos, pruebas y estado de cada entrega.
[Especificación técnica](../../../features/nodia-ecommerce/implementation/README.md).

## Propósito y alcance

El usuario solicita una plataforma de venta reutilizable para varios clientes,
un storefront con el stack de Nodia Client y un módulo de Nodia Server. La
[planificación](../../../mvp/118-nodia-ecommerce-research-plan.md) propone un
piloto B2C físico con dos tiendas de prueba. Chile y CLP son hipótesis del
piloto. La [matriz Shopify](../../../features/nodia-ecommerce/shopify-capability-matrix.md)
conserva la cobertura objetivo por etapa.

## Conceptos y relaciones

| Concepto | Significado para el usuario | Relación y fuente |
| --- | --- | --- |
| Negocio | Comercio que mantiene su identidad, pertenencia y catálogo operativo. | [Frontera propuesta](../../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md). |
| Tienda | Canal web con dominio, marca, reglas y catálogo público propios. | Una tienda pertenece a un negocio. La ruta pública resuelve el dominio verificado. [Plan118 §3](../../../mvp/118-nodia-ecommerce-research-plan.md#3-arquitectura-candidata). |
| Publicación | Ficha con atributos visibles y venta condicionada a las reglas de esa tienda. | La marca editorial actual en Productos aporta una selección para revisión. [Publicación de Negocios](../businesses/features/product-detail-and-publication.md). |
| Pedido web | Compra con líneas, importes, pago y cumplimiento trazables. | [Plan118 §4](../../../mvp/118-nodia-ecommerce-research-plan.md#4-compra-cobro-y-recuperación). |
| Carrito, reserva y pago | Selección del comprador, asignación temporal de unidades y resultado comprobado del cobro. | Sus estados y vigencias se documentan en [compra y pedidos](features/checkout-orders-and-fulfillment.md). |

## Módulos y autoridad

EC-F0-08 incorpora Negocios → Market → Ecommerce en
`/business/:id?section=ecommerce`. El dueño o `super_admin` abre el
panel y activa la lectura de tienda con una sesión y el módulo `/business`
autorizados. La vista muestra el nombre registrado o un estado vacío.
EC-F0-09 agrega la configuración y el guardado del borrador con Inicio y
Productos fijos, switches opcionales y categorías planas. La ficha de
Productos conserva sus propios datos al asignar categorías. EC-F1-01 abre
Inicio, Productos y Nosotros cuando la revisión lo permite. Server entrega
contenido publicado por host. EC-F1-03 permite crear o editar
fichas privadas con título, slug, opciones, variantes y campos SEO
en Publicaciones. El precio se consulta desde el SKU de Productos.
El módulo `/business` y las capacidades de tienda delimitan la
administración de catálogo. EC-F1-04 guarda la galería privada y
mantiene revisiones publicadas o retiradas. El actor con
`catalog:publish` confirma el cambio de puntero; la entrega del
medio tiene en cuenta la revisión vigente y el dominio.
EC-F1-07 permite al dueño y `super_admin` guardar apariencia y
secciones, revisar la versión guardada, confirmar su publicación y
restaurar desde el historial. EC-F1-08 usa esa publicación para
presentar la marca y las páginas habilitadas por dominio.
[F0 de Market](../../../features/nodia-ecommerce/implementation/market-f0.md) ·
[Política común de módulos](../../../mvp/89-module-access-and-user-data-scope.md) ·
[ADR-128 propuesto](../../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md).

EC-F1-06 ofrece transferencia de fichas por archivo en Ecommerce.
La planilla de Shopify conduce a Productos para crear los SKUs
faltantes. Ecommerce prepara y aplica el vínculo editorial con
autoridad de `catalog:write` y registra sus recibos.
[Transferencia](../../../evidence/ecommerce-f1-06-catalog-transfer-20261210.md).

## Índice de funcionalidades

| Función | Ficha | Implementación | Integración NodiaAI | Destino operativo |
| --- | --- | --- | --- | --- |
| Alta, dominios y operación por comercio | [Tiendas y operación](features/multi-store-operations.md) | Alta, borrador, dominios y permisos en el candidato local. | Sin registrar | Negocios → Market → Ecommerce |
| Tienda pública, catálogo y publicación | [Catálogo público](features/storefront-and-publication.md) | Vitrina A/B, vista previa, historial y transferencia por CSV en Market. | Sin registrar | Tienda pública y administración en Market |
| Compra, pedido y cumplimiento | [Compra y pedidos](features/checkout-orders-and-fulfillment.md) | Planificada | Sin registrar | Tienda pública y operación en Market |
| Madurez, mercados e integraciones | [Evolución funcional](features/growth-and-extensibility.md) | Planificada | Sin registrar | PENDIENTE por función |

## Solicitudes que combinan funciones

Resolver primero el negocio, la tienda y el canal. Una consulta que combine
ventas en POS y pedidos web exige fuente, período, estado y regla de grano para
evitar doble conteo. El [alcance vigente de NodiaAI para ventas y reportes](../../../mvp/94-business-point-of-sale-and-product-refactor.md#26-nodiaai-ventas-y-reportes-de-solo-lectura--r17-2026-10-30)
rige las capacidades ya publicadas en Negocios. Informar el pendiente ante una
solicitud de Ecommerce y remitir a la ficha de la función que corresponda.

## Restricciones y pendientes

[EC-F1-18](../../../evidence/ecommerce-f1-18-market-operations-local-20261212.md) integra Pedidos, Conciliación, Informes y Privacidad en
Market. Server acredita estados, permisos y revisión. Soporte puede
revisar entregas, posventa, avisos y documentos según su permiso. El
operador confirma el reembolso con una cotización y recupera una
intención incierta por su clave. Finanzas consulta diferencias y exporta
datos autorizados. Privacidad registra expedientes sintéticos. Los
artefactos y la ejecución sobre datos se califican en EC-F1-22. NodiaAI
no ejecuta estas operaciones.

[EC-F1-17](../../../evidence/ecommerce-f1-17-communications-local-20261212.md) verificó avisos de servicio y registro fiscal en
laboratorio. Antes de aceptar se pueden consultar y guardar las condiciones.
La confirmación incluye la copia aceptada y un enlace de un solo uso
válido por diez minutos. Si se desconoce el resultado del envío, se
consulta su referencia. Un rebote bloquea envíos posteriores al mismo
contacto en la tienda. Market separa lectura, reenvío y registro por
permiso. Se probaron boleta con nota de crédito y voucher con reversa
según la tienda. No hay emisión automática ni correo real. NodiaAI no
gestiona avisos ni documentos fiscales.

[EC-F1-16](../../../evidence/ecommerce-f1-16-settlements-local-20261212.md) verificó liquidaciones y reportes de ventas web
en laboratorio. Market separa los permisos de consulta, importación,
resolución y exportación. El resumen distingue la fecha del pedido, la
del movimiento y la del extracto. Los campos desconocidos se conservan
como nulos. Un abono por sí solo no confirma un pedido y resolver una
diferencia tampoco ejecuta un pago o reembolso. Los datos del POS se
mantienen separados. La prueba usó un CSV sintético sin conexión externa.
El panel de operación queda pendiente. NodiaAI no ejecuta estas acciones.

[EC-F1-15](../../../evidence/ecommerce-f1-15-aftercare-local-20261212.md) verificó en laboratorio que recepción, reintegro y
reembolso son decisiones independientes. El operador autorizado puede
recibir por lotes y dejar unidades en inspección. Reintegrar requiere
permiso adicional. El importe se calcula con el precio, descuento e
impuesto originales. Un reembolso pendiente o incierto ocupa saldo.
Sólo la confirmación comprobada modifica el pago en el pedido del
invitado. Market permite asignar permisos por tienda. Las acciones
administrativas se probaron por API con Fintoc simulado. El panel de
operaciones y la configuración externa quedan pendientes. NodiaAI
no autoriza ni ejecuta operaciones de posventa.

[EC-F1-14](../../../evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md) verificó la API administrativa de pedidos, el despacho
y el retiro manual en laboratorio. Las capacidades de lectura, datos
privados, referencia de pago, entrega y cancelación se asignan por
tienda. La persona autorizada para consultar su pedido ve los eventos
de entrega sin constancias internas. Tras el traspaso corresponde una
devolución. Cancelar antes del traspaso con cobro previo o tardío exige
revisión. Los fondos y el stock debitado no se restituyen automáticamente.
El panel de pedidos y los avisos externos están pendientes. NodiaAI
no ejecuta estas operaciones.

[EC-F1-13](../../../evidence/ecommerce-f1-13-storefront-purchase-local-20261212.md) verificó el recorrido de compra invitada en dos
vitrinas locales. El estado de pago procede de Server. El pedido se consulta
desde la sesión autorizada o tras canjear un enlace de un solo uso.
El canje de prueba no acredita envío de correo. Las compras comerciales
siguen deshabilitadas y Fintoc queda sin configurar.

La vitrina base se comprobó con Almacén Naranjo y Casa Bruma.
EC-F1-02 verifica ajustes, dominio y permisos. EC-F1-03 verifica el
borrador de catálogo. EC-F1-04 verifica la galería, publicación
y retiro. EC-F1-05 verifica el catálogo público, la búsqueda y la
invalidación del origen por host y revisión. EC-F1-07 y EC-F1-08
verifican la administración editorial de la tienda y una vitrina
responsiva con el mismo build.
[Evidencia editorial y de vitrina](../../../evidence/ecommerce-f1-07-08-editorial-storefront-20261210.md) ·
[Cierre de F0](../../../features/nodia-ecommerce/implementation/f0-handoff.md).

El usuario confirmó `ecommerce.nodia-tools.cv` como dirección
pública. Sirve la captura sintética de Naranjo desde Cloudflare
Pages. EC-F1-20 verificó el artefacto de CI en preview. EC-F1-21
probó el paquete y la búsqueda para el subdominio. Pages tiene
configurado el origen HTTPS productivo. El corte público previo queda en
pausa. La revisión candidata asigna el host a demo y prueba privada.
El objetivo confirmado es una plantilla comercial configurable por cliente.
Los ajustes adicionales se acuerdan para cada comercio. El negocio semilla
empieza con Ecommerce inactivo. EC-F1-21B verifica que su dueño
`super_admin` lo active desde Market y pueda desactivar o reactivar la
selección conservando el borrador. EC-F1-21C integra Market demo con la
vitrina del candidato. Sus operaciones usan IndexedDB del navegador.
EC-F1-21D añade Ajustes Generales → Ecommerce. El dueño activo abre la
publicación privada del negocio semilla. Los escenarios se guardan por
administrador y se previsualizan con la publicación local del navegador.
EC-F1-21E verificó el alias HTTPS de preview con Client y Server de
ensayo. El corte estable sigue en pausa.
[Evidencia EC-F1-21E](../../../evidence/ecommerce-f1-21e-reference-pages-preview-20261212.md).
El primer corte F2 añade colecciones manuales, atributos públicos
por ficha o variante y filtros sobre las ofertas vigentes. Se
comprobó en laboratorio con dos tiendas y compras deshabilitadas.
[QA y medición de F2](../../../evidence/ecommerce-f2-first-catalog-20261212.md).
El [perfil comercial de laboratorio](../../../features/nodia-ecommerce/implementation/commerce-pilot-profile.md)
prepara despacho, retiro y devoluciones para dos tiendas sintéticas.
Las compras siguen deshabilitadas. El [cierre comercial de F0](../../../features/nodia-ecommerce/implementation/f0-commerce-handoff.md) dio paso al [inventario de laboratorio](../../../evidence/ecommerce-f1-09-shared-inventory-20261212.md).
Market consulta el saldo, lo comprometido y el disponible con permiso de inventario.
La vitrina sólo obtiene una clase de disponibilidad por variante. La reserva y
su conversión requieren operaciones internas. No existe compra pública.
El [carrito de laboratorio](../../../evidence/ecommerce-f1-10-cart-quotes-20261212.md)
permite cotizar retiro o despacho con las reglas publicadas por el comercio.
Ver el total de una cotización no garantiza unidades ni acredita un pedido.
En la [confirmación de laboratorio](../../../evidence/ecommerce-f1-11-guest-attempts-20261212.md) se reservan
unidades junto con el pedido. La apertura sintética del intento se entrega
una vez. El acceso de consulta no permite pagar. Una reserva vencida no
prueba el rechazo de un cobro.
El [adaptador de sesiones Fintoc](../../../evidence/ecommerce-f1-12a-fintoc-local-20261212.md) se verificó
con transporte local. Las cuentas y los medios de pago de cada comercio
siguen sin configurar. Los [intentos de pago simulados](../../../evidence/ecommerce-f1-12b-fintoc-payments-local-20261212.md)
permitieron comprobar aprobaciones, rechazos y abandonos sin confirmar pedidos.
La [recepción de señales firmadas](../../../evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md) se probó en local.
En [EC-F1-12D y E](../../../evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md) se probaron reembolsos parciales y totales,
confirmación con stock y pagos tardíos sobre pedidos sintéticos.
El dominio estable mantiene las compras deshabilitadas.
[Evidencia EC-F1-21D](../../../evidence/ecommerce-f1-21d-reference-settings-20261212.md).
[Evidencia EC-F1-21B](../../../evidence/ecommerce-f1-21b-reference-seed-20261212.md).
[Revisión de EC-F1-21](../../../features/nodia-ecommerce/implementation/reference-template-and-demo.md).
[Decisión y pendientes](../../../features/nodia-ecommerce/implementation/f1-scope.md#dominio-estable-en-pages) ·
[Evidencia Pages](../../../evidence/ecommerce-f1-pilot-domain-and-cdn-20261210.md).
Las operaciones propuestas corresponden a los flujos nativos del producto. El
registro documental valida estos borradores y la publicación exige aprobación
y contratos ejecutados conforme a [AI-06](../../../mvp/52-nodia-ai-ai06-knowledge-publication-contract.md).

## Evolución y trazabilidad

| Revisión | Cambio | Fuente | Impacto |
| --- | --- | --- | --- |
| 1 | Plan de producto y vocabulario inicial. | [Plan118](../../../mvp/118-nodia-ecommerce-research-plan.md) | Fichas candidatas e índice de conocimiento. |
| 2 | Secuencia técnica y pruebas por ticket. | [Implementación](../../../features/nodia-ecommerce/implementation/README.md) | Contexto candidato. |
| 3 | Administración en Market, carga por activación, borrador y categorías. | [F0 de Market](../../../features/nodia-ecommerce/implementation/market-f0.md) | Contexto candidato. |
| 4 | Entrada y consulta privada en el candidato local. | [QA EC-F0-08](../../../evidence/ecommerce-f0-08-market-activation-20261210.md) | Integración conversacional sin registrar. |
| 7 | Vitrina base, ámbito por host y revisiones A/B. | [QA EC-F1-01](../../../evidence/ecommerce-f1-01-two-stores-20261210.md) | Contexto candidato. |
| 8 | Configuración, dominios y permisos por tienda. | [QA EC-F1-02](../../../evidence/ecommerce-f1-02-store-domains-20261210.md) | Contexto candidato. |
| 9 | Fichas privadas ligadas a SKU y sus variantes. | [QA EC-F1-03](../../../evidence/ecommerce-f1-03-catalog-drafts-20261210.md) | Contexto candidato. |
| 10 | Medios, revisiones editoriales y retiro verificados en laboratorio. | [QA EC-F1-04](../../../evidence/ecommerce-f1-04-editorial-publication-20261210.md) | Contexto candidato. |
| 11 | Catálogo público, búsqueda e invalidación con dos dominios del laboratorio. | [QA EC-F1-05](../../../evidence/ecommerce-f1-05-public-catalog-cache-20261210.md) | Contexto candidato. |
| 12 | Contenido editorial en Market, restauración y vitrina con dos marcas. | [QA EC-F1-07/08](../../../evidence/ecommerce-f1-07-08-editorial-storefront-20261210.md) | Contexto candidato. |
| 13 | Transferencia por archivo y primera entrega estática por Pages. | [QA EC-F1-06](../../../evidence/ecommerce-f1-06-catalog-transfer-20261210.md) | Contexto candidato. |
| 14 | Dirección estable de Pages y publicación pendiente de conexión. | [Cierre F1.1](../../../features/nodia-ecommerce/implementation/verification-and-rollout.md#cierre-de-f11-en-pages) | Contexto candidato. |
| 20 | Market demo con selección por navegador y vitrina conectada. | [Candidato EC-F1-21C](../../../features/nodia-ecommerce/implementation/reference-template-and-demo.md#implementación-del-candidato-c) | Contexto candidato. |
| 21 | Vitrina privada del dueño y escenarios de demo desde Ajustes. | [QA EC-F1-21D](../../../evidence/ecommerce-f1-21d-reference-settings-20261212.md) | Contexto candidato. |
| 22 | Vitrinas de referencia verificadas en Cloudflare Pages preview. | [QA EC-F1-21E](../../../evidence/ecommerce-f1-21e-reference-pages-preview-20261212.md) | Contexto candidato. |
| 23 | Colecciones, atributos y filtros en el primer corte de F2. | [QA F2](../../../evidence/ecommerce-f2-first-catalog-20261212.md) | Contexto candidato. |
| 24 | Operación comercial de laboratorio con dos perfiles sintéticos. | [Ensayo EC-F0-06](../../../evidence/ecommerce-f0-06-commerce-profile-20261212.md) | Sin habilitación de compras. |
| 25 | Traspaso comercial a EC-F1-09 en laboratorio. | [Cierre EC-F0-07](../../../evidence/ecommerce-f0-07-commerce-handoff-20261212.md) | Compras deshabilitadas. |
| 26 | Reservas compartidas con POS, Productos y OCR. | [EC-F1-09](../../../evidence/ecommerce-f1-09-shared-inventory-20261212.md) | Cotización y pedidos pendientes. |
| 27 | Carrito y cotización verificados por HTTP en dos tiendas. | [EC-F1-10](../../../evidence/ecommerce-f1-10-cart-quotes-20261212.md) | Pedido y pago pendientes. |
| 28 | Pedido invitado con reserva y entrega única en laboratorio. | [EC-F1-11](../../../evidence/ecommerce-f1-11-guest-attempts-20261212.md) | Integración y conciliación del PSP. |
| 29 | Sesiones Fintoc en laboratorio local. | [EC-F1-12A](../../../evidence/ecommerce-f1-12a-fintoc-local-20261212.md) | Configuración y calificación externa aplazadas. |
| 30 | Tarjeta y transferencia simuladas. | [EC-F1-12B](../../../evidence/ecommerce-f1-12b-fintoc-payments-local-20261212.md) | Sin cobro ni efectos en stock. |
| 31 | Webhooks firmados y recuperación local. | [EC-F1-12C](../../../evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md) | Sin suscripción al proveedor ni cambios comerciales. |
| 32 | Reembolsos y confirmación en laboratorio. | [EC-F1-12D y E](../../../evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md) | Sin cuentas configuradas, cobros ni despacho reales. |
| 33 | [Compra invitada y recuperación en laboratorio](../../../evidence/ecommerce-f1-13-storefront-purchase-local-20261212.md). | Contexto candidato | Continúa la operación de pedidos en EC-F1-14. |
| 34 | [Pedidos y entrega en laboratorio](../../../evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md). | Contexto candidato | Posventa en EC-F1-15. |
| 35 | [Devoluciones y reembolsos en laboratorio](../../../evidence/ecommerce-f1-15-aftercare-local-20261212.md). | Contexto candidato | Conciliación en EC-F1-16. |
| 36 | [Liquidaciones y reportes en laboratorio](../../../evidence/ecommerce-f1-16-settlements-local-20261212.md). | Contexto candidato | Avisos y documentos fiscales en EC-F1-17. |
| 37 | [Contrato, avisos y registro fiscal en laboratorio](../../../evidence/ecommerce-f1-17-communications-local-20261212.md). | Contexto candidato | Panel de operaciones en EC-F1-18. |
| 38 | [Panel operativo en laboratorio](../../../evidence/ecommerce-f1-18-market-operations-local-20261212.md). | Contexto candidato | QA del candidato comercial en EC-F1-19. |
| 39 | [Candidato comercial validado en laboratorio](../../../evidence/ecommerce-f1-19-commercial-candidate-local-20261212.md). | Contexto candidato | Paquete, staging y migración comercial pendientes. |

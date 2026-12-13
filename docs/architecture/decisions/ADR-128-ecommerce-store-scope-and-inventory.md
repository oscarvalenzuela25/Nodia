# ADR-128 — Ámbito de tienda e inventario para Nodia Ecommerce

> Estado propuesto. Administración y preparación de vitrina calificadas en EC-F0-07.
> Cierre técnico comercial actualizado el 2026-12-12. Implementación en laboratorio pendiente.
> Fecha 2026-12-04.
> Alcance administrativo y recomendación de render actualizados el 2026-12-07.

## Contexto

Nodia Ecommerce debe publicar tiendas para varios negocios desde un mismo
artefacto y usar un módulo propio en `nodia-server`. Negocios ya posee el
catálogo comercial, permisos y un POS transaccional. La marca `is_publish` es
una intención editorial general con revisión independiente. La ficha y galería
de producto tienen lectura privada. El cobro online necesita una reserva y
conciliación que sobrevivan al tránsito por el proveedor, dentro de un ámbito
comprobable por tienda y negocio.
[Ficha de producto](../../features/businesses/06-product-detail-publishing-plan.md) ·
[ADR-127](ADR-127-product-publication-revision.md) ·
[Auditoría del commit base](../../features/nodia-ecommerce/nodia-reuse-audit.md).

## Opciones consideradas

| Opción | Ventaja | Costo y riesgo |
| --- | --- | --- |
| A · Instancia y despliegue por comercio | Aísla fallos de aplicación y permite infraestructura dedicada. | Aumenta trabajo de alta, releases, soporte, migraciones, backups y auditoría. Varios frontends se pueden versionar juntos, con riesgo de divergencia operativa. |
| B · Módulo común con ámbito por negocio y tienda | Repite el alta por configuración, comparte releases y permite operaciones de inventario en PostgreSQL junto al POS. | Exige aislamiento en consultas, caché, media, trabajos y recuperación. Los recursos compartidos requieren cuotas y medición. |
| C · Servicio de comercio con inventario sincronizado | Independencia de evolución y operación. | Introduce consistencia eventual entre POS, catálogo, stock y checkout. Hay que operar compensaciones, replays autorizados, eventos y sincronización de identidades desde el primer comercio. |

## Decisión propuesta

Adoptar B como hipótesis de F0. Mantener la opción de infraestructura dedicada
para requisitos demostrados de aislamiento o capacidad. Las pruebas de F0
determinan si el inventario compartido es viable desde el piloto.

### Propiedad y alcance de la tienda

- Usar `business_id` como ámbito del comercio y `store_id` como identidad
  estable del canal web. El piloto admite una tienda activa por negocio. El
  modelo admite más tiendas de un mismo negocio con configuración independiente
  y política explícita de inventario y visibilidad. Los dominios son aliases
  verificables de una tienda y su estado controla resolución y TLS.
- Administrar desde **Negocios → Market → Ecommerce** en
  `/business/:id?section=ecommerce`. La autoridad canónica es
  `/business`, con verificación de negocio, tienda, recurso y acción
  en las APIs privadas de Ecommerce. El panel y sus lecturas se cargan
  al activar la pestaña. [Contrato F0 de Market](../../features/nodia-ecommerce/implementation/market-f0.md).
- En F0, el dueño o `super_admin` guarda una revisión interna de
  contenido. La plantilla define claves fijas para Inicio y Productos
  y claves opcionales con habilitación por tienda. Cada switch conserva
  el contenido al desactivar la sección. Las rutas públicas de F1 leen
  una revisión publicada.
- Resolver las tiendas públicas desde el host
  verificado y activo, en un proxy con forwarding controlado. Los hosts sin
  asociación vigente reciben respuesta de host desconocido. Los callbacks
  resuelven el ámbito por un intento y conexión persistidos, con verificación
  propia del proveedor y del medio. Una señal del browser sólo inicia
  observación o el paso server-to-server que documenta el PSP.
- Verificar propiedad mediante TXT por ámbito y comprobar TLS en un
  ingreso fijo del operador. Un trabajo persistido registra cada observación.
  El alias activo resuelve su principal en Server y la vitrina emite
  la redirección de documento. El cliente HTTP interno recibe ese
  destino como dato con caché privada.
  [Contrato EC-F1-02](../../features/nodia-ecommerce/implementation/platform-catalog-inventory.md#corte-de-vitrina).
- Generar HTML por cambios efectivos con una build de React Router 8
  en Node y servirlo desde el origen estático. Resolver host activo
  y publicación vigente antes de servir HTML, canonical, datos
  estructurados o sitemap. Habilitar la caché de HTML en el CDN
  después de medir convergencia y retiro en los dominios piloto.
  [Render y SEO por dominio](../../features/nodia-ecommerce/implementation/storefront-seo.md).
- Hacer explícito el ámbito en todas las consultas y escrituras. Usar FKs
  compuestas donde sirvan para impedir asociaciones cruzadas y constraints
  para unicidad por ámbito. Incluirlo en caché, objetos, cursores, trabajos,
  conciliación, deduplicación y auditoría. Evaluar RLS como segunda barrera
  sólo si la prueba valida roles de conexión, pool, jobs, migraciones y
  verificación de la política para quienes ejecutan consultas. PostgreSQL
  documenta los bypass de propietario y de roles privilegiados.
  [PostgreSQL Row Security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html).
- Habilitar comprador invitado en el dominio de la tienda con sesión de
  carrito y acceso verificable al estado de su pedido. Usar cookies de
  aplicación con ámbito de host o mecanismo equivalente y CSRF donde
  corresponda. Las credenciales administrativas quedan en su propia
  superficie. Un dominio de tienda sólo entrega proyecciones públicas y los
  recursos privados del comprador autenticado para ese ámbito.

### Catálogo editorial y stock

- Reutilizar `Product` como identidad operativa de SKU donde la venta comparte
  inventario con Negocios. Una ficha simple puede enlazar un SKU y una
  multicombinación agrupar varios SKUs del mismo negocio. Las altas y
  ediciones se ejecutan en Market → Productos. F0 define categorías
  planas por tienda y una relación de muchos a muchos que se edita desde
  la ficha de Productos. El selector se carga por intención y el vínculo
  tiene su propia revisión. Abrir la comparación de variantes preservando
  los IDs, ventas, facturas y auditoría existentes.
- Crear una publicación por tienda y ficha, con slug, colecciones, atributos
  públicos, revisión e imágenes aprobadas. Usar `is_publish` como selección
  editorial disponible para revisión, con alta pública explícita. Separar
  visibilidad y elegibilidad para vender. Por ejemplo, una ficha visible puede
  marcarse agotada. Generar derivados públicos aprobados para el CDN y mantener
  controles de cacheado e invalidación cuando se retire una publicación o medio.
- Adoptar una sola autoridad de inventario por SKU/ubicación con movimientos
  y reservas distinguibles. En F0 probar que todos los escritores implicados
  respetan el disponible después de reservas activas. Preservar los contratos
  de productos legados fuera del piloto y documentar el comportamiento de
  POS, OCR y ajustes si pretenden comprometer unidades ya asignadas. Si un
  escritor no puede respetar la reserva en ese corte, evaluar una asignación de
  stock separada para web con control de transferencias y sin duplicar unidades.
- Usar exclusivamente stock rastreado para vender productos físicos en F1.
  Probar importación de un SKU previo y cambio de actividad, unidad y control
  mientras existe una reserva. Las devoluciones requieren un movimiento
  expresamente confirmado. Las ventas históricas de POS retienen su semántica
  de anulación, tal como la verifica su prueba de integración.
  [Integración de ventas](../../../nodia-server/test/business-sales-checkout.integration.mjs).

### Bordes operativos

Checkout, intentos de pago y pedido pertenecen a Ecommerce. Inventario enlaza
con POS y OCR sólo en los efectos de sus casos de uso. La orden de compra
mantiene snapshots e identidades propias. Una proyección para reportes,
finanzas o administración se diseña después de acordar reconciliación y grano.
La evolución de Caja, Facturas y las lecturas de NodiaAI se rige por sus
contratos vigentes. [Política de ventas y reportes](../../mvp/94-business-point-of-sale-and-product-refactor.md#26-nodiaai-ventas-y-reportes-de-solo-lectura--r17-2026-10-30).

El almacenamiento transaccional enlaza la aceptación, inventario y los efectos
pendientes. La integración remota ocurre fuera de la transacción y su estado
incierto se observa por intento. Identificar las dependencias de worker,
reanudación y apagado en F0, con presupuestos y trazabilidad. La caché de
storefront usa host y revisión sólo para respuestas públicas. Carrito, pedido,
datos personales y retorno del PSP usan respuestas privadas y sin caché
compartida. La pausa de compras mantiene recepción y conciliación terminal.

## Resultado de EC-F0-02 — 2026-12-08

- El candidato enlazó dos tiendas a negocios distintos y resolvió el
  mismo slug y SKU por host y revisión. Las FKs compuestas rechazaron
  vínculos cruzados. El origen privado aceptó el ámbito informado por
  el proxy autenticado. La revalidación antes de servir caché bloqueó
  el host retirado y el pendiente incluso con objetos ya calentados.
  Mantener esas garantías al comparar los dos modos de render en
  EC-F0-03.
- La autoridad vigente de Negocios separó módulo, membresía y datos
  ajenos. Productos permitió al colaborador activo editar un alias de
  un SKU propio. Para EC-F0-08 y EC-F0-09 se conserva el guard
  `/business` y una comprobación específica de negocio, tienda y
  dueño o `super_admin`.
- Las consultas por `business_id` y `store_id` y las FKs compuestas
  quedan como base del candidato. RLS funcionó con un lector acotado
  en la misma conexión y se comprobó el reinicio de su contexto al
  volver al pool. Evaluar su adopción cuando las identidades del
  runtime, los workers, las escrituras y las migraciones puedan pasar
  la prueba completa.

[Recibo de EC-F0-02](../../evidence/ecommerce-f0-02-scope-and-domains-20261208.md).

## Resultado de EC-F0-03 — 2026-12-08

El carril de F1.1 prepara los documentos con una build de React Router,
promueve las rutas cambiadas por tienda y sirve el resultado desde
Nginx en el VPS actual. El HTML inicial igualó al del SSR con caché.
Con caché fría, el origen de archivos evitó renderizar y leer la
proyección por solicitud. Calificar la caché externa de Cloudflare
para HTML antes de habilitarla y usar inicialmente el CDN para los
assets versionados.

El manifiesto activo controla la revisión, el estado y los medios por
host. Activar sólo lotes completos. Si el trabajo falla, conservar el
manifiesto elegible anterior. El retiro bloquea la entrega aunque
existan archivos de la revisión previa. Un rollback respeta las
retiradas y la elegibilidad vigente. F1 implementa estas garantías
con el evento durable y los controles del despliegue.
[Recibo de EC-F0-03](../../evidence/ecommerce-f0-03-render-and-vps-20261208.md).

## Resultado de EC-F0-07 — 2026-12-10

El candidato local y sus pruebas cubren el guard `/business`, el ámbito
de tienda, el borrador y la revisión independiente de las asignaciones.
El [cierre técnico](../../features/nodia-ecommerce/implementation/f0-handoff.md)
fija los contratos y límites para iniciar F1.1 con dos tiendas de prueba.
La aplicación integrada debe verificar publicación y retiro bajo la
caché externa durante la adopción.

Las reservas de inventario, el retorno de pago y la operación del
comercio conservan su calificación por carril después de validar la
vitrina. EC-F1-09 requiere la evidencia de EC-F0-04.

## Resultado de EC-F0-04 — 2026-12-12

El candidato en PostgreSQL mantiene `Product.stock` como saldo operativo
y registra cada compromiso sobre la posición de negocio, ubicación y
SKU. Los escritores toman Product en orden numérico ascendente. En
`READ COMMITTED`, la suma de compromisos y el reloj de vigencia se leen
en una sentencia posterior al último lock. La transacción que esperó
puede entonces observar la reserva que confirmó su competidora.
[Aislamiento en PostgreSQL 16](https://www.postgresql.org/docs/16/transaction-iso.html#XACT-READ-COMMITTED) ·
[Reloj de PostgreSQL 16](https://www.postgresql.org/docs/16/functions-datetime.html#FUNCTIONS-DATETIME-CURRENT).

Se conserva el inventario compartido como candidato para implementar
en EC-F1-09. Las rutas nativas actuales validan contra el saldo
operativo aunque hayan esperado por Product. La integración debe
alcanzar los puertos de POS y Product, las altas y cambios de
elegibilidad de Productos desde propuestas autorizadas, y OCR en el
mismo manager que factura y Caja. Probar las FK contra los locks de
Business, Store y revisión editorial. Si se confirma un escritor
incompatible, se evalúa la ubicación exclusiva con transferencias.
El ensayo carece de efecto sobre la habilitación de compras y el
estado propuesto de este ADR.
[Matriz de escritores y carreras](../../evidence/ecommerce-f0-04-shared-inventory-20261212.md).

## Resultado comercial de EC-F0-07 — 2026-12-12

Para EC-F1-09 implementar la opción B con Product como saldo único y
sumar compromisos por negocio, ubicación y SKU. La observación de
[F0-04](../../evidence/ecommerce-f0-04-shared-inventory-20261212.md)
descarta confiar en el lock nativo sin una lectura posterior. La
integración comprende también permisos de inventario, apertura
idempotente en `shadow`, censo de escritores, drenaje y control de las
FK y del outbox editorial. Sin cobertura completa se mantiene cerrada
la compra. La alternativa de ubicación exclusiva exige transferencias
trazadas y una nueva evaluación de conservación de unidades.

El [control de F0-07](../../evidence/ecommerce-f0-07-commerce-handoff-20261212.md)
comprobó en esquema reducido el vínculo de reserva al intento y pedido,
la identidad de variante y las restituciones parciales. Para F1-11 usar
la FK desde la reserva al par intento/pedido. Cada propósito tiene una
reserva por intento. La conversión tardía usa los datos del pedido.
El [contrato de F1-09](../../features/nodia-ecommerce/implementation/platform-catalog-inventory.md#modelo-e-invariantes)
fija las claves y el orden de los escritores.

[F0-05](../../evidence/ecommerce-f0-05-payment-qualification-20261212.md)
y [ADR-134](ADR-134-ecommerce-first-payment-lane.md) separan el reloj
del compromiso y el estado del PSP. El [perfil de F0-06](../../features/nodia-ecommerce/implementation/commerce-pilot-profile.md)
aporta datos sintéticos. El [traspaso](../../features/nodia-ecommerce/implementation/f0-commerce-handoff.md)
delimita el desarrollo y las pruebas de F1.2. El comercio productivo y
la recuperación tras restaurar una copia requieren pruebas propias.
La referencia conserva el corte estable en pausa y compras deshabilitadas.

## Consecuencias

- Provisionar un segundo cliente exige configuración, dominio y credenciales
  del comercio. El uso de la misma versión se verifica con ambas tiendas.
- La introducción de reservas y ubicación afecta a escritores simultáneos.
  Requiere prueba transaccional y una migración aditiva con fuente, backfill,
  conciliación de saldos y estrategia de corte por alcance.
- El diseño suma obligaciones de enrutamiento, TLS, aislamiento de caché,
  versionado de tema, capacidad compartida y recuperación por tienda.
- La verificación de F0 y F1 abarca la última unidad entre POS y web, pago tardío, solicitudes de
  un ID, objeto o recibo de otro comercio, revocación de dominio con caché,
  convergencia de un trabajo reintentado y restauración aislada de intentos
  externos que quedan por conciliar.

## Verificación del inventario en laboratorio · 2026-12-12

[EC-F1-09](../../evidence/ecommerce-f1-09-shared-inventory-20261212.md) integró los escritores nativos
bajo el lock de Product. PostgreSQL relee compromisos en otra sentencia
con READ COMMITTED y reloj de base. El diario conserva la apertura por
ubicación y SKU. La activación por negocio requiere conciliar, drenar
versiones antiguas y repetir QA con los consumidores comerciales.
El estado de la decisión se conserva.

## Referencias

- [Plan118 y criterios de F0](../../mvp/118-nodia-ecommerce-research-plan.md#7-decisiones-pendientes-y-primer-paso).
- [Protocolo de ensayos F0](../../features/nodia-ecommerce/implementation/feasibility.md) y [contrato candidato de inventario](../../features/nodia-ecommerce/implementation/platform-catalog-inventory.md).
- [ADR-081 sobre datos de Negocios](ADR-081-module-access-and-business-data-scope.md).
- [ADR-092 sobre rutas estables](ADR-092-stable-module-navigation-routes.md).
- [ADR-120 sobre stock opcional](ADR-120-optional-product-stock.md).

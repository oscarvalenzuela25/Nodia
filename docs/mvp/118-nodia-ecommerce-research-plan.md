# Nodia Ecommerce — investigación y plan de producto

> Investigación del 2026-12-04. Plan de producto para revisión e implementación por etapas.
> Repositorio examinado en `origin/development`, commit `a07c0e086`.

La [revisión de EC-F1-21 del 2026-12-12](../features/nodia-ecommerce/implementation/reference-template-and-demo.md)
registra la plantilla comercial reutilizable como objetivo confirmado.
La base se configura por cliente y las personalizaciones se acuerdan a
pedido. La propuesta dedica el dominio de Nodia a demo y prueba privada.
El corte real en ese host queda en pausa. Completar catálogo antes del
bloque comercial sigue siendo la secuencia.
EC-F1-21C y D califican Market demo, los escenarios de Ajustes y la
vitrina privada del dueño en laboratorio. EC-F1-21E comprobó ambas
vitrinas en Cloudflare Pages preview y midió la CPU de la Function.
[QA EC-F1-21C](../evidence/ecommerce-f1-21c-market-demo-20261212.md) ·
[QA EC-F1-21D](../evidence/ecommerce-f1-21d-reference-settings-20261212.md) ·
[Evidencia EC-F1-21E](../evidence/ecommerce-f1-21e-reference-pages-preview-20261212.md).

La [especificación técnica del 2026-12-05](../features/nodia-ecommerce/implementation/README.md)
detalla el orden, contratos, migraciones y pruebas de cada ticket.
El ámbito A/B y la entrega estática están calificados en laboratorio.
La pestaña y la lectura privada de tienda están implementadas en
[EC-F0-08](../features/nodia-ecommerce/implementation/market-f0.md#ec-f0-08--entrada-y-carga-exclusiva-por-activación).
EC-F0-09 verifica el alta, el borrador y las categorías.
[QA de Market](../evidence/ecommerce-f0-09-market-draft-20261210.md).
EC-F0-07 cierra la administración y la preparación técnica de la vitrina.
El [cierre comercial del 2026-12-12](../features/nodia-ecommerce/implementation/f0-commerce-handoff.md)
dio paso a [EC-F1-09](../evidence/ecommerce-f1-09-shared-inventory-20261212.md) en laboratorio.
[EC-F1-10](../evidence/ecommerce-f1-10-cart-quotes-20261212.md) verificó el carrito y las
cotizaciones sin efectos de compra. [EC-F1-11](../evidence/ecommerce-f1-11-guest-attempts-20261212.md)
verificó la reserva ligada al pedido y la apertura sintética. [EC-F1-12A](../evidence/ecommerce-f1-12a-fintoc-local-20261212.md)
implementó las sesiones de Fintoc tras un ensayo HTTP local.
[EC-F1-12B](../evidence/ecommerce-f1-12b-fintoc-payments-local-20261212.md) verificó los pagos simulados.
[EC-F1-12C](../evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md) verificó señales firmadas y recuperación.
[EC-F1-12D y E](../evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md) verificaron reembolsos, pedidos y reservas.
[EC-F1-13](../evidence/ecommerce-f1-13-storefront-purchase-local-20261212.md) verificó el recorrido invitado en dos tiendas.
[EC-F1-14](../evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md) verificó pedidos, entrega y cancelación en local.
[EC-F1-15](../evidence/ecommerce-f1-15-aftercare-local-20261212.md) verificó devoluciones, reintegros y reembolsos simulados.
[EC-F1-16](../evidence/ecommerce-f1-16-settlements-local-20261212.md) verificó diferencias, liquidaciones y reportes con el perfil sintético.
[EC-F1-17](../evidence/ecommerce-f1-17-communications-local-20261212.md) verificó avisos, contrato y registro fiscal sintéticos.
[EC-F1-18](../evidence/ecommerce-f1-18-market-operations-local-20261212.md) incorporó el panel de pedidos, posventa, finanzas y privacidad de ensayo.
[EC-F1-19 comercial](../evidence/ecommerce-f1-19-commercial-candidate-local-20261212.md) verificó la vitrina y Market con dos negocios y Fintoc simulado.
[EC-F1-20 comercial](../evidence/ecommerce-f1-20-commercial-staging-20261212.md) verificó el paquete, la migración y el staging en CI.
[EC-F1-21 preactivación](../evidence/ecommerce-f1-21-catalog-preflight-20261213.md) verificó la publicación y recuperación del catálogo en laboratorio.
[EC-F1-22 recuperación](../evidence/ecommerce-f1-22-recovery-lab-20261213.md) restauró dos tiendas y reconcilió efectos pendientes con proveedores simulados. La configuración de Fintoc queda para el final.
La compra y el corte estable siguen en pausa.
EC-F1-01 verificó el build de vitrina con dos comercios y Server aislado.
EC-F1-02 comprobó configuración, permisos, TXT, HTTPS y dominio principal.
EC-F1-03 verifica el catálogo privado con fichas, SKUs y variantes de
Market. EC-F1-04 incorpora medios, revisiones y publicación editorial.
EC-F1-05 verifica catálogo, búsqueda e invalidación de origen.
EC-F1-07 implementa la administración editorial de contenido en Market.
EC-F1-08 entrega la vitrina responsiva con la misma build para las dos
marcas. EC-F1-06 incorpora alta repetible, revisión de importación y
exportación por archivo. El dominio estable de Pages verifica la
entrega estática de la vitrina sintética de Almacén Naranjo. Resta
conectar la publicación desde Market al mismo proyecto.
[Pasos de cierre F1.1](../features/nodia-ecommerce/implementation/verification-and-rollout.md#cierre-de-f11-en-pages).
[Transferencia de catálogo](../evidence/ecommerce-f1-06-catalog-transfer-20261210.md) ·
[Prueba en Pages](../evidence/ecommerce-f1-pilot-domain-and-cdn-20261210.md).
[Evidencia de administración editorial y vitrina](../evidence/ecommerce-f1-07-08-editorial-storefront-20261210.md).
[Evidencia pública A/B](../evidence/ecommerce-f1-05-public-catalog-cache-20261210.md).
[Evidencia editorial](../evidence/ecommerce-f1-04-editorial-publication-20261210.md).
[Evidencia del catálogo](../evidence/ecommerce-f1-03-catalog-drafts-20261210.md).
[Cierre de F0](../features/nodia-ecommerce/implementation/f0-handoff.md) ·
[Evidencia de la vitrina base](../evidence/ecommerce-f1-01-two-stores-20261210.md).

**Ajuste F0 del 2026-12-07.** La administración comienza en **Negocios →
Market → Ecommerce**. El panel y sus consultas se cargan al seleccionarlo.
El dueño y `super_admin` guardan un borrador interno con contenido editable,
Inicio y Productos obligatorios. Nosotros, Contacto y Preguntas
frecuentes tienen un switch por sección.
Las categorías son planas. En **Market → Productos** se cargan los productos
y desde cada ficha se les asignan una o varias categorías.
[Alcance y decisiones de primera versión](../features/nodia-ecommerce/implementation/market-f0.md).

## Objetivo

Crear una plataforma de comercio propia con Shopify como referencia de
funcionalidad. La primera tienda debe resolver la venta completa y el segundo
comercio debe poder repetir el recorrido con el mismo producto, configurando su
dominio, identidad visual, catálogo, cobro, despacho y documentos. El catálogo
puede partir de Negocios de Nodia, y `nodia-server` será el backend mediante un
módulo Ecommerce. La tienda pública `nodia-ecommerce` usará el stack de
`nodia-client`. La experiencia y la identidad visual serán propias.

| Investigación | Qué aporta |
| --- | --- |
| [Matriz funcional de Shopify](../features/nodia-ecommerce/shopify-capability-matrix.md) | Capacidades del comerciante y comprador, condiciones de plan/país, evidencia primaria y entrega candidata. |
| [Auditoría de reutilización de Nodia](../features/nodia-ecommerce/nodia-reuse-audit.md) | Contratos que existen en el commit base, autores de escrituras de stock y fronteras que hay que validar. |
| [Integraciones y piloto chileno](../features/nodia-ecommerce/integrations-and-chile.md) | Pagos, logística, impuestos, privacidad, avisos y migración. Distingue la evidencia documental, sandbox y operación por comercio. |
| [Especificación de implementación](../features/nodia-ecommerce/implementation/README.md) | Tickets ordenados, dependencias, contratos compartidos, evidencia de cierre y trazabilidad de las 76 capacidades. |
| [ADR-128 propuesto](../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md) | Ámbito por negocio y tienda, autoridad de stock, superficies y costo de las alternativas. |
| [Fichas candidatas para NodiaAI](../nodia-ai/knowledge/nodia-ecommerce/README.md) | Vocabulario y límites del producto. Las fichas están en borrador, con integración conversacional sin registrar. |

## 1. Qué significa paridad con Shopify

La unidad de comparación es la tarea completa. Cada familia de la matriz
identifica al actor, el resultado observable, las condiciones en Shopify y la
vía propuesta en Nodia. La edición de un producto y una publicación rastreable,
por ejemplo, se validan por separado. La gestión de pedidos debe demostrar el
ciclo con cobro, despacho y reembolso comprobados.

Shopify combina funciones del administrador y la tienda, productos adicionales y
redes comerciales. Su documentación actual sitúa Shopify B2B base en Basic,
Grow, Advanced y Plus, con diferencias en asignación directa y pagos avanzados.
La disponibilidad de las extensiones de checkout depende de la pantalla y del
plan. Chile se cubre con pasarelas externas según el listado de Shopify
Payments y su directorio local. [B2B por plan](https://help.shopify.com/en/manual/b2b/getting-started/plan-features) ·
[Extensiones de checkout](https://shopify.dev/docs/apps/build/checkout/technologies) ·
[Países de Shopify Payments](https://help.shopify.com/en/manual/payments/shopify-payments/supported-countries) ·
[Pasarelas en Chile](https://www.shopify.com/cl/aceptar-pagos-en-linea).

La plataforma propia debe poder servir estos recorridos por etapas. El acceso
a redes de terceros, hardware, financiamiento, crédito y servicios de merchant
of record se evalúa por integración y elegibilidad. La etapa de paridad de
ecosistema se mide por casos de uso conectados y proveedores disponibles.
[Mapa de productos Shopify](https://help.shopify.com/en).

## 2. Piloto comercial propuesto

- Dos negocios independientes de ejemplo, con catálogo físico B2C, datos
  sintéticos, marca y dominio diferentes. El país piloto **Chile**, la moneda
  **CLP**, el idioma inicial **es-CL** y una ubicación de preparación por
  comercio son hipótesis que deben contrastarse con el primer caso de uso.
- Comprador invitado que encuentra un producto, elige variante si existe, ve
  el total y plazo de entrega, paga en la pasarela, recibe la confirmación y
  consulta su pedido. Despacho por zona tarifada y retiro en una ubicación con
  instrucciones. La compra se recupera tras cerrar la pestaña o perder el
  retorno de pago, mediante observación de Server y un acceso verificado.
- Comercio que habilita su tienda, publica una selección de productos,
  configura reglas, prepara y despacha un pedido, tramita una devolución,
  concilia cobros y exporta. El inicio usa una pasarela alojada por tienda
  calificada para el carril seleccionado. Las devoluciones se registran y se
  reembolsan por la vía respaldada por ese carril.
- La demostración de replicabilidad exige una segunda tienda configurada,
  publicada y operada con el mismo artefacto desplegado, con un catálogo
  distinto y ventas que afecten sólo al negocio correspondiente. Medir pasos,
  intervenciones de soporte, tiempo de alta y los puntos que requieran código.

### Alta, mantenimiento y salida de un comercio

| Paso | Configuración propuesta y evidencia |
| --- | --- |
| Alta | Abrir Market → Ecommerce dentro del negocio autorizado. Crear una tienda en borrador con ID estable y preparar su dominio en F1. Asignar permisos por acción y negocio. Probar rechazo de cruce entre comercios. |
| Marca | Guardar en F0 el contenido de las secciones de plantilla con Inicio y Productos obligatorios. En F1 ampliar marca, navegación y textos legales y habilitar vista previa y publicación por revisión. Migrar configuraciones de plantilla por versión. |
| Dominio | Verificar control DNS, aprovisionar HTTPS, elegir host canónico y gestionar redirecciones válidas. Estados explícitos desde pendiente hasta activo y revocado. En F1 el operador puede coordinar el alta DNS/TLS desde el procedimiento de servicio. |
| Operación | Configurar moneda, zona horaria, remitente, origen, zonas, impuestos, política de devoluciones y credenciales por comercio. Validar cada integración con comprobaciones de configuración y ejecución identificadas. |
| Datos | Cargar los productos en Market → Productos y vincular sus SKUs a la configuración de la tienda con vista previa y aviso de errores. Entregar al comercio un catálogo exportable y registrar encargados, retención, solicitudes de datos y restauración. |
| Pausa y salida | Pausar compras nuevas, resolver pedidos, pagos y devoluciones pendientes, exportar, retirar dominio y revocar credenciales. Preservar registros sujetos a conservación y tramitar la eliminación o seudonimización que corresponda. |

## 3. Arquitectura candidata

```mermaid
flowchart LR
    Buyer[Comprador en dominio de tienda] --> Web[nodia-ecommerce]
    Staff[Operador autenticado] --> Admin[Negocios / Market / Ecommerce]
    Web --> Storefront[API pública de Ecommerce]
    Admin --> Management[API administrativa de Ecommerce]
    Storefront --> Commerce[Módulo Ecommerce en nodia-server]
    Management --> Commerce
    Commerce --> Inventory[Inventario de Negocios]
    POS[POS, Productos y OCR] --> Inventory
    Commerce --> DB[(PostgreSQL)]
    Inventory --> DB
    Commerce --> Jobs[Cola durable y conciliación]
    Jobs --> Partners[Pagos, envío, aviso y fiscalización]
    Partners --> Callbacks[Recepción de señales del proveedor]
    Callbacks --> Commerce
```

**Storefront.** Crear una app pública en el monorepo con React, TypeScript,
Vite, React Router, MUI/Emotion, TanStack Query, Axios, React Hook Form/Zod,
i18next y Vitest conforme al manifiesto de Client. Reutilizar primitivas,
convenciones y contratos comunes cuando su compatibilidad se compruebe,
incluidos sileo para acciones y boneyard-js para la carga inicial de datos.
Cargar marca y catálogo por tienda. En Client, la administración se abre
en `/business/:id?section=ecommerce` bajo la autoridad de `/business`.
El panel y sus lecturas se inician al activar la pestaña. Server comprueba
el negocio, la tienda y la acción. [Stack de Client](../../nodia-client/package.json) ·
[Guía de diseño](../../nodia-client/DESIGN.md) ·
[Rutas estables](../architecture/decisions/ADR-092-stable-module-navigation-routes.md).

**Render público.** Una build de React Router 8 genera el HTML de
las rutas afectadas al publicar. Nginx lo sirve desde el VPS actual.
Cloudflare cachea primero los assets versionados. EC-F0-03 verificó
la equivalencia del HTML y la diferencia de carga frente a SSR con
caché. F1 implementa canónicos, paginación enlazable, sitemap y datos
estructurados desde la misma proyección. La adopción por comercio
verifica el presupuesto y la vigencia de la caché de documentos.
[Stack, regeneración y QA SEO](../features/nodia-ecommerce/implementation/storefront-seo.md) ·
[Estudio de CDN y Next.js](../features/nodia-ecommerce/implementation/deployment-feasibility.md) ·
[Medición EC-F0-03](../evidence/ecommerce-f0-03-render-and-vps-20261208.md).

**Server.** Módulo vertical NestJS, TypeORM y PostgreSQL, con DTOs, controladores
delgados y casos de uso. La versión HTTP existente aloja las superficies
de tienda pública, administración autenticada y entradas por pasarela.
Empezar con módulos internos y puertos para cobros, despacho, correo y emisión
fiscal. Inventario y Ecommerce necesitan una transacción común en los efectos
locales. El trabajo remoto se observa con intentos durables y plazos acotados,
y el proceso de background se integra al patrón operativo de Server después
de verificar su compatibilidad. [Reglas de Server](../../nodia-server/AGENTS.md) ·
[Paquete Server](../../nodia-server/package.json) ·
[CI/CD del monorepo](../architecture/decisions/ADR-097-monorepo-production-release-pipeline.md).

**Aislamiento.** Resolver el comercio desde un ámbito administrativo comprobado
o desde un host de tienda activo y verificado en la entrada pública. Vincular
consultas, FKs, objetos, recibos, caché, búsquedas, exportaciones y trabajos al
negocio y la tienda que corresponden. Usar DTOs públicos con lista de campos,
cachear sólo proyecciones anónimas por host, idioma, moneda y revisión, y excluir
carrito, checkout, pedido y cuenta de caché compartida. Tokens de invitado con
entropía suficiente, vigencia, revocación y alcance acotado. Pruebas de
aislamiento con dos comercios y actores distintos en entorno aislado.
[ADR-128 propuesto](../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md).

### Datos y autoridad

| Ámbito | Entidades candidatas | Fuente de verdad |
| --- | --- | --- |
| Negocio y canales | Negocio, tienda, dominio, configuración versionada, perfiles y canal | Negocios conserva identidad/propiedad. Ecommerce posee configuración de tienda y publicación por canal. |
| Catálogo y precio | Ficha comercial, opciones, variantes, vínculo con SKU, oferta y colección | El SKU reutiliza identidad comercial de `Product` donde corresponda. La oferta pública posee atributos de venta web, política de precio y medios aprobados. |
| Stock | Ubicación, saldo, reservas y movimientos referenciados | Una autoridad por SKU/ubicación. `Product.stock` sigue siendo el saldo operativo. EC-F1-09 integra a los escritores y descuenta compromisos vigentes al calcular el disponible. |
| Compra | Carrito, cotización, pedido y líneas, comprador/invitado y dirección | Server recalcula. El pedido fija instantáneas de importes, descripciones, impuestos, despacho, políticas y moneda al aceptar la compra. |
| Dinero | Intento, transacción, reembolso, evento y conciliación | El proveedor acredita el resultado remoto. Server lo verifica y lo registra, incluidos autorizaciones, capturas y anulaciones según el medio. Los montos usan unidades menores y moneda, con redondeo explícito. |
| Cumplimiento | Preparación, seguimiento, devolución, documento fiscal, aviso y auditoría | Cada efecto se registra por pedido y fuente. Se permite conciliación por ítem, monto, referencia y resultado. |

## 4. Compra, cobro y recuperación

1. El carrito calcula una propuesta. Al confirmar, Server valida tienda,
   oferta, SKU, precio vigente, descuentos aplicables, impuesto, entrega y
   existencia. Si cambió el total o la entrega, mostrar el nuevo cálculo para
   que el comprador lo acepte. Reservar
   stock al iniciar un intento de pago y fijar el pedido pendiente en una
   transacción. La vigencia local de la reserva y el cierre remoto del pago se verifican por separado.
2. Persistir intento y referencia antes de contactar la pasarela. Como contrato
   interno, usar una clave de intención por tienda y operación ligada a los
   datos confirmados. Una repetición idéntica recupera el recibo y un payload
   distinto con la misma clave devuelve conflicto. Enviar una clave al proveedor
   sólo cuando su API ofrece ese contrato para la operación.
3. Tratar el retorno del navegador como entrada de observación. Verificar el
   resultado desde Server con el mecanismo de la pasarela y comprobar comercio,
   referencia, importe, moneda y estado antes de habilitar preparación. Deduplicar
   señales por identidad del proveedor y sus efectos por transacción lógica.
   Un timeout queda en verificación hasta disponer de observación suficiente.
   La recuperación sin retorno acredita un estado verificable por el carril,
   que puede ser el vencimiento o una excepción que requiera conciliación.
4. Convertir la reserva al registrar el cobro pagable según la política del medio.
   La liberación y la confirmación concurrentes se serializan. Ante un cobro
   tardío con reserva vencida, intentar asignación atómica y, si falta stock,
   registrar excepción para reembolso o resolución explícita. La notificación y
   el documento fiscal siguen transiciones y reglas propias.
5. Mantener estados de pedido, pago, preparación y devolución por separado. Una
   devolución puede incluir varias líneas y un reembolso parcial confirmado
   puede preceder o seguir a la recepción. Reponer únicamente tras decisión
   sobre la unidad y un único movimiento. Conciliar bruto, reembolsos, comisiones
   y liquidación según los datos efectivos del PSP.

El [ADR-134 propuesto](../architecture/decisions/ADR-134-ecommerce-first-payment-lane.md)
propuso originalmente Webpay Plus estándar de integración. Dos altas
idénticas produjeron tokens distintos. La apertura voluntaria y el
retorno se rigen por el [contrato de recuperación](../features/nodia-ecommerce/implementation/f0-commerce-handoff.md#retorno-y-recuperación).
Un pago incierto impide otra apertura aunque se libere el inventario.

Desde el inicio, el operador debe poder encontrar por referencia un pago
pendiente, una diferencia de conciliación o un reembolso inconcluso, con el
siguiente paso de observación y acceso registrado. [Contratos divergentes y
pruebas de pago](../features/nodia-ecommerce/integrations-and-chile.md).

## 5. Entregas y dependencias

| Entrega | Contenido | Resultado para cerrar el alcance |
| --- | --- | --- |
| F0 · Market y viabilidad de la vitrina | Preparar pestaña bajo demanda, borrador de secciones fijas y categorías planas asignadas desde la ficha del producto. Calificar ámbito tienda/negocio, dominio y render. | Borrador recuperable por negocio, cero solicitudes del panel antes de abrirlo, evidencia de aislamiento A/B y comparación de SEO y caché. [F0 de Market](../features/nodia-ecommerce/implementation/market-f0.md). |
| F1.1 · Tienda y catálogo | Publicar la plantilla y catálogo en el dominio estable de Pages. Incorporar categorías de F0, productos simples y variantes por SKU, búsqueda, precios, disponibilidad informativa acreditada, medios, alta desde Productos y SEO. | La misma versión crea A/B con aislamiento comprobado. La primera tienda pública presenta su revisión vigente, con checkout deshabilitado. Comprobar publicación, retirada e invalidación. [Alcance F1](../features/nodia-ecommerce/implementation/f1-scope.md). |
| F2 · Primer corte de catálogo y navegación | Ampliar la vitrina con colecciones manuales, atributos públicos y filtros. | Dos catálogos aislados con navegación y fichas consistentes en móvil y escritorio. Publicar y retirar cambios de contenido con caché caliente. [Primer corte F2](../features/nodia-ecommerce/implementation/parity-expansion.md#primer-corte-de-f2). |
| F1.2 · Compra completa | Carrito, invitado, cálculo, reserva, un PSP alojado y seguimiento básico. Validar despacho por zona, retiro, impuestos y fiscalización según el comercio piloto. | Compra, rechazo, expiración, duplicado, retiro, seguimiento, recuperación sin retorno y pago tardío comprobados. |
| F1.3 · Operación y piloto | Gestión de pedidos, preparación, avisos, devolución y reembolso básico, conciliación, informes y export iniciales, soporte, backup/restauración y plan de corte. | Dos recorridos aislados con catálogo e identidad diferentes. Piloto cobrable condicionado a validación del comercio, cobro y devolución reales autorizados, conciliación y emisión fiscal si aplica. |
| Resto de F2 · Madurez local y omnicanal | Varias ubicaciones, transferencias, transportistas y etiquetas, cuenta e historial, autoservicio y cambios, cupones y promociones combinables, automatizaciones, campañas, integraciones POS, reportes y canales. | Stock y pedidos sincronizados entre canales, reembolsos/fulfillment parcial y auditoría. Cada canal externo se califica por cuenta y país. |
| F3 · Mercados y extensibilidad | Mercados, idiomas, monedas, aduanas, B2B, catálogos segmentados, suscripciones, checkout configurable, API/embeds, webhooks para integradores y temas versionados. | Evidencia por país, modalidad, cuenta y caso. Contratos de extensión con permisos, versiones, límites y conciliación por ámbito. |
| E · Integraciones de ecosistema | Pagos acelerados y billeteras, redes de adquisición, marketplaces, partners, hardware, financiamiento y otros servicios comerciales. | Registro de necesidad de cliente, vía del partner, elegibilidad, coste y resultado probado cuando alguna se incorpore. |

**Secuencia.** F0 y F1.1 preparan la administración y la vitrina pública.
El primer corte de F2 completa catálogo y navegación sobre esa vitrina.
Al cerrar la experiencia pública se diseña el bloque final de checkout,
pago y despacho. Los ensayos de inventario, pasarela y entrega de F0
califican entonces F1.2 y F1.3. El resto de F2/F3 se prioriza con la
evidencia del alcance correspondiente y las demandas de los comercios.
[Secuencia confirmada](../features/nodia-ecommerce/implementation/f1-scope.md#secuencia-confirmada).

## 6. Calidad, operación y riesgos

| Área | Evidencia requerida antes de adopción |
| --- | --- |
| Aislamiento | A/B con el mismo slug, códigos y rutas. Comprobar lista, detalle, imágenes, caché, export, notas de pedido, sesión, cambio de propietario, suspensión y callbacks de comercios distintos. |
| Carga de Market | En escritorio y móvil, comprobar cero solicitudes propias de Ecommerce antes de activarlo. Cubrir apertura directa, salida, errores con reintento local y cambio de negocio durante una lectura. [QA candidato F0](../features/nodia-ecommerce/implementation/market-f0.md#aceptación-a-incorporar-en-qa). |
| Inventario y venta | Probar la última unidad entre POS y web, OCR y ajustes bajo reserva, cambio de precio concurrente, stock sin control, expiración, pago tardío, cancelación y devolución. Verificar transacciones con PostgreSQL y contratos existentes de POS. |
| Incidencias de pago | Rechazo, abandono, retorno perdido, eventos duplicados/fuera de orden y caída durante el reembolso. Conciliar estado y monto por fuente, y comprobar alarmas y operación manual auditada. |
| Móvil, a11y y SEO | Storefront y compra por teclado y lector, errores ligados a campos, manejo de foco, confirmación legible, varios anchos y moneda/idioma. Objetivo WCAG 2.2 AA en superficies propias, con recorrido externo separado por PSP. Verificar HTML inicial, páginas enlazables, canonical, sitemap, variantes y retiro por dominio. [SEO por tienda](../features/nodia-ecommerce/implementation/storefront-seo.md) · [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/) |
| Rendimiento | Fijar presupuesto por ruta tras medir prototipo en móvil y escritorio. Para tráfico suficiente usar p75 de LCP, INP y CLS, con las referencias de 2,5 s, 200 ms y 0,1 respectivamente. Medir TTFB, invalidación, consultas por página y efectos de terceros. [Core Web Vitals](https://web.dev/articles/vitals) |
| Comercial y regulatorio | Checkout transparente, textos y plazos parametrizados, operación de solicitudes de privacidad, comprobante, flujo de devolución y retención acordada por comercio. Identificar dependencias del operador y evidencia oficial en [integraciones](../features/nodia-ecommerce/integrations-and-chile.md). |
| Release y soporte | Construir y promover el storefront como unidad versionada en CI/CD. Validar compatibilidad con Server/worker y migraciones aditivas, staging separado, restauración aislada, rollback de frontend y pausa de compras con recepción/conciliación activa. |
| Capacidad y costos | Medir por tienda altas, catálogo, sesiones, conversión, pedidos/retornos y horas de soporte. Separar coste compartido, coste por tienda y variable por pedido (PSP, envío, mensajes, documentos, almacenamiento/egreso). Simular escenarios con tarifas contratadas y volúmenes del piloto cuando existan. |

Las regresiones unitarias cubrirán cotización, unidades de dinero y stock,
políticas, parsing y transiciones. La integración aislada cubrirá persistencia,
sesiones, autoridades, concurrencia, idempotencia y fallos entre sistemas.
Redactar la suite funcional en [QA por producto](../QA/README.md) al implementar
los recorridos. Registrar release, entorno, casos, suite de Negocios afectada y
limpieza, con la cuenta activa `super_admin` para QA funcional y pruebas de
autorización aisladas para roles específicos.

## 7. Decisiones pendientes y primer paso

- [x] **EC-00.0** Levantar la matriz Shopify, el punto de partida del monorepo,
  alternativas de integración, propuesta técnica y continuidad documental.
- [x] **EC-00.0b** Especificar el recorrido para otro agente, desde el
  laboratorio y contratos F1 hasta la expansión por familia, con criterios
  de QA, migración, corte y recuperación. [Índice de tickets](../features/nodia-ecommerce/implementation/README.md).
- [x] **EC-00.0c** Registrar las decisiones de primera versión de Market.
  Plantilla fija con Inicio y Productos, switches para Nosotros, Contacto
  y Preguntas frecuentes, borrador interno, categorías planas, asignación
  múltiple desde la ficha y operación por dueño o `super_admin`.
  [EC-F0-08 y EC-F0-09](../features/nodia-ecommerce/implementation/market-f0.md).
- [x] **EC-00.0d** Registrar las decisiones del primer catálogo público de
  F1.1. Productos simples y variantes por SKU, navegación por categorías
  de F0. El 2026-12-10 se confirmó el dominio estable de Pages. Las colecciones se incorporan en
  una ampliación. [Decisiones de F1.1](../features/nodia-ecommerce/implementation/f1-scope.md#decisiones-confirmadas-el-2026-12-07).
- [x] **EC-00.0e** Confirmar la vitrina completa antes de diseñar
  checkout, cobro y despacho. [Orden de producto](../features/nodia-ecommerce/implementation/f1-scope.md#secuencia-confirmada).
- [x] **EC-00.0f** Bosquejar Inicio, Catálogo y Ficha en móvil y
  escritorio a partir de un comercio de ejemplo.
  [Boceto y estados](../features/nodia-ecommerce/implementation/storefront-design.md).
- [x] **EC-00.0g** Preparar el boceto de minimarket y la propuesta
  del primer corte de F2 con colecciones, atributos y filtros.
  [Comparación](../features/nodia-ecommerce/implementation/storefront-design.md#la-misma-plantilla-en-un-minimarket) ·
  [Propuesta de F2](../features/nodia-ecommerce/implementation/f2-catalog-discovery.md).
- [x] **EC-00.0h** Detallar en discovery cómo el dueño configura
  Almacén Naranjo, guarda, previsualiza, publica y retira fichas.
  [Recorrido editorial](../features/nodia-ecommerce/implementation/market-editorial-flow.md).
- [x] **EC-00.0i** Revisar la secuencia y los mensajes del dueño
  con el candidato de Market y el boceto provisional. Probar vista previa
  y publicación con el dueño en la vitrina integrada de F1.1.
  [Revisión editorial](../features/nodia-ecommerce/implementation/f0-handoff.md#recorrido-editorial-revisado).
- [x] **EC-00.1** Calificar la frontera de tienda, negocio, dominio y render
  para la vitrina de F0.
  - [x] **EC-F0-01.** Fijar la revisión y verificar el laboratorio.
    [Versiones, migraciones y resultados](../evidence/ecommerce-f0-01-baseline-20261208.md).
  - [x] **EC-F0-02.** Comprobar dominio y aislamiento con dos comercios
    sintéticos en PostgreSQL, la API de Negocios y HTTPS de laboratorio.
    [Ámbito, autoridades y resultados](../evidence/ecommerce-f0-02-scope-and-domains-20261208.md).
  - [x] **EC-F0-03.** Comparar publicación, retiro, SSR y prerender
    con el mismo catálogo y contrastar los resultados con el VPS actual.
    [Resultados de carga y SEO](../evidence/ecommerce-f0-03-render-and-vps-20261208.md).
- [x] **EC-00.1a** Consolidar la evidencia administrativa y de vitrina
  de F0 y dejar entradas verificables para F1.1.
  [EC-F0-07](../features/nodia-ecommerce/implementation/f0-handoff.md).
- [ ] **EC-00.2** Confirmar el comercio real, marca, contenidos y surtido
  para el alta pública. La dirección estable se confirmó en
  [Pages](../features/nodia-ecommerce/implementation/f1-scope.md#dominio-estable-en-pages).
  El desarrollo usa los perfiles editoriales sintéticos de
  [EC-F0-06](../features/nodia-ecommerce/implementation/storefront-pilot-profile.md).
  Para ensayar con Server, el usuario eligió una instalación dedicada
  con el negocio semilla del `super_admin` dueño y el resto de accesos
  de Ecommerce en Market demo.
  [Contrato de referencia](../features/nodia-ecommerce/implementation/reference-template-and-demo.md#market-para-pruebas-con-server) ·
  [Instancia local verificada](../evidence/ecommerce-reference-pilot-market-20261213.md).
- [ ] **EC-00.3** Después de validar la vitrina, cerrar el modelo de
  checkout y calificar inventario compartido, despacho, PSP y operación
  del comercio. Confirmar
  carril de integración, tipo de cuenta, costos efectivos, autorización,
  devolución parcial y conciliación. Documentar integraciones y dependencias
  que requieran consentimiento, contrato o credenciales.
  [Ensayos previos a la compra](../features/nodia-ecommerce/implementation/feasibility.md#orden-de-los-ensayos).
  - [x] **EC-F0-04.** Contrastar escritores nativos y probar el candidato
    de stock compartido y reservas en PostgreSQL descartable.
    [Evidencia y entrada de EC-F1-09](../evidence/ecommerce-f0-04-shared-inventory-20261212.md).
  - [x] **EC-F0-05.** Calificar Webpay Plus REST de integración y
    el simulador de transporte. Checkout Pro Preferencias y Orders
    quedan con evaluación documental y sandbox por cuenta pendiente.
    [Evidencia y selección candidata](../evidence/ecommerce-f0-05-payment-qualification-20261212.md).
  - [x] **EC-F0-06 comercial · laboratorio.** Preparar dos perfiles
    sintéticos con saldos, entrega, IVA, devolución, conciliación y
    copia de contrato. [Ensayo y límites](../evidence/ecommerce-f0-06-commerce-profile-20261212.md).
  - [x] **EC-F0-07 comercial · laboratorio.** Consolidar stock, PSP
    y perfil con límites por entorno. [Decisiones y costos](../features/nodia-ecommerce/implementation/f0-commerce-handoff.md) ·
    [Ensayos y limpieza](../evidence/ecommerce-f0-07-commerce-handoff-20261212.md).
  - [ ] **Comercio real.** Acreditar vendedor, fuentes y condiciones
    operativas de compra, entrega, emisión, postventa y tratamiento
    de datos. [Responsables y documentos](../features/nodia-ecommerce/implementation/commerce-pilot-profile.md#valores-y-responsables).
- [ ] **EC-01** Construir y validar F1.1, F1.2 y F1.3 por alcance con evidencia.
  [Orden y dependencias de F1](../features/nodia-ecommerce/implementation/README.md#2-orden-de-ejecución).
  - [x] **EC-F1-01.** Comprobar Almacén Naranjo y Casa Bruma con un build,
    su revisión de contenido y sus rutas iniciales.
    [Evidencia de laboratorio](../evidence/ecommerce-f1-01-two-stores-20261210.md).
  - [x] **EC-F1-02.** Completar tienda, dominio, configuración y autoridad.
    [Evidencia de laboratorio](../evidence/ecommerce-f1-02-store-domains-20261210.md).
  - [x] **EC-F1-03.** Ligar fichas web y variantes a SKUs de Market.
    [Evidencia de laboratorio](../evidence/ecommerce-f1-03-catalog-drafts-20261210.md).
  - [x] **EC-F1-04.** Preparar medios, revisiones y publicación editorial.
    [Evidencia de laboratorio](../evidence/ecommerce-f1-04-editorial-publication-20261210.md).
  - [x] **EC-F1-05.** Proyectar catálogo público y consumir eventos de invalidación.
    [Contrato](../features/nodia-ecommerce/implementation/platform-catalog-inventory.md#ec-f1-05--api-pública-búsqueda-y-caché).
  - [x] **EC-F1-06.** Alta repetible, importación y exportación inicial.
    [Evidencia de transferencia](../evidence/ecommerce-f1-06-catalog-transfer-20261210.md).
  - [x] **EC-F1-07.** Guardar, previsualizar, publicar y restaurar contenido
    en Market. Activación por revisión y dominio autorizados.
  - [x] **EC-F1-08.** Vitrina responsiva A/B con navegación, identidad,
    contenido publicado y SEO verificados en laboratorio.
    [Evidencia EC-F1-07/08](../evidence/ecommerce-f1-07-08-editorial-storefront-20261210.md).
  - [x] **EC-F1-09 · laboratorio.** Integrar la reserva y la barrera de
    inventario de POS, Productos y OCR en laboratorio. Migración
    aditiva, apertura en `shadow`, lectura de disponible, carreras,
    regresiones y rollback con compras cerradas.
    [Contrato](../features/nodia-ecommerce/implementation/platform-catalog-inventory.md#ec-f1-09--inventario-transaccional-compartido).
    [Pruebas y restauración](../evidence/ecommerce-f1-09-shared-inventory-20261212.md).
  - [x] **EC-F1-10 · laboratorio.** Implementar [carrito, entrega y cotización](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-10--carrito-y-cotización-reproducible)
    sobre la lectura dinámica y los perfiles de ensayo. Conservar las compras cerradas.
    [QA de sesiones, entrega y cotización](../evidence/ecommerce-f1-10-cart-quotes-20261212.md).
  - [x] **EC-F1-11 · laboratorio.** [Confirmar como invitado](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-11--confirmación-invitada-pedido-y-reserva).
    Revalidar el resumen y crear en una transacción pedido, intento y reserva
    con los perfiles sintéticos. [Resultados](../evidence/ecommerce-f1-11-guest-attempts-20261212.md).
  - [x] **EC-F1-12A · laboratorio local.** Priorizar Fintoc y verificar
    alta, consulta, recuperación y expiración con dos tiendas. [Ensayo](../evidence/ecommerce-f1-12a-fintoc-local-20261212.md).
  - [x] **EC-F1-12B · laboratorio local.** [Tarjeta y transferencia simuladas](../evidence/ecommerce-f1-12b-fintoc-payments-local-20261212.md).
    Se verificaron aprobación, rechazo, espera, fallo, abandono y expiración.
  - [x] **EC-F1-12C · laboratorio local.** [Webhooks y conciliación](../evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md).
    Se verificaron firma, deduplicación, plazos, recuperación tras reinicio
    y señales contradictorias.
  - [x] **EC-F1-12D · laboratorio local.** [Reembolsos simulados](../evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md#ec-f1-12d).
    Verificados devolución parcial y total, comisión, saldo e idempotencia.
  - [x] **EC-F1-12E · laboratorio local.** [Consumidor y pedido](../evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md#ec-f1-12e).
    Verificados confirmación y stock en un commit, pagos tardíos, rechazo,
    recuperación e incidencias sin exponer enlaces ni activar cobros.
  - [x] **EC-F1-13 · laboratorio local.** [Carrito, pago y seguimiento](../evidence/ecommerce-f1-13-storefront-purchase-local-20261212.md).
    Probados dos comercios, navegador móvil y escritorio, pago simulado,
    detalle privado mínimo de F1-14 y canje local. Envío del enlace en F1-17.
  - [x] **EC-F1-14 · laboratorio local.** [Pedidos y cumplimiento](../evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md).
    Verificados permisos, filtros, seguimiento, despacho, retiro manual y
    cancelación. Los avisos quedan en cola y el panel corresponde a F1-18.
  - [x] **EC-F1-15 · laboratorio local.** [Devoluciones y reembolsos](../evidence/ecommerce-f1-15-aftercare-local-20261212.md).
  - [x] **EC-F1-16 · laboratorio local.** [Conciliación y reportes](../evidence/ecommerce-f1-16-settlements-local-20261212.md).
  - [x] **EC-F1-17 · laboratorio local.** [Avisos y documentos fiscales](../evidence/ecommerce-f1-17-communications-local-20261212.md).
    Quedan la validación por comercio del remitente y del circuito fiscal, la entrega y los plazos reales.
  - [x] **EC-F1-18 · laboratorio local.** [Panel de operaciones en Market](../evidence/ecommerce-f1-18-market-operations-local-20261212.md).
    La decisión de privacidad queda registrada. Su ejecución,
    retención y artefactos temporales corresponden a EC-F1-22.
  - [x] **EC-F1-19 comercial · candidato F1.2/F1.3 en laboratorio.**
    Pasaron compra invitada, recuperación de un intento, despacho, retiro,
    posventa y exportación separada por tienda. La cancelación pagada
    exigió disposición de stock y confirmación del reembolso acordado.
    [Matriz y resultados](../evidence/ecommerce-f1-19-commercial-candidate-local-20261212.md).
  - [x] **EC-F1-20 comercial.** Paquete SSR, instalación limpia, migración
    desde F1.1 y staging comercial verificados en CI con las compras
    pausadas al cerrar el ensayo.
    [Evidencia](../evidence/ecommerce-f1-20-commercial-staging-20261212.md) ·
    [CI](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49062638993) ·
    [Paquete y staging](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-20--paquete-staging-y-migración).
  - [ ] **Configuración de Fintoc al final.** Conectar cuentas autorizadas,
    probar el sandbox oficial y calificar por comercio antes de habilitar.
    Mantener las compras deshabilitadas y el corte estable en pausa.
  - [x] **Dominio de prueba F1.1.** Publicar una vitrina sintética en
    Pages y verificar DNS, TLS y entrega de sus recursos.
    [Evidencia del piloto](../evidence/ecommerce-f1-pilot-domain-and-cdn-20261210.md).
  - [x] **EC-F1-19.** Candidato F1.1 con pruebas integradas en CI y QA
    desde Market y ambos dominios de laboratorio.
    [Evidencia](../evidence/ecommerce-f1-19-integrated-f11-20261210.md).
  - [x] **EC-F1-20 · artefacto y preview.** Exportar el catálogo
    sintético por revisión y verificar el artefacto de CI en el
    proyecto Pages. Ensayar el vínculo administrado en PostgreSQL.
    [Recibo de preview](../evidence/ecommerce-f1-20-pages-preview-20261211.md).
  - [x] **EC-F1-20 · CD automático de preview.** La credencial
    dedicada entregó el artefacto de `development` en Pages. El dominio
    estable conservó su despliegue. [CD verificado](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48716737227).
    [Paquete y staging](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-20--paquete-staging-y-migración).
  - [x] **EC-F1-21 · preactivación en laboratorio.** Publicación, precio,
    retiro y recuperación verificados desde Market con dos tiendas.
    [Recibo](../evidence/ecommerce-f1-21-catalog-preflight-20261213.md).
  - [ ] **EC-F1-21 · corte estable en pausa.** Publicar el catálogo autorizado en el dominio de
    Pages y comprobar publicación, cambio y retiro con caché caliente.
    Publicación, precio y retiro pasaron desde Market hasta dos
    previews separados, con compras deshabilitadas y revisión de
    las URL retiradas. [Evidencia en Pages](../evidence/ecommerce-f1-21-market-pages-preview-20261211.md) ·
    [Cierre F1.1](../features/nodia-ecommerce/implementation/verification-and-rollout.md#cierre-de-f11-en-pages).
  - [x] **EC-F1-22 · recuperación en laboratorio.** Restauración,
    conciliación de operaciones pendientes y aislamiento verificados.
    La operación comercial, las alertas de tienda y la entrega de
    artefactos de privacidad mantienen sus condiciones en el plan.
    [Resultados](../evidence/ecommerce-f1-22-recovery-lab-20261213.md).
- [ ] **EC-02** Refinar el [primer corte de F2](../features/nodia-ecommerce/implementation/parity-expansion.md#primer-corte-de-f2).
  - [x] Verificar EC-F2-04/06 con el surtido sintético documentado.
    Pasaron la publicación de Para la once y las combinaciones de Marca
    y Presentación en el candidato integrado.
    [Evidencia](../evidence/ecommerce-f2-pilot-assortment-20261213.md).
  - [ ] Repetir la secuencia editorial y las reglas de filtro con el
    surtido autorizado del comercio una vez confirmado en EC-00.2.
    Priorizar el resto de F2, F3 y E con los resultados del piloto
    y las solicitudes de clientes.
    [Continuidad](../features/nodia-ecommerce/implementation/f2-catalog-discovery.md#continuidad).

El laboratorio de EC-F0-01 y EC-F0-02 usa datos sintéticos. Los valores del piloto
y el alojamiento final del render permanecen como hipótesis. La sección
de integraciones conserva qué requiere ensayo técnico y qué requiere
una cuenta o comercio real.

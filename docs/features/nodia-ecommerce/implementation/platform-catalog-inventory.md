# Plataforma, catálogo e inventario de F1

Anexo de implementación del 2026-12-05 para el [Plan118](../../../mvp/118-nodia-ecommerce-research-plan.md) y su [índice de ejecución](README.md). Los tickets detallan contratos candidatos para después del cierre de F0. Referencias de arquitectura [ADR-128](../../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md) y [auditoría del commit base](../nodia-reuse-audit.md). Los identificadores funcionales corresponden a la [matriz de Shopify](../shopify-capability-matrix.md).

## Convenciones compartidas

- Usar un módulo vertical bajo `nodia-server/src/ecommerce/`. Conservar controladores delgados, DTO estrictos y dependencias explícitas. Las rutas se declaran sin `/api/v1` en los controladores. Referencias de estructura [app.module.ts](../../../../nodia-server/src/app.module.ts), [Server AGENTS](../../../../nodia-server/AGENTS.md) y [modelo User](../../../../nodia-server/src/user).
- Usar `business_id uuid` y `store_id uuid` obligatorios en filas dependientes de tienda. La tienda tiene `PK(id)` y `UNIQUE(business_id,id)`. Los hijos de tienda usan FK compuesta al par, y los hijos de un recurso usan `(business_id,store_id,resource_id)` hacia la identidad compuesta del padre. Las referencias operativas a `products` usan `(business_id,product_id bigint)`. Declarar TypeORM con `Relation<T>` y migración versionada para que PostgreSQL valide el ámbito de las escrituras.
- Las nuevas APIs usan JSON camelCase. Los IDs `bigint` y los contadores de revisión `version`, `expectedVersion` y similares se transportan como cadenas decimales canónicas. El dinero en unidades menores lleva `{amountMinor:"18990",currency:"CLP"}`. La cantidad de inventario va en milésimas enteras como cadena decimal `quantityMillis:"1000"`. El carrito F1 recibe unidades enteras y su adaptador calcula milésimas exactas antes de invocar inventario. Usar `timestamptz` en DB y UTC RFC 3339 en API. Fecha civil y zona de tienda se aplican en los casos de uso que las consumen.
- Las altas y comandos recuperables exigen `Idempotency-Key` UUID v4. Las ediciones comparan `expectedVersion` con la versión persistida. Persistir recibo y efecto en una transacción con unicidad de ámbito, actor, operación y clave, y digest del comando DTO normalizado. Si se pierde la respuesta, releer el recurso o recibo del actor con autoridad vigente. Tras verificar el ámbito, recuperar la misma intención antes de evaluar de nuevo su versión original. Cambiar el comando con la misma clave devuelve `409 IDEMPOTENCY_KEY_REUSED`. Preservar el formato `request_key` de Negocios.
- Toda lectura privada lleva `Cache-Control: private, no-store`. El contrato de error ofrece `code` estable UPPER_SNAKE_CASE, `message` traducible, correlación y detalles acotados. Sin sesión corresponde `401`. La falta de módulo o capacidad cuando el recurso es visible devuelve `403`. Un recurso ajeno, revocado o inexistente devuelve `404`. Una versión obsoleta en un comando de edición administrativa devuelve `409 VERSION_CONFLICT`. Payload inválido usa `400`, archivo sobre el límite `413` y dependencia temporalmente ocupada `503`. Las respuestas públicas se limitan a proyecciones explícitas.
- Desarrollar con migraciones aditivas, flags por tienda, datos sintéticos y los escritores previos operativos durante la expansión del esquema. Registrar checksum, migraciones, SHA y comparación con la build previa en las pruebas de corte. Ofrecer métricas con cardinalidad acotada y correlación en logs con identificadores internos permitidos. Los límites concretos del anexo son propuestas iniciales de F1 y se verifican contra los tamaños y tiempos medidos en F0.

## EC-F1-02 · Tienda, dominio, autoridad y configuración

**Cobertura** WEB-02, OPS-01, OPS-02 y base de WEB-03. **Entrada** borrador interno de [F0 en Market](market-f0.md), cierre del ámbito/proxy y base de F1-01. **Entrega** ampliar esa tienda con dominio y las capacidades de F1, con secciones fijas de plantilla, políticas y navegación vinculadas a contenido versionado.

### Modelo y contrato

| Tabla | Campos, claves e índices |
| --- | --- |
| `ecommerce_stores` | `id uuid PK`, `business_id uuid FK businesses.id`, `state varchar(10) CHECK(draft/active/paused/retired)`, `version int > 0`, `display_name varchar(120)`, `default_locale varchar(16)`, `base_currency char(3)`, `time_zone varchar(64)`, `template_key varchar(40)`, `template_version int > 0`, timestamps y referencias de auditoría al actor. `UNIQUE(business_id,id)`. Índice `(business_id,created_at,id)` y unicidad parcial `(business_id) WHERE state IN ('active','paused')`. Pausar conserva el cupo activo hasta retirar la tienda. |
| `ecommerce_store_checkout_settings` | Ámbito, `environment varchar(16) CHECK(sandbox/live)`, `enabled boolean DEFAULT false`, `version int > 0`, `qualification_ref uuid NULL` y timestamps de habilitación. `PK(store_id,environment)` y FK compuesta a tienda. La habilitación real exige referencia vigente al acta del comercio de EC-F1-21 y dependencias efectivas de compra. El adaptador toma el ambiente desde la configuración de despliegue y tienda, con la conexión calificada. |
| `ecommerce_store_domains` | `id uuid PK`, ámbito, `hostname varchar(253)` en ASCII canónico, `state varchar(24) CHECK(pending_verification/verified/pending_tls/active/revoked)`, `is_canonical bool default false`, `version int > 0`, `verification_method varchar(20)`, `challenge_digest char(64) NULL`, `challenge_expires_at timestamptz NULL`, `verified_at/tls_checked_at/revoked_at timestamptz NULL`, `provider_ref varchar(160) NULL` y `last_error_code varchar(64) NULL`. `UNIQUE(business_id,store_id,id)`, `UNIQUE(hostname) WHERE state <> 'revoked'` y `UNIQUE(store_id) WHERE is_canonical`. Exigir canonical ⇒ active y revocado ⇒ canonical false. |
| `ecommerce_store_grants` | Ámbito, `user_id bigint`, `capability varchar(50)`, `granted_by bigint FK users.id` y `granted_at timestamptz`. `PK(store_id,user_id,capability)`. FK a tienda y a `business_collaborators(business_id,user_id)`. El evaluador exige colaborador activo. Permisos efectivos tras revocar en origen se releen de DB. Índice `(business_id,user_id,store_id)`. |
| `ecommerce_admin_receipts` | Ámbito cuando existe tienda, `actor_id bigint`, `operation varchar(64)`, `request_key uuid`, `command_digest char(64)`, `resource_id uuid NULL`, `status varchar(16)`, `result jsonb` y timestamps. Unicidad por negocio, actor, operación y clave al crear tienda, y por tienda, actor, operación y clave en su gestión posterior. Guardar sólo la referencia y resultado necesario para recuperar. |
| `ecommerce_store_audit` | `id uuid PK`, ámbito, `actor_id bigint NULL` con actor de sistema explícito cuando corresponda, `action varchar(64)`, `resource_type/resource_id`, `version int`, `occurred_at timestamptz` y `changes jsonb` proyectado. Índice `(store_id,occurred_at,id)`. Excluir credenciales y datos personales del payload ordinario. |

La configuración pública de nombre, idioma, moneda y plantilla es propiedad de la tienda. En la vitrina aplicar zona IANA y locale BCP 47 validados, plantilla registrada en la build y moneda del catálogo del comercio. Las tablas de operación y pagos referencian al ámbito y guardan sus revisiones en el bloque comercial. Al habilitar compra, comprobar compatibilidad de moneda con el PSP y congelar moneda y zona en el pedido. Cambiar la moneda base con pedidos existentes requiere una transición posterior acordada. [Marca y contenido versionados](shared-runtime.md#marca-navegaci%C3%B3n-p%C3%A1ginas-y-pol%C3%ADticas-de-f1-02-a-f1-08).

| Método y ruta privada | Entrada y salida |
| --- | --- |
| `GET /ecommerce/stores?businessId&limit&cursor` | Lista las tiendas permitidas del negocio solicitado, `{items:[{id,businessId,displayName,state,version}],nextCursor}`. La pestaña usa el negocio de la ruta. Server aplica el ámbito y la capacidad antes de listar. |
| `POST /ecommerce/stores` | Cabecera de intención y `{businessId,displayName,defaultLocale,baseCurrency,timeZone,templateKey}`. Devuelve `201` con `{id,businessId,state:"draft",version:"1"}` y registra recibo. Requiere dueño del negocio o `super_admin`. |
| `GET/PATCH /ecommerce/stores/:storeId` | Lectura con permisos efectivos y datos existentes. PATCH con `{expectedVersion,changes:{displayName?,defaultLocale?,timeZone?,templateKey?}}`. Devuelve versión y configuración leída. |
| `POST /ecommerce/stores/:storeId/transitions` | `{expectedVersion,action,reason?}`, acción `activate`, `pause`, `resume` o `retire`. Recibo durable. Activar o reanudar la navegación exige dominio canónico activo y configuración pública válida. |
| `POST /ecommerce/stores/:storeId/checkout-settings/:environment/transitions` | `{expectedVersion,action,qualificationRef?,reason}` con acción `enableCheckout` o `disableCheckout`. Llave de ambiente de la ruta validada contra el perfil efectivo. Responde revisión y decisión de compra calculada. Dueño o `super_admin` con comprobación de dependencias del ambiente. |
| `GET/POST /ecommerce/stores/:storeId/domains` | Listar estados/fechas verificables o registrar `{hostname}`. POST entrega identidad, mecanismo de verificación y datos de desafío sólo a operación autorizada. Mostrar el reto con vigencia y guardar su digest. |
| `POST /ecommerce/stores/:storeId/domains/:domainId/{verify,canonical,revoke}` | `{expectedVersion}` y `reason` al revocar. Verify acepta trabajo y responde `202` con estado consultable. Canonical sólo entre hosts activos de la misma tienda. Al retirar el canónico, seleccionar otro listo o pausar las compras y desmontar el host de inmediato con auditoría. Preservar observación de efectos admitidos por el endpoint dedicado. |
| `GET /ecommerce/stores/:storeId/receipts/:requestKey?operation=...` | Recupera `{requestKey,operation,status,resourceId,result}` con el actor y recurso exactos. Al crear tienda recuperar mediante `GET /ecommerce/stores/creation-receipts/:requestKey?businessId=...`, comprobando de nuevo dueño y sesión. |
| `PUT /ecommerce/stores/:storeId/staff/:userId` | Dueño o `super_admin`, `{expectedVersion,capabilities:[...]}`. Un array vacío retira el grant. Sólo usuarios colaboradores activos del mismo negocio. Incrementa versión e invalida contexto de la tienda. |

### Implementación ordenada

1. Ampliar las entidades y migraciones iniciales de F0. Registrar las nuevas entidades en el datasource y las rutas privadas de `EcommerceModule` en [http-module-policy.ts](../../../../nodia-server/src/authorization/http-module-policy.ts) bajo el destino canónico `/business`. Client monta el panel en `/business/:id?section=ecommerce` según [EC-F0-08](market-f0.md#ec-f0-08--entrada-y-carga-exclusiva-por-activación). La autoridad se comprueba con independencia de los grupos de navegación. [Router](../../../../nodia-client/src/routes/index.tsx) · [Destinos estables](../../../architecture/decisions/ADR-092-stable-module-navigation-routes.md) · [Guard](../../../../nodia-server/src/authorization/module-access.guard.ts).
2. Ampliar `resolveAdminStoreScope` y `runStoreWrite` de F0. Resolver actor desde sesión y aplicar módulo `/business`, negocio y tienda desde la primera consulta. Mantener el orden autoridad vigente, negocio, tienda y agregado. En F0 operan el dueño y `super_admin`. Para ampliar a colaboradores en F1, exigir colaboración activa y los permisos de tienda aprobados para la operación. Agrupar capacidades en Server, por ejemplo `store:read`, `store:manage`, `domain:manage`, `staff:manage`, `catalog:write`, `catalog:publish`, `catalog:import`, `catalog:export` e `inventory:read`, más las de compra/postventa. La política candidata de dominios, grants y retiro en F1 es dueño o `super_admin`. Un permiso de tienda se evalúa sólo en el ámbito de la operación de Ecommerce.
3. Validar host como nombre ASCII exacto después de normalizar IDNA/case y rechazar entradas ambiguas. En el proxy eliminar metadatos de tienda y host reenviados desde el cliente y establecer la identidad por frontera autenticada. `resolveStorefrontScope` conserva el host canónico observado, la tienda y su estado. Un host ajeno, pendiente, retirado o con verificación incompleta devuelve `404 STORE_NOT_FOUND`. Desde un alias activo usar el canónico validado para redirigir sólo lecturas públicas de navegación sin sesión de compra para evitar mover cookies/retornos entre orígenes. Dominios `a.ecommerce.test` y `b.ecommerce.test` usan configuración local aislada.
4. Añadir verificación DNS y TLS por procedimiento de servicio, automatizable con un adaptador. Persistir el trabajo antes de salir de SQL. DNS verificado avanza a `verified` y, al solicitar certificado o esperar el proxy, pasa a `pending_tls`. Marcar `active` tras comprobar certificado, host exacto y respuesta de la ruta de prueba en el entorno correspondiente. Normalizar errores según evidencia, reintentar bajo plazo y conservar estado anterior ante respuesta incierta. Una verificación observada fuera de SQL se aplica sólo si solicitud, host y revisión continúan vigentes.
5. Habilitar máquina de estados `draft → active ↔ paused → retired` y `draft → retired`. La activación permite navegar el catálogo de F1.1 con compra apagada. `acceptsNewOrders` exige estado `active`, checkout habilitado en el ambiente, políticas publicadas y PSP calificado para el mismo ambiente, tienda y cuenta. Evaluar esos requisitos otra vez al admitir compra. `paused` sirve páginas y estado autorizado de pedidos, bloquea nuevos intentos de pago y retiene webhooks, conciliación y recuperación. `retire` exige pausa si la tienda estuvo activa, resolución operativa registrada de pendientes, revocación de host y evento de invalidación. Mantener el endpoint dedicado para callbacks de intentos históricos con el período acordado. La consulta de la tienda y listados se realiza por su ID estable, independiente de DNS.
6. Construir formularios y estado de escalado en Client (`settings`, `domains`, grants). Seguir DTO, i18n es/en y toast de mutación. El formulario conserva su borrador ante error y permite recuperar recibo. Anotar alta, pausa y retiro en auditoría, incluyendo revisión y cambio ejecutado.

**Pruebas y terminado.** Con Nest/PostgreSQL aislados, crear dos negocios y hosts con el mismo binario. Probar carrera entre activaciones de dos tiendas del mismo negocio, dos registros del mismo host canónico, desafío expirado, DNS correcto/TLS pendiente, cambio de canónico en concurrencia, revocación durante verificación y error de infraestructura sin activar la tienda. Verificar tienda de tercero, permiso revocado con UI abierta, negocio equivocado y dueño frente a colaborador sólo lector. Confirmar redirección, activación pública sin checkout, habilitación de sandbox sin efecto en live, rechazo de habilitación live con evidencia ajena, pausa concurrente con intento, conciliación de pendientes y release con ambas tiendas. Documentar operador responsable, endpoints medidos y recibos observados. [Ámbito de Negocios](../../../../nodia-server/src/business-access/business-access.ts) y [transacción de autoridad](../../../../nodia-server/src/authorization/authority-transaction.ts).

### Corte de vitrina

Market amplía la tienda única de cada negocio con **Configuración**,
**Dominios** y **Permisos**. Conserva el GET de resumen de F0. El GET
por tienda entrega la configuración vigente, versión, dominio principal,
presencia de revisión pública y capacidades efectivas. Cambiar nombre,
idioma o zona edita la configuración privada. La revisión pública
permanece asociada al contenido que ya se publicó. La moneda se fija
en el alta de F0. Las secciones y categorías usan sus editores existentes.

El dueño y `super_admin` gestionan dominios y el ciclo de la tienda.
Pueden conceder lectura o lectura y edición de configuración a un
colaborador activo del negocio. La edición delegada aplica sólo a ese
recurso. El servidor vuelve a comprobar colaboración, módulo y permiso
en cada comando y al recuperar su recibo. La lista privada de
colaboradores pagina por ID. La compra sigue desactivada durante F1.1
según la [secuencia confirmada](f1-scope.md#secuencia-confirmada).

1. Desde Dominios, registrar un nombre exacto. Server normaliza su
   forma IDNA y reserva el host mediante la restricción de PostgreSQL.
   La lectura autorizada muestra nombre, valor TXT y vencimiento.
2. El operador del dominio instala el TXT en
   `_nodia-storefront.<host>`. Operación de Nodia prepara el vhost con
   un certificado válido y el marcador `nodia-ecommerce <host>` en
   `/.well-known/nodia-ecommerce`. Preparar ese marcador con el host
   fijo del vhost. La ruta predeterminada del ingreso devuelve `404`.
3. **Verificar dominio** registra el intento y responde `202`.
   El proceso de Server reclama el trabajo en PostgreSQL y verifica
   TXT y HTTPS fuera de la transacción. HTTPS sale al ingreso configurado
   por Operación, con SNI y validación de certificado del dominio
   solicitado. El navegador del comercio consulta el progreso en
   Dominios. Renovar un desafío vencido genera otro valor TXT.
4. Elegir **Definir como principal** después de comprobar TLS. Activar
   desde Configuración con la revisión vigente. La vitrina requiere una
   proyección publicada para abrir. Publicar esa proyección desde
   Market corresponde a EC-F1-04.
5. Cambiar principal o revocar un dominio registra auditoría y las
   rutas afectadas. Revocar el último principal pausa la tienda activa
   y deja de resolver el host. Retirar la tienda revoca sus dominios.
   El bootstrap privado devuelve el destino de un alias como dato.
   La vitrina emite el `308` en la lectura de comprador.

Server requiere una clave separada para los desafíos y un ingreso
HTTPS configurado por Operación para completar la verificación.
Las opciones están en el [ejemplo de entorno](../../../../nodia-server/.env.example).
El ensayo parte de los hosts sintéticos. El alta de un dominio del
comercio, el aprovisionamiento de TLS y la convergencia en sus cachés
se verifican durante la adopción.

[Casos de QA](../../../QA/nodiaEcommerce.md#tienda-dominios-y-permisos--ec-f1-02) ·
[Evidencia de laboratorio](../../../evidence/ecommerce-f1-02-store-domains-20261210.md).

## EC-F1-03 · Ficha, SKU, variante, colección y precio

**Cobertura** CAT-01, CAT-02 y base de CAT-03. **Depende de** EC-F1-02 para ámbito y F0 para unidades, precio y límite de combinaciones. **Entrega** catálogo editorial en borrador ligado a SKUs del negocio.

F0 guarda categorías planas y pertenencia desde la ficha del SKU.
F1.1 proyecta estas categorías como navegación del catálogo. Las
colecciones manuales quedan en la ampliación posterior del catálogo
y sus contratos se conservan como candidatos de esa entrega.
[Decisiones de F1.1](f1-scope.md#decisiones-confirmadas-el-2026-12-07).

### Modelo y API

| Tabla | Campos, claves e índices |
| --- | --- |
| `ecommerce_listings` | `id uuid PK`, ámbito, `slug varchar(96)` validado por patrón de minúsculas y guiones, `title varchar(160)`, `summary varchar(360) NULL`, `description_markdown text NULL` acotado, `seo_title varchar(70) NULL`, `seo_description varchar(160) NULL`, `version int > 0`, `archived_at timestamptz NULL`, timestamps. `UNIQUE(business_id,store_id,id)` y `UNIQUE(store_id,slug)`. Mantener slugs archivados reservados en F1, con redirección según transición editorial acordada. |
| `ecommerce_listing_options` / `ecommerce_option_values` | `id uuid PK`, ámbito, pertenencia a ficha, nombre, posición positiva y valor normalizado. Opciones `UNIQUE(listing_id,position)` y `UNIQUE(listing_id,normalized_name)`. Valores `UNIQUE(option_id,position)` y `UNIQUE(option_id,normalized_value)`, con pertenencia explícita al mismo listing. Identidades de opciones/valores estables al renombrar u ordenar. |
| `ecommerce_variants` | `id uuid PK` público, ámbito, `listing_id uuid`, `product_id bigint`, `combination_key char(64)`, `position smallint > 0`, `is_active boolean`, `weight_grams int NULL CHECK(weight_grams > 0)` y dimensiones positivas opcionales en mm. FK a ficha y `products(business_id,id)`. `UNIQUE(business_id,store_id,listing_id,id)`, `UNIQUE(listing_id,combination_key) WHERE is_active` y `UNIQUE(store_id,product_id) WHERE is_active` en F1. Índices `(business_id,product_id)` y `(store_id,listing_id,position,id)`. |
| `ecommerce_variant_values` | Ámbito, listing, variant, option y option value. `PK(variant_id,option_id)`. FKs compuestas hacia variante y valor de la opción correcta dentro del listing. Cada variante activa contiene exactamente un valor por opción. Sin opciones, la única variante activa usa la clave canónica vacía. |
| Ampliación de colecciones · `ecommerce_collections` / `ecommerce_collection_members` | Colección con UUID, ámbito, slug único por tienda, título, descripción, estado `draft/published/archived` y versión. Miembro con ámbito, `collection_id uuid`, `listing_id uuid` y `position int > 0`. `PK(collection_id,listing_id)`, unicidad de posición en colección, FKs compuestas de ambos lados. Índices `(store_id,collection_id,position,listing_id)` y `(store_id,listing_id,collection_id)`. |

La combinación es el conjunto ordenado de pares de IDs de opción y valor. La clave SHA-256 de esa representación detecta duplicados independientemente del texto o posición. Validar 0 a 3 opciones y máximo 100 variantes activas por ficha como umbral inicial de Nodia. Un piloto que requiera más revalida tamaño, edición y consultas en F0. Conservar variante y SKU históricos con su UUID y snapshots. Para cambiar de SKU a una combinación ya publicada, retirar la variante anterior y crear una identidad nueva.

| Método y ruta bajo `/ecommerce/stores/:storeId` | DTO y resultado |
| --- | --- |
| `GET /sku-candidates?q&limit&cursor` | Busca SKUs de ese negocio por nombre/código/barcode con paginado y campos admitidos. Devuelve `{id,name,code,measurementUnit,active,publicationEligible,trackStock,allowsZeroStock,linkedVariantId}`. Alcance `catalog:write`, sólo referencia de negocio autorizado. |
| `GET /listings?status&q&limit&cursor` | Devuelve resumen versionado de la ficha, estado editorial derivado y motivos de no elegibilidad. Acotar y validar búsquedas y filtros. |
| `POST /listings` | `{slug,title,summary?,descriptionMarkdown?,seoTitle?,seoDescription?,options:[],variants:[{productId,values:[],weightGrams?,dimensionsMm?}]}` con cabecera de intención. Devuelve `201 {id,version,state:"draft",variants}`. |
| `GET/PUT /listings/:listingId` | PUT recibe `{expectedVersion,slug,title,...,options:[{id?,name,values:[{id?,label}]}],variants:[{id?,productId,values:[{optionId,valueId}],isActive,weightGrams?}]}` y conserva historial. En alta y nuevas opciones, admitir referencias locales de DTO `optionRef/valueRef` definidas dentro del mismo comando, que se resuelven a UUID propios. |
| Ampliación de colecciones · `GET/POST /collections` y `PUT /collections/:collectionId` | `{slug,title,description?,state,members:[{listingId,position}]}`, con `expectedVersion` al editar. Devuelve revisión. Publicar colección expone sólo miembros con proyección pública vigente y archivar elimina sus apariciones del storefront. |

### Implementación ordenada

1. Preparar migración y repositorios filtrados por ámbito. Crear políticas atómicas de slug, IDs, combinación y SKU. Aplicar unicidad en DB y validar Graph de opciones, variantes, orden y pertenencia dentro del mismo caso de uso. Un reordenamiento transaccional que permuta posiciones usa restricción compatible con permutas o escrituras en dos pasos verificadas.
2. Crear lectura privada de SKUs limitada a proyección y scope. El identificador de venta pública es `variantId`, que resuelve `productId` en Server. Mantener `Product` como fuente de actividad, nombre/identidad operativa, unidad, regular/oferta y trazabilidad. En F1 la ficha controla título y descripción editorial y el precio efectivo viene de `sale_price`, `is_offer_enabled` y `offer_price` bajo moneda del comercio calificada para este contrato. Una oferta habilitada sin importe válido deja la variante sin precio vendible con motivo visible al operador. `cost_price`, `cost_price_tax` y reglas internas no se proyectan.
3. Persistir comando validado bajo tienda y listing bloqueados. Bloquear y comprobar SKUs participantes en orden numérico para validar dependencias de negocio y poder comparar revisiones. Alta de listing y variante simple puede vincular productos legados sin cambiar sus campos. Editar almacenará borrador independiente de la publicación vigente. Cambiar estado de un producto de Negocios actualiza elegibilidad por las reglas EC-F1-04/05 sin crear un segundo producto.
4. Ofrecer Publicaciones y ficha web dentro de Market → Ecommerce según F1-07. Mostrar estados de ausencia y variantes conflictivas y conservar el borrador. Aplicar traducciones, selección de negocio/tienda, límites desde contrato e invalidación de claves de TanStack por ámbito.
5. Validar alias/códigos y precio en la frontera de cotización. El cliente envía variante y cantidad. Server relee precio efectivo y disponibilidad y guarda snapshot en la cotización/pedido de compra. Una corrección de catálogo después de confirmar un pedido afecta selecciones futuras. Las líneas ya fijadas conservan su precio y moneda observados.

**Errores y recuperación.** `409 VERSION_CONFLICT`, `SLUG_CONFLICT`, `VARIANT_COMBINATION_CONFLICT` o `SKU_ALREADY_LINKED` no retiran el borrador. `404` para FK ajena o fuera del ámbito. Opciones incompletas, peso o unidad inválidos y combinación con referencias desconocidas devuelven `400`. El recibo almacena identidad y revisión exactas. Migración aditiva crea las tablas vacías y conserva IDs de productos, historial, stock, precios y recibos POS.

**Pruebas y terminado.** Ficha simple, 3 opciones, combinación omitida/duplicada, importación de SKU previamente histórico, reorden de opciones sin pérdida de UUID, SKU ajeno, alias repetido en distinta tienda, conflicto de escrituras y oferta con o sin importe. Verificar que catálogo edita y exporta los mismos SKUs operativos y que la lectura de un pedido conserva el snapshot al alterar el precio. Referencias [Product](../../../../nodia-server/src/product/entities/product.entity.ts), [API de Productos](../../../../nodia-server/src/product/product.controller.ts), [cálculo POS](../../../../nodia-server/src/sale/policies/sale-policy.ts) y [contrato editorial PD-02](../../businesses/06-product-detail-publishing-plan.md).

### Corte implementado en Market

**Negocios → Market → Ecommerce → Publicaciones** lista fichas
privadas por título, slug, SKU y estado. La ficha consulta su detalle
al abrirla. El selector consulta los SKUs del negocio por nombre,
código o barcode al abrirse. La lista y el selector paginan por cursor,
con límite de 50 por consulta. Los campos de texto y SEO son del
borrador editorial; el precio y la unidad se leen de Productos.
La proyección de precio de este corte está calificada en CLP. Un
precio cero válido se conserva. Una oferta habilitada sin importe
válido devuelve precio desconocido con un motivo para el operador.

Las lecturas privadas y los comandos requieren `store:read` y
`catalog:write` sobre la tienda, además del módulo `/business` y
la pertenencia vigente al negocio. El dueño y `super_admin` tienen
ambas capacidades. El dueño y `super_admin` pueden delegar el
catálogo a un colaborador activo. El cuerpo de alta o edición
incluye `businessId`; la edición reemplaza el borrador con
`expectedVersion`. El recibo privado recupera la misma ficha y
revisión para el mismo actor y comando.

La posición se deriva del orden de los arrays. El borrador admite
hasta tres opciones, 100 valores por opción y de una a 100 variantes.
Cada variante activa informa un valor por opción. Los IDs de opción
y valor se conservan al renombrar o reordenar. El cambio de SKU o de
combinación retira la variante anterior y crea otro UUID. El borrador
preserva las asociaciones retiradas para que puedan referenciarse en
revisiones posteriores. La marca `is_publish` y la actividad del
SKU señalan elegibilidad editorial; la disponibilidad de compra
pertenece al inventario unificado.

La migración `1794320000000` añade el catálogo privado, el grant y
el tipo de auditoría. El corte siguiente prepara medios, revisiones
y publicación expresa. La exportación de vínculos y la cotización
se verifican en EC-F1-06 y EC-F1-10, respectivamente.

[Casos de QA](../../../QA/nodiaEcommerce.md#catálogo-privado--ec-f1-03) ·
[Evidencia de laboratorio](../../../evidence/ecommerce-f1-03-catalog-drafts-20261210.md).

## EC-F1-04 · Medios y publicación editorial

**Cobertura** WEB-01, CAT-01 y CAT-03. **Depende de** EC-F1-02 y EC-F1-03, almacenamiento probado y contrato de eventos de EC-F1-05. **Entrega** publicación expresa, reproducible y retirable con sus medios aprobados. Negocios aporta fuentes privadas y la marca `is_publish`.

### Modelo y operaciones

| Tabla | Campos, claves e índices |
| --- | --- |
| `ecommerce_listing_media` | `id uuid PK`, ámbito y `listing_id uuid`, `source_type varchar(16) CHECK(owned_upload/product_image)`, `private_object_key varchar(255) NULL` o `product_image_id uuid NULL`, `sha256 char(64) NULL`, `mime_type varchar(80) NULL`, `byte_size int NULL`, `width/height int NULL`, `alt_text varchar(180) NULL`, `state varchar(16) CHECK(pending/uploaded/ready/rejected/retired)`, `expires_at timestamptz`, `actor_id bigint` y timestamps. FK a listing, unicidad de clave privada, origen exactamente uno y FK compuesta al medio autorizado si su esquema la admite. Si se amplía `product_images`, añadir primero su índice único verificable de `(business_id,id)`. |
| `ecommerce_listing_media_positions` | `listing_id`, `media_id`, ámbito y `position smallint CHECK(1 a 10)`. `PK(listing_id,position)`, `UNIQUE(listing_id,media_id)` y FKs compuestas a listing y medio del mismo listing. La primera posición es portada. |
| `ecommerce_media_derivatives` | `id uuid PK`, ámbito, `media_id uuid`, `rendition varchar(40)`, `object_key varchar(255)`, `sha256 char(64)`, `mime_type varchar(80)`, dimensiones, `state varchar(16) CHECK(pending/ready/retiring/retired)` y timestamps. Unicidad por media, rendición y hash y clave de objeto única. Derivado listo es publicable mediante referencia vigente. |
| `ecommerce_catalog_publications` | `id uuid PK`, ámbito/listing, `listing_version int`, `revision bigint > 0` por ficha, `public_slug varchar(96)`, `snapshot_schema smallint`, `snapshot jsonb` validado de la ficha, `created_by bigint`, timestamps. `UNIQUE(listing_id,revision)` y FK compuesta al listing. El listing guarda `current_publication_id uuid NULL` que referencia una publicación de la misma ficha. |
| `ecommerce_publication_media` | Ámbito, `publication_id uuid`, `derivative_id uuid`, `position smallint`, `rendition varchar(40)` y alt text congelado. `PK(publication_id,position,rendition)` con FK del medio al mismo listing cuando el derivado se origina en él. Índice inverso `(store_id,derivative_id,publication_id)` para resolver publicación vigente y limpieza. |
| `ecommerce_publication_requests` | Ámbito, `id uuid PK` y FK compuesta a listing, `actor_id bigint`, `listing_version int`, `request_key uuid`, `state varchar(12) CHECK(preparing/published/withdrawn/failed)`, publicación/revisión de catálogo observadas y error estable. `UNIQUE(store_id,actor_id,listing_id,request_key)`. Índice `(store_id,listing_id,created_at,id)`. Recupera una publicación desde su admisión, aunque aún no haya snapshot definitivo. |

| Método y ruta bajo `/ecommerce/stores/:storeId/listings/:listingId` | Entrada y resultado |
| --- | --- |
| `POST /media-uploads` | `{expectedVersion,source:{kind:"upload",mimeType,byteSize}}` o `{expectedVersion,source:{kind:"productImage",imageId}}`. Crea registro `pending` con alcance y vigencia, devuelve `{uploadId,state,expiresAt}`. |
| `PUT /media-uploads/:uploadId/content` | Multipart de un solo `file` con límite anunciado y timeout. Validar la intención previamente reservada, estado, actor y ámbito. Devuelve estado listo o aceptación durable si requiere job. |
| `GET /media-uploads/:uploadId` | Devuelve `{uploadId,state,dimensions?,errorCode?}` y URL temporal sólo para previsualización autorizada. Puede recuperar el intento tras timeout sin nueva carga. |
| `PUT /media` | `{expectedVersion,items:[{mediaId,position,altText}]}`. Sustituye pertenencia/orden del borrador validando unicidad y medios propios listos. Devuelve versión y orden. |
| `POST /publications` | `{expectedVersion,action,reason?}` con clave y acción `publish` o `withdraw`. Publish devuelve `202 {publicationRequestId,status:"preparing"}` si aún espera derivados o `201` cuando activa en la petición. Withdraw limpia referencia pública en SQL y devuelve versión, dejando efectos de purga observables. |
| `GET /publications/:publicationRequestId` | `{id,status,listingVersion,publicationId?,catalogRevision?,errorCode?}`. Mismo actor con permiso vigente recupera previa respuesta o estado pendiente. La escritura inicial enlaza el recibo común al intento. |
| `POST /archive` | `{businessId,expectedVersion}` con clave de intención y `catalog:write`. Archiva la ficha sin publicación vigente. Devuelve su detalle versionado y conserva el historial. |

### Implementación ordenada

1. Reusar validación local de tipo real, límites de archivo, digest, dimensiones, normalización y limpieza de [ProductImage](../../../../nodia-server/src/product-image/product-image-content.ts). Reservar el intento antes de escribir R2. Separar objetos fuente, derivados de preparación y entrega pública por credencial y namespace. Reusar una imagen de Negocios sólo si se verifica pertenencia de negocio, producto referenciado por el listing, estado listo y visibilidad apropiada. Conservar contratos de portada y galería privada documentados en [ADR-126](../../../architecture/decisions/ADR-126-product-detail-gallery-commit.md).
2. Escalonar estados. Reservar `pending` con una clave interna. Tras PUT exitoso, comprobar objeto y digest y registrar `ready` con su medida verificada. Tras timeout de PUT, consultar el objeto de la misma intención antes de aceptar otra. Conservar `rejected` con causa segura de la validación o `pending` al no poder observar. Limpiar intentos vencidos fuera de la transacción de artículo bajo el patrón [worker de recuperación](../../../../nodia-server/src/product-image/product-image-recovery.worker.ts).
3. Preparar derivados en worker según rendiciones medidas con F0, con límites por archivo, dimensiones, simultaneidad, duración y cuota de tienda. F1 exige alt text en imagen informativa y conserva la posición de la portada. Servir URL estable versionada por digest mediante la ruta de entrega aprobada. Sólo ofrecer el derivado a origen/CDN si una publicación actualmente visible lo referencia. Si el candidato usa bucket público, el mecanismo y plazo verificado de retiro son requisito para adoptar esa opción con medios de publicación.
4. Publicar en una transacción al concluir preparación. Revalidar autoridad actual, estado de tienda, listing, revisión pretendida, media lista y SKUs de Negocios. Exigir al menos una variante activa con `Product.is_active=true`, `Product.is_publish=true` y precio válido. Un SKU agotado puede permanecer visible si cumple estas condiciones. F1 sólo vende SKU con `track_stock=true` y `allow_zero_stock_sales=false`. El Server determina elegibilidad en el momento de compra. Persistir snapshot validado y proyección de variantes de la misma revisión, activar puntero, emitir evento y registrar recibo en el mismo commit. Un edit concurrente del borrador anterior a la activación invalida ese intento con conflicto y mantiene la publicación anterior.
5. Retirar en SQL eliminando la referencia pública y avanzando la revisión del catálogo. Cliente puede archivar la ficha al quedar retirada. Cambios posteriores de `is_publish` o actividad de SKU afectan la visibilidad efectiva de la variante consultada, por evento y comprobación en lectura pública. Si todos los SKUs elegibles se retiran, se retira la ficha de listas, detalle y sitemap. Los derivados sólo se limpian cuando el sistema verifica que ninguna publicación vigente los usa y que la barrera de caché funciona. Conservar snapshots históricos de pedido y sus referencias de auditoría.
6. Implementar en el detalle de Client panel con edición previa, vista privada, precondiciones, carga y conflicto recuperable. Mostrar estados de publicación `preparing/published/failed/withdrawn` y resultado del retiro. Hacer que un segundo click con la clave original lea su efecto. El permiso `catalog:write` autoriza medios y borrador. `catalog:publish` confirma publicación o retiro.

**Errores y recuperación.** `409 VERSION_CONFLICT`, `PUBLICATION_INELIGIBLE`, `MEDIA_NOT_READY` y `MEDIA_INTENT_CONFLICT`. `400` por mime, partes u orden inválidos, `413` por límite, `503` por almacenamiento temporalmente no observable. Una caída entre copia de derivado y commit deja el intento reparable y el medio fuera de la proyección pública. La limpieza actúa sobre el ámbito del intento. Revocar permisos durante preparación impide publicar el intento antiguo.

**Pruebas y terminado.** Publicar/retirar con dos tiendas, intento de asociar medio de tercero, portada/carga privada heredada, media 404 antes de publicar y tras retirar conforme a la barrera F0. Verificar timeout de PUT, repetición, permiso revocado, versión obsoleta, una variante despublicada con otra visible, todas agotadas, rollback de SQL con R2 listo, purga retrasada y limpieza bajo referencias concurrentes. Comprobar PD-06 y compatibilidad de portada legado. Vínculos [ficha, OCR y galería](../../businesses/06-product-detail-publishing-plan.md) y [evidencia previa](../../../evidence/product-detail-pd06-20261202.md).

### Corte implementado en Market y el origen de medios

En **Market → Ecommerce → Publicaciones → Medios y publicación**
se guardan hasta diez imágenes, con orden, portada y texto
alternativo. Se pueden cargar JPEG, PNG y WebP de hasta 8 MiB o
elegir imágenes listas de SKUs ligados a la ficha. Server usa la
normalización de Productos y prepara una rendición JPEG web de
hasta 1024 px y 2 MiB. El ingreso admite dos cargas concurrentes
antes del parser multipart y responde con un error recuperable
si el cupo está ocupado. Cada tienda puede mantener hasta 30
intentos vigentes sin asociar a una galería.

La carga reserva una intención antes de escribir al almacenamiento
privado. Si se pierde la respuesta, el worker comprueba el mismo
objeto y su digest. La galería sólo vincula medios listos y
guarda la revisión de la ficha. La vista previa se entrega como
bytes autenticados, separados del origen público. La importación
prepara una copia del derivado en el ámbito de la ficha.
El piloto usa el almacenamiento privado existente, con prefijos
distintos para fuente y derivado. El renderer tiene su propia
credencial de acceso al origen HTTP.

`catalog:write` permite editar borradores y medios.
`catalog:publish` permite leer el borrador, comprobar la galería
y confirmar publicación o retiro. Ambas capacidades requieren
`store:read`, módulo y pertenencia efectiva. Publicar exige el
dominio principal activo, una tienda activa o pausada y al menos
un SKU de la ficha elegible. Guardar media, publicar y retirar
avanzan la versión de la ficha. Publicar congela el contenido,
los precios observados, las variantes y la galería, y cambia
el puntero vigente en la misma transacción que su recibo y evento.
Las ediciones posteriores pertenecen a una revisión de borrador.
En este corte el worker prepara los medios antes de agregarlos a
la galería. La confirmación con medios listos activa la revisión
en la misma petición y su recibo permite recuperarla.
El historial muestra las últimas 20 publicaciones. Archivar una
ficha tras retirar libera el vínculo activo de los SKUs y conserva
sus referencias históricas y el slug de la ficha.

La ruta de vitrina `/media/:derivativeId/:digest` consulta el origen
con la credencial de renderer. Server comprueba dominio, tienda,
puntero publicado y un SKU vigente antes y después de leer el
objeto. Retirar la ficha revoca la entrega aunque continúen
almacenados sus derivados históricos. El origen entrega los medios
con `private, no-store`. La regeneración de páginas y la calificación
de CDN consumirán los eventos durables de publicación y retiro en
EC-F1-05.

[Casos de QA](../../../QA/nodiaEcommerce.md#medios-revisiones-y-publicación--ec-f1-04) ·
[Evidencia de laboratorio](../../../evidence/ecommerce-f1-04-editorial-publication-20261210.md).

## EC-F1-05 · API pública, búsqueda y caché

**Cobertura** WEB-01, WEB-04, WEB-05, CAT-03 y lectura de INV-01. **Depende de** EC-F0-09 y EC-F1-02 a 04 para el catálogo de F1.1. EC-F1-09 habilita la disponibilidad reservable de F1.2. **Entrega** proyección por tienda y sus rutas públicas según el [contrato de SEO](storefront-seo.md).

### Proyección y API

| Persistencia | Diseño |
| --- | --- |
| `ecommerce_store_catalog_state` | `store_id uuid PK` con `business_id` y FK de ámbito. `catalog_revision bigint CHECK > 0`, `updated_at timestamptz`. Avanza una vez por tienda y operación pública visible en la misma transacción. Las superficies de tema y contenidos aportan sus propias revisiones a la clave pública. |
| `ecommerce_public_listings` | `(store_id,listing_id) PK`, ámbito y publicación exacta, `slug varchar(96)`, `title varchar(160)`, `title_sort text`, `published_at timestamptz`, `search_vector tsvector`. Único `(store_id,slug)`, índices `(store_id,title_sort,listing_id)`, `(store_id,published_at,listing_id)` y GIN de búsqueda. La fila y la publicación cambian juntas. |
| Categorías y slugs públicos | Proyectar categorías planas activas y vínculos incluidos en la revisión publicada por tienda. Una ficha aparece una vez por categoría cuando tiene uno o más SKUs públicos incluidos en esa categoría. Guardar el slug anterior por tienda y tipo de recurso con referencia al ID público al cambiar una URL publicada. Resolver al slug vigente de ese ID. |
| Relación pública de variantes | UUID público y FK a variante/listing/publication de mismo ámbito, `product_id bigint` privado con FK compuesta al SKU, posición y atributos públicos validados. Índices inversos `(business_id,product_id)` para transiciones desde Negocios e índices `(store_id,listing_id,position,variant_id)` para lectura. |
| Eventos durables | `ecommerce_outbox` con ámbito, ID, tipo, agregado, `effectKey` y revisión, por ejemplo la publicación y revisión de su comando. La clave única común es tienda, tipo y efecto lógico. Payload con IDs, revisión y discriminante versionado. [Trabajos durables](shared-runtime.md#persistencia-y-ejecuci%C3%B3n-de-trabajos-de-f1-01-y-f1-02). |

Base pública `GET /api/v1/ecommerce/storefront`. Resolver host validado en cada entrada. El visitante usa la sesión de invitado en los endpoints de carrito y checkout. Las lecturas de catálogo son anónimas por handler.

| Ruta GET | Parámetros y respuesta mínima |
| --- | --- |
| `/storefront` | `{store:{id,displayName,canonicalHost,locale,currency,timeZone,templateKey,templateVersion,acceptsNewOrders},catalogRevision,themeRevision}` y enlaces canónicos y manifest del contenido publicado del ticket de páginas. No revelar propiedades de personal, tokens, ID de negocio o identificadores de credencial. |
| `/storefront/listings` con `page` | Catálogo o categoría pública por slug. Recibe `page` entero desde 1, tamaño fijo y orden estable. Devuelve `{items,page,hasNext,catalogRevision}`. La página 1 puede estar vacía. La página superior al rango devuelve `404 CATALOG_PAGE_NOT_FOUND`. |
| `/storefront/listings` con cursor | Búsqueda y filtros interactivos con `q` y `category` opcionales, `limit`, `cursor` y `sort` con valores `title`, `newest` o `relevance`. Devuelve `{items,nextCursor,catalogRevision}`. En ambos modos cada ficha contiene `{id,slug,title,summary,cover,priceFrom}`. `priceFrom` es el mínimo de los precios vigentes de sus variantes visibles, o `null` si faltan. |
| `/storefront/listings/:slug` | `{id,slug,title,summary,description,seo,images,options,variants:[{variantId,values,price,availability}],catalogRevision}`. `price` es dinero vigente o `null` si el dato requerido no existe. `availability` usa `in_stock/out_of_stock/unavailable` calculados por Server y admite `unknown` ante una lectura no disponible que impide habilitar compra. Slug desconocido/retirado `404`. |
| `/storefront/categories` y `/storefront/categories/:slug` | Leer categorías de la proyección pública. Detalle con `{id,slug,title,description,seo,catalogRevision}`. Consultar fichas con `/listings?category=…&page=N`. Categoría desconocida o retirada devuelve `404`. |
| Ampliación de colecciones · `/storefront/collections` y `/storefront/collections/:slug` | Listado paginado de colecciones visibles y detalle `{id,slug,title,description}`. Usar `/listings?collection=…&page=N` para miembros. Ocultar colecciones archivadas y filtrar fichas por publicación vigente. |
| F1.2 · `/storefront/availability?variantId=...` | Consulta acotada de variantes desde EC-F1-09, `{items:[{variantId,availability}],observedAt}`. `private, no-store`. Devuelve clases de disponibilidad. La cotización aplica su revalidación transaccional. |

### Implementación ordenada

1. Crear el controlador de sólo lectura y port `readPublicCatalog(scope, query)`. Validar query con lista permitida, `limit` interactivo predeterminado 24 y máximo 48, `q` de 2 a 120 caracteres normalizados y exclusión de `page` con cursor, búsqueda o sort alternativo. Resolver el ámbito antes de filtrar. Incluir request limits por modo público en el guard y proxy. Proteger los recursos privados de ficha, descarga y medios con su política HTTP.
2. Preparar búsquedas y orden determinista en SQL. Construir `tsvector` sobre título, resumen y vocabulario editorial público en el idioma piloto. Usar consulta parametrizada con ranking probado. Para páginas públicas usar el orden de catálogo con ID como desempate, tamaño fijo inicial 24 y lectura ordenada de una fila adicional para `hasNext`. Al solicitar páginas profundas, acotar el desplazamiento según el recuento del ámbito y medir el plan de consulta del piloto. Para búsquedas y filtros usar keyset firmado por tienda, huella de filtros, revisión, sort y posición. Una revisión de cursor vencida devuelve `409 CATALOG_CHANGED`. Probar el acceso directo a página 2 y fuera de rango, categorías con variantes repetidas y cursor ajeno.
3. Proyectar sólo publicaciones efectivas. Vincular las variantes a la actividad/publicación del SKU y tomar el precio de Product según EC-F1-03. En F1.1, `acceptsNewOrders=false`. Si existe una lectura de disponibilidad informativa con fuente y vigencia comprobadas, mostrar su estado. Cuando falte, entregar `unknown` y omitir el indicador visible y su marcado estructurado. En F1.2 calcular disponibilidad dinámica con EC-F1-09 y validar saldo al cotizar y reservar. Ante una falla de la proyección necesaria para servir la ruta, devolver `503` con reintento.
4. Publicar `catalog.listing_published`, `catalog.listing_withdrawn`, `catalog.category_changed` y `catalog.product_visibility_or_price_changed`. Usar `catalog.collection_changed` al incorporar colecciones. Añadir a las rutas escritoras de Productos/OCR los enlaces a proyección mediante un puerto de transición de catálogo. Resolver el ámbito y la revisión desde los registros vigentes. Avanzar la revisión en la transacción que aplica cada cambio público, incluido publicar o retirar categorías y sus vínculos. Invalidar HTML, datos, sitemap y medios afectados mediante un consumidor durable con reintento y deduplicación. Mantener la actualización de disponibilidad separada del índice de texto.
5. Validar dominio activo y revisión efectiva antes de servir caché. En el carril de regeneración, el manifiesto por host, tienda, locale y moneda apunta a artefactos versionados por ruta y build. Reusar páginas intactas entre revisiones de catálogo. Verificar activación, retirada de rutas y host con la caché caliente, incluyendo demora de purga. Aplicar TTL y criterio de frescura medidos en F0. Las respuestas personalizadas de sesión, preview, carrito, checkout, retorno y pedido usan `private, no-store`. Las ofertas en HTML cacheado requieren la política de precio y disponibilidad del [contrato de regeneración](storefront-seo.md#entrega-estática-y-regeneración-selectiva).
6. Entregar la versión publicada, host canónico y estados que necesita el render de F0. Resolver slugs anteriores al destino publicado exacto de la tienda y devolver `404` si el recurso dejó de estar público. Servir fichas y categorías de F1.1 desde el host canónico. El sitemap contiene URLs absolutas de la publicación vigente. HTML y JSON-LD usan el mismo precio y estado mostrado. [Rutas y estados HTTP](storefront-seo.md#rutas-y-reglas-de-indexación).
7. Documentar operaciones de reconstrucción de proyección por tienda desde la publicación activa y Producto vigente. La reconstrucción idempotente se prepara bajo generación nueva y cambia el puntero/revisión en una transacción. Durante un lag de invalidación, conservar la lectura autorizada y estado observable de purga. Excluir la revisión anterior de la resolución de tienda.

**Errores y recuperación.** `400 INVALID_CATALOG_FILTER` / `INVALID_CURSOR`, `409 CATALOG_CHANGED` y `404` para tienda, ficha, categoría o página ausente en su ámbito. `429` sólo con límite configurado y medido. `503 CATALOG_UNAVAILABLE` conserva una acción de reintento. Un trabajo duplicado recupera la revisión ya guardada. El outbox registra la confirmación de invalidación y error acotado si el CDN no confirma.

**Pruebas y terminado.** Hosts A/B con slugs idénticos, página de búsqueda con empate, cursor vencido, catálogo sin productos, oferta nula, consulta excesiva, cambio de moneda/idioma, purga caída, publicación visible y retirada simultánea, host revocado en caché caliente, actualización desde OCR y consulta de stock. Registrar consultas por página y comparar HTML, sitemap y datos estructurados del render elegido con el fixture F0. [Plan118 y render público](../../../mvp/118-nodia-ecommerce-research-plan.md#3-arquitectura-candidata), [vista de producto privada](../../../../nodia-server/src/product/use-case/get-product-detail.use-case.ts) y [cabeceras de Client](../../../../nodia-client/public/_headers).

### Corte implementado en Server y vitrina

La migración `1794340000000` reconstruye la proyección desde las
publicaciones vigentes de F1-04. Guarda fichas indexadas, variantes
ligadas al SKU de Negocios y URLs históricas por tienda. Conserva los
recibos de publicación. El puntero y la proyección cambian en la misma
transacción. La revisión de catálogo se bloquea en una fila separada
de la tienda para conservar el orden de locks de Productos y
publicación. El trigger de SKU observa el estado al confirmar la
transacción, incluidos los escritores de OCR que persisten en Productos.

Las lecturas del renderer resuelven host, tienda y publicación de
contenido en Server. `/listings?page=N` devuelve 24 fichas por página
en orden estable. La búsqueda pondera título, resumen y metadatos
editoriales con el índice de PostgreSQL y pliega acentos. El cursor
firmado vincula filtros, posición, tienda y revisión. Un cambio en el
catálogo pide reiniciar la búsqueda con `409 CATALOG_CHANGED`. Una
ficha pertenece a una categoría cuando al menos un SKU visible está
asignado a ella. El efecto de un precio seleccionado nulo se limita al
SKU correspondiente. Stock positivo, incluido el fraccionario, permite
informar existencia si el negocio la controla. La vitrina sigue en
F1.1 con la compra desactivada.

Publicación, retiro, categorías, vínculos, cambios de precio o
visibilidad, cambios de clase de stock y cambios generales de la
tienda dejan eventos en el outbox. El consumidor marca las rutas
afectadas y conserva las fichas intactas. La lectura de control
`GET /catalog/cache?since=N` devuelve la revisión actual y un delta
acotado. Una historia incompleta requiere revalidar toda la tienda.
`POST /catalog/cache` confirma la invalidación de origen hasta la
revisión aplicada y admite repetir el acuse. El historial sigue
disponible para otros procesos.

El candidato local permite activar documentos en disco con
`NODIA_STOREFRONT_CACHE_DIR`. Cada hit caliente comprueba el dominio
y la revisión con una lectura de metadatos. El origen sirve el HTML
preparado sin ejecutar el render ni consultar el catálogo de la
página. Una revisión descartada o un host revocado deja de autorizar
la entrega aunque se demore el acuse. Las respuestas usan
`private, no-store`. El uso de un CDN para HTML y la adopción del
origen con Nginx se califican con el dominio comercial.
[Operación](storefront-seo.md#operación-de-la-caché-de-origen-en-f1-05).

La vitrina sirve catálogo, categorías, ficha y variante por URL.
Los slugs anteriores redirigen a su destino vigente. Búsqueda tiene
`noindex`. El sitemap excluye fichas retiradas y categorías sin fichas
visibles. El HTML inicial incluye links canónicos, precio informativo
vigente y marcado de producto. El marcado de ofertas espera la
validación de compra y precio de F1.2.
[QA A/B](../../../evidence/ecommerce-f1-05-public-catalog-cache-20261210.md).

## EC-F1-06 · Alta repetible e importación/exportación inicial

**Candidato del 2026-12-10.** Market → Ecommerce → Transferencia de
catálogo acepta CSV de Nodia y exportes actuales o anteriores de Shopify.
El ensayo guarda sus revisiones y resultados por grupo. La confirmación
autoriza hasta 250 grupos, registra un recibo y el worker aplica cada grupo
en su propia transacción. Antes de escribir vuelve a verificar autoridad,
versión de ficha y versión e identidad del SKU. Un cambio concurrente
queda como conflicto en el informe. La misma intención recupera su recibo
y un nuevo ensayo del mismo origen conserva los vínculos existentes.
El recorrido usa el PostgreSQL y el almacenamiento privado actuales.
[Evidencia de EC-F1-06](../../../evidence/ecommerce-f1-06-catalog-transfer-20261210.md).

El archivo de origen vence en 48 horas. El transporte admite hasta dos
cargas concurrentes por proceso, con 10 MiB por archivo. El lector
consume los bytes privados de forma incremental y conserva el SHA-256.
Los informes y vínculos quedan en PostgreSQL. El export editorial conserva
identidad, opciones, versión y referencias de medios. Cada archivo incluye
hasta 100 fichas completas, limitado también por filas y bytes. El cursor
de salida permite continuar desde la última ficha. Cada descarga usa su
propia lectura coherente.

El adaptador Shopify entrega una planilla para los SKUs faltantes en
Market → Productos. Los campos que requieren criterio comercial quedan
vacíos. La planilla sugiere importes cuando el archivo identifica CLP
como moneda de origen y los valores encajan exactamente en la unidad y
múltiplo que usa Productos. La confirmación de
Productos conserva su validación comercial y el SKU asignado. Seleccionar
un saldo inicial y descargar medios de otro origen se resuelven en sus
flujos de stock y galería.

| Diferencias del API implementado | Contrato |
| --- | --- |
| `GET /imports` | Recupera hasta 20 ensayos recientes de la tienda. |
| `GET /imports/:importId/products-csv` | Planilla privada de Shopify para códigos todavía faltantes. |
| `GET /catalog-exports` | Acepta `afterListingId` y devuelve `X-Nodia-Next-Listing` cuando hay otra página. |
| Revisión por grupos | Muestra las filas de origen, el título, las combinaciones de opciones y los SKUs propuestos. |
| Confirmación y recuperación | `valid` y `selected` son elegibles al retomar un trabajo bloqueado. Una confirmación nueva reemplaza la selección pendiente. Los recibos se consultan con `prepare_catalog_import` y `confirm_catalog_import`. |
| Carga interrumpida | El recibo identifica la reserva. Reenviar el mismo archivo con la misma clave permite completar un PUT no observado. El worker comprueba el objeto antes de preparar el ensayo. |

**Cobertura** CAT-04 y OPS-02. **Depende de** EC-F1-02 a 04 para la tienda y la preparación editorial, y de EC-F1-09 para un saldo de apertura al corte con stock compartido. **Entrega** de alta comercial por Market → Productos y, dentro de Ecommerce, vínculo editorial a SKUs que ya existen en el negocio. El ensayo puede adelantarse sin aplicar stock.

### Datos y contrato

| Tabla | Campos, claves e índices |
| --- | --- |
| `ecommerce_catalog_imports` | `id uuid PK` y ámbito, `format varchar(24) CHECK(nodia_catalog_v1/shopify_products_v1)`, `source_object_key varchar(255)` privado, `source_sha256 char(64)`, `source_bytes int`, `mapping_version int`, `review_version int`, `review_digest char(64) NULL`, `status varchar(32)`, `actor_id bigint`, contadores por resultado, timestamps y `expires_at timestamptz`. Único `(business_id,store_id,id)` y clave de objeto. Índice `(store_id,created_at,id)`. |
| `ecommerce_catalog_import_groups` | Ámbito, `import_id uuid`, `group_key varchar(192)`, `source_lines integer[]` acotado, `actions jsonb` con esquema versionado y digests, `state varchar(24) CHECK(valid/error/selected/committed/conflict)`, `listing_id uuid NULL` y `result jsonb` sanitizado. Clave `(import_id,group_key)`, FK de ámbito, índice `(import_id,state,group_key)`. |
| `ecommerce_catalog_external_links` | Ámbito, `source_system varchar(24)`, `source_account_key varchar(96)`, `record_kind varchar(16)`, `external_key varchar(192)`, referencia a listing/variante, `last_import_id uuid`. Unicidad `(store_id,source_system,source_account_key,record_kind,external_key)`. FK a target en mismo ámbito. El comercio suministra un alias de origen estable para evitar colisiones entre exportes desconectados. |

La carga comercial usa el flujo del catálogo en Productos. Inspeccionar
el [importador existente](../../../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductBulkImport/ProductBulkImport.tsx)
y [CreateProductDto](../../../../nodia-server/src/product/dto/create-product.dto.ts)
para validar los campos y preservar revisión, precio, saldo y recibo.
Cada alta comercial conserva la identidad `Product.id` que utilizará la tienda.

El formato editorial `nodia_catalog_v1` de Ecommerce usa CSV UTF-8 delimitado
por coma, con BOM opcional, cabeceras únicas, quoting CSV y listas codificadas.
Columnas obligatorias `listing_key,variant_key,slug,title,operation,currency`
y `product_id` o `sku_code` para enlazar. La operación editorial inicial es
`link`. Admitir atributos de ficha, opciones y referencias de medios según
su contrato. Los campos de precio, costo, barcode, unidad y saldo comerciales
pertenecen a Productos. Un SKU faltante impide el vínculo y remite al
operador a Productos para su alta o corrección.

El adaptador de Shopify prepara los campos comerciales para Productos y
los metadatos de ficha y variante para el vínculo editorial. Mapea
`URL handle` a grupo/slug, título, descripción saneada, opciones y medios.
Agrupa filas de variantes e imágenes de forma determinista. Para un origen
sin ID externo de variante, usar clave compuesta de origen, handle y
combinación revisada. Un grupo repetido conserva la identidad vinculada.
Registrar incompatibilidades de campos, mercados, impuestos y cantidades
por ubicación. En F1 usar una ubicación con saldo conciliado por SKU.
Las fichas importadas entran en borrador y la fiscalización usa su contrato
propio. [CSV oficial de productos](https://help.shopify.com/en/manual/products/import-export/using-csv) ·
[CSV oficial de inventario](https://help.shopify.com/en/manual/inventory-and-locations/setup/inventory-csv).

| Método y ruta bajo `/ecommerce/stores/:storeId` | Entrada y salida mínima |
| --- | --- |
| `POST /imports` | Multipart `{format,sourceAccountKey?,file}` con `Idempotency-Key` UUID v4 estable para la intención del operador. Devuelve `202 {id,state:"validating",reviewVersion:"1"}`. Guardar hash de contenido y metadata normalizada para comparar repeticiones. |
| `GET /imports/:importId` | `{id,state,sourceSha256,reviewVersion,reviewDigest,totals:{groups,validGroups,invalidGroups,committedGroups,conflictGroups},warnings,nextAction}`. Ámbito y permisos vigentes. |
| `GET /imports/:importId/groups?state&limit&cursor` | Lectura paginada de resultado por grupo, filas de origen, propuesta, vínculo elegido y código por campo. Filtrar y paginar en SQL. |
| `POST /imports/:importId/confirm` | `{expectedVersion:reviewVersion,reviewDigest,selectedGroupKeys:[...]}` y cabecera de intención. Devuelve `202`, con `{id,confirmationId,state:"applying"}` y recibo recuperable. Una parte del plan sólo se aplica si la selección exacta fue aceptada. |
| `GET /catalog-exports?format=nodia_catalog_v1` | Export en ámbito del comercio y permisos de exportación. Stream `text/csv; charset=utf-8` con nombre saneado, versión de formato y datos de una lectura coherente. Documentar las referencias de medios separadas y el recorte por versión/fecha. |

### Implementación ordenada

1. Aprovisionar tienda borrador y revisar configuración, dominio y ruta administrativa desde las pantallas de EC-F1-02. Separar correo, políticas, origen, identidad de pasarela y aspectos fiscales en sus tickets. El mismo procedimiento, configuración versionada y artefacto deben servir para el segundo negocio.
2. Crear reserva de archivo, límite inicial 10 MiB y 10.000 filas útiles, plazo de revisión y limpieza medidos en F0. Actualizar estado sólo con objeto observado y digest calculado. Parsear por streaming con opciones explícitas para encoding, delimitador, comillas y cabecera. Rechazar campos, archivos y estados demasiado grandes antes de materializar toda la carga. No interpretar fórmulas ni secuencias de hoja de cálculo. Usar como referencias la [importación de proveedores](../../../../nodia-server/src/provider/use-case/import-providers.use-case.ts) y la [exportación de Productos](../../../../nodia-server/src/product/use-case/export-products-csv.use-case.ts), sin delegar al contrato histórico una importación de tienda.
3. Preparar ensayo sin mutar catálogo. Verificar código e ID del SKU en el negocio, relaciones importadas previas, opciones y moneda. Proponer vínculo si la identidad resulta única. Si falta o es ambigua, presentar la corrección en Productos o la selección explícita del SKU autorizado. El plan incluye revisiones esperadas, metadatos, posibles imágenes y errores. Conservar precisión monetaria y distinguir ausencia de valor cero. Sanear el contenido.
4. Guardar plan versionado y resultados paginables. Tras la confirmación en Ecommerce, comprobar sesión, tienda, capacidad y vigencia de cada SKU de Productos antes de persistir su ficha, variantes y vínculo de origen en una transacción por grupo. Releer el recibo frente a una repetición. Las altas y cambios comerciales usan su transacción de Productos. Cuando el SKU cambia durante el ensayo, marcar conflicto y conservar el plan.
5. Al confirmar asíncrono, conservar sólo referencias administrativas internas para releer la autoridad que confirmó. Cada grupo recupera su recibo antes de reintentar. La revocación detiene el avance y se observa como `blocked_authority`. Un nuevo operador con autoridad puede confirmar un plan actualizado de grupos pendientes. Fallo de medios conserva referencia y estado en borrador. El comercio aporta copia autorizada y la incorpora por EC-F1-04. La descarga automatizada de URLs requerirá origen habilitado, aislamiento de egreso y límites probados. En F1 la transferencia por archivo se verifica por digest.
6. Para publicar el catálogo, cotejar fichas, precios, fotos, páginas y conteos. Enlazar un SKU confirmado conserva su saldo. Para el corte comercial, cotejar cantidades, ventas en tránsito y reservas y ejecutar el ajuste de apertura por EC-F1-09 con autoridad única y origen registrado. Mantener clientes, pedidos previos, pagos y credenciales fuera del archivo de catálogo. Ver [protocolo de migración](../integrations-and-chile.md#protocolo-del-corte).
7. Exportar catálogo por serializador versionado y con escape reversible de celdas que una hoja de cálculo podría interpretar. El importador reconoce el escape propio de este formato versionado y mantiene el valor original al volverlo a leer. Orden por ficha y variante estable, campos ausentes explícitos, versiones al corte y media por referencia publicable o manifiesto privado autorizado. Usar límites de tiempo y tamaño e informar cómo segmentar cuando exceden el alcance. Los exportes de pedidos/finanzas se califican en el ticket operativo.

**Errores y recuperación.** Archivo ajeno/inexistente se responde `404`. Límite o encoding incompatible se responde mediante `413` o `400 INVALID_IMPORT_FILE`. `409 IMPORT_REVIEW_CHANGED` ante versión/digest obsoleto y `IDEMPOTENCY_KEY_REUSED` al cambiar el archivo bajo la misma clave. Mantener informes por grupo y total exacto de confirmados/errores, con paginado y borrador conservado ante caída. Retirar objetos de trabajo sólo al terminar su plazo y sin borrar datos de catálogo y recibos pertinentes.

**Pruebas y terminado.** Fixture local con dos exportes de Shopify de cuentas sintéticas, una ficha simple, una con combinaciones, filas de imagen, encabezados antiguos identificados por mapping, importes vacíos e inválidos, ubicaciones múltiples, SKU ajeno y duplicados. Probar ensayo sin escritura, selección parcial explícita, grupo transaccional ante fallo, mismo archivo repetido, pérdida de respuesta durante confirmación, revocación y edición POS simultánea. Exportar y reimportar en DB desechable aportando mapa de SKUs, constatar IDs de origen/variantes y dinero exacto, y revisar fórmula de spreadsheet como dato literal. Cerrar con tiempos de alta, commits, conflictos y trabajo manual del segundo negocio.

## EC-F1-09 · Inventario transaccional compartido

**Cobertura** INV-01 y garantía de inventario para CHK-02 y ORD-02. **Depende de** candidato y censo de escritores del [cierre comercial EC-F0-07](f0-commerce-handoff.md), tienda EC-F1-02 y variante EC-F1-03. El censo del release y la prueba de todos sus escritores condicionan la activación. Los tickets de compra, devolución e importación consumen este contrato. La variante asignada a web sólo se vende con control de stock activo y sin excepción POS de venta con saldo cero.

[Evidencia EC-F0-04](../../../evidence/ecommerce-f0-04-shared-inventory-20261212.md). Continuar con
`READ COMMITTED` y dos sentencias. Después de adquirir el último
lock de Product, leer los compromisos de la posición con una sola
muestra de `clock_timestamp()`. Recalificar las FK y el orden con el
outbox editorial real al integrar los escritores nativos, incluida
la edición de Productos que pasa por propuestas autorizadas de NodiaAI.

### Resultado en laboratorio del 2026-12-12

[EC-F1-09 y regresiones](../../../evidence/ecommerce-f1-09-shared-inventory-20261212.md).
La [migración 1794410000000](../../../../nodia-server/src/migrations/1794410000000-CreateEcommerceInventory.ts)
deja el inventario vacío. El [puerto transaccional](../../../../nodia-server/src/ecommerce/inventory/inventory.ts)
recibe un manager en READ COMMITTED y el ámbito autorizado. Usar
`enroll` por lotes de hasta 100 productos con una ubicación estable.
`opening_millis` conserva el dato de apertura para conciliación. El saldo
vigente sigue en Product. Sólo `setEnrollment` habilita una posición tras
comparar apertura, movimientos y saldo. La suspensión conserva historial.
Los [escritores de Negocios](../../../../nodia-server/src/ecommerce/inventory/business-balance.ts)
registran el cambio en su propia transacción, incluso en sombra.

El [control interno](../../../../nodia-server/src/ecommerce/inventory/inventory-reconciliation.ts)
`auditInventory` devuelve hasta 100 incidencias por ejecución. Revisa
apertura y saldo por lote, reservas de la tienda sin líneas o sin recibo
y conversiones sin movimiento y recibo coincidentes. Ejecutarlo antes del
corte y tras recuperar una base. Investigar cualquier alerta antes de
habilitar. `repairOpening` exige actor, efecto y coincidencia del saldo
con la apertura guardada más los deltas. Sólo repone el asiento faltante.
Escalar cualquier indicio de cobro, reserva o línea perdida. La [migración de F1-11](../../../evidence/ecommerce-f1-11-guest-attempts-20261212.md)
vincula cada reserva al intento y al pedido del mismo comercio.

Market incluye `businessId` en la consulta privada. La vitrina recibe
clases por variante publicada con `private, no-store`. Los puertos de
escritura sólo tienen consumidores de ensayo. [EC-F1-10](../../../evidence/ecommerce-f1-10-cart-quotes-20261212.md)
ya consume la disponibilidad en laboratorio. EC-F1-11 reserva en la misma
transacción de confirmación y libera con un efecto determinista.
El alta de pedidos y el corte estable permanecen en pausa.

### Modelo e invariantes

| Tabla | Campos, claves e índices |
| --- | --- |
| `ecommerce_inventory_locations` | `id uuid PK`, `business_id uuid FK businesses.id`, `code varchar(40)`, `name varchar(160)`, `is_active boolean`. `UNIQUE(business_id,id)` y `UNIQUE(business_id,code)`. Una ubicación operativa lógica activa por negocio en F1, con unicidad parcial. La configuración de retiro apunta a esa ubicación con validación de ámbito. |
| `ecommerce_inventory_positions` | `business_id uuid,location_id uuid,product_id bigint` como PK, `measurement_unit varchar(16)`, `enrollment_state varchar(12) CHECK(shadow/enabled/suspended)`, `opening_millis bigint`, `enrolled_at timestamptz`. FKs a ubicación y Product por negocio. `UNIQUE(business_id,product_id)` en F1. Esta fila registra asignación y control, el saldo operativo se lee de `products.stock`. |
| `ecommerce_inventory_reservations` | `id uuid PK`, ámbito, `location_id uuid NOT NULL`, `checkout_attempt_id uuid NOT NULL`, `purpose varchar(16) NOT NULL CHECK(initial/late_payment)`, `state varchar(12) CHECK(held/converted/released/expired)`, `expires_at timestamptz`, `created_at timestamptz`, `closed_at timestamptz NULL`, `resolution varchar(50) NULL`, `order_id uuid NOT NULL`. `UNIQUE(business_id,store_id,id)`, `UNIQUE(business_id,store_id,location_id,id)`, `UNIQUE(store_id,checkout_attempt_id,purpose)`, índice parcial `(expires_at,id) WHERE state='held'`. FK compuesta a ubicación. En EC-F1-11 añadir la FK de negocio, tienda, intento y pedido al intento correspondiente. Resolver la reserva por intento y propósito. |
| `ecommerce_inventory_reservation_lines` | Ámbito, `reservation_id uuid`, `location_id uuid`, `listing_id uuid`, `variant_id uuid`, `product_id bigint`, `quantity_millis bigint` positivo y acotado. Todas las columnas obligatorias. PK `(reservation_id,product_id)`. FK a reserva y posición del ámbito y FK que prueba variante ↔ SKU en la misma tienda. Índices `(business_id,location_id,product_id,reservation_id)` y `(store_id,variant_id,reservation_id)`. |
| `ecommerce_inventory_movements` | `id uuid PK`, negocio, ubicación, SKU, `store_id uuid NULL` para efectos web, `kind varchar(24) CHECK(opening,pos_sale,ocr_adjust,manual_adjust,checkout_capture,restock)`, `delta_millis bigint` con signo, `before_millis/after_millis bigint CHECK >= 0`, `origin_type varchar(24)`, `origin_id uuid`, `effect_id uuid`, `actor_id bigint NULL`, `occurred_at timestamptz`. `after=before+delta`. FKs de ámbito y unicidad `(business_id,kind,effect_id,product_id)`. Índice `(business_id,location_id,product_id,occurred_at,id)`. El movimiento de apertura tiene delta igual al saldo inicial, con before cero y origen de revisión. |
| `ecommerce_inventory_effects` | Negocio y tienda cuando corresponda, `operation varchar(24)`, `effect_id uuid`, `command_digest char(64)`, `result jsonb`, `created_at timestamptz`. PK `(business_id,operation,effect_id)`. Un effect vincula la transición de reserva o el movimiento a la intención recibida. Para restitución exigir `receipt_disposition_id` con unicidad por tienda y FK a la decisión física del ámbito en F1-15. |

Resolver `listing_id` en Server y reutilizar la [clave de variante existente](../../../../nodia-server/src/migrations/1794340000000-CreateEcommercePublicCatalog.ts#L53)
`(business_id,store_id,listing_id,id,product_id)` de `ecommerce_variants`.
La FK a cabecera incluye negocio, tienda, ubicación y reserva. Usar las
identidades persistentes aunque se retire la proyección pública.
Mantener invariantes de pertenencia también en consultas del repositorio.

- `recordedBalanceMillis = Product.stock × 1000` para SKU inscrito. `heldMillis = Σ líneas donde state='held' y expires_at > clock_timestamp capturado` por SKU/ubicación. `availableMillis = recordedBalanceMillis - heldMillis`. F1 registra saldo al confirmar la venta, antes de su despacho físico, y puede mostrar unidades pagadas sin despachar desde el agregado de orden en un campo informativo. Esas unidades ya redujeron el saldo operativo.
- Todo escritor de saldo o hold toma las filas `Product` en orden numérico ascendente, emplea el mismo `EntityManager` y relee los holds después de adquirir el último lock. Capturar un reloj de base de datos para las comparaciones de expiración. Comprobar `recordedBalanceMillis >= heldMillis` al persistir y devolver conflicto o incidencia si la invariante falla. Usar el conversor exacto de [stock-quantity.ts](../../../../nodia-server/src/common/utils/stock-quantity.ts), preservar negativos históricos con tracking apagado fuera del piloto y acotar cantidades REST a `2147483647000` milésimas.
- Estados `held → converted/released/expired`. Un hold vencido deja de contribuir al disponible en lecturas nuevas y el worker materializa la transición. La confirmación posterior al vencimiento exige una reserva nueva concurrentemente válida. Confirmar reduce saldo y retira el hold en la misma operación. Liberar y expirar retiran el compromiso temporal. La restitución confirma un movimiento positivo después de la decisión de devolución autorizada.

### Contrato de dominio y consulta

Todos los métodos internos reciben una transacción iniciada y `scope:{businessId,storeId}` autorizado por el caso de uso. Comandos de Negocios resuelven el ámbito del negocio desde su transacción nativa. Un resultado repetido recupera la misma identidad sin volver a cambiar saldo.

| Operación | Payload mínimo y efecto |
| --- | --- |
| `readAvailability(tx, scope, productIds)` | Lote acotado de SKUs del negocio y posición F1. Devuelve cantidades exactas, unidad y marca de control. Storefront usa únicamente clase de disponibilidad de las variantes autorizadas. |
| `reserve(tx,scope,{orderId,checkoutAttemptId,reservationId,expiresAt,lines,purpose?})` | `purpose` predeterminado `initial`. `lines:[{variantId,productId,quantityMillis}]` resueltas por Server a partir de la cotización. Para `initial`, compra valida la cotización. Para `late_payment`, usar líneas congeladas del pedido ya cobrado. Inventario verifica en ambos casos ámbito, variante/SKU, unidad, posición, elegibilidad y saldo bajo lock. La identidad durable de reserva hace idempotencia de los mismos argumentos. Crear las líneas completas o ninguna. Devuelve `{reservationId,state:"held",expiresAt}`. |
| `convert(tx,scope,{reservationId,orderId,effectId})` | Con señal pagable verificada en compra y hold vigente, debita todas las líneas una vez, persiste movimientos y marca `converted`. Resultado `{reservationId,orderId,state:"converted",movementIds}`. Hold vencido devuelve conflicto tipado sin mutar y el consumidor decide el carril tardío. |
| `release(tx,scope,{reservationId,reason,effectId})` | Libera `held` y registra motivo y recibo. Vencimiento usa expiración explícita con identidad de efecto duradera. Devuelve estado terminal efectivo si ya está cerrado, sin transformar `converted` en `released`. |
| `restock(tx,scope,{orderId,orderLineId,receiptDispositionId,productId,quantityMillis,effectId})` | El caso de devolución relee decisión, coincidencia de línea, pertenencia y cantidad acumulada. Cada recepción parcial o resolución de inspección tiene su propia decisión. Aplica un movimiento positivo con identidad única por línea/decisión, tras inspección y aceptación o acuerdo explícito. Si cambió la unidad comercial desde el pedido, escalar para ajuste autorizado. Un evento PSP por sí solo no solicita restitución. |
| `applyBusinessBalanceChange(tx,{businessId,productId,beforeMillis,afterMillis,originType,originId,effectId})` | Puerto común de POS, OCR y Productos. Acepta cambios derivados de comandos nativos válidos y comprueba `beforeMillis` bajo lock. Con SKU inscrito, exige que el saldo posterior conserve los holds vigentes y añade movimiento. En escrituras combinadas, la capacidad de stock valida el plan y lo aplica una sola vez junto con los campos nativos, conservando la versión y auditoría del escritor dentro de la misma transacción. La referencia UUID identifica el recibo/evento nativo cuando la entidad original es bigint. |

`GET /api/v1/ecommerce/stores/:storeId/inventory?businessId&limit&cursor&status` requiere `inventory:read`. Devuelve `{items:[{variantId,productId,measurementUnit,locationId,recordedBalanceMillis,heldMillis,availableMillis,isSellable,reasonCode?}],nextCursor,observedAt}`. La vista de disponibilidad dentro de Market → Ecommerce expone consulta, incidencias y el enlace al ajuste autorizado en Productos. Los puertos de reserva, conversión y ajuste quedan en el dominio bajo los casos de uso autorizados.

Para la lectura privada, añadir `inventory:read` en la [política](../../../../nodia-server/src/ecommerce/ecommerce-store-policy.ts),
DTO y restricción SQL de grants, y probar acceso explícito y revocación.
`store:read` por sí solo es insuficiente. Para la consulta dinámica de
F1.2 sumar compromisos por negocio, ubicación y SKU en todas las tiendas.
Una unidad entera exige al menos 1000 milésimas disponibles en posición
`enabled` y elegibilidad vigente. Las 125 milésimas restantes tras una
reserva no alcanzan. La [lectura informativa de F1.1](../../../../nodia-server/src/ecommerce/storefront/storefront-catalog.repository.ts#L147)
sólo clasifica el saldo de Product. No usarla para prometer unidades.
Conservar `unknown` cuando falte fuente y excluir disponibilidad
reservable de caché compartida.

### Implementación ordenada y migración

1. Registrar en F0 cada escritor y su precondición. Los caminos existentes incluyen POS `checkout` y `complete` en [mutate-sale](../../../../nodia-server/src/sale/use-case/mutate-sale.use-case.ts) y [sale.service.ts](../../../../nodia-server/src/sale/sale.service.ts), alta/ajuste/bulk/ficha y reglas de producto en [ProductService](../../../../nodia-server/src/product/product.service.ts), y confirmación OCR por [save-cash-invoice](../../../../nodia-server/src/invoice/use-case/save-cash-invoice.use-case.ts). Incluir importaciones, cambios de actividad, unidad, seguimiento o negocio, workers y SQL de operación con posibilidad de escribir en un despliegue activo. Asociar cada camino a un caso de integración. Las tablas de movimiento y recibos se crean primero y `Product.stock` sigue siendo la fuente existente.
2. Implementar la única frontera de escritura para SKUs inscritos. Orden de locks para operación administrativa: barrera de autoridad vigente, negocio, tienda y agregado de origen, filas Product ascendentes, reservas, recibos e invalidación de catálogo al final. Compra sigue el [orden transaccional común](purchase-payments-fulfillment.md#contratos-comunes) de carrito, pedido, intento y devolución o reembolso cuando corresponda, antes de Product. POS y OCR preservan las barreras de actor/negocio e historial nativos. Un escritor de catálogo desde Product no toma un lock de tienda incompatible después de Product. Probar la ruta efectiva de FKs y outbox con estos órdenes. Toda E/S externa PSP, object store y correo ocurre fuera de SQL.
3. Reservar y leer en lote. Antes de escribir reserva, comprobar ubicación y SKU enrolados, actividad y permiso comercial. Mantener precio/versiones de cotización, timeouts y recibos definidos por compra. Medir tiempo de retención según carril del PSP. Al confirmar tardíamente, compra adquiere las mismas filas, registra estado de pago comprobado y prueba `reserve` con ID nuevo y `purpose=late_payment`. Si hay unidades, `convert` se ejecuta en la misma transacción de resolución. Si faltan, el pedido queda en atención/reembolso sin saldo negativo. Una cotización vieja o una caché caliente no acreditan disponibilidad.
4. Ajustar POS para que draft conserve semántica actual y confirmación use disponible después de holds. Si hay espacio, descuenta del saldo real bajo el mismo lock y guarda venta, snapshots, movimiento y recibo. Si una reserva impide la venta, devolver su error comercial de stock con una causa recuperable para operador. La anulación POS sigue conservando descuento tal como hoy. Preservar el comando y retorno existentes incluidos pagos mixtos y precios manuales. Durante asociación de SKU, la excepción de venta con saldo cero queda excluida de Ecommerce. Los SKUs de Negocios fuera del piloto siguen por su semántica validada.
5. Adaptar alta, ajuste manual, masivo, ficha e importación dentro de Productos, y `add/replace` de OCR, sin desfase entre recibo, factura y stock. Un reemplazo menor al total retenido, cambio de unidad/negocio, pérdida de tracking, habilitación de venta cero o inactivación con hold vigente requieren resolver la reserva o rechazar con código de conflicto. Una edición sólo editorial preserva las reservas acordadas y la revisión comercial de POS. Probar tanto ruta de actualización como alta, y que una excepción de editor implica rollback del lote transaccional correspondiente.
6. Implementar expiración durable por lotes. Obtener candidatos acotados por `expires_at` evitando mantener locks de reserva antes de adquirir los de Product. Volver a comprobar estado y reloj en la transacción ordenada para cada conjunto. Dos workers que observan el mismo ID convergen por efecto y estado. Extrapolar a varias réplicas sólo con prueba. Reconciliar reservas huérfanas, movimientos de apertura faltantes y estado poscaptura con señales de monitoreo y una operación de reparación auditada a partir de hechos persistidos. Un pedido en atención conserva el intento original.
7. Preparar el corte por negocio en estado `shadow` sin permitir compras aún. Comparar conteo, unidades, saldos históricos y permisos. Backfill idempotente y auditado de ubicación, posiciones y movimiento de apertura bajo el mismo lock del SKU. Drenar instancias o workers que puedan escribir por rutas antiguas, y habilitar la posición sólo con todos los escritores compatibles. Comprobar esquema en instalación vacía y en restauración del snapshot anterior con ventas, fotos y facturas de prueba. En rollback pausar nuevos checkouts y mantener expiración, captura y conciliación compatibles para pedidos abiertos. Al retirar el feature, drenar reservas y comparar saldos antes de deshabilitar la barrera. El rollback operativo conserva historial y movimientos.
8. Si al integrar F1-09 algún escritor efectivo no puede respetar la barrera, mantener la compra cerrada y revisar el ADR antes de activar inventario web. El diseño alternativo asigna unidades a una ubicación exclusiva con transferencia trazada que descuenta del saldo POS y abona el web una sola vez, y reglas de conciliación/retorno. Preparar ADR actualizado, migración y prueba de conservación de unidades. Un saldo espejo sincronizado en paralelo carece de la garantía requerida. [ADR-128](../../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md).

**Errores y recuperación.** `409 INVENTORY_INSUFFICIENT`, `RESERVATION_EXPIRED`, `INVENTORY_UNIT_MISMATCH`, `INVENTORY_NOT_ELIGIBLE`, `INVENTORY_RESERVED_QUANTITY_CONFLICT` y `IDEMPOTENCY_KEY_REUSED`. `404` para recursos/relaciones fuera de ámbito. Si falla SQL, revertir todas las líneas. Los escritores existentes conservan su familia pública de errores. Añadir traducción de conflicto de reservas donde se expone al operador dentro de ese contrato. Si el presupuesto de espera expira, recuperar recibo antes de repetir la misma intención. El reconciliador actúa con el mismo orden de locks y evidencia de origen.

**Pruebas y terminado.** Con PostgreSQL y Nest aislados, ejecutar última unidad web/web, POS/web, OCR replace/reserve, ajuste manual/reserve y dos reservas de múltiples SKU con órdenes inversos de entrada. Comprobar cantidad exacta, ausencia de deadlock, un ganador y un solo recibo, éxito tras liberar, expiración/repetición y pago tardío con y sin unidades. Añadir casos con stock cero, fracciones, stock histórico sin control, bandera excepcional, baja/unidad bajo reserva, SKU de negocio ajeno, devolución parcial duplicada, movimiento con unidad obsoleta y reintento tras commit incierto. Reejecutar `npm run test:business-sales:integration` con migración, recorte PD-06 y checks históricos de Facturas/Caja. En F1-09 combinar POS autenticado y escritores reales con el puerto interno de inventario, variantes reales del laboratorio y UUID de pedido, intento y decisión sintéticos. La prueba de invitado por HTTP y navegador llega en F1-11, F1-13 y F1-19. En F1-15 verificar dos recepciones parciales de la misma línea, duplicado de una decisión y rechazo del exceso acumulado. Evidencias [checkout de Negocios](../../../../nodia-server/test/business-sales-checkout.integration.mjs), [publicación y POS](../../../../nodia-server/test/business-product-publication.integration.mjs), [OCR/Caja](../../../../nodia-server/test/business-cash-invoice.integration.mjs) y [stock opcional](../../../architecture/decisions/ADR-120-optional-product-stock.md).

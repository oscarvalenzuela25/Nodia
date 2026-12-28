# Negocios — punto de venta, ventas y refactor de productos

> Borradores manuales con nombre y correcciones de OCR del 2026-12-16.
> [Plan122](122-invoice-ocr-manual-drafts-plan.md) amplía la recuperación local de §58.

> Ampliación del 2026-11-30. [§53](#53-división-ocr-guardada-por-producto--2026-11-30)
> agrega la preferencia por producto para reusar la división de
> [§52](#52-división-de-precios-por-fila-ocr--2026-11-30) en próximas facturas.

> Stock opcional planificado el 2026-11-25 en [§45](#47-stock-opcional-por-producto).
> El corte descrito allí sustituirá la disponibilidad manual `has_stock`.

> Ampliación vigente2026-11-17: [§42](#42-precios-de-venta-redondeados-división-local-y-proveedores-ocr--solicitud2026-11-17) aplica redondeo de venta a decenas, división asistida, proveedores OCR opt-in y folio de factura opcional. Sustituye las fórmulas incompatibles de§35/§41 para el comportamiento nuevo, conservando sus recibos históricos. Implementación local; QA común, adopción y aceptación del nuevo alcance separadas de la autorización funcional.

> Ampliación funcional vigente del 2026-11-06: [§35](#35-precios-independientes-calculadora-local-y-vinculación-ocr-revisada--2026-11-06) retira el porcentaje persistido, sustituye el cálculo bidireccional por una calculadora local explícita y añade vinculación manual OCR por ID/versión con campos revisados. Regla pedida y autorizada por el usuario; implementación/pruebas/adopción de este alcance en curso, ADR095 propuesto y nueva ficha sin aprobar/publicar. Los cortes anteriores conservan su evidencia y sólo se sustituyen las reglas incompatibles indicadas.

> Fecha inicial: 2026-10-28. Corte histórico: **R15 — filtros, tablas y entrada de productos, 2026-10-30**. Estado R15: **implementado, suite/QA/entrega e inspección autenticada real verificadas por alcance**. R14 y cortes anteriores conservan sus evidencias históricas. Sin nueva aprobación documental/publicación, aceptación física o mejora de rendimiento acreditadas.
> Entrega POS previa R07/R08: autorización expresa para respaldar, migrar, desplegar y verificar productos/ventas/reportes; aclaración posterior del registro individual/CSV/edición de barcode. No aprueba ADR085 ni otros documentos ni acredita aceptación física del lector o inferencia real del proveedor IA.

**Alcance vigente R04:** el usuario acepta las siete recomendaciones finales, medios informativos y America/Santiago; después autoriza implementación, aprueba la ficha rev5 y solicita aplicar migraciones/desplegar con respaldo. POS-02..06 implementados, publicación POS-07 y adopción/smoke objetivo POS-08 completados por alcance. Pendientes: aceptación conversacional real por selección/modo, lector/teléfono físicos y clasificación/retiro de compatibilidad POS-09. La aclaración de registro individual, CSV y edición de barcode queda trazada en sección16, sin convertir code de factura en barcode ni guardar por el Enter del lector.

**Antecedente R03, 2026-10-28:** offer_price es un precio adicional configurable e identificable para futuras UI, no una promoción con restricciones comerciales propias. No se valida que sea menor que sale_price; puede ser menor, igual o mayor. El flag selecciona cuál importe usar y no calcula descuentos/porcentajes/ahorros. Solo comparte las comprobaciones técnicas generales del precio normal. En ese corte se cerró la comparación, sin aprobar todavía las demás decisiones ni documentos completos; R04 cierra el alcance funcional restante.

**Revisión de alcance R02, 2026-10-28:** el usuario confirma una imagen opcional por producto; code conserva el código de factura/proveedor y se añade barcode independiente, asociado manualmente; toda venta nueva inicia con efectivo como medio informativo; el producto tendrá precio de oferta y un booleano que determina su aplicación. Estas aclaraciones sustituyen las propuestas anteriores afectadas, sin aprobar el resto del plan, el ADR o las fichas.

[ADR085 propuesto](../architecture/decisions/ADR-085-business-sales-and-product-availability.md) · [Ficha aprobada NodiaAI rev5](../nodia-ai/knowledge/businesses/features/point-of-sale-and-sales.md) · [Producto Negocios](../nodia-ai/knowledge/businesses/README.md) · [Política de acceso89](89-module-access-and-user-data-scope.md).

## 1. Requisitos y alcance funcional cerrado

| Tema | Confirmado por el usuario | Regla de V1 / diseño para implementar |
|---|---|---|
| Ubicación | Ventas dentro de Business, pertenecientes a una empresa | Pestañas Punto de venta y Ventas dentro de /tools/business/:id; informes integrados en General/Reportes |
| Producto | **Una imagen opcional**, has_stock booleano manual y cantidad de stock sin uso operativo por ahora | Disponibilidad requerida al crear y bloqueo de venta si no está confirmada como disponible; ausencia de imagen no bloquea altas ni ventas |
| Identificadores | **code es el código de factura/proveedor; barcode es otro campo**, vinculado manualmente al producto | Un barcode opcional por producto en V1, textual y único por empresa cuando exista; lookup POS exclusivamente por barcode |
| Oferta | Precio adicional informativo/distinguible; **si está habilitado se usa ese importe**, sin validador que lo compare con el normal | Nombres offer_price e is_offer_enabled; conservar sale_price y origen regular/offer para UI/snapshots; sin descuento automático, porcentaje o Math.min |
| Venta | Conjunto de productos; escanear agrega al carrito | Cantidades enteras positivas, sin productos libres ni cantidades por peso en V1; cada nueva lectura válida agrega una unidad |
| Moneda y precios | **Siempre CLP; precio seleccionado es final**, sin impuestos adicionales ni modificación manual en carrito | Importes enteros; normal/alternativo seleccionados por flag y congelados al confirmar. No calcular impuesto de venta desde provider.tax ni añadir recargos |
| Medio de pago | **Solo informativo; efectivo inicial; efectivo, transferencia, débito, crédito y otro aceptados** | Un medio por venta, descripción opcional para otro. Edición/recuperación conserva el elegido; no acredita cobro ni conciliación |
| IA | Consultas, reportes, más vendidos y CRUD de ventas | Lectura/reportes autorizados y preparación de cambios con confirmación humana exacta, usando el runtime común actual |
| Correcciones | Borradores editables/descartables; confirmadas solo anulables con motivo | draft → completed → cancelled y draft → discarded. No editar/reabrir/borrar físicamente una confirmada; corrección mediante anulación y nueva venta |
| Fecha y zona | Fecha/hora de confirmación sin ventas retroactivas; **America/Santiago** | Instantes timestamptz; presentación, días y meses usan reglas IANA de America/Santiago, sin offset fijo |
| Total cero | Ventas de total cero fuera de V1 | Borrador vacío puede totalizar0; completar exige total positivo. No inventar importes ni convertir vacío en0; regla común al precio seleccionado |
| Reportes y anulaciones | Anulada se excluye del total vigente del período original, con trazabilidad separada | No registrar una venta negativa en la fecha de anulación ni prometer reportes históricos inmutables al cierre |

El alcance aceptado sustituye el stock operativo del [ERD aprobado de Negocios](../features/businesses/02-domain-model-erd.md) por disponibilidad manual. Ese ERD conserva su aprobación histórica; el diseño técnico de esta ampliación y ADR085 siguen propuestos hasta su materialización/validación, sin aprobación automática de otros documentos. Para acceso prevalece la política posterior89.

Fuera de V1: inventario numérico y movimientos, reservas de unidades, caja/turnos/arqueos, cobros o pasarelas, pagos parciales/mixtos, crédito/cuentas por cobrar, devoluciones de dinero, descuentos adicionales o precios manuales en el carrito, promociones por porcentaje/fechas/cupones, boletas/facturación fiscal, clientes obligatorios, sucursales, variantes, ventas offline sincronizadas y lectura por cámara. La oferta fija configurable del producto sí forma parte del alcance confirmado R02. No crear tablas para las ampliaciones excluidas.

## 2. Diagnóstico previo a la implementación R05

Inspección anterior a R05 del 2026-10-28; la tabla describe el punto de partida, no el código final. No se inspeccionaron filas de la BD configurada ni se operó la VM para esta ampliación.

| Fuente contrastada | Hecho y consecuencia |
|---|---|
| [Product](../../nodia-server/src/product/entities/product.entity.ts), DTOs y casos de uso | code es texto y tiene UNIQUE(business_id, code); precios integer, stock integer default 0, is_active boolean. No hay barcode, imagen, has_stock, oferta ni revisión explícita de producto |
| [ProductService](../../nodia-server/src/product/product.service.ts) | Producto y snapshot posterior se guardan en una misma transacción, también en bulk; conservar esa garantía al añadir disponibilidad/imagen/revisión |
| [ProductLog](../../nodia-server/src/product/entities/product-log.entity.ts) y [controller](../../nodia-server/src/product/product-log.controller.ts) | Snapshots con creación/edición manual y bulk. **No son una auditoría inmutable, una venta ni un movimiento de inventario** |
| [UpdateProductDto](../../nodia-server/src/product/dto/update-product.dto.ts) | Hoy admite business_id; ventas e imágenes requieren proteger asociaciones y no mover referencias entre empresas |
| [Comparador OCR](../../nodia-server/src/nodia-ai-invoice-ocr/compare-invoice-prices.ts) | code también es clave de conciliación del proveedor; normaliza espacios/mayúsculas. No se puede reemplazar masivamente por otro código sin evaluar matching |
| [Importación OCR Client](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/helpers.ts) y [flujo](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/ProductInvoiceImport.tsx) | quantity de una compra se transforma hoy en stock. Eliminar ese acoplamiento: cantidad de factura y disponibilidad manual son datos distintos |
| [Tipos Client](../../nodia-client/src/modules/business/infrastructure/types.ts), [CSV](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductBulkImport/helpers.ts), modal y tarjetas | stock atraviesa formularios, CSV, tablas, logs y payloads; el cambio no se limita a una columna de BD |
| [OverviewTab](../../nodia-client/src/modules/business/pages/BusinessDetail/components/OverviewTab/OverviewTab.tsx) | Descarga catálogos completos y calcula unidades/stock bajo. Retirar esos indicadores al retirar stock; usar agregados Server para disponibilidad y ventas |
| [ProductsTab](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/ProductsTab.tsx) y [helpers](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/helpers.ts) | La comparación de precios usa logs. Cambios de imagen/disponibilidad no deben contarse como variación de precio |
| [BusinessDetail](../../nodia-client/src/modules/business/pages/BusinessDetail/BusinessDetail.tsx) | Cinco pestañas por índice local; no hay carrito, ventas, imagen ni escáner implementados. Sustituir índices por claves estables al ampliar navegación |
| [StorageService](../../nodia-server/src/common/storage/storage.service.ts) e [InvoiceUpload](../../nodia-server/src/invoice/entities/invoice-upload.entity.ts) | Hay infraestructura R2 y patrón durable de intentos/limpieza. Reutilizar servicio/patrón; no guardar imágenes de producto como facturas |
| [Fuentes de informes](../../nodia-server/src/nodia-ai-reports/config/report-sources.ts), [contrato](../../nodia-server/src/nodia-ai-reports/types/report-query.types.ts) y [compilador](../../nodia-server/src/nodia-ai-reports/use-case/compile-nodia-ai-report.use-case.ts) | Motor de reportes restringidos existente, sin ranking por medida. Añadir fuentes de venta no basta para responder correctamente «más vendidos» |

## 3. Reglas de producto y carrito

1. has_stock significa «disponible para vender», no cantidad. Es independiente de is_active. **Una venta o anulación no cambia has_stock** ni reconstruye existencias.
2. V1 vende solo productos del mismo negocio, activos y con has_stock === true, revalidado al confirmar. Inactivo, agotado o pendiente de clasificación no se añade/confirma; sin excepción oculta. Esta regla quedó aceptada en R04.
3. code conserva el código de factura/proveedor y su matching OCR; **barcode es un campo separado** para el lector. Ambos son texto y conservan ceros iniciales. Lookup POS exacto por empresa y barcode completo, sin buscar alternativamente por code, convertir a número o elegir coincidencia aproximada.
4. barcode es nullable hasta su vinculación manual; no copiar code ni deducirlo de facturas. Un valor presente es único dentro de la empresa, sin exigir GTIN/formato numérico no confirmado. Una política compartida por formulario/CSV/lookup quita solo el terminador configurado del lector y rechaza vacío, solo espacios, espacios exteriores o controles, sin alterar ceros/mayúsculas/contenido. Sin barcode el producto puede seleccionarse manualmente. Vincular/reemplazar/quitar requiere producto explícito, revisión y guardado; duplicado devuelve conflicto, nunca reasignación silenciosa.
5. Una partida por producto en cada venta V1; cantidad integer positiva. Escanear dos veces suma dos unidades. Un Enter duplicado sin un código nuevo no suma otra unidad; no usar debounce que suprima dos lecturas físicas válidas iguales.
6. El Server selecciona el importe final: **is_offer_enabled ? offer_price : sale_price**. offer_price puede ser menor/igual/mayor sin comparación; sale_price no se sobrescribe y desactivar conserva el alternativo. Comprobaciones monetarias comunes: entero CLP/rango, sin regla especial de descuento. Si el importe seleccionado falta/es inválido, error sin sustituirlo por otro. Sin Math.min, porcentajes/ahorros automáticos, impuestos adicionales ni override de precio en carrito. El importe se registra tal como está configurado; esto no crea un documento fiscal ni usa provider.tax como impuesto de venta.
7. El cliente envía IDs/cantidades, revisión y precios/configuración observados como precondiciones, no un total confiable. Cambiar precio normal, offer_price, is_offer_enabled, barcode o disponibilidad incrementa versión e invalida la observación previa. Mostrar diferencias y exigir revisión; no reajustar el carrito ni la propuesta silenciosamente. La venta confirmada conserva sus precios efectivos históricos.
8. Precios no negativos y exactos; nunca convertir vacío/null en0 ni alterar precios históricos para hacerlos vendibles. **Confirmar una venta requiere total_amount>0**: ventas de total cero quedan fuera de V1. Borradores vacíos/descartados pueden tener total0 y reportes sin ventas conservan su cero real. La regla aprobada opera sobre el total y es común a ambos precios; no introduce una comparación entre ellos ni un validador exclusivo de oferta.
9. Borrador admite carrito vacío/cabecera incompleta; cada partida persistida requiere producto, cantidad, precio efectivo y revisión observada válidos. **Nueva venta inicia con cash/efectivo** si se omite el medio, tanto en UI como Server/IA; origen contract_default visible en preview, sin afirmar cobro. Un medio elegido explícitamente se conserva. PUT/reload/replay no vuelven a asignar efectivo por omisión. Confirmar exige partidas válidas y la revisión comercial exacta.
10. **Una imagen opcional por producto**, también para altas nuevas; su ausencia no bloquea alta ni venta. No implica disponibilidad ni modifica importes.
11. Cantidades enteras positivas; no venta por peso ni productos libres en V1. completed_at se asigna en Server al confirmar, sin fecha comercial retroactiva recibida del cliente/modelo. «Confirmada» es etiqueta de completed, sin otro estado confirmed.
12. Uso temporal V1: **America/Santiago**, seleccionado expresamente por el usuario. Guardar instantes y agrupar/presentar con reglas IANA/DST; nunca hardcodear UTC−3/UTC−4. No pedir zona otra vez para «hoy/mes» del negocio configurado.

## 4. Modelo de datos propuesto

**Cinco tablas nuevas** y cambios en tres existentes. IDs bigint actuales se mantienen como strings en contratos; no convertirlos a Number. UUID para nuevos agregados/intentos. Relaciones TypeORM bidireccionales con Relation<T>.

### 4.1 Tablas nuevas

| Tabla | Campos principales | Integridad y finalidad |
|---|---|---|
| sales | id uuid; business_id uuid; status; currency='CLP'; payment_method varchar con CHECK cash/bank_transfer/debit_card/credit_card/other, not null default 'cash'; payment_method_description nullable; total_amount bigint; version integer; created_by/updated_by; completed_by/cancelled_by; created_at/updated_at/completed_at/cancelled_at timestamptz; cancellation_reason nullable | Cash solo en creación por omisión; null inválido se rechaza, cambios explícitos se conservan. Estados draft/completed/cancelled/discarded. CHECK total>=0 y total>0 para completed/cancelled; coherencia de fechas/motivo y UNIQUE(business_id,id). completed_at inmutable tras confirmar; ID no es folio fiscal |
| sale_items | id uuid; business_id; sale_id; product_id bigint; position integer; quantity integer; product_code_snapshot; product_barcode_snapshot nullable; product_name_snapshot; regular_unit_price bigint; offer_price_snapshot bigint nullable; is_offer_enabled_snapshot boolean; price_source regular/offer; unit_price bigint efectivo; cost_price_snapshot y cost_price_tax_snapshot bigint nullable; line_total bigint; product_version integer; created_at/updated_at timestamptz | UNIQUE(sale_id,product_id) y UNIQUE(sale_id,position); quantity>0, unit_price>=0, line_total=quantity×unit_price sin overflow; coherencia flag/origen/precio aplicado. FK(business_id,sale_id) y FK(business_id,product_id) impiden mezclar empresas. Snapshot definitivo al confirmar; no recalcular con precios/ofertas/barcode actuales |
| sale_events | id uuid; business_id; sale_id; sale_version; event_type; actor_id; origin; mutation_request_id; occurred_at timestamptz; cambios tipados/acotados | Registro append-only de create/update/complete/cancel/discard. UNIQUE(sale_id,sale_version); FK compuestas de venta y request del mismo negocio. No contendrá credenciales, prompts ni un volcado arbitrario de objetos. No se usa como tabla de partidas ni se suma para reportar ventas |
| sale_mutation_requests | id uuid; business_id; actor_id; request_key uuid; operation; request_hash; sale_id nullable hasta creación; result_version/status; resultado mínimo recuperable; created_at/completed_at timestamptz | UNIQUE(business_id,actor_id,request_key) y UNIQUE(business_id,id); FK(business_id,sale_id) al vincular. Clave igual+comando igual recupera resultado; clave igual+payload/operación distintos devuelve conflicto. Recibo e identidad de cada mutación comparten transacción con venta/partidas/evento. No duplicar witness/confirmación del runtime IA |
| product_images | id uuid; business_id; product_id bigint nullable hasta vincular; uploaded_by; storage_key única; status; is_current boolean; mime_type; byte_size; width/height; sha256; created_at/ready_at; cleanup_after/retry_after/cleanup_attempts | Intento durable y metadatos reales de R2. Estados proposed pending, ready, pending_delete, deleted, failed; CHECK is_current implica ready y product_id presente. FK compuesta de negocio/producto al vincular. UNIQUE parcial(product_id) WHERE is_current, por lo que puede haber una candidata lista sin sustituir todavía la imagen vigente |

payment_method queda cerrado para V1: **cash=Efectivo; bank_transfer=Transferencia; debit_card=Débito; credit_card=Crédito; other=Otro**, con traducciones ES/EN y descripción opcional. Cash es el default solo de creación. No representa pago verificado ni necesita sale_payments/catálogo configurable por empresa; pagos mixtos y otras modalidades son ampliaciones fuera de este alcance.

Los importes de las ventas nuevas/snapshots se almacenan como bigint y viajan como cadenas decimales canónicas de escala0. Se calculan con aritmética entera y límites comprobados; nunca floats/parseFloat/Number para agregados. Los campos integer del catálogo pueden mantenerse en expansión, incluido offer_price en el mismo dominio que sale_price, validando su conversión; no hace falta migrar todo el catálogo monetario. El total de cabecera se comprueba contra la suma de líneas en el caso de uso transaccional: un CHECK de una fila no demuestra una suma entre tablas.

Costos snapshot son referencias internas para una comparación futura; si no están disponibles deben ser null. No publicar «utilidad neta» desde profit_percentage o diferencia de importes sin definición fiscal/costos compatible. Imágenes y logs no son dependencias del detalle histórico de una venta.

Invariante de partida: price_source = offer si is_offer_enabled_snapshot es true, con offer_price_snapshot presente y unit_price igual a ese valor; de otro modo price_source = regular y unit_price = regular_unit_price. line_total siempre usa ese unit_price. Se valida en política/constraints de la nueva venta, sin imponer descuento estricto ni recalcular con el catálogo actual.

### 4.2 Tablas existentes

| Tabla | Cambio propuesto | Compatibilidad |
|---|---|---|
| products | barcode varchar(255) nullable; offer_price integer nullable en el mismo dominio monetario que sale_price; is_offer_enabled boolean not null default false; has_stock boolean (nullable solo durante clasificación histórica); version integer not null default1; UNIQUE(business_id,id); relación de imagen actual | UNIQUE parcial(business_id,barcode) WHERE barcode IS NOT NULL, sin strings vacíos/controles. code/is_active/sale_price/costos se mantienen. Precio seleccionado utilizable, sin CHECK ni validador de comparación entre ambos importes. stock se retira por etapas; version incrementa con barcode, precio alternativo, imagen y disponibilidad |
| product_logs | barcode/offer_price/is_offer_enabled/has_stock nullable para histórico desconocido; product_version nullable para legacy; event_type/source/actor_id/changed_fields tipados para entradas nuevas; image_id opcional | Nuevos snapshots incluyen ambos identificadores, precio normal/oferta y flag. Logs antiguos no se completan con valores actuales ni false inventado. Conservar stock histórico y distinguir manual/legacy; no convierte sus APIs editables en auditoría inmutable |
| businesses | sales_timezone varchar IANA not null default 'America/Santiago' | Valor inicial explícitamente elegido para negocios existentes/nuevos al implementar. V1 usa America/Santiago para presentar/agrupar ventas, sin pedir configuración ni agregar selector de zonas. No se infiere del host/moneda ni se fija offset; no hace falta tabla de empresa nueva |

Producto con ventas o imágenes vinculadas no se traslada de empresa; se copia explícitamente como nuevo producto si hace falta. FK RESTRICT/NO ACTION para ventas/partidas/eventos y productos referenciados; no cascadas que borren historia. No usar is_active en ventas: son estados comerciales. El descarte de draft es lógico; lectura de recibos/tombstones sigue disponible bajo autoridad vigente. Retención/purga de dominio se define expresamente antes de cualquier eliminación física.

### 4.3 Índices, concurrencia y rendimiento

- sales: (business_id,completed_at DESC,id) para ventas completadas; (business_id,status,updated_at DESC,id) para listado; acceso directo por business_id/id. Añadir otros índices solo con consultas/EXPLAIN y cardinalidad comprobados.
- sale_items: FK sale_id y consulta (business_id,product_id,sale_id); sale_events: (business_id,sale_id,sale_version); requests: unique de identidad y lookup por actor; images: storage_key única, imagen actual y cola de limpieza por status/retry_after.
- Lookup del lector aprovecha UNIQUE parcial(business_id,barcode); OCR mantiene UNIQUE(business_id,code) y sus reglas de matching. No descargar catálogo/logs por escaneo. Leer miniatura y precio efectivo mediante proyección acotada; evitar N+1 de almacenamiento y URLs.
- Transacciones cortas con locks de autoridad compatibles con escritores existentes y productos en orden estable; bloqueo de venta/revisión para completar/cancelar. No un lock exclusivo de todo el negocio ni R2/inferencia dentro de la transacción.
- Revisión de producto/venta y constraints de BD además de validaciones DTO. Dos cajas pueden registrar el mismo producto disponible: no existe reserva de unidades ni garantía de inventario, coherente con has_stock manual.

## 5. Migración y compatibilidad de productos

1. Baseline respaldado de esquema, consumidores y datos por empresa en el entorno objetivo, sin copiar secretos. Conservar los códigos de factura/proveedor; registrar barcodes por asociación explícita y validar duplicados al vincular. Revisar valores monetarios inválidos. La auditoría de fuentes no sustituye este inventario real.
2. Expansión: tablas nuevas, version, barcode nullable sin copiar code, offer_price nullable e is_offer_enabled=false; has_stock nullable e índices/FKs. Sin ofertas en el catálogo anterior, el nuevo flag se inicia desactivado; esto no rellena historia. **No derivar has_stock de stock>0 ni de stock=0**: cero antiguo también era default. No alterar logs para simular información.
3. Altas nuevas requieren elección manual true/false; actualizaciones de precio/OCR que no incluyen disponibilidad la conservan. Catálogo histórico null se presenta «Disponibilidad por confirmar» y no es elegible para POS hasta clasificación. El usuario puede clasificar por lotes con preview explícito, si ese flujo se implementa y prueba.
4. Migrar UI/DTOs/export/import y preparadores IA. CSV separa code, barcode, sale_price, offer_price, is_offer_enabled y has_stock; booleanos true/false estrictos. Campos omitidos en updates conservan valores; null/false explícitos tienen semántica distinta. Altas requieren elección manual de disponibilidad y oferta queda desactivada por defecto. CSV viejo sigue actualizando códigos/precios normales, sin tocar barcode/oferta ni usar cantidad como disponibilidad. Validar producto resultante: no borrar precio de oferta si el flag sigue activo; desactivar/borrar atómicamente puede ser válido. No convertir 0/1/cantidad a booleano ni barcode a número.
5. OCR: conservar matching por code y quantity de factura en la extracción/documento. No asignar barcode, oferta, flag, imagen ni has_stock desde OCR. Actualizar costos/precio normal preserva oferta y barcode configurados salvo un cambio explícito separado con preview/confirmación; nunca recalcular oferta desde margen/impuesto/cantidad.
6. Logs/variaciones: no insertar disponibilidad/barcode/oferta actuales en logs antiguos; migrar proyección/filtros como legacy. Variación de precio normal usa estado anterior al estado comercial vigente, no el último snapshot posterior con precio actual. Imagen/has_stock/barcode/oferta no cambian ese baseline; cambios de oferta se describen separadamente. Probar normal A→B→cambio de disponibilidad/oferta: la variación normal sigue B frente a A. Mover proyección al Server; sin baseline fiable, variación desconocida.
7. Invalidar/recuperar según contratos las propuestas pendientes con stock o precondiciones incompatibles, sin ejecutarlas bajo reglas nuevas. Actualizar adapters/schemas/publicaciones solo con revisión y aceptación separadas; no editar fichas aprobadas conservando un hash de aprobación antiguo.
8. Cuando todos los productos estén clasificados, imponer NOT NULL sin default que invente disponibilidad. Retirar stock operativo y sus escritores solo tras comprobar clientes/importadores/IA antiguos. Mantener product_logs.stock histórico; la eliminación física de products.stock será una migración posterior reversible desde backup, no parte automática de esta planificación.

La aclaración R02 resuelve la diferencia: code sigue siendo de factura/proveedor y barcode se vincula directamente al producto como campo nuevo. **No hace falta la tabla condicional product_provider_codes para este alcance** ni migrar el matching OCR al barcode. Un barcode por producto en V1; múltiples códigos/presentaciones son otra ampliación, sin tabla preventiva ahora.

## 6. Ciclo de venta, API y recuperación

Estados aceptados: draft → completed → cancelled; draft → discarded. No transición desde cancelled/discarded a completed. Borradores se editan con expected_version; confirmadas mantienen partidas/precios/cantidades/medio y completed_at congelados. Completar exige total positivo y asigna fecha/hora Server; el comando no admite override monetario ni fecha comercial retroactiva. Anular requiere motivo/actor/instante/nueva versión, no restaura has_stock ni revierte pago. «Eliminar» una confirmada se explica como anulación antes de confirmar; no hay DELETE físico.

Contratos HTTP propuestos bajo /api/v1/businesses/:businessId (alinear nombres finales con convenciones del Server antes de implementar):

| Método/ruta relativa | Caso de uso y contrato |
|---|---|
| GET /products/by-barcode?barcode=… | Lookup exacto por negocio/barcode y precio efectivo. Sin búsqueda alternativa por code, creación implícita ni disponibilidad inventada; ajeno se proyecta como ausente |
| PUT de producto mediante contrato existente ampliado | Vincular/reemplazar/quitar barcode y configurar oferta con expected_version; validar asociación única y estado completo de oferta, snapshot en la misma transacción |
| POST /sales | Crear borrador idempotente, medio cash si se omite; devolver venta/revisión/recibo. UI/IA usan el mismo agregado sin confirmar ni acreditar pago implícitamente |
| GET /sales y GET /sales/:saleId | Listado paginado/filtrado y detalle con líneas/snapshots. Incluir estado, fecha, moneda y procedencia; límites acotados |
| PUT /sales/:saleId | Actualizar solo draft, con expected_version; reemplazo acotado/atómico de líneas y total recalculado, sin escrituras parciales |
| POST /sales/:saleId/complete | Confirmar draft con revisiones/precios esperados; congelar snapshots y completed_at del Server |
| POST /sales/:saleId/cancel | Anular completed, motivo requerido y expected_version; conservar detalle, autoría y evento |
| DELETE /sales/:saleId | Descartar solo draft con versión/identidad; no borrar físicamente ni eliminar completed/cancelled |
| GET /sale-mutation-requests/:requestKey | Consultar resultado propio por actor/negocio/comando; no exponer recibos de otro actor. Reconciliación tras timeout/reload |
| GET /sales/reports/summary y /sales/reports/top-products | Agregaciones restringidas, período y ranking de sección9; rutas estáticas resueltas antes de :saleId |
| POST /product-image-uploads; GET /product-image-uploads/:id; POST /product-image-uploads/:id/complete | Reservar intento, recuperar estado y verificar/vincular imagen con expected_product_version; subida privada según contrato real del StorageService |
| GET /products/:productId/image; DELETE /products/:productId/image | Autorizar descarga actual o retirada lógica con versión; devolución de metadatos/URL temporal, nunca storage_key secreta al modelo |

Controllers delgados, DTOs estrictos y casos de uso pequeños para políticas, transición de estado, snapshots, totales y hashing canónico. Separar sale/ y product-image/ en módulos verticales de Server, con puertos hacia autoridad/catálogo/StorageService. No crear microservicio ni acoplar a módulos de facturas de compra, finanzas personales o Rentals. Compartir primitivas de transacción/identidad solo si conservan las garantías.

Cada mutación recibe request_key e identidad del actor autenticado; no acepta actor/business_id de una línea como autoridad. Orden explícito: comprobar autoridad vigente → reservar/serializar identidad por UNIQUE/lock → buscar recibo y comparar operación/hash → si existe, recuperar el original → solo para un comando nuevo validar revisión/estado/catálogo y escribir cabecera/partidas/evento/recibo en la misma transacción. Replay completado recupera el resultado original aunque cambien catálogo/estado/versión; no exige de nuevo las precondiciones de un comando ya ejecutado ni vuelve a aplicarlo. El acceso actual sigue comprobándose antes de devolver datos.

Canonicalizar creación con default cash explícito antes del hash: omisión y cash son el mismo comando semántico, y recuperación devuelve el resultado original. En updates, omisión significa conservar y nunca aplicar el default; no mezclar ambas reglas. Las propuestas IA muestran el efectivo por contract_default en su preview.

Ante timeout no generar una clave distinta ni limpiar carrito. Consultar resultado; si no hay fila visible, significa «resultado todavía no confirmado», no rollback demostrado: otra transacción puede seguir en vuelo. Esperar/reconciliar o reenviar exactamente identidad/payload bajo la misma serialización, que resuelve la carrera y recupera un commit previo. El contrato distingue conflicto, rechazo conocido y resultado todavía desconocido. No confundir esta recuperación SQL con replay de inferencia IA incierta, que permanece prohibido por políticas90/92.

Fallo antes de COMMIT revierte líneas/evento/recibo; fallo de respuesta después de COMMIT conserva resultado recuperable. Recibo, revisión y constraints se prueban con PostgreSQL real aislado, incluyendo dos confirmaciones concurrentes. Una limpieza de requests no puede reabrir claves antiguas: retener identidad mínima o tombstone compatible con dominio y política de conservación.

## 7. Imágenes

Una imagen actual **opcional** por producto, con metadatos persistentes y objeto R2 privado; su ausencia no bloquea altas, selección ni ventas. Una imagen reemplazada puede existir como candidata/lista durante la transición; solo is_current la publica. No almacenar base64 en products/JSON, URL pública arbitraria ni URL firmada como identificador permanente.

Flujo: reservar intento durable → un PUT acotado fuera de SQL → verificar contenido real/tamaño/dimensiones/hash → vincular y sustituir imagen actual con revisión y snapshot de producto en transacción → marcar anterior para limpieza durable. Revalidar autoridad al reservar, completar y firmar lectura. Fallo del reemplazo conserva la imagen anterior; timeout de upload conserva intento original para consultar estado antes de otro envío.

Validar bytes/decodificación real, límites medidos/configurados, MIME aceptados y dimensiones; no confiar solo en extensión. V1 genera **un único objeto optimizado**, usado también como miniatura, con la storage_key/hash/tamaño/dimensiones registrados en product_images antes de su PUT; no promete variantes adicionales sin journal. Eliminar metadatos no necesarios y limitar recursos del decoder. Si el contrato de upload necesita original temporal o derivados adicionales, cada objeto tendrá reserva durable/metadatos/limpieza propios antes de enviarse y se revisará el esquema; ningún objeto quedará fuera del registro. No usar SVG/HTML activo como foto sin contrato específico. Determinar formatos/tamaños/TTL y capacidad de procesado antes de implementar; no inventar límites que parezcan del proveedor. Compartir utilidades de imagen existentes solo tras comprobar su contrato, sin reutilizar adjuntos del chat como fotos del catálogo.

Limpieza de objetos huérfanos/reemplazados con cola durable, backoff y observación del resultado real; R2 no participa en rollback SQL. Reservar/claim de limpieza en SQL solo para imagen no-current, bajo exclusión mutua con complete/vinculación. Conservar identidad/tombstone y comprobación de PUT tardío para evitar que reaparezca un huérfano después del DELETE. Una referencia image_id histórica no promete que los bytes se conserven indefinidamente. Fotos no forman parte del snapshot monetario de la venta; retirarlas no rompe una venta anterior. No afirmar revocación de URLs firmadas ya entregadas.

## 8. Client y escáner

- Negocio conserva ruta principal; proponer ?section=pos, ?section=sales y ?section=reports con claves estables. Abrir/recargar sección no pierde ámbito. CRUD de detalle se resuelve con los patrones de modal/drawer del proyecto, sin nuevas rutas /new o /edit innecesarias.
- POS escritorio: catálogo con imagen opcional, precio normal, precio alternativo/flag, importe aplicado y disponibilidad; carrito con el precio realmente usado. Ambos precios y su origen quedan distinguibles para futuras UI, sin clasificar ahorro/promoción por su diferencia. En móvil un solo borrador y alternancia catálogo/carrito; evitar árboles duplicados.
- Formulario de producto separa «Código de factura/proveedor» de «Código de barras», este último escrito o escaneado y guardado explícitamente con versión. Permite oferta fija y su activación independiente; errores conservan formulario. Producto sin barcode puede añadirse manualmente. Scan desconocido ofrece vincular a un producto existente mediante acción separada/confirmada, pausando POS; no agrega ni crea productos, y un conflicto no reasigna el código.
- Lector inicial en modo teclado USB/Bluetooth HID y entrada/pegado manual en campo dedicado. El terminador del lector elegido completa el código; no son necesarias WebUSB ni una inferencia. [Documentación del fabricante sobre HID](https://docs.zebra.com/us/en/scanners/general/ds4-series/ds4678-prg/c-param-desc-maintenance-troubleshooting-specifications/r-ds4678-troubleshooting/t-dumping-scanner-parameters.html). La compatibilidad se acepta con el dispositivo y configuración concretos, no con una simulación de teclado solamente.
- No capturar teclas globalmente mientras se escribe en cantidades, modales u otros campos. Escaneo activo solo en el POS/contexto correcto, con foco visible, anuncio accesible del producto agregado y recuperación del foco cuando corresponde.
- Cada código completo aceptado entra en cola acotada en orden. Durante lookup el input queda disabled y el escaneo se muestra pausado conforme a la regla Client; solo se conserva la cola capturada antes del bloqueo. Lecturas físicas durante esa pausa no se prometen recuperadas: informar que requieren reescaneo y restaurar foco al terminar. Definir límite y feedback de cola llena. Si se requiere captura continua, diseñar y verificar expresamente otro receptor compatible con el bloqueo de controles, sin listener global. Durante confirmar/guardar bloqueante no agregar productos a una venta cerrada. Cambio de empresa/actor descarta respuestas obsoletas.
- Cámara es fase independiente: permisos, formatos y decoder/navegadores deben verificarse. La API nativa tiene [disponibilidad limitada documentada por MDN](https://developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector); no prometer compatibilidad universal ni cargar un decoder grande en el catálogo inicial.
- Borrador durable con guardado explícito en Server. Antes de enviar una mutación, persistir el journal mínimo de recuperación (request_key, operación/comando canónico, revisión y actor/negocio), protegido y eliminado bajo la política de sesión/conservación vigente; si no puede persistirse ni recuperarse equivalentemente en Server, impedir ese envío y explicar el error. No limpiar un intento incierto ni asignarlo a otro actor. El carrito local no guardado conserva errores y redimensionado; salir/cambiar empresa advierte sobre datos sin guardar. Tras reload recuperar lo guardado o identidad pendiente; no promete sincronización offline ni persistencia del carrito nunca enviado.
- Extraer políticas/reducer de carrito, useSaleDraft, useBarcodeInput y servicios/query keys por empresa. Compartir presentación/selección de productos; no reutilizar ProductsTab completo como motor del POS.
- Reusar MUI/Emotion, Axios, TanStack Query, inputs del proyecto y validación RHF/Zod donde aplique. Ventas: tarjetas en xs y tabla desde sm; responsive/scrollbars/áreas táctiles conforme DESIGN. Mantener tema ES/EN y evitar doble padding.
- Boneyard solo para información inicial sin caché; refetch conserva datos. Controles dependientes disabled/loading. Error HTTP con Sileo y estado informativo local; mutación exitosa con Sileo. Fallo conserva formulario/carrito/foco. ConfirmDialog para descarte/anulación; ninguna notificación por cada tecla o simple cambio local de cantidad.
- Imágenes con dimensiones reservadas, miniaturas del tamaño requerido y carga diferida fuera de pantalla. Retirar métricas de stock bajo/unidades de inventario y sustituirlas por disponibilidad y agregados reales; no calcular globales con una página del catálogo.

## 9. Informes y NodiaAI

### Semántica y métricas

| Fuente propuesta | Grano | Medidas/filtros permitidos |
|---|---|---|
| business_sales | Una venta | Conteo de ventas completed no anuladas, SUM(total_amount) CLP, ticket promedio según numerador/denominador explícitos; negocio, completed_at, estado y medio informativo |
| business_sale_items | Una partida | SUM(quantity) y SUM(line_total) de ventas completed no anuladas; producto, código/nombre snapshot, negocio, período y estado de venta |
| sale_events | Un evento | Trazabilidad por venta/actor/versión; no es otra fuente de ingresos ni multiplica el total vendido |

Los importes se denominan **ventas registradas** o **total vendido registrado**, no cobros, ingresos bancarios o caja. Borradores/descartadas no cuentan; anuladas se excluyen del total vigente y pueden consultarse aparte. La cancelación posterior modifica el agregado vigente de su fecha de venta; un informe «tal como estaba al cierre» requeriría otro contrato de corte/eventos, no se promete en V1.

line_total usa unit_price **efectivo congelado**, incluida la oferta aplicada. Snapshot guarda precio normal, offer_price/flag y price_source; no recalcular ventas con oferta actual ni anunciar ahorro/descuento/ganancia sin contrato específico. code comercial y barcode observado son dimensiones descriptivas distintas; agrupar por producto estable evita dividir el ranking por cambios de códigos u oferta.

completed_at lo asigna Server al confirmar, sin fecha retroactiva. Nuevos instantes como timestamptz y rangos [from,to_exclusive), con **America/Santiago** para «hoy/mes» y agrupación. Declarar período/zona/CLP/estado en resultados; no pedir nuevamente zona ya elegida ni usar offset del host. Configuración histórica inválida produce error explícito hasta reparar el dato con el valor acordado, no una zona inventada. Sin ventas=0 conocido; error/no autorizado≠0. Ticket promedio: ratio exacto SUM/COUNT con numerador/denominador, sin AVG/float/promedio de promedios. Presentar al peso más cercano, half-up, como aproximado; con cero ventas=null. Este formato es detalle técnico, no decisión comercial pendiente.

Top por unidades y top por importe son rankings diferentes. Agrupar exclusivamente por product_id estable; resolver código/nombre como metadatos del último snapshot según completed_at/sale_id/position, con orden determinista. No añadir código/nombre al GROUP BY ni tomar nombre arbitrario: renombrar el producto no divide el ranking. No sumar precios de catálogo ni logs como si fuesen ventas; no multiplicar sales.total_amount al unir líneas/eventos. Consultas de cabecera y líneas tienen granos separados y procedencia explícita.

**Trabajo requerido del motor existente:** ampliar contrato y compilador de reportes para ordenar medidas agregadas con allowlist, dirección, desempate estable y top/paginación acotados. Calcular toda la población filtrada antes de ORDER BY/LIMIT. Agregar tests con más productos que una página; nunca dejar el ranking a ordenar una página en Client o en el modelo. Reutilizar esa agregación en UI e IA; evitar motores paralelos que den cifras diferentes.

### Integración conversacional

1. Extender familia Business con lecturas de ventas/detalle y fuentes tipadas de informes en el runtime existente [76](76-nodia-ai-ai30-restricted-reports.md)/[77](77-nodia-ai-ai31-cross-reports.md). Sin SQL/HTTP libre del modelo ni acceso a storage_key.
2. Proponer preparadores de crear/actualizar draft, completar, anular y descartar; sus nombres finales no están registrados ni publicados. Ampliar contratos/unions/identidades de [operaciones nativas](../../nodia-server/src/nodia-ai-proposal/types/native-operation.types.ts), puertos y [ejecutor](../../nodia-server/src/nodia-ai-native-effect/use-case/execute-nodia-ai-local-effect.use-case.ts); no suponer que confirm/cancel existen por añadir un endpoint.
3. Vista previa exacta: empresa, venta/revisión, productos con code comercial y barcode diferenciados, nombres/cantidades, precio normal, oferta/flag, precio efectivo/total CLP, medio informativo (cash por contract_default cuando se omite), estado inicial/final, motivo y efecto. No exigir pregunta por medio si aplica ese default confirmado. Cambiar dato económico/estado/barcode exige revisión/hash y botón humano nuevos. «Sí» en chat, Markdown, archivo o preferencia no confirma.
4. Módulo NodiaAI y destino Negocios para actor ordinario, con propietario/colaborador vigente; super_admin conserva bypass de acceso, no de invariantes ni confirmación. Revalidar módulo/autoridad en lookup, informes, preview, ejecución y recuperación de recibos.
5. Usar los mismos casos de uso/transacción/idempotencia nativa que la UI. Para IA, Server controla una request_key estable ligada a execution/step/operation; no es un argumento libre del modelo ni cambia al recuperar. Venta, recibo de dominio y witness IA comparten manager y COMMIT; no dos commits separados. proposal/execution no sustituye identidad de dominio, y una clave UI no autoriza una propuesta IA nueva. Recuperar commit incierto sin duplicar venta ni relanzar inferencia incierta.
6. Reutilizar Agentic y API key bajo [40](40-nodia-ai-tool-catalog-v1.md), [41](41-nodia-ai-v1-contracts.md), [43](43-nodia-ai-execution-architecture.md), [50](50-nodia-ai-ai04-runtime-policy.md), [90](90-agentic-api-only-web-retirement.md) y [92](92-nodia-ai-api-chat-parity.md). No añadir proveedor, modelo fijo, fallback, modo Web ni runtime alternativo; function calling API no se confunde con MCP.
7. La ficha rev5 pasó de draft a approved tras aprobación humana explícita de revisión/hash en R06, preservando cuerpo y estados implemented/verified. Se aplicó el candidato de siete capacidades/binding y dos fuentes de informes. Publicación bajo52 independiente de aceptación natural y despliegue; las otras fichas/ADR no heredan esta aprobación.

## 10. Fases y checklist ejecutable

Retomar desde el primer punto incompleto. Código, publicación y adopción/smoke en VM completados por alcance. **Primer pendiente: aceptación natural POS-07, dispositivo físico y clasificación de disponibilidad/barcodes POS-09**; el refinamiento del campo de captura se verifica en sección16. No sustituir hardware/proveedor reales por fixtures.

| Fase | Trabajo | Salida y dependencia |
|---|---|---|
| POS-00 | Contrastar fuentes, requisitos, variantes y riesgos; plan/ADR/ficha/índices | Completo documentalmente; R02/R03 preservados y cierre vigente R04 |
| POS-01 | Registrar aceptación humana de reglas funcionales, medios y zona | **Completo en R04.** Alcance funcional aprobado; ADR/fichas completas conservan su estado independiente, sin publicación |
| POS-02 | Expansión DB, barcode y oferta, revisión/has_stock; migrar escritores individuales/bulk/CSV/OCR/IA y proyecciones | Barcodes sin inferir desde code, ofertas inicialmente desactivadas, clasificación histórica explícita y compatibilidad delimitada |
| POS-03 | Imágenes: entidad/intentos, almacenamiento, verificación, miniaturas, limpieza y formulario/tarjetas | Foto reutilizable y autorizada; recuperación real aislada sin huérfanos ocultos |
| POS-04 | Dominio sale, políticas/transiciones, DTO/API, snapshots/eventos/idempotencia/locks | Pruebas unitarias de lógica y PostgreSQL aislado de garantías entre capas |
| POS-05 | POS, lookup exacto, lector/manual, carrito, guardado/recuperación, listado/detalle/cancelación | Flujo UI completo responsive, sin perder borrador ni duplicar venta; validar lector real elegido |
| POS-06 | Agregaciones/ranking compartidos, fuentes de informes y General | Cifras completas y reproducibles, sin N+1/fan-out/descargas masivas |
| POS-07 | Integración IA lectura/reportes y preparadores confirmados; evolución de contratos/fichas aprobadas | Gateway y recibos comunes; pruebas por selección/modo aplicables91, sin inferir publicación o disponibilidad |
| POS-08 | Verificación conjunta, reconciliación docs/ERD/rutas/kanban, despliegue respaldado y smoke autorizado | Evidencia durable de alcances reales; entornos/hardware/proveedor distinguidos de fixtures |
| POS-09 | Completar clasificación y retirar stock operativo/compatibilidad antigua | NOT NULL sin falsificar histórico; DROP separado solo con evidencia de ausencia de consumidores |

- [x] Solicitud y aclaraciones registradas; entidades, flujos de Client/Server, permisos y reportes actuales contrastados.
- [x] Modelo, migración gradual, implementación, riesgos y fichas propuestos sin fingir aprobación.
- [x] Decisiones funcionales cerradas con aceptación humana R04 y fuente literal en sección12; medios y America/Santiago registrados.
- [x] Tablas/contratos/código de fases POS-02..06 y puertos candidatos POS-07 implementados y probados localmente; evidencia en sección14.
- [x] Verificación PostgreSQL/HTTP aislada y almacenamiento R2 real de imágenes; UI con transporte sintético, sin atribuir aceptación física o de proveedor.
- [x] Publicación local de siete capacidades/binding y fuentes de informes IA tras aprobación documental explícita de ficha rev5, sin modificar su cuerpo aprobado.
- [x] Lecturas naturales y preparación hasta el gate humano en la selección exacta OpenAI Agentic de R08; MCP y respuesta vacía contrastados con datos reales.
- [ ] Botón humano/ejecución/recibo, ranking positivo/motor reports_run conversacional y restantes selecciones con aceptación propia.
- [x] Adopción respaldada, dos migraciones y smoke real de productos/ventas/reportes/imagen en el entorno objetivo; originales preservados.
- [ ] Lector y teléfono físicos; aceptación conversacional por proveedor/modelo/modo/entorno.
- [ ] Clasificación manual de disponibilidad de productos anteriores y retiro de compatibilidad con stock comprobados; migración/despliegue objetivo cerrados por alcance en R07.

## 11. Pruebas de valor y aceptación

| Unidad/garantía | Casos indispensables |
|---|---|
| Disponibilidad y migración | true/false/null histórico; no derivar de cantidad0; OCR/CSV sin has_stock conserva estado; altas requieren clasificación; dato inválido/servicio caído/cliente histórico no inventan disponibilidad |
| Código/carrito | Ceros iniciales, pegado, Enter sin código, dos escaneos iguales, código desconocido/ajeno/inactivo/agotado, foco ajeno, pausa durante lookup/confirmación, cola llena, reescaneo y respuesta obsoleta tras cambio de negocio |
| Asociación barcode | Independencia code/barcode; ausencia permite selección manual; vinculación explícita, duplicado/reemplazo concurrente, no reasignación silenciosa ni creación ante scan desconocido |
| Precio alternativo y efectivo | Flag activo usa exactamente offer_price aunque sea menor/igual/mayor al normal; inactivo usa sale_price conservando alternativo. Sin comparación/Math.min/porcentaje. Mismas comprobaciones monetarias generales; importe seleccionado ausente/inválido rechaza sin respaldo. Cambios en carrito requieren revisión y snapshots completed intactos. Cash inicial UI/Server/IA, medio explícito y updates/reload/replay conservados; hash omisión/cash equivalente en creación |
| Dinero y cantidades | Cantidad>0 entera, límites/overflow, vacío/null≠0, precios ausentes/negativos, rechazo de confirmación total0, draft vacío0 permitido, sumas >Number.MAX_SAFE_INTEGER y CLP; sin impuestos extra ni precio manual en carrito |
| Fechas y medios aceptados | Fecha Server al completar, rechazo de override retroactivo; America/Santiago en día/mes y fronteras DST, sin offset fijo. Cinco medios admitidos; valor ajeno rechazado, cash solo en creación y selección persistida en edits/reload/replay |
| Historial | Edición de catálogo no cambia venta confirmada; imagen/disponibilidad no genera falsa variación de precio; legacy no recibe datos actuales como si fueran históricos |
| Estado/autoridad | Editar/descartar solo draft, confirmar una vez, anular con motivo, no reactivar anulada; módulos/colaboración revocados entre lectura y escritura; FK impide producto de otro negocio |
| SQL real aislado | Dos confirmaciones con identidades iguales/diferentes, misma clave otro payload, revisiones concurrentes, rollback de partidas/evento/recibo, fallo antes/después de COMMIT, consulta/reenvío de identidad original sin duplicación |
| Imágenes real aislado | Objeto inválido, MIME falso, tamaño/dimensiones límites, PUT incierto y recuperación, fallo SQL tras upload, reemplazo conserva anterior, acceso revocado, limpieza reintentable y verificación real de eliminación |
| Informes | Cabeceras sin multiplicación por líneas/eventos; ranking global con más grupos que una página y empates; anuladas y cancelación posterior; fronteras de fecha/zona, sin ventas=0 y error≠0; ticket sin ventas=null |
| UI y flujo mínimo | Error conserva modal/carrito/foco; doble envío; recuperar tras reload; integración escáner→lookup→carrito y confirmar→recibo/readback; reportes coinciden con Server |
| IA | Schema/gateway/puertos/confirmación exacta; modificación invalida preview; revocación; recibo/resultado incierto; paridad Agentic/API key y presupuestos/selección según91/92 cuando aplique |

Aplicar skills locales create-component/responsive-design y las relacionadas con las tecnologías al implementar; ya se contrastaron las pautas pertinentes para este plan. Priorizar tests de políticas, reducers/hooks, parsers y casos de uso; integración solo donde demuestre transacción/concurrencia/autoridad. No crear suites gigantes de página ni usar cantidad de tests como aceptación.

QA visual en 320/390px, fronteras599/600 y escritorio; ES/EN, claro/oscuro, teclado/zoom, escaneo, red caída, foco, drawer/carrito y cambio de empresa. Hardware físico, teléfono real y aceptación por proveedor/modelo/modo/entorno tienen evidencias propias conforme91. Pruebas sintéticas, build o catálogo no acreditan inferencia/operación productiva.

## 12. Cierre del alcance funcional — aceptación R04

**Estado: cerrado, 2026-10-28.** Fuente: mensaje explícito del usuario en esta conversación, después de presentar las siete recomendaciones finales y los medios propuestos:

> Acepto las recomendaciones y los medios de pago propuestos. Usa America/Santiago y actualiza el plan para dejar cerrado el alcance del punto de venta antes de implementar.

La aceptación comprende las reglas siguientes, además de lo ya cerrado en R02/R03. Es aprobación del **alcance funcional**; no se extiende a ADR085 completo, fichas de conocimiento completas, disponibilidad real, publicación, migración ni despliegue.

| ID | Regla aceptada para V1 | Efecto contractual |
|---|---|---|
| D01 | Precio seleccionado normal/alternativo es final | Registrar el importe exacto sin impuestos adicionales ni modificación manual en carrito; sin comparación entre precios |
| D02 | Solo productos disponibles y activos | Revalidar has_stock===true/is_active al confirmar; false/null no habilitan venta. Vender/anular no cambia disponibilidad |
| D03 | Cantidades enteras positivas | Cada lectura válida suma una unidad y cantidad editable; sin venta por peso ni productos libres |
| D04 | Corrección trazable | Editar/descartar draft; completed solo anulable con motivo. Sin sobreescribir/borrar/reabrir confirmadas |
| D05 | Fecha al confirmar | completed_at de Server, sin fecha comercial retroactiva recibida del cliente o modelo |
| D06 | Sin ventas de total cero | Completar exige total_amount>0; draft vacío puede ser0, y cero conocido no se transforma en ausente ni viceversa |
| D07 | Anulaciones excluidas del período original | Total vigente de la fecha de venta excluye cancelled; trazabilidad aparte, sin venta negativa nueva en fecha de anulación |
| D08 | Medios aceptados, informativos | Efectivo inicial; lista efectivo/transferencia/débito/crédito/otro, descripción opcional. Un medio por venta; sin cobro real ni pagos mixtos |
| D09 | America/Santiago | Valor temporal explícito de V1 para negocio, UI/Server/IA y reportes, con reglas IANA/DST y sin offset fijo |

**No quedan decisiones funcionales abiertas para iniciar la implementación.** Identidad/persistencia, índices, DTOs, límites/formatos de imágenes, cola de escaneo, redondeo de presentación y pruebas son trabajo técnico de las fases siguientes. La compatibilidad del lector concreto requiere aceptación física; no bloquea el diseño ni obliga a reabrir reglas comerciales. Clasificación de disponibilidad/barcodes reales es tarea de migración/operación, sin inventar datos.

Cambios futuros al alcance aceptado se registrarán como revisión posterior con sus impactos; no se tratarán como requisitos faltantes de R04. En el corte R04 quedó POS-01 completo y POS-02 pendiente; R05 registra su implementación en sección14.

## 13. Verificación de esta entrega documental

Revisión independiente de backend, Client e IA completada e integrada: orden de recuperación idempotente antes de nuevas precondiciones, ausencia de fila≠rollback, imagen única y limpieza/PUT tardío, baseline de precios, alta CSV explícita, journal de recuperación, pausa del lector y ranking por producto estable. Esto es revisión del diseño, no prueba de su implementación.

- knowledge:check y knowledge:build correctos: **69 fuentes, 26 excluidas, 43 documentos, 45 fragmentos y 151 contratos/capacidades existentes**. La nueva ficha permanece excluida, sin bindings de venta. Baseline local anterior:68/25/43/45/151.
- Las **43 fichas aprobadas conservan sus bytes/SHA256**. Fragmentos, contratos y contenido/aprobaciones documentales publicados idénticos al baseline local; no se añadió una capacidad operativa.
- El enlace a este plan añadido al PRD de Negocios modifica la procedencia source_hashes de siete documentos, aunque sus cuerpos/aprobaciones no cambian. El registro también añade el path draft; por ello cambia el release compilado local de 8c41c654… a 334f53a6…. No se afirma identidad del manifiesto completo ni adopción del nuevo release en la VM.
- Enlaces locales nuevos, anchors, frontmatter y cambios del registro verificados; este último solo incorpora un source_path, sin modificar bindings/catálogo/contratos. Archivos de esta entrega en UTF-8/LF sin BOM; git diff --check correcto en los paths afectados.

Temporales y comparación de baseline en .tmp/pos-plan-r01, sin convertirlos en dependencia operativa. No se ejecutaron migraciones, inferencias, escrituras comerciales, uploads ni despliegues. Pruebas unitarias/SQL/R2/hardware de POS permanecen pendientes porque todavía no hay implementación.

### Revalidación documental R02 — 2026-10-28

Aclaraciones de imagen opcional, code/barcode separados, efectivo inicial y oferta habilitable incorporadas a este plan, ADR085 propuesto, ficha candidata rev2 e índices (Negocios rev18). Las revisiones independientes de Server, Client e IA no encontraron contradicciones pendientes del alcance R02 después de precisar barcode/espacios y coherencia flag/origen/precio aplicado. Al corte R02 seguían pendientes reglas fiscales/cero y comparación oferta<normal; esta última queda resuelta por R03, sin aprobación de otras recomendaciones.

knowledge:check y knowledge:build correctos:69fuentes/26excluidas/43documentos/45fragmentos/151capacidades; **el manifiesto compilado completo y release334f53a6… son idénticos al baseline previo de esta revisión**. Registro de fuentes/bindings sin cambios, nueva ficha aún excluida y43fuentes aprobadas byte a byte intactas. Quince enlaces locales de líneas añadidas/modificadas, UTF-8/LF sin BOM en siete archivos y diff de whitespace verificados. Baseline/temporales en .tmp/pos-plan-r02; sin código de aplicación, migración, SQL/R2, inferencia ni despliegue. Las pruebas del comportamiento propuesto siguen en fases futuras.

### Revalidación documental R03 — 2026-10-28

Precio alternativo sin comparación comercial confirmado y retirado de decisiones pendientes. Se mantienen origen/snapshots y selección por flag, sin porcentaje/ahorro automático. Plan/ADR/ficha rev3/Negocios rev19/índices coherentes; revisión independiente del criterio realizada. knowledge:check/build correctos con69/26/43/45/151; manifiesto completo/release334f53a6… idénticos al baseline R03, registro intacto y43fichas aprobadas byteidénticas. Catorce enlaces de líneas nuevas/modificadas y UTF-8/LF en siete archivos comprobados; temporales en .tmp/pos-plan-r03. Sin implementación/publicación ni aprobación global implícitas.

### Cierre y revalidación documental R04 — 2026-10-28

Aceptación humana literal y nueve reglas D01..D09 registradas en sección12. **POS-01 completo y alcance funcional cerrado; primer pendiente POS-02.** Plan, ADR propuesto, ficha candidata rev4, índice Negocios rev20, índices MVP/conocimiento y continuidad de ERD/rutas/kanban coherentes. Revisiones independientes de Server, Client e IA no detectaron contradicciones materiales del cierre; cero se aplica al total aprobado, sin añadir prohibiciones por partida ni validadores exclusivos de oferta.

knowledge:check/build correctos:69fuentes/26excluidas/43documentos/45fragmentos/151capacidades. Manifiesto compilado completo y release334f53a6… idénticos al baseline R04; registro/bindings y43fichas aprobadas conservados byte a byte. Veintitrés enlaces de líneas nuevas/modificadas, UTF-8/LF sin BOM en once archivos y diff de whitespace comprobados; temporales en .tmp/pos-plan-r04. No hubo código de aplicación, migración/SQL/R2, inferencia, publicación operacional ni despliegue. Implementación y sus pruebas siguen pendientes; esta aceptación no aprueba ADR/fichas completos.

## 14. Implementación local R05

Autorización de desarrollo: «Comienza con toda la implementacion de esto», posterior al cierre R04. [Evidencia consolidada](../evidence/business-pos-implementation-20261028-r01.json) registra comandos, resultados y límites de esta entrega; los cortes anteriores son históricos.

| Ámbito | Resultado implementado | Fuente principal |
|---|---|---|
| Catálogo y logs | barcode independiente/único por negocio, has_stock manual, precio alternativo por flag, versión/precondiciones, proyección effective_price/price_source y baseline anterior de precios sin ruido por disponibilidad/imagen/oferta | [ProductService](../../nodia-server/src/product/product.service.ts), [políticas](../../nodia-server/src/product/product-catalog.ts), DTOs y migración1793400000000 |
| Importadores | CSV con comillas/saltos y ceros/ausencias distintos; altas eligen disponibilidad; omisiones preservan configuración; quantity OCR no escribe stock/barcode/oferta | ProductBulkImport y ProductInvoiceImport en Client, puertos de Producto IA |
| Imágenes | Reserva identificada, PUT único, recuperación por lectura, asociación versionada, reemplazo/remoción y cleanup durable con readback de eliminación; una imagen actual privada opcional | [ProductImage](../../nodia-server/src/product-image/entities/product-image.entity.ts) y casos de uso product-image |
| Ventas | Cabecera/partidas/recibo/evento en mismo COMMIT, cantidades/CLP exactos, estado/versiones, productos del mismo negocio y snapshots históricos | [MutateSale](../../nodia-server/src/sale/use-case/mutate-sale.use-case.ts), [SaleService](../../nodia-server/src/sale/sale.service.ts), migración1793410000000 |
| Autoridad y concurrencia | Módulo/sesión/empresa vigentes dentro de transacción, orden numérico de locks, cabecera bloqueada antes de nueva lectura de partidas, identidad estable/recibo privado del actor | sale-authority, autorización89, pruebas SQL y políticas |
| HTTP y recuperación | DTOs cerrados, estáticas antes de :saleId, recibo por request_key; ausencia de recibo significa unconfirmed y no prueba rollback; replay conserva resultado original | [SaleController](../../nodia-server/src/sale/sale.controller.ts), DTOs y ReadSales |
| Client | Secciones estables section, POS/carrito único responsive, lookup exacto HID/manual, enlace explícito de barcode desconocido, borrador/recibo/anulación, journal por actor/empresa y recuperación sin nueva identidad | BusinessDetail, módulo sales y useSaleDraft |
| Informes | Resumen y ranking completos en SQL sobre completed; unidades/importe exactos, sin multiplicar cabeceras ni ordenar una página; misma compilación para HTTP y candidatos IA | [ReadSales](../../nodia-server/src/sale/use-case/read-sales.use-case.ts) y compilador histórico en `aed2cd220` |
| IA candidata | Dos lecturas y cinco preparadores, schemas/preview/recibos nativos, witness y manager comunes; fuentes sales/items gated hasta publicación | [Candidato verificable](../../nodia-server/config/nodia-ai-pos-publication.candidate.json) y [ficha rev5](../nodia-ai/knowledge/businesses/features/point-of-sale-and-sales.md) |

### Esquema materializado y compatibilidad

Dos migraciones aditivas: [1793400000000](../../nodia-server/src/migrations/1793400000000-AddProductPosCatalog.ts) expande products/product_logs y crea product_images; [1793410000000](../../nodia-server/src/migrations/1793410000000-CreateBusinessSales.ts) crea sales/sale_items/sale_events/sale_mutation_requests y businesses.sales_timezone. Las cinco tablas nuevas no reutilizan facturas de compra ni Finanzas personales. FKs compuestas restringen negocio/venta/producto; sale_events es append-only y el down de ventas rechaza borrar datos reales. Up/down/up se comprueba únicamente en PostgreSQL desechable.

product_images añade estado uploading y reserved_product_version/product_version para distinguir intento, asociación y recuperación de resultado incierto. Los tombstones se revisan periódicamente para limpiar PUT tardío; no se borra una imagen actual. Formatos de entrada PNG/JPEG/WebP, máximo8MiB/16Mpx/8192px por lado; salida JPEG1024px/2MiB, dos decodificadores simultáneos. No convertir los límites técnicos en reglas comerciales del precio.

Dinero de ventas/recibos/informes se serializa como string entero y se calcula con bigint/BigInt; máximo200 productos distintos, cantidades hasta2147483647 y page/limit acotados. Cero es un valor conocido: puede existir una partida de precio0 dentro de una venta cuyo total final sea positivo; no se añadió una restricción comercial por partida. Promedio se entrega como ratio exacto para presentación. Tiempo de negocio fijo V1 America/Santiago, pruebas de límites DST y fechas sin offset fijo.

stock sigue físicamente en catálogo/logs por compatibilidad histórica, sin controlar venta ni inferir has_stock. Los existentes quedan con clasificación desconocida hasta decisión humana; las altas requieren booleano. No se copiaron code→barcode ni se poblaron ofertas/imagenes/estados con datos supuestos. El retiro NOT NULL/DROP corresponde a POS-09 con datos y consumidores comprobados.

### Verificación y siguiente paso

La evidencia distingue políticas atómicas, suites completas, Nest/HTTP/PostgreSQL desechable, almacenamiento R2 real y navegador con respuestas sintéticas. Incluye simultaneidad con misma/distinta identidad, reuso de clave con otro payload, revocación, commit invisible hasta confirmar, rollback, snapshots, precio alternativo mayor, >MAX_SAFE_INTEGER, ranking con más grupos que una página y dos snapshots tras espera concurrente. Imágenes incluyen respuesta PUT perdida, recuperación sin reenvío de bytes, reemplazo y GET404 tras eliminación real.

Cierre de checks R05: **Server5675 correctas/313 archivos y1 omitida; Client2099 correctas/258 archivos; SQL/HTTP25 correctas**. Builds, tipado y lint pasan; Server conserva un aviso preexistente fuera de POS en test/nodia-ai-live-unknown.fixture.mjs. El último ajuste del preparador se comprobó además con siete unidades focales, emisión TypeScript y el arnés SQL compilado. R2 real23 checks y dos PUT de objetos sintéticos, eliminados con GET404; no se repitió una inferencia ni un upload incierto. QA Edge320/390/599/600/1280px, ES oscuro/EN claro, sin overflow, con conflicto de barcode/foco y recuperación/anulación verificadas. No equivale a teléfono/escáner físico ni a persistencia de las fixtures de navegador después de reload.

Comandos reproducibles: npm run test:business-sales:integration para build y PostgreSQL desechable; npm run test:nodia-ai:pos-candidate para validar sin aplicar publicación. El arnés con --real-r2 requiere almacenamiento real configurado, crea objetos sintéticos y verifica su retiro; no es el comando por defecto. La publicación candidata se verifica sin mutar registro ni aprobación. Manifiesto975e7e855c… y auditoría de contratos correctos,506 assertions comunes;43 documentos previamente aprobados byteidénticos.

POS-02..06 completos localmente; POS-07 tiene código/contratos y pruebas candidatas completos. El catálogo publicado conserva151 capacidades/43 documentos/45 fragmentos, sin nuevas herramientas de venta habilitadas. El candidato prepara siete herramientas, binding y dos fuentes, exige ficha aprobada con revisión/hash exactos y evidencia passed antes de aplicar, y no inventa approval. No modifica los43 cuerpos aprobados. La aprobación funcional R04 y el desarrollo autorizado no sustituyen la aprobación documental explícita bajo52.

Primeros pendientes operativos: aprobar/publicar ficha POS-07 y comprobar conversación real por selección/modo; adoptar migraciones/código con respaldo y smoke objetivo POS-08, y probar lector físico; clasificar disponibilidad/barcodes reales y retirar compatibilidad POS-09. No hubo inferencias, despliegue, migración de BD de uso, cobros ni ventas reales durante esta implementación. Las pruebas de R2 usan objetos sintéticos eliminados, sin exponer credenciales/URLs privadas.

## 15. Aprobación y publicación local R06

El usuario respondió literalmente **«Aprobar ficha revisión 5 y publicación»** a la pregunta que identificaba la ficha rev5 y las siete herramientas de ventas, distinguiendo publicación de despliegue. [Registro de autorización](../evidence/business-pos-knowledge-publication-authorization-20261028-r01.json): contenido revisado7759966f… y contenido aprobado148a52fe…; únicamente document_status pasó a approved y se añadió approval con revisión/hash/referencia exactos. Cuerpo, versión5 y estados implemented/verified conservados. Las notas de candidatura en el cuerpo aprobado describen el corte R05; los índices vigentes y el recibo de publicación describen R06. No se heredó aprobación al producto Negocios, ADR085 ni otras fichas.

Se aplicó el artefacto revisado mediante check-nodia-ai-pos-candidate.mjs --apply y se verificó el registro resultante: **158 capacidades,44 documentos,46 fragmentos,69 fuentes/25 excluidas**. Las43 fichas anteriormente aprobadas conservan sus bytes y aprobaciones. El artefacto candidato conserva sus bytes de revisión como procedencia; su aplicación no reescribe el historial ni constituye confirmación de una venta.

| Capacidad publicada | Alcance |
|---|---|
| nodia_sales_get / nodia_sales_list | Obtener venta/listar ventas con autoridad empresarial vigente y proyecciones cerradas |
| nodia_sales_prepare_create / nodia_sales_prepare_update | Preparar borrador/edición con productos, precio efectivo y revisiones exactos |
| nodia_sales_prepare_complete | Preparar confirmación de borrador disponible con total positivo |
| nodia_sales_prepare_cancel / nodia_sales_prepare_discard | Preparar anulación motivada o descarte de draft según estado |
| business_sales / business_sale_items | Fuentes de informes autorizadas por la presencia de la ficha en el manifiesto compilado; no son herramientas de SQL libre |

Cada escritura conserva preview/confirmación humana exacta, módulos/grants, autoridad actual, identidad backend, recibo y witness compartidos. Aprobar/publicar la ficha no ejecuta ventas, no concede módulos ni acepta un proveedor/modelo/modo. Los perfiles explícitos conservan sus selecciones; descubrimiento autorizado puede resolver las herramientas nuevas según catálogo/módulos.

La [evidencia consolidada](../evidence/business-pos-implementation-20261028-r01.json) conserva el corte de implementación R05 y añade un bloque separado de publicación R06 con build, contratos, verificación del catálogo y composición runtime/SQL aislados. Primer pendiente operativo: aceptación conversacional real por selección/modo y botón humano; después adopción respaldada/smoke objetivo POS-08, lector físico y clasificación/retiro histórico POS-09. No hubo inferencia, cobro, venta real, migración de BD de uso ni despliegue durante esta publicación local.

## 16. Adopción en VM R07

Fuente de autorización: «Aplica las migraciones y despliega el punto de venta en el entorno de uso para que pueda probarlo, con respaldo previo y verificando productos, ventas y reportes». [Recibo de adopción](../evidence/business-pos-vm-adoption-20261028-r01.json) y paquete de recuperación en ops/lab/artifacts/business-pos-deployment-20261028-r01. Acceso humano: **http://localhost:5174/tools/business** mediante el túnel/Nginx existentes; API/worker/PostgreSQL/Redis/Native siguen en Linux.

Se adoptó un overlay controlado del Server realmente activo, conservando siete fuentes ajenas del proveedor/media de la VM y aplicando solo la adaptación necesaria del constructor ProductService al exportador. Dependencias/lockfile/configuración privada y época Native preservados. El contexto desplegado b49fde74… publica158 capacidades/44 documentos/46 fragmentos con los44 contenidos aprobados y sus fragmentos intactos; cuatro pins y cuatro procedencias documentales reflejan los bytes efectivamente empaquetados. No se atribuye al runtime el hash de un checkout con cambios ajenos. El paquete de authoring controlado conserva la instantánea R06; las actualizaciones posteriores de seguimiento no lo recompilan ni modifican en caliente.

Las migraciones179340/179341 y su ledger se ejecutaron bajo un único COMMIT, con API/worker detenidos y trabajo SQL/Native quiet. **32→34 migraciones,65→70 tablas**. Antes de abrir escrituras se verificaron columnas/datos/constraints/índices anteriores y36 tablas IA/auth/config; ninguna reinterpretación automática de productos/logs. Los seis productos anteriores siguen sin clasificación de disponibilidad y sin barcode inferido. La disponibilidad debe configurarse manualmente antes de venderlos; barcode continúa opcional y se asigna para usar el lector.

Smoke HTTP real con sesión temporal del superadministrador existente y un negocio inequívocamente marcado: dos productos, code/barcode distintos, alternativa1200 mayor que normal1100, cash por omisión, draft3200→edit2200→completed, replay/recibo con identidad original, reporte1/2200CLP/2unidades, precio histórico estable tras editar catálogo, anulación motivada y reporte0, draft vacío descartado. El negocio y productos de prueba quedaron inactivos; ventas anulada/descartada, eventos y recibos se conservan por trazabilidad. Cuatro sesiones temporales quedaron revocadas. La reconciliación final comparó64 tablas de datos originales, excluyendo únicamente ese ámbito y esas sesiones, más el ledger original comprobado por separado: originales intactos.

La prueba real detectó un límite multipart incorrecto: parts1 hacía que Busboy rechazara incluso el único archivo antes del caso de uso. Se corrigió a parts2 manteniendo files1/fields0 y tamaño/límites de imagen; cuatro regresiones estrechas con Nest/Multer reales lo verifican. Server R02 es una release inmutable sucesora, compilada en Linux, con solo controlador fuente/JS/mapa modificados; no repite migraciones. El smoke posterior verificó PNG69B→JPEG759B, asociación, URL firmada GET200, acceso sin firma rechazado sin devolver imagen, unlink y GET404 de almacenamiento. Los tres intentos sintéticos quedaron sin imagen actual y sus objetos ausentes, incluido el intento de parser rechazado antes de PUT remoto. Ningún PUT incierto se repitió.

Tres respaldos cifrados —antes de migrar, antes del arreglo multipart y después del smoke— quedaron ready con integridad HEAD/GET/IfMatch y expiración configurada de siete días. No hubo dump en claro en la VM ni ensayo de restauración. Los timers de respaldo/rotación fueron restaurados. El primer intento rechazado por flock se atribuyó a una rotación simultánea y se repitió solo tras confirmar ausencia de reserva/efecto y pausar los timers. Un GET de limpieza recibió429 después de pasar todas las aserciones comerciales; se esperó la cuota y continuó únicamente la limpieza del mismo journal, sin recrear negocio/productos/ventas ni relajar límites.

Entrega web:172 estáticos actuales y46 assets exclusivos del chat anterior con hashes exactos, cuatro SPA y BusinessDetail servidos; health200 y recursos protegidos401 sin token. Browser aislado confirmó Login en1280/390px, sin afirmar UI autenticada. El smoke real autenticado está descrito arriba. Backend y worker quedaron estables30s; no hubo inferencia del operador ni reinicio Native.

### Aclaración de registro de barcode durante el despliegue

El usuario distingue alta individual, alta CSV y actualización posterior de productos existentes. Los tres flujos ya tienen barcode opcional e independiente de code: formulario Nuevo/Editar precarga el valor; CSV reconoce barcode/Código de barras como texto y conserva ceros; una importación sin barcode no lo inventa y permite asignarlo después. Omisiones en actualizaciones/importaciones preservan el valor según contrato.

El ajuste de interacción en Client permite enfocar el campo para sustituir el código actual con el lector HID, y consume su Enter final sin enviar el formulario ni propagarlo como una acción POS. El guardado sigue explícito. Sin escucha global en otros inputs, sin nueva regla comercial ni cambio de contratos/herramientas: la ficha aprobada rev5 se preserva. Client R02 (manifest b2043f5c…) quedó adoptado mediante cambio de raíz/fallback Nginx, sin reiniciar API/worker/Native ni modificar datos. Una aserción inmediata tras reload no emitió recibo; se concilió mediante lecturas, reconstrucción exacta de configuración, índices y PIDs, sin repetir activación/reload.

Verificación del refinamiento: **2101/2101 pruebas Client en258 archivos y15 focales**, tipos/lint/build correctos, Edge con teclado real sobre transporte sintético en320/390/600/1280px ES/EN y claro/oscuro. Alta sin barcode, CSV opcional, precarga/selección/reemplazo con ceros iniciales y Enter sin submit/propagación comprobados; Guardar explícito persiste. Entrega HTTP R02:172 estáticos exactos, cuatro SPA y cuatro muestras de fallback anteriores; BusinessDetail y ayudas ES/EN actuales servidos, health200 y recursos protegidos401 sin token. El dispositivo físico sigue para la prueba humana; un navegador con la aplicación anterior abierta debe recargar para obtener el ajuste.

Para recuperación, no repetir los operadores consumidos ni ejecutar down sobre ventas/eventos/recibos existentes: las migraciones rechazan borrar datos POS. Priorizar diagnóstico y corrección hacia delante; una restauración completa exige valorar escrituras posteriores y journal externo. Los pendientes físicos, conversación IA real y retiro de compatibilidad stock no quedan aceptados por este despliegue.

## 17. Verificación natural de ventas con NodiaAI R08

Solicitud posterior al despliegue: consultar ventas, ver productos más vendidos y preparar una venta con confirmación humana antes de guardar. El usuario elige crear un producto marcado de prueba. [Evidencia sanitizada](../evidence/business-pos-nodia-ai-natural-20261028-r01.json); [paquete local](../../ops/lab/artifacts/business-pos-ai-natural-20261028-r01/README.md). Server R02, Client R02 y knowledge b49fde74… se conservan; sin cambios de aplicación, migración, reinicio o publicación documental.

Selección comprobada: OpenAI/Agentic, conexión1, modelo gpt-6.1-sol y esfuerzo medium, tomados de configuración. MCP completó una generación real, una llamada autorizada con nonce, prueba terminal/cierre, ACK y aceptación en la misma instancia; fixture PostgreSQL eliminada y API de uso con tools/MCP disponibles. No califica otras selecciones o modalidades.

Tres mensajes naturales recorren admisión HTTP, worker, proveedor y ToolGateway reales en el chat ae84f53f-b887-45a3-b97c-85329322d13e:

- Ventas: nodia_sales_list devuelve cero registros del negocio de laboratorio, conforme a la BD.
- Productos más vendidos de octubre2026: consulta real completed, negocio exacto y límites de America/Santiago; lista exhaustiva vacía/total0, contrastada con SQL. La respuesta indica ranking vacío e importe0CLP. No invocó nodia_reports_run ni acredita un ranking positivo; no se repitió inferencia para forzar una herramienta ante población vacía.
- Propuesta: nodia_products_get y nodia_sales_prepare_create consultan el producto9 «Prueba NodiaAI POS 20261028»: cantidad1, precio normal1200CLP, efectivo y estado posterior draft. Propuesta50e284ba-28a6-42b7-96f1-fd4dd2ba811f/revisión1/hash b5811ec7… observada ready, execution_id null; vence2026-10-29T00:33:41.080Z. **Cero challenges, ejecuciones y ventas guardadas/completadas en esta ronda.** El humano debe revisar y confirmar desde su sesión habitual antes del vencimiento.

Sólo se crea, con un POST/readback, el producto9 marcado; queda activo/disponible para conservar la propuesta revisable. Los seis productos originales siguen sin clasificar. Diecinueve tablas originales se preservan excluyendo únicamente el producto/log propios nuevos; consultas y preparación conservan las siete tablas comerciales de sus respectivos snapshots. Cinco sesiones temporales legítimas quedan revocadas; chat/propuesta pertenecen al actor. Runtime quiet, sin credenciales/cookies/logs privados del proveedor exportados.

Incidencias conservadas en evidencia: correcciones del operador de PATH, namespace D-Bus de PrivateTmp y espejo de updated_at sin zona antes de inferir; dos canaries con cero dispatch y fixtures eliminadas. El primer intento del segundo mensaje devolvió HTTP500 antes de admisión: sin mensaje/run. Tras verificar quiet se recuperó el mismo client_message_id, sin repetir el primer mensaje ni inferencia incierta. La causa no quedó retenida por el filtro HTTP; el gap de mapeo runtime_busy es hallazgo de fuentes, no causa probada. El fallo del arnés que exigía reports_run ante población vacía se conserva, separado de su revisión semántica correcta.

Computer Use se detuvo por no poder verificar la URL de Chrome: se acredita HTTP/worker/proveedor/BD reales y revisión del texto, no interacción visual autenticada. Pendientes: botón humano y ejecución/recibo, ranking positivo/motor reports_run en conversación, otras selecciones, hardware y POS-09. ADR085 e índices draft no heredan aprobación; las44 fichas aprobadas permanecen intactas y el knowledge publicado no se reconstruye.


## 18. Orden visual del resumen del negocio R09 — 2026-10-29

El usuario solicita reorganizar los paneles existentes de General/resumen de un negocio. Desde `md` (900px) el orden es:

| Fila | Columna izquierda | Columna derecha |
|---|---|---|
| 1 | Catálogo | Rendimiento comercial |
| 2 | Proveedores registrados | Proveedores clave |
| 3 | Últimas facturas, ocupando todo el ancho | Misma región, sin panel adicional |

En `xs` y `sm` se mantiene una columna en ese mismo orden de lectura: Catálogo, Rendimiento comercial, Proveedores registrados, Proveedores clave y Últimas facturas. Una única cuadrícula y un único árbol DOM conservan contenido, estado y orden de foco al cruzar el breakpoint; no se duplican queries, paneles o controles para otra presentación. Separación vertical24px y horizontal16px, sin añadir padding exterior al de la página. Facturas y proveedores conservan su scroll local, acceso a detalle/acciones y sus estados de carga, error y vacío.

Fuente de implementación: [OverviewTab](../../nodia-client/src/modules/business/pages/BusinessDetail/components/OverviewTab/OverviewTab.tsx). Es un cambio de distribución: no modifica métricas, importes, fechas, interpretación de catálogo/ventas/proveedores, consultas/APIs, caché, permisos, ownership, herramientas NodiaAI ni confirmaciones. No cambia el plan funcional de POS o el contenido/hash de la ficha POS revisión5 aprobada. Evaluación conforme al [estándar de contexto NodiaAI](../nodia-ai/knowledge/README.md): actualizar este plan y el [índice candidato de Negocios revisión27](../nodia-ai/knowledge/businesses/README.md) basta para registrar el impacto visual; no requiere otra ficha o ADR ni publica capacidades.

[Recibo R09](../evidence/business-overview-rows-20261029-r01.json): Client2187 pruebas/264 archivos,11 regresiones de Overview y tipado/lint/build correctos. QA con transporte sintético:12 muestras en320/390/600/900/1088/1569px, ES oscuro/EN claro; disposición2/2/1 desde900px, una columna por debajo,0 overflow horizontal y gaps16px horizontal/24px vertical. Octubre2026 y el importe de fixture42000 se conservan tras resize/refetch. Redimensionar genera0GET; refetch hace6GET con identidades distintas y0POST. Hay3 skeletons iniciales y0 durante refetch, conservando nodos DOM. «Ver todo» y abrir/cerrar preview se comprobaron con fixtures, sin cargar un PDF real.

Client `/opt/nodia/releases/nodia-client-business-overview-rows-20261029-r01` activado y estado comprobado: manifiesto `493c901b65817c3a9045849e42142289dbe59bd6446e1e14ea2b3a5b24c8d1ff`, Nginx `3597d224df2dae4999768fae8d38087d535bab8f9bdb83fa0ce3383200cdb248` e index `1d7925efd54cc78a3a9a0beb2fbbfa820f04479a3e689c38527fec0fc25d4323`. Se verificaron169 assets actuales y33 anteriores. API1864113/worker1864114, Server22f928… y knowledgeb49… se preservan, sin modificar el runtime protegido ni las fichas aprobadas.

La UI autenticada de VM se comprobó en una pestaña temporal nueva del navegador integrado,1280×720: cinco títulos y rectángulos, filas2/2/1, panel Últimas facturas de934px (=459+16+459) y0 overflow horizontal. Captura completa inspeccionada y recibo conservados por el alcance de la evidencia; pestaña temporal cerrada, sin tocar la pestaña de trabajo del usuario. Esta observación real verifica la disposición servida; los controles de preview y resize/refetch anteriores pertenecen a la QA sintética y no prueban un PDF real.

No se acredita teléfono físico, teclado virtual ni mejora de rendimiento por estas comprobaciones. La solicitud autoriza la implementación visual; no aprueba este documento ni el índice draft y no amplía la aprobación o publicación POS previa.


## 19. Editor de producto e imagen al guardar R10 — 2026-10-29

La solicitud reúne seis ajustes sobre el modal Nuevo/Editar producto: preview de imagen grande con X de retirada; selección local que se persiste al pulsar Guardar; comparación de versiones legible; precio alternativo inicial0 para productos nuevos con su flag alineado a la derecha; nombre primero y code después a todo el ancho; ayuda mediante interrogación por label. Cambian presentación e interacción de guardado en Client sobre los contratos existentes. No aprueban el documento o el índice, no publican herramientas y no modifican el cuerpo/hash de POS5 aprobado.

### Presentación, comparación y precio alternativo

- Nombre ocupa la primera fila y código de factura/proveedor la siguiente, a todo el ancho. Barcode sigue siendo otro identificador opcional/manual; su Enter de lector no envía el formulario. Las ayudas por campo tienen nombre accesible, Tooltip y acceso por foco/teclado/tacto; explican el contrato sin reemplazar labels ni mensajes de validación.
- Precio alternativo e is_offer_enabled se presentan alineados, con el flag a la derecha. **Sólo en el formulario de producto nuevo** el campo comienza en0 y el flag conserva false. Es un default de UI, no de BD/DTO, importación u OCR. En edición, un offer_price histórico null permanece null hasta una entrada explícita; abrir o guardar otros campos no lo convierte en0. Vaciar el campo representa null y es válido con el flag apagado; activar el flag con null mantiene el error vigente.0 es un precio real, no un indicador de ausencia. No se exige que sea menor al normal, no se calculan descuentos y completar una venta sigue exigiendo total>0, sin añadir una prohibición exclusiva de precio unitario0.
- La comparación ante conflicto presenta columnas Campo/Guardado/Mis cambios y distingue sin cambio/modificado mediante helpers de presentación. Conserva0, null, booleanos e identificadores legibles sin sustituirlos por otros valores. Leer la versión actual no descarta el borrador del formulario o de la imagen; aplicar sobre la versión revisada exige la acción humana explícita del flujo existente.

### Imagen local y secuencia de persistencia

Elegir un archivo crea únicamente selección y preview locales, tanto en alta como en edición; no reserva, sube o asocia la imagen por seleccionarla. La X elimina esa selección o marca la retirada de la imagen actual en el borrador, sin DELETE inmediato. Cancelar antes de Guardar descarta la intención local y no modifica la imagen persistida. Cambiar producto/negocio, cerrar o desmontar libera la blob URL y descarta resultados locales obsoletos. El preview no convierte la imagen en documento de factura ni elige un proveedor IA.

Guardar valida y persiste primero los campos del producto, conservando el ID y la versión devueltos. Con esa identidad existente se realiza la operación de imagen pendiente: reserve/PUT único/complete para una imagen nueva o sustituta, o DELETE versionado para una retirada explícita. La imagen anterior sigue vigente hasta que complete asocia la nueva; no se elimina primero como preparación de una sustitución. El caso sin cambio de imagen no hace una mutación de imagen.

**No hay una transacción global entre producto y almacenamiento.** Si los campos se guardan y después falla o queda incierta la imagen, el producto puede estar ya creado/actualizado. El modal conserva el contexto de guardado, ID/versión y la identidad de la operación pendiente, explica el resultado parcial y ofrece recuperación explícita de la fase pendiente. No repite create, no vuelve a guardar campos sin necesidad y no afirma que Cancelar revierta lo ya persistido. La ausencia de un request_key de creación de producto impide tratar una respuesta perdida como autorización para repetir ciegamente el POST.

La reserva de imagen conserva su request_key y la versión reservada. Ante PUT incierto se consulta/concilia el intento existente, sin repetir automáticamente la subida; sólo una imagen ready puede asociarse por complete. Una versión concurrente exige revisar el producto actual y confirmar explícitamente la aplicación, sin reemplazar silenciosamente la precondición. Completar/retirar incrementa la versión y conserva el log de imagen; el borrado físico se verifica mediante el recovery/cleanup existente y no se promete cancelación remota por cerrar el modal.

### Contratos contrastados, impacto y verificación por alcance

Fuentes: [CreateProductDto](../../nodia-server/src/product/dto/create-product.dto.ts), [UpdateProductDto](../../nodia-server/src/product/dto/update-product.dto.ts), [Product](../../nodia-server/src/product/entities/product.entity.ts), [política de catálogo](../../nodia-server/src/product/product-catalog.ts), [DTO de imagen](../../nodia-server/src/product-image/dto/product-image.dto.ts), [ciclo durable de imagen](../../nodia-server/src/product-image/use-case/manage-product-image.use-case.ts), [ProductModal](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductModal/ProductModal.tsx), [ProductsTab](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/ProductsTab.tsx), [ProductImageDraft](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductModal/ProductImageDraft/ProductImageDraft.tsx) y [guardado diferido](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductModal/hooks/useDeferredProductSave.ts).

Los DTOs del producto no incluyen un archivo de imagen y la reserva requiere un product_id existente; por eso el guardado es secuencial. offer_price admite entero0 y null, pero flag activo exige importe configurado. Se preservan estas distinciones de POS5, módulos/ownership, versiones, logs, límites/normalización/autorización de imágenes, APIs y herramientas comunes. La evaluación del [estándar de conocimiento](../nodia-ai/knowledge/README.md) registra el cambio en este plan y el [índice candidato Negocios28](../nodia-ai/knowledge/businesses/README.md); no requiere un ADR adicional porque reutiliza el ciclo request_key/conciliación vigente y no añade contrato backend.

[Recibo R10](../evidence/business-product-editor-20261029-r01.json):18 paths implementados. Suite Client completa2215 pruebas/266 archivos correcta en207s antes del último ajuste del preview. Después se corrigió una línea para que la consulta de metadatos al recibir el ID de un producto nuevo no remonte el preview local:9/9 regresiones finales de ProductImageDraft correctas, incluida esa transición con GET pendiente y posterior null. Esa novena regresión es posterior y no se cuenta dentro de las2215. También se verificaron16 casos del hook de guardado,14 de ProductsTab,11 de ProductModal y7 de inputs compartidos; tipado, lint y build finales correctos.

QA de navegador con transporte sintético en cinco perfiles:320/390px ES oscuro,600px EN claro y1569px ES oscuro/EN claro. Se comprobaron frame de imagen220px en xs/280px desde sm y ancho completo, X44px, nombre/código a todo el ancho, precio alternativo/flag alineados, comparación mediante tarjetas/tabla650px, ayudas por teclado y0overflow horizontal. Redimensionar conserva borrador sin nuevas consultas. El preview blob y naturalWidth se observaron durante el fallo y la conciliación; no se sustituye esa decodificación del navegador por una mera presencia del tag img.

Recorridos sintéticos: alta sin imagen hace1POST de producto y0 operaciones de imagen; alta con imagen ejecuta campos→reserva→1PUT→complete y cierra tras éxito. Cancelar antes de Guardar produce0 mutaciones. PUT con respuesta perdida conserva1 creación/1 envío de archivo y se recupera con GET/complete y Guardar final sin replay. X genera0DELETE antes de Guardar y1 al aplicar la retirada. Estos ensayos no acreditan persistencia comercial o un nuevo guardado de imagen real en la VM.

La entrega estática inicial R01, `/opt/nodia/releases/nodia-client-product-editor-20261029-r01`, se verificó con manifiesto `3ab2ed6a388e0474dcc0db9828a327ac25a719276f3d3e7476161c645da62a4a`, configuración `5e6cc1f0…18017`, Nginx `d36fb74b8c2d613433a1184f3871fe3f80d39f3167a5cc0658f30771674aef9a` e index `e2f0c1ae5511d1ffe6dd975da6db446ed1c626b5fa1252aebda8899c1950b148`;173 estáticos,169 assets actuales/48 anteriores. La inspección autenticada R01 confirmó orden y labels, preview grande/X y ausencia del botón «Subir imagen», sin editar/guardar. Detectó, sin embargo, una imagen de altura intrínseca483px recortada dentro del frame280px; ese hallazgo se conserva y se corrigió en R02, no queda como cierre incompleto.

El sucesor estático **R02 activo y verificado** cambia exclusivamente [los estilos del preview](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductModal/ProductImageDraft/styles.ts) respecto de R01: imagen absoluta con inset0 y objectFit contain, para contenerla completa.9/9 pruebas Draft pasan de nuevo; build con tipado y lint R02 correctos. Manifiesto `dfb13c9d5ed1b16746bf99204860ab0096e5cfc684acd3255044a3838bc72d39`, configuración `841af85b4fef6fdb27296dec9c1703bfade5b4275c075a37cae172734f3601a5`, Nginx `edcab6c255254aef27ffbcbddadde14e877f39d9fae2491253140eed2f052998` e index `289408bf815b690100c284bdbab7b3dde8f871a63c930156e7b3b0fc128bd1dd`;173 estáticos,169 assets actuales y32 anteriores comprobados. API1864113/worker1864114, Server22f928…/knowledgeb49… y Native permanecen idénticos al corte protegido anterior.

La UI autenticada final R02 se comprobó en el navegador integrado a1280×720: imagen completa cargada (naturalWidth comprobado), rectángulo de imagen580×278px igual al contenedor interior y frame exterior280px, objectFit contain/posición absoluta y X44px. Se confirmaron orden nombre/código y ausencia de «Subir imagen».0 ediciones/guardados; pestaña temporal nueva cerrada y trabajo del usuario preservado. Esta comprobación acepta la presentación servida, sin afirmar un nuevo guardado de imagen en VM o ampliar las pruebas sintéticas de persistencia a almacenamiento productivo.

No hay atomicidad global ni se acredita hardware físico o mejora de rendimiento. Las pruebas y la adopción no aprueban este plan o el índice Negocios28 ni amplían la aprobación/publicación de POS5.


## 20. Visor de imagen desde el catálogo R11 — 2026-10-29

El usuario solicita una columna «Imagen» con un icono de ojo que abra un modal grande, siguiendo el patrón visual de la vista de factura, y permita reemplazar la imagen del producto. En escritorio la acción ocupa su propia columna; en tarjetas móviles se presenta como acción accesible equivalente. Se retira la miniatura de la columna/zona Nombre, sin duplicar el preview o el árbol responsive. La acción tiene nombre traducido, foco/teclado y área44px; las tablas mantienen su scroll local y el modal contiene la imagen sin recortarla.

### Apertura, datos actuales y acceso

Abrir el visor consulta el producto actual mediante el GET existente y conserva identidad de producto y empresa. Se exige una versión conocida entera positiva para escribir; no se toma una versión inventada o el valor1 por defecto. La consulta de imagen existente devuelve metadatos/URL autorizada o null cuando el producto existe sin imagen. Ese null ofrece un estado vacío comprensible y permite elegir una imagen si el contexto autoriza edición. Producto inexistente, rechazo de autoridad y fallo de lectura conservan sus estados de error; no se convierten en «sin imagen» ni habilitan Guardar.

La lectura de imagen entrega un UUID de imagen, product_id decimal, estado/is_current, metadatos, URL firmada y product_version actual; la identidad comercial del producto sigue siendo su id decimal y su versión del GET de producto. Una URL expirada o fallida se recupera leyendo metadatos de nuevo por intención, sin sustituirla por una ruta pública. La URL no se incorpora al journal de recuperación. Módulo, ownership y los bloqueos de lectura/edición/sólo lectura conservan las reglas vigentes: poder abrir el ojo no concede permisos para reemplazar.

### Guardar sólo la imagen

El visor reutiliza el motor de guardado diferido mediante `saveImage(imageChange)`. **No guarda campos del producto ni envía POST/PUT al recurso de productos para fabricar una versión nueva.** Guardar aplica sólo la intención de imagen existente con el ID/versión conocidos: reserva con request_key, PUT único de contenido y complete, o la operación de imagen ya definida que corresponda. La versión y el log del producto sí cambian por la asociación/retirada de imagen bajo su contrato nativo; esto no significa enviar nombre, code, precios, disponibilidad u otros campos del formulario.

Elegir un archivo crea preview local hasta pulsar Guardar. Cancelar antes de Guardar no reserva, sube, asocia o retira imagen. La imagen actual permanece asociada hasta completar la nueva; no se borra primero para reemplazar. La ausencia de cambios no escribe. Éxito invalida las lecturas pertinentes; un fallo conserva el modal y la intención revisable. El GET al abrir no elimina la necesidad de CAS en el servidor: si cambia la versión, se exige revisar y confirmar explícitamente, sin sobreescribir la precondición en silencio.

PUT o complete inciertos conservan la identidad y se recuperan mediante consulta/conciliación explícitas del intento existente; no hay replay automático ni otra subida por cerrar/reabrir el visor. No se repiten campos del producto para recuperar una imagen. Cerrar o cambiar de contexto libera las URLs locales y descarta resultados UI tardíos, sin afirmar cancelación remota de una operación ya iniciada. Se mantienen límites de archivo, normalización, autorización y cleanup actuales, sin atomicidad global con almacenamiento.

### Fuentes, impacto y estado

Fuentes contrastadas: [DTO de imagen](../../nodia-server/src/product-image/dto/product-image.dto.ts), [lectura de producto](../../nodia-server/src/product/use-case/get-product-by-id.use-case.ts), [ProductService](../../nodia-server/src/product/product.service.ts), [ciclo de imagen](../../nodia-server/src/product-image/use-case/manage-product-image.use-case.ts), [tipos Client](../../nodia-client/src/modules/business/infrastructure/types.ts), [GET Client](../../nodia-client/src/modules/business/infrastructure/salesServices.ts) y [motor diferido](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductModal/hooks/useDeferredProductSave.ts). Implementación UI: [ProductImageModal](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductImageModal/ProductImageModal.tsx), [estilos del visor](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductImageModal/styles.ts), [ProductsTab](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/ProductsTab.tsx) y [tarjetas móviles](../../nodia-client/src/modules/business/components/BusinessMobileCards/BusinessMobileCards.tsx).

Evaluación del [estándar de conocimiento](../nodia-ai/knowledge/README.md): presentación/navegación de imagen y acceso a operaciones existentes desde el catálogo, sin backend, APIs, herramientas IA o permisos nuevos. No se interpreta otra vez un archivo, no se modifica la semántica de campos/precios y no se confirma un efecto comercial por abrir el ojo. Actualizar este plan y el [índice candidato Negocios29](../nodia-ai/knowledge/businesses/README.md) registra el impacto; no requiere otro ADR o ficha funcional ni cambia POS5 aprobado o los otros43 cuerpos aprobados.

[Recibo R11](../evidence/business-product-image-viewer-20261029-r01.json): implementación final en14 paths (9 modificados/5 nuevos); referencia de autoría Client de1187 entradas, fingerprint `df9518f52ea885ab28ab0ef827b4562dea960070b1f68eaa93e63871b9a8f567`. Suite completa2234 pruebas/268 archivos correcta en197.95s con8 workers, sin build pesado concurrente. Focales:21 del hook,9 del modal de imagen,3 de tarjetas móviles y35 existentes. Tipado, lint y build finales correctos; la adopción/smoke de VM y la inspección autenticada final se verificaron por separado de la suite.

QA de navegador con transporte sintético:19 comprobaciones en cinco perfiles (320/390px ES oscuro,600px EN claro y1569px ES oscuro/EN claro),0overflow horizontal. No hay imágenes inline ni GET de metadatos de imagen antes de abrir. Cada apertura observada hace1GET del producto actual y1GET de imagen. Ojo44px y controles de cerrar/Guardar/archivo bloqueados mientras está ocupado; redimensionar conserva el archivo local con0GET adicionales. El historial mantiene12 cabeceras/12 celdas y un guion en Imagen, sin mostrar la imagen actual como si fuera un snapshot histórico.

Los recorridos sintéticos verifican Guardar sólo imagen mediante reserva→PUT→complete y0POST/PUT de campos del producto; Cancelar previo hace0 escrituras y el estado sin imagen permite agregar. PUT incierto transmite1archivo, concilia con GET y no genera escrituras adicionales al volver a Guardar. En conflicto CAS se recuperan producto/metadatos actuales y se confirma explícitamente; la fixture completa con expected_product_version2 sobre el mismo intento y1PUT total, sin convertir2 en una versión por defecto. No hay replay ni guardado incidental de campos.

Client `/opt/nodia/releases/nodia-client-product-image-viewer-20261029-r01` activado y estado verificado: manifiesto `d1562b322555176b73fd88045781d6e56bf9db07f9121b7f8d2268550ff6cddf`, configuración `7352a398f803044b5afc902d40e82db9b1b7a759551b18a6c2979aa75ad7315d`, Nginx `6852333611f49b53586b58322db876b3e655ea6696c9a43c7d4eec62e93321cf` e index `75c142b341d3c1b521d93b28b03450f011a2df32d1eba821b1028a8ad7a89e78`. Se comprobaron173 estáticos,169 assets actuales y46 anteriores; respaldo y fallback preservados. API1864113/worker1864114, Server22f928…/knowledgeb49… y Native son idénticos al corte protegido previo. Despliegue estático sin SQL, inferencias o reinicios del runtime protegido.

UI autenticada de VM comprobada en navegador integrado1280×720: el ojo abre la imagen completa, con rectángulo740×386.796875px igual al contenedor y objectFit contain; control de cambio presente, Guardar imagen deshabilitado sin cambios y0overflow horizontal.0 ediciones/guardados. Pestaña temporal del operador cerrada y pestaña de trabajo del usuario intacta. Esta inspección verifica la presentación y apertura reales; las escrituras de imagen, incertidumbre y CAS anteriores se probaron con transporte sintético, no como reemplazos guardados en VM.

El cierre acepta el comportamiento y entrega por esos alcances, sin acreditar una nueva escritura de imagen en almacenamiento productivo, hardware físico o mejora de rendimiento. Negocios29 sigue draft/partial/unregistered/approval:null; no se aprueba ni publica este plan, los44 cuerpos aprobados incluido POS5 permanecen intactos y no se amplían permisos/herramientas.


## 21. Ajustes del POS y checkout atómico R12 — 2026-10-29

El usuario solicita nueve ajustes. La instrucción «sin borradores» reemplaza expresamente el flujo de **nuevas ventas en la UI POS** definido en el corte anterior: confirmar debe crear directamente completed por una operación Server atómica, sin draft persistido intermedio. No elimina borradores históricos ni cambia create/propuestas/herramientas IA vigentes. Se preserva POS5 aprobado byte a byte; la ampliación queda en [ficha candidata nueva](../nodia-ai/knowledge/businesses/features/point-of-sale-checkout-and-accessibility.md), no en su cuerpo aprobado. [ADR087 propuesto](../architecture/decisions/ADR-087-atomic-point-of-sale-checkout.md) registra la decisión transversal sin atribuir aprobación documental.

| Ajuste solicitado | Implementación/garantía de la revisión |
|---|---|
| 1. Quitar Alert de carrito vacío | Retirar cart_empty Alert sin eliminar errores ni barreras para confirmar un carrito inválido/vacío. |
| 2. Medios grandes con iconos | Cinco botones informativos con iconos y cash inicial en cada Nueva venta; mínimo84px. Desde sm, tres medios principales arriba y transferencia/otro en la fila siguiente; en xs, efectivo/débito comparten fila y crédito/transferencia/otro ocupan ancho completo. La descripción de otro es opcional, máximo500 caracteres, conforme al DTO. |
| 3. Sin Guardar borrador en nuevas ventas | Checkout atómico crea completed; históricos, datos y operaciones IA draft compatibles, sin borrarlos ni completarlos automáticamente. |
| 4. Confirmar venta grande | Ancho100% y mínimo56px, con bloqueo/feedback e identidad de la misma intención durante petición/recuperación. |
| 5. Colapsar cabecera | IconButton44px al extremo derecho del breadcrumb, Tooltip y aria-expanded/controls. MUI Collapse sólo título/info/acciones; tabs/selector y contenido POS permanecen montados. Estado local por negocio, sin persistir permisos. |
| 6. Nueva venta grande | Botón contained de mínimo56px; crea otro carrito local/cash sólo si no elude una operación incierta o activa. |
| 7. Foco de escáner | Al entrar al POS o Nueva venta, foco en input de barcode; Enter escanea localmente. No robar foco al editar cantidad/medio o por refetch. |
| 8. Búsqueda Select con imagen/información | Selección y catálogo comparten consulta autorizada/paginada, imagen grande/información real y selección estable, sin inventar datos. |
| 9. Catálogo con scroll infinito | Sin paginador visual; carga de páginas acotadas por intención/scroll, con estados inicial/refetch/vacío/error y sin descargar todo el catálogo. |

### Checkout directo, compatibilidad y recuperación

Nuevo endpoint del operador `POST /businesses/:businessId/sales/checkout`, `CheckoutSaleDto` y operación checkout de `MutateSaleUseCase`. Una transacción revalida módulo/ownership, productos/disponibilidad/versiones/precios; guarda cabecera completed, partidas/snapshots, evento y recibo con total positivo, CLP y fecha/actor de confirmación. No es una coordinación Client de create seguido de complete, que podría dejar un draft tras un fallo. El medio sigue siendo informativo, no pago/cobro acreditado.

La request_key y el payload canónico representan la misma intención, fijada antes del envío. Un fallo transaccional no deja cabecera/partidas/evento/recibo parciales; una respuesta perdida se recupera con la identidad/recibo vigentes sin generar otra venta o declarar rollback por ausencia de lectura. Nueva venta y la navegación no sirven para eludir un resultado incierto. La integración debe demostrar esas garantías en DB, no sólo con un botón bloqueado.

La migración [1793420000000-AddDirectSaleCheckout](../../nodia-server/src/migrations/1793420000000-AddDirectSaleCheckout.ts) añade checkout a los CHECKs de operación de sale_mutation_requests y event_type de sale_events, sin transformar datos anteriores. Down bloquea si ya existen receipts/eventos checkout; no los borra para revertir. Aplicación en VM requiere respaldo/verificación y conserva los límites de rollback.

Las lecturas/reportes actuales reciben ventas completed con las mismas reglas de CLP, America/Santiago y anulación. Los drafts históricos y consumidores IA create/update/complete/discard permanecen compatibles; no se publica una herramienta checkout ni se modifica una propuesta anterior por esta UI. La aprobación de POS5 y sus contratos publicados conserva su alcance, sin aprobación automática de esta ampliación, ADR o ficha candidata.

### Implementación, impacto y verificación por alcance

Fuentes: [BusinessDetail](../../nodia-client/src/modules/business/pages/BusinessDetail/BusinessDetail.tsx), [estilos de cabecera](../../nodia-client/src/modules/business/pages/BusinessDetail/styles.ts), [SalesWorkspace](../../nodia-client/src/modules/business/pages/BusinessDetail/components/SalesWorkspace/SalesWorkspace.tsx), [carrito/recuperación](../../nodia-client/src/modules/business/infrastructure/useSaleDraft.ts), [transporte tipado](../../nodia-client/src/modules/business/infrastructure/salesServices.ts), [consulta compartida de catálogo](../../nodia-client/src/modules/business/infrastructure/usePosCatalog.ts), [PosProductCatalog](../../nodia-client/src/modules/business/pages/BusinessDetail/components/SalesWorkspace/PosProductCatalog/PosProductCatalog.tsx), [PaymentMethodButtons](../../nodia-client/src/modules/business/pages/BusinessDetail/components/SalesWorkspace/PaymentMethodButtons/PaymentMethodButtons.tsx), [DTO de checkout](../../nodia-server/src/sale/dto/sale-command.dto.ts), [caso de uso](../../nodia-server/src/sale/use-case/mutate-sale.use-case.ts) y [controller](../../nodia-server/src/sale/sale.controller.ts). La evaluación de contexto exige ficha nueva porque cambia la semántica del flujo UI de persistencia, además del layout; no se limita a un cambio visual.

[Recibo R12 por alcance](../evidence/business-pos-accessibility-20261029-r01.json): implementación completa. Suite Server5682 pruebas correctas/313 archivos y1 omitida; suite Client2261/273 correcta antes del ajuste visual R02 descrito abajo. Tipado, lint y builds finales correctos, con advertencia Server preexistente de finally. Las8 pruebas de BusinessDetail (6 existentes y2 de colapso) comprueban conservación de nodo/valor, selección/foco y lecturas mediante una fixture POS mínima; la geometría y el carrito se comprueban por separado. Transporte de checkout y regresiones focales de recuperación/catálogo correctos. PostgreSQL16/HTTP aislados del candidato Server:34 comprobaciones correctas, sin usar la BD objetivo ni inferencias.

QA sintética de navegador en ocho perfiles:320/390/600/1569px, cada uno ES oscuro/EN claro. Imágenes80px, nombres16/18px, Nueva venta y Confirmar56px, Confirmar a ancho completo, cinco medios de pago con controles84px o mayores y0overflow horizontal. Resize y paneles conservan estado con0GET extra. La carga incremental del catálogo avanza24→48 productos con una entrada observada, sin cascada de consultas; el ajuste de overflowAnchor cuenta con13 pruebas focales. [DESIGN10.11](../../nodia-client/DESIGN.md) conserva el patrón verificado.

El transporte sintético ejecuta tres POST explícitos: un400 conserva diálogo, cantidad2, medio y nota; éxito devuelve completed; un503 posterior al commit conserva el journal y concilia con1GET del recibo completed,0replay y0POST draft/complete. Las imágenes son fixtures sintéticas, no una carga de almacenamiento o prueba de pago. Referencia del corte Client R01:1199 entradas/fingerprint `d61f12710f2f04f0b571fe5211fc1054aaf22815ee6c40cde701aa0e5eaf2faf`,24 archivos (12 modificados/12 nuevos). R02 modifica exclusivamente los estilos de medios de pago respecto de ese corte.

La ampliación exige repin técnico de tres fuentes Server en19 entradas de procedencia, sin alterar schemas públicos, bindings,158 capacidades,44 cuerpos aprobados o46 fragmentos. La release técnica controlada conserva un snapshot público de autoría y el runtime ajeno al POS del baseline; esta corrección de procedencia no publica la ficha nueva ni una herramienta checkout. Server adoptado y verificado en VM: manifiesto `73be36b2117d96fc3ffc8e8bc07303b7dbcc68093fb852d80ee37c3d85d7ddef`, knowledge `cde7fab20277d8c6a4e670e6df18e886cd72641135a044776cf8889d054213c5`, API2263533/worker2263534 estables durante30.276s. Migraciones35 y70 tablas;69 tablas de dominio preservadas y sólo los dos CHECKs ampliados. Respaldos previos de BD/configuración cifrados y verificados; respaldo posterior READY conciliado sin replay y quiet final0. Native, keyring y timers conservados, sin ventas o solicitudes a proveedores nuevas.

Client R01 se activó y pasó la inspección autenticada de foco, imágenes80px, New/Confirm56px, pagos84px, colapso/tabs y reportes reales en0 CLP/America/Santiago con ranking vacío, sin editar/guardar o inferir. Esa inspección detectó «Transferencia» partida en dos líneas a1280px. El sucesor **R02 activo y verificado** corrige exclusivamente [PaymentMethodButtons/styles.ts](../../nodia-client/src/modules/business/pages/BusinessDetail/components/SalesWorkspace/PaymentMethodButtons/styles.ts): distribución3+2 desde sm y ancho completo para crédito/medios secundarios en xs. El hallazgo R01 queda corregido, no como aceptación visual pendiente. R02 pasa18 pruebas focales, lint, tipado y build; QA sintética adicional320/600/1280px ES oscuro confirma label en una línea, CTA56px, medios84px y0overflow. Esas18 pruebas R02 son posteriores a la suite completa2261, sin contarlas dentro de ella.

Client activo `/opt/nodia/releases/nodia-client-business-pos-accessibility-20261029-r02`, manifiesto `08dcdfbcba9873d91d51c56a0bccf031bc2b15b4ba71a10f9a918e034f41ece9`, Nginx `0ffab07d5dbd20a7d810854fbfa4183caf19dbc5f64e4528062b85dcf832273e` e index `f35d3dcbaf35f010dcc8c90fe40e92721b36b35d1780044c0d72c5a674117a72`;173 archivos,169assets actuales/32anteriores verificados. R01 y Server/KB/PIDs/Native preservados. La inspección autenticada final en navegador integrado1280px confirma Transferencia162.59×84px, label20.796875px/lineHeight20.8 (una línea), New/Confirm56px y Confirmar de333.203px/ancho completo, cinco medios84px, foco del lector, cabecera colapsable y0overflow.0 ediciones/guardados/inferencias; pestaña temporal cerrada y pestaña de trabajo intacta. La captura y recibo de UI R02 se conservan en los artefactos enlazados por la evidencia.

El cierre acredita implementación, entrega y lectura/UI por esos alcances; los fallos/recuperación comercial anteriores se ensayan en transporte sintético y PostgreSQL aislado, sin crear una venta real en VM. No acredita lector/teléfono físico, cobro o mejora de rendimiento. Negocios30/ficha candidata permanecen draft/partial/unregistered/approval:null y ADR087 propuesto. Sin inferencias/proveedor nuevo, cambios a los44 cuerpos aprobados o aprobación/publicación automática.

## 22. Varias ventas locales y presentación del POS R13 — 2026-10-29

La nueva instrucción autoriza ajustes Client y varios carritos locales dentro del POS. **«Otro» se retira sólo de la selección manual de una venta nueva.** Sustituye esa parte de la presentación R12, sin borrar el valor other del contrato, ventas históricas, consumidores IA o recuperación de una intención que ya lo tuviera. La nueva [ficha candidata](../nodia-ai/knowledge/businesses/features/multi-sale-workspace.md) y [ADR088 propuesto](../architecture/decisions/ADR-088-local-sale-workspaces-and-recovery.md) registran esta ampliación; POS5 y los otros43 cuerpos aprobados permanecen intactos. La autorización funcional no aprueba estos documentos ni publica capacidades.

### Presentación y edición

| Ajuste | Regla y límite |
|---|---|
| Medios de pago | Nueva selección manual ofrece efectivo/débito/crédito/transferencia y cash inicial. Cargar historia o recuperación con other conserva ese valor y su descripción; no lo convierte en cash. Backend/IA mantienen sus cinco valores y gates. |
| Total y texto informativo | Aumentar label e importe del total. Retirar únicamente la leyenda visual de medio informativo; el medio sigue sin acreditar cobro, pasarela o conciliación. No cambia una regla del gateway. |
| Catálogo y datos principales | El catálogo crece con flex hasta ocupar el panel disponible y conserva scroll local/acotado. En catálogo y líneas principales del carrito se ocultan code de factura/proveedor y barcode; esos campos no se eliminan del contrato, editor, snapshots o búsqueda exacta del lector. |
| Precio alternativo | Indicador de oferta con color y precio normal debajo cuando aplica el flag. El importe efectivo se selecciona por is_offer_enabled, sin comparar precios, calcular descuentos o exigir que el alternativo sea menor; puede ser mayor, igual o menor al normal. |
| Cantidad | Botones +/− grandes y campo editable.0 retira directamente la partida sin ConfirmDialog; una cantidad inválida no se envía como positiva por coerción. Escanear de nuevo el mismo barcode incrementa la partida del carrito activo. El contrato Server sigue exigiendo cantidades enteras positivas para partidas enviadas. |
| Ventas locales | Pestañas Venta1, Venta2, Venta3…; una nueva se activa y conserva todas las anteriores. Hay un único motor montado y un catálogo/consulta compartidos, sin montar un árbol POS por carrito. |

### Identidad, numeración y cierre de pestañas

El workspace inicia con Venta1. Nueva venta asigna2, después3 y así sucesivamente dentro de ese workspace, con un identificador de carrito estable independiente del título y de un ID de venta persistida. Cambiar la pestaña activa conserva líneas, cantidades editables, medio, nota, barcode e intención pendiente de las demás. La respuesta asíncrona pertenece al ID que inició la operación: confirmar con éxito cierra sólo esa pestaña, aunque mientras tanto se haya activado otra. Los números restantes no se renumeran. Cuando se cierra la última, se crea una Venta1 nueva y el siguiente número vuelve a2.

La X de un carrito con cero partidas cierra sin preguntar, aunque conserve dirty, barcode o un input de cantidad residual; con una o más partidas requiere confirmación explícita. La cantidad0 retira la partida sin diálogo y deja el carrito vacío elegible para ese cierre directo. Una pestaña con petición activa o resultado pendiente/incierto no se puede descartar para ocultar su identidad o eludir la recuperación. Nueva venta o cambiar pestaña no repite una operación previa ni confirma las demás.

### Snapshot local y recuperación por carrito

Un único motor de workspace, expuesto por useSaleDraft/useSyncExternalStore, mantiene el estado de todas las pestañas. Un snapshot versionado en sessionStorage contiene el ámbito actor+negocio, ID activo, próximo número y carritos con sus IDs y journals pendientes. La conservación se limita a recargar la misma pestaña del navegador; no promete sincronización entre pestañas, dispositivos, navegadores o una nueva sesión. No es una tabla de ventas ni un borrador persistido en Server.

Antes de enviar una mutación comercial se debe escribir atómicamente el snapshot completo que contiene el carrito y la identidad/payload canónico de su intención. **Si la escritura local no se puede completar, no se envía la petición.** El mismo request_key se usa al consultar el recibo o reintentar explícitamente cuando corresponda al contrato vigente; ninguna respuesta incierta genera otra clave automáticamente. La respuesta y el recibo sólo pueden conciliar el carrito exacto que conserva esa identidad. Un éxito de Server seguido de fallo de persistencia local mantiene la recuperación revisable, sin repetir el checkout para obtener un nuevo éxito visual.

Migrar el journal anterior exige validar actor/negocio/intención, incorporarlo al nuevo snapshot, escribirlo con éxito y sólo entonces retirar la entrada antigua. Si falla esa escritura se conserva el journal previo; no se borra primero. Snapshot corrupto, versión no admitida, IDs/intenciones duplicados, ámbito incompatible o storage inaccesible cierran el paso a mutaciones y muestran recuperación local explícita, sin empezar en silencio otro carrito para repetir un efecto. Logout/cambio de identidad limpia el prefijo local existente; respuestas tardías quedan invalidadas por actor/negocio/montaje. El almacenamiento local no contiene credenciales ni convierte una petición incierta en cancelada remotamente.

### Impacto, fuentes y verificación por alcance

Fuentes: [SalesWorkspace](../../nodia-client/src/modules/business/pages/BusinessDetail/components/SalesWorkspace/SalesWorkspace.tsx), [useSaleDraft](../../nodia-client/src/modules/business/infrastructure/useSaleDraft.ts), [SaleWorkspaceEngine](../../nodia-client/src/modules/business/infrastructure/saleWorkspaceEngine.ts), [snapshot local](../../nodia-client/src/config/businessSaleWorkspaceStorage.ts), [journal anterior](../../nodia-client/src/config/businessSaleRecoveryStorage.ts), [logout](../../nodia-client/src/store/authStore.tsx), [consulta compartida](../../nodia-client/src/modules/business/infrastructure/usePosCatalog.ts), [ProductPrice](../../nodia-client/src/modules/business/pages/BusinessDetail/components/SalesWorkspace/ProductPrice/ProductPrice.tsx), [QuantityStepper](../../nodia-client/src/modules/business/pages/BusinessDetail/components/SalesWorkspace/QuantityStepper/QuantityStepper.tsx), [DTO Server](../../nodia-server/src/sale/dto/sale-command.dto.ts) y [tipos de medios](../../nodia-server/src/sale/types/sale.types.ts). También se contrastan [OpenSaleTabs](../../nodia-client/src/modules/business/pages/BusinessDetail/components/SalesWorkspace/OpenSaleTabs/OpenSaleTabs.tsx), [cantidad local/setCartQuantity](../../nodia-client/src/modules/business/infrastructure/salesPolicies.ts) y [medios manuales](../../nodia-client/src/modules/business/pages/BusinessDetail/components/SalesWorkspace/PaymentMethodButtons/PaymentMethodButtons.tsx).

Evaluación del estándar KB: la retirada de la leyenda y los identificadores visibles sólo modifica presentación, conservando significado/datos. Varias ventas locales y su recuperación sí amplían la interacción y requieren ficha candidata y ADR de identidad. No añaden backend, tablas, migraciones, permisos, herramientas IA o fuentes de reportes; el checkout Server R12 sigue siendo el efecto comercial vigente. El registro incorpora sólo el source_path del borrador, sin bindings. No se reconstruye/publica knowledge remoto por esta ampliación.

[Recibo R13 por alcance](../evidence/business-pos-multi-sale-20261029-r01.json): motor, storage, controles y composición implementados. Suite completa Client2305 pruebas/277 archivos correcta en213.08s. Después de los dos últimos ajustes visuales —sentinela de altura1px y position relative del Stepper— pasan80 pruebas focales/10 archivos en8.5s, lint global y build R02 con TypeScript correctos. Se distinguen esos focales posteriores de la suite completa; los resultados R12 no se usan como prueba de R13.

QA sintética de navegador en ocho perfiles320/390/600/1569px, cada uno ES oscuro/EN claro. El catálogo tiene cota [clamp(620px, calc(100dvh − 220px),1040px)](../../nodia-client/src/modules/business/pages/BusinessDetail/components/SalesWorkspace/styles.ts),780px con viewport de1000px de alto, y scroll local observado de392–431px. Se verifican fotos80px, +/−56px, medios84px, total36px/48px con entero enorme exacto,0overflow horizontal y CTA56px con hit-test correcto. El chip de oferta presenta contraste observado5.29:1 en claro/13.01:1 en oscuro; no se deduce un descuento por mostrarlo. La cola vacía detectada en QA se corrigió usando height:"1px" para el sentinela; en320/600px HTML y body coinciden en altura1815/2170px, diferencia0. El patrón final se registra en [DESIGN10.11](../../nodia-client/DESIGN.md).

Los recorridos con transporte sintético verifican dos escaneos en una partida/cantidad2, cantidad0 que retira sin diálogo, entrada parcial vacía distinta de0, aislamiento de dos ventas con medio/barcode, recarga real del navegador sobre fixtures, conservación de números y reinicio a Venta1 al cerrar la última. Checkout cierra sólo el carrito originario;503 deja X bloqueada y recupera por1GET del recibo, sin replay. Los tres POST de estos recorridos pertenecen exclusivamente a mocks; no se crean ventas reales en VM ni se prueban cobros, lector/teléfono físicos o inferencias.

R01 se preparó en staging privado, **no se activó** y se rechazó por la cola vacía detectada a600px. El sucesor **R02 está activo y verificado**: `/opt/nodia/releases/nodia-client-business-pos-multi-sale-20261029-r02`, manifiesto `3145c385641c91e8dc40709f0f582e564669d159901812cebadb03bca3447f37`, index `ad739b3a4d2bc79be2b8f2d3d89d5178d2ac347b883fb35bd19f3c377b4d3d26`, Nginx `29107e88f002d2c078c3d766bd48adc966920303df5095779c7695c515fb0893` y configuración `3ef34d4ae2265b07dc4193d2d4f792b6b88ab45545feb0f44d866c7e7799d31f`. Se verifican173 archivos,169assets actuales/88anteriores, tres SPA200 y rutas protegidas401. Respaldo Nginx0ffab… y release anterior conservados; un reload graceful. Server73be…/KBcde…, API2263533/worker2263534, Native, keyring y timers idénticos;sin SQL directo, cambios de autenticación, inferencias, backup cloud o reinicios de aplicación. La UI autenticada real R02 se verificó en una pestaña propia del navegador integrado sobre el negocio de laboratorio. Lector con autofocus; dos GET reales por barcode del producto de prueba9 dejan una sola partida/cantidad2 y total2400CLP en Venta1/efectivo. Nueva Venta2 inicia vacía/efectivo; agregar localmente una unidad, elegir débito y escribir barcode parcial002 conserva sus datos. Volver a Venta1 restaura cantidad2/efectivo/barcode vacío; las pestañas muestran2400/1200 sin renumerarse. Se comprobaron label Total28px/importe48px, Confirmar56px, cuatro medios sin Other, códigos ocultos e imagen real cargada. No se pulsó Confirmar venta ni se envió una mutación comercial, sin checkout real, inferencia o aceptación física. Pestaña de trabajo del usuario intacta; los carritos locales propios se retiraron sin guardar ventas; cerrar la última dejó Venta1 vacía/efectivo/barcode vacío, y la pestaña temporal se cerró. Dos capturas y el recibo final registran pestañas y total visible.

### Compatibilidad operativa al volver a una UI anterior

La UI R12 no interpreta los snapshots de varios carritos R13. El kit de retorno de esta entrega sólo acredita rollback antes del uso. Después de preparar carritos o enviar una intención no se debe volver ciegamente a la UI anterior: primero inventariar y conservar snapshots/journals, revisar cada pendiente y su recibo, y definir una recuperación compatible sin descartar IDs, inventar rollback remoto o repetir checkout. Conservar el release anterior no demuestra que pueda recuperar esos carritos. Esta restricción no introduce una migración de BD ni elimina el contrato legacy.

Auditoría de inmutabilidad:44 documentos aprobados byteidénticos al snapshot cde7…,0mismatch; POS5 full `95440a9ab70da9ce3acfa4439077011d2c9ea8453cf486b877d4d85829f46211`, body `148a52fe4478f514b20283f0d6df5ac6db39c1f7340169e0afab5aab9f603a40`. Negocios31/ficha candidata siguen draft/unregistered/approval:null y ADR088 propuesto. Implementación, QA y adopción no aprueban documentos o publican herramientas; sin cambios de knowledge remoto, rendimiento productivo o aceptación física acreditados.

## 23. Lista de compra y edición manual R14 — 2026-10-30

La instrucción nueva reúne ajustes de producto, presentación del listado y composición del POS. La izquierda pasa de catálogo navegable a **lista de compra con sólo partidas seleccionadas**; productos adicionales se eligen desde el buscador desplegable o el lector. Se conserva el motor multicarrito, snapshot, request_key, confirmación, idempotencia, recuperación y contrato Server R13/R12. [Ficha candidata rev2](../nodia-ai/knowledge/businesses/features/multi-sale-workspace.md) e [índice Negocios32](../nodia-ai/knowledge/businesses/README.md) registran esta revisión sin tocar POS5 o los otros43 cuerpos aprobados. No se aprueba documentación ni se publica una capacidad por implementarla.

### Producto manual y listado

> Las dos filas de cálculo siguientes describen R14: venta→costos y cálculo automático hacia venta quedan sustituidos por §35 desde la nueva instrucción del 2026-11-06. Se conservan como antecedente, no como contrato para la implementación nueva.

| Ajuste | Contrato y límite |
|---|---|
| Disponibilidad inicial | Sólo un producto nuevo del formulario manual inicia has_stock=true. Editar conserva false/null históricos y exige decisión explícita cuando falta disponibilidad; no convertir null a true por un fallback. CSV, OCR, imports y DTO/BD no reciben un default nuevo. |
| Precio de venta como entrada | Cambiar sale_price conserva profit_percentage y la tasa de IVA vigentes del formulario. Calcula cost_price_tax=round(sale_price/(1+profit_percentage/100)) y luego cost_price=round(cost_price_tax/(1+tax_rate/100)). Usa la tasa del formulario, sin inferirla del proveedor o IA. |
| Cálculo hacia adelante | Editar costes, margen o tasa conserva el cálculo existente de venta. Ambos sentidos usan redondeo CLP; no se promete un roundtrip algebraicamente exacto después de redondear ni se cambian validaciones de límites/vacíos. |
| Miniatura | Tabla y tarjeta móvil muestran miniatura50px que abre el visor existente; imagen ausente/fallida conserva acción accesible. No guardar o subir por abrir el visor. Persistencia image-only/CAS/recovery conserva R11. |
| Nombre y oferta | Nombre sin barcode añadido. Offer_price sólo aparece si is_offer_enabled=true y existe un precio válido, en línea superior con error.main; precio normal debajo. Flag apagado, null o importe inválido ocultan la oferta;0 habilitado es un importe real válido. No comparar precios, exigir rebaja o calcular ahorro: el alternativo puede superar al normal. |

La entidad Server mantiene has_stock nullable para historia y el CreateProductDto exige booleano explícito. La regla de formulario nuevo no convierte esa historia en stock confirmado, cambia el stock numérico o añade inferencia desde code/barcode. El precio seleccionado para checkout sigue congelándose por la política Server vigente, no por el color del listado.

El cálculo es asistencia del formulario, no una identidad fiscal impuesta a la BD. Los campos persistidos siguen siendo enteros independientes; abrir/guardar otro campo no recalcula una historia. El ejemplo CSV anterior con cost_price_tax114 representa un componente de impuesto en ese archivo histórico: se conserva sin reinterpretarlo como un coste con IVA, normalizarlo o atribuirle compatibilidad algebraica con la nueva fórmula. La inversión sólo responde a una edición explícita del precio; resultados no finitos/fuera de rango invalidan Guardar, sin clamp ni derivados antiguos que aparenten ser válidos.

### Composición de punto de venta y cabecera

El panel izquierdo muestra una lista de partidas seleccionadas con imagen, nombre, precio y controles −/cantidad editable/+. No renderiza productos ajenos al carrito con cantidad0, un catálogo completo debajo o un icono + decorativo para cada fila. El buscador desplegable conserva consulta autorizada y paginada; seleccionar agrega y otra lectura exacta de barcode incrementa. Cantidad0 retira la partida, input parcial vacío sigue siendo distinto de0 y no hay confirmación de retirada por cantidad.

El derecho contiene Total, medios y Confirmar venta, en ese orden, sin duplicar líneas del carrito. Ambos paneles coordinan su altura en la disposición de columnas; móvil conserva un único estado y una composición usable sin overflow horizontal. Se mantienen medios manuales R13, importes CLP exactos, bloqueo de operaciones pendientes, confirmación humana e identidad de la intención. Reordenar no envía una venta, restaura un draft Server o acredita un pago.

La lista usa imágenes como metadatos de presentación, sin cambiar los precios/partidas congelados del carrito. Cache acotada30s por actor+sessionVersion+negocio y producto; los productos ya consultados por escáner o búsqueda siembran esos metadatos y evitan otro GET de imagen. Al recargar, sólo los IDs seleccionados sin metadatos frescos se consultan en lotes de100, hasta dos para el límite actual de200 partidas, sin N+1 ni descargar el catálogo completo. Cambiar identidad/negocio invalida el contexto. El popup conserva su lista/scroll durante fetch; input readonly y opciones/indicadores bloqueados evitan selección o cambios de búsqueda mientras responde, sin desmontar el popup para cargar.

La retención de scroll está vinculada a actor/sesión/negocio/modo y búsqueda sin debounce, además del ámbito de consulta. Restaurar el mismo UL al anexar opciones se hace en layout y una RAF local; cerrar, deshabilitar, cambiar ámbito/búsqueda o desmontar cancela esa restauración. El resultado no habilita callbacks de otro contexto. Una búsqueda nueva mantiene el input enfocado y bloquea edición durante el fetch, evitando deshabilitar un input ya enfocado o reemplazar el popup para cargar.

La cabecera de información del negocio comienza colapsada; el control accesible de expansión sigue en el breadcrumb. Tabs/selector y contenido activo quedan disponibles y montados, conservando carrito, foco, consultas y estado local por negocio. Este default sustituye el estado inicial expandido anterior y no guarda permisos o cambia la autoridad de las acciones ocultas.

### Fuentes, impacto y estado inicial

Fuentes: [ProductModal](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductModal/ProductModal.tsx), [pricing puro](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductModal/productPricing.ts), [ProductsTab](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/ProductsTab.tsx), [miniatura](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductImageThumbnail/ProductImageThumbnail.tsx), [precio del listado](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductSalePrice/ProductSalePrice.tsx), [tarjetas móviles](../../nodia-client/src/modules/business/components/BusinessMobileCards/BusinessMobileCards.tsx), [SalesWorkspace](../../nodia-client/src/modules/business/pages/BusinessDetail/components/SalesWorkspace/SalesWorkspace.tsx), [SaleLineList](../../nodia-client/src/modules/business/pages/BusinessDetail/components/SalesWorkspace/SaleLineList/SaleLineList.tsx), [metadatos de imágenes](../../nodia-client/src/modules/business/infrastructure/useSaleLineImages.ts), [buscador desplegable](../../nodia-client/src/modules/business/pages/BusinessDetail/components/SalesWorkspace/PosProductCatalog/PosProductCatalog.tsx), [cabecera](../../nodia-client/src/modules/business/pages/BusinessDetail/BusinessDetail.tsx), [DTO](../../nodia-server/src/product/dto/create-product.dto.ts) y [entidad Product](../../nodia-server/src/product/entities/product.entity.ts).

Evaluación del estándar KB: miniaturas, colores, ubicación de partidas, orden de paneles y colapso inicial son presentación/navegación sobre operaciones existentes. El default manual y la dirección del cálculo de costes sí cambian interacción del editor y se explican en la ficha candidata existente. No requieren otro ADR porque no cambian la decisión de identidad/persistencia de ADR088, arquitectura, backend o almacenamiento. Sin nuevas tablas, migraciones, permisos, herramientas, fuentes de informes o publicación remota de knowledge. No se añaden source_paths al registro; las cuatro fuentes de Estudios ajenas a esta revisión se preservan.

[Recibo R14 por alcance](../evidence/business-pos-purchase-list-20261030-r01.json), consolidado por el operador raíz: suite completa final2354 pruebas/282 archivos correcta en234.37s; tipado, lint global y build final correctos, sin warnings. Después del último ajuste de oferta20px/700/error.main y sus tipos de props pasan14focales y el build/TypeScript final; se distinguen de la suite completa. Los focales previos de formulario, tabla, POS/imágenes/cabecera y popup conservan su alcance. No reutilizar los PASS R13 como aceptación R14.

QA sintética en ocho perfiles320/390/600/1569px ES oscuro/EN claro: paneles iguales780px con viewport1000px,20 partidas sólo a izquierda/0 a derecha, Total primero y cinco botones a derecha (cuatro medios84px y Confirmar56px). Cabecera colapsada, estado preservado,0overflow horizontal y HTML/body sin cola sobrante. Popup24→48 con el mismo UL y scrollTop2187→2187, sin tercera página o warnings al iniciar otra búsqueda. La miniatura50px abre el visor; nombre sin barcode y oferta habilitada mayor/0/apagada/ausente comprobadas. En el listado de productos la oferta usa exactamente error.main,20px/700, antes del normal: contraste observado3.763:1 sobre blanco, cumple el umbral de texto grande3:1; no se afirma4.5:1 para ese color.

Formulario: alta disponible por defecto; venta1516 produce coste con IVA1166/base980 con tasa19/margen30, y editar base1000 conserva sentido directo1190/1547. Venta0 produce costes0. Cancelar hace0 escrituras. Dos carritos conservan estado tras recarga;19 IDs de imagen faltantes se recuperan en1GET batch sintético y los seeds ya leídos no añaden GET. Cantidad0 retira/input parcial vacío conserva validación;400 mantiene el modal y503 posterior al commit mock se concilia por1GETreceipt, cierra sólo Venta2 originaria y deja Venta1, sin replay. Los dos POST son exclusivamente mock; sin venta real, inferencia, lector/teléfono físico o pago acreditados.

### Entrega estática y alcance real

La captura/build iniciales de R14 precedían las correcciones de layout acotado y retención de scroll MUI; se conservan como historia, sin paquete o VM a partir de ese corte. La entrega final usa32 paths (16 modificados/16 nuevos),1231 inputs y fingerprint `fd413ac20ddeed8ce6fdb43490fd4cadfd9a6b0a4ebd39150eb2461d81499286`. QA temporal cerrada, proceso5196 apagado; el agente de QA no operó la VM.

Client **activo y verificado** `/opt/nodia/releases/nodia-client-business-pos-purchase-list-20261030-r01`: manifiesto `b67a244aad6c94e783a5b2835aa318f1129c0c198970dce4a82e754adb9da4e6`, index `13fdfbfb960c02f6f17dd8581cc02387344261a1a9f0a661aed997c6aa36cf3c`, Nginx `9a99aef77531dab8c645314c401629334119b7a394436561e138d49470718c30` y configuración `7d706afdd37d04e7dd3c386ab504ee10d11ceca1dd4dd201ba6142f67c4b27c2`. Se verificaron173 archivos,169assets actuales/47anteriores, tres SPA200 y rutas protegidas401. Respaldo Nginx29107…/release R13R02 conservados, un reload graceful. Server73be…/KBcde…, API2263533/worker2263534, Native/keyring/timers idénticos, sin SQL directo, cambios auth, inferencia o reinicio Server. La inspección autenticada real R14 pasó en una pestaña propia del navegador integrado a1270×720: cabecera colapsada por defecto, foco del lector y lista inicial vacía sin catálogo exterior. Dos GET reales del barcode de Barra Protein dejan una sola partida/cantidad2,total3032CLP; imagen80px cargada y paneles620/620px. Derecha sin inputs o nombre de producto, cinco botones, Total28px/importe48px y0overflow. Cantidad0 seguida de X del carrito vacío cierra sin preguntar y repone Venta1; el carrito local propio se retiró antes de pasar a Productos, sin Confirmar venta.

En la tabla real, miniatura50×50px cargada, nombre solo y alternativo0 inactivo oculto. La miniatura abre el visor vigente con Guardar deshabilitado; se cerró sin cambios. Formulario nuevo con Disponible/margen30/IVA19: escribir1516 conserva venta y deriva1166/980; Cancelar sin Guardar deja la tabla UI en8productos. No se enviaron mutaciones comerciales de producto, imagen o venta ni inferencias. La oferta roja activa positiva sólo se probó con fixtures; no se activó una oferta real para acreditarla. Pestaña12 propia cerrada y pestaña original del usuario intacta; recibo y capturas live-pos-final.png/live-product-pricing.png conservados en los artefactos de la evidencia. No acredita hardware, pago o checkout comercial real. Los límites de recuperación/rollback postuso de R13 siguen vigentes. Sin aprobación documental/publicación nuevas o rendimiento productivo acreditado.


QA final consolidada: reciboSHA `c73daba9798ed8ce543efcc845995629599101048774e4761f74da79d9521c02`, manifiestoSHA `5a7e4ea4c74a7df0f4d27bb4d7a398a635e2022873e98fa48a43bc7783714408` de17archivos; Edge/servidor5196 propios cerrados. La verificación de entrega y UI no aprueba el plan, índice o ficha ni publica herramientas;44aprobadas intactas.


## 24. Filtros, tablas y entrada de productos — R15, 2026-10-30

### Solicitud y alcance confirmado

Los siete comentarios del usuario ajustan la presentación vigente, sin cambiar el contrato de venta ni de reportes:

1. Retirar el margen inferior de la fila de breadcrumb/colapso de Negocios.
2. Radio de 8 px para el contenedor de la tabla estándar: referencia de Productos y wrappers equivalentes de Negocios, administración, Finanzas y Reservas. Mantener los radios propios de tarjetas, modales y otros paneles.
3. Barcode como primer campo de ancho completo al crear o editar producto, con foco al abrir el modal. Continúa siendo texto opcional separado de code; Enter del lector no guarda y no hay escucha global ni foco robado por refetch.
4. Venta sin partidas con indicación centrada en el espacio restante, tipografía legible y ayuda para escanear o buscar el primer producto. No cambia cantidades, totales o carritos recuperables.
5. Ventas usa Filter para estado comercial/período, chips aplicados, InputSearch arriba a la izquierda y tabla estándar con el paginado real del servidor. Sin título repetido ni acción para crear venta en ese tab. El detalle/historia y las acciones autorizadas se conservan.
6. Reportes usa Filter para fechas/orden, métricas en tarjetas independientes y sin título repetido. «Promedio por venta» conserva el ratio del servidor, el símbolo de aproximación y el redondeo al peso; desconocido no se convierte en cero.
7. Productos más vendidos conserva el top10 y orden del servidor con tabla estándar. Se explicita «Hasta 10 productos»; no se añade paginado, total global o búsqueda que ese endpoint no ofrece.

### Contratos preservados y evaluación de impacto

ReadSalesUseCase y QuerySalesDto son la fuente de los filtros. En la lista, omitir status excluye discarded; no equivale a un selector Todos. Buscar consulta ID de venta o snapshots de nombre/code/barcode, con página/límite del servidor. El período se aplica a completed_at con inicio inclusive y fin exclusivo, calculados desde fechas civiles de America/Santiago; las etiquetas de calendario incluyen el último día. Drafts sin completed_at no se inventan dentro de un período de confirmación. Summary/ranking incluyen completed, excluyen anuladas y no representan caja/cobro. El ranking ofrece limit+metric, sin metadatos de paginación. No cambiar endpoint, SQL o reglas para adaptar el layout.

Aplicar/cancelar/limpiar distinguen borrador de filtros y criterios enviados. Reabrir y redimensionar conservan lo aplicado; búsqueda/filtros reinician página. Refetch conserva información, los controles dependientes se bloquean y error/vacío siguen distintos. No se amplían permisos, proveedores, herramientas IA, fuentes de reportes, migraciones o publicación de conocimiento. Las fichas aprobadas conservan sus bytes; la evaluación visual se registra en las fichas candidatas existentes.

### Estado de implementación y verificación

[Recibo R15](../evidence/business-sales-reports-ui-20261030-r01.json): suite completa2386 pruebas/288 archivos correcta en210.80s. Tras corregir los props tipados MUI y el nombre de actor de la fixture,12focales finales de Reportes pasan en6.30s;3focales finales del vacío en3.80s. Tipado/lint global y build correctos; build12.25s conserva el warning previo de chunk api superior a500kB. No se afirma build sin warnings o una mejora de rendimiento.

QA sintética en ocho perfiles320/390/600/1569px ESoscuro/ENclaro,24vistas:0overflow horizontal, radio8px, vacío centrado con desvío≤0.008 y título20px/ayuda16px; cuatro MUIcards independientes y top10 sin paginación. Ventas navega25+19 filas con paginado del servidor. Aplicar/cancelar/limpiar, búsqueda/rango/error y barcode mantienen los flujos y bloqueos. La tabla histórica de Productos conserva13columnas y oferta estrecha; no se observó una quiebra nueva ni se acredita legibilidad global de esas13columnas por verificar radio/scroll.

Client activo/verificado con manifiesto `709147650581f565b69d23474875b6fee770cef7a53ead8d05d957965f24ddf3`, index `35ac6ba59e71b393c3cc37f46ef90f9ad97336f8fd1be3c8f1d9847552d1d691` y Nginx `2b20b450aba4ab7b964110d55ab967db81be3e31294b46e3aaa512bc22116752`. Entrega de42paths (22modificados/20nuevos),1251inputs/fingerprint `74316213136994af608d52c8b6ed78b11ad05e9e984e792dcc3bbc2255b3a171`.173estáticos/169assets actuales/47previos verificados; runtimeServer/KB/PIDs/Native/keyring/timers conservado, sin SQL directo, reinicio Server, migraciones o inferencias.

Inspección autenticada real IAB1280×720 ESoscuro: Ventas muestra2filas/6064CLP; Reportes muestra2ventas,4unidades, Promedio por venta≈3032CLP y ranking de1producto. Cuatro MUIcards de221.5px, tabla8px y0overflow; breadcrumb sin marginBottom. Vacío POS centrado (desvíoY0/X0.0078) en región285.44px, título20px/ayuda16px. Tabla de Productos con8filas/radio8px. Formulario nuevo con barcode primero de582px y tres campos en su fila; autofocus y entrada0000123456789+Enter conservan diálogo sin errores o Save. Cancelar deja8productos. Filtros reales se abrieron y cancelaron sin Aplicar. Sin Save/Confirmar/imagen/inferencia, pestaña propia4 cerrada y las tres pestañas del usuario intactas. Los positivos de aplicar/paginar/error se acreditan en QA sintética, no como escrituras o modificaciones de filtros reales.

Fuentes: [SalesRecords](../../nodia-client/src/modules/business/pages/BusinessDetail/components/SalesWorkspace/SalesRecords.tsx), SalesReports en el corte histórico `aed2cd220`, [Filter](../../nodia-client/src/components/Filter/Filter.tsx), [token de tabla](../../nodia-client/src/theme/tablePanel.ts), [formulario](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductModal/ProductModal.tsx) y [SaleLineList](../../nodia-client/src/modules/business/pages/BusinessDetail/components/SalesWorkspace/SaleLineList/SaleLineList.tsx). Se registran presentación/operaciones existentes en Negocios33/ficha candidata3; ambos draft/unregistered/approval:null. Las44aprobadas conservan sus bytes. Sin herramientas, fuentes IA, permisos, datos comerciales o aprobación/publicación nuevos; sin lector/teléfono físicos, pago o rendimiento productivo acreditados.


## 25. Adaptación móvil de Negocios — R16, 2026-10-30

Solicitud: adaptar el flujo de Negocios a móvil al terminar los ajustes de QA. Alcance: listado/detalle/resumen, proveedores/contactos, productos/formulario/imagen/importaciones existentes, facturas/visor, colaboradores, POS, ventas y reportes. Conserva modelos, permisos, consultas paginadas, CLP/Santiago, confirmación y recuperación. No se crea un motor ni un formulario diferente por ancho.

En teléfonos, listas y ranking usan tarjetas y el selector Sección conserva la sección activa al redimensionar. Desde600px continúan las tablas con scroll local. El nombre de negocio puede envolver sin superponerse al breadcrumb. Filtros/chips, paginado xs y acciones de formularios disponen de blancos táctiles ampliados; BaseModal/ConfirmDialog usan márgenes16px y altura dinámica. Imágenes con nombre largo trasladan ese nombre al contenido desplazable; importes no parten sus dígitos y la etiqueta de oferta envuelve.

POS mantiene Productos↔Pago con un único workspace. En xs y paisaje corto se retiran alturas heredadas de escritorio; la lista seleccionada desplaza localmente y el popup respeta la altura disponible. Volver a Productos solicita foco y centra el lector en modo compacto. Desktop conserva los paneles620/780 según viewport; medios84px y Confirmar56px. Carritos, cantidades, barcode, efectivo por defecto y recuperación no cambian.

[Recibo consolidado](../evidence/business-mobile-20261030-r01.json):2389pruebas/288archivos en186.12s, tipos/lint/build correctos (Vite11.99s; warning conocido api629.68kB y timing, sin mejora de rendimiento afirmada). QA Edge156 táctil emulada:40vistas Negocios en diez anchos320–1280,24vistas Sales/Reports y10perfiles POS ESoscuro/ENclaro; sin overflow de documento o GET por resize en los escenarios acreditados. Campos/archivo/carritos/medio/página/filtros conservados; errores/reintento y cancelación sin mutaciones comerciales.

Client activoa22f0170dccb90239aa438f98daedda38076978ed050a3b8bd0a9f1cbb198985:41paths/1253inputs/FPRb1681a64…1537,173estáticos/169assets actuales/51previos. Configuración respaldada antes del único reload Nginx; release previo y Server/KB/API/worker/Native/keyring/timers preservados. Sin SQL directo, migraciones, reinicios Server o inferencias. UI real IAB390×844:8productos/2ventas, ranking1,6064CLP/4unidades/promedio≈3032, tarjetas y0overflow; filtro y producto Cancelados sin Apply/Save/Confirmar, barcode enfocado/X44/acciones44, pagos84 y Confirm56. Viewport restaurado/pestaña propia5 cerrada; trabajo del usuario intacto.

Límites: emulación/viewport no acredita teléfono, teclado, notch ni lector físico. Calendarios históricos conservan días30.28×36 a320 y36×36 en paisaje600, navegación40/Cerrar36.5; paginado≥600 conserva40. No se afirma todos los controles44px ni conformidad WCAG global. Visor de factura en fixture cubre error existente, no nueva aceptación PDF remoto o guardado de imágenes. Negocios34/ficha workspace4 siguen draft/unregistered/approval:null;44aprobadas intactas, sin herramientas ni publicación nuevas.


## 26. NodiaAI: ventas y reportes de solo lectura — R17, 2026-10-30

### Decisión vigente

El usuario indica: «solo podra hacer peticiones a la BD para buscar informacion sobre ventas o reporteria» y «solo puede obtener y mostrar informacion». Esto sustituye la autorización conversacional anterior para CRUD de ventas. Se aplica a los datos comerciales de ventas y a ambos modos, Agentic/API key; no retira operaciones ajenas a ventas de otros módulos. El POS y la gestión manual mantienen sus reglas.

NodiaAI puede listar ventas, consultar su detalle y mostrar información, agregados, comparaciones o productos más vendidos mediante los contratos del servidor. No puede crear, editar, confirmar, anular o descartar ventas, preparar propuestas para hacerlo, ni usar workflows o propuestas antiguas para recuperar esa autoridad. La confirmación humana no habilita una operación retirada. Una consulta tampoco modifica catálogo, disponibilidad, precios o imágenes como efecto secundario.

Conservar nodia_sales_get/list y nodia_reports_describe/run con business_sales/business_sale_items. Negocio/actor/sesión/módulos, CLP, America/Santiago, snapshots, filtros, paginación y agregación autorizados siguen vigentes. No se expone SQL ni conexión a BD al modelo. Persistir chat, presupuestos, grants, witnesses o artefactos técnicos no equivale a modificar una venta; no prometer que todo HTTP o toda la BD sea read-only.

### Retirada coherente

Retirar nodia_sales_prepare_create/update/complete/cancel/discard del descubrimiento, catálogo, binding, contratos activos y puertos de propuesta/ejecución. Denegar también las llamadas antiguas y la composición directa de esos puertos. Conservar esquemas, identidad y lectura histórica autorizada, así como la conciliación de recibos existentes; no repetir escrituras inciertas. Una operación encolada retirada no debe llegar a MutateSale.

La ficha POS5 aprobada conserva bytes/hash como antecedente. El binding pos-sales-v1 se reduce a la sección ya aprobada «Filtros e informes», con sólo dos requires de lectura; las otras secciones mezclan escrituras y se dejan fuera del contexto actual. Report-sources mantiene el documento aprobado en el manifiesto. Este recorte de autoridad y contexto aprobado no publica contenido nuevo ni exige aprobar otra ficha para hacer efectiva la restricción.

La [ficha nueva de solo lectura](../nodia-ai/knowledge/businesses/features/sales-and-reporting-read-only.md) permanece draft/unregistered/approval:null. No se modifica o inventa aprobación de la ficha antigua, ni se publica la nueva por el mero cambio de código. El [recibo R17](../evidence/nodia-ai-sales-readonly-20261030-r01.json) distingue auditoría, pruebas, compilación técnica y adopción. No se cambian tablas ni el CRUD manual.

### Verificación y adopción

Verificación local completada: Server5685 pruebas/314archivos y1omitida previa (137.17s);136focales,47catálogo/retirada,58conocimiento y3contratos comunes. Build/tipos/lint correctos; permanece un warning previo de no-unsafe-finally ajeno. Se verifica la ausencia de preparadores, denegación de los cinco puertos antiguos, lectura histórica reautorizada y recuperación sin MutateSale.

Candidato Linux compilado sobre R12 con sólo cinco fuentes productivas y99archivos de KB;104entradas/4302archivos finales. Seis garantías de DI/código compilado y SQL desechable13+3 comprobadas: dos lecturas, dos fuentes de reportes, snapshots/importes exactos, revocación de autoridad y un checkout manual exclusivamente sintético. Ambos contenedores desechables eliminados. No se usó la BD de uso, proveedor o configuración privada en esas pruebas.

Server activo/verificado `/opt/nodia/releases/nodia-server-business-sales-readonly-20261030-r01`, manifiesto `c38b16bdc888c5b6d6ae4e16e310336c965e199b0ce975d9c4fa499b2017c231`, KB `ea03686c1176f6cc781500552f55aebcfbb8fd9c19670bee620fe1e71869fe5b`/catálogo nodia-ai-business-pos/2:153capacidades,44documentos aprobados sin cambios y46fragmentos;45fragmentos ajenos idénticos. La proyección controlada mantiene70fuentes/26exclusiones de R12 y no adopta íntegramente la autoría local76/32. Cuatro repins locales ajenos se restauran explícitamente al baseline en la compilación controlada.

Respaldos cifrados de BD previo/posterior verificados y configuración/releases6,830,893bytes con copia local y hash comprobado. Arranque API/worker estable31.09s;70tablas (filas/esquemas) y ledger35 idénticos antes/después, cero migraciones, cero ventas nuevas y cero inferencias. Client R16/Nginx/Native/keyring/timers preservados. Tras el primer stop, una falla deja API/worker detenidos para conciliación; no se restaura automáticamente R12, que conserva escritores retirados.

Dos incidencias previas al corte quedaron registradas sin replay de mutaciones: reserva de disco insuficiente antes del intent de stage, resuelta retirando sólo211,152,461bytes de caché npm regenerable sin referencias activas; y verificador R01 que esperaba hashes escalares para el manifiesto Client, rechazado antes del respaldo/stop y corregido en R02 con15pruebas. Los operadores originales y recibos se conservan. No se realizó restauración del respaldo ni prueba de proveedor real; ambas conservan su alcance propio.


## 27. Botones de venta guardada — ajuste visual, 2026-10-30

Solicitud: presentar «Anular venta» y el botón vecino «Consultar venta guardada» como botones contained. Sólo dos props de presentación en SalesWorkspace; anulación roja, consulta con color principal. Conserva condiciones de visibilidad, bloqueos, confirmación, consultas y anulación manual, junto con el ancho completo móvil existente. Sin contratos, Server, migraciones ni cambios de autoridad de NodiaAI.

La [ficha workspace6](../nodia-ai/knowledge/businesses/features/multi-sale-workspace.md) registra impacto visual sin cambios funcionales; continúa draft/unregistered/approval:null y las44 aprobadas permanecen intactas. [Evidencia de verificación y entrega](../evidence/business-pos-sale-actions-20261030-r01.json):2389pruebas/288archivos en202.03s, tipos/lint/build0 (Vite12.66s; warning previo api629.68kB). QA aislada Edge156 en320/390/600/1569px ESoscuro/ENclaro: botones contained, colores distintos, xs44px/ancho completo/alcanzables sobre la barra inferior, cero overflow; motivo de anulación requerido y bloqueo durante consulta conservados, cero mutaciones. Client activo/verificado ae1164f7…d117 con173estáticos/169assets actuales/32previos, respaldo y un reload Nginx; ServerR17/KB/PIDs/Native/keyring/timers idénticos, sin SQL o inferencia. No se anularon ventas reales ni se acredita teléfono físico.


## 28. Unidades, cantidades fraccionarias y presentación del listado — 2026-10-30

Solicitud: código de factura/proveedor opcional, unidad por producto, cantidades hasta tres decimales para cualquier unidad, cero conservado y basurero sin confirmación, precio por unidad/subtotal y control porcentual de tamaño visible. El usuario confirma **Unidades, Kilos, Gramos y Atado**, y que el porcentaje **sólo cambia texto**, nunca importes. Defaultunit y100%; visor80–200 enpasos10 durante la vista.

Código vacío→null sin alterar PK ni la unicidad de barcode/códigos informados. Cada partida conserva unidad snapshot. CLP se calcula con milésimas enteras y subtotal redondeado half-up al peso por fila; total suma filas. Cero queda editable; por aclaración posterior del usuario, al confirmar se retiran esas filas y sólo se envían partidas positivas. Una venta sin partidas positivas no se guarda. No conversiónkg↔g, miligramos, inventario numérico o barcode con peso embebido.

Reportes separan cantidades por unidad; ranking separa producto/unidad histórica y no presenta un total de cantidades físicas mezcladas. Cambiarunidad exige revisión vigente. Precios de unidades distintas no generan %comparativos. Workspace2 migra la versión1 conservando ámbito, carritos y claves pendientes; primero se guarda la nueva representación. NodiaAI mantiene sólo lecturas de ventas/reportes.

[ADR090 propuesto](../architecture/decisions/ADR-090-product-units-and-fractional-sale-quantities.md), [ficha candidata](../nodia-ai/knowledge/businesses/features/product-units-and-fractional-sales.md) y [recibo](../evidence/business-product-units-20261030-r01.json). R19 implementado y desplegado: código comercial opcional, Unidades/Kilos/Gramos/Atado, cantidades hasta tres decimales, snapshots por unidad y CLP half-up por línea. Cero permanece editable y se excluye al confirmar; sin partidas positivas no se guarda. Basurero sin confirmación y escala80–200 sólo de texto. Server5766/317+1omitida y Client2425/290, tipos/lint/build correctos; SQL desechable11 garantías y QA Edge320/390/600/1569. Respaldo DB cifrado previo/posterior y configuración cifrada con copia local; dos migraciones35→37 y70tablas/69dominios conservados. Server55a06e…5f08/KB070212…dc75 y Client5804f5…8591 activos,169assets actuales/47previos y un reloadNginx; runtime protegido conservado. NodiaAI mantiene dos lecturas/cero escritores;44fichas aprobadas intactas. Sin aprobación/publicación de estas fichas candidatas, inferencia, hardware ni ensayo de restauración nuevos. El KB activo conserva la captura controlada previa de las fuentes; la aclaración posterior sobre ceros y el cierre documental se registran aquí y en las fichas draft. El build de autoría local se verifica por separado y no sustituye el release de la VM.

## 29. Presentación de precios y ticket térmico80mm — R20, 2026-10-30

El usuario confirma papel **80 mm**. Solicita x en lugar de por, retirar el aviso visible de unidades no comparables, Colaboradores al final de la navegación, cantidades inválidas sólo en rojo y un input visualmente más estrecho. La escala incluye ahora imágenes además del texto: esta solicitud posterior sustituye el límite visual de R19, sin cambiar importes o comandos. Revisar precios y −/+ disponen de hover/foco.

Se conserva la guarda de comparabilidad entre unidades y toda la validación de cantidad/rango/tres decimales. Un ancho de cinco caracteres no es un maxlength. Imágenes80px a100% y160px a200%, con distribución móvil sin superponer nombre, precio o controles. Tabs y selector xs usan el mismo orden por clave; Colaboradores va después de Reportes.

La confirmación muestra un ticket claro con Cancelar, Confirmar y Confirmar e imprimir. Confirmar conserva el checkout atómico actual; la tercera acción solicita impresión sólo cuando Server devuelve una Sale confirmada. No se imprime un carrito provisional como venta registrada. El documento80mm presenta negocio, ID/fecha real Santiago, snapshots de nombre/cantidad/unidad/precio, subtotales, total CLP y medio informativo. Sin documento fiscal, cobro acreditado o impresión silenciosa nuevos.

Un fallo o cancelación de impresión no revierte la venta ni repite POST. La acción manual Imprimir ticket reconsulta por GET la venta guardada, valida ID/negocio/estado y usa snapshots; si fue anulada no imprime. Cambiar actor/negocio aborta el documento local, sin afirmar revocación de una cola nativa ya aceptada. No cambian Server, tablas, migraciones, autoridad de NodiaAI, herramientas o fuentes de reportes.

[Evidencia R20](../evidence/business-pos-ticket-20261030-r01.json) y [ficha candidata](../nodia-ai/knowledge/businesses/features/manual-sale-ticket-printing.md): Client2450pruebas/293archivos en247.62s y tipado/lint correctos. QA sintética del flujo verifica un único POST con la partida positiva1.123, impresión posterior al recibo confirmado y reimpresión tras fallo sin otro POST. Se conserva edición ante fallo de checkout; Scope/abort y GET tardío no imprimen otra sesión. Diálogo320/390/600/1569 sin overflow, X y tres acciones44px; xs ancho completo. PDF sintético generado con el HTML real: una página80.09×89.24mm, importes/unidad y texto revisados visualmente. No se abrió un diálogo nativo ni se imprimió papel en QA.

Entrega estática Client activa/verificada: /opt/nodia/releases/nodia-client-business-pos-ticket-20261030-r01, manifest6e141c5abccd0a8ab927e9059e620e04879fc068aec59695a19efcb38c92ff8f, index6fd5af6092d0af6f8a3f5767fdd5d9fab1c09488a561176e674adf47b63fb2f3 y Nginx02166ae67a6a1a4ee3a3f2dc64feeadd2ed01b5f688f10446dba73ed12d0bacb.31paths exactos/1267inputs/FPR62352979…23c8,173estáticos/169assets actuales/47previos; respaldo/CAS y un reload Nginx. Runtime Server/KB070/PIDs/Native/keyring/timers idéntico; cero SQL, migraciones o reinicios Server. Build34.62s correcto con warnings de chunkapi>500kB y tiempos de plugins; no se afirma mejora de rendimiento. Registro de la ficha nueva sólo en autoría local como draft excluido; no se publica en el Server activo. Negocios37, workspace8, unidades2 y ticket1 permanecen draft/unregistered/approval:null. Las44 fichas aprobadas mantienen sus bytes. Verificación de uso y aceptación física80mm se distinguen de estos resultados sintéticos.

Inspección real autenticada en pestaña propia IAB1280×720: POS inicial vacío y lector enfocado, Colaboradores al final; Productos10 muestra $10.000 x kilo y oferta/normal x unidad. Ventas3 confirmadas; Reportes12796CLP,9Unidades y Promedio por venta≈4265CLP, ranking3productos. Documento1270px sobre viewport1280, sin overflow horizontal. Sólo navegación/lecturas: sin cambiar carritos, guardar producto/venta, anular, imprimir o invocar IA. Pestaña propia7 cerrada y pestaña original6 conservada. QA Edge propia cerrada y Vite5196/PID154500 verificado y detenido; túnel5174 preservado.


## 30. Acciones guardadas, filas de ventas y Chrome de caja — R21, 2026-10-30

Solicitud: retirar Consultar venta guardada del panel POS, igualar Anular venta con Imprimir ticket y presentar ventas abiertas con flex-wrap en nuevas filas. El detalle/historia permanece en Ventas; no se cambia la autorización manual, confirmación de anulación, checkout, idempotencia o motor de carritos. Retirar el modal/handler local que queda sin caller evita lógica inaccesible; no equivale a retirar el endpoint o detalle general.

Sobre impresión directa, el usuario confirma Chrome u Opera como navegador de uso. Chrome156.0.8078.79 está instalado y POS-80 es predeterminada de Windows, driverPOS-80 11.3.0.1, una copia y orientación vertical. WorkOffline:false no demuestra salud física. PaperSize:UNKNOWN y ancho/alto nulos impiden acreditar80mm desde esas APIs; comprobarlo en el controlador antes de la aceptación física.

Se crea el acceso Nodia Caja (Chrome) con --kiosk-printing, --app al POS del laboratorio y perfil propio bajo LocalAppData/Nodia/ChromeCaja. Se verifica el target y argumentos por lectura COM. No se abre el navegador ni se envía papel al preparar el acceso. No se copian sesiones, cookies o claves; el usuario inicia sesión una vez. No se cambia la impresora, ajustes globales del navegador o registro. El perfil privado no entra en repositorio/evidencia. El acceso depende del túnel/URL5174 del entorno de uso y debe recrearse para otra estación/destino.

La [fuente oficial de Chromium](https://github.com/chromium/chromium/blob/main/chrome/common/chrome_switches.h) describe el flag como confirmación automática del botón de impresión. Puede aparecer una vista previa breve; esto no certifica la salida física. El flujo web sigue guardando antes de imprimir y revalida la venta al reimprimir, sin POST extra, impresiones remotas o SQL nuevos. Opera queda pendiente: no deducir soporte del motor. QZ Tray sería una integración local diferente con firma/confianza; no se instala o implementa en este alcance.

[Evidencia R21](../evidence/business-pos-followup-20261030-r21.json), [workspace9](../nodia-ai/knowledge/businesses/features/multi-sale-workspace.md) y [ticket2](../nodia-ai/knowledge/businesses/features/manual-sale-ticket-printing.md). CI/QA y entrega Client verificadas por alcance; fuente Server/KB070 y autoridad IA de sólo lectura conservadas. Las44 fichas aprobadas no cambian; nuevas revisiones draft/unregistered/approval:null. Sin migraciones o contratos Server, permisos/herramientas IA o publicación nuevos. La preparación del acceso no acredita un trabajo de impresión real.

Lectura adicional de PrintTicket: MediaSizeWidth71988µm y MediaSizeHeight3275974µm (71.988×3275.974mm), opción ZIJIPAPER420. Es la configuración que declara el driver; no se infiere papel físico80mm, corte, avance o salud. No se modifica. [Unidad del Print Schema](https://learn.microsoft.com/en-us/windows/win32/printdocs/pagemediasize).

### Verificación y entrega R21

Suite globalR01:2450pruebas/293archivos en300.28s, antes del último selectorCSS. La regla padre minHeight44 reducía Confirmar a46.78px; se acotó a button:not(.MuiButton-sizeLarge) y la fuente finalR02 conserva Confirmar56. Tras esa corrección pasan13focales en12.83s, tipado/lint global y build aislado34.65s; warning previo api633.85kB>500kB y timing, sin mejora de rendimiento afirmada. No se añade una suite de estilos o una prueba espejo.

QA sintética Edge156:14ventas con importes distintos,4anchos320/390/600/1569,14/7/7/3filas y0overflow de documento/tablist. Mismos14nodos al resize, Home/End/flechas y cruce de fila conservan foco/aria-selected/panel/qty2. Anular/Imprimir contained44px y mismos anchos; Confirmar56 en los4perfiles. Consulta redundante0, sin checkout/anulación/impresión; sólo GET sintéticos. R01 de controles observó antes de que montara el bloqueador de salida; R02 confirma navegación y pasa. Los intentos y scopes R01/R02 quedan conservados. No se atribuye ese fallo a validación UUID: el contrato actual admite string no vacío.

Client activo /opt/nodia/releases/nodia-client-business-pos-followup-20261030-r21, manifestbe7f937e027beb13fa590d41cc0f323c8f86e6696c31102d686a5b37be2aa61b, index66b3aa6eccde451990203afd355fc67286f088b731cb2449904063a6b01678a1 y Nginxf9dda4e46303d48b8eacadde3777d189ec4a50bcb2ae372b7d8818d7836e7bcd. Delta exacto2fuentes/0tests/0altas/bajas,1267inputs/FPR8dfe0d1c…5942.173estáticos/169assets actuales/32previos verificados, baseline/fallback R20 conservado. Sin SQL, auth, inferencia o reinicio Server/Native/keyring/timers.

El primer intento de activar pasó reload pero falló el control HTTP, y restauró configuración/R20 con verificación. Su operador no conservó la causa exacta; los logs observados sólo muestran4GETshell200 y ningún error de archivo/rate/permiso. No se repite esa intención. Una recuperación R02 con namespace, backup y journal nuevos usa el mismo candidato ya staged, valida bytes/estado original y exige3rondas completas estables de las3SPA antes de los checks originales exhaustivos. En R02 se observa ronda1 aún con hashR20 en las3rutas y rondas2–4 con hashR21 correcto. Esto acredita la transición observada en R02, no reconstruye la causa exacta perdida de R01.3solicitudes reload acumuladas: activarR01, rollbackR01 y activarR02. El journalR01SHA3297c68d…3036 y todos los inputs quedan intactos; runtime27b9f30c…63ed idéntico.

Inspección autenticada real IAB1280×720 en pestaña propia9: tablist flex-wrap/overflowXvisible, Confirmar56, documento1270px y venta inicial vacía. No se crean ventas locales adicionales para forzar14 ni se guardan/anulan productos o ventas. La igualdad de acciones de venta guardada se acredita en fixture; no se sobredeclara medida de una venta real. Pestaña propia9 cerrada y originales preservadas; CLI propia cerrada y Vite5196/PID161248 detenido tras comprobar identidad. Túnel5174 conserva el indexR21 exacto.


## 31. Vale y ticket con detalle opcional — R22, 2026-10-30

Solicitud: dos acciones manuales sobre una venta confirmada. Anular venta e Imprimir vale van en la primera fila, Imprimir ticket en la siguiente con ancho completo. El vale muestra los mismos encabezado/negocio/ID/fecha/total CLP/medio/pie; únicamente omite la lista de productos. El ticket detallado la conserva. En móvil las acciones mantienen ancho completo y blancos44px; Confirmar venta sigue56px. La última venta retenida ofrece ambos formatos y no duplica acciones si es la venta del panel.

La confirmación incorpora Mostrar detalle, apagado por defecto en cada apertura. Su elección controla vista previa e impresión de Confirmar e imprimir. Un fallo al guardar mantiene diálogo/datos/elección; cancelar y abrir de nuevo vuelve al default sin detalle. Confirmar sin imprimir no envía papel. La impresión espera la Sale confirmada y captura un boolean por llamada antes de esperar GET o checkout; no toma la elección de otra vista después de una respuesta tardía.

La presentación se resuelve en el modelo compartido: todos los campos del vale y ticket son idénticos excepto lines. Se valida el carrito o Sale completos incluso cuando lines se omite, manteniendo totales exactos y snapshots históricos; no se esconde texto mediante CSS. Builders con showDetails omitido conservan detalle por compatibilidad y la UI pasa la elección explícita. No se persiste preferencia o dato comercial adicional. Reimprimir conserva GET fresco de ID/negocio/estado; no otro POST.

Se reutiliza el transporte80mm y el acceso Chrome de caja R21. No se alteran driver, registro, perfil, printer defaults, código Server, tablas, migraciones, permisos o autoridad IA. NodiaAI sólo obtiene y muestra ventas/reportes, sin herramientas de imprimir o escribir ventas nuevas. Aceptación física80mm y Opera siguen pendientes.

[Ficha ticket/vale3](../nodia-ai/knowledge/businesses/features/manual-sale-ticket-printing.md), [workspace10](../nodia-ai/knowledge/businesses/features/multi-sale-workspace.md) y [evidencia por alcance](../evidence/business-pos-receipt-detail-20261030-r22.json). Implementación y adopción Client verificadas por alcance el2026-10-31. Negocios39 y las dos fichas siguen draft/unregistered/approval:null;44fichas aprobadas conservan sus bytes. La configuración y los recibos R20/R21 permanecen históricos, sin reescritura para aparentar aceptación de R22.


### Verificación y entrega R22

La suite global pasa2458pruebas/293archivos en277.01s antes del ajuste CSS final. QA320px encontró un recorte real: el min-content de la cuadrícula forzaba302.36px de papel en256px disponibles, aunque documentOverflow era0. Se acota la única columna con minmax(0,1fr) y minWidth0; no se altera el transporte80mm. Después pasan37focales/4archivos en15.54s, tipos y lint globales, build aislado33.56s y QA final. Se conserva warning previo api633.97kB>500kB y timing; no se afirma mejora de rendimiento.

QA sintética Edge156 ESoscuro/ENclaro verifica320/390/600/1569, mismo nodo de papel, switch48px y acciones44px/Confirmar56. En ON/OFF320/390 todos los descendientes visibles y rangos de texto quedan dentro del contenido; el input transparente interno de MUI se recorta deliberadamente dentro de su root58px. DefaultOFF, teclado, cancelar/reabrirOFF y elecciónON conservada ante400 previo a persistencia pasan. Dos respuestas checkout simuladas por idioma verifican ambas elecciones de Confirmar e imprimir;12documentos HTML reales capturados en total, sin diálogo nativo ni papel. Reimpresiones desde último recibo y panel producen2GET/ceroPOST por ubicación/idioma; todos los campos guardados salvo lines son idénticos. No se guarda o anula una venta real. Se conservan33capturas,4HTML representativos y los recibos de QA originales, incluido el recorte anterior.

Client activo /opt/nodia/releases/nodia-client-business-pos-receipt-detail-20261030-r22, manifestc13c8a5396700b3078e863bf1a159acd28e8f2f5d2f363f72cc8d4d7d328a22d, index927d21d0c82671fd3ab53bff3d4bc7be3afa0adc53c48b30498499b43436c782 y Nginxaa1c803c2432271450436d21778db905f969e67bab96a50be2bc8e4189549a64. Delta9paths —6producción/3tests—,1267inputs/FPR6391a06c…8fb3,173estáticos/169assets actuales/46previos verificados. Respaldo Nginx previo y fallback R21 intactos; un reload exit0, sin rollback o replay. La primera ronda aún observa indexR21 en las3SPA; rondas2–4 verificanR22 consecutivamente antes del control exhaustivo. Operador y journal conservan esa transición y los checks; Server/KB070/PIDs/Native/keyring/timers permanecen idénticos, cero SQL/auth/inferencia/reinicios.

Lectura real autenticada IAB propia11 a1280×720: Venta1 vacía, lector enfocado, Confirmar56, documento1270px sin overflow. Pestaña propia cerrada/originales intactas, tres CLI propias cerradas y Vite5196/PID164832 detenido tras verificar identidad. Túnel5174 devuelve indexR22 exacto. Esta inspección no crea partidas o ventas ni imprime para mostrar acciones guardadas: esa garantía pertenece al fixture. Las fichas candidatas continúan draft/unregistered/approval:null y las44aprobadas conservan sus bytes; autoría local y runtime activo se distinguen. Aceptación física80mm/Opera siguen pendientes; no se generó otro PDF enR22 porque el transporte comprobado enR20 no cambia.

## 32. Acciones del último recibo en línea — R23, 2026-10-31

El usuario solicita Imprimir vale e Imprimir ticket en una misma fila en el aviso superior de la última venta guardada. Desde sm(600px) se usan dos columnas iguales con gap8px; en xs conservan ancho completo y altura44px. Se modifica únicamente la cuadrícula que contiene esos dos botones. El panel de una venta confirmada conserva Anular+Vale y Ticket debajo, según R22.

Evaluación de impacto: ajuste exclusivamente visual. No cambia conceptos, formatos de impresión, interpretación del total, operaciones, handlers, bloqueo ocupado, snapshots, confirmación o contratos HTTP. Sin cambios Server, SQL, herramientas IA, Chrome o impresora. No requiere ADR ni nueva ficha; se registra la evaluación en la ficha de impresión existente y la verificación en [evidencia R23](../evidence/business-pos-receipt-actions-row-20261031-r23.json). Client adoptado/verificado con respaldo y fallback R22. QA10perfiles/ESoscuro/ENclaro320/390/599/600/1569 correcta; suite globalR02 2458/293 en392.93s, tipos/lint y build33.13s correctos. La primera suiteR01 registró2457/1: ProductBulkImport consultó submit sin esperar el resultado asíncrono de FileReader; la prueba puntual pasó sin cambios y la suiteR02 con4workers pasa completa. Se conserva el fallo original; el origen exacto de su intermitencia no está demostrado. No se cambia o silencia el test. Sin aprobación/publicación de fichas candidatas.


Verificación R23: mismos cinco nodos y estado Venta2/qty2/barcode001 al redimensionar, botones44px y gap8px; en600/1569 comparten coordenadaY, xs ancho completo, sin overflow, recortes o intersecciones entre mensaje/ID/acciones. Orden Tab/ShiftTab conservado. Sólo un checkout simulado por idioma para formar el aviso; cero solicitudes de impresión o escrituras comerciales reales. CLI propias cerradas, Vite5196/PID164376 detenido tras comprobar identidad y túnel5174 intacto. No teléfono ni impresora físicos ejercitados.

Client activo /opt/nodia/releases/nodia-client-business-pos-receipt-actions-row-20261031-r23, manifest9550444ae79908a1fe10cc76ae095516f2f0e39e1dc95230e6625781198d672e, index4d41729829a67f60fce480f42255d253b2e50cb2543fa9b18f5b31ca7f33a345, Nginx736c744ac4b3101179407f9e92ec88b70a3edd1f90e96bc5a4bc0c7e45bc2a9a.173estáticos/169assets actuales/32previos,1267inputs/FPR4d27cd8765784f5c0d70a80f830c4ed3fa3628064602656b8e04f328ef3453cf; delta exacto1producción/0tests. Un reload, tres rondasSPA consecutivas correctas, respaldo y R22/fallback preservados; runtime Server/KB070/PIDs/Native/keyring/timers byte-idéntico, cero SQL/auth/inferencia/reinicios.

## 33. Precios por partida, salida del POS y legibilidad — R24, 2026-10-31

Las decisiones de esta sección sustituyen las reglas de conservación al salir y de selección de formato de R13/R22 cuando se contradicen; el resto conserva sus garantías. El usuario acepta separar el ajuste para esta venta del cambio permanente de precio normal, incluida la desactivación explícita de la oferta en este último caso. No se aprueba automáticamente el [ADR091 propuesto](../architecture/decisions/ADR-091-manual-sale-line-prices-and-pos-exit.md) ni una ficha NodiaAI por autorizar el desarrollo.

### Alcance funcional confirmado

1. Una entrada de cantidad que sea sólo punto pasa a `0.`; sólo coma pasa a `0,`. Es asistencia de escritura, sin redondear una entrada incompleta ni eliminar el producto. Se mantienen hasta tres decimales, las cuatro unidades y los bloqueos existentes.
2. En Productos, Precio Venta incorpora un botón +/− que muestra u oculta Disponibilidad, Estado y Última actualización. Están ocultas por defecto: nueve columnas frente a doce al expandir. Los tres encabezados adicionales usan un fondo más oscuro del tema con texto de contraste; no se reduce la opacidad del texto. Se conservan acciones, comparación histórica, filtros, paginado, skeleton, colSpan vacío y cards móviles, sin otra consulta o mutación por alternar columnas.
3. El lápiz del precio de una partida permite usar un valor sólo para esta venta. Se guarda localmente como `unit_price_override`; no actualiza Producto. El precio normal, la oferta y su flag siguen describiendo el catálogo observado y el precio final se distingue como manual al confirmar.
4. Guardar el precio permanentemente es otra acción explícita: actualiza `sale_price` normal y desactiva `is_offer_enabled`. Reutiliza el cálculo inverso de ProductModal para asistir coste con/sin impuesto manteniendo margen e impuesto inferido. Es el PUT versionado existente, no un cambio de oferta ni una transacción distribuida con el carrito. Sólo el carrito originario toma la respuesta confirmada; otras ventas abiertas conservan sus valores y deberán revisar una versión de catálogo que haya cambiado.
5. Salir del POS hacia otra sección, negocio o ruta descarta todos los carritos locales tras confirmación si hay datos. Al volver se inicia Venta 1 vacía. Alternar Venta 1/Venta 2 conserva sus productos, cantidades y medio de pago. No se permite descartar por esta vía una intención pendiente/incierta, una operación activa o estado afectado por error de almacenamiento. Cancelar la salida conserva todo; una recuperación no reenvía automáticamente la venta.
6. La vista previa de confirmación siempre tiene detalle y se retira el switch Mostrar detalle. Ofrece Cancelar, Confirmar, Confirmar e imprimir vale y Confirmar e imprimir con detalle. Los formatos se fijan por llamada antes del guardado; sólo se imprime una Sale confirmada. Las acciones de UI usan «detalle» en lugar de «ticket». La vista previa aproxima valores a17px y total18px; el documento de impresión usa valores16px y total17px, con subtotal en su propia fila cuando corresponde, conservando80mm y sin ocultar el desbordamiento.

### Contratos y procedencia del precio

`expected_unit_price` sigue siendo el precio efectivo de catálogo observado. El override es opcional, una cadena CLP canónica no negativa dentro del máximo bigint de Server; null/omisión no introducen un ajuste. El precio permanente conserva el máximo propio de Producto, 2.147.483.647. Los cálculos de venta usan enteros exactos/milésimas de cantidad y half-up por partida; el total suma subtotales y debe ser positivo. Un precio manual cero no equivale a ausencia; no se impone que sea menor que el normal o la oferta.

En una partida confirmada, `unit_price` es el precio final y `price_source` admite `manual`. Los snapshots de precio normal/oferta/flag y unidad permanecen observados, sin sustituirlos para aparentar un descuento. El evento nativo registra `changes.manual_prices` junto al recibo y la venta en su transacción. La migración `AddManualSaleLinePrices1793450000000` sustituye dos CHECK de sale_items sin nuevas columnas ni transformación de datos previos. Su down bloquea si existen importes manuales en partidas, recibos o auditoría.

Las fuentes de informes leen importes guardados, no el catálogo posterior; mantienen CLP, America/Santiago y separación de cantidades/ranking por unidad. La familia local de lectura pasa a revisión3 y contrato `sales-read/3`. Sólo existen `nodia_sales_get` y `nodia_sales_list` para ventas; no se restablecen escritores, propuestas comerciales antiguas, SQL libre o impresión desde NodiaAI. El repin y la adopción de un contrato local no se presuponen por cambiar un schema.

### Documentación, verificación y entrega R24

[Negocios40](../nodia-ai/knowledge/businesses/README.md), [workspace11](../nodia-ai/knowledge/businesses/features/multi-sale-workspace.md), [impresión manual4](../nodia-ai/knowledge/businesses/features/manual-sale-ticket-printing.md) y la [ficha de ajuste de precios](../nodia-ai/knowledge/businesses/features/sale-line-price-adjustments.md) siguen draft/unregistered/approval:null. ADR091 sigue propuesto. La autoría local valida79fuentes/35exclusiones y no es el payload de la VM. El repin controlado conserva71fuentes/27exclusiones,44documentos y46cuerpos de fragmento,153capacidades y2lectores/0escritores de ventas; sólo renueva cuatro hashes técnicos documentales y los metadatos de los contratos de lectura. Los44Markdown aprobados conservan sus bytes; no se aprueban ni publican cuerpos candidatos.

CI final: Client2479pruebas/296archivos en432,49s, tipos/lint globales y build aislado44,523s; Server5773pruebas/317archivos y1omitida en308,60s, tipos/lint y build controlado86,83s. ClientR01 conservó2477correctas/1timeout OCR ajeno a este cambio; la suite OCR focal posterior pasó59/59 sin modificarla. R02 añade la regresión de cambio de sesión al consultar precio y limpia mocks por caso; no ajusta tiempos/asserts OCR para pasar. Logs e intentos permanecen en el [recibo consolidado R24](../evidence/business-pos-usability-20261031-r24.json).

QA sintético ES oscuro/EN claro en320/390/600/1569: entrada punto→0.,0,125 y reescaneo1,125; precio local500/total563 sin HTTP; PUT permanente400 conserva editor1200 y total563, reintento explícito envía venta1200/coste con impuesto1000/sin impuesto840/offerfalse/version1 y actualiza a1350. Otra venta conserva su snapshot anterior y requiere revisión humana. Confirmar guarda manual900×1,125=1013; sólo entonces imprime. Reimpresión vale/detalle conserva ID/fecha/medio/total con GET y0POST extra. Cancelar salida conserva ambas ventas; aceptarla descarta todas y volver inicia Venta1vacía; ventas vacías salen sin diálogo. Controles44px, Confirmar56, misma identidad/foco/valor al redimensionar, lista al200% accesible y sin overflow de documento. Tabla9/12 conserva filas/acciones/paginado/consulta:18pruebas y14capturas; contraste6,29:1 oscuro/9,93:1 claro. QA POS añade24capturas. Dos PDFs del HTML de impresión real, misma venta,0/1partidas, una página y80,095mm medidos por Chromium: cantidades/importes16px y total17px, sin recortes; no se envió papel.

SQL desechable en la VM:11checks correctos, ledger38, contenedor propio eliminado, sin usar credenciales/base de uso ni inferencia. La adopción usa respaldo DB cifrado externo HEAD+GET/journal0 y respaldo cifrado de configuración/releases, copia local exacta, quiet9contadores0 y migración única AddManualSaleLinePrices1793450000000. Ledger37→38,70tablas/69de dominio conservadas en datos, columnas e índices; sólo cambian dos CHECKs de sale_items. Respaldo posterior verificado. Sin ventas/productos comerciales de prueba.

Server activo /opt/nodia/releases/nodia-server-business-pos-usability-20261031-r24, manifest30fc573803727d41ffd61ee26c2448387c0d4d16bc88e7b608dd230e3d2b793c y KBf89593b1da6ae409391e178c9719817f21dc85aac1032ae482ffa0c60ebf4024, catálogo nodia-ai-business-pos/4. API3044840/worker3044841 estables31,947s, Node24 y flags preservados. Native/keyring/timers intactos. No down o rollback automático al runtime antiguo tras el nuevo origen manual.

Client activo /opt/nodia/releases/nodia-client-business-pos-usability-20261031-r24, manifest4a8b3461e094d62e48b9c069d45811f140f130d93a92c9763320a8c1a819e27e, index7c4de199396311c23a10bacb647d86d228b684d39f0a29ca094f0af83e65c7b0 y Nginx9d5fe83537aa644b61691affe65f55e51c598cf0465bb4ec8a5a74f17714e059.32paths(25cambiados/7nuevos),1274inputs/FPR940ec20bf1ab56d8cc9caaafb768d763c111d8d20969f00ae0803533fa783b17.173estáticos/169assets actuales/46previos, respaldo Nginx/CAS y1reload. Ronda1 aún muestra indexR23 y rondas2–4 indexR24 correcto en tres SPA; conserva3rondas consecutivas y barrido completo/hash/cache/COOP/API/CORS. Túnel5174 devuelve el indexR24 exacto. Runtime Servere1f23da4fe6f67ab6e957c88988634a7eb2795823301fc2752f8b8335c895d53 preservado durante esta fase Client.

Intentos preservados: stageServerR01 rechazó disk_reserve_low antes de crear candidato/estado. Se retiró sólo caché APT recuperable367788032B, sin paquetes o datos de app. Su comprobaciónR01 usaba el inspector inicial que exige namespace ausente y abortó antes de limpiar; R02 usa el runtime fijado, sin aflojar la reserva. StageR02 pasó. ActivarClientR01 rechazó protected_runtime_binding_changed antes de estado/respaldo/reload; el campo distinto no quedó capturado, por lo que no se le atribuye causa exacta. Status inmediato y3rondas de conciliación mostraron runtime idéntico, estado/respaldo ausentes y Nginx original. Una acción explícita R02 pasó con los mismos pins y guards; no se repitió una intención consumida ni se ejecutó rollback.

CLI propias cerradas; Vite5196/PID163428 detenido tras verificar identidad. Pestañas de usuario y túnel5174 preservados. No se califica teléfono, spooler/corte/papel físico80mm, Opera, nueva inferencia IA ni disponibilidad adicional de proveedor.

- [x] Decisiones, contratos, auditoría de precios y descarte/formatos documentados.
- [x] CI/QA final, PDFs80mm y tabla9/12 acreditados por alcance.
- [x] SQL desechable, repin controlado y migración/adopción con respaldos verificados.
- [ ] Aceptación con impresora80mm/teléfono reales y aprobación/publicación documental independientes.


## 34. Editor de precio compacto y bloqueo de acciones — R26, 2026-10-31

El usuario solicita un campo de precio de aproximadamente la mitad del ancho anterior y tres iconos alineados con el propio input, además de bloquear los demás cambios mientras edita. Se reutilizan el label asociado, TextInput y las mismas tres acciones explícitas. El campo mide hasta108px y se contrae según espacio; los iconos conservan44×44px, centrados con el input en una fila, con label arriba.

La edición pertenece a un producto y a una venta local. Mientras está abierta, se deshabilitan lector/búsqueda/selección, cantidades, basurero, otros lápices, medio de pago, revisión de precios, Nueva venta, cierre/alternancia de ventas y Confirmar. La comprobación síncrona protege también los handlers de cambios frente al estado de render anterior. El editor activo puede modificar el precio, guardar sólo para esta venta, guardar permanentemente o cancelar; durante su petición queda ocupado conforme al contrato existente. Cancelar o guardar exitosamente libera el bloqueo. Un rechazo conserva el texto y el bloqueo para corregir/reintentar. Una limpieza de otro producto o venta no libera un editor actual. Los controles que sólo cambian presentación, como escala y panel móvil, siguen disponibles para poder volver al editor.

Se mantiene la salida explícita del POS con confirmación de descarte deR24; el bloqueo de edición no convierte un precio sin guardar en un importe aplicado. No añade persistencia de edición, redondeos, SQL o capacidades IA; NodiaAI sigue limitado a lecturas de ventas/reportes. El ajuste de geometría es sólo visual, y el bloqueo sí amplía el comportamiento de interacción de la ficha existente de precios, que continúa draft/unregistered/approval:null. La entrega y sus límites se registran en [evidencia R26](../evidence/business-pos-price-editor-20261031-r26.json).


### Verificación y adopción R26

R26 implementado y desplegado con respaldo/fallbackR25 y un reload Nginx. Client2486pruebas/297archivos en399.03s,12focales/3archivos, tipos/lint0 y build32.075s correctos. QA sintética ESoscuro/ENclaro en320/390/600/1569: input108px (84px en320), iconos44px centrados, bloqueos, rechazo400 con borrador, cancelar/guardar, teclado/panelmóvil/escala200% y0overflow correctos. 173estáticos/169assets actuales/32previos y túnel5174 verificados; runtime Server/KB/Native/keyring/timers intacto. Cero SQL, inferencias o mutaciones comerciales reales;44Markdown aprobados byte-idénticos. Sin nueva aprobación/publicación documental ni aceptación física móvil.

Client activo `/opt/nodia/releases/nodia-client-pos-price-editor-20261031-r26`, manifest `47ad914710763123ca27966f82822d4d74bb491cf73afedee609049240eb8c98`, index `11f3aade3a7313fb57ed2a67dce2095db6ee8d4642a0b3f975eccf69c5ef48fc` y Nginx `675d1b321d650eb9b770e39238261e2d09b5d73ff75b9b1a8dcbeb506ee4a09c`. La suite global terminó antes del build aislado. Las lecturas de acceso verifican el paquete/HTTP; los casos de escritura se probaron sólo mediante el transporte cerrado de la fixture. Se cerraron las tres sesiones CLI propias y el Vite5198 de QA; la pestaña del usuario y SSH5174 se conservaron sin recarga. Los intentos del harness (resolución de CLI y navegación con beforeunload) se conservan en la evidencia y no son fallos de producto ni mutaciones reales.

## 35. Precios independientes, calculadora local y vinculación OCR revisada — 2026-11-06

### Solicitud vigente y estado

El usuario pide tres cambios: precio normal y oferta en la tabla a **16px/700**; eliminar `profit_percentage` de la BD y de todo uso activo, reemplazándolo por una calculadora local sugerida de 30% editable sobre costo bruto; y elegir un producto existente para una fila OCR mediante búsqueda y revisión de campos antes del guardado final. Esta instrucción autoriza las reglas funcionales. No aprueba por sí misma [ADR095](../architecture/decisions/ADR-095-independent-product-prices-and-reviewed-invoice-binding.md), la [ficha candidata](../nodia-ai/knowledge/businesses/features/product-price-calculator-and-invoice-binding.md), ni una publicación NodiaAI o adopción VM. Desarrollo, comprobaciones y adopción se registran separadamente.

ServerR11 y ClientR28 adoptados y verificados. R10 aplicó una sola migración44→45 con2DROP e invariantes de94tablas; su arranque falló por hashes estáticos de26contratos y quedó detenido. R11 recuperó el runtime con5JSON/assets,0DDL/0escriturasDB adicionales y API/Worker estables30s; no se repitió la migración. ClientR28 tuvo una activación/recarga,186outputs actuales verificados y assets históricos conservados. NativeR12, flags, entorno, auth y timers preservados. Client: 308 pruebas/25 suites, typecheck y lint correctos. Server: corrida inicial315/23 y posterior de metadatos159/3, parcialmente solapadas y sin sumarlas; typecheck de producción/lint correctos y fallo de specs WIP ajenos conservado. Una regresión adicional de bundle pasó (100casos filtrados, no101pruebas) y se verificaron153contratos/12familias más el constructor real LoadNodiaAiKnowledge. Véase la [evidencia consolidada](../evidence/business-product-pricing-20261106-r01.json).

### QA real de vinculación manual — 2026-11-07

QA autenticada de vinculación manual en VM el 2026-11-07: un OCR Gemini Agentic de factura sintética, búsqueda por nombre y relectura exacta del producto9 del mismo negocio. Cancelar conserva la fila detectada. Preparar actualización sólo cambia el borrador: costo neto1000→900 y bruto1190→1071; código, nombre y venta1200 conservados. Reabrir consulta otra vez el producto y muestra los valores originales. No se pulsó Guardar Factura y Productos ni hubo mutaciones comerciales. ServerR12, ClientR33 y NativeR14 sin nueva adopción. Tabla provisional con columnas demasiado estrechas observada; pendiente visual. No acredita guardado final, concurrencia, atomicidad global ni otros proveedores. [Evidencia](../evidence/invoice-manual-match-qa-20261107-r01.json). La comparación quedó abierta sin confirmar el conjunto. La factura sintética tiene una partida y total1071; la búsqueda observada usa negocio, nombre y límite25, y la selección ID9/límite1. Tres lecturas del destino acreditan la comparación y conservación del producto; no son una prueba de escritura final.

### Precios y retirada del porcentaje

- Venta manual y costos son independientes: editar `sale_price` no despeja costos ni porcentaje. Editar costo, IVA o porcentaje local tampoco aplica automáticamente una venta. El vínculo existente costo neto↔costo bruto mediante IVA se conserva; no se confunde con derivar costos desde venta.
- La calculadora usa `cost_price_tax` como costo bruto. Comienza con 30% local editable, no persistido ni atribuido al producto o a su historia. Sugiere `Math.round(bruto × (1 + porcentaje/100))` CLP. Costo entero entre 0 y 2.147.483.647; porcentaje finito y no negativo, admite decimales sin máximo arbitrario. Resultado fuera del dominio monetario bloquea Aplicar, sin recortar ni convertir ausencia en cero. La implementación/las pruebas del helper son la evidencia, no esta fórmula por sí sola.
- **Aplicar sugerencia** modifica explícitamente sólo la venta del borrador. **Guardar** realiza después la mutación del producto. Tocar inputs no pulsa Aplicar ni guarda. Oferta e `is_offer_enabled` siguen independientes y no se calculan con ese porcentaje.
- La nueva migración elimina las columnas en `products` y `product_logs`. Se retira el campo de DTOs, schemas, formularios, filtros/proyecciones, CSV, preparadores y comparaciones activas; payload con campo retirado se rechaza, no se ignora como si hubiera sido aplicado. El nuevo contrato invalida propuestas incompatibles por campo/hash.
- No se recalculan costos, tasas, venta, oferta, ventas ni otros importes históricos al eliminar la columna. Archivos de migraciones, evidencia, recibos y propuestas firmadas anteriores conservan sus bytes; los JSON históricos no rehabilitan ese campo. Un down no puede reconstruir porcentajes perdidos: debe rechazar una reversión ficticia y requerir recuperación revisada desde respaldo compatible.

### Vincular una fila OCR a un producto existente

La búsqueda es modal por nombre, filtrada por negocio y paginada por Server en páginas de 25; no descarga el catálogo entero. Elegir un resultado hace otra lectura `GET /products` con filtro de negocio, `id_in` exacto y límite 1, y comprueba negocio, ID y versión. No aplica directamente la fila previamente listada. El filtro Client no reemplaza autorización Server. Abrir, buscar, seleccionar o cerrar no escribe producto/factura ni ejecuta otra inferencia.

La comparación presenta **anterior→nuevo** y casillas para `code`, `name`, `cost_price`, `cost_price_tax` y `sale_price`. Por defecto se seleccionan código y ambos costos cuando sus valores son válidos; nombre y venta requieren casilla explícita. La comparación conserva valores iguales sin afirmar una diferencia inexistente. Un campo no seleccionado conserva el valor del producto destino, especialmente su código. La aplicación local conserva **ID y versión observada del destino**: no busca después por el código editado ni lo trata como barcode. Proveedor, barcode, oferta, disponibilidad y unidad no se deducen ni sobrescriben por vincular la fila. Cantidad extraída sigue siendo cantidad de factura, no stock.

Aplicar prepara la fila revisada sin escribir; Guardar el conjunto final usa esos ID/`expected_version` con los casos de uso nativos. Server revalida negocio, autorización, versión y unicidad de código por negocio. Conflicto de código o versión conserva datos y modal con error específico para revisar; no cambia otro producto ni rebasa la selección automáticamente. Respuestas obsoletas por cambio de negocio/destino no pueden aplicar una selección antigua. El cambio de actor, negocio o `sessionVersion` invalida el scope montado; exige cerrar y abrir de nuevo. Sesión inactiva, petición de lectura en vuelo o padre ocupado bloquean Aplicar; un GET fallido conserva la comparación y permite reintentar sin escritura.

El flujo de factura/productos conserva sus solicitudes finales existentes. No se promete atomicidad global o idempotencia de todo el importador si no están demostradas. Un error/resultado parcial conserva identidades y efectos confirmados; respuesta incierta exige conciliación antes de otro envío, sin volver a ejecutar OCR o repetir todo el conjunto ciegamente.

### Casos antes/después y límites

| Caso | Antes, según §23/corte previo | Regla nueva |
|---|---|---|
| Cambiar venta manual | Recalculaba costos con margen/IVA | Sólo cambia venta; costos permanecen |
| Bruto 1.000 y sugerencia 30% | Margen formaba parte del producto/cálculo automático | Sugerencia 1.300 local; venta no cambia hasta Aplicar y no persiste hasta Guardar |
| Cambiar porcentaje local | Podía recalcular venta como efecto de edición | Cambia la sugerencia, no el precio aplicado ni el producto |
| Código OCR distinto del producto elegido | Riesgo de resolver escritura por el nuevo código | ID/version del destino permanece; casilla código controla el cambio y Server comprueba unicidad |
| No elegir costo/venta en comparación | Riesgo de copiar toda la fila extraída | Conserva los valores del destino; no el default OCR |
| Elegir producto de otro negocio, versión obsoleta o código ocupado | No autoriza un fallback por nombre/código | Rechazo, borrador conservado y revisión explícita |

El estilo 16px/700 es visual; conserva responsive, tema, significado de oferta, cero/null, consultas y permisos. No crea datos ni cambia importes. Calculadora/vinculación sí cambian comportamiento y contrato; por eso tienen ficha/ADR separados. NodiaAI mantiene ventas/reportes sólo lectura conforme §26.

### Compatibilidad documental y puertas de entrega

Los cuerpos aprobados de [Productos](../nodia-ai/knowledge/businesses/features/products.md), [Logs](../nodia-ai/knowledge/businesses/features/product-logs.md) y [OCR conversacional](../nodia-ai/knowledge/nodia-ai/features/invoice-ocr-product-comparison.md) conservan sus aprobaciones/hashes. La [auditoría documental](../evidence/business-product-pricing-documentation-20261106-r01.json) revisa los **46 bindings seleccionados**, no supone que el cuerpo completo se entregue al modelo:

| Fuente | Fragmento activo revisado | Resultado |
|---|---|---|
| Productos / Logs | Sólo «Lecturas disponibles en AI-15» | No afirma margen persistido ni cálculo bidireccional; remite al schema vigente |
| OCR conversacional | «Ampliación API key — 2026-10-27» y «Uso del OCR de Productos en el chat» | Compara costos neto/bruto y prohíbe inventar venta, margen o impuesto; esa prohibición no declara un campo vigente |
| Secciones antiguas con `profit_percentage` | No seleccionadas por esos bindings | Historia preservada, sin atribuirle vigencia del contrato nuevo |

No se retiran capacidades/fragmentos compatibles ni se publica la nueva calculadora o vinculación por añadir su ficha draft. El nuevo source_path sólo permite validar la candidata y mantiene su exclusión. La compilación general falló `implementation_hash_mismatch` durante el desarrollo concurrente; se preserva ese fallo y sus sucesores en la evidencia. Los repins revisados distinguen el registro del checkout `fe8cb044…` del registro cerrado de release `5c38a53e…`, que conserva la admisión R09 y excluye WIP de audio ajeno. El build aislado R03 pasó con 81 fuentes, 37 excluidas, 44 documentos aprobados y 46 fragmentos byte-idénticos al baseline; sólo cambia el manifiesto compilado. La nueva ficha sigue excluida, sin aprobar automáticamente contenido. Si un cambio posterior introduce una afirmación incompatible en un fragmento seleccionado, se retira por alcance o requiere una sucesión aprobada; no se corrige el hash histórico para simular aprobación.

- [x] Verificar retiro de todos los consumidores activos y rechazo de payloads/propuestas antiguas, conservando historia.
- [x] Pruebas focales de calculadora: vacío/cero, decimales, límites/overflow, venta independiente y Aplicar explícito.
- [x] Pruebas de búsqueda/paginación, old→new, campos no elegidos, ID/version estable, cambio de contexto y errores sin perder datos.
- [x] PostgreSQL aislado: cuatro comprobaciones R02 con migración y filas monetarias conservadas; unicidad/CAS/negocio cubiertos por regresiones de servicio. Sin prueba de autenticación HTTP en esa fixture. PRE cifrado y restore aislado revisados; adopción operacional pendiente.
- [x] Revisión selectiva de46bindings: los3fragmentos/fuentes afectados no afirman el atributo retirado ni la derivación automática; no se retiran capacidades compatibles ni se publica la candidata.
- [x] Repins técnicos exactos revisados y build de conocimiento aislado R03 consistente; checkout y release se comprueban con sus entradas distintas, con los 44 cuerpos aprobados intactos.
- [x] Implementación/pruebas y QA visual sintética con fuentes congeladas registradas en la evidencia; sin inferencias o mutaciones comerciales.
- [x] Migración R10 aplicada una sola vez y recuperación R11 estable30; ClientR28 adoptado, health/assets y QA autenticada de lectura/formulario verificados. Fallos históricos y ausencia de OCR/guardado reales explícitos.

### Comprobación visual e incidentes conservados

CUA verificó comparación anterior→nuevo a 1088px y 320px con el componente real en una fixture aislada: elegir sólo costos conservó código CAT-12 y venta 990, preparando neto 900/bruto 1.071. En móvil el diálogo midió 288px, documento 320/scroll320 y acciones 256×44; precio normal/oferta 16px/700. Son datos sintéticos: no acredita OCR real, guardado comercial o autenticación. El servidor local de la fixture quedó detenido tras comprobar su PID/comando; no se amplía la cifra de pruebas automatizadas.

Se conservan los rechazos de pins/entradas previos a build, el footprint BOM corregido sin cambiar producción, la primera aserción SQL que incluía su propia vista, los intentos de transferencia/restore fallidos antes de crear recursos y su corrección, y el build Client amplio con fixtures históricos incompatibles. El build Client final comprueba 862 raíces de producción y excluye 377 tests históricos del capsule; se acompaña del typecheck completo del workspace actual y sus 308 regresiones, sin presentarlo como ejecución de esos tests viejos. La restauración PRE verifica filas y secuencias; la equivalencia de esquema se acredita por 22 checks reparsados, no por igualdad textual del raw schema.

### Incidente de arranque R10 y recuperación R11

El primer check de adopción rechazó PRE_restore_database_CAS_failed antes de intención/stop/DDL: cambiaron los hashes de las mismas19filas auth_sessions, conservando el resto del inventario93/ledger/secuencias. Un PRE R03 fresco se capturó bajo otra intención autorizada y pasó GCM/restore con22checks reparsados; no fue replay de un resultado incierto. El schema raw de la restauración no era textual idéntico; filas/secuencias sí y esquema equivalente por esas comprobaciones.

ServerR11 y ClientR28 adoptados y verificados. R10 aplicó una sola migración44→45 con2DROP e invariantes de94tablas; su arranque falló por hashes estáticos de26contratos y quedó detenido. R11 recuperó el runtime con5JSON/assets,0DDL/0escriturasDB adicionales y API/Worker estables30s; no se repitió la migración. ClientR28 tuvo una activación/recarga,186outputs actuales verificados y assets históricos conservados. NativeR12, flags, entorno, auth y timers preservados.

La causa offline fue un SHA de schemas estáticos de26contratos finance-business desactualizado por4comentarios native_preparer.contractHash; revisiones/kind/15lecturas coincidían. Se regeneró el artifact exacto del builderR10 y se comprobó toda la composición runtime real/153contratos/12familias y el Loader. La primera fixture de esa prueba usó composición incompleta y se conservó fallida; la corregida pasó, sin DB/puertos/proveedor.

Conocimiento cerradoR04: release430bf6e7…/registrob9bdd8b2…; checkout96923334…/checkb8ad5d88… independiente por la admisión audioWIP no adoptada.81fuentes/37excluidas/44aprobadas/46fragmentos/153capacidades; cuerpos aprobados y fragmentos byte-idénticos, candidata excluida y sin aprobación/publicación nueva.

### QA y cierre de alcance

CUA autenticada1088/320 comprobó precios normal/oferta16px/700 y oferta roja, ausencia de margen, sugerencia30→40% con venta350intacta, venta manual990sin cambiar costos226/269 y Aplicar377sólo en borrador. Cancelar/reabrir conservó venta guardada350 y reinició30%; no se pulsó Guardar ni ejecutó OCR/proveedor. Móvil: diálogo288px, acciones256×44 y catálogo310client=scroll, sin overflow. La vinculación OCR se acredita con pruebas atómicas y fixture sintética, no con OCR/guardado reales.

Precio377de la captura fue un borrador aplicado y cancelado, no una escritura comercial. Factura y productos siguen solicitudes distintas, sin atomicidad global o idempotencia del importador supuestas. Sin nueva inferencia, OCRreal, credenciales cambiadas, fakeauth, aprobación documental o publicación de la candidata. No se creó un respaldo POST nuevo; PRE R03 y restauración permanecen la recuperación acreditada. La metadata candidata excedió33refs/max32 durante consolidación: se corrigió a32, conservando la referencia histórica en el cuerpo y validando los3drafts con el schema nativo, sin cambiar ese schema o aprobados.

Evidencia consolidada SHA-256: `a20176287f7a8ee522122582303122b495af13d0312c518b9390aa4fc35c3edf`.

### Etiquetas compactas de oferta y normal — 2026-11-06

Por solicitud del usuario, el precio alternativo habilitado del catálogo se presenta como **«Oferta: …»** y la línea inferior como **«Normal: …»**; EN usa «Offer» y «Regular». El componente compartido conserva tabla y tarjetas móviles, importes/unidades, orden, ceros reales, ausencia explícita, estilos16px/700 y color de oferta. La clave de precio normal del POS permanece sin cambios.

Impacto de contexto NodiaAI: exclusivamente visual, sin nuevos conceptos, operaciones, interpretación de importes, herramientas, permisos o contratos; no requiere nueva ficha ni publicación. Se registra también en la [ficha candidata existente](../nodia-ai/knowledge/businesses/features/product-price-calculator-and-invoice-binding.md). La [evidencia de esta entrega](../evidence/product-price-labels-20261106-r01.json) distingue las36regresiones/4suites existentes, typecheck/lint y la verificación real del cliente; no extiende los alcances de OCR, migración o Teacher del corte anterior.

ClientR29 adoptado y comprobado por CUA autenticada a1088/320px: «Oferta» precede «Normal», ambos16px/700 y oferta roja; móvil310client=scroll sin overflow.36pruebas/4suites existentes, tipos/lint/build correctos. El cierre detectó HTTP500 de un assetR17 por límite de redirecciones internasNginx: una corrección separada y revisada conserva60raíces explícitas en el último fallback, valida nginx-t yCAS antes de una recarga correctiva.186outputs actuales,182assetsR28,181R27 y180porR26…R17 correctos; otros históricos con comprobación representativa y miss404. Una activación del cliente y dos recargas totales (inicial y correctiva); ServerR11/Native/SDK/timers preservados, sin escrituras comerciales o inferencias. Fallo inicial, configuración anterior y recibos se conservan; no se repitió la activación.

### Tabla provisional compacta y acciones por fila — 2026-11-07

> Composición de columnas sustituida por §41 (solicitud2026-11-16); evidencia de este corte intacta.

Por solicitud del usuario, las tres acciones de cada producto provisional —vincular con uno existente, editar y quitar la fila del borrador— se agrupan en un menú contextual accesible. Su disparador tiene un área mínima de44×44px, nombre por fila, estado expandido y relación con el menú; se mantienen los handlers y bloqueos existentes durante análisis, reconsultas y guardado. Abrir el menú no modifica el producto ni solicita otra inferencia. Se elimina la columna del candado y su control local; `isLocked` permanece únicamente como compatibilidad del borrador histórico, sin un nuevo control de bloqueo.

Junto a Precio Venta se incorpora un control +/− para mostrar u ocultar conjuntamente Cantidad de la factura y Disponibilidad. Ambas columnas comienzan ocultas; al publicar una extracción con productos nuevos sin disponibilidad requerida, se muestran para que el dato pendiente sea accesible. Ocultar o restaurar columnas conserva los valores, el destino vinculado y las validaciones: una ausencia no se convierte en disponibilidad ni habilita Guardar. Las filas históricas siguen la misma visibilidad para conservar la alineación. La tabla mantiene un único árbol y un scroll horizontal local, con ancho mínimo1000px sin las columnas adicionales y1200px al mostrarlas; los importes no se dividen entre líneas y los códigos largos pueden envolver dentro de su columna. No se añade un breakpoint por el tamaño de la captura.

Alcance de implementación: seis archivos de producción, tres existentes modificados y tres nuevos de `InvoiceRowActions`, con textos ES/EN. No cambia backend, modelo/esfuerzo/proveedor IA, payload, validación, SQL, autenticación ni autoridad NodiaAI. Es una reorganización de presentación e interacción manual; no crea herramientas, grants, bindings o publicación. Se mantienen la preparación local y la confirmación comercial final separadas, sin atribuir atomicidad global al importador.

Verificación del código:52pruebas focales en2archivos correctas (33,52s), typecheck y lint correctos. La construcción aislada R33→R34 y el sucesor R35 de una cabecera están verificados:185outputs actuales,181assets R33 y la cadena de17versiones históricas porHTTP+SHA; miss404, dos activaciones/recargas Nginx (R34 y R35) y runtime Server/Native conservado. CUA verifica menú, columnas, alineación del histórico y borrador en escritorio/320/600px en harness aislado rotulado sin red, montando el componente R35 exacto. La nueva QA real no produjo tabla: una intención409previa al dispatch por health_status y otra intención504al agotar240s; cierre local observado sin cuarentena, pero sin resultado OCR válido ni éxito remoto acreditado. La factura quedó cargada y no se pulsó Guardar. No se retiraron marcadores manualmente ni se reenvió un resultado incierto. La pestaña del borrador original R33 se preservó sin recargar. Estado y recibos finales en la [evidencia de esta entrega](../evidence/invoice-provisional-table-ui-20261107-r01.json); las pruebas de UI no cierran la extracción real fallida ni acreditan guardado comercial. Patrón de UI en [DESIGN9.13](../../nodia-client/DESIGN.md#913-tabla-provisional-de-factura-menú-y-columnas-opcionales--2026-11-07).

### Calculadora de precio sugerido compacta — 2026-11-07

Por solicitud del usuario, la calculadora local deja de ocupar una tarjeta completa entre costo y venta. En `ProductModal`, desde `sm` (600px), se coloca a la derecha de Costo Base con Impuestos: cada bloque ocupa seis columnas del Grid existente. En móvil queda debajo del costo, con una composición compacta de dos filas. No se añade un breakpoint por el viewport de la anotación ni se modifica el padding exterior del modal.

El porcentaje utiliza un input de88px con sufijo `%`; la etiqueta abreviada tiene traducciones ES/EN y conserva el significado de incremento sugerido. El precio sugerido se presenta en el centro y el botón de aplicar pasa a ser un icono con objetivo de44×44px, nombre accesible y tooltip «Usar precio sugerido». El importe no se convierte en venta por editar el porcentaje o el costo. El control permite revisar la sugerencia antes de aplicarla de forma explícita sólo al borrador; se conserva el toast internacionalizado de aplicación. Guardar producto sigue siendo una operación posterior.

`PriceSuggestion` también se reutiliza al editar una fila de factura: allí recibe la presentación compacta sin cambiar su ubicación en ese editor. Cambiar porcentaje o costo recalcula únicamente la sugerencia, nunca aplica automáticamente la venta. Enter dentro del porcentaje impide el submit del formulario contenedor y no aplica el precio, genera contenido ni envía una petición. Cero válido, costo ausente o inválido, porcentaje vacío/negativo/no finito, overflow y bloqueo del editor conservan los guards existentes; no se fabrica un importe para habilitar Aplicar.

El delta previsto contiene cinco archivos de producción existentes: componente y estilos de `PriceSuggestion`, composición de `ProductModal` y traducciones `business` ES/EN. Es un ajuste de presentación e interacción local; no modifica backend, esquema, payload, fórmula monetaria, permisos, proveedor/modelo IA ni autoridad NodiaAI. No crea herramientas, bindings, publicación o aprobación documental nueva.

ClientR36 activo en VM: calculadora compacta a la derecha del costo con impuestos desde sm600, porcentaje88px con%, importe visible e icono44px con tooltip «Usar precio sugerido». Un container query local de280px permite tres columnas (88+132+44+16); por debajo usa dos filas y conserva el importe entero. En xs el bloque va debajo del costo; no cambia el breakpoint global. Enter en el porcentaje evita enviar el formulario. Cambiar porcentaje/costo sólo actualiza la sugerencia; aplicar sólo cambia la venta del borrador.104pruebas/4archivos, tipos/lint/build aislado correctos. CUA autenticada1088/320px:30%→350,40%→377 con venta350 hasta aplicar, costos226/269 intactos y Cancelar/reabrir tras recarga recupera350/30%. Input/costo alineados, tooltip y targets44px comprobados; móvil sin overflow. Vista aislada600/320 verificó un importe1300000000 completo. No Guardar, mutaciones HTTP o inferencias; Server/Native/SQL/contratos/autoridad conservados. Una activación/recarga Nginx y185outputs actuales/18versiones históricas verificados. Sin publicación ni aprobación nueva. [Evidencia](../evidence/product-price-suggestion-ui-20261107-r01.json). Verificación de componente/VM acotada; no equivale a teléfono físico ni a persistencia comercial.

### Alineación del resultado sugerido — ClientR37, 2026-11-07

ClientR37 activo en VM: etiquetas del porcentaje y precio sugerido alineadas, importe sin sufijo CLP y centrado en una fila mínima de40px. El importe sigue siendo un estado informativo, no un input editable. Conserva porcentaje88px, icono44px, container query280px y dos filas en móvil estrecho. Siete pruebas atómicas, tipos/lint globales y build aislado correctos (1400entradas,185outputs);185assets actuales y181anteriores verificados. CUA autenticada1088px: diferencia vertical de etiquetas0,125px y de centros del input/importe0,0625px. A320×892px, documento320/320px sin desbordamiento y modal288px; composición de dos filas intencional. Cambiar40→30% conservó venta350; después se canceló el modal sin Aplicar ni Guardar y el producto mantuvo350. Ajuste visual de dos fuentes: la operación estática no reinició Server/Native ni accedió directamente aDB/SQL. La QA visual usó lecturas autenticadas del backend, sin realizar inferencias. [Evidencia R37](../evidence/product-price-result-alignment-20261107-r01.json).

La primera ejecución rechazó baseline_CAS_changed antes de mutar; la conciliación de sólo lectura confirmó ausencia de intent/journal. Una segunda ejecución deliberada con el mismo pin terminó correctamente. No hubo retry automático ni reinicio de Server/Native. No altera fórmula, conceptos, operaciones, permisos o interpretación comercial de NodiaAI; las fichas candidatas registran impacto visual sin nuevas herramientas, bindings, aprobación o publicación.

### Seguimiento independiente: timeout OCR NativeR15 — adoptado, OCR no resuelto

NativeR15 adoptado en VM desde R14 con dos fuentes de producción: instrucción explícita de terminación finish, callback/contadores de progreso de archivo y guard de error falsey. Mantiene parser, role/hook, runner, modelo/esfuerzo seleccionado y los límites240/300/340/360s existentes; no cambia SDK ni dependencias.659pruebas Linux correctas sin omitidas y fixture aislado sin red/perfil real: cancelación, descendiente setsid, drenaje deIO y reutilización con intención nueva comprobados. La adopción preservó configuración de ServerR12 y ClientR37; API/Worker se detuvieron y arrancaron deliberadamente con configuración original, sinSQL, inferencias, acciones sobre marcadores legados o timers durante el cutover. La compatibilidad de terminación es una hipótesis de corrección, no causa demostrada del504anterior. NativeR15 está adoptado y sus659pruebas Linux/fixture de cierre aislado pasaron, pero no resolvió el timeout OCR real. La nueva intención explícita recibióHTTP504 tras251s observados en UI; el runtime agotó su deadline240s con duración de inferencia242051ms. El progreso observó view_file (dos eventos, una finalización), document_read_completed=true, tool_error_counts={} y result_event_count=0; no acreditó resultado ni finish. Al cierre se observaron0CLI, marcadores, proofs y grupos propios,21fuentes verificadas y archivoPNG conservado con controles habilitados. Cierre local no demuestra éxito remoto: el resultado sigue unknown, sin replay, sin guardado o nuevo matching. Los cambios de prompt/diagnóstico no demuestran la causa del fallo. Se prepara instrumentación segura de cli.log/hook en R16; sigue pendiente, sin ampliar240/300/340/360s. [Evidencia](../evidence/invoice-gemini-timeout-20261107-r01.json).

### OCR manual Gemini: diagnóstico R16 adoptado, extracción bloqueada — 2026-11-07

NativeR16 está adoptado con instrumentación estructural segura, pero la extracción OCR continúa bloqueada. El delta añade sólo la captura best-effort de cli.log/hook en finally, con el helper heredado intacto; errores de diagnóstico no alteran el resultado y no se registra texto libre.660pruebas Linux sin fallos/omitidas y fixture aislado sin red/perfil real correctos. La nueva intención explícita sobre el mismo archivoPNG conservado recibióHTTP504 tras250s en UI: deadline240s, inferencia242057ms, lectura view_file completada y0eventos finish/resultado. El hook observado contabilizó1decisión,0rechazos y0finish; el log examinó30835bytes/128líneas con truncado. Sus indicadores vacíos de transporte/proveedor/HTTP no identifican la causa ni prueban ausencia de fallo. Tras el cierre:0CLI/marcadores/proofs/grupos propios y22fuentes verificadas; archivo y controles recuperados. No hubo replay, otro POST de análisis, guardado o nueva vinculación tras este fallo. Los10rechazos health_status observados fueron metadatos, no inferencias adicionales. No se aisló causa remota; no se atribuye el fallo a Google ni se presupone que otro modelo/CLI funcione. Permanecen CLI1.3.1, SDK, prompt/modelo/esfuerzo y límites240/300/340/360s; resolver una estrategia compatible y demostrar una extracción válida sigue pendiente. [Evidencia R16](../evidence/invoice-gemini-timeout-20261107-r02.json).

## 36. Bloqueo y cancelación del análisis manual de facturas — 2026-11-06

### Solicitud y contrato

La carga/reemplazo de archivo, el proveedor vinculado, la conexión IA, el modo, Analizar y la edición/guardado del borrador quedan bloqueados durante **reserva, subida/análisis y preparación de resultados**. El bloqueo usa la misma fase que la consola y un guard síncrono de intención; no depende sólo de que el POST principal esté pendiente. **Cancelar análisis** permanece habilitado para esa ejecución, outlined/error, mínimo44px y ancho del contenedor en xs.

Cancelar aborta los transportes locales de la reserva, POST de análisis y lectura del histórico. No guarda productos/factura ni inicia otra inferencia. Conserva archivo, selección y último borrador completo: código/total/fecha y filas del nuevo resultado se publican juntos sólo después de preparar el histórico. Los callbacks están ligados a la ejecución; respuestas y finally antiguos no pueden publicar datos, mostrar éxito/error o desbloquear una ejecución posterior. No hay reenvío automático ni cambio de proveedor/modelo/modo.

La renovación de credenciales del mismo actor conserva el análisis en curso aunque la sesión pase temporalmente a restoring; iniciar/pollear exige sesión activa. Quitar token/actor, reemplazar sessionVersion, cambiar negocio o desmontar invalida y aborta la ejecución anterior. Esto no autoriza una sesión por la mera presencia de un token: los guards HTTP y el estado validado siguen intactos.

### Alcance de cancelación y contexto NodiaAI

El botón cancela la **espera y aplicación local** del resultado. ServerR11 ya propaga la desconexión HTTP a AbortSignal en Gemini/API/Codex; no requiere endpoint ni modificación Server/Native/DB. El estado observation.cancelled se marca al cerrar el transporte y **no acredita** limpieza/ACK o parada del proveedor remoto. La interfaz lo explica sin prometer cancelación remota. No se confunde el OCR manual Codex execute con executeNative/proof3 de NodiaAI/Teacher.

Es un cambio funcional del importador manual, documentado en la [ficha candidata existente](../nodia-ai/knowledge/businesses/features/product-price-calculator-and-invoice-binding.md), sin nuevas herramientas, bindings o permisos NodiaAI ni publicación de borradores. La política comercial de ventas/reportes sólo lectura permanece intacta. La atomicidad global del guardado de factura/productos no se amplía por este bloqueo.

### Verificación y límites

75pruebas/6archivos de suites pasaron (31atómicas y44del importador, sin sumar repeticiones), tipos globales/lint correctos. Incluyen reserva cancelada antes del análisis, preparación cancelada tras respuesta, bloqueo de todos los controles, archivo/borrador conservados, nueva intención mientras llega una respuesta vieja, renovación realista de credenciales y rechazo de callbacks/toasts obsoletos. Los fallos iniciales del harness (ruta de import, espera de microtarea y assertions actualizadas por la opción signal) se conservan como intentos, sin atribuirlos al runtime.

CUA a1088/320 verificó la página y hooks reales con transportes/auth sintéticos en origen aislado5176: reserva cancelada no despacha OCR; respuesta vieja no desbloquea análisis nuevo; histórico cancelado conserva SYNTHETIC-2 y archivo. Cancelar móvil210×44, documento310client=scroll. No se guardó ni analizó una factura real. La fixture quedó detenida y la pestaña del usuario intacta. Auditoría de los adaptadores existentes:5Vitest/3suites y2Python locales pasaron, sin nuevas inferencias; no acredita corte real navegador→proxy→Server→proveedor. [Evidencia consolidada](../evidence/invoice-analysis-cancellation-20261106-r01.json) registra la adopción del cliente y distingue esos alcances. Los bloqueadores previos de Teacher no cambian.

Entrega operacional: ClientR30 adoptado una vez, una recargaNginx;186outputs actuales y182R29/R28,181R27 y180porR26…R17 verificados porHTTP/hash, MISS404. BloqueR28 de60raíces aplanadas conservado, ServerR11 API2055648/Worker2055649 con startticks originales y Native/timers/flags intactos. La lectura autenticada de la VM abrió el importador inicial; no se subió archivo, inició OCR o interrumpió la pestaña/trabajo del usuario. Los estados activos/cancelación se acreditan por75regresiones y la fixture real de componentes con transporte sintético, no por cancelación remota real.

### QA real con Gemini y bloqueo de reanálisis — 2026-11-06

CUA autenticada en la VM, ClientR30/ServerR11/NativeR12, ejecutó dos intenciones manuales sobre la misma factura PNG sintética de34,4KB, sin guardar factura ni productos. La primera llegó a provider_request_started/CLI y lectura del documento; archivo, proveedor vinculado, conexión IA, modo y Analizar estaban disabled, Cancelar habilitado. Cancelar a41s produjo ERR_ABORTED y «Espera cancelada»; conservó la misma imagen y selecciones, y rehabilitó esos cinco controles. No hubo reenvío de OCR por la cancelación ni aplicación de su resultado.

El proceso local Gemini terminó, pero el release de su reserva quedó quarantined=true y el marcador unknown permaneció. Un segundo clic explícito desde la misma pantalla emitió un único POST de análisis y recibió HTTP502: Native rechazó runtime_busy sobre la reserva anterior, sin adquirir otra ni iniciar otro CLI. La reserva de seguimiento tuvo un401 de autenticación y renovación antes de su segundo POST; no fue un segundo envío de inferencia. La factura siguió cargada. La UI mostró «Gemini no devolvió una extracción válida» y un tooltip de sesión no activa: estos textos no explican la causa real y no prueban logout.

Resultado parcial: bloqueo y conservación aprobados en este recorrido; **reanálisis después de cancelar fallido**. El OCR manual arma dispatch sin identidad de operación conciliable; no dispone del recibo/conciliación identificada de chat/Teacher. No se borró el marcador, liberó la cuarentena, reconectó la cuenta, cambió modelo/proveedor ni repitió otra inferencia. La recuperación segura requiere identidad y prueba de cierre propias del OCR; queda pendiente, junto con el mensaje específico de bloqueo. Limpieza local no acredita parada del proveedor remoto. La pestaña QA se cerró y la del usuario quedó intacta. [Evidencia](../evidence/invoice-gemini-cancellation-qa-20261106-r01.json).

## 37. Recuperación identificada del OCR manual y motivo real de bloqueo — 2026-11-06

### Estado comprobado

Server R12, Client R31 y Native R14 están activos. [ADR096](../architecture/decisions/ADR-096-manual-invoice-ocr-cancellation-recovery.md) sigue **propuesto**. La primera cancelación real con R13 confirmó cierre local y conservación del archivo/Blob, pero mostró un aviso genérico: la allowlist HTTP de Native omitía los tres códigos seguros409. Ese fallo de presentación se conserva separado del cierre correcto y de la limitación histórica de §36.

R14 cambia sólo `main.py` para exponer esos códigos. Su adopción y preservación posterior verificaron la imagen402c307…, Server R12, los186 archivos actuales de Client R31, los assets históricos, MISS404, SDK y timers. No hubo otra recarga de Client ni cambios de código Server/Client por el fix del header.

En la segunda intención real, Cancelar se pulsó tras38s, con el CLI activo y la lectura del documento ya terminada: archivo, proveedor vinculado, conexión IA, modo y Analizar permanecieron bloqueados y Cancelar disponible. La pestaña secundaria sólo consultó disponibilidad y mostró el motivo real de motor ocupado; mantuvo Gemini/Agentic y no envió OCR. Tras cancelar, se conservó el mismo Blob principal con una sola selección de archivo; el GET posterior mantuvo Analizar bloqueado hasta la comprobación explícita. El observador comprobó CLI0, unknown0, proofs0, grupos vacíos y quarantine=false. «Comprobar disponibilidad» bloqueó controles durante el GET y después habilitó Analizar. Estos hechos acreditan cierre/transición locales; no se afirma ACK remoto ni observación independiente del ACK local.

La tercera intención, nueva y explícita sobre el mismo Blob, llegó a «Borrador listo» con extracción validada tras104s:3 partidas sintéticas y total7140. Se observaron3 POST de análisis en total (cancelación R13, cancelación R14 y nueva extracción R14),0 en la pestaña secundaria y ninguna mutación comercial. No se pulsó Guardar; quedó deshabilitado por los datos comerciales pendientes de la fixture. El observador final confirmó CLI0, unknown0, proofs0, grupos vacíos y quarantine=false. El tiempo es el contador local de UI, no latencia del proveedor. Los POST contados pertenecen a la frontera pública de Nodia; los envíos HTTP internos del CLI no se instrumentaron. [Evidencia consolidada](../evidence/invoice-gemini-cancel-recovery-20261106-r01.json).

### Contrato vigente

Cada nueva ejecución OCR tiene identidad propia ligada al recurso físico, generación de sesión y referencia de operación; no adopta un marcador de chat, Teacher, login o ejecución histórica. La reserva se arma una vez antes de enviar. Sólo el cierre de esa operación exacta —cgroup propio vacío y retirado con ausencia comprobada, líder recogido e IO cerrado— permite conciliar capacidad y acusar su terminal local `completed` o `abandoned_unknown`. Un crash, recibo armado/incompatible o cierre no probado conserva el bloqueo. El ACK es local, no garantía de parada remota ni confirmación comercial. Otra decisión explícita inicia una intención nueva; no reenvía la cancelada ni supone conocido su resultado remoto.

Server mantiene HTTP409 y `availability_reason`/`upstreamErrorCode` para `runtime_busy`, `native_proof_missing` y `native_proof_mismatch`, sin reenviar cuerpos upstream. Client conserva visible la instancia seleccionada aunque esté bloqueada, sin fallback de proveedor, modo o modelo. El primer código expresa ocupación/cuarentena; los otros expresan cierre no confirmado, sin inferir sesión expirada. «Comprobar disponibilidad» hace sólo GET. Cancelar solicita esa lectura y bloquea controles/nuevo análisis hasta resolverla; un fallo no habilita el caché anterior. Un GET exitoso no envía la factura. Archivo, borrador y selección exacta se conservan; callbacks obsoletos no publican ni desbloquean otra intención. La acción del aviso conserva44px y adaptación móvil.

### Excepción y autoridad

La recuperación legada autorizada se ejecutó una vez, bajo el plan/helper/marcador específicos, copia, quietud, exclusión de otros dueños y CAS. Recibo4bf0c4b1… y adopción canónica R12/R13 7f64edc0…: el resultado histórico continúa `unknown`, sin recibo Native retrospectivo, replay ni autorización general para retirar marcadores. Esa excepción no aprueba ADR096.

El cambio mejora el importador manual. No añade capacidades, herramientas, bindings, permisos o publicación de conocimiento; no extiende proof3 de chat/Teacher ni la atomicidad del guardado comercial. Se preservan44 cuerpos aprobados. La candidata rev6 permanece draft/partial/unregistered/approval:null y la política de ventas/reportes de sólo lectura sigue intacta.

### Verificación

Client:78 casos/4 archivos, tipos y lint0; build aislado de7 fuentes exactas sobre R30,1397 inputs/1390 heredados idénticos,186 outputs. Server:30 casos/3 archivos, tipos/lint0. Native R13:651 Linux sin omitidos y fixture independiente real de procesos/cgroup/setsid/IO/nueva intención, sin cuenta/proveedor. Native R14:655 Linux sin omitidos, incluidos4 ASGI del header; no se suman ambas corridas ni se presenta la fixture independiente R13 como ejecutada de nuevo. Source-readonly final registra38 entradas por roles solapados, no38 fuentes únicas. El recibo readonly R14 31fdfc59… acredita identidad/protección/estáticos sin consultas a proveedores, escrituras DB o recargas UI.

## 38. Alias humano de productos y revisión OCR — solicitud2026-11-14

Reglas funcionales solicitadas explícitamente; implementación candidata y
aceptación por entorno separadas. [ADR102 propuesto](../architecture/decisions/ADR-102-human-product-alias-and-code-completeness.md),
[ficha candidata](../nodia-ai/knowledge/businesses/features/product-alias-and-code-completeness.md)
y [evidencia](../evidence/product-alias-and-code-completeness-20261114.md).

`alias` es un nombre humano independiente del nombre original de factura,
nullable y de hasta255caracteres. Backend normaliza trim, vacío/blancos→null;
omitir en updates conserva. No es único, no sustituye name/code/barcode ni se
utiliza como identidad o matching OCR. Nuevos snapshots product_logs conservan
alias; migración179366 añade ambas columnas sin completar históricos.

Alta/edición manual añade el campo opcional con checkbox arriba a la derecha
del label, «Utilizar el nombre como alias». Inicial marcado si no existe alias
o coincide con el nombre; escribir personalizado desmarca y borrar/blancos
marca. Marcado guarda copia explícita del nombre al guardar; no persiste otro
bool. Un nombre cambiado no reescribe un alias personalizado. Modificar alias
requiere expected_version; error mantiene modal, inputs y revisión recuperable.

Regla OCR de este corte, sustituida para nuevos por §41 (2026-11-16):
Revisión OCR muestra columna Alias y lápiz. Nuevo o existente sin alias:
remarcado con texto/nombre accesible, revisión obligatoria mediante alias o
elección explícita de usar nombre. El modal muestra el nombre arriba, luego
input y checkbox; Guardar modifica sólo el borrador. Existentes con alias lo
conservan; vinculación manual conserva identidad/revisión/campos elegidos y
rotula productos sin código como «Nombre (Sin código)». IA no completa alias.
No cambiar el nombre de factura al editar alias. Todos los comandos se validan
antes del primer POST, manteniendo la recuperación de efectos parciales del
flujo existente; no afirmar una transacción global invoice+productos.

Buscadores de productos consultan nombre OR alias en Server mediante q.search,
con escape de comodines y límite255; no filtran sólo la página descargada ni
cambian name_cont literal. Se aplica también al selector de vinculación y a la
consulta común del catálogo POS, sin rediseñar el POS en esta etapa.

Filter de Productos incorpora dos SelectSingleInput independientes: Código de
factura y Código de barras, con Todos/Con/Sin; default y Limpiar→Todos. Publica
q.code_presence y q.barcode_presence con present/missing, omitiendo Todos.
Null, vacío y sólo whitespace cuentan como ausente. Actividad conserva Activo
inicial/limpieza mediante ActiveStatusSelect. Aplicar/quitar reinicia paginado,
reabrir/redimensionar conserva selección. Búsqueda/filtros respetan autoridad
y se aplican antes de paginar. No asignan identificadores ni barcode desde OCR.

CSV añade alias, con escaping/fórmulas neutralizadas y compatibilidad con
archivos que omiten la columna. Recuperación incluye alias en su fingerprint,
distinguiendo variantes históricas sin confundir sus posiciones.

Conocimiento: candidata draft/partial/unregistered/approval:null; no se modifica
la aprobación de la ficha de productos ni se amplían por Markdown las
herramientas publicadas. No se añaden índices, endpoints de importación o
garantías atómicas por anticipación; su necesidad requiere evidencia/decisión.

Verificación2026-11-14: Client2964/360, Server6063/353 más caso Linux aparte y
48focales finales, build/tipos/lint del código correctos. QA visual sintética
320/600/1280 ES/dark y EN/light; PostgreSQL descartable Linux5gates y HTTP4gates.
Delta de productos adoptado sólo en VM,179366 comprometida una vez48→49:
13productos/33logs conservan datos y aliasNULL, sin backfill. Respaldo final
DB/configuración cifrado y restaurado con igualdad exacta; cierre de servicios
y timers en el recibo operativo enlazado desde la evidencia. La UI autenticada
VM quedó para revisión manual por rechazo automático de Chrome/túnel; no se
extiende la QA sintética a ese recorrido ni se acredita inferencia OCR.

## 39. Alta de producto al escanear un barcode desconocido — solicitud2026-11-14

El lector del POS consulta el barcode exacto dentro del negocio. Sólo una
respuesta404 de producto inexistente (`product:not_found`) abre la pregunta
para registrar un producto nuevo. Errores de red, autenticación, servicio o una
ruta inexistente conservan su feedback y no se presentan como catálogo vacío.

Registrar abre el formulario nativo de Producto con el barcode textual
precargado, conservando ceros iniciales. El resto de datos se revisa normalmente,
incluido alias, nombre, precios, disponibilidad y proveedor opcional. El seed
sólo inicializa un alta; no sobrescribe edición ni borrador/reconciliación en
curso. El campo inicial útil es nombre cuando el barcode ya viene precargado.
Se usan los mismos contratos, validadores, guardado recuperable y toast del
catálogo; una escritura fallida conserva modal y datos, sin retry automático.

No, cerrar o cancelar explícitamente limpia el lector y devuelve su foco para
continuar escaneando. Éxito confirmado también permite seguir escaneando.
La ampliación explícita posterior de§40 sustituye el reescaneo del primer corte:
el alta terminada añade una unidad a la venta local actual. No confirma ni cobra
la venta. El recibo y QA inferiores de§39 conservan su comportamiento anterior.

Se conserva la vinculación existente mediante una acción secundaria explícita
«Asociar a un producto existente», su selector y confirmación exacta de revisión.
Mientras se resuelve el lookup o un diálogo/formulario está abierto, se evita
otro escaneo, cambios de carrito o alternancia de venta. Un cambio de negocio,
actor/sesión, venta o sección invalida el contexto de la respuesta tardía;
la comprobación síncrona del handler acompaña al disabled.

Las partidas previas, precios, cantidades y medio de pago se conservan durante
la decisión y el alta; la incorporación final se rige por§40. No se cambia Server, esquema, permisos o contratos del
checkout; no se publica una herramienta IA de creación ni se amplía R17.
Implementación, regresiones y adopción por entorno se registran separadas en
[evidencia](../evidence/pos-unknown-barcode-registration-20261114.md) y
[ficha candidata](../nodia-ai/knowledge/businesses/features/point-of-sale-checkout-and-accessibility.md).

Verificación de§39: Client2986/362 correcto,66focales/4archivos y19finales tras
ajustar recuperación409 localizada;2finales del wrapper tras corregir tipado de
sus consultas de test. Build/tipos/lint del código correctos. Edge/Chromium157
aislado320/600/1280 ES/dark y EN/light: barcode255exacto, No/X/foco, formulario
400/retry y conflicto1→lectura2→confirmación2 correctos; carrito intacto.
Adopción sólo Client VM:213recursos exactos,212históricos direccionables y
release previa intacta, Nginx CAS/un reload, procesos/env/timers preservados.
Sin nueva migración, escrituras comerciales, inferencias o cambios productivos;
UI autenticada VM y lector físico pendientes de revisión humana. Evidencia§39
separa las corridas y no suma sus tests como casos únicos.

## 40. Añadir el producto recién guardado a la venta actual — solicitud2026-11-14

El usuario pide expresamente eliminar el reescaneo del primer corte de§39.
Después de completar el guardado nativo (campos e imagen/recuperación si
corresponde), se añade exactamente una unidad del producto a la venta local
que inició ese registro. El lector queda limpio y enfocado para seguir.
No/cancelar sigue sin modificar partidas; asociación existente conserva su
comportamiento y confirmación anteriores. No confirma ni cobra la venta.

El éxito de persistencia tiene callback propio, separado de cerrar/cancelar.
Se utiliza el resultado final guardado con ID, negocio, versión, disponibilidad,
precio efectivo y origen reales. Server create/update ya retornan
productResponse/catalogPrice. Si un journal histórico carece de la proyección
necesaria, sólo se lee el mismo ID y se exige negocio/versión concordantes;
no se inventan precios ni se repite el alta para resolver una lectura fallida.

La incorporación usa la política y persistencia local de carrito existentes;
el resultado se acepta sólo si el carrito permite la edición. Preserva las
otras partidas/cantidades/precios y medio de pago. Cada intención consume su
callback una sola vez, incluso ante callbacks o clicks repetidos. Un cambio de
actor/sesión/negocio/venta/sección invalida el resultado tardío, sin añadirlo a
otro carrito ni limpiar el lector de otro contexto.

Error o incertidumbre al guardar no añade nada y conserva formulario/journal.
Si el catálogo ya quedó guardado pero el producto no es elegible, la lectura
es incompatible o el carrito rechaza la edición, se informa específicamente
«guardado, no agregado». Se conserva el catálogo y el carrito previo, se libera
el lector y no se ejecuta otro POST de creación por ese fallo local.

Sin cambios Server, esquema, checkout, permisos o herramientas IA. La
[ficha candidata](../nodia-ai/knowledge/businesses/features/point-of-sale-checkout-and-accessibility.md)
y [evidencia de autoadd](../evidence/pos-product-registration-autoadd-20261114.md)
separan esta revisión de los resultados anteriores que exigían reescaneo.

Verificación§40:57focales/3archivos y globalClient2994/362 correctos, build con
tipos y lint del código correctos. Navegador aislado320ESdark/1280ENlight pasó
400/retry/dobleclick→unaadición, total2000→3200, lector limpio/foco, lectura
histórica exacta, precio ausente y respuesta obsoleta de otro negocio sinadd.
Client autoadd adoptado en VM,213recursos nuevos exactos,212históricos HTTP y
213anteriores en disco; Nginx CAS/un reload y rollback preparado. Server, procesos,
entorno y timers preservados;0SQL/ventas/proveedor/auth. UI autenticada VM y
lector físico pendientes, sin cambio productivo, esquema o publicación IA.

## 41. Revisión OCR compacta, defaults comerciales y selección IA — solicitud2026-11-16

### Regla vigente y sustitución de antecedentes

El usuario solicita esta corrección del importador manual en una rama nueva desde
`development`. Sustituye, sólo en este flujo, la revisión obligatoria del alias
de productos nuevos de §38 y el control de columnas descrito en §35 («Tabla
provisional compacta»). Los recibos anteriores conservan su comportamiento y
entorno históricos. [ADR102](../architecture/decisions/ADR-102-human-product-alias-and-code-completeness.md)
continúa propuesto; esta solicitud funcional no aprueba ese ADR ni las fichas.

| Dato/acción | Comportamiento solicitado |
| --- | --- |
| Alias de fila nueva | Copiar automáticamente el nombre de producto al alias del borrador; lápiz para editarlo sin cambiar el nombre original. No usar un alias inventado por la IA ni hacer backfill de históricos. |
| Alias de actualización | Cargar y conservar el alias del producto existente; editarlo desde el mismo lápiz si hace falta. Un histórico sin alias sigue pendiente de revisión, con texto breve «Revisar alias»; no hereda un alias extraído o el nombre automáticamente. |
| Disponibilidad | Retirar columna y control del editor OCR. Nuevos productos comienzan disponibles (`has_stock: true`); updates no envían cambios de disponibilidad. Cambiarla requiere abrir el producto en el catálogo. La cantidad facturada sigue sin convertirse en stock. |
| Precio Venta (30%) | Inicializar el borrador OCR con `Math.round(cost_price_tax × 1.3)` para filas nuevas y matches automáticos, usando el incremento sobre costo bruto de §35. Lápiz por fila para cambiar el precio. Es una propuesta comercial local revisable; no es un dato extraído, una garantía de rentabilidad ni un margen persistido. |
| Precio y vinculación manual | Las casillas explícitas de la vinculación revisada siguen mandando: si venta no se elige, conservar el precio del catálogo. El default no reescribe campos no elegidos. |
| Tabla | Cantidad de la factura inmediatamente a la derecha de Alias comercial, siempre visible. Retirar el icono +/− de columnas. Costos, precios, estado, histórico y acciones mantienen su correspondencia de columnas y el scroll horizontal local. |
| Selección IA previa | Añadir Modelo e Intensidad junto a proveedor IA y método de conexión; comenzar con los valores predeterminados persistidos para esa instancia/modo. Modelo sin configurar o intensidad no entregada se representan explícitamente; no añadir modelos ni capacidades estáticas. |

La calculadora reutiliza el dominio monetario CLP entero de 0 a 2.147.483.647:
bruto ausente/inválido, resultado no finito o overflow no se convierten en cero ni
en una venta válida. Cero real sigue siendo válido. El importe editado sólo cambia
venta; no recalcula costos. El 30% es el default de preparación de la fila OCR;
la calculadora manual de ProductModal conserva Aplicar explícito y su contrato.
Todas las filas se validan antes del primer POST comercial y Guardar sigue siendo
una acción posterior. No se amplía la atomicidad entre factura y productos.

La selección IA debe resolver catálogo/opciones desde la respuesta real y enviar
la selección exacta al contrato del análisis. Cambiar instancia o modo elimina
valores incompatibles del contexto anterior. Revalidar no reemplaza una selección
explícita; una selección retirada bloquea el análisis y permite corregirla. La
configuración no acredita inferencia ni soporte. Durante análisis/cancelación
se conservan bloqueo y borrador, sin fallback ni replay. «Comprobar disponibilidad»
refresca la verificación del proveedor y el catálogo conjuntamente; no reanaliza
la factura ni sustituye archivo o instancia al recuperar disponibilidad.
Aplican [contrato de proveedores](ai-provider-feature-contract.md),
[plan91](91-ai-provider-onboarding-verification.md) y [plan92](92-nodia-ai-api-chat-parity.md)
por el alcance real que resulte modificado; añadir selectores no constituye alta
ni calificación de un proveedor nuevo.

### Contexto NodiaAI, validación y continuidad

Impacto funcional del importador manual: defaults comerciales y selección exacta,
además de composición/copy. Se actualizan las fichas candidatas de
[alias](../nodia-ai/knowledge/businesses/features/product-alias-and-code-completeness.md),
[calculadora/vinculación](../nodia-ai/knowledge/businesses/features/product-price-calculator-and-invoice-binding.md)
y [Negocios](../nodia-ai/knowledge/businesses/README.md), con sus índices. No se
modifican las fichas aprobadas de análisis/facturas ni los contratos de OCR
conversacional: esta entrega no habilita herramientas, permisos, bindings,
publicación o escritura de ventas/reportes NodiaAI.

- [x] Solicitud, fórmula existente y reglas sustituidas identificadas; fichas
  candidatas e índices enlazados sin aprobación heredada.
- [x] Implementar y comprobar defaults/preservación, edición, datos ausentes y
  límites monetarios, selección exacta por instancia/modo y configuración histórica.
- [x] Tipos/lint/build Client y QA responsive/teclado sintética de seis perfiles
  correctos; [evidencia por alcance](../evidence/invoice-ocr-review-defaults-20261116.md).
- [x] Global2 correcta3125/378 y focal final posterior124/10 cubriendo el último
  delta de recuperación; cortes y límites documentados en evidencia.
- [x] Tipos/lint/build finales Client correctos y conocimiento/pins generados
  mediante scripts soportados; resultado y release local exacto en evidencia.
- [x] Registrar integración y cierre de OCR-001 en §43.

Implementado localmente en `codex/fixes-invoice-ocr` desde origin/development.
[QA sintética](../evidence/invoice-ocr-review-defaults-20261116.md) verificó seis
perfiles320/600/900/1440 ES/EN claro/oscuro, alias/precios por tipo de fila,
históricos, teclado y conservación de borradores/foco al redimensionar. Tipos,
lint y build finales Client correctos (build14,68s, advertencia de chunks existente).
Global1 conservó3124correctas/1fallida por texto de opción modelo; aserción
corregida a la etiqueta internacionalizada. Global2 pasó3125/378 en285,95s;
focal posterior124/10 en82,41s cubre el último ajuste de recuperación realizado
mientras corría la global. No se atribuye esa global a todo el árbol final.
QA adicional conserva selección alternativa/Low a320 y cuatro selects únicos
210×44px. Conocimiento y pins locales comprobados mediante scripts soportados;
el release exacto queda en evidencia. La validación local cubrió ese corte.

## 42. Precios de venta redondeados, división local y proveedores OCR — solicitud2026-11-17

El usuario solicita ajustar precios, formularios y elegibilidad del selector OCR
antes de continuar la entrega. La instrucción autoriza estas reglas funcionales;
no aprueba ADR095 ni fichas, publicación de conocimiento o adopción por entorno.
Se mantiene el diseño actual y se amplían reglas explícitas sin habilitar nuevas
escrituras de ventas/reportes NodiaAI, que continúan sólo lectura según§26.

### Venta normal al múltiplo de10 más cercano

`1444 → 1440` y `1445 → 1450`: los empates redondean hacia arriba. La regla
abarca alta/edición de producto, preparación/importación OCR y sugerencias de
venta, incluida la columna inicial30% y el editor con lápiz. Es exclusiva del
precio normal `sale_price`; oferta, costos, total de factura y partidas de ventas
históricas no se redondean a decenas por esta solicitud.

Durante escritura manual se conserva el número en edición: se normaliza al salir
del campo y al preparar el payload válido, sin reemplazar cada dígito mientras
se escribe. Sugerencias y cocientes se redondean directamente desde su resultado
real: `round10(bruto × (1 + porcentaje/100))`, sin `Math.round` intermedio a CLP
antes de redondear a10. Esto sustituye las fórmulas de§35/§41 para nuevas
preparaciones; sus ejemplos, capturas y recibos fechados siguen describiendo el
corte anterior. La calculadora manual conserva Aplicar explícito; OCR conserva
su propuesta inicial revisable y Guardar como decisión posterior.

Server normaliza la venta enviada en create/update individuales y por lotes.
Un PATCH que omite `sale_price` conserva la venta anterior; no convierte otros
campos ni fuerza precios heredados por una lectura. El dominio sigue siendo
CLP entero no negativo hasta2.147.483.647: cero real se conserva, datos ausentes,
NaN/infinito y overflow del resultado bloquean, sin fabricar cero ni clamp.
No hay backfill de productos/logs o recálculo de snapshots/ventas históricas.

Fuentes: [helper Client](../../nodia-client/src/utils/salePrice.ts),
[helper Server](../../nodia-server/src/product/product-sale-price.ts),
[escritores](../../nodia-server/src/product/product.service.ts) y
[calculadora](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductModal/productPricing.ts).

### División asistida e icono de aplicación

En las etiquetas de precio de venta y neto, un IconButton con símbolo de división
se ubica a la derecha de la ayuda de interrogación. Abre un modal local con el
importe para dividirlo y un divisor explícito. Abrir, modificar o cancelar no
guarda ni envía HTTP comercial; Aplicar modifica sólo el borrador correspondiente,
con feedback traducido y contexto de edición vigente. No aplica un cálculo
obsoleto de otro producto/campo ni envía el formulario exterior al pulsar Enter.

El cociente de venta se redondea directamente a decenas; el neto no usa esa regla.
Neto mantiene el contrato CLP entero: sólo aproxima una fracción de CLP al entero,
sin pasar a múltiplos de10. Divisor debe ser positivo; vacío, no finito, cero,
negativo u overflow mantienen Aplicar bloqueado. Cambiar venta no deriva costos;
cambiar neto mantiene la asistencia tributaria existente, sin recalcular venta.
En la calculadora de precio sugerido el control Aplicar pasa de flecha a check;
no añade confirmación comercial ni guardado automático.

Fuentes: [diálogo](../../nodia-client/src/components/PriceDivisionDialog/PriceDivisionDialog.tsx),
[acción/identidad](../../nodia-client/src/components/PriceDivisionDialog/PriceDivisionAction.tsx),
[cálculo](../../nodia-client/src/components/PriceDivisionDialog/calculation.ts) y
[precio sugerido](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/PriceSuggestion/PriceSuggestion.tsx).

### Proveedor comercial con OCR opt-in

`providers.use_ocr` es booleano NOT NULL con defaultfalse. La migración deja
false tanto los proveedores existentes como los nuevos sin valor explícito;
no infiere autorización OCR desde mapeos históricos o actividad. Registrar/editar
incluye un checkbox desmarcado por defecto. Nombre e impuesto conservan sus
reglas/defaults; las columnas/mapeos de factura se muestran sólo al activar OCR.
Desactivar oculta la configuración sin borrar sus valores persistidos o el
borrador; activarla otra vez permite revisarlos. Listados y tarjetas no despliegan
mapeos de proveedores sin OCR.

Los cinco campos de instrucciones del formulario de proveedor parten con
al menos tres líneas y crecen con el texto escrito o pegado, sin límite de altura
en el campo. El desplazamiento vertical queda en el cuerpo del modal.
El ajuste es visual y conserva el texto enviado y su uso en OCR.

Sólo el selector comercial de Registrar productos con OCR consulta proveedores
con `q.use_ocr_eq=true`, búsqueda y paginado en Server. El filtro forma parte de
la identidad de la consulta; no se descarga el conjunto completo para filtrarlo
localmente. Selectores de productos y facturas mantienen todos los proveedores
permitidos por su contrato y ámbito; `use_ocr` no reemplaza actividad, propiedad,
autenticación o autorización. Es una preferencia de uso comercial, no una conexión
o capacidad del proveedor IA.

CSVv2 añade `use_ocr` opcional al final. True/false explícitos se conservan;
columna ausente o vacía en un archivo legado omite el campo al actualizar, sin
desactivar una configuración actual. Crear sin flag utiliza false de Server.
La configuración de columnas desconocida se conserva al registrar/editar.

Fuentes: [entidad](../../nodia-server/src/provider/entities/provider.entity.ts),
[DTO](../../nodia-server/src/provider/dto/create-provider.dto.ts),
[filtro](../../nodia-server/src/provider/dto/filter-provider.dto.ts),
[formulario](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProvidersTab/components/ProviderModal/ProviderModal.tsx)
y [selector paginado](../../nodia-client/src/modules/business/infrastructure/usePagedOptions.ts).

### Factura manual y panel de catálogo

- Código/folio es opcional y nullable: blanco/espacios se normalizan a null.
  En actualización, omitir conserva; enviar null limpia. No inventar folio,
  identidad ni consecutivo. Listado, tarjetas y vista previa muestran `-`
  si falta. Un ID real sigue identificando la factura y sus archivos.
- Fecha de emisión inicia en hoy como fecha civil local del navegador sólo al
  crear. Editar conserva `data.issue_date`, incluso si no existe; revalidar o
  redimensionar no sustituye una fecha editada. No cambia el campo de creación
  histórico ni añade una columna temporal nueva.
- Notas/observaciones se sitúa antes de Activo, y Activo queda al final con el
  patrón visual de Core. Crear/editar envía el booleano explícito, conserva el
  formulario al fallar y cierra sólo tras confirmación de éxito.
- En Overview/Catálogo se muestran los chips Disponible y No disponible. Se
  retira sólo Por confirmar; `has_stock:null` no se convierte en false/true ni
  altera datos, agregados o la disponibilidad del producto.
- En la tabla de Productos, **Código de barras** antecede a **Código de factura**.
  Un indicador verde señala que el producto tiene código de barras y uno
  rojo señala que falta. Las tarjetas móviles usan el mismo indicador con
  etiqueta accesible. La columna **Código de factura** sigue mostrando `code`.

[CreateInvoiceDto](../../nodia-server/src/invoice/dto/create-invoice.dto.ts),
[UpdateInvoiceDto](../../nodia-server/src/invoice/dto/update-invoice.dto.ts),
[entidad](../../nodia-server/src/invoice/entities/invoice.entity.ts),
[modal](../../nodia-client/src/modules/business/pages/BusinessDetail/components/InvoicesTab/components/InvoiceModal/InvoiceModal.tsx)
y [Overview](../../nodia-client/src/modules/business/pages/BusinessDetail/components/OverviewTab/OverviewTab.tsx)
son fuentes del contrato nuevo. La migración
[1793680000000](../../nodia-server/src/migrations/1793680000000-ProviderOcrAndOptionalInvoiceCode.ts)
añade el flag y relaja NOT NULL del folio, sin modificar facturas previas. Su
retirada con pérdida potencial requiere restauración de respaldo; no fabrica
folios para simular rollback. Implementar la migración no demuestra su aplicación.

### Confirmación NodiaAI, discrepancia documental y verificación

Las propuestas nuevas de Productos normalizan la venta antes de construir su
vista previa/hash; la persona confirma el valor que se ejecutará. Propuestas
antiguas con venta incompatible se rechazan por precondiciones cambiadas y
requieren una nueva revisión, sin normalizar silenciosamente durante ejecución
ni repetir una escritura incierta. Identidad, autoridad, campos no enviados,
idempotencia y recuperación permanecen sujetos a sus contratos existentes.
Fuente: [catálogo de operaciones](../../nodia-server/src/nodia-ai-business-catalog/use-case/build-nodia-ai-business-catalog-operations.use-case.ts).

Discrepancia localizada: [Facturas y archivos rev5](../nodia-ai/knowledge/businesses/features/invoices-and-files.md)
está aprobada y describe `business_id + code` como mínimos del corte anterior.
La solicitud explícita actual cambia el contrato manual vigente; esa frase no
se utiliza para exigir folio en el formulario nuevo. Se conserva intacto el
cuerpo aprobado, su revisión/hash y approval; no se traslada la firma antigua.
La ampliación se registra en la [candidata calculadora/vinculación rev15](../nodia-ai/knowledge/businesses/features/product-price-calculator-and-invoice-binding.md)
y [Negocios rev55](../nodia-ai/knowledge/businesses/README.md), ambas
draft/partial/unregistered/approval:null. La aprobación/publicación del contexto
y paridad de herramientas se verifican por sus propios gates; una UI o DTO nuevo
no publica una capacidad ni autoriza escrituras de ventas/reportes.

- [x] Redondeo manual/OCR/sugerido y división local implementados con límites.
- [x] Normalización Server sólo de venta enviada y vista previa NodiaAI exacta;
  propuestas incompatibles requieren revisión nueva.
- [x] Preferencia OCR persistida, mapeos conservados y filtro sólo en selector OCR.
- [x] Folio opcional, fecha inicial civil local y orden Notas/Activo implementados.
- [x] Chip Por confirmar retirado sin reclasificar información desconocida.
- [x] Fuentes y fichas candidatas actualizadas sin renovar aprobación histórica.
- [x] QA técnica local común: Client3225/387, focal OCR75/3, Server6143/358
  (1caso Linux omitido en Windows),7gates PG16 y32perfiles Chromium; tipos/lint/build
  y contexto/pins correctos por [evidencia](../evidence/business-pricing-ocr-adjustments-20261117.md).
- [x] Registrar integración y cierre de BIZ-042 en §43.

La implementación y las regresiones por ámbito son locales. No se acreditan por
este texto inferencias nuevas, mutaciones comerciales reales, despliegue,
aplicación de migración en DB operativa o teléfono físico. Capturas nuevas sólo
en output/.tmp ignorados; la evidencia duradera final será textual.

## 43. Cierre de OCR-001 y BIZ-042 — 2026-11-17

El usuario solicita cerrar las dos entregas y el [TODO](TODO.md) registra el
cierre por alcance.

- **OCR-001.** Revisión compacta, defaults comerciales y selección exacta de IA.
  Integrado en `development` por la [PR 48](https://github.com/oscarvalenzuela25/Nodia/pull/48)
  (`6b7f15a5`) y en `master` por la [PR 49](https://github.com/oscarvalenzuela25/Nodia/pull/49)
  (`2456db84`).
- **BIZ-042.** Redondeo y división local de precios, preferencia de proveedor
  OCR y ajustes de factura/Overview. Integrado en `development` por la
  [PR 50](https://github.com/oscarvalenzuela25/Nodia/pull/50) (`0049b5fc`) y en
  `master` por la [PR 51](https://github.com/oscarvalenzuela25/Nodia/pull/51)
  (`d4345ea9`).

Los merges acreditan integración en Git. La aplicación de la migración
`1793680000000` en DB operativa, la habilitación de proveedores OCR y las
pruebas funcionales en producción requieren evidencia propia. El valor por
defecto de `use_ocr` es `false`. Las fichas candidatas conservan su estado.

## 44. Modelos OCR con acceso de Negocios — 2026-11-17

El selector OCR dependía del GET de modelos de Administración de IA, por lo que
un usuario de Negocios recibía 403 al seleccionar una conexión. La lectura
nativa pasa a `GET /invoices/selectable-models` y su alias singular, con sesión
y módulo `/business`. Exige el ID bigint de la conexión y el modo exacto.

Server reutiliza el descubrimiento existente para una sola conexión activa.
Proyecta instancia, modo, fuente y las opciones de modelo con etiquetas,
modalidades y esfuerzos cuando se observan. La UI conserva la selección
persistida, distingue catálogo y disponibilidad y reintenta la misma lectura
si falla. El endpoint administrativo de modelos sigue reservado a su módulo.
El cambio cubre el descubrimiento en el selector. La
[confirmación transaccional de Caja](109-business-cash-ledger-plan.md#63-confirmación-de-productos-desde-ocr)
sigue en CASH-04.

## 45. Cerrar el aviso de venta guardada — 2026-11-21

El aviso superior de la última venta incorpora una X a la derecha de las
acciones de impresión. Tiene un área activa de 44 × 44 px y el nombre
accesible Cerrar o Close. En móvil, los dos botones de impresión se apilan
junto a la X. Desde 600 px se muestran en una fila.

Cerrar retira el aviso local y devuelve el foco al área de ventas. No
realiza una petición HTTP. La siguiente venta confirmada muestra su propio
aviso y el historial conserva el acceso a los comprobantes. La
[ficha de impresión](../nodia-ai/knowledge/businesses/features/manual-sale-ticket-printing.md#cierre-del-aviso-de-última-venta--2026-11-21)
registra el alcance del cambio.

Chromium verificó el orden de foco, el cierre por teclado y por clic y la
posición del botón sin desbordamiento a 320, 599, 600 y 1280 px en español
oscuro e inglés claro. El ensayo usó ventas sintéticas. La regresión
automatizada verificó que otro guardado vuelve a mostrar el aviso.

## 46. Búsqueda de códigos en Productos — 2026-11-23

Corte histórico para los buscadores del modal. §48 traslada la búsqueda de códigos al campo del listado y conserva el resaltado de precio cero.

El filtro de Productos reemplaza «Código del producto» por dos selectores
independientes de búsqueda bajo «Código de factura» y «Código de barras».
Cada buscador aparece en Todos y Con código y permanece vacío hasta que se
escribe. Client espera 300 ms y consulta el fragmento en el negocio actual
con `code_cont` o `barcode_cont`, en páginas de 50. Aplicar usa el código
exacto mediante `code_eq` o `barcode_eq`. Cambiar a Sin código borra el
código de ese borrador. Cancelar restaura los criterios aplicados al reabrir.
Aplicar, quitar filtros y limpiar reinician el paginado. Actividad queda al
final y Limpiar restablece Activo.

La disponibilidad se retira del listado de Productos, incluidos filtros,
tabla, tarjetas y comparación histórica. El formulario manual y las reglas
de disponibilidad del POS conservan su contrato hasta revisar stock.
El precio de venta normal de $0 destaca el producto actual con un fondo
rojizo en tabla y tarjeta. El importe sigue visible y las ofertas conservan
su presentación.

El ajuste reutiliza el API de Productos y no cambia las capacidades,
autoridad ni datos que obtiene NodiaAI. El contexto de la interfaz se
registra en la [ficha candidata de códigos](../nodia-ai/knowledge/businesses/features/product-alias-and-code-completeness.md#búsqueda-de-códigos-en-productos--2026-11-23).

Chromium con datos sintéticos verificó búsquedas vacías al abrir, selección
por teclado, combinación de ambos códigos y conservación del resultado al
cambiar entre tarjeta y tabla. A 320, 390, 600 y 1280 px se comprobó el
listado o sus filtros, con español claro e inglés oscuro.

## 47. Stock opcional por producto

[§51](#51-confirmación-ocr-ventas-con-stock-cero-y-reglas-de-precios--2026-11-29)
actualiza los valores iniciales y la regla de venta con saldo cero. El resto
de este apartado conserva el registro de la implementación original.

**Estado:** implementado localmente el 2026-11-25 como `BIZ-STOCK-001`.
La disponibilidad manual de §3 y §41 queda como antecedente. El despliegue,
la revisión de productos legados y el retiro físico de `products.has_stock`
quedan en el corte operativo. [ADR120 propuesto](../architecture/decisions/ADR-120-optional-product-stock.md) ·
[Ficha candidata](../nodia-ai/knowledge/businesses/features/product-stock-tracking.md).

### Reglas de producto y POS

- Sustituir `products.has_stock` por `track_stock` (`boolean NOT NULL DEFAULT
  false`), etiqueta **Usar stock** / **Track stock**. El switch de alta nace
  apagado y se puede activar. **Stock** muestra `0` y su input queda inhabilitado
  mientras el switch esté apagado. Al activarlo se puede editar el saldo. En
  edición, apagar conserva el último saldo guardado fuera de operación. Enviar
  cambios de saldo sólo con el control encendido. **Propuesta para la
  reactivación:** mostrar el saldo guardado y revisar el valor inicial antes de
  ponerlo en operación. Si el valor legado es inválido, se exige una cantidad
  válida. [Modelo actual](../../nodia-server/src/product/entities/product.entity.ts).
- Un producto activo con control apagado se vende sin modificar su saldo. Un
  producto activo con control encendido se vende hasta la cantidad disponible.
  Saldo cero bloquea añadir o confirmar cantidades positivas en POS. La
  validación definitiva se hace en Server al confirmar. Catálogo, escaneo,
  alta desde código desconocido y carritos guardados deben reflejar esa regla.
  Si hay conflicto, mostrar el saldo vigente y conservar el carrito para revisión.
- Descontar al confirmar una venta, tanto en el cobro directo (`checkout`)
  como al completar un borrador (`complete`). Crear, editar o descartar el
  borrador deja el saldo intacto. **Propuesta para la anulación:** conservar
  el comportamiento de inventario actual, sin reposición automática. Los
  ajustes por devolución física requieren una decisión de producto propia.
  [Caso de uso de ventas](../../nodia-server/src/sale/use-case/mutate-sale.use-case.ts).
- El stock usa la unidad del producto. Mantener cantidades exactas de hasta
  tres decimales, el rango inclusivo `0..2147483647` para nuevos saldos y el
  máximo de venta existente. Migrar saldo operativo y snapshots de producto a
  PostgreSQL `numeric` sin escala fija y validar escala antes de persistir.
  Reutilizar aritmética exacta en milésimas. Conservar los valores históricos,
  incluso saldos legados negativos mientras estén fuera de control. En ajustes
  nuevos, rechazar negativos, exceso de precisión y desborde. Si cambia la
  unidad de un producto con stock controlado, exigir revisar y declarar el
  saldo en la unidad nueva. [ADR090 sobre cantidades de venta](../architecture/decisions/ADR-090-product-units-and-fractional-sale-quantities.md).

### Compras desde OCR

- La revisión editable de Facturas presenta una sola columna **Stock** para
  el ajuste de cantidad. Un producto nuevo empieza con el control apagado.
  Un producto vinculado toma la configuración y saldo vigentes del catálogo.
  Con el control apagado la celda muestra `—`, sin input ni botón de modo.
- Con el control encendido, el campo compacto propone la cantidad extraída de
  la factura para editarla directamente, con la conversión de [§56](#56-multiplicador-de-cantidad-para-stock-desde-ocr--2026-12-05)
  cuando hay un multiplicador. El botón de modo admite teclado y tacto. El tooltip inicial indica
  **Sumar al stock**. Al pulsarlo cambia a **Reemplazar el stock**, con etiqueta
  accesible y tooltip que reflejan el modo seleccionado. Borrar la cantidad
  omite el ajuste. `0` explícito es válido, incluido reemplazar el saldo por cero.
  Mostrar saldo observado y resultado proyectado al revisar un ajuste.
  La factura guarda por separado la cantidad extraída en `line.quantity`.
  Al confirmar, el ajuste de stock usa el valor visible en el campo.
- El lápiz de producto permite encender o apagar **Usar stock**. El editor
  contiene el switch y la tabla contiene la cantidad. Apagar limpia el ajuste
  del borrador. Encender inicializa **Sumar** con la cantidad extraída.
  En una reactivación, la revisión muestra el saldo guardado antes de
  confirmarlo como base o reemplazarlo. Un saldo legado inválido exige
  **Reemplazar** con un valor válido en esa misma fila. Cambiar el producto
  vinculado usa el saldo y control del nuevo destino y la propuesta inicial
  de la factura. Volver a revisar el mismo destino conserva la cantidad
  editada y el modo elegido.
- La confirmación nativa recibe `track_stock` sólo si se declara un cambio y
  una intención opcional `stock_action: { mode: 'add' | 'replace', quantity }`
  por fila que corresponde a un producto. Aplica también a la vinculación
  manual, como decisión independiente de los otros campos editables. Un ajuste
  requiere el control efectivo encendido. Para un producto nuevo la base es
  cero. Para uno existente, omitir modo/cantidad conserva saldo y omitir el
  switch conserva configuración. El servidor obtiene la base bajo lock y
  valida la versión revisada y el saldo resultante. Si hay conflicto, se
  vuelve a leer el mismo producto y la persona revisa la intención sobre el
  nuevo saldo antes de confirmar.
- Reusar el recibo de `POST /invoices/ocr-confirmations`: factura, productos,
  logs, egreso opcional y recibo quedan en la misma transacción. Incluir la
  intención explícita en el hash. Mantener la forma canónica anterior al
  omitir los campos nuevos y conservar recuperación de recibos previos.
  Un reenvío idéntico recupera el resultado original. Tras pérdida de respuesta
  consultar el recibo antes de crear otra intención.
  [Plan109 §6.3](109-business-cash-ledger-plan.md#63-confirmación-de-productos-desde-ocr).

### Filtro de Productos

- Sustituir el filtro de disponibilidad manual por **Stock máximo** / **Maximum
  stock**. Enviar `q[tracked_stock_lteq]` como filtro nativo propuesto. Sólo si
  hay un umbral válido, aplicar `track_stock = true AND stock <= umbral` antes
  de contar, ordenar y paginar. `0` filtra productos agotados con control
  encendido. Vacío omite el predicado e incluye ambos modos según los demás
  filtros. El umbral se compara en la unidad de cada producto.
- Mantener borrador y filtro aplicado, chip removible y retorno a página uno
  al aplicar, quitar o limpiar. **Limpiar filtros** restaura la actividad en
  **Activo**. Tabla y tarjetas móviles muestran el saldo controlado o `—`,
  diferenciando un cero real. Reutilizar el mismo predicado en la exportación
  nativa cuando se exporte el resultado filtrado.

### Integridad y transición

- Añadir `track_stock` apagado a los productos existentes y preservar sus
  saldos. El antiguo `has_stock` expresa disponibilidad manual y carece de
  equivalencia con el control numérico. Antes del corte, revisar los productos
  activos antes marcados como no disponibles o desconocidos. Con la nueva
  regla pasan a ser vendibles con el control apagado. La decisión de
  inactivarlos o habilitar control con saldo real corresponde al operador.
- Bloquear filas de producto en orden estable por ID, en la misma
  transacción que ventas o confirmaciones OCR y con alcance por negocio.
  En venta, validar todas las partidas antes de descontar. Guardar saldo,
  versión, venta, partidas, evento y recibo juntos. Registrar cantidad
  descontada y saldos antes/después en el evento nuevo para poder verificar el
  efecto. Reusar la clave idempotente y recuperar el recibo antes de tocar
  productos. Los flujos de ajuste y descuento usan la misma revisión de
  producto. Cambiar saldo o switch incrementa `version`; un carrito
  obsoleto vuelve a revisión incluso si todavía hay unidades suficientes.
- Inventariar y migrar consumidores de disponibilidad y de saldo entero en
  POS, Productos, Overview, historial, CSV, REST y las lecturas/reportes de
  NodiaAI. El contrato previo `stock_lteq` conserva su semántica durante la
  transición. Incluir exportación CSV, cargas masivas y proyecciones con
  schemas cerrados en la revisión de compatibilidad. Los registros y recibos
  históricos conservan su interpretación. `product_logs.has_stock` queda
  como evidencia de la clasificación anterior. Los nuevos snapshots
  distinguen control y cantidad. NodiaAI conserva ventas y reportes de solo
  lectura, según §26. Los contratos de lectura que cambien de semántica o
  acepten decimales requieren revisión coordinada de schemas y contexto.
- Separar migración aditiva, activación comercial y retiro de
  `products.has_stock`. Ensayar la conversión de los saldos y snapshots a
  decimales entre la primera migración y la activación. Antes de activar,
  comprobar compatibilidad entre Server, Client y pestañas anteriores de
  la PWA. Un ejecutor viejo con
  capacidad de confirmar ventas impediría garantizar el descuento. Bloquear o
  drenar esos escritores antes del corte, y conservar una recuperación que
  preserve saldos, eventos y recibos después del primer descuento. Retirar
  la columna cuando el código desplegado y las vías de recuperación dejen de
  depender de ella. [Plan99 de despliegue](99-production-deployment-and-cicd-plan.md).
- El Client nuevo restaura carritos guardados antes de esta versión. Al
  registrar observaciones de stock utiliza un campo adicional en el carrito
  local. Después de activar, recuperar esos carritos con un Client que
  conozca el campo. El parser de versiones anteriores es estricto.

### Checklist para implementar

- [x] **Modelo y compatibilidad local.** Implementar anulación comercial sin
  reposición y reactivación con revisión del saldo. Inventariar los consumidores de `has_stock`, el saldo entero,
  el resumen de disponibilidad y las rutas de confirmación. Ensayar la
  migración aditiva sobre PostgreSQL aislado con saldos legados, activos e
  inactivos, logs y recibos.
- [x] **Server.** Implementar las reglas comunes, descuento transaccional,
  revisión y ajustes OCR. Probar saldo exacto a cero, límites, fracciones,
  dos cajas con la última unidad, venta frente a suma/reemplazo OCR,
  reversión de toda la transacción al fallar una línea, aislamiento por
  negocio y recuperación del commit sin un segundo descuento o suma.
- [x] **Client.** Reutilizar el modal de Producto también desde POS, añadir
  columna, switch y modos OCR, y el filtro de Productos. Probar apagado,
  encendido, borrador conservado ante error, cero, vacío, cambio de vínculo,
  revisión tras conflicto y filtro combinado con búsqueda y actividad. Validar
  escritorio y móvil, teclado y tacto, estados de carga y traducciones ES/EN.
- [ ] **Corte operativo.** Medir el impacto de conversión en tabla y locks
  con volumen representativo. Revisar catálogo legado, coordinar la activación
  de Server y Client, y verificar actualizaciones de pestañas PWA y plan de
  recuperación. Registrar evidencia por entorno antes de retirar la columna.

### Implementación y verificación local

- La migración `1794030000000` amplía Productos e Historial y convierte los
  saldos a `numeric` con restricciones de escala y rango. Conserva el saldo
  histórico y mantiene `has_stock` como clasificación de compatibilidad. Su
  reversión rechaza balances decimales, metadatos de seguimiento y descuentos
  auditados. El nuevo Client opera con `track_stock`. Los productos activos
  legados con disponibilidad anterior negativa o desconocida requieren revisión
  al activar esta versión. [Migración](../../nodia-server/src/migrations/1794030000000-TrackProductStock.ts).
- Los dos caminos de confirmación POS usan los mismos saldos bloqueados y
  almacenan el descuento en el evento junto al recibo. Las lecturas de
  Productos e Historial de NodiaAI pasan a revisión 4, con el saldo decimal y
  la marca de control, y conservan el significado histórico de la clasificación
  anterior. Las capacidades de ventas siguen siendo de solo lectura. El filtro
  de stock máximo es nativo de Productos.
- Las integraciones de ventas y Facturas OCR usaron PostgreSQL 16 aislado
  y peticiones autenticadas sintéticas. Cubren rollback, concurrencia,
  recuperación por la misma clave, descuento exacto, sumar y reemplazar desde
  OCR y filtro con cero. La confirmación OCR usó almacenamiento sintético.
  [Ventas](../../nodia-server/test/business-sales.integration.mjs) ·
  [Facturas OCR](../../nodia-server/test/business-cash-invoice.integration.mjs) ·
  [Migración y precios](../../nodia-server/test/business-pricing-ocr.integration.mjs).
- Chromium comprobó el formulario de alta y el saldo decimal en escritorio
  (1280 px, español) y móvil (390 px, inglés), y el filtro por cero en el
  listado de escritorio, con transporte sintético. Las pruebas focales de
  Client cubrieron también conservar el saldo actualizado si sólo se edita
  otro campo tras un conflicto y reintentar la misma confirmación OCR.

## 48. Cabecera de Negocios, búsqueda de Productos y rediseño del POS — 2026-11-25

- El nombre del negocio queda como título alineado a la izquierda y sustituye
  al breadcrumb del detalle. El control que abre y cierra la información se
  integra en el extremo derecho de la navegación principal, después de las
  pestañas visibles o junto al selector de sección en móvil. Conserva la
  sección activa y el foco al alternar. Este ajuste es de presentación y
  navegación dentro del mismo negocio.
- El buscador del listado de Productos recibe el foco al entrar, cuando el
  campo está habilitado. `q.catalog_search` busca en nombre, alias, código de
  factura o código de barras en una operación OR, antes de paginar y dentro
  del ámbito autorizado. La exportación de la vista reutiliza ese criterio.
  El modal de filtros retira el nombre y los buscadores de códigos. Conserva
  los selectores de presencia, los demás criterios y sus valores iniciales.
  El parámetro `q.search` de POS y vinculación OCR conserva el contrato de
  §38. [Impacto en conocimiento de Negocios](../nodia-ai/knowledge/businesses/README.md#cabecera-y-búsqueda-del-catálogo--2026-11-25).
- El usuario validó el diseño del POS y pidió implementarlo. En escritorio
  ancho, la interfaz apila los carritos abiertos a la izquierda, muestra el
  título activo encima del lector y ubica **Nueva venta** encima del cobro
  compacto a la derecha. En móvil, los carritos preceden al lector y el
  cobro se muestra debajo en la misma página. Esta presentación sustituye el
  selector de panel del corte móvil de §25. Las acciones y los medios de pago
  usan colores de la paleta, etiquetas, iconos y una marca de selección.
  La tarjeta selecciona el carrito en toda su superficie. La X es una acción
  independiente de cierre y pide confirmación cuando hay productos por descartar.
- Cada fila ofrece `−`, cantidad editable y `+`. Agregar desde el catálogo,
  lector o alta de producto lleva la fila al inicio y muestra el comienzo de
  la lista. Volver a agregar un producto incrementa la misma fila. Ajustar su
  cantidad conserva su posición. El orden se guarda con el borrador, y la
  lista tiene desplazamiento vertical propio con pista transparente.
  La confirmación, los recibos y la revisión de stock conservan sus contratos.
  [Ficha de ventas locales](../nodia-ai/knowledge/businesses/features/multi-sale-workspace.md#distribución-y-orden-del-carrito--2026-11-25).

Chromium verificó apertura y cierre de la cabecera con teclado, foco al
entrar y volver a Productos, los cuatro campos de búsqueda y la adaptación
móvil con datos sintéticos. La integración HTTP con PostgreSQL 16 aislado
verificó las coincidencias antes de contar y paginar, el alcance de los
filtros, los códigos con ceros y los comodines literales. Las compilaciones
locales de Client y Server pasaron.

En el POS, Chromium verificó escaneo, reescaneo, selección desde el buscador
con carga circular, cambio de cantidad, scroll transparente, recuperación de
carritos y vistas entre 320 y 1600 px, con transporte sintético. Las pruebas
de Client cubrieron además el alta desde el lector, el orden después de
revisar catálogo y el contraste del cobro en los dos modos de Nodia.

### Anotaciones visuales del cobro en POS

En Punto de venta, el título del negocio queda disponible para lectores de
pantalla y se retira del flujo visual. Las demás pestañas conservan su
encabezado. El panel se ensancha en escritorio y muestra **Total** como
etiqueta. En escritorio, el panel puede llegar a 26 rem. Desde 23 rem de
ancho del panel, **Total** y su importe usan 32 y 42 px, los medios de pago
tienen etiquetas de 20 px e iconos de 32 px, y **Confirmar venta** mide al
menos 68 px. Los medios se apilan si el panel tiene menos de 21 rem de
ancho. El seleccionado conserva su icono y se destaca con fondo sólido,
una marca y la etiqueta **Seleccionado**. Se refuerzan los bordes y el
contorno de foco de los botones. **Confirmar venta** usa un fondo neutro de
alto contraste. **Efectivo** es la selección inicial de una venta nueva.
El cambio es de presentación del POS nativo y conserva los contratos de
negocio y el contexto publicado de NodiaAI.

### Filas compactas del carrito

Cuando el listado tiene ancho suficiente, cada producto ocupa una sola fila
con miniatura, nombre y precio unitario a la izquierda. Los botones `−` y `+`,
la cantidad editable, el subtotal y la X quedan alineados a la derecha.
En pantallas estrechas, con texto ampliado o al editar el precio, la fila
se organiza en bloques. Los controles conservan un área táctil de 44 px.
La lista mantiene su desplazamiento vertical propio con pista transparente.

## 49. Pagos combinados y total filtrado en Ventas — 2026-11-25

El diseño aprobado ubica Estado, Medio de pago y Desde/Hasta en **Filtro**,
con **Todos los medios de pago** como valor inicial. Tarjeta agrupa el
nuevo código y débito/crédito históricos. **Fecha** conserva la hora de
Santiago. El listado retira la columna **Venta** y conserva el detalle.
**Total filtrado** suma los importes nominales de todas las filas que
coinciden con la búsqueda y los filtros. El resumen comercial mantiene su
agregación de transacciones confirmadas.

El POS inicia en **Efectivo**, con **Combinar pagos** apagado. Efectivo
ocupa dos posiciones y el Total tiene 12 px de margen vertical a cada
lado. Apagar el switch vuelve a Efectivo. Con dos o tres medios elegidos,
**Confirmar venta** abre el diálogo de montos. El reparto exige pesos
enteros positivos y suma exacta. Volver y los fallos conservan el carrito y
los importes ingresados mientras el contexto del carrito sigue vigente.

El checkout confirma un carrito y asignaciones por medio en una sola
transacción con stock, evento y recibo. Anular desde una fila de Ventas
aplica a toda la transacción. La impresión y los reportes usan el carrito
completo. El repin técnico de las lecturas reutiliza el esquema firmado
`sales-read/3`. Conserva los cuerpos aprobados y no registra herramientas
nuevas. [ADR124](../architecture/decisions/ADR-121-combined-sale-payments.md) ·
[Ficha candidata](../nodia-ai/knowledge/businesses/features/combined-sale-payments.md).

En el detalle del POS, **Pagos combinados** usa peso 700 y tamaño de
24 px. A partir de 23 rem de ancho del panel de cobro, usa 26 px.

Al editar el precio de una línea, la miniatura, el nombre, el stock, la
cantidad y el subtotal quedan en el resumen del producto. El editor se
ubica debajo e identifica las acciones **Aplicar a esta venta**,
**Guardar en catálogo** y **Cancelar**. Desde 42 rem de ancho del listado,
con el tamaño de texto normal, el campo y las acciones caben en una fila.
En contenedores estrechos se apilan. Cancelar o pulsar Escape devuelve el
foco a **Editar precio**. La evaluación de impacto en el contexto de
NodiaAI clasifica estos cambios como presentación y foco de Client.

### Verificación local

- PostgreSQL 16 y Nest compilado pasaron 39 comprobaciones. Se ejercieron
  la migración y su reversión antes del primer uso, el reparto concurrente
  con la misma clave, el rechazo de montos inválidos, el descuento único
  de stock, la anulación completa, el total entre páginas y la validación
  de la proyección de NodiaAI contra el esquema de lectura firmado.
- El navegador interno registró una compra sintética de $18.900 con
  Efectivo $5.000, Tarjeta $10.000 y Transferencia $3.900. El modal bloqueó
  un exceso y conservó los montos al volver. Ventas mostró tres filas,
  $77.100 en el conjunto y $34.000 en Tarjeta, incluidos dos pagos
  históricos. El detalle de Tarjeta conservó el total original de $18.900.
- Client, API, PostgreSQL y Redis quedaron activos para revisión con un
  negocio y una cuenta sintéticos. La aceptación por entorno queda
  pendiente.

## 50. Edición y vinculación de productos del OCR — 2026-11-28

En **Detalle de la factura detectada**, Categoría de egreso comparte
altura y alineación con el folio, el monto, la fecha y el adjunto. Las
acciones de ayuda y alta rápida se sitúan junto al selector y cada una
conserva su propio control de 44 px. Todas las secciones de Negocios
usan la cabecera compacta que inició Punto de venta. El nombre se
mantiene como encabezado accesible y la navegación conserva el acceso
a la información del negocio.

**Editar producto extraído** organiza identificación, costos, precios
y controles de estado. Permite editar código de barras, unidad de
medida, proveedor y precio alternativo con su activación. El código de
factura o proveedor sigue siendo un campo independiente. La elección de
proveedor del producto es independiente del proveedor de la factura.

**Vincular con un producto existente** compara los valores del producto
observado con los del borrador y permite incluir los campos anteriores y
el estado activo. El importe alternativo y su activación se eligen
juntos. Un campo sin propuesta queda sin selección. Preparar la
actualización conserva el ID y la revisión que la persona revisó.
Guardar la factura confirma el conjunto por la vía nativa.

Los campos opcionales omitidos conservan sus valores en las
actualizaciones. Un alta sin proveedor conserva la herencia del
proveedor de la factura. El borrador distingue entre omitir y quitar
un valor permitido. Cambiar la unidad de medida de un producto cuyo
stock seguirá controlado requiere confirmar el saldo de reemplazo
desde la tabla. La cantidad facturada sigue separada de ese saldo.
Este corte amplía la confirmación nativa y mantiene las capacidades
publicadas de NodiaAI. [Ficha candidata](../nodia-ai/knowledge/businesses/features/product-price-calculator-and-invoice-binding.md).

### Verificación local

- Chromium con respuestas sintéticas recorrió Productos, simuló una
  extracción, editó sus campos y preparó una vinculación. A 1480 px,
  los cinco controles del resumen tuvieron la misma coordenada vertical
  y altura de 44 px. El diálogo reabrió a 390 px con el código de barras
  ingresado y sin desbordamiento del documento. Se capturaron el resumen,
  los dos diálogos, la cabecera y los estados de acceso y sesión.
- Nest compilado y PostgreSQL 16 aislado comprobaron alcance por
  negocio, unicidad de código de barras, proveedor omitido y explícito,
  precio alternativo, cambio de unidad con saldo de reemplazo,
  idempotencia y reversión atómica del conjunto. Pasaron 545 pruebas
  de Productos, Facturas y Caja.
- Pasaron 145 pruebas focalizadas de OCR y 52 de navegación, sesión y
  cabecera. Dos casos de la corrida amplia de Client se repitieron
  individualmente y pasaron. Tipado, lint y compilación local pasaron.
- Se actualizaron seis huellas técnicas de `product.service.ts`.
  El registro conserva los demás valores, esquemas, cuerpos aprobados y
  capacidades. El compilador valida 48 documentos y 50 fragmentos.

## 51. Confirmación OCR, ventas con stock cero y reglas de precios — 2026-11-29

### Quitar una fila de Facturas OCR

La acción **Quitar** abre una confirmación que identifica el producto. Cancelar
conserva la fila y el resto del borrador. Confirmar quita únicamente la fila
seleccionada de la revisión actual. El catálogo y el archivo se rigen por sus
flujos habituales.

### Alta y confirmación POS con stock cero

Esta decisión actualiza los valores iniciales y la condición de venta de §47.
Las altas de Productos, CSV, Facturas OCR y registro desde POS empiezan con
**Usar stock** activo, saldo 0 y **Permitir ventas con stock 0** apagado.
Las altas con saldo explícito y válido pueden incorporar ese saldo. En OCR
el saldo observado de un producto nuevo parte de cero. Quien revisa decide
si aplica la cantidad propuesta en [§61](#61-stock-inicial-desde-la-factura-ocr--2026-12-07).
Los productos existentes conservan su control y saldo y empiezan con el
permiso nuevo apagado.

El permiso `allow_zero_stock_sales` se edita en el producto y se aplica
cuando usa stock. POS permite seleccionar, escanear y cobrar el producto con
saldo cero o una cantidad superior al disponible. Al confirmar, el descuento
se limita al saldo real y nunca produce un número negativo. No se cambia la
versión del producto si el saldo ya estaba en cero. Con el permiso apagado,
se conserva el límite por stock disponible. La confirmación comparte el lock,
la transacción y la recuperación por recibo de §47. El carrito local conserva
el saldo observado y el permiso al recargar. La anulación sigue siendo
comercial y no repone inventario automáticamente.

[ADR120](../architecture/decisions/ADR-120-optional-product-stock.md) ·
[Ficha de stock](../nodia-ai/knowledge/businesses/features/product-stock-tracking.md).

### Actualización de precios entre productos

La acción **Actualizar otro producto** abre el editor desde Productos o
Facturas OCR. La regla identifica un destino distinto del mismo negocio,
selecciona precio de venta, costo sin impuesto o costo con impuesto y divide
cada campo seleccionado por el divisor. El divisor predeterminado es 1 y
debe ser finito y mayor que 0. Los importes conservan el redondeo del catálogo.
La venta sin IVA requiere un campo y una fuente fiscal propios antes de
incorporarse como opción.

Productos guarda la regla para próximas actualizaciones. Guardar sólo la
configuración no cambia los precios del destino. Al cambiar un precio
seleccionado del origen, el flujo nativo muestra y valida el destino revisado
y actualiza ambos productos dentro de la misma transacción. Cada precio
seleccionado usa su campo homólogo en el origen.

OCR permite elegir por separado la vigencia del destino y campos y la del
divisor. Ambas decisiones se conservan en el borrador hasta la confirmación
final. Se puede guardar un divisor para próximas facturas aunque el destino
se use sólo para esta factura. Un producto nuevo puede guardar la regla al
crearse. Los códigos de barra y los códigos del proveedor pertenecen a cada
producto y mantienen su identidad.

Las escrituras revisan versiones, negocio y destino. Las actualizaciones
derivadas son de un salto. Una colisión entre filas o cambios concurrentes
rechaza la operación completa y permite revisar el borrador. La huella del recibo OCR incorpora la intención exacta y permite recuperar
la confirmación sin repetir efectos.

[ADR124](../architecture/decisions/ADR-124-product-price-update-rules.md) ·
[Ficha candidata de precios](../nodia-ai/knowledge/businesses/features/product-price-calculator-and-invoice-binding.md#reglas-de-precios-entre-productos).


La edición permanente desde el precio de una línea POS muestra el destino
y el valor calculado antes de confirmar. La importación CSV admite
`price_update_target_expected_version` como columna opcional para revisar
el destino de una regla vigente. Una versión ausente o antigua rechaza
la actualización que afectaría al destino.

Las propuestas históricas de NodiaAI conservan el alcance de su confirmación.
Un cambio que requiera actualizar otro producto se deriva a revisión nativa.


La [verificación local](../evidence/product-price-rules-and-zero-stock-20261129.md)
registra las comprobaciones de Client, Server y PostgreSQL. Las migraciones
están aplicadas en la base local. La aceptación y adopción en otros entornos
quedan pendientes.

## 52. División de precios por fila OCR — 2026-11-30

Este apartado registra el primer corte. [§53](#53-división-ocr-guardada-por-producto--2026-11-30)
amplía la vigencia de la división a próximas facturas.

En **Negocios → Market → Productos**, el menú de cada fila de la revisión
de Facturas OCR ofrece dividir los precios del producto, por ejemplo para
obtener el precio por unidad a partir de una caja. El diálogo permite elegir
costo neto, costo con impuestos y precio de venta, con una vista previa de los
importes resultantes. El divisor comienza en 1 y debe ser finito y mayor que
cero. Los costos se redondean al peso entero y la venta a la decena más
cercana, según las reglas del catálogo.

**Guardar** aplica los importes seleccionados al borrador y muestra una
marca de división en la fila. Cambiar el divisor vuelve a calcular desde
los importes base. Volver a 1 restaura esos importes y quita la marca.
Cancelar conserva el borrador previo. El ajuste pertenece a la factura
en revisión. La confirmación comercial aplica los importes al catálogo y
conserva el costo base de la línea, las cantidades y el total de la factura.
Al dividir el costo neto, la confirmación incluye `line_cost_divisor`.
Server comprueba que el costo de catálogo corresponde al costo base de la
línea dividido y redondeado al peso. Los comandos previos que omiten el campo
siguen exigiendo el mismo costo neto en ambos lugares. La adopción de este
corte requiere el Server compatible antes de habilitar el Client nuevo.

Si la fila está vinculada manualmente, la división se ofrece para los
precios incluidos en la revisión del vínculo. Editar manualmente un precio
sustituye la división de ese campo. Si un precio ajustado alimenta la regla
**Actualizar otro producto** de §51, el destino y sus nuevos valores deben
revisarse de nuevo antes de confirmar.

En Codex se calculó la división equivalente desde los importes base y se
revisaron los resultados antes de incorporarlos como referencia en QA.
Facturas OCR sigue esa secuencia dentro de la tabla después de la
extracción. La edición y la vista previa funcionan localmente, y el catálogo
se escribe con la confirmación comercial existente.

En la barra de análisis, la etiqueta **Método de conexión** usa puntos
suspensivos si el espacio resulta insuficiente. El selector conserva el nombre
completo accesible y la alineación con los demás controles. La evaluación de
este ajuste visual abarca legibilidad y navegación por teclado.

[Caso NEG-17](../QA/Negocios.md#casos) ·
[Ficha candidata de precios](../nodia-ai/knowledge/businesses/features/product-price-calculator-and-invoice-binding.md#división-de-precios-por-fila-ocr--2026-11-30).

**Verificación local.** Edge, Firefox y WebKit completaron un borrador de dos
filas con una respuesta OCR sintética. Se comprobaron el divisor inicial 1,
la actualización ÷12 → ÷6, Cancelar, la restauración con 1 y el modal a
320 px. El comando del navegador pasó por el validador compilado de Server.
Para la línea de CLP 12.000 × 2, éste conservó costo y cantidad de compra y
aceptó los precios de catálogo CLP 1.000, 1.190 y 1.550. Rechazó un costo
modificado de CLP 1.001. La división conservó la otra fila e hizo cero
peticiones adicionales de análisis. La etiqueta de conexión se comprobó
en los tres motores a 320, 768 y 1280 px, en ES/EN, con lectura del nombre
completo por teclado y puntero.

La integración HTTP con Nest y PostgreSQL 16 desechable pasó 13
comprobaciones. Para una línea de CLP 300 y cantidad 1,25, guardó costo de
catálogo CLP 25 y preservó la línea. Rechazó un importe incoherente con 400
antes de subir el archivo. Repitió el mismo recibo con 201 y rechazó con 409
el uso de la misma clave con otro divisor que producía el mismo importe.
Pasaron los builds, el tipado, 3.768 pruebas de Client en 479 archivos y
109 pruebas focales de Server. La ronda utilizó datos sintéticos y quedó
en la rama local.

## 53. División OCR guardada por producto — 2026-11-30

La división del producto guarda el divisor y la selección de costo
neto, costo con impuestos o venta. Para una nueva factura, el
importador recupera la preferencia del producto reconocido por código
dentro del mismo negocio o del producto elegido al confirmar un vínculo
manual. En un vínculo manual sólo divide los campos de precio incluidos
en la revisión. Si cambia el destino, el importador utiliza la
preferencia del producto elegido y recalcula desde los importes base de
esa factura. La fila muestra los importes propuestos y la marca del
divisor. Si falta un importe seleccionado o el cálculo queda fuera de
rango, la fila conserva los importes base y pide revisar el ajuste antes
de confirmar.

En **Dividir precios de la fila**, **Recordar para próximas facturas**
está marcado al abrir. **Guardar** cambia la fila en el borrador.
Al confirmar la factura, el importador guarda la preferencia en el
producto, incluso si se crea durante esa confirmación. Desmarcar
**Recordar para próximas facturas** limita el cambio a la factura
actual y conserva la preferencia de catálogo. Guardar con divisor **1**
y el control marcado restaura los importes base y elimina la preferencia
al confirmar. Cancelar el diálogo conserva el estado anterior de la
fila. Abandonar el borrador conserva la preferencia que ya existía.

La preferencia `ocr_price_division` pertenece al producto identificado
por su ID y negocio. En el comando de confirmación, el objeto contiene
`divisor` finito, positivo y distinto de 1 y `fields` con una selección
no vacía y sin repetidos entre `cost_price`, `cost_price_tax` y
`sale_price`. Omitir la propiedad conserva el valor actual y enviarla
como `null` lo elimina. Los productos históricos parten sin
preferencia. La escritura forma parte de la misma confirmación y
recibo, con la revisión y autoridad del producto.

La división sigue las reglas de redondeo de §52. El costo base de
compra, las cantidades y el total se conservan en la factura. El
catálogo recibe los importes revisados. **Actualizar otro producto**
conserva su destino, divisor y revisión propios. La preferencia de
esta fila se aplica en la revisión nativa después de obtener el OCR.
La referencia en Codex es revisar el cálculo y la identidad del
producto antes de aplicarlo. En Facturas OCR, esa revisión ocurre
dentro del borrador sin un nuevo despacho al proveedor.

[Caso NEG-18](../QA/Negocios.md#casos) ·
[Ficha candidata](../nodia-ai/knowledge/businesses/features/product-price-calculator-and-invoice-binding.md#división-ocr-guardada-por-producto--2026-11-30).

**Verificación local.** Las pruebas de Client comprobaron la marca y los
importes en una nueva extracción antes de abrir el modal, el cambio de
producto durante el vínculo manual, la edición para una sola factura y
la advertencia ante un divisor guardado que dejaría el importe fuera de
rango. Un recorrido con Edge y transporte sintético confirmó CLP 1.200 ÷ 12
en la primera factura. Al abrir otra página con un monto de CLP 2.400,
el importador propuso CLP 200 automáticamente. Una excepción de ÷6
conservó la preferencia ÷12. Al confirmar con 1, la siguiente factura
mostró el importe original. Hubo un análisis por factura. Edge también
verificó la casilla y la ayuda del diálogo a 320 px en español y 1280 px
en inglés. En Nest con PostgreSQL 16 desechable, 14
comprobaciones HTTP verificaron guardar, leer en catálogo y por ID,
conservar al omitir la propiedad, borrar con revisión vigente y rechazar
una revisión o intención de recibo incompatible. Pasaron el build de
Client, 3.773 pruebas de Client en 479 archivos, 193 pruebas focales de
Server y nueve comprobaciones adicionales de precios y compatibilidad
con datos legados. Se utilizaron datos sintéticos.

La migración aditiva `1794180000000` incorpora la preferencia en
Productos y su historial. La publicación requiere aplicar la migración y
adoptar Server antes de Client. Una reversión de código conserva las
columnas. El descenso de la migración se bloquea si se perdería alguna
preferencia o su historial.

## 54. Configurar la división OCR desde Productos — 2026-11-30

La acción del catálogo se llama **Configurar ajustes OCR** desde [§56](#56-multiplicador-de-cantidad-para-stock-desde-ocr--2026-12-05).

En **Negocios → Market → Productos**, el menú de acciones de la fila o
tarjeta móvil ofrece **Configurar división OCR**. El diálogo abre con la
preferencia vigente de ese producto. El valor inicial es **1** cuando el
producto carece de preferencia. La persona puede indicar un divisor
finito mayor que cero y elegir el costo neto, el costo con impuestos o
el precio de venta. Para un divisor distinto de 1 se requiere al menos
un campo. Guardar con **1** elimina la preferencia.

**Guardar** desde el catálogo actualiza únicamente la preferencia mediante
`PUT /api/v1/products/:id` con `expected_version`. Se aplica la autoridad
actual de edición sobre ese producto y negocio. El guardado conserva los
precios de catálogo, el stock y la regla **Actualizar otro producto**.
Los fallos de guardado muestran el motivo y conservan el borrador del
diálogo para revisión. El operador puede revisar la preferencia tras recargar
y verificar su aplicación al procesar la siguiente factura.

La lista del OCR conserva **Dividir precios de la fila** y la casilla
**Recordar para próximas facturas**. En esa entrada, el cambio primero
actualiza el borrador de la factura. Si se marca la casilla, la preferencia
forma parte de la confirmación transaccional de §53. Ambas entradas usan
`ocr_price_division` del mismo producto y la migración `1794180000000`.
El catálogo configura un cálculo para futuras revisiones. Facturas OCR
aplica el cálculo a sus importes base después de la extracción. La edición
corresponde a Negocios con sesión y acceso de escritura al producto.

[Caso NEG-19](../QA/Negocios.md#casos) ·
[Ficha candidata](../nodia-ai/knowledge/businesses/features/product-price-calculator-and-invoice-binding.md#configurar-la-división-ocr-desde-productos--2026-11-30).

**Verificación local.** Edge con transporte sintético guardó ÷12 desde
Productos a 1280 px. Entró al OCR desde el menú de Productos y un costo
extraído de CLP 2.400 apareció como CLP 200 y con su marca en la fila.
A 390 px, el menú de la tarjeta abrió la preferencia guardada y permitió
retirarla con 1. Se ejecutó un solo análisis, al abrir la factura.
El test de Client confirmó que un error de guardado deja el modal y su
borrador disponibles para reintentar.

Pasaron 237 pruebas focales de Server y 15 escenarios HTTP de Nest con
PostgreSQL 16 desechable. La prueba de catálogo comprobó autoridad,
control de versión, persistencia, historial y eliminación con `null`.
El comando de configuración conservó los precios, el stock y la regla
vinculada. Pasaron 3.775 pruebas de Client en 479 archivos, el tipado,
la compilación de Client y del Server de producción y la verificación
del conocimiento.

## 55. Historial de cambios desde Productos — 2026-12-01

En **Negocios → Market → Productos**, elegir **Ver historial** en el menú
de una fila o tarjeta móvil abre un panel a la derecha con el nombre del
producto seleccionado. Los registros aparecen del más reciente al más antiguo,
agrupados por día en `America/Santiago`. El panel indica la hora de cada evento
y permite consultar registros anteriores por páginas.

El panel muestra los valores registrados y presenta **Antes** y **Después**
cuando existen instantáneas comparables para el campo. Los registros antiguos
o incompletos conservan sólo los datos disponibles. Un campo sin evidencia
histórica suficiente se distingue de un valor registrado como cero o sin
asignar. El historial refleja lo que se registró sobre el producto. Los
movimientos de inventario y las ventas tienen sus propias fuentes.

Con sesión se consulta `GET /api/v1/product-logs` con el ID del producto
seleccionado y la autorización de Negocios. En modo demo se consultan
los registros de ese producto en IndexedDB. El panel muestra la carga
inicial, informa si no hay historial y permite reintentar si falla la
lectura. Se cierra con el control visible o con Escape y devuelve el foco
al botón del menú que lo abrió.

El acceso desde la tabla añade una consulta nativa. Los contratos de Server
y las lecturas publicadas en NodiaAI mantienen su alcance.

[Caso NEG-20 y variante NEG-DEMO-08](../QA/Negocios.md#casos) ·
[Ficha candidata del panel](../nodia-ai/knowledge/businesses/features/product-history-panel.md).

### 55.1 Verificación local

Edge recorrió la entrada de Negocios con transporte sintético, un perfil de
prueba con rol `super_admin` y 22 registros de un producto. En escritorio
se comprobó la apertura con teclado, el orden de los días a ambos lados
de medianoche en Santiago, el stock 5 → 0, la carga de la página 2 y el
foco de regreso al botón de acciones al cerrar con Escape. Un 503 inicial
mostró el estado de error y el reintento recuperó la cronología. El segundo
producto mostró el estado vacío, con su propia consulta. Se verificaron
1440 px en español y oscuro, y 390 y 320 px en inglés y claro.

En el modo demo local se creó un producto con código `00042` y precio
CLP 1.800. Tras editar el precio a CLP 2.300 y recargar, el panel recuperó
el alta y la comparación desde IndexedDB. La recarga y apertura observadas
hicieron cero solicitudes a `/api/v1/`. Se usó un origen local aislado.

Client pasó el tipado y la compilación, lint y la suite de 3.799 pruebas
en 486 archivos. Se repitieron 31 pruebas focalizadas del catálogo y de
la consulta de historial con el código final. `knowledge:check` conservó
48 documentos y 50 fragmentos publicados.

## 56. Multiplicador de cantidad para stock desde OCR — 2026-12-05

**Ajustar precios y stock** en la revisión de una fila de Facturas OCR incorpora
un multiplicador de cantidad para el stock. El factor inicial es **1**
si el producto carece de una preferencia.
El diálogo muestra la cantidad original y las unidades resultantes junto
a **Multiplicar cantidad por**. El divisor y los campos de precio se
configuran de forma independiente.
Con 4 kg y cuatro paquetes de 250 g por kilo, el factor 4 propone 16
unidades para stock.
Si el costo neto por kilo es CLP 2.400, el divisor 4 conserva la regla de
precios y propone CLP 600 por unidad. La factura conserva la cantidad de
compra, el costo base y su total.

Al guardar el diálogo se actualiza el borrador. Al cambiar el factor se
recalcula desde la cantidad original de la línea. El campo **Stock** conserva
**Sumar** y **Reemplazar**. Editar o borrar la cantidad en ese campo sustituye
el cálculo para la factura actual. La cantidad se valida sin redondeo con
hasta tres decimales y entre 0 y 2.147.483.647, junto con la validación del
saldo resultante. Si el cálculo de un factor guardado queda fuera de rango
o excede la precisión, la fila pide revisar la cantidad. Con el control de
stock apagado se puede guardar el factor para después.

El factor recordado se reutiliza al reconocer el mismo producto en una
factura posterior o al elegirlo mediante el vínculo manual. Cambiar el
vínculo toma la configuración del destino elegido.
**Recordar el multiplicador para próximas facturas** es independiente de
la opción del divisor.
Desmarcarla limita el cambio a la factura actual. Confirmar el factor **1**
con la opción marcada elimina la preferencia. **Configurar ajustes OCR**
en Productos permite guardar ambas preferencias para futuras facturas con
la edición versionada del catálogo.

El catálogo guarda `ocr_stock_multiplier` por producto y negocio y registra
la preferencia en su historial. Un valor persistido debe ser finito, positivo
y distinto de 1. Omitir el campo conserva la preferencia y `null` la elimina.
La [migración aditiva `1794240000000`](../../nodia-server/src/migrations/1794240000000-RememberProductOcrStockMultiplier.ts) inicializa las filas históricas sin
preferencia. En la confirmación nativa se envía `line_stock_multiplier` si
la cantidad de `stock_action` proviene del cálculo automático. Server
comprueba exactamente el producto de la cantidad de la factura y el factor,
valida el stock y guarda el ajuste y la preferencia con la factura y su
recibo. El reenvío de la misma intención recupera el recibo original.

En Codex se ingresaron los datos explícitos de la compra y se verificaron
los dos cálculos por separado. La compra de 4 propuso 16 con factor 4 y 8
al cambiar a factor 2. Aplicar el factor 4 al segundo ejemplo de 2,5 dio 10.
Nodia presenta el cálculo sobre la fila real después de la extracción y
guarda el factor con la confirmación comercial.

[Caso NEG-26](../QA/Negocios.md#casos) ·
[Ficha candidata](../nodia-ai/knowledge/businesses/features/product-stock-tracking.md#multiplicador-de-cantidad-para-stock-desde-ocr--2026-12-05).

**Verificación local.** Edge recorrió el importador con una cuenta sintética
`super_admin` y un transporte simulado. En español, a 1440 px, verificó
4 × 4 = 16, costo de CLP 600 con el divisor 4, cancelación y retorno de foco.
En inglés y tema oscuro, a 320 px, verificó la recuperación del factor 4,
la propuesta de 10 para 2,5 kg, la validación de precisión y un reemplazo
temporal por 5. La tarjeta móvil de Productos, a 390 px, permitió retirar
el multiplicador conservando la preferencia de precios y el saldo. Los
ajustes usaron las dos respuestas OCR de prueba obtenidas al analizar los
archivos. Las dos confirmaciones y la edición de catálogo se observaron
en el transporte del navegador.

Nest con PostgreSQL 16 aislado verificó el ingreso de las 16 unidades,
el costo de catálogo de CLP 600, la cantidad de factura de 4 y el total
de CLP 9.600 en factura y egreso. La segunda confirmación reutilizó el
factor y sumó 10. También pasaron la recuperación del mismo recibo sin
duplicar el stock, el rechazo de una cantidad incompatible, el historial,
la actualización desde datos históricos y la secuencia completa de 100
migraciones en una base vacía. Pasaron los builds, lint, 3.858 pruebas de
Client y 6.935 pruebas de Server, con una omitida en Server.
Para adoptar el cambio, aplicar la migración y desplegar Server antes de Client.

## 57. Conflictos de código de barras y recuperación del borrador OCR — 2026-12-05

### Códigos duplicados en la revisión

La revisión de Facturas OCR identifica la fila cuyo código se enviaría y
muestra el código de barras tal como se revisó, incluidos los ceros iniciales.
Si el código pertenece a otro producto del mismo negocio, el aviso muestra
su nombre e ID y su fila cuando ese producto aparece en el borrador.
Si la coincidencia está sólo en la factura, se identifica la otra fila. La comparación de códigos
es exacta. Incluye productos activos e inactivos del mismo negocio. Un
código asociado al propio producto vinculado es válido para esa fila.

Cuando hay datos de proveedor, el aviso muestra su ID en la fila afectada y
en el producto u otra fila que coincide. Un proveedor explícitamente vacío se
muestra como **Sin proveedor asignado**. Si falta el dato se muestra **ID del
proveedor no disponible**. Al resolver el proveedor de la fila, se considera
lo que se va a enviar, la configuración del producto vinculado y, en un alta
sin proveedor explícito, el proveedor de la factura.

La revisión bloquea la confirmación de un duplicado detectado. SQL vuelve a
validar la unicidad en la confirmación. Si el Server devuelve `409` con
`product:barcode_conflict`, se vuelve a consultar el catálogo para mostrar el
propietario actual. Si la nueva consulta carece de datos suficientes, la
pantalla mantiene el aviso de rechazo y pide revisar los códigos. La persona
puede corregir el código o revisar el vínculo del producto.

### Buscar el proveedor de un conflicto

En **Negocios → Market → Proveedores**, el buscador existente filtra por
parte del nombre o por ID exacto. El filtro nativo `q.search` usa la cadena
del ID tal como se muestra, siempre que represente un `bigint` positivo
válido. Un término que coincide con el nombre de otro proveedor también
aparece en el resultado. La consulta aplica el negocio, el filtro de
actividad y la paginación del listado. En demo, buscar usa la coincidencia
exacta del UUID local o una parte del nombre.

### Retomar la factura en la misma pestaña

Este apartado registra el primer corte en memoria. La recuperación con
recarga se define en [§58](#58-recuperar-la-revisión-ocr-al-recargar--2026-12-05).

Antes de enviar el POST, Client guarda en memoria el archivo original, el
proveedor, las filas editadas, el folio, la fecha, el total, la categoría y
la intención de confirmación. Si se usa **Volver al catálogo** con un
conflicto detectado antes de enviar, conserva la revisión para consultar
el proveedor o el producto. Los cambios posteriores a un rechazo
definitivo se guardan también en la revisión en memoria.

Al volver al importador con la misma cuenta, sesión y negocio, la persona
puede elegir **Retomar borrador** o **Descartar borrador**. Retomar una
intención pendiente consulta primero su recibo por GET. Si el recibo está
confirmado, se recupera el resultado y se limpia el borrador. Ante un
resultado incierto, **Reenviar misma solicitud** reutiliza exactamente el
comando, el archivo y la clave originales, cuando el estado lo permite.
Un rechazo definitivo vuelve a habilitar la revisión. La siguiente
confirmación que el usuario haga después de corregir usa una clave nueva.
Descartar una intención pendiente requiere otra confirmación y elimina
la copia local en memoria. El recibo conserva su estado en Server.

En este corte, el borrador se conservaba al navegar dentro de la sesión en
el mismo documento. La recuperación de un recibo sigue el contrato de
[Plan109 §6.4](109-business-cash-ledger-plan.md#64-recibos-archivos-y-orden-de-locks).

En el recorrido equivalente de Codex se conservó una fila sintética con
código `00042`, se cotejó su propietario exacto y se consultó el estado de
una intención de ejemplo antes de decidir un reenvío. Nodia presenta las
referencias del conflicto en la revisión y usa el recibo de la
confirmación comercial para decidir cómo continuar. Ambos pasos se hacen
después de la extracción.

[Casos NEG-27 a NEG-29](../QA/Negocios.md#casos) ·
[Ficha candidata](../nodia-ai/knowledge/businesses/features/product-price-calculator-and-invoice-binding.md#conflictos-de-código-de-barras-y-recuperación-del-borrador-ocr--2026-12-05).

**Verificación local.** Edge a 1440 px mostró la fila afectada, el código
con ceros iniciales y el proveedor del producto titular tras un conflicto
concurrente simulado. Proveedores encontró el ID completo
`9007199254740993` en el negocio de prueba. A 390 px, el importador
recuperó el PDF, el folio y la fila editada tras un 503. La secuencia fue
consulta del recibo, reenvío explícito con el mismo comando y archivo
byte a byte, y recuperación del comprobante. Tras descartar un rechazo
definitivo, la siguiente apertura mostró el importador limpio.

La prueba aislada de ProviderService en PostgreSQL 16 verificó el filtro
por nombre o ID exacto, el ámbito, la actividad y la paginación. El
recorrido de navegador utilizó transporte y extracciones sintéticos.
Pasaron la compilación, lint, 3.871 pruebas de Client y 6.935 de Server,
con una omitida en Server.

## 58. Recuperar la revisión OCR al recargar — 2026-12-05

La recuperación de la revisión se amplía a la recarga del navegador en la
misma pestaña. Al terminar la extracción se guarda la revisión editable con
su archivo. Los cambios aceptados actualizan esa copia, incluidos proveedor,
folio, fecha, total, categoría, filas, vínculos, multiplicador, preferencias de
precios y opciones de stock. La revisión de conflictos y las correcciones
posteriores a un rechazo forman parte del borrador.

Al abrir de nuevo Facturas OCR, la sesión autenticada y el negocio autorizado
deben coincidir con el borrador. **Retomar borrador** restaura el archivo y
la revisión desde la copia local. Antes del POST de confirmación, la
revisión se guarda junto al comando exacto y su clave de solicitud. Para
retomar un envío pendiente se consulta el recibo por GET. Si ya se confirmó,
se recupera el resultado y se limpia la copia local. Cuando corresponde
reintentar, **Reenviar misma solicitud** usa los mismos bytes, comando y
clave por decisión del usuario. Si el rechazo fue definitivo, se conserva
la revisión para corregirla y la siguiente confirmación usa una clave nueva.

La copia se cifra con AES-GCM en IndexedDB. El secreto de la pestaña se
guarda en `sessionStorage` y se retira al terminar o cambiar la sesión.
La aplicación guarda un borrador por negocio en esa pestaña. Descartar
limpia la copia de archivo y revisión, y pide confirmación adicional si
hay un envío pendiente. El recibo queda disponible en la consulta
autorizada de Server. Si falla el almacenamiento del navegador, la
revisión sigue disponible en memoria y un aviso informa que esta copia
dura hasta que se recargue la página.

Al retomar una tarea en Codex se recuperó en el mismo harness la revisión
sintética del turno anterior y se leyó su recibo de ejemplo antes de decidir
el reenvío. En Nodia, la revisión y el archivo de factura se recuperan de la copia
cifrada. El recibo comercial se consulta con la sesión vigente.
El cálculo y la recuperación ocurren sobre la extracción ya revisada.

[ADR129 propuesto](../architecture/decisions/ADR-129-encrypted-ocr-invoice-draft.md) ·
[Plan109 §6.4](109-business-cash-ledger-plan.md#64-recibos-archivos-y-orden-de-locks) ·
[Caso NEG-29](../QA/Negocios.md#casos) ·
[Ficha candidata](../nodia-ai/knowledge/businesses/features/product-price-calculator-and-invoice-binding.md#recuperar-la-revisión-ocr-al-recargar--2026-12-05).

**Verificación local.** Edge usó IndexedDB y Web Crypto del navegador.
A 1440 px, una recarga antes de confirmar conservó el PDF, el folio y la
fila editada. A 390 px, otra recarga tras un 503 recuperó la intención.
Se consultó el recibo antes de reenviar y se comprobó el mismo comando,
clave y PDF byte a byte. Con un 503 posterior al registro simulado, retomar
recuperó el recibo confirmado mediante GET. El borrador confirmado y el
descartado dejaron de ofrecerse en otra recarga. El análisis y el transporte
usaron datos sintéticos.

Las pruebas focales comprobaron el aislamiento por sesión y negocio, el
descarte con almacenamiento bloqueado y el rechazo de datos alterados.

## 59. Ajustes de la revisión OCR y del detalle de Negocios — 2026-12-07

La carga de proveedores comerciales del OCR tiene un aviso visible junto
al selector. La búsqueda del proveedor sigue acotada al negocio y a su
elegibilidad para OCR. Mientras llegan los resultados se conserva la
selección vigente y se inhabilita el control que depende de ellos.

La columna **Stock** se alinea a la izquierda y muestra la cantidad del
borrador. Para productos nuevos, la cantidad inicial se rige por
[§61](#61-stock-inicial-desde-la-factura-ocr--2026-12-07).
La tabla, **Ajustar precios y stock** y **Editar fila** comparten esa
cantidad. Aplicar un editor actualiza la fila y cancelar conserva el
valor anterior. La cantidad facturada conserva su valor y el ajuste de
stock se incorpora al confirmar la factura. Los modos sumar y reemplazar
y el multiplicador de cantidad siguen las reglas de §47 y §56.

El menú de la fila ofrece este orden cuando las acciones están disponibles.

1. **Editar fila**
2. **Ajustar precios y stock**
3. **Actualizar otro producto**
4. **Vincular con un producto existente**
5. **Quitar fila de la lista**

El detalle expandido muestra el nombre a la izquierda de **Activo** o
**Inactivo**. En pantallas estrechas se permite ajustar la línea. El
encabezado accesible identifica el negocio también al colapsar sus datos.

Se retira la pestaña **Reportes** de Negocios y sus lecturas nativas
`GET /businesses/:businessId/sales/reports/summary` y
`GET /businesses/:businessId/sales/reports/top-products`. Un enlace
antiguo a la pestaña abre **Overview / Resumen**. El historial de
**Ventas**, los indicadores de Overview y las fuentes de lectura de
NodiaAI siguen disponibles según su contrato.

El buscador compartido aplica el término a los 650 ms de la última
edición. El texto se ve al escribir y la acción de limpiar aplica el
cambio de inmediato. El historial de conversaciones usa la misma espera
para consultar y mantiene su validación inmediata.
[Guía de Client](../../nodia-client/DESIGN.md) ·
[Ficha de stock](../nodia-ai/knowledge/businesses/features/product-stock-tracking.md) ·
[QA de Negocios](../QA/Negocios.md#casos).

### Verificación local

- En el navegador interno, el caso sintético de Productos emitió una
  consulta por el código completo. La prueba con temporizador comprobó
  el umbral de 650 ms desde la última tecla.
- La revisión OCR con proveedores demorados mostró el aviso,
  abrió un borrador sintético y presentó las cinco acciones en orden.
  El ajuste de 0 a 7 se vio en la fila, **Editar fila** abrió con 7 y
  guardó 3. Cancelar conservó 3 y aplicar cero dejó el campo en 0. El
  importe de stock de la fila vinculada se mantuvo en 4. Fue una
  comprobación de revisión local con facturas y transporte de prueba.
  Pasaron los 61 casos del importador de Client, incluido el reintento
  del mismo comando tras una confirmación incierta.
- La posición del nombre a la izquierda del estado se comprobó a 320
  y 1280 px con un nombre largo. Al cerrar, el detalle quedó colapsado.
  El enlace antiguo a Reportes mostró Overview con Ventas visible.
- Nest compilado y PostgreSQL 16 aislado devolvieron 404 en ambas
  rutas retiradas y 200 en el historial de Ventas. La integración
  verificó también los flujos de POS, pagos, comprobantes y anulación.

## 60. Ayudas en los menús de Productos y OCR — 2026-12-07

Los menús **Administrar productos**, **Descargar CSV**, las acciones de
cada producto y las de cada fila tras leer una factura incluyen un icono
de información. Las explicaciones están en español e inglés y describen
qué permite hacer cada opción con palabras de uso cotidiano.

El icono muestra la ayuda al pasar el puntero o al tocarlo. Las flechas
recorren el menú y muestran la explicación de la opción enfocada. El
lector de pantalla recibe esa explicación como descripción de la opción.
Elegir el nombre de la opción ejecuta la acción habitual.
[QA de Negocios](../QA/Negocios.md#casos) ·
[Ficha de precios y facturas](../nodia-ai/knowledge/businesses/features/product-price-calculator-and-invoice-binding.md#ayudas-para-elegir-una-acción--2026-12-07).

En Chromium local se usaron datos sintéticos y un borrador de factura.
A 1280 px se comprobaron el puntero, las flechas, el retorno de foco con
Escape y el formulario para vincular productos. A 320 px, el toque
alternó la ayuda, el texto quedó fuera de las opciones y el historial se
abrió al elegir su nombre.

## 61. Stock inicial desde la factura OCR — 2026-12-07

La columna **Stock** muestra en el campo editable la cantidad extraída
desde que aparece un producto nuevo con control de stock. Su saldo
observado es cero y la cantidad propuesta se suma al confirmar la factura.
El factor configurado para el producto o para la fila se aplica a esa
propuesta. Una línea con 4 kg y factor 4 muestra 16 en **Stock** y guarda
4 como cantidad de la factura.

Cambiar el modo a **Reemplazar** conserva la cantidad propuesta o editada.
El campo se puede editar en la tabla, en **Editar fila** y en **Ajustar
precios y stock**. Borrar el valor omite el ajuste y escribir cero lo fija
explícitamente. Se aplican la precisión y los límites de [§56](#56-multiplicador-de-cantidad-para-stock-desde-ocr--2026-12-05).

Al recuperar un borrador editable, el marcador anterior de alta sin
edición vuelve a la propuesta automática. Una confirmación pendiente
conserva el ajuste de stock de su comando original y reusa el recibo.
[Ficha de stock](../nodia-ai/knowledge/businesses/features/product-stock-tracking.md) ·
[QA de Negocios](../QA/Negocios.md#casos).

En Chromium local se abrió una revisión sintética. La tabla mostró 6
para una fila nueva, 12 para otra con cantidad 3 y factor 4, cero al fijar
un ajuste manual, y 10 para 2,5 con factor 4 guardado en el catálogo.
**Editar fila** conservó la cantidad de factura 3 junto al stock 12.

## 62. Guardado de productos por fila en OCR — 2026-12-16

La revisión del importador de Productos permite guardar cada fila verde
tras una confirmación. El alta o edición aplica los valores revisados de
esa fila, incluido el ajuste de stock de [§61](#61-stock-inicial-desde-la-factura-ocr--2026-12-07).
Al guardar desde un borrador, el producto sale de la tabla y de su avance
persistido. Si era la última fila persistida, el borrador se retira.
Los campos documentales y el egreso se gestionan en el registro manual
de **Facturas**. Esta solicitud actualiza la confirmación nativa descrita en
las secciones anteriores. [Plan122](122-invoice-ocr-manual-drafts-plan.md#guardar-productos-por-fila).

## 63. Modo punto de venta

Junto al título de la venta, **Modo punto de venta** amplía el área de
trabajo en demo y con sesión. Oculta la cabecera y las pestañas del
negocio, la barra superior y la navegación de la aplicación. **Salir del
modo punto de venta** restaura la navegación desde el mismo botón.
El lector, la venta activa, sus partidas y el cobro siguen disponibles
durante la transición. El modo se restablece al salir de Punto de venta.

La evaluación de impacto en NodiaAI clasifica el cambio como presentación
local del POS manual. [QA de Negocios](../QA/Negocios.md#casos).

Edge local con un negocio demo verificó la ocultación y el retorno de la
navegación a 1440 × 900 y 390 × 844. En escritorio, el área principal pasó
de 1168 a 1440 px y el botón conservó el foco al alternar con Enter.
En móvil, el documento mantuvo el ancho de 390 px. El lector conservó
`000123` en ambas vistas. Las pruebas de `SalesWorkspace` verificaron el
carrito, el foco y el restablecimiento al volver desde Ventas.

La entrada autenticada con sesión sintética también pasó en Edge local
con ES claro y EN oscuro a 1440 × 900, ES oscuro a 390 × 844 y EN claro
a 320 × 568. Los controles recuperaron la navegación al salir con Enter
en escritorio y toque emulado en móvil. El lector, una partida y el cobro
se conservaron. El ancho disponible pasó de 1168 a 1440 px en escritorio
y coincidió con la ventana en móvil. Se registraron cero escrituras HTTP,
peticiones externas y errores de ejecución.

# Ficha de producto, publicación y galería

> Plan del 2026-12-02. Prototipo entregado. PD-02 a PD-06 verificadas en la rama de trabajo.
> Base del relevamiento: `origin/development` en `a9bc571af`.

[Abrir prototipo navegable](product-detail-mockup.html) · [Ficha funcional candidata](../../nodia-ai/knowledge/businesses/features/product-detail-and-publication.md) · [ADR de galería y commit](../../architecture/decisions/ADR-126-product-detail-gallery-commit.md) · [ADR de revisión editorial](../../architecture/decisions/ADR-127-product-publication-revision.md)

## 1. Objetivo y alcance

Dar a Productos una ficha privada de estilo CMS desde Negocios → Market → Productos. La ficha reúne identidad, precios, inventario, estado y hasta diez imágenes por producto. Permite editar en el lugar, revisar un borrador en vista previa y guardar explícitamente. Mantiene las acciones por producto que ya ofrece el catálogo.

`is_publish` reserva una decisión editorial para el futuro ecommerce. El campo se guarda en el producto desde esta entrega. La tienda, su criterio final de visibilidad, la sincronización, los canales públicos y la publicación de imágenes son entregas futuras. Se conservan filtros, reglas comerciales, tickets y permisos actuales de POS. El alcance inicial corresponde a Negocios autenticados. La demo de navegador conserva sus rutas y datos locales.

## 2. Punto de partida comprobado en la rama

| Área | Contrato actual y punto de entrada |
| --- | --- |
| Producto | [Entidad Product](../../../nodia-server/src/product/entities/product.entity.ts) con ID bigint textual, ámbito por negocio, `version`, `is_active`, información comercial y `image` singular decorada. El recurso carece de `is_publish`. [DTOs](../../../nodia-server/src/product/dto) y [servicio](../../../nodia-server/src/product/product.service.ts) gobiernan alta, cambios, normalización y snapshots. |
| Catálogo web | [ProductsTab](../../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/ProductsTab.tsx) ofrece edición, historial, división OCR, regla de precios, activación/inactivación y visor de imagen. [ProductModal](../../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductModal/ProductModal.tsx) también se usa en el alta POS. [Router](../../../nodia-client/src/routes/index.tsx) monta `/business/:id` y `?section=products` se selecciona en BusinessDetail. |
| Acceso | [ADR081](../../architecture/decisions/ADR-081-module-access-and-business-data-scope.md) permite acceso de catálogo a propietarios y colaboradores asignados. [GET de producto existente](../../../nodia-server/src/product/product.controller.ts) aplica ese ámbito. La nueva ficha requiere un subconjunto de actores. El recurso no guarda un propietario por producto, por lo que se usa `Business.owner_id`. |
| Fotos | [ProductImage](../../../nodia-server/src/product-image/entities/product-image.entity.ts) usa almacenamiento privado, reserva, carga y finalización recuperables, y una única fila `is_current` por producto. El [caso de uso](../../../nodia-server/src/product-image/use-case/manage-product-image.use-case.ts) firma URLs temporales y su worker recupera o limpia intentos fuera de uso. El listado, los lectores POS y el visor dependen de la imagen singular. |
| OCR de facturas | [ProductInvoiceImport](../../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/ProductInvoiceImport.tsx) edita filas del borrador. [Constructor Client](../../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/invoiceOcrConfirmation.ts) y [parser Server](../../../nodia-server/src/product/ocr-confirmation-products.ts) distinguen alta, coincidencia y vínculo manual. La confirmación comercial asocia producto, factura, historial y egreso. |
| Historial | [Plan94 §55](../../mvp/94-business-point-of-sale-and-product-refactor.md#55-historial-de-cambios-desde-productos--2026-12-01) documenta el historial por producto y su compatibilidad con compras históricas. Las acciones de precios conservan las revisiones, precondiciones y confirmaciones de [Plan94 §§51–54](../../mvp/94-business-point-of-sale-and-product-refactor.md#51-confirmación-ocr-ventas-con-stock-cero-y-reglas-de-precios--2026-11-29). |

## 3. Publicación y actividad

| Operación | Contrato propuesto |
| --- | --- |
| Crear | Cada producto nuevo empieza con `is_publish=false`. El alta manual muestra **Publicado** apagado y deshabilitado junto a **Activo**, con el texto «El producto se crea en prepublicación. Podrás publicarlo después de guardarlo». Incluye el alta desde POS por el formulario compartido. Bulk/CSV y altas OCR usan el mismo estado inicial. Server admite omisión o `false` donde se exponga el campo de alta y rechaza `true`, `null`, números y cadenas. La creación sigue usando sus requisitos actuales. |
| Editar producto existente | **Publicado** activable junto a **Activo** en el modal y en la futura ficha. Guardar explícitamente admite `true` o `false`. Omitir conserva el valor. Los controles muestran el valor confirmado al reabrir. Guardar publicación exige `expected_version` y `expected_publication_version` vigentes. Un valor idéntico no produce una nueva entrada por publicación. |
| Etiquetas y ayuda | `false` se presenta como **Prepublicación** y `true` como **Publicado**. Icono de información con nombre accesible, accionable con teclado y tacto. Texto «Marca el producto para el futuro ecommerce. El estado de publicación no afecta las ventas en POS». En inglés, **Unpublished** y **Published**. |
| Editar fila OCR · PD-03 | Fila nueva muestra Prepublicación y el control bloqueado. Fila existente toma el valor confirmado y la revisión editorial del destino desde el catálogo. **Aplicar** sólo actualiza el borrador. Cancelar conserva la fila, y vincular otro producto descarta el cambio editorial del destino anterior. Confirmar factura comprueba el estado revisado y aplica los cambios válidos en la misma transacción comercial. |
| Uso posterior | Guardar el flag sólo actualiza datos y auditoría de Negocios. No lleva productos ni medios a un destino externo en esta etapa. La activación/inactivación conserva el flag. La integración futura deberá definir su propia autorización y elegibilidad, además del uso de esta marca. |

Se conserva el ámbito de las ediciones existentes de Productos y Facturas OCR, incluido el colaborador autorizado por Negocios. El requisito de propietario o `super_admin` se aplica a la ficha nueva y sus operaciones propias. La validación comercial de POS continúa con actividad, catálogo, precios y stock. Probar las cuatro combinaciones de actividad/publicación para verificarlo.

La [migración PD-02](../../../nodia-server/src/migrations/1794210000000-AddProductPublication.ts) agrega `publication_version=1` junto al booleano. Una edición exclusivamente editorial incrementa sólo esa revisión y registra la transición sin guardar los campos comerciales del formulario. Un carrito abierto sigue confirmando con la versión comercial original. Las peticiones nuevas obtienen la revisión editorial del producto. El guardado combinado protege ambos cambios dentro de la operación versionada. [ADR127](../../architecture/decisions/ADR-127-product-publication-revision.md).

En esta fase, mantener filtros y exportación CSV existentes. Si BulkUpdate hereda el nuevo campo por DTO, excluirlo de su contrato para evitar una publicación masiva implícita. En la auditoría de cambios, distinguir un cambio real de publicación de uno omitido. Los snapshots nuevos registran la marca donde corresponda. En snapshots históricos cuya forma carece del campo, la interfaz mantiene su procedencia y se abstiene de presentar un estado editorial histórico.

### Contrato de publicación en la confirmación OCR

- `POST /api/v1/invoices/ocr-confirmations` recibe `product.is_publish` en una coincidencia automática (`update`) o `changes.is_publish` en un vínculo revisado (`manual_match`). En ambos casos, `expected_publication_version` viaja junto a `expected_version` en la fila. El estado y la revisión editorial se envían juntos y sólo para una edición explícita. Un alta OCR omite ambos y persiste `false`.
- El parser valida booleanos estrictos, revisiones enteras válidas y el par completo. Cuando el campo se omite, la confirmación conserva el estado de publicación vigente y el comando normalizado mantiene la identidad de los recibos anteriores. Cambiar la marca o revisión en un reenvío con la misma clave produce conflicto de intención.
- La confirmación comprueba ambas revisiones bajo la misma transacción. Si una revisión es obsoleta, se conserva el borrador y el usuario vuelve a revisar el producto antes de confirmar con una nueva intención. Los campos incluidos en el vínculo manual se documentan en `selected_update_fields`. El importe, cantidad y costo facturados y el formato del recibo comercial conservan su contrato.
- Un vínculo manual cuyo único cambio al catálogo es publicación conserva la revisión comercial usada por POS. Si la fila trae cambios de stock, precios u otras opciones de catálogo, se conserva el versionado habitual de la confirmación OCR.

## 4. Ruta, autorización y contratos

- **Client** abre `/business/:businessId/products/:productId` desde el icono principal de la primera columna de la fila y desde **Ir al detalle del producto** en el menú de acciones. La tarjeta móvil ofrece los mismos accesos. Usa `renderModule(BUSINESS_ROUTE, …)`, una carga diferida y el destino canónico `/business` de [ADR092](../../architecture/decisions/ADR-092-stable-module-navigation-routes.md). Las dos entradas se muestran con autoridad informada por Server. Atrás conserva la vista anterior cuando parte del catálogo, incluidos filtros y página. El enlace directo tiene retorno seguro a `/business/:businessId?section=products`, sin aceptar una URL arbitraria del navegador. No crear módulos ni asignaciones nuevos.
- **Server** expone `GET /api/v1/businesses/:businessId/products/:productId/detail`. Devuelve `{ product, business, provider, images }` con una proyección explícita del producto, revisiones comercial y editorial, negocio y proveedor con ID y nombre, y `provider=null` si no existe un proveedor del mismo negocio. Los IDs bigint se mantienen como texto y el par de IDs debe pertenecer a la misma fila. Las respuestas de lectura llevan `Cache-Control: private, no-store`.
- Resolver primero sesión vigente y módulo Negocios para el dueño. Releer el propietario del negocio desde la base, con bypass de módulo y ámbito para `super_admin` activo según la autoridad común. Colaborador, ajeno, ID inexistente y par producto/negocio incorrecto obtienen una respuesta uniforme `404` tras el guard, sin proyección ni enlaces de medios. La falta de sesión conserva la respuesta de autenticación existente y la falta de módulo sigue la política HTTP común. Retirar el acceso impide nuevas lecturas, persistencia y renovación de URLs. Una URL firmada previamente emitida conserva su vencimiento existente.
- El Client actual solicita `GET …/detail?gallery=full` para recibir hasta diez imágenes listas y ordenadas. La lectura sin ese valor conserva la proyección de portada del Client anterior. Server firma sólo los medios solicitados por 300 segundos y relee sesión, módulo, propiedad, par de IDs y medios antes de responder. Un medio nuevo durante la firma, o un fallo del firmador, se trata como indisponibilidad temporal. La ficha se relee para renovar URLs.
- `PUT …/detail`, la consulta del recibo y las reservas, carga y observación de imágenes aplican la autoridad vigente de la ficha. Las acciones existentes conservan sus contratos de catálogo.
- Aislar las claves de TanStack por sesión, negocio y producto. Ante identidad distinta, cambio de negocio o denegación definitiva, retirar los datos y archivos locales de la ficha anterior. Un fallo transitorio conserva la edición de la sesión actual.

### Contratos de lectura, edición y medios

Rutas relativas al prefijo HTTP actual. `detalle` en esta tabla representa `/businesses/:businessId/products/:productId/detail`.

| Operación | Entrada | Resultado |
| --- | --- | --- |
| `GET detalle` | Negocio y producto, sesión vigente. Parámetro opcional `gallery=full`. | `images=[]` para ficha sin portada. La lectura predeterminada devuelve una portada como máximo. Al solicitar la galería completa se obtienen hasta diez imágenes ordenadas con ID, URL temporal, dimensiones, tipo y tamaño en bytes. La portada ocupa la posición 1. |
| `PUT detalle` | `request_key` UUID v4, `expected_version` entero positivo, `expected_publication_version` cuando se envía publicación, `changes?` con los campos editables y `image_ids?` con el orden final de UUID. Las relaciones y precios conservan las validaciones de producto. | `{request_key,status:"committed",result:{product_id,version,publication_version}}`. La UI relee la ficha autorizada. Una versión obsoleta o la misma intención con contenido distinto producen conflicto. |
| `GET detalle/changes/:intentId` | Misma autoridad, actor e IDs para recuperar la escritura. | El mismo recibo confirmado o `{request_key,status:"unconfirmed"}`. Consultar el estado no reenvía el comando ni renueva URLs. |
| `POST detalle/image-uploads`, `PUT detalle/image-uploads/:id/content`, `GET detalle/image-uploads/:id` | Reservar con `request_key` UUID v4 y `expected_product_version`, cargar un único archivo multipart `file`, y consultar el intento del producto y actor exactos. | ID y estado de la reserva. La URL sólo se entrega después de incorporar el medio mediante el guardado de la ficha. |

Los intentos de galería tienen `upload_purpose=gallery`. Los endpoints de portada rechazan esos intentos y los endpoints de galería comprueban actor, tipo y destino. La versión y el recibo pertenecen a la misma transacción.

## 5. Guía de interfaz y aceptación del mockup

### Entradas desde Productos

- En escritorio, la primera columna de cada fila contiene un enlace de icono con flecha hacia la derecha como acción principal. La expansión de la fila conserva su control independiente inmediatamente después. El nombre queda como dato de la fila. No convertir la fila completa en zona de navegación.
- El menú de acciones incorpora **Ir al detalle del producto**. Ambos accesos construyen el mismo destino con los IDs de la fila y respetan la misma autorización. En móvil, el icono ocupa el extremo izquierdo de la cabecera de la tarjeta y el menú sigue disponible.
- El enlace de icono tiene área activa de 44 × 44 px, foco visible, tooltip **Ir al detalle del producto** y nombre accesible **Ir al detalle de {nombre}**. Localizar textos en ES/EN. Al volver, restaurar filtros, página y foco del punto de entrada. Si el menú ya está cerrado, devolver el foco a su botón de apertura. Actualizar el encabezado, el skeleton y los `colSpan` al añadir la columna del icono.

### Estados de la ficha

| Estado | Presentación y acciones |
| --- | --- |
| Lectura | Cabecera con regreso a Productos, nombre, negocio/código, **Editar producto** y menú de acciones. Galería con portada, miniaturas, contador y espacio reservado. Paneles de estado, precio vigente/regular/oferta, costos, identidad, proveedor e inventario. Una cifra ausente se indica como tal y el cero se muestra con su valor real. |
| Edición | La misma ficha convierte campos compatibles en inputs. Usar schema y reglas compartidos con ProductModal para nombre, alias, código, barcode, proveedor, unidad, precios, oferta, stock y actividad. Reutilizar cálculo de precio vigente, reglas de cantidades y precio por unidad del dominio. Si la edición de actividad requiere confirmación, mostrarla dentro de la confirmación de guardado y mantener confirmación en la acción rápida. Mostrar **Cancelar**, **Vista previa** y **Guardar cambios**. Persistir campos modificados, no una copia ciega de toda la respuesta. |
| Imágenes | Gestionar altas múltiples, selección, orden, portada y retiro. Subir/Bajar y Hacer portada son operables por teclado y tacto. **Quitar** abre un modal de confirmación para la imagen seleccionada. Admitir cero imágenes y deshabilitar altas cuando lleguen a diez. Mostrar archivos rechazados individualmente y conservar los válidos. Las URLs de objetos locales se liberan al quitar, descartar, cambiar de sesión o cerrar definitivamente el editor. |
| Vista previa | Render de solo lectura del borrador, con estados, precios y orden/portada propuestos. Distinguirla de la ficha guardada con «Vista previa de cambios». **Volver a editar** conserva inputs, fotos y selección. Abrir vista previa no reserva, sube, persiste ni confirma. Guardar sigue las validaciones de edición. Si están implicados precios derivados en otro producto, mantener la revisión comercial existente y su versión objetivo antes de permitir el commit. |
| Salida | `isDirty` compara cambios efectivos de valores y orden/conjunto de imágenes. Cambiar la foto seleccionada o entrar en vista previa no vuelve sucia la ficha. Cancelar, volver, navegar a otro producto y Atrás de SPA muestran **Seguir editando** o **Descartar cambios** sólo si corresponde. Usar `useBlocker` para SPA y `beforeunload` únicamente con borrador sucio para recarga/cierre, con el aviso nativo que permita el navegador. Error, conflicto o respuesta incierta conservan el borrador. |
| Acciones existentes | **Ver historial** abre el drawer lateral derecho que usa la tabla. **Configurar división OCR**, **Regla de precios**, **Activar/Inactivar** y **Ampliar imagen** abren sus modales desde el detalle, sin cambiar de ruta. La edición principal ocurre en la ficha. Las acciones que mutan el producto se abren desde lectura para mantener una única sesión de edición. |

### Historial y modales desde el detalle

- Reutilizar [ProductHistoryDrawer](../../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductHistoryDrawer/ProductHistoryDrawer.tsx) y la consulta que usa la tabla. Si hace falta mover el componente a una ubicación común, conservar sus dos entradas con la misma presentación. El drawer abre a la derecha, ocupa el ancho disponible en móvil, encabeza con el nombre del producto y muestra la cronología por día (`America/Santiago`), con hora, tipo de evento y valores **Antes** y **Después** cuando existan. Conserva paginación, estados de carga, vacío y error, y retorno de foco al cerrar.
- En PD-05, **Editar producto** abre el editor en la ficha, con la validación de campos compartida con el modal de Productos. El catálogo conserva su diálogo y la recuperación de cargas iniciadas en él. **Configurar división OCR** y **Regla de precios** conservan sus diálogos, **Activar/Inactivar** usa `ConfirmDialog` y **Ampliar imagen** abre un visor. La ficha mantiene un solo diálogo o drawer activo a la vez.
- En edición, **Quitar** abre `ConfirmDialog` con «¿Quitar esta imagen?», el nombre de la imagen y los botones **Cancelar** y **Quitar imagen**. El foco inicial va a **Cancelar**. Cancelar y Escape devuelven el foco a **Quitar** y conservan la foto, la selección y todos los cambios de la ficha. Confirmar quita sólo la imagen identificada en el borrador. Si era la portada, la siguiente pasa a ser principal. Elegir la miniatura que ocupa el lugar retirado, la anterior si era la última o **Añadir imágenes** si la galería queda vacía. El resto de la edición sigue abierto. El cambio se aplica al producto al pulsar **Guardar cambios**. Reservar «¿Descartar los cambios?» para abandonar la edición completa.

La vista real usa el layout, MUI, Emotion, inputs compartidos, React Hook Form, Zod, Axios, TanStack Query y traducciones ES/EN. En escritorio dispone galería amplia y columna secundaria. Desde tablet se adapta al espacio y en móvil utiliza una sola columna, acciones táctiles y confirmaciones accesibles. Las pruebas cubren teclado, foco, tema claro/oscuro y nombres largos. Carga inicial con Boneyard, revalidación discreta, estados de vacío y error, y Sileo al resolver mutaciones con el error específico de Server si está disponible.

El prototipo HTML usa datos ficticios y memoria de la pestaña. Se abre desde el archivo junto a su WebP. Muestra lectura, edición, vista previa, descarte, gestor, alta en prepublicación y diálogo OCR. El historial y las acciones comerciales son representaciones de la entrada a sus editores.

Para la fotografía de prueba se usó el ImageGen integrado. El encargo pidió una cuadrícula 2×2 sin divisores del mismo envase verde pino mate de 250 g de Café Bosque Sur, con etiqueta crema y una silueta de los Andes. Las cuatro tomas corresponden a frente, tres cuartos, lateral con granos y acercamiento de la etiqueta. El fondo beige y la luz natural se mantienen entre tomas. El [WebP del prototipo](product-detail-mockup-coffee.webp) se conserva junto al HTML como recurso de diseño.

## 6. Persistencia de la galería y recuperación

Seguir el [ADR126](../../architecture/decisions/ADR-126-product-detail-gallery-commit.md). Reusar originales normalizados y su almacenamiento privado. La pertenencia se define por una posición `1..10` única por producto. Posición 1 es la portada y mantiene la proyección singular `image`. Reservas e intentos mantienen posición nula hasta aplicar el borrador. Asignar posición 1 solamente a la imagen histórica vigente y lista. Mantener las referencias y el estado de los intentos históricos.

Flujo al pulsar **Guardar cambios**:

1. Validar el borrador completo, determinar los campos efectivos y la lista final ordenada. Para imágenes locales, reservar y cargar cada archivo con identificador recuperable, actor y destino exactos. Reutilizar la normalización real de JPG, PNG y WebP, fuente hasta 8 MiB y las cotas de bordes, píxeles, peso de salida y decodificación de [ProductImageContent](../../../nodia-server/src/product-image/product-image-content.ts). Limitar la concurrencia de cargas y detener el commit si falta alguna. Conservar las reservas listas para recuperar un intento legítimo dentro de su vigencia.
2. Enviar un único comando de ficha con `expected_version`, campos de producto permitidos, ids de imágenes ordenados e identificador de intención. Incluir `expected_publication_version` si el comando incluye publicación. Se puede omitir la galería si se conservó intacta y una lista vacía significa retirar todas. Server comprueba idempotencia por actor, negocio, producto y hash del comando exacto antes de efectos. Validar unicidad, límite, pertenencia/estado del lote y que sólo se reclamen reservas vigentes listas del actor. Proteger producto, reservas/filas de medios y, cuando corresponda, destino de una regla de precios con el orden compartido de la aplicación.
3. Dentro de una transacción aplicar los campos, el estado de publicación, el orden, la portada, la auditoría y el recibo. La versión del producto avanza una vez si cambian los datos comerciales o la galería. La revisión editorial avanza una vez cuando cambia la publicación. Al retirar una foto, pasarla a limpieza sólo después de dejarla fuera de la galería con ese commit. Toda limpieza debe usar pertenencia efectiva y estado de reserva, no `is_current=false` por sí solo.
4. Al confirmar éxito, marcar limpio el borrador con la versión devuelta y revalidar detalle, catálogo, historial y las dependencias POS afectadas del mismo negocio. Ante conflicto, conservar el borrador y mostrar la versión actual para comparar y reaplicar los cambios elegidos. No repetir con otra versión automáticamente. Ante un resultado incierto, recuperar el recibo por intención exacta, sin recrear fotos ni cambiar de identificador de commit. Un cambio de contenido inicia una nueva intención revisada.

El visor antiguo puede seguir reemplazando o quitando la portada según su contrato mientras preserva las fotos secundarias. Retirar la portada promueve la siguiente. Con galería vacía, el siguiente alta se vuelve portada. El listado y POS conservan consulta por lote y URL de portada, sin leer ni firmar diez fotos por fila. Las miniaturas restantes se solicitan en el contexto de la ficha. La aplicación conserva el almacén, worker y política de entrega firmada actuales.

## 7. Etapas, proyectos y condiciones de cierre

| Etapa | Proyectos y trabajo | Criterio para avanzar |
| --- | --- | --- |
| **PD-01 · Diseño** | `docs/features/businesses`, ADR y ficha de conocimiento candidata. Prototipar detalle, galería, edición, vista previa, descarte, alta y OCR. | Prototipo navegable local entregado. Primer pendiente real: revisar jerarquía y secuencia de edición con el usuario. |
| **PD-02 · Publicación base** | `nodia-server`: booleano con valor inicial false, revisión editorial independiente, DTOs de alta/edición y auditoría. `nodia-client`: formulario compartido de Productos y alta POS, guardado editorial, historial y traducciones. | Los registros históricos y las altas quedan en false. Guardar true, false y omitido, rechazar entradas no booleanas y comprobar los cuatro estados sin regresión de POS. La actualización exclusiva de publicación conserva la revisión comercial, los precios, las reglas y el stock. |
| **PD-03 · Publicación en OCR** | Client: diálogo de edición, borrador, armado de comandos y vínculo manual. Server: parser y persistencia transaccional de confirmación. Enviar el campo en filas existentes si hubo un cambio explícito. | Confirmación, omisión, alta, recuperación, huella histórica y rechazo atómico por revisión obsoleta comprobados localmente. El microservicio OCR y sus proveedores conservan su contrato. [Evidencia](../../evidence/ocr-product-publication-pd03-20261202.md). |
| **PD-04 · Detalle privado y lectura** | Server: proyección, endpoint de lectura, política HTTP y autorización específica. Client: ruta lazy y guard de módulo, icono principal y enlace en menú desde tabla y tarjeta, retorno al catálogo, portada de lectura, drawer de historial compartido y modales existentes. | Propietario y `super_admin` autorizados. Colaborador, actor ajeno, recurso inexistente, ID cruzado, falta de módulo/sesión y revocación comprobados en HTTP local. [Evidencia de la ficha y controles](../../evidence/product-detail-pd04-20261202.md). |
| **PD-05 · Galería durable y edición** | Server: migración y backfill, almacenamiento, worker, portada compatible, PUT versionado y recibo. Client: editor, vista previa, carga múltiple, orden, retiro confirmado y salida protegida. | Límite de diez, portada, concurrencia, fallo de storage y recuperación comprobados en laboratorio. [Evidencia PD-05](../../evidence/product-detail-pd05-20261202.md). |
| **PD-06 · Integración y entrega** | `docs/QA/Negocios.md`, Client y Server. Ensayo de migración y reversión, compatibilidad de portada, regresión POS/OCR, navegación y reintento local. | Cierre de laboratorio con snapshot restaurado, Nest/PostgreSQL y Edge. La adopción compartida se registra por entorno según el procedimiento de corte. [Recibo PD-06](../../evidence/product-detail-pd06-20261202.md). |

Orden de dependencias: PD-01 → PD-02. PD-03 y PD-04 pueden avanzar en paralelo con ámbitos claros una vez fijado el contrato común. PD-05 depende de PD-04 y usa el campo de PD-02. PD-06 integra todo. Proyectos afectados: `nodia-client`, `nodia-server` y documentación. El storage y sus credenciales siguen el contrato existente.

## 8. Matriz mínima de verificación de la entrega

| Riesgo | Prueba exigida |
| --- | --- |
| Datos históricos | Migrar productos activos/inactivos y fotos vigentes, reservas y filas retiradas. Comparar conteos, portada, versión anterior, snapshots y todos los campos comerciales. Probar Client previo con el Server compatible. |
| POS y catálogo | Buscar, escanear, vender y emitir comprobante para activo en prepublicación y activo publicado con el mismo stock. Cubrir inactivos, ofertas, fracciones, stock cero y autoagregado al carrito desde alta POS. Comprobar imagen principal y ausencia de consultas de galería en el listado. |
| OCR | Crear, actualizar, vincular manualmente, revincular, cancelar y recuperar confirmación. Probar publicado histórico omitido y despublicación explícita. Ante versión obsoleta, conservar borrador y atomicidad de factura/egreso/producto. Usar fixture para el tramo comercial y la matriz IA de QA sólo si se solicita ejecutar extracción real. |
| Ficha y permisos | Dueño y `super_admin` pueden leer, guardar y renovar medios. Probar icono principal, menú y URL directa desde tabla y tarjetas. Al volver, verificar filtros, página y foco. La expansión de la fila sigue mostrando su contenido. Probar colaboradores y usuarios ajenos mediante pruebas de integración aisladas, además de sesión, módulo, cambio de propietario, revocación durante edición, ID cruzado y recuperación autorizada. El QA funcional del producto usa la cuenta activa `super_admin` según [suite](../../QA/Negocios.md). |
| Historial y modales | Abrir el historial del mismo producto desde la tabla y la ficha, comparar cronología y paginado, cerrar con el botón y Escape. Abrir los demás modales desde la ficha. Verificar retorno de foco, la misma ruta y conservación de campos ante errores. |
| Galería | Set vacío y máximo, orden/portada, nombre largo, archivo inválido, objeto ausente, versiones concurrentes, doble clic, reintento tras respuesta perdida, idempotencia con payload distinto, abandono y limpieza sin retirar fotos activas. Abrir **Quitar**, cancelar por botón y Escape, y confirmar sólo una imagen con otros cambios pendientes. Verificar portada y foco tras confirmar y que el guardado es el único punto de persistencia. Además, reemplazo/retiro de portada por la ruta singular. |
| UI | Escritorio 1440, tablet 768 y móvil 390/320, ES/EN, ambos temas, teclado y foco. Probar guardado, cancelar modal, salir/volver, recargar con borrador, deshacer hasta limpio, estado vacío y errores. Medir la carga de imágenes sólo en rutas afectadas y fallos de carga diferida con reintento local. |

El entregable inicial verifica el HTML con fotos ficticias. Los resultados de Nodia, roles, persistencia y POS figuran en el recibo de integración y las evidencias por etapa. El conocimiento candidato permanece fuera del catálogo publicado de NodiaAI.

### Verificación de PD-01

- Edge mediante Playwright con viewports de 1440, 768, 390 y 320 px. Lectura, edición y vista previa se mantuvieron sin scroll horizontal de página.
- En el prototipo se comprobó ayuda y retorno del foco, portada, prueba de una undécima imagen, galería vacía, publicación en alta y edición OCR simuladas, salida con borrador, retorno a editar y guardado local. El recorrido no emitió peticiones HTTP de mutación.
- Se comprobó el drawer de historial a la derecha en escritorio y a ancho completo en móvil, y la apertura de las demás acciones como modales. En el retiro de imágenes se comprobó Cancelar, Escape, retorno de foco y confirmación conservando nombre y publicación editados.
- Se comprobó que el icono de la primera columna y el menú abren la misma ficha. Enter activa el icono. La expansión de precios sigue disponible y volver restaura su estado y el foco. Se verificó el listado a 1440, 768 y 600 px, y la tarjeta a 390 y 320 px.
- El compilador de conocimiento validó la ficha de referencia como excluida del bundle publicado.

## 9. Corte y recuperación de la entrega

La unidad de corte de PD-06 abarca el Server, su worker de imágenes y el
Client. Ambos binarios de Server deben conocer la posición de galería
antes de aceptar secundarias. Usar el mecanismo de releases de Negocios
con backup verificable, mantenimiento, drenaje y un recibo por entorno.
[Procedimiento de producción](../../../ops/production/README.md) ·
[Orden de adopción y recuperación](../../mvp/99-production-deployment-and-cicd-plan.md).

1. Verificar la restauración de un snapshot aislado y registrar la base,
   la versión instalada y las operaciones de imagen pendientes. Drenar API
   y worker anteriores antes de aplicar las migraciones del candidato.
2. Aplicar la publicación base, el backfill de posición y la tabla de
   recibos en ese orden. Comprobar conteos, identidad de portada, intentos,
   revisiones comerciales y datos históricos antes de reabrir escrituras.
3. Arrancar API y worker del candidato, comprobar lectura del Client
   previo y activar el Client nuevo. El listado, POS y el Client anterior
   consumen sólo portada. La galería completa requiere la solicitud
   explícita del Client nuevo y conserva la autoridad de la ficha.
4. Confirmar los casos NEG-21 a NEG-24 con las interfaces disponibles en
   ese entorno, verificar recibos y retirar recursos de prueba. Registrar
   los componentes y el commit efectivos. [Suite Negocios](../../QA/Negocios.md).

Si el corte se interrumpe después de registrar una galería o un recibo,
mantener el esquema y usar un binario compatible con el orden de galería y
su limpieza. Las migraciones de reversión protegen la edición registrada.
Una restauración requiere un snapshot verificado y conciliación de cambios
posteriores al respaldo. [ADR126](../../architecture/decisions/ADR-126-product-detail-gallery-commit.md).

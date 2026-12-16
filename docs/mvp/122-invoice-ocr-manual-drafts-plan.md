# Borradores manuales de OCR de facturas

> El usuario aprobó el flujo del mockup el 2026-12-16 y pidió implementarlo desde development.
> Rama base `origin/development`, commit `753138d4a`. La adopción por entorno tiene su propia verificación.

## 1. Flujo propuesto

Entrada habitual: **Negocios → Productos → Crear / Actualizar productos desde Factura**.

| Momento | Diseño y comportamiento |
| --- | --- |
| Antes del análisis | **Cargar borrador** queda a la derecha en la barra de entrada. Abre los borradores de la cuenta en el negocio actual. La lista empieza por el último actualizado y permite buscar por nombre, folio o proveedor. Cada fila muestra el nombre, el proveedor y folio si existen, la fecha del último guardado y la cantidad de productos. Ofrece **Cargar** y **Eliminar**. |
| Tras una extracción exitosa | **Guardar borrador** aparece arriba a la derecha de la revisión, en la cabecera de la tabla. El diálogo pide un nombre editable, sugerido a partir del folio y proveedor disponibles. Si faltan, propone «Borrador de factura». Se guarda el archivo original y todo lo ya aplicado a la revisión, aunque queden campos por corregir. |
| Tras el primer guardado | La revisión sigue abierta y queda ligada al ID y versión devueltos por Server. El mismo botón pasa a **Actualizar borrador** y se habilita si la cabecera o las filas difieren de la versión guardada. Guardar o revertir todos los cambios vuelve a deshabilitarlo. La franja indica nombre, último guardado y estado. La **X** derecha oculta el aviso actual y conserva la revisión y su vínculo. Un cambio de estado o un nuevo guardado vuelve a mostrarlo. |
| Al cargar mientras se revisa | Si hay cambios sin guardar, el diálogo advierte antes de reemplazar la revisión. **Seguir revisando** permite guardarlos o actualizarlos. **Descartar cambios y cargar** deja intacta la última versión guardada y reemplaza la revisión sólo cuando llegan los datos del otro borrador. El archivo y la tabla se recuperan sin ejecutar OCR. |
| Al eliminar desde la lista | **Eliminar** abre una confirmación con el nombre del borrador y **Cancelar** recibe el foco inicial. Confirmar retira el borrador y su adjunto. Si se elimina el borrador abierto, la revisión sigue en la pestaña como avance sin guardar y puede guardarse como otro borrador. Un fallo mantiene la confirmación abierta y el borrador disponible para reintentar. |
| Al salir o empezar otro análisis | Si la revisión tiene cambios sin guardar, pedir confirmación antes de perderlos. Cancelar conserva la revisión. Salir conserva la última versión guardada. La recuperación exige pulsar **Cargar borrador**. |
| Al guardar definitivamente | **Guardar factura** conserva su rol principal. Confirma la revisión visible, incluidas las ediciones posteriores al último guardado de borrador. El éxito transaccional retira el borrador de la lista. Un rechazo conserva la revisión abierta. Un resultado incierto se consulta por recibo antes de permitir otro intento. |

**Decisiones propuestas.** Los borradores son personales dentro de cada negocio, incluso
cuando hay colaboradores con acceso al mismo catálogo. La primera versión permite nombres
repetidos: folio, proveedor y fecha ayudan a distinguirlos, y Server identifica cada
borrador por ID. Se propone un nombre de 1 a 100 caracteres después de recortar espacios.
El guardado y la actualización son manuales y en línea. En una caída antes del primer
guardado confirmado, la revisión sólo permanece en la pestaña abierta. Después de guardar,
la última versión confirmada se puede volver a cargar cuando el servicio esté disponible.

**Responsive.** En escritorio la acción queda alineada a la derecha de la cabecera. En
móvil ocupa el ancho disponible encima de la tabla y fuera de su scroll horizontal.
El selector agrupa **Cargar** y **Eliminar** en dos botones táctiles por tarjeta en móvil.
El diálogo de confirmación presenta sus acciones a ancho completo. Respetar el theme,
los espacios de PageContent y la barra inferior existentes.

**Mockup local.** Abrir `output/playwright/ocr-drafts/mockup.html` para probar el flujo
simulado. Capturas del mockup en el mismo directorio, fuera de Git por la política de
[evidencia](../evidence/README.md).

| Captura | Pantalla |
| --- | --- |
| `01-revision-ocr.png` | Guardar desde la cabecera de la revisión. |
| `02-nombrar-borrador.png` | Nombrar y guardar el avance. |
| `03-actualizar-borrador.png` | Retomar la edición y distinguir cambios pendientes. |
| `04-cargar-borrador-movil.png` | Buscar, cargar o eliminar un borrador desde la lista en 390 px. |
| `05-confirmar-eliminacion.png` | Confirmar la eliminación de un borrador por nombre. |
| `06-editar-producto-desde-fila.png` | Editar la fila inválida con foco en Código de barras y precios enteros. |

### Corrección de filas y precios

- En **Fila**, el punto verde identifica una fila válida. El punto rojo es un botón
  con el problema en su nombre accesible y una indicación visible junto al producto.
  Al activarlo, abre **Editar producto**, el mismo modal del menú **Acciones**.
  Llevar el foco al primer campo que requiere corrección. El ejemplo del mockup marca
  un código de barras esperado pero ausente y otro producto con alias pendiente.
  La ausencia de código de barras donde el contrato lo permite conserva su validez.
- Vincular los errores de validación a campos mediante códigos estructurados. El
  acceso directo abre el primer campo editable con problema en un orden estable.
  Si el problema corresponde al vínculo, a un dato externo o a una acción sin
  campo editable, enfocar el aviso del modal con el paso de corrección aplicable.
  Tras aplicar cambios se revalida la fila. El foco regresa al indicador o al menú
  de la misma fila si el indicador pasó a verde.
- Costo neto, costo con IVA, venta y oferta se muestran y guardan en pesos enteros.
  Al importar un importe monetario válido del proveedor, quitar la fracción antes
  de usarlo en la revisión. Por ejemplo, `1.250,90` queda en `1.250`. Aplicar la
  misma normalización a importes ingresados o pegados al salir del campo y al
  confirmar. Preservar el cero real, los valores faltantes y los límites de cada
  campo. Validar también en Server para evitar que una fracción entre por otra vía.
- La normalización se aplica a los precios de producto del OCR. Las cantidades,
  el porcentaje de IVA y los datos documentales, incluido el total de factura,
  conservan sus contratos. El precio de venta normal mantiene la regla comercial
  de [redondeo a decenas](94-business-point-of-sale-and-product-refactor.md#venta-normal-al-múltiplo-de10-más-cercano)
  al calcular o actualizar ese precio. Las divisiones calculadas conservan sus
  reglas vigentes. El original permite cotejar las cifras del proveedor.

### Aviso fijo de códigos de barras duplicados

El aviso ocupa el ancho de PageContent, desde el borde del sidenav hasta el
borde derecho. Queda visible al bajar por la tabla y su posición horizontal
es independiente del desplazamiento de las columnas. El primer conflicto
muestra el código, las filas y el proveedor asociado. **Ir a fila** lleva el
foco a la fila afectada por debajo de la franja. Cuando hay más conflictos,
el detalle ampliable conserva las referencias a proveedores y los accesos
individuales. Al resolver el último conflicto, la franja desaparece.

El cambio corresponde a presentación y navegación en el importador nativo.
[Ficha de contexto](../nodia-ai/knowledge/businesses/features/invoice-ocr-manual-drafts.md) ·
[NEG-34](../QA/Negocios.md#casos).

Validación local en Chromium con un borrador sintético de 30 filas. En
escritorio oscuro (1440 px), el aviso quedó fijo entre x=272 y x=1440,
alineado con el contenido. En móvil claro (390 px), ocupó el ancho del
contenido y la tabla conservó su desplazamiento horizontal. **Ir a fila 27**
dejó el foco visible debajo del aviso en ambos tamaños. Las capturas locales
quedaron en `output/playwright/ocr-alerta/`.

## 2. Punto de partida y referencia Codex

El importador [ProductInvoiceImport](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/ProductInvoiceImport.tsx)
mantiene el archivo, los datos de cabecera y las filas durante la sesión de revisión
del componente. Confirmar construye el comando de la revisión y envía el archivo
al caso de uso [SaveCashInvoice](../../nodia-server/src/invoice/use-case/save-cash-invoice.use-case.ts).
El recibo de la confirmación identifica el resultado comercial. [NEG-13](../QA/Negocios.md)
ya cubre su recuperación. El guardado manual de avance requiere un recurso propio.

Development ya incorpora el [diario cifrado de la pestaña](../architecture/decisions/ADR-129-encrypted-ocr-invoice-draft.md).
Sirve para recuperar el trabajo local y el comando pendiente con su recibo.
Los botones nuevos controlan las copias personales con nombre que guarda Server.
Al trabajar sobre una copia guardada, los cambios se publican en Server sólo al
pulsar **Actualizar borrador**. El diario técnico sigue registrando la intención exacta
al confirmar, incluida la identidad y la versión de esa copia.

Como referencia, la continuidad de un hilo de Codex recupera el trabajo previo al volver
al mismo hilo. Nodia aplicará esa continuidad a la revisión de una factura con puntos
de guardado explícitos. La diferencia visible es que cada actualización del borrador
requiere un clic y volver a la revisión requiere elegirla en **Cargar borrador**.
Reabrir sólo usa datos persistidos y sigue funcionando aunque la conexión o modelo de
IA original ya no esté disponible. Un nuevo análisis explícito conserva la selección
dinámica exacta y las reglas de admisión, presupuesto, inferencia y cierre del
[contrato vigente](ai-provider-feature-contract.md) y del
[plan91](91-ai-provider-onboarding-verification.md).

## 3. Datos, operaciones y garantías

### Estado que se recupera

- Nombre, ID, versión del recurso, versión de esquema, fecha de último guardado y
  ámbito de cuenta y negocio. El original se almacena en una tabla binaria privada
  de PostgreSQL una sola vez por borrador. La lista consulta únicamente metadatos.
  Se conservan su identidad, tipo validado, tamaño y hash. Se reutiliza el límite
  vigente de 10 MiB y la validación de archivo de Facturas.
- Proveedor comercial, folio, fecha civil, total, categoría de egreso, filas resultantes
  y su orden. Conservar altas y retiros, alias y su revisión, precios y divisiones,
  unidades, códigos, vinculaciones y sus versiones, campos seleccionados, stock y
  reglas de precios pendientes de aplicar. Guardar una instantánea tipada del estado
  aplicado a la tabla, independiente del estado de sus modales.
- Usar un esquema de borrador con límites explícitos de filas y bytes compatibles con
  la extracción admitida. Distinguir valores faltantes, cero y texto incompleto. Separar
  validación estructural del borrador de validación comercial al confirmar. Derivar
  avisos, errores y comparaciones al cargar. Las salidas de proveedor, credenciales,
  trazas, URLs firmadas y estados visuales quedan fuera de la instantánea.
- Volver a consultar las referencias necesarias en lote. Si un proveedor, categoría,
  producto vinculado o destino de regla cambió o perdió elegibilidad, conservar la
  entrada del usuario y señalar qué debe revisar. Mantener las versiones de comparación
  originales hasta que la persona acepte el vínculo o cambio vigente. Al retirar la
  última fila, seguir ofreciendo guardado de borrador y mostrar la tabla vacía.

### Contrato propuesto

| Operación | API nativa propuesta | Efecto |
| --- | --- | --- |
| Crear | `POST /businesses/:businessId/ocr-drafts` | Multipart con instantánea y original. Persiste una versión inicial bajo una clave de idempotencia y devuelve su ID, versión y hora confirmada. |
| Listar | `GET /businesses/:businessId/ocr-drafts` | Busca metadatos por nombre, folio o proveedor. Pagina por fecha de guardado e ID. Recupera la lista sin descargar filas ni adjuntos. |
| Cargar | `GET /businesses/:businessId/ocr-drafts/:id` y `GET /:id/file?version=…` | Lee la revisión y el original de la misma versión mediante API autenticada. Client adopta ambos al completar la carga. |
| Actualizar | `PATCH /businesses/:businessId/ocr-drafts/:id` | Guarda la instantánea actual con versión esperada y clave de idempotencia. Conserva el adjunto. |
| Eliminar | `DELETE /businesses/:businessId/ocr-drafts/:id` | Retira borrador y adjunto privado en la misma transacción tras comprobar la versión. Una clave de idempotencia identifica el resultado del intento. |
| Confirmar | `POST /businesses/:businessId/ocr-drafts/:id/confirm` | Recibe versión esperada y comando comercial exacto de la revisión visible. Reutiliza escritura y recibo de `invoice_ocr_confirm`, con el original privado referenciado por Server. |

Autorizar cada operación por la cuenta propietaria, el negocio y los permisos vigentes
del importador y del destino. Revalidar escritura y referencias bajo transacción.
Resolver el archivo desde el borrador autorizado. Aplicar `no-store` a las respuestas
privadas. El acceso retirado bloquea carga, lectura del adjunto y recuperación del
recibo según su política vigente. La ficha de contexto queda en estado de propuesta.

### Fallos, concurrencia y confirmación

- Si la creación o actualización falla, la revisión y el nombre escrito permanecen
  disponibles. Mostrar el estado del último guardado confirmado, el error y la acción
  de reintento. Reutilizar el identificador de la operación exacta ante una respuesta
  perdida. Si la versión cambió en otra pestaña, conservar los cambios de la pestaña
  actual y pedir una elección explícita antes de cargar la versión más reciente.
- Bloquear acciones incompatibles durante análisis, guardado, carga comprometida y
  confirmación. Ignorar respuestas de negocios o revisiones que dejaron de estar activos.
  Mientras se abre la lista o falla su carga, la revisión actual sigue disponible.
- La actualización, la eliminación manual y la confirmación compiten por la misma
  fila versionada. Eliminar retira el borrador y sus bytes privados. Confirmar resuelve
  y bloquea la versión esperada, valida el proveedor OCR y los productos y escribe factura, catálogo,
  historial, egreso opcional, recibo y retiro del borrador en la misma transacción.
  Si algo falla, se conserva el borrador. Una confirmación ambigua se reconcilia por
  su recibo; consultar ese resultado sigue siendo posible tras retirar el borrador.
- El [ADR137 propuesto](../architecture/decisions/ADR-137-durable-manual-invoice-ocr-drafts.md)
  fija el ciclo del adjunto y la limpieza recuperable. El borrador permanece disponible
  hasta confirmar la factura o eliminarlo manualmente con confirmación. Las copias
  preparadas para un intento comercial fallido siguen la recuperación vigente de Facturas.

## 4. Orden de implementación

- [x] **OCR-DRAFT-01 · Persistencia y acceso.** Crear migración, casos de uso, DTO y esquema
  para lista, alta, lectura, actualización y eliminación. Implementar el original privado, control de
  versión, idempotencia y limpieza. Verificar permisos por actor y negocio, repetición
  de solicitud, tamaño inválido y restauración de una revisión incompleta.
- [x] **OCR-DRAFT-02 · Confirmación identificada.** Integrar la variante con borrador con
  el caso de uso de Facturas y el recibo existente. Probar con PostgreSQL la atomicidad,
  dos confirmaciones concurrentes, actualización y eliminación contra confirmación, rechazo comercial,
  pérdida de respuesta posterior al commit, adjunto pendiente y recuperación del recibo
  tras el retiro. Cubrir también el flujo directo de OCR sin borrador.
- [x] **OCR-DRAFT-03 · Interfaz.** Extraer el estado recuperable de la revisión existente.
  Integrar los botones, aviso descartable, nombre, consulta paginada, eliminación y restauración.
  Añadir acceso desde el punto rojo y normalización de precios en importación y edición.
  Reutilizar BaseModal, ConfirmDialog, TextInput e InputSearch. Conservar foco y valores
  si falla una escritura. Usar Boneyard en la primera carga del listado, revalidación
  suave con datos, estados de vacío/error y Sileo internacionalizado en ES/EN.
- [ ] **OCR-DRAFT-04 · Aceptación.** Añadir casos aislados a la suite Negocios y recorrer
  la entrada habitual con una cuenta activa `super_admin`, datos sintéticos y release
  y entorno identificados. Validar ambas paletas, ES/EN y escritorio/móvil. Ejecutar
  autorización cruzada en pruebas aisladas. Registrar evidencia y limpiar fixtures.

### Casos de aceptación

| Caso | Resultado esperado |
| --- | --- |
| Guardar y volver | Cambiar folio, categoría, alias, precio, división y vínculo, y quitar una fila. Guardar con nombre, editar sin actualizar, salir con confirmación, recargar y cargarlo. Vuelve exactamente el último avance guardado y el original. |
| Actualizar y elegir | Editar, actualizar, buscar por nombre/folio/proveedor y abrir nuevamente. Mantiene ID y archivo, avanza versión y recupera los cambios. Elegir otro borrador con cambios ofrece conservar la revisión. |
| Cerrar el aviso | Cerrar la franja con **X** y comprobar que la revisión sigue ligada al borrador. Editar una fila habilita **Actualizar borrador**. Revertir o guardar lo deshabilita. |
| Eliminar con confirmación | Abrir la confirmación, cancelar y comprobar que la fila permanece. Confirmar la eliminación y comprobar que se retira sólo ese borrador. Si estaba abierto, la revisión se conserva como avance sin guardar. |
| Corregir por fila | Abrir un producto desde el punto rojo con problema de código de barras y otro con problema de alias. Cada caso enfoca el campo correcto en el mismo modal del menú **Acciones**. Aplicar una corrección válida cambia el punto a verde. |
| Montos enteros | Importar un costo de `1.250,90` y una oferta de `0,50`. Quedan `1.250` y `0` respectivamente. Editar y pegar otro valor decimal, reabrir el modal y comprobar el resultado guardado, el cero y los valores ausentes. |
| API u objeto no disponible | Un primer error deja nombre y revisión editables. El fallo de actualizar deja durable la versión anterior. El fallo al cargar conserva la revisión activa. Recuperarse con el mismo identificador de escritura evita duplicados. |
| Revisión con catálogo cambiado | Desactivar una categoría, actualizar un producto vinculado o cambiar su destino de precio antes de volver. Mostrar el conflicto y conservar las ediciones y comparaciones hasta la resolución explícita. |
| Guardar factura | En rechazo quedan revisión y borrador. Tras commit quedan una sola factura, un egreso si corresponde, los cambios elegidos, su recibo y acceso al original desde Facturas. La lista deja de mostrar ese borrador. Un timeout posterior al commit permite recuperar el mismo recibo. |
| Cuenta y negocio | Listar, abrir, leer original, actualizar, eliminar y confirmar comprueban propiedad y permisos vigentes. Sólo la revisión activa y autorizada adopta las respuestas. |
| Independencia de IA | Cargar antes y después de un análisis con respuestas de prueba. Verificar cero peticiones OCR en listar, guardar, actualizar, cargar o confirmar. Si se ejecuta el caso real NEG-12, aplicar la matriz IA vigente con esfuerzo Medio y registrar selección exacta y cierre. |

### Verificación del candidato local

- El recorrido automatizado de Nest HTTP con PostgreSQL 16 desechable probó alta
  multipart concurrente, repetición idempotente, original privado, autorización
  cruzada, actualización mayor a 100 KiB, conflicto de versión, eliminación
  idempotente y confirmación comercial. Recuperó el mismo recibo tras el retiro y
  verificó cero mutaciones comerciales si la eliminación gana durante la preparación
  o el proveedor pierde habilitación. El comando de laboratorio fue
  `node test/business-cash-invoice.integration.mjs`, posterior al build de Server.
- Server pasó 7.279 pruebas y una quedó omitida, con el contexto de conocimiento
  preparado. La ronda final de integración HTTP incluyó las columnas de metadatos
  generadas y la validación bajo transacción del proveedor.
- Las pruebas de Client recorrieron guardado con nombre, error y reintento,
  actualización, confirmación de eliminación, recarga de la revisión y corrección
  desde el punto rojo. Verificaron el comando de confirmación con el ID y la versión
  exactos y el diario local que permite conciliar ese mismo envío al volver.
- Los casos [NEG-32 y NEG-33](../QA/Negocios.md#casos) fijan el recorrido de aceptación
  visual y funcional. La adopción de la migración en un entorno de uso y la
  aceptación ahí se registran por separado.

[Plan de Negocios](94-business-point-of-sale-and-product-refactor.md) ·
[Ficha de contexto](../nodia-ai/knowledge/businesses/features/invoice-ocr-manual-drafts.md) ·
[QA de Negocios](../QA/Negocios.md)

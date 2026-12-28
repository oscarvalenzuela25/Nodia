# Borradores manuales de OCR de facturas

> El usuario aprobó el flujo del mockup el 2026-12-16 y pidió implementarlo desde development.
> Rama base `origin/development`, commit `753138d4a`. El usuario pidió después guardar
> los productos por fila y registrar facturas a mano en Facturas. La adopción por entorno
> tiene su propia verificación.

## 1. Flujo propuesto

Entrada habitual: **Negocios → Productos → Crear / Actualizar productos desde Factura**.

| Momento | Diseño y comportamiento |
| --- | --- |
| Antes del análisis | **Cargar borrador** queda a la derecha en la barra de entrada. Abre los borradores de la cuenta en el negocio actual. La lista empieza por el último actualizado y permite buscar por nombre o proveedor. Cada fila muestra el nombre, el proveedor, la fecha del último guardado y la cantidad de productos. Ofrece **Cargar** y **Eliminar**. |
| Tras una extracción exitosa | **Guardar borrador** aparece arriba a la derecha de la revisión, en la cabecera de la tabla. El diálogo pide un nombre editable, sugerido a partir del proveedor. Se guarda el archivo original y todo lo ya aplicado a las filas, aunque queden campos por corregir. |
| Tras el primer guardado | La revisión sigue abierta y queda ligada al ID y versión devueltos por Server. **Actualizar borrador** se habilita si las filas difieren de la versión guardada. Guardar o revertir todos los cambios vuelve a deshabilitarlo. La franja indica nombre, último guardado y estado. La **X** derecha oculta el aviso actual y conserva la revisión y su vínculo. Un cambio de estado o un nuevo guardado vuelve a mostrarlo. |
| Al cargar mientras se revisa | Si hay cambios sin guardar, el diálogo advierte antes de reemplazar la revisión. **Seguir revisando** permite guardarlos o actualizarlos. **Descartar cambios y cargar** deja intacta la última versión guardada y reemplaza la revisión sólo cuando llegan los datos del otro borrador. El archivo y la tabla se recuperan sin ejecutar OCR. |
| Al eliminar desde la lista | **Eliminar** abre una confirmación con el nombre del borrador y **Cancelar** recibe el foco inicial. Confirmar retira el borrador y su adjunto. Si se elimina el borrador abierto, la revisión sigue en la pestaña como avance sin guardar y puede guardarse como otro borrador. Un fallo mantiene la confirmación abierta y el borrador disponible para reintentar. |
| Al salir o empezar otro análisis | Si la revisión tiene cambios sin guardar, pedir confirmación antes de perderlos. Cancelar conserva la revisión. Salir conserva la última versión guardada. La recuperación exige pulsar **Cargar borrador**. |
| Al guardar un producto | Cada fila verde ofrece **Guardar** junto a su menú. La confirmación identifica el producto. El éxito retira la fila de la tabla y del borrador abierto. Si era la última fila persistida, se elimina el borrador y su original. Un rechazo mantiene la confirmación, la fila y el avance. Si el resultado es incierto, se consulta su recibo. |

Los borradores son personales dentro de cada negocio, incluso cuando hay colaboradores
con acceso al mismo catálogo. Se permiten nombres repetidos. El proveedor y la fecha
ayudan a distinguirlos, y Server identifica cada borrador por ID. El nombre admite
de 1 a 100 caracteres después de recortar espacios.
El guardado y la actualización son manuales y en línea. En una caída antes del primer
guardado confirmado, la revisión sólo permanece en la pestaña abierta. Después de guardar,
la última versión confirmada se puede volver a cargar cuando el servicio esté disponible.

**Responsive.** En escritorio la acción queda alineada a la derecha de la cabecera. En
móvil ocupa el ancho disponible encima de la tabla y fuera de su scroll horizontal.
El selector agrupa **Cargar** y **Eliminar** en dos botones táctiles por tarjeta en móvil.
El diálogo de confirmación presenta sus acciones a ancho completo. Respetar el theme,
los espacios de PageContent y la barra inferior existentes.

**Mockups locales.** `output/playwright/ocr-guardado-individual/mockup.html` muestra
el guardado por fila. `output/playwright/ocr-drafts/mockup.html` y sus capturas de
borradores corresponden al diseño anterior. Se conservan fuera de Git según la
[política de evidencia](../evidence/README.md).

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

### Guardar productos por fila

La revisión de Productos usa el archivo original para extraer y cotejar filas.
La tabla conserva el código de factura o proveedor de cada producto. Los campos
documentales de folio, total, fecha de emisión y categoría de egreso se editan
en **Facturas**, donde la persona registra el documento manualmente.

Al guardar una fila se aplica su alta o actualización con las reglas del catálogo,
incluidos el stock y las reglas de precio revisadas. Las demás filas pueden quedar
pendientes o inválidas. El éxito retira sólo la fila guardada. Las ediciones locales
de las restantes siguen disponibles y se copian al borrador con **Actualizar borrador**.
Al terminar la revisión, la tabla muestra que ya no quedan productos pendientes.

## 2. Punto de partida y referencia Codex

El importador [ProductInvoiceImport](../../nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/components/ProductInvoiceImport/ProductInvoiceImport.tsx)
mantiene el original y las filas durante la sesión de revisión. El flujo de
confirmación anterior enviaba el original y el lote al escritor de Facturas.
El flujo por fila envía el comando de catálogo y, si procede, una referencia
al borrador. [NEG-13](../QA/Negocios.md) cubre su confirmación y recuperación.

Development ya incorpora el [diario cifrado de la pestaña](../architecture/decisions/ADR-129-encrypted-ocr-invoice-draft.md).
Sirve para recuperar el trabajo local y el comando pendiente con su recibo.
Los botones controlan las copias personales con nombre que guarda Server.
**Actualizar borrador** publica las ediciones de revisión. La confirmación de
producto registra su intención exacta y retira la fila guardada del avance persistido.

Como referencia, la continuidad de un hilo de Codex recupera el trabajo previo al volver
al mismo hilo. Nodia aplicará esa continuidad a la revisión de una factura con puntos
de guardado explícitos. La diferencia visible es que cada actualización del borrador
requiere un clic y volver a la revisión requiere elegirla en **Cargar borrador**.
Reabrir sólo usa datos persistidos y sigue funcionando aunque la conexión o modelo de
IA original ya no esté disponible. Un nuevo análisis explícito conserva la selección
dinámica exacta y las reglas de admisión, presupuesto, inferencia y cierre del
[contrato vigente](ai-provider-feature-contract.md) y del
[plan91](91-ai-provider-onboarding-verification.md).

### Selección y actividad del análisis

El compositor de Codex muestra el modelo seleccionado antes de enviar el
trabajo. El importador reutiliza el selector de NodiaAI para mostrar la
selección actual antes de **Analizar factura**. La selección de conexión, modo,
modelo e intensidad se aplica al próximo análisis de esa factura. El selector
consulta las opciones de la conexión y del modo elegidos y las comprueba antes
de habilitar el análisis.

La carga vincula un proveedor comercial y admite un solo documento por vez,
tanto desde el selector de archivos como al arrastrarlo. Las imágenes tienen
vista previa y los PDF muestran su nombre y tamaño. El importador indica la
carga inicial de proveedores y conserva la selección durante la recarga.
**Actividad del análisis** se muestra desde el inicio, a la derecha del
documento en el espacio de trabajo ancho y debajo de la configuración en el
estrecho. Los eventos del análisis aparecen en el mismo panel durante la
ejecución y la revisión.

## 3. Datos, operaciones y garantías

### Estado que se recupera

- Nombre, ID, versión del recurso, versión de esquema, fecha de último guardado y
  ámbito de cuenta y negocio. El original se almacena en una tabla binaria privada
  de PostgreSQL una sola vez por borrador. La lista consulta únicamente metadatos.
  Se conservan su identidad, tipo validado, tamaño y hash. Se reutiliza el límite
  vigente de 10 MiB y la validación de archivo de Facturas.
- Proveedor comercial, filas resultantes y su orden. Conservar altas y retiros,
  alias y su revisión, precios y divisiones,
  unidades, códigos, vinculaciones y sus versiones, campos seleccionados, stock y
  reglas de precios pendientes de aplicar. Guardar una instantánea tipada del estado
  aplicado a la tabla, independiente del estado de sus modales. La versión del
  esquema conserva los campos documentales históricos para leer borradores previos.
- Usar un esquema de borrador con límites explícitos de filas y bytes compatibles con
  la extracción admitida. Distinguir valores faltantes, cero y texto incompleto. Separar
  validación estructural del borrador de validación comercial al confirmar. Derivar
  avisos, errores y comparaciones al cargar. Las salidas de proveedor, credenciales,
  trazas, URLs firmadas y estados visuales quedan fuera de la instantánea.
- Volver a consultar las referencias necesarias en lote. Si un proveedor, producto
  vinculado o destino de regla cambió o perdió elegibilidad, conservar la
  entrada del usuario y señalar qué debe revisar. Mantener las versiones de comparación
  originales hasta que la persona acepte el vínculo o cambio vigente. Al retirar la
  última fila, seguir ofreciendo guardado de borrador y mostrar la tabla vacía.

### Contrato

| Operación | API nativa | Efecto |
| --- | --- | --- |
| Crear | `POST /businesses/:businessId/ocr-drafts` | Multipart con instantánea y original. Persiste una versión inicial bajo una clave de idempotencia y devuelve su ID, versión y hora confirmada. |
| Listar | `GET /businesses/:businessId/ocr-drafts` | Busca metadatos por nombre o proveedor. El contrato también admite el folio de borradores históricos. Pagina por fecha de guardado e ID. Recupera la lista sin descargar filas ni adjuntos. |
| Cargar | `GET /businesses/:businessId/ocr-drafts/:id` y `GET /:id/file?version=…` | Lee la revisión y el original de la misma versión mediante API autenticada. Client adopta ambos al completar la carga. |
| Actualizar | `PATCH /businesses/:businessId/ocr-drafts/:id` | Guarda la instantánea actual con versión esperada y clave de idempotencia. Conserva el adjunto. |
| Eliminar | `DELETE /businesses/:businessId/ocr-drafts/:id` | Retira borrador y adjunto privado en la misma transacción tras comprobar la versión. Una clave de idempotencia identifica el resultado del intento. |
| Guardar producto | `POST /businesses/:businessId/ocr-products` | JSON autenticado con `request_key`, `provider_id`, `item` y `draft` opcional con `id`, `version` y `row_key`. El recibo `ocr_product_save` incluye el ID del producto y la versión actualizada del borrador o `null`. |

Los endpoints anteriores de confirmación de factura por OCR y sus recibos
conservan el contrato de compatibilidad. El importador nativo usa el endpoint de
producto para nuevos guardados.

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
- Actualizar, eliminar y guardar un producto verifican la misma versión del borrador.
  Guardar valida al proveedor y el producto, aplica los cambios de catálogo y retira
  la fila identificada del borrador en la transacción que confirma el recibo. Si el
  borrador queda vacío, se elimina junto al archivo privado. Un fallo conserva el
  estado previo. El recibo se puede consultar tras retirar el borrador.
- La identidad estable de fila permite retirar una sola fila aunque su código o
  vínculo hayan cambiado desde el último guardado. Las filas de borradores históricos
  obtienen identificadores compatibles a partir de su orden persistido. Server
  conserva las otras filas en su versión guardada.
- El [ADR137 propuesto](../architecture/decisions/ADR-137-durable-manual-invoice-ocr-drafts.md)
  fija el ciclo del adjunto y la limpieza recuperable. El borrador permanece disponible
  hasta guardar su último producto o eliminarlo manualmente con confirmación.

## 4. Orden de implementación

- [x] **OCR-DRAFT-01 · Persistencia y acceso.** Crear migración, casos de uso, DTO y esquema
  para lista, alta, lectura, actualización y eliminación. Implementar el original privado, control de
  versión, idempotencia y limpieza. Verificar permisos por actor y negocio, repetición
  de solicitud, tamaño inválido y restauración de una revisión incompleta.
- [x] **OCR-DRAFT-02 · Confirmación identificada del flujo anterior.** Integrar la variante con borrador con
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
- [x] **OCR-DRAFT-05 · Guardado individual.** Verificar en la rama candidata el
  guardado por fila y su recibo. Cubrir concurrencia, fallo y recarga con y sin
  borrador. Confirmar que registrar facturas queda en **Facturas**. La adopción
  en el entorno de uso se comprueba en OCR-DRAFT-04.

### Casos de aceptación

| Caso | Resultado esperado |
| --- | --- |
| Guardar y volver | Cambiar alias, precio, división y vínculo, y quitar una fila. Guardar con nombre, editar sin actualizar, salir con confirmación, recargar y cargarlo. Vuelve exactamente el último avance guardado y el original. |
| Actualizar y elegir | Editar, actualizar, buscar por nombre o proveedor y abrir nuevamente. Mantiene ID y archivo, avanza versión y recupera los cambios. Elegir otro borrador con cambios ofrece conservar la revisión. |
| Cerrar el aviso | Cerrar la franja con **X** y comprobar que la revisión sigue ligada al borrador. Editar una fila habilita **Actualizar borrador**. Revertir o guardar lo deshabilita. |
| Eliminar con confirmación | Abrir la confirmación, cancelar y comprobar que la fila permanece. Confirmar la eliminación y comprobar que se retira sólo ese borrador. Si estaba abierto, la revisión se conserva como avance sin guardar. |
| Corregir por fila | Abrir un producto desde el punto rojo con problema de código de barras y otro con problema de alias. Cada caso enfoca el campo correcto en el mismo modal del menú **Acciones**. Aplicar una corrección válida cambia el punto a verde. |
| Montos enteros | Importar un costo de `1.250,90` y una oferta de `0,50`. Quedan `1.250` y `0` respectivamente. Editar y pegar otro valor decimal, reabrir el modal y comprobar el resultado guardado, el cero y los valores ausentes. |
| API u objeto no disponible | Un primer error deja nombre y revisión editables. El fallo de actualizar deja durable la versión anterior. El fallo al cargar conserva la revisión activa. Recuperarse con el mismo identificador de escritura evita duplicados. |
| Revisión con catálogo cambiado | Desactivar el proveedor, actualizar un producto vinculado o cambiar su destino de precio antes de volver. Mostrar el conflicto y conservar las ediciones y comparaciones hasta la resolución explícita. |
| Guardar un producto | Con una fila verde y otra roja, confirmar sólo la verde. Al cancelar, permanece disponible. Tras el éxito, se retira de la tabla y del borrador. Una edición local de otra fila sigue pendiente de **Actualizar borrador**. Guardar la última fila persistida retira el borrador y su archivo. |
| Concurrencia y resultado incierto | Guardar una fila desde una de dos pestañas del mismo borrador. El intento con versión obsoleta conserva su edición y carece de efecto comercial. Perder la respuesta después del commit permite recuperar el mismo recibo y evita duplicar stock. |
| Registrar factura manual | Cotejar que guardar productos deja sin cambios la lista de Facturas y Caja. Abrir **Facturas**, registrar un documento manual y comprobar el vínculo a Caja si se elige una categoría. |
| Cuenta y negocio | Listar, abrir, leer original, actualizar, eliminar y confirmar comprueban propiedad y permisos vigentes. Sólo la revisión activa y autorizada adopta las respuestas. |
| Independencia de IA | Cargar antes y después de un análisis con respuestas de prueba. Verificar cero peticiones OCR en listar, guardar, actualizar, cargar o confirmar. Si se ejecuta el caso real NEG-12, aplicar la matriz IA vigente con esfuerzo Medio y registrar selección exacta y cierre. |

### Verificación del candidato anterior al guardado por fila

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
- Los casos [NEG-32 y NEG-33](../QA/Negocios.md#casos) fijaron el recorrido de
  aceptación visual y funcional de borradores. Para el guardado individual se
  aplica el caso actualizado NEG-13. La adopción de las migraciones en un entorno
  de uso y la aceptación ahí se registran por separado.

### Verificación local del guardado por fila

- Server pasó el build y 150 pruebas focalizadas. El recorrido
  `node test/business-cash-invoice.integration.mjs` en PostgreSQL 16 aislado
  comprobó la autorización, el retiro de filas históricas por su clave, el
  cierre del último borrador y la ausencia de escrituras de factura, adjunto
  de factura o Caja. Dos envíos con la misma intención produjeron un solo
  cambio de stock. Los conflictos de código, versión y unidad conservaron el
  borrador y su archivo.
- Client pasó 235 pruebas de OCR y 37 de transporte, recuperación y contabilidad
  demo. Tras perder la respuesta se consultó el recibo y se actualizaron las
  consultas del catálogo y los borradores.
- El recorrido de interfaz probó que sólo las filas verdes ofrecen **Guardar**,
  que la confirmación retira una fila y que un cambio de otra fila se conserva
  al guardar o reabrir la revisión. También comprobó el cierre del borrador al
  confirmar su último producto y el caso de recuperación con edición pendiente.

[Plan de Negocios](94-business-point-of-sale-and-product-refactor.md) ·
[Ficha de contexto](../nodia-ai/knowledge/businesses/features/invoice-ocr-manual-drafts.md) ·
[QA de Negocios](../QA/Negocios.md)

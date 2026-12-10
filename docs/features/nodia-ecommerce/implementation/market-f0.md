# F0 — Ecommerce dentro de Market

> Ajuste solicitado el 2026-12-07. EC-F0-08 y EC-F0-09 tienen implementación local verificada.
> Relevamiento de `origin/development` en `0e826d7d6`.

[Plan118](../../../mvp/118-nodia-ecommerce-research-plan.md) ·
[Orden de ejecución](README.md) · [Viabilidad restante de F0](feasibility.md).

## Alcance confirmado

El comercio entra a **Negocios → Market → Ecommerce** desde el detalle
del negocio. Ahí el dueño del negocio o `super_admin` guarda un
**borrador interno** de la tienda. La app tendrá una estructura de
secciones fijas, con **Inicio** y **Productos** siempre disponibles. El
contenido de las secciones es editable. **Nosotros**, **Contacto** y
**Preguntas frecuentes** se podrán activar con un switch por tienda.
Una tienda nueva empieza con esos switches apagados. Apagar una sección
conserva su contenido guardado.

Las categorías de Ecommerce son planas. Un producto puede pertenecer a
varias y una categoría puede reunir varios productos. El dueño edita la
definición de categorías desde Ecommerce y asigna categorías a un SKU
existente desde su **ficha en Market → Productos**. La edición comercial,
alta y carga de productos también ocurren en Productos.

Al entrar a Market en el detalle del negocio, la navegación muestra
**Ecommerce** a los operadores autorizados en las pestañas de escritorio
y el selector de móvil.
La descarga del panel y sus consultas empiezan al activar esa opción.
Un enlace directo que selecciona Ecommerce cuenta como apertura. La
navegación inicial de Market llega a Productos mediante el comportamiento
del detalle de negocio. Al abrir la ficha de un producto, la acción
**Editar categorías de la tienda** solicita sólo sus vínculos y el
selector de categorías al pulsarla. La ficha de lectura y el formulario
comercial se pueden usar sin esa carga.

| Comprobado en el repositorio | Implicación para F0 |
| --- | --- |
| El detalle usa `/business/:id` y el parámetro `section`. Las subsecciones de Market comparten una lista y el valor `market` abre Productos por defecto. | Usar `/business/:id?section=ecommerce` para el destino de la pestaña. Un mismo estado controla pestañas, selector y panel. [BusinessDetail](../../../../nodia-client/src/modules/business/pages/BusinessDetail/BusinessDetail.tsx) · [Router](../../../../nodia-client/src/routes/index.tsx). |
| Listas y Caja importan sus paneles al montar la sección y muestran un reintento local. | Reutilizar el patrón para el panel Ecommerce. El rótulo y el icono se resuelven en el shell de Market con traducción local. Los hooks y las dependencias propias viven detrás de la apertura. [Carga diferida en Client](../../../../nodia-client/DESIGN.md#106-patrón-verificado--editor-secundario-por-intención-2026-10-10). |
| `Product` tiene identidad por negocio y revisiones comercial y editorial. Las altas empiezan en prepublicación. | Vincular el ID existente desde la ficha. Usar una revisión exclusiva de la asignación de categorías. En F1, la marca editorial de Productos se combina con el criterio de publicación web. [Ficha y publicación](../../businesses/06-product-detail-publishing-plan.md). |
| El guard HTTP de Negocios y el ámbito de datos son comprobaciones independientes. | La entrada administrativa usa el destino canónico `/business`. Las APIs privadas del módulo Ecommerce requieren ámbito de negocio, tienda cuando exista y acción. La navegación y un ID válido por sí solos carecen de autoridad. [Política HTTP](../../../../nodia-server/src/authorization/http-module-policy.ts) · [Ámbito](../../../../nodia-server/src/business-access/business-access.ts). |

El alcance documental posterior usa esta entrada administrativa. El
storefront público `nodia-ecommerce` y el módulo Ecommerce en `nodia-server`
conservan sus superficies. La primera versión administrativa se puede
verificar con negocios sintéticos mientras continúan los ensayos de
dominio, render, inventario y pasarelas.

Para medir, distinguir las solicitudes compartidas que ya se ejecutan en
el detalle de negocio de las que introduce Ecommerce. Por ejemplo, el
detalle actual lee el negocio y alimenta el contador de Facturas. Comparar
también la primera visita con PWA y una navegación con caché caliente.
[Detalle actual](../../../../nodia-client/src/modules/business/pages/BusinessDetail/BusinessDetail.tsx) ·
[Build PWA](../../../../nodia-client/pwaBuild.ts).

## EC-F0-08 — Entrada y carga exclusiva por activación

**Entrada.** EC-F0-01 y dos negocios sintéticos accesibles en Client.
Tomar de EC-F0-02 las pruebas de ámbito pertinentes al panel. El ensayo de
hosts públicos puede avanzar por su propio carril.

1. Registrar `ecommerce` como subsección de `marketSections`. Conectar
   traducciones ES/EN y una sola selección de ruta. Verificar historial,
   teclado y el selector de móvil. Aprovechar el layout y la autoridad de
   `/business/:id`. El código necesario para dibujar la opción queda
   acotado al identificador, rótulo e icono.
2. Montar el loader únicamente si la sección seleccionada es Ecommerce y
   existe un negocio autenticado verificable. Definir el import dinámico
   en la frontera del panel con el patrón de Listas/Caja y
   [DESIGN §10.6](../../../../nodia-client/DESIGN.md#106-patrón-verificado--editor-secundario-por-intención-2026-10-10).
   Mantener el loader recuperable sin descargas por hover, foco o
   precarga de Market. Revisar también el grafo de chunks del build y el
   precache de la PWA. Los módulos y recursos propios de Ecommerce se
   solicitan con la activación del tab.
3. Crear la base del módulo Ecommerce en Server y la migración aditiva
   de tienda que permite una lectura real
   `GET /api/v1/ecommerce/stores?businessId=…`. Aplicar el guard
   `/business`, sesión, dueño o `super_admin` y filtro SQL por negocio.
   Comprobar dueño o `super_admin` en Server aunque Negocios permita
   al colaborador activo editar el SKU propio.
   [Resultado de autoridad vigente](../../../evidence/ecommerce-f0-02-scope-and-domains-20261208.md#datos-y-permisos).
   Probar respuesta vacía y tienda existente con fixtures de laboratorio.
   Iniciar la lectura en Client después del montaje. Resolver la
   visibilidad del tab usando el negocio y la sesión ya disponibles.
   Cargar cada listado o editor al mostrarlo. La entrada en modo demo
   mantiene la experiencia local del visitante.
4. Delimitar las consultas por actor, versión de sesión, negocio y
   recurso. Al salir de Ecommerce, desmontar su árbol y detener reconsultas
   periódicas o por foco. Usar el `AbortSignal` en GET cuando corresponda
   e ignorar respuestas que llegan a un contexto que cambió. Conservar el
   resultado fresco del mismo ámbito para una reapertura autorizada y
   evitar servir datos de A en B. Las mutaciones admitidas conservan su
   intención/recibo y se observan según su contrato.
   [Cancelación en TanStack Query](https://tanstack.com/query/v5/docs/framework/react/guides/query-cancellation).
5. Mostrar carga localizada del panel y error con reintento local. Para
   datos sin cachear aplicar Boneyard en contenido informativo. Durante
   una revalidación conservar datos vigentes y usar carga suave. Mantener
   los controles accionables en estado de carga o deshabilitados durante
   la operación pertinente. Manejar cierre de sesión, negocio revocado y
   enlace directo de un tercero sin contenido ni lecturas ajenos.

**Cierre.** En el build de prueba, recorrer Negocios, Overview, Productos,
Proveedores, Facturas, Listas y la ficha normal de Productos, incluidos
foco de pestaña y revalidación del negocio. Registrar **cero solicitudes
propias de Ecommerce durante la navegación previa a su activación** y
localizar su chunk separado en el manifiesto. La edición intencional
de categorías desde Productos se verifica en EC-F0-09. Después comprobar
apertura directa, fallo de import y de API con
reintento local, salida durante carga, cambio A→B y cambio móvil/escritorio
con el panel abierto. Medir el diferencial del grafo/transferencia con
el perfil de [DESIGN §10](../../../../nodia-client/DESIGN.md#10-rendimiento-y-estabilidad-en-móvil-y-escritorio).

### Contrato implementado en EC-F0-08

- `GET /api/v1/ecommerce/stores?businessId=<uuid>` devuelve `{ "store": null }`
  o `{ "store": { "id": "...", "businessId": "...", "displayName": "..." } }`.
  Aplica `Cache-Control: private, no-store`, la autoridad de `/business`
  y el ámbito de dueño o `super_admin`. Una solicitud inválida da
  `400`, una sesión ausente o revocada `401` y la falta de módulo `403`.
  Un negocio fuera del ámbito de Ecommerce o inexistente devuelve `404`.
- La migración `1794260000000` crea la identidad de tienda con una fila
  por negocio, FK a `businesses` y unicidad del par `(business_id,id)`.
  La reversión comprueba que la tabla esté vacía bajo lock.
  F1 ampliará la unicidad por estado conforme al
  [modelo de plataforma](platform-catalog-inventory.md#modelo-y-contrato).
- La entrada local muestra el nombre persistido o el aviso de tienda sin
  configurar. EC-F0-09 incorpora el alta, el borrador y las categorías.

[Verificación en navegador y PostgreSQL](../../../evidence/ecommerce-f0-08-market-activation-20261210.md).

## EC-F0-09 — Borrador de secciones y categorías

**Entrada.** EC-F0-08 y las decisiones de primera versión de este anexo.

1. Resolver la tienda por el negocio autorizado de la ruta. La lectura
   de un negocio sin configuración devuelve un estado vacío explícito
   con una acción **Configurar tienda**. En F0, el flujo abre un borrador
   por negocio. Crear el borrador y su contenido inicial en una
   transacción de dueño o `super_admin` con recibo. Validar los campos
   de tienda del DTO, usando sólo valores conocidos del negocio o
   elegidos por el operador. Bloquear el ámbito del negocio al comprobar
   si ya existe tienda y aplicar el contrato de reintento a la misma
   intención. Partir del modelo y las revisiones del
   [contrato candidato](platform-catalog-inventory.md#ec-f1-02--tienda-dominio-autoridad-y-configuración).
2. Ampliar con entidades, migraciones aditivas y casos de uso verticales
   de `EcommerceModule` en Server. Registrar entidades en el
   datasource y políticas HTTP privadas bajo `/business`. Los
   controladores validan DTOs y delegan los comandos y lecturas. Resolver
   y filtrar por negocio y tienda antes de leer las filas. Reutilizar
   las garantías transaccionales de
   [authority-transaction](../../../../nodia-server/src/authorization/authority-transaction.ts).
   Registrar los contratos acordados en Swagger.
3. Mostrar **Contenido** como vista inicial para una tienda configurada
   y **Categorías** como vista interna del mismo panel. Crear el registro
   versionado de plantilla y el editor de borrador. La plantilla define
   cada clave y el esquema de su contenido.
   Inicio y Productos se muestran como obligatorios sin control para
   ocultarlos. Para cada sección opcional, permitir cambiar el switch y
   editar su contenido. Apagar conserva el contenido guardado. El
   formulario guarda cambios con una acción explícita. Server valida
   forma, claves permitidas, habilitación y versión antes de escribir.
   Admitir texto vacío mientras el contenido está en borrador y devolver
   errores por campo ante un valor inválido. Los requisitos editoriales
   de publicación se validarán en F1.
4. Crear y editar categorías en Ecommerce con ámbito de tienda. Usar
   nombre, slug, actividad y revisión. Consultar el listado al entrar
   a Categorías, con búsqueda y `ActiveStatusSelect` inicial en Activo.
   Archivar deja la categoría inactiva y conserva sus
   vínculos asociados. En la ficha, identificar como archivadas las
   asignaciones históricas y permitir conservarlas o retirarlas. Las
   nuevas asignaciones admiten categorías activas. Reactivar vuelve a
   habilitar una categoría para asignar.
5. Añadir a la ficha privada el diálogo de categorías. Montar el
   selector múltiple sólo al abrirlo. Leer una proyección pequeña de
   opciones y las categorías ya asignadas. Guardar los IDs seleccionados
   con la revisión del conjunto. Conservar las selecciones al buscar o
   paginar las opciones. La respuesta indica conjunto y revisión
   guardados. El contexto del editor identifica negocio, tienda,
   producto, actor y sesión. Si el negocio todavía carece de borrador,
   mostrar la acción que lleva a Ecommerce para configurarlo.
6. Comprobar derechos de dueño y `super_admin` en apertura y en la
   transacción de escritura. Los comandos validan todos los IDs contra
   su ámbito. Aplicar `expectedVersion` y claves de intención para
   recuperaciones. Serializar la lectura de categorías seleccionadas,
   validación de estado y reemplazo de vínculos. Ante edición concurrente
   devolver el conflicto de revisión y permitir releer y comparar antes
   de volver a guardar. Una falla conserva el borrador y el diálogo y
   emite un toast traducido de Sileo. Un guardado correcto muestra el
   toast de éxito e invalida las consultas de ámbito y recurso afectados.
   Reusar los controles y patrones
   responsive del proyecto, con mensajes de carga, vacío y error.
7. Verificar cambios persistidos en dos negocios, configuración de
   Inicio y Productos, encendido/apagado de opcionales, pertenencia
   múltiple, archivo, revocación, edición simultánea y respuesta
   perdida. Comprobar que el dato comercial, stock, precio, revisión
   de POS y estado editorial base del producto se conservan en la
   operación de asignar categorías.

**Cierre.** La persona autorizada puede abrir Ecommerce, administrar los
recursos y volver a encontrar el borrador en el mismo negocio. Puede
asignar varias categorías en la ficha privada de un producto. Registrar
ruta, casos, estado persistido y solicitudes de red. El storefront
leerá la revisión publicada en F1. El ensayo separado EC-F0-03
califica el [render y SEO de la tienda pública](storefront-seo.md).

### Plantilla de la primera versión

El registro de plantilla define estas cinco claves en este orden. Las
etiquetas de administración se traducen en ES/EN. Los textos del
comercio se guardan como contenido de su tienda en el idioma
configurado. Los campos y rutas de la tabla son el contrato inicial
propuesto para los editores y su integración posterior.

| Sección y clave | Visibilidad en el borrador | Campos del primer editor | Ruta pública prevista en F1 |
| --- | --- | --- | --- |
| Inicio · `home` | Obligatoria | Titular y texto breve de bienvenida. | `/` |
| Productos · `products` | Obligatoria | Título y texto introductorio junto al catálogo. El listado proviene de los productos publicados por la tienda. | `/productos` |
| Nosotros · `about` | Switch apagado al crear | Título y texto de presentación del negocio. | `/paginas/nosotros` |
| Contacto · `contact` | Switch apagado al crear | Título, texto, correo, teléfono, dirección y horario de atención. Los datos de contacto son opcionales y se validan al proporcionarlos. | `/paginas/contacto` |
| Preguntas frecuentes · `faq` | Switch apagado al crear | Título y lista ordenada de pares pregunta y respuesta. Cada par tiene identidad estable y puede editarse, reordenarse o retirarse. | `/paginas/preguntas-frecuentes` |

F0 permite guardar textos incompletos como borrador y valida formato y
límites de entrada. En F1, el renderer usa las claves de la plantilla
para montar las secciones de la revisión publicada e incluye sólo las
opcionales habilitadas. El switch modifica la configuración guardada
con la acción **Guardar borrador**.

### Contratos de datos y API

| Recurso | Contrato mínimo |
| --- | --- |
| Borrador de contenido | Usar la revisión de tienda del [contrato común](shared-runtime.md). Guardar `templateKey`, `templateVersion` y contenido tipado por clave de sección. `home` y `products` son claves obligatorias con habilitación fija. Sólo las claves opcionales admiten `enabled`. La versión de plantilla se usa para validar y migrar un borrador antiguo. |
| Categoría | UUID, negocio y tienda, nombre, slug, revisión, estado y auditoría. Unicidad del slug por tienda, FK de ámbito y lista limitada y paginada. El modelo F0 es plano. La equivalencia con colecciones de promoción se resuelve en F1 antes de ampliar el modelo. |
| Vínculo producto–categoría | Cabecera única por negocio, tienda y `Product.id` con revisión propia. Usar revisión inicial `"0"` para conjunto sin cabecera y crear con unicidad transaccional. Miembros únicos por cabecera y categoría. Usar FKs de ámbito y comprobar el producto existente del negocio para cada acceso. El caso de uso valida el conjunto completo y escribe cabecera, miembros y recibo en la misma transacción. |

| Operación | Entrada y efecto previsto |
| --- | --- |
| Tienda | Usar `GET /api/v1/ecommerce/stores?businessId=…` al abrir Ecommerce y `POST /api/v1/ecommerce/stores` al confirmar el alta. Reusar la identidad y el recibo de F1-02. |
| Borrador | Usar `GET /content` y `PUT /content/draft` bajo `/api/v1/ecommerce/stores/:storeId`. Guardar la revisión interna validada y devolver su recibo. |
| Categorías | Usar `GET/POST /categories` y cambios versionados en `/categories/:categoryId` bajo la tienda. Las acciones de archivo y reactivación reciben motivo/confirmación cuando afecten vínculos. |
| Asignación desde Producto | Proponer `GET/PUT /api/v1/ecommerce/businesses/:businessId/products/:productId/category-assignment`. GET devuelve estado de configuración, selección, revisión y candidatos acotados con cursor de búsqueda. PUT recibe `{storeId,expectedVersion,categoryIds}` y comprueba autoridad, negocio y tienda de cada recurso. Sólo la acción de editar dispara estas lecturas. |

### Contrato de EC-F0-09 en el candidato local

- El alta recibe nombre, locale BCP 47, moneda ISO y zona IANA. Registra
  la plantilla `standard` versión `1`, la tienda, el contenido inicial y
  su recibo en una transacción. Una identidad creada en EC-F0-08 conserva
  su ID al confirmarse por primera vez.
- Las rutas de contenido y categorías incluyen `businessId` además del
  `storeId`. Las consultas privadas devuelven `Cache-Control: private, no-store`.
  Las acciones versionadas reciben `expectedVersion` como string decimal
  e `Idempotency-Key` UUID v4. Actores con sesión y autoridad vigente
  recuperan su resultado antes de volver a ejecutar una intención.
- El recibo de alta se lee en `GET /stores/creation-receipts/:requestKey?businessId=…`.
  Para otros comandos, usar `GET /stores/:storeId/receipts/:requestKey?businessId=…&operation=…`
  bajo `/api/v1/ecommerce`. El cuerpo lleva `receipt: null` o un recibo
  con la clave, la operación y el resultado. El servidor separa
  `VERSION_CONFLICT` de `IDEMPOTENCY_KEY_REUSED`.
- Las categorías salen en páginas limitadas. El filtro recibe
  `status=active|inactive|all`, `search`, `cursor` y `limit`.
  La vista de detalle `GET /categories/:categoryId` permite comparar
  una edición si cambia el nombre, slug o actividad. El archivo y la
  reactivación usan `PATCH /categories/:categoryId/status`. Si hay
  asignaciones, el comando pide un motivo. La asignación se guarda
  con revisión propia y conserva los vínculos históricos inactivos.
- Las migraciones aditivas de contenido y asignaciones conservan las filas
  base de Negocios y la identidad de tienda. Las FKs compuestas validan
  el ámbito entre tienda, producto y categoría. La reversión protege las
  filas guardadas y el escritor bloquea el negocio antes de cambiar sus
  agregados.

[QA de EC-F0-09](../../../evidence/ecommerce-f0-09-market-draft-20261210.md).

## Decisiones de primera versión

| ID | Definición | Impacto en la ejecución |
| --- | --- | --- |
| I1 | Secciones fijas con contenido editable. Inicio y Productos obligatorios. Las demás usan switch en Ecommerce. | Plantilla con claves versionadas y borrador de contenido por tienda. |
| I2 | Categorías planas con varias categorías por producto. | Relación de muchos a muchos acotada al negocio y la tienda. |
| I3 | Asignación desde la ficha de Productos. | Editor explícito con carga de opciones y vínculos al abrirse. El panel de Ecommerce se monta desde su pestaña. |
| I4 | Guardar como borrador interno en el primer corte. | F0 prueba persistencia y recuperación. La salida a tienda pública tiene sus propias etapas. |
| I5 | Editan el dueño del negocio y `super_admin`. | En F0 la pantalla privada de configuración se ofrece a estos operadores y Server revalida la acción. |
| I6 | Nosotros, Contacto y Preguntas frecuentes en el primer corte. | Tres secciones opcionales con switch y editor propio dentro de la plantilla fija. |

I1–I6 recogen las respuestas del usuario del 2026-12-07.

## Aceptación a incorporar en QA

| Caso | Entrada normal y contraste |
| --- | --- |
| EC-F0-MKT-01 · Carga por activación | Con build y caché reproducibles, verificar tab en escritorio y selector en móvil. Capturar cero solicitudes propias desde detalle y secciones vecinas. Contabilizar import y lecturas al seleccionar Ecommerce. |
| EC-F0-MKT-02 · Salida y recuperación | Probar error del chunk, fallo de lectura, volver, cerrar sesión y cambio A/B durante una respuesta lenta. Recuperar en el panel con su ámbito vigente. |
| EC-F0-MKT-03 · Borrador y autoridad | Configurar dos tiendas en un artefacto. Comprobar Inicio y Productos obligatorios y los switches de Nosotros, Contacto y Preguntas frecuentes apagados al crear. Guardar contenido, apagar, recargar y volver a encender. Incluir orden de preguntas, formato de contacto, permiso revocado y datos de otro negocio. Usar roles aislados para autorización y una cuenta `super_admin` en QA funcional. |
| EC-F0-MKT-04 · Productos | Dar de alta un producto en Productos y abrir su ficha. Comprobar cero llamadas de categorización antes del editor y una lectura acotada al abrirlo. Asignar dos categorías, reabrir y probar archivo, categoría ajena y edición simultánea. Cotejar ficha y elegibilidad POS/OCR. |

Los resultados locales están en la [evidencia de EC-F0-08](../../../evidence/ecommerce-f0-08-market-activation-20261210.md)
y [EC-F0-09](../../../evidence/ecommerce-f0-09-market-draft-20261210.md).

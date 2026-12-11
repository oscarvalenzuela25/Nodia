# Recorrido del dueño en Market → Ecommerce

> Discovery del 2026-12-07. Recorrido candidato sobre el comercio
> ficticio Almacén Naranjo. Los nombres de las acciones se proponen
> para revisión.

[Borrador de F0](market-f0.md) ·
[Salida de catálogo de F1.1](f1-scope.md) ·
[Panel de administración](client-and-storefront.md#ec-f1-07--administración-de-tienda-y-catálogo) ·
[Ficha candidata de NodiaAI](../../../nodia-ai/knowledge/nodia-ecommerce/features/storefront-and-publication.md).

F0 cubre la configuración y el guardado interno de las secciones y
categorías. F1.1 amplía el mismo panel con marca, dominio, fichas web,
vistas previas, publicación y apertura de la vitrina.

## Punto de partida

El dueño ya tiene acceso al negocio Almacén Naranjo en Negocios.
Para el ejercicio, Market → Productos contiene un SKU de pan de
molde y dos SKUs de leche entera, de 500 mL y 1 L. Son registros de
muestra del mismo negocio. El nombre público es **Almacén Naranjo**,
el idioma de ejemplo es español de Chile, la moneda es CLP y la zona
horaria es America/Santiago. El dominio del laboratorio puede ser
`a.ecommerce.test`. La primera salida del piloto usará el dominio
que ya controla ese comercio.

Ecommerce gestiona contenido, marca, dominio y presentación web.
Productos es el origen comercial del SKU, su actividad, precio y
asignación de categorías. El dueño opera en el negocio de la ruta.
En F0 también puede hacerlo `super_admin`. En F1, Server comprueba
la capacidad efectiva de cada acción de contenido, dominio o catálogo.
[Tienda, autoridad y dominio](platform-catalog-inventory.md#ec-f1-02--tienda-dominio-autoridad-y-configuración).

## 1. Configurar el borrador en F0

1. Abrir **Negocios → Almacén Naranjo → Market → Ecommerce**.
   La selección del tab inicia sus lecturas. El panel identifica
   el negocio y muestra **Configurar tienda** si el estado está
   vacío. Si ya existe configuración, abre **Contenido** con el
   borrador de ese negocio.
2. Confirmar el nombre público, idioma, moneda y zona horaria con los
   datos conocidos o elegidos por el dueño. Usar la versión registrada
   de la plantilla fija. Al confirmar **Configurar tienda**, Server
   crea la tienda y su contenido inicial en la misma transacción y
   devuelve el recibo. Una reapertura recupera esa tienda.
3. En **Contenido**, completar Inicio y Productos. Los dos destinos
   están habilitados por la plantilla. Los switches opcionales
   empiezan apagados. El dueño puede escribir el contenido de una
   sección apagada y activarla en su próxima revisión.

   | Sección | Ejemplo en el editor |
   | --- | --- |
   | Inicio | Titular **Tu almacén de todos los días** y bienvenida **Abarrotes, bebidas, limpieza y cuidado personal.** |
   | Productos | Título **Productos** e introducción **Encuentra tus productos de despensa y cuidado del hogar.** |
   | Nosotros | Preparar un texto breve del negocio. En el ejercicio se activa para revisar que aparece el enlace en la vista previa. |
   | Contacto | Dejar apagado en la muestra. Registrar datos públicos verificados cuando el comercio decida habilitarlo. |
   | Preguntas frecuentes | Dejar apagado en la muestra. El editor permite ordenar y guardar preguntas. |

4. En **Categorías**, crear **Abarrotes** y **Bebidas** como
   categorías planas de la tienda. Abrir cada producto en
   **Market → Productos** y pulsar **Editar categorías de la tienda**.
   Asignar Abarrotes al pan y Bebidas a ambos SKUs de leche. El
   selector carga opciones y vínculos al abrirse y admite varias
   categorías activas. El guardado de vínculos tiene su propia revisión.
   [Borrador y categorías](market-f0.md#ec-f0-09--borrador-de-secciones-y-categorías).

## 2. Guardar y retomar un borrador

1. Pulsar **Guardar borrador** en el editor de contenido. El panel
   envía la versión leída y los campos de la plantilla. Server
   valida claves, tipos y límites y admite textos incompletos en F0.
   Los requisitos de publicación se verifican en F1.1.
2. Durante la escritura, mostrar **Guardando…** en la acción. Al
   confirmar la escritura, mostrar **Borrador guardado** con su
   revisión y la hora registrada. Mantener la confirmación en el
   editor y emitir el aviso traducido de guardado. La revisión que
   ya esté visible conserva su contenido hasta otra publicación.
3. Volver a abrir el tab y comprobar que aparecen los textos y
   switches guardados. Apagar Nosotros y guardar conserva su texto
   para una futura activación. Las categorías y sus vínculos se
   consultan desde su vista propia. Las acciones de esas vistas
   muestran su resultado y revisión.
4. Ante un error de campo, conservar lo escrito y llevar el foco al
   error. Si falla un modal, mantenerlo abierto con su contenido.
   Ante un conflicto de versión, mantener los cambios locales,
   leer la última versión y pedir al dueño que revise las diferencias
   antes de un nuevo guardado. Si se pierde la respuesta, consultar
   el recibo antes de repetir la misma intención.
5. Si el dueño cambia de negocio o sale con cambios locales, ofrecer
   guardar, seguir editando o salir sin guardar. Al entrar al otro
   negocio, cargar sus recursos desde su propio ámbito. El panel se
   detiene al dejar Ecommerce y descarta respuestas del contexto
   anterior.

[Reglas de interacción](client-and-storefront.md#reglas-de-interacción-y-datos) ·
[Revisión de contenido](shared-runtime.md#marca-navegación-páginas-y-políticas-de-f1-02-a-f1-08).

## 3. Preparar la vitrina de F1.1

1. Retomar la tienda guardada. En **Ecommerce → Contenido**, completar
   la marca con el logo, los colores de la plantilla y el medio
   editorial de Inicio si el comercio lo aporta. Revisar los destinos
   que mostrará la cabecera y guardar esa revisión de contenido.
2. En **Dominios**, registrar el host existente del comercio. La
   pantalla muestra el reto de verificación, su avance y la acción
   pendiente. El dominio queda apto para seleccionar como canónico
   al verificar DNS, TLS y el host exacto. La edición, guardado y
   vista previa privada están disponibles mientras se verifica.
3. En **Publicaciones**, abrir un borrador de ficha para **Leche
   entera**. Confirmar título, slug, descripción y medios. Usar
   **Presentación** para mostrar las opciones **500 mL** y **1 L**.
   Vincular a cada opción su SKU existente en Productos y revisar
   el precio que Server resuelve para ese SKU.
4. Preparar **Pan de molde** como ficha de un SKU. Si se incorpora
   una imagen, usar un medio autorizado del negocio, texto
   alternativo informativo cuando corresponda y portada definida.
   Guardar cada ficha en su propia revisión y mostrar cualquier
   motivo de ineligibilidad. La marca editorial de Productos
   `is_publish` forma parte de la elegibilidad. La visibilidad
   pública depende de la publicación de Ecommerce.

[Ficha y variantes](platform-catalog-inventory.md#ec-f1-03--ficha-sku-variante-colección-y-precio) ·
[Medios y publicación editorial](platform-catalog-inventory.md#ec-f1-04--medios-y-publicación-editorial).

## 4. Revisar la vista previa privada

1. Desde **Ecommerce → Contenido**, pulsar **Vista previa y publicación** sobre una
   revisión guardada. La cabecera indica **Vista previa privada**,
   nombre de tienda y revisión de contenido. Si hay cambios locales,
   indicar qué revisión se está mostrando y ofrecer guardar para
   revisar los cambios nuevos.
2. Revisar Inicio, el encabezado, Productos y los enlaces de las
   secciones habilitadas en escritorio y móvil. En la muestra se ve
   Nosotros al activarlo y se oculta al apagarlo. La vista candidata
   de contenido usa los datos de catálogo publicados disponibles.
   Antes de la primera ficha puede mostrar el estado de catálogo
   vacío.
3. Abrir la vista previa desde el editor de **Leche entera**.
   Indicar la revisión de ficha y de marca usada. Como propuesta,
   aplicar el contenido público vigente y usar el borrador de marca
   guardado cuando todavía no haya publicación. Revisar portada,
   texto, opciones y precio. Al alternar 500 mL y 1 L, comprobar que
   cada presentación corresponde a su SKU. Mostrar medios pendientes
   o variantes ineligibles y cómo corregirlos antes de confirmar.
4. Volver al editor de origen. Tras corregir, guardar y abrir la
   nueva revisión. Si otra sesión cambia la ficha o el contenido,
   conservar la identidad de la revisión que se revisó y pedir una
   nueva revisión antes de confirmar otro contenido.

Cada vista previa exige sesión y autoridad vigente sobre negocio,
tienda y recurso. Sirve `private, no-store` y `noindex`. La
composición propuesta se resuelve desde el editor correspondiente.
El contrato implementado fija las revisiones de borrador y configuración en la solicitud de vista previa.
[Reglas de indexación y preview](storefront-seo.md#rutas-y-reglas-de-indexación).

## 5. Publicar y abrir la primera tienda de F1.1

| Acción del dueño | Confirmación y resultado esperado |
| --- | --- |
| **Publicar contenido** en Ecommerce → Contenido | Confirmar negocio, tienda, revisión guardada, secciones y cambios de navegación. Server valida versión, pautas editoriales, enlaces, medios y capacidad sobre contenido. Registra la revisión pública de contenido e identifica la versión pendiente de activación en la vitrina cuando corresponda. |
| **Activar tienda** en Ecommerce → Inicio | Con el dominio canónico activo y la configuración pública válida, confirmar el host y la apertura de la navegación. Recuperar el recibo de la transición. Durante la primera apertura puede verse el estado de catálogo vacío hasta que se sirvan las fichas. |
| **Publicar ficha** desde Publicaciones | Confirmar la revisión de Leche entera y, en su propio comando, la de Pan de molde. Cada ficha requiere al menos una variante elegible con producto activo, `is_publish` y precio válido. Mostrar cuáles variantes se proyectarán y por qué se excluye alguna seleccionada. Recuperar el recibo del comando de esa ficha. |
| **Ver en tienda** desde el recurso publicado | Ofrecer el enlace público del dominio canónico cuando se observe la revisión esperada servida. Revisar las fichas y el listado como visitante antes de compartir la tienda. |

El contenido puede quedar registrado con la tienda en borrador. La
apertura usa la transición propia de la tienda. En este recorrido,
las primeras fichas se publican después de activar la navegación.
La primera salida de catálogo conserva `acceptsNewOrders=false`.
[Alta y activación](platform-catalog-inventory.md#ec-f1-02--tienda-dominio-autoridad-y-configuración) ·
[Publicación de contenido](shared-runtime.md#marca-navegación-páginas-y-políticas-de-f1-02-a-f1-08).

### Estados que ve el dueño

| Observación | Mensaje y acción propuesta |
| --- | --- |
| Escritura confirmada del borrador | **Borrador guardado**. Mostrar revisión y permitir seguir editando. |
| Ficha aceptada con `202` | **Preparando publicación**. Identificar la ficha, su revisión y el estado del intento. El dueño puede salir y retomar el seguimiento desde Publicaciones. |
| Revisión registrada y entrega pendiente | **Actualizando tienda**. Mostrar la revisión registrada y, cuando se conozca, la que sirve el sitio. Un `201` de publicación de ficha acredita la activación de su publicación en Server. La entrega se comprueba por separado. |
| Visibilidad confirmada | **Visible en tienda**. Mostrar enlace y revisión observada. |
| Validación fallida o publicación rechazada | Informar la causa y el recurso que se debe corregir. El borrador sigue editable. Consultar la revisión pública vigente antes de informar qué sigue visible. |
| Entrega pendiente o fallida tras publicar | Conservar el recibo y mostrar el estado observado. Si hay una versión previa vigente y válida, identificarla como la que sigue visible. Una representación requerida temporalmente ausente usa el estado `503` del contrato de vitrina. |

Los estados son etiquetas de interfaz derivadas de evidencia del
recurso. Dar seguimiento sólo al recurso abierto y a sus intentos
pertinentes. La vista debe poder recuperar el estado tras recargar.
La forma de exponer a Client la evidencia de entrega queda por fijar
con el carril de render. [Regeneración, activación y recuperación](storefront-seo.md#entrega-estática-y-regeneración-selectiva).

## 6. Comprobar y mantener lo publicado

1. Abrir el host canónico como visitante. Comprobar Inicio,
   Productos, Abarrotes y Bebidas. El pan aparece en Abarrotes y
   la leche aparece una vez en Bebidas con sus dos presentaciones.
   Validar texto, fotos, moneda y precio con la proyección. Si la
   disponibilidad es desconocida, se omite esa indicación.
2. Cambiar el título de Inicio y guardar. Comprobar que la vista
   previa muestra la nueva revisión y que el sitio sigue mostrando
   la revisión anterior mientras el cambio permanece en borrador.
   Publicar contenido y revisar la misma URL de Inicio cuando se
   observe la entrega de esa revisión.
3. Cambiar la descripción de Leche entera, guardar, previsualizar
   y publicar esa ficha. Retirar la ficha desde su editor con la
   confirmación correspondiente. Verificar su salida de Productos,
   Bebidas y sitemap y el `404` de la URL retirada, incluso con una
   caché previa. Apagar Nosotros y volver a publicar contenido
   elimina su enlace y ruta pública y conserva el texto en el editor.
4. Si falla un comando con respuesta perdida, recuperar su recibo
   como el actor autorizado para la misma intención. Si corresponde
   reenviar, usar la misma clave y el mismo comando. Si cambió lo
   que el dueño confirma, releer la revisión y usar una nueva
   intención. Si cambió el negocio o se revocó el acceso, resolver
   el ámbito antes de mostrar datos o retomar la operación.
5. Repetir el recorrido con Casa Bruma para verificar que cada
   negocio conserva su borrador, fichas, host y publicación. La
   misma plantilla admite ambos surtidos. El primer corte de F2
   añade **Para la once**, su orden editorial y Marca y Presentación
   desde Organización, sobre fichas que ya se pueden publicar.

[Aceptación de F1.1](verification-and-rollout.md#casos-de-aceptación-que-pasan-a-la-suite) ·
[Apertura del piloto](verification-and-rollout.md#ec-f1-21--habilitar-las-tiendas-del-piloto) ·
[Discovery de catálogo de F2](f2-catalog-discovery.md).

## Operaciones del contrato candidato

Las rutas se indican bajo `/api/v1/ecommerce`. El panel identifica
qué recurso guarda o confirma. Los comandos versionados comparan
`expectedVersion` con la revisión leída de ese recurso y las
operaciones recuperables mantienen su clave de intención.

| Acción | Contrato de referencia |
| --- | --- |
| Abrir Ecommerce y configurar una tienda | `GET /stores?businessId=…` y `POST /stores`. |
| Leer contenido y guardar borrador | `GET /stores/:storeId/content` y `PUT /stores/:storeId/content/draft`. |
| Preparar y editar una ficha web | `POST /stores/:storeId/listings` y `PUT /stores/:storeId/listings/:listingId`. |
| Revisar la composición guardada | `GET /stores/:storeId/content/preview`. Identifica la revisión del borrador y de ajustes. |
| Publicar o recuperar contenido | `POST /stores/:storeId/content/publications`. Requiere `content:publish` y genera el recibo `publish_store_content`. |
| Activar la tienda | `POST /stores/:storeId/transitions` con acción `activate`. |
| Publicar una ficha o consultar su intento | `POST /stores/:storeId/listings/:listingId/publications` y lectura del `publicationRequestId` en el mismo recurso. |
| Recuperar el resultado de un comando de tienda | `GET /stores/:storeId/receipts/:requestKey?operation=…`. El alta usa el recibo de creación por negocio. |

[Tienda, fichas y recibos](platform-catalog-inventory.md) ·
[Revisiones de contenido](shared-runtime.md#marca-navegación-páginas-y-políticas-de-f1-02-a-f1-08).

El candidato F1-07 permite guardar fondo y acento y elegir logo o
portada de Inicio entre los medios publicados disponibles. Se puede
publicar la composición tipográfica al preparar el primer contenido
y añadir imágenes cuando haya fichas publicadas. El historial del
editor presenta la versión publicada y permite regresar a una
anterior con un nuevo recibo.

## Revisión al cierre de F0

El [traspaso EC-F0-07](f0-handoff.md#recorrido-editorial-revisado)
contrasta los mensajes del alta, el borrador y las asignaciones con el
candidato de Market. Los estados de vista previa y publicación se
validan con los [perfiles de prueba](storefront-pilot-profile.md)
durante F1.1.

## Decisiones para revisar

- Confirmar que el dueño identifica el borrador, la vista previa y
  la revisión visible en cada pantalla. Revisar los destinos de
  **Publicar contenido**, **Activar tienda** y **Publicar ficha**
  con el ejemplo del primer alta.
- Acordar las señales de estado entre Server, la entrega pública y
  Client. En desarrollo, verificar guardado con respuesta perdida,
  conflicto, dominio pendiente de TLS, medios en preparación,
  entrega retrasada, retiro y aislamiento entre ambos comercios.
- Reunir la muestra del comercio piloto y verificar el dominio al
  preparar su salida. Checkout, cobro, entrega y postventa conservan
  su revisión conjunta posterior.

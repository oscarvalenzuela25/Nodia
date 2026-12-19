# Nodia Ecommerce — plantilla comercial y vitrina de referencia

> Revisión del 2026-12-12. El usuario confirmó la plantilla comercial
> reutilizable como objetivo del producto y autorizó EC-F1-21A en laboratorio.
> La entrega a ambientes compartidos requiere su propia verificación.

## Resultado y cambio de alcance

`nodia-ecommerce` será la base reproducible para crear sitios completos de
venta. Un nuevo cliente puede partir de una copia versionada, configurar su
marca, tienda, dominio y operación, y reutilizar el módulo de `nodia-server`.
El proyecto de referencia sirve para demostrar y verificar ese producto con
datos de prueba. El comercio de cada cliente tendrá su propio catálogo y podrá
habilitar la compra pública cuando complete la calificación comercial.

El [corte anterior de EC-F1-21](verification-and-rollout.md#preparación-del-corte-estable-del-catálogo)
reservaba `ecommerce.nodia-tools.cv` para un catálogo real e indexable.
La propuesta asigna ese host a demo y prueba privada. El corte anterior queda
en pausa mientras se aprueba esta revisión. El PR #212 y su preview siguen
siendo evidencia del catálogo, la búsqueda y el pipeline, con compras
deshabilitadas. El futuro comercio público usa su propio dominio aprobado.
[Preview exacto del merge](https://2409ecda.nodia-ecommerce-pilot.pages.dev/) ·
[ADR-132 propuesto](../../../architecture/decisions/ADR-132-ecommerce-reference-audiences.md).

## Alcance de la plantilla comercial

| Alcance | Entrega |
| --- | --- |
| Base común | Vitrina con Inicio, catálogo, fichas, variantes, categorías, búsqueda y SEO. Gestión de tienda y catálogo en Market. Carrito, checkout, pagos, pedidos y despacho se completan en el bloque comercial del plan antes de vender en línea. |
| Configuración de cada cliente | Marca, colores, contenido, dominio, catálogo, moneda y configuración de pago y entrega. Cada copia parte de una versión identificable y usa los negocios y tiendas de su propio ámbito en Nodia Server. |
| Ajustes a pedido | Las personalizaciones que excedan la configuración se acuerdan por cliente. Una mejora aplicable a más comercios puede pasar a una versión posterior de la plantilla. |

Para cerrar la base comercial, levantar dos tiendas de referencia desde la
misma versión. Cambiar marca, dominio y catálogo por configuración. Verificar
el recorrido desde la publicación hasta un pedido pagado en sandbox y su
preparación, con stock, datos y permisos separados. Cada cliente requiere
su propia validación y autorización antes de admitir cobros reales.
[Secuencia comercial](f1-scope.md#secuencia-confirmada) ·
[Compra, pagos y despacho](purchase-payments-fulfillment.md).

## Audiencias y fuentes

| Entrada | Quién la ve | Datos y comportamiento |
| --- | --- | --- |
| `ecommerce.nodia-tools.cv` · demo pública | Visitantes y cuentas ajenas al negocio de referencia | Entrada de demo identificada como tal. Sin Market conectado muestra la vista de mantenimiento con acceso a Market demo. |
| **Market demo → Ecommerce → Ver vitrina** | La persona que opera el espacio demo del navegador | Catálogo y contenido de su único Ecommerce activo y publicado. La vista usa el mismo build de la vitrina. |
| **Settings → Ecommerce → Ver tienda de prueba** | Sólo el `super_admin` activo que figura como dueño del negocio semilla, con sesión vigente | Negocio de prueba persistido en Nodia Server. La vista está en mantenimiento mientras Ecommerce esté inactivo o `unpublished`. Compras deshabilitadas. |
| Dominio del cliente que copie la plantilla | Compradores y operadores según sus rutas | Catálogo público separado de la gestión. Carrito, checkout, pagos y despacho cuando el cliente esté habilitado. |

La entrada directa ofrece la demo. Para el primer corte se propone abrir
la variante productiva desde Settings en el mismo host. Priorizar la lectura
autenticada con la sesión vigente de Client y proyectar únicamente los datos
necesarios al visor privado. El laboratorio debe verificar el canal con Pages.
Server comprueba la sesión, el rol activo y que el usuario coincida con el
propietario persistido del negocio semilla antes de entregar cualquier dato.
La autorización de prueba se aplica a ese negocio y su tienda.
El HTML público, archivos estáticos, medios, sitemap y caché del host de
referencia quedan fuera de la proyección privada. Las vistas de referencia
usan `noindex`. Los accesos privados sin sesión o permiso reciben el rechazo
correspondiente del API. El dominio técnico de Pages sigue el mismo control
de recursos privados. La respuesta privada de Pages Functions controla su
`Cache-Control: private, no-store`. Los assets versionados siguen en CDN.
[Autoridad por destino](../../../mvp/89-module-access-and-user-data-scope.md) ·
[Headers de Pages Functions](https://developers.cloudflare.com/pages/configuration/headers/).

El candidato C ofrece **Abrir Market demo** desde la vitrina de referencia.
`/demo/market` monta el repositorio local de Negocios, tanto en sesión
anónima como con una sesión vigente. La selección pertenece al perfil del
navegador. Las rutas normales conservan la autoridad de la cuenta. Los
estados de restauración, renovación e indisponibilidad mantienen el flujo
de recuperación de sesión.
[Plan117 §2](../../../mvp/117-browser-demo-mode-plan.md#2-sesión-autoridad-y-referencia-codex).

## Activación y publicación

Activar elige qué negocio alimenta la vitrina. Publicar fija qué revisión
editorial se muestra. Se conserva una sola selección activa por espacio
demo local y una por instalación o host de referencia. En el host de
referencia la selección se limita al negocio semilla en el primer corte.
Cada instalación de cliente
conserva su propio ámbito. El índice actual de una tienda por negocio
en Server y la resolución por dominio siguen siendo contratos del producto.
[ADR-128](../../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md).

| Transición | Resultado verificable |
| --- | --- |
| Crear Ecommerce | Empieza `unpublished` y fuera de la selección activa. El borrador permanece editable. |
| Activar con selección vacía | Guarda la tienda elegida. Si sigue `unpublished`, Inicio muestra mantenimiento y sus fichas quedan fuera de la vitrina. |
| Activar con otra tienda ya activa | Devuelve conflicto y muestra qué Ecommerce se debe desactivar primero. Conserva la selección y ambos borradores. |
| Publicar la tienda activa | Muestra sólo la revisión publicada de ese negocio. Los cambios editoriales posteriores pasan por el borrador. |
| Desactivar | Libera la selección, conserva las revisiones y vuelve a mantenimiento. Las rutas y medios de la selección anterior dejan de mostrarse. |
| Activar otro negocio en demo | Lee únicamente los datos del nuevo seleccionado. Si ya fue publicado, recuperar su propia revisión. Si es nuevo, muestra mantenimiento. |

Guardar la selección y su revisión en una transacción. En demo usar una
transacción del agregado de negocios en IndexedDB. En Server usar un registro
único por ámbito con versión esperada y exclusión en la base. Traducir
el conflicto local y el `409` de Server. Una publicación conserva la
fuente comercial del SKU que corresponda a su ámbito, incluidos los cambios
de precios o retiro que ya cubre el catálogo de Server. Distinguir la
desactivación aquí del estado `paused` vigente, que puede conservar el
catálogo visible. Al cambiar de revisión o contexto descartar lecturas,
medios y cachés de la selección anterior, incluidas respuestas tardías.

### Primer ingreso con Ecommerce inactivo

1. **Seed.** Crear el negocio de prueba del `super_admin` designado y
   registrar su identidad protegida. La primera lectura de Ecommerce
   devuelve `store: null` y la selección activa está vacía. El negocio
   abre Market con sus secciones habituales.
2. **Abrir Market.** Productos y las otras secciones funcionan desde el
   inicio. Ecommerce está disponible como pestaña para su dueño y carga
   su panel y consultas al abrirla. Esa primera visita muestra el estado
   sin tienda configurada y la acción propuesta **Activar Ecommerce**.
   [Entrada existente de Market](market-f0.md#ec-f0-08--entrada-y-carga-exclusiva-por-activación).
3. **Activar Ecommerce.** Al guardar la configuración inicial, reutilizar
   el alta de tienda y seleccionar ese Ecommerce de forma consistente.
   La tienda se crea en `draft`, con contenido `unpublished`. La
   selección de referencia habilita la gestión y deja visible la pantalla
   de mantenimiento en la vitrina privada. El estado público de tienda
   activa conserva sus precondiciones de dominio y publicación.
4. **Publicar y volver a probar.** Publicar la revisión muestra el catálogo
   del backend sólo en la vitrina privada del dueño. Desactivar vuelve a
   mantenimiento y guarda lo configurado para un próximo ensayo. El
   catálogo demo usa su propia selección local. Las compras permanecen
   deshabilitadas durante todo el recorrido.

## Market demo y acceso a la vitrina

1. Agregar Ecommerce al Market local usando sus negocios y productos
   existentes. Los datos de demo, imágenes, borradores, selección y revisión
   permanecen en su IndexedDB. Guardar y publicar la proyección de campos
   visibles de catálogo, contenido, categorías, unidades, precios y opciones.
2. Abrir la vitrina desde Market en una vista embebida del subdominio.
   `nodia-tools.cv` y `ecommerce.nodia-tools.cv` tienen IndexedDB distintos.
   Validar un intercambio entre ventanas con `postMessage` y `MessageChannel`.
   Comprobar origen exacto, ventana, esquema y revisión. Enviar los campos
   necesarios para mostrar la tienda. Las imágenes locales viajan como recursos
   acotados y sus URLs se liberan al descartar la vista.
3. Ante un cambio confirmado en otra pestaña, releer la selección local y
   avisar al visor. Al desactivar, retirar, restablecer la demo o cambiar de
   contexto, invalidar el canal y limpiar catálogo, búsqueda, medios y estado
   de la tienda anterior. Ante pérdida de conexión, volver a mantenimiento
   hasta reconstruir la proyección desde Market.
4. La entrada directa en el subdominio abre la demo sin datos de ese Market.
   Para mostrar el catálogo personal, usar **Ver vitrina** desde el mismo
   perfil del navegador. Calificar esa apertura con las cabeceras vigentes,
   recarga y dos pestañas. El payload comprende datos visibles de demo.
   La sesión de Nodia, los datos de cuenta y los datos privados de Market
   permanecen en sus contextos.
   [Política de mismo origen](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy) ·
   [Mensajería entre ventanas](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage).

### Implementación del candidato C

- El agregado local guarda `ecommerce:v1` en el object store `businesses`.
  La escritura de Ecommerce lee el registro y los productos de `current`
  en una transacción de IndexedDB. La revisión esperada protege activación,
  borrador y publicación. Los Client anteriores conservan su lectura de
  `current`. **Restablecer demo** limpia ambas claves y avisa a las demás
  pestañas.
- **Publicar vitrina** congela contenido, idioma, categorías y opciones
  editoriales. Lee nombre, precio en CLP, unidad e imagen de los productos
  locales visibles. El borrador y los productos se pueden seguir editando.
  Una publicación posterior captura los cambios. Desactivar preserva
  borrador y publicación, y retirar elimina la publicación guardada.
- En el lab, Client configura `VITE_ECOMMERCE_DEMO_ORIGIN`. La vitrina SSR
  usa `NODIA_ECOMMERCE_REFERENCE_ORIGIN` y
  `NODIA_ECOMMERCE_DEMO_CLIENT_ORIGIN` para el host de referencia, sin barras
  finales. `/` lleva a `/demo` en ese origen. El documento usa `noindex`,
  `private, no-store` y restringe el iframe al origen de Client. La
  configuración de Cloudflare Pages se verifica en E.
- El iframe comprueba origen, ventana, nonce y esquema antes de aceptar
  la proyección por `MessageChannel`. Una revisión obsoleta del canal se
  descarta. Invalidar renegocia el puerto y vacía búsqueda, catálogo y
  medios. Si se pierde el puerto, el visor vuelve a mantenimiento.

## Negocio semilla y Settings

**Negocio semilla.** La migración aditiva `1794380000000` crea el registro
singular de referencia. Después de migraciones y Core, ejecutar el seed
transaccional en la instalación de referencia. El seed crea **Comercio de
referencia Ecommerce** para la cuenta activa con rol `super_admin` de
`BOOTSTRAP_SUPER_ADMIN_EMAIL`.
La plataforma garantiza al menos un administrador activo. La selección del
propietario requiere una identidad configurada. Persistir instalación,
negocio y propietario con una clave estable de sistema. La referencia a
la tienda se establece con la primera activación explícita. Al repetir o
correr en paralelo, conservar el negocio, la selección, las ediciones y
las revisiones existentes. El primer inicio queda inactivo.
Una identidad ausente, inválida o revocada exige recuperación explícita.

**Protección del negocio.** La baja que elimina el negocio de sistema devuelve
`409 ECOMMERCE_REFERENCE_BUSINESS_PROTECTED` con un mensaje traducible. Proteger la misma
invariante en persistencia ante bajas indirectas desde el seed, incluso
antes de crear la tienda. El CRUD actual ofrece desactivación y la FK de
una tienda creada restringe el borrado físico de su negocio. Verificar
la protección antes y después del alta de Ecommerce. La desactivación del negocio
protegido desde Negocios recibe el mismo rechazo de dominio. Market
permite desactivar su Ecommerce y conservar sus borradores.
[Bootstrap de Core](../../../../nodia-server/src/auth/use-case/seed-auth.use-case.ts) ·
[Entidad de tienda](../../../../nodia-server/src/ecommerce/entities/ecommerce-store.entity.ts).

### Contrato de activación de referencia

- `GET /api/v1/ecommerce/stores?businessId=…` devuelve `store: null` y
  `reference: {active: false, version: "1"}` al dueño en el primer acceso.
  La consulta también comprueba el rol activo. Las tiendas ordinarias
  conservan su respuesta.
- **Activar Ecommerce** reutiliza `POST /api/v1/ecommerce/stores`.
  Tienda en `draft`, selección y recibo se guardan juntos. El resultado
  incluye `reference: {active: true, version: "2"}`.
- `PUT /api/v1/ecommerce/stores/:storeId/reference-activation` recibe
  `businessId`, `active`, `expectedVersion` e `Idempotency-Key`.
  La versión controla escrituras concurrentes. El recibo recupera una
  intención repetida y la auditoría registra una sola transición efectiva.
- Los cambios de selección conservan la tienda y el contenido previo.
  El negocio de referencia permanece con estado comercial de borrador,
  con compras deshabilitadas y sin dominio público asignado.
  [Seed operativo](../../../../ops/production/README.md#seed-de-ecommerce-de-referencia).

### Market para pruebas con Server

El 2026-12-13 el usuario eligió el negocio semilla para los ensayos con
endpoints de Ecommerce. En la instalación dedicada, activar
`ECOMMERCE_REFERENCE_MARKET_ONLY=true` y la entrada de Market demo en
Client. El detalle de negocio devuelve `ecommerce_access: "demo"` si
el actor y negocio quedan fuera del Market de referencia. Client abre
`/demo/market` al elegir **Ecommerce demo**. El Server reserva el
resumen de tienda y las lecturas y mutaciones de administración de
Ecommerce al `super_admin` activo que figura como dueño en ambos registros.
Las instalaciones comerciales usan el contrato habitual por ámbito.

El catálogo de ensayo se prepara en la tienda de referencia en borrador,
con proyección privada para el propietario y compras deshabilitadas.
Las categorías, fichas, atributos y colecciones se mantienen desde
Market en su propio ámbito. La vista privada de referencia muestra
fichas. El corte estable queda en pausa.

**Gestor de Ecommerce.** Enlazar un destino de Settings autorizado en
Server por rol y ámbito. El dueño del negocio semilla puede consultar el
estado y abrir la vista privada de prueba. Los controles de escenarios
comprueban la autoridad de `super_admin`. Registrar actor, escenario, alcance y
versión. Aplicar los escenarios al recorrido de demo abierto para mostrarlos.
Los escenarios son estados simulados y sus cambios se limitan a la demo.
La activación real, el estado de publicación y la pausa real de compras
conservan sus propios comandos.

| Escenario de demo | Comportamiento observable |
| --- | --- |
| Mantenimiento | Muestra la pantalla sin catálogo. Sin publicación, la vitrina ya muestra ese estado por su regla normal. |
| Error de sistema | Presenta la pantalla controlada y una opción de recuperación. Los servicios reales permanecen disponibles. |
| Error de pago | La muestra simula un fallo y conserva la referencia ingresada durante el reintento. |
| Pagos deshabilitados | Permite navegar la publicación demo. El botón de la muestra informa la indisponibilidad de pagos. |

Los dos estados de pago pueden mostrarse en una vista de ejemplo antes de
conectar un checkout. El host de referencia conserva `acceptsNewOrders=false`.
Configurar una simulación carece de efecto sobre pasarela, pedidos, stock,
avisos y ambiente de cliente. Las compras de práctica usarán el simulador
del contrato comercial.

### Implementación del candidato D

- `/ecommerce-settings` usa el destino canónico de Ajustes Generales.
  En demo, el menú lateral muestra el acceso con un candado. Al abrirlo,
  la vista pide iniciar sesión. El permiso de módulo y el rol activo
  `super_admin` habilitan el gestor y el selector de escenarios.
  `GET /api/v1/ecommerce/reference/settings` muestra el estado de tienda
  solamente al propietario persistido. Otro administrador puede gestionar
  su propio escenario.
- `GET /api/v1/ecommerce/reference/storefront` y su subruta de medios
  autorizan al propietario sobre la selección y publicación vigentes.
  Market permite publicar fichas de la tienda de referencia seleccionada
  en `draft` sin asignar un dominio público. Cuando todavía faltan una
  activación o publicación, el visor muestra mantenimiento.
- Settings consulta Server con la sesión de Client y entrega la
  proyección al iframe de `/preview` por el canal entre orígenes.
  La proyección limita la vista a 24 fichas e indica si existen más.
  Las imágenes se validan con su revisión y digest. El HTML del visor
  incluye `noindex` y `private, no-store`. Mientras está abierto, se
  vuelve a comprobar la autoridad. El cambio de revisión o el fin de
  sesión invalida los resultados y libera las imágenes.
- La migración `1794390000000` añade el destino de Settings y la auditoría
  de simulaciones. `PUT /api/v1/ecommerce/reference/settings/scenario`
  serializa la versión por actor, exige `Idempotency-Key` y registra los
  cambios efectivos con alcance `settings_demo`. La opción guardada se
  aplica al visor `/demo/scenario`, que puede leer la publicación local
  vigente de Market demo. El reintento de error de sistema recupera
  sólo la apertura actual. La muestra de pago trabaja en memoria.

## Entregas y aceptación

| Corte propuesto | Trabajo secuencial | Condición de cierre |
| --- | --- | --- |
| **EC-F1-21A · Contrato y laboratorio** | Fijar perfiles de referencia y cliente. Probar el paso de una proyección sintética desde Market al host de preview. Validar el mecanismo de acceso privado con sesión Server y la separación de caché. | Apertura directa y desde Market, anónimo, usuario autenticado sin rol y administrador activo, vencido y revocado. Un payload de prueba sólo llega al contexto previsto. Conserva Pages y el VPS actual. |
| **EC-F1-21B · Seed y selección** | Agregar la protección de negocio y la selección única de Server en el laboratorio. Sembrar primero Core y luego el negocio de referencia. Reutilizar el alta explícita desde el estado vacío. Incorporar selección, desactivación y auditoría. | Market abre con `store: null` y consulta Ecommerce al abrir su pestaña. Activación manual crea el borrador. Instalación limpia, upgrade, reejecución y concurrencia. Borrado rechazado antes y después del alta. Vista en mantenimiento hasta publicar. |
| **EC-F1-21C · Market demo** | Implementar persistencia local y acceso acotado desde Ecommerce. Conectar el visor con el mismo build. Cambiar entre dos negocios e invalidar las revisiones anteriores. | Dos perfiles de navegador aislados, cambio entre dos negocios, dos pestañas, login/logout, recarga y restablecimiento. La demo opera sin escrituras remotas. |
| **EC-F1-21D · Settings y escenarios** | Agregar gestor para `super_admin`, vista privada del negocio semilla y simulaciones. Los escenarios de pago usan presentación hasta que exista flujo de práctica. | La degradación simulada es reproducible. Sólo el dueño `super_admin` activo llega a los datos de la tienda semilla. Anónimo, cuenta ordinaria y otro `super_admin` quedan fuera de esa proyección. |
| **EC-F1-21E · Entrega de referencia** | Integrar con CI y publicar sólo en preview para validar permisos, recursos, estado y recuperación. Medir CPU de la Function antes de promover al host estable. | En preview se comprueba el cambio seguro de contexto, ausencia de indexación y el bloqueo de compras. El corte estable requiere revisión del resultado. |
| **F2 y bloque comercial** | Completar vitrina, colecciones, atributos y filtros. Después aplicar los tickets existentes de reservas, checkout, pagos, pedidos, despacho y operación. Empaquetar configuración reproducible y guía de alta de un cliente. | Una copia limpia publica una marca distinta por configuración. Se verifica una compra en sandbox, conciliación y despacho. Cada activación real conserva la autorización comercial del plan. |

El alta repetible documenta configuración por ambiente, Pages, dominio y TLS,
acceso a Server, migraciones, seed, pruebas, backups y recuperación. Guardar
credenciales por instalación. Evitar duplicar reglas de ventas entre copias.
Conservar React Router y el módulo NestJS con PostgreSQL existentes. Varias
vitrinas pueden usar Nodia Server con sus propios negocios y tiendas.
Pages sirve los recursos estáticos y el checkout del cliente se incorpora
según el [modelo comercial](purchase-payments-fulfillment.md).
Medir el uso del VPS y de Pages con el candidato antes de comprometer su
capacidad.

## Primera prueba de EC-F1-21A

**Comprobada el 2026-12-12.** El Client real mostró Market con `store: null`
y cargó Ecommerce al abrir la pestaña. Los prototipos de dos orígenes
verificaron la proyección demo local y el acceso privado con Server.
Los ensayos usaron Pages local y datos sintéticos.
[Resultados de laboratorio](../../../evidence/ecommerce-f1-21a-reference-lab-20261212.md).

1. Levantar Client, Server y la vitrina desde el candidato de CI con una
   base de ensayo y dos negocios sintéticos. Abrir la vitrina de Pages en
   un host de preview y registrar los dos orígenes exactos que se probarán.
2. Proyectar un catálogo de prueba desde el repositorio demo en Client al
   visor. Comprobar que el acceso directo queda en mantenimiento, que el
   canal abierto muestra la revisión prevista y que recargar, retirar o
   cambiar de negocio invalida la revisión anterior.
3. Abrir la vista de prueba desde Settings y verificar la lectura de Server
   con el rol vigente y el propietario exacto. Probar también anónimo,
   cuenta ordinaria, otro `super_admin` y sesión revocada. Consultar HTML, catálogo, medios y sitemap desde ambos hosts.
   Verificar `noindex` en referencia y el bloqueo de caché en datos privados.
4. Registrar el mecanismo que funciona con las cabeceras vigentes, las
   rutas de entrada, el contrato de datos y los rechazos de cada caso.
   Cerrar el lab y usar ese contrato para el seed y el gestor.

## Candidato E en Cloudflare Pages preview

El Worker de referencia usa el build SSR de Ecommerce y se entrega
desde Direct Upload sólo en la rama `ec-f1-21e-reference`. El alias
HTTPS sirve los visores `/demo`, `/preview` y `/demo/scenario`.
El artefacto no contiene datos de catálogo. La URL inmutable atestigua
el paquete con su marcador. Los visores dinámicos se limitan al alias
exacto. Los assets versionados se sirven desde Pages sin pasar por el
Worker. Las regresiones del build se ejecutan en CI.

El Client compilado de ensayo usa el alias como destino del iframe y
Server local autoriza la vitrina privada. El Worker no recibe
credenciales de Client ni necesita un binding de Server. El canal local
proyecta los datos visibles. Las rutas de compra, catálogo directo y
sitemap devuelven `404`. La promoción al host estable requiere revisión.

[Operación del preview](../../../../ops/ci/README.md#vitrinas-de-referencia-en-pages-preview) ·
[Suite de Pages](../../../QA/nodiaEcommerce.md#las-dos-vitrinas-en-pages-preview--ec-f1-21e) ·
[Resultados de EC-F1-21E](../../../evidence/ecommerce-f1-21e-reference-pages-preview-20261212.md) ·
[Candidato D en laboratorio](../../../evidence/ecommerce-f1-21d-reference-settings-20261212.md) ·
[Resultados de EC-F1-21C](../../../evidence/ecommerce-f1-21c-market-demo-20261212.md) ·
[Resultados de EC-F1-21B](../../../evidence/ecommerce-f1-21b-reference-seed-20261212.md).
[Ficha de catálogo](../../../nodia-ai/knowledge/nodia-ecommerce/features/storefront-and-publication.md) ·
[Ficha de operación](../../../nodia-ai/knowledge/nodia-ecommerce/features/multi-store-operations.md).

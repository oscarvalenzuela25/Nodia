# F1 — aplicaciones, interfaces y recorridos

[Índice](README.md) · [Contratos de catálogo](platform-catalog-inventory.md) ·
[Contratos de compra](purchase-payments-fulfillment.md) ·
[Trabajos, contenido y datos](shared-runtime.md) ·
[QA y release](verification-and-rollout.md).

La tienda pública es una aplicación React/Vite. El equipo del comercio opera
desde **Negocios → Market → Ecommerce** en Nodia Client. La composición
administrativa amplía [el primer corte F0](market-f0.md). Los datos de
ejemplo pertenecen a pruebas. Las rutas se validan con sus APIs.

## EC-F1-01 — Crear la base de las aplicaciones

**Entrada.** [Cierre técnico de F0](f0-handoff.md) y
[perfiles sintéticos de vitrina](storefront-pilot-profile.md).
Comprobar el panel de Market, las dos configuraciones y ambos hosts
con el mismo artefacto.

1. Ampliar el módulo `nodia-server/src/ecommerce` según el patrón vertical
   de Server. Definir imports de autoridad, Catálogo/Inventario y
   almacenamiento en la frontera que les corresponda. Componer los
   casos de uso, controladores delgados, DTOs, repositorios y worker de
   trabajos durables según el ticket que los necesite. Conservar el
   registro existente en [AppModule](../../../../nodia-server/src/app.module.ts)
   y revisar la [política HTTP](../../../../nodia-server/src/authorization/http-module-policy.ts),
   arranque compilado, guards y registro de entidades/migraciones.
2. Conectar las vistas a `/business/:id?section=ecommerce` mediante la
   entrada desarrollada en F0. La sesión y autoridad del destino
   `/business` rigen el acceso. Comprobar el acceso desde el detalle y el
   enlace directo. Server verifica pertenencia a negocio, tienda y
   capacidad por acción. Los grupos del menú conservan su papel de
   presentación.
3. Crear `nodia-ecommerce/` como paquete independiente del monorepo con
   `package.json`, lockfile, configuración TypeScript/Vite, lint,
   Vitest, entrypoints del render elegido, ejemplos de configuración y
   scripts `dev`, `typecheck`, `lint`, `test`, `build` y operación del
   artefacto. Usar el conjunto compatible de React, TypeScript, Vite, MUI,
   Emotion, React Router, TanStack Query, Axios, RHF, Zod, i18next,
   Sileo y boneyard-js que referencia el [manifiesto de Client](../../../../nodia-client/package.json).
   Resolver cualquier ajuste del modo SSR/prerender con la comparación
   de F0 y fijarlo en el lockfile.
4. Implementar una composición mínima con rutas, proveedores, tema de tienda,
   traducciones, límite de error, transporte de la API y CSS global.
   Mantener el origen del comprador aislado. Reutilizar primitivas
   desacopladas de navegación y sesión de Client donde ya tengan contrato
   compatible. Extraer un paquete compartido sólo cuando tenga consumidores
   reales, build propio y un ahorro de duplicación comprobable.
5. Configurar transporte público de mismo origen. El backend controla
   cookies de comprador, permisos de operación y CSRF cuando aplique. SSR
   crea estado de petición, instancia de caché y cliente HTTP propios por
   request. El contenido privado se obtiene por un carril privado y evita
   deshidratar credenciales, PII o recursos autenticados al HTML cacheable.
   La app administrativa usa su sesión y
   [Axios de Client](../../../../nodia-client/src/config/axiosInstance.ts).
6. Conectar contratos OpenAPI de las nuevas superficies con tipos y
   validadores ejecutados de sus consumidores. Fijar errores y
   serialización antes de integrar el segundo consumidor. Añadir en CI
   detección de cambios de Ecommerce y los checks de base. El paquete
   promocionable y su activación se califican en F1-20.

**Cierre.** Server compilado expone una respuesta controlada por ámbito,
el router privado comprueba sesión/módulo y la tienda pública renderiza
la configuración correcta para A/B. El build y CI reproducen la versión a
partir de los lockfiles. Curl o el cliente HTTP de pruebas y el navegador
verifican 200, 404 y error de dependencia desde las entradas normales.

### Base implementada

`nodia-ecommerce` compila un artefacto React Router Framework Mode con
React, Vite, TypeScript y MUI/Emotion. La plantilla `standard` v1 toma la
identidad y el contenido del host. Un transporte Axios del servidor
valida la respuesta con Zod. i18next traduce la interfaz en español e
inglés. El HTML trae título, descripción, canonical y CSS de la tienda
desde la primera respuesta. Las rutas son `/`, `/productos` y
`/paginas/nosotros` cuando la revisión muestra esa sección.

Nodia Server atiende `GET /api/v1/ecommerce/storefront/bootstrap` con
`X-Nodia-Storefront-Key` y `X-Nodia-Storefront-Host`. El renderer fija el
origen con `NODIA_STOREFRONT_SERVER_ORIGIN` y ambos procesos reciben el
mismo `NODIA_STOREFRONT_INTERNAL_TOKEN` del entorno. El dominio canónico
activo recibe la revisión publicada de su tienda activa o pausada.
Un alias activo recibe sólo el destino canónico en ese contrato privado.
La vitrina convierte ese destino en una redirección de navegación.
[Dominio y verificación de EC-F1-02](platform-catalog-inventory.md#corte-de-vitrina). La lectura cruza dominio, tienda y publicación por
`business_id` y `store_id`. Los borradores siguen en el carril privado
de Market. La proyección de esta fase lleva `acceptsNewOrders: false`.

En `nodia-ecommerce`, ejecutar `npm ci`, `npm run typecheck`,
`npm run lint`, `npm test`, `npm run build` y `npm run test:build`.
`npm run start` sirve el build en loopback para QA. `runtime/render.mjs`
expone `renderStorefront(request)` para generar los documentos desde ese
mismo build. El laboratorio mapea los hosts `.test` a loopback y esas
respuestas llevan `noindex`. El job Ecommerce de CI valida el paquete y
Server comprueba la frontera HTTP con PostgreSQL descartable.

[Resultados y reproducción de EC-F1-01](../../../evidence/ecommerce-f1-01-two-stores-20261210.md) ·
[Casos de QA](../../../QA/nodiaEcommerce.md) ·
[Gestión de tienda y dominio · EC-F1-02](platform-catalog-inventory.md#ec-f1-02--tienda-dominio-autoridad-y-configuración).

## Reglas de interacción y datos

- Usar un namespace `ecommerce` para interfaz y errores en ES/EN.
  El locale de tienda selecciona formato de moneda y fechas. Los nombres
  y políticas cargados por el comercio pertenecen a su revisión. Si está
  ausente un dato requerido, mostrar el problema y su operación de
  corrección conforme al contrato.
- Las claves de TanStack Query de Client incluyen contexto de sesión,
  tienda y recurso. En el storefront incluyen host, tienda, locale,
  moneda y recurso cuando corresponde. Acotar TTLs al carril. Al cambiar
  de tienda, cancelar cargas, desmontar controles de la anterior, limpiar
  borrador o pedir confirmación de salida, y volver a resolver autoridad.
  Una respuesta atrasada de A no modifica el estado de B.
- Usar `boneyard-js` para primera carga de contenido sin datos. Durante
  actualización conservar información y usar una señal sutil. Bloquear
  el control afectado durante carga, reconsulta o mutación pertinente.
  Incluir vacío con acción cuando corresponda, error en contexto con
  reintento y toast de error. Alinear el toast con el mensaje seguro del
  servidor o su traducción genérica, sin mostrar respuestas crudas.
- Las mutaciones usan Sileo traducido para éxito/error. Si la API devuelve
  `202`, informar la admisión y dejar visible el estado pendiente.
  La confirmación de cobro, reembolso o envío se muestra sólo tras el
  resultado registrado. Un formulario en modal conserva campos, errores
  y apertura ante fallo. Mantener nueva intención separada de reintentar
  una operación con la misma clave y payload.
- Formularios RHF/Zod con campos compartidos, etiquetas persistentes,
  validación en el campo y foco inicial/retorno de diálogos. Usar
  `TextInput`, `TranslationInput`, selectores compartidos y
  `ConfirmDialog` de Client cuando corresponde. En error de envío,
  enfocar el primer campo inválido o el resumen enlazado. Coordinar el
  anuncio del error con un único live region y el toast. Permitir pegar,
  teclado y autofill con propósito correcto, sin forzar una nueva entrada.
- Mantener el layout responsive de Client con padding del shell, acciones
  principales de ancho completo en `xs`, tarjetas para CRUD en `xs`
  según DESIGN y tabla desde `sm`. Usar `ActiveStatusSelect` con
  Activo/Inactivo/Todos al filtrar un recurso con contrato de actividad.
  Los estados de publicación, pago y preparación tienen sus filtros.
  Aplicar foco visible, scroll local, áreas de toque y tokens de tema.
  Para storefront, priorizar tareas de compra y controles accesibles
  ante la marca de cada tienda.

[Reglas de Client](../../../../nodia-client/AGENTS.md) ·
[Diseño responsive](../../../../nodia-client/DESIGN.md#9-lineamientos-y-reglas-estrictas-para-dispositivos-móviles-mobile-first-guidelines) ·
[Guía de anuncio de errores](../../../../nodia-client/skills/modern-web-guidance/guides/accessibility/accessible-error-announcement.md) ·
[WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## EC-F1-07 — Administración de tienda y catálogo

**Corte del 2026-12-10.** Market abre Inicio con estado editorial, dominio
canónico y requisitos de activación. Contenido ofrece un enlace directo
con `ecommerceView=content` y conserva los cambios locales al pasar entre
vistas de la tienda. El dueño y `super_admin` guardan colores, logo,
imagen de portada y secciones. El selector reutiliza imágenes listas
de galerías publicadas en la misma tienda. La vista previa privada
abre la revisión guardada con secciones y hasta seis fichas efectivas.
Publicar confirma la versión y guarda un recibo. Restaurar usa el
historial y crea una revisión nueva. Activar requiere contenido
publicado y un dominio canónico activo. Las fichas y sus SKUs mantienen
su recorrido en Market.
[Contrato](shared-runtime.md) · [Evidencia A/B](../../../evidence/ecommerce-f1-07-08-editorial-storefront-20261210.md).

EC-F1-06 incorpora alta por archivo en Productos y vínculo editorial
en Ecommerce → Transferencia de catálogo.
[Contrato de transferencia](platform-catalog-inventory.md#ec-f1-06--alta-repetible-e-importaciónexportación-inicial).
La disponibilidad reservable corresponde a EC-F1-09.

**Entrada.** EC-F0-09 y contratos administrativos F1-02 a F1-06 por vista.
Extender la configuración ya disponible desde el negocio. Habilitar
controles con la autoridad efectiva de Server.
[Recorrido de configuración y publicación de Almacén Naranjo](market-editorial-flow.md).

1. Extender el panel diferido de Ecommerce en el árbol de Negocios con
   servicios y hooks por tienda. Aplicar la misma regla de carga exclusiva
   del tab y diferir editores secundarios por intención. El retorno de
   sesión pasa por el destino verificado del negocio.
2. Resolver la tienda desde el negocio seleccionado. Si una vista necesita
   enlace directo, conservar `section=ecommerce` y usar un parámetro interno
   como `ecommerceView`. Los IDs de recurso se revalidan en Server. La
   tabla describe funciones del panel a medida que su alcance se califica.

   | Vista de Market | Datos y acciones |
   | --- | --- |
   | Ecommerce / Inicio | Negocio, tienda autorizada, estado, host canónico y avance del alta. Crear borrador elegible y consultar recibo. |
   | Ecommerce / Contenido | Identidad visual y secciones. Guardar por revisión, previsualizar, publicar y restaurar. |
   | Ecommerce / Configuración | Identificación, idioma, moneda y zona horaria. |
   | Ecommerce / Entrega | Retiro y despacho por zonas, con ventana prometida al cliente y un horario de traspaso al transportista por separado. El operador guarda un borrador de entrega y lo aplica de forma explícita. [Contrato de entrega](shared-runtime.md#configurar-entrega-fiscalización-y-conectores-para-f1-10-a-f1-17). |
   | Ecommerce / Dominios | Host, prueba DNS, estado TLS, alias, canónico y retiro. Copiar el valor de verificación y observar el resultado. Informar alcance antes de confirmar dominio activo. |
   | Ecommerce / Publicaciones | Listado de fichas de tienda, búsqueda por título y SKU, filtros y acciones de publicación autorizadas. Vincular SKUs existentes de Productos y exportar la configuración. |
   | Ecommerce / Ficha pública | Título, slug, texto, opciones, SKU vinculado, medios y estado editorial. Guardar revisión y vista previa de la tienda. Publicar y retirar mediante acciones con recibo. |
   | Ecommerce / Organización | Ampliar el contenido de las secciones fijas y la gestión de categorías planas de F0. La pertenencia a una categoría se edita desde la ficha privada de Productos. |
   | Productos / Importación | Alta comercial y actualización autorizada de SKUs, con vista previa, recibo y errores por fila. Los vínculos de tienda se gestionan desde Ecommerce para productos existentes. |
   | Ecommerce / Disponibilidad | Saldo, reservado y disponible por SKU con fuente e instante, cuando F1-09 esté listo. Enlazar el ajuste autorizado de Productos. |

3. Mostrar la ficha del catálogo de Negocios como origen comercial del
   SKU. La revisión editorial existente y la publicación de tienda
   aparecen con etiquetas distintas. Limitar precios, cantidades y
   flags a los campos que define su DTO. Evitar consultas adicionales
   por fila. Las acciones en lote necesitan el alcance, revisión y
   resultado del contrato de importación.
4. Implementar edición con estado limpio/sucio. Guardar payload con
   versión, esperar recibo y releer. En conflicto conservar el borrador,
   recuperar la revisión del servidor y permitir reevaluar la intención
   antes de reenviar. Perder la respuesta recupera el recibo bajo la misma
   clave. Volver al listado restaura filtros, página y foco.
5. Componer carga de medios con validación antes de subir, progreso,
   estados del intento y guardado/retiro según la API. La previsualización
   usa acceso privado y revisión explícita. Verificar borrador con
   error, reordenar por teclado, viewport estrecho y salida con cambios.
6. Implementar activación de tienda/dominio y confirmaciones en el
   flujo propio. Si Server marca TLS o publicación pendiente, mostrar
   el estado y recuperar la misma revisión tras la comprobación. Las
   pantallas de habilitación de compra y fiscalización corresponden
   al bloque comercial.

**Cierre.** A y B se aprovisionan desde Market → Ecommerce en el mismo
artefacto. Un actor de A recibe sólo sus tiendas y activos. Validar carga
inicial, refetch, estado vacío, autoridad revocada, error de importación,
conflicto de edición, foco y recorrido responsive en ambos idiomas de UI.

## EC-F1-08 — Tienda pública y descubrimiento

**Corte del 2026-12-10.** Un build sirve Inicio, Catálogo, Categorías,
Búsqueda y Ficha de producto en los dos dominios sintéticos. Inicio usa
la apariencia publicada, categorías navegables y una portada opcional.
Nosotros, Contacto y Preguntas frecuentes responden sólo cuando forman
parte de la publicación. Los cambios de contenido revalidan sólo la
tienda afectada. Los cambios de definición de categoría revalidan también
Inicio. La ficha conserva precio, selección y canonical por producto.
Volver al catálogo recupera la URL, el desplazamiento y el foco de origen.
Las imágenes usan dimensiones del derivado, prioridad en la portada y
una salida legible ante archivos ausentes. Se conserva el HTML inicial
con canonical, sitemap y directivas de indexación por ruta.
[QA A/B](../../../evidence/ecommerce-f1-07-08-editorial-storefront-20261210.md).

El dominio de prueba de Pages verificó DNS, TLS, entrega estática y
caché del navegador con Almacén Naranjo. El dominio comercial y el
origen conectado se califican en la adopción.
[Evidencia de Pages](../../../evidence/ecommerce-f1-pilot-domain-and-cdn-20261210.md).

**Entrada.** Configuración, catálogo, categorías, medios y revisiones
devueltos por F1-05. Modo de render calificado en F0-03.
[Contrato de HTML e indexación](storefront-seo.md).

1. Resolver tienda antes de montar el árbol. Aplicar tokens y
   vocabulario de la configuración publicada. Validar representación
   de logo, colores, tipografía y navegación desde el esquema permitido.
   Mantener navegación accesible y contenido semántico con encabezado y pie
   propios de la marca. El hostname canónico procede de Server.
2. Montar Inicio `/` y Productos `/productos` de la plantilla publicada y
   añadir ficha `/productos/:slug`, categorías `/categorias/:slug`,
   búsqueda `/buscar` y páginas bajo
   `/paginas/:slug`. Proyectar visibilidad y políticas vigentes. Resolver
   el estado de la ruta antes de enviar HTML, incluido `404` para una
   sección deshabilitada y `503` si falla una dependencia necesaria.
3. Construir catálogo y categorías con enlaces HTML a páginas numeradas
   y carga directa de cada página desde API. Guardar filtros admitidos
   en la URL de búsqueda y reiniciar cursor al cambiar búsqueda u
   orden. Preservar una selección válida al volver. Cubrir revalidación,
   estado vacío y error con vuelta al listado o reintento local.
4. Mostrar título, descripción, imágenes, precio, moneda y las
   variantes de la ficha con identificadores estables. Mostrar el
   indicador de disponibilidad cuando la fuente esté calificada y
   omitirlo si Server devuelve `unknown`. Habilitar la acción de añadir
   en F1-13 con el carrito operativo y la tienda habilitada. La
   cotización confirma existencia y precio mediante su contrato
   transaccional.
5. Generar el canonical, robots, sitemap y metadatos de cada dominio
   desde su publicación. Activar la representación del catálogo
   según el modo calificado en EC-F0-03. Usar la misma proyección para los datos
   estructurados, precio y disponibilidad visibles. Servir `noindex`
   en búsqueda y filtros. Dar dimensiones a los medios, generar
   `srcset` y `sizes` según variantes reales y priorizar la imagen
   principal cuando sea el LCP.
6. Comprobar hidratar, navegar por teclado y recuperar una actualización
   editorial, desde el dominio de A y B con el mismo slug, incluido el
   cambio de dominio canónico. Probar tamaños estrecho, tablet y
   escritorio, zoom y errores de imagen. Inspeccionar HTML y cabeceras
   iniciales con JS deshabilitado. Probar página 2, canonical de variante,
   agotado, retiro, cambio de slug y sitemap con caché caliente.

**Cierre.** Cada dominio expone su marca, catálogo, SEO y políticas, con
precio y variante correctos. Un retiro o actualización editorial se ve
en los tiempos verificados. La navegación y búsqueda recuperan sus
estados sin perder ámbito.

## EC-F1-13 — Carrito, pago y seguimiento

**Entrada.** Contratos F1-10 a F1-12 y tienda pública F1-08. Usar
checkout sintético y luego sandbox oficial del carril. Leer el
[contrato completo de compra](purchase-payments-fulfillment.md).
Integrar el detalle privado mínimo de F1-14 al cerrar F1.2. El recorrido
con enlace por correo requiere la entrega efectiva de F1-17.

1. Conectar acción de añadir y ruta pública `/carrito`. Leer sesión
   con `GET /cart` y crearla con `POST /cart` cuando se agrega por
   primera vez. Usar `PUT/DELETE /cart/items/:variantId` con
   `If-Match` para operaciones absolutas por variante. Al recibir
   `412 VERSION_CONFLICT`, recargar estado y ofrecer aplicar de
   nuevo la intención sobre la versión actual. Mostrar cantidades,
   precio vigente, diferencia con la última lectura y recuperación
   de líneas que ya no pueden comprarse.
2. En `/checkout` tomar contacto, método y dirección sólo si se
   requiere, según el esquema de F1-10. Presentar `delivery-options`
   y habilitar cotización para la opción disponible. Si el cliente
   cambia ubicación, contenido o modo de retiro, invalidar la revisión
   de resumen anterior. Comunicar destino sin cobertura y alternativas
   que realmente devolvió Server. Mantener campos locales en error de
   validación o red.
3. Mostrar el resumen de `POST /checkout/quotes` con líneas, moneda,
   impuestos, costo, plazo, retiro, total y términos aceptables. Usar
   `quoteId`, `cartVersion`, vigencia y `policyRevisionIds`.
   Al aceptar, generar una clave de intención y enviar una sola vez
   `POST /checkout/attempts` con valores de contacto y revisiones
   aceptadas. Una discrepancia `QUOTE_CHANGED` vuelve al resumen y
   pide una nueva aceptación. `INVENTORY_UNAVAILABLE` permite corregir.
4. Tras admitir el intento, navegar a `/checkout/estado/:attemptId` y
   observar el intento propio. Mostrar estados de la API. El formulario
   permite conservar sólo referencias de operación para recuperación
   local, sin persistir contacto, acceso de comprador o secreto de pago
   en almacenamiento de JavaScript. Si se pierde la respuesta, recuperar
   `activeAttemptId` o el `lastAttemptId` recuperable del carrito desde
   Server. Cuando aún tiene el payload exacto, puede repetir el comando
   con la misma clave.

   | Estado proyectado | Presentación y acción |
   | --- | --- |
   | `preparing_payment` | Mostrar preparación y observación con plazo del contrato. Bloquear nuevo intento. |
   | `payment_ready` | Mostrar acción voluntaria sólo con `continueUrl` válida de la API propia. Enviar el formulario POST con CSRF a `/checkout/attempts/:attemptId/launch` una sola vez. |
   | `verifying_payment` | Mostrar verificación, permitir volver o consultar otra vez sin iniciar otra compra pendiente. |
   | `confirmed` | Mostrar pedido y navegación al estado privado. El resultado proviene de Server. |
   | `payment_failed`, `expired` | Mostrar el resultado y volver a cotizar cuando Server permita otra intención. |
   | `attention_required` | Mostrar soporte con referencia y estado seguro de conciliación. Mantener control de nueva compra según el estado del intento. |

5. La acción de pasarela ocurre en navegación superior sin prefetch y
   usa el [formulario de Webpay preparado por Server](purchase-payments-fulfillment.md#ec-f1-11--confirmación-invitada-pedido-y-reserva).
   Si se pierde la respuesta, volver a observar el intento sin repetir
   la apertura. Una reserva vencida no acredita un rechazo del proveedor.
   Validar el host con el adaptador del backend. Al volver, consultar la
   referencia del intento mediante autorización propia y limpiar de la
   URL datos de la señal procesada. Un resultado en query string jamás
   es el dato que presenta la UI como cobro confirmado.
6. Montar `/pedido/:orderId` y el acceso por enlace canjeable mediante
   `POST /order-access/redeem`. Mostrar pedido propio, resumen,
   estado monetario y cumplimiento permitido y contacto de soporte.
   Proveer manejo de enlace vencido e inválido sin revelar existencia
   a otro actor. Carrito, checkout y página de pedido usan
   `private, no-store` y quedan fuera de indexación y analítica opcional.
7. Revisar en móvil el teclado, autocompletado y continuidad entre
   pantalla pública y pasarela. Probar cambio de costo, pedido sin
   dirección de envío por retiro, doble intento, vuelta atrás,
   pérdida de retorno, reload, dos pestañas y expiración recuperada.
   Registrar qué comportamientos corresponden al sitio y cuáles al PSP.

**Cierre.** Un invitado compra desde la tienda, verifica el estado al
volver y recupera su pedido con el acceso permitido. En todos los
fallos conserva un siguiente paso con referencia y sin doble efecto
local. Los totales y estados visibles se contrastan con su recibo.

### Resultado de EC-F1-13 en laboratorio · 2026-12-12

[Pruebas en dos tiendas](../../../evidence/ecommerce-f1-13-storefront-purchase-local-20261212.md) · [QA](../../../QA/nodiaEcommerce.md#ec-f1-13--compra-invitada-local).
La vitrina sólo ofrece el recorrido con orígenes HTTPS de prueba enumerados,
Server en loopback y el piloto de pruebas en Server. La referencia, Pages y
el dominio estable conservan el catálogo sin compras. La cotización registra
la revisión de condiciones de ensayo. La integración de Fintoc sigue en
laboratorio y la configuración queda para el final.

El comprador consulta el intento desde su sesión. La pasarela sintética
usa el POST voluntario de Server. El flujo Fintoc simulado sólo observa
el resultado del consumidor local. Ninguno toma el estado de la URL.
El canje de ensayo usa `/pedido/acceso#token=…`. La página elimina el
fragmento y espera una acción explícita antes de canjearlo por una cookie
de consulta del pedido. F1-17 queda a cargo del envío del enlace.

[EC-F1-14](../../../evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md) amplió la lectura privada con el estado
de preparación, entrega o retiro y el seguimiento del transportista.
Los permisos se editan en Market. El panel de operaciones corresponde
a F1-18.

[EC-F1-15](../../../evidence/ecommerce-f1-15-aftercare-local-20261212.md) añadió los permisos de posventa a Market y el estado de devolución
al pedido del invitado. El historial separa la recepción del producto
y el resultado del reembolso. El resumen mantiene el precio original.
[EC-F1-16](../../../evidence/ecommerce-f1-16-settlements-local-20261212.md) incorporó permisos separados en Market para consultar finanzas,
importar, resolver incidencias y exportar. La operación se verificó por API.
Las pantallas de liquidaciones y reportes corresponden a F1-18.
[EC-F1-17](../../../evidence/ecommerce-f1-17-communications-local-20261212.md) incorporó en Market permisos distintos para leer y reenviar avisos,
consultar y registrar documentos. En el checkout se muestran vendedor,
soporte y condiciones descargables antes de aceptar. Si cambia su texto,
se requiere una nueva aceptación. El comprador puede canjear el enlace
de la confirmación una vez durante diez minutos.
Sigue [EC-F1-18](#ec-f1-18--panel-de-pedidos-y-operación).

## EC-F1-18 — Panel de pedidos y operación

**Entrada.** Propiedad administrativa de F1-02 y contratos F1-14 a F1-17
disponibles por vista. Las acciones con efecto real se habilitan por
permiso, tienda, entorno y estado que Server acredita.

1. Añadir la lista y detalle de **Pedidos** dentro de Market → Ecommerce
   según el alcance de F1.3. Mostrar lista server-side con paginado y filtros de
   referencia, fechas y estados autorizados. En detalle, separar
   importes, pago, preparación, postventa, documentos, avisos y
   auditoría. Recuperar los mismos filtros y foco al volver.
2. Mostrar resumen operativo para despachar o retirar. Las acciones
   `start/dispatch/deliver/ready-for-pickup/collect` consumen la
   transición y `expectedVersion` de la vista autorizada. Recoger
   transportista y seguimiento o dato de entrega requerido por el
   contrato. Al confirmar, esperar recibo y refrescar sólo el
   agregado y listas afectadas.
3. Documentar y montar vista para cancelar, pedir devolución por líneas,
   recibir y decidir restitución, y solicitar reembolso. Previsualizar
   identificación de orden, líneas, cantidades, importe y moneda,
   decisión de stock y efecto esperado. Para reembolso, usar la cotización
   autorizada de Server y enviar el `refundQuoteId` al confirmar.
   Probar rechazo por estado, revisión obsoleta,
   quien carece de permiso y operación que quedó pendiente tras timeout.
4. Añadir **Conciliación** e **Informes** dentro de Ecommerce con
   selección de moneda, fechas, estado y búsqueda por referencia.
   Mostrar intento verificado, discrepancia, nota del operador y
   acción de observación. Importar liquidación con acuse y fila de
   problema, exportar resultados de ámbito autorizado y revisar
   resolución de un caso sin volver a ejecutar el cobro.
5. En el detalle incluir avisos y documentos fiscales con fuente,
   estado, destinatario o folio en proyección autorizada. Reenviar o
   registrar una referencia requiere confirmación exacta y mensaje
   de error que mantenga el modal y sus campos. Un trabajo en
   conciliación o una boleta pendiente no se presenta como concluido.
6. Añadir **Privacidad** dentro de Ecommerce para el rol autorizado según
   [el contrato de ciclo de datos](shared-runtime.md#privacidad-retención-y-salida-de-f1-17-a-f1-22).
   Mostrar solicitud, vigencia, decisión y referencia de artefacto con
   acceso temporal. Pedir confirmación y motivo en las acciones que
   restringen o eliminan datos.
7. Configurar acceso de soporte con el mínimo permiso, trazabilidad y
   acciones que correspondan a cada rol. Evitar copiar tokens o datos
   completos de proveedor al portapapeles o al resultado de exportación.
   Sincronizar expiración y seguimiento de los trabajos con sus GET.

**Cierre.** La misma versión permite gestionar despacho/entrega,
cancelación, devolución básica, reembolso, documento y liquidación
por tienda. La vista informa errores, concurrencia y recuperación
sin perder operaciones ni contexto. Acreditar las transiciones por
estado, permisos, recibos y datos contrastados de Server.

### Resultado de laboratorio del 2026-12-12

[Verificación](../../../evidence/ecommerce-f1-18-market-operations-local-20261212.md). Market carga los módulos
de Pedidos, Conciliación, Informes y Privacidad al seleccionarlos.
La vista de pedidos conserva sus filtros y cursor al entrar al detalle
y devuelve el foco a la fila al salir. En móvil usa tarjetas y selector
de sección. Las fechas se consultan como días civiles de la tienda y los
montos CLP conservan precisión entera.

El detalle usa el mismo criterio de Server que autoriza las transiciones
de preparación y las cancelaciones. Pagos, datos internos del comprador,
avisos, documentos e historial respetan sus permisos. La pantalla conserva
los campos cuando Server rechaza un comando, permite revisar la versión
vigente y recupera el mismo recibo si se pierde la respuesta. Nunca asume
que un reembolso, aviso, liquidación o documento pendientes concluyeron.
Con cargo confirmado, la cancelación queda pendiente hasta constatar el
reembolso total y la disposición final de las unidades debitadas.

Conciliación consulta las cuentas de ensayo acreditadas por Server,
incorpora el extracto y mantiene separada la observación de la constancia
del operador. Informes usa los ejes de pedido, movimiento y extracto, y
descarga el CSV autorizado. Privacidad registra recepción, verificación,
revisión y decisión con `privacy:manage` y referencias de ensayo. La
decisión de ejecutar un derecho conserva su estado pendiente y constancia.
El tratamiento sobre datos, los artefactos temporales, retención y
restauración se prueban en [EC-F1-22](verification-and-rollout.md#ec-f1-22--operar-y-recuperar-por-tienda).

[EC-F1-19 comercial](../../../evidence/ecommerce-f1-19-commercial-candidate-local-20261212.md) verificó el candidato F1.2/F1.3 en laboratorio.
Sigue [EC-F1-20 comercial](verification-and-rollout.md#ec-f1-20--paquete-staging-y-migración).
Las compras permanecen deshabilitadas, Fintoc se configura al final
y el corte estable sigue en pausa.

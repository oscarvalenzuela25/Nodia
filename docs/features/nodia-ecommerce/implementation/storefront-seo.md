# Render y SEO técnico de la tienda pública

> Recomendación del 2026-12-07. EC-F0-03 calificará el render y la
> infraestructura con dos tiendas. La revisión registra contratos candidatos.

[Plan118](../../../mvp/118-nodia-ecommerce-research-plan.md) ·
[Experimento EC-F0-03](feasibility.md#ec-f0-03--comparar-render-y-caché) ·
[Entrega EC-F1-08](client-and-storefront.md#ec-f1-08--tienda-pública-y-descubrimiento).

## Stack recomendado

Crear `nodia-ecommerce` con **React, TypeScript y Vite, usando React
Router en Framework Mode con render en servidor (SSR) sobre Node**.
Servir un mismo artefacto a cada dominio verificado. Los loaders obtienen
la configuración y oferta públicas de `nodia-server`. Una visita directa
recibe el contenido, los enlaces y los metadatos de la tienda en el HTML
inicial. React hidrata variantes, carrito y demás interacciones del
comprador. Google puede rastrear ese HTML antes de ejecutar JavaScript.
[Render en React Router](https://reactrouter.com/start/framework/rendering) ·
[Google y JavaScript](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics).

| Capa | Decisión candidata y criterio de integración |
| --- | --- |
| Versiones | El lockfile de Client en `c37f96e5a` fija React/React DOM 19.2.8, React Router 8.3.0, TypeScript 6.0.3, Vite 8.2.1 y MUI 9.3.1. Usar Node 24 con la versión fijada por CI para la build de referencia. Fijar la misma versión de `react-router` y sus paquetes de Framework Mode. Registrar las versiones y el build que se ejecutaron. [Lockfile de Client](../../../../nodia-client/package-lock.json) · [CI](../../../../.github/workflows/ci.yml) · [Manifiesto del plugin 8.3.0](https://registry.npmjs.org/@react-router%2fdev/8.3.0). |
| Render | Usar `@react-router/dev` para compilación, rutas y loaders, y `@react-router/node` con `createRequestListener` detrás del proxy de confianza. Validar el adaptador en una build de producción con contexto por solicitud y comprobación de salud. El render recibe el ámbito autorizado, consulta DTOs públicos y compone la respuesta. [Adaptador Node 8.3.0](https://raw.githubusercontent.com/remix-run/react-router/react-router%408.3.0/packages/react-router-node/server.ts) · [Despliegue de React Router](https://reactrouter.com/start/framework/deploying). |
| UI | Reutilizar MUI/Emotion, tokens y componentes compatibles con SSR. Crear caché de Emotion por solicitud e incluir el CSS inicial. Resolver locale, tema y datos iniciales con el mismo valor al hidratar. Usar los datos del loader para el primer render y TanStack Query para actualizaciones e interacciones que lo requieran. Medir duplicados de red y errores de hidratación. [SSR de Material UI](https://mui.com/material-ui/guides/server-rendering/). |
| Datos y entrega | `nodia-server` conserva NestJS, PostgreSQL y los contratos de producto, configuración, publicación, stock y pedidos. El storefront sólo consume su proyección. Usar HTTP/HTTPS en Node detrás del proxy y CDN de activos. Habilitar caché compartida de HTML por tipo de ruta una vez validados ámbito, revisión e invalidación. [Frontera de tienda](../../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md). |

Comparar SSR y **prerender por revisión** en F0 con el mismo conjunto
A/B de datos y rutas. React Router genera prerender a partir de rutas
conocidas al compilar. Para usarlo con dominios y precios editables hay
que reconstruir y retirar artefactos por tienda y publicación. Reservarlo
como opción para rutas estables cuando el ensayo demuestre ahorro y
retirada fiable. [Prerender de React Router](https://reactrouter.com/how-to/pre-rendering).

## Flujo de una solicitud pública

1. Resolver el host normalizado en el proxy de confianza y confirmar
   dominio activo, tienda y host canónico con Server antes de acceder a
   la caché. Construir URLs absolutas usando ese host verificado y HTTPS.
2. El loader obtiene una proyección pública de la ruta con revisiones de
   catálogo, contenido y tema. Leer existencia y visibilidad antes de
   enviar cabeceras. Construir con los mismos datos el HTML accesible,
   `<title>`, descripción, canonical y JSON-LD. Serializar el marcado
   sin interpretar el texto del catálogo como HTML. Hidratar con los
   datos ya entregados y preservar el estado en navegación cliente.
3. Usar caché de activos inmutables con nombres versionados. Para HTML
   público cacheable, usar host, tienda, locale, moneda, revisiones y
   ruta con sus parámetros efectivos como clave. Incluir la variante
   seleccionada cuando cambie la representación. Resolver vigencia
   antes de servir una respuesta cacheada. Conservar `private, no-store`
   en borradores, preview y vistas personalizadas. Fichas con precio o
   disponibilidad cambiante requieren la política de frescura calificada
   en F0. La cotización comprueba la oferta vigente. [Contrato de
   proyección y caché](platform-catalog-inventory.md#ec-f1-05--api-pública-búsqueda-y-caché).
4. Cuando una publicación cambie, avanzar su revisión en Server y
   actualizar o invalidar HTML, datos, medios referidos y sitemap por
   tienda. Verificar que un retiro se respeta con purga retrasada y
   caché caliente. Mantener el estado HTTP correcto también cuando falla
   el origen. [HTTP y errores de red en Google](https://developers.google.com/search/docs/crawling-indexing/http-network-errors).

## Rutas y reglas de indexación

| Ruta o estado | Respuesta y descubrimiento |
| --- | --- |
| Inicio `/` y catálogo `/productos` | `200` y canonical propio al publicarse. Enlazar categorías y fichas desde navegación y listados con `<a href>` visible. |
| Categoría `/categorias/:slug` | Página estable candidata para las categorías planas. Indexable si tiene contenido publicado y productos públicos. Enlazar cada producto a su única URL canónica. Una colección editorial `/colecciones/:slug` tiene su propia página cuando aporta una selección o un contenido distinto. |
| Ficha `/productos/:slug` | `200` y canonical propio mientras esté publicada. Si puede volver a venderse, una ficha vigente agotada conserva el `200`, su contenido y su estado de disponibilidad. Mantener el mismo canonical aunque se enlace desde varias categorías. |
| Variante `/productos/:slug?variante=<id>` | Abrir directamente la opción válida y mostrar su oferta en el HTML. Usar un canonical único en la ficha base del grupo para el diseño de variantes en una página. Un ID que no pertenece a la oferta pública devuelve `404`. |
| Paginación `?page=2` y siguientes | Usar un número estable por página, `<a href>` para avanzar y volver y canonical propio de cada página válida. La primera usa la URL sin `page`. Una página superior a las disponibles devuelve `404`. El cursor revisable de la API se usa en búsquedas y filtros interactivos. |
| Páginas fijas `/paginas/:slug` | Incluir Nosotros, Contacto, Preguntas frecuentes y políticas públicas en el mapa cuando su revisión las habilite y su contenido sea publicable. Una sección apagada devuelve `404` y sale de navegación y sitemap. |
| `/buscar`, combinaciones de filtros y orden | Servir resultados útiles al comprador y `noindex`. Permitir acceso del rastreador para que lea la directiva. Evitar generar enlaces de rastreo para combinaciones arbitrarias. Las categorías comerciales tienen su propia ruta persistente. Los parámetros de seguimiento normalizan al canonical equivalente. |
| Alias y slugs cambiados | Redirigir de forma permanente al destino HTTPS exacto con `301` o `308`. Conservar el mapa por tienda y los enlaces nuevos apuntando al canonical. |
| Borrador, retiro, error y rutas privadas | Borrador o ficha retirada de la ruta pública devuelve `404`. Si la dependencia necesaria falla temporalmente, devolver `503`. Preview usa autenticación, `noindex` y caché privada. Carrito, checkout y seguimiento quedan fuera de sitemap y del índice. Acceso a pedidos sujeto a la sesión del comprador. |

Generar `robots.txt` y `sitemap.xml` en cada host canónico. El sitemap
contiene URLs absolutas, canónicas, publicadas e indexables con `200`.
Usar `lastmod` de un cambio sustancial real de contenido cuando esté
disponible. Dividir en varios sitemaps con su índice si se superan los
límites de 50.000 URLs o 50 MB sin comprimir. Publicar enlaces de navegación
equivalentes en móvil. Conservar recursos de render rastreables.
[Navegación comercial](https://developers.google.com/search/docs/specialty/ecommerce/help-google-understand-your-ecommerce-site-structure) ·
[Paginación](https://developers.google.com/search/docs/specialty/ecommerce/pagination-and-incremental-page-loading) ·
[Facetas](https://developers.google.com/crawling/docs/faceted-navigation) ·
[Directiva noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing) ·
[Sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).

## Contenido y datos estructurados

1. Editar título y descripción de SEO por ficha, categoría y página
   pública en su revisión editorial. Si faltan campos opcionales, usar
   el nombre, extracto y marca publicados. Usar títulos, descripciones
   y encabezados específicos, y enlazar fichas desde las categorías
   que conoce el comprador. Describir con texto propio materiales,
   medidas, compatibilidad y condiciones de compra que el comercio
   pueda acreditar. [Guía de SEO de Google](https://developers.google.com/search/docs/fundamentals/seo-starter-guide).
2. Generar `Product` y, cuando el estado efectivo cumpla sus requisitos,
   `Offer` y `ProductGroup` con identificadores de variantes estables.
   Mostrar los mismos precio, moneda, existencia e imágenes que en el
   HTML y el feed. Omitir campos desconocidos y evitar inventar
   calificaciones, GTIN o condiciones comerciales. Usar
   `BreadcrumbList` para la jerarquía visible y `Organization` para
   la identidad real de la tienda. [Datos de producto](https://developers.google.com/search/docs/appearance/structured-data/product) ·
   [Variantes](https://developers.google.com/search/docs/appearance/structured-data/product-variants) ·
   [Breadcrumbs](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb) ·
   [Organization](https://developers.google.com/search/docs/appearance/structured-data/organization).
3. F1.1 puede habilitar un catálogo navegable con checkout desactivado.
   Validar entonces descubrimiento y marcado de producto que
   corresponda al estado real. Calificar Google Merchant Center y
   sus fichas de comerciante cuando el comprador pueda adquirir el
   producto y estén vigentes los datos de tienda, entrega y devoluciones.
   Preparar el feed desde la misma proyección, con IDs estables, y
   comparar cada oferta con la ficha. [Merchant listing](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing) ·
   [Fichas gratuitas de Merchant Center](https://support.google.com/merchants/answer/10249082).
4. Usar un locale por tienda en el primer catálogo y declarar el
   idioma del documento. La oferta usa la moneda base del comercio.
   Si se publican traducciones reales en otra
   etapa, crear URLs estables por idioma y `hreflang` recíproco para
   las páginas equivalentes publicadas. [Versiones localizadas](https://developers.google.com/search/docs/specialty/international/localized-versions).

## Rendimiento y medición

- Generar imágenes en tamaños reales apropiados para el viewport con
  `srcset`, `sizes`, formatos comprimidos, dimensiones y texto
  alternativo descriptivo. Entregar la imagen principal en el HTML
  inicial y priorizarla cuando sea el LCP. Aplicar carga diferida a la
  galería fuera de la primera pantalla. [Optimización de imágenes para
  Google](https://developers.google.com/search/docs/appearance/google-images) ·
  [Optimizar LCP](https://web.dev/articles/optimize-lcp).
- Dividir JavaScript por ruta. Cargar carrusel ampliado, interacciones
  de compra y terceros según su uso. Medir las consultas de Server por
  página y los bytes de HTML, JS, CSS y medios. Evitar una consulta
  por tarjeta. Fijar presupuestos de transferencia y latencia al medir
  el prototipo con una red móvil reproducible y con caché fría y caliente.
- Usar como objetivos de campo p75 **LCP ≤ 2,5 s**, **INP ≤ 200 ms**
  y **CLS ≤ 0,1**, por móvil y escritorio cuando haya volumen. En F0
  registrar TTFB, LCP, CLS, interacción de ejemplo y bytes en laboratorio.
  En producción observar Core Web Vitals de campo, impresiones, clics
  y problemas de indexación por dominio. [Core Web Vitals](https://web.dev/articles/vitals).

## Secuencia de validación

| Ticket | Ejecución y evidencia |
| --- | --- |
| EC-F0-03 · Laboratorio | Fijar versiones y build. Comparar SSR Node y prerender con A/B, mismo slug y distinta marca, precio y moneda. Guardar HTML sin JS y cabeceras de inicio, categoría, página 2, variante, agotado, borrador, 404 y 503. Medir caché fría y caliente, hidratación y costo de publicar o retirar con purga retrasada. La decisión registra qué rutas admiten caché compartida y presupuesto por perfil. |
| EC-F1-05 · Proyección | Añadir catálogo y categorías con revisión, paginación enlazable, canónico verificado, redirección de slug y vistas publicadas. Probar cambios de precio, retirada de ficha, host revocado y separación de A/B bajo la misma build. |
| EC-F1-08 y EC-QA-07 · Storefront | Verificar al menos inicio, catálogo, categoría y ficha con y sin JavaScript. Recorrer enlaces de paginación, inspeccionar JSON-LD y comparar oferta, revisión, sitemap, imágenes, headers y códigos HTTP. Validar datos estructurados con Rich Results Test. |
| EC-F1-21 · Adopción por tienda | Con el comercio autorizado, verificar dominio en Search Console, enviar sitemap e inspeccionar URLs de muestra. Registrar errores, estado observado, cobertura e impresiones una vez que haya datos. Activar y cotejar feed por comercio cuando cumpla la calificación de venta. |

Mantener los dominios de laboratorio y staging con control de acceso
durante los ensayos. Verificar en el dominio público que las páginas
habilitadas admitan rastreo y que las cabeceras del entorno coincidan
con la política de cada ruta.

[Rich Results Test](https://search.google.com/test/rich-results) ·
[Enviar sitemap y supervisar rastreo](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) ·
[Inspección de URLs](https://support.google.com/webmasters/answer/9012289).

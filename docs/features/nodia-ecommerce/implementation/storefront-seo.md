# Render y SEO técnico de la tienda pública

> EC-F0-03 verificó los dos modos de render en laboratorio el 2026-12-08.
> La salida de F1.1 usa el carril de HTML preparado desde Nginx.
> La adopción y la vigencia del HTML en Cloudflare se comprueban en F1.

[Plan118](../../../mvp/118-nodia-ecommerce-research-plan.md) ·
[Viabilidad de CDN y Next.js](deployment-feasibility.md) ·
[Resultados de EC-F0-03](../../../evidence/ecommerce-f0-03-render-and-vps-20261208.md) ·
[Entrega EC-F1-08](client-and-storefront.md#ec-f1-08--tienda-pública-y-descubrimiento).

## Stack recomendado

Crear `nodia-ecommerce` con **React, TypeScript, Vite y React Router en
Framework Mode**. Generar en Node el HTML del catálogo **al publicar o
cambiar sus datos públicos**. Servirlo desde Nginx en el VPS actual y
cachear primero los assets versionados en Cloudflare. Una misma build genera
Inicio, categorías, fichas y demás páginas indexables para cada dominio
verificado. El navegador y Google reciben contenido, enlaces, canonical
y metadatos en el HTML inicial. React hidrata las interacciones.
[Render en React Router](https://reactrouter.com/start/framework/rendering) ·
[Google y JavaScript](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics).

| Capa | Decisión candidata y criterio de integración |
| --- | --- |
| Versiones | El lockfile de Client en `c37f96e5a` fija React/React DOM 19.2.8, React Router 8.3.0, TypeScript 6.0.3, Vite 8.2.1 y MUI 9.3.1. Usar Node 24 con la versión fijada por CI para la build de referencia. Fijar la misma versión de `react-router` y sus paquetes de Framework Mode. Registrar las versiones y el build que se ejecutaron. [Lockfile de Client](../../../../nodia-client/package-lock.json) · [CI](../../../../.github/workflows/ci.yml) · [Manifiesto del plugin 8.3.0](https://registry.npmjs.org/@react-router%2fdev/8.3.0). |
| Render | Compilar con `@react-router/dev` y reutilizar el `createRequestHandler` de la build para renderizar las rutas afectadas en el worker. El ensayo ejecutó el handler con una `Request` y contexto de tienda por render. El adaptador HTTP de un origen SSR se verifica al abrir ese carril. [Despliegue de React Router](https://reactrouter.com/start/framework/deploying). |
| UI | Reutilizar MUI/Emotion, tokens y componentes compatibles con SSR. Crear caché de Emotion por solicitud e incluir el CSS inicial. Resolver locale, tema y datos iniciales con el mismo valor al hidratar. Usar los datos del loader para el primer render y TanStack Query para actualizaciones e interacciones que lo requieran. Medir duplicados de red y errores de hidratación. [SSR de Material UI](https://mui.com/material-ui/guides/server-rendering/). |
| Datos y entrega | `nodia-server` conserva NestJS, PostgreSQL, publicación, stock y pedidos. Nginx entrega los documentos de la revisión habilitada por dominio. Cloudflare puede cachear el HTML después de medir elegibilidad, vigencia y retiro con los dominios piloto. El backend atiende cambios de catálogo, consultas puntuales y acciones comerciales. [Frontera de tienda](../../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md). |

React Router genera su prerender durante la compilación y en 8.3.0
nombra sus archivos por `pathname`. La **regeneración selectiva**
de Nodia reutiliza el runtime compilado y guarda por host y parámetros
efectivos, incluidos `?page=2` y las variantes. El ensayo verificó
navegación por documentos entre las páginas preparadas de la misma
build. Si se habilitan loaders en la navegación del cliente, sus
archivos de datos pasan por la misma promoción e invalidación.
[Prerender de React Router](https://reactrouter.com/how-to/pre-rendering) ·
[Salida de archivos en 8.3.0](https://github.com/remix-run/react-router/blob/react-router%408.3.0/packages/react-router-dev/vite/plugin.ts#L3549-L3595).

EC-F1-01 fijó React Router 8.5.4 y Vite 8.4.2 para la vitrina base.
El mismo handler compilado consultó Server por los dos hosts y generó
cinco documentos. Nginx los sirvió durante una pausa de Server. La
regeneración por eventos y la promoción por revisión pertenecen a F1.
[Build y resultados A/B](../../../evidence/ecommerce-f1-01-two-stores-20261210.md).

## Entrega estática y regeneración selectiva

1. Guardar en `nodia-server` la revisión de catálogo y el evento
   durable de publicación en la misma transacción. El consumidor
   agrupa revisiones pendientes por tienda. Acumular cambios desde
   el manifiesto activo hasta la revisión objetivo para calcular las
   rutas con las referencias anteriores y nuevas de ficha, variante,
   categoría, portada y sitemap. Una edición del borrador
   conserva la revisión pública.
2. Renderizar sólo las representaciones afectadas con el host,
   la tienda y la revisión objetivo verificados. Usar los mismos
   datos para HTML, canonical, JSON-LD y datos de navegación.
   Guardar HTML y, si la navegación usa loaders de React Router en
   cliente, el payload `.data` correspondiente a la misma revisión
   y build. Calificar una navegación con enlaces de documento si
   esa integración del payload requiere consultas al origen. Incluir
   los parámetros normalizados que cambian la vista, como página y
   variante pública validada.
3. Guardar artefactos inmutables. El almacenamiento de HTML, datos y
   medios retirables admite lecturas a través de la entrega controlada.
   El manifiesto
   público por tienda vincula ruta y parámetros a su artefacto,
   estado HTTP y revisión. Sus entradas se identifican por host,
   tienda, locale, moneda y build. Reutilizar los artefactos de
   páginas intactas en la siguiente revisión del manifiesto.
   Promover las referencias del lote cuando estén listas y la revisión
   siga vigente. Actualizar el puntero de forma condicional sobre el
   manifiesto esperado. Usar revisión y clave de trabajo por tienda y
   ruta para deduplicar y reintentar. Hacer prevalecer la retirada
   vigente sobre cualquier trabajo atrasado.
4. El proxy o CDN comprueba el dominio activo y la entrada vigente
   con el estado publicado para la ruta antes de servir archivos.
   El carril inicial conserva ese control en el origen estático y
   contempla cero renders en Node ni consultas de catálogo por visita
   a un documento preparado.
   Calificar reglas y purga del CDN Free. Para una vigencia que
   requiera comprobar el manifiesto en cada visita, servir esa
   representación desde el origen estático controlado.
   Revalidar el documento de la URL canónica en el navegador.
   Aplicar la retirada de ruta o revocación de host al resolver la
   solicitud, incluida una purga demorada. Servir `404` para contenido
   retirado y `503` si falta temporalmente una representación
   requerida. Registrar por separado el commit y la activación
   pública. El rollback comprueba elegibilidad vigente.
5. Usar API para búsqueda interactiva, carrito, checkout y lecturas
   de disponibilidad que requieran datos recientes. Agrupar lecturas
   de oferta cuando hagan falta en una lista. La vista previa exige
   autenticación. Usar `private, no-store` para preview y respuestas
   privadas. La cotización valida precio e inventario vigentes en Server.
   [Proyección y caché](platform-catalog-inventory.md#ec-f1-05--api-pública-búsqueda-y-caché) ·
   [Caché HTTP](https://datatracker.ietf.org/doc/html/rfc9111).

### Alcance de la regeneración

| Cambio publicado | Páginas a revisar |
| --- | --- |
| Título, imagen, contenido o precio de un producto | Su ficha, las variantes cuya representación cambia y los listados o bloques de Inicio donde se muestra el dato. Actualizar la entrada de sitemap si cambia su URL o `lastmod` efectivo. |
| Alta, retiro, cambio de slug o de categoría | Ficha, rutas anteriores y nuevas, listados afectados y sitemap. Recalcular las páginas de las categorías en que cambia la pertenencia o el orden. Reutilizar las páginas cuyo contenido no cambió. Resolver redirección o retiro junto al cambio de enlace. |
| Variación de existencias | Regenerar cuando cambia el estado de disponibilidad que muestra la página o su JSON-LD, por ejemplo de disponible a agotado. Los movimientos con el mismo estado se gestionan en Server. |
| Cambio general de marca, moneda, idioma o plantilla | Revisar todas las páginas de la tienda cuya presentación o enlaces dependan del cambio. Relacionar el HTML y datos de navegación con la build que sirve sus assets. |

La disponibilidad visible y el marcado de oferta deben coincidir.
Medir la ventana hasta que se actualiza la página cuando cambie precio
o disponibilidad. Servir ofertas cacheadas sólo con una política de
vigencia que pase EC-F0-03. En rutas con datos demasiado volátiles,
conservar la ficha descriptiva y consultar la oferta por API. Incluir
`Offer` y el feed sólo cuando se pueda sostener su coherencia con la
página comprable. [Datos de ofertas en Google](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing).

### Operación de la caché de origen en F1-05

En el laboratorio, aplicar `1794340000000` en Server y construir la
vitrina con `npm run build`. Configurar el origen privado y su
credencial del renderer según `nodia-ecommerce/.env.example`.
Al definir `NODIA_STOREFRONT_CACHE_DIR`, `npm start` usa un directorio
privado por proceso. Los manifiestos distinguen build, host, tienda,
idioma, moneda y revisiones. El directorio deja los documentos fuera
de la raíz de archivos estáticos.

Una primera visita prepara la ruta con el handler compilado. Una
visita posterior puede entregar su archivo preparado después de
validar el host y la revisión. El panel de red del laboratorio
muestra `X-Nodia-Document-Cache` con `miss` o `hit`. La búsqueda,
los documentos con sesión, los medios y las combinaciones no
canónicas pasan por el handler correspondiente con
`private, no-store`. La cola de prerender ejecuta un render a la vez
y admite hasta ocho trabajos pendientes. El consumidor visita una
tienda observada por ciclo de cinco segundos. Cada host admite hasta
512 rutas o 16 MiB de documentos y el proceso mantiene hasta 32
hosts residentes en memoria.

Tras un cambio, el consumidor aplica los eventos desde la última
revisión preparada. Guarda el manifiesto revisado antes de confirmar
la invalidación en Server. Las rutas descartadas se regeneran en la
siguiente visita o en el ciclo de preparación. El acuse indica qué
revisión invalidó el origen. La disponibilidad pública de un documento
sigue dependiendo de la revisión consultada y del dominio activo.

La reconstrucción operativa llama a
`ecommerce_rebuild_public_catalog(business_id, store_id, request_key)`
en PostgreSQL. Usa los UUID de la tienda del incidente y una clave
UUID para ese intento. La función vuelve a proyectar publicaciones
vigentes, guarda una revisión y emite su evento en la misma
transacción. Repetir la clave recupera la revisión anterior de ese
trabajo. Verificar la nueva revisión con la lectura de caché, comprobar
la ficha y el sitemap en el dominio correcto y observar el acuse.
[Repetición en laboratorio](../../../evidence/ecommerce-f1-05-public-catalog-cache-20261210.md).

## Rutas y reglas de indexación

| Ruta o estado | Respuesta y descubrimiento |
| --- | --- |
| Inicio `/` y catálogo `/productos` | `200` y canonical propio al publicarse. Enlazar categorías y fichas desde navegación y listados con `<a href>` visible. |
| Categoría `/categorias/:slug` | Página estable para las categorías planas de la primera salida. Indexable si tiene contenido publicado y productos públicos. Enlazar cada producto a su única URL canónica. |
| Ampliación · `/colecciones/:slug` | Contrato candidato para una selección editorial distinta, a retomar cuando se incorpore la gestión de colecciones. |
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
| EC-F0-03 · Laboratorio | Fijar versiones y build. Comparar catálogo regenerado por evento y SSR con caché usando A/B, mismo slug y distinta marca, precio y moneda. Guardar HTML sin JS y cabeceras de inicio, categoría, página 2, variante, agotado, borrador, 404 y 503. Contar solicitudes al origen en caché fría y caliente, páginas regeneradas por cambio, CPU y RAM, y medir hidratación y convergencia con purga retrasada. |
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

# Boceto de la vitrina y ampliación de F2

> Discovery del 2026-12-07. La propuesta usa dos comercios ficticios
> para revisar la misma plantilla y la ampliación de navegación de F2.
> El usuario dio por suficiente el boceto para continuar y dejó la
> revisión visual final para más adelante.

[Secuencia de F1](f1-scope.md#secuencia-confirmada) ·
[Secciones de F0](market-f0.md) ·
[Construcción de la vitrina](client-and-storefront.md#ec-f1-08--tienda-pública-y-descubrimiento) ·
[Rutas y SEO](storefront-seo.md) · [Discovery de catálogo de F2](f2-catalog-discovery.md).

## Muestra y plantilla

**Casa Bruma** es una tienda ficticia de textiles y objetos de madera.
La muestra usa una bandeja de madera como producto simple y una funda
de cojín con dos SKUs, Arena y Oliva. Las categorías de ejemplo son
Textiles y Mesa. Las fotos generadas para el boceto, los textos y los
precios en CLP son ilustrativos.

La dirección visual propuesta combina fondos cálidos, acento oliva,
tipografía de lectura clara y fotografía de producto. La composición
de la cabecera, las tarjetas, la galería y el pie se mantiene entre
tiendas. El comercio aporta su nombre, logo, colores permitidos,
textos y medios publicados. La imagen de Inicio usa un medio editorial
aprobado en F1.1. Si falta, el bloque se ajusta al titular, la
bienvenida y el enlace sin reservar espacio para una imagen vacía.

| Pieza | Fuente para el desarrollo |
| --- | --- |
| Marca, título de Inicio e introducción de Productos | Configuración y contenido de la revisión publicada. La edición parte del borrador de Market → Ecommerce. |
| Inicio y Productos | Destinos fijos. El enlace **Ver productos** de Inicio lleva al catálogo general. |
| Nosotros, Contacto y Preguntas frecuentes | Switches de Ecommerce. La cabecera y el pie muestran sólo destinos habilitados y publicados. La muestra enciende Nosotros para revisar su posición. |
| Categoría y pertenencia | Categorías planas definidas en Ecommerce, con asignación múltiple desde la ficha de Market → Productos. La vitrina muestra la proyección publicada de la tienda. |
| Ficha pública | Título, slug, descripción y medios preparados en Ecommerce → Publicaciones. Precio, moneda y opciones provienen de la oferta publicada y los SKUs vinculados de Market. |

## Recorrido en escritorio y móvil

| Pantalla | Escritorio | Móvil | Acción principal |
| --- | --- | --- | --- |
| **Inicio** `/` | Presentación con texto y llamada a catálogo junto a la foto editorial. Debajo, accesos a categorías publicadas. | Titular, bienvenida y enlace primero, foto a continuación. Las categorías se ajustan al ancho disponible. | **Ver productos** o entrar a una categoría. |
| **Productos** `/productos` y **Categoría** `/categorias/:slug` | Título, introducción cuando esté configurada, categorías, acceso al buscador y cuadrícula de fotos, nombres y precios. | La búsqueda y las categorías siguen visibles en un espacio compacto. La cuadrícula pasa de dos columnas a una si el ancho o el texto requieren más espacio. | Abrir una ficha o cambiar de categoría. |
| **Ficha** `/productos/:slug` | Foto y galería junto a título, precio y selector de opciones. Descripción accesible debajo de las opciones. | Ruta de regreso y título al inicio, seguidos por foto, precio, selector y descripción en una columna. | Elegir una variante si existe y volver al listado. |

1. Desde Inicio se llega al listado general o a la página de una
   categoría. Cada tarjeta abre una ficha mediante un enlace y reúne
   foto, título y precio en el mismo destino. Revisar el rótulo
   **Desde** únicamente si la ficha tiene varios precios públicos
   y la proyección confirma el mínimo.
2. La búsqueda lleva a `/buscar` con la consulta en URL. Si se cambia
   de categoría o consulta, el listado empieza en la primera página.
   Las páginas posteriores conservan enlaces numerados con `?page=N`.
   El boceto usa dos fichas de hogar y siete de minimarket. El
   paginado queda representado en el contrato de rutas.
3. En una ficha con variantes, resaltar la opción mediante nombre y
   estado de selección. Una combinación válida identifica un SKU
   publicado. Foto, precio y disponibilidad, si está calificada,
   deben corresponder a esa selección. Un enlace con
   `?variante=<id>` abre la opción válida dentro de la ficha base.
   Un producto simple muestra su oferta sin un selector innecesario.
4. Al regresar desde una ficha se recuperan el listado, la página y
   la búsqueda anteriores junto con la posición y el foco de la
   tarjeta. Una apertura directa ofrece el enlace a Productos.
5. Mantener encabezados, navegación y enlaces semánticos. Considerar
   textos largos, giro de pantalla, zoom y navegación por teclado.
   Las imágenes tienen espacio reservado, texto alternativo según
   su propósito y tamaños adecuados al ancho. El HTML público y los
   datos estructurados reflejan la misma revisión.

## Estados para la revisión del diseño

| Caso | Resultado previsto |
| --- | --- |
| Tienda sin fichas publicadas | Conservar Inicio y Productos. Explicar en el catálogo que todavía no hay productos publicados. |
| Búsqueda sin coincidencias | Mantener la consulta visible y ofrecer volver al catálogo. |
| Medio ausente o fallido | Preservar título, precio y navegación. En tarjeta, mantener su espacio con una alternativa neutra. |
| Variante agotada con fuente calificada | Identificar la opción y mostrar **Agotado** para su SKU. |
| Disponibilidad desconocida | Omitir la indicación de stock y conservar la ficha visible. |
| Página retirada, sección apagada o variante fuera de la oferta | Mostrar el estado público correcto con camino a Productos. Verificar el `404`, los enlaces y el sitemap tras la retirada. |
| Fallo al obtener la vista | Dar una salida a Productos o reintento. Mantener el `503` cuando falle una dependencia necesaria. |

## La misma plantilla en un minimarket

**Almacén Naranjo** es un minimarket ficticio con Abarrotes, Bebidas,
Limpieza y Cuidado personal. Usa un acento terracota, fotografías de
envases y precios ilustrativos en CLP. Sirve para revisar un surtido
más variado que la muestra de Casa Bruma.

| Pantalla | Casa Bruma | Almacén Naranjo |
| --- | --- | --- |
| Inicio | Textiles y Mesa. Nosotros está visible. | Cuatro categorías. La bienvenida lleva al surtido y la navegación usa los destinos publicados por el comercio. |
| Catálogo | Funda de cojín y bandeja de madera. | Siete fichas. El té negro de Campo Claro aparece en Abarrotes y Bebidas con una sola ficha pública. |
| Ficha | La funda alterna Arena y Oliva. | La leche entera tiene SKUs de 500 mL y 1 L. El pan es un producto simple. El champú permite revisar la alternativa visual cuando falta la imagen principal. |
| Colección y filtros de F2 | Mesa y textiles. Material y Color. | Para la once. Marca y Presentación. El orden editorial es pan, té, leche y jugo. |

La cabecera, la presentación de Inicio, las tarjetas y la ficha
comparten composición. La cuadrícula gana columnas según el ancho
y el tamaño del listado. Para mostrar completos los envases altos,
el boceto usa tarjetas con imagen cuadrada en ambos comercios. Los
nombres largos pueden ocupar varias líneas. El pie y la cabecera
leen los destinos visibles de la marca. El bloque que enlaza a
**Para la once** es una propuesta de F2 situada bajo las categorías.

El listado de colección reutiliza las tarjetas y el panel de filtros
de Productos. En escritorio y móvil, **Filtros** abre la selección.
**Aplicar filtros** actualiza el listado y **Cancelar** lo deja en su
estado previo. Al filtrar Para la once por Campo Claro y 1 L, aparece
sólo la leche de 1 L. Volver desde la ficha recupera el filtro y el
foco de la tarjeta. [Reglas y casos de F2](f2-catalog-discovery.md#filtros-y-conteos-en-ec-f2-06).

En el boceto se comprobó el orden manual de ambas colecciones, la
combinación de filtros y su cancelación, la recuperación de un
resultado vacío, la selección del SKU de 1 L y la restauración del
foco. También se revisaron el té en dos categorías, el champú sin
imagen y la ficha a 320 px sin desborde horizontal. Estas pruebas
usan los datos locales de las dos muestras.

## Cierre de esta revisión

Revisar si la cabecera, el orden de la ficha en móvil y el acceso a
categorías son suficientes para ambos comercios. Confirmar el
vocabulario inicial y el recorrido administrativo de F2 con una
muestra del piloto. La calificación posterior usará dos dominios en
EC-F0-02, la publicación de EC-F1-08 y los casos de EC-F2-04/06.
[Siguiente paso de F2](f2-catalog-discovery.md#continuidad).

F1.1 mantiene `acceptsNewOrders=false`.

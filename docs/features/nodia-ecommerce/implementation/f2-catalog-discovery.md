# F2 — Colecciones, atributos y filtros de catálogo

> Discovery del 2026-12-07. Propuesta del primer corte para revisión.
> Los datos de Almacén Naranjo y Casa Bruma son de ejemplo.

[Alcance de F2](parity-expansion.md#primer-corte-de-f2) ·
[Secuencia de producto](f1-scope.md#secuencia-confirmada) ·
[Boceto base](storefront-design.md) ·
[API y proyección del catálogo](platform-catalog-inventory.md#ec-f1-05--api-pública-búsqueda-y-caché) ·
[Ficha candidata de NodiaAI](../../../nodia-ai/knowledge/nodia-ecommerce/features/growth-and-extensibility.md).

## Qué cubre este corte

El comercio prepara una colección de fichas en un orden elegido,
publica atributos verificables y ofrece filtros en Productos, Categoría
y Colección. El visitante encuentra las fichas en la misma plantilla de
F1.1 y vuelve al listado en el contexto donde las encontró.
**EC-F2-04** incorpora la edición y la publicación. **EC-F2-06**
incorpora los filtros y su lectura desde la proyección de PostgreSQL.
La entrada es F1.1 con publicación, ámbito de tienda y retirada
verificados. [Tickets y dependencias](parity-expansion.md#primer-corte-de-f2).

Las categorías planas de F0 organizan el surtido. Su asignación
continúa en la ficha de Market → Productos. Las colecciones reúnen
fichas de distintas categorías para un propósito editorial. La
oferta y los SKUs siguen vinculados a Productos. El bloque final
define checkout, pagos, despacho y las consultas de stock apto
para reservar. Quedan para ampliaciones de F2 las reglas automáticas
de colección, los rangos de precio, las recomendaciones y la edición
masiva. Los atributos del boceto describen el surtido y su formato.
Los filtros clínicos y las afirmaciones nutricionales quedan fuera
de este corte.

## Colecciones manuales en EC-F2-04

1. En **Market → Ecommerce → Organización → Colecciones**, listar
   colecciones de la tienda con título, slug y estado. Abrir la vista
   bajo demanda desde el tab de Ecommerce. El dueño o `super_admin`
   gestiona los borradores con `catalog:write` y las acciones públicas
   con `catalog:publish`. Server comprueba acción, negocio y tienda al
   consultar, editar, confirmar o recuperar un recibo.
   [Administración](client-and-storefront.md#ec-f1-07--administración-de-tienda-y-catálogo).
2. Crear un borrador con título, slug y descripción opcional. Buscar
   y agregar fichas por su identidad pública de tienda en un selector
   paginado. Mostrar si una ficha del borrador perdió elegibilidad.
   Guardar cada ficha una sola vez y ordenar por posición. Habilitar
   Subir y Bajar para usar teclado y móvil. Admitir la misma ficha en
   varias colecciones.
3. Reutilizar el contrato de `ecommerce_collections` y
   `ecommerce_collection_members` y sus restricciones de ámbito.
   Rechazar fichas ajenas, miembros repetidos, posiciones repetidas y
   slugs en conflicto. Aplicar `expectedVersion` al actualizar el
   conjunto completo. Una edición concurrente conserva los datos
   ingresados, informa el conflicto y permite revisar la nueva versión.
   Confirmar permutas de posición en una transacción.
   [Modelo de colección](platform-catalog-inventory.md#ec-f1-03--ficha-sku-variante-colección-y-precio).
4. Guardar un borrador editable y un snapshot público según el patrón
   de publicación de fichas. La vista previa privada identifica tienda y
   revisión, indica qué miembros aparecen y explica qué registros
   quedaron fuera. Publicar revalida ámbito, revisión y fichas vigentes
   y registra el recibo. Conservar la versión seleccionada de miembros
   y posiciones. La proyección combina esa selección con la
   elegibilidad vigente de cada ficha. Un miembro temporalmente
   retirado desaparece del listado y de los conteos. Si la ficha
   vuelve a publicarse y sigue incluida en la colección, recupera
   su posición. Un borrador de reordenamiento mantiene intacto el
   orden publicado hasta su activación.
5. En la vitrina, enlazar una colección publicada con fichas visibles
   desde el destino editorial configurado y resolver
   `/colecciones/:slug`. Los miembros se ordenan por posición y por ID
   de ficha como desempate estable. Los candidatos de API son
   `/storefront/collections/:slug` y
   `/storefront/listings?collection=…&page=N`. La primera página
   conserva título y descripción si todos sus miembros dejan de
   estar visibles. Mostrar el vacío y un enlace a Productos. Ese
   caso sale del descubrimiento de colecciones y del sitemap hasta
   que vuelva a tener fichas publicadas.
6. Archivar o retirar desactiva la revisión pública y elimina su
   aparición en navegación, API pública y sitemap. La ruta retirada
   devuelve `404`. El borrador sigue accesible al operador según su
   autoridad. Ante un cambio de slug publicado, aplicar la
   redirección del contrato F1 al destino vigente de ese ID. Cuando
   ya no existe destino público, devolver `404`.
   [Rutas y retiro](storefront-seo.md#rutas-y-reglas-de-indexación).

## Atributos tipados y fuentes en EC-F2-04

| Campo inicial | Fuente y ámbito | Valor para la vitrina |
| --- | --- | --- |
| Marca de producto | Vocabulario de la tienda y valor de ficha. Selección a partir de una marca confirmada por el comercio. | Opción de filtro por identidad pública de término, con etiqueta editable. Por ejemplo, Campo Claro. |
| Presentación | Cantidad positiva, dimensión y unidad del SKU de cada variante o del SKU único de una ficha simple. Captura editorial o vínculo verificado a una opción existente. | Igualdad por dimensión y magnitud normalizada. Por ejemplo, masa 1 kg, volumen 500 mL y conteo 25 un. |
| Material y Color en Casa Bruma | Material de ficha como término controlado. Color de variante desde la opción de F1 con un vínculo explícito. | Los dos usan la misma definición y proyección de atributos. Las etiquetas se configuran por tienda. |

1. En **Market → Ecommerce → Organización → Atributos**, definir
   identidad estable, clave de URL, etiqueta, tipo, nivel de ficha o
   variante, posición, visibilidad y habilitación para filtrar. Admitir
   en este corte un término de vocabulario por sujeto y una cantidad
   tipada por sujeto. Los términos y claves de una tienda se resuelven
   en su propio ámbito. Cambiar la etiqueta conserva la identidad.
   Cambiar tipo o nivel de una definición utilizada exige una
   transición con revisión de sus valores.
2. En **Ecommerce → Publicaciones → Ficha pública**, editar los
   valores de ficha y de cada variante según las definiciones
   vigentes. Leer el SKU asociado para comprobar su pertenencia y
   conservar su identidad comercial en Productos. Si F1 ya guarda
   la opción, configurar su mapeo por ID a la definición y término
   públicos. La proyección usa ese valor y evita una segunda
   entrada manual. Una marca desconocida o una cantidad pendiente
   quedan ausentes y la ficha puede seguir publicada si cumple F1.
3. Validar en Server la compatibilidad entre tipo, unidad,
   dimensión y nivel. Guardar masas en gramos, volúmenes en
   mililitros y cantidades por envase en unidades enteras. Usar
   decimales exactos en la conversión de masa y volumen, con
   precisión y máximos fijados según la muestra antes de desarrollar.
   Por ejemplo, `1000 g` y `1 kg` resuelven el mismo valor de
   filtro. `1000 g` y `1000 mL` resuelven valores diferentes.
   Formatear la etiqueta con el locale de la tienda. Una presentación
   describe el contenido comercial del envase. El peso de despacho y
   la unidad operativa de inventario conservan su fuente de F1.
4. Proponer persistencia aditiva por tienda para definición,
   términos y valores tipados. Aplicar unicidad por definición y
   sujeto y FKs de tienda, ficha y variante. Las altas existentes
   conservan sus IDs y admiten atributos ausentes. Usar el
   vocabulario público y los valores efectivos de la revisión en
   las facetas. Los valores internos y los términos del borrador
   quedan restringidos a la edición privada.
5. Guardar cambios como borrador y mostrar en preview qué atributos
   se exponen o se pueden combinar. La acción pública confirma una
   revisión coherente de definiciones, opciones y valores bajo
   `catalog:publish`. La actualización de visibilidad y elegibilidad
   se refleja en ficha, listados y facetas. Los filtros se ofrecen
   cuando la definición está publicada y habilitada y tiene valores
   proyectados en ese contexto.

## Filtros y conteos en EC-F2-06

1. Resolver dominio y revisión y acotar los candidatos al listado
   vigente. En una categoría, partir de los SKUs públicos vinculados
   a esa categoría. En una colección, partir de las fichas ordenadas
   de su revisión activa y sus SKUs elegibles. Aplicar los valores de
   ficha a sus variantes candidatas.
2. Combinar opciones de una misma definición con **O** y
   definiciones distintas con **Y**. Una ficha coincide cuando
   existe un SKU elegible que satisface juntas todas las condiciones
   de variante. Si una condición sólo coincide con una variante y
   otra sólo con una variante distinta, esa ficha no entra en el
   resultado. Los valores ausentes quedan fuera cuando ese campo
   está seleccionado.
3. Agrupar por ID de ficha después de encontrar variantes
   coincidentes. Una ficha ocupa una tarjeta y contribuye una vez
   al total. La colección conserva su orden manual al filtrar.
   Catálogo y categoría conservan su orden base con desempate
   estable de F1. La búsqueda mantiene el contrato de relevancia de F1.
4. Calcular el conteo de cada opción como fichas distintas que
   coinciden con ese valor y con los filtros de las demás
   definiciones. Al calcular opciones de Marca, por ejemplo, respetar
   Presentación e ignorar la selección previa de Marca. Aplicar la
   regla del mismo SKU en los conteos. El total del listado sí aplica
   todas las selecciones. El total no se deriva sumando las opciones
   de la faceta, ya que una ficha puede aparecer en varias. Mostrar
   las opciones del ámbito base con su conteo. Con un conteo vigente
   en cero, deshabilitar la opción sin seleccionar. Un valor
   seleccionado permanece visible y se puede quitar aunque su conteo
   llegue a cero.
5. Devolver ítems, facetas, total, cursor y `catalogRevision` con la
   misma lectura coherente de la proyección. Los conteos abarcan el
   conjunto filtrado y sus opciones, no sólo el lote visible. Acotar
   filtros y cantidad de valores y medir la consulta sobre el tamaño
   de catálogo del piloto. Reutilizar PostgreSQL y agrupar los
   cálculos para evitar una consulta por tarjeta o por opción.
6. Conservar `priceFrom` del contrato F1 para listados base. Si el
   filtro de variante determina un SKU, proyectar su precio público
   y su `variantId` de forma aditiva y abrir su oferta con
   `?variante=<id>`. Si coinciden varios SKU, mostrar **Desde** con el
   mínimo comprobado de esas ofertas cuando difieran. Omitir el
   importe cuando la proyección carece de evidencia válida.
   El SKU de precio, el vínculo y el medio específico, si se publica,
   usan la misma variante. El precio se muestra como dato de la
   oferta. Stock reservable y rangos de precio se retoman en sus
   alcances posteriores.

### Controles, URL y restauración

- El boceto abre un panel desde **Filtros** en escritorio y móvil
  y calcula conteos de borrador sobre la muestra completa. Al abrir,
  copiar la selección aplicada. En el primer corte, **Aplicar
  filtros** solicita resultados y conteos agregados una vez por
  selección confirmada. Durante la edición, mostrar los conteos
  vigentes o indicar que se actualizan al aplicar. Un conteo
  pendiente permite seleccionar su opción. Calificar con datos del
  piloto cualquier actualización anticipada para acordar su costo y
  frecuencia. **Cancelar** conserva la selección aplicada. Mostrar
  los criterios activos con controles para quitar cada valor y
  **Limpiar filtros**. Al limpiar, conservar el ámbito, la búsqueda
  donde esté disponible y el orden. La colección expone facetas y
  el orden editorial.
- Para una URL de filtros, usar claves públicas y valores
  normalizados en orden estable. La forma candidata es
  `/colecciones/para-la-once?f.marca=campo-claro&f.presentacion=volumen-1000`.
  Repetir la llave para seleccionar varios valores, deduplicarlos y
  ordenarlos. Normalizar equivalencias antes de construir la clave
  de consulta. Validar definiciones y valores en el ámbito vigente.
  La API responde `400 INVALID_CATALOG_FILTER` para criterios
  inválidos. En la vitrina, conservar los criterios válidos y
  permitir retirar los que ya no están disponibles, con una
  indicación visible y una nueva consulta explícita.
- Para listado público base, usar la URL sin `page` en página 1 y
  enlaces HTML con `?page=N` en las siguientes. Los filtros usan el
  cursor de la API de F1. El cursor va ligado a tienda, criterios
  normalizados, orden, revisión y posición. Su valor se conserva
  en la navegación del listado y queda fuera de la URL compartible.
  Aplicar, quitar o limpiar valores, cambiar ámbito, búsqueda u
  orden elimina el cursor o `page` y carga el primer lote. Al
  quitar el último criterio, volver a la primera página del listado
  base. La misma URL compartida abre la primera página que
  corresponda a sus criterios.
- Al regresar desde una ficha, usar la entrada del historial para
  recuperar ámbito, criterios, orden, página o lote, scroll y foco
  de la tarjeta. Verificar la revisión antes de reusar resultados.
  Ante `409 CATALOG_CHANGED`, reiniciar desde la primera página o
  lote con los criterios válidos y avisar que el catálogo cambió.
  Descartar respuestas atrasadas de otro ámbito o de una selección
  anterior. Cuando se abre una ficha directamente, ofrecer un
  camino a Productos como en F1.1.
- Diferenciar colección vacía, combinación sin coincidencias y
  dependencia fallida. El vacío por filtros conserva sus criterios
  para quitarlos. El fallo mantiene las selecciones, muestra error
  en contexto y ofrece reintento. Usar `503 CATALOG_UNAVAILABLE`
  para la dependencia necesaria caída. Gestionar foco inicial,
  Escape, retorno al botón Filtros y anuncio del resultado para
  teclado y lector de pantalla.
  [Interacciones y errores](client-and-storefront.md#reglas-de-interacción-y-datos).

## Publicación, SEO y caché

1. Avanzar la revisión pública junto con el cambio de datos y su
   evento durable. Usar `catalog.collection_changed` al publicar,
   reordenar o retirar una colección. Al cambiar una ficha,
   variante o atributo, resolver las referencias viejas y nuevas
   para actualizar sus fichas, categorías, colecciones, destinos
   editoriales, facetas y sitemap según el impacto real.
2. Mantener las claves por host verificado, tienda, locale, moneda,
   revisión y criterios normalizados donde correspondan. Leer y
   proyectar con FKs del ámbito. Calificar caché fría y caliente,
   trabajos duplicados, eventos atrasados, purga demorada y
   reconstrucción por tienda. La retirada vigente prevalece sobre
   artefactos anteriores. HTML inicial, datos de navegación y API
   utilizan la generación activa para ese resultado.
   [Regeneración selectiva](storefront-seo.md#entrega-estática-y-regeneración-selectiva).
3. Servir colecciones publicadas con miembros visibles desde su URL
   persistente. Mantener el canonical propio de cada página base
   válida y una entrada indexable acorde a la política de sitemap.
   Las combinaciones de filtros conservan `noindex`, quedan fuera
   de sitemap y se generan por interacción acotada sobre el
   catálogo vigente. Los enlaces rastreables apuntan a destinos
   persistentes. Aplicar el criterio de acceso de rastreadores del
   contrato SEO para que se lea la directiva.
   [Rutas e indexación](storefront-seo.md#rutas-y-reglas-de-indexación) ·
   [Directiva noindex de Google](https://developers.google.com/search/docs/crawling-indexing/block-indexing).

Para una combinación válida sin coincidencias, se propone que la
API responda `200` con cero fichas y que el documento de apertura
directa conserve la vista vacía con `200` y `noindex`. Validar
esa combinación en EC-F2-06. La guía de Google sobre facetas
potencialmente indexables propone `404` en combinaciones vacías.
En este corte se mantiene la política de `noindex` de F1. Las
rutas retiradas y la paginación inexistente conservan su `404`.
[Guía de facetas de Google](https://developers.google.com/crawling/docs/faceted-navigation).

## Casos de aceptación propuestos

Usar Almacén Naranjo con Abarrotes, Bebidas, Limpieza y Cuidado
personal. La colección **Para la once** contiene pan de molde,
té negro, leche entera y jugo de naranja en ese orden. El pan
pertenece a Abarrotes y el té, a Abarrotes y Bebidas. La leche y
el jugo pertenecen a Bebidas.
La leche tiene variantes de 500 mL y 1 L. El arroz, el lavalozas y
el champú quedan en sus categorías y se pueden encontrar desde
Productos. Los datos representan ejemplos de tienda, sin fuente
comercial operativa.

| Caso | Resultado esperado |
| --- | --- |
| Abrir Para la once | Pan, té, leche y jugo en orden editorial. Campo Claro cuenta dos fichas, té y leche. |
| Campo Claro y 1 L en Para la once | Una ficha de leche entera. La tarjeta enlaza al SKU publicado de 1 L y muestra su oferta. |
| Campo Claro o Valle Seco, junto con 1 L | Leche y jugo en el orden de la colección. |
| 500 mL o 1 L con cualquier marca | Leche y jugo, en dos tarjetas. Leche cuenta en ambas opciones de Presentación y una vez en el total. |
| Horno Sur y 1 L | Aplicar Horno Sur o Campo Claro con 1 L y quitar Campo Claro. Quedan cero resultados y ambos filtros activos se pueden quitar. Al quitar 1 L aparece el pan. |
| Identidad normalizada | Una ficha etiquetada como 1 kg y otra como 1000 g cuentan para la misma opción de masa. 1 L queda en su propia opción. |
| Dos condiciones de variante | En un fixture, combinar Color Arena y Tamaño 45 cm sólo devuelve una ficha si uno de sus SKUs públicos cumple ambos. Repetir con variantes asignadas a categorías distintas. |
| Ficha en dos categorías | Aparece una vez dentro de cada categoría y una vez en una colección que la incluye. Cambiar una categoría actualiza sólo los destinos afectados. |
| Navegación y paginación | Cargar una página base posterior o un lote filtrado, abrir un resultado y volver. Recuperar el contexto y el foco. Al modificar la selección se vuelve al primer lote. |
| Borrador, retiro y reordenamiento | El borrador nuevo no cambia la vitrina vigente. Publicar aplica el orden completo. Retirar una variante recalcula las facetas y su oferta. Retirar el último SKU excluye la ficha de todas sus apariciones. Archivar colección devuelve `404`. |
| Dos tiendas | Compartir slugs de muestra con Casa Bruma, con sus atributos Material y Color. Verificar identidad, facetas, precio, autorización, cursor y caché independientes. |
| Recuperar un fallo | Ejercitar conflicto de revisión, rechazo de publicación, consulta `503`, cursor vencido y purga retrasada. Revisar estado visible, reintento y ausencia de datos de una revisión retirada. |

## Implementación del primer corte

- **Edición**. Organización carga Colecciones y Atributos por intención
  en Market. Las colecciones guardan hasta 200 miembros ordenados. La
  publicación revalida elegibilidad, dispara `catalog.collection_changed`
  y conserva el borrador. Las fichas guardan asignaciones y vínculos a
  opciones por identidad. Publicar los atributos de la tienda congela
  una versión de las definiciones, los términos y sus valores.
- **Cantidades**. Se admiten cantidades positivas de hasta tres
  decimales en `g`, `kg`, `mL` y `L`, con máximo de
  1.000.000.000 en unidades base. `un` requiere un entero. El
  identificador distingue masa, volumen y conteo y equipara cantidades
  equivalentes de la misma dimensión.
- **Transporte**. El bootstrap anuncia `catalogDiscovery` si el
  renderer lo solicita y está aplicada la migración `1794400000000`.
  `GET /api/v1/ecommerce/storefront/listings` admite colección,
  categoría y filtros `f.<clave>`. La respuesta de descubrimiento
  incluye totales, facetas, revisión y, al usar cursores, el siguiente
  lote. El máximo de selección es de 12 definiciones, 12 valores por
  definición y 32 valores en total. Lecturas F1 conservan su contrato.
- **Vitrina**. Productos enlaza las colecciones publicadas con fichas
  visibles. La colección vacía conserva su página y queda fuera del
  descubrimiento y sitemap. El diálogo de filtros aplica la selección
  en una lectura. La URL compartible conserva los filtros. El recurso
  de lotes usa el cursor del historial y descarta una revisión obsoleta.
  Las combinaciones filtradas requieren la revisión vigente y llevan
  `noindex` con `private, no-store`.

El primer corte se verificó en laboratorio. El despliegue estable
queda en pausa. El bloque comercial conserva su secuencia y las
compras siguen deshabilitadas.

[ADR-133 propuesto](../../../architecture/decisions/ADR-133-ecommerce-published-catalog-discovery.md) ·
[Suite F2](../../../QA/nodiaEcommerce.md#descubrimiento-de-catálogo--ec-f2-04-y-ec-f2-06) ·
[Evidencia F2](../../../evidence/ecommerce-f2-first-catalog-20261212.md) ·
[Secuencia de entrega](f1-scope.md#secuencia-confirmada).

## Continuidad

La ronda del 2026-12-13 confirmó en el candidato integrado la publicación de
Para la once y las combinaciones de Marca y Presentación con el surtido
sintético de Almacén Naranjo.
[Recibo de QA](../../../evidence/ecommerce-f2-pilot-assortment-20261213.md).

La verificación con el surtido comercial depende de EC-00.2. Al confirmarse
los SKUs autorizados, repetir el orden editorial, los conteos y la oferta
resuelta por cada combinación. Las compras siguen deshabilitadas y el corte
estable sigue en pausa.
[Plan del piloto](../../../mvp/118-nodia-ecommerce-research-plan.md#7-decisiones-pendientes-y-primer-paso).

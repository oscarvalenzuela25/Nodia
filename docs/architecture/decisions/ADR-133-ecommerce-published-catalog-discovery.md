# ADR-133 · Descubrimiento del catálogo publicado de Ecommerce

> Estado propuesto.
> Fecha 2026-12-12.

## Contexto

El primer corte de F2 añade orden editorial, atributos tipados y
facetas. La autoridad de la oferta y la publicación de la ficha siguen
en el catálogo de F1. El mismo nombre, clave o slug puede existir en
dos tiendas. La variante elegible depende de la categoría, el SKU y
la publicación vigentes.
[Discovery del primer corte](../../features/nodia-ecommerce/implementation/f2-catalog-discovery.md) ·
[Ámbito de tienda e inventario](ADR-128-ecommerce-store-scope-and-inventory.md).

## Decisión propuesta

- Mantener borrador y selección publicada por tienda en PostgreSQL.
  Una colección congela identidad, slug y posición de cada miembro.
  La lectura une esa selección con las fichas vigentes. Retirar un
  SKU o ficha modifica elegibilidad sin reescribir el borrador.
- Publicar definiciones, términos y valores de atributos con una
  revisión conjunta por tienda. Mantener en borrador la fuente
  editorial y proyectar sólo los valores visibles. Los mapeos por ID
  usan la opción de la variante de la publicación vigente. Las
  cantidades normalizadas conservan dimensión y magnitud exactas.
- Resolver candidatos, facetas y ofertas en una lectura coherente del
  catálogo. Una variante satisface juntas sus condiciones. Agrupar
  por ficha después de evaluar variantes y contar cada faceta
  ignorando únicamente sus propias selecciones.
- Negociar el contrato F2 entre renderer y Server. El bootstrap
  devuelve la capacidad cuando existe la migración y el renderer la
  solicita. La API conserva el contrato de F1 y añade facetas y
  totales sólo a las lecturas de descubrimiento.
- Mantener HTML preparado para URLs base. La navegación filtrada
  consulta la revisión vigente, con `noindex`, `private, no-store`
  y cursores ligados a tienda, revisión, orden y filtros. Guardar el
  cursor en la entrada de historial y validar su revisión al volver.

## Alternativas y consecuencias

Mantener una proyección pública por combinación de filtros requeriría
regenerar muchas páginas al editar un atributo. Calcular facetas en
el navegador requeriría transferir las variantes del conjunto completo
y produciría conteos parciales si el resultado se pagina. La consulta
por conjuntos reutiliza la autoridad y revisión de PostgreSQL.

El control de versión de atributos se comparte por tienda. Dos cambios
editoriales concurrentes reciben un conflicto recuperable aunque
editen fichas distintas. Una versión conserva la coherencia de su
vocabulario y sus valores. La lectura pública de colecciones y facetas
se invalida al publicar o retirar datos. La ronda de laboratorio
registra las cotas y el coste de la consulta.

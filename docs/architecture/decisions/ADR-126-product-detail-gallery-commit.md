# ADR-126 — Orden de galería y guardado de la ficha de producto

> Estado: propuesto. Fecha: 2026-12-02.

## Contexto

El catálogo y POS usan una imagen vigente por producto almacenada en un bucket privado. Las cargas preparan un objeto normalizado; completar una carga lo convierte en imagen vigente y actualiza la versión del producto. La limpieza distingue vigente de retirado por `is_current`. El detalle requiere hasta diez fotos, orden, portada y guardado coherente con los campos de producto.

## Opciones consideradas

### A. Anexar imágenes como sucesiones de cargas vigentes

Reutiliza los endpoints actuales con cambios menores. Cada operación modifica una versión distinta, por lo que la vista previa puede diferir del resultado si falla un paso o interfiere otra sesión. Extender el flag vigente a diez filas cambia también los lectores y pierde el criterio de portada.

### B. Mantener posiciones en las filas de imágenes y finalizar el borrador en un commit

Reutiliza estado, llave, normalización y recuperación de cada imagen. La posición expresa pertenencia, orden y portada. Un solo commit registra la edición compuesta. Implica actualizar coordinadamente al worker y los escritores legacy.

### C. Añadir una tabla separada de miembros de la galería

Permite separar el orden del ciclo de carga y facilitar una evolución con más metadatos editoriales. Añade un join y un segundo contrato de pertenencia al worker y a los escritores actuales. El negocio requiere una galería por producto con un máximo fijo.

## Decisión

Proponer B. Añadir `gallery_position` nullable a `product_images` y preservar la FK compuesta `(business_id, product_id)`. En el esquema final, las posiciones de 1 a 10 son únicas por producto, `gallery_position IS NOT NULL` exige estado `ready` y producto real, y `is_current` equivale a la posición 1. La aplicación valida una secuencia contigua y verifica el lote bajo bloqueo. Mantener unicidad diferible del par producto/posición o un orden de escrituras transaccional probado que permita permutas sin duplicados. El índice parcial de portada requiere quitar la anterior antes de promover otra.

Un intento cargado conserva posición nula. El caso de uso de la ficha reclama únicamente reservas vigentes listas del actor autorizado y del destino exacto. Reutiliza normalización y recuperación de archivos. El commit valora la misma versión para campos y galería, compara la autoridad actual, registra un snapshot y un recibo único por intención y aplica todos los efectos de persistencia en la transacción. La limpieza de archivos fuera de la galería sucede después del commit. El worker coordina sus claims con las filas candidatas y jamás elimina el objeto de un miembro vigente de la galería.

Al cambiar publicación, el commit también comprueba la revisión editorial de [ADR127](ADR-127-product-publication-revision.md). La versión comercial se comparte entre los cambios de catálogo y galería. Una edición exclusivamente editorial conserva esa versión.

El catálogo, POS y los lectores históricos siguen usando la proyección de portada. El Client anterior también conserva la respuesta singular de la ficha. El Client actual solicita `gallery=full`. Los endpoints legacy de completar y quitar preservan secundarias. Si se completa una carga sin portada, se ubica primera. Si se quita la portada, se promueve la siguiente. URLs y claves se mantienen privadas y la proyección de galería requiere autoridad de detalle.

## Consecuencias

- Expandir primero el esquema sin activar escritura de galerías. Relevar los escritores y workers en servicio. Desplegar la versión compatible y drenar procesos anteriores antes de admitir secundarias. Durante el corte, impedir escrituras legacy simultáneas no coordinadas mientras se asigna posición 1 a las vigentes y se verifican constraints.
- Las fotos históricas retiradas y los intentos conservan posición nula. Las URLs actuales siguen derivándose de la misma clave; las fotos listas de la galería se firman al leer la ficha autorizada.
- Un rollback con galerías existentes requiere un binario compatible con pertenencia y limpieza o un periodo de mantenimiento y estrategia probada sobre snapshot. No ejecutar un `down` destructivo ni reactivar el limpiador anterior sobre fotos secundarias. Ante una degradación, suspender las escrituras de galería y conservar la lectura/compatibilidad de portada según el binario disponible.
- La protección modela el flujo privado de la ficha. Servir medios públicos en una futura tienda requiere definir ese acceso y su ciclo de vida por separado.

## Referencias

- [Plan de detalle](../../features/businesses/06-product-detail-publishing-plan.md#6-persistencia-de-la-galería-y-recuperación).
- [Entidad de imagen](../../../nodia-server/src/product-image/entities/product-image.entity.ts) y [caso de uso actual](../../../nodia-server/src/product-image/use-case/manage-product-image.use-case.ts).
- [Ámbito de Negocios](ADR-081-module-access-and-business-data-scope.md) y [ruta canónica](ADR-092-stable-module-navigation-routes.md).

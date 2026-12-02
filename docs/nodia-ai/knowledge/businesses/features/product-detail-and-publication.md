---
{
  "schema_version": 1,
  "document_id": "businesses.product-detail-and-publication",
  "product_id": "businesses",
  "kind": "feature",
  "revision": 8,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "PD-02 a PD-05 incorporan publicación, confirmación OCR, ficha privada, galería y edición versionada. PD-06 verifica el corte en un snapshot aislado y mantiene la lectura de portada del Client previo. El recibo de adopción corresponde a cada entorno."
  },
  "integration_status": "not_applicable",
  "maintainer": "Mantenimiento de Negocios y NodiaAI conforme AGENTS",
  "sources": [
    {
      "path": "docs/features/businesses/06-product-detail-publishing-plan.md",
      "kind": "specification"
    },
    {
      "path": "docs/architecture/decisions/ADR-126-product-detail-gallery-commit.md",
      "kind": "specification"
    },
    {
      "path": "nodia-server/src/product/entities/product.entity.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/migrations/1794210000000-AddProductPublication.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/product/ocr-confirmation-products.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/product/use-case/get-product-detail.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/product/use-case/mutate-product-detail.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/product-image/entities/product-image.entity.ts",
      "kind": "implementation"
    }
  ],
  "verification": {
    "checked_on": "2026-12-02",
    "evidence_paths": [
      "docs/evidence/product-publication-pd02-20261202.md",
      "docs/evidence/ocr-product-publication-pd03-20261202.md",
      "docs/evidence/product-detail-pd04-20261202.md",
      "docs/evidence/product-detail-pd05-20261202.md",
      "docs/evidence/product-detail-pd06-20261202.md"
    ],
    "notes": "Con Nest y PostgreSQL aislados se verificaron POS, confirmación OCR, autoridad, guardado atómico y compatibilidad entre lectores. PD-06 verificó migración sobre un snapshot restaurado y controles de reversión."
  },
  "approval": null
}
---

# Ficha de producto, publicación y galería

## Qué resuelve y qué significa

La [propuesta de Negocios](../../../../features/businesses/06-product-detail-publishing-plan.md) sitúa una ficha privada de estilo CMS en Market → Productos. `is_publish` registra una selección editorial del producto para un futuro ecommerce. La actividad, el precio y el stock siguen gobernando su uso en POS. Las altas comienzan en **Prepublicación**. Una edición posterior puede guardar **Publicado** o revertirlo. La galería prevista admite 0–10 fotos privadas ordenadas; la primera es la portada.

La ficha privada muestra hasta diez imágenes, los estados de actividad y publicación, precios, proveedor e inventario. Su historial comparte el drawer del catálogo. **Editar producto** abre la edición en la ficha. Este flujo se opera de forma nativa en Negocios.

## Solicitudes en lenguaje natural

| Solicitud | Intención | Contexto y respuesta esperada |
| --- | --- | --- |
| «¿Publicar cambia si puedo vender en caja?» | Explicación | La propuesta mantiene independientes la decisión editorial y la elegibilidad en POS. Para disponibilidad real se usan las lecturas vigentes y el ámbito autorizado. |
| «¿Cómo cambio la portada del café?» | Guía de uso | Abrir Productos en el negocio correspondiente, entrar al detalle autorizado y editar. Seleccionar una imagen y pulsar **Hacer portada**. Se puede previsualizar el borrador antes de guardar. Aclarar el producto y negocio si hay más de uno. |
| «Publica toda la lista y súbela a la tienda» | Escritura externa | Explicar el alcance de la marca y dirigir a las ediciones nativas cuando estén disponibles. La propuesta carece de integración con tienda y publicación masiva. |

## Operaciones y contratos

| Operación | Clase y efecto | Contrato y estado |
| --- | --- | --- |
| Abrir ficha | Lectura privada de un producto y su galería | Icono principal de la fila o tarjeta y **Ir al detalle del producto** en su menú. Ambas entradas llegan a `/business/:businessId/products/:productId` con lectura Server autorizada. |
| Cambiar publicación en Productos | Escritura nativa de la marca editorial | Modal implementado en PD-02. Server comprueba booleano estricto, `expected_version` y `expected_publication_version`. Un cambio editorial conserva la revisión que usa POS. |
| Editar publicación en facturas OCR | Borrador de fila y efecto al confirmar factura | PD-03 guarda el cambio explícito y comprueba la revisión editorial. El alta obtiene false. [Contrato y evidencia](../../../../features/businesses/06-product-detail-publishing-plan.md#contrato-de-publicación-en-la-confirmación-ocr). |
| Ver historial desde la ficha | Lectura de la misma cronología que muestra la tabla | Drawer lateral compartido y comprobado en PD-04. [Formato y consulta existentes](product-history-panel.md). |
| Editar y configurar desde la ficha | Edición y acciones del catálogo | Editor en la ficha con validación compartida. División OCR, regla de precios y confirmación de actividad usan sus diálogos. Ampliar una imagen abre el visor. |
| Cambiar fotos y portada | Guardado nativo compuesto y versionado | PD-05. Galería de hasta diez imágenes, carga, orden, portada, retiro individual confirmado, previsualización local y recibo de guardado. |

No se prevén herramientas, bindings, proyecciones nuevas o permisos conversacionales para estas operaciones. Las lecturas publicadas conservan el contrato de [Productos](products.md) y su ámbito vigente.

## Datos mínimos, acceso y restricciones

- Resolver negocio y producto exactos. El producto hereda la propiedad de `Business.owner_id`. La ficha, su guardado y la galería requieren propietario con acceso al módulo o `super_admin` activo. Las ediciones preexistentes del catálogo y OCR conservan su política de Negocios.
- El valor es booleano. La ausencia en una edición conserva el valor. En OCR, la extracción nunca propone una publicación. Cargar o reordenar imágenes no cambia el flag.
- La galería utiliza imágenes firmadas temporalmente, vinculadas al producto y negocio. El listado y POS utilizan la portada. Las fotos permanecen privadas.
- El plan no incorpora filtros, indicadores agregados, nuevas columnas CSV o proyección conversacional de publicación.

## Vista previa, confirmación y recuperación

**Vista previa** muestra el borrador con su portada y publicación. **Guardar cambios** comprueba las revisiones observadas y usa una intención identificable. Ante error se conserva el borrador. Un resultado incierto se comprueba por la misma intención, y el reintento explícito usa los mismos datos. En OCR, **Confirmar factura** es el punto de persistencia. Ver [plan](../../../../features/businesses/06-product-detail-publishing-plan.md#6-persistencia-de-la-galería-y-recuperación).

**Quitar** pide confirmar la imagen seleccionada en su propio modal. Cancelar conserva el borrador tal como estaba. Confirmar ajusta la galería local y permite seguir editando. **Guardar cambios** aplica el retiro junto con el resto del borrador.

## Integración y evidencia

- [x] Fuentes, implementación de PD-02 y etapas siguientes trazadas.
- [x] Publicación, actividad, cobro e historial técnico PD-02 comprobados en laboratorio.
- [x] Confirmación OCR, conservación por omisión y conflicto editorial PD-03 comprobados en laboratorio.
- [x] Lectura, autoridad, portada e historial de PD-04 comprobados en laboratorio.
- [x] Escritura de galería y recuperación de PD-05 comprobadas en laboratorio.
- [x] Corte coordinado y compatibilidad entre lectores comprobados en laboratorio.
- [ ] Adopción y aceptación registradas por entorno.

La [evidencia PD-06](../../../../evidence/product-detail-pd06-20261202.md) registra la persistencia en HTTP, el ensayo de migración y las comprobaciones de interfaz.

## Evolución y compatibilidad

| Revisión | Cambio | Efecto sobre NodiaAI |
| --- | --- | --- |
| 1 | Propuesta de ficha, prepublicación y galería privada. | Se conserva la publicación vigente. La ficha describe la intención funcional para referencia interna. |
| 2 | Drawer de historial compartido, acciones en modales y confirmación para retirar una imagen del borrador. | Precisión del flujo nativo planificado. |
| 3 | Acceso al detalle por icono principal y menú de acciones del catálogo. | Precisión de la navegación nativa planificada. |
| 4 | PD-02 implementa publicación base, historial nativo y revisión editorial independiente. | El catálogo conversacional conserva sus proyecciones. |
| 5 | PD-03 incorpora edición de publicación en el borrador de factura y confirmación con revisión editorial. | El tramo de extracción y las proyecciones conversacionales conservan su contrato. |
| 6 | PD-04 incorpora la ficha, la autoridad de lectura y las acciones nativas en drawer y modales. | La ficha opera en Negocios con acceso propio. Los contratos de herramientas de NodiaAI conservan su alcance. |
| 7 | PD-05 incorpora edición, galería, vista previa y recibo por intención. | Operación en la ficha nativa. Las herramientas conversacionales conservan sus contratos. |
| 8 | PD-06 verifica compatibilidad de la portada, el corte de migraciones y la recuperación. | La ficha sigue siendo una operación nativa de Negocios. |

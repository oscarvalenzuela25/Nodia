---
{
  "schema_version": 1,
  "document_id": "businesses.product-detail-and-publication",
  "product_id": "businesses",
  "kind": "feature",
  "revision": 6,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "PD-02 incorpora publicación base en Productos, alta compartida con POS y auditoría. PD-03 guarda la edición de publicación del borrador al confirmar la factura OCR. PD-04 incorpora la ficha privada, la portada vigente, el historial y las acciones del catálogo. La galería múltiple, la edición en la ficha y su vista previa pertenecen a PD-05."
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
      "path": "nodia-server/src/product-image/entities/product-image.entity.ts",
      "kind": "implementation"
    }
  ],
  "verification": {
    "checked_on": "2026-12-02",
    "evidence_paths": [
      "docs/evidence/product-publication-pd02-20261202.md",
      "docs/evidence/ocr-product-publication-pd03-20261202.md",
      "docs/evidence/product-detail-pd04-20261202.md"
    ],
    "notes": "Con Nest y PostgreSQL aislados se verificaron los estados de actividad/publicación en POS, el checkout de un carrito previo al cambio editorial, la confirmación OCR con huella histórica estable y la lectura privada de ficha con cambio de propietario durante la firma."
  },
  "approval": null
}
---

# Ficha de producto, publicación y galería

## Qué resuelve y qué significa

La [propuesta de Negocios](../../../../features/businesses/06-product-detail-publishing-plan.md) sitúa una ficha privada de estilo CMS en Market → Productos. `is_publish` registra una selección editorial del producto para un futuro ecommerce. La actividad, el precio y el stock siguen gobernando su uso en POS. Las altas comienzan en **Prepublicación**. Una edición posterior puede guardar **Publicado** o revertirlo. La galería prevista admite 0–10 fotos privadas ordenadas; la primera es la portada.

La ficha privada muestra la portada vigente, los estados de actividad y publicación, precios, proveedor e inventario. Su historial comparte el drawer del catálogo. La galería ampliada y el editor en la ficha forman parte de PD-05. Este flujo se opera de forma nativa en Negocios.

## Solicitudes en lenguaje natural

| Solicitud | Intención | Contexto y respuesta esperada |
| --- | --- | --- |
| «¿Publicar cambia si puedo vender en caja?» | Explicación | La propuesta mantiene independientes la decisión editorial y la elegibilidad en POS. Para disponibilidad real se usan las lecturas vigentes y el ámbito autorizado. |
| «¿Cómo cambio la portada del café?» | Guía de uso | Cuando el cambio esté operativo, abrir Productos en el negocio correspondiente, entrar al detalle autorizado, editar, seleccionar portada, previsualizar y guardar. Aclarar el producto y negocio si hay más de uno. |
| «Publica toda la lista y súbela a la tienda» | Escritura externa | Explicar el alcance de la marca y dirigir a las ediciones nativas cuando estén disponibles. La propuesta carece de integración con tienda y publicación masiva. |

## Operaciones y contratos

| Operación | Clase y efecto | Contrato y estado |
| --- | --- | --- |
| Abrir ficha | Lectura privada de un producto y su portada vigente | PD-04. Icono principal de la fila o tarjeta y **Ir al detalle del producto** en su menú. Ambas entradas llegan a `/business/:businessId/products/:productId` con lectura Server autorizada. |
| Cambiar publicación en Productos | Escritura nativa de la marca editorial | Modal implementado en PD-02. Server comprueba booleano estricto, `expected_version` y `expected_publication_version`. Un cambio editorial conserva la revisión que usa POS. |
| Editar publicación en facturas OCR | Borrador de fila y efecto al confirmar factura | PD-03 guarda el cambio explícito y comprueba la revisión editorial. El alta obtiene false. [Contrato y evidencia](../../../../features/businesses/06-product-detail-publishing-plan.md#contrato-de-publicación-en-la-confirmación-ocr). |
| Ver historial desde la ficha | Lectura de la misma cronología que muestra la tabla | Drawer lateral compartido y comprobado en PD-04. [Formato y consulta existentes](product-history-panel.md). |
| Editar y configurar desde la ficha | Edición y acciones del catálogo | PD-04. Diálogos para el formulario compartido, división OCR, regla de precios y confirmación de actividad. Ampliar la portada abre un visor de lectura. |
| Cambiar fotos y portada | Guardado nativo compuesto y versionado | Galería, carga, previsualización y recuperación propuestas en el plan y ADR. |

No se prevén herramientas, bindings, proyecciones nuevas o permisos conversacionales para estas operaciones. Las lecturas publicadas conservan el contrato de [Productos](products.md) y su ámbito vigente.

## Datos mínimos, acceso y restricciones

- Resolver negocio y producto exactos. El producto hereda la propiedad de `Business.owner_id`. La ficha, su guardado y la galería requieren propietario con acceso al módulo o `super_admin` activo. Las ediciones preexistentes del catálogo y OCR conservan su política de Negocios.
- El valor es booleano. La ausencia en una edición conserva el valor. En OCR, la extracción nunca propone una publicación. Cargar o reordenar imágenes no cambia el flag.
- La galería utiliza imágenes firmadas temporalmente, vinculadas al producto y negocio. El listado y POS utilizan la portada. Las fotos permanecen privadas.
- El plan no incorpora filtros, indicadores agregados, nuevas columnas CSV o proyección conversacional de publicación.

## Vista previa, confirmación y recuperación

En PD-05, previsualizar mostrará la versión local del borrador, incluida portada y publicación. Guardar usará la versión de origen y una intención identificable. Ante error se conservará el borrador y un resultado incierto se recuperará por la misma intención. En OCR, **Confirmar factura** es el punto de persistencia. Ver [plan](../../../../features/businesses/06-product-detail-publishing-plan.md#6-persistencia-de-la-galería-y-recuperación).

**Quitar** pide confirmar la imagen seleccionada en su propio modal. Cancelar conserva el borrador tal como estaba. Confirmar ajusta la galería local y permite seguir editando. **Guardar cambios** aplica el retiro junto con el resto del borrador.

## Integración y evidencia

- [x] Fuentes, implementación de PD-02 y etapas siguientes trazadas.
- [x] Publicación, actividad, cobro e historial técnico PD-02 comprobados en laboratorio.
- [x] Confirmación OCR, conservación por omisión y conflicto editorial PD-03 comprobados en laboratorio.
- [x] Lectura, autoridad, portada e historial de PD-04 comprobados en laboratorio.
- [ ] Escritura de galería, vista previa y recuperación de PD-05 comprobadas en Nodia.
- [ ] Regresiones de catálogo, POS y OCR ejecutadas por etapa.

La [evidencia PD-04](../../../../evidence/product-detail-pd04-20261202.md) distingue los controles de lectura en HTTP de la verificación visual en el fixture de Negocios.

## Evolución y compatibilidad

| Revisión | Cambio | Efecto sobre NodiaAI |
| --- | --- | --- |
| 1 | Propuesta de ficha, prepublicación y galería privada. | Se conserva la publicación vigente. La ficha describe la intención funcional para referencia interna. |
| 2 | Drawer de historial compartido, acciones en modales y confirmación para retirar una imagen del borrador. | Precisión del flujo nativo planificado. |
| 3 | Acceso al detalle por icono principal y menú de acciones del catálogo. | Precisión de la navegación nativa planificada. |
| 4 | PD-02 implementa publicación base, historial nativo y revisión editorial independiente. | El catálogo conversacional conserva sus proyecciones. |
| 5 | PD-03 incorpora edición de publicación en el borrador de factura y confirmación con revisión editorial. | El tramo de extracción y las proyecciones conversacionales conservan su contrato. |
| 6 | PD-04 incorpora la ficha, la autoridad de lectura y las acciones nativas en drawer y modales. | La ficha opera en Negocios con acceso propio. Los contratos de herramientas de NodiaAI conservan su alcance. |

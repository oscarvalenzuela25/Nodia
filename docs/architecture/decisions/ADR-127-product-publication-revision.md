# ADR-127 — Revisión editorial independiente del producto

> Estado: propuesto, aplicado en PD-02. Fecha: 2026-12-02.

## Contexto

POS retiene `Product.version` y el precio de catálogo al seleccionar el producto. El servidor vuelve a comprobar ambos al confirmar. La marca `is_publish` representa una decisión editorial para un futuro ecommerce. El usuario requiere poder cambiarla mientras un carrito abierto conserva su elegibilidad. Dos editores simultáneos también necesitan detectar una revisión desactualizada.

## Opciones consideradas

- **Usar `Product.version` para todo.** Reutiliza una precondición. Cada cambio de publicación dejaría obsoleta la versión comercial que conserva el carrito.
- **Comparar sólo el booleano anterior.** Requiere menos datos, pero omite cambios intermedios cuando el campo vuelve al valor original.
- **Añadir `publication_version`.** Mantiene la validación comercial vigente y protege el guardado editorial mediante una revisión propia.

## Decisión

Añadir `is_publish boolean NOT NULL DEFAULT false` y `publication_version integer NOT NULL DEFAULT 1`. Los cambios de publicación del producto existente comprueban bajo la misma transacción `expected_version` y `expected_publication_version`. Un cambio exclusivamente editorial incrementa sólo la revisión editorial. En una edición que también cambia campos comerciales se conserva la política versionada de esos campos. Enviar el mismo valor con ambas revisiones vigentes permite repetir la intención sin un evento editorial adicional.

Un cambio sólo de publicación registra un evento nativo de publicación con la versión comercial que estaba vigente. El historial muestra la transición del booleano. Los registros anteriores sin ese dato conservan un valor desconocido. La selección de comparaciones comerciales sigue usando los eventos de precios. Los contratos de checkout y de recibos mantienen sus formatos.

## Consecuencias

- Antes del primer cambio editorial, la migración admite volver al esquema previo. Tras registrar una transición, la reversión protege los datos y exige una recuperación planificada.
- Las ventanas antiguas que sólo guardan campos existentes conservan la publicación por omisión. Client usa una revisión editorial obtenida desde Server al editarla.
- Las etapas de OCR y ficha compuesta deben comprobar las dos revisiones cuando incluyan publicación. Un guardado que sólo modifica fotos sigue las reglas de versión del [ADR126](ADR-126-product-detail-gallery-commit.md).

## Referencias

- [Plan PD-02](../../features/businesses/06-product-detail-publishing-plan.md#3-publicación-y-actividad).
- [Migración](../../../nodia-server/src/migrations/1794210000000-AddProductPublication.ts).
- [Política de confirmación POS](../../../nodia-server/src/sale/policies/sale-policy.ts).

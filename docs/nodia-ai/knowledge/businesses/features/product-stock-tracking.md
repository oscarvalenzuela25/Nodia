---
{
  "schema_version": 1,
  "document_id": "businesses.product-stock-tracking",
  "product_id": "businesses",
  "kind": "feature",
  "revision": 10,
  "document_status": "draft",
  "implementation": {
    "status": "implemented",
    "notes": "Control de stock de Productos, Facturas OCR y POS implementado localmente según Plan94 §47 y §51. El multiplicador de §56 se verificó en navegador y PostgreSQL aislado. El corte operativo y el retiro físico de la clasificación anterior están pendientes."
  },
  "integration_status": "unregistered",
  "maintainer": "Mantenimiento de Negocios y NodiaAI conforme AGENTS",
  "sources": [
    {
      "path": "docs/evidence/ecommerce-f1-09-shared-inventory-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/platform-catalog-inventory.md",
      "kind": "specification"
    },
    {
      "path": "docs/mvp/94-business-point-of-sale-and-product-refactor.md",
      "kind": "specification"
    },
    {
      "path": "docs/architecture/decisions/ADR-120-optional-product-stock.md",
      "kind": "specification"
    },
    {
      "path": "nodia-server/src/migrations/1794030000000-TrackProductStock.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/sale/use-case/mutate-sale.use-case.ts",
      "kind": "implementation"
    }
  ],
  "verification": {
    "checked_on": "2026-12-12",
    "evidence_paths": [
      "docs/evidence/ecommerce-f1-09-shared-inventory-20261212.md",
      "docs/evidence/product-price-rules-and-zero-stock-20261129.md"
    ],
    "notes": "Integraciones de ventas y confirmación nativa OCR sobre PostgreSQL 16 aislado. Se verificaron saldos decimales, recuperación y rollback. La evidencia de activación operativa está pendiente. Verificación local de 2026-11-29 según evidencia enlazada. Adopción en el entorno de uso pendiente."
  },
  "approval": null
}
---

# Control opcional de stock — contexto funcional candidato

[Producto Negocios](../README.md) ·
[Plan94 §47](../../../../mvp/94-business-point-of-sale-and-product-refactor.md#47-stock-opcional-por-producto).

## Qué resuelve y qué significa

Las altas parten con **Usar stock** activo y saldo cero. Con control activo,
el POS descuenta en la unidad del producto. **Permitir ventas con stock 0**
se habilita por producto y permite confirmar aunque falten existencias.
El POS sólo consume el saldo disponible y conserva cero como mínimo.
Con el control apagado,
el saldo queda fuera de operación. Actividad, control y saldo representan
decisiones independientes. El corte operativo conserva la clasificación
anterior como dato de compatibilidad.

## Solicitudes en lenguaje natural

| Solicitud ilustrativa | Interpretación y tratamiento |
|---|---|
| «Muéstrame los productos con stock hasta cinco» | El filtro nativo incluye sólo los productos controlados, dentro del negocio y con saldo hasta cinco. Aclarar la unidad cuando sea relevante. El filtro se usa desde Productos. |
| «Reponer con esta factura» | Remitir a la revisión nativa OCR. El campo Stock propone la cantidad de compra, con el multiplicador recordado si existe, cuando el producto usa stock. La persona revisa el producto y confirma el valor del campo y el modo sumar o reemplazar. |
| «Descuenta lo que vendí» | Dirigir al POS manual para confirmar la venta. Las capacidades operativas de NodiaAI para ventas y reportes son de solo lectura. |

## Operaciones y contratos

| Operación | Efecto | Flujo nativo implementado localmente |
|---|---|---|
| Controlar o ajustar stock | Activar/desactivar el control o editar el saldo | Alta y edición de Productos |
| Sumar o reemplazar desde OCR | Ajustar el saldo de un producto revisado | Confirmación de Facturas OCR |
| Confirmar venta | Descontar stock de los productos controlados | POS manual |
| Filtrar por stock máximo | Productos controlados con saldo menor o igual al umbral | Listado de Productos |

## Datos mínimos y resolución de dudas

Resolver el negocio y el producto exacto. Para ajustar desde OCR, usar
cantidad explícita en la unidad del producto y elegir sumar o reemplazar.
En productos nuevos y vinculados con seguimiento, el campo Stock propone
la cantidad de compra en modo **Sumar** al abrir la revisión. Aplica el
multiplicador configurado para el producto o el ajuste de la fila.
Modificarla en **Ajustar precios y stock** o **Editar fila** modifica
la misma fila del borrador. La persona puede editar o borrar el ajuste.
Vacío omite el ajuste. Cero es un valor explícito y reemplazar por cero
agota el saldo. El saldo controlado admite hasta tres decimales. La
cantidad original de factura se guarda en `line.quantity`.
[Plan94 §61](../../../../mvp/94-business-point-of-sale-and-product-refactor.md#61-stock-inicial-desde-la-factura-ocr--2026-12-07).

## Reglas, acceso y restricciones

Los flujos nativos requieren sesión y autoridad vigente sobre el destino
`/business`. La vinculación y la escritura se validan dentro del mismo
negocio. Las escrituras de stock descritas corresponden a los flujos nativos.
El catálogo vigente y sus schemas determinan las consultas y herramientas
disponibles para NodiaAI.

## Filtros e informes

El filtro nativo usa un máximo inclusivo sobre el saldo actual.
El grano es producto y la unidad es la del catálogo. Un umbral vacío omite
el criterio. Un saldo cero con control activo significa agotado y su venta depende del
permiso configurado. Las
lecturas existentes de Productos e Historial admiten saldos decimales y
marca de control desde la revisión 4. El filtro de stock máximo pertenece
al listado nativo.

## Vista previa, confirmación y recuperación

La revisión OCR presenta destino, saldo leído, modo, cantidad y saldo
proyectado. La persona confirma el valor visible en el campo Stock.
Al revisar el mismo destino se conserva el ajuste editado. Al cambiar de
destino se toma su saldo y se restaura la propuesta basada en la factura,
cuando el control está activo. Los recibos nativos permiten recuperar
confirmaciones y evitan un segundo ajuste o descuento tras un reenvío.

## Multiplicador de cantidad para stock desde OCR — 2026-12-05

Para «la factura trae 4 kg y vendo en paquetes de 250 g», dirigir a la
revisión nativa de Facturas OCR y abrir **Ajustar precios y stock**.
En **Multiplicar cantidad por**, el valor **4** convierte las
cuatro cantidades de compra en **16** unidades para el stock. El divisor
de precios se configura por separado y los campos de la factura conservan
sus cantidades e importes de compra.

El catálogo recuerda el factor por producto. Facturas OCR lo recupera al
reconocer el producto autorizado o al confirmar un vínculo. El multiplicador
propuesto se puede editar para una sola factura o recordar al confirmar.
Conservar la opción de recordar al guardar **1** elimina la preferencia.
Desde **Configurar ajustes OCR** en Productos se puede cambiar el factor
para próximas facturas.

El cálculo se valida con la precisión y los límites del stock. El operador
revisa el saldo y la cantidad a sumar o reemplazar. Puede introducir una
cantidad explícita o dejarla vacía para omitir el movimiento. El factor puede
estar guardado en un producto con el control apagado. En el flujo nativo,
`ocr_stock_multiplier` omitido conserva la preferencia y `null` la retira.
La autorización, la versión del producto y el recibo de la confirmación
rigen la escritura en Negocios.

[Plan94 §56](../../../../mvp/94-business-point-of-sale-and-product-refactor.md#56-multiplicador-de-cantidad-para-stock-desde-ocr--2026-12-05) ·
[Caso NEG-26](../../../../QA/Negocios.md#casos).

## Inventario compartido en laboratorio

En [EC-F1-09](../../../../evidence/ecommerce-f1-09-shared-inventory-20261212.md), los productos inscritos
reservan unidades sin modificar el saldo. La confirmación de una venta
y los ajustes manuales o de OCR deben dejar saldo suficiente para las
reservas vigentes. Si se rechaza el cambio, revisar las cantidades y
volver a intentar cuando haya disponibilidad. Mantener la unidad y el
negocio de un producto inscrito. La baja sin reservas suspende su posición.
Anular una venta POS conserva la regla vigente de stock. Las ventas por
NodiaAI siguen limitadas a lectura. La compra pública sigue deshabilitada.

## Integración y evidencia

- [x] Plan, fuentes y estado documental enlazados.
- [x] Validar altas, ajustes, descuentos y filtro sobre los contratos nativos.
- [x] Verificar concurrencia, idempotencia y contratos de lectura en entorno aislado.
- [ ] Revisar contexto y bindings si se autoriza una futura publicación.

## Evolución y compatibilidad

| Revisión | Cambio | Compatibilidad |
|---|---|---|
| 1 | Diseño del control de stock opcional | Conservar el significado de historiales, recibos y propuestas previas. Los cambios de contratos requieren revisión coordinada. |
| 2 | Implementación local y lectura de cantidades exactas | Las capacidades de ventas siguen siendo de solo lectura. El retiro físico de `has_stock` queda en el corte. |
| 3 | Ajuste de presentación en Productos, OCR y búsqueda de POS | La alineación, el ancho del campo y el indicador de carga sólo afectan la interfaz. El contexto funcional conserva los mismos conceptos de cantidad, saldo y confirmación. |
| 4 | Propuesta de cantidad en el campo compacto de Stock de Facturas OCR | La factura conserva la cantidad extraída y el ajuste usa el valor del campo al confirmar. La regla se aplica en el borrador nativo. |
| 5 | Control activo en altas y permiso de venta con stock cero | Los productos existentes conservan su control y saldo. El nuevo permiso nace apagado. [Plan94 §51](../../../../mvp/94-business-point-of-sale-and-product-refactor.md#51-confirmación-ocr-ventas-con-stock-cero-y-reglas-de-precios--2026-11-29). |
| 7 | Multiplicador de cantidad de compra por producto | El catálogo histórico parte sin preferencia y la factura conserva su cantidad original. [Plan94 §56](../../../../mvp/94-business-point-of-sale-and-product-refactor.md#56-multiplicador-de-cantidad-para-stock-desde-ocr--2026-12-05). |
| 9 | Cantidad extraída como stock inicial de productos nuevos en OCR | La revisión editable conserva los valores manuales. Las confirmaciones pendientes conservan su comando original. [Plan94 §61](../../../../mvp/94-business-point-of-sale-and-product-refactor.md#61-stock-inicial-desde-la-factura-ocr--2026-12-07). |
| 10 | Protección de reservas en el piloto EC-F1-09 | Los productos fuera del piloto mantienen su contrato de stock opcional. |

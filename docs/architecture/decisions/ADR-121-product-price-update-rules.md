# ADR-121 — Reglas de actualización de precios entre productos

> Estado propuesto
> Fecha 2026-11-29

## Contexto

La compra de una caja y la venta de sus unidades corresponden a productos
distintos con códigos propios. Se necesita conservar una relación que
actualice precios seleccionados, con un divisor editable por factura.

## Opciones consideradas

### Calcular y enviar actualizaciones separadas desde Client

Facilita el editor, pero puede confirmar un producto y fallar el otro.
Requiere recuperación entre escrituras y duplica validación.

### Aplicar la regla en la transacción nativa de Productos y Facturas OCR

Comparte autoridad, validación, versiones, logs y recuperación existentes.
Exige incorporar los destinos al conjunto de locks y detectar colisiones.

## Decisión

Usar la segunda opción. Guardar la relación por identidad de producto y
negocio y mantener un divisor persistido independiente del destino.
La selección admite los campos de precio ya existentes en el catálogo.
Una clave compuesta de negocio y destino preserva la relación en base de datos.
Los cambios de relaciones se serializan por negocio antes de bloquear las
filas. Las actualizaciones nativas bloquean origen y destino en orden de ID.
Aplicar una sola propagación por operación y validar el destino revisado.
La configuración permanente se guarda separadamente de la ejecución del
cambio de precio. Las intenciones temporales de OCR forman parte del comando
confirmado y del hash de su recibo. Las propuestas de NodiaAI siguen su
contrato de confirmación de un producto. Si necesitan propagación, el
guardado requiere revisión desde el flujo nativo.

## Consecuencias

La compra y la unidad mantienen sus identidades. Un fallo del destino
revierte el conjunto. La consulta y el orden de locks deben cubrir los
productos implicados y sus versiones, así como movimientos entre negocios.
El fan-out queda acotado a un destino por origen. Los conflictos entre
destinos o filas requieren revisión explícita.

## Referencias

- [Plan94 §49](../../mvp/94-business-point-of-sale-and-product-refactor.md#49-confirmación-ocr-ventas-con-stock-cero-y-reglas-de-precios--2026-11-29).
- [ADR095](ADR-095-independent-product-prices-and-reviewed-invoice-binding.md).
- [ADR106](ADR-106-business-cash-invoice-expense-consistency.md).

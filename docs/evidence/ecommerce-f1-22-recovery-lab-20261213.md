# EC-F1-22 — Recuperación por tienda en laboratorio

13 de diciembre de 2026, hora de Santiago. Rama
`codex/nodia-ecommerce-f0-implementation`, base
`6efe978e1fb1d5e53ba74455485079ecfc639dc0`. La preactivación
de EC-F1-21 pasó y el usuario autorizó continuar con datos ficticios.
Las compras reales y el corte estable siguen en pausa.
[Plan de recuperación](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-22--operar-y-recuperar-por-tienda) ·
[Preactivación](ecommerce-f1-21-catalog-preflight-20261213.md) ·
[CI de la base](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49062638993).

## Qué se comprobó

La ronda usó Node 24.22.2, Server compilado y PostgreSQL 16 en
contenedores desechables de loopback. Las cuentas, pedidos y
respuestas de proveedores fueron sintéticos. Cada proceso dejó
sus registros en `.tmp`, fuera de Git.

| Caso | Resultado |
| --- | --- |
| Reembolso y stock | Se recuperó el reembolso parcial de CLP 1.290 con un solo efecto de proveedor y sin reintegro automático de stock. Un importe discrepante quedó en revisión y se comprobó con GET sobre la referencia existente. |
| Conciliación | El fallo de importación revirtió la operación. Dos consumidores recuperaron un único resultado. Un abono tardío conservó su historial y reabrió la comparación. En Bruma se conciliaron CLP 47.960 de captura, 14.990 de reembolso, 400 de comisión y 32.570 de neto. |
| Avisos y documentos | Un acuse perdido dejó el aviso en estado incierto. La observación firmada recuperó el estado sin reenviar. Los recibos fiscales se recuperaron sin repetir el cargo ni la entrega. |
| Solicitudes de privacidad | Se comprobó aislamiento, rol, verificación del solicitante, idempotencia y auditoría enmascarada. Una decisión aprobada conservó el historial y quedó pendiente de ejecución con `artifact: null`. |
| Reversión de esquema | Se restauró una copia del prefijo F1.1. Un fallo al confirmar revirtió las migraciones aditivas. El reintento llevó el esquema de 113 a 130 migraciones y la siguiente aplicación no encontró pendientes. Se conservaron la pausa, el borrador privado, el ámbito por tienda y el recibo de POS. La migración exitosa medida duró 902 ms en el ensayo. |

## Restauración de las dos tiendas

Se respaldó la base con un pago abierto en Naranjo y un reembolso
parcial pendiente en Bruma. Durante la caída simulada cambiaron
ambos resultados remotos. El destino conservó catálogo, inventario,
reserva y pedidos de ambas tiendas. Rechazó intentos nuevos y volvió
a entregar el acuse original para la misma intención.

Con cinco lecturas al simulador, el destino reconcilió una captura,
un débito de dos unidades y un aviso en Naranjo. En Bruma recuperó
un reembolso parcial, un asiento y un aviso. Se conservó el stock
de Bruma y el ámbito separado de las lecturas privadas y de Market.
La comprobación no abrió sesiones de compra ni reembolsos adicionales.

| Observación | Resultado del ensayo |
| --- | --- |
| Migraciones restauradas | 130 |
| Tamaño de la copia | 1.168.496 bytes |
| Duración de la copia | 550 ms |
| Inicio de la copia a origen apagado | 1.253 ms |
| Restauración PostgreSQL | 3.160 ms |
| Inicio del apagado a lecturas con pausa verificadas | 6.049 ms |
| Inicio del apagado a conciliación completa | 6.312 ms |

La ronda conservó el mismo punto local entre la copia y el apagado.
El intervalo medido describe la antigüedad de la copia en ese
ensayo. Los contenedores de la ronda fueron eliminados.

## Guía para repetir la recuperación

1. Confirmar la pausa en el destino de ensayo mediante el bootstrap
   de ambas tiendas. Conservar las referencias de los pedidos e
   intentos previos a la falla.
2. Crear la copia del entorno sintético y restaurarla en otro
   PostgreSQL descartable. Comparar catálogo, stock, pedidos y
   reembolsos por tienda antes de reconciliar estados inciertos.
3. Consultar en el simulador la referencia ya admitida. Si falta
   la respuesta, conservar el estado de revisión. Tras recuperar
   la lectura, comparar captura, inventario y avisos por separado.
4. Repetir la lectura para comprobar que el resultado es estable.
   Retirar los recursos temporales y mantener las compras pausadas.

Desde `nodia-server` con Server compilado, Docker y Node 24.22.2:

```sh
node test/business-ecommerce-recovery.integration.mjs
node test/business-ecommerce-aftercare.integration.mjs
node test/business-ecommerce-settlements.integration.mjs
node test/business-ecommerce-communications.integration.mjs
node test/business-ecommerce-privacy.integration.mjs
node test/business-ecommerce-release-migration.integration.mjs
```

## Alcance

La entrega y retirada de artefactos de privacidad, los umbrales de
alertas y responsables del comercio, y la operación con proveedores
reales conservan sus pasos en el plan. Los tiempos pertenecen a la
ronda sintética.

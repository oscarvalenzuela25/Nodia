# EC-F1-16 · Conciliación de liquidaciones y reportes

**2026-12-12 · Rama `codex/nodia-ecommerce-f0-implementation`.**

[Contrato](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-16--conciliación-de-liquidaciones-diferencias-y-reportes)
· [QA](../QA/nodiaEcommerce.md#ec-f1-16--conciliación-de-liquidaciones-y-reportes)
· [Prueba HTTP y PostgreSQL](../../nodia-server/test/business-ecommerce-settlements.integration.mjs)
· [Plan118](../mvp/118-nodia-ecommerce-research-plan.md).

Laboratorio local con Server compilado, PostgreSQL 16 temporal, dos tiendas
y transporte Fintoc simulado. Se usó un extracto de ensayo `lab-v1` y el
[control sintético de Bruma](../../ops/lab/ecommerce/profile.fixture.json).
El archivo y los escenarios de fecha son propios del laboratorio.
La calificación frente al formato, cuenta y calendario reales sigue pendiente.

## Control de caja

| Tienda | Cobros CLP | Reembolso CLP | Comisión CLP | Retención CLP | Abono CLP |
| --- | ---: | ---: | ---: | ---: | ---: |
| Naranjo, lote inicial | 5.860 + 4.280 | 0 | 100 | 0 | 10.040 |
| Bruma, operación entre períodos | 47.960 | 14.990 | 400 | 0 | 32.570 |

El saldo de Bruma coincidió con el simulador. Se compararon las fechas
de creación, pago y contabilización. La cohorte del pedido conservó la
devolución posterior. La ventana del cobro inicial y la del reembolso
mostraron sus propios movimientos. En Naranjo, otro archivo con ajuste
de −100 dejó 9.940 esperados frente a 10.040 observados. Se abrió la
diferencia, permaneció intacto el recibo inicial y se rechazó modificar
el importe del hecho.

## Verificación

- **ECO-SET-01.** Denegación sin sesión, por referencia ajena, por cuenta
  diferente en cuerpo y consulta y por permiso revocado. Dos solicitudes
  simultáneas compartieron un recibo. Una carga superior a 1 MiB se rechazó.
  La versión desconocida y la fuente cifrada vencida conservaron sus
  intentos fallidos. Con otra clave se pudo volver a procesar el archivo
  correcto. La clave original continuó devolviendo su recibo.
- **ECO-SET-02.** La interrupción forzada en la segunda inserción dejó
  cero asientos y filas visibles. Al vencer la exclusión, sólo uno de dos
  consumidores aplicó el lote. La repetición exacta reutilizó la importación.
  Con distinto orden de filas se detectaron tres duplicados sin sumar
  nuevamente el abono ni los cobros.
- **ECO-SET-03.** Los importes de la tabla se verificaron por HTTP.
  Antes de tener extracto, comisión y neto eran desconocidos. El cero
  explícito de retención se preservó. Una comisión ausente quedó nula.
  El resumen de abonos cuenta cada lote una vez.
- **ECO-SET-04.** Se probaron ID remoto de otra cuenta, montos y monedas
  diferentes, fila inválida, ausencia de contrapartida, paginación y filtros.
  Se rechazó forzar la coincidencia con una referencia sin respaldo.
  La resolución externa guardó versión, actor, motivo y evidencia sin cambiar
  la discrepancia original. Se comprobó la coincidencia de una fila local
  tras importar el extracto faltante y volver a observarla.
- **ECO-SET-05.** Se distinguieron los dos instantes de las 23:30 con
  offsets −03:00 y −04:00 en el escenario de cambio horario. La consulta
  agregó 5.001 ajustes y el CSV aceptó exactamente 5.000 filas más cabecera.
  Con 5.001 filas se obtuvo `422 FINANCIAL_EXPORT_LIMIT`. Se probaron
  límites de período, enteros superiores a la precisión de JavaScript,
  signos, fórmulas y celdas vacías. Sin datos de contacto en auditoría ni CSV.
- **ECO-SET-06.** El pago pendiente con un abono importado siguió pendiente.
  Una captura tardía en revisión tampoco se cerró por el mero hecho de
  coincidir en monto. Comparadas antes y después, la venta POS, los movimientos
  de stock, los pedidos, los intentos, las capturas
  y el libro de reembolsos conservaron sus resultados. Cero llamadas al
  proveedor durante la conciliación. Se purgaron las fuentes vencidas sin
  perder importaciones. La reversión quedó bloqueada con evidencia.

## Reproducción y límites

Ejecutar en `nodia-server` la orden
`npm run test:business-ecommerce-settlements:integration`. La suite se
incorporó a CI y prueba aplicar, revertir en vacío y reaplicar la migración
1794510000000. El ensayo cierra Server, simulador y PostgreSQL temporal.

Server pasó build, tipos estrictos del alcance, 265 pruebas de Ecommerce
y política HTTP y las integraciones de administración, pedidos, posventa
y aplicación de pagos Fintoc. Oxlint conservó dos advertencias previas en
pruebas de CV e IA. Client pasó TypeScript, lint acotado y 48 pruebas de
EcommerceTab. La edición de permisos se verificó por contrato automatizado.
La operación financiera se ejercitó por API. El panel de Market se
implementará en F1-18.

Siguen pendientes el extracto real, la confirmación del abono bancario,
la evidencia fiscal y la retención por comercio. La conexión externa se
configurará al final. El consumidor se ejecutó a demanda en el laboratorio.
Sin publicación, compras reales ni activación del corte estable.

Sigue [EC-F1-17](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-17--avisos-y-documentos-fiscales).

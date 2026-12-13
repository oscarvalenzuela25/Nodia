# EC-F1-15 · Devoluciones y reembolsos en laboratorio

**2026-12-12 · Rama `codex/nodia-ecommerce-f0-implementation`.**

[Contrato y alcance](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-15--devoluciones-reembolsos-y-reintegro-a-stock)
· [Suite](../QA/nodiaEcommerce.md#ec-f1-15--devoluciones-y-reembolsos)
· [Plan118](../mvp/118-nodia-ecommerce-research-plan.md).

Server compilado, PostgreSQL 16 descartable y transporte Fintoc local.
Dos tiendas con cuentas sintéticas, permisos por operador y titulares
de pedido invitados. Ninguna credencial externa ni petición al PSP real.
La tienda comercial conserva las compras deshabilitadas. Sin despliegue.

## Resultados de la API y el libro de reembolsos

| Pedido sintético | Evidencia en CLP | Efecto físico |
| --- | --- | --- |
| Naranjo, tres leches, tarjeta | 1.290 tras respuesta perdida, 2.580 por las dos unidades restantes y 1.990 por flete. Total 5.860. El neto, descuento e impuesto suman exactamente lo aceptado. | El primer reembolso ocurrió antes de la recepción. Llegaron tres lotes. Dos reintegros y una merma. Un SKU suspendido quedó en inspección hasta reactivarlo. |
| Bruma, dos cojines, transferencia | 36.970. La primera solicitud terminó rechazada. La segunda confirmó el total con otro ID. | Un reintegro de dos unidades antes del reembolso. La cancelación esperó el cierre físico explícito. |
| Bruma, bandeja, tarjeta | 27.980. Captura tardía después de solicitar cancelación. Un solo reembolso total verificado. | Reserva liberada. Cero débitos y cero reintegros. |
| Naranjo, pan, transferencia | 4.280 solicitados y 4.281 observados en una respuesta alterada. La discrepancia bloqueó nuevas cotizaciones. La lectura corregida confirmó 4.280. | El rechazo de una unidad comprometida en el reembolso vinculado se revirtió. Sin reposición. |

- **ECO-RET-01 y 02.** Dos operadores compitieron por la misma versión.
  Se abrió un caso y la segunda solicitud quedó en conflicto. Se denegaron
  unidades excesivas o ajenas y la repetición tras revocar reintegro.
  Repetir el recibo vigente no duplicó stock. La recepción mantuvo el
  saldo financiero. La prueba unitaria distingue rechazo total sin
  recepción de una devolución efectivamente recibida.
- **ECO-RET-03.** Ninguna petición al simulador al cotizar o admitir.
  Se rechazaron importe enviado por el cliente, matriz anidada, cotización
  vencida, confirmación de otro actor y segunda confirmación de la última
  cuota con la revisión anterior. Pruebas unitarias de producto exento,
  reparto de restos, descuento y reutilización del índice original tras fallo.
- **ECO-RET-04 y 05.** Forzar un fallo al insertar el trabajo revirtió
  solicitud y evento. Ante pérdida de respuesta se mantuvo el saldo ocupado.
  Recuperación explícita con la misma referencia y una operación remota.
  Cancelaciones contrastadas con los movimientos y la reserva del pedido.
- **ECO-RET-06.** El simulador recibió sólo dos GET desde la discrepancia.
  El segundo acreditó el monto correcto. Un fallo de la cola fiscal después
  de guardar la respuesta dejó el pago como pagado, sin asiento ni aviso.
  Vencida la exclusión del consumidor, se completó desde la respuesta
  persistida. Se verificó un asiento, un aviso y un ajuste pendiente por
  reembolso confirmado. Cero tareas financieras activas al terminar.
- **ECO-RET-07.** Chromium, 375 × 812 y 1366 × 850. En otro pedido de
  4.490 CLP, se observó recepción con pago intacto y después reembolso
  parcial de 2.500, con la entrega y el total original intactos. El
  historial sobrevivió a la recarga en ambos perfiles. Sin desbordamiento
  horizontal. Sin motivos privados ni referencias remotas en la respuesta
  invitada. Acceso ajeno, vencido o reutilizado denegado.

## Controles y reproducción

1. En `nodia-server`, ejecutar `npm run test:business-ecommerce-aftercare:integration`.
   El guion de CI recrea y revierte las migraciones 1794490000000 y
   1794500000000 sobre tablas vacías, las reaplica y exige que el rollback
   rechace perder evidencia. También pasaron las integraciones de pedidos,
   administración, Fintoc, liquidación del pago, inventario e intentos.
   El ensayo histórico de F1-14 reconstruye pedidos en su versión y aplica
   las migraciones posteriores antes de leerlos con el código vigente.
2. Server pasó build, tipos estrictos del alcance y 251 pruebas de Ecommerce
   y política HTTP. Oxlint conserva dos advertencias preexistentes en
   pruebas de CV e IA. Client pasó tipos, lint de los archivos editados y
   48 pruebas de EcommerceTab. Se verificó el contrato de permisos por
   pruebas y las acciones por HTTP. El editor de permisos no se recorrió
   manualmente. La vitrina pasó tipos, lint, build, 59 pruebas y 24 del build.
3. Con Server y vitrina compilados, iniciar en Server
   `node test/business-ecommerce-storefront-purchase.lab.mjs` y ejecutar
   en la raíz `node ops/lab/ecommerce/purchase.browser.mjs`. Capturas
   fuera de Git en `output/playwright/ec-f1-13/aftercare.png` y
   `output/playwright/ec-f1-13/mobile-aftercare.png`. El laboratorio
   cierra Chromium, listeners, simulador y PostgreSQL temporal.

## Límites

La política sintética permite reembolsar tras la entrega o por cancelación
con cobro acreditado. La cotización de cinco minutos es una decisión de
laboratorio. Las condiciones reales, credenciales y modalidades requieren
calificación por comercio al final. Webpay, Mercado Pago, reversas externas
y pruebas de dinero real quedan fuera de esta evidencia. El consumidor
se invoca explícitamente en el ensayo. No se envían correos ni se emiten
documentos fiscales. Esos efectos corresponden a F1-17 y el panel de
operaciones a F1-18.

Sigue [EC-F1-16](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-16--conciliación-de-liquidaciones-diferencias-y-reportes).
El corte estable sigue en pausa.

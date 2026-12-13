# ADR-134 — Primer carril de pago y recuperación de Ecommerce

> Estado propuesto.
> Fecha 2026-12-12.

## Revisión de prioridad del 2026-12-12

El usuario priorizó Fintoc en EC-F1-12A y dejó la configuración para el
final. El [ensayo local](../../evidence/ecommerce-f1-12a-fintoc-local-20261212.md) usa el adaptador v2 de
sesiones con un transporte simulado. La propuesta Webpay de EC-F0-05
se conserva como antecedente. Su `commit` y su formulario no se aplican
a Fintoc. Se mantienen el aislamiento por comercio, el recibo de intento,
la separación de tiempos y la recuperación ante incertidumbre.
La calificación externa de Fintoc y la adopción productiva están pendientes.

## Contexto

El comprador invitado deja el dominio de la tienda para pagar. El
resultado del transporte puede perderse después de que el proveedor
aplique un efecto. El cierre de la reserva local y la confirmación de
un pago remoto siguen relojes distintos. La adopción debe preservar
la última unidad compartida con POS y la identidad de cada cobro.
[Reserva candidata](ADR-128-ecommerce-store-scope-and-inventory.md#resultado-de-ec-f0-04--2026-12-12) ·
[Ensayo EC-F0-05](../../evidence/ecommerce-f0-05-payment-qualification-20261212.md).

## Opciones consideradas

| Carril | Resultado de esta calificación |
| --- | --- |
| Webpay Plus estándar, Chile, CLP, REST v1.2 | El sandbox público permitió abrir el checkout alojado, confirmar y consultar aprobación y rechazo, recuperar el intento conocido y probar devolución total y parcial. Dos altas iguales obtuvieron tokens distintos. |
| Mercado Pago Checkout Pro Preferencias | Referencia externa, página alojada y consulta autoritativa por pago. La creación carece de idempotencia documentada. Sigue pendiente una aplicación de pruebas y evidencia por modalidad. |
| Mercado Pago Checkout Pro Orders | Recurso de orden, clave de idempotencia y consulta por ID o referencia documentadas. El sandbox y las diferencias entre guías quedan pendientes de calificar por cuenta. |

[Comparación de contratos](../../features/nodia-ecommerce/integrations-and-chile.md#calificación-ec-f0-05).

## Decisión propuesta

Elegir **Webpay Plus estándar, Chile, CLP y REST v1.2** como carril
inicial para EC-F1-12. El adaptador ejecuta operaciones de integración
durante la calificación. Cada comercio requiere validación antes de
usar su conexión productiva.

1. Crear pedido, intento, reserva y efecto de salida en la misma
   transacción. Persistir identidad, huella, orden de compra, ID de
   sesión, importe y generación de credencial antes del transporte.
   Registrar el despacho de `create` antes de la red. Un envío
   incierto conserva el intento sin reejecutar `POST`. Si se obtuvo
   la respuesta, cifrar y asociar el token y el destino antes de
   entregar el formulario.
2. Para el [traspaso comercial EC-F0-07](../../features/nodia-ecommerce/implementation/f0-commerce-handoff.md)
   proponer una única apertura voluntaria. Un GET especulativo podría
   consumir la primera entrega. Usar POST al origen de la tienda con
   sesión original, Origin y CSRF. Serializar por carrito y revalidar
   el intento y las guardas de pago antes de admitir la transición.
   Registrar `launchIssuedAt` antes de exponer el lanzamiento. Ante una
   repetición o pérdida de respuesta, volver a observar ese intento.
   Usar el formulario `POST` de Transbank con `token_ws` hacia
   el destino de la integración exacta. Entregar el formulario sin
   caché y sin referencias externas. Mantener una sola posibilidad de
   pago por carrito mientras la anterior pueda cobrar. Soporte
   puede recuperar el mismo intento por evidencias de la conexión.
3. Correlacionar GET y POST de retorno con la conexión, el intento y
   el token persistidos. Un retorno normal con sólo `token_ws`
   habilita el paso `commit`. Retorno sin token, abandono y mezcla
   ambigua de campos habilitan observación si hay una identidad local
   comprobable. El destino de seguimiento sale de la tienda
   persistida. Si se pierde la respuesta a `commit`, consultar el
   token original antes de considerar otro envío.
4. Exigir `AUTHORIZED`, `response_code=0` y código de autorización
   coherente para acreditar el cobro estándar. Cotejar token, orden,
   sesión e importe exacto con la credencial y el ambiente originales.
   La moneda se vincula a la conexión CLP calificada. `INITIALIZED`
   conserva la observación. `FAILED` sólo cierra como rechazo si
   sus campos y código coinciden con la semántica verificada.
5. Al vencer el hold, liberar la unidad y mantener la observación
   del mismo intento mientras siga incierto. Con un cobro tardío
   verificado, reservar y convertir de nuevo bajo el lock de Product.
   Si la unidad ya se vendió, registrar cobro e incidencia
   `PAID_WITHOUT_STOCK` con despacho bloqueado. Si dos resultados
   autoritativos se contradicen, conservar evidencia financiera y
   abrir revisión sin admitir una nueva entrega de pago.
6. En devolución, observar la operación original. `REVERSED` puede
   llegar sin importes y se verifica por estado del token original.
   `NULLIFIED` se valida con código, importe de la anulación y saldo.
   Una consulta que sólo acredita una anulación parcial deja por
   identificar el efecto propio cuando falta su recibo. Bloquear otro
   reembolso del mismo token hasta identificarlo sin ambigüedad. Registrar
   devolución monetaria y restitución física como decisiones distintas.
7. El ensayo integrado siguiente usa una reserva inicial de 12 min
   desde su alta y admite la primera apertura durante los primeros 30 s,
   con al menos 11 min 30 s restantes del hold. Son parámetros locales
   candidatos para el siguiente sandbox. El reloj de integración
   documentado habla de 10 min y el estado probado seguía
   `INITIALIZED` a los 680 s. El plazo del hold carece de autoridad
   para cerrar el cobro o abrir otro enlace. La observación automática
   tiene un presupuesto y una ventana finitos por cuenta. La referencia
   de Transbank documenta consultas hasta siete días desde el alta.
   Si se agota la observación sin resolver, abrir revisión del mismo
   intento. Calificar plazos, condiciones de `commit` y reembolso
   antes de adoptar valores para un comercio.

[Formulario alojado](https://proyecto-ejemplo-node.transbankdevelopers.cl/webpay-plus) ·
[Operaciones y consulta de Transbank](https://proyecto-ejemplo-node.transbankdevelopers.cl/api-reference/webpay-plus) ·
[Timeout de integración](https://proyecto-ejemplo-net.transbankdevelopers.cl/webpay-plus/commit).

## Consecuencias

- Un resultado incierto puede exigir intervención. El recibo local,
  la referencia original, el intento y el próximo paso de
  observación permanecen disponibles.
- F1-09 integra la reserva con POS, Productos y OCR. F1-12 integra
  el transporte y su observación durable. El primer ensayo comercial
  requiere además afiliación, homologación, TLS y credenciales del
  comercio, condiciones de reembolso y evidencia de abonos,
  comisiones y contracargos de la cuenta.
- Las compras siguen deshabilitadas y el corte estable queda en pausa.
  La propuesta de ADR conserva revisión pendiente.

## Referencias

- [Calificación y resultados](../../evidence/ecommerce-f0-05-payment-qualification-20261212.md).
- [Contrato del adaptador EC-F1-12](../../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-12--psp-señales-y-conciliación-técnica).
- [EC-F0-06 · Operación del comercio](../../features/nodia-ecommerce/implementation/feasibility.md#ec-f0-06--preparar-perfil-y-operación-del-comercio).

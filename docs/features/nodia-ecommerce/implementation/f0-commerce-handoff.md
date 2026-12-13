# EC-F0-07 · Cierre técnico del carril comercial

**Continuidad del 2026-12-12.** [EC-F1-09](../../../evidence/ecommerce-f1-09-shared-inventory-20261212.md)
verificó en laboratorio la protección de las reservas con los escritores
nativos. [EC-F1-10](../../../evidence/ecommerce-f1-10-cart-quotes-20261212.md)
verificó sesiones de carrito, métodos de entrega y cotización en el mismo entorno.
[EC-F1-11](../../../evidence/ecommerce-f1-11-guest-attempts-20261212.md) vinculó el pedido invitado,
el intento sintético y la reserva. [EC-F1-12A](../../../evidence/ecommerce-f1-12a-fintoc-local-20261212.md)
probó el adaptador de Fintoc en local. La configuración queda para el final.
[EC-F1-12B](../../../evidence/ecommerce-f1-12b-fintoc-payments-local-20261212.md) verificó tarjeta y transferencia simuladas.
[EC-F1-12C](../../../evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md) verificó señales firmadas y recuperación local.
[EC-F1-12D y E](../../../evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md) verificaron reembolsos simulados,
aplicación del pago al pedido y conversión de reservas.
[EC-F1-13](../../../evidence/ecommerce-f1-13-storefront-purchase-local-20261212.md) verificó carrito, pago simulado y consulta privada.
[EC-F1-14](../../../evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md) verificó permisos, pedidos, entregas y cancelación.
[EC-F1-15](../../../evidence/ecommerce-f1-15-aftercare-local-20261212.md) verificó devoluciones, reintegros y reembolsos en laboratorio.
[EC-F1-16](../../../evidence/ecommerce-f1-16-settlements-local-20261212.md) verificó liquidaciones, diferencias y reportes con extractos sintéticos.
[EC-F1-17](../../../evidence/ecommerce-f1-17-communications-local-20261212.md) verificó la copia del contrato, los avisos y el registro fiscal con dos tiendas sintéticas.
[EC-F1-18](../../../evidence/ecommerce-f1-18-market-operations-local-20261212.md) incorporó el panel operativo de Market.
[EC-F1-19 comercial](../../../evidence/ecommerce-f1-19-commercial-candidate-local-20261212.md) verificó el candidato F1.2/F1.3 en laboratorio.
Sigue [EC-F1-20 comercial](verification-and-rollout.md#ec-f1-20--paquete-staging-y-migración).
Las condiciones y riesgos siguientes describen la entrada original desde F0.

**2026-12-12 · Candidato de laboratorio.** El cierre identificó como primera entrega
[EC-F1-09](platform-catalog-inventory.md#ec-f1-09--inventario-transaccional-compartido).
Integrar el inventario común con compras deshabilitadas. F0 demostró
que los escritores nativos esperan por Product y aún pueden consumir
unidades retenidas. La barrera nueva debe cubrirlos antes de abrir ventas.

Este cierre complementa el [traspaso de F1.1](f0-handoff.md).
Mantiene propuestos [ADR-128](../../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md)
y [ADR-134](../../../architecture/decisions/ADR-134-ecommerce-first-payment-lane.md).
El [Plan118](../../../mvp/118-nodia-ecommerce-research-plan.md#7-decisiones-pendientes-y-primer-paso)
mantiene pendiente la validación del comercio. El corte estable sigue en pausa.

## Matriz de decisiones

| Base y resultado observado | Decisión y alternativa descartada para este corte | Costo y responsable de integración |
| --- | --- | --- |
| [F0-02](../../../evidence/ecommerce-f0-02-scope-and-domains-20261208.md) separó dos tiendas con el mismo slug y código. El retiro prevaleció sobre caché caliente. [F0-08 y 09](f0-handoff.md#matriz-de-decisiones-y-evidencia) comprobaron carga por intención y recuperación de borrador. | Un Server y una plantilla. El dominio autorizado resuelve el ámbito público. El ID o slug enviado por el visitante es insuficiente. Mantener autorización privada de Market por acción. | F1-02, 09, 11 y 18 deben cubrir claves compuestas, revocación, sesión y pruebas A/B. El ensayo parcial de RLS no cubre workers ni migraciones. |
| [F0-03](../../../evidence/ecommerce-f0-03-render-and-vps-20261208.md) igualó 14 respuestas HTML. El prerender evitó 208 renders en frío. [Pages preview](../../../evidence/ecommerce-f1-21e-reference-pages-preview-20261212.md) calificó referencia y privada. | Mantener el catálogo público preparado y su retiro por revisión. La captura estática no puede confirmar saldo actual, carrito ni pago. | F1-05, 09, 13 y 20 separan disponibilidad dinámica, sesión y retornos sin caché compartida. Recalificar ingreso, cookies y recuperación por host de ensayo. |
| [F0-04](../../../evidence/ecommerce-f0-04-shared-inventory-20261212.md) obtuvo cero milésimas retenidas en la sentencia que esperó y 1000 en la siguiente. POS y reemplazo OCR dejaron saldo cero con 1000 retenidas en el ensayo nativo. | Conservar Product como único saldo. Releer compromisos después del último lock. Descartar la consulta única y el saldo espejo. Si un escritor resulta incompatible, revisar asignación exclusiva con transferencias antes de activar. | F1-09 añade ubicación, posiciones, diario, reservas, efectos y adaptación de escritores. Requiere migración, conciliación, pruebas de concurrencia, drenaje y rollback compatible. |
| [F0-05](../../../evidence/ecommerce-f0-05-payment-qualification-20261212.md) calificó Webpay Plus estándar REST v1.2 en integración. Dos altas iguales dieron tokens distintos. El estado seguía en `INITIALIZED` a los 680 s. | Primer adaptador de laboratorio para Chile y CLP, evidencia de aprobación con VN. Evitar repetir el alta o inferir rechazo por timeout. Mercado Pago Preferencias y Orders quedan pendientes de sandbox por modalidad. | F1-11, 12, 13 y 15 requieren identidad durable, credencial por generación, token protegido, observación acotada y soporte ante incertidumbre. Falta homologar cada cuenta. |
| [F0-06](../../../evidence/ecommerce-f0-06-commerce-profile-20261212.md) reprodujo dos comercios, tres resúmenes y una diferencia de $1 entre IVA por línea y global. Una opción renombrada sin ID cambió su clave. | Usar el [perfil sintético](commerce-pilot-profile.md). Conservar el reparto aceptado para devoluciones. Descartar un redondeo universal y el enlace automático de opciones ambiguas. | F1-06, 10 y 14 a 18 requieren confirmar fuente, stock, cobertura, contrato, emisor y liquidaciones. F1-22 incluye privacidad y recuperación. |

## Contratos de entrada

- **Ámbito y exposición.** Negocio y tienda UUID. Product y revisiones
  en texto decimal. SKU, variante, pedido, efecto, medio, caché y trabajos
  conservan su ámbito. Dominio vigente en ingreso confiable, administración
  bajo `/business` y sesión de invitado propia del host. El retorno usa
  la conexión e intento persistidos. Autorización de consulta independiente
  del retorno. [Convenciones de plataforma](platform-catalog-inventory.md#convenciones-compartidas).
- **Inventario.** Una ubicación operativa por negocio en F1. Sumar todos
  los compromisos vigentes de la posición. Bloquear Product por ID numérico
  ascendente en el manager nativo y releer con sentencia posterior en
  `READ COMMITTED` y una muestra de `clock_timestamp()`. Usar milésimas
  exactas. Reservar 1000 por unidad, convertir una sola vez y reponer
  por decisión física. [Invariantes y puertos](platform-catalog-inventory.md#modelo-e-invariantes).
- **Relojes e importes.** Instantes UTC y promesas civiles en la zona
  del comercio. Resumen A de prueba con despacho $8150 y retiro $6160.
  B con despacho $47960. El perfil ensaya cotización de cinco minutos.
  Para Webpay ensayar reserva de doce minutos y primera apertura en
  los primeros treinta segundos con al menos once minutos y medio
  restantes. Son parámetros de laboratorio. La expiración remota sigue
  sin comprobar. Calificar vigencias de acceso y observación por ambiente.
  [Condiciones del ensayo](../../../architecture/decisions/ADR-134-ecommerce-first-payment-lane.md#decisión-propuesta).
- **Intención y efectos.** Al aceptar la cotización, serializar carrito,
  pedido, intento y después inventario. Crear pedido pendiente, intento,
  reserva inicial, recibo y trabajo de salida en un commit. Una clave
  repetida bajo la misma autoridad recupera la intención. No mantener
  locks durante red. La referencia de un efecto desconocido sobrevive
  a reinicio, pausa y rotación. [Contratos de compra](purchase-payments-fulfillment.md#contratos-comunes) ·
  [Trabajos y recuperación](shared-runtime.md#persistencia-y-ejecución-de-trabajos-de-f1-01-y-f1-02).

## Retorno y recuperación

Aplicar la [proyección de F1-11](purchase-payments-fulfillment.md#ec-f1-11--confirmación-invitada-pedido-y-reserva)
y el [verificador de F1-12](purchase-payments-fulfillment.md#ec-f1-12--psp-señales-y-conciliación-técnica).
Las señales del navegador no conceden autoridad sobre pedidos.

| Observación | Proyección y efecto permitido |
| --- | --- |
| Creación admitida, después sesión verificada | `preparing_payment` y luego `payment_ready`. Una acción voluntaria POST al mismo origen admite la entrega. Registrar antes de entregar el formulario Webpay. Una repetición vuelve al estado del intento. |
| Alta incierta, abandono o `INITIALIZED` | `verifying_payment` si hay una vía automática comprobable. Sin referencia recuperable o agotado el presupuesto, `attention_required`. El vencimiento libera unidades, sin habilitar otro enlace si aún puede haber cobro. |
| Retorno normal correlacionado, sólo `token_ws` | Admitir confirmación de Server. Si se pierde su respuesta, consultar el token original. Si falta el retorno, la prueba con aprobación presenciada no justifica confirmar automáticamente un intento inicializado. |
| Resultado autenticado y coincidente | Exigir estado, código, autorización y correlación completa de ADR-134. Sólo con asignación confirmada, `confirmed`. Si expiró, intentar reserva `late_payment` sobre el pedido congelado y convertir en la misma transacción. |
| Cobro sin unidades o evidencia contradictoria | `attention_required`. Conservar cobro y evidencia, detener preparación y bloquear apertura sustituta. Ante falta de stock, registrar `PAID_WITHOUT_STOCK`. |
| Rechazo o cancelación comprobados, o vencimiento probado | `payment_failed` o `expired` según causa. Liberar una vez. Nueva cotización e intención explícita sólo al descartar posibilidad de cobro previo. |
| Devolución o liquidación | Separar reembolso, recepción, reintegro y documento. Un parcial incierto bloquea otra devolución del mismo token. El abono se concilia por su identidad y fuente. [F1-15](purchase-payments-fulfillment.md#ec-f1-15--devoluciones-reembolsos-y-reintegro-a-stock). |

## Orden de integración y límites

1. **F1-09 en laboratorio.** Partir de las migraciones vigentes, dos
   negocios y variantes reales de prueba. Preparar posiciones en
   `shadow` bajo lock y una apertura idempotente. Comparar saldos
   y unidades. Usar sólo en el entorno aislado posiciones habilitadas
   y un consumidor interno de prueba con UUID sintéticos. Probar POS
   directo y borrador, Productos, ajustes masivos, propuestas autorizadas
   de Productos y OCR con Caja. Las ventas conversacionales permanecen
   de solo lectura. Verificar FK, triggers, outbox, permisos, expiración
   y reversión con el release real. El endpoint de compra queda cerrado.
2. **F1-10 a 13.** La cotización consume la lectura del inventario.
   F1-11 añade pedido e intento y enlaza la reserva al par. F1-12
   necesita F1-11 y cuenta de integración. F1-13 completa el recorrido
   visitante con lectura de pedido de F1-14. Para probarlo usar host y
   configuración de laboratorio independientes. Repetir integración
   por alcance en F1-19 y F1-20.
3. **F1-14 a 18 y 22.** Completar operación, enlace de aviso, control
   de devoluciones parciales, conciliación, emisión y derechos. Verificar
   restauración y observar pendientes antes de reanudar efectos remotos.
4. **F1-21 pendiente.** Acreditar [fuentes y responsables del vendedor](commerce-pilot-profile.md#valores-y-responsables),
   censo de escritores desplegados y drenaje de versiones incompatibles.
   La [calificación comercial](verification-and-rollout.md#ec-f1-21--habilitar-las-tiendas-del-piloto)
   requiere autorización del cobro concreto y posterior decisión de
   apertura. Mantener `acceptsNewOrders=false` en el dominio estable,
   demo y prueba privada. No cambiar DNS, publicación estable ni cuentas.

[Recibo de repetición y limpieza](../../../evidence/ecommerce-f0-07-commerce-handoff-20261212.md).

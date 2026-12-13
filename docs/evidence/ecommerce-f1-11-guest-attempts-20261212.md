# EC-F1-11 · Confirmación invitada, pedido y reserva

**2026-12-12.** Rama `codex/nodia-ecommerce-f0-implementation`, base
`4b7c4d7ca` y cambios locales. Laboratorio de Server en loopback con Nest,
Node 24, PostgreSQL 16 descartable y dos comercios sintéticos.
[Contrato](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-11--confirmación-invitada-pedido-y-reserva)
· [Decisión propuesta](../architecture/decisions/ADR-136-ecommerce-guest-order-and-payment-outbox.md)
· [Suite](../QA/nodiaEcommerce.md#pedido-e-intento-de-invitado--ec-f1-11).

## Condiciones

La prueba [HTTP y SQL](../../nodia-server/test/business-ecommerce-attempts.integration.mjs)
sustituye los proveedores de carrito y conexión en el módulo aislado. Usa el
calendario y los perfiles de [F0-06](../features/nodia-ecommerce/implementation/commerce-pilot-profile.md).
El destino de formulario es sintético. No hubo llamada a Webpay, cobro,
correo, despliegue ni cambio de DNS. El bootstrap de las dos tiendas sigue
con `acceptsNewOrders=false`. La navegación pública y los retornos PSP
quedan fuera del ensayo.

## Resultados por caso

| Caso | Resultado observado |
| --- | --- |
| ECO-ATT-01 | El cambio de oferta concurrente obligó a aceptar otro resumen. Se verificó por SQL que el reemplazo del 409 quedó abierto. Una cotización vencida, de otra sesión o de otro comercio no produjo pedido. |
| ECO-ATT-02 | Con la misma clave en tres sesiones se contaron tres pedidos, tres intentos, tres reservas, tres recibos y tres tareas. La entrega duplicada y el descarte del cuerpo de la respuesta tras commit devolvieron las mismas referencias. Cambiar el contacto con la clave anterior produjo conflicto. Los fallos antes de reservar y al confirmar la transacción revirtieron los efectos. |
| ECO-ATT-03 | Se conservaron los totales de Naranjo con despacho y retiro (8150 y 6160 CLP) y Bruma con despacho (47960 CLP). Se comprobó el detalle por SKU, vigencia de 720 s y ventana inicial de 30 s. El contacto y la dirección se recuperaron sólo desde el sobre del pedido. |
| ECO-ATT-04 | El formulario se entregó una sola vez. Repetir el POST redirigió a observar. Pausa, destino incorrecto, origen ajeno y sesión sin permiso impidieron la entrega. El enlace se canjeó una vez y sólo permitió consultar ese pedido. La rotación revocó el secreto anterior. |
| ECO-ATT-05 | Dos compradores y los dos órdenes de competencia entre web y POS por la última unidad de bandeja respetaron las 1000 milésimas disponibles. Cuando ganó POS hubo una sola venta y el saldo quedó en cero. |
| ECO-ATT-06 | La conversión sintética de cojín arena consumió 3000 milésimas y dejó saldo cero. Con la reserva vencida, la conversión se rechazó y dos workers produjeron una sola liberación. Sin envío se reabrió el carrito. Tras apertura se mantuvo bloqueado, primero en verificación y luego en revisión. Un envío sin respuesta quedó incierto y sin segundo envío. |

Dos escrituras SQL directas con referencias de otra tienda fallaron por
`ecommerce_cart_last_attempt` y `ecommerce_hold_attempt`. La cotización
aceptada conservó la huella y retiró su domicilio cifrado temporal. La
base rechazó alterar el total del pedido y la instantánea de una línea.
Con evidencia en conflicto, el intento requirió atención sin abrir el formulario.

El escenario de conversión usa el puerto de inventario y una transición
controlada bajo bloqueo. La prueba acredita la serialización local. Hace
falta una señal financiera verificada para confirmar una compra real.

El lease de una tarea sin envío venció mientras el primer proceso esperaba
el carrito. El segundo tomó la generación 2. El historial registró
`lease_expired` y `completed` en ese orden. Al simular un envío previo,
la única generación terminó en `uncertain`. El consumidor busca candidatos
por separado en los índices de ventana, reserva, observación y lease.

## Repetición y límites

Ejecutar `npm run test:business-ecommerce-attempts:integration` en Server.
La [migración](../../nodia-server/src/migrations/1794440000000-CreateEcommerceOrders.ts)
se prueba en la cadena completa y bloquea la reversión tras recibir pedidos.
Los ensayos históricos de inventario y carrito se detienen en sus respectivas
migraciones porque crean referencias ficticias anteriores a las claves
foráneas de esta entrega. El escenario actual usa el mismo build y crea
los registros relacionados completos.

Los tiempos de invitado y observación, el destino, las claves y el presupuesto
son de laboratorio. Quedan para EC-F1-12 la integración PSP, la recepción de
señales y la conciliación. La interfaz corresponde a EC-F1-13 y los avisos
a EC-F1-17. Compras deshabilitadas y corte estable en pausa.

## Controles complementarios

- Build de Server, TypeScript estricto acotado a Ecommerce, sus migraciones
  y la política HTTP. Oxlint sin errores. Persisten dos avisos anteriores
  en fixtures de IA y CV sobre `finally` y un cuerpo en GET.
- Suite completa de Server con 7177 pruebas correctas y una omitida.
  El pase focal de Ecommerce comprobó 170 pruebas en 24 archivos.
  Tras los ajustes de migración y de consulta de vencimientos se repitió
  la integración completa de intentos.
- Inventario y carrito pasaron con PostgreSQL descartable. Pasaron
  25 pruebas de perfiles, renderer y Pages con la compra bloqueada.
- Las 58 pruebas de conocimiento y 2589 enlaces pasaron sin publicar
  las fichas de Ecommerce. No se registraron herramientas de NodiaAI.
- Se cerraron los servidores HTTP y los contenedores PostgreSQL descartables.

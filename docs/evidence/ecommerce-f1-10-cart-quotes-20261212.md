# EC-F1-10 · Carrito y cotización · 2026-12-12

Candidato local de `codex/nodia-ecommerce-f0-implementation` sobre
`4b7c4d7ca` con los cambios previos del worktree. Compras deshabilitadas
y corte estable en pausa. Sin despliegue, pedidos, cuenta de cobro ni
llamadas externas. [Contrato y límites de ensayo](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-10--carrito-y-cotización-reproducible) ·
[QA](../QA/nodiaEcommerce.md#carrito-y-cotización--ec-f1-10).

## Entorno y reproducción

Desde `nodia-server`, ejecutar `npm run test:business-ecommerce-cart:integration`
con Docker disponible. El [arnés HTTP](../../nodia-server/test/business-ecommerce-cart.integration.mjs)
usa Server compilado, la cadena de migraciones y PostgreSQL 16 descartable.
Dos negocios, dos hosts canónicos, seis SKU inscritos y tres sesiones
invitadas. La administración usó usuarios sintéticos con autoridad de
Negocios. La prueba de carrito usó el contrato entre renderer y Server,
sin credenciales de usuario ni navegador. Las rutas públicas de compra
continúan cerradas en la vitrina.

[CartPilot](../../nodia-server/src/ecommerce/checkout/cart-pilot.ts) está
desactivado por defecto y carece de interruptor HTTP o de entorno.
Se sustituyó sólo en el módulo Nest de ensayo, con una referencia de
términos sintética y calendario de 2026-12-11 a las 11:00 de Santiago.
La expiración y los bloqueos usan el reloj real de PostgreSQL.
Se usaron [perfiles EC-F0-06](../../ops/lab/ecommerce/profile.fixture.json)
y [reglas de prueba](../features/nodia-ecommerce/implementation/commerce-pilot-profile.md).
Los importes son datos de laboratorio. La configuración fiscal y comercial
real sigue pendiente de validación por comercio.

## ECO-CAR-03 · Importes reproducidos

| Tienda y método | Bruto base | Descuento | Entrega | Neto | IVA | Total CLP | Promesa local de diciembre |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Naranjo, despacho C1 | 6760 | 600 | 1990 | 6848 | 1302 | 8150 | 14 al 15 |
| Naranjo, retiro A-01 | 6760 | 600 | 0 | 5176 | 984 | 6160 | 14 |
| Bruma, despacho C1 | 44970 | 0 | 2990 | 40303 | 7657 | 47960 | 15 al 17 |

Naranjo cotizó un pan y tres leches de un litro. Bruma cotizó tres
cojines arena. El IVA incluido de ensayo se extrajo después del descuento,
por línea y flete separado. Se verificaron redondeo entero y distribución
del resto por unidad. Retiro gratuito, punto deshabilitado, restricción
de pan en C2 y destino sin cobertura dieron resultados distintos.

## Resultados por caso

- **ECO-CAR-01.** Guardado y publicación de borradores de entrega e impuestos con revisión y recibo. Se verificaron acceso, revocación, denegación entre negocios, ubicación ajena, solapamiento e inmutabilidad de la revisión publicada.
- **ECO-CAR-02.** En modo cerrado, lectura vacía sin cookie y alta rechazada. En ensayo, cookie host-only, origen, CSRF, separación de sesiones y rechazo de variante ajena. Dos altas con la misma intención dieron 201 y 200 para el mismo carrito. Dos ediciones concurrentes dieron un ganador y un 412. Faltó If-Match y se obtuvo 428. El carrito de reemplazo rechazó la última versión anterior. Se reprodujo 429 sin impedir la lectura de otra sesión y se recuperó en la siguiente ventana.
- **ECO-CAR-04.** Retirar la oferta cambió el total de despacho A a 8750. Publicar la tarifa de 2990 invalidó la opción y el total nuevo llegó a 9750. La tasa cero dejó neto igual a total. Reducir stock impidió cotizar. Ocultar la leche conservó la línea sin título, y permitió retirarla. Repetir la intención original devolvió el resumen original incluso después de la edición. Cambiar el domicilio con la misma clave produjo conflicto.
- **ECO-CAR-05.** Se verificó espera por SKU con `pg_blocking_pids`. Una reserva externa de inventario consumió la disponibilidad de Bruma. La cotización respondió 409 tras el commit. Liberar esa reserva permitió repetir la intención. Si el carrito venció durante la espera se obtuvo `CART_EXPIRED` sin recibo. Ninguna cotización realizó reservas, débitos ni ventas. El bootstrap mantuvo `acceptsNewOrders=false`.
- **ECO-CAR-06.** Se comprobó ausencia de calle en resumen y recibos. La dirección se guarda cifrada por sesión y vinculada a la huella. Se rechazó editar el resumen. Dos ejecuciones de limpieza retiraron la cotización abierta vencida y preservaron la aceptada sintética y el carrito bloqueado. La aceptación se preparó con SQL aislado para el ensayo de retención. La sesión vencida requirió otra cookie. Las dos migraciones pasaron reversión y reaplicación en vacío y rechazaron el rollback con datos.

## Regresiones, alcance y limpieza

- Pasó `npm run test:business-ecommerce-cart:integration`, incluido el build. Se añadió el arnés al flujo de CI. Los bancos de inventario compartido y catálogo público pasaron en el mismo dist. Los dos ensayos usan el [fixture común de comercios](../../nodia-server/test/fixtures/business-ecommerce-cart-store.fixture.mjs).
- Pasaron los 77 casos focales de reglas, sesión, DTOs, permisos y catálogo. Server completo pasó 7161 pruebas en 432 archivos, una omitida, con `npm run test -- --maxWorkers=7 --testTimeout=15000`. En la primera corrida bajo carga, la generación de herramientas de NodiaAI excedió 5 s. Sus 101 pruebas pasaron también aisladas con el tiempo por defecto. Sin cambios de configuración de Vitest.
- Pasaron los 25 casos de perfiles y render de referencia, los 58 de conocimiento y la comprobación de pins y 2585 enlaces del corpus. Las fichas de Ecommerce permanecen sin registro ni aprobación.
- TypeScript aislado pasó para todo `src/ecommerce`, las dos migraciones y la política HTTP con sus pruebas. Se precisó el tipo de la tupla del ensayo de cursor de colección para conservar su longitud. El chequeo adicional global `tsc --noEmit` de Server, que incluye pruebas fuera del build, sigue reportando 256 errores ajenos a estos archivos. Oxlint terminó sin errores y con dos avisos previos en las pruebas de versiones PDF de CV y de recuperación de resultados desconocidos de IA.
- Se eliminaron los contenedores PostgreSQL de prueba y la copia auxiliar de dist. Sin cambios en el dominio, Pages, PSP ni servicios operativos.

## Continuidad

[ADR-135 propuesto sobre sesión invitada y dirección](../architecture/decisions/ADR-135-ecommerce-guest-quote-custody.md).

El navegador público, pedido, intento, reserva vinculada y comprobación
del cobro pertenecen a entregas posteriores. El precio vigente de Product
usa el indicador de oferta, sin fecha de término persistida. El caso de
caducidad comercial se reprodujo desactivando la oferta. No se deduce una
vigencia futura. [Sigue EC-F1-11](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-11--confirmación-invitada-pedido-y-reserva).

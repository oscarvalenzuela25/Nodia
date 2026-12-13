# EC-F1-09 · Inventario compartido · 2026-12-12

Candidato local de `codex/nodia-ecommerce-f0-implementation` sobre
`4b7c4d7ca`, incluidos los cambios locales de F0, F1.1 y catálogo F2.
[Contrato](../features/nodia-ecommerce/implementation/platform-catalog-inventory.md#ec-f1-09--inventario-transaccional-compartido) ·
[Traspaso comercial](../features/nodia-ecommerce/implementation/f0-commerce-handoff.md) ·
[Casos de QA](../QA/nodiaEcommerce.md).
Compras deshabilitadas, sin publicación ni intervención del dominio estable.

## Qué se pudo comprobar

El [arnés principal](../../nodia-server/test/business-ecommerce-inventory.integration.mjs)
ejecuta Nest compilado y PostgreSQL 16 descartable con la cadena de migraciones,
dos negocios y tiendas, publicaciones vigentes y sesiones sintéticas. Se
ejecuta desde `nodia-server` con `npm run test:business-ecommerce-inventory:integration`.
Los identificadores de orden, intento y decisión son de ensayo.
El POST de checkout de vitrina devolvió 404. El almacenamiento de objetos,
la identidad de prueba y el archivo de factura son sintéticos. Sin PSP,
OCR remoto ni inferencia de IA.

| Caso | Observación |
| --- | --- |
| ECO-INV-01 | El escritor HTTP iniciado antes del commit de reserva esperó un bloqueo comprobado en `pg_blocking_pids`. Venta directa y confirmación de borrador rechazaron consumir la última unidad. Se conservó el borrador. Tras liberar se completó una vez. Un fallo diferido después del movimiento dejó intactos saldo e historial, sin venta ni recibo. El reintento y su repetición convergieron. |
| Productos | Ajuste, baja, ficha, cambio de unidad o elegibilidad y lote rechazados frente al compromiso. El segundo producto del lote conservó saldo y versión. El ajuste posterior registró el origen de historial. Permitir venta cero sin reservas suspendió la posición. |
| Propuesta de Producto | El adaptador real preparó una baja antes de reservar. Confirmar sin módulo falló. Con módulo y reserva devolvió `409 product:stock_reserved`. Tras liberar, la baja produjo una revisión y un log. El paso revisado y el actor son sintéticos. Sin flujo de chat completo. Las ventas de NodiaAI continúan en solo lectura. |
| Facturas y Caja | `replace` a cero no creó factura ni movimiento de Caja. `add` de 0,125 junto a una unidad comprometida dejó 1125 milésimas de saldo y 125 disponibles. Insuficiente para una unidad web. Repetir devolvió el recibo sin duplicar efectos. |
| ECO-INV-02 | Dos reservas de dos SKU en orden inverso compitieron por la última unidad. Un ganador, sin deadlock, duplicado estable y conflicto con payload distinto. Se rechazó otra tienda y la unidad inconsistente. El segundo negocio conservó su estado. La captura de dos SKU produjo un evento de catálogo en el outbox. Repetirla no añadió otro. Reservar, liberar o revertir tampoco generó invalidaciones. |
| ECO-INV-03 | La conversión concurrente debitó una vez. La captura iniciada antes de vencer y desbloqueada después detectó la expiración. Dos workers convergieron. La reserva tardía exigió el intento y las líneas originales. Falló con otra reserva vigente y convirtió al liberarla. Restitución repetida, decisión reutilizada y exceso acumulado protegidos. El par de SKU terminó con 2 aperturas, 3 débitos, 2 restituciones y 1000 milésimas netas. |
| ECO-INV-05 | Lectura privada con filtro, cursor y validación de ámbito. Sin acceso anónimo ni ajeno. `store:read` solo fue insuficiente. Alta y revocación de `inventory:read` efectivas. El renderer con credencial y host recibió sólo variante y clase junto al instante de consulta. Ambas rutas usan `private, no-store`. |
| ECO-INV-06 | Inscripción repetible en sombra, habilitación explícita y suspensión condicionada. Los fallos inducidos identificaron una reserva sin líneas, una conversión sin recibo y una apertura faltante. Se bloqueó habilitar con saldo incoherente. La reparación rechazó un delta inexplicable y repuso sólo la apertura comprobable, con actor, efecto y repetición sin cambios. |

[Carreras y conciliación](../../nodia-server/test/business-ecommerce-inventory-races.mjs).
La disponibilidad suma compromisos no vencidos por ubicación y SKU sin
filtrar por tienda. Los escritores usan el mismo manager y una lectura
posterior al último bloqueo de Producto en READ COMMITTED. La observación
del catálogo de F1.1 no garantiza stock para una compra.

## ECO-INV-04 · Coste de laboratorio

En la ejecución del script npm completo se midieron 30 reservas
secuenciales de una unidad del mismo SKU en loopback. Se bloquearon
ámbito y producto antes de llamar al puerto. Adquisición del lock de
Producto p50 0,47 ms y p95 0,50 ms. Desde obtenerlo hasta el commit de
reserva, incluida la reentrada del puerto y los viajes del driver, p50
8,53 ms y p95 9,02 ms. La liberación ocurre fuera de la medición.
Al repetir con las aserciones de outbox, el p95 fue de 0,55 ms y 9,70 ms respectivamente.
El plan real con `EXPLAIN ANALYZE` utilizó los índices de producto,
posición y ubicación por negocio, `ecommerce_inventory_lines_sku` y
`ecommerce_inventory_expiry`. La muestra mide un banco pequeño sin
contención durante el muestreo. La competencia se verificó por separado.
No define capacidad, SLO ni latencia de producción.

## Migración y recuperación

La [migración 1794410000000](../../nodia-server/src/migrations/1794410000000-CreateEcommerceInventory.ts)
crea seis tablas y amplía la restricción de grants. Se comprobó una base
vacía y una restauración sintética de 116 migraciones previas, con
PostgreSQL 16.15 aislado sin red, rol restringido y `pg_dump -Fc` seguido
de `pg_restore --single-transaction`. La segunda prueba usó la migración
transpilada en una copia privada de dist. Pasaron los cinco controles de
restauración, aplicación, repetición, reversión vacía y protección del historial.
Se verificaron 3 productos, 2 logs, 3 fotos por metadatos, 1 factura, 1 venta
con 1 ítem, 2 negocios y 1 tienda. Sin descarga de objetos externos.

- SHA-256 del respaldo sintético `05a21c48f34216d12dda608381995e4d1b19f6dee347bef1c38beb499d79e0bf`.
- SHA-256 del conjunto JSONB comparado `c0eb46ec5325c25cd77bed906f8aab8009e45a0075e8c1e20fad3f1b4ce35a12`.
- Con posición activa y asiento de apertura el down rechazó borrar datos con `ecommerce:inventory_rollback_would_lose_data`. El [ensayo PD-06](../../nodia-server/test/business-product-detail-cutover.integration.mjs) superó los seis controles históricos con otro respaldo y restauración reales.

## Market y regresiones

Client compilado en Playwright a 1366 × 900 y 390 × 844. Entrada por
Market, Ecommerce e Inventario, recarga directa, actualización, filtro y
enlace a la ficha editable de Producto. Siete SKU, cinco disponibles y dos
incidencias. Uno reservado con cero disponible y otro sin inscripción con
«Sin datos». Sin desborde móvil ni POST desde la consulta. Capturas locales
fuera de Git en `output/playwright/ec-f1-09/{desktop,mobile,product}.png`.
Nest y PostgreSQL reales para Ecommerce y Producto. Se simularon la sesión
de un único super_admin dueño y las API auxiliares. Login real y PWA
quedaron fuera. En la repetición se corrigió el MIME del service worker
en el servidor estático de ensayo. La consola terminó sin errores.

En escritorio la pestaña de inventario quedaba recortada al final de la
barra. Se situó junto a Organización y se repitió la entrada desde el
enlace directo a Categorías. La pestaña quedó entre x=794 y x=896 en
la franja visible de x=369 a x=1269. Se retuvo la respuesta de permisos.
Hubo cero consultas de saldo antes de obtenerla y una después. Se
repitieron el build de Client y las ocho pruebas focales de navegación.

- Client pasó build, lint focalizado, 46 pruebas del panel y 84 de POS.
- Server pasó 7141 pruebas en 428 archivos, una omitida. Un test de generación de herramientas agotó 5 s bajo carga concurrente en la primera corrida. La suite completa pasó con `npm run test -- --maxWorkers=5` sin modificar el timeout.
- Pasaron 49 controles de Ventas, 20 de Caja y Facturas y la integración de administración Ecommerce en PostgreSQL. Los bancos históricos de Negocios usan sus esquemas propios. La prueba de inventario ejecuta los mismos escritores con la migración vigente.
- Oxlint de Server terminó sin errores. Permanecen dos avisos ajenos al corte en las pruebas de versiones PDF de CV y de recuperación de resultados desconocidos de IA.
- Tras `npm run context:prepare`, pasaron las 58 pruebas de `npm run test:nodia-ai:knowledge`, la validación de los pins locales src y dist y 2580 enlaces del corpus. El build ordinario actualiza dist y el paso de preparación sincroniza src.
- También pasaron los bancos PostgreSQL de catálogo público, transferencia, tienda de referencia y preview privado. La prueba integrada de inventario quedó incluida en CI.
- Pasaron 25 pruebas de perfiles y render de referencia. Las fichas de conocimiento permanecen en borrador sin registro. Se actualizaron las huellas de implementación de ProductService y SaleService en el registro técnico, sin otorgar capacidades ni cambiar aprobaciones.

## Límites y continuidad

La prueba comprueba la frontera de inventario. El vínculo con el pedido
e intento persistentes queda para F1-11. F1-12 debe verificar el pago
real de integración y F1-15 debe ligar cada decisión física a su línea.
El worker se probó con dos instancias locales. Repetir la carga y las
carreras por despliegue antes de habilitar. Mantener expiración y conciliación
si se pausa un piloto con reservas abiertas. Los laboratorios descartables
se cerraron. El corte estable sigue en pausa.

Sigue [EC-F1-10, carrito, entrega y cotización](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-10--carrito-y-cotización-reproducible).

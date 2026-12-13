# EC-F1-19 · Candidato comercial F1.2/F1.3 en laboratorio

12 de diciembre de 2026, America/Santiago. Rama `codex/nodia-ecommerce-f0-implementation`.
[Contrato de integración](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-19--integración-y-qa-por-alcance) ·
[Suite de producto](../QA/nodiaEcommerce.md#ec-f1-19--candidato-comercial-f12f13).

Tres pedidos creados en dos vitrinas HTTPS llegaron a Market por el mismo
Server y PostgreSQL. La vitrina mostró los cambios de posventa registrados
en Market y cada tienda exportó sus propios efectos. El simulador aceptó
tres sesiones, una por pedido. Compras reales deshabilitadas y corte
estable en pausa.

## Candidato y entorno

Base Git `4b7c4d7cab915d16bb900e3a3f5164199554567a`, con los cambios
locales de la rama. Los tres paquetes se compilaron con Node 24.22.2,
la versión de CI. El arnés aprovisionó ambas tiendas y sus publicaciones
de ensayo mediante fixtures y las API de administración. Market cargó la ruta normal de Negocios con una cuenta
`super_admin` de ensayo. Los módulos compilados de autenticación y
Negocios respondieron en el Server del laboratorio. El arnés suministró
la sesión inicial y respondió las consultas auxiliares ajenas al
recorrido. Las pruebas de autorización usaron actores aislados.
Las vitrinas de Naranjo y Bruma usaron los hosts
`naranjo-inventory.example.test` y `bruma-inventory.example.test`,
certificado temporal y perfiles invitados separados.

Fintoc, extractos y avisos usaron transporte sintético. La compra se
habilitó en memoria para preparar los tres pedidos y volvió a cerrarse
antes de operar en Market. La consulta privada siguió disponible con
el carrito cerrado. Queda para el final la configuración y la comprobación
con cuentas de Fintoc autorizadas.

Chrome 158.0.8127.109, PostgreSQL 16.15 y última migración
`CreateEcommercePrivacyRequests1794540000000`. El recorrido confirmó que los hashes
seguían iguales al terminar. La pasada final tardó 2 min 10 s
desde el inicio de la medición hasta la verificación de posventa,
con la suite general de Market en la misma máquina.

| Componente o archivo de la compilación | SHA-256 |
| --- | --- |
| Server Ecommerce | `923378d181ee4dfd5496f30e10bba4fede62b374400f8f1d2885378d75c47da2` |
| Worker de intentos | `5b454c02abf9bbbbb31d58dec1aa1f43b271aca357cc3cf246856b166e0d26de` |
| Conciliador de capturas | `c54b24c0577f649cc918cbfc8b45e3925a48309db32d0a40b6cc709f88f782ed` |
| Worker de reembolsos | `2d613ef87041690ff0130556e5a46f07f6d9d21585ce22932b1a8dc205745b81` |
| Manifiesto de Market | `180e46052fe1f5e170b978a993cfde596cd24c4143540c96f8a0d64c33babd6d` |
| Entrada SSR de vitrina | `91fa4f29e3e87c9ce9c386917762778ef175b95fb2f12da4922a74a57e1eaf5d` |
| Assets de vitrina | `ea4ad0a2ad4405b92a3f71b5b3018c641f4923dfd1e8cc51975134be2ffbf600` |

La fila de assets representa el hash del listado ordenado de nombres y
sus hashes SHA-256.

## Matriz observada

| Caso | Resultado de laboratorio | Alcance pendiente |
| --- | --- | --- |
| EC-QA-09 · Carrito | Pasó. Alta, edición, retiro y revisión obsoleta en dos pestañas. Una sesión ajena careció de acceso. La reserva se creó tras la cotización admitida. | — |
| EC-QA-10 · Cotización | Pasó. Despacho, destino fuera de cobertura, retiro, cambios de importe y reaceptación. Los tres totales de vitrina coincidieron con el pedido leído por Server. | — |
| EC-QA-11 · Inventario | Pasó. Última unidad en web/web y web/POS en ambos órdenes. Edición nativa, ajuste OCR sintético y cantidades históricas con tres decimales. | El proveedor OCR queda fuera de esta prueba transaccional. |
| EC-QA-12 · Pago | Pasó con tarjeta y transferencia simuladas. Se vieron pago pendiente, falso retorno descartado, confirmación tras recargar, rechazo, expiración y revisión. | Calificación del checkout alojado y del API externo de Fintoc. |
| EC-QA-12a · Apertura | Pasó el flujo de lanzamiento sintético de EC-F1-13. Una navegación superior POST, sin repetición al volver ni recargar. HTTP comprobó CSRF, sesión, dos aperturas, pérdida de acuse y los relojes de reserva y proveedor. | Lanzamiento alojado por Fintoc queda para su configuración. |
| EC-QA-13 · Recuperación | Pasó. Pérdida del acuse HTTP en el comprador, errores de transporte y persistencia, duplicados y señales desordenadas en los workers. Un efecto durable por intento. | Entrega, latencia y límites del servicio externo. |
| EC-QA-14 · Captura tardía | Pasó. Una reasignación con stock. Sin stock quedó el incidente `paid_without_stock` y el bloqueo de despacho. | Ejecución contra el servicio externo. |
| EC-QA-15 · Sesión invitada | Pasó. Recarga, canje en otro perfil, rechazo desde host y sesión ajenos, vencimiento y rechazo al reutilizar. Cabeceras privadas y seguimiento disponible en pausa. | — |
| EC-QA-16 · Entrega | Pasó. Market preparó, registró guía, despachó y entregó el pedido de Naranjo. Otro pedido quedó retirado. La revisión obsoleta conservó el formulario y el acuse perdido se recuperó con la misma clave. Se verificó una sola transición durable. | Entrega externa del correo. |
| EC-QA-17 · Posventa | Pasó en el carril Fintoc simulado. Recepción, reintegro, devolución por lotes, reembolso parcial y cancelación con reembolso total. La cancelación cerró tras confirmar reembolso y disposición del inventario. Vitrina y Market coincidieron. | La fila de aceptación conserva la referencia histórica a Webpay. La calificación externa actual sigue el carril Fintoc. |
| EC-QA-18 · Finanzas | Pasó para CLP. Extracto, filas repetidas, diferencias, huella, cortes de fecha y CSV aislado. En la suite de liquidaciones, Bruma registró CLP 47.960 capturados, CLP 14.990 reembolsados, CLP 400 de comisión y CLP 32.570 de abono. | El contrato actual de laboratorio califica CLP. |
| EC-QA-19 · Aviso y fiscal | Pasó. Copia del contrato y canje de enlace del aviso observado. Market corrigió evidencia fiscal rechazada en el mismo diálogo. La suite comprobó reenvío, rebote, folio duplicado y dos modelos fiscales sintéticos. | Remitente, entrega y emisor reales por tienda. |
| EC-QA-20 · UI | Pasó el recorrido instrumentado. Navegación por teclado, condiciones descargables en escritorio y móvil, errores con reintento, tarjetas y tabla, ES/EN, inglés en oscuro. Market se ejercitó en 320, 390, 599, 600, 768 y 1.440 px. | Zoom manual, lector de pantalla y móvil físico para calificación previa al piloto. |
| EC-QA-21 · Rendimiento | Mediciones loopback y pruebas de caché del SSR compilado. Ver perfil y observaciones abajo. | Red y CDN del entorno objetivo. |
| EC-QA-22 · Recuperación de release | Pasó la restauración local con un intento abierto, una consulta interrumpida y dos consumidores. Arranque cerrado a nuevas compras. La misma clave recuperó el recibo original. La nueva clave quedó bloqueada. Se confirmaron cero sesiones nuevas, una captura, un débito y un aviso. | Compatibilidad de releases anterior/candidato y fallo del canal de despliegue en EC-F1-20. |
| EC-QA-23 · Privacidad | Pasó la recepción, verificación, decisión y auditoría de ensayo. Acceso separado por permiso y tienda. La decisión quedó pendiente de ejecución y sin artefacto. | Ejecución, custodia, revocación y retención en EC-F1-22. |
| EC-QA-24 · Operación A/B | Pasó con una misma compilación y DB. Naranjo creó despacho por CLP 5.860 y retiro por CLP 2.290, y reembolsó CLP 1.290. Bruma creó despacho y obtuvo reembolso total por CLP 17.980. Los dos CSV cotejaron número e importe propios, incluso con numeración coincidente entre tiendas. | Tiempos operativos y soporte en el entorno de piloto. |

## Mediciones y regresiones

48 navegaciones HTTPS con perfil móvil de 390 × 844 px, DPR 3 y CPU ×4.
Chromium configuró 150 ms de latencia y 1,6 Mb/s de bajada. Cada
ruta tiene tres pares frío/caliente por tienda. Se borró la caché
HTTP antes de la primera navegación de cada par. El LCP y CLS se
observaron hasta dos cuadros tras la carga y la resolución de fuentes.

| Ruta | TTFB mediana frío / caliente (ms) | LCP mediana y rango frío / caliente (ms) | JS transferido mediana frío / caliente (B) |
| --- | ---: | ---: | ---: |
| Inicio | 151 / 151 | 428 (280–576) / 250 (232–440) | 394.692 / 0 |
| Ficha | 151 / 151 | 438 (284–500) / 260 (248–448) | 405.265 / 0 |
| Carrito pausado | 151 / 151 | 270 (260–456) / 400 (388–408) | 431.988 / 0 |
| Checkout pausado | 151 / 151 | 274 (256–432) / 392 (236–408) | 431.988 / 0 |

El CLS llegó a 0,001 en la pasada final y a 0,024 en la anterior.
Las tres cotizaciones del recorrido funcional con red local
registraron 58–68 ms desde el clic hasta leer la respuesta.
Las dos pasadas reutilizaron el JavaScript con caché caliente.
Carrito y checkout pausados mantuvieron un LCP mediano mayor
con caché caliente en ambas pasadas. La ficha varió de una pasada
a otra. Quedan la comparación en el CDN de staging, CPU y carga
concurrente de publicación, y las métricas de campo.

El HTML de inicio y ficha conservó el host canónico y se sirvió sin
cookies de sesión. Carrito, checkout, API comercial y seguimiento
mantuvieron `private, no-store`. El seguimiento público llevó
`noindex`. Las pruebas del runtime verificaron vigencia e invalidación
por tienda, retirada de host, bloqueo cuando falla la lectura de
revisión y reutilización de documentos preparados.

PostgreSQL registró 30 muestras del inventario compartido. Candado de
Producto p50 0,66 ms y p95 0,95 ms. Reserva a commit p50 12,05 ms y
p95 15,23 ms. La primera página de pedidos consultó 25+1 registros sobre
5.000 pedidos sintéticos en 1,439 ms de ejecución SQL. Estas mediciones
son de loopback. La restauración comercial conservó 130 migraciones y
transmitió 1.165.336 bytes de `pg_dump` a un PostgreSQL vacío. PD-06
repitió respaldo y restauración de 96 migraciones previas, aplicó las
tres del corte, comprobó portada legada y galería, y rechazó la
reversión con efectos activos.

| Paquete | Resultado |
| --- | --- |
| Server | Compilación y lint sin errores, con dos avisos preexistentes ajenos al alcance. Pasaron 282 pruebas dirigidas en 44 archivos y 20 integraciones con PostgreSQL. La suite general reportó 7.257 pasadas, una omitida y una que agotó 5 s al comparar el artefacto de Finanzas. Esa prueba pasó con un límite de 30 s. El generador independiente confirmó los mismos bytes y hashes. |
| Market | Compilación con TypeScript y lint. Pasaron 71 pruebas del panel Ecommerce en 25 archivos. La suite general reportó 4.006 pasadas y una expectativa obsoleta sobre el ámbito de lectura de Ecommerce. La suite de BusinessDetail pasó sus 15 pruebas tras ajustar la expectativa a `canOpenProduct`. |
| Vitrina | Compilación, lint y TypeScript. Pasaron 63 pruebas en 10 archivos y 24 casos del runtime compilado. |
| Conocimiento NodiaAI | Pasaron 58 pruebas de validación y la comprobación de fuentes. El documento de producto conserva estado candidato. |
| CI | `actionlint` pasó. Pasaron 239 pruebas de los scripts de CI, con 12 omitidas por condiciones del host. Pasaron 16 pruebas del enrutamiento local, los perfiles y el simulador. El job `ecommerce-commercial` descarga las tres salidas de la misma ejecución y SHA. El gate exige el resultado cuando el cambio lo selecciona. La ejecución en GitHub queda pendiente. |

Las integraciones usaron `business-ecommerce-{inventory,cart,attempts,fintoc,fintoc-settlement,orders,aftercare,settlements,communications,privacy,recovery}.integration.mjs`,
`business-sales.integration.mjs`, `business-pricing-ocr.integration.mjs`
y `business-product-detail-cutover.integration.mjs`. La última usó
los ejecutables PostgreSQL del contenedor para respaldo y restauración.
También pasaron las seis regresiones de referencia, vitrina privada,
organización, descubrimiento, caché y contenido en el mismo entorno.

## Repetición y cierre

Compilar `nodia-server`, `nodia-client` y `nodia-ecommerce` con
`npm run build` en cada paquete. Con Docker y Node 24.22.2, ejecutar
desde la raíz.

```sh
npm ci --prefix ops/lab/ecommerce
npm exec --prefix ops/lab/ecommerce -- playwright install chromium
node ops/lab/ecommerce/commercial-candidate.browser.mjs
```

Usar `PW_CHANNEL=chromium` para fijar el canal de CI. En Windows el
arnés usa Chrome local por defecto. El runner ejecuta Nest, Market
preview, la vitrina SSR, Fintoc simulado y PostgreSQL desechable. El
recibo y las capturas quedan fuera de Git en `output/playwright/ec-f1-19/`.
Los logs de trabajo permanecen en `.tmp/ec-f1-19/`. Los laboratorios
cerraron los procesos y contenedores descartables de esta ronda.

Sigue [EC-F1-20 comercial](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-20--paquete-staging-y-migración)
para paquete, staging y migración. El corte estable continúa en pausa.

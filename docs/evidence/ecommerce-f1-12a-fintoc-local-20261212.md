# EC-F1-12A · Sesiones Fintoc en laboratorio local

**12 de diciembre de 2026.** Rama `codex/nodia-ecommerce-f0-implementation`,
base `4b7c4d7ca` y trabajo local. El usuario priorizó implementar Fintoc
después de un ensayo local y dejó la configuración del medio para el final.
[Contrato](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-12a--fintoc-en-laboratorio-local)
· [QA](../QA/nodiaEcommerce.md#sesiones-fintoc--ec-f1-12a).

## Qué se ejecutó

1. Se ejecutó el [simulador](../../ops/lab/ecommerce/fintoc.fixture.mjs) en
   `127.0.0.1` con puerto efímero y cuentas aleatorias en memoria. La
   [primera prueba](../../ops/lab/ecommerce/fintoc.test.mjs) usó 10 solicitudes
   HTTP locales. Se desconectó la primera tras registrar el efecto. Dos
   comercios reutilizaron la misma clave. Se crearon dos sesiones distintas,
   se recuperó la primera y se vencieron ambas. Un cuerpo cambiado con la
   misma clave produjo conflicto en el modelo.
2. Después se implementó el [adaptador de Server](../../nodia-server/src/ecommerce/checkout/fintoc/fintoc-sessions.ts)
   y la [validación de contrato](../../nodia-server/src/ecommerce/checkout/fintoc/session-contract.ts).
   El módulo de Ecommerce lo registra sin cuentas ni rutas públicas. Ningún
   consumidor automático lo invoca. El origen, versión y modo del protocolo
   están fijados. La única sustitución de transporte se hace en el ensayo.
3. El [arnés Nest y PostgreSQL](../../nodia-server/test/business-ecommerce-fintoc.integration.mjs)
   creó pedidos de prueba mediante las rutas de EC-F1-11. Leyó la intención
   confirmada en la base y ejecutó directamente el adaptador compilado con
   la conexión sintética de esa tienda. Se mantuvo intacto el trabajo de
   pago de EC-F1-11. El arnés no habilita el envío de tareas a Fintoc.

| Caso | Datos y resultado local |
| --- | --- |
| ECO-FIN-01 | Sin conexión, con clave de otro modo, comercio, tienda o generación distintos, el adaptador bloqueó la llamada antes del transporte. |
| ECO-FIN-02 | Naranjo, envío de 8150 CLP y retiro de 6160 CLP. Bruma, envío de 47960 CLP. Tres altas y tres expiraciones. La intención original conservó total, plazo y referencia. |
| ECO-FIN-03 | Tras perder la respuesta al primer POST se volvió a leer el intento desde PostgreSQL. El reenvío explícito con idéntica clave y parámetros recuperó la creación. Se impidió expirar una sesión de otro intento de la tienda y de otra cuenta. |
| ECO-FIN-04 | Al repetir las tres altas después de expirar, el simulador devolvió el recibo inicial. Las lecturas actuales evitaron volver a entregar un enlace. En total se reprodujeron cuatro recibos y se conservaron tres sesiones. |
| ECO-FIN-05 | Cuerpo malformado o excesivo, identidad, importe, moneda, plazo, destino o método incoherente, error de red y 429 se trataron sin emitir otro POST automático. Se preservó un `Retry-After` de cero. Una sesión finalizada con pago pendiente no acredita cobro. |
| ECO-FIN-06 | Los tres pedidos conservaron `pending_payment`, reserva vigente, tarea sin despachar e intento sin lanzamiento. Los dos bootstrap devolvieron `acceptsNewOrders=false`. |

## Alcance y repetición

Desde `nodia-server` ejecutar `npm run test:business-ecommerce-fintoc:integration`
con Node 24 y Docker. Se usó PostgreSQL 16 descartable. El transporte
local reconoce sólo claves inventadas en ese proceso. Nunca se abrió
la URL de checkout. Las respuestas y los registros de la pasarela
simulada se eliminan junto al proceso. No se guardan secretos ni
cuerpos HTTP de clientes en la evidencia.

Las referencias del contrato son la [autenticación y versión](https://docs.fintoc.com/api/fintoc-api/authentication),
la [idempotencia](https://docs.fintoc.com/api/fintoc-api/idempotent-requests),
el [alta](https://docs.fintoc.com/api/payments-api/checkout-sessions/checkout-sessions-create),
la [consulta](https://docs.fintoc.com/api/payments-api/checkout-sessions/checkout-sessions-get),
la [expiración](https://docs.fintoc.com/api/payments-api/checkout-sessions/checkout-sessions-expire)
y el [ciclo de pago](https://docs.fintoc.com/guides/payments/accept-a-payment).
La simulación sólo comprueba el comportamiento local frente a ese contrato.
No se usó ninguna cuenta ni se llamó a la API o al sandbox de Fintoc.
Quedan sin acreditar el comportamiento remoto, la forma exacta del enlace
por cuenta, los métodos habilitados, abonos, tarifas y reembolsos.

Sigue EC-F1-12B en local. La conexión por comercio, pruebas con el proveedor
y habilitación se reservan para el final. El dominio estable, Pages y DNS
quedaron intactos. No hubo cobro, devolución, publicación ni despliegue.

## Controles complementarios

- Compilación y tipado estricto acotado a Ecommerce. Oxlint sin errores.
  Permanecen dos avisos anteriores en pruebas de IA y CV.
- Suite completa de Server con 7183 pruebas aprobadas y una omitida.
  Tras reforzar la validación de identificadores y de recibos históricos
  se repitieron las 176 pruebas de Ecommerce y el arnés integrado de Fintoc.
- Regresión de EC-F1-11 en PostgreSQL, 25 pruebas de perfiles, renderer y
  Pages junto al nuevo ensayo HTTP. El comando de integración también
  ejecuta el ensayo local antes de compilar.
- Validación de conocimiento con 58 pruebas y 2593 enlaces. Las fichas
  permanecen en borrador sin registro de herramientas nuevas.
- Se cerraron los servidores HTTP y las bases descartables. No hubo
  modificaciones de la base persistente ni del despliegue estable.

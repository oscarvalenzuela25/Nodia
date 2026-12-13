# EC-F1-12C · Fintoc, webhooks y conciliación local

**2026-12-12 · Nodia Ecommerce · Rama `codex/nodia-ecommerce-f0-implementation`**

[Plan](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-12c--webhooks-y-conciliación-local) ·
[Casos de QA](../QA/nodiaEcommerce.md#webhooks-y-conciliación-local--ec-f1-12c) ·
[Lecturas de EC-F1-12B](ecommerce-f1-12b-fintoc-payments-local-20261212.md)

## Entorno

Nest compilado, Node 24 y PostgreSQL 16 descartable. Se repitieron los tres
pedidos de A y los diez de B en Naranjo y Bruma. El [arnés HTTP](../../nodia-server/test/fixtures/business-ecommerce-fintoc-signals.fixture.mjs)
montó exclusivamente en loopback el [controlador](../../nodia-server/src/ecommerce/checkout/fintoc/fintoc-webhook.controller.ts)
con JSON crudo de hasta 64 KiB y sin descompresión. El [simulador](../../ops/lab/ecommerce/fintoc.fixture.mjs)
generó un secreto efímero por endpoint. No se registraron rutas públicas
en la aplicación normal ni se activó un proceso automático de Fintoc.

La [migración 1794450000000](../../nodia-server/src/migrations/1794450000000-CreateEcommerceFintocSignals.ts)
se aplicó, revirtió vacía y volvió a aplicar. La reversión con historial
fue rechazada. La sesión se conserva cifrada y se localiza por huella.
El intento de pago se vincula a partir de la consulta de Server y queda
fijado a la misma conexión, generación, tienda y negocio de laboratorio.

## Verificaciones

| Caso | Resultado observado |
| --- | --- |
| ECO-FIN-12 | El [verificador](../../nodia-server/src/ecommerce/checkout/fintoc/webhook-contract.ts) rechazó bytes alterados, secreto ajeno, firma duplicada, entrega fuera de ±300 s y datos incompatibles. Un evento antiguo con firma reciente fue válido. |
| ECO-FIN-13 | Un bloqueo en la fila produjo 503 sin guardar señales. Tres entregas simultáneas válidas obtuvieron 204 y dejaron una sola fila. El contador de consultas al simulador se mantuvo intacto hasta iniciar el observador. |
| ECO-FIN-14 | El aviso de pago anterior a su vinculación recibió 503. La reentrega tras la lectura tuvo éxito. Dos conexiones admitieron el mismo ID. Reutilizarlo en la misma cuenta para otro recurso devolvió 409 y abrió revisión. |
| ECO-FIN-15 | Un aviso pendiente tardío conservó el éxito observado. Un aviso de fallo incompatible abrió revisión. Quedaron cuatro lecturas de éxito y la señal contradictoria. Una señal recibida durante un GET programó una segunda lectura. |
| ECO-FIN-16 | Un [hilo aislado](../../nodia-server/test/fixtures/business-ecommerce-fintoc-interruption.mjs) terminó con la tarea reclamada. Tras adelantar el vencimiento del bloqueo temporal, otro observador recuperó la lectura. En otra carrera, el resultado de la generación antigua se descartó. También se recuperó un intento sin señal. |
| ECO-FIN-17 | Un 429 con espera de 60 s impidió la lectura inmediata aun tras otro aviso. Se adelantó el reloj de la tarea y se observó rechazo. Sin plazo o presupuesto se abrió revisión sin consultas de red. |
| ECO-FIN-18 | Tras corregir la carrera de expiración, dos procesos de checkout, el vencimiento de inventario y una conversión tardía dejaron un solo efecto de cierre. Repetir la expiración mantuvo el resultado. |

La primera regresión de EC-F1-11 detectó dos recibos de cierre sobre
una misma reserva vencida. Checkout usaba `release` e Inventario usaba
`expire`. El estado de la reserva era `expired`. Se corrigió la
[decisión bajo bloqueo de SKU](../../nodia-server/src/ecommerce/inventory/inventory.ts)
para compartir operación, motivo y clave al expirar. La liberación
anticipada sigue disponible. Se reforzó la [prueba de carrera](../../nodia-server/test/business-ecommerce-attempts.integration.mjs)
y se repitieron las integraciones de pedidos, inventario y Fintoc.

## Límites y repetición

El [receptor](../../nodia-server/src/ecommerce/checkout/fintoc/fintoc-inbox.ts)
sólo confirma la persistencia de señales. El [observador](../../nodia-server/src/ecommerce/checkout/fintoc/fintoc-reconciliation.ts)
opera por invocación explícita. Usa los límites sintéticos de 12 observaciones
en 24 horas, una tarea por invocación, exclusión de 15 s y hasta 10 s
por lectura. Son parámetros locales. Se alteraron plazos en la base
descartable para ensayar la recuperación sin esperar el intervalo completo.
La prueba excluyó del historial cuerpos, firmas, secretos, URL de
lanzamiento, identificadores de sesión en claro y datos bancarios del pagador.

Se siguieron las guías de [firma](https://docs.fintoc.com/guides/resources/webhooks-walkthrough/webhooks-validating),
[eventos](https://docs.fintoc.com/api/main-resources/events-reference/types-of-events),
[recepción](https://docs.fintoc.com/guides/resources/webhooks-walkthrough/webhooks-creating-guide)
y [deduplicación](https://docs.fintoc.com/guides/resources/webhooks-walkthrough/webhooks-good-practices).
La entrega y el calendario reales quedan sin comprobar. No se contactó
la API ni el sandbox de Fintoc. Los pedidos conservaron las reservas y
el estado pendiente, el stock y los movimientos permanecieron intactos
y ambas vitrinas mantuvieron las compras cerradas.

Desde `nodia-server`, con Docker disponible, ejecutar
`npm run test:business-ecommerce-fintoc:integration` y después
`node test/business-ecommerce-attempts.integration.mjs` y
`node test/business-ecommerce-inventory.integration.mjs`.
Pasaron las tres integraciones y la compilación. La suite de Server
registró 7197 pruebas aprobadas y una omitida. Tras el ajuste de reservas
se repitieron las 190 pruebas de Ecommerce, el tipado estricto acotado,
la compilación y las tres integraciones. Pasaron 29 pruebas combinadas
de perfiles, laboratorio, renderizado y Pages. Oxlint sin errores, con
dos advertencias anteriores en las pruebas de CV e IA.
La verificación de conocimiento pasó 58 pruebas y revisó 2601 enlaces.
Las fichas permanecen en borrador. Una segunda ejecución de la
integración de intentos también pasó tras el ajuste de reservas.

Los servidores locales y las bases descartables quedaron cerrados.
Sin despliegues, configuración de cuentas ni cambios de DNS.
Sigue EC-F1-12D con reembolsos simulados. Los efectos comerciales y
el consumidor transaccional corresponden a E. La configuración de
Fintoc queda para el final y el corte estable sigue en pausa.

# EC-F1-17 · Avisos y documentos fiscales en laboratorio

12 de diciembre de 2026. Rama `codex/nodia-ecommerce-f0-implementation`,
cambios locales. [Contrato y límites](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-17--avisos-y-documentos-fiscales).
[Formulario de compra](../../nodia-ecommerce/src/commerce/checkout/CheckoutForm.tsx).
[Casos](../QA/nodiaEcommerce.md#ec-f1-17--avisos-y-documentos-fiscales).
[Perfil de ensayo](../features/nodia-ecommerce/implementation/commerce-pilot-profile.md).

## Alcance

Nest compilado, PostgreSQL 16 desechable, dos tiendas sintéticas y un
transporte en memoria. Fintoc simulado en el laboratorio local. Ninguna
clave de cliente, cuenta externa, compra, entrega, emisión fiscal ni
conexión con un servicio de correo real. El servidor ordinario no tiene
remitente ni fuente de documentos configurados y las compras siguen
deshabilitadas. Sin despliegue ni cambios del corte estable.

## Resultados por caso

| Caso | Resultado verificado |
| --- | --- |
| ECO-COM-01 | Chrome, 1366 × 850 y 375 × 812. Vendedor y soporte visibles. Se abrió el detalle con Enter, se descargó el texto y se cotejó con el original. Sin desbordamiento. Leer y descargar no marcó la aceptación. La nueva cotización por precio exigió volver a aceptar. En unidad, también cambiar el texto manteniendo el ID invalidó la aceptación. |
| ECO-COM-02 | Confirmación tras pago y asignación con contrato y total congelados. Despacho con seguimiento, listo para retirar, entrega y retiro, cancelación, reembolso parcial y pago en revisión. El navegador canjeó desde otro perfil el enlace extraído del correo de ensayo. Host ajeno, reuso y expiración rechazados. Caché privada y `noindex` verificados en pedido. |
| ECO-COM-03 | Dos consumidores, envío con respuesta perdida y caída de persistencia tras aceptación. La recuperación consultó la misma referencia. Una firma falsa mantuvo el estado incierto. Una observación firmada acreditó entrega. Dos altas simultáneas de reenvío con una clave coincidieron. Enlace y trabajo nuevos, mismo aviso lógico. |
| ECO-COM-04 | Identidad inválida sin envío, corrección, fallo del transporte, rebote y tres supresiones. Se verificaron enmascaramiento, versión, paginación vinculada al pedido, permisos revocados incluso al repetir una clave y aislamiento entre tiendas. Los trabajos registraron huellas y caducidad sin token ni dirección del destinatario en claro. |
| ECO-COM-05 | Naranjo registró boleta y nota de crédito. Bruma registró voucher y reversa. Cuatro constancias sintéticas con entrega verificada. Se rechazaron referencia ajena, importe o vínculo incompatible, emisión tardía y folio duplicado. Una respuesta perdida se recuperó con la misma clave aun sin la fuente disponible. Una captura tardía quedó en revisión. Sin segundo efecto en cobros, stock ni pedidos. |

La [integración](../../nodia-server/test/business-ecommerce-communications.integration.mjs)
verificó 13 avisos lógicos en siete categorías y 16 trabajos, incluidos
tres reenvíos. Al cerrar quedaron nueve avisos entregados, uno rebotado,
tres suprimidos y cero observaciones pendientes. El acuse de transporte
por sí solo nunca acreditó entrega. Los siete registros de auditoría de
reenvío y alta fiscal sólo incluyen identificadores en el resumen de cambios.
Las migraciones 1794520000000 y 1794530000000 pasaron aplicación,
reversión vacía y reaplicación. Ambas rechazaron revertir con evidencia.

## Reproducción y regresiones

- Server, desde `nodia-server`. Compilar con `npm run build`, ejecutar
  `node test/business-ecommerce-communications.integration.mjs`. También
  existe `npm run test:business-ecommerce-communications:integration`.
  La integración está incorporada a CI. La selección Vitest de Ecommerce
  y política HTTP pasó 279 pruebas en 43 archivos. TypeScript estricto
  dirigido y compilación pasaron. Oxlint sin errores, con dos advertencias
  previas en pruebas de Nodia CV y NodiaAI.
- Regresiones PostgreSQL de carrito, intentos, liquidación de Fintoc,
  pedidos, posventa, liquidaciones y administración de tienda aprobadas.
- `nodia-client` pasó tipos, ESLint dirigido y 48 pruebas de EcommerceTab.
  La autoridad de las cuatro capacidades se comprobó vía HTTP. El recorrido
  manual del selector de permisos NEG-EC-13 queda para el panel.
- `nodia-ecommerce` pasó compilación, tipos, lint, 63 pruebas de unidad y
  24 pruebas del build. Para repetir el recorrido, arrancar
  `node test/business-ecommerce-storefront-purchase.lab.mjs` desde Server
  y ejecutar `node ops/lab/ecommerce/purchase.browser.mjs` desde la raíz.
  El navegador repitió además compra bloqueada, corte de red, conflicto,
  recuperación sin segundo pago, retiro, seguimiento, entrega y posventa.

## Tratamiento y pendientes

Se usaron sólo buzones de prueba. El cuerpo y el enlace se gestionaron
en memoria y los archivos descargados se eliminaron tras la comparación.
La sesión de consulta, la auditoría y las referencias fiscales residieron
en las bases desechables. Laboratorios y navegador cerrados. Sin descriptor
activo. Sólo quedaron los contenedores previos de PostgreSQL y Redis.
Capturas fuera de Git en `output/playwright/ec-f1-13/` bajo los nombres
`conditions-paused.png`, `conditions-p.png` y `conditions-mobile.png`.

El plazo de 24 horas y los emisores LAB son datos sintéticos. Falta validar
con cada comercio texto contractual, tratamiento y retención, cuenta y
dominio de correo, entrega externa y circuito tributario. Fintoc se configura
al final. Sigue [EC-F1-18](../features/nodia-ecommerce/implementation/client-and-storefront.md#ec-f1-18--panel-de-pedidos-y-operación).

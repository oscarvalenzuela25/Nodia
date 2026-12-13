# EC-F1-13 · Compra invitada en laboratorio

**2026-12-12 · Rama `codex/nodia-ecommerce-f0-implementation`.**
Se verificó el recorrido de dos tiendas sintéticas en el build local de
la vitrina con Nest y PostgreSQL descartable. Las compras reales siguen
deshabilitadas. El corte estable permanece en pausa. Sin despliegue,
credenciales de Fintoc, correo saliente ni conexión a un PSP externo.

[Contrato](../features/nodia-ecommerce/implementation/client-and-storefront.md#ec-f1-13--carrito-pago-y-seguimiento)
· [Casos de QA](../QA/nodiaEcommerce.md#ec-f1-13--compra-invitada-local)
· [Consulta privada y operación pendiente](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-14--órdenes-despacho-retiro-y-cancelación)

[Interfaz de compra](../../nodia-ecommerce/src/routes/CommercePage/CommercePage.tsx)
· [Transporte local](../../nodia-ecommerce/src/commerce/transport.server.ts)
· [Proyección del pedido](../../nodia-server/src/ecommerce/checkout/guest-order.ts)
· [Prueba en navegador](../../ops/lab/ecommerce/purchase.browser.mjs)

## Límites del ensayo

- El arnés levanta HTTPS en loopback. Chrome usa nombres bajo `.example.test`
  y un certificado efímero. La lista exacta de orígenes, el destino local de
  Server y la credencial interna se comprueban en el renderer. Se conserva
  `acceptsNewOrders=false`. Fuera del ensayo las rutas quedan cerradas.
- El puente sólo admite recursos y métodos del recorrido. Restringe origen,
  cookies de invitado y pedido, tipos y tamaño de cuerpo. No reenvía la
  autorización de cuenta. Las lecturas del comprador ocurren tras hidratar.
  Páginas y API privadas usan `private, no-store` y `noindex`. La ficha
  carga la operación de añadir por intención.
- Naranjo usa el adaptador de Fintoc con simulador local y consumidores de
  Server. Bruma usa un formulario sintético independiente. Playwright intercepta
  su único destino `payments.invalid` sin transmitir el formulario al exterior.
  El ensayo no califica la pantalla de Fintoc ni sus retornos oficiales.
- El lab emite enlaces con una concesión real de prueba. La URL de canje usa
  un fragmento que se retira antes del POST voluntario. El acceso dura lo
  que autorice Server. No equivale a acreditar el envío del correo de F1-17.

## Resultados

| Caso | Resultado observado |
| --- | --- |
| ECO-BUY-01 | Chrome de escritorio 1366 × 850 y móvil emulado 375 × 812. La pausa impide continuar. Sin cobertura en R9/C9, Naranjo sólo ofreció retiro. Bruma rechazó aumentar la única bandeja disponible. |
| ECO-BUY-02 | El DELETE obsoleto recibió 412. La pestaña leyó dos unidades y mostró el precio anterior de $2.290 frente a $2.400. Quitar exigió una segunda acción. |
| ECO-BUY-03 | Un correo inválido detuvo el envío. Tras interrumpir la cotización, se conservó el nombre y se pudo reintentar. Cambiar región descartó la aceptación. Al cambiar el precio de $2.400 a $2.500 tras cotizar, Server exigió aceptar de nuevo. |
| ECO-BUY-04 | La respuesta 202 se descartó después del commit. La lectura del carrito recuperó el intento. Una segunda pestaña confirmó una cotización anterior. Persistió un solo intento. La URL con resultado positivo ficticio se limpió y el estado siguió en verificación. |
| ECO-BUY-05 | Al confirmar el simulador se registraron una captura y un movimiento de stock. El pedido coincidió con el resumen por $4.490 CLP, producto $2.500 y envío $1.990. El detalle separó el pago de la preparación pendiente. |
| ECO-BUY-06 | Otro perfil recibió denegación sin acceso. El canje en otra tienda falló y el correcto abrió el pedido en móvil. Reutilización y consulta tras vencer la cookie denegadas. Sin datos de contacto del comprador en el HTML inicial ni en almacenamiento web inspeccionado. |
| ECO-BUY-07 | Retiro sin calle ni número. Rechazo y expiración liberaron la reserva y reabrieron el carrito. En revisión se conservó la reserva y el bloqueo. Ninguno generó captura ni movimiento. |
| ECO-BUY-08 | En Bruma no hubo envío antes de pulsar el botón. Tras abrir la pasarela de prueba, volver atrás y recargar, hubo un único POST al destino simulado y desapareció la acción. |

En la primera prueba del lanzamiento, `fetch` de Node sustituyó
`Sec-Fetch-Mode: navigate` por `cors`. El puente ahora usa Axios sin
redirecciones para conservar los encabezados de navegación originales.
Server sigue comprobando el formulario y el CSRF. Un destino ajeno o un
fallo de transporte vuelve a la consulta del intento.

## Reproducción y controles

1. Ejecutar `npm run build` en Server y en la vitrina. Con Docker y
   OpenSSL disponibles, ejecutar en `nodia-server`
   `node test/business-ecommerce-storefront-purchase.lab.mjs`.
2. Al aparecer el aviso de disponibilidad, ejecutar desde la raíz
   `node ops/lab/ecommerce/purchase.browser.mjs` con Playwright de Client
   y Chrome. El control, sus credenciales efímeras y la selección de puertos
   quedan en un descriptor ignorado. El recorrido cierra el arnés al terminar.
3. En la vitrina pasaron tipos, lint, 59 pruebas de Vitest y 24 del build.
   En Server pasaron el build, TypeScript del alcance Ecommerce, 195 pruebas
   del módulo y `node test/business-ecommerce-fintoc-settlement.integration.mjs`
   con autorización del detalle, vencimiento, transacciones y concurrencia.
   Oxlint de Server conservó dos avisos previos en pruebas de IA y CV.
4. Capturas locales fuera de Git en `output/playwright/ec-f1-13/` para
   conflicto, envío, retiro, carrito móvil, lanzamiento y pedidos. Se comprobó
   el cierre del navegador, listeners y base efímera y la retirada del descriptor.

Sigue la operación de EC-F1-14. La configuración y calificación externa
por comercio quedan para el final. El teclado y el autocompletado se
comprobaron a nivel de controles HTML y Chrome emulado. Falta la
validación de teclado físico y virtual en dispositivos reales.

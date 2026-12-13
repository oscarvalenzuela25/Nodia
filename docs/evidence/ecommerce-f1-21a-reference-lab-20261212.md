# EC-F1-21A — laboratorio de la vitrina de referencia

Ronda del 2026-12-12 en America/Santiago. Se usó el código de Ecommerce
en `4b7c4d7ca`, con el mismo árbol de código de `development` en
`fb3cc1016`. Client compilado con PWA y Server usaron Node 24.22.2,
PostgreSQL 16.15 y Redis descartables. Edge 158.0.4370.61 recorrió Market
con una sola cuenta activa `super_admin`. Los rechazos de otros actores
usaron sesiones sintéticas separadas en el mismo laboratorio.

## Market con Ecommerce inactivo

- **Almacén de referencia QA** abrió desde Negocios → Market. Productos
  mostró dos filas. Antes de seleccionar Ecommerce, incluso al pasar el
  puntero por la pestaña, hubo cero solicitudes a `/ecommerce/stores` y
  cero solicitudes del chunk de la pestaña.
- Al seleccionar Ecommerce, Playwright registró el chunk
  `EcommerceTab-D7QnTaO5.js` con `200` mediante la PWA. Server respondió
  `200` con `store: null`. Aparecieron el estado sin tienda configurada
  y el botón actual **Configurar tienda**. La prueba conservó ese negocio
  sin tienda. La acción **Activar Ecommerce** queda para EC-F1-21B.
- En Client sin sesión se creó otro negocio desde el formulario normal.
  Se abrió Productos con su estado vacío de demo y cero solicitudes al
  API. El panel de Ecommerce de demo se probó en el prototipo separado.

## Demo en dos orígenes

El prototipo usó IndexedDB local de ensayo con Almacén Naranjo y Casa
Bruma sintéticos. Chromium 158.0.8127.109 ejecutó 17 comprobaciones.
Market corrió en `market.ecommerce-lab.localhost:43231` con la cabecera
COOP de Client. El visor corrió en `shop.ecommerce-lab.localhost:43232`
con Pages y Workerd locales, Wrangler 4.170.0 y compatibilidad
`2026-12-06`.

| Caso | Resultado observado |
| --- | --- |
| Entrada directa e iframe sin canal | Mantenimiento con `noindex` y `no-store`. La entrada directa devolvió `503`. |
| Selección y publicación | Naranjo activo sin publicar mostró mantenimiento. Publicar revisión 2 mostró su catálogo. Activar Bruma con Naranjo activo recibió conflicto. |
| Cambio y aislamiento | Desactivar en otra pestaña quitó el catálogo anterior. Activar Bruma en revisión 4 mostró mantenimiento hasta publicar revisión 5. La vitrina presentó sólo Bruma. |
| Canal y recuperación | Se rechazaron origen, ventana, nonce y revisión inesperados. Recargar recuperó la selección publicada. Restablecer en otra pestaña limpió la vitrina, incluso tras recargar. |
| Red y compras | Cero solicitudes al API o a orígenes externos. Carrito, checkout, sitemap y una ficha directa dieron `404`. |

Por separado, el renderer compilado de Ecommerce sin origen ni
credencial devolvió `503` en Inicio y `404` en carrito y checkout.
Los tres conservaron `noindex` y `no-store`. La interfaz y la base
local del prototipo fueron sintéticas. La integración con el repositorio
de Market demo corresponde a EC-F1-21C.

## Vitrina privada con datos de Server

Un visor temporal en `127.0.0.1:43220` recibió la proyección desde un
panel de laboratorio del origen de Client `127.0.0.1:43211`. Antes de
leer datos, ese origen cotejó la sesión y el rol mediante `/auth/me` y
`/authorization/context` de Server, y comparó el actor con el dueño
configurado. La sesión y la credencial del renderer permanecieron en
sus respectivos orígenes. El canal del iframe llevó los campos visibles.

| Actor o recurso | Resultado observado |
| --- | --- |
| Dueño con Market sin tienda | `200` y mantenimiento. El visor mostró compras deshabilitadas. |
| Dueño con publicación | `200`. Se cargaron Leche de prueba y Pan de prueba desde un segundo negocio preparado sólo para este ensayo. Catálogo revisión 5, contenido revisión 1 y `acceptsNewOrders=false`. |
| Visitante y cuenta autenticada ordinaria | `401` y `403` en la lectura privada. La cuenta ordinaria vio la salida a demo sin iframe. |
| `super_admin` ante identidad propietaria distinta | `403` con la misma cuenta de administrador y un ámbito de negocio ajeno. |
| Sesión vencida o revocada | `401` desde Server y en el visor. El cierre de sesión de ambas cuentas desde Client dio `204`. Sus tokens anteriores dieron `401` y la pestaña privada eliminó el catálogo abierto. |
| Acceso directo y caché | Inicio y el shell del iframe directo mostraron mantenimiento sin fichas. La ruta de datos desde el segundo host, un medio, sitemap, carrito y checkout dieron `404`. El POST a checkout dio `404`. Las 15 comprobaciones HTTP conservaron `private, no-store` y `noindex`. |

El primer intento del catálogo mostró mantenimiento porque al shell del
iframe le faltaba la etiqueta del script. Tras corregir el prototipo,
el navegador mostró ambas fichas y se repitió la matriz HTTP.

## Hallazgo en el Client actual

Resumen del negocio demo mostró el aviso de lectura local junto a los
indicadores cargados. `DemoBusinessOverview` utiliza
`demoStorageErrorKey(overview.error)` incluso cuando la consulta tiene
datos y el error es nulo. El helper devuelve la clave genérica en ese
caso. Productos abrió normalmente. Registrar la corrección en el
candidato de Market demo de EC-F1-21C.
[Resumen de demo](../../nodia-client/src/modules/business/pages/DemoBusiness/DemoBusinessOverview.tsx) ·
[Helper de errores de demo](../../nodia-client/src/demo/demoQuerySync.ts).

## Cierre y alcance

El laboratorio permite avanzar con el acceso privado iniciado desde
el origen autenticado de Client y el visor separado. El contrato de
producción debe reagrupar la comprobación de sesión, rol y propietario
en Server. Quedan el seed y la activación explícita en EC-F1-21B,
la integración local en EC-F1-21C, Settings en EC-F1-21D y el ensayo
HTTPS en Cloudflare con medios y caché real en EC-F1-21E.

La comprobación por HTTPS del dominio estable confirmó los mismos bytes
de Inicio del catálogo sintético, con `noindex` y `404` en carrito y
checkout. Se cerraron las sesiones de prueba y Playwright. Se verificaron
cero contenedores, redes, volúmenes, listeners y archivos de credenciales
de la ronda. Las capturas quedaron en `output/playwright/ec-f1-21a/`.
[Plan de referencia](../features/nodia-ecommerce/implementation/reference-template-and-demo.md) ·
[Dominio estable](https://ecommerce.nodia-tools.cv/).

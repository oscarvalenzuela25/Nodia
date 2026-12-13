# EC-F1-21D · Ajustes, vitrina privada y escenarios

La revisión candidata se verificó el 2026-12-12 en el worktree de
`codex/nodia-ecommerce-f0-implementation`, con cambios locales sobre
`4b7c4d7ca`. La verificación cubrió Client compilado
(release PWA `6b4743d2a5a5fdd743e835eb`), el renderer SSR de Ecommerce y
Server NestJS con PostgreSQL 16.15 y Redis descartables.
Node 24.22.2 y Microsoft Edge 158 sirvieron para los ensayos.

Client operó en `http://market.ecommerce-lab.localhost:43241` y Ecommerce en
`http://shop.ecommerce-lab.localhost:43242`, con API local en el puerto
43240. El acceso por el formulario de login usó un proveedor Google de
prueba. Nest, la sesión persistida y la revocación en Server fueron reales.
El recorrido de navegador usó un solo `super_admin`, dueño del negocio
semilla, y una publicación sintética separada en el Market demo local.
Los controles de autorización con otras cuentas se ejecutaron por HTTP
en una ronda aparte.

## Resultados

| Caso | Resultado del laboratorio |
| --- | --- |
| ECO-REF-05 · Entrada y autoridad | El acceso directo a `/preview` enlazó a Ajustes sin incluir catálogo. Devolvió `private, no-store`, `noindex, nofollow` y `frame-ancestors` con el origen exacto de Client. La navegación por Ajustes Generales → Ecommerce mostró la tienda inactiva y el escenario normal en versión 0. Carrito, checkout, POST de checkout, ficha directa y sitemap devolvieron `404` con las cabeceras de referencia. |
| ECO-REF-06 · Publicación privada | Activar desde Market creó una tienda en `draft` y mantuvo el visor en mantenimiento. Publicar contenido editorial en Server cambió al catálogo vacío con el visor abierto. Publicar una ficha con portada importada mostró la actualización y una imagen Blob decodificable. El visor y Client encajaron a 390 px. La tienda conservó su estado comercial de borrador sin dominio público. |
| ECO-REF-07 · Retiro de la vista | Desactivar Market en otra pestaña retiró la ficha y revocó la URL Blob del visor abierto. Reactivar recuperó esa publicación. Cerrar sesión en Market devolvió `204`, cerró el visor de Ajustes y dejó el token anterior en `401`. El visor sólo hizo lecturas de sus recursos, sin enviar credenciales ni hacer llamadas a la API. |
| ECO-REF-08 · Escenarios | Mantenimiento ocultó el catálogo local y dejó disponible la publicación privada. El reintento del error de sistema recuperó el catálogo local en la apertura actual. Volver a abrir reprodujo el error guardado. El fallo de pago conservó la referencia de muestra durante el reintento. Pagos deshabilitados permitió navegar y explicó el bloqueo al pulsar la acción simulada. Volver a normal persistió tras recarga en versión 5. Cero solicitudes de compra, pedido, pago o despacho y cero errores JavaScript en el recorrido. |

## Controles complementarios

- Server devolvió `401` a una lectura anónima de Ajustes y `403` a una
  cuenta ordinaria con el módulo asignado. Otro `super_admin` leyó su
  propio escenario y recibió la referencia vacía. Su lectura del catálogo
  privado devolvió `403`. La integración de catálogo y medios comprobó
  también el rechazo de dueño con sesión vencida o revocada, media de otra
  tienda, revisión y hash obsoletos y pérdida de vigencia durante el acceso
  al archivo. Un archivo con digest distinto devolvió `503`.
- Dos escrituras simultáneas sobre la misma versión devolvieron `200`
  y `409`. Repetir exactamente la clave recuperó el recibo con `200`.
  Reutilizarla con otros parámetros devolvió `409`. Quedaron cinco
  cambios auditados para el dueño y uno para el segundo administrador,
  con alcance `settings_demo` y sin afectar al otro actor.
- Se verificó la migración `1794390000000` sobre PostgreSQL con la
  instalación de Core. El destino bilingüe queda en Ajustes Generales.
  La migración conserva las asignaciones preexistentes y protege el
  rollback con auditoría persistida.
- Pasaron typecheck, lint y builds de Client, Server y Ecommerce.
  Pasaron 66 pruebas focalizadas de Client, 39 pruebas del visor y 22
  regresiones de build SSR. En Server se ejecutaron las suites focalizadas
  de autoridad, escenarios y proyección, además de las integraciones
  de vitrina privada, catálogo público y publicación de contenido.
  La integración de referencia que se añadió a CI ejercita también
  la concurrencia, los recibos y el aislamiento de los escenarios.

La proyección privada tiene un máximo de 24 fichas e indica cuando hay
más. Los estados de pago son muestras en memoria. Pages preview,
configuración de orígenes, cabeceras en el borde y medición de CPU de la
Function corresponden a EC-F1-21E. El corte estable sigue en pausa.

## Cierre y capturas

Antes de destruir el laboratorio se comprobó un negocio, una tienda
`draft`, un producto, una ficha, cero dominios de tienda y cero
sesiones vigentes en PostgreSQL. Se cerró el navegador de QA y se
comprobó que los contenedores, la red y los puertos del ensayo dejaron
de existir. Se retiraron los archivos temporales de credenciales.
Las capturas quedaron fuera de Git en `output/playwright/ec-f1-21d/`:

- `01-ajustes-inactiva.png`
- `02-vitrina-privada.png`
- `03-vitrina-privada-movil.png`
- `04-error-de-sistema.png`
- `05-error-de-pago.png`

[Suite de QA](../QA/nodiaEcommerce.md#ajustes-y-vitrina-privada-de-referencia--ec-f1-21d) ·
[Contrato de referencia](../features/nodia-ecommerce/implementation/reference-template-and-demo.md#implementación-del-candidato-d) ·
[Integración de proyección privada](../../nodia-server/test/business-ecommerce-reference-preview.integration.mjs).

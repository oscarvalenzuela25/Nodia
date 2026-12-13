# EC-F1-21C — Market demo y vitrina de referencia

Ronda del 2026-12-12 en America/Santiago. Candidato del worktree
`codex/nodia-ecommerce-f0-implementation` sobre `4b7c4d7ca` con A y B locales.
Client y Ecommerce se compilaron con Node 24.22.2. El release PWA de Client
fue `58bc81db0b095e3d30528879`. El visor SSR corrió en
`http://shop.ecommerce-lab.localhost:43232` y Client en
`http://market.ecommerce-lab.localhost:43231` con
`Cross-Origin-Opener-Policy: same-origin-allow-popups`.
Server usó PostgreSQL 16.15 y Redis descartables. El recorrido integrado
usó Edge 158.0.4370.61 y una cuenta `super_admin` de prueba.

## Casos por superficie

| Caso | Resultado observado |
| --- | --- |
| NEG-EC-09 · Market y Resumen | Resumen mostró indicadores y facturas sin el aviso falso de almacenamiento. Productos funcionó antes de abrir Ecommerce. Hover y foco hicieron cero descargas del panel. Enter solicitó el chunk y mostró la tienda inactiva y sin publicar. Un ensayo adicional devolvió `503` al chunk y **Reintentar** lo recuperó en una segunda descarga en el mismo documento. Escape cerró el visor y devolvió foco a **Ver vitrina**. |
| NEG-EC-10 · Selección y datos locales | Almacén Naranjo y Casa Bruma se crearon desde Market demo. Al intentar activar Bruma con Naranjo activo, el conflicto mostró el nombre del titular. La recarga recuperó la revisión publicada exacta con la PWA controlando la página. Desactivar, retirar, reactivar y restablecer desde Inicio se reflejaron en el visor abierto en otra pestaña. Reactivar Naranjo restauró su publicación y conservó su borrador pendiente. |
| ECO-REF-01 · Entrada directa | `/` redirigió a `/demo`. La respuesta de mantenimiento devolvió `200`, `noindex, nofollow` y `private, no-store`. El CTA abrió `/demo/market`. Carrito, ficha, sitemap y checkout devolvieron `404`. También se comprobó `POST /checkout`. |
| ECO-REF-02 · Publicación | Activar mantuvo el visor en mantenimiento. Publicar Naranjo mostró su introducción, categoría, opciones, precio en CLP por unidad y una foto local. El borrador posterior y el producto de Bruma quedaron fuera. La imagen se decodificó desde un Blob del visor. |
| ECO-REF-03 · Cambio, aislamiento y canal | Cambiar de negocio limpió la búsqueda y revocó la URL Blob anterior. Bruma mostró su SKU con precio cero. Un segundo perfil vio mantenimiento y un Market vacío. El documento y el visor encajaron a 390 px. Las pruebas del canal rechazaron origen, ventana, nonce, esquema y secuencia incorrectos. El ensayo del visor aislado volvió a mantenimiento al perder el heartbeat. |
| ECO-REF-04 · Sesión y transporte | El login del administrador cerró el visor abierto en otra pestaña. El Market de cuenta mostró el negocio semilla y excluyó ambos negocios demo. El CTA autenticado abrió los datos locales. El visor carecía de almacenamiento de sesión y la demo anónima hizo cero llamadas a Server. Las operaciones de demo hicieron cero escrituras de negocio. El logout devolvió `204` y el token anterior recibió `401`. |

La llamada a Google se sustituyó por un emisor sintético en el laboratorio.
Client ejecutó su flujo normal de login y Server creó, comprobó y revocó
la sesión en PostgreSQL. En un ensayo de autoridad aparte, una cuenta
ordinaria sin permisos de Market recibió `403` al consultar la tienda
semilla. Desde **Abrir Market demo** creó un negocio local y activó Ecommerce
sin escrituras de negocio en Server. Su logout también devolvió `204` y el
token anterior recibió `401`.

## Concurrencia y regresiones

- Dos pestañas de Edge compitieron por activar negocios distintos con la
  misma revisión de entrada. Una transacción se confirmó y la otra recibió
  el titular efectivo. La prueba también rechazó publicar con revisión
  vencida, recuperó la vista tras recargar y comprobó que restablecer borró
  `businesses/current` y `ecommerce:v1`. El formato anterior de `current`
  siguió legible.
- En el QA inicial, el formulario de Productos demo enviaba
  `sale_price_edited` al guardar un precio. El catálogo local rechazaba ese
  campo de recuperación del formulario de cuenta. Se corrigió la frontera
  del formulario y se repitió la publicación con el precio editado y foto.
- Pasaron typecheck, build y lint focalizado de Client y 328 pruebas de
  Client en una ejecución de 53 archivos. En Ecommerce pasaron
  typecheck, build, lint, 36 pruebas unitarias y 22 del renderer compilado.
  Pasó la validación de fichas candidatas de NodiaAI.

## Cierre

PostgreSQL cerró la ronda con un negocio semilla, cero tiendas, cero
productos y cero sesiones activas. Se cerraron los perfiles de prueba.
La verificación final dejó cero listeners, contenedores, redes, volúmenes y
archivos de credenciales de la ronda. Las seis capturas quedan en
`output/playwright/ec-f1-21c/`, fuera de Git.

Este resultado califica Client y el visor SSR local. EC-F1-21D implementa
Settings y la vitrina privada del dueño. EC-F1-21E califica Cloudflare
Pages. El dominio estable conserva su captura sintética y el corte real
continúa en pausa.
[Plan de referencia](../features/nodia-ecommerce/implementation/reference-template-and-demo.md) ·
[Casos de QA](../QA/nodiaEcommerce.md#vitrina-de-referencia-y-market-demo--ec-f1-21c).

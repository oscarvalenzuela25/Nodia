# DEMO-06 — QA local y ensayo de reversión del 2026-11-30

Rama `codex/demo-mode`, base `c74511da5` más los cambios locales de
DEMO-01 a DEMO-05. La ronda cubre las operaciones implementadas y declaradas
locales en [Plan117](../mvp/117-browser-demo-mode-plan.md#7-estado-y-seguimiento).
Usó perfiles y datos sintéticos en el equipo de desarrollo.

| Build de Client | Versión PWA | Uso |
| --- | --- | --- |
| ON | `ce98fb8fa6cda92aeeafe1f6` | Recorridos de visitante en `127.0.0.1:41921` y ensayo de reversión alternando artefactos en `127.0.0.1:41920`. |
| OFF | `250aa82e2123d09b57e4e8cd` | Ensayo de reversión en el mismo origen `127.0.0.1:41920`. |
| ON con datos públicos OAuth de prueba | `8279c21ffeed9e19fdd90c45` | Navegador y API real en `127.0.0.1:41925`, NestJS en 41924, PostgreSQL y Redis desechables. Un usuario activo `super_admin`. Sólo la identidad de Google se simuló. |

Los artefactos ON y OFF se compilaron desde las mismas fuentes con
`VITE_API_URL=/api/v1`, sin ID de Google y con el valor indicado de
`VITE_DEMO_MODE`. Los hashes SHA-256 de `index.html` fueron
`4c057765cda2ebe139d4ab94b2e4f948a9d46c9eef455808f9fc421f53b8dafe`
(ON) y `282caeb8aa70040260bf350a91aa5cd533926efaf5609a13e0e1e3334f0ef4d3`
(OFF). Los recorridos principales se hicieron en Windows con Edge
158.0.4370.45 o Chromium 158.0.8127.38. Los recorridos indicados se
repitieron en Firefox 159.0 y WebKit 27.2 de Playwright.

## Matriz por criterio

| Caso | Resultado observado |
| --- | --- |
| **D01 · Navegación** | Los 13 destinos de Inicio se mostraron en 320, 390, 600, 900 y 1280 CSS px. Los enlaces históricos de NodiaAI y Proveedores de IA conservaron consulta y fragmento. Atrás, adelante y recarga conservaron el destino. El CTA del bloqueo se alcanzó desde teclado, midió al menos 44 × 44 CSS px y llevó a Login con un retorno canónico. Pasó en los tres motores. La cuenta del laboratorio volvió a Usuarios desde Login y mostró Roles, Acciones y Módulos con lecturas 200. |
| **D02 · Bloqueos** | Diez entradas directas verificadas en los tres motores, incluidas NodiaAI, Noticias, creación/detalle de Teacher, Proveedores, Notificaciones y administración. El fondo de contenido bloqueado queda inerte y Calendario y Tarjetas abren. Se verificaron también los bloqueos de generación/CV guardados, Facturas/OCR y Colaboradores. La traza de visitante registró cero peticiones de producto o a otros orígenes, cero WebSockets y cero chunks privados en la ronda de navegación. Con service worker activo en Edge, el permiso de notificaciones permaneció intacto y el perfil siguió sin suscripción Push. |
| **D03 · Persistencia y separación** | Registros locales de todos los dominios se crearon por UI. Recargas y pestañas distintas conservaron los datos. Un contexto limpio en el mismo origen y un segundo origen en el mismo perfil partieron con las semillas. Al entrar en la cuenta por Login, la segunda pestaña abrió el ámbito privado y el perfil demo quedó fuera. Un perfil privado se guardó con POST 201. Una respuesta privada deliberadamente demorada llegó después de salir y quedó fuera de las vistas de visitante. |
| **D04 · Sesión** | La recarga restauró la cuenta. Un 503 inducido de `auth/me` mostró el aviso y Reintentar recuperó el contexto con la API real. La renovación 401 por sesión revocada y 403 por origen rechazado devolvió ambas pruebas a visitante y limpió las credenciales del navegador. El cierre 204 propagó la salida a dos pestañas. |
| **D05 · Errores y transacciones** | Con IndexedDB nativo se probaron upgrades v1, v2 y v3 a v4, incluidos el aviso por una conexión anterior abierta, recuperación tras cerrarla y protección de un esquema futuro. Una excepción de seguridad inyectada se recuperó con Reintentar. Una excepción de cuota inyectada durante reset dejó abierto el diálogo y conservó los datos, y el reintento funcionó. Se probó rollback con Blob y POS, escrituras concurrentes, cancelación de una transacción tras cambiar de actor y sincronización por foco al quitar BroadcastChannel. |
| **D06 · Restablecimiento** | Cancelar dejó iguales los ocho almacenes. Confirmar vació siete almacenes de producto, incluyó el Blob de Tarjetas y volvió a sembrar `workspace` con Nodia Teacher. Las pestañas reflejaron el cambio sin recargar, el repaso terminó y el detalle de Negocios mostró que el registro dejó de estar disponible. Una base ajena y el perfil privado en PostgreSQL sobrevivieron. El lector cifrado de Teacher exigió Login y no abrió su base privada al visitante. En un ensayo con el repositorio nativo de Teacher, una copia realmente cifrada conservó su grant y siguió descifrándose con la identidad sintética exacta después del reset. |
| **D07 · Flujos locales** | Pasaron los recorridos de producto de la tabla siguiente. Se cubrieron escritorio, anchos móviles emulados y combinaciones ES/EN y claro/oscuro. El recorrido exhaustivo se ejecutó en Chromium. Se repitieron entradas, bloqueos y flujos de productos seleccionados en Firefox y WebKit. |
| **D08 · Autoridad y reversión** | Pasaron 50 comprobaciones HTTP. Hubo 23 respuestas 401 de rutas protegidas sin sesión, 14 lecturas autenticadas de producto con 200 y dos lecturas 200 de sesión y autoridad. NodiaAI devolvió 403 al retirar el acceso de la misma cuenta y 200 al restituirlo. El login de origen incorrecto recibió 403. El endpoint público histórico de Noticias conservó su respuesta 200 vacía. La renovación rotó la credencial y el cierre revocó la sesión. ON → OFF → ON conservó los ocho almacenes en el mismo origen. |

## Resultados por producto

| Suite | Resultado del candidato |
| --- | --- |
| Core, NodiaAI, Noticias, Proveedores y Notificaciones | CORE-DEMO-02/03/04/06, AI-DEMO-01, PROV-DEMO-01, NOT-DEMO-01 y tramo de visitante de NEWS-01. La cuenta de laboratorio comprobó la lectura personal de Noticias por HTTP. Las regresiones de UI de rutas cubrieron además el retorno autenticado a Noticias y el descarte de un ID demo de negocio al entrar en la cuenta. |
| Teacher | TEA-DEMO-01/02/03. Calendario numerado, actividad, avance del 50 %, duplicación y revisión obsoleta. Importación fechada del 29 de febrero y JSON inválido conservado. Tarjeta con PNG convertido a Blob WebP, imagen recuperada tras recarga, mazos, importación y marca de repaso sin conexión. Bloqueos directos, contextual y lector PWA sin llamadas privadas. Smoke de edición manual, repaso y reset en los tres motores. |
| CV | CV-DEMO-01. Validación, orden, edición y duplicado con identidades propias, retiro de copia, dos tabs bloqueados y CTA a Login a 320 px. Aislamiento de perfil demo y de cuenta comprobado por UI más API real. |
| Finanzas | FIN-DEMO-01/02. Movimiento de 4.500, deuda de 10.000 a 7.000, sobrepago con borrador conservado y dos pagos simultáneos de 4.000 con un único éxito y saldo de 3.000. Un error de cuota dejó el formulario y el libro intactos. El reintento aplicó un único abono y dejó 2.000. Filtros por grupo/período, grupos solapados y alta sin red conservada al reconectar. Firefox repitió el recorrido ampliado. WebKit completó movimientos, deuda, concurrencia y cuota entrando por URL a los tabs y esperando el cierre de los selectores. El cambio de tab seguido de alta rápida fue intermitente en el recorrido largo. También pasó una prueba focal por ratón desde Categorías hasta guardar el movimiento en el mismo documento. |
| Arriendos | ARR-DEMO-01/02. Alojamiento, reserva manual, agenda, recarga, segunda pestaña, rechazo de cruce y bloqueo de colaboradores. Abono de 25.001 y saldo de 94.999. En IndexedDB nativo, confirmación concurrente única, comprobante recuperable y recambio exacto con bloqueo y plan válidos. WebKit completó el recorrido de interfaz y emitió un aviso `ResizeObserver loop completed with undelivered notifications.` al abrir Agenda. La reserva se mostró y se conservó tras recarga. |
| Negocios | NEG-DEMO-01/02/03. Negocios separados, código con ceros iniciales, borrador de duplicado, precio vinculado, stock fraccionario y búsqueda. Pago dividido 600 + 1.274 rechazado y 600 + 1.275 aceptado por 1.875, con comprobante, historial, reporte y stock 5,25 → 4. Dos pestañas disputaron la última unidad: una confirmó y la otra mantuvo el carrito abierto. Se comprobó stock cero permitido, saldo sin control intacto, replay de recibo y rollback por cuota. Firefox repitió el POS y WebKit el catálogo. |

## Ensayo de reversión

1. En ON se guardaron registros desde Inicio, Teacher, CV, Finanzas,
   Arriendos y Negocios. Se verificó un registro en cada almacén de
   `nodia-demo`, incluido el Blob.
2. Se sirvió OFF en el mismo origen. La pestaña ya abierta conservó su
   documento. Al cargar OFF desaparecieron los controles demo y siete
   rutas, incluido un detalle de negocio con ID local, llevaron a Login.
   Los registros, la revisión del acceso rápido y el hash del Blob
   quedaron iguales.
3. Volver a ON recuperó el acceso rápido y el detalle guardado. Otra
   ejecución con service worker activo confirmó el aviso y el botón
   **Actualizar ahora** en ambos sentidos. Las pestañas sólo cambiaron
   de documento al aplicar la actualización. Cero peticiones de
   producto y cero errores de página en el ensayo de reversión.

## Resultado y cierre de la ronda

Pasaron el tipado de Client, ambos builds, 3.764 pruebas en 479 archivos y
`knowledge:check` (48 documentos y 50 fragmentos). Los flujos de visitante,
el aislamiento, el restablecimiento y la reversión quedan acreditados para
este candidato local. El laboratorio de sesión terminó con cero sesiones
activas, un perfil de cuenta y cero perfiles de demo en Server antes de
retirar su base de datos.

Quedan pendientes la matriz definitiva del primer release, el contrato del
interruptor en CI/CD, OAuth Google y cookies HTTPS del entorno de destino,
Safari móvil real y la aceptación autenticada de los productos del release.
La ronda de bloqueos ejecutó cero inferencias. Los builds se sirvieron
únicamente en loopback. La
[activación y reversión](../mvp/117-browser-demo-mode-plan.md#13-qa-y-preparación-de-la-activación--2026-11-30)
establecen las condiciones de promoción.

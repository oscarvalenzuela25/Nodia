# Plan 125 · Notificaciones y cierre de Configuraciones

Verificación local del 2026-12-25 sobre `4465f1bf3`, en
`codex/plan-125-client-editorial`. Referencia editorial de Portafolio
`989c8a7` y base inmediata C5 `2799844d6b3383aaf8f3f28e`.

| Candidato | Versión PWA | SHA-256 de `index.html` |
| --- | --- | --- |
| Demo ON | `085608d7c79fccaf0a7b0466` | `7ac419871b73fc2260cc8fe39da6de1e75827bfd38f2724fd196b3781c6e8d71` |
| Demo OFF | `ec7ed83c96497e17739e55ab` | `9828f59b6d91c1d7294261d5459944a601c09efc64dfe33b65d80e0a99e341ef` |

## Hallazgos y corrección

- En C5, el chip compartía la fila flexible del encabezado. A 390 px
  quedaba junto al título en EN y debajo en ES. El candidato aplica
  Barlow Semi Condensed a los títulos, IBM Plex Sans al cuerpo y la
  regla de 1 px de catálogo. El texto de estado ocupa su propia línea.
  Las acciones tienen 44 px de alto y ocupan todo el ancho en `xs`.
- En C5, ocho transiciones accionadas por teclado dejaron el foco en
  `BODY`. El navegador soltaba el botón deshabilitado o retirado y la
  sección carecía de un destino de retorno. El candidato restaura el
  foco al botón disponible o al encabezado cuando desaparecen todas
  las acciones. Durante un alta retenida, tabular a Negocios conservó
  ese foco tras completar la escritura. La regresión de Vitest cubre
  el caso que retira el botón tras recuperar una lectura.
- Cada sección tiene nombre accesible. La región viva conserva el
  estado y su explicación durante la reconsulta, con `aria-busy` y
  acciones bloqueadas. La primera carga reserva espacio. El error de
  lectura mantiene la alerta y ofrece reintento.

[Prevención](../../ERRORES.md#client-ui-01--las-acciones-de-notificaciones-perdían-el-foco).

## QA de Notificaciones

Edge Chromium 159 en Windows, con gesto táctil emulado y viewport de
escritorio. Se recorrieron ocho perfiles de 390 y 1440 px en ES/EN y
claro/oscuro. Se midieron además 320, 390, 599, 600, 768, 899, 900, 1199,
1200 y 1440 px. Pasaron contención horizontal, divisores, superficies,
botones, teclado, árbol accesible y foco en colores forzados a 720 × 450.
La reversión de C6 a C5 en el mismo origen recuperó la tipografía base
y conservó modo, ruta, consulta y fragmento. Los recibos locales están
en `.tmp/plan125-c6-{visual-exact,scope}.log` y las capturas en
`output/playwright/plan125-c6/`.

El laboratorio HTTPS aisló Chrome 159 en Windows, el service worker
público, Nodia Server `4465f1bf3`, PostgreSQL, Redis, TLS y VAPID
efímeros. Usó una sola cuenta `super_admin` sintética, con identidad
de Google simulada y sesión de Server real. Las trazas omiten secretos,
autorización y endpoints Push. El navegador con fixture cubrió
concurrencia, recuperación y capacidades negativas de la misma vista.

| Caso | Resultado y evidencia |
| --- | --- |
| NOT-DEMO-01 · visitante | En el candidato HTTPS a 320 px, el visitante recibió acceso a Login. Recarga y navegación mantuvieron permiso `default` y ninguna suscripción. Se confirmó el worker público y cero lecturas de avisos o preferencias. Demo OFF redirigió a Login con cero lecturas privadas de avisos. `.tmp/plan125-c6-lab/receipt.md` y `.tmp/plan125-c6-scope.log`. |
| NOT-01 · dispositivo | El fixture exacto cubrió listo, activo, permiso denegado, capacidad ausente, instalación requerida, entorno deshabilitado y reactivación tras perder la suscripción local. Doble activación produjo un `subscribe` y un PUT inicial. Después de recargar conservó la instalación. En C5 por HTTPS, el PushManager nativo confirmó alta con PUT 200, permiso concedido, persistencia y regreso desde Negocios. El candidato con el permiso de Chrome denegado mostró la causa y emitió cero altas. `.tmp/plan125-c6-states/` y `.tmp/plan125-c6-lab/receipt.md`. |
| NOT-02 · preferencia y programación | Opt-in por Proveedores en el negocio sintético, con worker y PostgreSQL reales. El 25 de diciembre, `America/Santiago`, la visita de 03:32 programó 03:02, la visita por confirmar programó 09:00 y la alarma manual de 02:43 sustituyó el recordatorio automático de la primera visita. `.tmp/plan125-c6-lab/{automatic,manual}-occurrences.log`. |
| NOT-03 · entrega y apertura | En el piloto HTTPS con base C5, FCM devolvió 201 y la ocurrencia registró un intento aceptado. Chrome recibió y mostró el aviso a las 05:43:04 UTC con la app cerrada. El handler real del worker, disparado con un evento de laboratorio, abrió el negocio y su GET autorizado devolvió 200. Queda pendiente el clic en el aviso del sistema dentro de un perfil aislado. `.tmp/plan125-c6-lab/{delivery-base,events-base,open-handler}.log`. |
| NOT-04 · baja y permiso | C6 exacto, instalación real activa a 390 y 1440 px. Desactivar por teclado produjo DELETE 200, estado revocado, retirada de la suscripción local, permiso concedido y foco en Activar. Persistió tras recarga. El aviso de control de 05:48 UTC, con el opt-in aún activo, dejó cero entregas, intentos y nuevos eventos Push en Chrome. Tras reactivar con HTTP 200, retirar el permiso mostró Permiso bloqueado y permitió desactivar. El fixture verificó baja pendiente ante 503 y reintento. `.tmp/plan125-c6-lab/receipt.md` y `.tmp/plan125-c6-states/candidate.log`. |
| NOT-05 · recuperación y alcance | Confirmados 503 de lectura, reintento por teclado, mismo nodo vivo al reconsultar y foco en el encabezado al quedarse sin acción. Tras cerrar sesión durante un GET retenido, el contenido privado desapareció y no hubo escrituras. Negocios aparece sólo con acceso. Ir y volver conservó la suscripción y emitió cero escrituras de notificaciones o preferencias. `.tmp/plan125-c6-states/focus-refresh.log` y `.tmp/plan125-c6-scope.log`. |

## Cierre de Configuraciones C0–C6

| Corte | Recorrido acreditado |
| --- | --- |
| C0–C1 · Catálogo y Usuarios | Filtros, paginación, tarjetas, edición, rechazo de duplicado, actividad y foco. [Recibo C0–C1](nodia-client-editorial-users-20261225.md). |
| C2–C3 · Roles y Acciones | Asignaciones y traducciones, ámbitos independientes, confirmaciones, recuperación de borrador y retorno de foco. [Recibo C2–C3](nodia-client-editorial-roles-actions-20261225.md). |
| C4 · Módulos y grupos | Perspectivas, filtros, editores, iconos, reordenamiento, relectura tras conflicto y limpieza del orden. [Recibo C4](nodia-client-editorial-modules-20261225.md). |
| C5 · Proveedores de IA | Conexiones, credenciales, sesión, elección de modelo y esfuerzo, persistencia y recuperación. [Recibo C5](nodia-client-editorial-ai-providers-20261225.md). |
| C6 · Notificaciones | Secciones editoriales con nombre accesible, suscripción del dispositivo, navegación autorizada a Negocios, reintentos y foco. |

La regresión `CORE-EDITORIAL-07` comparó C5 y C6 en 24 pares de
ruta/perfil con los mismos registros. Las 144 comparaciones de geometría,
estilo y nombre accesible de la barra superior y sus portales coincidieron.
Pasaron 28 pies de editor con retorno de foco, 44 valores largos completos
y cuatro escrituras de Roles retenidas hasta un 409 simulado por build.
Tras cada rechazo se conservó el borrador y se recuperó el foco. También
pasaron el cambio y la restauración de idioma, paleta y modo.
[Suite Core](../QA/Core.md#casos). Recibos locales en
`.tmp/plan125-c6-closure/`.

El clic nativo de Web Push, teléfono físico y lector de pantalla instalado
quedan pendientes. C5 mantiene `PROV-06`, `PROV-07` y `PROV-09`
pendientes con conexiones y presupuesto de inferencia por selección. La
exclusión de rutas de C4 se acreditó en el selector y la respuesta 409 se
simuló. Una garantía global de unicidad en Server queda fuera del alcance
editorial. El primer loop de Productos es
[el listado de Negocios, §5.1](../mvp/125-nodia-client-editorial-ui.md#51-negocios).

## Rendimiento

Medianas de tres pasadas secuenciales por build y ancho en Edge, con perfil
limpio y servidor estático sin compresión. Cada celda muestra C5 / C6.
La reconsulta por teclado incluyó una espera fija de 120 ms en el fixture.
Las transferencias corresponden a Resource Timing del documento. Cero
solicitudes de terceros en esas mediciones.

| Ancho | FCP ms | LCP ms | TBT ms | CLS | Reconsulta ms | Recarga ms | Bytes | Peticiones · fuentes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 390 px | 240 / 216 | 780 / 744 | 23 / 17 | 0,023 / 0,008 | 155,8 / 155,5 | 962 / 932 | 2 237 368 / 2 282 158 | 23 · 3 / 28 · 4 |
| 1440 px | 232 / 236 | 576 / 592 | 16 / 22 | 0,001 / 0 | 145,6 / 148,6 | 932 / 925 | 2 258 332 / 2 303 122 | 24 · 4 / 30 · 6 |

FCP, LCP, TBT y CLS cumplen los umbrales locales de §6.2. El candidato
añadió 44 790 bytes en cada perfil. La transferencia de fuentes observada
en el documento fue de 29 148 bytes en móvil y 50 112 en escritorio para
ambos builds. La medición cubre el laboratorio sin puntuación Lighthouse
ni INP de campo. Datos crudos en `.tmp/plan125-c6-perf.log`.

## Pruebas técnicas y limpieza

- Con Node 24.22.2, `npm ci --install-links --prefer-offline` instaló
  500 paquetes. Pasaron TypeScript y los builds ON/OFF. Se mantuvo el
  aviso de Vite sobre chunks mayores de 500 kB.
- `npm run lint` encontró seis errores en cinco archivos de laboratorios
  anteriores bajo `nodia-client/.tmp`, fuera de Git. El lint del proyecto
  pasó con `npm run lint -- --ignore-pattern '.tmp/**'`.
  `.tmp/plan125-c6-{lint,lint-versioned}.log`.
- Pasaron 58 pruebas dirigidas de Notificaciones y PWA en nueve archivos.
  Server pasó 66 pruebas en cinco archivos de registro Push, transporte,
  entrega, agenda y alarma civil.
- La suite general pasó 4 155 de 4 158 pruebas. Tres esperas vencieron en
  vistas ajenas a C6. Faltaron «Contactos de Envases Modernos» y
  «Contactos de Proveedor Nuevo» en `ProvidersTab.test.tsx` y el indicador
  de elegibilidad OCR en `NodiaAI.test.tsx`. Las dos suites pasaron
  81 de 81 al repetirlas con un worker, con el mismo código y plazos.
  `.tmp/plan125-c6-{vitest,regression-recheck}.log`.
- El corpus validó 118 fuentes y 48 documentos. Conservó el identificador
  `35e3ad57a9c974b24edc7a6949fed360894b392fe19144fc286c21251e0ab1e2`.
- Se cerraron los perfiles del navegador y los servidores locales de QA.
  El laboratorio quedó con cero instalaciones, preferencias y sesiones
  activas. Se retiraron sus contenedores y Docker Desktop volvió al
  estado detenido. `.tmp/plan125-c6-lab/cleanup.log`.

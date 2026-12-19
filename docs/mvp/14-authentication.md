# Autenticación — implementación y operación

## URLs estables y Teacher — implementación local, 2026-11-01

La navegación actual usa `/users`, `/roles`, `/actions`, `/modules`, `/ai-providers`, `/business` (detalle `/business/:id`), `/finances-personal`, `/reservations`, `/nodia-ai` y `/nodia-teacher` (detalle `/nodia-teacher/:sessionId`). El grupo del menú no forma parte de la identidad de la ruta ni del filesystem. Los aliases anteriores sólo redirigen al destino canónico, que vuelve a comprobar su guard. APIs de dominio conservadas.

[ADR092](../architecture/decisions/ADR-092-stable-module-navigation-routes.md) y [evidencia de migración](../evidence/canonical-module-routes-20261101-r01.json) documentan el mapa explícito, respaldo/ensayo y aplicación **local** de diez enlaces preservando IDs, relaciones y permisos. La duplicidad NodiaAI anterior no se fusionó ni concedió acceso: sigue denegada por ambigüedad. Las URLs con prefijos de los cortes fechados inferiores son históricas, no destinos nuevos ejecutables.

Teacher tiene dominio propio Client/Server, módulo `/nodia-teacher`, sesiones privadas y autoridad89; no requiere módulos de chat o administración IA. El mantenedor ofrece su URL para asignación individual. [97](97-nodia-teacher-technical-contracts.md) describe los contratos; [96](96-nodia-teacher-implementation-plan.md#21-implementación-local-y-evidencia) mantiene la verificación local y los pendientes de calificación/adopción. Implementación no aprueba ni publica documentos.

> Estado: en revisión (implementación autorizada por el usuario; documento no aprobado)
> Fecha: 2026-09-12
> Decisión técnica: [ADR-004](../architecture/decisions/ADR-004-auth-sessions.md)

## Implementado

1. Client ID de Google configurado en frontend y backend. El backend valida que la credencial esté destinada a ese cliente.
2. Login de usuarios preexistentes y activos, sin altas automáticas, sin `is_allowed` y sin datos demo.
3. Access JWT propio de quince minutos persistido con usuario, avatar y `expiresAt` en el `authStore` existente.
4. Refresh rotativo de siete días en cookie HttpOnly, hash en PostgreSQL, detección de replay y revocación inmediata.
5. Renovación automática, un reintento tras 401, coordinación de peticiones y prevención de respuestas tardías tras logout.
6. Redirección a `/`, topbar con avatar, nombre/correo y menú de cerrar sesión. Logout limpia persist, contexto y caché.
7. Guard global de API y guards de rutas de cliente. Contexto de permisos obtenido para el usuario autenticado; Home sigue público.
8. Notificaciones Sileo es/en, botones bloqueados durante las peticiones y eliminación del login simulado.
9. Rate limiting integrado: login 10 intentos/minuto por IP y cuotas por usuario verificado de 300 solicitudes/minuto y 30 escrituras/minuto, conservando los límites por IP previos ([ADR-003](../architecture/decisions/ADR-003-api-rate-limiting.md)).
10. Optimización2026-10-10: GoogleOAuthProvider/GIS se montan solo en Login, con client ID configurado, locale ES/EN y reintento de script fallido con feedback traducido. El intercambio de credencial conserva su estado fuera de la frontera que se remonta; App conserva los providers de sesión/query/theme/rutas. Inicio autenticado no inserta GIS. `googleLogout` continúa compartido, sin modificar restauración/refresh/permisos. Pruebas y límites de la primera entrega en [plan37](37-web-performance-implementation-plan.md#primera-entrega-verificada--2026-10-10); OAuth real adicional y Lighthouse autenticado posterior pendientes.

## Cuándo está activa una sesión y cuándo se permite HTTP

Ajuste visual solicitado el 2026-10-11: botón oficial Google `filled_black` en oscuro/`outline` en claro y esquema `light` limitado a su iframe para eliminar el rectángulo blanco reproducido en Chromium. Botón y texto contenidos a320px mediante padding responsive de la página/tarjeta. SDK real verificado en ES/EN, claro/oscuro y320/599/600/1280px;58 regresiones de auth/sesión/guards, build/tipado/lint correctos. Cambio de tema conserva SDK/estado pendiente; no se ejecutó login real ni se alteraron credenciales, permisos o sesión. Referencia de diseño10.5; captura externa google-login-fixed.jpg. Documento conserva revisión.

Requisito confirmado por el usuario: sin sesión no se ejecutan consultas de datos; todos los endpoints de negocio exigen Bearer. El login y las operaciones necesarias para comprobar, renovar y cerrar la sesión son excepciones de control de autenticación.

En el cliente, `sessionStatus` vive solo en memoria: `anonymous`, `restoring`, `authenticated` o `unavailable`. Persistir un token no persiste la condición de autenticado. `useAuth().isSessionActive` exige estado `authenticated`, token presente, `expiresAt` futuro y ninguna renovación en curso.

1. **Visita sin token local:** Home público y login disponibles; cero peticiones automáticas a la API de Nodia, incluyendo contexto, `/auth/me` y refresh. Los recursos estáticos y el SDK de Google no son endpoints de datos de Nodia.
2. **Login exitoso:** la respuesta del backend activa la sesión y permite cargar datos con `Authorization: Bearer <token>`.
3. **Recarga con token guardado:** estado `restoring`. Si todavía no venció, se valida mediante `GET /auth/me`; si venció, se llama directamente a `POST /auth/refresh`. Un 401 de `/auth/me` permite un intento de refresh. Hasta completar la recuperación no se monta la aplicación ni se consultan datos.
4. **Sesión activa:** las seis consultas actuales (usuarios, roles, acciones, módulos, grupos y contexto) tienen `enabled` condicionado a la sesión. Axios también bloquea cualquier petición protegida sin sesión, incluidas mutaciones y refetch manual, antes de enviarla a la red.
5. **Renovación:** treinta segundos antes de vencer se renueva en segundo plano, conservando la vista mientras el JWT siga vigente. Los nuevos envíos esperan la renovación. Axios vuelve a comprobar el vencimiento por si los timers se retrasaron; nunca envía deliberadamente el token local vencido a un endpoint de negocio.
6. **Fallos:** un refresh rechazado con 401/403 limpia la sesión y la caché. Un error de red/5xx al recuperar la sesión conserva las credenciales, mantiene bloqueados los datos y muestra una opción de reintentar o cerrar sesión. Si falla la renovación anticipada pero el access token sigue vigente y validado, puede seguir usándose hasta vencer; después se bloquean los envíos.
7. **Logout:** limpia token, usuario, contexto, caché y persist. Las respuestas tardías no recuperan una sesión cerrada. Los cambios de token de otra pestaña se validan antes de habilitar datos.

En el servidor la decisión definitiva ocurre en **cada petición**: firma/issuer/audience/tipo/expiración del JWT, sesión existente no vencida ni revocada y usuario activo. El guard se registra como `APP_GUARD`, por lo que también protege automáticamente nuevos controladores. `@Public()` se reserva para métodos que deliberadamente prescinden de access Bearer, como login, refresh, logout y health (`GET /api/v1`). Refresh exige una cookie válida y logout permite revocación idempotente sin access token vigente. Swagger y el preflight CORS son infraestructura HTTP.

La sesión tiene una duración absoluta de siete días desde el login. Cada access token dura como máximo quince minutos, sin extender ese límite de siete días. Vencida o revocada la sesión del servidor, hace falta volver a iniciar sesión con Google.

Los `APP_GUARD` se registran una sola vez en `AppModule`, en orden IP → `AuthGuard` → usuario. `@Public()` no omite los límites por IP: login tiene además `@LimitLogin()`; refresh/logout comparten la cuota de escrituras por IP y no consumen login ni cuotas de usuario. Los intentos rechazados por DTO, origen o credencial cuentan para login si alcanzaron esa política. `GET /auth/me` y endpoints de negocio utilizan `request.auth.user.id` solo después de validar firma, sesión y usuario; cambiar JWT, sesión o IP no reinicia esa cuota. Los límites son configurables en `.env.example` y mantienen el contrato 429/503 y el tratamiento del cliente existente.

## Organización HTTP y sesión en el frontend

La configuración se separa en tres archivos de `nodia-client/src/config/`:

| Archivo | Responsabilidad |
|---|---|
| `axiosInstance.ts` | Fábrica `createAxiosInstance`: URL, timeout, headers, cookies y normalización de errores HTTP, incluidos 429/503. No depende del store ni ejecuta lógica de sesión. |
| `authSession.ts` | Fábrica `createAuthSession(client)`: restaurar, renovar, esperar renovaciones e instalar interceptores de Bearer, bloqueo sin sesión, reintento tras 401 y descarte de respuestas tardías. Recibe el cliente por parámetro. |
| `api.ts` | Crea `mainInstance`, instala auth y exporta `createApiInstance`, `restoreSession`, `refreshSession` y `waitForRefresh`. Todas las instancias de API comparten un solo gestor de sesión y una renovación en curso. |

Los servicios importan el cliente desde `config/api.ts`; el provider y su hook importan de ese mismo archivo las operaciones de sesión. La fábrica de transporte se utiliza únicamente al configurar clientes: usarla directamente en un servicio omitiría auth. `authSession.ts` no importa `api.ts`, evitando dependencias circulares. El interceptor de normalización HTTP se instala antes del interceptor de respuesta de auth.

```ts
// Ejemplo desde src/services/:
import { mainInstance } from "../config/api";

export const getUsers = () => mainInstance.get("/users");
```

Este refactor conserva las reglas de sesión, los guards y el contrato del backend.

## Guards de navegación y modo demo

Inicio admite visitantes y conserva el acceso a Login. Las rutas históricas
de Noticias llevan a 404 según el
[retiro del módulo](105-on-demand-tech-news.md#20-retiro-de-noticias--2026-12-12).

El candidato [DEMO-01](117-browser-demo-mode-plan.md#8-candidato-demo-01--2026-11-30)
añade una rama de presentación exclusiva de `anonymous` con `VITE_DEMO_MODE=true`.
Los destinos canónicos ofrecen navegación y vistas bloqueadas con un retorno
validado desde Login. Los componentes privados se montan después de validar
sesión y autoridad con el guard correspondiente. Con el interruptor apagado se
aplican las redirecciones descritas en esta sección.

Requisito confirmado el 2026-09-12: separar la navegación estricta de la navegación que admite demo.

| Guard | Regla | Uso actual |
|---|---|---|
| `GuardStrict` | Sesión validada y módulo asignado para el destino indicado en `modulePath` | `/tools/nodia-ai`, `/tools/reservations`, `/tools/finances-personal`, `/tools/business` y `/:id`, `/settings/users`, `/settings/roles`, `/settings/actions`, `/settings/modules`, `/settings/ai-providers` |
| `Guard` | Permite visitantes en modo demo y usuarios con sesión validada | `/` y futuros módulos públicos |
| `NoGuard` | Pantalla exclusiva para visitantes; una sesión autenticada redirige a `/` | `/login` |

`GuardStrict` carga el contexto de autorización antes de montar la página, también al entrar escribiendo la URL. Sin sesión redirige a `/login`; un usuario ordinario sin el módulo correspondiente vuelve a Inicio (`/`, con reemplazo de historial). super_admin tiene bypass de asignación conforme a la [regla confirmada89](89-module-access-and-user-data-scope.md), que sustituye el destino404 y la exigencia anterior de asignación para todos. No basta pertenecer al grupo `settings` o tener otro módulo. Se compara el destino exacto del módulo (`link`, con fallback para claves conocidas), normalizando slash final y mayúsculas; los query parameters no conceden permisos adicionales. Durante una renovación anticipada se conserva la vista ya validada, con controles inhabilitados. Un fallo inicial de contexto muestra error y reintento sin montar la página ni enviar sus consultas.

Ajuste solicitado el 2026-10-09: las nueve rutas privadas componen `BaseLayout → PageContent → GuardStrict → página`. El shell conserva topbar y navegación durante carga, error y reintento del contexto; `BaseLayout` ya no utiliza el HOC que sustituía todo el shell por un spinner. La lectura y el bloqueo corresponden al guard y, en Inicio, a su hook existente. El aviso aparece dentro de `PageContent`, debajo del topbar, con su padding responsive y sin quedar detrás del drawer fijo. Un reintento inicial mantiene el aviso y deshabilita su botón hasta terminar; un fallo de revalidación conserva la página y sus datos locales, con controles `inert`, mientras el reintento del aviso sigue accesible. Recuperar el contexto habilita la misma vista; la pérdida de asignación redirige ahora a Inicio conforme89; `/404` era el destino del corte histórico. [Restricciones visuales](07-design-constraints.md#avisos-de-autorización-bajo-el-topbar--2026-10-09).

El menú lateral y las tarjetas de Home usan únicamente el contexto de una sesión validada y omiten grupos vacíos. Usuarios ordinarios reciben sus asignaciones; super_admin recibe todo el catálogo activo, sin crear asociaciones persistentes. Roles y acciones se conservan como catálogo pero no bloquean funcionalidades. La autorización del dato pertenece al backend: un módulo no concede datos ajenos. La autorización fina de operaciones del Kanban permanece pendiente.

Al confirmar una actualización de usuario (`PUT /user/:id`), el cliente invalida la lista de usuarios y el contexto de autorización; las consultas activas vuelven a solicitar `GET /authorization/context` para la sesión actual, tanto al editar al propio usuario como a otro. El contexto recibido actualiza el menú y los guards. Un guardado rechazado no dispara esta recarga. Si falla la lectura posterior del contexto, se mantiene el éxito de la escritura y se permite reintentar la lectura, sin repetir la actualización.

`useAuth().isDemo` indica que no existe sesión local; `isSessionValid` permite conservar una vista validada durante la renovación y `isSessionActive` indica que se pueden iniciar consultas remotas. Restauración o fallo temporal de validación no se convierten en modo demo. Las páginas demo deben usar datos locales; el guard no habilita llamadas anónimas a la API ni inventa datos de demostración.

Ejemplo al registrar rutas:

```tsx
<BaseLayout>
  <GuardStrict modulePath="/settings/users"><Users /></GuardStrict>
</BaseLayout>
<Guard><PublicModule /></Guard>
```

## Contrato HTTP

Todas las rutas usan el prefijo existente `/api/v1`. Las menciones históricas a `/api/auth/*` en documentos anteriores describían rutas sin la versión.

| Método/ruta | Entrada | Respuesta |
|---|---|---|
| `POST /auth/login` | JSON `{ "provider": "google", "credential": "<ID token>" }` | `{token, expiresAt, user}` + cookie refresh |
| `POST /auth/refresh` | Cookie refresh | Nuevo access JWT y cookie rotada; misma expiración absoluta de sesión |
| `POST /auth/logout` | Cookie refresh | 204 y cookie borrada |
| `GET /auth/me` | Bearer JWT | `{id, name, email, image_url}` |
| `GET /authorization/context` | Bearer JWT | Roles, acciones y módulos del usuario validado |

`expiresAt` es Unix time en milisegundos. El JWT tiene fechas estándar en segundos. `auth/me` y contexto son recursos separados; al recargar, la validación o renovación de sesión precede a cualquier carga del contexto.

Login/refresh/logout requieren un header `Origin` autorizado, también desde Postman/curl. El navegador lo envía automáticamente. El cliente envía cookies con `withCredentials: true`.

## Configuración local

Client ID configurado:

```text
648664263695-atejjacv8uedispitjeg339ivdj9mm4b.apps.googleusercontent.com
```

En `nodia-client/.env.local`:

```dotenv
VITE_GOOGLE_CLIENT_ID=648664263695-atejjacv8uedispitjeg339ivdj9mm4b.apps.googleusercontent.com
VITE_API_URL=http://localhost:3000/api/v1
```

En `nodia-server/.env`:

```dotenv
GOOGLE_CLIENT_ID=648664263695-atejjacv8uedispitjeg339ivdj9mm4b.apps.googleusercontent.com
AUTH_JWT_SECRET=<secreto aleatorio de al menos 32 bytes>
AUTH_ALLOWED_ORIGINS=http://localhost:5174
AUTH_COOKIE_SAME_SITE=lax
AUTH_COOKIE_SECURE=false
```

Se generó un secreto local si no existía, sin incluirlo en archivos versionados ni en el chat. No se necesita Client Secret de Google para verificar ID tokens.

En Google Cloud, el cliente OAuth debe ser de tipo Web, con pantalla de consentimiento configurada y orígenes JavaScript autorizados `http://localhost` y `http://localhost:5174`. Si corresponde por su configuración de audiencia, agregar la cuenta a los usuarios de prueba. Este flujo de callback JavaScript no necesita una ruta de redirect en React.

Usar Node 24.20.0 o compatible con los `engines` del proyecto. Levantar PostgreSQL y Redis según el README de servidor, luego `npm run start:dev` en servidor y `npm run dev` en cliente. Usar `localhost` consistentemente; cambiar a `127.0.0.1` también requiere configurar ese origen.

El correo debe existir en `users` y tener `is_active=true`. Para primera vinculación automática se aceptan Gmail y Google Workspace; otros correos de cuentas Google requieren verificación adicional futura.

## QA remoto temporal con Cloudflare Quick Tunnel — 2026-10-03

Se conserva el flujo Google ID token → Nodia Server y el control de `Origin` de ADR-004. Para QA, Vite puede servir frontend y API bajo un único origen público: navegador → túnel → Vite → Nodia Server local. Gemini sigue siendo interno y solo lo consume Server.

Configuración del cliente (`.env`; también documentada en `.env.example`):

```dotenv
VITE_API_URL=/api/v1
NODIA_API_PROXY_TARGET=http://localhost:3000
```

`NODIA_API_PROXY_TARGET` configura únicamente el proxy de desarrollo de Vite; no se expone al bundle ni se usa como URL de API del navegador. El proxy conserva `/api/v1`, `Origin`, Bearer, cookies y respuestas de error. El puerto 5174 es estricto para impedir que Vite cambie silenciosamente a otro puerto mientras el túnel apunta al anterior. Se conserva COOP `same-origin-allow-popups` para el popup Google.

Secuencia:

1. Arrancar Nodia Server y el cliente con `npm run dev`; iniciar el túnel con `cloudflared tunnel --url http://localhost:5174`.
2. Copiar el origen HTTPS exacto emitido por cloudflared, sin ruta ni slash final.
3. Añadir ese origen a **Orígenes JavaScript autorizados** del cliente OAuth web en Google Cloud. El flujo usa callback JavaScript; no requiere añadir `/auth/callback` ni cambiarlo a redirects. Si la configuración de Google exige usuarios de prueba, incluir la cuenta de QA.
4. En Server, configurar `AUTH_ALLOWED_ORIGINS=http://localhost:5174,https://<host-asignado>.trycloudflare.com`, `AUTH_COOKIE_SAME_SITE=lax` y `AUTH_COOKIE_SECURE=true` para QA sobre HTTPS. El valor de host es un marcador: reemplazarlo por el real. Reiniciar Server y Vite tras modificar sus variables.
5. Confirmar que el correo de QA ya existe como usuario activo en Nodia y tiene los módulos que se desean probar. Google no crea usuarios de Nodia automáticamente.
6. Abrir el túnel y comprobar en Network que `POST /api/v1/auth/login` usa ese mismo origen público. Comprobar login, recarga, renovación y logout; no basta que cierre el popup.

Cada nuevo hostname de Quick Tunnel requiere actualizar los dos registros de origen (Google y Server). No permitir `*` ni reescribir `Origin` al de localhost para evitar el guard. Una URL absoluta a localhost falla en equipos remotos; dos túneles con dominios distintos complican las cookies de renovación. No se modifica la configuración de despliegue permanente: cuando frontend y API se desplieguen separados, `VITE_API_URL` debe ser la URL HTTPS de la API y deben revisarse los ajustes de producción existentes.

Diagnóstico: un mensaje de COOP en consola no demuestra por sí solo que falló el login. Si Google entrega `credential`, revisar la siguiente petición a Nodia. `403 auth:invalid_origin` señala la lista de orígenes; `403 auth:access_denied` señala el usuario/vínculo; fallo de red hacia localhost señala la URL de API. Si no llega a enviarse `POST /auth/login`, revisar el origen autorizado en Google y la comunicación del popup.

Hechos confirmados al revisar el entorno: cliente apuntaba a `http://localhost:3000/api/v1`, Server autorizaba solo `http://localhost:5174`, cookie local Lax sin Secure y Vite no tenía proxy de API. El usuario reprodujo `POST /api/v1/auth/login` con `403 auth:invalid_origin` desde `AuthOriginGuard`; Google sí entrega la credencial y el backend rechaza el origen. También reportó un aviso COOP de `window.postMessage`, que no impidió esa petición. Se cambia la URL local del cliente a `/api/v1`; en el `.env` local de Server se añade el origen exacto proporcionado por el usuario y se activa Secure, conservando Lax y localhost. La configuración pasa el lector real `readAuthConfig`; el proceso debe reiniciarse para cargarla. El hostname efímero no se incorpora como default en código ni en `.env.example`. Este apartado no declara el login remoto completo verificado ni aprueba el documento.

Verificación local: cuatro regresiones con un Vite real y un backend HTTP sintético comprueban ruta/body/origen del login, cookie HttpOnly/Secure y `no-store` de respuesta, cookie/Bearer de petición, propagación del rechazo 403 sin bypass de origen y COOP del HTML. La suite cliente completa pasa con 458 pruebas en 71 archivos; tipado, lint y build correctos. No se envían credenciales ni se inicia sesión contra Google en estas pruebas. En el túnel real el HTML devuelve 200 con COOP correcto y la API devuelve el mismo `403 auth:invalid_origin` que Server local para un body vacío, confirmando el transporte y la necesidad de reiniciar el proceso con la nueva lista de orígenes. No se modifica ninguna sesión ni se envía un ID token en esa comprobación.

Referencias: [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/), [Google: orígenes y COOP](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid), [Vite: proxy de desarrollo](https://vite.dev/config/server-options#server-proxy).

## Migración

En una base existente de Nodia, ejecutar desde `nodia-server`:

```sh
npm run migration:run
```

La migración `AuthSessions1789257600000` añade `users.google_sub` (único/nullable) y `auth_sessions`, sin recrear usuarios ni roles. Requiere el esquema base ya existente. Es idempotente para columnas/tablas creadas previamente por synchronize en desarrollo.

La configuración de desarrollo existente conserva `synchronize`; en producción se desactiva y se deben aplicar migraciones antes de arrancar. La migración de auth no crea el esquema histórico completo de Nodia.

## Producción

- Configurar un secreto independiente y fuerte, Client ID y lista explícita de orígenes HTTPS.
- Usar dominios del mismo sitio, por ejemplo `app.ejemplo.com` y `api.ejemplo.com`, con SameSite=Lax, cuando sea posible.
- Si frontend/API están en sitios distintos, usar `AUTH_COOKIE_SAME_SITE=none`; en producción Secure se activa obligatoriamente. Las políticas de bloqueo de cookies de terceros pueden impedir la renovación: preferir dominios del mismo sitio o proxy propio.
- Registrar el origen de producción en Google Cloud. La lista CORS del backend y Google deben coincidir con el frontend real.
- El sistema requiere PostgreSQL para validar/revocar sesiones y Redis para el rate limiting actual. Los errores 429/503 conservan el tratamiento existente.
- Implementar la purga periódica de filas vencidas según la política de retención acordada; las sesiones vencidas ya no autorizan ni renuevan.

### Portal nodia-tools.cv — 2026-12-13

El login publicado utiliza `https://166.0.112.187/api/v1`. Desde
`https://nodia-tools.cv`, el preflight llegó al API y respondió 204 sin el
origen permitido. El refresh anónimo confirmó 403 `auth:invalid_origin`.
El frontend anterior de Pages pasó el preflight y alcanzó el rechazo esperado
de sesión ausente. Se cargaron ambos orígenes exactos en
`AUTH_ALLOWED_ORIGINS` del API activo. El 16 de diciembre de 2026 se verificó
en producción un inicio nuevo con Google y la recuperación de la sesión al
recargar el portal principal.
[Activación y cierre](../../ops/production/README.md#origen-del-login-del-portal).

## Verificación

- Pruebas de casos de uso: cuentas inexistentes/inactivas, credenciales incorrectas, preservación de perfil, JWT expirado/alterado/audience incorrecta, rotación, replay y logout.
- Pruebas de cliente: intercambio de credencial, persist, redirección, loading/error, avatar, limpieza, refresh concurrente, límite absoluto de siete días, respuestas posteriores al logout, ausencia de peticiones de datos antes de validar/renovar la sesión, guards demo/estricto, acceso directo por URL y ocultación de módulos sin sesión.
- Comprobación con una instancia aislada de PostgreSQL y NestJS real, incluyendo dos renovaciones concurrentes. La frontera de Google se simula en esta prueba; no usa datos de la base de desarrollo.
- Revisión visual local del botón oficial de Google y Home público, sin errores de consola.
- Smoke HTTP real: ocho comprobaciones de guard, DTOs, rechazo de origen, CORS con credenciales y cookie borrada en logout.
- Verificación adicional del bloqueo global con NestJS/PostgreSQL aislados: 50 operaciones protegidas, cada una sin token y con token inválido (100 rechazos 401); 12 rutas GET con Bearer válido responden 200. Sesiones inexistentes, vencidas y revocadas rechazadas; excepciones públicas de auth verificadas. Base temporal eliminada.
- Resultado: 196 pruebas del cliente y 73 del backend pasando; typecheck/build y lint sin errores. El refactor de configuración HTTP añade comprobaciones de renovación compartida y bloqueo anónimo en clientes derivados; se conserva la verificación previa del backend, que no cambia en este refactor. Persisten ocho advertencias previas de hooks en pantallas administrativas y el aviso de tamaño de bundle.
- La prueba de acceso con una cuenta real se completó en producción el 16 de diciembre. [Cierre del portal](#portal-nodia-toolscv--2026-12-13).

## Alcance futuro

Para email/password u otro proveedor se agrega su verificador/caso de uso y se reutiliza `CreateSessionUseCase`. Contraseñas requerirán hashing, verificación, recuperación y sus políticas; no se agrega ese mecanismo por adelantado.

La autorización fina descrita en la entrega original debe interpretarse según la [política confirmada el 2026-10-03](19-prelaunch-review.md#revisión-actualizada-de-nodia-server--2026-10-03): administración sin restricciones por acción y acceso global a productos/facturas/archivos, manteniendo sesión obligatoria.

## Incidencia de análisis desde Negocios — 2026-10-06

`GET /api/v1/invoices/verify-ia-providers` y `POST /api/v1/invoices/analyze` conservaban `RequireAction('invoice:analyze')` y devolvían 403 a usuarios sin esa acción, aunque pudieran entrar al módulo de Negocios. Se retira esa exigencia de ambos handlers, incluidos aliases singular/plural y `verify-ia-provider`, conforme a la política vigente. Se conservan autenticación global, validación de entradas/archivos y comprobaciones de configuración IA.

`npm run test:invoice-access:integration` verifica el pipeline HTTP compilado con AuthGuard, AuthenticateRequestUseCase y ActionPermissionGuard reales: usuario sin acciones obtiene 200 en verificación y alcanza el caso de uso de análisis; archivo ausente y UUID inválido generan 400; solicitudes anónimas/sesiones revocadas generan 401. Una ruta de control con permiso explícito sigue devolviendo 403: el guard global no fue deshabilitado. Solo fronteras de token/sesión/persistencia sintéticas; sin Google, DB configurada ni inferencias. Server: 598 pruebas en 98 archivos, build/lint correctos con siete avisos históricos. Reinicio del proceso sin watch y smoke con sesión real pendientes.

## Presentación de la validación inicial — 2026-11-28

**Validando tu sesión** y **Comprobando acceso al módulo** reutilizan el
panel de estado de Nodia. Cada espera anuncia su mensaje en la región
de estado accesible. La animación del indicador respeta la preferencia
de movimiento reducido. La sesión y el acceso mantienen sus
comprobaciones y la recuperación ya prevista cuando se produce un fallo.

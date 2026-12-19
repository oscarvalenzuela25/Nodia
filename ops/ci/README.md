# CI/CD del monorepo: validar y entregar artefactos

Estado de esta entrega: código preparado y probado localmente en `development`;
primera ejecución real de Actions y publicación mediante este circuito pendientes.

CI comprueba el código y construye cada componente una sola vez. En push a
`master`, primero consulta las versiones desplegadas usando los secretos de
Cloudflare y SSH del environment `production`, en pasos separados. Amplia la
selección según el backlog real y prepara los artefactos necesarios. Los jobs de
build/tests no reciben esos secretos. CD está implementado, pero esta entrega
permanece local en `development`: no se ejecutó una entrega real desde GitHub.
PostgreSQL, R2 y claves privadas de Google/proveedores IA permanecen en el VPS.

El diseño y los pendientes del despliegue se mantienen en
[plan99](../../docs/mvp/99-production-deployment-and-cicd-plan.md). Esta guía no
aprueba el ADR097 ni da por aceptadas todas las funcionalidades del producto.

## Mantenimiento de dependencias

Dependabot comprueba npm, pip, Cargo y GitHub Actions los lunes a las 09:00
de Santiago. Los PR apuntan a `development`, la rama predeterminada, y pasan
los checks de esa rama antes de promoverse a `master`.

- Los tipos de Node siguen la versión mayor del runtime. TypeScript permanece
  en la versión compatible con el compilador de Nest y el parser de ESLint.
- Codex CLI y el SDK nativo de Teacher se actualizan juntos con sus pines y
  pruebas de calificación. Antigravity también se actualiza por su flujo de
  calificación. Consultar los [controles de proveedores](../../docs/mvp/91-ai-provider-onboarding-verification.md).
- `blake3-wasm` permanece en 2.1.5 porque 3.0.0 depende de
  `@c4312/blake3-internal@2.1.7`, que npm no puede resolver.

## Cuándo se ejecuta

La configuración ejecutable está en [ci.yml](../../.github/workflows/ci.yml):

- PR dirigidas a `development` o `master`.
- Push a `development` o `master`, para comprobar el commit integrado.
- Ejecución manual mediante `workflow_dispatch`.

Las únicas ramas de integración y producción son `development` y `master`,
según la aclaración del usuario del 2026-11-12; no se utiliza `develop`.
Las ramas feature no lanzan además un circuito de push: su PR realiza
esa validación. La rama actual `development` sí ejecuta CI al subir cambios,
y el futuro push final a master también se comprueba porque su SHA integrado
puede diferir del evaluado en una PR.

Hay además un workflow manual de **lectura** separado:
[Check production Pages access](../../.github/workflows/check-production-pages.yml).
Consulta el proyecto existente usando el entorno production; no construye ni
publica. Está documentado en [preparación de Pages](#preflight-manual-de-cloudflare-pages).
El segundo preflight manual es [Check production VPS access](../../.github/workflows/check-production-vps.yml),
que verifica únicamente SSH y la identidad restringida, sin actualizar procesos.

Los cambios de esta entrega se dejan en el checkout `development` por
instrucción del usuario. No se fusionan con master ni se publica una versión.

El evento no se filtra por paths. Así también una PR documental produce el
check estable **CI**, en vez de dejarlo esperando por un workflow omitido.
Una ejecución CI antigua de la misma PR/ref puede cancelarse al sustituirse;
esta política no autoriza cancelar una futura migración o entrega productiva.

## QA del candidato comercial de Ecommerce

El job `ecommerce-commercial` exige las compilaciones de Market, Server y
la vitrina del mismo SHA y ejecución. Descarga esas tres salidas y usa
las dependencias bloqueadas de cada paquete. El recorrido usa Chromium,
PostgreSQL descartable y el simulador de Fintoc para ambas tiendas.
El check requerido **CI** falla si se omite ese job cuando está seleccionado.

Los cambios del panel de Negocios, los contratos comerciales, la vitrina
y el laboratorio seleccionan esta comprobación. La selección adicional
construye las dependencias de QA. Los paquetes de despliegue siguen la
selección de Client y Server y la vista previa de catálogo conserva
su condición de publicación. El laboratorio mantiene sus peticiones
dentro de loopback, incluso cuando la compilación de Market configura
una API pública.

CI sella el SSR en `ecommerce-commercial-ssr-<sha>-<run>-<intento>`
al terminar el build de la vitrina. Staging descarga por ID los
tres artefactos de un solo intento y verifica su digest. Un reintento
de staging puede usar el mismo trío de productores. Si se mezclan
intentos, la comprobación falla y se deben volver a ejecutar los tres
builds juntos. El job ensaya primero el avance de esquema desde F1.1
en PostgreSQL desechable.

Verificar el paquete con `ecommerce-commercial-artifact.mjs verify`
antes de instalar las dependencias del lockfile. El recorrido toma
el directorio `app` del paquete mediante `EC20_STOREFRONT_DIR`. Tras la
ejecución, el verificador usa `--installed` para comprobar el árbol
sellado y el job guarda el recibo de staging. La modalidad local usa
`pack-lab` y `verify-lab`, y sus manifiestos quedan identificados
como candidatos de worktree.
[Recibo y comandos de EC-F1-20](../../docs/evidence/ecommerce-f1-20-commercial-staging-20261212.md).

Para repetir el recorrido base, compilar los tres paquetes, instalar
Playwright y ejecutar desde la raíz con Docker y OpenSSL disponibles.

```sh
npm ci --prefix ops/lab/ecommerce --ignore-scripts --no-audit --no-fund
npm exec --prefix ops/lab/ecommerce -- playwright install --with-deps chromium
PW_CHANNEL=chromium node ops/lab/ecommerce/commercial-candidate.browser.mjs
```

## Preview de Nodia Ecommerce en Cloudflare Pages

[CI](../../.github/workflows/ci.yml) prepara el catálogo sintético con
PostgreSQL descartable a partir de Server y la vitrina ya compilados.
Publica un artefacto exclusivo de preview, con manifiesto de rutas y
bytes, SHA-256 del build, commit y número de intento. El paquete contiene
sólo archivos estáticos, incluye el marcador público `ecommerce-build.json`
y queda excluido del CD de Client y del delivery de producción.

El [CD de preview](../../.github/workflows/ecommerce-pages-preview.yml)
se dispara al terminar con éxito el CI de un push a `development`.
También se puede ejecutar manualmente sobre `development` con el ID de
run e intento exactos. Verifica que el SHA siga vigente y que GitHub
entregue el artefacto exacto del run con su digest. El job de publicación
usa el environment `ecommerce-pages-preview` restringido a `development`.
Configurar allí la variable `CLOUDFLARE_ACCOUNT_ID` y un secreto
`CLOUDFLARE_API_TOKEN` independiente con permiso Account / Cloudflare
Pages / Edit en la cuenta del piloto. Las credenciales se usan sólo en
Direct Upload, sin incluirlas en el build ni en el artefacto.
[Configuración oficial de Direct Upload](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/).

El destino fijo es el proyecto existente `nodia-ecommerce-pilot`, rama
`ec-f1-20-preview`. El proceso comprueba que `piloto` sea producción y
conserva un recibo con las observaciones de producción antes y después.
Valida el despliegue inmutable de preview por HTTPS, `noindex`, bytes
del paquete y estado 404. Para operar antes de integrar el workflow, se
puede descargar el artefacto verificado de CI y usar la misma herramienta
con acceso local autorizado al proyecto.

```sh
npm ci --prefix ops/ci/ecommerce-pages-tools --ignore-scripts --no-audit --no-fund
node ops/ci/ecommerce-pages-preview.mjs <artefacto> <sha> <run> <intento> <recibo.json>
```

Conservar el recibo ante un resultado incierto. La herramienta observa
los despliegues existentes y compara el marcador exacto antes de una
escritura. Si un envío anterior puede haberse aplicado, reconcilia con
el mismo recibo sin volver a enviar. El catálogo real se habilita en
[EC-F1-21](../../docs/features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-21--habilitar-las-tiendas-del-piloto).

### Vitrinas de referencia en Pages preview

EC-F1-21E entrega un paquete SSR de referencia al alias
`ec-f1-21e-reference.nodia-ecommerce-pilot.pages.dev`. Este carril usa el
mismo build de Ecommerce y prueba demo, vitrina privada y escenarios.
`npm run test:build` valida su Worker en el job Ecommerce de CI.

Compilar Ecommerce y generar el paquete en un directorio nuevo dentro
de `.tmp/`. Pasar el origen exacto de Client de ensayo. Configurar el
Client de esa misma ronda con
`VITE_ECOMMERCE_DEMO_ORIGIN=https://ec-f1-21e-reference.nodia-ecommerce-pilot.pages.dev`.
Client y Server pueden usar loopback con datos sintéticos.

```sh
npm --prefix nodia-ecommerce run build
node nodia-ecommerce/runtime/reference-pages-snapshot.mjs .tmp/reference-pages-preview http://market.ecommerce-lab.localhost:43241
```

El paquete sólo incluye assets versionados, el Worker y su configuración
de rutas, cabeceras y marcador de build. El Worker recibe el origen de
Client en compilación. No requiere bindings privados de Server.
Las solicitudes de catálogo o medios se autentican en Client y los
datos visibles llegan al iframe por el canal entre orígenes.

Verificar con Wrangler el proyecto Direct Upload `nodia-ecommerce-pilot`
y la rama productiva `piloto` antes de publicar. Registrar su ID y
el hash de Inicio de `ecommerce.nodia-tools.cv`. Subir el paquete
autocontenido con `--no-bundle` sólo a `ec-f1-21e-reference`. Conservar
el recibo y verificar el marcador exacto tanto en el alias como por
hash. El despliegue por hash atestigua la entrega. Los visores abren
desde el alias exacto. Ante un recibo incierto, comparar primero el
marcador y los despliegues de esa rama antes de otro envío.
[Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/#deploying-prebuilt-assets) ·
[Modo avanzado](https://developers.cloudflare.com/pages/functions/advanced-mode/) ·
[Alias de preview](https://developers.cloudflare.com/pages/configuration/preview-deployments/#preview-aliases).

Ejecutar la suite de referencia. Para la CPU, tomar telemetría de
Cloudflare e identificar el despliegue o el script de preview y la
ventana. Guardar muestra, cuantiles, errores y alcance de la medición.
Registrar por separado duración e intervalo HTTP. Comparar el ID
productivo y el hash de Inicio al cerrar. Conservar las compras
bloqueadas y el corte estable en pausa.
[Suite EC-F1-21E](../../docs/QA/nodiaEcommerce.md#las-dos-vitrinas-en-pages-preview--ec-f1-21e) ·
[Métricas de Pages Functions](https://developers.cloudflare.com/pages/functions/metrics/) ·
[Tail de un despliegue](https://developers.cloudflare.com/pages/functions/debugging-and-logging/).

### Revisiones de Market en preview

El [conector](ecommerce-market-pages.mjs) lee las revisiones del catálogo
publicado en Server. El exportador usa el mismo render de la vitrina y
reutiliza los archivos de las rutas que siguen vigentes. Cuando la
revisión cambia, entrega el paquete a Pages incluso si el ciclo anterior
ya fue acusado por el origen SSR.

La ronda admite las ramas `ec-f1-21-naranjo` y `ec-f1-21-bruma`. Preparar
cada tienda en PostgreSQL descartable con el alias de esa rama como
host canónico. El archivo privado de configuración identifica el
`sourceSha` del candidato compilado y una lista `shops` con el
`branch` y el `storeId` exacto de cada tienda.

Suministrar `NODIA_STOREFRONT_SERVER_ORIGIN` de loopback,
`NODIA_STOREFRONT_INTERNAL_TOKEN` y las credenciales
`CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_API_TOKEN` al proceso. El
bootstrap de la tienda debe devolver `acceptsNewOrders=false` antes
y después del export.

Con la vitrina compilada, instalar el Wrangler fijado que usa el
CD de preview. Conservar el directorio de entrega y sus paquetes al
reiniciar el proceso.

```sh
npm ci --prefix ops/ci/ecommerce-pages-tools --ignore-scripts --no-audit --no-fund
node ops/ci/ecommerce-market-pages.mjs <config.json> <directorio-privado-de-entrega>
```

Usar un directorio privado por ronda y conservarlo si hace falta
reconciliar una solicitud. Cada rama guarda `receipt.json` con la
revisión actual, el ID y URL de Pages, el hash del marcador y las
versiones pendientes o retiradas. El navegador puede comprobar
`/ecommerce-market-revision.json` en el alias y en el hash del
despliegue. El marcador contiene datos de revisión y el estado de
compras.

El directorio de entrega admite un proceso a la vez. En Windows se puede
crear `stop.requested` en ese directorio para detenerlo entre ciclos
y liberar su archivo de bloqueo. Si se pierde la respuesta de Pages,
el conector busca el marcador exacto de la solicitud registrada y
conserva la revisión pendiente hasta confirmarla.

Para mantener vigentes sólo las URLs de cada revisión de prueba, el
conector espera que el alias sirva el sucesor. Después retira los
despliegues anteriores registrados por ese mismo proceso, con la rama
y la identidad exactas. Comprueba la ausencia en Pages y por HTTPS
sin forzar la eliminación de aliases. Para cada ficha o medio retirado,
el exportador incluye en `_redirects` la URL exacta y un redireccionamiento
`302` a una ruta del mismo host que responde `404`. El recibo conserva
el estado `retiring` hasta comprobar la ausencia en el alias, el hash
vigente y los históricos que publicaron esas rutas. Si una ruta se
publica de nuevo, se verifica el hash de sus bytes públicos.
El recibo conserva el ID productivo y el hash de Inicio observados
antes y después. [Retiro de previews en Pages](https://developers.cloudflare.com/pages/configuration/preview-deployments/#delete-preview-deployments) ·
[Reglas estáticas de Pages](https://developers.cloudflare.com/pages/configuration/redirects/).

Esta entrega por revisión califica únicamente las dos tiendas del
laboratorio en preview. El HTML y los derivados salen de la proyección
pública de cada tienda. El catálogo del dominio estable requiere su
propio corte por comercio autorizado.

### Corte estable del catálogo de Ecommerce

El [comando de corte](ecommerce-stable-pages.mjs) usa
`ecommerce.nodia-tools.cv` en el proyecto `nodia-ecommerce-pilot`
y su rama `piloto`. El preflight comprueba el despliegue y los bytes
de Inicio desde el subdominio, la compatibilidad de Functions, los
bindings de origen y la ausencia de carrito y checkout. Se ejecuta
con credenciales de Pages de lectura. El primer corte lee el sitemap
previo tanto si usa el subdominio como si usa el host original de
Pages. El nuevo paquete usa el subdominio en canónicos y sitemap.

```sh
node ops/ci/ecommerce-stable-pages.mjs preflight
```

Después de confirmar el negocio y los SKUs, registrar en un JSON
privado el `host` confirmado, `businessId`, `storeId`, `sourceSha`
del build de la vitrina y `skuProductIds` con los IDs de producto de
Market correspondientes a los SKUs autorizados. El proceso necesita
el origen y credencial del renderer y una sesión de operador para
lectura de la ficha y la publicación. El directorio de entrega debe
ser nuevo y privado. La preparación guarda el paquete y recibo
locales. El contrato de aprobación se coteja con las variantes
efectivamente visibles y con la versión publicada de cada ficha.
Instalar las dependencias fijadas de la vitrina antes de preparar.
El comando comprueba que el checkout coincide con `sourceSha` y
compila ese árbol para la entrega.

```sh
node ops/ci/ecommerce-stable-pages.mjs prepare <aprobación.json> <directorio-privado>
```

Para el corte, Operación vigila que la API y los bindings de
producción del proyecto compartan `NODIA_STOREFRONT_INTERNAL_TOKEN`.
El binding `NODIA_STOREFRONT_SERVER_ORIGIN` requiere un hostname
HTTPS resoluble del backend. El preflight bloquea una IP literal como
destino de `fetch` de Workers. El comando de publicación verifica los bindings,
el sello del paquete, el conjunto aprobado y la revisión aún vigente.
Suministrar las credenciales de Pages con permiso de escritura sólo
en este paso. El operador usa `--apply` tras la confirmación del
negocio y los SKUs. Una respuesta remota incierta se concilia con
el recibo existente antes de considerar otro envío.
Ejecutar la promoción desde una sola estación de operación. El
bloqueo local serializa el host entre directorios de entrega.

```sh
npm ci --prefix ops/ci/pages-assets --ignore-scripts --no-audit --no-fund
node ops/ci/ecommerce-stable-pages.mjs publish <aprobación.json> <directorio-privado> --apply
```

Inicio, fichas canónicas, categorías, imágenes y sitemap se sirven
desde el paquete preparado. La Function atiende búsquedas y
consultas de variante y paginación con la misma revisión de Server.
La comprobación pública coteja los bytes sellados y las URL de
retiro en el alias, el hash nuevo y los hashes históricos de este
carril. Una URL histórica que sigue sirviendo contenido deja el
retiro pendiente de verificación.
Construir el ensayo con `createStablePagesSnapshot` en modo
`preview` y una tienda sintética como autoridad del hostname en
la base aislada. Subirlo por Direct Upload en una rama distinta
de `piloto`. Probar consultas dinámicas en la URL inmutable del
preview con los bindings de prueba y verificar `noindex`.
Comprobar latencia, CPU por invocación y errores `1102` antes de
mover el dominio estable.
[Recibo del ensayo del subdominio](../../docs/evidence/ecommerce-f1-21-custom-domain-preview-20261211.md).
[Límites de Workers](https://developers.cloudflare.com/workers/platform/limits/#cpu-time) ·
[Subsolicitudes a orígenes en Workers](https://developers.cloudflare.com/workers/platform/known-issues/#fetch-to-ip-addresses) ·
[API de entrega de Pages](https://developers.cloudflare.com/api/pages/deployments/methods/create/) ·
[Validación del piloto](../../docs/features/nodia-ecommerce/implementation/verification-and-rollout.md#preparación-del-corte-estable-del-catálogo).

## Cómo decide qué comprobar

El detector calcula el cambio y sus dependencias. Sus salidas son booleanos
explícitos (`client`, `server`, `ecommerce`, `ecommerce_commercial`, `nodia_db`,
`python`, `native`, `contracts`, `docs`, `ci` y `docs_only`). El detector de
entrega añade `nodia_db_candidate` para empaquetar cambios publicables.

| Cambio | Criterio de validación |
| --- | --- |
| Client | Lint, build con TypeScript y pruebas del frontend |
| Nodia DB | Tipos, lint, pruebas, build y manifiesto offline. El paquete de preferencias activa también Client. [Entrega de Pages](nodia-db/README.md) |
| Server/API/Worker | Lint, build completo, pruebas y contratos compilados pertinentes |
| Python | Pruebas offline del microservicio y sus dependencias compartidas |
| Host nativo | Checks de Rust cuando cambien sus fuentes o contratos |
| Conocimiento/políticas/contratos compartidos | Validación de sus consumidores; pueden requerir Server aunque estén en `docs` |
| Prosa exclusivamente administrativa | Checks ligeros de `changes` y resultado final `CI`, sin los builds de componentes |
| CI o clasificación incierta | Validación conservadora; no aceptar un resultado vacío como éxito |

Un renombre o borrado también es un cambio. Un diff ausente o incompleto, una
salida inválida o un path que no tenga clasificación segura no permiten
concluir que no hay trabajo. El detector debe fallar o ampliar las comprobaciones.

El agregador **CI** corre con `always()` y depende del detector y los jobs de
validación. Rechaza fallos y cancelaciones; sólo acepta un job `skipped` cuando
las salidas válidas del detector demuestran que no era aplicable. No convierte
en verde un error del detector ni una prueba omitida indebidamente.

## Qué instala y ejecuta el workflow

Los once jobs de la tabla usan **Ubuntu 24.04 estándar hospedado por GitHub**.
La salida `contracts` selecciona Server. Un cambio exclusivamente documental
pasa por los checks ligeros y el agregador final.
Modificar `.github` u `ops/ci`, incluida esta guía, selecciona todos los checks.

| Job | Instalación | Comandos efectivos de validación |
| --- | --- | --- |
| `production-baselines` | Solo push master, environment production | GET de Pages y SSH `status`; exporta SHA publicos y cambio de configuracion publica |
| `changes` | Python 3.12 y Node 24.22.2; actionlint 1.7.12 descargado y comprobado por SHA-256 | `node --test ops/ci/*.test.mjs`, tests puros del updater Node/Python, actionlint, detector sobre el diff completo y `git diff --check` |
| `production-client-config` | Sin checkout ni dependencias de la app | Sólo push master con Client seleccionado: valida/exporta VITE_API_URL y VITE_GOOGLE_CLIENT_ID públicos |
| `client` | Node 24.22.2; `npm ci --install-links --no-audit --no-fund` | Lint, build y paquete Client cuando corresponde |
| `client-unit` | Mismo checkout, lockfile y configuración de Client | Dos tareas paralelas de Vitest con `--shard=1/2` y `--shard=2/2`, cada una con `--maxWorkers=2` |
| `server` | Node 24.22.2; `npm ci --include=optional --no-audit --no-fund` | `context:prepare`, lint, build, lectores offline e integración en PostgreSQL desechable |
| `server-unit` | Mismo checkout y lockfile de Server; `npm run prepare:chat` | Suite Vitest completa en un runner independiente con `--maxWorkers=2` |
| `ecommerce` | Node 24.22.2, dependencias bloqueadas de la vitrina | TypeScript, lint, pruebas del paquete, build y pruebas del runtime |
| `ecommerce-commercial` | Node 24.22.2, dependencias bloqueadas, Chromium y builds del mismo run | Pruebas de enrutamiento local y recorrido comercial con PostgreSQL, dos tiendas y Fintoc simulado |
| `nodia_db` | Node 24.22.2; `npm ci --install-links --no-audit --no-fund` en Nodia DB | TypeScript, lint, pruebas, build, verificación offline y paquete estático cuando corresponde |
| `python` | Python 3.12; `python -m pip install -r requirements.txt` | `python -m pip check` y `python run_tests.py` |
| `native` | Prerrequisitos Linux y Rust 1.95.0 | `cargo fetch --locked` y `cargo test --locked --offline`, con feature SDK predeterminada |
| `ci` | Node 24.22.2 | `node ops/ci/check-results.mjs` sobre resultados y selección de los jobs |

En PR a `master`, el job `changes` exige que la rama de origen sea
`development` en el mismo repositorio. El check requerido `CI` refleja
ese resultado.

El job Server ejecuta [run-server-checks.sh](run-server-checks.sh) directamente
sobre `dist`: verifica API/worker y assets compilados; ejecuta 13 archivos MJS de
contratos offline mediante Node con concurrencia máxima dos; después comprueba
contratos y conocimiento con sus scripts lectores. No usa sus wrappers npm que
recompilan. La lista exacta mantenida está en ese script, no en una segunda lista
copiada aquí.

Luego `node test/database-setup.integration.mjs` usa Docker y PostgreSQL 16
descartable, con puerto loopback y configuración sintética. Comprueba instalación
del esquema y bootstrap Core con casos de repetición/errores; no conecta a la
base de Northflank. La llamada directa evita otro build. La cobertura de esta
fixture no equivale a restaurar un backup productivo ni a probar todas las
integraciones de la aplicación.

Python instala su aislamiento de tests **antes del discovery** mediante
`run_tests.py`; no sustituirlo por un discovery que importe primero las fronteras
reales. Native compila la feature SDK predeterminada y ejecuta los tests del host
contra fixtures locales, incluido Wiremock, sin cuentas ni inferencias remotas.
Rustfmt y Clippy se instalan como componentes del toolchain; este workflow no
los invoca como checks adicionales.

Native instala `pkg-config`, `libssl-dev`, `clang`, `cmake`, `make` y
`protobuf-compiler`; fija `CARGO_BUILD_JOBS=1`, sin compilación incremental y sin
debug de desarrollo. El primer build puede necesitar descargar/compilar muchas
dependencias; no hay una duración garantizada. `cargo fetch` permite descargar
las dependencias fijadas; `--offline` en el test evita nuevas resoluciones de
Cargo durante esa ejecución, no afirma ausencia de todo tráfico de instalación.

## Duración observada — 2026-12-19

En [#264](https://github.com/oscarvalenzuela25/Nodia/pull/264) pasaron 60m54s
desde la apertura del PR de la funcionalidad hasta el fin del CD. La CI del
PR hacia development tomó 16m06s, la promoción a master 16m27s, la CI del
push a master 19m y el CD 7m53s. En
[#266](https://github.com/oscarvalenzuela25/Nodia/pull/266), medidos desde
la apertura de la promoción, transcurrieron 31m10s. Su CI del push tomó
17m15s y el CD 1m43s. El paso más largo de Client fue Vitest, con 12m27s.
El checkout de ese job tomó 3s.
[CI #264](https://github.com/oscarvalenzuela25/Nodia/actions/runs/50433863886) ·
[CD #264](https://github.com/oscarvalenzuela25/Nodia/actions/runs/50435738989) ·
[CI #266](https://github.com/oscarvalenzuela25/Nodia/actions/runs/50442459778) ·
[CD #266](https://github.com/oscarvalenzuela25/Nodia/actions/runs/50444105772).

`ERRORES.md` tiene tratamiento documental como el README raíz. Las dependencias
registradas conservan sus comprobaciones. Las evidencias de aprobaciones y las
fichas consumidas por el build siguen seleccionando los checks correspondientes.

## Tipos, build, lint y pruebas son comprobaciones distintas

Se fija **Node 24.22.2** y se instalan dependencias con `npm ci`, usando los
lockfiles independientes del Client y Server. El checkout conserva el monorepo
completo: el build del Server también consume conocimiento y políticas de docs.

### Client

`npm run build` ejecuta `tsc -b && vite build`. El chequeo TypeScript cubre los
archivos de `src`, incluidos sus tests, y `vite.config.ts`, según los proyectos
referenciados por su tsconfig. `npm run typecheck` ejecuta ese mismo `tsc -b`.

Por eso esta CI conserva **un único chequeo TypeScript dentro del build** por
ejecución del componente; no añade una segunda línea que repita `typecheck`.
Vite por sí solo no sustituye a TypeScript. Lint y Vitest se ejecutan aparte.

### Server

`npm run build` ejecuta los preparadores de políticas, Nest/TypeScript y la
generación de conocimiento/contexto. Nest usa el proyecto `tsconfig.build.json`:
comprueba tipos de producción y excluye `**/*spec.ts` y `test`.

El workflow prepara primero los assets source de conocimiento/contexto que un
checkout limpio no incluye, ejecuta lint y después el build completo. El build
se ejecuta una vez. Los lectores y pruebas Node que consumen `dist`
deben reutilizar ese resultado; no invocar por cada lector un wrapper npm que
vuelva a compilar. La comprobación de assets valida el artefacto final tras
el build completo. No demuestra por separado que Nest copiara originalmente
cada asset: el generador de contexto del propio build puede completar archivos.

**Límite explícito:** las pruebas runtime del Server no acreditan el tipado
estático completo de sus mocks/specs. Vitest transpila y ejecuta; su configuración
actual no habilita typecheck. Oxlint tampoco sustituye al compilador. No se
presenta el build de producción como prueba de tipos de todos los fixtures.
Añadir ese gate exige evaluar los errores reales y conservar sus garantías,
sin excluir tests para fabricar un resultado verde.

### Recursos y aislamiento

La CI ejecuta las unitarias en paralelo con lint, build e integraciones.
El check `CI` exige el resultado agregado de los dos shards de Client y el
resultado de Server cuando sus componentes están seleccionados. El staging
comercial consume los builds del mismo SHA e intento. Los flujos de publicación
requieren que concluya con éxito la ejecución completa de CI.

Las suites Vitest usan **dos workers como máximo**. Los dos builds Node fijan
`--max-old-space-size=4096` sólo en su etapa de compilación; ese valor es un
límite del heap del proceso, no una medición del consumo total del runner.
Limitar concurrencia no
quita tests, no cambia assertions ni autoriza ampliar timeouts para ocultar
fallos. No ejecutar una suite completa y otra compilación pesada simultáneamente
en el mismo runner. Jobs separados pueden usar runners independientes.

El entorno CI es sintético/offline para las fronteras externas. Un build verde,
un catálogo válido o un test con proveedor simulado no acreditan inferencia real,
login Google, disponibilidad productiva ni calificación de modalidades IA.

## Costos, caché y almacenamiento

El repositorio actual es público. Según la documentación consultada el
2026-11-12, los **standard GitHub-hosted runners de repositorios públicos son
gratuitos** y no reducen el included compute usage. Los larger runners tienen
facturación incluso en repositorios públicos; esta fase utiliza Linux estándar.
[Fuente oficial de facturación](https://docs.github.com/en/billing/concepts/product-billing/github-actions).

La primera CI no sube artefactos de build. La caché npm utiliza los lockfiles
para reutilizar descargas; pip utiliza `requirements.txt`. Native conserva
registry, dependencias Git y `target`, con clave ligada a Cargo.lock/toolchain.
No se cachean `.env`, credenciales, perfiles IA ni datos de la aplicación.
Caché y artefactos tienen controles de almacenamiento propios:
el costo del runner no permite asumir almacenamiento ilimitado.
[Almacenamiento de Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions#how-storage-billing-works).

No se afirma una bolsa fija de «2000 minutos» para cuentas privadas ni un saldo
disponible: los planes y el modelo de compute pueden cambiar. Esta sesión no
consultó el consumo privado de facturación mediante el conector. El titular
puede comprobar su cuenta en **Settings → Billing & Licensing → Usage** o la
pantalla equivalente disponible para su plan, y revisar sus presupuestos.
[Resumen de facturación personal](https://github.com/settings/billing).

## Cómo leer un resultado

Abrir la ejecución en la pestaña **Actions**, revisar el detector, los jobs
aplicables y finalmente **CI**. Un fallo de instalación, lint, build o tests
sigue siendo un fallo: no activar `continue-on-error`, quitar checks o consumir
servicios productivos para ocultarlo.

La primera ejecución auxiliar de GitHub comprobó herramientas, ambos builds y
los jobs Python/Rust. Terminó roja por expectativas históricas y de locale de
las pruebas, corregidas y verificadas localmente; no se presenta ese run como
verde. [Evidencia por alcance](../../docs/evidence/production-ci-20261112-r01.json).
El workflow corregido queda sin commit en development: su ejecución integral con
los cambios pendientes se confirmará al subir ese SHA. Las protecciones del
check requerido, CD, secretos de despliegue y publicación por componentes se
implementarán en otra fase.

## Preflight manual de Cloudflare Pages

El usuario reporta configurados en el entorno GitHub `production`:

| Tipo | Nombre |
| --- | --- |
| Secret | `CLOUDFLARE_API_TOKEN` |
| Variable | `CLOUDFLARE_ACCOUNT_ID` |
| Variable | `CLOUDFLARE_PAGES_PROJECT_NAME` = `nodia` |

El valor del token no es legible desde esta sesión ni se copió al repositorio.
El workflow `check-production-pages.yml` acepta únicamente una ejecución manual
desde master y referencia production. El entorno debe restringirse también a
la rama master. Los archivos siguen sin commit en development: **no está disponible
todavía para ejecutarlo** y no se cambia master para realizar esta prueba.

Cuando el usuario haya integrado los archivos correspondientes, el workflow debe
existir en la rama predeterminada de GitHub para mostrar Run workflow y estar
también en master. Abrir Actions → Check production Pages access → Run workflow,
seleccionar master y ejecutar. No seleccionar development ni relajar production.

El helper hace un solo GET HTTPS al endpoint oficial del proyecto, con timeout
de15s, sin seguir redirects ni reintentar. Requiere el proyecto registrado nodia,
subdominio nodia-1ge.pages.dev, producción master e integración GitHub con
autodeploy productivo desactivado y previews none. Datos ausentes/desconocidos
fallan; no se tratan como false. Si el proveedor cambia su contrato, revisar
el diagnóstico y la documentación antes de actualizar esas condiciones.

Imprime únicamente un resultado permitido con booleanos/códigos seguros. No
imprime la respuesta API, que puede contener env_vars, mensajes remotos, token
ni stacks. Tampoco publica artefactos de diagnóstico con esa respuesta.

`read_access_verified` acredita acceso de lectura y coincidencia de configuración.
**No acredita Pages Edit/escritura, upload ni despliegue exitoso**: Pages Read también
puede permitir ese GET. Un fallo tampoco cambia permisos, proyecto o publicación.
La prueba remota sigue pendiente, sin inferir éxito de los fixtures locales.

Checks locales: `node --test ops/ci/*.test.mjs` (incluye los siete casos del
comprobador) y actionlint sobre ambos workflows. El propio CI ahora valida todos
los YAML y conserva TypeScript sólo en el build de cada componente.

Antes de conectar CD también se necesitan variables públicas del build:
`VITE_API_URL=https://166.0.112.187/api/v1` y `VITE_GOOGLE_CLIENT_ID` idéntico al
cliente Google productivo existente. No se transfieren automáticamente desde
Pages a Actions. `NODIA_API_PROXY_TARGET` sólo configura el proxy de Vite en
desarrollo y no es necesario para publicar los assets. El backend CD requiere
todavía su identidad SSH, helper de actualización, lock, manifiesto y recuperación;
este preflight no sustituye esas piezas ni autoriza una publicación sólo frontend
si hay cambios backend pendientes.

Fuentes: [GET de Pages](https://developers.cloudflare.com/api/resources/pages/subresources/projects/methods/get/),
[ejecución manual](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow).

## Preflight manual de SSH al VPS

El usuario reporta guardados en GitHub production el secret VPS_SSH_PRIVATE_KEY
y las variables VPS_HOST, VPS_PORT, VPS_USER y VPS_KNOWN_HOSTS. También confirma
las dos variables públicas Vite y production limitado a master. No se consultaron
los valores de GitHub; el éxito de su carga no demuestra conexión desde el runner.

El workflow check-production-vps.yml sólo acepta workflow_dispatch desde master
y usa production. Conserva checkout/setup-node fijados por SHA y contents:read;
no instala dependencias npm, construye, transfiere releases ni ejecuta migraciones.
No usa sudo y únicamente envía status al gateway existente. No se debe añadir
un comando configurable ni aceptar ref libre para saltar la restricción.

El helper check-vps-access.mjs exige destino166.0.112.187:22/nodia-deploy y verifica
la huella ED25519 ya obtenida por el SSH administrativo confiable. Rechaza host
alternativo, wildcard/múltiples entradas y claves de servidor distintas antes
de conectar. Usa -F null, -T, sin agente, IdentitiesOnly/BatchMode, host checking
estricto y un único known_hosts; no acepta automáticamente host keys nuevas.

Escribe la privada sin modificar sus bytes en un directorio temporal nuevo0700
y archivos0600. El proceso ssh sólo hereda un entorno mínimo, sin secrets del
workflow; en Windows conserva las variables de sistema/perfil necesarias para
OpenSSH. El archivo privado original quedó intacto. Timeout20s, conexión10s y
salida limitada a16KiB; los errores se traducen a códigos propios sin imprimir
stderr/stack remoto. Al terminar normalmente o con error capturable se eliminan
sólo los dos archivos y su directorio vacío, sin borrado recursivo. SIGKILL o
destrucción abrupta del proceso pueden impedir finally; no prometer limpieza en
ese caso ni subir esos temporales como artefactos.

El JSON de status debe coincidir con la identidad limitada instalada: no sirve
un JSON de otro usuario ni de un gateway ya habilitado para actualizaciones.
El resultado ssh_access_verified acredita acceso/pin/identidad, no salud de la
API, permisos sudoers, transferencia, migraciones, backup ni CD productivo.

Pruebas de esta entrega:4casos del nuevo helper en Windows y Linux Node24.22.2;
suite ops/ci31/31 Linux y30pass/1skip Windows; actionlint1.7.12 sobre tres YAML.
El helper CLI exacto conectó desde el PC al VPS, con credenciales en memoria y
salida segura, y limpió los temporales. Esa prueba no fue desde GitHub.
Los casos de timeout/maxBuffer comprueban configuración y manejo de fallo
simulado del ejecutor; no forzaron un timeout real ni salida remota excesiva.

Para ejecutar más adelante: el workflow debe estar en la rama predeterminada y
en master; Actions → Check production VPS access → Run workflow → master.
Ejecutar también el preflight Pages. Todo sigue sin commit en development, por
instrucción del usuario; no se crea un commit/merge para ejecutar estas pruebas.

Las credenciales ya están reportadas como completas para esta fase. El siguiente
trabajo técnico es producir artefactos del mismo build validado, transferirlos por
identidad y preparar el helper de actualización: versión desplegada por componente,
lock, backup previo, migración controlada, API/worker coordinados y readiness,
según plan99§5. El gateway sigue status-only; **el CD aún no está implementado**.
No volver a compilar TypeScript al publicar ni usar git pull/build en el VPS.

## Artefactos del SHA final: preparados en development, sin publicación

El flujo nuevo de `ci.yml` captura/empaqueta/sube artefactos **sólo en push a
master**, y sólo para Client o Server seleccionados. PR, development y ejecución
manual conservan sus validaciones sin instalar otra vez dependencias de
producción ni subir paquetes grandes. Un cambio exclusivo de Client no empaqueta
Server; un cambio compartido puede seleccionar ambos.

Orden por componente: captura del checkout limpio **antes** de npm/build → lint
→ único build/TypeScript → tests/contratos correspondientes → paquete → verificación
streaming → upload. Server añade una instalación Linux limpia de dependencias
productivas con scripts deshabilitados y verifica módulos nativos; no recompila
TypeScript. Client empaqueta el `dist` que ya contiene sus variables públicas de
producción. El hash de esa configuración y el estado efectivo del modo demo
quedan vinculados al paquete.

`artifact-release.mjs` expone capture, package y verify. Ejemplo Linux para Server
en el runner, situándose en la raíz (las fases intermedias siguen en ci.yml):

```bash
node ops/ci/artifact-release.mjs capture --root "$GITHUB_WORKSPACE" --source-sha "$GITHUB_SHA" --output "$RUNNER_TEMP/nodia-server-artifact" --component server
# Aquí se ejecutan instalación, lint, build y pruebas definidos en ci.yml.
node ops/ci/artifact-release.mjs package --root "$GITHUB_WORKSPACE" --source-sha "$GITHUB_SHA" --output "$RUNNER_TEMP/nodia-server-artifact" --component server
node ops/ci/artifact-release.mjs verify --root "$GITHUB_WORKSPACE" --source-sha "$GITHUB_SHA" --output "$RUNNER_TEMP/nodia-server-artifact" --component server
```

Cada artefacto `client|server-<SHA>-<run_id>-<run_attempt>` contiene exactamente:

| Archivo | Función |
| --- | --- |
| Release `.tar.gz` | Assets Client o runtime completo API/worker/CLI de recuperación |
| Release `.manifest.json` | Inventario y hashes, con el booleano `demo_mode_enabled` para Client |
| `build-metadata.json` | Componente, commit, repositorio, evento, ref, run e intento. Client incluye `demo_mode_enabled` y la huella pública |
| `artifact-result.json` | Nombres y hashes que enlazan los tres anteriores |

Los ZIP nuevos se conservan **14 días para Server** y **un día para Client**.
La compresión exterior es cero porque el tar ya está comprimido. La retención
de backups PostgreSQL/R2 conserva su contrato de siete días. Un paquete candidato
expirado requiere un nuevo run válido. Cada ZIP conserva el inventario de cuatro
archivos de la tabla.

El upload de un job no acredita el resultado global: un consumidor debe exigir
**CI completo terminado en success** para el SHA/intento exactos. El updater de
operador comprueba además en la API oficial de GitHub la identidad y digest del
**ZIP original de Actions** antes de abrirlo, y exige master actual. Un tar con
hash coherente y metadatos autoafirmados no sustituye ese origen autenticado.

### Ensayo de migración antes del upload de Server

En push a `master`, CI compara el candidato con el commit del Server activo.
Para cambios en migraciones, entidades o entradas del esquema, descarga el ZIP
oficial del release activo y coteja el identificador y el digest completo del
árbol con los del gateway. El ensayo usa PostgreSQL 16 con TLS, Redis local y
el `update-backend-action.mjs` de producción dentro de una red Docker interna.
El único token de descarga es el de Actions en modo lectura. Las PR y
`development` conservan sus comprobaciones SQL y HTTP aisladas.

El resultado del ensayo queda en `build-metadata.json`, identificado por el
SHA y digest completos de ambos releases. CD lo comprueba contra el estado
actual antes de aplicar el paquete. El tar y el manifiesto conservan sus bytes.
Si el ZIP oficial activo falta o expiró, CI falla con
`migration_baseline_official_artifact_unavailable`. La retención de 14 días
aplica a los ZIP nuevos. Para diagnosticar una caducidad, comprobar por identidad
el ZIP de la versión activa en el archivo del VPS y su procedencia en Actions.

Para repetir el ensayo local, extraer externamente los cuatro archivos de cada
ZIP verificado y pasar ambos directorios al script, en este orden.

```bash
python3 -B ops/production/tests/rehearse-release-migration.py /ruta/paquete-activo /ruta/paquete-candidato
```

Preparación local verificada: 48 tests Node (CI y acción SQL) y 17 Python del
updater; actionlint para tres workflows. Empaquetado Linux real de f01 reutilizó
dist, verificó 24.491 archivos y conservó el tree SHA original, sin build/TS nuevo.
Ese ensayo utilizó contexto development sintético: production_eligible=false.
No se ha ejecutado esta versión en un runner GitHub ni completado CD.
Ver [evidencia R01](../../docs/evidence/production-ci-artifacts-updater-20261112-r01.json)
y [operador](../production/README.md#actualizador-de-backend-para-operador--preparado-no-instalado).


## Entrega de los artefactos a produccion

El circuito preparado es Nodia CI -> cd-dispatch.yml -> cd.yml en master.
workflow_run se ejecuta desde la rama por defecto development; por eso el primer
workflow no accede al environment ni a secretos productivos. Comprueba por API
el CI exitoso exacto de push/master, su ultimo attempt y que su SHA siga siendo
master. Solo entonces solicita workflow_dispatch de cd.yml con ref master.
El permiso actions:write se limita a ese job sin checkout. El receptor repite
el gate antes del checkout, usa contents:read y actions:read, environment
production y concurrencia sin cancelar la entrega anterior.

### Entrega del recibo a Grafana

El [CD 44666924048](https://github.com/oscarvalenzuela25/Nodia/actions/runs/44666924048)
publicó ambos componentes y su recibo saneado. GitHub mantenía activo el
reportero de Grafana en la rama predeterminada y la entrega no inició su
workflow suscrito a `workflow_run`.

Tras finalizar el trabajo de producción, un job aislado de CD solicita
`cd-observability.yml` en `development` y pasa únicamente el ID de su
propia ejecución. El receptor espera por lectura el cierre de esa ejecución,
verifica identidad, rama, intento y conclusión, y descarta solicitudes
posteriores para el mismo ID. El envío usa sólo el recibo saneado y la
credencial de Loki del entorno `cd-observability`. El job de entrega del ID
carece de checkout y secretos de despliegue. Una respuesta incierta del
dispatch queda registrada y no se reenvía automáticamente.

Para recuperar un recibo omitido, un operador puede iniciar el workflow
del reportero en `development` con el ID de la entrega original. Se
aplican las mismas comprobaciones y ambos procesos quedan enlazados por
ese ID. La recuperación sólo solicita el informe y nunca llama a CD.

En master, production-baselines consulta el SHA canonico de Pages y la version
que el gateway verifica realmente en API/worker. cd-selection.mjs une el diff
del evento con Client-desplegado->HEAD y Server-desplegado->HEAD; solo amplia
la seleccion. Un backlog de entrega fallida o cambio de configuracion publica
selecciona sus artefactos en el siguiente CI. Si faltan refs, permisos o una
version confirmada, falla cerrado. El gateway antiguo de solo identidad no
acredita una version desplegada. Development/PR validan sin secretos productivos.

### Interruptor de modo demo

`VITE_DEMO_MODE` es una variable pública del environment `production`. CI
incorpora su estado al compilar Client junto a `VITE_API_URL` y
`VITE_GOOGLE_CLIENT_ID`. Ausencia, cadena vacía y `false` producen OFF. El
valor exacto `true` produce ON. Los demás valores se rechazan. La huella de
configuración usa el booleano normalizado `demo_mode_enabled` y lo vincula
al manifiesto y al metadata del artefacto. CD verifica ese estado y la
huella esperada antes de efectos de publicación. Un marcador de Pages
anterior a la inclusión del estado se considera una configuración distinta
y selecciona un nuevo artefacto de Client con el estado efectivo actual.

1. Adoptar primero el contrato de entrega con OFF. Antes de activar, cerrar
   toda la matriz de [Plan117](../../docs/mvp/117-browser-demo-mode-plan.md#13-qa-y-preparación-de-la-activación--2026-11-30),
   verificar ON y OFF en un mismo origen aislado y conservar la identificación
   de sus artefactos y del Server compatible. Para este lanzamiento el usuario
   indicó usar el laboratorio local y comprobar luego la entrega productiva.
2. Para activar, fijar `VITE_DEMO_MODE=true` antes del merge de activación a
   `master`. Mantener ese valor durante CI y CD. El `push` resultante ejecuta
   `Nodia CI`, que selecciona Client cuando detecta la configuración pública
   distinta incluso con contenido de Client y Server idéntico. El cambio de
   variable requiere ese `push` para generar un artefacto de producción.
3. Confirmar el CI exitoso y la entrega verificada desde su SHA e intento
   exactos. Registrar la huella, el estado efectivo, el ID de despliegue de
   Pages y la versión PWA. Comprobar una sesión de visitante limpia y el
   recorrido de cuenta descrito en el plan.
4. Para revertir, fijar `VITE_DEMO_MODE=false` y hacer el merge de reversión
   a `master`. El nuevo `push` reconstruye Client con el mismo esquema de datos
   y contrato de API. Confirmar el nuevo run de entrega y la versión PWA
   publicada. Mantener el almacenamiento de la demo y recargar las pestañas
   para que adopten el build OFF.

El CD admite artefactos de un `push` exitoso al `master` vigente. El `run`
y su intento se conservan como evidencia de entrega. La ruta de recuperación
usa un nuevo build OFF con ese origen de CI y la aceptación previa del
artefacto compatible. La retención de artefactos se mantiene según la tabla
anterior.

cd-release.mjs descarga el ZIP original de Actions por ID, comprueba su digest
oficial, repositorio/run/attempt y cuatro archivos permitidos. artifact-release
verify valida fuente, manifiesto y contenido; no repite build ni TypeScript.
Primero entrega el backend mediante nodia-deploy y su actualizador restringido;
este vuelve a autenticar el ZIP contra GitHub, controla backup/migracion y espera
API/worker activos. Un fallo impide publicar Client. No hay transaccion atomica
entre VPS y Pages ni rollback automatico de la base por fallar el frontend.

Client usa la API oficial Pages: assets estaticos, BLAKE3 y MIME con versiones
fijadas en pages-assets/package-lock.json. Solo envia dist y sus cabeceras o
redirecciones; rechaza Functions, _worker.js, _routes.json, configuracion Wrangler,
enlaces y archivos operativos. El marcador fija SHA, arbol, huella de
configuración pública y CI run/attempt. Los secretos Cloudflare/SSH se inyectan en
pasos separados. El protocolo se contrasto con Wrangler 4.161.0 publicado;
se usa la API directamente para evitar sus reintentos internos de escrituras.

Para PWA-001, [pwa-assets.mjs](pwa-assets.mjs) comprueba el `dist` ya construido:
identidad/scope del manifiesto, enlaces HTML, PNG con dimensiones reales,
variantes `any`/`maskable`, icono Apple, favicon vectorial y archivos presentes.
El empaquetado exige este perfil cuando la fuente contiene el manifiesto; la
subida vuelve a validarlo. Los artefactos históricos sin manifiesto ni enlace
PWA siguen siendo conciliables, pero un perfil parcial se rechaza.

Tras confirmar Pages, CD hace GET sin credenciales, redirecciones o reintentos
del manifiesto, iconos y entrada `/` en `nodia-1ge.pages.dev`, comparando MIME,
tamaño y SHA-256 con el mismo artefacto. Un HTML de fallback, recurso ausente o
metadatos de otra versión fallan la verificación. El éxito actualiza
`pages-state.json` con el resultado PWA y la identidad del deployment. Si falla después de
publicar, `pages-state.json` conserva `published_assets_verification_failed`:
la publicación ya puede estar activa y no se vuelve a enviar automáticamente.
Estos checks no acreditan instalación, auth standalone o compatibilidad de un
dispositivo; esas pruebas siguen en [plan103](../../docs/mvp/103-pwa-progressive-implementation-plan.md).

El listado productivo de deployments usa per_page=25 y exige una página terminal
antes de escribir, hasta80páginas (2000filas). El valor100 fue rechazado por
Cloudflare con HTTP400/8000024 en el CD43536680525. Los errores identifican
operación y estado sin mostrar URLs/cuerpos/secretos: por ejemplo,
pages_read_failed_deployment_history_http_400 o pages_read_failed_upload_token_http_403.
El sufijo transport indica que no se recibió respuesta HTTP; en escrituras
se conserva outcome_unknown y se exige conciliación, sin reenvío automático.

El contrato de assets admite `{success:true,result:...}` sin `errors`; si ese
campo existe debe ser un array vacío. Los ACK de upload/upsert pueden ser JSON
con result null/true o204/205vacíos. Las consultas y el deployment exigen sus
resultados reales. Respuestas se acotan a2MiB mientras se leen; los errores
indican operación, HTTP y códigos numéricos Cloudflare saneados, sin cuerpos o
mensajes remotos. Referencia y reproducción: [plan99§25](../../docs/mvp/99-production-deployment-and-cicd-plan.md#25-pages-respuesta-válida-rechazada-y-preflight-antes-del-backend--2026-11-14).

`cd-release.mjs preflight-client` se ejecuta después de prepare y antes de
backend. Verifica y extrae el artefacto una vez, calcula inventario/hash/MIME y
consulta proyecto, historial terminal, upload-token y check-missing. Este POST
es una consulta; el preflight no sube assets, registra hashes o crea deployments.
Guarda un comprobante sin JWT atado a fuente, CI, artefacto y bytes estáticos;
backend/client lo exigen y rechazan cambios posteriores. Publicar conserva gate
y baseline actuales y obtiene su propio JWT. Superar preflight no acredita
permiso o éxito de publicación y no convierte un resultado incierto en repetible.

El resumen genera siempre un único `delivery-receipt.json` saneado; el workflow
lo adjunta como `delivery-receipt-<CD run>-<attempt>` con la retención vigente del
repositorio. Incluye CI/CD, identidades/digests, baselines, preflight, operation
ID, deployment/marcador y últimos estados/flags/código de error. No subir el
directorio privado completo, ZIPs, tokens, configuración o respuestas remotas.
El recibo permite conciliar fallos parciales; no autoriza un replay.

Si el detalle de un despliegue ya aceptado devuelve HTTP 404 con código
Cloudflare 8000009, el CD consulta el despliegue canónico. Puede confirmar la
publicación cuando el estado es exitoso y coinciden su ID y marcador exactos.
Las consultas restantes usan el límite de espera existente y solo hacen GET.

No se reintenta un envio incierto. Backend consulta su operation ID determinista
antes de enviar. Pages registra el intento antes de su unico POST de creacion.
El receptor rechaza rerun CD run_attempt > 1 y consulta historial CD del mismo CI;
si existe, solo reconcilia efectos confirmados. Un marcador Pages previo pending
o unknown exige revision; un exito exacto solo se verifica. El control depende
del historial conservado y no garantiza exclusion ante borrado de historial o
publicaciones externas. Ante unknown, revisar GitHub/Cloudflare/VPS antes de
un nuevo CI; no suponer que fallo ni pulsar rerun para repetirlo.

El piloto automático entrega Client estático y Node API/worker. Los cambios
operativos en Python Gemini requieren una [entrega coordinada](../production/ai-runtime/README.md#actualización-coordinada-del-adaptador-gemini--2026-11-24)
previa. El CD contrasta el árbol Git y la imagen activa mediante SSH
restringido, y rechaza una acreditación ausente o distinta. El host nativo
sigue bajo su protección independiente
`unmanaged_runtime_change_requires_coordinated_rollout`. El resumen
distingue la imagen observada de los componentes que publica el CD.

Referencias: [eventos Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows),
[environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments),
[Pages Direct Upload con CI](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/)
y [API create deployment](https://developers.cloudflare.com/api/resources/pages/subresources/projects/subresources/deployments/methods/create/).

## Primera integración en GitHub: PR3 — 2026-11-12

[PR3 a development](https://github.com/oscarvalenzuela25/Nodia/pull/3) contiene
el snapshot completo autorizado del proyecto. El primer run real detectó skip
transitivo: baseline productivo se omite correctamente en PR, pero las lanes
descendientes sin status check explícito se omitían incluso con changes exitoso.
Las lanes usan !cancelled() y comprueban changes.result=success, manteniendo
selección por outputs. El agregador CI conserva always() para reportar fallos.
No usar always() en builds largos: impediría su cancelación ante otro push.
La validación relevante es la ejecución en GitHub de esta condición; actionlint
comprueba sintaxis, no reproduce el planificador remoto. No se afirma todavía
CI integral verde ni se promueve master.
Fuente: [cancelación Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-cancellation).

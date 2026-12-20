# Preparación del VPS del piloto

## Estado vigente — 2026-11-12 UTC

**Continuación CD:** transporte fijo y actualizador instalados; conexión nueva de
Actions desde el PC verificada. No se desplegó otra app: f01 sigue activo.
Ver [instalación CD](#transporte-cd-instalado--2026-11-12). Los estados
«sólo status / no sudo / no instalado» inferiores son cortes históricos.

El backend de master `f01b493336883403a84b1c80759ce4fc43cbd370` está instalado en
`/opt/nodia/releases/backend-f01b49333688-ff33b6fdbbbc`; `/opt/nodia/current`
apunta a ese release. API y Worker están **active y enabled**, bajo `nodia`,
con el mismo paquete/cwd. Se conserva el runtime f01 inmutable; las correcciones
de operación se mantienen fuera del paquete. Los estados disabled/inactive y
current ausente descritos después corresponden a cortes históricos del montaje.

Nginx publica `https://166.0.112.187/api/v1`. Se comprobaron desde el PC la cadena
y el nombre IP con clientes TLS estándar, respuesta HTTP 200, CORS para
`https://nodia-1ge.pages.dev`, OPTIONS de login 204 y acceso sin sesión a auth/me 401.
Los puertos 3000 y 6379 no son alcanzables desde esa prueba externa. Se conservan
HTTP-01/redirect 308, `/tls-check` y la renovación de Certbot. Son comprobaciones de
transporte y autorización sin sesión; el login Google, cookies y refresh reales
siguen pendientes. El frontend f01 ya se publicó en
`https://nodia-1ge.pages.dev`: index y asset API coinciden por hash con el paquete,
y URL API/Google Client ID coinciden con el backend. Pages conserva producción
master y auto-deploy deshabilitado; ver [frontend R01](../../docs/evidence/production-frontend-live-20261112-r01.json).

El backup `c2e5b337-3f3f-48db-b70a-71cfc15d00f7` quedó **ready** en R2 a
`2026-11-12T02:42:48.187Z`. Su restauración en Docker aislado del PC verificó
45 migraciones, 68 tablas de entidades y fingerprints coincidentes de 94 tablas/
122 filas; también pasó la preparación en cuarentena, sin dispatch ni release
del trabajo recuperado. El recibo local es
`output/production/restore-first-backup-20261111-r02.json`; la base de origen no
se restauró. Los timers de backup diario a las 02:30 UTC y rotación cada 5 min están
habilitados. Esto no demuestra una ejecución futura del timer ni una alerta.

La privada RSA y el sobre cifrado de configuración están custodiados en el PC
con acceso exclusivo del usuario; el descifrado y los digests se comprobaron.
La privada no se envió al VPS. Falta una segunda copia offline. La rotación de
las credenciales PostgreSQL expuestas fue pospuesta por el usuario hasta antes
de stakeholders. También quedan CI/CD, alertas, recuperación integral ante
fallos y aceptación funcional/IA por sus alcances propios.

La prioridad indicada ahora por el usuario es **ver funcionar la aplicación**:
abrir el frontend publicado y probar Google login/cookies/refresh y el uso real.
CI/CD, ampliación de logs, monitoreo, revisión de errores y mejoras de seguridad
se retomarán después; no se implementan por publicar este corte documental.
La rotación PostgreSQL conserva su compromiso previo a abrir stakeholders.
La sesión administrativa quedó con el ticket sudo invalidado mediante `sudo -k`.

Fuente consolidada: [backend operativo R01](../../docs/evidence/production-backend-live-20261112-r01.json).
Las recetas siguientes conservan la secuencia y las incidencias históricas;
los helpers de primera instalación no son comandos de actualización rutinaria.

## Configuración privada inicial

El host debe estar preparado y ambas unidades disabled/inactive. Bundle:
`configure-backend.py` y `defaults.json` privado, modo 0600, en
`/home/nodia-admin/nodia-setup/backend/`. Los defaults incluyen sólo preferencias
no secretas; el correo personal y el archivo concreto quedan en custodia privada.
Para el portal público, usar `"frontend_origins": ["https://nodia-tools.cv", "https://nodia-1ge.pages.dev"]`.
Cada entrada es un origen HTTPS exacto. Las instalaciones existentes pueden
seguir leyendo el campo singular `frontend_origin` de su configuración inicial.

```bash
sudo python3 /home/nodia-admin/nodia-setup/backend/configure-backend.py \
  --defaults-file /home/nodia-admin/nodia-setup/backend/defaults.json
```

El operador introduce en Warp USERNAME normal/password de PostgreSQL y los datos
S3 de R2: endpoint HTTPS raíz **sin `/nombre-del-bucket`**, account ID, Access Key
ID y Secret Access Key. Son las credenciales S3 de R2, no un bearer token genérico
de Cloudflare. Password y claves se solicitan ocultos; no pegarlos en el chat.
Bucket de archivos confirmado: `nodia-production`. El prompt de recuperación
permite otro bucket; Enter conserva el de archivos y el contrato usa su prefijo
de deployment único, sin modificar objetos hasta inicializar el journal aparte.

Antes de pedir secretos, prueba el escapado EnvironmentFile mediante una unidad
systemd efímera con valores sintéticos. Se confirmó también el roundtrip real en
el manager de usuario del VPS, incluyendo `$`, comillas, backslashes y símbolos
de shell; no se usa `source` ni `eval` sobre la contraseña.

Genera JWT, cifrado IA, token interno Gemini y clave/era/identidad del journal una
vez. Guarda `/etc/nodia/runtime.env` root, modo 0600 y
`/var/lib/nodia/config/recovery.json` nodia, modo 0400 con creación exclusiva, sin seguir
symlinks y fsync. Un archivo previo/parcial impide repetir: inspeccionar, nunca
borrarlo o regenerar claves a ciegas. `/etc/nodia/redis.env` existente se conserva.

Configura el puerto 3000, TLS verificado, orígenes exactos, cookies Secure/None y
proxies loopback. SameSite=None no garantiza que cada navegador permita cookies
entre Pages y la API por IP; el login público tiene aceptación propia pendiente.
El Google Client ID prellenado procede del frontend local; su paridad con la
configuración publicada y Google OAuth todavía requiere comprobación real.

Estado local sin valores en `/var/lib/nodia-backend-setup/config-status.json`,
root, modo 0600. Guardar archivos no valida permisos R2, inicializa journal/backups,
califica proveedores o ejecuta migraciones. No instala RSA privada en el VPS.
No habilita ni inicia API/Worker. El operador confirmó configuración guardada;
no se leen ni copian sus secretos al chat. Cinco pruebas puras y la autoprueba
systemd con valores sintéticos cubren el guardado local. La prueba Node separada
completó configuración, PostgreSQL READ ONLY/TLS, Redis AUTH/PING y R2 HEAD;
ver el staging siguiente. Esto todavía no acredita escritura R2 ni recuperación.

## Usuario de ejecución y systemd

Primera preparación del host, con los cuatro archivos del bundle juntos en
`/home/nodia-admin/nodia-setup/backend/`:

```bash
sudo bash /home/nodia-admin/nodia-setup/backend/bootstrap-backend-host.sh
```

Crea `nodia:nodia` con UID/GID de sistema libres entre 900–989, distintos del
UID 999 de Redis. Cuenta con contraseña bloqueada, shell `/usr/sbin/nologin`,
sin sudo, Docker o claves SSH. `nodia-admin` conserva la administración.
No modifica SSH/firewall ni crea una credencial adicional de login.

| Ruta | Propietario/modo | Uso |
| --- | --- | --- |
| `/opt/nodia/releases` | root:root, 0755 | Paquetes versionados, no escribibles por la app |
| `/var/lib/nodia` | root:nodia, 0750 | Padre del estado de ejecución |
| `/var/lib/nodia/home` | nodia:nodia, 0700 | HOME privado |
| `/var/lib/nodia/codex` | nodia:nodia, 0700 | Perfiles/locks si se califican proveedores nativos |
| `/var/lib/nodia/config` | root:nodia, 0750 | Configuración de recuperación futura, sólo lectura en units |
| `/etc/nodia` | root:root, 0700 | EnvironmentFiles leídos por systemd, sin abrir Redis |

Instala `nodia-api.service`, `nodia-ai-worker.service` y el validador local
`/usr/local/lib/nodia/validate-runtime-env.mjs`. Valida sintaxis y hace
`daemon-reload`, pero deja ambas unidades **disabled/inactive**. No inicia API,
worker, migraciones, seeds ni llamadas a proveedores. Rechaza unidades distintas,
activas/habilitadas o una identidad existente incompatible; no es un actualizador.
Una preparación fallida conserva estado para inspección, sin borrarlo automáticamente.

Ambos servicios usan el mismo `WorkingDirectory=/opt/nodia/current` y ejecutan
Node sobre `dist/main.js` / `dist/nodia-ai-worker.js`. `Type=exec` acredita exec,
no readiness. `Restart=on-failure`, SIGTERM, KillMode=mixed y TimeoutStopSec=180
reservan margen sobre el drain actual de 150 s; parada real sigue por comprobar.
UMask=0077, NoNewPrivileges, capacidades vacías, ProtectHome y ProtectSystem=strict;
escritura sólo en HOME/perfiles y el temporal privado. No se bloquea V8 JIT ni
se oculta `/proc`, necesarios para el runtime auditado. Estas reglas iniciales
no califican inferencias o proveedores nativos automáticamente.

EnvironmentFiles `/etc/nodia/runtime.env` y `/etc/nodia/redis.env`
(ambos ya configurados privadamente) son leídos por PID1. No crear un `.env` dentro del release. El JSON
de recuperación lo lee Node: debe ir en la ruta compartida
`/var/lib/nodia/config/recovery.json`, UIDnodia, modo 0400, accesible al proceso y
montado de sólo lectura por ambas units. No sirve root, modo 0600 bajo `/etc/nodia`
ni dos LoadCredential con rutas diferentes: el runner exige mismo path/cwd.
Los CLI que carguen este JSON deben ejecutarse con la identidad `nodia`: el
loader acepta root o el UID del proceso como propietario, y aquí el archivo
pertenece a nodia. Ejecutarlo como root con ese archivo no cumple la validación
de ownership. Preparar las unidades/configuración de recuperación con esa
identidad al abordar journal y backups, sin cambiar el propietario a ciegas.

ExecStartPre valida producción/TLS, DB explícita, Redis local, auth, políticas,
assets, recuperación real y Node 24 >=24.22.2 sin arrancar Nest o contactar DB/R2.
Emite sólo campos/códigos de error, nunca valores. Sin release/env/recovery,
el servicio no está listo para arrancar. El API actual escucha PORT sin fijar
host; UFW debe seguir bloqueando acceso directo al puerto 3000 hasta la integración Nginx.

```bash
cat /var/lib/nodia-backend-setup/status.json
getent passwd nodia
id nodia
sudo passwd --status nodia
systemctl is-enabled nodia-api.service nodia-ai-worker.service
systemctl is-active nodia-api.service nodia-ai-worker.service
```

Estado al 2026-11-10: bundle copiado, Bash/Python/Node comprobados y systemd-analyze
verify en VPS devuelve0. Los avisos CPUAccounting de xfs pertenecen al sistema.
Nueve pruebas pequeñas de validador/paquete pasaron en Linux aislado; no son
pruebas de aplicación activa. **Ejecutado satisfactoriamente:** usuario nodia UID/GID 900, units disabled/inactive
y pruebas de permisos superadas. [verificación consolidada](#baseline-de-identidad-y-unidades--2026-11-10).
El administrador sin sudo tampoco puede listar el estado privado de la app; es
una restricción esperada y no se amplían permisos para inspeccionarlo.


### Baseline de identidad y unidades — 2026-11-10

Comprobación histórica del bootstrap de host, reportada por el operador y contrastada mediante estado JSON leído por SSH; registro del servidor2026-11-11T02:52:00.590964+00:00. En ese corte API/worker seguían disabled/inactive: no describe el estado activo posterior.

`nodia` tenía UID/GID900 y sólo grupo `nodia`, home `/var/lib/nodia/home`, shell `/usr/sbin/nologin` y contraseña bloqueada verificada por bootstrap, sin sudo ni grupo Docker. CWD de las unidades: `/opt/nodia/current`; entorno privado `/etc/nodia/runtime.env` y `/etc/nodia/redis.env`; recuperación compartida `/var/lib/nodia/config/recovery.json`. Releases bajo `/opt/nodia/releases`, propiedad de root; estado escribible `/var/lib/nodia/home` y `/var/lib/nodia/codex`. Unidades tipo exec, KillMode=mixed y TimeoutStopSec=180s, frente a drenaje worker de150s.

| Fuente del corte | SHA-256 original |
|---|---|
| `ops/production/bootstrap-backend-host.sh` | `576daef30956bca003f1e7382e627a6e4e47547e154e9c586b8aabb5cd52cb2b` |
| `nodia-api.service` | `048bd72f3288228dbc9a53b6dd751ed0efdf728e1356cb3b1e45da6bbb8c2c2d` |
| `nodia-ai-worker.service` | `aa92c33e4d8b088d9f6d87f84669c46752308b488ef106d79b66a4fcbda4f126` |
| `Validador del bootstrap` | `58300cdd1528fb25d6db517891a7a5ab645790c7b00c40c870aa1d9bc6cb932c` |

Las pruebas permitieron crear/retirar un archivo de estado y denegaron escritura de releases/configuración y acceso al entorno privado/socket Docker. El stat directo del administrador sobre hijos privados fue denegado como se esperaba. Bash/Python/Node y systemd-analyze verify pasaron;9 pruebas Linux del paquete/validador correctas. El aviso CPUAccounting pertenecía a xfs del sistema.

Este corte no instaló release, secretos, journal, migraciones, seeds o aplicación; no probó readiness/drenaje, DB/Redis TLS o backups. Que el usuario hubiera indicado bucket R2 y correo no acredita configuración secreta ni disponibilidad. La activación y los respaldos posteriores conservan sus verificaciones separadas. Esta sección consolida la baseline del host sin cambiar los hashes históricos.

## Paquete Linux del backend

`build-backend-release.sh SOURCE_SHA OUTPUT_DIR SOURCE_MANIFEST_JSON` se ejecuta
desde un snapshot `git archive` completo, en Linuxx64 con Node24.22.2. Verifica
todos sus archivos contra el manifiesto de fuente antes de `npm ci`; build y
checks operan sin entorno productivo, `.env`, perfiles o sesiones. No compilar
en el VPS ni empaquetar node_modules de Windows. La raíz final del paquete es
Server: package.json/lock, dist completo (incluidos fragmentos Markdown),
dependencias productivas Linux y scripts de instalación/journal/backup/PDF.

`package-backend-release.mjs` valida assets/pins, módulos nativos y enlaces
internos; produce tar, manifiesto e identidad/hashes por contenido. No inicia
API/worker ni ejecuta migraciones. El paquete y el validador del host tienen
checks pequeños bajo `tests/`, ejecutables con `node --test`.

Corte inicial del candidato (2026-11-11): master `ba8ebfa00b55f103465d0ab533a802152944d224`, igual a HEAD
local development en la inspección. Builder Ubuntu24.04 local/WSL con Node oficial
y checksum comprobado; snapshot de 6867 archivos sin `.env`. Se corrigieron seis
referencias locales en tres borradores, manteniendo fuentes/aprobaciones intactas.
El paquete `backend-candidate-ba8ebfa00b55-e61ee5a268e7` pasó build, lint,
pruebas offline y módulos nativos; los 24490 archivos/enlaces y modos fueron
comprobados de nuevo contra el tar y su manifiesto. Usa tooling congelado y
permisos normalizados 0644/0755.

Es **candidato no desplegable** (`deployment_eligible=false`): registra el SHA
base y los tres overlays de documentación sin atribuirlos falsamente a master.
Las correcciones de ese corte se versionaron/promovieron después mediante PR1;
el candidato histórico conserva su procedencia con overlays. No cambiar current
ni arrancar API/Worker desde ese candidato. Puede usarse para comprobaciones
explícitas de sólo lectura en una ruta separada. Evidencia consolidada:
[preparación R01](../../docs/evidence/production-backend-preparation-20261111-r01.json).

## Staging aislado y prueba Node de dependencias

Ejecutado el 2026-11-11 desde Warp, con sudo del operador y sin volver a pedir
credenciales de aplicación:

```bash
sudo python3 /home/nodia-admin/nodia-setup/backend/stage-backend-candidate.py \
  /home/nodia-admin/nodia-setup/backend/backend-candidate-ba8ebfa00b55-e61ee5a268e7.tar.gz \
  9a2df3918462bc7d000c2fab51de3bcbfc532ff2b0768aec1e97d2cd1dd9218b \
  --probe-sha256 d8063829b6a1a55c9b0ad6bd394e9cae313f7d1e0a387ff935d80f829c4a95f3
```

`stage-backend-candidate.py` copia primero el tar a una ruta privada root,
comprueba hash, manifiesto, inventario, enlaces y modos antes de extraerlo en
`/opt/nodia/candidates/backend-candidate-ba8ebfa00b55-e61ee5a268e7`.
No cambia `/opt/nodia/current`. Reutiliza un candidato existente sólo tras
comprobar su recibo e inventario; no sobreescribe una instalación activa.

Una unidad temporal ejecuta `probe-backend-dependencies.mjs` como nodia, con
los EnvironmentFiles privados y el candidato como cwd. Valida configuración
local; PostgreSQL con verify-full, TLS1.3 y metadatos READ ONLY/ROLLBACK;
Redis AUTH/PING y R2 HeadBucket. No arranca Nest, ejecuta migraciones/seeds,
inicializa journal ni escribe objetos R2. HEAD no demuestra permisos PUT o restore.

El primer intento pasó todas las dependencias, pero clasificó como fallo un
stop/reset-failed de la unidad ya descargada. Se corrigió la limpieza para
comprobar sus postcondiciones reales: inactiva, PID cero, fragmento ausente y
archivo temporal eliminado. Doce pruebas de regresión pasaron. La reejecución
completa terminó `dependencies_verified` a las `2026-11-11T03:58:22.350240+00:00`.
Hash del stager corregido:
`8c6c0b6a58fd972237639e976dc47687cbd5d530414967807a26cfc68e201a32`.

Resultados públicos filtrados, sin credenciales:

```bash
cat /var/lib/nodia-backend-setup/candidate-status.json
cat /var/lib/nodia-backend-setup/dependency-result.json
systemctl is-enabled nodia-api.service nodia-ai-worker.service
systemctl is-active nodia-api.service nodia-ai-worker.service
systemctl list-units --all --type=service 'nodia-backend-check-*'
```

La inspección SSH posterior confirmó cero units/archivos temporales, current
ausente y API/worker disabled/inactive. El candidato conserva
`deployment_eligible=false`: primero versionar/promover las tres correcciones,
producir el release exacto de master y ensayar primera instalación/journal/backup.
[Evidencia consolidada](../../docs/evidence/production-backend-preparation-20261111-r01.json).

## Release versionado y ensayo de primera instalación

Preparar una rama `codex/production-first-install` desde el master observado,
en un worktree aislado. Incluir sólo las correcciones documentales de compilación,
las herramientas de producción y el contrato TLS de backups. El trabajo Teacher
no publicado permanece en development; no hacer `git add` global en ese checkout.

Construir desde `git archive` del commit elegido, comprobar su identidad con
`git get-tar-commit-id` y generar el manifiesto a partir de sus bytes. Builder y
packager deben salir del mismo archive y permanecer congelados durante el build.
Un manifiesto `git_archive` sin overlays acredita identidad de fuente; su
`deployment_eligible=true` no equivale a autorización de rollout o aceptación del entorno.

El stager conserva el modo candidate-only por defecto. Para un release Git
versionado exige `--allow-git-release` además del hash del tar y del probe; aun así
extrae sólo en `/opt/nodia/candidates` y no activa current ni inicia escritores.
La promoción final debe corresponder al SHA efectivo de master, no a una etiqueta
mutable ni a un paquete recompuesto sin identidad.

`rehearse-first-install.mjs` ensaya el paquete Linux ya compilado con PostgreSQL16
y Redis desechables. Recibe hashes de ambos tars (backend y Node) e IDs inmutables
de las tres imágenes locales. Usa red interna, entorno sintético cerrado y
volúmenes de sólo lectura para Node/paquete; no reutiliza los contenedores de desarrollo.
El comando ejecutado dentro del paquete es `node scripts/seed-core.mjs --migrate`,
sin npm ni recompilación. Comprueba esquema, ledger, administrador, asignaciones
Core e idempotencia, y conserva un recibo seguro con la limpieza de sus recursos.
El ensayo local no acredita permisos del usuario normal de Northflank ni el
estado vacío del destino: comprobarlos por separado antes de migrar allí.

El contrato opcional `database.tls` de backups admite exclusivamente verify-full
con CA explícita; pg_dump y conciliación del journal comparten esa selección.
Seis pruebas unitarias y un fixture real PostgreSQL16.15 verificaron dump válido,
rechazo de CA ajena y rechazo de hostname incorrecto; todos sus recursos se retiraron.
No se generó un backup operativo ni se contactó R2 en ese fixture. Provisionar
esta configuración en el VPS y ensayar cifrado/restore siguen siendo pasos posteriores.

Estado posterior al merge de [PR1](https://github.com/oscarvalenzuela25/Nodia/pull/1):
master `f01b493336883403a84b1c80759ce4fc43cbd370`, paquete
`backend-f01b49333688-ff33b6fdbbbc`, SHA256 del tar
`b8ac639b2cc032839dd17769b81f1da85cb16263f39594230e06ed2e1f1b7f38`.
Build completo y ensayo del paquete exacto pasados (45 migraciones, 68 tablas de
entidades y bootstrap idempotente); tar y cuatro helpers copiados al VPS con
hashes coincidentes. El parser remoto admitió el archive sin extraerlo. Staging
privilegiado completado por el operador: dependencies_verified a
2026-11-11T23:29:20.969202+00:00. PostgreSQL16.14/READ ONLY/TLS1.3, Redis
AUTH/PING y R2 HEAD pasados; cero units/archivos temporales. API/Worker siguen
disabled/inactive y current ausente. [Recibo](../../docs/evidence/production-first-install-20261111-r01.json).

Después de un staging terminado en `dependencies_verified`, ejecutar la
inspección READ ONLY, sin inicializar TypeORM:

```bash
sudo bash /home/nodia-admin/nodia-setup/backend/inspect-postgres-installation.sh \
  /opt/nodia/candidates/backend-f01b49333688-ff33b6fdbbbc \
  0f75b5d9dddcc08e0722274d0df37f1b5ffef7cc828bd293ed8a62097ed6cb7b
```

El wrapper comprueba identidad del paquete y writers detenidos, instala el helper
por hash y usa PID1 para leer el EnvironmentFile privado. Inspecciona TLS,
privilegios, extensiones y catálogos de relaciones/rutinas/tipos/esquemas en
READ ONLY/ROLLBACK. Códigos: 0 precondiciones satisfechas, 2 inspección bloqueada,
1 error. No concede permisos ni migra. El resultado debe revisarse antes de
journal, migración y activación real. La primera inspección ya terminó: conexión/TLS/READ ONLY correctos, pero rol normal sin CREATE de DB, extensiones requeridas aún sin instalar e inventario1esquema/1rutina/2extensiones adicionales,0relaciones. No atribuir ese inventario a Northflank sin identificarlo. El comando anterior conserva el hash histórico; la continuación diagnóstica usa el helper actualizado siguiente.

### Diagnóstico del catálogo antes de adoptar una baseline

El modo explícito `--catalog-details` conserva todos los gates y añade listas
cerradas/acotadas a 100 nombres por categoría, con totales y truncación. No lee
filas de negocio, cuerpos de funciones o nombres de roles; ownership se publica
sólo como owner_is_current. Diez tests y SQL real en PostgreSQL16.15 desechable
pasaron, incluyendo1esquema/1rutina/2extensiones adicionales; recursos retirados.

Helpers ya copiados y hashes verificados. Ejecutado por el operador; comando histórico de diagnóstico:

```bash
sudo bash /home/nodia-admin/nodia-setup/backend/inspect-postgres-installation.sh \
  /opt/nodia/candidates/backend-f01b49333688-ff33b6fdbbbc \
  54b743132c49e27e8400de6151dfa4181014e110ea7537fdc960cd104a5428e9 \
  --catalog-details
```

Exit2 sigue siendo esperado mientras las precondiciones estén sin resolver.
No borrar objetos, conceder permisos o añadir excepciones a la baseline antes de
revisar los nombres y su origen. El release de aplicación f01b4933 permanece
inmutable; esta revisión es del helper externo de operación.

El diagnóstico identificó pooler.user_lookup (firma i_username text, OUT uname
text, OUT phash text, plpgsql SECURITY DEFINER), pg_stat_kcache2.3.2 y
pg_stat_statements1.10 en public, todos de otro propietario. Sus metadatos
coinciden con infraestructura de pooling/estadísticas; la procedencia exacta
del proveedor sigue siendo inferencia, no un atestado. Se conserva el inventario
crudo y se prepara una baseline explícita ligada al destino, sin permitir objetos extra.

`prepare-postgres-extensions.sh` y `.sql` ya se copiaron al VPS con hashes
comprobados; el operador reportó mantenimiento completo en producción. Piden
ADMIN_USERNAME y password sólo en terminal, con psql/verify-full/CA y entorno
cerrado. El SQL transaccional instala únicamente uuid-ossp/pg_trgm en public,
rechaza una ubicación previa distinta y no concede permisos ni migra la app.
Doce comprobaciones PostgreSQL16.15 desechable acreditaron que el rol normal
puede usarlas después manteniendo database CREATE=false. El operador completó la autenticación/ejecución administrativa privada; la
revalidación normal y la comparación exacta de la baseline también pasaron.

### Estado inicial gestionado, journal e instalación SQL controlada

Tras el mantenimiento administrativo, el operador confirmó desde la cuenta
normal uuid-ossp1.1/pg_trgm1.6 en public y CREATE de DB=false. La inspección con
perfil explícito d720/7f49 comparó exactamente destino, PostgreSQL16.14,
pooler.user_lookup y extensiones de monitoreo: application_destination_empty y
first_installation_preconditions=true. El inventario crudo no se borra ni se
presenta como una base literalmente vacía. El perfil nuevo es
`postgres-provider-baseline.json`; su procedencia está marcada como inferencia
sin atestación o aprobación de producto, y los tests rechazan cualquier cambio
adicional/truncación/destino diferente.

`bootstrap-recovery-journal.py` fue ejecutado por el operador y confirmado por
SSH: journal ready, abierto/vacío, sin backups desde 2026-11-12T00:30:06.249Z. Usa el mismo installation.lock que la primera instalación, verifica
paquete/configuración/writers detenidos y preflight fresco. Llama al CLI del
paquete como nodia (status/bootstrap/status). Un intent root durable precede al
único PUT inicial; una respuesta incierta nunca autoriza reenviar la escritura.
Conserva sólo últimos diagnósticos root600 acotados; no cierra eras, migra o activa.
Doce pruebas de contrato pasaron; PID1/R2 reales confirmaron creación y lectura
del estado inicial. Esto no acredita un backup ni cobertura histórica.

`install-backend-database.py` + `.mjs` ya instalaron la base en Northflank.
Exigen journal existente abierto/prístino y preflight completo antes del CLI
compilado seed-core --migrate. Verifican45 migraciones/68 entidades/identidad privada
con4 accesos Core, sin provider credentials. Estado durable antes del intento SQL;
failed/unknown no se reintenta automáticamente y complete sólo permite lectura.
La primera acción terminó, pero el wrapper ocultó su resultado al limpiar con
un namespace incompatible. Se corrigió el helper (17 tests, dos con PID1 real)
y el operador ejecutó --reconcile-only con la unidad exacta, sin repetir SQL.
El resultado original validado y un nuevo postcheck READ ONLY confirman45 migraciones,
68 tablas de entidades,1 administrador,4 asignaciones Core y0 credenciales de proveedores.
Estado público phase=complete/completion_kind=reconciled_read_only a
2026-11-12T00:49:42.103712+00:00. Se conservan fallo y diagnósticos originales.
En ese corte, API/Worker seguían disabled/inactive, current ausente y0 unidades/archivos temporales; la activación posterior figura en el estado vigente.

`new-recovery-key.ps1` generó la pareja RSA3072 real en el UserProfile fuera de
Git, con DACL exclusiva del usuario y no sobrescritura. El privado PKCS8 no tiene
cifrado de archivo/passphrase; no llegó al VPS ni se imprime. La pública SPKI se
copió al setup del operador; su DER coincide con
`f7af9aea7868daa71a9500f9bbd91f35a3fe6fea396f82d5f5a9c78ab8510bbd`.
OAEP-SHA256 pasó en .NET y Node. Posteriormente se instalaron pública/configuración
y se comprobaron backup/restore y custodia en el PC; queda la segunda copia offline.

La investigación local de restore conservó captura completa y probó
pg_restore --schema=public --no-owner --no-acl --exit-on-error con extensiones
requeridas precreadas. Antes de adoptarlo debe acreditarse que no hay objetos
Nodia fuera de public, large objects u otros requisitos sin cubrir; el dump
completo incluye metadata del proveedor que no se debe recrear a ciegas con
propietarios/ACL distintos. El ensayo cliente16.15→servidor16.15 pasó. Una prueba posterior con dump/restore 18.6
hacia16.15 falló antes de DDL por SET transaction_timeout=0. Provisionar cliente16
para captura/restauración; no ignorar errores ni modificar headers del archive.
Cliente16.15 ya está instalado en producción y verificado por rutas explícitas. Recibos consolidados en
[primera instalación R01](../../docs/evidence/production-first-install-20261111-r01.json).

### Cliente16 para backup/restauración sobre Northflank16

`prepare-postgres-client.sh` fue ejecutado por el operador; comprobación SSH
confirma client16.15 y sus tres binarios root:root0755, client18/libpq18 preservados. Configura PGDG oficial con clave verificada/Signed-By y pin negativo
para otros paquetes. La simulación sólo admite postgresql-client-16; no upgrades,
removals ni servidor. Fija16.15-1.pgdg26.04+2 revisado, preserva client18 y comprueba
pg_dump/pg_restore/psql por sus rutas explícitas en `/usr/lib/postgresql/16/bin`.
Cinco pruebas de política y sintaxis pasaron; índices firmados y DEB verificados.

```bash
sudo bash /home/nodia-admin/nodia-setup/backend/prepare-postgres-client.sh
```

Sólo necesita sudo de Linux en la terminal privada; no usa credenciales de la DB,
no conecta Northflank/R2, migra, genera backups o inicia aplicaciones. Si cambia
el candidato oficial o requiere otro paquete, aborta para revisar el plan.

El primer intento se detuvo después de leer índices sin instalar client16. El
parser Candidate cerraba el pipe; apt-cache recibió SIGPIPE141 bajo pipefail.
El parser corregido consume toda la salida, con regresión de productor grande.
Copia/sintaxis/hash verificados; consulta y simulación reales sin sudo pasaron
(único cambio client16, cero upgrades/removals). Helper actual SHA256
`dcfbb2465cec7bb46e4a47ce3dd480f318a803cfd8a1a6b1e2d206cc5249bde9`. Repetir el bloque sudo conserva la fuente/clave/pin existentes;
la continuación terminó correctamente y la instalación fue verificada. Originales
en ops/maintenance.

### Preparar runner y custodia cifrada de configuración

Primer helper Python SHA256 `fe2af13c0a42e181e18a32a3a82f6cf8b6eb994309b5bf35bc28016179f48fb1`,
action `764e7de11f880b0c14f67e445607ee6b430aedce13fc3ce10622c6f427a1847b`.
Ambos se copiaron/verificaron, junto al guard dd3a existente. La ejecución ya
terminó con el helper corregido `ee87cd58428584ab391091257e79862df69b4aabdd3a50e3b6137163fccacf53`;
la validación inicial rechazaba installation.lock vacío. Se conservaron originales
en `ops/maintenance`, sin regenerar secretos ni alterar el runtime f01.
Diez tests, revisión independiente, loader f01 real en UID900/Docker y semántica
FD root600/EnvironmentFile con PID1 WSL comprobados; no sustituyen ejecución real.
Se retiró escritura de grupo/otros de las rutas setup propias del operador y de
la pública subida (0644); la privada RSA permanece fuera del VPS.

```bash
sudo python3 -I /home/nodia-admin/nodia-setup/backend/configure-production-backups.py \
  /opt/nodia/candidates/backend-f01b49333688-ff33b6fdbbbc \
  --source-sha f01b493336883403a84b1c80759ce4fc43cbd370 \
  --tree-sha256 ff33b6fdbbbc05167745da9c2fde5f3d19355baf51d51214bbc7121cb6ea1e6f \
  --helper-sha256 ee87cd58428584ab391091257e79862df69b4aabdd3a50e3b6137163fccacf53 \
  --action-sha256 764e7de11f880b0c14f67e445607ee6b430aedce13fc3ce10622c6f427a1847b
```

Crea de forma exclusiva pública nodia0400, backup.json nodia0600 y spool nodia0700.
Configura dump16/TLS verify-full y límites explícitos256MiB/300s. Conserva bytes
originales de runtime.env/redis.env/recovery.json y los cifra en sobre NODCFG01
(AES256GCM + RSA-OAEP-SHA256); sólo ciphertext sale al setup administrativo.
No modifica esos originales ni migra/inicia writers/contacta R2/crea dump.
Si termina, descargar ciphertext y probar descifrado fuera del VPS antes de
aceptar custodia. Si falla, preservar el estado parcial y revisarlo antes de repetir.

### Unidades de backup y rutas canónicas del CLI

`bootstrap-backup-units.sh` instala las unidades sin arrancar ni habilitar timers.
El servicio de backup requiere que la conciliación del journal termine bien;
la rotación la solicita como Wants y conserva su propio control de retención,
con el fallo de conciliación visible por separado. Tras el backup manual y el
restore aislado se habilitaron los timers diario a las 02:30 UTC y cada 5 min.

`/etc/nodia/backup-runner.env` contiene sólo cuatro paths, sin credenciales.
Los scripts apuntan a la ruta canónica del release:

```text
NODIA_AI_BACKUP_SCRIPT=/opt/nodia/releases/backend-f01b49333688-ff33b6fdbbbc/scripts/nodia-ai-backups.mjs
NODIA_AI_JOURNAL_SCRIPT=/opt/nodia/releases/backend-f01b49333688-ff33b6fdbbbc/scripts/nodia-ai-journal.mjs
NODIA_AI_BACKUP_CONFIG=/var/lib/nodia/config/backup.json
NODIA_AI_RECOVERY_CONFIG=/var/lib/nodia/config/recovery.json
```

En f01, invocar el CLI mediante `/opt/nodia/current/scripts/...` no ejecutaba su
main guard porque compara la ruta invocada con la URL real del módulo. Se reparó
el archivo de paths con `pin-backup-runner-paths.py`, sin hotpatch del paquete.
`WorkingDirectory=/opt/nodia/current` se conserva: el cwd real de los escritores
coincide con el release canónico. Cada futura adopción deberá actualizar ambos
paths junto con el release activo y verificar backup/conciliación; dejar los
anteriores no acredita el nuevo paquete y puede fallar `writers_unverified`.
El reparador es específico de la configuración antigua y no es un actualizador
genérico para siguientes despliegues.

### Publicación HTTPS de la API

`enable-backend-proxy.py` aplica `nodia-api.nginx.conf` sólo después del gate de
restore, comprobando la atestación root de la prueba aislada en el PC y la
identidad del release/escritores. Conserva ACME y el certificado IP, valida
Nginx y recarga con restitución del sitio anterior si falla. Esa atestación
expresa evidencia del operador fuera del VPS; no repite la restauración en Linux.

El proxy mantiene `/api/v1` hacia 127.0.0.1:3000, sobrescribe headers forwarded,
no reintenta peticiones y conserva 404 fuera de las rutas previstas. El límite
32 MiB es una envolvente de transporte; no amplía los límites de archivos/DTO.
Buffering deshabilitado no acredita SSE ni WebSocket; el contrato expuesto de
f01 usa polling. La aplicación efectiva y las pruebas externas constan en el
[recibo operativo](../../docs/evidence/production-backend-live-20261112-r01.json).

## Conexión PostgreSQL de sólo lectura

Copiar juntos `check-postgres.sh` y `check-postgres.sql` a
`/home/nodia-admin/nodia-setup/postgres/`. Desde Warp, como nodia-admin:

```bash
bash /home/nodia-admin/nodia-setup/postgres/check-postgres.sh \
  primary.nodia-db--8hqb8b7kvmx4.addon.code.run 29102 nodia_db
```

El puerto externo confirmado es29102; 5432 es interno. El script se invoca sin
sudo. Si falta psql instala exclusivamente `postgresql-client` mediante sudo
(candidato Ubuntu18.6 observado); esa primera contraseña es la de Linux. No
instala ni arranca un servidor PostgreSQL en el VPS. Después pide `USERNAME`
normal de Northflank y psql solicita su contraseña con entrada oculta por TTY:
esa segunda contraseña es la de la base. No usar ADMIN_USERNAME para esta prueba.
La contraseña no se guarda en argumentos, entorno, archivos o historial.

Antes de pedir credenciales resuelve DNS (hasta tres búsquedas, máximo15s) y
comprueba TLS con OpenSSL. Pasa la IP resuelta sólo a esa ejecución mediante
PGHOSTADDR, conservando PGHOST para validar el hostname; no escribe `/etc/hosts`
ni fija la IP en configuración de aplicación. No reintenta autenticación/SQL.

Fuerza `verify-full`, CA `/etc/ssl/certs/ca-certificates.crt`, negociación
PostgreSQL y GSS deshabilitado para exigir TLS. Desactiva psqlrc, usa timeouts,
`default_transaction_read_only=on`, `BEGIN READ ONLY` y `ROLLBACK`. Consulta sólo
metadatos: base esperada, versión, wal_level, recovery, estado TLS de su sesión y
conteo de tablas en catálogos. No ejecuta migraciones, seeds ni lee filas de
negocio. Cero tablas no prueba una base vacía ni habilita un bootstrap.

Resultado sin usuario/contraseña en
`/home/nodia-admin/nodia-setup/postgres/status.json`, modo 0600. La salida de errores
de psql puede incluir usuario/base; no incluye por diseño la contraseña. Un
`complete` acredita sólo este cliente psql; Node/TypeORM/API/Worker, migraciones,
recuperación y rotación tienen comprobaciones separadas. `backend_tls` describe
el tramo observado por PostgreSQL; no confundirlo con la validación TLS del cliente
si hay un proxy intermedio. No reintenta conexiones automáticamente.

Corte2026-11-10: DNS/TCP/TLS verificados desde el VPS mediante OpenSSL sin enviar
credenciales: TLS1.3, cadena y hostname válidos. Desde un PC con IP distinta también
responde al SSLRequest PostgreSQL. El usuario informa que IP policies requiere
plan de pago en su cuenta: se conserva Free y esta prueba no tiene allowlist de
IP. El usuario pospone la rotación para probar conectividad con credenciales
actuales; mantenerla pendiente antes de abrir stakeholders, sin upgrades automáticos.
psql18.6 instalado; primer intento detenido por fallo DNS antes de autenticar
o consultar SQL. Después DNS y TLS volvieron a responder; causa no confirmada.
Helper corregido reejecutado satisfactoriamente: psql autentica y consulta metadatos
READ ONLY con verify-full; servidor PostgreSQL16.14, wal_level replica,
in_recovery=false y backend TLS1.3. No hay tablas de usuario según catálogos;
no demuestra baseline vacía. Ver [evidencia](../../docs/evidence/production-postgres-20261110-r01.json).
Sin migraciones ni seeds. Node se comprobó después mediante el staging separado;
arranque API/Worker y recuperación siguen pendientes. Sintaxis Bash/Python y hashes local/remoto
comprobados; el parser rechaza base incorrecta y modo writable incluso con Python-O.

Fuentes: [psql](https://www.postgresql.org/docs/18/app-psql.html),
[TLS verify-full](https://www.postgresql.org/docs/18/libpq-ssl.html) y
[acceso Northflank](https://northflank.com/docs/v1/application/databases-and-persistence/access-a-database).

## Redis privado

Primera instalación: copiar juntos `bootstrap-redis.sh`, `redis.compose.yml`,
`redis.conf.template` y `redis-cli-auth.sh` a
`/home/nodia-admin/nodia-setup/redis/`. El operador ejecuta:

```bash
sudo bash /home/nodia-admin/nodia-setup/redis/bootstrap-redis.sh
```

El bloque descarga Redis oficial 7.4.12 Alpine fijado por digest, comprueba su
UID 999 / GID 1000 y genera una contraseña aleatoria de 256 bits sólo en el VPS.
No acepta secretos en argumentos ni imprime sus valores. Configuración:

- `template_redis`, publicación exclusiva `127.0.0.1:6379`, bridge dedicado
  `template_redis_private` y volumen `template_redis_data`. No usa `internal:true`:
  en el primer intento impidió publicar el puerto hacia Node en el host. El
  bridge permite salida; la privacidad de entrada se basa en loopback/autenticación.
- AOF/fsync cada segundo; sin snapshots RDB periódicos. Memoria Redis de 256 MiB con
  `noeviction`, límite contenedor de 1 GiB y una CPU: valores iniciales, no capacidad
  probada. Evitar expulsión de contadores de cuotas bajo presión de memoria.
- Proceso sin root, filesystem raíz de sólo lectura, capacidades retiradas,
  `no-new-privileges`, reinicio `unless-stopped` y logs locales de 10m × 3.
- `/etc/nodia/redis.env` root:root, modo 0600 para futuros `EnvironmentFile` de systemd;
  no hacer `cat` ni copiar valores a Git, documentación o logs. El directorio
  `/etc/nodia/redis` es root:root, modo 0700; el `redis.conf` montado en sólo lectura es
  UID 999 / GID 1000 modo 0400. No abrir el directorio para solucionar permisos.
- `/etc/sysctl.d/60-nodia-redis.conf` configura `vm.overcommit_memory=1` para
  permitir el fork de reescritura AOF bajo presión; no elimina los límites del
  contenedor ni sustituye monitoreo. La inspección previa encontró valor 0.

La contraseña del usuario Redis `default` conserva el contrato actual
`REDIS_HOST/PORT/PASSWORD`; la app no configura usuario ACL separado ni TLS para
esta conexión local. Permite administrar esa instancia: no compartirla con otros
servicios ni publicar su puerto. El wrapper lee la contraseña dentro del
contenedor y la entrega al cliente mediante `REDISCLI_AUTH`; no aparece como
argumento o variable en la configuración visible de Docker. `redis-cli -e`
devuelve error ante fallos Redis para que healthcheck no acredite un falso sano.

El bootstrap comprueba PONG autenticado, NOAUTH sin contraseña, conexión real
desde el host por loopback, configuración efectiva y EVAL. Escribe una clave
con TTL de 300 segundos, confirma su AOF con WAITAOF en la misma conexión, recrea el contenedor
conservando el volumen, comprueba la clave y la elimina. Rechaza contenedores o
volúmenes previos para evitar esa prueba sobre una instancia ya usada. No es un
upgrade: ante fallo conserva archivos/datos y exige inspección, sin regenerar
secretos ni borrar volúmenes automáticamente. No ejecutar `down -v`, `volume
prune` ni `FLUSHALL`.

```bash
cat /var/lib/nodia-redis/status.json
sudo bash /home/nodia-admin/nodia-setup/redis/bootstrap-redis.sh verify
sudo docker compose -f /opt/nodia/redis/redis.compose.yml ps
sudo docker logs --tail 50 template_redis
```

`verify` no recrea el contenedor ni cambia credenciales. `complete` acredita
pruebas locales del bootstrap, no integración API/Worker, cierre del puerto 6379 desde fuera,
backup o alertas. AOF no es backup ni protege ante pérdida del VPS; fsync cada
segundo permite perder escrituras recientes en una caída. No se ha probado crash,
carga/OOM ni reescritura bajo presión. No añadir una regla UFW para Redis.

Estado al 2026-11-10: el primer intento con sudo creó Redis saludable; pasaron PONG
autenticado y NOAUTH, pero falló antes de la prueba de persistencia: la red
`internal` dejó sin puerto publicado a Redis. Volumen/secretos conservados.
La reparación se ejecutó satisfactoriamente: autenticación/configuración, acceso
desde el host y prueba de persistencia tras recrear completados, conservando
volumen y credenciales. SSH de lectura confirma listener127.0.0.1:6379; desde
el PC 22/443 conectan y 6379 agota timeout. Ver [evidencia R01](../../docs/evidence/production-redis-20261110-r01.json).
Integración de app, backup/restore, carga/OOM y alertas siguen pendientes.

Continuación utilizada para resolver exclusivamente aquel fallo inicial
(histórica, no volver a ejecutarla tras complete):

```bash
sudo bash /home/nodia-admin/nodia-setup/redis/bootstrap-redis.sh resume-network
```

Ese modo exige el estado fallido de la línea 52 del primer helper, Redis vacío,
imagen/proyecto/volumen/red esperados y permisos de configuración. Instala sólo
el Compose corregido, recrea conservando volumen, compara internamente hashes de
credenciales/configuración, comprueba acceso desde el host y retira únicamente
la red antigua si está vacía y pertenece al proyecto. Después realiza la prueba
de persistencia inicial. No es un modo genérico de reintento o actualización.

`RATE_LIMIT_STORAGE=redis` debe ser explícito. Redis caído/saturado produce 503
en rutas protegidas, sin fallback a memoria. El caché actual abandona reconexión
tras tres intentos; el limiter continúa: probar y resolver/documentar recuperación
de ambos antes del piloto. PONG no cierra esa garantía de aplicación.

Fuentes: [imagen oficial](https://hub.docker.com/_/redis),
[persistencia](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/),
[evicción](https://redis.io/docs/latest/develop/reference/eviction/),
[WAITAOF](https://redis.io/docs/latest/commands/waitaof/) y
[publicación en loopback](https://docs.docker.com/engine/network/port-publishing/).
Contrato local: [ADR003](../../docs/architecture/decisions/ADR-003-api-rate-limiting.md).

## HTTPS inicial

`bootstrap-https-ip.sh` prepara exclusivamente el HTTPS inicial de una IPv4
pública en el VPS nuevo. Se ejecuta mediante sudo del operador, con Nginx,
Certbot Snap >=5.4, UFW y OpenSSL instalados. No configura Node, PostgreSQL,
Redis, autenticación de Nodia, proxy de la API ni CI/CD.

```bash
sudo bash bootstrap-https-ip.sh 166.0.112.187
```

Leer el script antes de ejecutarlo. Certbot pide de forma interactiva los datos
de registro y la aceptación de términos; no se infiere correo ni se aceptan
términos automáticamente. Las contraseñas y claves privadas no van en argumentos,
estado, documentación o Git. El script no modifica SSH ni concede NOPASSWD.

El proceso valida HTTP-01 con un ensayo sin guardar certificados de pruebas,
solicita el certificado público del perfil `shortlived`, configura TLS, instala
un deploy-hook que valida/recarga Nginx y ensaya la renovación con el timer Snap
existente. No crea otro scheduler ni elimina locks de Certbot. Los puertos 80 y
443 se permiten en UFW; HTTP-01 debe seguir accesible para renovar. Se conserva
el archivo default de Nginx y una copia inicial del sitio en
`/var/lib/nodia-https/before`, con permisos privados.

El webroot público, su subdirectorio `.well-known` y `acme-challenge` reciben
modo 0755 explícitamente. Con umask 077, crear sólo el último con `install -d`
dejaba sus padres en 0700 e impedía que Nginx leyera el challenge. La corrección
se limita a `/var/www/letsencrypt`; no abre permisos de `/etc/letsencrypt` ni de
las claves privadas. La prueba GET espera brevemente, de forma acotada, a los
workers nuevos tras la recarga antes de declarar un fallo.

El estado sin secretos está en `/var/lib/nodia-https/status.json`. Un fallo no
declara listo el entorno ni restaura automáticamente certificados ya emitidos.
Si falla `nginx -t`, se repone la configuración de sitio anterior sin recargarla.
Si falla la recarga del servicio, queda el estado failed y la configuración
válida nueva en disco: comprobar el servicio y reconciliar antes de continuar.
Una interrupción HUP/INT/TERM se registra sin declarar completada la emisión.
Revisar la terminal del operador; no repetir una emisión de resultado incierto
sin inspeccionar el estado local de Certbot. El helper rechaza sitios proxy y
sitios habilitados adicionales: no usarlo como despliegue rutinario después de
incorporar la API.

`/tls-check` es una prueba temporal del transporte HTTPS; no acredita readiness
del backend. Además del ensayo local se debe verificar TLS desde fuera del VPS,
incluyendo cadena, SAN IP y caducidad. El timer habilitado y un dry-run positivo
no prueban una renovación automática futura ni reemplazan las alertas de
caducidad. La aceptación funcional y de recuperación se conserva en
[plan99](../../docs/mvp/99-production-deployment-and-cicd-plan.md).

Fuentes: [IP con Certbot](https://letsencrypt.org/2026/03/11/shorter-certs-certbot.html),
[renovación y hooks](https://eff-certbot.readthedocs.io/en/stable/using.html#renewing-certificates).

Corte verificado del piloto (2026-11-10, America/Santiago): certificado público,
HTTP-01 externo, HTTPS externo con cadena/SAN IP validados, renovación simulada
y última recarga exitosa. Ver [evidencia R01](../../docs/evidence/production-https-ip-20261110-r01.json).
No interpretar este corte como garantía de futuras renovaciones ni como API lista.

## Origen del login del portal

El 13 de diciembre de 2026, el asset `apiPath-iR8yZ3eK.js` del portal
`https://nodia-tools.cv/login` definía el API `https://166.0.112.187/api/v1`. El
preflight de `/api/v1/auth/login` devolvió 204 sin
`Access-Control-Allow-Origin` para el origen nuevo. El refresh sin cookie
devolvió 403 `auth:invalid_origin`. Desde `https://nodia-1ge.pages.dev` se
observó 204 con CORS y 401 `auth:session_expired` sin cookie. Nest usa
la misma lista exacta en CORS y en el guard de login, refresh y logout.

Para adoptar el dominio, abrir la sesión administrativa descrita en este
manual y coordinar el reinicio fuera de un despliegue activo. Guardar el valor
anterior de la lista de orígenes. Editar esta variable en
`/etc/nodia/runtime.env` con `sudoedit /etc/nodia/runtime.env` y conservar el
archivo root 0600.

```dotenv
AUTH_ALLOWED_ORIGINS="https://nodia-tools.cv,https://nodia-1ge.pages.dev"
```

Reiniciar `nodia-api.service` desde esa sesión. systemd carga la lista en
el nuevo proceso y valida la configuración antes de iniciarlo. Mantener
`VITE_API_URL=https://166.0.112.187/api/v1`. El vhost
`api.nodia-tools.cv` atiende Ecommerce y devolvió 404 para el endpoint de
sesión durante el diagnóstico.

Desde Windows, ejecutar `python -B ops/production/check-external-api.py`
después del arranque. El verificador exige preflight 204 y refresh anónimo
401 con CORS exacto para ambos portales. También comprueba el rechazo de
`db.nodia-tools.cv`. Si falla el arranque después del ajuste, restaurar
la lista anterior y reiniciar el API en la misma ventana de operación.

Para la aceptación funcional, confirmar `https://nodia-tools.cv` entre
los orígenes JavaScript autorizados del Client ID del portal. Completar un
login de Google y verificar que se pueda recuperar su sesión tras recargar.
[Configuración de Google Identity](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).

**Cierre en producción, 2026-12-16.** La promoción de #229 y #230 pasó por
CI en `c09f0c8a`. Tras cargar ambos orígenes en el VPS, el recibo
`output/production/external-api-latest.json` del 15 de diciembre (UTC)
registró preflight 204, CORS exacto con credenciales y refresh anónimo 401
para ambos portales. `db.nodia-tools.cv` quedó excluido de autenticación.

En el navegador integrado de Codex se cerró la sesión previa y se observó
el portal en modo demo. Desde `https://nodia-tools.cv/login`, el operador
completó el acceso con Google usando una cuenta autorizada. El portal mostró
Inicio, el menú de cuenta y el enlace a Roles antes y después de recargar.
El acceso real y la restauración de sesión pasaron en ese navegador. El
recorrido se limitó al inicio y la recarga en el dominio principal.

## Origen HTTPS de Nodia Ecommerce

`api.nodia-tools.cv` resuelve al VPS por un registro A DNS only.
El vhost `nodia-ecommerce-origin.conf` usa el certificado
`nodia-ecommerce-origin` de Certbot. El puerto 80 entrega el
challenge desde el webroot de Certbot. El puerto 443 permite
GET y HEAD en `/api/v1/ecommerce/storefront/` con upstream local
en el puerto 3000 y caché desactivada. La petición exige la
credencial del renderer.

El drop-in `60-ecommerce-storefront.conf` de `nodia-api` carga
`/etc/nodia/ecommerce-storefront.env`, propiedad de root y modo
0600. El valor se comparte mediante el binding secreto de
Pages del ambiente productivo. La cuenta de operación usa la
sesión administrativa privada. Tras cambiar un binding
verificar el proyecto, el dominio y el ID canónico de Pages.

El bootstrap devuelve `404` con la clave correcta mientras el
hostname no tenga una tienda asignada. Sin clave se obtiene
`403`. Comprobar también
que la entrada anterior de la API sigue en `200`. Después de un
reinicio, verificar el HTTP efectivo durante la ventana de
arranque. En esta ronda se observaron 29 segundos.
[Recibo del origen](../../docs/evidence/ecommerce-f1-21-custom-domain-preview-20261211.md#origen-https-de-producción-después-de-reautenticar).

### Seed de Ecommerce de referencia

EC-F1-21B incorpora la migración aditiva `1794380000000`. Una vez
aplicada y verificado Core, ejecutar el seed únicamente en la instalación
de referencia. Usar el release compilado, las variables de conexión
explícitas de ese ambiente y `BOOTSTRAP_SUPER_ADMIN_EMAIL` de la cuenta
`super_admin` activa.

```sh
node dist/ecommerce/seed-ecommerce-reference.cli.js
```

La primera ejecución devuelve `created` y las siguientes `verified`
con el mismo negocio. Confirmar que el dueño abre Market con Ecommerce
inactivo. La acción de Market crea y selecciona el borrador.
La repetición del seed conserva el estado configurado. Una identidad
distinta se reporta como conflicto de propietario y requiere revisar
la configuración de Core. La reversión de código conserva la tabla
aditiva cuando ya existe el negocio protegido.
[Contrato de referencia](../../docs/features/nodia-ecommerce/implementation/reference-template-and-demo.md#contrato-de-activación-de-referencia).

La instalación de referencia usa `ECOMMERCE_REFERENCE_MARKET_ONLY=true`
en el entorno privado de Server. El dueño con rol activo `super_admin`
abre el Market con Server. Los otros accesos de Market Ecommerce van a
la demo de navegador.
[QA del Market](../../docs/evidence/ecommerce-reference-pilot-market-20261213.md).

La vista embebida usa el alias dedicado
`https://ec-f1-21e-reference.nodia-ecommerce-pilot.pages.dev` en
`VITE_ECOMMERCE_DEMO_ORIGIN` con `VITE_DEMO_MODE=true`. Verificar
`frame-ancestors` para el origen exacto de Client antes de activar la
configuración. CI y CD ligan esa configuración al artefacto de Client.
La promoción de Ecommerce queda en pausa.
[Flujo de ramas](../../docs/mvp/99-production-deployment-and-cicd-plan.md#3-ramas-y-promoción-de-versiones).

## Sesión administrativa compartida

El usuario pide operación autónoma con paso a paso en Obsidian. sudo-rs0.2.13
usa timestamps porTTY; no se cambia sudoers/global ni se concede NOPASSWD.
El operador crea la sesión tmux privada y autentica una vez:

```bash
tmux -f /dev/null -L nodia-deploy new-session -s setup 'sudo -v && tmux -L nodia-deploy set-option -t setup @nodia-ready yes && printf "\nNODIA_ADMIN_READY\n" && exec bash --noprofile --norc'
```

Esperar @nodia-ready=yes y pane bash antes de enviar trabajos sudo-n por SSH.
No capturar el prompt/contraseña. Comprobar usuario, socket, paneID/PID/TTY y
usar recibos de cada comando; sin replay de acciones inciertas. Al completar,
sudo-k y cierre de la sesión. Si expira, sudo-n falla y requiere reautenticación
privada del operador, sin modificar la política para evitarla.


## Identidad restringida para el futuro CD

El bootstrap-deploy-identity.py prepara sólo la identidad nodia-deploy, con
contraseña bloqueada y grupo propio. No instala un updater, concede sudo,
transfiere releases ni activa la app. Usa restrict y forced command en la clave:
solamente status ejecuta el gateway root-owned con Python -I; los demás comandos,
shell y SFTP quedan rechazados. Directorios y authorized_keys son de root; sus
modos0755/0644 permiten lectura de la clave pública sin escritura del usuario.
Los modos se fijan explícitamente al crear directorios aun con umask077.

El helper requiere root y la ruta/hash de una clave pública Ed25519. No acepta
claves privadas. Repetir exactamente verifica estado; divergencias fallan sin
sobrescritura ni eliminación. Ejecutar una sola instancia; revisar manualmente
interrupciones. No crea reglas sudo: no interpreta eso como auditoría de reglas
externas. Autenticación nueva verificada desde el PC (status permitido; id/sudo denegados), según
[plan99§12](../../docs/mvp/99-production-deployment-and-cicd-plan.md#12-identidad-ssh-de-actions-preparada--2026-11-12).

El ensayo mantenido tests/deploy-identity.integration.sh está diseñado únicamente
para un contenedor Ubuntu desechable como root. Rechaza ejecutarse fuera del
contenedor, usa claves generadas dentro y sshd en loopback sin publicar puertos;
no montar claves/configuración del host. Instaló dependencias de Ubuntu26.04 y
pasó26checks. No está conectado como job obligatorio del CI actual. Readiness
remota, secret GitHub y permisos de actualización todavía no acreditados.


Corrección del12 de noviembre: el parser de claves públicas acepta una única
terminación LF/CRLF opcional de ssh-keygen Windows; no reescribe el input y exige
su SHA256 original. Sigue rechazando CR interno, varias líneas/opciones y wire
format incorrecto. Regresión local: python -B -m unittest discover -s
ops/production/tests -p test_deploy_identity_public_key.py -v (4pasadas).
La integración de contenedor ahora usa CRLF y suma28checks; la primera preparación
R01 conserva el recibo de26 y sus hashes históricos. El rechazo real del primer
intento en VPS fue previo a cualquier creación de cuenta/archivo protegido.


Continuidad de identidad: el usuario aplicó el bootstrap corregido y se verificó
SSH real con el par dedicado y host pin. Home/.ssh/gateway y authorized_keys son
root-owned con modos esperados, hashes exactos y grupo propio. No se concedió
sudo por el bootstrap ni se habilitó deploy. Se prepara el guardado por el usuario
de VPS_SSH_PRIVATE_KEY y variables VPS_HOST/VPS_PORT/VPS_USER/VPS_KNOWN_HOSTS en
production; aún no confirmado. Ver plan99§12.2 y recibo live R03.

## Actualizador de backend para operador — preparado, no instalado

Código en development, sin commit ni cambios productivos en esta entrega.
`update-backend.py` es un **operador root**, no el gateway SSH de Actions.
`nodia-deploy` sigue aceptando sólo status: no se añaden upload, shell o sudo.
No hay aún workflow que publique Pages o active automáticamente el backend.

### Preparar e instalar son operaciones diferentes

En el checkout local, `--prepare` crea un directorio nuevo con 14 archivos
revisados y su manifiesto; no usa secretos, no compila ni conecta al VPS:

```powershell
python -B ops/production/install-backend-updater.py --prepare .tmp/production/updater-reviewed
```

El bundle preparado en esta entrega es `.tmp/production/updater-bundle-1b7969ae4d1a`;
manifiesto SHA256 `8c90a8378e39b35b0455f6d93222a51161f64cf0fa0f7378274a65992e592f3f`.
Es una salida regenerable, no una dependencia única de un temporal. Si cambia un
asset, preparar y revisar otro bundle con su nuevo digest.

**Instalación futura, no ejecutada:** tras el ensayo completo de systemd, copiar
ese bundle revisado a Linux y ejecutar su instalador como root con
`--install <directorio-bundle> --manifest-sha256 <digest-revisado>`.
Instala assets root-owned en `/usr/local/lib/nodia`, settings privados y el
include Nginx que devuelve 503 cuando existe el flag de mantenimiento. Verifica
las siete unidades existentes y el sitio exactos; nginx -t precede a reload.
No reinicia API/worker ni cambia SSH/sudoers. Una recarga fallida requiere
reconciliación; no declarar éxito por tener configuración escrita en disco.

### Entrada revisada del operador

El ZIP original descargado de Actions se coloca en
`/home/nodia-admin/nodia-setup/backend/server-<run_id>-<run_attempt>/<artifact_id>.zip`.
No descomprimir/recomprimir: la API oficial informa el digest de ese ZIP, distinto
del tar interior. Preparar como root una solicitud JSON 0600, sin symlinks, en
`/var/lib/nodia-updates/requests/<operation_id>.json`. Esquema exacto:

```json
{
  "schema_version": 1,
  "operation_id": "<32 caracteres hexadecimales nuevos>",
  "artifact_directory": "server-<run_id>-<run_attempt>",
  "artifact_id": "<ID numérico oficial de GitHub>",
  "artifact_zip_sha256": "<SHA256 del ZIP original de Actions>",
  "source_sha": "<SHA completo del commit master con CI success>",
  "expected_current_release": "<backend-SHA12-tree12 observado>",
  "expected_current_tree_sha256": "<tree SHA256 observado>"
}
```

Los marcadores no son valores ejecutables. El actualizador debe estar instalado
y el artefacto real todavía disponible; actualmente no existe un artefacto de
Actions para este código. El repositorio público permite consultar metadatos sin
token; convertirlo en privado exige diseñar autenticación explícita, sin omitir
la comprobación cuando la API rechace acceso.

Comandos futuros dentro del VPS, con ruta/ID reales:

```bash
# PLAN: verifica origen, paquete, versión actual y prepara candidato separado.
# Escribe estado/directorios; no crea backup, migra, detiene ni inicia la app.
sudo python3 -I /usr/local/lib/nodia/update-backend.py --request /var/lib/nodia-updates/requests/ID_PLAN.json

# APPLY: otra solicitud revisada con operation_id NUEVO; sí modifica producción.
sudo python3 -I /usr/local/lib/nodia/update-backend.py --request /var/lib/nodia-updates/requests/ID_APPLY.json --apply
```

Un ID ya usado se rechaza incluso si fue plan. También se bloquean intentos
anteriores con efectos pendientes. No borrar sus estados para poder continuar.

### Secuencia de apply

1. Adquirir el lock de instalación. Autenticar ZIP/digest, SHA/run/intento/evento,
   workflow y master actual en GitHub antes de extraer. Verificar cuatro archivos,
   tar/inventario, versión vigente, unidades, ausencia de drop-ins, PIDs/cgroups,
   rutas canónicas y espacio libre con margen. No ejecutar código de PR.
2. Guardar estado de timers, pausarlos y esperar servicios de backup/rotación
   libres. Activar mantenimiento HTTP503 sin afectar ACME/TLS-check.
3. Pedir backup nuevo **con API/worker todavía activos**. Exigir unidad exitosa y
   un único recibo ready posterior al cursor journal, con InvocationID nuevo,
   tiempos/digest/tamaño válidos. La CLI existente puede rotar/prunar R2: un
   fallo ya puede haber tenido efectos remotos, no se repite automáticamente.
4. Esperar trabajo local cerrado/confirmado hasta 120s. Detener API/worker de forma
   normal; exigir éxito y cgroups vacíos. Repetir gates SQL y probe TLS/Redis/R2.
   Unknown remoto histórico cerrado con su ACK no se trata como ejecución viva;
   trabajo local incierto o sin confirmación sí bloquea.
5. Registrar intención y ejecutar una única migración incremental TypeORM en
   transacción all, como nodia y sin AppModule, seed, synchronize o build. El
   prefijo de migraciones existente debe conservar nombres y hashes exactos.
6. Con escritores/timers detenidos, actualizar paths canónicos del runner de
   backups y current. Son escrituras coordinadas, no una transacción atómica
   entre archivos. Arrancar API/worker; comprobar versión/PIDs, ledger, HTTP local
   y dependencias. Retirar mantenimiento, probar HTTPS público y restaurar el
   estado previo de timers. Registrar la versión efectiva sólo al completar.

Cada fase registra intención antes del efecto. Un fallo tras comenzar efectos
conserva estado privado y bloqueo. El actualizador intenta reponer
mantenimiento, con la recuperación de tráfico descrita abajo para
`backup_requested`. Revisar `/var/lib/nodia-updates/attempts/<ID>/state.json` y
diagnósticos privados. El rollback automático, la restauración de DB, el replay
de migraciones y el reinicio del release anterior permanecen fuera de este
flujo. SIGKILL o un corte eléctrico pueden interrumpir la recuperación. En ese
caso, comprobar el último efecto antes de continuar.

### Recuperación de tráfico ante un fallo de respaldo

En el candidato del [ADR109](../../docs/architecture/decisions/ADR-109-phase-aware-production-deploy-recovery.md),
un fallo de `backup_requested` anterior a cualquier intención de migrar
registra el intento fallido y `BLOCKED.json` antes de recuperar tráfico. El
actualizador confirma el release y su configuración de respaldo, comprueba el
ledger en solo lectura por TLS y valida que API y worker sigan activos sobre
ese release. Retira solo el mantenimiento de la operación y verifica HTTPS
200 y el preflight CORS. Si la verificación de disponibilidad falla, intenta
reponer mantenimiento.

El intento conserva el error original y `automatic_retry_allowed: false`.
`availability_recovery` indica `pending`, `restored` o `failed`.
`backup_timers_recovery` indica `restored`, `deferred` si algún proceso
local de respaldo sigue activo, o `failed` si falló su restauración. Los
timers restaurados retoman su programación habitual, incluido un disparo
previsto por systemd si el timer persistente venció durante la pausa.
El CD exige conciliación para admitir otra entrega.

La [adopción en el VPS](../../docs/evidence/cd-backup-failure-recovery-20261118.md)
usó `refresh-backup-failure-recovery.py`. El instalador revisa el manifiesto
del paquete y los pins instalados con los locks de recepción e instalación.
Por defecto comprueba el estado y devuelve `backup_failure_recovery_dry_run`.
Con `--apply`, conserva los originales, sustituye la política y el actualizador
con sus pins, y verifica de nuevo release, servicios, API y CORS. Ante una
interrupción, inspeccionar el registro privado antes de continuar. La ejecución
requiere el hash revisado del instalador y el del manifiesto que fija el release
y los archivos anteriores.

### Qué se probó y qué falta

- 48 tests Node y 17 Python: validaciones, cambios, procedencia, errores y orden
  de efectos con adaptadores controlados. No prueban todo systemd real.
- SQL real en PostgreSQL16 desechable: 39 checks, usuario sin superpoderes y
  Node UID900, TLS verify-full con CA sintética; 45 migraciones f01 → una JS
  sintética46. Incluye 21 estados/ACK, prefijo/ledger, hostname TLS incorrecto,
  lock ocupado y rollback SQL ante migración fallida; salida JSON sin SQL crudo.
- Nginx real aislado: instalación/include, 200→503→200, ACME/TLS-check accesibles,
  repetición de instalación y modos/propietarios. systemctl reload sustituido en
  el contenedor; no acredita un corte completo con systemd PID1.
- Paquete Linux f01 real sin recompilar: tree original de 24.491 archivos.
- Pendiente: ensayo de actualización integral con systemd real, timers/backup y
  API/worker; paquete final Teacher de 48 migraciones; CI real del SHA integrado;
  instalación/adopción en VPS y transporte/orquestación CD bajo identidad mínima.

Tests mantenidos (Docker local; no montar secretos ni conectar producción):

```powershell
node --test ops/ci/*.test.mjs ops/production/tests/update-backend-action.test.mjs
python -B -m unittest discover -s ops/production/tests -p 'test_backend_update*.py'
# Proporcionar explícitamente un paquete f01 precompilado y su hash real:
python -B ops/production/tests/update-backend-sql.integration.py --runtime-archive RUTA_RELEASE_F01.tar.gz --runtime-sha256 SHA256_REAL
```

El último runner verifica/extracta el tar con las funciones de staging y elimina
sólo sus contenedores/red/volúmenes propios al terminar. Alternativa de laboratorio:
`--runtime-volume <volumen-preparado>` con `/runtime-r02`; ese volumen externo no
se elimina. No depende implícitamente de un temporal o volumen específico.
El test Nginx es `tests/updater-maintenance.integration.sh` dentro de Ubuntu
desechable; rechaza un host normal. Evidencia y límites consolidados en
[R01](../../docs/evidence/production-ci-artifacts-updater-20261112-r01.json).

## Transporte CD instalado — 2026-11-12

Se instaló el bundle revisado con manifiesto
`e9690a51721272516741d49f5882275446dc442ae193efbe12c2c805ad88cf16`;
su bundle updater tiene SHA256
`18579160e69fa243fdf3f46c99e78a0f19399a23ab69329fd2660e5aaefe105f`.
Fuente/changes continúan en development sin commit. Instalación no equivale a
desplegar otro backend. API/worker siguen activos en f01, HTTPS200, sin operación
apply productiva. [Recibo vivo](../../docs/evidence/production-cd-transport-live-20261112-r01.json).

`install-production-cd.py --prepare <directorio-nuevo>` genera17assets y dos
manifiestos (19archivos en total); no accede al servidor. Su `--install` necesita
root y el SHA256 revisado; valida la identidad bloqueada/sin grupos adicionales,
una única clave Ed25519 con forced-command/fingerprint, directorios protegidos y
unidades existentes antes de habilitar el transporte. Nginx incorpora el include
de mantenimiento, se verifica y recarga; API/worker no se reinician. No usar el
bootstrap original de identidad para sobrescribir ahora el gateway actualizado.

El usuario nodia-deploy tiene una sola regla sudo de argv fijo, validada por
visudo; no es sudo genérico ni shell privilegiada:

```text
nodia-deploy ALL=(root) NOPASSWD: /usr/bin/python3 -I /usr/local/lib/nodia/deploy-backend-receiver.py
```

El gateway valida comandos SSH tipados y serializa un header JSON acotado. El
receiver root vuelve a validar todo, exige SUDO_USER/UID correctos y sus assets
root-owned/pinned. No acepta argv adicional, rutas libres, shell, SFTP o código
subido para ejecutar como root. El código Node del paquete se ejecuta como nodia.

| Comando SSH | Resultado permitido |
| --- | --- |
| `status` | Versión observada por manifiesto y procesos/PIDs/cwd/exe/cgroups, bloqueos y API/worker activos |
| `status <operation_id>` | Consultar fase y resultado seguro de una operación existente |
| `upload <artifact_id> <zip_sha256> <run_id> <attempt> <bytes>` | Recibir ZIP original por stdin, comprobar tamaño/hash/EOF y guardar root0600 |
| `deploy <operation_id> <artifact_id> <zip_sha256> <run_id> <attempt> <source_sha> <expected_release> <expected_tree>` | Crear solicitud root0600 e iniciar una unidad systemd fija/asíncrona del updater |

Upload usa `/var/lib/nodia-updates/incoming/server-<run>-<attempt>/<id>.zip`,
sustituyendo la ruta de entrada administrativa descrita en el corte anterior.
Límite768MiB por ZIP, cuota2GiB/10archivos, margen2GiB de disco y deadlines
total240s/idle20s. No sobrescribe duplicados ni elimina parciales por error. Una
cuota alcanzada bloquea nuevas subidas: revisar operaciones y retirar sólo
entradas ya reconciliadas con procedimiento de mantenimiento; esta entrega no
implementa retención automática de releases/diagnósticos.

Deploy escribe intención durable **antes** de crear la solicitud y antes de
systemd-run. Unidad `nodia-cd-<operation_id>.service`, Restart=no, independiente
de la conexión SSH. Repetir exactamente el ID consulta el resultado sin volver a
iniciar; cambiar el contenido con el mismo ID falla. Un resultado unknown exige
reconciliación; no se transforma en éxito o en otro apply. Lock de receiver y
lock de instalación son distintos para que el proceso hijo tome el suyo.

La conexión real nueva desde el PC con la clave dedicada/host pin devolvió
deployment_ready, blocked=false, f01 y ambos escritores activos. La petición
`sudo -n true` por ese SSH fue rechazada por el parser antes de ejecutar sudo.
Siete assets públicos instalados coinciden por hash con el bundle. Se invalidó
sudo en la terminal administrativa y se cerró la sesión tmux. Esto todavía no
prueba conexión desde runner GitHub ni permisos efectivos del token Cloudflare.

### Ensayos mantenidos de esta continuación

```powershell
python -B ops/production/tests/updater-systemd.integration.py
python -B ops/production/tests/deploy-transport.integration.py
python -B ops/production/tests/update-backend-sql.integration.py --runtime-volume nodia-ci-artifact-f01 --candidate-dist nodia-server/dist
```

Los dos primeros crean contenedores systemd PID1 propios con privileged y
cgroup namespace privado, sin montar cgroups del host, secretos o puertos. La
red del contenedor de ensayo es none; imágenes/dependencias se preparan antes.
El tercero exige una fixture f01 explícita; alternativamente usar runtime-archive
y runtime-sha256 como en §anterior. candidate-dist es opcional y sólo un fixture
compilado local: no demuestra procedencia Git de un release productivo.

- Systemd20checks: timers/backup journald InvocationID/cursor, procesos y
  cgroups reales, parada/cambio/arranque, cleanup de unidades y versión efectiva;
  backup stale se rechaza antes de parar/migrar. App/datos de backup, SQL/probe,
  preparación GitHub y mapeo HTTP público son fronteras sintéticas explícitas.
- Transporte25checks: SSH/sudo/systemd/Nginx reales, status, regla exacta,
  subida/hash/modos, rechazos de shell/SFTP/sudo libre/truncados/duplicados,
  ejecución asíncrona. GitHub sin red falla antes de efectos, conserva PIDs/current;
  repetir consulta sin reiniciar unidad. App/manifiesto son sintéticos.
- SQL47checks en PostgreSQL16/TLS real: conserva los39 anteriores y agrega
 45→48 reales de Teacher desde dist explícito; tres migraciones,102tablas públicas
  y68entidades ORM observadas. Las tablas Teacher adicionales no son entidades
  ORM nuevas; no se afirma que TypeORM cubra sus reglas funcionales. Sin seed/IA.
- Dos correcciones del harness, no del producto: pg_isready usa TCP para esperar
  al servidor final en vez del socket temporal de initdb; el conteo ORM se separa
  del número de tablas públicas. Los intentos con expectativas incorrectas no
  modificaron producción; el pase final conserva el alcance real.

Pendientes reales: CI/CD del SHA final desde GitHub y primer apply productivo con
sus recibos/versión/smoke; empaquetado del checkout committed de development tras
terminar el WIP; mantenimiento de retención de paquetes/diagnósticos. El usuario
mantiene a su cargo la promoción a master; no se crea por instalar este transporte.

## Diagnóstico Teacher de sólo lectura sobre f01

`diagnose-teacher-qualification.py` instala el helper MJS fijado por hash y lanza
una unidad temporal como `nodia`. PID1 lee `runtime.env`; el operador no copia
credenciales. Requiere sudo privado y el release f01 exacto, validado contra sus
exports/manifiesto. No iniciar este helper como sustituto de la calificación.

```bash
sudo python3 -I /home/nodia-admin/nodia-setup/backend/diagnose-teacher-qualification.py \
  --helper-sha256 cb55f9d631e3c83d713f27445d7afb7782830625c56a1c8363e1dcdc9ac30a77
```

Sólo SELECT/READ ONLY/ROLLBACK con TLS verify-full, límites de tiempo y100
conexiones activas como máximo. Devuelve tablas presentes y cuentas por selección
y configuración; no imprime fields, credenciales o snapshots privados. No observa
al proveedor, genera, califica, migra ni reinicia API/worker. Pruebas:6Node+3Python.

Resultado aportado por el operador el2026-11-13: tabla de calificaciones Agentic
presente con0filas; ambas selecciones configuradas sin recibo; tabla por propósito
ausente. SSH público confirmó f01 con45migraciones empaquetadas, sin la migración
TeacherPurposeQualification, API/worker activos. La sesión autenticada y el
catálogo no suplen esa evidencia. Actualizar primero el backend/esquema mediante
el flujo de release autorizado y después calificar la selección exacta; no copiar
recibos de laboratorio ni conceder disponibilidad desde Client. [verificación consolidada](../../docs/mvp/96-nodia-teacher-implementation-plan.md#verificación-local-y-diagnóstico-de-producción--2026-11-13).

## Configuración de Ecommerce y validación del VPS · 2026-12-12

El [intento 1 de CI](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49037381778/attempts/1)
de `198b69466` se detuvo en la consulta inicial con `backend_status_failed`.
La identidad restringida devolvió `installed_service_changed_or_overridden`.
El inventario de la API incluía `60-ecommerce-storefront.conf`, instalado
para el origen de la tienda. La unidad base y las extensiones registradas
seguían en sus rutas. La comprobación falló antes de generar artefactos.

El operador [refresh-storefront.py](refresh-storefront.py) registra
exclusivamente la plantilla revisada de la API en `settings.json` mediante
`ecommerce_storefront_dropin_sha256`. El updater verifica el archivo de
entorno con metadatos de sistema, sin leer la credencial. Exige propietario
y grupo root, modo 0600, archivo regular no vacío y ruta protegida. El
worker y el registro de consumidores de IA conservan su inventario.
El control se mantiene cerrado para cualquier otro nombre, contenido,
unidad o permiso. El instalador inicial sin esta huella sigue rechazando
la extensión. Revisar el inventario de `ai-runtime/register-consumers.py`
antes de una futura reinstalación de esos consumidores.

### Procedimiento histórico del operador

La intervención ya se aplicó en el VPS. La integración en
`development` registra el verificador y sus pruebas.
El operador histórico conserva las huellas de los archivos revisados
del commit [4023cd5a5](https://github.com/oscarvalenzuela25/Nodia/commit/4023cd5a590ca0c0c61e1d99ba294fb6989e955d).
En ese recibo, `update-backend.py` corresponde a ese commit exacto.

1. Verificar el estado real por SSH restringido y confirmar el rechazo
   anterior. Contrastar la versión activa, la unidad y los archivos de
   configuración mediante la sesión administrativa de confianza. No
   extraer variables ni secretos. Verificar la huella del operador antes
   de ejecutar sus bytes con Python aislado en la sesión autenticada.
2. Preparar un directorio privado con los dos helpers `refresh-production-cd.py`
   y `refresh-post-migration-cd.py`, el `update-backend.py` revisado y
   `storefront-adoption.json`. El manifiesto de versión 1 lleva
   `schema_version`, `expected_current` (source_sha, package_tree_sha256,
   release_id) y `previous_assets` con los SHA-256 revisados de los cinco
   archivos del updater y los cuatro del transporte. Verificar los bytes
   contra la revisión desplegada antes de construir el manifiesto.
3. Ejecutar primero con `--bundle DIRECTORIO --manifest-sha256 SHA256`.
   Debe devolver `storefront_dry_run`. Sólo entonces repetir con
   `--apply` para ese mismo paquete. Bajo ambos locks, el operador revisa
   versión, integridad del árbol, operaciones previas, unidades, procesos
   y API local. Guarda originales y manifiesto en el directorio privado
   `storefront-refresh-<sha256>` del estado del updater. Reemplaza el
   updater y su configuración, y verifica el receptor instalado y los PID
   antes de guardar `receipt.json`. Ante un intento incompleto, inspeccionar
   los originales y el estado efectivo bajo los mismos locks. No reenviar
   la operación ni borrar el registro para permitir un reintento.
4. Comprobar `deployment_ready`, `blocked=false`, versión y procesos
   por la identidad de Actions. Cerrar la autorización temporal de sudo.
   Reanudar la CI fallida cuando master conserve el SHA revisado.

La intervención verificó la versión `78694c918` antes y después, con los
mismos PID de API y worker. No se reiniciaron servicios ni se ejecutaron
migraciones durante la corrección. El [intento 2](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49037381778/attempts/2)
pasó la consulta inicial. El resultado de cada despliegue se acredita por
separado con su recibo.

## Baseline de CD y configuraciones registradas de IA — 2026-11-13

La promoción PR6 alcanzó master `7aa1da88`. El [run43362648327](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43362648327)
falló antes de construir o desplegar: `cd-vps.mjs baseline` informó
`backend_status_failed`. La misma consulta con la clave SSH restringida devolvió
`writer_process_not_verified`. API y worker estaban activos en f01; el receptor
todavía exigía `DropInPaths` vacío, aunque el updater ya validaba los dos drop-ins
registrados de Codex/Gemini. No fue un fallo de credenciales SSH ni una migración.

El receptor corregido importa únicamente los bytes del updater instalado,
protegido root0644 y fijado por SHA en settings root0600. Reutiliza su regla
`Host.service_overrides`: hashes base obligatorios, registro privado exacto,
inventario/rutas/bytes de los dos drop-ins y estabilidad entre consumidores.
Sin registro sólo admite ausencia de overrides. UID, PID, cgroup, cwd, ejecutable
y argumentos de cada proceso siguen siendo obligatorios. No habilita overrides
genéricos, cambia las claves ni concede shell al usuario de despliegue.

`refresh-production-cd.py` permite al operador instalar exclusivamente esa
corrección. Exige sudo privado, digest anterior y nuevo distintos, gateway y
updater intactos; obtiene ambos locks de receptor e instalación. Antes de escribir
ejecuta el status de los bytes revisados, conserva originales privados y reemplaza
únicamente receptor0644 y su pin en receiver-settings0600. Verifica de nuevo el
release; no cambia current, unidades, secretos, nginx, sudoers, API o worker.

```bash
sudo python3 -I /home/nodia-admin/nodia-setup/backend/cd-baseline-fix-20261113/refresh-production-cd.py \
  /home/nodia-admin/nodia-setup/backend/cd-baseline-fix-20261113/deploy-backend-receiver.py \
  --sha256 25d32d5a6538dea3dde00f3e81f4fb5c15df8287274819bf054280b28b27f764 \
  --previous-sha256 01f5929c9cb803e3d950674c6d4adc8ba13af012380f05d4b9fd18b2eaac83d3
```

Los parámetros son hashes de código, no secretos. Revisar los hashes del paquete
transferido antes de autenticar sudo. Los originales quedan bajo
`/var/lib/nodia-updates/receiver-refresh-<SHA256>/`, sin sobrescribirse. Si se corta
entre los dos reemplazos, el receptor rechaza el pin incoherente: conservar el
estado y reconciliar manualmente, sin repetir automáticamente ni relajar checks.
Sólo después de comprobar `deployment_ready` por una conexión SSH restringida
nueva puede repetirse el baseline fallido; no reintentar un apply de resultado
incierto. La instalación administrativa y la prueba desde GitHub son verificaciones
distintas y deben registrarse con su resultado efectivo.

Validación local del arreglo:21/21 regresiones del receptor y10/10 del refresco
en Linux root sin red;29 comprobaciones en el fixture con SSH/sudo/systemd/Nginx
reales. Las pruebas de propietario/modos requieren ese entorno; el job CI normal
sin root no demuestra esos permisos. App/manifiesto del fixture son sintéticos;
no consulta PostgreSQL/R2/IA. Recibo transitorio bajo output/production, sin añadir
otro JSON versionado. Copia al VPS comprobada por SHA: receptor25d32d5a… y
helper857d9203…. El operador completó el refresco con sudo privado: nuevo SHA
instalado, mismo current/f01 y mismos PID428730/428737. Una conexión nueva como
nodia-deploy con clave/host pin reales devolvió deployment_ready, blocked=false
y ambos servicios activos. Se relanzaron sólo los jobs fallidos del run original:
el intento2 pasó el baseline (job131684277110, incluido el paso SSH del backend)
y continuó Changes/pipeline. Esto no acredita todavía build ni apply completos.
Código versionado en [PR7 hacia development](https://github.com/oscarvalenzuela25/Nodia/pull/7);
no se fusionó automáticamente ni se alteraron las ramas del checkout principal.

## Diagnóstico de una operación CD fallida, sin replay

`inspect-backend-operation.py <operation_id>` requiere sudo privado. Lee sólo el
intento indicado bajo `/var/lib/nodia-updates/attempts/`, con ID32hex, rutas
root protegidas, archivos regulares sin symlinks y límites de tamaño/inventario.
Devuelve códigos permitidos de state/recibos y pistas de una lista fija; excluye
mensajes libres, trazas, URIs, usuarios, contraseñas y variables de entorno. No
ejecuta el updater ni modifica estado, unidades o base de datos.

```bash
sudo python3 -I /home/nodia-admin/nodia-setup/backend/inspect-backend-operation.py \
  37364cfb1765d6c2a24162d842066691
```

El helper transferido se fija por SHA antes de ejecutarlo. Seis pruebas Linux
aisladas verifican redacción, límites, modos/rutas y ausencia de escrituras.
La salida es diagnóstica y puntual; no constituye una conciliación o autorización
para repetir un efecto. No pedir ni copiar el contenido crudo de last-command.log.

`backend_operation_requires_reconciliation` significa que la consulta de una
operación devolvió failed/unknown. Primero consultar ese ID y determinar fase,
efectos y diagnóstico privado; conservar solicitud, subida e intento originales.
Una fase failed no se cambia a complete para desbloquear CD. El ID deriva del
artefacto y CI de origen; un nuevo dispatch del mismo CI no es un nuevo intento
autorizado. Tras corregir y verificar el motivo, la continuación debe mantener
los gates de CI/master/artefactos e identidad, sin borrar recibos ni crear IDs al
azar. Un nuevo origen CI sólo corresponde a una intención nueva y revisada.

### Preflight WRITABLE_STATE: corrección verificada — 2026-11-13

La operación37364cfb… falló en prepare: el inspect SQL devolvió verified/read_only
con TLS, pero el probe devolvió configuration_invalid. El validador local,
ejecutado en el mismo sandbox, identificó WRITABLE_STATE. node_job tenía
ProtectSystem=strict y ninguna excepción para el estado de Nodia; el validador
comprueba W_OK en home/codex. La unidad base y el staging inicial ya concedían
esas rutas. No fue un fallo de contraseña PostgreSQL ni de login IA.

Se añade exclusivamente `ReadWritePaths=/var/lib/nodia/home /var/lib/nodia/codex`
a node_job. Configuración y releases continúan read-only; UID/GID, capacidades
vacías, NoNewPrivileges, secretos vía EnvironmentFile y el resto del aislamiento
permanecen. La prueba real systemd reproduce EROFS con la unidad anterior y
verifica acceso sólo a esos directorios con la corregida, incluidos intentos
fallidos de escribir configuración/releases incluso cuando el archivo es de nodia.

Para el refresco operatorio, el paquete contiene update-backend.py,
refresh-backend-updater.py y su dependencia revisada refresh-production-cd.py
(SHA857d9203…). Este último aporta las funciones de rutas/archivos/reemplazo;
sus bytes se verifican antes de ejecutarlos. El helper requiere el intento fallido
exacto en preparing, sin efectos/migraciones, los dos locks libres y todos los
assets/pins actuales coherentes. Guarda originales privados sincronizados antes
de sustituir únicamente el updater0644 y su pin en settings0600; preserva los
demás campos, el receptor, el registro IA y el estado de la operación.

```bash
sudo python3 -I /home/nodia-admin/nodia-setup/backend/cd-preflight-fix-20261113/refresh-backend-updater.py \
  /home/nodia-admin/nodia-setup/backend/cd-preflight-fix-20261113/update-backend.py \
  --sha256 703791f5a5b928e34c8ef7bff341f5089839fa6894336c6530e9f14e80e62adc \
  --previous-sha256 266d409cfcea4ea05b5704042ef1305afff439a244c0340d2f8f6ff577003b56 \
  --failed-operation 37364cfb1765d6c2a24162d842066691
```

**Este refresco ya se ejecutó** tras revisión y pruebas; no repetirlo. Originales en
`/var/lib/nodia-updates/updater-refresh-<SHA>/`. Un fallo parcial entre código/pin
bloquea las comprobaciones posteriores; conservar el estado, sin reintentar o
restaurar automáticamente. Las lecturas de staging son acotadas por descriptor
y rechazan symlinks/FIFO/crecimiento antes de ejecutar código root.

Validación:70 regresiones Python root sin red y25 checks systemd reales aislados.
La configuración original falló en el VPS; el mismo validador con la excepción
exacta pasó sin red/app. Tras instalar, el Host.node_job real verificó el candidato
backend-60494715e629-406369a3c039, sus inventarios, SQL READ ONLY45→48/3pendientes,
PostgreSQL TLSv1.3, Redis autenticado y R2 HeadBucket. Sin migrar, cambiar current,
reiniciar API/worker o modificar el intento fallido. Resultados privados bajo
diagnostics/preflight-0d8ef08d70834ebea2cc8be0db6366cf; sin JSON nuevo versionado.

Esto concilia por observaciones el fallo anterior a efectos y valida el arreglo
para ese candidato; no convierte el ID fallido en success ni acepta otro paquete.
La continuación usa una nueva revisión/CI/artefacto de master tras el PR normal,
con los gates de procedencia y preflight completos. El primer apply, sus tres
migraciones, backup, readiness y Pages siguen pendientes de ese CD nuevo.

Cierre administrativo: sudo invalidado en la PTY y sesión tmux temporal cerrada.
API/worker conservaron PID476489/476487; no quedaron unidades update-action
activas. No se amplió sudoers ni se habilitó root por SSH.

### Parada SIGTERM satisfactoria y recuperación anterior a migraciones — 2026-11-13

Incidente CD43473542741, intento f452dfa82420d710757945a652f0b172:
`stopping_writers`, `writer_shutdown_not_clean`, efectos iniciados y migración
no solicitada. Ambas unidades terminaron con inactive/success/PID0 y waitid2/15.
El actualizador confundía la terminación por SIGTERM tras cleanup con fallo.
La corrección añade sólo esa pareja a(0,0)/(1,0); exige además cgroup vacío y
conserva quiescencia SQL. No acepta KILL, abort/core, timeout o salida no cero.

El503 de mantenimiento no tenía cabeceras CORS y por eso el navegador lo describió
como CORS. No se cambia allowOrigins ni se añaden comodines. Tras leer estado y
verificar f01/f01 con45migraciones y0pendientes/trabajos, se recuperó exclusivamente
el mismo release. API/worker y timers activos; OPTIONS auth/refresh204 y auth/me
anónimo401 con origen/credenciales correctos, comprobados local y externamente.
No hubo migraciones, cambio de current, restore SQL, inferencia o deploy Pages.

La recuperación registra intención antes de iniciar procesos y recibo privado
independiente; estado fallido y BLOCKED quedan idénticos. El job completo y sus
diagnósticos están en el VPS, no son una receta para repetirlo:

```text
/home/nodia-admin/nodia-setup/backend/admin-jobs/restore-same-release-3ee9eac5c9d94e6992589522b33386f6/
/var/lib/nodia-updates/same-release-recovery-f452dfa82420d710757945a652f0b172.json
```

Comprobaciones de lectura repetibles:

```bash
systemctl is-active nodia-api.service nodia-ai-worker.service \
  nodia-ai-backup.timer nodia-ai-backup-rotate.timer
readlink /opt/nodia/current
curl -i -X OPTIONS https://166.0.112.187/api/v1/auth/refresh \
  -H 'Origin: https://nodia-1ge.pages.dev' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type'
```

No borrar BLOCKED, editar phase/effects_started o reintentar el apply fallido.
La disponibilidad recuperada no elimina la barrera del CD. La conciliación
posterior es operatoria y verificable por ambos gates; sólo habilita una intención
nueva conforme al [ADR099 propuesto](../../docs/architecture/decisions/ADR-099-pre-migration-deployment-reconciliation.md).
**Conciliación finalizada:** updater3fb13508…/política15697a43…/receptorb2880ea7…
instalados, pins coherentes y originales privados en
`/var/lib/nodia-updates/shutdown-fix-assets-f452dfa82420d710757945a652f0b172/`.
El refresco tomó ambos locks, verificó los hashes anteriores y los recibos de
recuperación y conservó current, PID y estados. Una escritura parcial rechaza la
validación por hash: inspeccionar, sin rollback/retry automático.

El helper operatorio `reconcile-pre-migration-update.py` está limitado al fallo
observado. Usa IO857d9203… del sibling `refresh-production-cd.py`; código y todos
los assets se verifican por bytes antes de ejecutarse. Exige los hashes explícitos
de ambas configuraciones instaladas, request y recuperación completa. Toma los
locks, registra intent exclusivo, verifica release/inventario, ambas copias del
request, SQL READ ONLY/TLS45/45 sin trabajos, procesos, CORS y timers. Después
guarda `recovered-manifest.json`0600 y `pre-migration-reconciliation.json`0600
en el intento, con fsync; cualquier interrupción exige inspección, sin replay.

Comando equivalente al helper ya ejecutado mediante bytes revisados; **no repetir**:

```bash
sudo python3 -I -B /home/nodia-admin/nodia-setup/backend/cd-shutdown-fix-20261113/reconcile-pre-migration-update.py \
  --settings-sha256 516203c58b8f20a27b3b75a5cf96a4d63e2ec9e1938ca0eeb54b6411e8d01e32 \
  --receiver-settings-sha256 e2fdd62ee2da08d9a5c30f25b4cf4e3403c1f29ea6347435825df879d6406ae6 \
  --recovery-sha256 d0f9cc4990e551b85d3070f88fb6a4eddf6738e8b447f3c5415edb4cbdbe56e4 \
  --request-sha256 2171371585e11679a51faa99dac7c215b0f492af0608a9f036744e3d16e89240
```

ACK y copia privada del manifiesto quedan ligados a estado/request/BLOCKED/
recuperación/manifiesto exactos. Ambos gates revalidan el ACK aun si el estado se
altera para aparentar ser terminal. Sólo cierra ese fallo histórico para una
operación nueva; no permite reaplicar el ID, ignorar otro fallo o saltar un
submission pendiente. Mantener juntos esos archivos históricos durante limpieza.

Resultado SSH: deployment_ready/blocked=false con API/worker activos; consulta
del ID original sigue failed y no reintentable. Esquema45 y f01 intactos. Sudo
invalidado y tmux cerrado. Se requiere promoción por PR y CI/CD nuevos.

Pruebas finales:60Python root sin skips +4SQL/Node y28checks systemd descritos en
99§22. CI ejecuta los60 en python:3.12-slim-bookworm fijado por digest, sin red
y con sólo operaciones montadas read-only; falla si hay skips. Para repetirlos
localmente, montar ops/production en /repo/ops/production de ese contenedor y
ejecutar `python3 -B /repo/ops/production/tests/run-cd-policy-tests.py`.

## Mantenimiento de la cuota de uploads — 2026-11-15

El receiver limita incoming a2GiB y10archivos. La cuota no describe espacio libre
ni autoriza a borrar por antigüedad. [Incidente y reparación99§30](../../docs/mvp/99-production-deployment-and-cicd-plan.md#30-upload-de-backend-cuota-activa-y-diagnóstico--2026-11-15)
identifican el archivado ya aplicado; no repetirlo. El intento fallido se conserva.

`archive-completed-backend-upload.py` es operador root, fuera del gateway SSH
restringido. Sólo archiva el ZIP de una operación complete distinta de current,
con el digest explícito y receiver instalado/pin coherentes. Exige que todas las
referencias al ZIP sean complete; rechaza partial, symlink/hardlink, mutable,
conflicto de hash o destino existente. Requests/attempts/submissions permanecen.

Para otro mantenimiento revisado, con valores observados (marcadores no ejecutables):

```bash
sudo python3 -I -B /ruta/revisada/archive-completed-backend-upload.py \
  --operation-id <operación-complete-no-current> \
  --artifact-sha256 <digest-original-zip> \
  --receiver-sha256 <digest-instalado-y-fijado>
```

Dry-run por defecto, sin intent/archivo nuevo. Revisar su identidad y repetir con
`--apply` únicamente como intención de ese mantenimiento. El apply adquiere
locks receiver→installation y registra intent durable antes de mover el único ZIP
con renameat2 NOREPLACE en el mismo filesystem. Archivo/recibo quedan0600 y
carpetas0700 bajo archived-incoming y archive-completed-upload-<operation_id>.

Un intent existente, incluso sin receipt, exige inspección; no tiene opción de
replay/sobreescritura. El archivo mantiene bytes/hash y ruta original en el recibo,
permitiendo recuperación operatoria revisada; no elimina datos ni libera disco.
No hay restore automático al inbox, retención automática, reinicio, SQL o deploy.

El diagnóstico candidato conserva cuatro rechazos de upload de forma cerrada:
cuota, headroom, bloqueo por actualización pendiente y upload ya registrado.
EPIPE no desecha una respuesta root válida ni reenvía el ZIP. Node/recibo guardan
upload_rejected y el código permitido; las demás respuestas siguen unknown y sin
replay. El gateway productivo debe actualizarse mediante operación revisada y
pin, independientemente del release de la aplicación; no asumirlo instalado por
fusionar el código. Una cuota reparada no permite relanzar el CD fallido.

## Refresco acotado del gateway — 2026-11-15

`refresh-deploy-gateway.py` adopta únicamente el diagnóstico de upload revisado,
sin reinstalar el receiver/updater o cambiar sudoers. Su CLI exige hash anterior
del gateway, candidato exacto y CAS del receiver-settings completo. Usa los bytes
fijados de `refresh-production-cd.py` como política de IO; no modificar ese helper
compartido, otros operadores fijan su hash.

Dry-run por defecto: snapshot único del candidato, UTF-8/LF/digest/compile, rutas
root/modos/pins, locks receiver→installation y status efectivo/PIDs estables.
El archivo BLOCKED histórico y su ACK pueden estar conciliados: la autoridad es
el receiver instalado, no la mera presencia de BLOCKED. No se borran evidencias.

Apply guarda intent/originales durables en `gateway-refresh-<hash>/`, reemplaza
gateway0755 y su pin en receiver-settings0600 con fsync por archivo, y registra
receipt sólo si current/PIDs y el resto de assets/configuración siguen iguales.
Un corte entre ambos reemplazos deja el pin incoherente y falla cerrado; no hay
rollback/replay automático. Un record existente exige inspección, incluso en dry-run.

La adopción real de6b794263… y la cuota reparada del intento43791568791 se
registran en [99§31](../../docs/mvp/99-production-deployment-and-cicd-plan.md#31-upload-incierto-y-equivalencia-acotada-de-payload--2026-11-15)
y [evidencia](../../docs/evidence/deploy-upload-reconciliation-20261115.md).
No repetir esa operación ni el CD antiguo. El éxito del operador requiere además
un `status` por una conexión SSH restringida nueva; no se prueba con otro upload.

## Upload v2: recuperación y retención automática del inbox

[Plan99§32](../../docs/mvp/99-production-deployment-and-cicd-plan.md#32-retención-automática-y-continuación-de-uploads--solicitud2026-11-16),
[ADR104 propuesto](../../docs/architecture/decisions/ADR-104-durable-upload-continuation-and-incoming-retention.md)
y [evidencia](../../docs/evidence/durable-backend-uploads-20261116.md) separan
implementación, ensayos aislados y adopción real. No asumir instalado un protocolo
por cambiar el repositorio; las capacidades deben leerse por SSH nuevo.

El gateway admite únicamente los comandos tipados nuevos `capabilities`,
`upload-status`, `upload-open`, `upload-append` y `upload-finish`. No expone paths,
shell, borrado, restart o ejecución. Los cinco campos de identidad son artifact
ID/digest original, CI run/attempt y bytes; otro contenido para la misma ruta
física requiere conciliación, incluso con un intent sin parcial.

El cliente verifica el ZIP original y consulta capacidades/pins antes de iniciar.
Los offsets son de bytes realmente observados y hasheados, comparados contra el
ZIP; cada append exige ese CAS y SHA/EOF de su bloque antes de escribir. Nunca
trunca, sobrescribe o adopta un parcial legacy. Se guarda intención antes de
bytes, fsync antes de ACK, fsync completo antes de rename y recibo después.
ACKs válidos evitan lecturas redundantes; tras incertidumbre sólo una consulta
con evidencia exacta permite continuar bytes. No existe deploy-resume, y el ZIP
completo no relaja la barrera de CI/CD anterior o autoriza otro submit.

El perfil histórico `archive_completed_noncurrent_on_demand` cuenta los ZIP
físicos y el espacio pendiente de cada intención. Si falta cuota, puede mover
a `archived-incoming` el mínimo de ZIP completos ajenos al release activo con
todas las referencias verificadas. Ese traslado conserva el espacio ocupado en
disco. El perfil de OPS-05 usa la
[cuota de recepción activa](#recepción-activa-sin-mover-zip-originales).

`refresh-upload-transport.py` adopta un bundle revisado de cuatro assets más
`upload-transport.json`; IO857 debe estar como sibling del operador. El manifest
liga hashes nuevos, assets previos y current exacto. CLI con marcadores no
ejecutables (usar únicamente valores observados y revisados):

```bash
sudo python3 -I -B /ruta/revisada/refresh-upload-transport.py \
  --bundle /ruta/revisada/bundle \
  --manifest-sha256 <sha256-manifest> \
  --expected-receiver-settings-sha256 <sha256-settings-instalado>
```

Dry-run por defecto. Con `--apply`, locks receiver→installation, intent/originales
durables, cinco escrituras registradas y pin al final. Se conservan updater,
reconciliaciones, current y PID; no modifica sudoers, credenciales o servicios.
Tras sustituir el receiver, un refresh sin recibo final bloquea nuevas mutaciones;
las consultas de salud/storage siguen separadas. Antes del cambio de receiver,
los módulos añadidos no habilitan v2 y los bytes/pins legacy siguen intactos.
El helper sólo revisa capabilities internas bajo sus locks antes de sellar el
recibo; después debe verificarse por una conexión SSH nueva. No repetir un apply
interrumpido ni generar otro manifest para eludir su journal.

**Adopción comprobada2026-11-16:** bundle5d5a150b aplicado con operador31617,
dry-run/apply exit0 y recibo `upload_transport_refreshed`. Receiver-settings206fcbd9;
updater9556 y conciliaciones7ae2 intactos. Postcheck por SSH nuevo ofrece protocolo2,
8MiB/bloque y cuota2GiB/10slots, aceptado por el cliente Node. Current6ba/c01 y
PIDs1076642/1076645 preservados, sin deploy/restart de aplicación. La evidencia
consolidada anterior conserva recibo, cuatro hashes y métricas reales; no repetir
este apply. El gate adicional del cliente revalida CI/master después de bytes y
antes del submit; falta su CI nueva, además de transferencia/retención reales y
entrega normal propia. La adopción del transporte no cierra OPS-001 ni acredita
por sí sola esos resultados.

Los intents, receipts y archivos de recepción/archivo son evidencia mantenida;
no eliminarlos para liberar cuota o simular que una operación no ocurrió.

## Conciliación posterior a migración confirmada

El [ADR107](../../docs/architecture/decisions/ADR-107-post-migration-deployment-reconciliation.md)
describe la recuperación de admisión para el intento
`8014c78fc35edcaec2e4cb6658167329` con el candidato `backend-b62a9029861f-1d4cda79ea4a`
ya activo. El paquete revisado contiene `post-migration-cd.json`, los cuatro
assets que se instalan, y los dos helpers que lee el instalador. Su manifiesto
fija los hashes instalados de receiver y updater, los archivos candidatos,
la operación y el release activo. Verificar también el hash del instalador
contra el paquete revisado antes de ejecutarlo.

```bash
sudo python3 -I -B /ruta/revisada/refresh-post-migration-cd.py \
  --bundle /ruta/revisada/bundle \
  --manifest-sha256 HASH_SHA256_DEL_MANIFIESTO
```

La consulta inicial comprueba los pins instalados, el estado bloqueado con
ambos procesos activos y la evidencia privada de la recuperación. Debe devolver
`post_migration_cd_dry_run` con `blocked: true`.

Tras la revisión operativa, añadir `--apply` al mismo comando. Bajo los locks
receiver→installation, guarda los originales de los cuatro scripts y de los
dos archivos de pins en `post-migration-cd-refresh-<operación>`. Verifica el
ledger por TLS con una transacción de solo lectura y vuelve a comprobar los
servicios, la evidencia de esquema, la configuración del respaldo y CORS.
Publica el recibo de admisión como última escritura. Si la ejecución se
interrumpe, inspeccionar el registro de instalación y el intento. El instalador
rechaza una segunda aplicación sobre ese registro.

Después de `post_migration_cd_reconciled`, abrir una conexión nueva con el
receptor restringido. Verificar `blocked: false`, el mismo release, ambos
procesos activos y el intento original en `failed` con
`automatic_retry_allowed: false`. Con la promoción normal a master, seguir
una entrega nueva de CI/CD y confirmar HTTP, las fuentes publicadas en el VPS
y Pages, y el recorrido de Caja desde el cliente.

## Conciliación del respaldo previo de Listas de Market

`refresh-backup-request-cd.py` está acotado al fallo `backup_requested` de
`1d6e3f19410a3cec6d2b97c958c44471`. Comprueba los hashes del paquete revisado,
el intento, el recibo de disponibilidad y el release anterior activo.
Revalida el ledger 56→57 por TLS en solo lectura y verifica en R2 la
metadata y el SHA-256 del respaldo vigente con HEAD y GET condicional.

El modo por defecto hace la comprobación previa. `--apply` toma los locks del
receptor y del instalador, guarda originales e instala los dos archivos de
política/actualizador y sus pins. Publica el recibo privado de conciliación
después de verificar ambas barreras. El intento histórico conserva su estado
fallido y la escritura original del catálogo conserva resultado incierto.

La entrega siguiente usa CI de `master` nueva, el respaldo fresco del CD y
las verificaciones ordinarias de esquema y activación. Ver el
[incidente y la recuperación](../../docs/mvp/99-production-deployment-and-cicd-plan.md#35-respaldo-previo-interrumpido-en-listas-de-market--2026-11-18).

## Conciliación antes de detener escritores — 2026-11-27

El candidato de [ADR099](../../docs/architecture/decisions/ADR-099-pre-migration-deployment-reconciliation.md#espera-agotada-antes-de-detener-escritores--2026-11-27)
acota el acuse al intento `4f74fce53e7101cddfa0484ed6711ca7`.
El guard reconoce la fase `waiting_for_quiescence` con el código
`live_or_unconfirmed_runtime_work`, los hashes de la solicitud y
estado originales, el manifiesto activo y el ledger de 87 migraciones.
El respaldo de ese intento se conserva como parte del historial.

La recuperación de disponibilidad conserva los escritores activos y
emite un recibo privado. Para conciliar, el operador toma los locks del
instalador y del receptor, revalida los originales, las identidades de
ambos escritores, los timers y el mismo release, y obtiene una inspección
nueva del ledger por TLS en solo lectura. Es obligatorio que los nueve
contadores sean cero en esa inspección. El recibo histórico puede registrar
trabajo pendiente de Teacher y se conserva como salió. El estado remoto
incierto de los trabajos archivados tampoco se reescribe.

Guardar el manifiesto recuperado y la nueva evidencia privada, comprobar
la vista previa de ambas barreras y publicar el acuse como último paso,
dentro de los 120 segundos siguientes a la inspección. El estado fallido
y `BLOCKED.json` quedan íntegros. El acuse sólo habilita una
intención nueva, sujeta al respaldo y verificaciones normales de CD.

## Custodia de ZIP originales de despliegue

Usar el [helper de custodia](release-zip-custody.py) con Python 3.12 y
[age](https://age-encryption.org/). El ensayo fijó age v1.3.2. La identidad
age se guarda en almacenamiento privado del operador y por separado de
los cifrados. El comando de sellado recibe sólo el destinatario público.

El inventario de entrada contiene `snapshot_unchanged=true` y
`originals` con ruta canónica, ID del artefacto, intento y run, SHA del
commit, release, tamaño y hashes comprobados de ZIP, TAR, manifiesto y
árbol. El directorio local de entrada contiene archivos
`original-<artifact_id>.zip`. El directorio de salida debe ser nuevo
dentro de un directorio privado. El sello imprime la huella del
catálogo, que se conserva en el recibo del operador.

```bash
python3 -B ops/production/release-zip-custody.py seal \
  --inventory "$OPS05_INVENTORY" --source "$OPS05_ORIGINALS" \
  --recipient "$OPS05_AGE_RECIPIENT" --out "$OPS05_SEALED"
```

Para restaurar, obtener el cifrado y catálogo de custodia y cotejarlos
con la huella del recibo independiente. El destino es un archivo nuevo
en un directorio privado y desechable.

```bash
python3 -B ops/production/release-zip-custody.py restore \
  --catalog "$OPS05_SEALED/catalog.json" \
  --catalog-sha256 "$OPS05_CATALOG_SHA256" --archive-dir "$OPS05_SEALED" \
  --artifact "$OPS05_ARTIFACT_ID" --identity-stdin \
  --out "$OPS05_RESTORE_ZIP" < "$OPS05_AGE_IDENTITY"
```

La recuperación publicada conserva los bytes originales. Para un
ensayo de release se usa luego la verificación del manifiesto y la
extracción segura de `stage-backend-candidate.py` en Docker sin red.
La [evidencia de OPS-05](../../docs/mvp/99-production-deployment-and-cicd-plan.md#custodia-cifrada-y-restauración-aislada)
registra la cobertura y aceptación pendientes del destino permanente.

### Publicación y lectura en R2

El destino elegido es el bucket dedicado `nodia-ops05-release-custody`.
Verificar la URL pública deshabilitada y la ausencia de dominios
conectados antes de publicar. El
[helper de R2](release-zip-custody-r2.py) usa una sesión de operador
autenticada en Wrangler. Cada catálogo ocupa
`ops05/v1/<sha256-del-catálogo>/`, con un operador por prefijo.
El directorio de origen contiene sólo el catálogo y los cifrados que
éste enumera.

```bash
python3 -B ops/production/release-zip-custody-r2.py \
  --wrangler-cli "$OPS05_WRANGLER_CLI" --catalog-sha256 "$OPS05_CATALOG_SHA256" \
  upload --source "$OPS05_SEALED" --readback "$OPS05_READBACK" --jobs 3
```

Se coteja por SHA-256 lo ya presente y se valida por descarga cualquier
objeto nuevo. El catálogo se publica al final. `--readback` guarda
los bytes descargados en un directorio privado nuevo, que sirve de
entrada al ensayo aislado. Para una restauración futura, obtener el
catálogo y los cifrados en un directorio nuevo con el mismo helper.

```bash
python3 -B ops/production/release-zip-custody-r2.py \
  --wrangler-cli "$OPS05_WRANGLER_CLI" --catalog-sha256 "$OPS05_CATALOG_SHA256" \
  download --out "$OPS05_DOWNLOAD"
```

Conservar la huella del catálogo y la identidad del operador fuera
del bucket. La verificación del destino externo por sí sola deja
pendiente adaptar los lectores que hoy exigen la ruta original del VPS.
[Comandos R2 de Wrangler](https://developers.cloudflare.com/workers/wrangler/commands/r2/).

## OPS-05 — Rotación, recibo y compactación de intentos

El [plan OPS-05](../../docs/mvp/99-production-deployment-and-cicd-plan.md#ops-05--plan-para-rollback-compatible-y-retención-acotada)
describe el alcance. La entrega autorizada escribe `release-receipt.json`
en el intento y actualiza `current-release-receipt.json`. Un lector acepta
el recibo cuando su SHA-256 coincide, su intento está completo y el release
coincide con `current`. Los recibos anteriores permanecen en los intentos.

### Recepción activa sin mover ZIP originales

El perfil `preserve_originals` admite hasta diez recepciones activas y
2,5 GiB de reserva total. Cada intención v2 conserva su cupo y el tamaño
declarado hasta que se guarda el recibo de verificación. Un ZIP renombrado
cuyo recibo falta sigue reservado hasta que `upload-finish` comprueba el
destino exacto y sella el recibo. Un parcial huérfano consume un cupo y sus
bytes presentes. Su continuación queda sujeta a conciliación.

Los ZIP v2 sellados y los ZIP finales del receptor anterior permanecen en
su ruta canónica como originales almacenados. El receptor anterior daba al
archivo su nombre final después de comprobar el tamaño y SHA-256 y sincronizar
los bytes. Los comandos que consultan o continúan un upload siguen exigiendo
su propia evidencia de identidad. Las protecciones de envío y conciliación
siguen aplicando a cada operación.

`capabilities` informa la reserva activa en `logical_incoming_bytes` y
`logical_incoming_files`. `free_bytes` mide el espacio físico libre y refleja
todos los ZIP, tanto en `incoming` como en `archived-incoming` si comparten
el filesystem. Para aceptar una carga nueva, el receptor reserva sus bytes,
los bytes pendientes de las cargas activas y el margen físico de 2 GiB.
El índice de archivo y sus conciliaciones siguen comprobándose antes de
abrir la carga.
[Decisión de arquitectura](../../docs/architecture/decisions/ADR-140-backend-upload-active-quota.md).

Prepara el
[bundle revisado del transporte](#upload-v2-recuperación-y-retención-automática-del-inbox)
con `"retention_policy": "preserve_originals"` en `upload-transport.json`.
Usa los hashes comprobados del manifiesto y de los settings instalados.
La vista previa y la adopción comprueban que cabe un paquete de hasta
768 MiB con `--required-upload-bytes 805306368`.

1. Registra las capacidades, el release activo, los PID de API y worker
   y el inventario por ruta, inode, tamaño, tiempos y SHA-256. Ejecuta la
   vista previa del mismo manifiesto que vas a adoptar.

   ```bash
   sudo python3 -I -B /ruta/revisada/refresh-upload-transport.py \
     --bundle "$NODIA_TRANSPORT_BUNDLE" \
     --manifest-sha256 "$NODIA_TRANSPORT_MANIFEST_SHA256" \
     --expected-receiver-settings-sha256 "$NODIA_RECEIVER_SETTINGS_SHA256" \
     --required-upload-bytes 805306368
   ```

2. Comprueba que las reservas propuestas correspondan a las recepciones
   pendientes y que el paquete quepa con el margen físico. Aplica los
   mismos hashes. El operador adquiere primero el lock del receptor y
   luego el de instalación.

   ```bash
   sudo python3 -I -B /ruta/revisada/refresh-upload-transport.py \
     --bundle "$NODIA_TRANSPORT_BUNDLE" \
     --manifest-sha256 "$NODIA_TRANSPORT_MANIFEST_SHA256" \
     --expected-receiver-settings-sha256 "$NODIA_RECEIVER_SETTINGS_SHA256" \
     --required-upload-bytes 805306368 --apply
   ```

3. Consulta las capacidades por una conexión SSH nueva. Coteja el inventario,
   el índice, el release y los PID con la observación inicial. Conserva el
   recibo de adopción junto con las verificaciones.

Si falta espacio físico, revisa el filesystem y la custodia existente. Si
hay una recepción incierta, concilia su identidad y estado primero. El
[mantenimiento de originales](#custodia-de-zip-originales-de-despliegue)
conserva su procedimiento y requiere comprobar la recuperación antes de
autorizar cualquier cambio de custodia.

### Recibo de compatibilidad

CI ensaya el par exacto de paquetes cuando cambia el esquema. Cuando cambia
el paquete sin cambios detectados de esquema, intenta el mismo ensayo si
existe un artefacto exacto del backend desplegado. El ensayo inicia API y
worker de ambos releases, verifica columnas persistidas y prueba lecturas
y escrituras representativas sobre el esquema resultante. Si el artefacto
previo caducó y el ensayo era opcional, el deploy puede avanzar con
`rollback: null`. Un árbol compilado idéntico con el mismo ledger acredita
el caso de equivalencia. El recibo acredita las rutas ensayadas. Si cambió
el contrato HTTP, comprobar el Client que queda publicado antes de volver
al backend anterior.

### Adoptar el paquete de operadores

Usar un directorio privado con los bytes revisados de
`install-backend-release-policy.py`, `refresh-production-cd.py`,
`update-backend.py`, `backend_update.py`, `update-backend-action.mjs`,
`compact-backend-attempt.py`, `rollback-backend-release.py`,
`rotate-backend-releases.py` y las dos unidades
`nodia-backend-release-rotation.{service,timer}`.
El instalador reutiliza la política de IO fijada y comprueba los pins
anteriores y el release activo bajo los locks de receiver e instalación.

Desde ese directorio, capturar la base y agregar al JSON
`backend-release-policy.json` el objeto `assets`, con nombre y SHA-256
de cada uno de los ocho archivos a instalar. `assets` incluye los tres
archivos del actualizador, los tres operadores y las dos unidades.
Revisar el manifiesto y su SHA-256 antes de aplicar.

```bash
sudo python3 -I -B install-backend-release-policy.py --inspect > backend-release-policy-base.json
sudo python3 -I -B install-backend-release-policy.py --bundle "$PWD" --manifest-sha256 "$MANIFEST_SHA256"
sudo python3 -I -B install-backend-release-policy.py --bundle "$PWD" --manifest-sha256 "$MANIFEST_SHA256" --apply
```

El recibo de instalación queda en
`/var/lib/nodia-updates/backend-release-policy-adoption-<sha>/` junto con
los archivos anteriores. Si falta el recibo, inspeccionar ese registro
antes de volver a ejecutar el instalador. Tras comprobar la primera entrega
con recibo válido, la unidad automática puede habilitarse con
`sudo systemctl daemon-reload` y
`sudo systemctl enable --now nodia-backend-release-rotation.timer`.
El timer comprueba cada diez minutos si el recibo actual identifica un
rollback reemplazado. Conserva el release activo y el anterior acreditado.
El primer recibo habilita futuras rotaciones. El histórico existente se
clasifica por aparte, con un alcance previsualizado por release.

Para actualizar los operadores de retención en un host adoptado, obtener la
base con `install-backend-release-policy.py --refresh-rotation --inspect`.
El manifiesto `backend-rotation-refresh.json` añade a esa base
`rotation_sha256` y, si la versión revisada requiere cambiar el compactador,
`compaction_sha256`. Ejecutar la vista previa y la adopción con
`--refresh-rotation --bundle <directorio> --manifest-sha256 <huella>`,
añadiendo `--apply` a la segunda ejecución. El recibo conserva los operadores
y los pins anteriores en `backend-rotation-refresh-<huella>`.

Para un intento conciliado antes de migrar, la vista previa verifica el
cierre, la identidad candidata y el ZIP exacto. Si falló en preparación sin
efectos, la solicitud registrada y el manifiesto del árbol deben coincidir con
el ZIP y con el manifiesto dentro de su TAR. Para la primera instalación manual,
se exige el recibo protegido de adopción de
[noviembre de 2026](../../docs/evidence/production-first-install-20261111-r01.json)
y una copia íntegra del TAR original bajo
`/var/lib/nodia-updates/reviewed-first-install-original/`, en un directorio
`root:root` 0700 y con modo 0600. Sólo se retira el árbol verificado. La copia de
verificación puede descartarse tras confirmar el recibo de retiro y la
custodia del TAR original.

### Rollback y mantenimiento

En los ejemplos, usar los IDs observados y el SHA-256 que devuelve la vista
previa de **esa** operación. El rollback consulta el ledger vivo antes de
parar los escritores y vuelve a comprobarlo antes y después de activar el
release anterior. Cambia la API y el worker sin ejecutar migraciones.
El siguiente deploy usa el release más nuevo como ancla del esquema al
validar y aplicar las migraciones siguientes.

```bash
release_ops=/usr/local/lib/nodia/backend-release-operations
sudo python3 -I -B "$release_ops/rollback-backend-release.py" --operation-id "$ROLLBACK_ID" --preview
sudo python3 -I -B "$release_ops/rollback-backend-release.py" --operation-id "$ROLLBACK_ID" --apply "$ROLLBACK_SCOPE_SHA256"

sudo python3 -I -B "$release_ops/rotate-backend-releases.py" --release-id "$HISTORICAL_RELEASE" --preview
sudo python3 -I -B "$release_ops/rotate-backend-releases.py" --release-id "$HISTORICAL_RELEASE" --apply "$RELEASE_SCOPE_SHA256"

sudo python3 -I -B "$release_ops/compact-backend-attempt.py" --operation-id "$ATTEMPT_ID" --member tar --preview
sudo python3 -I -B "$release_ops/compact-backend-attempt.py" --operation-id "$ATTEMPT_ID" --member tar --apply "$ATTEMPT_SCOPE_SHA256"
```

La compactación acepta `--member zip` para la copia del ZIP dentro del
intento y conserva estados, diagnósticos y manifiestos. Lee y verifica el
original en su ruta canónica. Una operación de retiro interrumpida queda en
su registro privado. Usar `--resume <sha>` para completar un retiro de árbol
con el mismo alcance o `--restore <sha>` en el compactador para recuperar
el archivo secundario. Si el rollback de código quedó a medias, conciliar
el intento y su bloqueo antes de autorizar otra entrega.

# Piloto productivo en Truobox y CI/CD del monorepo

> Estado: en revisión. Backend y frontend f01 publicados; backup/restore inicial verificados. Transporte restringido y actualizador instalados sin cambiar f01; Código CI/CD implementado y probado localmente en development. Ejecución GitHub y primer despliegue automático pendientes. Login/uso general reportados por el usuario; no se acredita aprobación integral de lanzamiento.
> Fecha: 2026-11-08. Continuidad actualizada el 2026-11-12 UTC.
> Dependencias: [stack10](10-stack-devops.md), [arquitectura11](11-architecture-overview.md), [runbook18](18-security-deployment-runbook.md), [revisión19](19-prelaunch-review.md), [instalación](database-installation.md), [historial de despliegue](vps-first-test-deployment.md), [ADR097 propuesto](../architecture/decisions/ADR-097-monorepo-production-release-pipeline.md).

## 1. Alcance confirmado y situación real

El usuario solicita pasar del ensayo de hosting a un **ambiente productivo para feedback de stakeholders**, inicialmente dos personas. Elige Truobox para la máquina y confirma conservar **Northflank Free para PostgreSQL** por el volumen inicial; si resulta insuficiente se evaluará otro servicio o PostgreSQL en el VPS. Cloudflare Pages para Client, Redis local privado y R2 para archivos/recuperación son los destinos ya configurados; la aceptación funcional y los pendientes operativos se distinguen a continuación.

La referencia del mensaje a que «Truobox no sirve para pruebas sin cortes» se interpreta por contexto como **Instabox Free**: las pausas/max-run discutidas pertenecen a Instabox. Truobox es la elección explícita de destino. La comparación y los ensayos previos se conservan como historia, no como recetas listas para producción.

Aclaración vigente del usuario (2026-11-12): las únicas ramas de integración y producción son **development** y **master**. El flujo es: **development** será la predeterminada y de integración; **master** contendrá lo que se publica en producción. «Main» en la petición describe el rol principal de development, no una tercera rama de integración obligatoria. El usuario confirma GitHub Actions como orquestador del monorepo con despliegue por componentes afectados; el diseño de detalle permanece en revisión.

### Estado vigente confirmado — 2026-11-12 UTC

- **Release y procesos:** master `f01b493336883403a84b1c80759ce4fc43cbd370`, paquete `backend-f01b49333688-ff33b6fdbbbc` instalado en `/opt/nodia/releases`, con `/opt/nodia/current` apuntando al release. API y Worker están active/enabled, mismo paquete/cwd y usuario nodia. Instalación SQL reconciliada sin repetir bootstrap: 45 migraciones, 68 tablas de entidades, 1 administrador y 4 asignaciones Core; f01 permanece inmutable.
- **API pública:** `https://166.0.112.187/api/v1` responde 200 con TLS estándar externo y CORS para `https://nodia-1ge.pages.dev`. OPTIONS de login devuelve 204; auth/me sin sesión devuelve 401. Se verificó desde el PC que 3000/6379 no son alcanzables. El proxy conserva ACME/redirect 308 y `/tls-check`. Estas pruebas no sustituyen Google login/cookies/refresh reales ni una renovación futura del certificado.
- **Frontend:** f01 publicado en `https://nodia-1ge.pages.dev`, deployment `214e120b-b6e5-400f-a70a-5cb77aa4d3d7`; index y asset API coinciden por hash en el alias bajo TLS estricto. URL API y Google Client ID coinciden con el backend. Pages conserva rama productiva master, auto-deploy deshabilitado y previews none. [Recibo frontend](../evidence/production-frontend-live-20261112-r01.json).
- **Recuperación:** backup `c2e5b337-3f3f-48db-b70a-71cfc15d00f7` ready en R2 a `2026-11-12T02:42:48.187Z`. Restore Docker aislado del PC verificado: 45 migraciones/68 entidades, fingerprints de 94 tablas/122 filas coincidentes y preparación en cuarentena sin dispatch ni release. Recibo local `output/production/restore-first-backup-20261111-r02.json`; no se restauró la base de origen. Backup diario a las 02:30 UTC y rotación cada 5 min habilitados; su futura ejecución y alertas conservan verificación propia.
- **Rutas y custodia:** los CLI backup/journal usan paths canónicos bajo `/opt/nodia/releases/backend-f01b49333688-ff33b6fdbbbc/scripts`, porque invocarlos por el symlink current no ejecutaba su main guard en f01. Se corrigió configuración externa, sin hotpatch. Cada futura adopción debe actualizar esos paths junto con current y comprobar escritores/backup. RSA privada y configuración cifrada custodiadas en el PC con acceso exclusivo del usuario y descifrado/digests comprobados; falta una segunda copia offline.
- **Pendientes de apertura:** rotar las credenciales PostgreSQL expuestas, pospuesto por el usuario hasta antes de stakeholders; probar Google login/cookies/refresh y aislamiento reales; completar alertas, CI/CD, recuperación integral ante fallos y calificación de features/IA. Publicación no equivale a aceptación del piloto.

El usuario confirma el 2026-11-12 que el login y el uso general ya funcionan.
Es una confirmación del operador, sin extrapolarla a todos los flujos, refresh/cookies
o proveedores IA. Autoriza ahora **CI primero**; el despliegue automático se conectará
después. Ordena conservar todo en la rama actual **development**, sin promover a
master porque mantiene otros cambios pendientes. No se renombra la rama a development.
Logs, monitoreo, consulta de errores y seguridad adicional conservan su etapa propia;
la rotación PostgreSQL expuesta sigue pendiente. La sesión sudo temporal está cerrada.

[Evidencia operativa consolidada](../evidence/production-backend-live-20261112-r01.json) y [runbook de operación](../../ops/production/README.md). Las secciones históricas siguientes registran sus cortes originales; no describen el estado actual de procesos, ramas o recuperación.

### Inspección inicial histórica, antes del aprovisionamiento

- El conector GitHub confirma `oscarvalenzuela25/Nodia`, repositorio público y rama predeterminada **main**. La consulta paginada de ramas devolvió `main` y `advances`; no se crearon development/master ni se alteraron ajustes.
- El checkout local está en `main`. No hay workflows versionados bajo `.github/` ni paquete/workspaces raíz. Client y Server tienen manifiestos y lockfiles npm independientes; Python y Rust conservan sus propios manifiestos/locks.
- API y Worker salen de **nodia-server** y comparten versión/recursos compilados. El servicio Python y el host nativo de Teacher/Codex tienen empaquetados independientes; no todos requieren un cambio de versión por cada cambio visual.
- La entrega activa del laboratorio no acredita operación en Truobox. No se compró VPS, crearon recursos, cambiaron ramas, aplicaron migraciones ni ejecutaron inferencias en esta revisión.
- Se revisaron scripts/manifiestos y fuentes; no se ejecutaron suites ni builds del producto para redactar este documento. Los resultados históricos pertenecen a su release/entorno.

### Avance comunicado y observado el 2026-11-09

- **Client:** el usuario reporta frontend desplegado en Cloudflare Pages y despliegues automáticos nativos deshabilitados. Falta el dominio definitivo de API y configurar `VITE_API_URL`; después habrá que recompilar/publicar Client. No se ha verificado remotamente la publicación, su configuración o el circuito de autenticación. Actions aún no está implementado.
- **PostgreSQL:** el usuario crea el addon y aporta una captura de Connection details con base `nodia_db` y `TLS_ENABLED=true`. Esto no acredita salud, conectividad, versión efectiva, plan/cuotas, accesibilidad ni backups. La recomendación de creación es PostgreSQL 16 y `wal_level=replica`; comprobar la selección efectiva. No se ejecutaron consultas ni migraciones desde esta sesión.
- **Credenciales:** rotar las credenciales normal y administrativa mostradas en la captura, completar la finalización de la rotación para revocar las anteriores y custodiar las nuevas fuera de Git/chat. No incorporar la captura ni sus valores al repositorio. La rotación no está acreditada.
- **Red y backups:** mantener Private y TLS mientras no exista VPS; después preparar acceso externo con TLS validado y reglas que permitan sólo la IP de salida del VPS. Schedule sugerido: dump diario, 02:30 UTC si el selector usa UTC, retención de siete días, únicamente tras comprobar inclusión/costo en Free. Su configuración y ejecución están pendientes; no sustituye la recuperación cifrada/journal del proyecto.
- **VPS:** posteriormente el usuario confirma Truobox contratado con Ubuntu. Su captura del panel muestra la instancia encendida en Virginia, EE. UU., con 4 vCPU, 8 GB de RAM y 120 GB de disco; son datos del panel, no una inspección del sistema invitado. Versión/arquitectura efectivas, acceso SSH y dominio API siguen pendientes; contratación comunicada no acredita configuración ni despliegue. Los resultados de inspección de ramas anteriores son históricos; no prueban la configuración remota actual. Continuar con la [secuencia inicial](#8-primer-acceso-y-despliegue-en-truobox).
- **Inspección SSH posterior:** conexión autenticada como root completada, con comprobación estricta contra la clave de host previamente guardada. Puerto 22 responde; Ubuntu 26.04.1 LTS x86-64, kernel 7.0.0-14-generic, 4 vCPU, RAM 7.8 GiB (7.2 GiB disponibles), raíz 116 GiB (113 GiB disponibles), sin swap. cloud-init finalizado, SSH activo, UFW inactivo y reinicio requerido. En TCP sólo se observaron SSH público y DNS de systemd en loopback. Inventario de lectura, sin cambios de configuración, instalación de paquetes, DB o servicios de aplicación. Dominio API, usuario administrativo con clave y rotación del acceso inicial siguen pendientes. No se conserva la contraseña en archivos, argumentos de procesos ni documentación.
- **Acceso por clave posterior:** ante el fallo de contraseña reportado en la consola del operador, se repitió una autenticación correcta sin determinar la causa de su intento fallido. Se generó una clave Ed25519 exclusiva en el equipo del operador, fuera de Git, y se añadió únicamente la pública a `authorized_keys` de root sin reemplazar entradas. Se comprobó una segunda conexión independiente con `BatchMode=yes`, `IdentitiesOnly=yes` y validación estricta de host: `id -un` devolvió root sin contraseña. Huella pública de la clave: `SHA256:Dcn8eCNbpJGqs5tKwq98c+I+tqo3yuWnVdgAhFhSP/8`. No se cambió la contraseña ni se deshabilitó su acceso; pasar a usuario administrativo con clave, rotar el acceso inicial y aplicar firewall siguen pendientes. No se atribuye el fallo manual a teclado, red o contraseña incorrecta sin evidencia.

### Continuidad guiada del 2026-11-10

El usuario solicita una ejecución educativa por bloques: explicar comandos y resultado esperado, revisar el resultado de cada bloque antes de avanzar. No ejecutar silenciosamente pasos posteriores del tutorial.

Aclaración posterior del usuario el mismo día: solicita que el agente continúe la configuración y deje el paso a paso por tópicos en su `VPS.md` de Obsidian. Se autoriza avanzar con el flujo HTTPS preparado y documentarlo sin pedir revisión de cada bloque; autenticación sudo y registro/términos de Certbot siguen introducidos por el operador en su terminal, sin compartir secretos. No cambia las aprobaciones funcionales ni autoriza declarar completo el despliegue de API por configurar HTTPS.

- **Rotación de root:** el usuario confirma que ejecutó `passwd` y obtuvo `password updated successfully`. Se registra su confirmación, sin recibir/almacenar la contraseña nueva ni probarla. No confundir esta rotación con las credenciales PostgreSQL, que conservan su pendiente independiente.
- **Usuario administrativo creado:** el usuario confirma creación y pertenencia al grupo sudo. Inspección SSH de lectura posterior verifica `nodia-admin`, UID/GID 1000, grupos sudo/users, shell `/bin/bash` y home `/home/nodia-admin` propiedad del usuario con modo 750. No se leyó ni recibió su contraseña. La API tendrá otro usuario de ejecución sin privilegios.
- **SSH administrativo comprobado:** el usuario solicita completar el paso. La inspección posterior encuentra `.ssh` y `authorized_keys` ya instalados, propiedad de `nodia-admin:nodia-admin`, modos 700/600 y huella pública correcta; no se sobrescribe ningún archivo ni se cambia la política SSH. Conexión independiente con clave exclusiva, `IdentitiesOnly=yes`, `BatchMode=yes` y validación estricta del host devuelve `whoami=nodia-admin` y grupos sudo/users. La política consultada como root permite `(ALL : ALL) ALL`. `sudo -n whoami` exige autenticación interactiva: permiso configurado y login SSH comprobados, contraseña/elevación efectiva aún por probar. Se abre PowerShell para el operador; introducir allí la contraseña propia al ejecutar `sudo whoami`, sin compartirla por chat. Mantener root abierto; no restringir su acceso ni activar firewall hasta acreditar el circuito alternativo. La clave privada permanece en el equipo del operador.
- **Elevación y bloque de firewall:** posteriormente el usuario confirma que `sudo whoami` devolvió root y elige Warp para continuar el tutorial. Preflight de lectura verifica SSH en 22/TCP IPv4/IPv6, `IPV6=yes`, UFW inactivo y ninguna regla de usuario. Bloque propuesto, aún sin ejecutar: defaults deny incoming/allow outgoing, permitir 22/TCP y comprobar `ufw show added`. Revisar la regla antes de habilitar UFW y probar una conexión SSH nueva después, conservando una sesión abierta. Abrir 80/443 al preparar HTTPS; Redis y adaptadores conservarán publicación exclusiva en loopback. UFW es un control del host, no acredita el firewall del proveedor ni el aislamiento de puertos publicados por Docker.
- **Reglas preparadas, activación pendiente:** el usuario confirma la regla 22/TCP. Una nueva lectura SSH verifica `ufw allow 22/tcp comment 'SSH administrativo'`, INPUT/FORWARD DROP y OUTPUT ACCEPT; UFW continúa inactivo. Siguiente bloque del operador: `sudo ufw enable`, comprobar `sudo ufw status verbose` y abrir una conexión independiente como `nodia-admin` desde una pestaña local de Warp con la clave del equipo. No dar por probada la conectividad posterior a activación con esta lectura previa ni con una sesión ya abierta.
- **Activación efectiva y bloque de actualización:** el usuario comunica UFW activo y nueva conexión administrativa correcta. El preflight posterior encuentra una discrepancia: UFW inactivo en el mismo host con regla 22/TCP conservada; no se atribuye causa al operador ni se da por persistente el reporte anterior. Tras comunicarlo, se ejecuta `ufw --force enable` con la regla SSH revisada y se verifica `Status: active`, habilitación al arranque, deny incoming/allow outgoing y reglas 22/TCP IPv4/IPv6. Una conexión SSH independiente posterior devuelve `nodia-admin`. `dpkg --audit` no reporta paquetes inconsistentes, cloud-init está finalizado, apt-daily/apt-daily-upgrade no están activos y `/run/reboot-required` está presente. Actualización de paquetes y reinicio siguen pendientes del bloque educativo del operador: `apt update`, `apt upgrade`, reinicio sólo al terminar sin errores y nueva comprobación de SSH, kernel/uptime y UFW después del arranque. No cambiar de release Ubuntu ni forzar paquetes retenidos por esta etapa.
- **Reinicio verificado y siguiente bloque SSH:** inspección posterior confirma arranque UTC `2026-11-10 04:21:23`, kernel `7.0.0-43-generic`, UFW activo con 22/TCP IPv4/IPv6 y marcador de reinicio ausente. `dpkg --audit` no reporta inconsistencias; simulación de upgrade no propone cambios y aplaza únicamente `python3-software-properties` y `software-properties-common` por phasing (0%), sin forzarlos ni ejecutar autoremove. Siguiente bloque educativo, aún pendiente: crear `00-nodia-hardening.conf`, validar sintaxis y valores efectivos, recargar SSH y comprobar otra conexión como `nodia-admin` antes de cerrar sesiones previas. Configuración actual inspeccionada: root/password permitidos, pubkey habilitado y keyboard-interactive deshabilitado. Include de snippets precede a las directivas principales y existen ajustes cloud-init/Truobox posteriores: el archivo 00 debe fijar los valores efectivos y comprobarse con `sshd -T`, no editar sólo una directiva tardía. No se ha cambiado SSH en esta inspección.
- **Autenticación sudo pendiente de recuperar:** el usuario reporta rechazos y comparte una credencial; no se conserva su valor. Se comprueba una sola autenticación como `nodia-admin` con `sudo -k` y `sudo whoami`, usando entrada oculta; devuelve `Authentication failed` y se cancela antes de otro intento. La consulta `passwd -S` muestra contraseña configurada (P), sin demostrar coincidencia ni resolver posibles causas de autenticación. Se verifica que root por clave todavía funciona. El reporte anterior de sudo correcto no acredita su disponibilidad actual. Prioridad: el operador entra como root por clave y ejecuta `passwd nodia-admin`, introduce una contraseña nueva sólo en su terminal y después prueba `sudo -k`/`sudo whoami` como nodia-admin. No recargar restricciones de root/SSH hasta recuperar elevación administrativa verificable; no desactivar autenticación sudo ni introducir NOPASSWD para sortear el fallo.

- **Configuración escrita y servicio aún sin aplicar:** consulta posterior `sshd -T` muestra root/password/keyboard-interactive deshabilitados y pubkey habilitado en la configuración en disco. Sin embargo, una conexión nueva como root por clave todavía funciona y una negociación sin credenciales como nodia-admin anuncia `(publickey,password)`: no acreditar restricciones activas a partir de `sshd -T` solamente. Quedan validar sintaxis, recargar el servicio y probar una conexión administrativa nueva y los métodos realmente ofrecidos, conservando sesiones previas. No se enviaron contraseñas en esa negociación ni se recargó SSH en esta comprobación.
- **Preflight de recarga:** tras la explicación solicitada y la petición de continuar, `sshd -t` termina correctamente y `sshd -T` para contexto nodia-admin muestra los cuatro valores esperados. Nueva conexión por clave devuelve nodia-admin. La recarga continúa pendiente del operador en Warp: invalidar el ticket sudo con `sudo -k` y ejecutar `sudo /usr/sbin/sshd -t && sudo systemctl reload ssh`; así la autenticación sudo y la sintaxis deben pasar antes de aplicar. Mantener la sesión previa y probar otra conexión administrativa. Comprobar después que root se rechaza y el servicio ya no ofrece contraseña; todavía no se acreditan esos efectos activos.
- **Restricciones SSH aplicadas y comprobadas:** tras el aviso del operador, una nueva conexión con la clave exclusiva como nodia-admin devuelve su identidad. La conexión como root con la misma clave se rechaza con `Permission denied (publickey)`. Una negociación nueva de nodia-admin sin enviar credenciales anuncia únicamente publickey, sin password: ahora se comprueba el servicio activo, no sólo el archivo. No se borraron cuentas/contraseñas ni claves autorizadas con esta recarga; sudo y la recuperación desde consola conservan sus mecanismos independientes. No queda acceso remoto root por clave para automatizar pasos siguientes; las acciones privilegiadas se ejecutarán desde nodia-admin con autenticación sudo del operador, sin sortearla ni pedir secretos por chat. Siguiente bloque educativo pendiente: preparar herramientas/runtime conforme a la versión del release y al Ubuntu verificado.
- **Preflight de herramientas y selección Node:** inspección como nodia-admin encuentra node/npm/docker/nginx ausentes; curl, xz y gpg presentes. APT ofrece Node 22.22.1, mientras Client declara `engines.node >=24.20.0` y Server no declara engines. Se selecciona Node 24.22.2 LTS para alinear la rama de runtime/CI; no atribuir ese mínimo al Server ni declarar compatibilidad del release sólo por la versión. Catálogo oficial consultado: v24.22.2 (2026-10-27), npm 11.19.1. Binario oficial Linux x64 responde HTTP 200; SHA256 publicado de `node-v24.22.2-linux-x64.tar.xz`: `48cc0e21e048790e54c0cf5749c2725005313d652651c40b7a21feb9697aaf75`. Bloque educativo pendiente: descargar archivo y SHASUMS desde nodejs.org como usuario no privilegiado en `~/nodia-setup/node-24.22.2` y comprobar el hash. Instalación posterior versionada y enlaces de sistema requieren sudo del operador; registrar paths efectivos para systemd/recovery. No se ha instalado ningún runtime ni iniciado aplicación. Mantener descarga como temporal de instalación, no dependencia de ejecución del release.
- **Descarga Node verificada, instalación pendiente:** el usuario confirma checksum OK; inspección del VPS repite la comprobación y acredita el SHA256 oficial anterior. El archivo contiene el directorio esperado `node-v24.22.2-linux-x64/` y ejecutables node/npm/npx. Se comprueba que `/opt/node-v24.22.2-linux-x64` y `/usr/local/bin/{node,npm,npx}` todavía no existen. Siguiente bloque del operador: extraer con sudo a `/opt` usando `--no-same-owner` para propiedad root e instalar enlaces simbólicos sin forzar/sobrescribir a los tres ejecutables. Verificar versión de Node/npm/npx y resolución a `/usr/local/bin/node`. Esta instalación fijada no se actualiza con apt upgrade; actualizarla explícitamente junto al runtime del release. No se ha extraído ni instalado todavía desde esta inspección.
- **Node instalado y comprobado:** reporte del operador y nueva conexión SSH verifican Node v24.22.2, npm/npx 11.19.1 y `/usr/local/bin/node` resolviendo a `/opt/node-v24.22.2-linux-x64/bin/node`. Directorio y binario pertenecen a root:root con modo 755. Esto acredita runtime disponible, no build, compatibilidad integral ni despliegue de Nodia.
- **Bloque Docker, preparación pendiente:** consultas de paquetes no encuentran docker.io/docker-compose/docker-compose-v2/docker-doc/podman-docker/containerd/runc/docker-ce/docker-ce-cli/containerd.io instalados; no existen docker.asc/docker.gpg ni docker.sources/docker.list. Seguir repositorio APT oficial de Docker, que admite Ubuntu 26.04 LTS resolute amd64 según documentación consultada. En Warp: dependencias ca-certificates/curl, clave pública en `/etc/apt/keyrings/docker.asc` legible por APT y fuente deb822 `/etc/apt/sources.list.d/docker.sources` con suite resolute, arquitectura amd64 y Signed-By acotado a esa clave. Revisar apt update y candidato docker-ce antes de instalar Engine/CLI/containerd.io/Buildx/Compose. Todavía no se añadió el repositorio ni se instaló Docker; mantener administración mediante sudo, sin dar acceso al socket Docker al usuario de aplicación. Publicar puertos de contenedores requiere revisar el bypass de UFW documentado por Docker; Redis/adaptadores conservarán loopback.
- **Repositorio Docker disponible, instalación pendiente:** salida aportada por el operador y consulta APT de lectura confirman repositorio oficial resolute/stable amd64 y ausencia de instalación. Candidatos: Engine/CLI `5:29.9.3-1~ubuntu.26.04~resolute`, containerd.io `2.4.2-3~ubuntu.26.04~resolute`, Buildx `0.38.1-1~ubuntu.26.04~resolute` y Compose `5.7.0-1~ubuntu.26.04~resolute`. Bloque siguiente del operador: instalar Engine/CLI en la versión revisada más containerd/Buildx/Compose, habilitar/iniciar servicio y verificar cliente/servidor, Compose, estado y contenedor efímero hello-world con nombre `template_docker_check` y `--rm`. Este test no es artefacto productivo ni acepta readiness de Nodia; registrar versiones efectivamente instaladas. No se han instalado paquetes ni ejecutado contenedores desde esta consulta; no añadir usuarios al grupo docker para evitar sudo. Revisar logging/rotación y publicación de puertos antes de crear servicios persistentes.
- **Docker instalado y bloque de logs:** el operador confirma Engine 29.9.3, Compose, servicio active y Hello from Docker. Inspección SSH verifica CLI 29.9.3 build 5457199, Compose v5.7.0, los cinco paquetes en las versiones candidatas anteriores y servicio active/enabled. Socket root:docker modo 660; nodia-admin conserva grupos sudo/users sin docker. `/etc/docker/daemon.json` no existe. Bloque educativo siguiente: comprobar contenedores activos antes de reiniciar, crear configuración local de logs con max-size 10m/max-file 3 y validar con `dockerd --validate`. Tras revisar resultado, reiniciar servicio y acreditar driver efectivo/aplicación en un contenedor nuevo; existentes no heredan automáticamente ese cambio. Configuración/reinicio aún no ejecutados desde la inspección. Esta rotación cubre stdout/stderr de contenedores, no logs de API/Worker bajo systemd ni backups/retención de datos.
- **Logs escritos y validados, aplicación pendiente:** el usuario reporta ausencia de contenedores activos y `configuration OK`. Lectura SSH verifica `/etc/docker/daemon.json` root:root modo 644 con driver local y opciones max-size 10m/max-file 3; servicio Docker active/enabled. Bloque del operador: reiniciar sólo Docker, comprobar estado y driver predeterminado con `docker info`; crear contenedor nuevo `template_log_check` con hello-world, inspeccionar HostConfig.LogConfig y leer mediante `docker logs`, después retirar ese contenedor detenido. No usar `--rm` antes de inspeccionarlo ni editar directamente archivos internos de logs. Verificar configuración/herencia y lectura no equivale a haber forzado/medido una rotación de 10m ni al cierre de retención de datos NodiaAI. Reinicio y pruebas del nuevo contenedor aún pendientes de resultados.
- **Logs comprobados por el operador y preflight Nginx:** el usuario confirma Docker active, driver local, LogConfig heredado max-file 3/max-size 10m, lectura mediante docker logs y eliminación del contenedor de prueba. No se forzó rotación real de 10m. Inspección SSH posterior verifica Docker activo, Nginx ausente, puerto 80 libre y candidato nginx `1.28.3-2ubuntu1.12` desde resolute-updates/security. Siguiente bloque educativo: instalar Nginx del repositorio Ubuntu, validar configuración, habilitar/iniciar y comprobar HTTP local en 127.0.0.1; todavía no configurar proxy API ni abrir puertos públicos por esta prueba. No se ha instalado Nginx en esta inspección.
- **URL Client confirmada:** el usuario elige mantener `https://nodia-1ge.pages.dev/` como frontend por ahora; usar origen `https://nodia-1ge.pages.dev` al preparar CORS/OAuth según el contrato real. El dominio/endpoint HTTPS de la API continúa por definir, no se obtiene de la URL administrada pages.dev del Client. No se configuró aún VITE_API_URL, DNS, cookies, CORS u OAuth ni se acredita su integración por registrar la URL. Se pregunta por dominio propio disponible para un subdominio API mientras avanza la instalación local independiente.
- **Sin dominio propio; hostname candidato no resoluble:** el usuario confirma que no tiene dominio y aporta `host-31462f.ns.truo.co`. Consultas A desde el resolvedor local, 1.1.1.1 y 8.8.8.8 devuelven nombre inexistente en este corte; no usarlo como endpoint API acreditado ni inferir que el hostname local tenga DNS público. No se cambiaron registros del proveedor. Como alternativa pendiente, se verifica en la documentación oficial de Let's Encrypt que hay certificados públicos para IP, perfil shortlived de seis días y soporte webroot en Certbot >=5.4; requieren renovación automática y recarga de Nginx mediante deploy-hook, con ensayo real antes de aceptarlos. Esto permite evaluar HTTPS por IP sin compra de dominio, pero no se ha elegido/configurado/emitido certificado ni se promete integración de auth/cookies entre Pages y API por esa posibilidad. Fuente: [IP y certificados en Certbot](https://letsencrypt.org/2026/03/11/shorter-certs-certbot.html). La instalación local de Nginx puede continuar independientemente.
- **Nginx verificado y HTTPS por IP elegido:** el usuario confirma Nginx activo y HTTP 200 local, y elige continuar con certificado HTTPS para la IP del VPS sin comprar dominio. Inspección SSH verifica nginx 1.28.3, servicio active/enabled, respuesta local HTTP 200 y único sitio habilitado default; listen 80 IPv4/IPv6, sin 443. No se acredita acceso público por esa prueba. HTTPS, endpoint API integrado y renovación permanecen pendientes.
- **Preflight Certbot para IP:** Certbot ausente y candidato APT 4.0.0-4, inferior al mínimo 5.4 del flujo webroot documentado. snapd 2.77.1 ya instalado; consulta de Snap Store desde el VPS confirma editor Certbot Project y canal latest/stable 5.9.0, frente a edge dev. `/snap/bin/certbot` y `/usr/local/bin/certbot` ausentes. Bloque educativo siguiente: instalar paquete oficial `certbot` con Snap classic y enlace de acceso en /usr/local/bin; verificar versión y flags --ip-address/--preferred-profile. No mezclar con APT Certbot 4.0 ni instalar canal edge. Luego preparar challenge HTTP-01/webroot y acceso público al puerto 80, ensayar staging aislado del certificado final, emitir certificado público, configurar Nginx TLS y renovar/recargar automáticamente con prueba real. No se instalaron paquetes, abrieron puertos ni emitieron certificados en este preflight; la versión candidata o los flags no prueban emisión/renovación. La aceptación de términos y datos de registro se realizará por el operador en su terminal cuando Certbot lo solicite.
- **Certbot instalado y bloque HTTP-01 local:** operador muestra flags IP/perfil; inspección SSH verifica Certbot 5.9.0, comando /usr/local/bin/certbot enlazado a /snap/bin/certbot. Nginx sólo tiene default habilitado, con webroot /var/www/html; nodia-api.conf y /var/www/letsencrypt aún ausentes. Bloque siguiente: crear /var/www/letsencrypt/.well-known/acme-challenge con permisos de lectura web, sitio /etc/nginx/sites-available/nodia-api.conf en puerto 80 default_server IPv4/IPv6 y server_name de la IP, location ^~ del challenge con root /var/www/letsencrypt/try_files y resto 404. Sustituir únicamente el enlace del sitio de bienvenida (conservar archivo default), validar y recargar Nginx. Preparar archivo de prueba público `prueba` con contenido `nodia-acme-ok` y comprobarlo por loopback con Host de la IP. Conservarlo sólo hasta validar acceso externo y luego limpiarlo. No se ha configurado todavía esta ruta, abierto puerto 80 en UFW ni solicitado certificado; HTTP local no acredita validación ACME externa.
- **Continuación delegada y helper preparado:** se crea [bootstrap HTTPS](../../ops/production/bootstrap-https-ip.sh) y [guía de operación](../../ops/production/README.md), limitado a infraestructura HTTPS inicial. Copia en `/home/nodia-admin/nodia-setup/bootstrap-https-ip.sh` comprobada por hash SHA256 `18e8c2e95cee333ce2c03af3de58deaa6b3c418c340c5d19c30b4a386581c41d`; `bash -n` pasa en Ubuntu y el guard de ejecución sin root rechaza la llamada sin cambiar archivos. Revisión técnica de lectura confirma flujo Certbot 5.9; se usa `--required-profile shortlived` comprobado, servidores ACME explícitos y dry-run sin guardar certificados de prueba. Snap ya dispone de `snap.certbot.renew.timer` enabled, sin crear scheduler paralelo. Se comunica al operador el comando sudo para iniciar: requiere autenticación interactiva, pues `sudo -n` no está autorizado y SSH root está bloqueado. Ninguna regla sudo/SSH se debilita para automatizar. Ejecución privilegiada, certificado y TLS externo aún pendientes hasta sus resultados; estado no secreto previsto en `/var/lib/nodia-https/status.json`.
- **Fallo HTTP local y corrección de permisos:** primera ejecución del operador llega a preparing_http y falla GET local con 404 antes de invocar Certbot. Estado raíz registra fallo de línea147; `namei` verifica `/var/www/letsencrypt` root:root 0700. El helper usaba umask077 y explicitaba modo0755 sólo en el directorio final; sus padres quedaron sin acceso para Nginx. Se corrige enumerando webroot/.well-known/acme-challenge por separado, todos0755, y se añade espera acotada del GET por la recarga graceful. Experimento aislado en Ubuntu reproduce padre0700 con comando anterior y ejecuta la línea corregida real: tres públicos0755, raíz privada de ensayo0700; pasa. Script corregido subido, `bash -n` y hash coincidente `13aeb1f4d1ae81131591c3d3ecf8ac7e8e25cfbd632c812e1fbb73d52c3e48e7`. No se cambian permisos de /etc/letsencrypt ni claves privadas. Puerto80 responde externamente404 al root del sitio (esperado sin API), lo que no demuestra challenge legible. Se pide al operador reejecutar el helper corregido; aún no se acredita certificado ni renovación.
- **HTTPS público verificado:** la reejecución pasa ensayo y emisión; el operador aporta renovación simulada exitosa y el estado raíz registra complete. Desde el PC, HTTP-01 devuelve nodia-acme-ok y HTTPS `/tls-check` devuelve HTTP200/nodia-https-ok con curl sin omitir TLS. Comprobación independiente SslStream con validación estándar autentica cadena/nombre IP, negocia TLS1.2 y observa issuer YE2 de Let's Encrypt, SAN166.0.112.187, vencimiento `2026-11-17T15:27:33Z` (12:27:33 America/Santiago) y huella pública registrada. HTTP raíz redirige308 a HTTPS y HTTPS raíz devuelve404 porque la API aún no está desplegada. Nginx active/enabled; ReloadResult success/ExecReload status0 tras el hook; timer snap.certbot.renew active/enabled con próxima ejecución observada `2026-11-11T06:54:00Z`. Temporales del probe retirados. La salida de nginx -t por stderr no equivale a fallo del hook: sintaxis/test y última recarga fueron positivos. Evidencia consolidada sin secretos: [HTTPS IP R01](../evidence/production-https-ip-20261110-r01.json). Quedan renovación automática transcurrida/alertas de caducidad y aceptación de aplicación/DB/Redis/auth/CI por sus alcances propios; este cierre es sólo transporte HTTPS inicial.

### Northflank Free: elección explícita del piloto

El usuario confirma mantenerlo después de informar que la [guía Sandbox](https://northflank.com/docs/v1/application/billing/pricing-on-northflank) lo destina a pruebas y no lo recomienda para aplicaciones productivas. La elección limita el alcance del piloto: no transforma Free en un servicio con garantías comerciales. Pocos registros no demuestran capacidad, conexiones, seguridad o recuperación. No es una decisión pendiente de escoger proveedor ni autoriza subir de plan automáticamente.

Usar PostgreSQL como único addon; mantener Redis en Truobox. Comprobar región, cuota real, conexiones, almacenamiento, egress y backups desde la cuenta. La disponibilidad de backups automáticos/retención sin costo y el comportamiento ante excedentes siguen sin acreditarse. Revisar el [incidente de seguridad de Northflank](https://status.northflank.com/) al provisionar: la consulta del 2026-11-10 mantiene Monitoring, con última actualización publicada el 6 de noviembre; no se declara resuelto. Usar secretos exclusivos del entorno y atender la rotación de los previamente alcanzados. La elección de hosting no aprueba pérdida de datos ni sustituye un restore ensayado.

## 2. Topología objetivo

| Unidad | Destino | Operación propuesta |
| --- | --- | --- |
| Client React/Vite | Cloudflare Pages | Assets compilados en CI, publicación coordinada por Actions |
| API NestJS y Worker | Truobox Ubuntu LTS x86-64 | Dos servicios systemd, mismo paquete/versionado |
| Redis | Docker en Truobox | Persistencia, autenticación, loopback y política que preserve cuotas |
| Adaptador Gemini | Docker privado en Truobox | Imagen identificada por digest; perfil/sesión externos a la imagen |
| Host nativo Teacher/Codex, si se habilita | Truobox | Binario Linux/metadata identificados y protocolos compatibles |
| PostgreSQL | Northflank Free | Endpoint externo y puerto reales, TLS con certificado validado |
| Archivos, journal y backups | R2 conforme a contratos vigentes | Configuración de entorno exclusiva; privada RSA fuera del VPS |

Nginx es la entrada HTTPS del API; microservicios sólo accesibles desde Server con credenciales exclusivas conforme a ADR-008. Verificar cadena real de proxies, IP efectiva/rate limiting, límites de subida y SSE. Teacher conserva dominio/destinos canónicos según ADR092; no asumir que sólo un origen del Client basta para todas sus rutas.

Truobox: contratación comunicada y acceso SSH/inventario comprobados: Ubuntu 26.04.1 LTS x86-64, 4 vCPU/7.8 GiB RAM; panel ubica la instancia en Virginia. Plan y condiciones finales de facturación siguen por registrar. Sus precios publicitados equivalentes a prepago no son una cotización mensual. systemd no aporta failover entre máquinas; un único VPS concentra fallos. No dimensionar únicamente por el número de usuarios: medir también procesos IA, compilación, memoria, disco y backups.

## 3. Ramas y promoción de versiones

```text
feature/* o codex/* → PR → development → PR de promoción → master → despliegue
                            CI              CI             CI + CD
```

- **development:** rama predeterminada, destino de integración; sus pushes pasan CI y no despliegan producción. No hace falta desplegar un segundo ambiente en esta primera entrega. Una preview futura usará datos/secrets propios, nunca producción por defecto.
- **master:** recibe promociones únicamente mediante PR cuyo origen es `development`. El merge solicitado por el operador dispara CD después de pasar las verificaciones del commit final. La decisión de fusionar autoriza ese despliegue.
- Proteger ambas ramas mediante PR y check requerido `CI`, sin force-push ni borrado accidental. El primer circuito puede operarlo el único desarrollador: no imponer una aprobación de un segundo reviewer inexistente. Revisores/CODEOWNERS y cualquier excepción quedan explícitos según roles reales.
- Para promociones entre ramas largas usar **merge commit**, conservando ancestros; después integrar master de vuelta a development para mantener historia común y devolver hotfixes. No squash/rebase de la promoción periódica sin rediseñar ese flujo. Las PR de features pueden tener otra política de merge documentada.
- **Hotfix:** integrar la corrección por PR y CI en `development`. La promoción del arreglo también se abre desde `development` hacia `master`. Regla confirmada el 2026-12-13. El pipeline conserva los permisos de negocio y las confirmaciones de NodiaAI.
- Migración de ramas propuesta: fijar SHA de main, reconciliar trabajo no publicado/advances, crear development sin perder commits, activar CI y cambiar predeterminada/referencias. Conservar main temporalmente hasta inventariar consumidores. Crear master desde el primer corte validado, con CD aún sin activar hasta tener destino y configuración comprobados. No copiar ciegamente el estado local ni borrar advances.

## 4. CI del monorepo

### Orquestación propuesta

Un workflow raíz `ci.yml` se dispara en PR a development/master y push a ambas. **No filtrar su evento por paths**: un job inicial `changes` calcula componentes y dependencias; después ejecuta jobs separados con su directorio de trabajo. Un job final requerido y estable llamado **CI** comprueba el conjunto aplicable.

El check final debe ejecutarse aunque otro job falle, rechazar fallos/cancelaciones de trabajos aplicables y aceptar skipped sólo para trabajos realmente no afectados. Fallo de detección, diff incompleto/base ausente o componente desconocido debe fallar cerrado o ejecutar todos los checks pertinentes, nunca un verde vacío. Si se habilita merge queue, añadir `merge_group` antes de usarla. No convertir mensajes skip-ci en una forma de omitir un required check.

En CI se puede cancelar una ejecución antigua de la misma PR. No usar esa política para una activación productiva ya comenzada. PR no confiables no reciben secretos ni permisos de despliegue; no ejecutar su código con credenciales mediante `pull_request_target`. Preferir runners hospedados; no instalar un runner público de PR en el VPS productivo.

### Mapa inicial de dependencias

| Cambio | Validación/rebuild candidato |
| --- | --- |
| `nodia-client/**` | Client; también validar referencias del conocimiento si corresponden, sin asumir Server inalterado |
| `nodia-server/**` | Server/API/Worker; host Rust adicional si cambian sus fuentes/locks/protocolo |
| `nodia-gemini-microservice/**` | Python/imagen; compatibilidad Server si cambia su contrato, más referencias de conocimiento |
| `docs/nodia-ai/knowledge/**`, registry y paths publicados referenciados | Compilador/pins y artefactos Server si cambian sus entradas; nunca publicar drafts por el despliegue |
| `docs/mvp/nodia-ai-v1-runtime-policy.json`, su schema, schema common-contracts y validadores consumidos | Server y checks de contratos; no tratarlos como documentación prescindible |
| `.github/**`, herramientas de release, contratos/infra compartidos | Validar pipeline y unidades afectadas; decidir de forma conservadora según dependencia real |
| Prosa administrativa sin consumo en build/runtime | Links/formato/documentación; no reiniciar servicios por rutina |

Este mapa es una propuesta a convertir en clasificador probado. El build Server lee también `docs/evidence/scripts/validate-nodia-ai-ai04.cjs` y las referencias exactas del registry/compiler. Usar checkout completo aunque un job trabaje dentro de un subdirectorio. Un path desconocido se revisa; no excluir todo `docs/**`. Un cambio sólo visual puede desplegar únicamente Client **si** la integridad/pin del Server permanece igual.

### Checks y artefactos por unidad

| Unidad | Comandos/garantías a concretar en Linux aislado |
| --- | --- |
| Client | `npm ci`, lint, Vitest, typecheck/build con su lockfile; Node compatible con `engines >=24.20.0`; assets y rutas SPA verificados |
| Server | `npm ci`, lint, Vitest, tipos de producción y build completo; checks de conocimiento/contratos/assets según dependencias |
| PostgreSQL/Redis | Integraciones puntuales con servicios desechables para migración desde cero, upgrades, transacciones, auth, reservas e idempotencia |
| Gemini | Dependencias fijadas, runner offline `run_tests.py` con `test_support`, compatibilidad instalada y build de imagen privada |
| Host nativo | Rust toolchain/Cargo.lock, fmt/clippy/tests y paquete Linux cuando sus fuentes/protocolo cambien |

Los comandos de tipo y suites deben comprobarse en el checkout candidato antes de declararlos gates. No ocultar errores de WIP con exclusiones generales ni usar el typecheck de producción como prueba de que todos los fixtures están bien. No añadir tests espejo ni recorridos de páginas por rutina: priorizar unidades de lógica y las integraciones de riesgo concretas.

CI rutinario usa configuración sintética sin `.env` operativo, proveedores falsos/offline y ningún secreto de inferencia. El runner Python existente instala su aislamiento antes del discovery; conservarlo. Las pruebas reales de proveedores/modelos/modos se ejecutan separadas conforme a plan91, con presupuesto e intención controlados; login, catálogo o build no prueban inferencia.

`npm run build` del Server incluye políticas, conocimiento y contexto; entregar **dist completo**, package.json ESM, dependencias runtime Linux y scripts operativos requeridos. Preservar el check de assets antes de que otro build pueda reparar ausencias. API/Worker y CLI de recuperación salen del mismo paquete. No existe actualmente un Dockerfile general Server. El empaquetado Linux nativo ya está implementado en ops/production: release exacto f01b493336883403a84b1c80759ce4fc43cbd370 construido y ensayado en un entorno desechable; esto no acredita adopción en Truobox.

## 5. CD desde master

### Un solo punto de coordinación

Propuesta: workflow `release-production.yml` sobre push a master, con CI requerido del **mismo SHA final** y artefactos construidos/verificados para ese commit. Reusable workflows pueden evitar duplicación. No tomar un verde de otro SHA o sólo del merge sintético de la PR como prueba de ese paquete. Los ficheros de workflow citados todavía no existen.

Comparar el candidato con el **manifiesto de versiones efectivamente desplegadas**, no sólo con HEAD anterior. Si una ejecución falló o quedó sustituida, la siguiente debe incluir los componentes pendientes. Registrar por unidad su SHA/digest, schema/migraciones y estado: una publicación parcial no puede quedar como release completo. Primer despliegue sin manifiesto requiere inventario y entrega íntegra.

Serializar producción mediante `concurrency` sin cancelación en curso **y lock de operador en el destino**. No asumir orden FIFO ni que todas las ejecuciones pendientes llegarán a correr. Un job nuevo reconsulta manifiesto y elegibilidad antes de tocar procesos; rechazar promociones obsoletas, salvo rollback explícito compatible. Publicar artefactos y descargar por identidad, sin `git pull`/build de producción en el VPS ni imágenes `latest` como identidad de release.

### Secuencia de entrega

1. Construir/probar componentes afectados y sus contratos; empaquetar manifiesto, hashes y artefactos desde fuentes versionadas del SHA final. Cachear descargas por lockfile/plataforma, nunca perfiles, secretos o estado de DB.
2. Transferir release a un directorio nuevo, con usuario de despliegue limitado y host SSH verificado por un canal confiable; no confiar en `ssh-keyscan` recién ejecutado como única autenticación del servidor. Imágenes por digest y binarios con metadata Linux comprobada.
3. Bajo lock, verificar espacio/RAM/versiones, configuración, conectividad DB/Redis, release activo, journal y recuperación. Distinguir **primera instalación** de **actualización**. En actualización, preparar backup con escritores vigentes verificables **antes de detenerlos**: el runner actual exige API/Worker activos en el paquete correcto. En instalación nueva, comprobar que el destino está realmente vacío, preparar journal/configuración y ejecutar el bootstrap controlado probado; acreditar el primer backup y restore aislado cuando escritores/recuperación estén operativos, antes de abrir el piloto a stakeholders. Ausencia de manifiesto no demuestra BD vacía: si contiene datos, inventariar procedencia y recuperación y obtener el respaldo apropiado antes de modificarla; no improvisar un bypass del runner. El manifiesto debe resolver los servicios como `nodia-api.service` y `nodia-ai-worker.service`, no copiar el nombre histórico `nodia-server.service`.
4. Preparar mantenimiento/drenaje para el alcance necesario; no matar inferencias desconocidas y asumir que se cancelaron remotamente. Preservar fences, journals y estado de recuperación. No prometer cero downtime en un VPS único.
5. Aplicar migraciones pendientes una vez con el artefacto validado y credencial apropiada; sin recompilar durante el corte. La ruta actual `migration:run` recompila: preparar y verificar un comando para el paquete inmutable. `db:setup` pertenece a primera instalación, no al deploy rutinario. Nunca `synchronize:true`.
6. Activar coordinadamente API y Worker del mismo paquete. Si cambian protocolo/servicio interno/host nativo, respetar compatibilidad y orden registrados; no reiniciar componentes intactos ni destruir volúmenes/perfiles.
7. Comprobar readiness real, versiones y smoke externo autenticado sin efectos comerciales/inferencia automática. Un HTTP200 raíz sólo prueba liveness; DB/Redis y readiness del release siguen siendo trabajo pendiente.
8. Si corresponde, publicar el artefacto Client en Pages después de que el backend compatible esté listo. Mantener compatibilidad con clientes antiguos que sigan abiertos/en caché; no prometer atomicidad entre Pages y VPS. Cambios incompatibles requieren plan de transición, no sólo ordenar jobs.
9. Registrar versiones por componente, resultado, ventana/interrupción y evidencia sin secretos. Liberar lock y reactivar timers comprobando sus estados. Un fallo conserva diagnóstico y la versión realmente activa.

Los cambios exclusivamente frontend omiten el mantenimiento/reinicio/migración del Server cuando el mapa y el manifiesto lo demuestren. Una ejecución manual de recuperación puede seleccionar un artefacto previamente verificado desde master; no aceptar código arbitrario de development/PR con secretos de producción ni repetir efectos inciertos.

### Cloudflare Pages

Preferir publicación de assets precompilados mediante [Direct Upload/Wrangler desde Actions](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/) para compartir gates/orden con VPS. Comprobar si ya existe proyecto Git-integrated, su rama productiva y la ruta soportada para controlar auto-deploy; no prometer convertir el tipo del proyecto en sitio. Evitar dos mecanismos publicando lo mismo. Root lógico `nodia-client`, salida real comprobada, producción master y variables públicas por entorno; ningún secreto DB/API-key en `VITE_*`.

### Rollback

Retener artefacto anterior y comprobar compatibilidad con esquema actual. Rollback de código/Client no equivale a restaurar datos; no ejecutar automáticamente `migration:revert`, borrar volúmenes ni restaurar DB si falla un smoke. Restauración exige procedimiento aislado, journal externo y conciliación de borrados para no resucitar información ni reejecutar inferencias. La política NodiaAI actual conserva siete días, no 30 por defecto. [Operador de backups](../../ops/nodia-ai-backups/README.md).

## 6. Lista de pendientes en orden de ejecución

### P01 — Inventario y decisiones de destino

- [x] Registrar Truobox productivo, Northflank Free para piloto con stakeholders y flujo development/master.
- [x] Inspeccionar repositorio GitHub/local y dependencias de build; documentar diferencias con lo deseado.
- [x] Registrar contratación de Truobox y verificar Ubuntu 26.04.1 LTS, recursos efectivos y acceso administrativo por clave.
- [ ] Registrar condiciones finales de facturación/plan y región contratados.

- [ ] Inspeccionar Northflank Free efectivo, seguridad, endpoint/puerto/TLS, cuotas, backups y condiciones de costos. Conservar elección del usuario sin upgrades automáticos.
- [ ] Definir dominios de Client/API/Teacher, cuenta/proyecto Pages y R2; inventario de datos a crear y usuarios autorizados, sin copiar datos privados del laboratorio por defecto.

### P02 — GitHub y ramas

- [ ] Reconciliar inventario histórico main/advances con development/master actuales, trabajo pendiente e integraciones, sin pérdida de historia ni promoción automática.
- [ ] Verificar development como rama predeterminada y actualizar referencias, templates, badges, permisos y PR existentes.
- [ ] Crear/verificar check estable CI y después reglas de PR/protección; comprobar un fallo real bloqueante y una PR sólo documental que no quede pendiente.
- [ ] Configurar entorno production limitado a master, variables/secrets mínimos y permisos por job. Revisar protecciones disponibles en el plan real; no exigir reviewer adicional por defecto.

### P03 — CI y paquetes reproducibles

- [ ] Implementar clasificador de cambios y reusable workflows por unidad; probar cambios client-only, shared-docs, Server, Python, Rust, renombres/borrados y diff no disponible.
- [ ] Fijar versiones compatibles de Node/Python/Rust/CLI, acciones por SHA revisado y locks; especificar base Linux/arquitectura y dependencias nativas del paquete.
- [ ] Ejecutar checks acordados en Linux limpio, PostgreSQL/Redis desechables y transporte offline de IA; separar calificación real.
- [ ] Construir y validar paquetes, manifiesto de componentes, assets, scripts recovery y comandos efectivos de arranque/migración.

### P04 — Infraestructura y secretos

- [x] Preparar usuario administrativo por clave, usuario de ejecución sin privilegios, firewall y puertos externos; root/password SSH restringidos y conexión administrativa alternativa comprobada.
- [x] Completar Redis inicial privado: autenticación, conexión del host, persistencia tras recreación e inaccesibilidad externa ([evidencia](../evidence/production-redis-20261110-r01.json)). API/Worker usan Redis; recuperación integral ante caída, backup Redis, carga/OOM y alertas siguen pendientes.
- [x] Instalar/adoptar API y Worker systemd en el mismo release/cwd, entorno privado fuera del paquete y servicios active/enabled.
- [ ] Ensayar drenaje/parada con trabajo activo, reinicio efectivo, recuperación de dependencias y adaptadores internos por su alcance.
- [x] Verificar TLS PostgreSQL en Node, instalación y recuperación sin desactivar certificados. Backup/journal usan database.tls verify-full/CA; captura real con cliente 16 y restore aislado pasados. Revisar pools/timeouts bajo carga y separación de roles según el uso real.
- [x] Publicar HTTPS IP mediante Nginx, TRUST_PROXY loopback y CORS exacto; verificar TLS externo, 200/OPTIONS 204/401 y bloqueo externo de 3000/6379.
- [ ] Verificar Google OAuth/cookies/refresh reales, comportamiento entre Pages y API por IP, límites de upload y alertas de expiración/renovación. No se acredita SSE/WebSocket por deshabilitar buffering.
- [x] Provisionar configuración y secretos fuera de Git/imágenes/logs, sin copiar perfiles personales ni cambiar modelos/proveedores.
- [ ] Crear y comprobar segunda copia offline de RSA privada y sobre cifrado de configuración; custodia primaria del PC ya verificada.
- [ ] Completar y verificar la rotación de las credenciales PostgreSQL compartidas durante el aprovisionamiento antes de abrir el acceso a stakeholders; el usuario autorizó posponerla durante estas comprobaciones.

### P05 — Instalación y operación

- [x] Ensayar primera instalación del release exacto master f01b493336883403a84b1c80759ce4fc43cbd370:45 migraciones/68 tablas de entidades, bootstrap, repetición y rechazos controlados; PostgreSQL16.15/Redis desechables y recursos retirados ([evidencia](../evidence/production-first-install-20261111-r01.json)).
- [x] Completar primera instalación real f01 y adoptar releases/current con identidad verificada, preservando incidencias y reconciliación READ ONLY ([recibo](../evidence/production-first-install-20261111-r01.json)).
- [ ] Ensayar upgrade de una siguiente release y compatibilidad de rollback en PostgreSQL desechable; no reutilizar la receta de primera instalación.
- [x] Comprobar dependencias DB/Redis, versión efectiva, rotación de logs Docker y jobs/timers instalados/habilitados.
- [ ] Completar métricas/alertas de servicios, backups, retención, espacio y certificado; ensayar fallos y recuperación de uploads.
- [x] Capturar backup cifrado real ready en R2, privada fuera del VPS, restore aislado con fingerprints y preparación en cuarentena sin dispatch/release; journal conciliado y timers habilitados ([recibo operativo](../evidence/production-backend-live-20261112-r01.json)).
- [ ] Observar ejecución programada y comprobar alertas de fallo/retención; un primer backup manual no las acredita.
- [ ] Reconciliar hallazgos de revisión19 con cierres posteriores y features realmente incluidas; no tratar diagnósticos históricos como pendientes actuales sin verificar ni aprobar todo por un build verde.

### P06 — Despliegue y aceptación del piloto

- [ ] Implementar CD/lock/manifiesto, migración única, promoción Pages y manejo de fallo parcial; ensayar dos releases consecutivos y rollback compatible.
- [x] Publicar la primera entrega f01 del backend y frontend; transporte HTTPS/CORS,401 sin sesión, puertos privados y hashes del Client comprobados.
- [ ] Aceptar auth/refresh/aislamiento de ambos usuarios, errores DB/Redis, reinicio y actualización de versión; no confundir publicación con aceptación funcional.
- [ ] Calificar selecciones/modos IA habilitados en el entorno objetivo conforme a plan91; un bloqueo limita el alcance de la feature y no se oculta con un proveedor de respaldo.
- [ ] Probar migración con trabajo activo/drenaje, despliegues superpuestos, ejecución obsoleta, desconexión SSH y recuperación sin replay. No reutilizar un resultado remoto unknown como éxito o permiso de retry.
- [ ] Registrar feedback, consumo/latencia y capacidad real. Definir señales observables para migrar PostgreSQL: cuota/conexiones, latencia sostenida, necesidad de restore/disponibilidad y condiciones del servicio; no inventar umbrales antes de medir.

**Primer paso incompleto:** ver funcionar el frontend publicado y verificar Google login/cookies/refresh, acceso e aislamiento reales. Después retomar CI/CD, logs, monitoreo, revisión de errores y seguridad; la rotación PostgreSQL pospuesta debe completarse antes de abrir stakeholders. Backup/restore inicial, proxy HTTPS y activación de servicios/timers están cerrados con el alcance del [estado vigente](#estado-vigente-confirmado--2026-11-12-utc). Quedan segunda copia offline, alertas, recuperación integral ante fallos, CI/CD y aceptación de features/IA. La prueba cliente 18 hacia servidor 16 falló por SET transaction_timeout: captura/restore efectivos usan major 16 con exit-on-error, sin editar archivos ni ignorar errores. Los cortes anteriores, incluido unsafe_probe_unit_cleanup y su reconciliación sin replay, se conservan en [primera instalación R01](../evidence/production-first-install-20261111-r01.json); el [recibo operativo](../evidence/production-backend-live-20261112-r01.json) registra el cierre posterior.

### Continuidad para la próxima sesión

Retomar los checkboxes abiertos sin repetir instalación, bootstrap, custodia o restore ya verificados. P02/P03 deben partir del inventario GitHub actual: master f01 ya existe y hay trabajo development separado; main/advances pertenecen a la inspección histórica. CI/CD requiere clasificador por componentes, checks y promoción reproducible; no activar despliegues por el mero nombre de una rama.

Este plan centraliza los pendientes **de producción y CI/CD**, no certifica un inventario exhaustivo de todas las features del proyecto. Para los pendientes funcionales, bloqueos y evidencias vigentes, consultar primero [progreso general](00-progress.md) e [índice del MVP](README.md), y después el checklist de cada feature. Reconciliarlos en P05 según el alcance real del piloto; no dar por resueltos OCR, Teacher u otros gates por terminar el pipeline. El workflow CI está preparado en development según §9; CD y protecciones de GitHub siguen pendientes.

La limpieza y centralización solicitadas el 2026-11-09 se siguen en [plan100](100-repository-cleanup-and-documentation-consolidation-plan.md). Pueden avanzar en paralelo; el empaquetado CI/CD debe excluir salidas/secretos y resolver cualquier dependencia mantenida en temporales antes de retirarla. Consolidar historia no es un requisito para declarar todas las features listas ni un motivo para borrar evidencias de aceptación.

## 7. Estado documental y conocimiento NodiaAI

Destino productivo, PostgreSQL Free para stakeholders y nombres/función de ramas son decisiones explícitas del usuario. El ADR097 y este diseño siguen propuestos/en revisión; no se atribuye aprobación a otros ADR o gates existentes. Los documentos de ensayo inferiores quedan históricos para el objetivo de lanzamiento.

Evaluación de impacto: operación/entrega del software, sin nueva herramienta ni contrato funcional NodiaAI. No publicar conocimiento nuevo por cambiar hosting. Cuando una implementación altere configuración, disponibilidad, recuperación o contratos, actualizar sus fuentes/fichas conforme al estándar y distinguir implementación de calificación real. Build/deploy no amplían autoridad, no habilitan ventas mutables y no reactivan Web.

## 8. Primer acceso y despliegue en Truobox

Secuencia histórica preparada el 2026-11-09 tras confirmar la compra. Se conserva como trazabilidad educativa del aprovisionamiento; las instrucciones y pendientes de cada corte no sustituyen el estado vigente del 2026-11-12 ni autorizan repetir primera instalación sobre la DB existente. No pedir contraseñas ni claves privadas por chat.

### A. Acceso e inventario, antes de modificar el host

Desde PowerShell del operador, reemplazar los placeholders con los datos reales del proveedor:

```powershell
ssh -p PUERTO USUARIO@HOST_DEL_VPS
```

En la primera conexión, contrastar el fingerprint con un canal confiable del proveedor, por ejemplo la consola autenticada de la instancia; no aceptar un cambio inesperado ni desactivar `StrictHostKeyChecking`. Una entrada previamente guardada tampoco acredita por sí sola que corresponda a esta máquina.

Dentro de Ubuntu, obtener únicamente inventario, sin imprimir configuración de la app ni secretos:

```bash
cat /etc/os-release
uname -m
nproc
free -h
df -h /
timedatectl status
sudo ss -lntp
sudo ufw status verbose
```

Registrar versión/arquitectura, recursos, puertos ocupados y puerto SSH efectivo. Consultar si cloud-init sigue ejecutándose antes de modificar paquetes. Comprobar que la consola de recuperación del proveedor funciona y si hay firewall externo además de UFW. No ejecutar `ops/lab/remote.py`: su identidad, clave y restricciones pertenecen a la VM privada del laboratorio.

### B. Preparación y activación en orden

1. **Host:** completar actualizaciones iniciales y reinicio si corresponde; crear usuario administrativo con clave pública y usuario de ejecución sin privilegios. Probar una segunda sesión del administrador antes de restringir root/password. Preparar firewall conservando el puerto SSH real y abriendo 80/443 cuando corresponda. No aplicar un script de hardening a ciegas que pueda cortar el acceso.
2. **Herramientas y estado:** instalar Node compatible con el release, Docker Engine/Compose y Nginx desde fuentes oficiales para el Ubuntu efectivo. Preparar directorios de releases, configuración y datos; secretos fuera del paquete y permisos acotados. No dar acceso al socket/grupo Docker al usuario de la API. Construir en Linux aislado, no en el VPS productivo.
3. **Redis:** instalación inicial y reparación completadas; [evidencia R01](../evidence/production-redis-20261110-r01.json). Redis 7.4.12 Alpine fijado por digest, bridge dedicado `template_redis_private`, listener exclusivo `127.0.0.1:6379`, contraseña aleatoria sólo en destino, AOF everysec, maxmemory 256 MiB/noeviction, límite de contenedor 1 GiB y vm.overcommit_memory=1. El primer intento falló por publicación en red internal; resume-network conservó volumen y credenciales y superó autenticación, configuración efectiva, conexión TCP del host, Lua y clave temporal persistida tras recreación. Desde el PC, 22/443 conectan y 6379 agota timeout; alcance limitado a esa red/instante. No acredita integración API/Worker ni backup/alertas/carga. RATE_LIMIT_STORAGE=redis obligatorio. Gate de recuperación: limiter reconecta y devuelve 503 durante indisponibilidad, caché actual abandona tras tres intentos; probar/resolver recuperación integral antes del piloto.
4. **Northflank:** el usuario autoriza probar sólo lectura con las credenciales actuales y pospone rotación/revocación hasta antes de stakeholders. Public/TLS ya permite conectar desde Truobox al hostname `primary.nodia-db--8hqb8b7kvmx4.addon.code.run`, puerto externo29102 (5432 interno): DNS35.193.113.78, TCP y TLS1.3 con cadena/SAN validados por OpenSSL en el ensayo inicial sin credenciales. Desde PC de otra IP también responde al SSLRequest. El usuario informa que Security rules/IP policies requiere plan de pago en su cuenta; mantener Free, sin fingir allowlist ni cambiar plan. [Evidencia de transporte](../evidence/production-postgres-20261110-r01.json). [Prueba psql](../../ops/production/README.md#conexión-postgresql-de-sólo-lectura): cliente18.6 instalado; primer intento detenido por fallo DNS antes de autenticar/consultar SQL. DNS/TLS se recuperaron después (causa sin confirmar). Helper corregido con DNS/TLS antes de credenciales y PGHOSTADDR sólo por ejecución (hostname verificado, sin IP fija) reejecutado satisfactoriamente. psql confirma PostgreSQL16.14, wal_level replica, in_recovery=false, READ ONLY=on y backend TLS1.3; cero tablas de usuario según catálogos, sin acreditar baseline ni permiso automático para migrar. Password privada por TTY, verify-full/CA del sistema y consultas de metadatos en READ ONLY/ROLLBACK. No usar admin ni tratar cero tablas como baseline. Acreditar después runtime Node/Worker/CLI/journal, sin desactivar TLS. El contrato TLS explícito del runner de dumps y la conciliación ya fue implementado/probado localmente; aún falta provisionarlo y aceptar recuperación real en este destino.
5. **Release e instalación:** PR1 integrada en master f01b493336883403a84b1c80759ce4fc43cbd370; paquete backend-f01b49333688-ff33b6fdbbbc de fuente Git sin overlays construido, verificado y ensayado localmente (45 migraciones/68 tablas, bootstrap e idempotencia), extraído en candidates del VPS y dependencies_verified a 2026-11-11T23:29:20.969202+00:00; pendiente inventario real de instalación ([evidencia](../evidence/production-first-install-20261111-r01.json)). Como antecedente, candidato Linux preparado/verificado, copiado y extraído en /opt/nodia/candidates, sin activarlo: [evidencia](../evidence/production-backend-preparation-20261111-r01.json). Fuente base master ba8ebfa00b55f103465d0ab533a802152944d224 con tres overlays draft de documentación que corrigen seis rutas ignoradas; deployment_eligible=false en ese candidato histórico; la restricción de overlays quedó resuelta en el release Git nuevo tras versionar/promover esos cambios. Build/lint/contratos/conocimiento/unidades offline/nativos e inventario/hash/modos del tar comprobados; no equivale a primera instalación o aplicación operativa. Configuración privada guardada por el operador (bucket de archivos nodia-production y correo de bootstrap definido, sin publicar valores personales/secretos). Preparar artefacto completo identificado por SHA/digest, con dependencias Linux, `dist`, assets/políticas/conocimiento y scripts de operación. El build depende de entradas en la raíz/docs del monorepo. Probar instalación vacía con migraciones vigentes y bootstrap en PostgreSQL desechable antes de aplicar al destino; configurar el correo real del primer superadministrador. Usar primera instalación de P05, no reinstalar ni borrar una DB para solucionar un fallo. No importar datos/perfiles IA del laboratorio por defecto.
6. **Procesos y recuperación:** usuario nodia UID/GID900, nologin/contraseña bloqueada, sólo grupo nodia, directorios con permisos verificados y unidades instaladas disabled/inactive; [verificación consolidada](../../ops/production/README.md#baseline-de-identidad-y-unidades--2026-11-10). Runtime.env/recovery.json guardados privadamente y comprobados por el validador Node; PostgreSQL READ ONLY con verify-full/TLS1.3, Redis AUTH/PING y R2 HEAD superados como nodia. Reejecución final dependencies_verified, sin units temporales ni current; el falso fallo previo de limpieza quedó corregido y cubierto por 12 pruebas. Journal, permisos de escritura R2/restore y release desplegable aún pendientes; no se inicia la app por crear units. API mediante `node dist/main.js` y Worker mediante `node dist/nodia-ai-worker.js`, en servicios systemd `nodia-api`/`nodia-ai-worker` con mismo paquete/cwd y entorno productivo. El Worker es un proceso continuo sin listener HTTP; su parada debe permitir el drenaje vigente. Impedir acceso externo directo a 3000; el código actual no fija host loopback. Adaptadores internos privados según ADR008. Configurar journal/backup y ensayar restore aislado antes de abrir stakeholders; un PID activo o GET raíz no demuestra readiness DB/Redis.
7. **HTTPS y Client:** definir DNS del API, emitir/verificar certificado y preparar Nginx con rutas `/api/v1`, SSE, límites y `TRUST_PROXY` acordes a la cadena real. Configurar orígenes HTTPS exactos, OAuth y cookies según dominios reales. Actualizar `VITE_API_URL` con la URL completa del API y recompilar/publicar Client; no incluir credenciales de DB en variables Vite. Verificar login y acceso de ambos stakeholders, además de reinicio y fallos de dependencias.
8. **Automatización:** materializar ramas/checks/artefactos y Actions por dependencias según P02/P03/P06, ensayar una entrega controlada y sólo entonces activar CD. Mantener deshabilitado auto-deploy nativo de Pages. El primer despliegue y los siguientes comparten el mismo formato de paquete y manifiesto; no crear un camino manual sin versionado que luego Actions no pueda reproducir.

La auditoría estática inicial descrita arriba no habilitó servicios ni acreditó dependencias. Las comprobaciones posteriores de runtime/TLS/backup/restore y publicación sí se ejecutaron y se registran en el estado vigente y sus recibos. GET /api/v1 sigue siendo liveness; el alcance funcional IA exige su calificación propia de plan91, además de infraestructura disponible.

## Fuentes de plataforma

- [GitHub: sintaxis y filtros](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax) y [required checks](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks).
- [GitHub: concurrencia](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency) y [ramas protegidas](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches).
- [Cloudflare: CI y Direct Upload](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/).
- [Ubuntu: OpenSSH](https://ubuntu.com/server/docs/how-to/security/openssh-server/), [firewall](https://ubuntu.com/server/docs/how-to/security/firewalls/) y [Docker Engine en Ubuntu](https://docs.docker.com/engine/install/ubuntu/).
- [node-postgres: TLS](https://node-postgres.com/features/ssl), [PostgreSQL: verify-full](https://www.postgresql.org/docs/16/libpq-ssl.html) y [Northflank: acceso y certificados](https://northflank.com/docs/v1/application/databases-and-persistence/access-a-database).
- [Truobox](https://www.truobox.com/vps-barato/), [Northflank Sandbox](https://northflank.com/docs/v1/application/billing/pricing-on-northflank) e [Instabox max-run](https://instabox.sh/docs/machines/auto-pause).

## 9. CI preparado en development — 2026-11-12

El workflow [.github/workflows/ci.yml](../../.github/workflows/ci.yml) y la
[guía ejecutable](../../ops/ci/README.md) quedan en el checkout actual development,
sin commit de esa rama ni promoción a master. Se preservan los cambios de Teacher
y el resto del trabajo previo. Una PR auxiliar de validación se cerró sin integrar;
master y el release f01 del VPS/Pages no se modificaron.

Eventos preparados: push a development/master; PR dirigidas a esas ramas;
manual cuando el workflow esté disponible en GitHub. Las ramas feature no duplican
un evento push adicional. Detector por diff Git completo y dependencias de ambos
commits, con renombres/borrados; docs no compiladas pueden omitir builds. Las fichas,
evidencias o fuentes efectivamente compiladas activan sus consumidores. No se usa el
límite parcial de archivos de la API para autorizar skips. El check estable CI falla
si falta el detector, si los outputs son inválidos o si un componente seleccionado
no terminó correctamente; skipped sólo se acepta para componentes no afectados.

Client y Server compilan TypeScript una vez por componente/ejecución, exclusivamente
en npm run build. Vitest no añade typecheck y los lectores Node reutilizan dist;
no se invocan wrappers de integración que vuelvan a compilar. Client cubre sus tests
con tsc -b; Server conserva el alcance productivo de tsconfig.build y no promete
tipado estático de specs. Lint y pruebas de comportamiento siguen siendo checks
distintos. Vitest usa dos workers; build Node limita heap a4GiB y Cargo compila con
un job. Native conserva features por defecto y pruebas contra Wiremock local;
Python usa run_tests.py con aislamiento previo al discovery. El smoke PostgreSQL
usa una base Docker desechable, no Northflank.

La primera ejecución auxiliar de GitHub es
[43229534436](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43229534436):
selector/actionlint y Python pasaron; Client/Server pasaron lint y build. El host
Rust completo pasó sus11tests de fixtures locales. El run global quedó en failure
por4expectativas Client y5casos Node históricos/desfasados; no se ocultan esos
fallos ni se interpreta el run como aceptación productiva. Las correcciones se
verificaron localmente y se dejan en development, sin otro push ni PR. La ejecución
integral de la versión corregida/Teacher pendiente tendrá su SHA cuando el usuario
termine y suba sus cambios. [Recibo de esta fase](../evidence/production-ci-20261112-r01.json).

GitHub confirmó el repositorio público. Los runners Linux estándar no consumen la
bolsa privada de minutos según la documentación vigente; no se consultó ni inventó
saldo de facturación personal. No se contratan larger runners, no se cambian budgets
y no se suben artefactos en esta primera fase. Cachés npm/pip/Cargo y almacenamiento
tienen su alcance y límites propios. CD, secretos de deploy y protecciones de ramas
siguen pendientes. CI no conecta con el VPS, Pages, R2, Northflank ni cuentas IA.


## 10. Datos y preparación para CD — 2026-11-12

El usuario confirma creado/configurado el environment GitHub `production`.
Confirmación reportada, sin inspección remota de sus reglas: aún no se acredita
la restricción a master ni la presencia/validez del token y las variables.
El usuario confirma después guardadas las variables CLOUDFLARE_ACCOUNT_ID y
CLOUDFLARE_PAGES_PROJECT_NAME dentro del entorno. Sus valores no se han consultado.
El usuario confirma guardado CLOUDFLARE_API_TOKEN como secret del entorno.
No se ha leído ni probado el secreto: la validez remota sigue pendiente. El
usuario confirma después VITE_API_URL/VITE_GOOGLE_CLIENT_ID agregados y production
restringido a master; son confirmaciones reportadas, sin inspección remota. Se prepara el preflight de lectura descrito
en §11, sin publicar ni promover cambios.

Las ramas son exclusivamente development (integración/CI) y master (producción).
El código del CD se preparará en development; no promover ni publicar cambios
hasta que el usuario los integre en master y el CI del SHA final sea satisfactorio.

Datos ya registrados: VPS 166.0.112.187:22, administrador nodia-admin, usuario de
runtime nodia; API https://166.0.112.187/api/v1; Pages proyecto nodia y URL
https://nodia-1ge.pages.dev. PostgreSQL/Redis/R2 y secretos runtime permanecen en
el VPS; no pedir ni copiar sus contraseñas a GitHub para desplegar el paquete.

Pendientes de credenciales y configuración:

- Cloudflare: identificar/revalidar el Account ID y crear token exclusivo para
  CD con permiso Account / Cloudflare Pages / Edit en la cuenta destino. Guardar
  CLOUDFLARE_API_TOKEN como secret; Account ID y proyecto pueden ser variables.
  El usuario reporta guardados Account ID/proyecto/token; la autenticación
  interactiva anterior de Wrangler no autentica un runner nuevo y el permiso
  efectivo de publicación sigue sin comprobarse.
- Frontend: reutilizar VITE_API_URL y comprobar VITE_GOOGLE_CLIENT_ID públicos
  de producción antes de construir; las variables existentes de Pages no se
  transfieren automáticamente al runner. No usar secretos en VITE_*.
- VPS: preparar usuario de despliegue separado (propuesto nodia-deploy), clave
  SSH exclusiva de Actions y host key contrastada por el acceso administrativo
  existente. La clave/pin ya se prepararon fuera de Git y el instalador de
  identidad de §12 quedó aplicada y SSH verificado según §12.2. Falta guardar
  el acceso en GitHub quedó reportado como guardado según §13. No conceder
  sudo genérico; el updater sigue pendiente.
- GitHub: environment production y Account ID/proyecto/token reportados como
  configurados, incluidas variables Vite y restricción master reportadas por el
  usuario. La comprobación remota sigue pendiente; no se activó CD.

Trabajo técnico que no se resuelve entregando credenciales: adaptar el paquete
Linux y el procedimiento de actualización (los helpers iniciales no son CD),
reutilizar el artefacto ya validado sin un segundo build/TypeScript, comparar con
versiones realmente desplegadas, backup previo, migración controlada, lock,
activación coordinada API/worker y readiness. No revertir datos automáticamente.
Client sólo publica Pages si ese componente lo requiere; backend sólo actualiza
el VPS cuando el manifiesto y las dependencias lo requieren. El CD todavía no existe.

Fuentes: [Pages con CI](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/),
[environments GitHub](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments),
[secrets GitHub](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets).


## 11. Preflight de acceso Pages preparado — 2026-11-12

El usuario confirma guardado el secret CLOUDFLARE_API_TOKEN en production. Sólo
se acredita su reporte; ni su valor ni el permiso remoto se han comprobado.
Se añade .github/workflows/check-production-pages.yml y el helper
ops/ci/check-pages-access.mjs. El workflow es manual, restringe el ref master y
usa environment production; no crea releases, compila ni publica. CI ahora valida
ambos workflows y sus pruebas offline. Todo continúa sin commit en development.

La consulta única GET requiere coincidencia con el proyecto Git-integrated nodia,
subdominio nodia-1ge.pages.dev y producción master, autodeploy false y previews
none. Falta el ensayo remoto; Read también autoriza el GET, por lo que un éxito
no demostraría permiso de upload/Edit. No se vuelcan respuestas/errores remotos,
variables del proveedor ni secretos. [Guía de ejecución y límites](../../ops/ci/README.md#preflight-manual-de-cloudflare-pages).

Verificación local: siete casos del comprobador pasados; suite ops/ci total27,
26pass/1skip de nombre con salto de línea en Windows; actionlint1.7.12 pasa ambos
workflows. No se ejecutó otro build ni TypeScript ni se conectó a Cloudflare/VPS.
[Recibo de preparación](../evidence/production-pages-preflight-20261112-r01.json).

El usuario confirma completadas las variables VITE_API_URL/VITE_GOOGLE_CLIENT_ID
y la regla de rama master en production. No se han inspeccionado remotamente.
Siguiente preparación: identidad SSH exclusiva para Actions según §12.
La ejecución del preflight espera el commit del usuario en development y su
integración posterior en master; no pedir ni realizar una promoción anticipada.
GitHub requiere el workflow en la rama predeterminada para ejecución manual.
No se añade CD automático por preparar el comprobador. Su implementación seguirá
la secuencia/compatibilidad/artefactos de §5, sin otro build TypeScript en CD.


## 12. Identidad SSH de Actions preparada — 2026-11-12

El usuario reporta variables públicas Vite y production sólo para master ya
configurados. SSH administrativo existente verificado con host checking estricto:
API/worker continúan active y current=f01. sudo -n exige autenticación privada;
no se intentó leer/usar contraseñas ni modificar sudoers para evitarla.

Se generó Ed25519 exclusiva en el PC fuera de Git:
C:/Users/Oscar/.ssh/nodia-actions-production y .pub. La privada queda con ACL
restringida al usuario; no se imprimió ni se envió al VPS/GitHub. La host key
ED25519 pública se obtuvo mediante la conexión administrativa ya validada, sin
ssh-keyscan, y se guardó en .ssh/nodia-actions-production.known_hosts.
Fingerprints y hashes públicos en el recibo; no contienen claves privadas.

El helper [bootstrap-deploy-identity.py](../../ops/production/bootstrap-deploy-identity.py)
está copiado en /home/nodia-admin/nodia-setup/cd con la clave pública, ambos
modo0600 y hashes iguales al PC. El primer intento root se detuvo antes de
crear nada por invalid_public_key_file; corrección CRLF copiada/verificada según
§12.1. Después se completó la creación y la prueba real de §12.2.

El helper crea nodia-deploy con contraseña bloqueada, grupo propio y home/keys
root-owned. Una clave authorized_keys con restrict y forced command sólo permite
status a un gateway Python -I root-owned; rechaza comandos arbitrarios/SFTP,
sin conceder sudo ni habilitar uploads/deploy. No modifica SSH/firewall ni
reinicia procesos. sudo_grant_created=false acredita que no crea grants,
no una auditoría exhaustiva de reglas sudo externas. El instalador valida
estado existente sin sobrescribir divergencias. Ejecutar una sola instancia;
una interrupción requiere revisar estado, sin autorreparación ni rollback.

Ensayo en Ubuntu26.04 desechable:26comprobaciones con sshd/cliente reales en
loopback; status aceptado, comandos/otra clave rechazados, archivos root-owned
no editables por la cuenta, grupo propio, repetición exacta y rechazo de otro
pubkey/hash. Contenedor eliminado al terminar; no se montaron secretos del PC.
La revisión independiente no encontró bloqueadores; señaló la ejecución única
y el límite sobre sudoers. Esto no sustituye la prueba posterior en el VPS.

Bloque listo para el operador en Warp como nodia-admin:

```bash
sudo python3 -I /home/nodia-admin/nodia-setup/cd/bootstrap-deploy-identity.py --public-key /home/nodia-admin/nodia-setup/cd/nodia-actions-production.pub --public-key-sha256 a308de574e3b951e7d80d6d579d8738f2dcea39b56f41241d0d2970bac7288e4
```

Requiere sudo privado del usuario para crear la cuenta/archivos protegidos.
Después verificar por SSH nuevo status y rechazo de comandos antes de cargar
la clave privada como VPS_SSH_PRIVATE_KEY en GitHub production. Variables
previstas: VPS_HOST, VPS_PORT, VPS_USER y VPS_KNOWN_HOSTS. Todavía no se da por
configurado ninguno de esos valores en GitHub ni por implementado el CD.
[Recibo de preparación](../evidence/production-deploy-identity-preparation-20261112-r01.json).


### 12.1. Corrección del parser CRLF antes de aprovisionar — 2026-11-12

El operador obtiene invalid_public_key_file. Diagnóstico de lectura confirma que
OpenSSH Windows generó la .pub con una terminación CRLF:107bytes, un CR/un LF.
PC y VPS tienen exactamente el hash a308de574e3b951e7d80d6d579d8738f2dcea39b56f41241d0d2970bac7288e4.
El hash era correcto; el parser original rechazaba cualquier CR. No es un fallo
de la clave ni de su contraseña. El rechazo ocurrió antes de crear home,
usuario o gateway: se verificó que los tres estaban ausentes.

El parser corregido acepta una sola terminación LF o CRLF opcional; rechaza
CR interno, líneas adicionales, opciones inyectadas, otro algoritmo o wire format
inválido. El hash sigue comprobándose sobre bytes originales antes del parseo.
No se regeneró ni normalizó la clave pública/privada y su fingerprint se conserva.

Pruebas:4unidades de formato pasadas; integración Ubuntu26.04 con SSH loopback
ampliada a28checks, incluyendo la .pub CRLF, repetición vía LF y bytes intactos.
El parser también aceptó en modo de lectura la .pub real del PC. El helper
corregido está copiado modo0600 y hash PC/VPS f5c780dce11a302b25118703bf9ca9720fd5f2a0accd33cea2632fb4e472144f.
Los hashes del recibo R01 se conservan como bytes históricos; el corte actualizado
está en [recibo R02](../evidence/production-deploy-identity-correction-20261112-r02.json).

En una lectura inicial systemctl is-active mostró worker inactive; dos consultas
posteriores de propiedades verifican API/worker active/running, Result=success;
worker NRestarts=0 en la primera de ellas. No se identificó la causa de esa
observación inicial ni se reinició servicio alguno. No atribuirla al parser,
que se detuvo antes de modificar el servidor.

Siguiente bloque del operador: repetir el mismo comando de §12; sólo cambió el
helper. El usuario de despliegue y la autenticación nueva siguen pendientes.


### 12.2. Identidad creada y SSH real verificado — 2026-11-12

El usuario ejecutó el helper corregido y reporta identity_prepared para
nodia-deploy, fingerprint SHA256:g3gyUmcKBJmtgjFvcWiQeJXwZfxMET7YKRmOxTSKzpg.
Después se probó desde el PC la clave nueva, con IdentitiesOnly/BatchMode y
host checking estricto usando el archivo dedicado del servidor conocido.

- status: exit0, identity_verified, usuario nodia-deploy, forced_command true,
  privileged_helper_enabled false, deployment_implemented false.
- id y sudo -n true: exit64, only_status_is_enabled; el gateway los rechaza,
  por lo que no se ejecuta sudo ni se afirma una auditoría total de sudoers.
- Lectura administrativa verifica root:root0755 de home/.ssh/gateway y
  root:root0644 de authorized_keys. Hashes del gateway y authorized_keys
  coinciden con los bytes revisados, sin imprimir claves ni archivos privados.
- Grupo de la cuenta: nodia-deploy. API/worker active/running, Result success.
  No se cambiaron servicios, firewall o configuración SSH en esta comprobación.

Esto acredita SSH desde el PC; todavía no acredita conexión desde un runner
GitHub ni implementación/autorización de un despliegue. No regenerar la clave.
[Recibo de conexión](../evidence/production-deploy-identity-live-20261112-r03.json).

Siguiente bloque del usuario: GitHub → Settings → Environments → production.
Guardar como Environment secret VPS_SSH_PRIVATE_KEY el contenido íntegro del
archivo privado C:/Users/Oscar/.ssh/nodia-actions-production; nunca .pub ni el
chat. Para copiar sin imprimir, ejecutar en PowerShell local del PC:

```powershell
Get-Content -Raw -LiteralPath "$env:USERPROFILE\.ssh\nodia-actions-production" | Set-Clipboard
```

Variables del mismo entorno: VPS_HOST=166.0.112.187, VPS_PORT=22,
VPS_USER=nodia-deploy; VPS_KNOWN_HOSTS con el contenido íntegro del archivo público
C:/Users/Oscar/.ssh/nodia-actions-production.known_hosts, usando:

```powershell
Get-Content -Raw -LiteralPath "$env:USERPROFILE\.ssh\nodia-actions-production.known_hosts" | Set-Clipboard
```

No ejecutar esos comandos dentro de la sesión Linux de Warp. El secreto permite
identificar al usuario; known_hosts permite verificar el servidor y conserva el
pin ED25519 obtenido por la conexión administrativa existente. Su valor es público.
La configuración en GitHub queda pendiente de confirmación del usuario; no se
leyó ni subió la privada desde herramientas de esta sesión.


## 13. Preflight de acceso VPS desde Actions preparado — 2026-11-12

El usuario confirma guardados VPS_SSH_PRIVATE_KEY y VPS_HOST/VPS_PORT/VPS_USER/
VPS_KNOWN_HOSTS en production. No se le solicitan otra vez ni se leen sus valores.
La configuración GitHub se acredita por reporte; la conexión desde runner sigue
pendiente. Se añade check-production-vps.yml con workflow_dispatch, master y
production, contents:read y acciones fijadas. No construye/publica ni usa sudo.

El helper check-vps-access.mjs sólo conecta al destino registrado, exige el pin
ED25519 conocido y envía status al gateway restringido. Privada/known_hosts se
escriben sin normalizar en temporales privados y se retiran al salir normalmente
con unlink/rmdir no recursivos. Captura errores SSH sin imprimir stderr, stack o
secrets; finalmente abrupto/SIGKILL puede impedir esa limpieza y no se afirma lo
contrario. No se suben temporales ni outputs remotos como artefactos.

Validación:4pruebas del helper pasadas Windows/Linux; ops/ci31/31 en Linux y
30pass/1skip Windows; tres workflows pasan actionlint1.7.12. Se ejecutó el CLI
exacto desde el PC y verificó acceso al VPS/status, sin desplegar. En el ensayo
Windows se añadieron variables estándar de sistema/perfil a la allowlist de
OpenSSH; no se heredan secretos del workflow. Primer montaje Docker incompleto
omitía sources de un test existente; al montar sus dependencias pasó31/31, sin
cambiar lógica ni excluir tests. Timeouts/buffers se validan como opciones y
fallos simulados, no con un corte remoto real. Revisión independiente sin
bloqueadores, con esos límites explícitos.
[Recibo de preparación](../evidence/production-vps-preflight-20261112-r01.json).

Todo continúa en development sin commit ni master/push/publicación. Cuando el
usuario integre los archivos, el workflow debe existir en la rama predeterminada
y en master: Actions → Check production VPS access → Run workflow → master.
También ejecutar Check production Pages access. No relajar production para
probar development ni declarar éxito remoto por los fixtures/PC.

Siguiente implementación: artefactos del CI y paquete/manifiesto por SHA, sin
otro build/TypeScript en CD; updater limitado bajo lock con versión efectiva,
backup, migración y activación API/worker/readiness según §5. Los instaladores
iniciales y el gateway status-only no son ese updater. No usar NOPASSWD genérico,
SFTP/shell libre ni rebuild en el VPS para sustituirlo. CD sigue sin implementarse.

## 14. Artefactos del CI y actualizador de operador preparados — 2026-11-12

Continuación de §13; supera el pendiente de **implementar** esos componentes,
sin acreditar aún instalación, CI del SHA final o CD automático. Todo permanece
sin commit en development junto al WIP del usuario. No se modificó master ni
VPS/Pages en esta entrega. Producción conserva f01 y sus 45 migraciones.

### 14.1. Construir una vez y conservar el resultado

`ci.yml` conserva selección por cambios y un chequeo TypeScript dentro del build
de cada componente. Añade tests puros del updater y empaquetado después de los
checks, usando dist sin otro build. Sólo **push a master** captura/package/verify/
upload de Client/Server seleccionados; PR/development/manual no pagan esa
instalación productiva adicional ni el upload. Las dos VITE públicas se leen del
environment production en un job limitado a master con Client seleccionado;
no se entrega ningún secreto productivo al build/tests.

Nombre `client|server-<SHA>-<run>-<attempt>`, exactamente cuatro archivos (tar,
manifiesto v1, build-metadata y artifact-result), retención **un día**. Esto no
cambia los siete días de backups. La captura de fuente precede a npm/build y
exige checkout limpio/committed; metadatos vinculan source, run, intento y
configuración pública Client. Un upload no prueba que el CI global terminara bien.
[Guía de CI](../../ops/ci/README.md#artefactos-del-sha-final-preparados-en-development-sin-publicación).

### 14.2. Actualización controlada, todavía de operador

`backend_update.py` separa política/orden de efectos del adaptador Linux
`update-backend.py`; la acción SQL corre como nodia con TLS verificado. El
instalador genera un bundle explícito de 14 archivos revisados. **No se instaló
en el VPS ni se extendió nodia-deploy**, que sólo acepta status y sigue sin grant
sudo de esta implementación.

La solicitud root0600 exige versión actual observada, fuente, ID y digest del
ZIP **original** de GitHub. Antes de abrirlo, el host verifica esos metadatos en
GitHub y exige CI completo success, evento push/master, intento exacto y fuente
igual al master actual. Comprueba después cuatro archivos, paquete/inventario,
prefijo inmutable de migraciones, unidades/drop-ins, PIDs/cgroups y espacio libre.
La API pública actual no requiere token; un repositorio privado necesitaría una
ampliación explícita de autenticación, sin saltarse procedencia.

Plan escribe estado y prepara candidato sin tocar la app. Apply con ID nuevo:
lock → pausa timers → mantenimiento503 → backup nuevo con escritores activos →
quiescencia/ACK → parada limpia y cgroups vacíos → repetir SQL/probe → migración
incremental única transaction:all → paths backup/current coordinados → arranque
API/worker/readiness/probe → HTTP público → restaurar timers → versión efectiva.
No usa seed/instalación inicial, build, git pull ni dependencias instaladas en VPS.
Fallos después de efectos conservan bloqueo/intención y mantenimiento cuando
sea posible, sin replay ni rollback/restore automático.
[Operador y comandos](../../ops/production/README.md#actualizador-de-backend-para-operador--preparado-no-instalado).

### 14.3. Evidencia y límites

- 48 tests Node y 17 Python pasados en Linux; tres workflows pasan actionlint.
- Empaquetado Linux real f01 sin build/TS: 24.491 archivos y tree SHA original
  `ff33b6fdbbbc05167745da9c2fde5f3d19355baf51d51214bbc7121cb6ea1e6f`.
  Contexto development sintético, production_eligible=false; no run GitHub nuevo.
- SQL real aislado: 39 checks, TLS verify-full, usuario no superuser/UID900,
  45 migraciones reales f01→46 sintética; gates/ACK, ledger/prefijo, hostname TLS,
  lock y rollback de una migración fallida. No Teacher48/seed/IA ni datos reales.
- Nginx aislado real: 200→503→200 y excepciones ACME/TLS-check. Recarga systemctl
  sustituida: no equivale a actualización completa sobre systemd real.
- Siete unidades y sitio Nginx actuales se compararon por lectura con las bases
  revisadas. No se subieron/instalaron assets nuevos ni reiniciaron procesos.
- [Recibo consolidado](../evidence/production-ci-artifacts-updater-20261112-r01.json).

Checklist vigente del siguiente tramo:

- [x] Preparar capture/package/verify/upload selectivo del build final.
- [x] Preparar política, adaptador, acción incremental, instalador y pruebas.
- [x] Actualizar fuentes canónicas y Obsidian, incluyendo VPS_KNOWN_HOSTS.
- [ ] Ensayar corte completo con systemd real, backup/timers y paquete final
  de development/Teacher48, sin ampliar la aceptación de las pruebas aisladas.
- [ ] Usuario termina e integra development; comprobar CI del SHA exacto. No
  llamar verde al primer run auxiliar fallido ni promover por estas pruebas locales.
- [ ] Ejecutar preflights production desde master cuando existan workflows
  versionados, instalar/adoptar updater revisado y diseñar el transporte mínimo.
- [ ] Conectar orquestación automática: consumir CI success/artifact oficial,
  backend antes de Client cuando haya dependencia, publicación Pages sin rebuild,
  serialización y registro de entregas parciales. Gateway status-only no lo hace.

ADR097 sigue propuesto. Sin cambio funcional de producto ni de contratos IA:
no requiere nuevas fichas de capacidades NodiaAI y no habilita inferencias.

## 15. Transporte instalado y cierre de CI/CD en curso — 2026-11-12

Este corte sucede a §14; no modifica sus recibos/hashes históricos. El usuario
pidió continuar hasta cerrar CI/CD, manteniendo sus cambios en development.
No se crea commit, push o promoción a master. Login/uso general siguen reportados;
la calificación de proveedores IA y las tareas de observabilidad conservan gates
independientes.

### 15.1. Pruebas del actualizador y preparación de infraestructura

- **Systemd real20checks:** PID1 Ubuntu26.04, timers, journald/cursor/InvocationID,
  UID900/cgroups/procesos, parada/cambio/arranque y registro efectivo. Un backup
  stale bloquea antes de parar/migrar. App/backupdata, SQL/probe y GitHub son
  fixtures explícitos; no es un backup R2 productivo ni inferencia real.
- **Transporte25checks:** SSH con host pin, sudo y Nginx reales dentro de una
  fixture sin red exterior. Regla sudo exacta, forced-command, subida por
  tamaño/hash/modos y rechazo de shell/SFTP/sudo libre/duplicados/truncados.
  Actualizador asíncrono falla al consultar GitHub sin red, antes de efectos,
  conserva current/PIDs y repetir el ID sólo consulta. App/manifiesto sintéticos.
- **SQL47checks reales:** incluye45→48 Teacher con dist local explícito, sin
  recompilar/seed. Se observaron102tablas públicas y68entidades ORM; son conteos
  distintos. Conserva TLS verify-full, gates/ACK, prefijo histórico, locks y
  rollback de migración fallida. No acredita procedencia Git del paquete final.
- **Unitarios Python34:**17del updater y17del receiver pasados en Linux aislado.
  Las comprobaciones de módulos de CI/CD se registran por separado al completar
  la integración; no se presenta una suma de tests como aceptación integral.

No se tocó la VM de development. Los contenedores propios terminaron eliminados;
sin secretos productivos ni puertos publicados. El fixture de systemd usa
privileged/cgroupnamespace privado, sin bind de cgroups del host. Se corrigió en
el harness la carrera del servidor temporal initdb esperando TCP, y una
expectativa incorrecta de conteo ORM; no se alteró producto para pasar pruebas.

### 15.2. Instalación y conexión productiva real sin entrega de otra app

El usuario autenticó sudo una vez en Warp mediante tmux. Se instaló el bundle
de19archivos copiado/verificado por hash, manifiesto
`e9690a51721272516741d49f5882275446dc442ae193efbe12c2c805ad88cf16`.
Instala assets root-owned, settings privados y hook Nginx revisados. Concede
solamente el comando fijo del receiver, sin argumentos libres en sudoers:

```text
nodia-deploy ALL=(root) NOPASSWD: /usr/bin/python3 -I /usr/local/lib/nodia/deploy-backend-receiver.py
```

El receiver vuelve a validar JSON acotado y permite status/upload/deploy tipados;
no ejecuta el paquete como root ni habilita shell/SFTP. Upload usa inbox root
en `/var/lib/nodia-updates/incoming`; reemplaza la ruta administrativa de §14.
Tiene límites768MiB/archivo,2GiB y10archivos, deadlines y hash/EOF. Parciales y
estados inciertos se conservan; retención automática de esos paquetes no está
implementada, una cuota alcanzada requiere mantenimiento explícito.

Deploy registra intención antes de request/systemd-run y usa unidad asíncrona
independiente de SSH. Repetir ID idéntico consulta sin volver a iniciar; cambiar
su contenido falla. Las operaciones inconclusas bloquean nuevas actualizaciones.
No hay retries, rollback o restore automáticos de efectos inciertos.

Después de instalar, una conexión nueva con la clave dedicada y known_hosts
verificó deployment_ready/blocked=false, f01 y API/worker activos. Siete assets
instalados coincidieron por hash; pedir sudo -n true por SSH fue rechazado por
el gateway antes de ejecutarlo. HTTPS200 y current=f01 comprobados. No se pidió
apply ni se reiniciaron API/worker por el instalador. Se invalidó sudo y se cerró
tmux. [Recibo vivo](../evidence/production-cd-transport-live-20261112-r01.json).

### 15.3. Integración del pipeline y cierre real pendiente

El remoto público se consultó por el conector GitHub: default_branch=development.
workflow_run usa el ref predeterminado; hacer checkout master no cambia ese ref
para las reglas de environment. Se conserva production sólo master: un
dispatcher sin secretos productivos verificará CI push/master completed/success
y solicitará workflow_dispatch explícito en master. Sólo ese dispatcher necesita
actions:write; el CD revalidará CI/run/intento/currentmaster con lectura.

CI master consultará por pasos separados las versiones reales Pages/VPS y
ampliará la selección por su diff con HEAD, sin reducir lo seleccionado por el
evento. Así un deploy fallido no se pierde ante el siguiente commit. El Client
también debe reconstruirse si cambia su configuración VITE pública. Build/TS
siguen una vez por componente; CD consume el ZIP oficial verificado sin rebuild.

La orquestación prepara artefactos y plan antes de efectos; backend precede a
Pages cuando ambos requieren entrega. Configuración/código estático se vinculan
por hash y se comprueban versiones efectivas, sin afirmar atomicidad entre ambos
destinos. Python/native conservan pruebas pero no son targets automatizados:
cambios efectivos de sus runtimes requieren rollout coordinado y bloquean CD,
sin confundirlos con flags amplios por cambios del propio pipeline.

Checklist para poder llamar cerrado al CI/CD:

- [x] Probar systemd real y transporte SSH/sudo limitado en laboratorio.
- [x] Probar45→48 Teacher y conservar el prefijo de45 migraciones.
- [x] Instalar transporte/updater y comprobar SSH nuevo/versión vigente.
- [x] Finalizar y validar workflow/CD helpers en development; recibo de preparación R01.
- [ ] Usuario termina WIP, versiona/sube development y reconcilia los commits operativos ya integrados en master remoto; verificar CI del SHA final.
- [ ] Promover a master cuando corresponda y comprobar CI del SHA integrado,
  dispatcher/CD y artefactos reales del intento exacto.
- [ ] Comprobar backend/Pages realmente publicados, HTTPS y login/smoke del corte;
  una entrega parcial o un POST incierto requiere reconciliación, no otro envío
  automático. No marcar éxito por las pruebas offline o por instalar el receiver.

Paso a paso Obsidian: utils/VPS/DEPLOY VPS.md§25.16 y continuidad posterior.
ADR097 sigue propuesto; no hay cambios de capacidades o fichas de producto IA.

### 15.4. Preparación del circuito cerrada; aceptación real pendiente

CI, cd-dispatch.yml y cd.yml implementados con los helpers de selección,
GitHub/ZIP, SSH, Pages y orquestación. **74/74tests Node Linux**, sin skips,
y **actionlint1.7.12 en cinco workflows** pasados. Los17tests del receiver
completos se comprobaron en Linux/root aislado; CI hospedado no-root omite
explícitamente sus casos de metadatos root y conserva parser/pipes. Las34
pruebas Python completas corresponden al laboratorio, no a un run GitHub.

El helper readBackend exacto también pasó desde el PC contra el VPS instalado,
con clave/known_hosts sólo en memoria/temporales privados y salida metadata:
baseline_verified f01, deployment_requested=false. API y frontend respondieron
200 desde el PC con validación TLS estándar. No se publicaron assets ni se
probó aquí el token de Pages guardado en GitHub.

Pages usa API de assets estáticos con hash/MIME fijados; protocolo contrastado
con fuente publicada de Wrangler4.161.0. No Functions/Workers ni scripts del
artefacto. Antes de crear consulta marker/config y confirma resultado por API.
CD no permite rerun de su intento, y usa historial de entregas del mismo CI para
evitar reenviar una operación incierta. Esto depende del historial conservado y
no garantiza exclusión ante borrado de historial/publicaciones externas; un
unknown requiere revisión explícita. No se añade un ledger de Pages al VPS.

**Lo que falta para dar CI/CD por operativo:** terminar y versionar el WIP,
reconciliar development con la preparación operativa de master remoto f01,
subir/verificar CI del SHA exacto y promover cuando el usuario lo decida. Después
acreditar CI del merge, dispatcher, CD, versiones efectivas/smoke y posibles
entregas parciales. El master local/main apuntan todavía a ba8 mientras el remoto
master apunta a f01; se observó esa diferencia sin reset ni cambios de refs.
El merge debe preservar los commits operativos y el WIP, resolviendo conflictos
reales, sin sobreescribirlos por copiar árboles.

[Recibo de preparación](../evidence/production-cd-preparation-20261112-r01.json),
[workflows/guía](../../ops/ci/README.md) y Obsidian§25.16–25.17 contienen el
recorrido. No se movió ningún branch, creó commit/push ni ejecutó un apply de
otra aplicación. Producción conserva f01; la instalación del transporte sí quedó
aplicada y verificada en15.2. ADR097 sigue propuesto.

## 16. PR completo hacia development y primera ejecución GitHub — 2026-11-12

El usuario autoriza publicar todos los cambios actuales para observar CI antes
de integrar en development. Se preparó una copia aislada en la rama
codex/development-ci-validation, dejando el checkout development y su WIP
intactos. Snapshot inicial:308archivos, commit6b6448b132ec7e1a14caa38f2dce4f87b3e291c2.
Se revisaron patrones de secretos y los cuatro ZIP históricos: sólo contienen
helpers/units/templates con sus manifiestos. Se corrigieron únicamente saltos
de línea finales antes de publicar.

[PR3](https://github.com/oscarvalenzuela25/Nodia/pull/3) apunta a development;
sin merge automático, cambio del remoto development/master ni entrega productiva.
El primer run43316161643 pasó Changes/pipeline y seleccionó todos los componentes,
pero GitHub omitió Server/Python/native por el skip transitivo del baseline
productivo. El agregador CI no los acepta como aprobados. La corrección explícita
del estado de los jobs evita el success() implícito; se conserva el requisito
needs.changes.result=success y se usa !cancelled() para permitir cancelar builds
obsoletos. always() permanece sólo en el agregador final del CI.

Los intentos anteriores se conservan como evidencia, no como verde integral.
La nueva ejecución se consulta en Checks del PR. Se mantiene TypeScript una vez
por build, sin introducir typecheck adicional ni desplegar a producción desde
esta PR. El siguiente gate es verificar las lanes reales y corregir fallos
observados antes de considerar listo el merge a development.

## 17. Login de Codex y Antigravity: infraestructura preparada — 2026-11-12

**Estado vigente:** infraestructura instalada y activa; API/worker reiniciados
con el mismo f01, keyring persistente/handshake nativo/HTTP comprobados. Codex y Antigravity conectan correctamente según pruebas humanas del usuario. Registro estricto de drop-ins y updater compatible
instalados sin otro reinicio ni despliegue. [Recibo vivo](../evidence/production-ai-login-live-20261112-r01.json).
Las notas iniciales siguientes conservan el contexto de preparación.

Rama `codex/enable-ai-provider-login` desde origin/development9495751a, en un
worktree independiente. Los contratos de login ya existen; no se promueve el
backend de development ni se habilita un proveedor/modelo por un flag.

Inspección inicial SSH de sólo lectura: API/worker activos en f01, sin drop-ins; Codex
no está habilitado por el bootstrap vigente, el binario nativo sí forma parte
del paquete; D-Bus instalado, gnome-keyring ausente y sin sudo administrativo
vigente. No se leyeron secretos ni se usaron credenciales de proveedores.

[Operador versionado](../../ops/production/ai-runtime/README.md): preparación
sin activar, D-Bus/Secret Service privado persistente, contenedor Antigravity
sólo loopback con token propio y volúmenes privados. La activación obtiene el
lock de CD, exige quiescencia SQL READ ONLY, valida infraestructura y coordina
el reinicio de API/worker sin cambiar current. Cada generación Docker debe
recibir y verificar su contención cgroup; no se monta Docker/cgroup global en
el adaptador. Wants/After conserva disponibilidad del resto de la aplicación
ante caída de un runtime IA.

Validación local: imagen fijada construida,660 pruebas Python Linux sin red ni
cuentas; keyring probado con systemd PID1 real/LoadCredential y secreto propio
persistente entre reinicios;14 regresiones del operador. Revisión corrigió
la carrera entre docker start y attachment, el campo has_active_session y la
serialización con CD. Paquete R02 de15 archivos transferido con hashes iguales,
manifiesto c6c3950e096174bad7bd5c700dc5690ce88bde762caa92c49a7c3ab440104032.

**Cierre operativo:** el operador autenticó sudo y se completó preparación,
12 controles de kernel y dos recorridos durables sintéticos sin red/cuentas,
persistencia de keyring, handshake nativo y quiescencia SQL con9 contadores en
cero. API200/auth401 con TLS externo Schannel y OpenSSL; puertos3000/6379/8000
no accesibles desde PC. Instancia/release y contratos conservados.

Se corrigieron el primer lock ausente, el modo del directorio público de código
bajo umask0077 y el gate que exigía sesión remota antes del login. APT suspendido
fue continuado por PID exacto; no se establece la causa. La reserva fallida no se
borró: continuación explícita sólo con consumidores intactos y nueva revisión
READ ONLY. Los originales/hashes están archivados en ops/maintenance.

El updater ahora acepta únicamente los dos drop-ins revisados en ambas unidades,
con registro root0600, rutas/inventario/bytes/SHA exactos y estabilidad entre
observaciones. Backups/timers no ganan esa excepción. Pasaron10 regresiones
nuevas,10 existentes de host,7 de política y20 comprobaciones systemd reales;
la instalación viva conserva los demás campos de settings, hashes base y proxy.

**Pendiente:** inferencias por selección/
modalidad de plan91, renovación/revocación prolongada y recuperación cifrada de
keyring/perfiles. Los backups DB/config anteriores no acreditan esa cobertura.
No se inició login desde el operador, copió sesión del PC, ejecutó inferencia o
migró datos. Ficha candidata sin aprobación, registro o publicación.

[recibo operativo final](../evidence/production-ai-login-live-20261112-r01.json)
y [ficha candidata](../nodia-ai/knowledge/general-settings/features/ai-login-host-setup.md).

## 18. Promoción a master y baseline detenido — 2026-11-13

PR5 quedó integrado en development `80666e6a` y PR6 promovió ese contenido a
master `7aa1da88`. El [CI43362648327](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43362648327)
se detuvo en el baseline VPS, antes de build o despliegue. El cliente informó
`backend_status_failed`; SSH restringido reprodujo `writer_process_not_verified`.
API y worker continuaban activos en f01. El receptor de transporte conservaba
la condición antigua de cero drop-ins, incompatible con las cuatro extensiones
revisadas instaladas en §17; el updater ya aceptaba su registro estricto.

Arreglo preparado en `codex/fix-vps-baseline-status`, desde development. El status
comparte la política del updater instalado fijado por SHA: exige hashes base,
registro privado, rutas/inventario/bytes exactos y conserva la identidad completa
de los procesos. El refresco administrativo reemplaza sólo receptor y su hash,
con locks, preflight de lectura y originales protegidos; no reinicia aplicaciones
ni migra. [Procedimiento mantenido](../../ops/production/README.md#baseline-de-cd-y-configuraciones-registradas-de-ia--2026-11-13).

El operador instaló el receptor corregido `25d32d5a…` con sudo privado, sin cambiar
f01 ni PID de API/worker. SSH restringido nuevo, con clave y host pin productivos,
confirmó deployment_ready, blocked=false y ambos servicios activos. Se repitieron
sólo jobs fallidos: el intento2 pasó el baseline completo (job131684277110,
incluido SSH backend) y continuó Changes/pipeline. Builds y apply conservan sus
resultados propios; el verde de este gate no los acredita.

Validación local:21 pruebas de receptor,10 del instalador y29 comprobaciones
SSH/sudo/systemd/Nginx reales aisladas, sin red externa, PostgreSQL/R2/IA.
La identidad POSIX se verificó como root en contenedor; el runner CI normal sin
root no demuestra esa parte. [PR7 hacia development](https://github.com/oscarvalenzuela25/Nodia/pull/7)
versiona el arreglo y el procedimiento, sin merge automático ni nueva evidencia
JSON versionada. Obsidian26.14 contiene comandos, explicación y contraste EC2.

## 19. Prueba de rechazo de acceso histórico y siguiente promoción — 2026-11-13

El intento2 de master superó el baseline, pero Client falló en
`useObservation.test.tsx`: después de un error transitorio y un refetch403,
la prueba esperaba accessRejected antes de que React confirmara el nuevo render.
El fallo se reprodujo localmente sin modificar el hook. TanStack Query notifica
la suscripción React por lotes; completar refetch no garantiza que result.current
ya refleje esa notificación. El queryFn sí limpia la entrada del caché al recibir
el rechazo y vuelve a lanzar el error.

La rama `codex/fix-observation-access-rejection`, desde development `a3d5bf38`,
ajusta sólo la sincronización de esa prueba: espera la observación del error
transitorio y después el rechazo asentado, con error exacto, isError y fetch
terminado. Conserva la comprobación inmediata de caché null y datos ocultos;
extiende el mismo recorrido a401/403/404/410. No añade sleeps, cambia el scheduler,
omite assertions ni modifica la autorización o el comportamiento de producción.

Impacto en fichas NodiaAI: sólo test; contratos, capacidades, permisos, fuentes
aprobadas y publicación permanecen iguales. No requiere registrar/publicar una
ficha nueva. Validación y PR de promoción se completan con resultados efectivos
antes de entregar; master no se fusiona automáticamente.

Al preparar el commit:13/13 casos de observación, lint Client y build completos
correctos; TypeScript sólo en el build. Suite global con maxWorkers2 en curso.
El PR de promoción y Obsidian26.15 registran su resultado final por separado;
preparar esta corrección no acredita por sí solo un nuevo despliegue.

## 20. Importación CSV: esperar el resultado del lector — 2026-11-13

Tras integrar PR8, el [run43369345499 de master](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43369345499)
pasó baseline/pipeline, Server/worker, Python y host nativo. Client pasó lint/build
y2890pruebas, pero falló un caso de ProductBulkImport: reintento tras rechazo400
de un producto sin código. El log muestra `submit-bulk-products` ausente después
de user.upload, antes del waitFor que comprueba si el botón está habilitado.

La lectura real usa FileReader.onload para establecer filas y renderizar ese
botón. La promesa de user.upload confirma selección/change, no la finalización
del lector. En una ejecución local aislada los21casos originales pasaron; ese
resultado no descarta la carrera observada en GitHub. Se localizaron tres
consultas con el mismo patrón y se cambian a findByTestId, conservando enabled,
recibos, payloads, reintento400 y prohibición de repetir creaciones inciertas.

Una regresión adicional controla sólo la frontera FileReader.readAsText: mantiene
la lectura pendiente, verifica ausencia de botón/fila y cero mutaciones, emite
load explícitamente y comprueba que sólo un clic posterior crea una vez. No usa
sleeps, modifica el componente/importador ni relaja la idempotencia. El spy se
restaura al terminar, sin dejar una promesa de búsqueda huérfana si falla el lector.
Validación final enfocada:57pruebas en3archivos (22del importador y35de helpers/
precios), lint completo y build Client correctos; TypeScript sólo en build. La
suite global del commit nuevo se verifica en GitHub; el resultado se registra en
el PR de promoción y Obsidian26.17, sin extrapolar el pase enfocado a toda la suite.

Rama codex/fix-product-import-test-readiness desde development6c1e5b84, en un
worktree independiente. El plan PWA pendiente del checkout principal queda
intacto y fuera de esta corrección. Impacto de conocimiento: sólo tests, sin
cambios funcionales, contratos, fichas aprobadas o capacidades publicadas.
No se reintenta el run antiguo como sustituto del arreglo versionado.

## 21. Primer CD: preparación fallida y diagnóstico protegido — 2026-11-13

El [CI43373323321 de master60494715](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43373323321)
pasó completo tras PR9. El [CD43374689583](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43374689583)
verificó sus baselines y solicitó backend; se detuvo con
`backend_operation_requires_reconciliation`. Pages no quedó confirmado por ese CD.

Consulta SSH restringida del ID37364cfb1765d6c2a24162d842066691: fase failed,
effects_started=false, migration_requested=false y error
host_command_failed_inspect_private_diagnostics. La consulta general devuelve
deployment_ready, blocked=false, f01 y API/worker activos. Esto sitúa el fallo
antes de pausar timers, mantenimiento, backup, migraciones y cambio de current;
prepare sí puede haber extraído archivos y ejecutado comprobaciones temporales.
No se deduce la causa ni ausencia de staging a partir de ese booleano.

Se prepara diagnóstico raíz acotado y de sólo lectura mediante
inspect-backend-operation.py: códigos de estado/recibos, sin logs libres o secretos.
Seis regresiones Linux correctas y copia verificada por SHA al VPS. La siguiente
acción necesita autenticación privada sudo del operador. Hasta leer los recibos
no se atribuye el fallo a PostgreSQL, red, runtime o proxy.

Se preserva el intento; no se relanza, elimina ni cambia su fase. El flujo no
ofrece un reset implícito: un dispatch nuevo del mismo CI conserva su operación
fallida. Corrección, conciliación por lecturas e intención nueva revisada deben
mantener las barreras existentes. [Procedimiento de diagnóstico](../../ops/production/README.md#diagnóstico-de-una-operación-cd-fallida-sin-replay).
Código y documentación se trabajan en codex/fix-cd-backend-preflight, separado
del plan PWA sin commit. Los párrafos anteriores registran la inspección inicial.

**Causa y corrección confirmadas:** el inspect SQL del candidato pasó READ ONLY
y TLS; el probe falló en configuración. El mismo validador en el sandbox node_job
identificó WRITABLE_STATE: ProtectSystem=strict impedía W_OK en home/codex. Con
sólo ReadWritePaths para esos dos directorios, el validador pasó. No se relaja la
validación ni el resto del aislamiento.17regresiones de updater y25checks
systemd reales reprodujeron EROFS anterior y aislamiento posterior; cierre
conjunto70pruebas Python root sin red, incluidos receptor/política/refresh/diagnóstico.

Refresco revisado instalado: updater703791f5… y su pin, preservando los demás
assets/settings y la operación. Helper requiere origen/destino por hash, locks,
fallo previo sin efectos y originales privados sincronizados; seis pruebas de
refresco incluyen lectura acotada/FIFO y fallo parcial sin replay. Tras instalar,
el Host real verificó inventarios y preflight del candidato60494715: configuración,
PostgreSQL TLS, Redis y R2 correctos; SQL45→48 con3pendientes, sin ejecutar ninguna.
current sigue f01 y el intento original conserva su estado/hash. No se inició la
aplicación candidata ni solicitó inferencia. [Procedimiento mantenido](../../ops/production/README.md#preflight-writable_state-corrección-verificada--2026-11-13).

El arreglo se versiona para una nueva revisión/CI confiable; master queda sujeto
al PR y sus checks. No se reintenta o limpia el ID anterior. Un preflight positivo
no acredita backup, migración, cambio de aplicación o publicación Pages: quedan
en el flujo de CD de la nueva intención. Obsidian26.18 conserva pasos/resultados.
Sudo fue invalidado y la sesión tmux temporal cerrada al terminar la intervención;
API/worker conservaron PID476489/476487, sin unidades temporales activas.

## 22. Parada limpia por SIGTERM, recuperación de disponibilidad y conciliación — 2026-11-13

El [CI43471624414](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43471624414)
de master2cfce73d pasó. El dispatcher inició correctamente el
[CD43473542741](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43473542741),
que falló en `stopping_writers` del intento f452dfa82420d710757945a652f0b172.
`effects_started=true`, `migration_requested=false`, `writer_shutdown_not_clean`.
Ambas unidades estaban inactivas, sin PID/cgroups vivos, con Result=success y
ExecMainCode2/ExecMainStatus15. Se rechazó un SIGTERM satisfactorio; no se detectó
un fallo real de origen CORS. Nginx devolvía mantenimiento503 sin cabeceras CORS.

La recuperación autenticada, revisada independientemente, tomó los locks de
receptor e instalación y fijó hashes de updater, estado y BLOCKED. Verificó el
inventario de f01, unidades/drop-ins, configuración de backups y el journal de
migraciones SQL mediante el action instalado en READ ONLY/TLS, con origen y
destino ambos f01:45aplicadas,45objetivo,0pendientes y9contadores de trabajo en0.
Registró intención durable antes de iniciar sólo API/worker del current original.
Comprobó UID, ejecutable, cwd, cgroup, readiness, CORS y nuevamente SQL; retiró
únicamente su mantenimiento tras las comprobaciones locales, verificó HTTPS
público y restauró el estado previo de los timers. Ante fallo habría restablecido
el mantenimiento, conservando los diagnósticos para inspección.

Resultado confirmado17:50:53UTC: mismo backend-f01b49333688-ff33b6fdbbbc y esquema45;
API/worker y ambos timers activos. OPTIONS de auth/refresh204 con origen exacto
`https://nodia-1ge.pages.dev` y credenciales permitidas; GET auth/me anónimo401
con las mismas cabeceras, desde VPS y PC. No hubo POST de login, inferencia,
migración, restauración SQL, cambio de current o publicación Pages.
Estado/BLOCKED originales byte a byte intactos. Recibo privado separado:
`/var/lib/nodia-updates/same-release-recovery-f452dfa82420d710757945a652f0b172.json`.
En ese punto la recuperación aún conservaba el bloqueo del CD; el cierre posterior
se registra al final de este apartado.

La corrección acepta exclusivamente las parejas de salida(0,0)/(1,0)/(2,15)
junto a inactive/success/PID0 y la comprobación independiente de cgroup vacío.
Se conservan rechazos de SIGKILL, aborto/core, salida no cero, timeout, PID o
cgroup vivo.20pruebas de Host y28checks con systemd259/Node24 reales aislados:
se observó API success/2/15 tras cleanup y worker success/1/0. El fixture conserva
sus límites sintéticos de aplicación/SQL/GitHub/proxy y no acredita Nginx/TLS.
La comprobación productiva de CORS/TLS se realizó separadamente como se indica.

La conciliación comparte contrato entre receptor y Host, según
[ADR099 propuesto](../architecture/decisions/ADR-099-pre-migration-deployment-reconciliation.md).
No cambia una operación fallida a success ni permite repetirla.
Impacto en fichas NodiaAI: ninguno; es una reparación operativa sin nuevas
capacidades, permisos o afirmaciones de disponibilidad de modelos.

**Cierre realizado:** se instalaron por hash exclusivamente updater3fb13508…,
política15697a43… y receptorb2880ea7…, con originales privados sincronizados
antes de escribir. No se reinició la aplicación durante ese refresco. El helper
`reconcile-pre-migration-update.py`0c55f102… verificó de nuevo SQL READ ONLY45/45,
TLS, quiescencia, procesos, CORS local/público y timers; guardó copia privada del
manifiesto y ACK exclusivo en el intento. Así no depende de conservar todo f01
cuando se limpien releases futuros. Ambos gates validan exactamente el mismo
contrato. Un ACK inválido, modificado o con archivos originales distintos sigue
bloqueando; un submission pendiente u otro fallo no queda resuelto por este ACK.

SSH restringido confirmó `deployment_ready`, `blocked=false` y ambos servicios
activos. La consulta específica del ID conserva failed/effects_started=true/
migration_requested=false y automatic_retry_allowed=false. No se cambia master,
no se despliega el candidato y no se repite la operación fallida. La siguiente
promoción exige la rama/PR development→master y un CI/CD nuevo.

Validación final:60pruebas Python Linux root sin skips (incluidas11del helper,
contrato puro y ficheros reales de los gates),4pruebas SQL/Node y los28checks
systemd del shutdown descritos arriba. El job CI ejecuta ahora Python en un
contenedor slim fijado por digest, sin red, privilegios extendidos, secretos o
montajes adicionales al código de operaciones read-only. El runner falla si
alguna regresión se omite. El fixture de identidad usa su propio archivo canónico
y compara inodos reales; no necesita instalar Node para comprobar metadatos.
No se añade otro TypeScript check ni se compila dos veces la aplicación.

Se confirmó ausencia de acciones temporales activas, se invalidó sudo en la PTY
y se cerró tmux. Obsidian26.20 explica causa, comandos de lectura, recuperación,
conciliación y equivalencia con EC2/ECS/ALB. El arreglo se versiona en la rama
codex/fix-backend-shutdown-recovery desde development, con PR de revisión.

## 23. Prueba de propuestas: esperar el rechazo observado — 2026-11-13

El [CI43520305205 del PR13](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43520305205)
pasó pipeline, Server/worker, Python y host nativo. Client pasó lint y build y
falló en useProposal.test.tsx: después de refetch403 la aserción esperaba null,
pero result.current.review.data aún conservaba el objeto revisado anterior.
El PR sigue siendo development→master; un fallo de este CI no inicia CD.

El caso original pasa aislado localmente: no se afirma haber reproducido ahí
la intermitencia de GitHub. La inspección del hook confirma que el catch borra
sincrónicamente ambas claves de caché antes de relanzar el rechazo. El cliente
TanStack instalado suscribe React mediante notifyManager.batchCalls, con
notificación programada; completar refetch no garantiza observar ya el render
de ese resultado. El test comprobaba datos sin esperar el error concreto.

Se mantiene la unidad real y sus fronteras sintéticas. El test ahora representa
HTTP500 explícitamente, espera su error/isError/fetch terminado y verifica que
review/propuesta siguen disponibles. Después hace lo mismo con el rechazo y
comprueba review null/propuesta undefined. Se conservan además comprobaciones
inmediatas de que las dos entradas de caché quedaron null. Se cubren los cuatro
rechazos401/403/404/410 que ya maneja el hook. No se añaden sleeps, retries,
cambios de scheduler, configuración de Vitest o alteraciones de autorización.

Una revisión independiente encontró el mismo falso positivo potencial en el
test de detalle después de503: sus valores de retención podían coincidir con
el render exitoso previo. Se espera también allí el error503 exacto, isError
y fetch terminado antes de verificar retención y autorización. Los demás
rechazos cercanos revisados ya esperan sus indicadores; no se amplía el cambio.

Validación enfocada:62pruebas en3archivos, lint y build Client correctos;
TypeScript sólo dentro del build. Como control de valor se omitieron las dos
limpiezas del hook temporalmente en la copia local: los4rechazos fallaron en
la comprobación de caché. Los bytes originales del hook se restauraron y se
comprobó ausencia de diff productivo. Experimento/logs en output ignorado,
sin servicios externos, inferencias o datos reales.

Suite global final:2895tests en353archivos, todos correctos y0pendientes, con
maxWorkers2 (762,6s en Windows). Las comprobaciones locales no acreditan el CI
remoto del commit nuevo. Rama codex/fix-proposal-readiness desde developmente39cfc65; primero PR
hacia development y luego actualización automática del PR13 al incorporar el fix.
Impacto en conocimiento NodiaAI: sólo pruebas, sin cambios de funcionalidad,
contratos, capacidades, fichas aprobadas o publicación. No se modifica el VPS,
Pages, las migraciones, secretos o políticas de recuperación del despliegue.

## 24. Pages: paginación rechazada antes de publicar — 2026-11-13

PR14 se integró en development23982da9 y PR13 en master174c2ca5. El CI
[43535099739](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43535099739)
terminó correctamente y el dispatcher inició el
[CD43536680525](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43536680525).
Su job132267336447 completó backend y falló en Client con pages_read_failed.
No fue otro fallo del updater: el SSH restringido confirmó backend174c2ca5,
release backend-174c2ca5a1e7-ff076a0afc23, API/worker activos y blocked=false.
La operación cf77431152a9416d2b27b55f17f598c4 está complete. Pages conserva
su despliegue canónico214e120b-b6e5-400f-a70a-5cb77aa4d3d7, fuente f01b4933.

**Causa reproducida:** GET deployments con env=production/per_page=100/page=1
respondió HTTP400, error numérico8000024. La misma consulta con per_page=25
respondió HTTP200 y nueve filas, result_info total_count9/total_pages1. Se
consultó mediante la sesión OAuth renovada de Wrangler; no se imprimió el token
ni se extrajeron los secretos del environment GitHub. Esto prueba el parámetro
rechazado, no los permisos de escritura del token privado de Actions.

El listado se ejecuta antes de solicitar upload-token y antes de subir assets
o crear un deployment. El log no registró pages-state y el listado productivo
completo no contiene el marcador nodia-ci de esta entrega: no se solicitó una
publicación de Client en este intento. Las filas Git omitidas no acreditan un
deployment publicado. El backend actualizado se conserva; no se restaura ni
se vuelve a aplicar por el fallo posterior de Client.

Se corrige cd-pages.mjs en codex/fix-pages-delivery, desde origin/development:

- Páginas de25 y hasta80consultas conservan el límite previo de2000registros.
  Una página llena exige consultar la siguiente; el límite sin página terminal,
  una respuesta sobredimensionada o marcadores duplicados impiden escribir.
- Un marcador previo correcto sólo se verifica; pending/unknown exige
  conciliación. El POST de creación sigue siendo único y registrado antes
  del envío, sin reintentos automáticos de escrituras inciertas.
- Los errores HTTP identifican operación fija y estado: por ejemplo,
  pages_read_failed_deployment_history_http_400. Los errores de transporte
  usan el sufijo transport. No se imprimen URLs, cabeceras, cuerpos remotos,
  JWT ni claves; las escrituras conservan su clasificación de resultado incierto.
- Las regresiones reproducen el rechazo de tamaños mayores de25 y comprueban
  frontera de paginado, adopción de marcador, duplicados, historial incompleto
  y errores HTTP/transporte sin reenvío ni exposición de secretos.

La comprobación local node --test ops/ci/*.test.mjs pasó69casos, con9omisiones
de pruebas que requieren Linux (sin cambios en esas unidades). Pages pasó9/9
sin omisiones. Control de regresión: restaurar temporalmente el tamaño100 hizo
fallar el caso de publicación con HTTP400 antes del envío; se restituyeron los
bytes del fix y volvió a pasar. Las dependencias de hashing se instalaron
fijadas y sin scripts; git diff --check correcto. El CI remoto conserva su
resultado propio, incluidas las9pruebas Linux. No se añade otro chequeo TypeScript ni se recompila la
aplicación: el cambio afecta al transporte de CD, no al código de Client/Server.
Impacto en fichas NodiaAI: ninguno, sin capacidades o contratos de producto nuevos.

La promoción mantiene PR hacia development y después development→master, con
CI/CD nuevos. No pulsar rerun del CD anterior ni repetir el apply de backend.
La corrección local y la autenticación OAuth no acreditan todavía una entrega
Client exitosa con el token de GitHub; ese cierre requiere publicación y
verificación del deployment canónico en el nuevo CD.

## 25. Pages: respuesta válida rechazada y preflight antes del backend — 2026-11-14

El [CI43546497935](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43546497935)
de master0f69d505 terminó correctamente. El
[CD43547384570, número4](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43547384570)
completó backend y falló en Pages con pages_response_unsuccessful, estado
asset_check_requested. Se confirmó por SSH API/worker activos, blocked=false y
operación64c9a2f383709ee93ca5e584a9bc5b52 complete; migration_requested=true y
automatic_retry_allowed=false. Esa operación no se vuelve a aplicar.

**Causa reproducida:** check-missing devuelve HTTP200, success:true y result
válido, sin campo errors. El validador propio exigía errors:[]; los fixtures
siempre lo añadían. Es distinto del HTTP400 de paginación de§24. Se contrastó
el protocolo completo con Wrangler4.161.0, incluido hash, JWT, payloads y ACK.
El canónico Pages conserva f01 y no existe marcador nodia-ci del intento;
una fila Git0f69d505 queued/idle no acredita una publicación del CD.

Corrección en `codex/fix-pages-protocol-contract`, desde developmentaee16272:

- Envelopes success/result sin errors válidos; errores presentes deben estar
  vacíos. ACK204/205 sólo para upload/upsert, sin relajar consultas o identidad
  del deployment. Respuestas acotadas durante lectura y errores con operación,
  HTTP/códigos numéricos saneados, nunca mensajes o tokens remotos.
- Preflight Client **antes de efectos backend**: artefacto original verificado,
  extracción única, inventario/hash/MIME y consulta de proyecto/historial/JWT/
  check-missing sin upload o publicación. Un comprobante exacto y los hashes del
  dist bloquean backend/client si faltan, cambian o pertenecen a otro artefacto.
  Publicar vuelve a validar CI/baseline y obtiene su propio JWT.
- Recibo durable de allowlist adjunto siempre al CD con identidades, estados
  parciales y flags. Los JSON privados completos, ZIPs y credenciales no se
  adjuntan. Conservación según retención del repositorio, sin autorización de
  reintento derivada del recibo. No cambia run_attempt1, prior-CD o no-replay.

Se probó el preflight corregido contra Cloudflare usando **el ZIP original del
CI43546497935**, digest oficial comprobado y211archivos validados, sin rebuild.
Las cuatro consultas devolvieron200;210assets únicos y80faltantes en esa
instantánea. Se prohibieron en el diagnóstico los endpoints de upload/upsert/
submit. No se accedió al backend durante esa prueba ni se publicó el frontend.
La sesión OAuth local no acredita los permisos de escritura del token de Actions.

Validación local:13pruebas directas y91Node correctas en Windows; comprobación
final con Node24.22.2 Linux x64 en filesystem nativo WSL:101correctas, sin fallos
u omisiones, incluido empaquetado real. Actionlint y diffcheck correctos.
Restaurar temporalmente el validador defectuoso
hizo fallar las regresiones en asset_check_http_200; se restituyeron bytes exactos
y volvieron a pasar. [Evidencia consolidada](../evidence/pages-protocol-contract-20261114.md)
incluye fuentes primarias, identidades y límites.

Impacto NodiaAI: ninguno en capacidades/herramientas/modelos/fichas aprobadas.
La solución está implementada y su preflight real comprobado; **publicación
productiva todavía pendiente** de PR/CI/promoción y un CD nuevo. No reejecutar
CD43547384570 ni usar el diagnóstico como permiso de replay. La aceptación final
exige el canónico correcto y los recursos HTTPS del mismo artefacto; instalar
PWA, auth standalone y dispositivos conservan sus gates propios.

## 26. Logs y monitoreo: elección Grafana Cloud Free — 2026-11-14

El usuario selecciona Grafana Cloud Free y solicita documentar/entender el
funcionamiento antes de implementar. [Plan104](104-logs-and-monitoring-grafana-cloud.md)
es la fuente del inventario, comparación, cuotas oficiales, diagrama, casos de
uso y etapas. [ADR101](../architecture/decisions/ADR-101-grafana-cloud-observability.md)
permanece propuesto; la elección del proveedor no aprueba el diseño completo.

Se propone Alloy como servicio del VPS con fuentes explícitas y saneadas,
métricas del host/unidades y envío TLS saliente. Logs/métricas/paneles/alertas
permanecen en Cloud; comprobaciones externas observan inaccesibilidad sin
depender del agente del host. El fallo Pages de§25 puede dejar web/API200:
necesita un evento del recibo saneado de CD en una fase separada; recoger journal
del VPS no captura automáticamente Actions/Cloudflare.

Antes de exportar, completar cobertura/saneamiento del registro HTTP general y
revisar claves Redis y logs de proxy. /api/v1 es liveness básico y /tls-check
sólo Nginx/TLS; ninguno acredita readiness de DB/Redis/worker o inferencia.
Esta entrega sólo cambia documentación, sin instalación, nuevas credenciales,
ingesta, alertas, publicación o modificación de los gates/no-replay de CI/CD.
El siguiente paso es revisar la explicación y completar G1 de104; logs y
monitoreo productivos conservan pendientes de implementación/medición reales.

## 27. Pages publicado: verificación pública durante la transición — 2026-11-14

PR21/PR22 integrados; development59118f99 y masterbb83fd26. El
[CI43620970891](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43620970891)
pasó y [CD43622185230](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43622185230)
completó backend y confirmó Pages, pero falló después en
`pwa_public_asset_digest_mismatch`. El recibo original conserva operación
`017edb5724bd1f86c6835130c7cc97cd` completa y deployment
`16468e24-1873-4728-8c4a-58a353fa0ae1` publicado, con verificación pública fallida.
No repetir apply, upload o POST por ese fallo posterior.

Se descargó el ZIP Client original14125035031, verificando su SHA256 oficial;
la lectura HTTPS posterior valida los diez recursos PWA del mismo artefacto,
incluido HTML3595bytes, sin rebuild o nueva publicación. El desacuerdo no
persiste. El verificador previo sólo hacía una lectura por archivo; confirmar
la identidad canónica por API no resuelve esa transición del alias público.
El log histórico no identifica el archivo exacto que falló.

`codex/fix-production-deploy`, desde development actualizado, añade polling
de snapshots completos:120segundos globales monotónicos, hasta25intentos y
pausas de hasta5segundos. GET de hasta20segundos, acotado por el presupuesto
restante. MIME/tamaño/SHA256 exactos conservados; un desacuerdo permanente
sigue fallando. Sólo lecturas anónimas al origen fijo, sin reenvío de efectos.
Estado/recibo añaden ruta pública permitida y contador, sin cuerpos ni secretos.

[Evidencia y validación](../evidence/pages-public-convergence-20261114.md)
separan incidente, diagnóstico, paquete original, pruebas y pendientes. El
arreglo no cambia la aplicación o contratos/fichas NodiaAI; PWA conserva sus
gates de instalación/auth/dispositivo. Promoción por PR y CI/CD nuevos, sin
alterar el resultado ni reejecutar CD43622185230.

## 28. Host específico Teacher GPT y guard CD — candidato local2026-11-14

La inspección de lectura del release backend-307ffbccc510-3b25a0834e0f encontró
API/worker activos y extensiones70Codex/71Gemini, sin host Teacher en las rutas
revisadas. El login Codex del chat no aprovisiona el host de texto de ADR093.
La respuesta anterior provider_unavailable no identifica la excepción de una
petición concreta; el candidato Server preserva motivos seguros y timestamp real.

La rama codex/nodia-ai-chat-space-gpt-selection prepara un operador separado
que exige artefacto release Linux y manifiesto exacto, fija binarioSHA512 y
archivo de entorno de dos variables y añade opcionalmente72Teacher a ambos
consumidores. El guard CD registra y comprueba ambos digests por operación;
conserva70/71, unidades base y rechazo de overrides en backups/timers. Activar
requiere drenaje/parada ya efectuados y SQL READ ONLY/TLS sin owners pendientes;
no inicia servicios automáticamente. El empaquetado incluye el operador; CI
incorpora sus regresiones y el roundtrip del paquete sin cuentas ni Docker para
esa prueba. [Runbook](../../ops/production/ai-runtime/README.md) y
[evidencia](../evidence/nodia-ai-chat-space-gpt-selection-20261114.md).

Sin instalación, reinicio, migración, inferencia o CD de esta entrega. El binario
release Linux todavía debe construirse, verificarse e instalarse por el flujo
operativo; no utilizar el dev histórico. Primero actualizar operadores revisados
con sus pins y después aprovisionar/verificar Teacher por selección exacta.
No se modifica ni se repite una operación productiva anterior.

## 29. Teacher sigue bloqueado tras el CD: aprovisionamiento separado — 2026-11-14

Master3beeedbc sí está desplegado, pero el host Teacher y su operador no existen
en las rutas accesibles y los operadores instalados carecen de soporte72.
La captura ahora muestra el motivo preciso host_unconfigured. El corte§28
preparó código y VM, no instaló esa dependencia en producción.
[Diagnóstico actual](../evidence/teacher-production-runtime-20261114.md).

El refresco root existente sólo acepta recuperación de un intento CD fallido
sin efectos; no se utilizará para una instalación sana fabricando un fallo.
Hace falta transición CAS específica de operadores/pins, antes de prepare y
activate del host release. Revisar también action/preflight instalados y su
quietud Teacher. Construcción/verificación y paquete revisable en curso,
sin instalación, parada de consumidores o inferencia productiva en este corte.

Continuación2026-11-15UTC: el usuario ejecutó desde su terminal privada el
refresco CAS revisado y prepare del host release79960da7. Recibos y hashes
confirman operadores actualizados y binario preparado; settings sólo cambia
su pin, consumers/current/PID/keyrings/timers intactos, todavía70/71 sin72.
Build optimizado y CLI exacta correctos, protocolo Cargo release en curso.
El ensayo de restore actual conserva f01 histórico y comprobó49 migraciones/
68 entidades/102 tablas con datos sintéticos y limpieza completa. Nuevos
operadores de captura y ventana pasan revisión independiente e integración
Linux root110casos, NodeCI14 y roundtrip del bundle. Captura/restore productivos,
activación y selección real todavía pendientes. No cambiar aprobación de ADR,
fichas o calificación por estos resultados. La evidencia enlazada conserva
digests, fases y límites de lectura reales.

Ventana productiva cerrada2026-11-15UTC: backup875a4409 restaurado con49
migraciones/68 entidades/102 tablas iguales; activación72 completada por el
usuario con plan867d4f36/ventana aed9a8b7 y registro final e7c9ec01. API/worker
activos tras parada limpia y nueve contadores quietos; mismo release3be,
keyrings y timers conservados/restaurados. HTTPS200/auth401 comprobados sin
desactivar TLS. El usuario recargó Teacher y confirmó desaparición del aviso
y propuesta GPT/medium generada. Esta aceptación humana es acotada; no aprueba
ADR/fichas ni acredita otras selecciones, modalidades o el curso completo.

## 30. Upload de backend: cuota activa y diagnóstico — 2026-11-15

[CI43753748903](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43753748903)
correcto; [CD43754640640](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43754640640)
falló en upload antes de submit/deploy y de publicar Client. No es un fallo de
Teacher ni de build. La operación df43e4475de09c49dad98e773279fe93 no existe;
inspección root confirmó ausencia de ZIP/partial/request/submission nuevos.

Causa confirmada: incoming1943818981bytes más ZIP215982270 excede la cuota
2147483648 por12317603bytes, pese a102GB libres. Se archivó reversiblemente un
ZIP histórico complete/no-current, con pins/hash/locks/referencias comprobados,
sin borrar nada ni elevar límites. Incoming final8ZIPs/1727842713bytes; current
e2c2eca3 y API/worker intactos, blocked:false. sudo invalidado/tmux cerrado.
[Evidencia y recibo](../evidence/production-upload-quota-20261115.md) conservan
identidades, hashes y archivo exactos. No repetir el mantenimiento ya aplicado.

Candidato en `codex/fix-deploy-upload-diagnostics` desde development1a6336aa:
gateway conserva rechazo root temprano ante EPIPE; Node/recibo distinguen cuatro
códigos cerrados de unknown sin exponer respuesta libre o permitir replay. Nuevo
operador dry-run/apply archiva un ZIP complete/no-current con intent/fsync y
rename NOREPLACE. Pruebas Linux:130Node,27receiver/gateway y16archivado correctas,
sin omisiones; ensayo operatorio real independiente de esas fixtures.

El gateway productivo conserva su hash original; corrección diagnóstica requiere
adopción operatoria con pin aparte de la promoción de código. No cambiar permisos,
reiniciar servicios o relajar el receiver para solucionar recepción. Este archivado
reversible no altera arquitectura de autoridad ni contratos de dominio, por lo que
no incorpora un ADR nuevo o publica fichas NodiaAI.

Continuidad: PR/promoción y CI/CD nuevos confiables; no reintentar CD43754640640
ni conservar el mismo CI como intención nueva. Teacher UI no desplegado todavía.
La cuota debe mantenerse mediante archivos terminales verificados y una política
de archivo/retención futura; el helper no automatiza borrados o selecciona por edad.

## 31. Upload incierto y equivalencia acotada de payload — 2026-11-15

[CI43790183498](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43790183498)
pasó; [CD43791568791](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43791568791)
se detuvo con `backend_upload_outcome_unknown`, después del preflight Pages y
antes de solicitar deploy/publicación. El
[recibo oficial14193021375](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43791568791/artifacts/14193021375)
conserva operación5668d201c5bf57899b0aefe71f490ef7, `upload_requested` y
`deployment_requested:false`. [Evidencia consolidada](../evidence/deploy-upload-reconciliation-20261115.md).

Primera lectura restringida: backend20baee851cc3-c01d5047410c, API/worker
activos y `blocked:false`; fuente real
`20baee851cc36b01d51705b6af80913ccf757baa`. `operation_not_found` no demuestra
ausencia de ZIP/partial. Sin sudo no interactivo ni sesión tmux administrativa,
no se inspeccionó entonces incoming como root. Ese límite del corte inicial fue
resuelto por la continuación operatoria autorizada más abajo; no se usó el
inventario anterior de§30 como si fuera el de este intento.

El candidato538c67f5ceed4de22cc4d47f629b0ab90ceacbf3 y el backend actual
declaran el mismo árbol completo
`c01d5047410c7288a7d3fa47db35876ef7ebbd3d0c6bb94acdf51633a38f882d`.
[ADR103 propuesto](../architecture/decisions/ADR-103-backend-payload-equivalence-with-preserved-source.md)
acota una omisión de efectos para payload idéntico: flag calculado desde el
baseline Server sólo para diffs íntegros bajo `docs/**`/`nodia-client/**`, CI y
artefacto original verificados, status nuevo y baseline exacto, sin operación
existente o CD incierto eludidos. `content_unchanged` conserva fuente/release
reales y distingue candidato; no adopta runtime/toolchain/operadores, reescribe
manifiestos, sube, migra o reinicia. Ausencia del flag conserva el flujo normal.

La primera promoción de esta corrección contiene cambios `ops/**` y por ello
no puede usar la equivalencia para omitir su propia entrega. El SHA backend
permanece antiguo cuando haya no-op: CI puede volver a construir/verificar desde
él; no se afirma ahorro de build ni adopción productiva por el código candidato.
No se reintenta el CD43791568791 ni se transforma su fallo histórico en éxito.

Implementación local en `codex/fix-deploy-upload-reconciliation`: selección,
transporte, gate Pages y recibo/resumen conservan esa distinción. Suite Node CI
completa:155correctos en Linux nativo, sin skips; Windows145correctos/10skips de
plataforma. Negativos de elegibilidad/procedencia y publicación condicionada
comprobados con fixtures. Esta validación local precede a la adopción del gateway
y al CI/CD nuevo completado en§31.2; conserva sus resultados y alcance.

**Continuación operatoria autorizada:** inspección root confirmó9ZIPs y
1.943.825.000bytes, más215.982.276del candidato: exceso12.323.628 frente a2GiB.
ZIP/partial/submission/request/attempt objetivo ausentes. Dry-run/apply archivó
sólo el ZIP14094113962 de64c9a2f383709ee93ca5e584a9bc5b52, complete0f69/no-current,
215.976.251bytes con hash y referencias intactos. Incoming queda8ZIPs y
1.727.848.749bytes; sin borrar datos o establecer retención automática.

Gateway6b794263… adoptado mediante nuevo helper193e286d… con CAS, intent/originales
durables y pin. Receiverb2880ea7…, updater-settings9556cd03…, BLOCKED histórico/ACK,
current20ba/c01 y PIDs1018075/1018078 intactos. Receiver-settings nuevo52768ca1…;
SSH restringido nuevo deployment_ready/blocked:false. Linux67pruebas correctas,
sin skips (14helpernuevo+27receiver+16archivo+10refresh); revisión sin hallazgos.
[Recibos durables](../evidence/deploy-upload-reconciliation-20261115.json) y
[evidencia detallada](../evidence/deploy-upload-reconciliation-20261115.md).
El CD fallido conserva su recibo unknown; no fue reescrito o repetido. El
mantenimiento no desplegó/publicó aplicación; la entrega posterior figura en§31.2.

### 31.1. Fiabilidad del transporte y siguiente entrega OPS-001

Conservar build-once, artefactos inmutables/digests, baseline por componente,
CAS, identidad SSH restringida, pins, recibos saneados y efectos asíncronos de
systemd. Client-only ya existe; no agregar un switch manual de omisión Server.
La equivalencia tampoco reemplaza un protocolo de transferencia recuperable.

- [x] **OPS-01 — conciliar este intento:** inspección root, cinco ausencias
  objetivo, cuota insuficiente, hashes/pins/current/PIDs y postcheck conservados
  en el recibo nuevo. Fallo histórico intacto, sin replay. No repetir este gate.
- [x] **OPS-02 — preflight antes de bytes:** entregado en
  [§32](#32-retención-automática-y-continuación-de-uploads--solicitud2026-11-16),
  con reserva efectiva y capabilities reales verificadas en producción.
  Contrato tipado para capacidad
  efectiva, cuota/count/headroom y versión/capacidades/pins del gateway instalado.
  Comprobar ambos extremos; una preconsulta no reserva capacidad ni elimina una
  carrera. No relajar cuotas o autoridad por mostrar mejor diagnóstico.
- [x] **OPS-03 — estado durable de upload:** entregado en
  [§32](#32-retención-automática-y-continuación-de-uploads--solicitud2026-11-16),
  ledger/ZIP/recibo reales íntegros; incertidumbre y cortes ensayados en CI.
  Intención vinculada a artefacto,
  digest, tamaño y CI antes de recibir; consulta independiente de submission de
  deploy, códigos cerrados y escritura atómica/fsync. Distinguir recepción,
  parcial, verificado, rechazo e incertidumbre; pérdida del ACK se concilia por
  lectura. Una consulta no crea o ejecuta otra operación.
- [x] **OPS-04 — reanudación de transferencia:** entregado en
  [§32](#32-retención-automática-y-continuación-de-uploads--solicitud2026-11-16).
  CAS de prefijo y recuperación probados en CI aislado; transferencia normal
  real v2 comprobada con recovered:false, sin inyectar fallos productivos.
  Offset/chunks con
  hashes y digest final, locks por identidad y límites de recursos. Reanudar
  bytes no permite replay de deploy, migración o activación. Alternativa de
  descarga desde almacenamiento inmutable requiere contrato/custodia/allowlist
  propios; no añadir servicios o credenciales por defecto.
- [ ] **OPS-05 — archivo y retención global:** archivo automático INCOMING
  completado en[§32](#32-retención-automática-y-continuación-de-uploads--solicitud2026-11-16),
  con recibo real, bytes/hash y referencias originales verificados. Los dos
  archivos manuales§30/§31 conservan sus recibos, sin repetir movimientos.
  Primer pendiente: definir política de disco físico/offload, releases y
  diagnósticos fuera del inbox; no hay purga global o de backups/secretos.
  Sólo terminales verificados/no-current y todas sus referencias coherentes y
  completas, con locks/intent/recibo durable y conservación reversible. No borrar
  unknown/parciales/fallidos, pins, current o evidencia para liberar cuota;
  no elegir sólo por edad. No se ensayó una restauración productiva desde el
  archivo: se verificaron los bytes preservados y sus referencias.
- [x] **OPS-06 — rollout diagnóstico del gateway:** helper193e286d… y candidato
  exacto6b794263… revisados/probados/adoptados con CAS, hashes/pins/originales y
  SSH nuevo. Receiver/updater/current/PIDs/BLOCKED/ACK conservados, sin restart.
  Ese corte acreditó el diagnóstico acotado y dejó pendientes versión/
  capacidades/preflightOPS-02 y ledger/reanudaciónOPS-03/04; completados después
  en[§32](#32-retención-automática-y-continuación-de-uploads--solicitud2026-11-16)
  por sus alcances CI/producción, sin atribuir recuperación productiva no ejercitada.

Pruebas requeridas por alcance: corte antes de bytes, a mitad y tras fsync antes
de ACK; crash de ledger/rename; hash/offset conflictivo; cuota concurrente;
consulta durante upload; reanudación exacta y deploy único; diff completo con
renombres/borrados, flag ausente/falso, árbol distinto, baseline cambiado,
operación/CD previo incierto y recibo que no atribuya el SHA candidato al host.
No presentar tests sintéticos como instalación remota o reparación de este fallo.

Evaluación de conocimiento NodiaAI: infraestructura, sin cambio funcional de
contratos, permisos, herramientas o modelos; no se crean/publican fichas por
esta intervención. ADR103 permanece propuesto; gateway diagnóstico adoptado.
La adopción posterior de aplicación y los límites del no-op se registran abajo.

### 31.2. Entrega nueva completada en producción — 2026-11-16

[PR36](https://github.com/oscarvalenzuela25/Nodia/pull/36) integrada en development
b934b4ca y [PR37](https://github.com/oscarvalenzuela25/Nodia/pull/37) promovida a
master`6ba2afb7d258548ca68c245fb8282759a30d0ce4`. CI de
[PR36/43796059914](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43796059914),
[PR37/43797447887](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43797447887)
y [push master43798403214](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43798403214)
correctos. [CD43799433169](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43799433169)
terminó correctamente, con `failure:null` y `prior_cd_run:false`.

- Backend: operación95a1e365c9b294773a082b2b7f30db7c complete,
  `backend-6ba2afb7d258-c01d5047410c`, árbol completo c01d5047… de la evidencia.
  Se realizó entrega normal: upload, activación del nuevo release y reinicio
  coordinado de servicios conforme al protocolo. No fue un no-op ni replay.
- Client: complete, Pages`bcf7cb3c-3bfd-4efd-93fb-fac3a3afbe8a`, release
  `client-6ba2afb7d258-bbb5c0a0fa85`; payload igual al candidato538 fallido.
  Preflight215assets/65faltantes y10recursos PWA verificados en un intento.
- [Recibo oficial14196161759](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43799433169/artifacts/14196161759),
  ZIP SHA256`68e2f4a36bb412b785307c21a85db281f0afcc0ac32fbe295511217c07a92098`;
  [JSON durable](../evidence/deploy-upload-reconciliation-20261115.json) conserva
  recibo completo, estado SSH y comprobaciones públicas. El recibo anterior se
  mantiene separado e intacto.
- SSH restringido nuevo: deployment_ready, current6ba/c01, blocked:false y
  API/worker activos. HTTPS con verificación TLS normal: API200, auth anónima401
  y Client200. Sin inferencias, login nuevo o aceptación humana/UI por esta prueba.

La primera promoción incluía ops: `server_content_equivalence_allowed:false`.
El código está integrado/adoptado por esta entrega; la omisión por equivalencia
no se utilizó ni se ensayó remotamente con otro caso elegible. No simular un
segundo deploy para demostrarla. Linux155Node locales,67Python focales y145checks
root de políticas en CI, además de las suites de aplicación del CI, correctos.
Client del CI push/master pasó3013pruebas/363archivos; hashes postdeploy del
gateway6b794263…/receiverb2880ea7… exactos y conservados.

NodiaAI UX/UI queda entregado operativamente mediante el Client publicado; sus
pruebas locales conservan alcance propio y NAIUX-07 mantiene comprensión/UI real
y teléfono/teclado físico pendientes. En este corte anterior quedaron pendientes
OPS-02/03/04 y archivo automático de OPS-05: la continuación§32 los completa por
sus alcances comprobados y deja abierta la política de disco/retención global.
Esta entrega6ba por sí sola no acreditó recuperación reanudable o archivo automático. Sudo invalidado mediante job
close-upload-operator-2ec47231daf74e3499f3a826dbf735e7 complete/exit0; tmux setup
cerrado, comprobación SSH exit0. La documentación final se integrará por PR a
development; no requiere otra promoción productiva para repetir esta entrega.

## 32. Retención automática y continuación de uploads — solicitud2026-11-16

El usuario solicita continuar OPS-02/03/04/05 para evitar la reincidencia de
cuota y recuperar subidas sin perder funcionalidades ni repetir operaciones
inciertas. [ADR104 propuesto](../architecture/decisions/ADR-104-durable-upload-continuation-and-incoming-retention.md)
fija la decisión y los límites. Rama `codex/durable-backend-uploads`, desde
developmenteb7927f2 (incluye PR38 y cierre del despliegue anterior).

La entrega anterior permanece complete6ba/c01 y Client6ba/bbb5. Esta continuación
no reabre su CI/CD ni cambia recibos históricos. Sólo una entrega nueva, validada
con identidades propias, podrá ejecutar un deploy; ningún estado de upload lo
autoriza por sí mismo.

### 32.1. Contrato y ejecución prevista

- V2: capabilities tipadas, consulta pura, intención inmutable por identidad,
  reserva de bytes totales/slot, append de8MiB máximo mediante CAS offset+SHA256
  del prefijo, y finish con digest completo/fsync/rename NOREPLACE/recibo.
  Bytes de un parcial se comparan con el ZIP original antes de continuar; no
  reset, truncamiento o adopción de archivos legacy/huérfanos.
- El ledger raíz no guarda un offset mutable: el archivo protegido y su hash
  observado son la autoridad del cursor; fsync precede al ACK y a la finalización.
  Un rename completado sin recibo se concilia por lectura del destino y sellado,
  sin repetir el movimiento. Las consultas no reparan ni crean archivos.
- La continuación automática opera dentro del CD original con presupuesto
  finito. `prior_cd_run`, CI/master, baseline y primer submit conservan su barrera.
  Operación ausente sólo con fallo exacto y exit válido; campos contradictorios
  no autorizan efectos. No hay fallback v2→legacy ante error.
- Archivo automático sólo si la reserva nueva no cabe. Se valida el lote entero
  antes de mover; mínimo número de ZIPs complete/no-current, todas las referencias
  coherentes y ningún parcial. Aliases no evaden intents anteriores. Se mantienen
  locks, hashes, recibos y todos los registros de ejecución.
- Este alcance conserva los archivos en `archived-incoming`: no borra datos ni
  libera disco físico. Backups, releases, perfiles, secretos y evidencia no tienen
  una retención nueva por esta entrega. Headroom insuficiente falla cerrado.
- Adopción del transporte separada de app: bundle4assets revisado, CAS de pins y
  current, originales/intent durables, pin al final y status/capabilities/PIDs
  iguales. Sin cambios sudoers, updater o servicios. Un intento parcial se inspecciona;
  no se instala otra vez bajo un manifest distinto para evadirlo.

### 32.2. Checklist y evidencia

- [x] Contrato y ADR propuesto registrados; autorización de implementación no
  equivale a aprobación documental o publicación de conocimiento.
- [x] Implementación de módulo, cliente, archivo y operador; HEAD final
  `0c30a767f3deab17d361fcf8db5fe5c86cfb027c`, con27casos del módulo de upload.
  Bundle root de2309037c adoptado sin cambios de sus cuatro hashes.
- [x] Corte inicial9533/CI43867659803 completo correcto:173Node,15Node de
  políticas y204Python root sin omisiones. Conservado como evidencia histórica.
- [x] Job del corte2309037c `Changes and pipeline checks`133313305566 de
  [CI43871419155](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43871419155/job/133313305566)
  correcto:173Node,15Node de políticas y206Python root en contenedor aislado,
  sin skips. CI43871419155 completa correcta para2309037c, incluidas las apps.
- [x] Revisión cruzada de fallos, hashes/byte bounds, reservas legacy, barreras
  de archivo/adopción incompletas y ausencia de replay; regresiones incorporadas.
  El último borde reconoce archivo sin recibo previo de upload y evita reset a0.
- [x] Bundle final5d5a150b y sus siete archivos verificados en staging privado
  `upload-v2-2309037c`, posteriormente adoptado. Bundle697171b0 sustituido,
  conservado como corte histórico9533, nunca instalado.
- [x] CI general43871419155 completa correcta para2309037c, corte anterior.
- [x] CI final0c30/43873970183 completa correcta:174Node CI+15Node de políticas+
  206Python root sin skips, además de las apps y gate posterior al upload.
- [x] Dry-run y adopción root correctos; recibo del job
  `upload-v2-adopt-597438dcc5e54144bcde5c0765727373`, exit0. Settings206fcbd9,
  capacidades internas verificadas y capabilities por SSH nuevo aceptadas por
  el validador Node. SSH nuevo confirma deployment_ready/blocked:false.
  Current6ba/c01 y PIDs1076642/1076645 iguales; sin deploy/restart de aplicación.
- [x] Gate adicional del cliente: revalidar CI de origen/master después de los
  bytes y antes de registrar/enviar deploy. Regresión de master cambiado durante
  transferencia y72focales correctas; cuatro assets/operador no cambiaron.
- [x] PR39 integrado en development363365c5; PR40 integrado en master95b61893.
  CI43876278159 de PR40 completa correcta, incluidas apps/comprobaciones agregadas.
- [x] Prestate root anterior a promoción:9ZIPs/1943831018bytes, dos archivos
  históricos y ningún ledger; current/PIDs/settings206fcbd9 iguales.
- [x] CI del push/master43878077045 completa correcta, todos los jobs.
- [x] CD43879692520 completo correcto: backend/Client95b, upload v2 verified
  215982275bytes; recibo original14232226510 consolidado con ZIP/hash fuente.
  Sin replay anterior o dispatch CD manual; recovered:false, sin fault injection.
- [x] Postchecks SSH95b/c01/blocked:false y HTTPS API200/auth401/Client200, TLS0;
  capabilities v2/assets coincidentes. PWA10recursos verificados,1intento.
- [x] Consolidar recibos de adopción y entrega/postchecks en MD/JSON.
- [x] Retención automática verificada por prueba root: un archivo nuevo
  operación78663186…/artifact14127640136/215986320bytes, recibo completo,
  bytes y referencias originales íntegros; inventario9ZIP/1943826973bytes,
  tres archivos y un ledger verified sin parcial.
- [x] Cierre administrativo: job final-proof-close66706cce… exit0, sudo invalidado
  en el job, tmux setup cerrado y SSH nuevo95b/blocked:false/writers activos.
- [x] Consolidar prueba root completa y conciliar índices para el alcance v2.
- [ ] Especificar política de disco físico/offload y retención global de releases/
  diagnósticos (OPS-05); sin purga de backups/secretos por defecto.

El [recibo de esta continuación](../evidence/durable-backend-uploads-20261116.md)
y su JSON registran identidades, hashes y cortes de CI separados. El ajuste del
cliente en `4a5709629a708043e90a1a0958ffbfa58f3ba54f` valida los ACK completos
antes de continuar y evita lecturas redundantes: el fixture normal de seis bloques
baja18→10llamadas, sin atribuir ahorro de latencia o throughput productivos.
Sólo una respuesta ambigua provoca consulta antes de continuar; máximo8intentos
por lectura y256llamadas por transferencia, sin replay de aplicación.

WSL local no inicia por `ERROR_NO_SYSTEM_RESOURCES` y Docker no está activo; no
se reinician procesos del usuario ni se usa producción como entorno de pruebas.
Las206pruebas root de0c30/CI43873970183 se ejecutaron con POSIX real, sin skips;
la suite CI total174Node y15Node de políticas también pasó, junto a las apps.
El transporte ya está adoptado y el JSON conserva recibo completo, hashes y
capabilities reales: protocolo2, bloque máximo8388608bytes, cuota2147483648bytes/
10slots; observación lógica1943831018bytes/9slots y disco libre99803844608bytes.
Son valores observados después de adoptar, no cuotas inventadas o promesas de
capacidad futura. Updater9556 y evidencia de conciliación7ae2 permanecen intactos.
La adopción preservó6ba/PIDs; el CD posterior43879692520 sí activó la aplicación
95b/c01 y publicó Client95b/bbb5, árboles iguales con nueva procedencia. CI master
43878077045 y CD completos correctos; backend operaciónf9a133f5… complete, upload
bf288031…/215982275bytes verified y recovered:false. No se inyectaron fallos en
producción: recepción normal real comprobada, recuperación remota no ejercitada.
El recibo original14232226510 y su ZIP SHAa88d0215… quedan íntegros en la evidencia.
SSH nuevo confirma95b/c01, deployment_ready/blocked:false y writers activos;
HTTPS API200/auth401/Client200 con TLS0, Pages01ee1156… y PWA10recursos correctos.

Prestate root histórico conserva9ZIPs/1943831018bytes y dos archivos anteriores,
sin ledger v2. El postcheck root final sí verificó el archivo automático nuevo
78663186…:215986320bytes de source307ffb…, SHA ZIPbaf3806d… y recibo76a4cfbb…,
bytes archivados y referencias originales íntegros. Inventario final9ZIPs/
1943826973bytes, tres archivos y un ledger bf288031… verified, ZIP completo y
sin parcial. Current95b/c01 y API1168037/worker1168046 running; settings206fcbd9,
assets y conciliaciones7ae2 intactos. La operación histórica5668d201… sigue
sin attempts/submissions/requests, sin replay.

Job `upload-v2-final-proof-close-66706cce6b8940778280effbd41f7fb0` complete/exit0:
scriptd573d1d6…, stdout6630b80a… con tres JSON íntegros en la evidencia. Incluye
sudo invalidado; tmux setup cerrado y comprobación has-session exit1/no server
running. SSH después del cierre confirma deployment_ready95b/blocked:false y
ambos writers activos. El bloqueo sudo del diagnóstico anterior queda superado
por esta ejecución comprobada; no permanece como pendiente.

El alcance v2 de OPS-02/03/04 y el archivo automático INCOMING de OPS-05 están
entregados, con cierre administrativo. Los checklists del corte anterior§31
conservan su fecha; esta continuación los sucede por ese alcance. Fallos y
reanudación probados en CI aislado; esta transferencia productiva fue normal
(recovered:false). Queda pendiente especificar política de disco físico/offload
y retención global de releases/diagnósticos (OPS-05). No se borra ni se amplía retención de releases,
backups, secretos o evidencia por este cierre.

Evaluación de conocimiento: infraestructura, sin cambio funcional NodiaAI,
herramientas, ownership, permisos, modelos o inferencias. No se crean fichas ni
se altera aprobación/corpus por este trabajo; ADR104 sigue propuesto.

## 33. Cierre OPS-001 y separación de OPS-05 — 2026-11-16

El usuario solicita cerrar OPS-001 si está listo y conservar OPS-05 en cola.
La evidencia consolidada de§32 acredita entrega productiva y cierre
administrativo del transporte v2: preflight/reserva, estado durable, continuación
de bytes y archivo automático del inbox. **OPS-001 queda cerrado por ese alcance
entregado**. Se conservan recibos, hashes, CI/CD y las limitaciones de prueba:
recuperación ante fallos en CI aislado; transferencia productiva normal, sin
inyectar cortes ni acreditar una restauración productiva desde el archivo.

**OPS-05 — retención global y disco físico** permanece como pendiente
independiente en [TODO](TODO.md). El archivo automático INCOMING ya implementado
no se repite: mueve bytes de forma reversible y libera cuota lógica del inbox,
pero no espacio físico. Falta especificar qué releases/diagnósticos conservar,
duración/capacidad, criterios de protección y eventual retirada o traslado fuera
del servidor; después implementar y comprobar esa política. No se fija una
duración ni se elige almacenamiento externo por esta conciliación.

El cierre no ejecuta limpieza, movimiento, despliegue o consulta productiva.
Current, pins, operaciones inciertas, backups, secretos y evidencia conservan
sus protecciones; no hay purga por defecto ni replay de entregas históricas.
ADR104 sigue propuesto. Evaluación de conocimiento: sólo seguimiento de
infraestructura, sin capacidad funcional NodiaAI, cambio de autoridad o fichas
nuevas.

## 34. Fallo de entrega productiva de master b62a9029 — 2026-11-17

La [CI 44206362041](https://github.com/oscarvalenzuela25/Nodia/actions/runs/44206362041)
pasó para `b62a9029861f34539faa62823472ccce8f5ae567`. El
[CD 44207632087](https://github.com/oscarvalenzuela25/Nodia/actions/runs/44207632087)
falló al aplicar el backend tras verificar el artefacto de Client y el
contrato de consulta de Pages. La publicación de Client quedó omitida.
El recibo saneado 14385175794, verificado por SHA-256, confirma upload v2
completo de 216950400 bytes y solicitud de la operación
`8014c78fc35edcaec2e4cb6658167329`.

El SSH restringido confirmó fase `failed`, `effects_started=true`,
`migration_requested=true`, `deployment_performed=false` y
`automatic_retry_allowed=false`. El código seguro del host es
`host_command_failed_inspect_private_diagnostics`. El receptor reportó
`blocked=true` y current `backend-d4345ea90eb9-6e5f3d002c88`. Systemd
confirmó API y worker inactivos. La API pública devolvió HTTP 503 y Client
HTTP 200, ambos con TLS verificado desde el equipo local.

En esta primera comprobación, la causa exacta y el efecto en el esquema
quedaron pendientes de la inspección privada del intento. La copia instalada de `inspect-backend-operation.py`
coincide por SHA-256 con el helper versionado. La ejecución con `sudo -n`
requirió autenticación interactiva. El diagnóstico se hizo por lectura de
GitHub, SSH y HTTPS. La siguiente comprobación es el helper documentado
para ese ID, sin reintentar la entrega original.

### Corrección del verificador de esquema

En PostgreSQL 16.15 aislado, con un usuario propietario sin privilegios de
superusuario, se usaron los artefactos Server originales
`14303846535` (current anterior) y `14383762946` (candidato), con sus SHA-256
verificados. El historial compilado de 52 migraciones coincidió por nombre,
timestamp y hashes. El candidato confirmó las cuatro nuevas en una
transacción, dejando 56 en el ledger. El verificador anterior rechazó el
esquema después del commit únicamente por `invoices.cash_expense`.

TypeORM marca esa proyección como `isVirtualProperty=true`, así que el
verificador comprueba las columnas persistentes de cada entidad y conserva
la exigencia de las columnas físicas de relación marcadas `isVirtual`. Con
el esquema real del ensayo y 73 entidades, el verificador corregido pasó.
También rechazó un inventario al que se quitó la columna física
`invoices.version`. Se alinearon el ensayo de primera instalación y el
restaurador de Teacher, incluido el hash que este último verifica.

La reproducción aislada acredita el defecto de código. El diagnóstico privado
y la verificación del ledger productivo se registran en el seguimiento de esta
sección. La adopción en el VPS requiere actualizar el helper y su
pin con revisión operativa. El recibo fallido y el bloqueo conservan su
estado hasta conciliar los efectos productivos.

### Merge del arreglo y comprobación del VPS

La [CI del PR 54](https://github.com/oscarvalenzuela25/Nodia/actions/runs/44215550478)
pasó. El [PR 55](https://github.com/oscarvalenzuela25/Nodia/pull/55) integró
el arreglo en master `0579acdc547280f19e46b6f126772892e48db6b7`.
La [CI 44219137119](https://github.com/oscarvalenzuela25/Nodia/actions/runs/44219137119)
se detuvo al consultar el baseline del VPS con `deployment_gateway_not_ready`,
antes de construir artefactos o despachar CD.

Una lectura posterior por SSH restringido confirmó `blocked=true`, API y
worker inactivos, y la operación original `8014c78fc35edcaec2e4cb6658167329`
en `failed`. La API pública devolvió HTTP 503. El hash del helper instalado
sigue siendo `0c63a501e61f31ecc350ec8a3d82b54a9fcb9c201c149edf7b1feb0432e66a1a`.
El helper corregido del repositorio tiene SHA-256
`c4ccbc0ad598611bedde395d4662b491785b912905bbde8de057b685bfba4c7f`.
La lectura privada del intento sigue requiriendo autenticación interactiva
en el VPS.

### Diagnóstico privado del intento 8014c78f

El operador ejecutó `inspect-backend-operation.py` y compartió su salida
saneada. La fase fallida fue `migration_requested`; el proceso hijo emitió
`entity_table_or_column_missing` con `automatic_retry_allowed=false`. Su
JSON privado tiene SHA-256
`46c6b995353adfad0470db3f93976fd64726764056a97c7f5d539e4c6d863d32`.
Este código se emite después de confirmar `runMigrations({ transaction: 'all' })`
y validar el ledger del candidato. El diagnóstico coincide con el defecto
reproducido en PostgreSQL aislado.

SSH administrativo de lectura confirmó que `current` apunta a
`backend-d4345ea90eb9-6e5f3d002c88` y que está presente el manifiesto del
candidato `backend-b62a9029861f-1d4cda79ea4a`, SHA-256
`005b532a718382ef0cae011a56d75c0ad4381d593f8405f96255a351c3c4dfc7`.
La comprobación del estado actual del ledger y de la quiescencia se realiza
con el helper instalado en modo `verify`, bajo `nodia`, con TLS y
transacción de solo lectura. La autenticación sudo se mantiene interactiva.

### Ledger confirmado y activación autorizada

El operador confirmó en producción `verify` por TLS de solo lectura.
Ledger esperado de 52 a 56 migraciones, cuatro incorporadas, cero pendientes,
SHA-256 `634d9db2209e4af8d3ac0df1335510d79b471b8390373654533d9edfd3c98718`
y todos los contadores de trabajos en cero. El operador autorizó recuperar
el servicio con el candidato exacto y conservar el bloqueo del CD.

El paquete puntual `recovery.py` se conserva en el catálogo local
`ops/lab/artifacts/recover-b62a9029-20261117/`. El archivo transferido al
directorio administrativo del VPS se comprobó con SHA-256
`f40a0acec739c37090c58c7f1a5e5ca117ba5ef670ec05f3da9240c1d4bd2320`.
Usa los locks del receptor y del instalador, valida el intento original y los
árboles de ambos releases y repite el chequeo del ledger y las columnas
persistentes con SQL de solo lectura. Reserva una intención exclusiva antes
de activar el candidato. La secuencia verifica las identidades de API y
worker, HTTP y CORS, y restaura los timers originales. El fallo de un chequeo
posterior a la activación vuelve a poner mantenimiento para ese intento.
Pasaron cuatro pruebas locales del paquete y la sintaxis del verificador SQL.
La activación queda sujeta a la ejecución privilegiada del operador y a la
comprobación posterior del servicio.

La primera ejecución se detuvo en `original_pre_migration_backup_receipt_missing`
antes de reservar la activación. El verificador exigía `cipher_bytes`, que
la política comprueba en el resultado original del respaldo y omite al
guardar su recibo compacto. SSH confirmó que `current` y los servicios
siguieron en el estado anterior. La revisión 2 utiliza el formato que
produce `validate_backup_result`. Pasaron cinco pruebas locales, incluida
una regresión con la salida de esa función. El nuevo archivo transferido
y verificado en el VPS tiene SHA-256
`4e642a67df18e8f6c72981c148b6e2b8919c0da53a23c8fe3f23efd15a723147`.

### Servicio recuperado con el candidato

La verificación externa posterior confirmó `backend-b62a9029861f-1d4cda79ea4a`
como `current`, con el árbol exacto
`1d4cda79ea4a58e6372137b25c80b63dd928e6d9c8c265146517feb70cba13f4`.
API y worker activos por el receptor SSH, timers de respaldo y rotación
activos por systemd, HTTP 200 en loopback y API pública con TLS verificado.
Client permaneció en HTTP 200. Para el origen de Pages, la preconsulta de
`auth/refresh` devolvió 204 y `auth/me` anónimo devolvió 401, con origen y
credenciales CORS correctos en ambos.

El receptor conservó `blocked=true`. La consulta separada del intento
`8014c78fc35edcaec2e4cb6658167329` mantuvo `failed` y
`automatic_retry_allowed=false`. La activación usó el ledger de 56
migraciones previamente confirmado. La adopción del helper corregido y la
conciliación que habilitaría una futura entrega siguen pendientes.

### Preparación de la conciliación posterior a migrar

El [ADR107](../architecture/decisions/ADR-107-post-migration-deployment-reconciliation.md)
describe la política propuesta. La conciliación incorpora el recibo privado
de recuperación, la prueba de columnas persistentes, el diagnóstico original,
la identidad del candidato y una nueva verificación del ledger. El receptor
y el actualizador validan la misma evidencia antes de admitir una intención
nueva. El intento `8014c78f` y su bloqueo se conservan como evidencia histórica.

Pasaron 220 pruebas de política y almacenamiento privado en Linux aislado y
190 pruebas de CI y verificadores en Node 24.22.2 para Linux. Los casos nuevos
comprueban evidencia alterada, otro intento bloqueado, pins diferentes y una
interrupción antes de publicar el recibo. El
[runbook](../../ops/production/README.md#conciliación-posterior-a-migración-confirmada)
incluye verificación previa, adopción mediante hashes y cierre de CD. Falta
aplicar el paquete revisado en el VPS y verificar una entrega nueva de master.

## 35. Respaldo previo interrumpido en Listas de Market — 2026-11-18

El [PR 60](https://github.com/oscarvalenzuela25/Nodia/pull/60) integró Listas
en `development`. El [PR 61](https://github.com/oscarvalenzuela25/Nodia/pull/61)
lo promovió a `master` `8017dbc6` después de CI verde. La
[CI de master](https://github.com/oscarvalenzuela25/Nodia/actions/runs/44343636020)
repitió instalación limpia, actualización de esquema y contratos HTTP.

El [CD 44345737883](https://github.com/oscarvalenzuela25/Nodia/actions/runs/44345737883)
se detuvo en `backup_requested` del intento `1d6e3f19410a3cec6d2b97c958c44471`.
El respaldo devolvió `nodia_ai:recovery_write_unknown`. La operación original
conserva `migration_requested: false` y `automatic_retry_allowed: false`.
El paso de Pages quedó omitido. La recuperación de disponibilidad verificó
el ledger 56 por TLS, restauró los timers y retiró el mantenimiento del
release `69aeecc7`, con API y worker activos. La recepción de CD conservó el
bloqueo y los recibos originales.

La extensión del [ADR099](../architecture/decisions/ADR-099-pre-migration-deployment-reconciliation.md#respaldo-previo-interrumpido--2026-11-18)
vincula una observación de R2 en solo lectura a ese intento, el recibo de
disponibilidad y los manifiestos. La admisión de otra entrega conserva los
controles de procedencia, respaldo fresco, quiescencia y esquema. La verificación
operativa de Listas requiere backend y Pages de la nueva entrega.

## 36. Continuidad del servicio y reintento por fase

Consulta de GitHub Actions el 2026-11-18. En las últimas 20 ejecuciones
de producción en master del 14 al 18 de noviembre hubo 15 exitosas y 5
fallidas. Son fallos de ejecución del CD, con efectos distintos en servicio.

| CD | Causa documentada |
| --- | --- |
| [44345737883](https://github.com/oscarvalenzuela25/Nodia/actions/runs/44345737883) | Respaldo previo, escritura incierta en el catálogo R2. El esquema seguía en 56. |
| [44207632087](https://github.com/oscarvalenzuela25/Nodia/actions/runs/44207632087) | Rechazo de una columna virtual de TypeORM tras el commit de cuatro migraciones. |
| [43791568791](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43791568791) | Resultado incierto del upload del artefacto antes de solicitar despliegue. |
| [43754640640](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43754640640) | Cuota lógica del inbox de transferencia agotada. |
| [43622185230](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43622185230) | Verificación pública de assets de Pages después de publicar. |

La entrega posterior de Market quedó confirmada en el
[CD 44365035546](https://github.com/oscarvalenzuela25/Nodia/actions/runs/44365035546).
El respaldo fresco, la migración 56→57, el backend y Pages completaron.

El [ADR109 propuesto](../architecture/decisions/ADR-109-phase-aware-production-deploy-recovery.md)
recoge la política de continuación. Orden de implementación y evidencia:

- [x] **Recuperación de tráfico ante un fallo de respaldo, en laboratorio.**
  El actualizador persiste el bloqueo, confirma el ledger y los procesos del
  release activo, verifica HTTP/CORS y recupera el tráfico. Los timers se
  restauran si han terminado las unidades de respaldo. El fallo original,
  el bloqueo de CD y la prohibición de repetir el intento quedan registrados.
- [x] **Adopción de la recuperación en el VPS.** Se instalaron los dos archivos
  del ensayo y se verificaron los pins, el release, API, worker, timers y CORS.
  El fallo inducido quedó cubierto en el laboratorio aislado. Ver
  [evidencia de la adopción](../evidence/cd-backup-failure-recovery-20261118.md).
  Una terminación abrupta del actualizador durante la recuperación se
  diagnostica desde el estado durable antes de seguir.
- [x] **Ensayo de migración de entrega.** Integrado en CI y verificado en
  laboratorio con los dos paquetes originales de Caja. Cubre instalación
  limpia, actualización con datos, arranque de la API empaquetada,
  rollback de un commit rechazado y verificación por solo lectura.
- [ ] **Primera ejecución del ensayo en GitHub Actions.** Comprobar el gate
  con un push a `master` que cambie el esquema respecto del Server desplegado.
  El ZIP oficial de la versión activa debe seguir disponible.
- [ ] **Continuación por componente.** Emitir un recibo saneado con fase,
  efecto confirmado, disponibilidad y paso admitido. Probar continuación de
  transporte, pérdida de respuesta de R2 y de Pages, y publicación de Client
  después de un backend ya activo. Exigir serialización, preservación de
  identidades e historial y comprobación del artefacto exacto.

La rama `codex/production-deploy-recovery` implementa el primer corte.
El contenedor aislado con systemd como PID 1 pasó 36 comprobaciones.
Reprodujo el fallo R2 mediante una unidad de respaldo real con resultado
sintético. El proxy local pasó de 503 a 200 y verificó CORS, mantuvo los
PID, recuperó los timers y rechazó una nueva entrega. Las fronteras de
aplicación, R2, SQL y proxy del ensayo systemd son sintéticas. El ensayo SQL
separado pasó 40 comprobaciones en PostgreSQL 16 desechable con TLS,
incluidos el ledger en solo lectura y el rechazo de un historial alterado.
También pasaron 233 pruebas de política en Linux y 16 pruebas Node.

### Ensayo de migración con paquetes reales — 2026-11-19

En `codex/cierre-entregas-todo`, el [workflow de CI](../../.github/workflows/ci.yml)
selecciona el ensayo comparando `master` con el Server que el gateway reporta
activo. Los cambios en migraciones, entidades y sus entradas de configuración
ejecutan el ensayo después de empaquetar el candidato y antes de subirlo. CI
descarga un ZIP oficial del release activo y verifica el SHA, el release y el
digest completo del árbol. CD vincula el resultado al par de paquetes y exige
esa misma identidad activa antes de admitir la entrega.

El [ensayo](../../ops/production/tests/rehearse-release-migration.py) pasó con
los dos ZIP originales de Caja de §34 (`14303846535` y `14383762946`). En
PostgreSQL 16.15 desechable con TLS, la instalación limpia registró 56
migraciones y 73 entidades. La actualización aplicó cuatro migraciones
(52→56), preservó los datos de prueba y arrancó la API del candidato con HTTP
200. Un error inducido al confirmar la transacción dejó el esquema y el ledger
en el estado anterior. La lectura posterior distinguió el estado anterior del
commit exitoso y rechazó repetir la migración confirmada.

El verificador de artefactos aceptó una copia local del candidato después de
adjuntar el resultado y verificó 25 042 archivos con el mismo digest del tar.
Pasaron 195 pruebas Node y 237 de política de CD en Linux, además de actionlint.

Los ZIP nuevos de Server se conservan 14 días en Actions. Si el ZIP de la
versión activa expira o falta, el gate requiere recuperar el paquete oficial
exacto antes de intentar otra entrega con cambios de esquema. Sigue pendiente
la primera ejecución remota de este gate. El ensayo local usó datos y servicios
desechables y sus resultados se limitan a ese entorno.

## 37. OPS-05 — inventario de disco y propuesta de retención — 2026-11-19

### Inventario del VPS

Lectura por SSH desde las 03:52 UTC. `df -B1 -P` midió 115,25 GiB de
capacidad, 40,49 GiB usados (36 %) y 74,74 GiB disponibles en `/dev/sda1`.
Los inodos estaban al 7 %. La API y el worker estaban activos. El gateway
confirmó `deployment_ready` para `backend-f769aa5945f0-35e74b20452c`.

| Ruta o grupo medido | GiB asignados | Qué se observó |
| --- | ---: | --- |
| `/opt/nodia/releases` | 17,81 | 26 directorios y 15 árboles de paquete distintos según sus digests completos en los manifiestos |
| `/opt/nodia/candidates` | 1,37 | Dos candidatos históricos de 45 migraciones. Uno comparte árbol con el release `f01b49333688` |
| `/home/nodia-admin/nodia-setup/backend` | 0,53 | Incluye 0,39 GiB en dos tarballs de preparación y unos 1,5 MiB en `admin-jobs` |
| `/var/log/journal` | 0,16 | Tamaño de los archivos visibles en la ruta, medido por bloques |

El inventario de aplicación bajo `/opt/nodia` suma 19,18 GiB, cerca del 47 %
del uso del filesystem. Los tamaños se midieron con `du -x -B1` en una
traversía por árbol, sin seguir symlinks. Las filas del cuadro son disjuntas.
Las 11 copias con árbol repetido representan unos 7,53 GiB brutos al conservar
un directorio por digest. Esa cifra precede al cruce de referencias y a la
estimación de bytes realmente recuperables.

La cuenta SSH pudo leer releases y candidatos. `sudo -n` requirió autenticación
del operador. Queda por medir `incoming`, `archived-incoming` y `attempts` en
`/var/lib/nodia-updates`, los volúmenes de Docker/containerd y otros directorios
privados. Cada intento puede contener su propio ZIP y tar. `df` incluye esos
consumos en el total, pero el inventario por ruta sigue parcial. El antiguo
recuento de ZIPs de §32 describe su fecha de observación.

### Propuesta de conservación

- **Versiones desplegadas.** Mantener local el release activo y hasta dos
  versiones anteriores con árboles distintos y compatibilidad con la base
  comprobada. El manifiesto activo contiene 60 migraciones. El último árbol
  anterior, compartido por `6b5408fb0905` y `7fa91a8832dd`, contiene 58. El
  siguiente árbol, compartido por `fc6ab21980a6`, `dd01e211e63b` y
  `8017dbc63189`, contiene 57. Tratarlos como referencias de recuperación hasta
  ensayar la compatibilidad. Proteger además cualquier release acoplado a
  servicios, pins, respaldos, operaciones abiertas o conciliaciones históricas.
  Conservar por identidad los ZIP oficiales del release activo y de los
  anteriores elegidos, con su digest y cadena de procedencia.
- **Diagnósticos.** Mantener localmente estados, manifiestos, hashes, intents y
  recibos necesarios para la conciliación y el control de reintentos. Conservar
  íntegros los intentos abiertos e inciertos. Para intentos ya conciliados,
  proponer 30 días de diagnósticos voluminosos disponibles localmente. Después,
  evaluar traslado a custodia privada y cifrada con restauración verificada.
  Las políticas propias de backups, secretos y perfiles rigen esos datos.
- **Prioridad del ensayo.** Empezar por las copias de release repetidas y los
  candidatos de instalación ya identificados. Cada propuesta de retirada debe
  enumerar la ruta exacta, sus consumidores, bytes asignados, copia verificada y
  procedimiento de recuperación. El lector de [archived-incoming](../../ops/production/archive-completed-backend-upload.py#L267)
  valida que cada ZIP permanezca en su ruta registrada. Trasladar esos ZIPs
  requiere un contrato de custodia compatible y su propio ensayo.

El siguiente paso es completar la lectura privilegiada de tamaños y referencias
y generar un inventario de elegibilidad sin cambios de estado. La propuesta
queda pendiente de revisión. Esta fase de inventario es operativa y carece de
impacto funcional en NodiaAI.

### Lista preliminar de copias para contrastar

La lectura de los manifiestos desde la cuenta de administración volvió a
identificar el release activo `f769aa5945f0` y siete grupos de copias con el
mismo digest completo del árbol. Cada directorio de la tabla se identifica
como `backend-<SHA corto>-<árbol corto>` bajo `/opt/nodia/releases`.

| Árbol corto | Copia más reciente del grupo | Copias para revisar |
| --- | --- | --- |
| `1d4cda79ea4a` | `09e419ae5f2c` | `b62a9029861f` |
| `1f8917ca3edf` | `6b5408fb0905` | `7fa91a8832dd` |
| `3b25a0834e0f` | `307ffbccc510` | `bb83fd262a10` |
| `6422a361f0c7` | `fc6ab21980a6` | `dd01e211e63b`, `8017dbc63189` |
| `c01d5047410c` | `95b6189303df` | `6ba2afb7d258`, `20baee851cc3` |
| `d096d1b33274` | `e2c2eca346a2` | `3beeedbcbf10` |
| `ff076a0afc23` | `dcd9758dee67` | `0f69d505f282`, `174c2ca5a1e7`, `2cfce73d0b17` |

La antigüedad de los directorios ordena la revisión. Para cada copia se debe
comprobar si hay un servicio, respaldo, intento pendiente o conciliación que
exija esa identidad exacta, y verificar la disponibilidad del paquete de
recuperación. Los diagnósticos se clasificarán por operación, estado, edad y
tamaño de archivos, conservando la evidencia de conciliación. La clasificación
requiere la lectura privilegiada mediante la
[sesión administrativa con sudo](../../ops/production/README.md#sesión-administrativa-compartida).

### Inventario privilegiado y lista de revisión

El 2026-11-19 a las 04:03 UTC completó la lectura privilegiada. El disco
seguía en 40,49 GiB usados de 115,25 GiB. El release activo y los pins de
API, worker y scripts de respaldo y journal apuntaban a
`backend-f769aa5945f0-35e74b20452c`.

| Grupo | GiB asignados | Inventario confirmado |
| --- | ---: | --- |
| Estado de despliegue en `/var/lib/nodia-updates` | 15,14 | Incluye las tres filas siguientes |
| `attempts` | 10,10 | 21 completos y 4 fallidos |
| `archived-incoming` | 3,23 | 16 ZIP |
| `incoming` | 1,81 | 9 ZIP |
| `/var/lib/containerd` | 1,26 | La mayor parte corresponde a capas de imágenes |
| `/var/lib/docker` | 0,004 | Los volúmenes ocupan unos 2,55 MiB |

La revisión de los 21 intentos completos cotejó el SHA-256 de su ZIP
oficial contra el registrado en el despliegue. Cada intento conserva otro
ZIP idéntico y un tar extraído cuyo SHA-256 coincide con el manifiesto de
resultados autenticado por el ZIP. El release activo y los registros de
intentos observados se mantuvieron estables durante la verificación.

| Candidatos para ensayar la retirada | Cantidad | GiB brutos |
| --- | ---: | ---: |
| Versiones instaladas con árbol repetido y ZIP oficial verificado | 8 | 5,47 |
| Copias secundarias dentro de intentos completos | 32 archivos en 16 intentos | 6,36 |
| Total | | 11,83 |

Los ocho directorios candidatos corresponden a `7fa91a8832dd`,
`bb83fd262a10`, `dd01e211e63b`, `6ba2afb7d258`, `20baee851cc3`,
`3beeedbcbf10`, `0f69d505f282` y `174c2ca5a1e7`. Las copias repetidas
`b62a9029861f`, `8017dbc63189` y `2cfce73d0b17` se conservan por sus
referencias a intentos fallidos o conciliaciones. Se protegen los cuatro
intentos fallidos y las copias secundarias de cinco intentos completos
vinculados al activo, a los dos árboles recientes distintos o a fallos.
Los árboles de 58 y 57 migraciones se conservan como referencias de
recuperación con compatibilidad de rollback por ensayar.

Los 184 archivos `.log` bajo `attempts` ocupan 12 KiB en bloques y tienen
menos de 30 días. La lista conserva los logs y todos los estados, recibos,
manifiestos y evidencias de conciliación. Los ZIP oficiales de `incoming`
y `archived-incoming` permanecen protegidos por ruta e identidad.

La lista exacta de rutas, copias equivalentes, originales y digests se
guardó en `output/production/ops-05-retention-review-2026-11-19.json`. Los
11,83 GiB describen bloques de candidatos a revisar. El próximo paso es
ensayar la extracción y restauración en un entorno aislado desde un ZIP
oficial verificado y comprobar que los lectores de estado y conciliación
conserven sus resultados. El inventario fue de solo lectura y la sesión
administrativa se cerró después de invalidar su autenticación sudo.

### Ensayo aislado de restauración y conciliación

El 2026-11-19 se recuperaron desde GitHub Actions tres ZIP cuyos SHA-256
coincidieron con el inventario privilegiado. Se validaron los cuatro
archivos de cada ZIP, su procedencia y todos los archivos declarados por
el manifiesto. La restauración partió de directorios vacíos.

| Release | Artefacto de Actions | Ruta del original en el inventario |
| --- | ---: | --- |
| `dd01e211e63b` | `14455433430` | `archived-incoming` |
| `7fa91a8832dd` | `14470210559` | `archived-incoming` |
| `6b5408fb0905` | `14479336998` | `incoming` |

En Docker local con PostgreSQL 16.15, TLS y Redis aislados, el actualizador
real pasó de `dd01e211e63b` a `7fa91a8832dd` (57→58). Se comprobó el
rollback de un commit rechazado, la conservación de datos de prueba, la
lectura independiente del ledger y el arranque de la API con HTTP 200.
La restauración de `6b5408fb0905` desde su propio ZIP conservó las 58
migraciones y también arrancó con HTTP 200. Los dos releases de 58
migraciones comparten el digest completo del árbol.

Dos escenarios sintéticos en un contenedor sin red usaron los lectores
reales de estado, conciliación y archivo. Se simuló la ausencia del
directorio histórico duplicado y de sus ZIP y tar secundarios, conservando
el árbol equivalente, el ZIP original y los JSON de evidencia. La
conciliación anterior y posterior a la migración conservó el resultado y
la barrera contra repetir el intento. El índice rechazó la falta del ZIP
archivado. La evidencia alterada y un fallo independiente bloquearon la
admisión. Pasaron también 237 pruebas de política de CD.

El ensayo usó paquetes reales y bases y estados de despliegue desechables.
Las operaciones se ejecutaron en contenedores locales. El resultado queda en
`output/production/ops-05-restoration-2026-11-19.json`. El siguiente paso
es preparar un primer lote en modo simulación, cotejar en el VPS la vigencia
de rutas, hashes y referencias, y revisar el plan de reversión.

### Primer lote en simulación y plan de reversión

El lote de revisión se limita a tres rutas del release histórico
`backend-7fa91a8832dd-1f8917ca3edf` y el intento completo
`14cfa1a82506dd4f560360dd325f5dd9`:

| Ruta candidata | Bytes asignados en el inventario |
| --- | ---: |
| `/opt/nodia/releases/backend-7fa91a8832dd-1f8917ca3edf` | 738 598 912 |
| `/var/lib/nodia-updates/attempts/14cfa1a82506dd4f560360dd325f5dd9/14470210559.zip` | 216 981 504 |
| `/var/lib/nodia-updates/attempts/14cfa1a82506dd4f560360dd325f5dd9/backend-7fa91a8832dd-1f8917ca3edf.tar.gz` | 211 013 632 |

El potencial bruto del lote es 1 166 594 048 bytes (1,09 GiB). El ZIP
original permanece en `archived-incoming/server-44394351214-1/14470210559.zip`
con SHA-256 `75e658a9360c59e316382798063a91f2326d85341f861e845c6692e9868dda52`.
El tar de `7fa91a8832dd` tiene SHA-256
`7d830c2ddf8e0e1a0cce09a330d86e6d4ee66280775d60fbd1a0563b4a81c4e3`.
El árbol equivalente `backend-6b5408fb0905-1f8917ca3edf`, los recibos,
los manifiestos, las referencias de intentos completos y la evidencia de la
adopción histórica sobre `7fa91a8832dd` quedan protegidos.

A las 04:25 UTC, la lectura del VPS comprobó las tres rutas, propietarios,
modos, SHA-256 y `mtime`. El verificador instalado comprobó el árbol completo
de `7fa91a8832dd` y el de `6b5408fb0905` con el manifiesto propio de cada uno.
El release activo era `f769aa5945f0`, la conciliación seguía habilitando
entregas y se validaron 16 registros de archivo y 25 grupos de referencias.
Las cinco referencias encontradas al release candidato pertenecían a intentos
completos. El cotejo antes y después mantuvo las identidades observadas y la
sesión administrativa se cerró al finalizar.

En un contenedor desechable, el ensayo simuló la ausencia de las tres rutas y
las reconstruyó a partir del ZIP exacto. Validó 25 087 entradas del manifiesto,
los hashes, los modos `0755`/`0600`/`0600` y el rechazo de un destino ya
ocupado. Las rutas del VPS se trataron en modo lectura. El recibo consolidado
está en `output/production/ops-05-first-batch-dry-run-2026-11-19.json`.

#### Reversión del lote

1. Adquirir, en ese orden, los locks existentes del receptor y de instalación.
   Verificar `deployment_ready`, ausencia de bloqueo, API y worker activos,
   índice de archivo íntegro y el estado completo de los intentos referidos.
   Usar las identidades, tamaños y `mtime` guardados en la lectura previa.
   Registrar el estado inicial del gateway y reservar el espacio simultáneo de las tres
   rutas en sus filesystems y el margen de 2 GiB que exige el actualizador.
2. Leer el ZIP de `archived-incoming` en su ruta original. Verificar el SHA-256,
   sus cuatro miembros, el manifiesto de `7fa91a8832dd` y el SHA-256 del tar.
   Preparar el ZIP y el tar secundarios como root:root `0600` en staging
   privado en el filesystem de `attempts`. Preparar en el filesystem de
   `releases` el árbol de `7fa91a8832dd` con `read_plan` y `extract_verified`,
   verificarlo íntegramente y publicar su raíz como root:root `0755`.
   Usar el manifiesto propio de `7fa91a8832dd` para esa identidad histórica.
3. Restaurar el `mtime` registrado de cada ruta y sincronizar archivos y
   directorios de staging. Publicar cada ruta por separado con
   `renameat2(RENAME_NOREPLACE)` y sincronizar su directorio padre. Registrar
   el resultado por ruta. Si se interrumpe, comprobar qué rutas quedaron
   publicadas y verificar sus bytes antes de reanudar; una discrepancia
   exige conciliación. Mantener `current`, los servicios y el ledger activos.
4. Verificar bytes, árbol, modos y propietarios en las tres rutas finales.
   Comparar `deployment_status`, estados de los intentos, `reference_groups`
   y `archive_records` con el punto de partida. Conservar las identidades de
   los recibos y la barrera contra repetir operaciones.

### Retirada efectiva y cierre del primer lote

El 2026-11-19 se retiraron las tres rutas autorizadas. El procedimiento tomó
los locks del receptor y de instalación, volvió a verificar íntegramente
los árboles `7fa91a8832dd` y `6b5408fb0905` y registró una intención
durable antes de separar las rutas. Validó la salud del despliegue antes y
después de la purga local. El ZIP original `14470210559.zip` conservó su
ruta en `archived-incoming` y su SHA-256 completo.

El espacio disponible en `/dev/sda1` pasó de 80 248 958 976 a 81 415 507 968
bytes. La diferencia medida fue **1 166 548 992 bytes (1,09 GiB)**. La lectura
independiente de las 04:38 UTC confirmó 35 % de ocupación, HTTP 200 por HTTPS,
API y worker activos con los mismos PID, y `deployment_ready` con
`blocked=false` para `backend-f769aa5945f0-35e74b20452c`. El intento
`14cfa1a82506dd4f560360dd325f5dd9` seguía completo y las verificaciones
de conciliación, 16 registros de archivo y 25 grupos de referencias pasaron.

Las pruebas aisladas del ejecutor comprobaron la reposición de las tres
rutas ante un fallo simulado posterior a la purga, incluso con un error al
registrar una etapa de la reversión. La ejecución real terminó con los
controles en verde. Se invalidó el ticket `sudo` y se cerró la sesión.
El recibo root queda en `/var/lib/nodia-updates/ops05-batch01-14cfa1a82506dd4f560360dd325f5dd9`.
El resultado consolidado está en `output/production/ops-05-first-batch-apply-2026-11-19.json`.

El cierre cubre el primer lote. Quedan por decidir siete directorios y 30
archivos secundarios, unos 10,75 GiB brutos según el inventario, junto con
la política permanente de retención y custodia.

### Política permanente de retención de despliegues

La revisión es operativa y por lotes. La edad y la presión de disco sirven
para ordenar candidatos. Antes de cualquier retirada, comprobar que el
objeto pueda reconstruirse en su identidad exacta y que los lectores del
estado y la conciliación conserven su resultado.

| Objeto | Retención y criterio de retirada |
| --- | --- |
| Releases protegidos | Conservar localmente el activo, los releases usados por servicios o scripts de recuperación y dos árboles anteriores distintos con compatibilidad de esquema comprobada. Conservar las dos referencias recientes de 58 y 57 migraciones mientras se valida esa compatibilidad. Proteger los releases exigidos por intentos abiertos, fallidos o inciertos y por evidencias activas de conciliación. |
| Releases históricos | Revisar duplicados de árbol una vez cerrado su intento y verificada la reconstrucción desde el ZIP de esa identidad. Mantener un árbol equivalente comprobado. Para otros releases históricos, revisar a partir de 30 días de cierre confirmado, preservando las referencias protegidas y el original recuperable. |
| ZIP y tar secundarios en `attempts` | Retirar por lote únicamente copias de intentos completos sin protecciones activas, cotejadas por SHA-256 con el ZIP original y su tar. Conservar íntegros los directorios y metadatos de los intentos. |
| ZIP originales | Conservar el original de cada release protegido mientras dure su protección y el de cada release histórico durante al menos 90 días desde su cierre. Con los lectores actuales, mantener todos los ZIP indexados en su ruta registrada. El traslado o la caducidad requiere un lector compatible, un recibo por identidad y un ensayo aislado de los nuevos estados. |
| Diagnósticos voluminosos | Mantener 30 días locales desde el cierre verificado. Luego pueden trasladarse a custodia privada y cifrada hasta completar al menos 90 días desde el cierre. Conservar el diagnóstico mientras exista una investigación o un lector que lo necesite. Si falta fecha de cierre verificable o custodia comprobada, mantenerlo. |
| Estado y evidencia | Conservar estados, intents, recibos, manifiestos y hashes consumidos por conciliación, procedencia o control de reintentos. Los backups, credenciales, perfiles y datos de aplicación se rigen por sus propias políticas. |

La custodia externa deberá permitir recuperar el ZIP byte por byte, cotejar
su SHA-256 y procedencia y comprobar el recorrido de recuperación antes de
liberar la copia local. El archivador instalado exige hoy ruta, tamaño y
modo exactos y ausencia de ZIP o parcial en la ruta de entrada. Su índice
debe seguir siendo válido. [Lector del índice](../../ops/production/archive-completed-backend-upload.py#L221).
La retención de 14 días configurada en esta rama
para Server en Actions tiene un alcance distinto. El gate de migración de
esta rama exige el ZIP oficial vigente del intento de CI, aunque haya una
copia verificada en el VPS.

Revisar tras cada intervención y en el mantenimiento mensual el espacio
por filesystem, los inodos, el crecimiento de `attempts` y el volumen
archivado. Usar 70 % de ocupación como aviso y 85 % como revisión prioritaria.
Revisar la
[cuota de recepción activa](#ops-05--cuota-de-recepción-activa--2026-12-20)
y el límite de 1 000 registros del índice de archivo o referencias por carpeta
cuando corresponda al operador que se vaya a ejecutar. Cada lote reserva
espacio para reconstruir sus rutas y el margen de 2 GiB del actualizador en
el filesystem correspondiente.

En una ejecución autorizada, validar rutas canónicas, propietarios,
modos, identidad y hashes, montajes, ficheros en uso, espacio y referencias
bajo los locks de receptor e instalación en ese orden. Registrar la
intención antes de separar rutas, cotejar HTTPS, API, worker, conciliación
e índice antes y después, medir la diferencia disponible y guardar el
recibo. Si falla una comprobación, reconstruir las rutas exactas y conciliar
el intento antes de reanudar. Esta política queda definida para aplicación
operativa por lotes y deja pendiente el soporte de custodia externa.

### Segundo lote preparado

Se selecciona `backend-dd01e211e63b-6422a361f0c7` porque su ZIP ya se restauró
en laboratorio y comparte árbol con `backend-fc6ab21980a6-6422a361f0c7`.
La lectura del VPS del 2026-11-19 cotejó los manifiestos propios de ambos y
el digest completo de árbol. El gateway estaba listo y el último inventario
privilegiado sólo registra referencias de intentos completos a `dd01e211e63b`.

| Ruta candidata | Bytes asignados según inventario |
| --- | ---: |
| `/opt/nodia/releases/backend-dd01e211e63b-6422a361f0c7` | 738 586 624 |
| `/var/lib/nodia-updates/attempts/72b02b8185a6681b95382e89d407a6cf/14455433430.zip` | 216 981 504 |
| `/var/lib/nodia-updates/attempts/72b02b8185a6681b95382e89d407a6cf/backend-dd01e211e63b-6422a361f0c7.tar.gz` | 211 013 632 |

El lote suma 1 166 581 760 bytes brutos (1,09 GiB). Conservar el ZIP original
en `archived-incoming/server-44363040565-1/14455433430.zip`, SHA-256
`4904a89ff8c8adf0d78dd793a60e9308d5110b7838a4219dda154f8d57015c9a`,
el árbol alternativo, su original `14460364209.zip` y los metadatos de ambos
intentos. El tar recuperable tiene SHA-256
`24b0277797329d04ae040f99191f1622c6a1a50c1bc8053712890982ef8a2fab`.
El plan de reversión del primer lote se aplica a las tres rutas exactas de
`dd01e211e63b`, con su manifiesto, permisos y `mtime` del próximo cotejo
privilegiado. Tras el lote 2 quedarían seis directorios y 28 archivos
secundarios en revisión, con 9,66 GiB brutos.

En Docker se simuló la ausencia de las tres rutas del lote y se reconstruyeron
desde `14455433430.zip`. El ensayo verificó 25 084 entradas del manifiesto,
el equivalente obtenido de su propio ZIP, permisos, hashes y rechazo de un
destino ocupado. El VPS se consultó en modo lectura. El lote queda preparado
para un cotejo privilegiado bajo locks antes de una ejecución autorizada.
La lista del lote 2 se guardó en
`output/production/ops-05-second-batch-plan-2026-11-19.json` con los hashes,
los 14 grupos que quedarían pendientes y el recibo local del ensayo.

### Retirada efectiva y cierre del segundo lote

El 2026-11-19 se retiraron las tres rutas autorizadas de `dd01e211e63b`.
Bajo los locks del receptor y de instalación se volvieron a comprobar los
árboles de `dd01e211e63b` y `fc6ab21980a6`, los SHA-256 y las referencias
completas de ambos originales. El ZIP `14455433430.zip` conservó su ruta
en `archived-incoming` y su SHA-256. El tar y ZIP retirados del intento
eran copias secundarias. El ejecutor comprobó la salud antes y después
de la purga y conservó los estados y recibos del despliegue.

El espacio disponible pasó de 81 415 102 464 a 82 581 639 168 bytes. La
diferencia medida fue **1 166 536 704 bytes (1,09 GiB)**. A las 04:52 UTC,
la comprobación independiente registró HTTP 200 por HTTPS, API y worker
activos con los mismos PID y el gateway `deployment_ready` con
`blocked=false`. El release activo seguía siendo `f769aa5945f0`. El intento
`72b02b8185a6681b95382e89d407a6cf` conservó su estado completo y su barrera
contra reintentos. Pasaron el índice de 16 registros de archivo y los
25 grupos de referencias.

El ensayo aislado del ejecutor comprobó la reversión de las tres rutas ante
un fallo simulado posterior a la purga, incluso con un error de registro.
La ejecución real completó las comprobaciones. Se invalidó `sudo` y se
cerró la sesión. El recibo root queda en
`/var/lib/nodia-updates/ops05-batch02-72b02b8185a6681b95382e89d407a6cf`.
El resultado consolidado está en `output/production/ops-05-second-batch-apply-2026-11-19.json`.

Quedan seis directorios y 28 archivos secundarios agrupados en 14 intentos
para revisión. Su tamaño de inventario es de 9,66 GiB brutos. El soporte de
custodia externa de originales conserva su alcance pendiente.

### Revisión de los 14 grupos y tercer lote

El 2026-11-19 se auditaron en modo lectura los 14 grupos del inventario
posterior al lote 2. Se cotejaron por SHA-256 los 14 ZIP originales, sus
14 ZIP secundarios y los 14 tar de los intentos contra el contenido de
cada original. Las referencias de los grupos corresponden a intentos,
solicitudes y envíos completos. Los validadores confirmaron los 16 registros
del índice de archivo y los 25 grupos del receptor. En los seis directorios
candidatos se cotejó la identidad de árbol declarada en los manifiestos con
la versión que se conservaría. El cotejo integral de archivos se hizo para
el par del lote 3 y se repetirá para los otros pares al preparar sus lotes.

Once originales están indexados en `archived-incoming`. Los de
`6ba2afb7d258`, `dcd9758dee67` y `e1cb012267a5` siguen en `incoming`,
con sus hashes y referencias verificados. Esos grupos quedan para una
revisión posterior de su ruta de custodia. El inventario contó
82 581 426 176 bytes disponibles. El release activo era
`backend-f769aa5945f0-35e74b20452c` y el receptor confirmó que la
conciliación seguía habilitada.

El lote 3 reúne tres rutas de un solo intento completo. Los árboles
instalados de `bb83fd262a10` y `307ffbccc510` pasaron el cotejo de
24 560 entradas cada uno contra sus respectivos manifiestos. Ambos
comparten el SHA-256 de árbol
`3b25a0834e0fd9c571c125f502fa25dcca3a5350418aa96d6f06eddd1fe3b6b4`.
El estado del despliegue y las referencias se mantuvieron estables durante
la lectura.

| Ruta candidata | Bytes asignados |
| --- | ---: |
| `/opt/nodia/releases/backend-bb83fd262a10-3b25a0834e0f` | 733 552 640 |
| `/var/lib/nodia-updates/attempts/017edb5724bd1f86c6835130c7cc97cd/14123834136.zip` | 215 990 272 |
| `/var/lib/nodia-updates/attempts/017edb5724bd1f86c6835130c7cc97cd/backend-bb83fd262a10-3b25a0834e0f.tar.gz` | 210 137 088 |

El total de inventario es **1 159 680 000 bytes (1,08 GiB)**. Se conservan
el árbol equivalente `backend-307ffbccc510-3b25a0834e0f`, ambos originales
en sus rutas de custodia y los estados y recibos de los intentos.

| Original conservado | SHA-256 |
| --- | --- |
| `/var/lib/nodia-updates/archived-incoming/server-43620970891-1/14123834136.zip` | `a64e0dba707443fecc5d2c55226d457b195bf1120e6f647173c9a6a5dbdb3db7` |
| `/var/lib/nodia-updates/archived-incoming/server-43628466598-1/14127640136.zip` | `baf3806dd0fb74b97818b24fe020450b0962d9ddcc30eaea2a54f2e802400723` |

La reversión usa el original `14123834136.zip` y el
[procedimiento del primer lote](#reversión-del-lote). Si falla un control
tras la retirada, se mantienen los locks y se reconstruyen las tres rutas
desde el ZIP en directorios temporales privados del filesystem de destino.
Se cotejan el SHA-256 del tar
`d5e0e1b45798fa647990d390d19e11db92c5e975ed65d81148c3362c5620e9d6`,
el manifiesto
`871a0786caa6d91af252903303bc2991071b570170addcde9a9f433bba68da92`,
el árbol, los propietarios, los modos y las marcas de tiempo registradas
al ejecutar. La publicación rechaza destinos ocupados. Después se vuelven
a comprobar el gateway, HTTPS, API, worker, conciliación y sus referencias.

Un contenedor Docker local sin red reconstruyó las tres rutas a partir
del original exacto y comprobó sus hashes, las 24 560 entradas, los
propietarios, los modos y el rechazo de un destino ocupado. También
reconstruyó el equivalente desde su propio original. El VPS se consultó
en modo lectura para todo el lote y la sesión `sudo` se cerró. El
informe consolidado está en
`output/production/ops-05-third-batch-plan-2026-11-19.json`.

El lote queda preparado para autorización y cotejo bajo los locks del
receptor y de instalación. Tras retirarlo quedarían 13 grupos, con cinco
directorios y 26 archivos secundarios (8,58 GiB brutos). Sigue pendiente
el soporte de custodia externa.

### Retirada efectiva y cierre del tercer lote

El 2026-11-19 se retiraron las tres rutas autorizadas de `bb83fd262a10`.
Bajo los locks del receptor y de instalación se cotejaron las rutas, los
dos árboles instalados, los hashes y las referencias completas. El ZIP
original `14123834136.zip` conservó su ruta en `archived-incoming` y su
SHA-256 completo. También se volvió a verificar por SHA-256 el original
del equivalente `307ffbccc510`.

En `/dev/sda1` el espacio disponible pasó de 82 580 885 504 a
83 740 516 352 bytes. Se liberaron **1 159 630 848 bytes (1,08 GiB)**.
La verificación de cierre registró HTTP 200, los mismos PID de API y
worker, el mismo release activo y `deployment_ready` con `blocked=false`.
El intento `017edb5724bd1f86c6835130c7cc97cd` conservó su estado completo y
su barrera contra reintentos. Pasaron los 16 registros del índice de
archivo y los 25 grupos de referencias. La lectura posterior del VPS
marcó 33 % de ocupación.

La primera sonda Python de Windows informó un error de certificado.
Se verificó HTTPS con validación TLS activa desde Windows, WSL y el VPS
y las tres sondas devolvieron HTTP 200. El certificado presentado estaba
vigente hasta el 2026-11-25 a las 10:30:58 UTC.

El ensayo del ejecutor comprobó la reposición de las tres rutas desde el
ZIP ante un fallo posterior a la purga y desde cuarentena ante un fallo
del ZIP detectado antes de purgar. La ejecución real completó los
controles y se cerró la sesión `sudo`. El recibo root está en
`/var/lib/nodia-updates/ops05-batch03-017edb5724bd1f86c6835130c7cc97cd`.
El resultado consolidado está en
`output/production/ops-05-third-batch-apply-2026-11-19.json`.

Quedan 13 grupos para preparar por tandas, con cinco directorios y
26 copias secundarias que ocupan 8,58 GiB brutos. El soporte de custodia
externa sigue pendiente.

### Revisión de los 13 grupos y cuarto lote

El 2026-11-19 se cotejaron por SHA-256 los 13 ZIP originales y las 26
copias de intentos completos, 13 ZIP y 13 tar. Pasaron los 16 registros
del índice de archivo y los 25 grupos de referencias del receptor. Diez
originales están en `archived-incoming`. Los de `6ba2afb7d258`,
`dcd9758dee67` y `e1cb012267a5` siguen en `incoming` y quedan para
una revisión posterior de custodia. El release activo seguía siendo
`backend-f769aa5945f0-35e74b20452c` y la conciliación estaba habilitada.

El lote 4 reúne las tres rutas de `3beeedbcbf10`. El árbol instalado y su
equivalente `e2c2eca346a2` pasaron el cotejo integral de 24 572 entradas
contra sus respectivos manifiestos y comparten el SHA-256 de árbol
`d096d1b33274812cc54b83bf0090d222476a7fe6f5b77d2406c7f97680495979`.
En los demás candidatos con directorio se cotejó la identidad de árbol
declarada. El cotejo integral queda para el lote de cada candidato.

| Ruta candidata | Bytes asignados |
| --- | ---: |
| `/opt/nodia/releases/backend-3beeedbcbf10-d096d1b33274` | 733 609 984 |
| `/var/lib/nodia-updates/attempts/08d60166afc4130b789db202ff298630/14140049857.zip` | 215 986 176 |
| `/var/lib/nodia-updates/attempts/08d60166afc4130b789db202ff298630/backend-3beeedbcbf10-d096d1b33274.tar.gz` | 210 132 992 |

Las tres rutas ocupan **1 159 729 152 bytes (1,08 GiB)**. Se preservan el
árbol equivalente, ambos originales en sus rutas de custodia y los estados
y recibos. Las referencias a la versión candidata pertenecen a intentos,
solicitudes y envíos completos.

| Original conservado | SHA-256 |
| --- | --- |
| `/var/lib/nodia-updates/archived-incoming/server-43662589149-1/14140049857.zip` | `094ff3278e1bce03efd139f18071464ebfee1757a203111c7dbb3c5316e06c7b` |
| `/var/lib/nodia-updates/archived-incoming/server-43692516659-1/14153775349.zip` | `9a9059bad83c1a36a9e1612fc9510810c9083a42d39c876d943a413b76039d51` |

La [reversión](#reversión-del-lote) repone las tres rutas desde cuarentena
si siguen íntegras allí, o las reconstruye desde `14140049857.zip` si ya
se purgaron. Mantiene los locks y comprueba rutas, propietarios, modos,
marcas de tiempo registradas al ejecutar, referencias y salud antes de
cerrar. El tar recuperable tiene SHA-256
`5182feb2e93095b72c2535c2c9cf28e9670e1a0b19d46e5b5869fa048c0b5f01`.

Docker local sin red reconstruyó las tres rutas desde el ZIP original,
verificó las 24 572 entradas, los hashes, los propietarios y los modos,
y rechazó un destino ocupado. También reconstruyó el equivalente desde
su propio original. La revisión del VPS fue de solo lectura y la sesión
`sudo` se cerró. El informe consolidado está en
`output/production/ops-05-fourth-batch-plan-2026-11-19.json`.

El lote queda preparado para autorización y revalidación bajo los locks
del receptor y de instalación. Tras retirarlo quedarían 12 grupos, con
cuatro directorios y 24 copias secundarias (7,50 GiB brutos). El soporte
de custodia externa sigue pendiente.

### Retirada efectiva y cierre del cuarto lote

El 2026-11-19 se retiraron las tres rutas autorizadas de `3beeedbcbf10`.
Bajo los locks del receptor y de instalación se revalidaron las rutas,
los hashes, los dos árboles instalados y las referencias de los intentos
completos. El ZIP original `14140049857.zip` conservó su ruta en
`archived-incoming` y su SHA-256. También se verificó por SHA-256 el ZIP
del equivalente `e2c2eca346a2`, cuyo árbol se conservó instalado.

En `/dev/sda1` el espacio disponible pasó de 83 739 942 912 a
84 899 622 912 bytes. Se liberaron **1 159 680 000 bytes (1,08 GiB)** y el
disco quedó al 32 % de ocupación. A las 05:25 UTC, la comprobación externa
confirmó HTTP 200 por HTTPS, los mismos PID de API y worker y el receptor
`deployment_ready` con `blocked=false`. El release activo seguía siendo
`backend-f769aa5945f0-35e74b20452c`. El intento
`08d60166afc4130b789db202ff298630` mantuvo el estado completo y la barrera
contra reintentos. Pasaron los 16 registros del índice de archivo y los
25 grupos de referencias.

El ensayo del ejecutor comprobó la reposición desde cuarentena ante un
fallo detectado antes de purgar y desde el ZIP original después de
purgar. La ejecución real completó los controles y la reversión no se
activó. Se invalidó `sudo` y se cerró la sesión. El recibo root queda en
`/var/lib/nodia-updates/ops05-batch04-08d60166afc4130b789db202ff298630`.
El informe consolidado está en
`output/production/ops-05-fourth-batch-apply-2026-11-19.json`.

Quedan 12 grupos para preparar por tandas, con cuatro directorios y
24 copias secundarias (7,50 GiB brutos). El soporte de custodia externa
sigue pendiente.

### Revisión de los 12 grupos y quinto lote

El 2026-11-19 se cotejaron en modo lectura los 12 ZIP originales y las
24 copias secundarias por SHA-256. Las referencias de estos grupos
corresponden a intentos, solicitudes y envíos completos. Pasaron los
16 registros del índice de archivo y los 25 grupos de referencias del
receptor. Nueve originales están en `archived-incoming`. Los de
`6ba2afb7d258`, `dcd9758dee67` y `e1cb012267a5` permanecen en
`incoming` para la revisión de custodia. El release activo seguía siendo
`backend-f769aa5945f0-35e74b20452c` y la conciliación estaba habilitada.

El lote 5 reúne tres rutas de `20baee851cc3`. El árbol instalado y su
equivalente `95b6189303df` pasaron el cotejo integral de 24 572 entradas
cada uno con sus respectivos manifiestos. Ambos comparten el SHA-256 de
árbol `c01d5047410c7288a7d3fa47db35876ef7ebbd3d0c6bb94acdf51633a38f882d`.
En los demás candidatos con directorio se cotejó la identidad de árbol
declarada. El cotejo integral queda para el lote de cada candidato.

| Ruta candidata | Bytes asignados |
| --- | ---: |
| `/opt/nodia/releases/backend-20baee851cc3-c01d5047410c` | 733 605 888 |
| `/var/lib/nodia-updates/attempts/668b168d7c4cf659a7dd9fc9aeccebc4/14179749992.zip` | 215 986 176 |
| `/var/lib/nodia-updates/attempts/668b168d7c4cf659a7dd9fc9aeccebc4/backend-20baee851cc3-c01d5047410c.tar.gz` | 210 128 896 |

Las tres rutas ocupan **1 159 720 960 bytes (1,08 GiB)**. Se preservan
el árbol equivalente, ambos originales y los estados y recibos de
los intentos. Las cinco referencias encontradas para la versión candidata
pertenecen a intentos completos.

| Original conservado | SHA-256 |
| --- | --- |
| `/var/lib/nodia-updates/archived-incoming/server-43760491504-1/14179749992.zip` | `1f2bbfdb3ec938130badbc9cd87766ec19aea7bbd94711c4de1a8ef66fbf751e` |
| `/var/lib/nodia-updates/archived-incoming/server-43878077045-1/14231846639.zip` | `96c25b730234cc2397048710453e9c20f37873d2d48dd1e8382fbb6f051260b7` |

La [reversión](#reversión-del-lote) mantiene los locks del receptor y de
instalación. Repone las tres rutas desde cuarentena si siguen íntegras,
o las reconstruye desde `14179749992.zip` si ya se purgaron. Verifica
los hashes, el árbol, los propietarios, los modos y las marcas de tiempo
registradas al ejecutar. La publicación rechaza destinos ocupados y el
cierre vuelve a comprobar servicios, conciliación y referencias. El tar
recuperable tiene SHA-256
`057a6d94386178e4ae7029dc3e6570f588a1b6d4244baa0796b633d2c330880f`.

Docker local sin red reconstruyó las tres rutas desde el ZIP original y
el equivalente desde su propio ZIP. Verificó los hashes, propietarios,
modos y las 24 572 entradas de ambos manifiestos, y rechazó un destino
ocupado. Las rutas del VPS siguen en sus ubicaciones y la sesión `sudo`
se cerró. El informe consolidado está en
`output/production/ops-05-fifth-batch-plan-2026-11-19.json`.

El lote queda preparado para autorización y revalidación bajo los locks.
Tras retirarlo quedarían 11 grupos, con tres directorios y 22 copias
secundarias (6,42 GiB brutos). El soporte de custodia externa sigue
pendiente.

### Retirada efectiva y cierre del quinto lote

El 2026-11-19 se retiraron las tres rutas autorizadas de `20baee851cc3`.
Bajo los locks del receptor y de instalación se revalidaron las rutas,
los hashes, ambos árboles instalados y las cinco referencias de intentos
completos. El ZIP original `14179749992.zip` conservó su ruta en
`archived-incoming` y su SHA-256. Se preservó el árbol instalado
`95b6189303df` y se volvió a cotejar el SHA-256 de su ZIP original.

En `/dev/sda1` el espacio disponible pasó de 84 899 106 816 a
86 058 786 816 bytes. Se liberaron **1 159 680 000 bytes (1,08 GiB)** y el
disco quedó al 31 % de ocupación. A las 05:35 UTC, la comprobación externa
confirmó HTTP 200 por HTTPS, los mismos PID de API y worker, el release
activo `backend-f769aa5945f0-35e74b20452c` y el receptor
`deployment_ready` con `blocked=false`. El intento
`668b168d7c4cf659a7dd9fc9aeccebc4` mantuvo su estado completo y la barrera
contra reintentos. Pasaron los 16 registros del índice de archivo y los
25 grupos de referencias.

En Docker se probó la reversión desde cuarentena y desde el ZIP original
tras una purga simulada. La ejecución real completó los controles sin
activar la reversión. Se invalidó `sudo` y se cerró la sesión. El recibo
root queda en `/var/lib/nodia-updates/ops05-batch05-668b168d7c4cf659a7dd9fc9aeccebc4`.
El informe consolidado está en
`output/production/ops-05-fifth-batch-apply-2026-11-19.json`.

Quedan 11 grupos para preparar por tandas, con tres directorios y
22 copias secundarias (6,42 GiB brutos). El soporte de custodia externa
sigue pendiente.

### Lista única para los 11 grupos restantes

El 2026-11-19 se revalidaron en el VPS las 25 rutas del inventario posterior
al lote 5. El alcance reúne tres directorios de releases y 22 archivos
secundarios en 11 intentos completos. Ocupan **6 892 990 464 bytes
(6,42 GiB)**. Se cotejaron los SHA-256 de los 11 ZIP originales y de las
22 copias, las referencias completas y los tres árboles candidatos con
sus dos equivalentes. Pasaron los 16 registros del índice de archivo y
los 25 grupos de referencias del receptor. La conciliación siguió habilitada.

Ocho originales están en `archived-incoming`. Se incluyen las rutas
secundarias de los tres intentos con original en `incoming` tras
comprobar que cada ZIP canónico es único, conserva su SHA-256 y carece
de un parcial o de una transición de archivo pendiente. Los 11 originales
se conservan en su ruta canónica. Un cambio de ruta antes de la retirada
detiene el grupo para revalidar la custodia.

Los grupos con directorio `0f69d505f282`, `174c2ca5a1e7` y
`6ba2afb7d258` preceden a los grupos de copias secundarias. Así, los
tar de los equivalentes siguen disponibles para el cotejo inicial.
Se conservan los árboles instalados de `dcd9758dee67` y `95b6189303df`,
los releases protegidos y los estados y recibos de todos los intentos.

Una autorización cubre la lista exacta. La ejecución avanza por grupo en
la misma sesión, con locks de receptor e instalación en ese orden. Entre
grupos se comprueban el ZIP original, el espacio recuperado, la API, el
worker y la conciliación. Si falla un control tras separar rutas, se
repone el grupo afectado desde cuarentena o desde su original verificado
y se detiene la tanda.

El ensayo local en Docker sin red repuso las 25 rutas desde los ZIP
originales, validó los hashes, propietarios y modos y rechazó los 25
destinos ocupados. Reconstruyó y cotejó también ambos árboles equivalentes.
El VPS se usó en modo lectura. La sesión de trabajo queda abierta para
una sola autorización.

La lista exacta está en
`output/production/ops-05-remaining-11-authorization-2026-11-19.md`
y el informe verificable en el JSON del mismo nombre. La huella SHA-256
del alcance ordenado es
`2ecfd1a8e9c8f4dd5605371fb1778fc3f9982b9d8578f49df155c139b24f6d54`.
La custodia externa permanente sigue pendiente.

### Retirada en bloque y cierre del inventario de OPS-05

El 2026-11-19 se completó en una sola sesión la retirada autorizada de las
25 rutas de los 11 grupos. Cada grupo revalidó sus rutas, hashes y
referencias bajo los locks del receptor y de instalación, en ese orden.
Se conservaron los 11 ZIP originales en sus rutas canónicas y los dos
árboles equivalentes. Cada grupo registró espacio recuperado, HTTP 200
por HTTPS, los mismos PID de API y worker y la conciliación habilitada.
Los 16 registros del índice y los 25 grupos de referencias siguieron
válidos con el mismo release activo.

En `/dev/sda1` el espacio disponible pasó de 86 039 830 528 a
92 932 235 264 bytes. El aumento neto fue de **6 892 404 736 bytes
(6,42 GiB)**. La suma de las mediciones por grupo fue 6 892 580 864 bytes.
La comprobación externa confirmó el disco al 25 % de ocupación, la API
respondiendo por HTTPS y el receptor `deployment_ready` con `blocked=false`.

El ejecutor superó siete pruebas aisladas, incluidas la restauración
después de purgar y la detención de la tanda ante un fallo. En producción
completó todos los controles y la reversión quedó en reserva. Una consulta
SSH de seguimiento agotó su espera y se retomó por el mismo identificador.
Se invalidó `sudo` y se cerró la sesión al terminar. Los recibos
privilegiados por intento están en `/var/lib/nodia-updates/ops05-bulk11-<intento>`.
El resultado por grupo quedó en
`output/production/ops-05-remaining-11-apply-2026-11-19.md` y en el JSON
del mismo nombre.

El inventario de candidatos queda cerrado. Sigue pendiente implementar y
ensayar la custodia externa permanente de ZIP originales.

### Custodia cifrada y restauración aislada

El 2026-11-19 se creó una copia cifrada fuera del VPS con **19 ZIP**
en almacenamiento privado del PC del operador. Se cotejaron 18 copias
existentes con recibos del VPS. El ZIP del release activo
`backend-f769aa5945f0-35e74b20452c` se descargó del artefacto oficial
`14492927226` de Actions. Coincidió byte por byte con el SHA-256
registrado en el VPS. El último inventario del servidor registraba
25 ZIP físicos. Quedan seis por cotejar o copiar y clasificar en una
lectura privilegiada actual.

El [helper de custodia](../../ops/production/release-zip-custody.py)
cifra cada ZIP original con una identidad X25519 dedicada en formato age
v1. El catálogo registra identidad de CI, tamaños y SHA-256 del ZIP,
cifrado, TAR, manifiesto y árbol. Se guarda la huella del catálogo por
separado. La restauración coteja la huella, descifra en un destino temporal
privado, comprueba procedencia y hashes y publica sin sobrescribir.
La clave se generó con acceso exclusivo del operador, en un directorio
separado del de los cifrados. Su segunda copia independiente queda
pendiente. [Formato age v1](https://age-encryption.org/v1).

Docker sin red recuperó los **19 ZIP** byte por byte y reconstruyó los
árboles completos de tres releases, incluido el activo del inventario.
Rechazó una clave ajena, un cifrado alterado, una huella incorrecta del
catálogo y un destino ocupado. El ensayo usó sólo el almacenamiento del
PC y archivos temporales en el contenedor. El recibo está en
`output/production/ops-05-external-custody-rehearsal-2026-11-19.json`.

El operador eligió Cloudflare R2. Se creó el bucket dedicado
`nodia-ops05-release-custody` en clase Standard y se verificaron la URL
pública deshabilitada y la ausencia de dominios conectados. El proceso
usa Wrangler autenticado, coteja por descarga los cifrados y conserva
la huella del catálogo aparte. Se publicaron 19 cifrados y dos
catálogos. Cada objeto se leyó de R2 y se cotejó por SHA-256. El ensayo
aislado partió de esos bytes descargados, recuperó los 19 ZIP exactos
y reconstruyó tres releases completos, incluido el activo del
inventario. El recibo está en
`output/production/ops-05-r2-custody-2026-11-19.json`.

En el primer tramo quedaron seis ZIP del inventario por cotejar o
copiar desde el VPS y verificar desde R2.
[Buckets privados](https://developers.cloudflare.com/r2/buckets/public-buckets/),
[retención de objetos](https://developers.cloudflare.com/r2/buckets/bucket-locks/).

Los originales del VPS permanecen en sus ubicaciones. Cualquier traslado
posterior requiere adaptar y ensayar el lector del índice de archivo y los
consumidores de recuperación para esa transición, además de autorización.
[Procedimiento de custodia](../../ops/production/README.md#custodia-de-zip-originales-de-despliegue).

### Custodia en R2 verificada para los 25 ZIP

El 2026-11-19 se copiaron en modo lectura los seis ZIP restantes desde
sus rutas canónicas en el VPS. Los seis coincidieron por tamaño y
SHA-256 con sus recibos independientes. El inventario siguió estable,
con 25 ZIP, cero archivos parciales, 16 registros del índice de
archivo y 25 grupos de referencias. Dos ZIP corresponden a
despliegues completos y cuatro a intentos fallidos. Sus estados
operativos se conservaron.

Se publicaron los seis ZIP cifrados y su catálogo en
`nodia-ops05-release-custody`. La descarga autenticada cotejó el
SHA-256 de los seis cifrados. En Docker sin red se recuperaron los
seis ZIP byte por byte y se reconstruyeron los árboles completos de
`d4345ea90eb9` (24 898 entradas) y `8017dbc63189` (25 084 entradas).
El ensayo rechazó una identidad ajena, un cifrado alterado, un pin de
catálogo incorrecto y un destino ocupado.

Los **25 ZIP del inventario** quedaron cifrados en el bucket privado y
restaurados byte por byte en Docker. Se verificaron cinco árboles de
release en total. La huella del último catálogo es
`04195ef483506513e07c79d8ca8f97552b82c14eac2a819332cbeb602689de87`.
El recibo consolidado está en
`output/production/ops-05-r2-custody-complete-2026-11-19.json`.

Los originales del VPS conservan sus ubicaciones. Cualquier traslado
exige adaptar y ensayar los lectores dependientes de las rutas locales.

### Bloqueo de objetos de custodia en R2

El 2026-11-19 se habilitó la regla `ops05-release-custody-90d` en el
bucket `nodia-ops05-release-custody`. Protege contra borrado y
sobrescritura los objetos de `ops05/v1/` durante 90 días por edad del
objeto. La regla cubre los objetos existentes y las cargas futuras
bajo ese prefijo. Al vencer el bloqueo se sigue aplicando la política
de conservación de OPS-05. La configuración vigente sólo aborta
cargas multipart incompletas y carece de caducidad automática para
los objetos publicados. [Bloqueo de buckets de R2](https://developers.cloudflare.com/r2/buckets/bucket-locks/).

Se comprobó mediante lectura de Cloudflare que la regla estuviera
activa, la URL pública deshabilitada y la lista de dominios vacía.
Se descargaron los tres catálogos y se cotejó su SHA-256 y la cobertura
del prefijo para los 25 cifrados. También se descargó y verificó el
cifrado del release activo del inventario después del cambio.
El recibo quedó en `output/production/ops-05-r2-lock-2026-11-19.json`.

### Segunda copia de la clave de custodia

El 2026-11-19 el operador cifró una copia de la identidad de OPS-05 con
una frase secreta mediante `age`. Con su autorización se publicó el
archivo cifrado y una nota de recuperación en `Nodia/OPS-05/` de su
bóveda privada de Obsidian en GitHub. La frase secreta se introduce en
la terminal del operador y se conserva por separado.

Se descargaron ambos archivos desde GitHub en un repositorio aislado.
El SHA-256 de la copia cifrada coincide con el de la publicación. En
Docker sin red, esa copia de GitHub descifró el ZIP `14492927226`,
descargado de R2 después del bloqueo de 90 días. El ZIP restaurado
coincidió byte por byte con el original según su SHA-256 y Docker
verificó las 25 001 entradas del árbol del release
`backend-f769aa5945f0-35e74b20452c`. La identidad descifrada se pasó al
contenedor por una tubería. El recibo consolidado está en
`output/production/ops-05-obsidian-key-restoration-2026-11-19.json`.

Queda cerrado el alcance de OPS-05 para la retirada del inventario
verificado, la política operativa de retención y la custodia externa
de los 25 ZIP. Los originales conservan sus rutas en el VPS. Un futuro
traslado requiere adaptar y ensayar los lectores que dependen de esas
rutas.

## Preflight de Redis en la promoción OCR — 2026-12-17

El [CD de `538ee0b23`](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49965421007)
falló en `preparing`. La consulta de la operación confirmó
`effects_started=false` y `migration_requested=false`. El VPS conservó
`788685114` con API y worker activos. El cliente llegó al preflight de Pages.
El diagnóstico privado identificó Redis después de que la lectura de PostgreSQL
validó TLS.

Con ioredis 6.2.0 y Redis 7 aislado, el probe abrió la conexión enviando
`HELLO 3` antes del `AUTH` explícito. El servidor respondió
`NOAUTH HELLO must be called with the client already authenticated` y el
cliente cerró la conexión. El probe requiere comprobar `AUTH` explícitamente
para rechazar también un servidor configurado sin contraseña.

El hotfix fija ioredis en `5.11.1`, la versión del paquete activo. En Redis 7
aislado, el mismo probe completó `AUTH` y `PING` con esa versión y rechazó
la contraseña incorrecta y el servidor sin contraseña. Se conservan el
historial del CD fallido y el verificador instalado. La actualización a
ioredis 6 requiere probar el probe con ambas versiones antes de promoverla.

## OPS-05 — Retención local de releases y rollback — 2026-12-19

Primera parte de la revisión de espacio. La
[política vigente](#política-permanente-de-retención-de-despliegues)
protege el release activo, dos árboles anteriores distintos con compatibilidad
comprobada y las referencias que aún exigen servicios, intentos o recuperación.
Esta evaluación documenta las opciones para reducir las copias locales.

| Releases instalados al cerrar un despliegue | Cómo se vuelve al release anterior | Condición operativa |
| --- | --- | --- |
| Activo y dos anteriores | Usar uno de los árboles locales ya verificados. | Opción vigente. Ambos anteriores deben servir con el esquema al que se quiere volver. |
| Activo y un anterior | Usar el último release que funcionó y quedó verificado. | Alternativa viable para un rollback de un paso. Depende de que ese único anterior funcione con el esquema que deja el despliegue nuevo. |
| Solo el activo | Restaurar el ZIP original del último release sano, verificarlo y extraer un árbol ejecutable antes de activarlo. | La recuperación incluye obtener el artefacto, comprobar su identidad y reconstruirlo. Requiere que el original esté accesible, espacio de trabajo y un tiempo de recuperación ensayado. |

Durante cada despliegue se conserva el release anterior hasta que se comprueben
API, worker y el cierre de la operación. Se protege también cualquier árbol que
siga referenciado por un intento abierto, incierto o por una conciliación. La
retención del árbol ejecutable y la custodia del ZIP se rigen por sus propios
criterios. La [restauración aislada de OPS-05](#ensayo-aislado-de-restauración-y-conciliación)
ya reconstruyó identidades históricas. Hay que repetir la prueba con el ZIP
exacto que se elija para la vuelta de este release.
En este inventario, cada uno de los tres releases con más migraciones asigna
unos 752 MiB. Ahorrar el espacio de un solo árbol agrega la reconstrucción
al recorrido de recuperación. El mayor ahorro está en los históricos que
queden fuera de las referencias protegidas.

### Compatibilidad con PostgreSQL

Volver al directorio anterior cambia el código. El ledger y los datos siguen
en el estado posterior a las migraciones aplicadas. La vuelta requiere una
intervención operativa. El CD conserva el estado del intento y exige
conciliación cuando hay efectos sin cierre.
[Flujo del actualizador](../../ops/production/backend_update.py#L592).

Antes de elegir el anterior, arrancar su API y worker en un entorno aislado
con el esquema posterior a la entrega y las migraciones desactivadas.
Comprobar salud, lecturas y escrituras representativas y registrar el resultado
y el tiempo de recuperación. Si el anterior exige volver también al esquema
previo, planificar aparte la recuperación de PostgreSQL y la preservación de
las escrituras posteriores al respaldo. Esa intervención requiere su propio
ensayo y autorización.

### Evidencia y siguiente lote

El inventario del 19 de diciembre midió 78 directorios y 54,22 GiB en
`/opt/nodia/releases`. El activo `backend-bdc2e6ed3c71-efa1f102051d` pesa
752 MiB y declara 136 migraciones. Los otros 77 manifiestos tienen inventarios
distintos. La igualdad de inventario sirve como filtro inicial. La compatibilidad
real exige la prueba de arranque y del comportamiento con ese esquema.

Se identificaron 11 directorios adicionales con digest de árbol repetido,
7,60 GiB brutos. Son el primer lote para revisión. Cotejar cada ruta con
`current`, servicios, intentos, conciliaciones e índice de archivo. Verificar
su ZIP de recuperación y el árbol equivalente que quedaría instalado antes
de autorizar la retirada. Medir los bytes efectivamente liberados y registrar
la salud y los recibos al cerrar el lote.

## OPS-05 — Plan para rollback compatible y retención acotada

Propuesta del 19 de diciembre. La
[decisión arquitectónica](../architecture/decisions/ADR-139-backend-schema-compatibility-and-release-retention.md)
liga el release a las migraciones que aplica y a la evidencia que autoriza
volver al código anterior. PostgreSQL sigue en su servicio externo. El objetivo
es un VPS con espacio acotado y una recuperación repetible, sin que cada
incidente dependa de reconstruir el procedimiento a mano.

El alcance de esta propuesta comprende la rotación de releases instalados,
el recibo de compatibilidad con PostgreSQL y la limpieza de copias secundarias
en intentos cerrados. Los ZIP originales permanecen bajo la política, la
ubicación y el índice vigentes.

### Identidad del release y del esquema

- El manifiesto de CI ya identifica el commit, el árbol de paquete y los
  archivos de migración. Usar ese inventario canónico para registrar en el
  intento de despliegue el artefacto oficial, la instancia de destino,
  las huellas del ledger antes y después, las migraciones aplicadas en orden
  y la referencia al respaldo. La referencia al respaldo incluye su punto de
  captura y el alcance comprobado de recuperación.
  [Validación del ledger](../../ops/production/update-backend-action.mjs#L94).
- El recibo de compatibilidad identifica el release candidato, el anterior
  y el esquema probado de la instancia de destino. El CD comprueba el ledger
  vivo y las invariantes de esquema relevantes. El historial de migraciones
  de PostgreSQL conserva su secuencia. Varios releases pueden compartir el
  mismo esquema, y detectar que un release es anterior no basta para decidir
  si admite ese esquema.
- El respaldo previo ya usa un dump cifrado y un checkpoint del journal.
  Verificar el alcance real de ese respaldo para los datos de aplicación,
  ensayar la restauración y medir cuánto tarda. Comprobar qué backups y
  recuperación a un punto en el tiempo ofrece la cuenta efectiva de PostgreSQL.
  El dump lógico y el journal actual tienen garantías distintas de un PITR
  comprobado para todas las escrituras. El plan de recuperación documenta
  cuánto tiempo podemos tardar y qué datos se podrían perder en un restore.
  [Operador de backups](../../ops/nodia-ai-backups/README.md) ·
  [Backups de Northflank](https://northflank.com/docs/v1/application/databases-and-persistence/backup-restore-and-import-data) ·
  [PITR en PostgreSQL](https://www.postgresql.org/docs/16/continuous-archiving.html).

### Compatibilidad en cada migración

Aplicar el patrón expansión y contracción. Por ejemplo, para reemplazar una
columna, añadir la nueva y mantener la anterior. Rellenar de forma reanudable
cuando corresponda. Durante la transición, asegurar que ambos formatos reciben
las escrituras que necesitan las versiones acreditadas. Cambiar las lecturas
en otra fase. Retirar la columna anterior en una entrega posterior, después
de verificar que el nuevo candidato y el release elegido para rollback ya
funcionan sin ella.
[Cambios de esquema en varias entregas](https://docs.gitlab.com/development/database/avoiding_downtime_in_migrations/).

Extender el [ensayo de migración existente](../../ops/ci/migration-gate.mjs)
en PostgreSQL aislado. Probar el anterior con el esquema de origen, aplicar
las migraciones una vez y probar el candidato. Crear datos con el candidato.
Arrancar el anterior con migraciones desactivadas contra el esquema resultante
y verificar API, worker, lecturas y escrituras representativas. Volver a
arrancar el candidato y comprobar el ledger y la preservación de los datos.
Cuando cambia el contrato HTTP, incluir el cliente que quedaría publicado
durante el rollback. Comprobar los runtimes externos que usa ese release
contra las versiones que seguirían activas al volver. Si la prueba falla,
conservar el cambio como varias entregas compatibles o clasificarlo como
una operación hacia adelante con un plan de recuperación aprobado.

### Ejecución por etapas

| Etapa | Entrega | Criterio de cierre |
| --- | --- | --- |
| 1. Recuperar margen | Inventario privilegiado de releases, intentos y orígenes. Preparar el primer lote de duplicados instalados y copias secundarias de intentos completos. Conservar las referencias protegidas y los ZIP originales en sus rutas actuales. | Cada ruta tiene dependencias revisadas, original verificable y prueba de reconstrucción. Tras autorizar el lote, medir espacio real, repetir `status` y validar conciliación e índice. |
| 2. Acreditar compatibilidad | Extender el manifiesto o recibo existente y el ensayo de CI. Reutilizar los dos paquetes exactos y el validador de historial. | Una migración compatible acredita la ida y vuelta con datos escritos por ambas versiones. Una incompatibilidad impide acreditar el rollback. |
| 3. Recuperar código | Añadir una operación explícita de rollback que compruebe identidad, ledger vivo y compatibilidad. Aplicar locks, drenaje, cambio de release, verificación y recibo. | Un ensayo con los paquetes exactos conserva escrituras y ledger, mantiene los bloqueos históricos y mide el tiempo entre interrupción y servicio sano. |
| 4. Acotar el disco | Rotar los releases instalados al cerrar cada entrega y retirar las copias secundarias verificadas de intentos cerrados. Conservar estados, diagnósticos necesarios, manifiestos y recibos. | Dos entregas consecutivas dejan el activo y un rollback acreditado, además de las referencias protegidas. Un despliegue interrumpido o con estado incierto conserva lo necesario para conciliar. El receptor sigue validando el índice y los originales a través de las rutas vigentes. |

El CD ordinario sigue exigiendo un artefacto vigente de la punta de
`master`. La operación de rollback tiene su propio ID y valida el recibo
original y el esquema vivo. Cierra con un recibo nuevo y conserva los estados
y las barreras de conciliación de los intentos anteriores.

El [lector instalado](../../ops/production/archive-completed-backend-upload.py#L221)
exige los ZIP indexados en su ruta local, incluso al comprobar capacidad del
inbox. Conservar los ZIP originales y sus recibos en sus rutas vigentes.
Verificar en modo lectura el vínculo entre release, CI y SHA-256 del ZIP,
TAR, manifiesto y árbol al clasificar las copias secundarias. Un árbol
equivalente puede servir para conservar una copia ejecutable. Cada identidad
histórica conserva su propio ZIP conforme a la política vigente.

Antes de mantenimiento, medir el pico de espacio por filesystem. Incluir
entrada del ZIP, copias de trabajo, extracción, spool de respaldo y margen
del actualizador. En el estado estable del diseño se conservan dos árboles
ejecutables ordinarios. Durante el despliegue coexiste también el candidato
hasta confirmar el cierre. Los estados, recibos y manifiestos necesarios para
estado y conciliación siguen disponibles aunque se retiren payloads pesados.

El primer entregable operativo es el manifiesto de un lote de retirada,
vinculado a la versión activa y a las referencias protegidas vistas bajo
los locks del receptor y la instalación. La autorización del retiro y la
aprobación del cambio de política se gestionan por su alcance. La retención y
la conciliación vigentes siguen rigiendo durante la transición.

### Implementación local

El actualizador genera el recibo, registra las migraciones que devuelve
TypeORM y vincula el rollback al resultado del ensayo de CI. La operación
de rollback deja un recibo con el release que representa el esquema vivo.
El actualizador lo usa como base al preparar la entrega siguiente y coteja
la huella del ledger antes de migrar.

El operador de rotación admite una vista previa por release histórico y un
timer que sólo procesa el rollback reemplazado por una entrega cerrada.
El compactador valida por separado el ZIP y el TAR secundarios de un intento
completo. Ambas operaciones conservan los originales y sus rutas canónicas.
La recuperación de una interrupción se liga al alcance guardado en el
registro privado. Los comandos de adopción y ensayo están en el
[runbook OPS-05](../../ops/production/README.md#ops-05--rotación-recibo-y-compactación-de-intentos).

Se verificó el recibo bajo systemd aislado, el historial de PostgreSQL con
una migración incremental y el ensayo de dos paquetes oficiales
`bdc2e6e` y `2bef5e5`. Ambos arrancaron API y worker y completaron el
intercambio de datos de prueba con el mismo ledger.

### Adopción y limpieza de intentos en el VPS

El instalador adoptó el paquete revisado con SHA-256 de manifiesto
`be51cb22a52cdf71e1a603b3d511eb907361e56ab4e1a5850430b773bc195c80`.
La API y el worker conservaron sus PIDs y el release
`backend-2bef5e587ca0-efa1f102051d`. La comprobación HTTP pública respondió
200. La unidad de rotación quedó instalada y desactivada hasta que un
deploy genere el primer recibo de compatibilidad.

Se retiraron 108 copias secundarias de intentos cerrados, 57 ZIP y 51 TAR.
El lote conservó cuatro copias al proteger el historial reciente y ocho al
detectar referencias en la validación. El espacio disponible pasó de
2,74 a 25,15 GiB, con un uso final del disco de 79 %. El índice y las
identidades y atributos de los 86 archivos originales de referencia
coincidieron antes y después. El índice incluye 77 ZIP archivados. Cada
retirada validó por SHA-256 el original de su copia y dejó un recibo propio.

El recibo del lote quedó en
`/var/lib/nodia-updates/ops05-reviewed-734a8ffefaed725a/attempt-cleanup-receipt.json`.
Los 79 releases instalados conservan sus referencias durante esta etapa.
Su retirada histórica queda pendiente del primer recibo activo que
acredite el rollback. La sesión administrativa se cerró tras validar la
salud del servicio y el espacio final.


## OPS-05 — Cuota de recepción activa — 2026-12-20

La [entrega anterior](https://github.com/oscarvalenzuela25/Nodia/actions/runs/50551696860)
conservó los 86 ZIP originales y selló el ZIP de `fcd1f208`. Con 78 GiB
libres al terminar OPS-05, el receptor aún reportaba diez cupos ocupados.
La cuota del perfil `preserve_originals` sumaba los ZIP que ya había
sellado y bloqueaba una undécima entrega por el historial acumulado.

La [decisión propuesta](../architecture/decisions/ADR-140-backend-upload-active-quota.md)
aplica diez cupos y 2,5 GiB a las recepciones pendientes. Cada intención
reserva su tamaño completo, incluidos los bytes que falten por escribir.
El recibo durable libera la reserva. Un intento v2 con el ZIP final y su
recibo pendiente conserva el cupo. Un parcial sin intención conserva
su cupo y los bytes presentes hasta la conciliación. Un ZIP final
histórico del receptor anterior se cuenta como almacenamiento físico.

Conservar las rutas y los bytes de todos los originales. Su ocupación
se refleja en el espacio físico libre. El receptor exige espacio para
la nueva carga, los bytes aún pendientes de otras cargas y 2 GiB de
margen. Los límites de uso real de disco y la custodia histórica se
siguen revisando según la política de almacenamiento.

El perfil y el formato de capacidades siguen siendo compatibles con el
cliente CD existente. Adoptar los assets por separado de la aplicación,
con vista previa del inventario y la cuota propuesta. Ambas comprobaciones
deben acreditar espacio para el paquete máximo admitido de 768 MiB.
Cerrar la intervención cuando una conexión nueva confirme los cupos
disponibles y el inventario, los PID y el release activo coincidan con
los valores previos.
[Procedimiento de adopción](../../ops/production/README.md#recepción-activa-sin-mover-zip-originales).

### Adopción verificada en producción — 2026-12-20

Se adoptó el receptor revisado en [#274](https://github.com/oscarvalenzuela25/Nodia/pull/274).
La vista previa sobre el inventario real pasó de 10 reservas contabilizadas
a 0. Después de adoptar el cambio, el comando de capacidades del gateway
restringido reportó 10 cupos libres, 0 bytes comprometidos y 78,01 GiB de
disco disponible. El cliente CD validó el mismo contrato v2 y el margen para
recibir un paquete de 768 MiB.

El cotejo anterior y posterior confirmó las rutas y la identidad de los 87
ZIP, incluidos los 77 del índice de archivo. El release activo siguió siendo
`backend-fcd1f2084144-efa1f102051d`. La API y el worker conservaron sus PID
y el puntero al recibo de rollback conservó su huella. La adopción verificó
la recepción disponible sin enviar un artefacto ni iniciar un deploy.

### Verificación de sellado y originales tras la promoción — 2026-12-20

La [promoción #276](https://github.com/oscarvalenzuela25/Nodia/pull/276)
y la [entrega a producción](https://github.com/oscarvalenzuela25/Nodia/actions/runs/50574169946)
publicaron `backend-7cee127485e7-efa1f102051d`. El ZIP oficial
`17343624303` midió 235.704.761 bytes y el receptor guardó el recibo durable
de sellado. Su SHA-256 coincidió con el del artefacto de GitHub Actions.

La consulta del gateway después del despliegue reportó **0 cargas activas,
0 bytes reservados y 10 cupos libres**. Al recalcular en memoria la misma
intención sin su recibo, con el ZIP final presente, el receptor contabilizó
un cupo y 235.704.761 bytes reservados. La medición real corresponde al estado
posterior al sellado.

Los **87 ZIP previos** conservaron sus rutas y sus SHA-256 coincidieron con
los registros históricos. El ZIP nuevo también coincidió con el artefacto oficial.
El timer retiró el árbol instalado de `2bef5e587`. Quedaron `7cee127485e7`
activo y `fcd1f2084144` como rollback compatible.

# Login de Codex y Antigravity en el VPS

## Acreditación productiva de Nodia CV Agentic — 2026-11-25

La entrega del [Plan113](../../../docs/mvp/113-nodia-cv-implementation-plan.md#6-preparar-la-entrega-y-verificar-adopción)
mantiene dos acreditaciones independientes del backend y del historial
de la VM. El estado restringido del VPS muestra `codex_cv_runtime`
para el binario registrado y `gemini_cv_sdk` para el SDK y la sesión
del contenedor acreditado por `gemini_runtime`.

1. Empaquetar [los operadores de CV](upgrade-cv-operators.py) y [el
   adaptador Gemini](rollout-gemini.py) desde la fuente revisada de
   la promoción. Añadir el binario Codex CV de perfil `release` y su
   manifiesto. Transferir los paquetes públicos con sus hashes
   independientes a una carpeta nueva del operador en el VPS.
2. Leer el release actual por SSH restringido. El comando `inspect`
   del instalador de operadores verifica el release, los assets
   instalados, el inventario y las unidades activas. `install --execute`
   exige la huella devuelta, obtiene los locks de instalación y CD,
   y conserva los archivos originales. Instalar los operadores
   compatibles no reinicia la aplicación.
3. Preparar [el host Codex CV](prepare-codex-cv-runtime.py) con su
   manifiesto y la selección explícita. La prueba usa el CLI oficial
   instalado y el binario exacto en aislamiento, sin usar la sesión.
   Activar la extensión de API y worker en la ventana con drenaje.
   Verificar el registro `73`, los hashes y el estado de ambos procesos.
4. Preparar la imagen Gemini con el SDK fijado en el paquete,
   autenticar la sesión privada del SDK por el flujo oficial en una
   terminal interactiva y activar la imagen con un modelo y esfuerzo
   explícitos. Se conserva la sesión CLI y el contenedor anterior.
   La observación de catálogo del SDK acredita la nueva generación
   del contenedor.
5. Constatar ambos recibos desde el comando restringido `status`.
   La promoción a master conserva los commits fuente y sus árboles
   exactos. El CD coteja las acreditaciones antes del upload y del
   envío, al confirmar Server y justo antes de Pages.

El paquete Gemini de CV se crea con `package --cv-sdk-archive ARCHIVO`.
En el VPS, `prepare-cv` construye la imagen y devuelve `gemini_cv_sdk_prepared`.
`login-cv` requiere una terminal privada y una redirección OAuth de loopback.
Usar el puerto de `redirect_uri` que muestra la terminal y abrir un túnel SSH
local para ese puerto antes de abrir la URL de Google. Tras
`gemini_cv_sdk_login_complete`, ejecutar `activate` con el release de
`prepare-cv` y los argumentos `--model-id` y `--effort-id`. Los tres comandos
requieren `--execute` y el mismo hash del manifiesto.

Revisar el registro raíz de la fase y los originales si el instalador
devuelve un fallo después de una escritura. En una activación Codex
completada, el comando `rollback` requiere el mismo release y una
nueva comprobación de drenaje. Una generación nueva del contenedor
Gemini exige volver a acreditar su identidad antes de promover.

El chequeo local de capacidad de Codex y la observación autenticada
de Gemini acreditan la instalación. La prueba de generación de CV
se califica por separado para la conexión, el modelo, el esfuerzo y
la sesión de cada entorno.

### Rotar un host Codex CV ya registrado

La rotación del registro `73` usa el binario Linux x86-64 de perfil
`release`, su manifiesto y los hashes del commit revisado. Conserva
el registro de Teacher y los drop-ins instalados. El CLI oficial del
release activo debe coincidir con el SHA-512 que revisa el operador.

Para el candidato del 2026-12-24, cotejar el recibo de
[preparación del host](../../../docs/evidence/codex-cv-host-release-20261224.md)
y confirmar el árbol predecesor del recibo mediante `status`.

Si el operador instalado conserva los pines de un corte anterior, preparar
[el instalador de reemplazo](refresh-codex-cv-operator.py) junto a
`upgrade-teacher-operators.py` y el nuevo `prepare-codex-cv-runtime.py`.
Verificar sus hashes y el de la copia instalada por un canal independiente.
Ejecutar `install` del instalador con `--source`, `--previous-sha256`,
`--sha256` y `--expected-backend-release`. Revisar el resultado y repetir
con `--apply --baseline-sha256` usando la huella devuelta. El instalador
respalda la copia anterior y conserva el release y los procesos vivos.

```bash
operator=/usr/local/lib/nodia/ai-runtime/prepare-codex-cv-runtime.py
sudo -n python3 -I -B "$operator" prepare-rotation --execute \
  --expected-backend-release "$release" --artifact "$binario" \
  --manifest "$manifiesto" --manifest-sha256 "$manifest_sha256" \
  --model "$model_id" --effort "$effort_id"
sudo -n python3 -I -B "$operator" rotate --execute \
  --expected-backend-release "$release" --expected-current-runtime-tree "$arbol_anterior"
```

`prepare-rotation` instala el host por hash y comprueba la selección
exacta con el catálogo local. `rotate` obtiene los locks de CD e
instalación, activa mantenimiento, drena, y reinicia API y worker en
el mismo release. Antes de restablecer el tráfico verifica los dos
procesos contra el descriptor nuevo y restaura los timers. Antes de
promover, confirmar el cierre de mantenimiento y el recibo
`complete.json`. Verificar `codex_cv_runtime` mediante el `status`
restringido del VPS.

Para volver después de una rotación completada y antes de promover el
backend, pasar el árbol candidato como árbol activo esperado.

```bash
sudo -n python3 -I -B "$operator" rollback-rotation --execute \
  --expected-backend-release "$release" --expected-current-runtime-tree "$arbol_candidato"
```

`rollback-rotation` valida el recibo de ese release y restaura los bytes
del registro, entorno y descriptor anteriores. Volver a comprobar el
árbol anterior en `status`. Si también hay que restaurar el script,
usar `rollback` de `refresh-codex-cv-operator.py` con el mismo release y
los dos hashes invertidos. Repetir su comprobación previa antes de aplicar.
Los diarios privados
`codex-cv-rotation-<árbol>` y `codex-cv-rotation-rollback-<árbol>`
quedan en `/var/lib/nodia-ai-runtime-setup` y reservan ese árbol en el
entorno. Para ensayar el ciclo completo, usar un entorno desechable.
Si queda un intento incompleto, revisar sus respaldos, el estado de los
procesos y el marcador de mantenimiento antes de conciliarlo.
`rollback` corresponde a la desinstalación de la activación original.

### Renovar una instalación de Gemini CV ya operativa

Usar `renew-cv` cuando el perfil y el helper acreditado ya existen y
el árbol Gemini cambia. Un reinicio puede dejar el recibo anterior
fuera de `status` aunque la imagen y el perfil sigan válidos. El
operador admite cambios de PID y hora de arranque del mismo contenedor.
Exige que la imagen, la época OAuth y el material probado coincidan.

Comprobar la versión actual por `status` y obtener el SHA-256 del
recibo protegido sin leerlo en terminal. Preparar un bundle de esquema
2 desde el commit revisado. Elegir el modelo y esfuerzo de CV desde
el catálogo confirmado y obtener la ventana de mantenimiento.

```bash
sudo -n sha256sum /var/lib/nodia-ai-runtime-setup/gemini-cv-sdk-current.json
sudo -n python3 -I -B /ruta/revisada/rollout-gemini.py renew-cv --execute \
  --bundle "$bundle" --manifest-sha256 "$manifest_sha256" \
  --expected-backend-release "$release" --expected-cv-receipt-sha256 "$cv_receipt_sha256" \
  --model-id "$model_id" --effort-id "$effort_id"
```

Contrastar los hashes del helper y del receptor instalados con el
bundle antes de la ventana. La renovación los reutiliza intactos.
Construye y comprueba la imagen con el SDK fijado antes de entrar en
mantenimiento. Con los locks de receptor e instalación, vuelve a
comprobar el recibo anterior, observa el catálogo, drena y cambia la
imagen con el perfil conservado. Verifica el recibo de la generación
nueva antes de restaurar el tráfico. La confirmación exige que `status`
devuelva `gemini_runtime` y `gemini_cv_sdk` con el árbol y la imagen
del candidato. El login separado de chat SDK conserva su propio flujo.

El diario privado `gemini-rollout-<árbol>` bajo
`/var/lib/nodia-ai-runtime-setup` incluye `intent.json`, `timers-before.json`
y los archivos `before-*`. `complete.json` acredita que la entrega
terminó. Si la validación del candidato falla y ambos contenedores
siguen identificados, el operador restablece el anterior y vuelve
a acreditar su PID y hora de arranque con el mismo perfil. Conserva
el contenedor candidato bajo `nodia-gemini-failed-<árbol12>` y registra
`recovered.json`. Confirmar por `status` la imagen anterior y su recibo
vigente. Una falla antes de detener los consumidores restaura los
timers y el tráfico si el release anterior sigue sano.

Si `failure.json` no indica recuperación, conciliar la fase antes de
ejecutar otra operación. Bajo los mismos locks, cotejar release,
mantenimiento, timers, configuración de imagen y los dos contenedores
contra `intent.json` y los originales.

- En `recover_validation_failure`, confirmar el resultado del rename
  por el ID del contenedor, la imagen y su estado. Si no se verifica
  la identidad de ambos lados, conservar el estado y el bloqueo. Si
  corresponde recuperar la anterior, con consumidores drenados y
  detenidos, retener el candidato, restablecer el nombre y la
  configuración anteriores e iniciar Gemini. Capturar el recibo con el
  helper fijado `capture_attestation` sobre el runtime anterior y la
  selección del diario. Validar el recibo contra el proceso vivo antes
  de reabrir los consumidores. Cada reinicio requiere una observación
  nueva. El archivo anterior permite cotejar material y época.
- En `restore_consumers`, cotejar ambos recibos con la imagen nueva y
  verificar la salud local y la identidad de API y Worker. Si el fallo
  corresponde a timers, recuperar los estados registrados en
  `timers-before.json` y verificar que coincidan antes de retirar el flag
  de mantenimiento de esa operación. Después, comprobar la salud
  pública y los recibos por `status`. Si los recibos o la imagen difieren,
  conservar el bloqueo y conciliar como una validación fallida.

### Calificar una selección en el release activo

1. En **Nodia CV → Perfiles**, un superadministrador con sesión vigente
   guarda un perfil ficticio con nombre único que empieza por `CV QA `,
   nombre completo `CV Synthetic Candidate`, título profesional
   `Software Developer` y stack principal `TypeScript`. Dejar vacíos
   contacto y los demás campos. El operador vincula la prueba al dueño
   de ese perfil y a su sesión vigente más reciente.
2. Copiar [el operador](../qualify-nodia-cv-agentic.py) y [su helper](../qualify-nodia-cv-agentic.mjs)
   desde el corte revisado al mismo directorio privado del operador.
   Comparar ambos SHA-256 antes de ejecutar. Obtener el ID del backend
   activo con el comando restringido `status`. Abrir la
   [sesión administrativa](../README.md#sesión-administrativa-compartida).
3. Ejecutar `catalog` para leer las conexiones guardadas. Elegir
   conexión, ID de modelo y esfuerzo explícitos. Ejecutar `check`
   para observar esa selección. `qualification_required` indica que
   el runtime y la sesión responden y falta el recibo generativo.
   Si ya está `qualified`, pasar al QA en navegador.
4. Generar un UUID v4 y conservarlo con la selección en el registro
   operativo. Ejecutar `admit --execute` una vez. El worker activo
   procesa la oferta ficticia con la cola, el presupuesto y la
   persistencia normales. `verify` consulta el mismo UUID y exige un
   intercambio, cierre, ACK, respaldo de TypeScript, brecha de Kubernetes
   y elegibilidad vigente. Si la admisión se interrumpe, consultar ese UUID
   antes de decidir cómo continuar. Ante resultado `unknown`, conservar
   la referencia para conciliación.
5. Recargar Nodia CV en producción y usar **Generar borrador** con el
   perfil ficticio y la selección acreditada. Revisar la evidencia y
   la brecha, preparar un PDF, guardar la versión, recargar y descargarla.
   Registrar el resultado por selección y release.

Todos los comandos usan el mismo release, digest y nombre de perfil.
`catalog` usa solo esos tres argumentos. `check` añade los tres
argumentos de selección. `admit` y `verify` añaden la clave de la prueba.

```bash
sudo -n python3 -I -B qualify-nodia-cv-agentic.py verify \
  --release "$release" --helper-sha256 "$helper_sha256" --profile-name "$profile_name" \
  --connection-id "$connection_id" --model-id "$model_id" --effort-id "$effort_id" \
  --request-key "$request_key"
```

El operador ejecuta una unidad transitoria como `nodia` con la
configuración privada del VPS y el código compilado del backend activo.
El proceso administrativo solo encola la prueba. API y worker siguen
activos durante el recorrido.

## Actualización coordinada del adaptador Gemini — 2026-11-24

El [operador de rollout](rollout-gemini.py) prepara una imagen de Antigravity
desde el árbol Git revisado y conserva el perfil privado existente. El
cambio de aplicación se publica mediante el CD normal.

1. Tras validar CI de la entrega a `development`, empaquetar desde su fuente
   comprometida con `python ops/production/ai-runtime/rollout-gemini.py package
   --output output/gemini-rollout-NUEVO`. Transferir el directorio al VPS
   mediante la cuenta administrativa existente. Contrastar la huella del
   operador y del manifiesto con la salida local revisada.
2. Identificar el release Server actual por el comando SSH restringido
   `status`. En el VPS, autenticar sudo privadamente y ejecutar el operador
   revisado con `activate --execute --bundle RUTA --manifest-sha256 HASH
   --expected-backend-release RELEASE`. Sin `--execute` permanece inerte.
   Construye y prueba la imagen sin red ni perfil real en los tests.
   Antes del cambio obtiene los locks de receptor e instalación, comprueba
   identidad y salud, abre mantenimiento, pausa los timers y confirma el
   drenaje TLS de sólo lectura antes y después de detener API/worker.
3. El operador retiene el contenedor anterior, cambia la imagen fijada y
   arranca la unidad revisada. Verifica contención y la ruta privada de
   desconexión por lectura del esquema. Restablece consumidores y timers
   con el mismo Server, instala el receptor revisado y acredita el árbol
   Gemini y la imagen activa por `status`. Conserva el perfil, el token
   interno y las asignaciones. La verificación no ejecuta una desconexión.
4. Sólo tras el recibo de runtime activo, promover a `master` mediante un
   merge que preserve la ascendencia de la fuente empaquetada. El CD compara
   el árbol Gemini acreditado con el del commit candidato y vuelve a
   verificar la imagen durante la entrega. Server aplica la migración de
   catálogos y Pages publica el botón después de Server.

Un fallo conserva el contenedor anterior si ya se apartó y las huellas y
originales privados de la operación. Consultar la fase guardada antes de
recuperar el entorno. El identificador del árbol impide repetir el mismo
cambio de resultado incierto. El operador deja los servicios y el flag de
mantenimiento en su último estado comprobado para conciliación.

## Teacher GPT: host separado y diagnóstico — candidato 2026-11-14

Teacher GPT utiliza el host de texto de [ADR093](../../../docs/architecture/decisions/ADR-093-teacher-agentic-text-runtimes.md),
además del app-server Codex que usa el chat. El login Codex y el indicador verde
no instalan ese binario ni prueban que Teacher pueda utilizarlo. El wrapper exige
`NODIA_CODEX_TEACHER_HOST` y `NODIA_CODEX_TEACHER_HOST_SHA512`; su ausencia se
informa ahora como `codex_host_unconfigured`, en vez de ocultarse bajo
`provider_unavailable`. Una observación nativa negativa conserva su fecha real;
un fallo anterior a ella mantiene `checked_at:null`.

Inspección SSH de lectura del2026-11-14: release
`backend-307ffbccc510-3b25a0834e0f`, API/worker activos, drop-ins70Codex/71Gemini;
no se encontró el host Teacher en el paquete ni en las rutas públicas revisadas.
El configurador/packager productivo tampoco lo aprovisiona. No se leyó el
`runtime.env` protegido, no se obtuvo una sesión HTTP del usuario ni se atribuye
el resultado concreto de `/teacher/connections/2/eligibility` a un error interno
que esa respuesta anterior no identifica.

El candidato [prepare-teacher-runtime.py](prepare-teacher-runtime.py) implementa
la instalación separada. No se ejecutó en el VPS. Flujo de operación posterior:

1. Construir y empaquetar el host con los pins y ABI de
   [su guía](../../../nodia-server/native/teacher-codex-host/README.md).
   Se exige perfil `release`, Linuxx86_64, glibc≤2.39, manifiesto exacto y
   capacidades sin tools/adjuntos/retries. El artefacto `dev` histórico no sirve.
2. Para una instalación sana con sólo70/71, usar el operador específico
   [upgrade-teacher-operators.py](upgrade-teacher-operators.py), con un manifiesto
   cerrado contra el release/manifiesto actual, settings, receiver-settings,
   consumers, fuentes anteriores y nuevas, y los tres assets inmutables.
   `refresh-backend-updater.py` recupera un CD fallido; no sirve para este caso.
   El instalador inicial tampoco actualiza fuentes diferentes. No simular un
   CD fallido ni repetir `prepare-ai-runtime.py` sobre la instalación activa.

   ```bash
   sudo python3 -I -B /ruta/revisada/upgrade-teacher-operators.py --execute \
     --bundle /ruta/revisada/bundle --manifest /ruta/revisada/upgrade.json \
     --manifest-sha256 SHA256_REVISADO
   ```

   Sin `--execute` es inerte. Contrasta la identidad/hash del propio script
   antes de ejecutarlo. El bundle se valida archivo por archivo contra el
   manifiesto de upgrade. Obtiene los locks de instalación/CD, exige backend
   sano y guarda originales privados antes de sustituir sólo updater/register,
   crear prepare y cambiar el pin del updater. Conserva consumidores, registro,
   release, procesos y timers; no activa Teacher ni reinicia servicios.
   Una reserva interrumpida se concilia desde originales/recibos; no se borra
   ni se reintenta automáticamente. Necesita metadatos root revisados; el hash
   de un archivo inaccesible no se reemplaza por una suposición de ausencia.
3. Transferir el binario/manifiesto públicos y proporcionar el SHA256 del
   manifiesto revisado por un canal independiente. Ejecutar como root:

   ```bash
   python3 -I -B /usr/local/lib/nodia/ai-runtime/prepare-teacher-runtime.py prepare \
     --artifact /ruta/revisada/nodia-teacher-codex-host-HASH16 \
     --manifest /ruta/revisada/host.manifest.json --manifest-sha256 SHA256_REVISADO
   ```

   Verifica SHA256/SHA512, commit, ABI y `--capabilities` como nodia en un
   proceso aislado sin red/perfiles. Conserva un host inmutable por SHA512 y
   prepara el archivo de entorno; todavía no modifica los consumidores.
4. Durante una ventana operativa con respaldo y drenaje comprobados, detener
   ambos consumidores y ejecutar `prepare-teacher-runtime.py activate`.
   Rechaza consumidores activos o jobs/owners pendientes mediante el preflight
   SQL READ ONLY/TLS existente. Añade exclusivamente72Teacher a ambos,
   recarga systemd y registra los hashes; **deja API/worker detenidos**.
   El operador verifica el recibo y los inicia mediante el procedimiento normal.
5. Comprobar la elegibilidad de la selección exacta con sesión autorizada.
   Configuración, capabilities y elegibilidad no sustituyen una generación real
   ni acreditan otros modelos/intensidades/modalidades.

El guard CD conserva la instalación70/71 existente y admite opcionalmente72
con un registro que fija los hashes del entorno y del binario. El archivo de
entorno sólo puede contener las dos variables exactas del host; cualquier otra
variable, symlink, contenido modificado o inventario parcial falla. Backups y
timers no admiten este permiso. El registro permite sólo la adición inicial de
Teacher; no sustituye silenciosamente un host ya registrado. Un fallo conserva
el estado y requiere inspección, sin retry o reinicio automático.

Verificación del corte anterior: pruebas sintéticas de manifiesto/capacidades/ABI/digests,
barreras de activación, registro CD y drift de entorno/binario. Docker local no
estaba disponible; no se compiló ni preparó un paquete `release` nuevo, no se
instaló el operador remoto, no se cambió la configuración ni se ejecutó inferencia.

Incidencia posterior en release `backend-3beeedbcbf10-d096d1b33274`: el despliegue
de aplicación conserva ese aprovisionamiento pendiente. El refresco sano pasó
14 regresiones Linux y revisión independiente; su integración está incluida en
el runner de política y el bundle. Después, el usuario actualizó operadores y
preparó el host release79960da7, con recibos/hashes comprobados y procesos
conservados. La ventana posterior activó72, verificó registro/salud y restauró
timers; el usuario confirmó propuesta GPT/medium desde Teacher. Estado y límites en
[la evidencia vigente](../../../docs/evidence/teacher-production-runtime-20261114.md).

### Respaldo para la adopción actual

[capture-teacher-backup.py](capture-teacher-backup.py) acepta `--execute --plan
PLAN --plan-sha256 HASH --fingerprint-source SOURCE`. Sin `--execute` es inerte.
Requiere plan cerrado por identidad/metadatos/fuentes y toma ambos locks antes
de reservar. Pausa ambos timers y espera que terminen las tres unidades de
backup/reconciliación antes del primer fingerprint; conserva sus estados
activos/habilitados y sólo los restaura tras las verificaciones del éxito.
Instala sólo la fuente de huella por hash, llama al servicio de
backup existente y exige igualdad de las capturas antes/después, conservando
un backup conocido incluso ante drift posterior. No detiene API/worker, crea
mantenimiento ni omite tablas para obtener igualdad. El receipt no autoriza
restauración o inferencia. Un resultado incierto se concilia sin nuevo envío.
Un fallo posterior a solicitar la pausa conserva los estados y puede dejar
timers pausados para conciliación: no declarar conservación final hasta
comprobarlos. Nunca borrar el lock para forzar un backup.

[activate-teacher-window.py](activate-teacher-window.py) acepta `--execute --plan
PLAN --plan-sha256 HASH --restore-receipt RECEIPT`. Ambos operadores necesitan
el sibling revisado `upgrade-teacher-operators.py` con su hash fijo. La ventana
liga el restore DB exacto y GCM al release, verifica el preparado y conserva
los locks durante mantenimiento/drenaje/parada/registro/arranque/smokes/timers.
Sólo arranca tras activación/descriptor/registro completos; un fallo conserva
estado y recibos sin recuperación automática. No acredita la selección real.

El restaurador histórico de producción está fijado a f01/45 migraciones. No
usar su éxito para acreditar el release Teacher actual ni cambiar esos pins
para hacerlo pasar. [restore-teacher-backup.mjs](../restore-teacher-backup.mjs)
ensaya únicamente igualdad de filas públicas del dump actual, antes de cualquier
preparación de recuperación; no arranca API/worker ni autoriza dispatch.

1. Capturar la huella con [fingerprint-teacher-restore.mjs](../fingerprint-teacher-restore.mjs)
   como nodia, cwd del release canónico y entorno privado del servicio con
   `PGSSLMODE=verify-full`/`DOTENV_CONFIG_PATH=/dev/null`. Pasar explícitamente
   `--capture SOURCE_SHA MANIFEST_SHA256 RELEASE_ID TREE_SHA256` revisados.
   Exige identidad/hash de Node y TLS autorizados, transacción READ ONLY
   REPEATABLE READ y límites acotados de filas/bytes/tiempo y256 tablas.
2. Crear un backup nuevo con el servicio existente y writers activos; comprobar
   su InvocationID y resultado nuevo. Repetir la captura y exigir igualdad;
   si cambia la base, no declarar ese dump igual a la huella. Descargar sólo
   el cifrado identificado por backupID/SHA, usando el exportador existente.
3. Ejecutar el ensayo local con `node ops/production/restore-teacher-backup.mjs`
   y los pares obligatorios: `--cipher-file`, `--cipher-sha256`,
   `--backup-id`, `--private-key-file`, `--fingerprint-file`,
   `--fingerprint-sha256`, `--package-archive`, `--package-sha256`,
   `--node-archive`, `--node-sha256`, `--manifest-sha256`, `--source-sha`,
   `--release-id`, `--tree-sha256` y `--output` nuevo. Sin argumentos es inerte.

Los archivos públicos del paquete/Node deben proceder de una cadena revisada
y fijada por hashes independientes. Un export del release instalado no es el
ZIP original de CI: verificar todos los archivos contra el manifiesto antes
de aceptarlo, incluidos modos, symlinks y ausencia de extras. El tar del paquete
tiene contenido en su raíz y el de Node un directorio inicial con `bin/node`.
La clave privada permanece fuera del repositorio y sólo pasa por RAM/stdin a
un contenedor local sin red. No se imprime, copia al VPS ni se envía por chat.

El ensayo impone GCM íntegro antes de crear PostgreSQL, imágenes locales
fijadas, red interna sin puertos, usuario sin privilegios y comparación de
ledger/columnas/extensiones/huella. Los recursos se eliminan por etiqueta propia;
SIGINT/SIGTERM pasan por cleanup. SIGKILL o pérdida del daemon requieren
conciliación manual de los recursos etiquetados, sin declarar limpieza.
El recibo es `database_equality_only`: no acredita DDL/secuencias, journal,
perfiles o recuperación operativa Teacher. El recorrido sintético con el
release actual comprobó49 migraciones/68 entidades/102 tablas y cleanup completo;
el respaldo productivo conserva su comprobación separada.

La igualdad de huellas compara valores canónicos `[aggregate, tablas[nombre,
filas,md5]]` después de validar ambos contratos completos. El orden de las
propiedades JSON puede cambiar entre Python y JavaScript; no cambia los datos.
No se omiten tablas o campos ni se altera el orden de tablas para hacer pasar
un resultado. El intento inicial fallido y su recibo se conservan ante correcciones.

## Estado — 2026-11-12, America/Santiago

Rama `codex/enable-ai-provider-login`, creada desde `origin/development`
`9495751ad07efa9c399a9e0f342a4ca90a9d8080`. **Infraestructura instalada y activa en Truobox**; API/worker reiniciados de forma
coordinada y `/opt/nodia/current` conserva f01. Codex y Antigravity: login correcto reportado por el usuario.
No se ejecutó inferencia. Estos comandos describen primera instalación; no
repetirlos sobre el destino ya configurado para hacer una actualización.

Ambos flujos HTTP/UI ya existen. La inspección inicial de producción f01 encontró Codex sin opt-in y ningún
keyring privado/adaptador Python operativo. Los archivos de esos
contratos/runtime no tienen diferencias Git entre f01 y esta base development;
el aprovisionamiento no necesita promover el backend de development a master.
No implica que otras diferencias de esas ramas estén publicadas.

## Componentes

| Pieza | Operación |
| --- | --- |
| Codex | Binario Linux del paquete instalado; `NODIA_CODEX_ENABLED=true` sólo al activar |
| D-Bus privado | `nodia-codex-bus.service`, socket `/run/nodia-codex/bus`, sin puertos TCP |
| Secret Service | `nodia-codex-keyring.service`, usuario nodia y colección cifrada persistente |
| Antigravity | Imagen del microservicio existente, CLI y Python fijados por sus locks/digest |
| Contención de login | Helper host existente; delega únicamente el cgroup del contenedor actual |
| API/worker | Conservan usuario, paquete, sandbox y contratos; usan drop-ins al activar |

`Wants`/`After` ordenan las dependencias sin detener toda la API cuando un runtime
IA cae. `cli_auth_credentials_store=keyring` sigue siendo estricto: no se cambia
a `auto` ni se escribe un auth.json como sustitución silenciosa.

Antigravity escucha únicamente en `127.0.0.1:8000` del host, exige el token
interno existente y conserva un worker, UID10001, límites y volúmenes privados.
No recibe PostgreSQL, R2, JWT ni todo `runtime.env`. No se monta el socket Docker
ni cgroups globales dentro del adaptador. El helper privilegiado pertenece al
operador del host; la aplicación/modelo no puede invocarlo.

## 1. Preparar un paquete revisable

Desde el repositorio, con el código del microservicio sin cambios pendientes:

```powershell
python ops/production/ai-runtime/package-ai-runtime.py --output output/ai-runtime/bundle-r03
```

Genera un contexto con **git archive**, sin `.env`, sesiones o dependencias del
PC. El manifiesto fija cada archivo por SHA256. El paquete R03 actual para una instalación nueva contiene18 archivos y su
manifiesto tiene SHA256:

```text
e5ce08c6adf6f7db8b2cc1cc3ad5d3f527378332810097dda3b1b124d3a53113
```

Una generación nueva debe usar otro directorio y registrar su propio hash.
No sobrescribir paquetes ni reutilizar un hash después de editar un input.
Truobox se instaló con el R02 histórico de15 archivos y correcciones acotadas;
no se volvió a ejecutar la preparación para cambiarlo a R03. Los originales y
los hashes se conservan en ops/maintenance y en el recibo operativo.

## 2. Instalar sin activar la aplicación

En el VPS, como nodia-admin, con sudo autenticado privadamente:

```bash
sudo python3 -I /home/nodia-admin/nodia-setup/ai-runtime/bundle-r03/prepare-ai-runtime.py \
  --bundle /home/nodia-admin/nodia-setup/ai-runtime/bundle-r03 \
  --manifest-sha256 e5ce08c6adf6f7db8b2cc1cc3ad5d3f527378332810097dda3b1b124d3a53113
```

Valida el paquete antes de ejecutarlo, copia a rutas root, instala dependencias
del keyring, genera una contraseña independiente, prepara el almacén y construye
la imagen del adaptador. Fija el ID inmutable de imagen; no ejecuta `latest`.
Reutiliza sólo el token interno Gemini, leído del archivo protegido del VPS.

Registra unidades y deja los drop-ins de los consumidores en **staged**.
No llama a login/inferencia, cambia permisos SQL, ejecuta migraciones o inicia
API/worker. `prepare.log` y el estado quedan root0600 en
`/var/lib/nodia-ai-runtime-setup`; no compartir su contenido sin revisar/redactar.
Un fallo parcial conserva el estado y se inspecciona antes de repetir.

Antes de activar, comprobar el kernel con contenedores efímeros sin red:

```bash
sudo python3 -I /usr/local/lib/nodia/ai-runtime/verify-gemini-host.py
```

No utiliza cuentas ni el perfil configurado.

## 3. Activar de forma coordinada

Sólo después de `status=prepared`:

```bash
sudo python3 -I /usr/local/lib/nodia/ai-runtime/activate-ai-runtime.py
```

1. Obtiene el mismo lock que el actualizador CD para impedir operaciones simultáneas.
2. Revisa trabajo pendiente/unknown con el contrato SQL del actualizador, en READ ONLY y TLS verificado.
3. Arranca infraestructura privada y prueba persistencia del keyring con un secreto sintético propio.
4. Comprueba Codex con su RPC instalado, perfil temporal y cierre nativo, sin account/read ni inferencia.
5. Detiene API/worker, vuelve a comprobar ausencia de trabajo y aplica los drop-ins preparados.
6. Arranca los consumidores, verifica HTTP200 de la API, auth/me401 sin sesión y el release sin cambios.

Antigravity queda bajo systemd con `restart=no` en Docker. Cada arranque espera
la generación efectiva, verifica su política y reaplica la contención; fallar el
postarranque detiene también el contenedor. Liveness200 no sustituye la verificación del binario, contención y token.
El arranque valida SHA/version y la ruta protegida de documentación con y sin
token; no exige consultar una cuenta todavía no autorizada. `authenticated`
permanece desconocido en esa prueba de transporte. `/agentic/status` conserva
su comprobación real de sesión/catálogo y sus errores; un timeout no se convierte
en una sesión cerrada o en éxito.

La activación reserva estado antes de modificar consumidores. Un fallo o un
intento previo impide reintentar automáticamente; conservar diagnósticos y
conciliar. No borrar el directorio de setup, perfiles, keyrings o journals.

Después de la activación, registrar las extensiones exactas para el CD:

```bash
sudo python3 -I /usr/local/lib/nodia/ai-runtime/register-consumers.py
```

Requiere el updater compatible de esta rama. El registro root0600 sólo acepta
los dos drop-ins revisados en ambas unidades; conserva hashes de unidades base
y rechaza otros cambios. Backups/timers siguen rechazando todos los overrides.
En Truobox ya está instalado y comprobado, sin despliegue ni segundo reinicio.

## 4. Autorización humana, sin compartir secretos

Desde Nodia → Ajustes IA:

- OpenAI → Agentic → Cuenta Codex: Conectar, abrir la página oficial e introducir
  allí el código mostrado. Puede requerir habilitar el acceso por código en la
  seguridad de ChatGPT o por el administrador del workspace.
- Gemini → Agentic → Autenticar sesión: abrir el enlace oficial de Google y
  devolver únicamente el código al formulario de Nodia correspondiente.

El login Google de acceso a Nodia y el login del proveedor son sesiones distintas.
No copiar perfiles/tokens del PC, escribir contraseñas en Obsidian o enviar
códigos por el chat. La sesión Codex se conserva por conexión; el perfil físico
Antigravity mantiene su sesión compartida conforme al contrato existente.

Autenticación y catálogo no califican una inferencia. No se acreditan chat, OCR,
adjuntos, Teacher, MCP, renovación o recuperación con cuenta real por instalar
estos servicios. Cada selección/modalidad conserva los gates de plan91.

## Verificación local y recuperación pendiente

- Imagen Python construida con los pins existentes;660 pruebas Linux sin red/cuentas pasadas.
- Keyring: tres pruebas Linux y ensayo systemd PID1 real con LoadCredential/sandbox,
  persistencia entre reinicios y caída del keyring sin parar el consumidor sintético.
- 17 regresiones del operador: límites, token literal, paquetes peligrosos,
  aislamiento, carrera de arranque, primer lock, umask y arranque sin cuenta.
- En el VPS:12 controles kernel y dos recorridos de login durable sintético,
  keyring/handshake nativo reales, SQL READ ONLY con9 contadores en cero,
  API200/auth401 y puertos3000/6379/8000 no alcanzables desde el PC.
- CD:10 regresiones nuevas,10 de host,7 de política y20 checks systemd reales;
  registro y guard instalados/verificados sin migrar o publicar una app.

El backup existente de DB/configuración **no acredita cobertura de los nuevos
perfiles o del keyring**. Preparar recuperación cifrada de
`/var/lib/nodia/codex-keyring`, `/etc/nodia/codex-keyring.password` y estado privado
Antigravity antes de depender de sesiones de larga duración. No resetear una
colección para reparar un desbloqueo; no borrar marcadores unknown.

Fuentes: [contrato](../../../docs/mvp/ai-provider-feature-contract.md),
[plan91](../../../docs/mvp/91-ai-provider-onboarding-verification.md),
[seguridad interna](../../../docs/architecture/internal-microservice-security.md),
[OpenAI: autenticación](https://learn.chatgpt.com/docs/auth),
[Antigravity CLI](https://antigravity.google/docs/install?tab=cli).

## Incidencias conciliadas del primer montaje

1. APT quedó suspendido después de instalar los paquetes; se continuó su PID
   exacto y terminó. La causa de la suspensión no se estableció. R03 usa stdin
   no interactivo y deshabilita el PTY de dpkg para futuras instalaciones.
2. El primer lock todavía no existía: el activador lo creaba el updater en su
   primera operación. Se corrigió y probó su creación protegida y exclusión mutua.
3. Umask0077 dejó el directorio de código en0700. Tras verificar todos sus archivos
   públicos, se ajustó sólo ese directorio a0755; secretos/configuración quedaron privados.
4. Consultar sesión/catálogo como gate de arranque producía504 sin cuenta. Se separó
   transporte local de sesión remota. La continuación se ejecutó explícitamente con
   `--resume-infrastructure`, verificando release/unidades intactos y nueva quiescencia;
   no se borró la reserva del primer intento ni se inició otro login.

Los originales no se reescribieron para simular paridad. Ver los archivos de
[preparación](../../maintenance/production-ai-login-preparation-original-20261112-r01.json),
[activación](../../maintenance/production-ai-login-activation-original-20261112-r01.json),
[continuación](../../maintenance/production-ai-login-resume-original-20261112-r01.json) y
[updater](../../maintenance/production-ai-login-updater-original-20261112-r01.json).

Estado final de administración: ticket sudo invalidado y sesión tmux de instalación
cerrada; no quedaron trabajos administrativos en segundo plano. Ambos logins
fueron confirmados por el usuario. [Recibo vivo](../../../docs/evidence/production-ai-login-live-20261112-r01.json).

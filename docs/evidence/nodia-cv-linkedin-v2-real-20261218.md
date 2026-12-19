# QA real de Nodia CV · LinkedIn V2

Ronda del 2026-12-18 en America/Santiago. Candidato de
`codex/nodia-cv-linkedin` sobre `3674c7320` en la VM de laboratorio
`nodia-vps-lab`, con una cuenta sintética `super_admin`.
Recorrido sobre los endpoints habituales de perfiles, selector y LinkedIn,
con Nest, JWT, PostgreSQL y el worker de CV del candidato.

## Preparación y alcance

- PostgreSQL habitual de la VM fallaba con `No space left on device`.
  Se recuperó una copia desechable del catálogo en la partición de QA. El
  candidato escribió sólo en otro PostgreSQL aislado. Las credenciales de
  OpenAI se resolvieron dentro de la VM por el servicio de credenciales
  con acceso de sólo lectura al donante.
- Codex reutilizó la sesión de la conexión 1 mediante el llavero Linux y
  un directorio de trabajo aislado. El primer preflight del producto
  devolvió `codex_session_required` porque su alias apuntaba a un archivo
  vacío. El socket directo del servicio de llavero confirmó la sesión y
  los cinco IDs configurados con esfuerzo `medium`. La segunda ronda usó
  esa ruta en la API y el worker aislados.
- Gemini reutilizó un único consumidor de su perfil OAuth existente.
  Se actualizó en la base aislada la lista de la conexión 2 con el
  catálogo real de Gemini y se retiró la selección guardada que había
  desaparecido. El runtime confirmó como disponibles para CV las
  variantes Carbon, Hydrogen y Neon con esfuerzo `medium`.
- Cada selección usa Titular y Acerca de en ES/EN. El recorrido incluye
  Predeterminado, Propio sin datos del perfil y Mixto, con instrucciones en
  otro idioma y un enlace local de Acerca de. Por cada salida se verifica
  selección efectiva, texto, recibo y cierre. El recorrido visual controlado
  de Chrome está en la [evidencia local anterior](nodia-cv-linkedin-v2-local-20261217.md).

## Hallazgos y reevaluación

Los dos modelos de OpenAI API key devolvieron
`linkedin_insufficient_evidence` para Titular EN en modo Propio con datos
incluidos en el prompt, con intercambio completado y cierre verificado.
Hydrogen y Neon devolvieron el mismo estado en esa variante.
El contrato del prompt ahora identifica esos hechos explícitos como
fuente cuando se excluye el perfil y pide citas vacías. Los prompts que
incluyen el perfil conservan su contenido.

El primer Titular ES de Carbon recibió 422 durante el refresco del
catálogo. La configuración cambió entre la observación y la admisión.
Se comprobó la ausencia de recibo e intercambio para esa solicitud.

Después de 14 resultados válidos, el sondeo de Codex dentro del candidato
devolvió `authenticated:false` con el socket del llavero presente.
La credencial local seguía legible. La verificación normal con refresh
volvió a rechazar Sol y Luna.
Acerca de ES de `gpt-6-sol` quedó cerrado con ACK y cero intercambios
(`12f11b75-9f58-4879-90db-a7bfda03f81e`). Acerca de EN no llegó a
admitirse. `gpt-6-luna` quedó bloqueado en elegibilidad con
`codex_session_required`.

Artefacto inicial de Server
`f74c66cbdad4b5efcc31119f1c25fcff23fb63e76b3b0f4650e0b8b16addc03d`
(SHA-256). Motor inicial `54e47a5b1e736869aa6fe36171eace8f70dda7622cb882ce6ba5d5892c7b520e`.
Motor corregido `72a2ffd2a54575886dce3826cf066d51ffbc872335456a8c0c4c68e2efd7561a`.
La corrección pasó 19 pruebas dirigidas, lint focalizado y el build de
Server con `knowledge:check`.

## Matriz real

**40 de 40 combinaciones pasaron el QA funcional.** Las dos filas de
Acerca de con Luna se aprobaron tras corregir el prompt y el texto para
copiar. Los fallos anteriores están documentados en la reanudación. Los recibos de la matriz acreditan
selección exacta, razonamiento `medium`, un intercambio, cierre local y
ACK. Los transportes nativos confirmaron también su propio cierre y
acuse. Se descartaron variantes de otros esfuerzos. La conexión Gemini
en API key carecía de clave activa y de modelos publicados.

| Proveedor y conexión | Modo y modelo | Titular ES | Titular EN | Acerca de ES | Acerca de EN |
| --- | --- | --- | --- | --- | --- |
| Gemini 2 | Agentic `gemini-4-carbon-medium` | `b409e542-dde3-4fab-8047-61a15eafa8b8` | `dc7d0a53-1fb1-46a7-b86f-893d7fd76d65` | `de28adc1-cd10-4cbd-8839-84667f889922` | `bbccc31a-2946-473f-8d7f-562e02489964` |
| Gemini 2 | Agentic `gemini-4-hydrogen-medium` | `7d95a35a-66bd-4d7f-9fbb-2fdae5191164` | `c8ae8adf-c6de-489e-aadc-5300b87abd2b` | `e11ccffb-0490-47e8-a7e6-d9689ca5564e` | `30617dc4-fc56-478c-b956-30fdaba64e3c` |
| Gemini 2 | Agentic `gemini-4-neon-medium` | `b7e56492-8a1d-4c35-b5aa-8a11058abd8e` | `5b9e00c5-6d7d-4f60-9c53-e92b2390ead4` | `108a2809-a079-4518-a4a0-fea27717ed25` | `17e40d92-d748-43a3-bde7-cd353bae0c37` |
| OpenAI 1 | Agentic `gpt-6-astra` | `4fc33e01-13a5-4f6c-b75a-62808ac8ed04` | `8ad6c235-a42c-48e4-b865-fe2587942072` | `e794b6a9-ab3d-4f82-b9a6-468fb3a0f78a` | `2d0e4903-893f-4f27-ae9c-d1fa80d6f60f` |
| OpenAI 1 | Agentic `gpt-6-luna` | `27d69dcd-31f9-44d6-93d0-241aefcfe35a` | `2689fa50-23cf-4cb5-a130-d663ef6f231b` | `69f7b92c-aef7-4d8a-a458-09ada14dc227` | `f603d1a2-44fa-49c2-b2d9-bb74f6761774` |
| OpenAI 1 | Agentic `gpt-6-sol` | `89169c51-897e-439a-b4f8-bffd5e5e396e` | `fbc40bac-2da4-4118-9b5b-f7265247d9d4` | `3abc8634-a33f-456e-bd07-a36fced9238f` | `56f6f817-eb8f-439d-b3f4-720b8ed9e71e` |
| OpenAI 1 | Agentic `gpt-6.1-sol` | `e7721d52-bb59-45f5-bdd0-5458179a7b89` | `a0b9bb8e-2b22-4068-95b4-44494fefb3eb` | `56b21878-9a1f-4e62-908a-5e06b4011082` | `e07c9ae3-9993-4a41-8a0e-91051f836a36` |
| OpenAI 1 | Agentic `gpt-6.1-terra` | `0a896462-c82a-4599-ae16-c4358eee8f48` | `45d133b7-e0f5-49fa-b8ad-7691cd961159` | `fbfeeed6-fb8a-478e-9ffa-3e5830d7a469` | `8b3af790-66cb-4b23-8de1-7ae360b01d2c` |
| OpenAI 1 | API key `gpt-6.1-sol` | `03852479-c902-4bfd-b58b-4c8f578dfeef` | `8a320a09-2b65-4619-a935-fd2bc730b3e0` | `eee2af68-c666-494d-af24-fe85e459c3ba` | `1c015049-f0d0-4454-9ca8-35908b54321f` |
| OpenAI 1 | API key `gpt-6.1-terra` | `11268cd8-e028-4b06-952b-dc4ab4438afe` | `bffe470f-eff2-4478-bcc3-b405ab15b3a8` | `ca73e343-a97d-44d5-b65b-845b592db116` | `2db619cd-dce3-4ad6-b72f-6f95c0a822c5` |

CV-LI-05 comprobó el primer uso de las selecciones con salida válida y las
tres modalidades de prompt. CV-LI-06 comprobó que el idioma de la pestaña
prevalece sobre las instrucciones y que Acerca de devuelve el enlace como
metadato. Las muestras conservaron el rol y las tecnologías del perfil
sintético, sin añadir credenciales, cifras o enlaces al cuerpo generado.
Los resultados en Propio se revalidaron con el motor corregido.

Chrome, con Client `d920f41ffb645f824746e6d7`, comprobó desde Perfiles el
selector compartido con `gpt-6.1-terra` en API key y
`gemini-4-carbon-medium` en Agentic. Ambas selecciones aplicaron `medium`
y cerrar el diálogo produjo cero despachos adicionales.

La primera ronda pasó 34 de 40 combinaciones. El último preflight de esa
ronda devolvió `codex_session_required` para Sol y Luna y registró cero
despachos. La reanudación completó seis envíos y sumó cuatro resultados
aprobados para copiar.

Huellas SHA-256 de los recibos JSONL sanitizados

- Ronda inicial `f0b770dc52aa119d387a636e9bf0dceaf085d720a06553066b91246e8878fd11`.
- Reejecución `b5b7a3f045bff5412b2fa21dd36687169d0cf226e0c4986d9190773e74456dc3`.
- Preflight final `0b6becbcd9e240517a5bddaa030bf829bdb6dc6bbe48ec14a7b4b27caee95b2d`.

La ronda cerró las sesiones sintéticas y verificó cero operaciones pendientes
de ACK. Retiró la API y el worker de QA, el adaptador aislado, ambos PostgreSQL,
Redis y los túneles locales.

## Reanudación de OpenAI Agentic

El 2026-12-18 se inició la autorización por código de dispositivo para la
conexión 1. El intento terminó con `authorization_failed` y liberó la
reserva del perfil. La validación posterior confirmó que el runtime seguía
disponible, con `authenticated:false`. La sesión no acreditó el acceso en
Medio a `gpt-6-sol` ni a `gpt-6-luna`.
[Autenticación de Codex](https://learn.chatgpt.com/docs/auth).

La base de QA desechable confirmó **cero admisiones, cero despachos y cero
sesiones activas**. Se retiraron el portal de autorización y los recursos
temporales de ese intento. La matriz seguía en 34 de 40.

### Ejecución de las seis filas pendientes

El siguiente código contra el llavero compartido terminó con
`authorization_failed` y la reserva del perfil quedó liberada. El disco
raíz tenía cero bloques disponibles. El error de autorización no
identificó la causa. La ronda usó un llavero separado en el volumen
ext4 de QA. Un secreto sintético confirmó la persistencia tras
reiniciar el servicio aislado y se eliminó después de la comprobación.

La autorización por dispositivo confirmó una cuenta de ChatGPT sin
`auth.json`. Codex confirmó el uso de la sesión y ambos modelos en
`medium`. El primer control de elegibilidad del candidato devolvió
`codex_runtime_unavailable` para los dos modelos, con cero admisiones y
cero despachos. El CLI 0.171.0 reportó `SQLITE_FULL` al inicializar su
base local. Vincular `/tmp` y `/var/tmp` al volumen de QA permitió
completar el preflight del mismo candidato.

La API y el worker arrancaron con esos directorios. Se enviaron
exactamente seis solicitudes a OpenAI 1 en Agentic, cada una con
`medium`, un intercambio completado y cierre con ACK local y nativo.

- **Sol, Acerca de ES/EN.** Pasó en Mixto para ES y Predeterminado para
  EN. Las dos versiones conservaron los hechos y tecnologías del
  perfil. El enlace quedó como metadato.
- **Luna, Titular ES/EN.** Pasó en Predeterminado para ES y Propio sin
  perfil para EN. El titular EN respetó la variante inglesa aunque las
  instrucciones del prompt pidieron español.
- **Luna, Acerca de ES.** Mixto. El producto devolvió
  `generation_invalid_output`. El worker registró `invalid_model_output`.
  El recibo acredita el intercambio y su cierre. La causa concreta del
  rechazo queda indeterminada porque el texto rechazado no se conserva.
- **Luna, Acerca de EN.** Predeterminado. El producto devolvió `ready`
  y el verificador automático lo aceptó. El texto visible incluyó
  `[fact-1]`, `[fact-2]`, `[fact-6]` y `[fact-7]`. La revisión
  funcional rechazó la salida para copiar. Los IDs corresponden a
  metadatos de evidencia.

SHA-256 del control previo con cero admisiones
`ebe6d66f38ff92333fb5d81c4c1f8b4d455470d25215a2e5bef4002cdc040294`.
SHA-256 del JSONL sanitizado de los seis envíos
`1e3298610a640b164d1164f9be73a1f596f760ca31f58ce792c48017dcef2638`.

Se eliminaron los dos perfiles sintéticos y el cierre de sesión
devolvió HTTP 204. La base aislada confirmó seis cierres con ACK, cero
operaciones por conciliar y cero sesiones activas. Se retiraron los
portales, los directorios de autorización, los servicios de QA, el
llavero privado, PostgreSQL y Redis. El llavero original seguía activo
tras la limpieza. La matriz quedó en 38 de 40 antes de la corrección de
Acerca de ES/EN de Luna.

### Corrección de Acerca de

Las nuevas solicitudes de Acerca de guardan la revisión 2 del prompt
del sistema. El prompt fija el idioma del cuerpo y el valor exacto de
`language`, pide un único objeto JSON y reserva las referencias internas
para `evidence_ids`. Server retira los marcadores del cuerpo antes de
validar el texto para copiar. La validación sigue comprobando idioma
declarado, esquema, longitud, enlaces y procedencia de las referencias.

Pasaron 30 pruebas locales focalizadas, Oxlint y el build de Server.
Se cubrieron la prioridad de ES sobre un prompt editorial en EN, la
limpieza de marcadores con preservación de párrafos y la validación
de referencias fuera del texto.

### QA real de la corrección

Se autorizó de nuevo Codex en el llavero aislado del laboratorio. Se
ejecutaron sólo Acerca de ES en Mixto y Acerca de EN en Predeterminado
con OpenAI 1, Agentic, `gpt-6-luna` y `medium`. Ambos recibos confirmaron
la revisión 2 del prompt, un intercambio completado, cierre y ACK
nativos y locales. Las salidas conservaron el rol, las contribuciones
y las tecnologías del perfil en el idioma solicitado. El hipervínculo
quedó como metadato y los textos para copiar quedaron libres de
marcadores internos.

- Acerca de ES `69f7b92c-aef7-4d8a-a458-09ada14dc227`.
- Acerca de EN `f603d1a2-44fa-49c2-b2d9-bb74f6761774`.

Huellas SHA-256 del candidato y sus recibos

- Motor de LinkedIn `993d920282a566cb79720bfa62b6c90322fda7f3f9cb0cb1ddbd6bb53e7858c1`.
- Admisión de LinkedIn `ba38edcf679d68290335c79cbd6ccee512e571478c6afe66ed76ceab0fdca9cf`.
- JSONL sanitizado de ambas filas `196cd1b06ea7c3475d724cd6d5bd4b4aad391c0c507a38cf450c98a1ad97559f`.

Se cerró la sesión sintética con HTTP 204. Se eliminaron el perfil, los
portales y los recursos aislados de QA. Se verificaron cero operaciones
pendientes de ACK. LV2-02 pasó en laboratorio.

[Plan123](../mvp/123-nodia-cv-linkedin-content-plan.md#4-implementación-y-cierre) ·
[CV-LI-05 y CV-LI-06](../QA/nodiaCV.md#contenido-de-linkedin).

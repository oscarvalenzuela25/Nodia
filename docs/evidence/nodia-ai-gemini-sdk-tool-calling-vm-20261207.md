# GTC-01 · Antigravity SDK con funciones de NodiaAI en la VM

El 2026-12-07 se probó el SDK fijado con su motor local en `nodia-vps-lab`.
El proveedor del ensayo fue un peer HTTP/SSE simulado en loopback dentro de
un contenedor desechable `--network none`, con sistema de archivos raíz en
solo lectura. El alcance corresponde a GTC-01 y a parte de GTC-QA-07 y
GTC-QA-08.
La aceptación desde `/nodia-ai` con OAuth Agentic sigue pendiente.
[Plan119](../mvp/119-gemini-agentic-tool-calling-plan.md) ·
[Matriz de QA](../QA/gemini-agentic-tool-calling.md).

## Artefactos verificados

| Fuente | SHA-256 |
| --- | --- |
| Imagen local de Gemini | `69b2120f755791ba5838355440bf183dc4af8fd3b2a48e94a863d2944107d649` |
| Manifiesto SDK `0.1.23` | `fe412d1059c2f9ac9d8637cc90b2007c72a664175f73b5246a27ebf6e7e7ccfa` |
| Motor `localharness` | `f453dbc2d891136a50c56583c2a9d3e20c4593df647cf533b4bf92030760b267` |
| Descriptores `nodia_businesses_list` y `nodia_products_list` del Server base `7d3be2501` | `bb710235decaeb7128d6ba7534ccaec57c95dc9436c7a111b56ae8385114ea66` |

## Resultados del transporte aislado

| Control | Resultado |
| --- | --- |
| Registro de funciones | `ToolWithSchema` entregó exactamente los dos esquemas al protocolo local. El motor conservó las referencias y restricciones, omitió `required: []` en las definiciones internas y añadió `toolAction` y `toolSummary` como requeridos en cada función Python. |
| Solicitud compuesta | Los tres POST locales emitieron `NONE`. El [compositor](../../nodia-gemini-microservice/sdk_chat_catalog.py) verificó esa forma, restituyó los descriptores del registro y aplicó `AUTO` en las tres solicitudes que consumiría el proveedor. |
| Argumentos y seguimiento | El peer comprobó dos callbacks seriales y dos pares `functionCall`/`functionResponse` en el historial. Un ID vino en la respuesta y el SDK asignó el otro dentro del intento. El guard conservó el entero `1`, la cadena larga del filtro y los valores anidados. El callback Python recibió un `1.0` de diagnóstico, y el ticket de un solo uso permitió identificar la llamada original sin devolver el ticket en el historial. |
| Selección y cierre | La selección sintética emitió `thinkingLevel: medium` en los tres POST. Con el límite local de tres, el SDK devolvió `MAX_MODEL_CALLS_EXCEEDED` y el historial acreditó `FINISH / DONE` ligado a la respuesta original. Con límite adicional en una prueba de control, el estado fue `UNSPECIFIED`. Ambos turnos cerraron el proceso del motor. |
| Rechazos | Un caso entregó `page: "1"` y otro incluyó los campos de presentación añadidos por el motor. La validación de la respuesta original rechazó cada variante con un POST local, cero callbacks y cierre comprobado. |

En un control aislado, una respuesta con `q.stock_gteq: 1.0` llegó al hook
previo como `1` y al callback como `1.0`. El host debe conservar el JSON
original y distinguir equivalencia numérica de redondeo al correlacionarlo.
La prueba encadenada usa argumentos que preservaron la huella original.

El runner Python del microservicio en Windows ejecutó 677 pruebas. Pasaron
662 y 15 quedaron omitidas por la suite. Pasaron también el build de Server
y las 58 pruebas de conocimiento. La ficha de Gemini SDK está fuera del
paquete publicado.
La prueba de presupuesto durable SQL y el ACK de chat se realizan sobre el
host integrado. Los POST de la tabla corresponden al peer local.

## Lectura encadenada por ToolGateway

La sonda ejecutó los dos callbacks con el SDK real y entregó sus argumentos
por pipes al `ExecuteNodiaAiToolUseCase` de Server con PostgreSQL desechable.
El primer resultado devolvió el UUID del negocio sintético. El peer usó ese
UUID para pedir Productos y verificó que el historial del SDK recibió la
respuesta del gateway. La consulta devolvió dos productos activos, Arroz con
oferta en `1200` y Muestra con precio regular `0`. PostgreSQL registró dos
recibos `completed` ligados por ID y resultado a los callbacks del mismo
intento. El turno de prueba usó tres POST al peer, alcanzó `FINISH / DONE` y
cerró el motor.

El gateway rechazó `actor_id` adicional y el replay del callback de Productos
después de revocar su grant. Se comprobó que ambos rechazos conservaron los
dos recibos originales. La suite compilada de lecturas también pasó sus
controles de propietario, colaborador, otro negocio, revocación de módulo y
colaboración, grant, filtros y paginación. Se retiraron los recursos
desechables y la instalación de QA siguió respondiendo HTTP 200.
La repetición verificó los tres archivos de prueba de Server byte a byte
contra la rama. Huella SHA-256 del resumen de esa ejecución
`8cdbb45d1a2ccdaceeecd6bc495d6f298798f0494eb8702b642414e121de4705`.

## Comprobación de acceso y datos de contraste para GTC-QA-01

El `--observe` del host base, con sus assets fijados y un perfil nuevo
vacío en un contenedor aislado, devolvió `session_required`,
`authenticated: false`, `model_present: null` y `generative: false`. El
perfil de prueba se descartó con el contenedor. La autorización de Google
se comprobará con el perfil dedicado del candidato.

La API y la web de `localhost:5175` sirvieron el SHA base
`7d3be2501f635ee1715f2297108a9923755b5708`. La base aislada se preparó con un
`super_admin` sintético y 20 productos, mediante las rutas oficiales de
Negocios y Productos y una sesión temporal de `CreateSessionUseCase`.
`auth/me` confirmó la identidad durante el ensayo y respondió 401 después de
revocar la sesión. Se verificaron cero sesiones activas y cero conexiones de
IA en esa base al terminar.

| Negocio | Lectura de contraste de la API |
| --- | --- |
| `GTC-01 QA Negocio A` | 7 activos y 1 inactivo. Los primeros cinco activos por nombre son Almendras `1690`, Arroz `1890` en oferta, Avena `2190`, Cafe `4790` y Harina `1590`, en CLP. Arroz tiene precio regular `2390`. |
| `GTC-01 QA Negocio B` | 12 activos. Se comprobaron dos páginas de 10 y 2. |

Para el ensayo autenticado queda integrar el canal del Worker, reservar los
envíos del SDK antes del POST, desplegar el runtime y autorizar el perfil
Google dedicado. El flujo OAuth del puente usa PKCE y callback loopback
dinámico alcanzable por el túnel de la VM. El catálogo observado y la
selección de modelo con Medio se registrarán con los recibos, terminal y ACK
del mismo turno. La comparación de RAM y CPU requiere un par de turnos
completados con la misma lectura y selección.
[OAuth fijado en ADR-094](../architecture/decisions/ADR-094-teacher-gemini-bounded-sdk-host.md) ·
[Runbook de VM](../mvp/vps-local-vm-lab.md).

## Reproducción de la prueba de transporte

1. Compilar Server con `npm run build`. Desde `nodia-server`, ejecutar
   `node test/fixtures/nodia-ai-sdk-product-tools.mjs` y guardar el JSON UTF-8
   en un directorio temporal. Verificar el hash de los descriptores para ese
   corte. El [exportador](../../nodia-server/test/fixtures/nodia-ai-sdk-product-tools.mjs)
   usa el registro compilado, los contratos publicados y el pin del catálogo.
2. Empaquetar `experiments/probe_nodia_ai_sdk_tool_calling.py`,
   `sdk_chat_catalog.py` y el JSON como `gtc-01-product-tools.json`. El tar
   conserva esos paths relativos. Abrir la VM con el runbook y pasar el tar
   por stdin a este comando. `IMAGE` usa el digest de la tabla con el prefijo
   `sha256:`.

   ```sh
   sudo -n docker run --rm --pull=never --network none --read-only \
     --tmpfs /tmp:rw,nosuid,size=20m -i --entrypoint /bin/sh "$IMAGE" -c '
       mkdir -p /tmp/probe && tar -xf - -C /tmp/probe && cd /tmp/probe &&
       PYTHONPATH=/app exec /opt/nodia/teacher-gemini-sdk/20261102-r01/venv/bin/python3 \
         -B -m experiments.probe_nodia_ai_sdk_tool_calling --catalog /tmp/probe/gtc-01-product-tools.json
     ' < gtc-01-sdk-loopback.tar
   ```

3. Conservar el JSON de resultados con hashes, conteos, tipos de rechazo y
   constancia de cierre. La [sonda](../../nodia-gemini-microservice/experiments/probe_nodia_ai_sdk_tool_calling.py)
   utiliza un modelo sintético y no necesita credenciales.

### Repetir con ToolGateway y PostgreSQL desechable

Preparar un directorio de prueba que contenga únicamente los tres archivos
usados en el tar. Crear en ese directorio un ejecutable `run-sdk-probe` que
arranque la misma imagen, monte el directorio en `/probe` en modo solo
lectura y conserve stdin/stdout. El JSON de catálogo se recibe como primer
argumento. En el contenedor usar el punto de entrada de arriba con
`--catalog /probe/gtc-01-product-tools.json --gateway-stdio`; este modo
responde por JSONL al compañero de Node.

Desde `nodia-server`, ejecutar el caso pasando paths absolutos para ambos
archivos de la sonda.

```sh
probe_dir=/ruta/absoluta/sonda
node test/nodia-ai-business-reads.integration.mjs --sdk-gateway-probe \
  "$probe_dir/run-sdk-probe" "$probe_dir/gtc-01-product-tools.json"
```

El [compañero de prueba](../../nodia-server/test/fixtures/nodia-ai-sdk-gateway-stdio.mjs)
verifica que el catálogo coincide con los descriptores visibles del grant
sintético. Ejecuta `ToolGateway`, coteja ambos resultados y recibos, prueba
la revocación y espera el cierre de la sonda. PostgreSQL usa un contenedor
desechable en loopback. En `nodia-vps-lab` se ubicaron sus datos temporales
en el volumen ampliado del laboratorio para evitar saturar la raíz. El
fixture retiró el contenedor y se verificó el cierre de su proceso SDK.

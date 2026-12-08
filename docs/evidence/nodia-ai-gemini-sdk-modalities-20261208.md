# Modalidades del piloto Gemini Agentic SDK

Ronda del 8 de diciembre de 2026 en la rama
`codex/gemini-agentic-tool-calling`. El candidato usa el SDK fijado
0.1.23 de la VM `nodia-vps-lab`. La selección, conexión, esfuerzo,
credencial y ventana de vigencia se conservan por intento.
[Plan119](../mvp/119-gemini-agentic-tool-calling-plan.md) ·
[QA del chat](../QA/gemini-agentic-tool-calling.md).

## Transporte de originales y catálogo

En el binario real, con respuestas de proveedor controladas y sin red
externa, Carbon y Opus enviaron los bytes y MIME exactos de PNG, JPEG,
WebP, PDF, WAV, OGG, WebM, MP3 y MP4 de audio. También completaron un
turno con cuatro originales y una continuación de herramienta. El
guard compara los originales en el orden autorizado y comprueba la
proyección de historial del binario antes de conceder el siguiente POST.

Pasaron 24 MiB de originales (20 + 4) y un prompt de 180 KiB en la
misma petición de ambos modelos. El candidato acepta hasta cuatro
originales, 20 MiB por archivo y 24 MiB en conjunto. Las pruebas a
28 MiB se detuvieron en el binario sin un POST. A partir de 200 KiB
el binario truncó el texto y el guard detuvo el envío. Los límites se
proyectan en la API de adjuntos por conversación. La acreditación de
un MIME exige selección y sesión exactas, lectura verificable del
original, cierre y ACK. El soporte de serialización con proveedor
simulado acredita el transporte.

La acreditación real usó la conexión 1, `gemini-4-carbon-medium`
y esfuerzo `medium`. Cada sonda entregó sólo un original sintético,
obtuvo el marcador esperado y registró un permiso, cierre y ACK.
La API privada anunció el MIME después del ACK. Se conservaron
metadatos de la prueba con el alcance exacto del adaptador y sesión.

| Formato | Intento real | Prueba terminal |
| --- | --- | --- |
| PNG | `efe4d901-244f-4406-b6bf-8aa1e98df690` | `de1c1a46-30e7-4192-99dd-a9801d6edeed` |
| PDF | `b4cd0711-73aa-475f-bb05-38f8e09a0706` | `8f6d4424-4e6b-45de-8e46-eee55bceb5e3` |
| WAV | `b9d96cb4-6228-4081-a82d-ece24cb7f6e6` | `cf85bb11-facb-4868-8037-3da8fc82f71c` |
| JPEG | `1ba3b475-7189-4661-be46-6e24c87f9031` | `b3b35001-2059-4b96-a90b-28a76a690f08` |
| WebP | `027fc88a-cd24-4854-a053-2b633bffea29` | `ce5e04c1-370e-4e4f-bb2d-cdbe20c35c82` |

Los esquemas compilados de Productos CSV, Proveedores CSV, archivo
de factura y OCR pasaron la proyección JSON de Carbon y Protobuf de
Opus. El guard restaura el esquema publicado, incluida la unión
`oneOf` de OCR omitida en la proyección Protobuf. La validación de
argumentos, permisos y resultados pertenece a ToolGateway. Las
descargas se verifican por la ruta privada de Nodia.

## Compactación, OCR y artefactos

La compactación conserva el historial original y resume los mensajes
autorizados con la selección del turno. Usa el catálogo SDK vacío,
un permiso de despacho y un resultado JSON verificado. El Worker
vincula el resumen al intento original y comprueba su ACK v4 antes
de continuar. La suma de permisos de resumen y respuesta se somete
al mismo presupuesto del turno.

Para OCR conversacional el candidato proyecta sólo los MIME de
factura acreditados en la selección. Una solicitud explícita de
extracción envía una referencia al planificador. La extracción se
arma después del cierre y ACK del planificador y recibe el original
autorizado y verificado por SHA-256. Usa la selección original, una
petición sin herramientas de negocio y el contrato de resultados de
factura. La revisión del borrador queda en NodiaAI.

El perfil de negocio incluye los tres artefactos publicados según
los permisos vigentes. La herramienta entrega la referencia privada
y la descarga reautoriza el acceso antes de obtener el archivo.

### Primera ronda desde la API del chat

Se ejecutó en clones PostgreSQL y Redis desechables, con un
`super_admin` sintético y la conexión SDK real de la VM. Los casos
que requieren archivos usaron el servicio de almacenamiento de
Nodia contra un destino S3 local con fixtures sintéticos.

- **Originales PNG y PDF con Carbon en Medio.** Los turnos
  `b43c9303-2f31-45fa-8738-ee0256f3b86d` y
  `55e85437-96b9-4459-a5c8-5b82967600db` devolvieron sus marcadores
  exactos con un POST y ACK v4 cada uno. La subida y la lectura
  privada conservaron los SHA-256 y el GET anónimo devolvió 401.
  Reabrir los chats registró cero envíos adicionales.

- **Compactación de Opus en Medio.** El turno
  `f668379e-949c-4a29-8be6-cb4f0e853e91` conservó seis mensajes
  originales de 159744 bytes y extrajo seis citas literales en un
  resumen de 562 bytes. La respuesta recuperó el marcador que
  existía sólo en el historial. La etapa de contexto
  `c06ea413-08bb-4a4c-ad6e-5c8234758b7d` cerró y registró ACK
  antes de iniciar `f610d362-72f2-4cc2-8b31-09c97f7c4d65`.
  Quedaron dos permisos, ambos con ACK v4 y cero llamadas de
  negocio. Reabrir conservó el historial, el resumen y el presupuesto.
- **CSV de Productos con Carbon en Medio.** La llamada de lectura
  del turno `3c171555-e059-4b3d-ad7c-bf14ba18fd44` publicó el
  artefacto `645282df-43fd-4a39-b25d-31e0476897a3`. El GET
  autenticado descargó 1242 bytes con 12 filas y cotejó columnas y
  stock con el fixture. La descarga fue privada, con 401 en la
  variante anónima. La generación de la respuesta final agotó el
  plazo y dejó el turno fallido con conciliación y ACK. El artefacto
  se verificó por su referencia persistida sin repetir la inferencia.
- **OCR conversacional con Carbon en Medio.** La preparación
  `0852adb6-a808-455f-ab5f-71d79c118fd5` completó con dos POST y ACK.
  En `5bb39cf2-0002-4f88-bebc-1960cb5683ac` el planificador cerró
  con ACK v4, se abrió la extracción separada y se cargó su permiso
  como tercer POST. La extracción agotó el plazo, se concilió y
  registró ACK. Ese intento dejó cero borradores válidos.

Desde el último permiso durable hasta el terminal de tiempo agotado
transcurrieron 30,252 s en CSV y 35,281 s en OCR. El guard limitaba
cada espera de respuesta a 30 s dentro del intento de 120 s acordado
con Server. El ajuste permite usar el tiempo restante del intento
para esa espera. La conexión sigue acotada a cinco segundos y el
supervisor sigue cerrando al vencer el plazo absoluto. Cada POST
conserva su permiso y las respuestas inciertas se concilian sin replay.

### Verificación con el plazo de respuesta corregido

- **Original WAV con Carbon en Medio.** El turno
  `b6ea7e12-8724-466d-9f26-2af32a44108f` devolvió el marcador hablado
  esperado con un POST, cierre v4 y ACK. El original de 115324 bytes
  conservó su SHA-256 y el GET anónimo devolvió 401. La reapertura
  registró cero envíos adicionales.
- **Descarga CSV de Productos con Carbon en Medio.** El turno
  `c8f8a31f-777d-4842-9a4f-b06be111de93` completó dos POST y una
  lectura, cerró y registró ACK v4. El evento de chat
  `7caaf85f-257d-4837-9588-99fc499bed66` entregó la referencia que
  consume el control de descarga. El GET autenticado devolvió
  1242 bytes y las 12 filas esperadas. El GET anónimo devolvió 401.
  Reabrir conservó el resultado y el presupuesto. El caso cubrió
  la API y el contrato del evento que usa el Client.

En OCR, Carbon en Medio completó la preparación
`1b71fb03-fec6-4abf-8669-62790021a2c0` y cerró el planificador de
`c41a6260-ec92-4842-b5a1-04b564b88dc7` con ACK. La extracción
`afebda64-eec9-4d1f-a528-05617cc4fdf6` usó un permiso. Nodia inició
la cancelación 110,497 s después de ese permiso, al agotarse el plazo
de etapa. La conciliación y el ACK terminaron sin reenvío y sin borrador.
El turno quedó `failed` con `nodia_ai:outcome_unknown`. El ajuste
elimina el corte anticipado de 30 s. La extracción OCR con esa selección
sigue pendiente de un resultado real verificable.

## Paquetes y controles

| Componente de la VM | SHA-256 del paquete |
| --- | --- |
| Adaptador Native de originales y primera ronda | `890480871206218b557f05d79bdd1bfa920fc11a7500340eb5118d4cc8503eb7` |
| Adaptador Native con el ajuste de espera | `9ac23ea57d11b456bfcbfec5a608f3a63c7b2e0e8e97dce5f9938c69fae86f5f` |
| Server y Worker | `6076ec60f6d63efc4b177918557f9cddffb0ef4e6f42e135399833aaf52632e3` |

Native quedó instalado y verificado sobre el volumen de la VM.
`GET /health` devolvió 200 y las rutas privadas rechazaron la
consulta anónima. El recambio conservó seis contenedores anteriores
verificados, el perfil OAuth y la bitácora de intentos. El archivo
candidato de Server y Worker se verificó en el volumen antes de
crear los entornos desechables. Server y Worker del piloto principal
siguen en `server-cecdc07476f3` mientras el candidato de modalidades
espera la acreditación de OCR.

Se retiraron ambos clones, sus servicios y los archivos de QA. La
verificación final encontró cero sesiones, trabajos y ACK pendientes.
Los dos puertos web de la VM devolvieron 200 y la API del piloto
devolvió 401 para la consulta anónima de sesión. El túnel de Windows
en `localhost:5175` respondió 200.

Pasaron 1242 pruebas focalizadas de Server (una omitida), tipos de
producción, lint de los archivos TypeScript modificados y el build
de Server. Pasaron las 58 pruebas de conocimiento y el control de
los pins de fuente y distribución. La ficha candidata se mantiene
fuera del catálogo publicado.

La suite final del microservicio registró 707 pruebas correctas
y 15 omitidas en Windows. El ajuste de espera incluye una regresión
que comprueba el plazo largo, el plazo menor a cinco segundos y un
solo despacho por caso.

## Elegibilidad y retiro

El catálogo de la conexión SDK 1 de la VM guardaba 17 identificadores
con sus nombres. La observación carecía de un destino de generación
`IMAGE` acreditado para esa cuenta. El guard de chat mantiene un
target de texto explícito y el endpoint legado de imagen usa su propio
perfil CLI. El candidato anuncia la incompatibilidad de `/imagen`
en la conexión SDK y la rechaza antes del despacho. Habilitarla
requiere acreditar el destino de imagen en esa misma conexión y
reservar cada intercambio, incluida la generación de imagen.
[Guía del SDK](https://antigravity.google/docs/sdk/streaming/#generate-images-with-builtintoolsgenerate_image).

Los validadores y límites compartidos viven en `native_wire.py`.
El presupuesto de contexto, el contrato de factura, el OCR nativo y
la generación de imagen pueden importarse con el módulo del puente
ausente. El lanzador legado conserva el mismo punto de entrada y
se probó su respuesta por stdio byte a byte. El corte general
queda bloqueado por la paridad de modalidades y las variantes de QA.

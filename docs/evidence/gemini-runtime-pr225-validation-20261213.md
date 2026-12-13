# Validación del runtime Gemini para el PR #225

Ronda del 2026-12-13, America/Santiago. El PR #225 presenta `5f92e066d`.
El árbol Gemini de ese commit es `2997d06be8c116be445daa831875e5c8728fd5cc`.
[PR de promoción](https://github.com/oscarvalenzuela25/Nodia/pull/225) ·
[CI del commit](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49146154974).

## Paquete y pruebas aisladas

- La imagen Linux AMD64 se construyó desde un archivo Git de ese árbol.
  Pasaron 722 pruebas sin red y `pip check`. La API respondió `200` a
  salud, `401` sin token o con token incorrecto y `200` al consultar
  el estado con un token sintético. Sin sesión del proveedor, disponibilidad
  devolvió `503`.
- El operador produjo el paquete SDK de esquema 2 para el commit exacto.
  Su manifiesto tiene SHA-256
  `11ae740ee028cbdb9ce7d13e9fe45fad9824c0644da7865d73a2579fe5b22508`.
  El constructor revisado verificó la capa del SDK, su manifiesto y la
  importación de `google.antigravity` con red deshabilitada.
  La imagen local es `sha256:cf563df9b4faa96872dacb353e0185ed73eaa10bf6b264dd57f21bd9fc3d114a`.

## Recuperación del piloto

El helper de Hyper-V se ejecutó según la nota **Levantar y actualizar la
VM interna** de Obsidian. La primera invocación registró un rechazo de
permisos. La elevación mediante UAC inició la VM con la identidad
esperada y la conexión SSH fijada verificó `nodia-vps-lab`.

Antes de recuperar el piloto, sus unidades transitorias API, Worker y
nginx devolvieron `not-found`. Los puertos de QA `8081` y `18037`
carecían de respuesta. La raíz del invitado informó 100 % de uso y el
volumen ext4 dedicado seguía presente sin montar. Se usa el UUID de la
guía para recuperar ese volumen antes de iniciar el candidato.

El montaje por UUID dejó 30 GiB libres en el volumen de QA. El
contenedor Native histórico arrancó en loopback y devolvió HTTP 200
en salud. El catálogo privado devolvió `runtime_unavailable`, sin
sesión confirmada y con cero solicitudes generativas. El SDK y su
manifiesto estaban disponibles. El contenedor reiniciado carecía
del directorio de contención que necesita el ejecutor. Se revisa
el helper de contención con sus huellas antes de repetir el catálogo.

El helper repuso la contención sin ampliar capacidades del contenedor.
El catálogo de QA confirmó la sesión y 17 modelos con cero inferencias.
La comparación de los archivos del runtime histórico contra el candidato
encontró 65 de 66 huellas iguales, incluidas las fuentes Python y el
lock del CLI. La lista de dependencias difería. La instalación histórica
carecía de `jeepney==0.9.0`; el resto de las versiones requeridas y el
manifiesto SDK coincidían. Se prepara una copia de prueba acotada del
contenedor con el código y la dependencia del candidato.

La prueba funcional y la atestación productiva permanecen abiertas.
El paquete y la prueba aislada acreditan los bytes del candidato. El
[último CD exitoso](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49056748640)
observó el árbol `39aee4bccd178dbf1403460763eec5a1b2024ab8`.

## Prueba desde NodiaAI con el candidato

El overlay de laboratorio verificó 66 huellas del runtime, incluidas las
fuentes y los locks, con cero diferencias. La capa del SDK y el perfil de
QA se conservaron dentro de la VM. El contenedor de prueba se abrió en
loopback con la contención adjunta, HTTP 200 de salud y
`jeepney==0.9.0`. La cola histórica sólo tenía filas terminales antes
del recambio y no había propietarios SDK pendientes.

El artefacto Server y Worker del CI proviene del merge sintético
`e1cf6c89`, cuyo árbol coincide con `5f92e066d`. En la VM se instaló su
lock con Node 24.22.2 y se aplicaron 31 migraciones pendientes a un clon
del PostgreSQL de QA. Server, Worker, Redis y nginx quedaron aislados.
El endpoint normal `/api/v1/auth/me` devolvió 401 antes de la sesión y 200
con la única cuenta sintética `super_admin`.

El primer Client, descargado del CI del PR, no tenía `VITE_API_URL` en la
compilación. El navegador pidió `/nodia-ai/conversations` sin el prefijo
`/api/v1` y recibió el HTML de la SPA con HTTP 200. El intento se
detuvo antes de enviar un turno. El laboratorio necesita reconstruir el
mismo Client con `VITE_API_URL=http://localhost:5175/api/v1`; el workflow
de producción obtiene la URL pública desde su paso de configuración.

El Client recompilado con Node 24.22.2 y la URL del laboratorio pasó
typecheck y build. El navegador recuperó las conversaciones por
`/api/v1` y abrió la selección Gemini Agentic para el chat nuevo.

El primer intento de selección Carbon en Medio devolvió
`nodia_ai:adapter_unavailable`, antes de admitir un mensaje. La consulta
privada de metadatos reprodujo `runtime_unavailable` y cero inferencias.
El guard del SDK exige que seis archivos de arranque y contrato pertenezcan
a root. El overlay los había extraído como operador (UID 1000), aunque
sus bytes coincidían. La corrección de laboratorio es dar propiedad root
y permisos de sólo lectura al material público del overlay.

Con la propiedad corregida, Native observó una sesión autenticada y 17
modelos con cero inferencias. La API normal de Nodia devolvió elegibilidad
para la conexión 1, Agentic, `gemini-4-carbon-medium`, Medio,
`supports_tools:true` y `supports_mcp:false`.

GTC-QA-01 pasó desde el navegador en un chat nuevo. El turno
`4d24b9a6-9170-4f99-90a7-07202bc2e167` devolvió los cinco precios vigentes
del Negocio A en orden y un total de siete activos. El recibo de Productos
aplicó negocio exacto, actividad activa, página 1, límite 5 y orden por
nombre. Arroz se mostró a $1.890 CLP de oferta sobre $2.390 CLP regular.
El turno cerró con tres despachos, dos llamadas de lectura
(`nodia_businesses_list` y `nodia_products_list`), cero mensajes MCP y
ACK HTTP 200 para el intento `07ebf397-d0a2-45ea-a974-1d2292a993d0`.
Al recargar, Nodia conservó la respuesta y los contadores 3/2/0. No quedó
ocupado el recurso del runtime. En Negocios, la pestaña Market del
mismo negocio confirmó siete activos y los precios vigentes
$1.690, $1.890, $2.190, $4.790 y $1.590 CLP.

La segunda selección explícita, `gemini-4-neon-medium` en Agentic y
Medio, devolvió el marcador sintético `PR225-TEXTO-GEMINI-NEON`.
El turno `9cb9284d-1da5-49e9-9075-08e573fc9f8e` consumió un despacho,
cero consultas y cero mensajes MCP. El ACK del intento
`52e4003c-2d4f-4544-8a3d-5ffebdea73af` devolvió HTTP 200.

En OCR, el primer PUT del PDF sintético devolvió
`nodia_ai:attachment_upload_unavailable` y quedó rechazado. El archivo
nunca llegó al inspector Gemini. Una escritura de control de 1 KiB como
el mismo usuario devolvió `ENOSPC` en `/tmp` y pasó en el volumen de QA.
Los servicios de prueba necesitan `TMPDIR` en ese volumen para guardar
la subida antes de inspeccionarla. El ensayo usa un servicio S3 local
de pruebas y no consume ni modifica almacenamiento de producción.

Con `TMPDIR` en el volumen de QA, Nodia validó el PDF de una página y
1.053 bytes con SHA-256
`42e2b37b84262e204f408f9fba22aeb2c94ab119d72d6a75fac656419842b28c`.
El turno `b5d445ea-1e52-4aa6-9d50-93a6a175f6bc` resolvió el negocio,
preparó la solicitud OCR en espera de proveedor y cerró con ACK 200.
Una confirmación explícita dentro del chat inició el turno
`35c6cf7c-b1ff-407c-8322-2459f80791f8`. La consulta
`nodia_providers_list` verificó el proveedor de prueba. El planificador
agotó el plazo con `nodia_ai:outcome_unknown`, antes de abrir una etapa
de extracción. El intento `01aea601-0c7c-412e-bf88-a474998031d0`
registró cancelación, conciliación y ACK HTTP 200. La recarga conservó
dos despachos, una consulta, cero mensajes MCP y cero borradores. No
quedaron operaciones SDK abiertas. Los conteos de facturas, productos,
movimientos de caja, pedidos y pagos conservaron sus valores 0/20/1/0/0.

Se revocaron dos sesiones temporales y se retiraron el navegador, las
unidades de prueba, Redis, el almacenamiento de prueba y el clon de
PostgreSQL. El Native histórico volvió a responder HTTP 200. El
resultado acredita texto y lectura de productos para las selecciones
ejercitadas. La extracción OCR queda bloqueada. El candidato sigue sin
atestación productiva para su árbol Gemini y no se promovió el PR #225.

## Corrección del turno de planificación

El seguimiento del intento `01aea601-0c7c-412e-bf88-a474998031d0`
ubica el agotamiento en la respuesta del planificador posterior a
`nodia_providers_list`. Nodia no recibió una solicitud durable de
extracción. El recibo de la etapa OCR y el de planificación son
independientes. El [ensayo anterior de modalidades](nodia-ai-gemini-sdk-modalities-20261208.md)
también registró un timeout posterior, ya en la extracción.

En una preparación pendiente, `request` acepta `provider_name` si
el mensaje actual contiene el nombre literal del proveedor. La
resolución es exacta y exige una única coincidencia activa dentro
del negocio. El recibo conserva el ID resuelto y lo revalida por
identidad. La alternativa por `provider_id` sigue disponible. El
plazo y el presupuesto permanecen intactos, igual que el cierre y
ACK del planificador antes de armar la extracción.

La comprobación de conocimiento rechazó un ajuste a la ficha publicada
con `approval_hash_mismatch`. La ficha aprobada conserva su contenido.
La evidencia del cambio técnico se registra aquí hasta una revisión
documental explícita.

La prueba de arranque publicado detectó además
`nodia_ai:knowledge_release_invalid` cuando el esquema ejecutable
cambió sin actualizar el binding. Se fijaron los bytes del esquema
revisado en [el contrato técnico](gemini-ocr-provider-resolution-r01.schema.json)
y se actualizaron el registro, el binding y el catálogo. Los bytes de
la ficha y del contrato histórico aprobado se conservaron.

Pasaron 204 pruebas dirigidas y 21 comprobaciones de PostgreSQL y Nest
con el manifiesto publicado. La integración comprobó la resolución por
nombre aunque otro negocio tenga un proveedor homónimo. También verificó
la propiedad del adjunto, el ámbito, la revocación, el bloqueo de fila
con dos conexiones y el rechazo de un segundo consumo. El build de QA
verificado usa SHA-256
`2e44823894907890dc35ff5b1908387cb152f3208ab9a6551fc5f7acba222334`.

### Reensayos reales

- **PDF, Carbon en Medio.** El turno `cbcc51dc-95ff-4005-ad20-b5fb82f73c58`
  resolvió el proveedor 1 con `provider_name`. El planificador cerró con
  dos permisos y una llamada a `nodia_invoices_ocr request`. La etapa
  separada `dba53e71-31d7-4d63-9a9a-4cd4229b13d1` abrió un permiso
  de extracción, agotó su ventana y dejó `nodia_ai:outcome_unknown`.
  Cancelación, conciliación y ACK devolvieron HTTP 200. No hubo borrador
  ni reenvío.
- **PNG nuevo, Carbon en Medio.** El turno
  `ef551bce-3dd3-438a-8f9d-da28d31467a5` pasó por la misma ruta por
  nombre. La extracción `00e1c4dc-aebf-45fc-be1f-40039a6ad174`
  completó en 40,641 s desde su inicio hasta el terminal del turno.
  Guardó el folio 27154, total $3.570 CLP, fecha 2026-12-13 y dos
  partidas. Se mostró el resultado en NodiaAI. El ACK devolvió HTTP 200.
  La cuenta de facturas, productos, movimientos de caja, pedidos, pagos
  y tiendas permaneció 0/20/1/0/0/0 en el clon.

El permiso y el contador se escriben antes de llamar al transporte. Un
timeout con ACK acredita cierre local y resultado remoto desconocido.
La evidencia disponible del PDF no identifica la fase exacta de la
conexión HTTP. El éxito de un PNG acredita esa selección y modalidad.

### Ensayo PDF con respuesta estructurada

Se probó en el clon un cambio temporal que pide `ANY` con la única
función permitida `finish` para un PDF sin herramientas de negocio.
La variante usó el mismo modelo, esfuerzo y plazo. Pasaron 722 pruebas
Python aisladas antes del ensayo. El PDF de un folio nuevo tenía
SHA-256 `d52c75bcae5a3acfbf6caf1664c0100b7510be52ba8aa96f425d94686ccef74b`.

El turno `386adc29-ddef-4749-94fa-169246ee0d16` cerró la planificación
y programó el intento de extracción `d73f639b-75fe-478b-ab9c-5e10ba388193`.
El cambio tampoco produjo un borrador. Una conexión TLS del contenedor
asociada temporalmente a la etapa recibió bytes de forma sostenida
hasta el cierre. La muestra registró 23.286 bytes recibidos a las
20:12:01 UTC. La observación de TCP no identifica el contenido ni
demuestra que el proveedor enviara un resultado final válido.
Nodia mantuvo `nodia_ai:outcome_unknown`. Cancelación, conciliación y ACK
devolvieron HTTP 200. La recarga conservó el fallo sin reenvío.
El guard temporal no forma parte de la corrección local.

El PDF sigue bloqueado y el PNG quedó verificado en Carbon/Agentic/Medio.
No se inició la acreditación productiva del PR #225.

Se revocó la sesión sintética y se cerraron los servicios, puertos,
almacenamiento y base de datos del clon. El runtime histórico volvió a
responder HTTP 200 con la contención verificada. Quedaron cero trabajos
abiertos y cero slots retenidos.

### Integración de la corrección y diagnóstico del transporte PDF

El [PR #226](https://github.com/oscarvalenzuela25/Nodia/pull/226) pasó
la [CI de su revisión](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49158551461)
y quedó integrado en `development` con el merge `1ab863882`.

Un clon nuevo ejecutó por la interfaz de NodiaAI el PDF sintético
27156, SHA-256
`4b7b629fb4020625ec26b1a7f9cc3c206fe0f8b7a7c5b79ada853aed80813153`.
El guard temporal `717bf2c9` conservó bytes, modelo Carbon, esfuerzo
Medio y plazo de etapa. Agregó `MEDIA_RESOLUTION_LOW` a la parte PDF
ya verificada. El turno `6b2664de-0e31-4fad-9f65-ca30da1f7d2e`
cerró la planificación con dos permisos y ACK. La extracción
`e386f06c-a48c-42be-a555-0e9837ac2856` consumió un permiso.

El proveedor abrió la respuesta HTTP 200 a los 4,135 s desde el POST.
Se observaron al menos 18.969 bytes de respuesta a los 111,446 s
sin registrar fin de lectura ni una respuesta validada. La observación
acredita que la espera ocurrió durante la respuesta. El diagnóstico
se limitó a hitos y tamaños.
La cancelación, la conciliación y el ACK devolvieron HTTP 200.
El turno conservó `nodia_ai:outcome_unknown` tras recargar, con
cero borradores, facturas, tiendas, pedidos o intentos de pago.

El control con el folio 27157 conservó la resolución del ensayo anterior,
el PDF original de SHA-256
`6012e4d1f1bd704d7e5c2f48fc430733f47f12298474d9de60dc739e6e7eb38d`,
la selección y el presupuesto. El guard temporal `2b017fb1` usó una
respuesta única del proveedor y conservó el contrato de entrega al SDK.
La extracción `87145dd5-02d4-42ae-8095-eee28f211159` inició un solo POST
tras el cierre de planificación. El plazo venció sin recibir cabeceras
HTTP del proveedor. Cancelación, conciliación y ACK devolvieron 200.
La recarga conservó `nodia_ai:outcome_unknown` y tres permisos totales
en el turno `c2fb2d9d-9057-4a3d-b936-4bc40af7364d`, sin reenvío.
La auditoría final del clon registró cero borradores, propuestas,
facturas, tiendas, pedidos e intentos de pago.

Ambas variantes temporales quedan fuera del candidato. La extracción
PDF sigue sin acreditación. El merge simulado entre `development`
`1ab863882` y `master` `b81eddaf2` fue limpio. El candidato conserva
el árbol Gemini `2997d06be8c116be445daa831875e5c8728fd5cc` y
queda pendiente su atestación productiva para el PR #225.

Se revocó la única sesión sintética y se retiraron el túnel, API,
Worker, nginx, S3 y los contenedores del clon. Quedaron cero sesiones,
trabajos, slots y puertos del clon activos. El Native histórico
`18037` volvió a responder HTTP 200 con la contención verificada.
Los archivos residuales del clon quedaron en el volumen privado del
laboratorio. Las capturas quedan fuera de Git.

### Alcance aprobado de OCR de imágenes

El usuario acotó este corte a imágenes. El control abarca Gemini
Agentic por CLI y SDK. El alcance de la lectura general de adjuntos
se conserva por formato acreditado.

Desde NodiaAI y con Carbon en Medio, el candidato SDK completó el
PNG sintético de folio 27158, SHA-256
`6d64bc747b2146f49dfc8ea73a0034db75216123073b01c50473f881f2107eab`.
Server/Worker usaron `ocr-image-only-74b547ff` y el Client
`ocr-image-only-client-516512e7`. El turno
`aaf36a51-6be8-4018-a649-61eb2d0f9c58` registró dos permisos de
planificación y un permiso de extracción
`9102dd8d-b48b-47a7-8803-eb23c7099c42`. Tras recargar, la interfaz
mostró el folio 27158, total $4.284 CLP, fecha 2026-12-13 y dos partidas.

Con Server/Worker `ocr-gemini-image-only-r2-780d9462` y Client
`ocr-image-only-client-feedback-fa1a2238`, una solicitud explícita de
OCR con el fixture PDF devolvió HTTP 409 con
`nodia_ai:invoice_ocr_image_required`. Client mostró el aviso para
adjuntar una imagen y conservó el borrador. La conversación
`c46d8e7a-5235-4ec7-a6a9-85c61d60fc76` quedó con cero ejecuciones,
permisos y slots reservados.

El inventario protegido del VPS confirmó que el perfil OAuth de CV y
los cuatro hashes de material seguían vinculados al recibo anterior.
El mismo contenedor de Gemini había reiniciado y cambió su PID y hora
de inicio. El verificador devolvió
`gemini_cv_attestation_generation_changed`. El árbol activo seguía en
`39aee4bccd178dbf1403460763eec5a1b2024ab8`. El candidato requiere
la acreditación de la imagen del nuevo árbol.

# Plan123 — Contenido de LinkedIn en Nodia CV

> Propuesta R02 · 2026-12-17 · `codex/nodia-cv-linkedin` desde `origin/development` (`3674c7320`). V1 y V2 publicadas por separado el 2026-12-18.

[Maqueta histórica de V1 a V3](../features/nodia-cv/linkedin-mockup.html) ·
[Diseño del editor](../features/nodia-cv/ui-design.md#22-contenido-de-linkedin) ·
[Guía de Perfiles](../features/nodia-cv/ui-design.md#2-perfiles) ·
[ADR138](../architecture/decisions/ADR-138-nodia-cv-linkedin-content.md) ·
[QA CV-LI](../QA/nodiaCV.md#contenido-de-linkedin) ·
[Resultados V1](../evidence/nodia-cv-linkedin-v1-local-20261217.md) ·
[Entregas V1 y V2](../evidence/nodia-cv-linkedin-delivery-20261218.md) ·
[Ficha candidata](../nodia-ai/knowledge/nodia-cv/features/linkedin-content.md).

## 1. Alcance

| Entrega | Cuenta con acceso a Nodia CV | Visitante demo |
| --- | --- | --- |
| V1 | Editar, guardar, previsualizar y copiar **Titular** y **Acerca de** en español o inglés, con enlace opcional en Acerca de. | Mismo flujo manual en IndexedDB. |
| V2 | Generar cualquiera de los dos campos desde su botón de IA, revisar el resultado editable y aplicarlo al borrador. | Flujo V1. |

Trayectoria, aptitudes, tecnologías y demás información profesional siguen manteniéndose en el perfil de Nodia CV. En V2 son contexto opcional de generación. El usuario pega los textos en LinkedIn en el idioma correspondiente. Nodia registra la última revisión del perfil consultada y su propio borrador. La gestión del perfil secundario de LinkedIn se hace en escritorio. [Ayuda sobre idiomas de LinkedIn](https://www.linkedin.com/help/linkedin/answer/a570288).

## 2. V1 · Editor, idiomas y copia

1. En **Nodia CV → Perfiles**, **Contenido para LinkedIn** abre el diálogo del perfil guardado. Mostrar Editar, Duplicar, LinkedIn y Eliminar en escritorio. En móvil, conservar Editar como acción principal y colocar LinkedIn en el menú. El icono tiene tooltip y nombre accesible con el nombre del perfil.
2. A partir de 900 px, editor a la izquierda y vista previa a la derecha. En móvil, diálogo de pantalla completa con **Editar / Vista previa**. Mantener cabecera con nombre del perfil y cierre, pie con **Cancelar** y **Guardar cambios**, foco devuelto a la acción de apertura y borradores comunes entre vistas.
3. Al abrir, mostrar sólo las variantes guardadas. Si es el primer uso, iniciar con el idioma principal del perfil (`es` en legados sin idioma). En la entrega V1, cada pestaña tenía una X independiente con dos idiomas y la acción de agregar quedaba al extremo derecho. El control vigente se describe en [§6](#6-ajuste-visual-del-editor--2026-12-19). Agregar un idioma faltante lo abre en vacío. Mantener una variante como mínimo, igual que en el perfil. Quitar una variante con contenido requiere confirmación y se persiste al guardar. Reagregarla antes de guardar restaura su borrador. Reagregarla después de guardar crea una variante vacía. Permitir navegar las pestañas y acceder a las acciones de idioma por teclado.
4. Copiar cada campo como texto plano desde la vista previa, incluso antes de guardar. Ocultar copia en campos vacíos. Si el portapapeles falla, ofrecer el texto seleccionado para copia manual. Ante error de lectura, mostrar reintento. Ante error de guardado, conservar diálogo, texto, idioma y foco. Confirmar descarte al cerrar, pulsar Escape o navegar con cambios. Localizar textos y toasts con `sileo` en ES/EN. La interfaz y el contenido usan idiomas independientes.

| Campo | Contrato |
| --- | --- |
| `headline` | Una línea opcional de hasta 220 caracteres. |
| `about` | Cuerpo opcional de hasta 2.600 caracteres, incluido el enlace cuando se agrega. |
| `about_link` | Objeto opcional con `label` de hasta 80 caracteres en una línea y `url` absoluta HTTP(S) de hasta 2.048 caracteres. Sin credenciales ni caracteres de control. |

Recortar bordes, conservar espacios interiores y normalizar saltos a LF. Contar puntos de código Unicode. Los límites son de Nodia. Rechazar entradas o resultados fuera de límite y conservar el contenido para corregir. [Titular en LinkedIn](https://www.linkedin.com/help/linkedin/answer/a542926) · [Acerca de en LinkedIn](https://www.linkedin.com/help/linkedin/answer/a553140).

### Hipervínculo en Acerca de

**Agregar hipervínculo** empieza desmarcado y aparece sólo en **Acerca de**. Al activarlo, mostrar **Etiqueta** y **URL** en ese orden, ambos obligatorios. Desmarcar excluye el enlace de lo que se guarda y copia. Los valores siguen en memoria hasta cerrar para poder volver a marcar. Gestionar el enlace por variante, incluido su rótulo localizado.

Componer el texto copiable con el cuerpo, una línea en blanco y una única línea «Portafolio: https://ejemplo.cl». Si el cuerpo está vacío, copiar sólo la línea del enlace. El UI muestra etiqueta y URL, y el texto copiado conserva ambas. La ayuda de LinkedIn describe Acerca de como cuadro de texto y ofrece enlaces de sitio web en Información de contacto. La maqueta representa el enlace copiable en texto plano. [Acerca de](https://www.linkedin.com/help/linkedin/answer/a553140) · [Enlaces de sitio web](https://www.linkedin.com/help/linkedin/answer/a548010).

### Vigencia, guardado y privacidad

- La primera revisión guardada con contenido registra `reviewed_profile_revision` por idioma. Si cambia la revisión fuente, mostrar **El perfil cambió desde la última revisión** donde corresponda. **Marcar como revisado** actualiza esa marca al guardar. Copiar no cambia el estado de revisión. Duplicar perfil empieza con contenido vacío. Eliminar perfil retira su contenido mediante la misma política de baja y restauración de CV.
- **Server.** `GET/PUT /api/v1/nodia-cv/profiles/:id/linkedin-content`. Reusar barrera de módulo y sesión de `NodiaCvProfilesUseCase`. El GET admite lectura global de `super_admin` activo por ID explícito. Guardar exige titular. Respuestas `private, no-store`. Código `400` para DTO, `401` sin sesión, `403` sin módulo, `404` para un perfil inaccesible o ausente y `409` para revisiones obsoletas. El límite de cuerpo de Nodia CV devuelve `413` al exceder 128 KiB.
- **Persistencia.** Una fila privada `nodia_cv_linkedin_contents` por perfil, FK con borrado en cascada, `revision`, `schema_version`, `updated_at` y `variants` JSONB. GET inicial devuelve `revision: 0`, `profile_revision`, `primary_language` y variantes vacías. PUT reemplaza el mapa completo `variants` con una o dos claves de `es` / `en`, junto con `expected_revision`, `expected_profile_revision` y `reviewed_languages`. El Server asigna marcas de revisión y fechas. Bloquear perfil antes de contenido y escribir sólo cambios efectivos. Releer tras pérdida de respuesta y comparar con la intención normalizada. En conflicto, conservar borrador, permitir copiar y ofrecer cargar la revisión actual con confirmación.
- **Demo.** Usar `linkedin-content:v1:<profile_id>` en el store `cvProfiles`, aparte de `current` y `cv-versions`. Leer perfil, comprobar revisiones y guardar o borrar dentro de la transacción con `withVisitorAccess`. Restablecer demo borra los registros. Avisar a otras pestañas y preservar el aislamiento con cuenta, sin llamadas HTTP a endpoints de producto. [Contrato de demo](117-browser-demo-mode-plan.md#4-persistencia-y-contratos-técnicos).
- **Client.** Montar `CvLinkedInContentDialog` desde `ProfilesList` en `NodiaCv.tsx` y `DemoCvProfiles.tsx`. Usar MUI/Emotion, React Hook Form, Zod, entradas compartidas, query por perfil y alcance, Boneyard para carga inicial y soft loading con datos. Cargar al abrir con reintento local. Registrar métodos Server en `http-module-policy.ts`. Ignorar respuestas de otro perfil o sesión.

## 3. V2 · Generación para cuenta

### Experiencia y selección

Codex descubre modelos y esfuerzos y permite ejecutar una selección compatible desde el primer turno. En Codex 0.173.0, `model/list` ofreció ambos modelos de la prueba y dos hilos efímeros completaron el encargo sintético con `gpt-6.3-astra` y `gpt-6.2-astra`, ambos en `medium`. Se pidió un titular en inglés con instrucciones en español y salida JSON. Nodia reusa la selección exacta de **Generar CV** y pide confirmación del campo, del contexto que entra al proveedor y del uso de la conexión. La prueba de referencia corresponde a la cuenta del harness Codex. [Codex App Server](https://learn.chatgpt.com/docs/app-server#models) · [Inicio de turno](https://learn.chatgpt.com/docs/app-server#start-a-turn) · [Plan113 §20](113-nodia-cv-implementation-plan.md#20-primera-generación-y-recuperación-por-versión--2026-11-26).

1. **Generar con IA** a la derecha de cada campo abre un modal con nombre del campo, idioma de salida y el mismo `CvModelSelector` de **Generar CV**. Elegir conexión, modo `agentic` / `api_key`, modelo y esfuerzo elegible. El selector abre **Configuración de IA** y aplica la selección explícita con **Aplicar configuración**. Usar catálogo y elegibilidad existentes. Conservar selección explícita, incluso si es el primer intento con ese modelo. Informar que la inferencia consume uso de la conexión.
2. Mostrar el check **Utilizar datos del perfil**, marcado inicialmente. El icono de información abre un tooltip flotante al pasar el puntero, enfocar o tocar. Explica que se envían el cargo, resumen, experiencia, proyectos, tecnologías y aptitudes pertinentes. Excluir contactos, referencias personales y adjuntos. Si se desmarca, el proveedor recibe sólo las instrucciones editoriales seleccionadas y los datos del prompt de la persona. Predeterminado sin perfil carece de hechos para redactar. Mostrar una indicación para activar el perfil o aportar datos con Propio o Mixto.
3. Mostrar un grupo exclusivo **Predeterminado / Propio / Mixto**. Aplicar sus reglas de abajo. En Acerca de, permitir revisar y editar la configuración de **Agregar hipervínculo** dentro del modal, precargada desde el borrador. El enlace se añade en Nodia después de generar. El proveedor recibe el presupuesto de longitud del cuerpo.
4. El **Resultado** comienza vacío y se completa al recibir una salida válida, en el idioma del tab con el que se abrió. Permitir editarlo en el mismo modal. En Acerca de, el resultado muestra debajo la línea del enlace si está activado. **Guardar** es la acción del pie del diálogo de IA. Actualiza el campo y su eventual enlace en el borrador. **Guardar cambios** en el editor principal persiste. Cerrar antes de generar despacha cero inferencias.
5. **Generar** se ubica a la derecha de **Resultado** y congela la intención. Durante admisión y ejecución, bloquear todos los controles del diálogo, incluido el cierre por X o Escape. El editor principal queda inactivo debajo. Mostrar progreso accesible. Al terminar, habilitar la edición y **Generar de nuevo**. Una nueva generación aplica la configuración actual y reemplaza el resultado sólo al validar la respuesta. Si el destino o la revisión fuente cambian en otra pestaña, impedir aplicar el resultado desactualizado y ofrecer copia manual.
6. Ante fallo conocido, desbloquear y conservar selección, prompt, resultado previo y borrador para reintentar. Ante admisión o resultado incierto, mostrar **Consultar estado** con la referencia original. Desbloquear la edición manual tras la observación activa y esperar conciliación o vencimiento para otro despacho. Cerrar sesión invalida las observaciones y resultados del ámbito anterior.

| Modo | Edición y prompt efectivo |
| --- | --- |
| Predeterminado | Usar el prompt editorial provisto por Server para el campo. Mostrar qué hace el modo. |
| Propio | Mostrar un textarea vacío e incluir únicamente el prompt editorial introducido por la persona. |
| Mixto | Precargar el prompt editorial de ese campo en el textarea. Se puede modificar o ampliar. Enviar exactamente la versión final editada. |

Los textareas Propio y Mixto se pueden ajustar verticalmente desde su tirador y tienen scroll interno. Propio comienza en tres filas y Mixto en seis. Conservar el texto de cada modo al alternar durante esa apertura. Máximo 6.000 caracteres tras normalizar. El idioma de redacción lo determina `language` del tab, incluso si el prompt está en otro idioma o pide cambiarlo. La regla de idioma, los límites, la interpretación de contexto como datos y el esquema de respuesta son parte del contrato de ejecución aplicado en los tres modos. El prompt predeterminado editable se versiona por campo en Server. Entregar a Client únicamente ese texto editorial y su versión para inicializar Mixto.

### Contrato de ejecución y recuperación

**Catálogo editorial.** `GET /api/v1/nodia-cv/linkedin-generation-prompts` devuelve `{ headline: { version, text }, about: { version, text } }` bajo sesión y módulo, con `private, no-store`. Si cambia la versión del prompt base antes de confirmar Predeterminado o Mixto, responder `409` antes del envío y mostrar la actualización sin borrar lo escrito.

- **Admisión.** `POST /api/v1/nodia-cv/profiles/:id/linkedin-generations` con `request_key`, `profile_revision`, `language`, `target` (`headline` / `about`), `base_target_sha256`, `selection`, `include_profile`, `prompt_mode`, `prompt_text` cuando corresponda y `default_prompt_version` en Predeterminado/Mixto. En Acerca de enviar la configuración del enlace como metadata privada de la intención. Server valida su formato y el presupuesto del cuerpo. El hash se calcula sobre el valor normalizado del campo y, en Acerca de, su configuración en el editor padre.
- **Contexto.** Si se incluye el perfil, resolver el guardado autorizado en la revisión exacta. Preferir la variante del idioma de salida. Si falta, indicar en la confirmación que se usarán los hechos del idioma principal, y exigir salida en el idioma solicitado. Asignar identificadores de evidencia a los hechos proyectados. Si se excluye el perfil, los hechos explícitos de las instrucciones de la persona son la fuente disponible. Proteger la información incluyendo sólo campos pertinentes y midiendo el tamaño antes del envío. El enlace definido en el checkbox se ensambla fuera del transporte.
- **Dispatch.** Usar `NodiaCvSelectionService`, `NodiaCvGenerationWorker`, el ledger `ai_generation_operations` y sus transportes de texto con propósito `cv.linkedin-field.v1`. Revalidar actor, módulo, sesión, revisión, conexión y selección antes de reservar. Una ejecución activa por perfil y titular, con los límites compartidos del runtime. Reservar un único envío con `exchange_limit=1`, sin herramientas, web, continuaciones, rotaciones implícitas ni sustituciones. No compartir artefactos con borradores de CV, PDF o publicación.
- **Recibos.** `202` al admitir. Consultas privadas `GET .../linkedin-generations/current`, `GET .../linkedin-generations/requests/:key` y `GET .../linkedin-generations/:id`, bajo el mismo perfil y propósito. Misma clave con intención idéntica devuelve recibo. Otra intención con la misma clave devuelve `409`. Un `404` temporal de observación conserva la referencia y permite reconsultar. Reusar estados, expiración y recuperación de CV. Comprobar cierre local y remoto incierto en API key, terminal y ACK aplicables en Agentic. Expirar prompt y resultado con la custodia de CV, también en restore. La baja de perfil bloquea retornos y futuros despachos. Registrar IDs y selección sin textos privados ni credenciales.
- **Salida.** JSON estricto con `status: "ok"`, `language`, `value` y `evidence_ids`, o sólo `status: "insufficient_evidence"`. Para perfil usado, validar referencias de evidencia y retirar dependencias de la variante ajena. Si las instrucciones de la persona son la única fuente, `evidence_ids` puede ser vacío. Rechazar idioma declarado distinto, exceso, HTML, valor vacío y propiedades inesperadas. Validar salida como texto plano y pedir revisión humana de hechos e idioma. Los IDs respaldan la procedencia y no acreditan por sí solos cada afirmación.
- **Acerca de.** Fijar en el prompt del sistema el idioma de redacción y su código literal en el objeto JSON. Reservar los IDs internos para `evidence_ids`. Retirar del cuerpo los marcadores de cita como `[fact-1]` antes de validar el texto para copiar. La admisión conserva la revisión del prompt del sistema en la solicitud. La CLI de Codex admite un esquema de salida; el transporte de CV pide el objeto en el prompt y valida la respuesta en Server.

### Prompts editoriales predeterminados

La guía de Recruiter documenta filtros de cargo, aptitudes y búsqueda por palabras clave. Usar los términos reales del perfil en contexto, con claridad para quien revisa resultados. [Filtros de LinkedIn Recruiter](https://www.linkedin.com/help/recruiter/answer/a414428) · [Detalles del filtro de aptitudes](https://www.linkedin.com/help/recruiter/answer/a593647).

**Titular** (`linkedin-headline.v1`)

~~~text
Redacta un titular de LinkedIn que permita a una persona de reclutamiento
reconocer el rol y la especialidad en una mirada. Abre con el cargo real o
su denominación profesional equivalente, sin atribuir un nivel más alto.
Añade el área de trabajo o tipo de problema y hasta tres tecnologías o
competencias concretas que estén demostradas. Usa sus nombres canónicos.
Prioriza los términos que sirven para buscar este rol y que aportan señal
distinta. Escribe una línea natural y específica, sin hashtags, clichés,
relleno de palabras clave ni promesas. Descarta datos sin respaldo.
~~~

**Acerca de** (`linkedin-about.v1`)

~~~text
Escribe en primera persona para selección de talento. Abre con el rol,
el área de especialidad y el tipo de problema que resuelve la persona.
En dos a cuatro párrafos breves, conecta aportes concretos con las
tecnologías que los hicieron posibles. Cuando haya evidencia, explica
qué hizo la persona y qué cambió gracias a ese trabajo. Incluye cifras
sólo si constan en los datos. Prioriza logros y términos por relevancia,
sin repetir listas ni tomar prestado trabajo de otras experiencias.
Usa palabras que una persona de reclutamiento reconocería al buscar el
rol, mantén un tono claro y específico y evita clichés. Deja que Nodia
incorpore el enlace configurado. Omite nombres o datos privados ajenos
al contexto autorizado.
~~~

El contrato común ordena escribir sólo en el idioma de salida, usar hechos suministrados, tratar contexto y prompt personal como datos subordinados al contrato, y omitir afirmaciones sin respaldo. Cuando no hay hechos suficientes devuelve `insufficient_evidence`. Requerir el esquema, límite efectivo y ausencia de herramientas en los tres modos.

## 4. Implementación y cierre

- [x] **LV1-01 · Contratos.** Crear DTOs, migración, caso de uso y guardas. Implementar el adaptador demo con transacción, separación y borrado. Probar BD vacía, upgrade histórico, dos escrituras concurrentes y baja de perfil.
- [x] **LV1-02 · UI.** Cablear ambos listados. Entregar editor de dos campos, variantes altas/bajas, hipervínculo, vista previa y copia. Ejecutar CV-LI-01 a 04 con sus regresiones. V1 es independiente de proveedores.
- [x] **LV2-01 · Motor y prompts.** Comparar el encargo sintético en Codex con selección expresa. Implementar proyección, modos de prompt, prompt y esquema versionados, presupuesto y recuperación. Usar pruebas controladas para errores e incertidumbre.
- [x] **LV2-02 · UI y QA real.** Reusar selector, conectar confirmación, resultado editable y recuperación. Ejecutar CV-LI-05 a 08. Para filas IA recorrer la [matriz por selección](../QA/README.md#matriz-de-ia), con **Medio** explícito e incluir una primera ejecución válida. Registrar selección, huella de versión, resultado y cierre por entorno. Aplicar controles de [Plan91](91-ai-provider-onboarding-verification.md).
- [x] **Cierre por entrega.** Correr tipos, lint, pruebas enfocadas, builds y `knowledge:check`. Actualizar [catastro de usos](114-ai-model-usage-inventory.md#u11--nodia-cv) cuando el propósito exista y mantener ficha según evidencia. Confirmar respaldo y migración en laboratorio, preparar Server antes de Client y limpiar datos de QA. Publicar V1 y V2 como entregas separadas. Para revertir, retirar entrada y conservar registros. En V2 detener admisiones y conciliar la custodia antes de retirar un worker compatible. [Recibos y smoke de ambas entregas](../evidence/nodia-cv-linkedin-delivery-20261218.md).

### Abrir la maqueta con el selector compartido

Desde la raíz y con dependencias de Client instaladas, ejecutar
`node docs/features/nodia-cv/build-linkedin-mockup-selector.mjs`.
El script empaqueta `CvModelSelector` y las traducciones originales para abrir
`linkedin-mockup.html` como archivo local. La salida generada queda en
`output/linkedin-mockup/selector.js`. Si las dependencias están en otro
checkout, usar `NODIA_LINKEDIN_MOCKUP_NODE_MODULES` con su ruta absoluta.
El selector recibe un catálogo y elegibilidad sintéticos.

**Cierre V1.** CV-LI-01 a CV-LI-04 y sus regresiones pasaron en el candidato. La publicación mantuvo edición manual para cuenta y demo. [Resultados V1](../evidence/nodia-cv-linkedin-v1-local-20261217.md) · [Publicación V1](../evidence/nodia-cv-linkedin-delivery-20261218.md#publicación-v1).

**Cierre de LV2-02.** CV-LI-05 a CV-LI-08 pasaron el QA aplicable.
La matriz real aprobó 40 de 40 combinaciones en Medio en laboratorio.
Acerca de ES/EN de Luna pasó con la revisión 2 del prompt y texto limpio
para copiar. La publicación habilitó la generación para cuentas.
[QA controlado](../evidence/nodia-cv-linkedin-v2-local-20261217.md) ·
[QA real](../evidence/nodia-cv-linkedin-v2-real-20261218.md) ·
[Publicación V2](../evidence/nodia-cv-linkedin-delivery-20261218.md#publicación-v2).

## 5. V3 · Traducción ES/EN del borrador

El 2026-12-18 el usuario aceptó la maqueta e indicó implementar la
traducción, confirmar si el destino tiene contenido y bloquear el editor
desde el comienzo de la operación.

La entrega V3 ubicó **Traducir al inglés** o **Traducir al español** junto a
**Editar contenido**. La [revisión visual §6](#6-ajuste-visual-del-editor--2026-12-19)
ubica la acción en la barra superior. El idioma de origen es la pestaña
activa. La traducción requiere sesión, titularidad del perfil y acceso
a Nodia CV. En demo se mantiene el editor manual.

- Traducir los campos que tengan contenido en el borrador de origen,
  incluidos los cambios sin guardar. Usar únicamente el Titular, el
  Acerca de y la etiqueta de enlace activa. Conservar la URL original
  fuera de la inferencia. Mantener los campos del destino sin equivalente
  en el origen. Deshabilitar la acción si el origen está vacío o es inválido.
- Con una conexión y selección confirmadas, un clic inicia la traducción
  si los campos de destino están vacíos. Si el idioma falta, crearlo al
  recibir una salida válida. Si el destino tiene contenido editado o
  guardado, mostrar la confirmación antes del despacho. Abrir el idioma
  destino con el resultado editable en el
  borrador. **Guardar cambios** persiste mediante el contrato de V1.
- La referencia de Codex es un turno que recibe el texto explícito,
  conserva sus hechos y devuelve el idioma pedido con la selección
  elegida. Codex 0.173.0 completó los primeros turnos de dos hilos
  efímeros con selección exacta en Medio. `gpt-6.3-astra` tradujo
  Titular, Acerca de y etiqueta de ES a EN, y `gpt-6.2-astra` de EN a ES.
  Ambas selecciones se descubrieron mediante `model/list`. En Nodia V3
  se añade un destino editable, límites por campo y
  confirmación si se reemplaza contenido. El primer uso debe permitir
  configurar conexión, modo, modelo y esfuerzo en el selector de CV y
  confirmar qué texto se envía y el uso de la conexión. Aplicar esa
  selección desde el primer intento, según [Plan91](91-ai-provider-onboarding-verification.md).
- Ejecutar una sola inferencia estructurada para el conjunto de campos
  presentes. Reusar autorización, presupuesto, ledger, cierre de
  transporte y recuperación del runtime de CV. Validar el idioma solicitado,
  la estructura y los límites de V1, incluido Acerca de con el enlace
  adjunto. Capturar la intención y el borrador de destino en el despacho.
  Ante error, cierre de sesión o cambio de la fuente o del destino,
  conservar ambos borradores y gestionar resultados inciertos por la
  referencia original. Aplicar todos los campos juntos al validar la respuesta.
- Bloquear el modal, el cambio de idioma, el guardado y la navegación
  interna durante preparación, admisión, observación activa y aplicación.
  Escape, la X y el clic fuera conservan el editor abierto. Ante un
  estado incierto, devolver el control de edición y ofrecer **Consultar
  estado** por la clave original.

### Contrato técnico

El POST privado `/api/v1/nodia-cv/profiles/:id/linkedin-translations`
recibe la selección, la revisión del perfil, la revisión guardada de
LinkedIn, el idioma de origen, los campos presentes, la huella del
borrador y la clave de solicitud. Server determina el idioma opuesto,
verifica titularidad y revisiones, y admite a la cola compartida con
presupuesto de un intercambio. La consulta privada `current` o
`requests/:key` queda limitada al mismo perfil, titular y sesión. La
traducción usa el contrato de transporte de LinkedIn con
`cv-linkedin-translation/1` como revisión de instrucciones. La migración
amplía la custodia JSONB para ese resultado sin cambiar los recibos V2.
El navegador conserva sólo la referencia y su vencimiento para recuperar
su propio intento después de una desconexión o reapertura. Antes de
aplicar, relee la revisión guardada y compara ambos borradores con la
intención original.

[Maqueta interactiva](../features/nodia-cv/linkedin-mockup.html) con
resultados de ejemplo, también en móvil. Para probar el sentido inverso
desde una variante inicial en inglés, abrir la maqueta con
`?escenario=v3&idioma=en&abrir=1`.
Edge verificó la maqueta a 1.336 y 390 px, en ambos sentidos, con destino
ausente y ocupado, cancelación por Escape, guardado y demo.

### Verificación del candidato local

Chromium, Nest, PostgreSQL 16 y Redis aislados recorrieron CV-LI-09 con
respuestas controladas de OpenAI API key, usando `linkedin-qa-first`
para ES a EN y `linkedin-qa-second` para EN a ES, ambos en Medio.
Hubo un despacho por traducción confirmada. Pasaron demo, primer uso,
cancelación del reemplazo, bloqueo con Escape, URL original, guardado
explícito y presentación móvil a 390 px. Las integraciones de CV-LI-10
comprobaron migración, guardas HTTP, aislamiento de recibos, presupuesto,
sesión y revisión. El worker pasó ambos sentidos con API key controlada.
En Agentic controlado pasó ES a EN con `fixture-codex-linkedin-first`
y EN a ES con `fixture-gemini-medium`, ambos en Medio, con un intercambio,
cierre y ACK. Se retiraron los PostgreSQL y Redis desechables tras la prueba.
Pasaron los builds y lint de Client y Server, las 4.097 pruebas de Client
y 70 pruebas focalizadas de Server.

### Inferencia real solicitada

CV-LI-09 pasó en Chrome con una cuenta de QA `super_admin`, el modelo
`gpt-6.1-terra` y esfuerzo Medio en OpenAI API key, conexión `1`.
Cada sentido completó un intercambio con cierre local y ACK. La ronda
comprobó el bloqueo, la confirmación, la URL intacta y el guardado
explícito. [Recibos y limpieza](../evidence/nodia-cv-linkedin-v3-real-20261218.md).

**Aceptación por entorno.** Verificar CV-LI-09 y CV-LI-10 desde el editor
autenticado. Registrar por separado la matriz de inferencia real de
Nodia con primera ejecución por selección y la referencia del harness
Codex. [QA](../QA/nodiaCV.md#contenido-de-linkedin).

## 6. Ajuste visual del editor — 2026-12-19

La opción **Edición y vista previa** elegida para el editor de LinkedIn
dispone la edición a la izquierda y una tarjeta de vista previa a la derecha
en escritorio. El modal comparte un desplazamiento para el cuerpo y
mantiene accesibles la cabecera, la barra de idiomas y el guardado. **Traducir**
queda junto a las pestañas y al menú que agrega o quita idiomas. Se
confirma el retiro de una variante con contenido. El enlace opcional de
**Acerca de** se edita en un bloque desplegable.

En móvil, **Editar / Vista previa** alterna la presentación del mismo
borrador. La vista previa usa el texto copiable de la variante activa.
El guardado y la traducción se rigen por sus contratos de V1 y V3.
[Guía de interfaz](../features/nodia-cv/ui-design.md#22-contenido-de-linkedin) ·
[Casos de QA](../QA/nodiaCV.md#contenido-de-linkedin).

**Verificación local.** Chrome recorrió Perfiles con una sesión sintética
de Nodia y PostgreSQL y Redis desechables. A 320, 390, 899, 900 y 1.280 px
se verificaron el desplazamiento único con texto largo, la cabecera y
el guardado visibles, y la conservación del borrador al redimensionar.
En claro y oscuro se comprobaron el menú de idiomas, el enlace plegable,
el guardado, la reapertura y la copia de Acerca de con su URL. La
configuración de traducción se abrió y canceló con cero despachos de IA.

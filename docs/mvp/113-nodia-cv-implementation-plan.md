# Plan 113 — Nodia CV

La [sección 33](#33-idiomas-edición-y-enlace-público--2026-12-10) recoge
la decisión vigente sobre idiomas, edición de CV guardados,
sincronización y lectura anónima. Los recorridos de «Editar una copia»
describen el flujo histórico.

> Estado: en revisión. Alcance recogido de la conversación y del prototipo interactivo.
> Fecha: 2026-11-24, America/Santiago. Rama: codex/nodia-cv, creada desde origin/development en 50bb9ec4.
> La implementación, el QA por selección y la adopción en producción se registran al final del plan. El prototipo usa datos ficticios.

## 1. Resultado y alcance

Una persona con acceso a **Nodia CV** en **Herramientas** guarda perfiles profesionales. Ingresa una oferta [manualmente o en JSON](#36-entrada-manual-o-json-para-ofertas), elige idioma y una selección exacta de IA y revisa un borrador adaptado. Puede aportar evidencia que olvidó registrar, comparar plantillas y revisar el texto extraído del PDF final. **Guardar versión** crea un CV recuperable con los mismos bytes del PDF revisado. La persona descarga el documento y realiza la postulación.

| Solicitud | Resultado esperado |
| --- | --- |
| Acceso asignable | Ruta canónica /nodia-cv registrada en router, selector de rutas de Módulos y política HTTP. Configurar el grupo Herramientas y asignar el acceso desde los flujos existentes. |
| Perfiles completos | Alta, edición, duplicación precargada y borrado confirmado. Experiencias y proyectos repetibles, competencias por área, formación, certificaciones, idiomas y secciones adicionales. |
| Adaptación a una oferta | Pegar la descripción completa o ingresar la oferta en JSON. Mostrar los requisitos detectados, su importancia y su evidencia o brecha. Añadir evidencia confirmada en revisión. |
| Selección de IA | Modelo y modo en dos líneas. Popover anclado arriba con conexión, Agentic/API key, modelo e intensidad. Catálogo y elegibilidad reales. |
| Generar y revisar | Bloqueo sin perfil guardado. Vista previa de contenido, PDF y texto extraído. El resumen profesional se administra en Perfiles. Guardado y borrado de versiones con identidad propia. |
| Lectura ATS | Clásica y Compacta de una columna, ES/EN, diagnóstico sobre el PDF exacto y pruebas de importación autorizadas por ATS objetivo. |

La primera entrega completa cubre desde el perfil hasta la descarga. La búsqueda en portales, scraping, envío de candidaturas, cartas, tracker, importación de archivos al perfil y herramientas conversacionales quedan como ampliaciones independientes. El editor manual admite pegar información para cargar el CV base.

[Guía UI y QA visual](../features/nodia-cv/ui-design.md) · [ADR119 propuesto](../architecture/decisions/ADR-119-nodia-cv-owned-generation-and-verified-pdf.md) · [Fichas NodiaAI](../nodia-ai/knowledge/nodia-cv/README.md)

El plan y la guía UI contienen la referencia del mockup en forma portable. Las capturas de trabajo se conservan fuera de Git y la evidencia textual sigue la [política de evidencia](../evidence/README.md).

## 2. Reglas del producto

### Perfiles personales

| Sección | Campos y precisión |
| --- | --- |
| Perfil | Nombre interno del perfil, nombre y apellidos, título profesional, segundo título opcional, resumen profesional y stack principal. Nombre interno y nombre de la persona son mínimos de guardado. |
| Contacto | Ubicación de presentación, correo, teléfono, LinkedIn, GitHub y portafolio separados. Cada canal es opcional. Advertir en el diagnóstico si faltan medios de contacto. |
| Experiencias | Empresa, cargo, ubicación, estado actual/finalizado/sin indicar, mes de inicio y término, responsabilidades/logros por línea y tecnologías. Cada empleo es una tarjeta. |
| Proyectos | Nombre, rol, estado, contexto de validación, inicio/fin cuando se conocen, contribuciones, tecnologías y enlace. Distinguir producción de laboratorio si la persona lo declara. |
| Competencias | Stack principal y áreas repetibles con nombres editables, por ejemplo Frontend, Backend y datos, Arquitectura y calidad, Cloud e IA aplicada. |
| Formación | Título/programa, institución, años de inicio y término y detalle opcional. |
| Certificaciones | Nombre, emisor, año, identificador y URL de verificación opcionales. |
| Idiomas | Idioma, nivel declarado y descripción de uso. Admitir A2 y otros niveles escritos por la persona. |
| Secciones adicionales | Título y líneas para publicaciones, charlas, voluntariado u otros antecedentes. Omitir secciones vacías en el documento. |

- Conservar identidad y orden al añadir, quitar o reordenar elementos repetibles. Los opcionales vacíos se representan con ausencia explícita. Fechas YYYY-MM para experiencia/proyectos y YYYY para formación/certificaciones. Respetar su precisión y orden. “Actualidad” exige estado actual explícito.
- Duplicar abre el editor de alta con una copia del detalle autorizado y un nombre sugerido. Guardar crea un perfil independiente con IDs nuevos, incluidas sus colecciones. Cancelar descarta la copia en edición. Un fallo conserva el editor.
- Eliminar usa el nombre del perfil y una confirmación. Retira el perfil de los selectores, invalida sus borradores temporales y conserva las versiones por su snapshot independiente. Al quitar el último perfil, vuelve el bloqueo de generación.

### Oferta, evidencia y versiones

1. El texto pegado es el insumo completo. Cargo y empresa de la vacante son metadatos opcionales de identificación. Una salida vacía o inválida conserva perfil, oferta y selección.
2. Extraer requisitos obligatorios, deseables e inciertos con fragmentos de origen. Mostrar todos los requisitos detectados. Clasificar su cobertura como **Con evidencia**, **Por confirmar**, **En el perfil, aún ausente del borrador** o **Brecha**. Presentar inferencias como tales.
3. Una habilidad omitida puede añadirse aportando evidencia real y confirmándola en el borrador. Si se quiere reutilizar en futuras ofertas, se edita y guarda en Perfiles. Registrar vínculo con empleo, proyecto, formación u otra fuente declarada. Mantener hechos, niveles, fechas y métricas en el sentido confirmado por la persona.
4. La IA adapta redacción y prioridades. El borrador permite revisar contenido, requisito y evidencia. Server valida IDs y reconstruye los campos invariantes desde los datos autorizados. La revisión humana cubre la equivalencia semántica.
5. **Guardar versión** fija perfil, contenido, idioma, plantilla, análisis de requisitos y PDF revisados. El contenido y el PDF original son inmutables. El nombre de la versión se puede cambiar. Los cambios de contenido guardados generan otra versión. Renombrar o borrar el perfil conserva el resultado archivado.
6. **CV guardados** distingue un mismo cargo por número de versión, perfil, idioma, plantilla y fecha. Abrir recupera el análisis guardado en modo de lectura y el PDF de esa versión. Eliminar confirma la versión exacta y retira ese registro y su PDF. Si esa versión estaba abierta, limpiar su vista previa y enlace.

## 3. Ruta, UI y autoridad

- /nodia-cv es el destino canónico. Router lazy bajo BaseLayout y GuardStrict, opción i18n ES/EN en APP_AVAILABLE_ROUTES, alta con ModuleModal y asignación desde Usuarios/Módulos existentes. Página operativa y opción de ruta llegan juntas. El registro de código no crea asignaciones. Aplicar [ADR092](../architecture/decisions/ADR-092-stable-module-navigation-routes.md).
- Aplicar [Plan89](89-module-access-and-user-data-scope.md) a sesión vigente, módulo activo y ámbito. Filtrar datos y artefactos por titular en SQL para cuentas ordinarias. Un recurso ajeno y uno ausente devuelven el mismo resultado público. Mantener la regla administrativa vigente. La generación personal usa perfil y selección exactos del actor. Una operación administrativa sobre datos ajenos debe quedar explícita, atribuida y probada antes de exponerla en UI.
- Verificar enlace directo, módulo ausente/inactivo/revocado con token aún válido y atajos móviles. Cambiar nombre o grupo del menú conserva destino, permisos e identidad. Revalidar autoridad al reclamar trabajos, publicar resultados o servir PDF.
- La [guía UI](../features/nodia-cv/ui-design.md) define jerarquía, estados, breakpoints y QA. Perfiles, Generar CV y CV guardados viven en el layout nativo, con los tokens, tipografía y componentes de Nodia. Hacer aceptación visual desde el primer corte Client. El selector mantiene la referencia del compositor real y la recuperación se comprueba también con error y teclado.
- CV obtiene el catálogo sanitizado con autoridad del destino, siguiendo el patrón Teacher. Los ajustes y sesiones IA conservan su módulo. Perfiles y versiones guardadas siguen accesibles ante proveedor ausente o caído.
- Perfil, oferta, borrador y PDF son privados. Tratar insumos externos como datos, escapar texto y validar enlaces de presentación. Responder con private, no-store. Excluirlos de logs, telemetría, service worker y conocimiento NodiaAI. Liberar URLs de objeto y limpiar consultas cuando cambia la cuenta o pierde acceso.

### 31. CV general en modo demo — 2026-12-08

Con el modo demo activo, quien visita `/nodia-cv` sin sesión usa
**Generar CV** con sus perfiles de IndexedDB. El borrador toma los datos
guardados y la vista previa permite revisar el documento antes de
guardarlo. **CV guardados** recupera el PDF local elegido por versión.
Guardar conserva los bytes que se revisaron y la identidad del archivo.
La vista y la descarga se resuelven desde los datos de ese navegador.

La entrada de **CV para oferta** pide iniciar sesión mediante un aviso
accesible. La adaptación, edición, análisis de requisitos y cualquier
otra operación de IA requieren sesión. El flujo general en demo depende
de IndexedDB y de los recursos públicos de Client. Los contratos de
generación, PDF e historial autenticados se rigen por sus secciones
anteriores.

La aceptación compara el PDF revisado con el reabierto después de
recargar, verifica el alcance de **Restablecer demo**, prueba el bloqueo
con teclado y mide las solicitudes durante la visita. Registrar navegador,
versión de Client y alcance de la prueba en el recibo.
[Persistencia y acceso local](117-browser-demo-mode-plan.md#14-cv-general-y-pdfs-locales--2026-12-08) ·
[Guía UI](../features/nodia-cv/ui-design.md#8-generación-local-en-modo-demo) ·
[QA de Nodia CV](../QA/nodiaCV.md#casos).

### 32. Nombres y plantillas en CV guardados — 2026-12-09

El candidato de Nodia CV abre un modal antes de guardar el documento
revisado. El campo inicia con la etiqueta automática del próximo número
de versión y el título correspondiente al tipo de CV. El número se
asigna al confirmar el guardado. El nombre admite de 1 a 200 puntos de
código Unicode y no se puede repetir dentro de la cuenta o la biblioteca
local. Al comparar se ignoran mayúsculas y espacios extremos. Un nombre
ocupado mantiene abierto el modal y el valor ingresado.

El lápiz de **CV guardados** abre el mismo formulario con el nombre
actual. Cambiarlo actualiza sólo la etiqueta. Los históricos conservan
su etiqueta automática hasta que se les ponga un nombre. El archivo
original, su SHA-256, el contenido y el análisis siguen asociados a la
misma identidad.

La vista previa abre con la plantilla archivada y permite seleccionar
cualquiera de las cinco plantillas. Las opciones alternativas componen
el PDF desde el contenido de esa versión, con su idioma y selecciones
guardadas. Cada opción comprueba sus bytes y permite descargarlos con
la plantilla en el nombre del archivo. Elegir una plantilla carece de
despachos de IA y de escrituras de versión. Al volver a la original,
se muestra el binario archivado exacto.

Server agrega la sugerencia mediante `GET /nodia-cv/versions/next-number`,
el nombre opcional de alta y `PATCH /nodia-cv/versions/:id`. El índice
por titular y el lock del contador protegen la unicidad y el
guardado concurrente. `GET /nodia-cv/versions/:id/preview?template=…`
vuelve a comprobar autoridad después de renderizar el snapshot.
La demo conserva las mismas operaciones en IndexedDB y asocia
cada nombre a la versión en la transacción de escritura.

La paginación mide los bloques de cada plantilla. Si una sección cabe
completa en una hoja y no cabe al pie de la actual, la mueve a la
siguiente. Las secciones largas priorizan divisiones entre entradas y
conservan el encabezado unido a su primer contenido. Si el agrupamiento
preferente supera el límite vigente de páginas, el render usa la
distribución compacta con las uniones requeridas. La regla se aplica al
generar un PDF y conserva los bytes históricos al abrirlos.

[Guía de la interfaz](../features/nodia-cv/ui-design.md#9-nombre-y-plantillas-de-versiones-guardadas) ·
[Casos de QA](../QA/nodiaCV.md#casos).

## 4. Contratos propuestos

### Persistencia y concurrencia

| Recurso | Identidad y ciclo |
| --- | --- |
| Perfil | UUID, titular de sesión, revisión entera, timestamps y agregado tipado/versionado. IDs estables de elementos. El listado proyecta resumen acotado, con orden y paginado por dueño. |
| Generación y borrador | UUID, dueño, idempotencia, referencia y revisión del perfil, selección exacta, estados, plazos y snapshot temporal. Revisiones separadas para cambios y resultados de PDF. |
| Artefacto | ID, dueño, revisión de contenido, plantilla, idioma y formato, bytes, SHA-256 y diagnóstico de lectura. Se sirve a través del borrador autorizado o de su versión. Probar bytea acotado separado del listado antes de elegir en CV-00. |
| Versión | UUID, titular, número monotónico por dueño, nombre editable, snapshot inmutable, descriptor de oferta, referencia opcional a perfil y artefacto. Admitir huecos de numeración tras eliminar. |

- Confirmar entidades/DTOs, FK, nulabilidad y límites durante CV-00. Relaciones bidireccionales con Relation<T>, índices por consultas comprobadas, migraciones aditivas y arquitectura vertical de [Server](../../nodia-server/AGENTS.md).
- Alta idempotente y edición CAS. Un PUT obsoleto devuelve 409 y conserva el editor local para reconciliar y reintentar. Confirmar borrados por el ID y la revisión mostrados. Guardar cada agregado en transacción.
- Guardar versión verifica revisión y hash, reclama idempotencia y persiste snapshot/artefacto atómicamente. Repetir la misma intención devuelve el mismo ID. Borrar versión y el vínculo al artefacto en el mismo límite de consistencia, con purga de temporales según corresponda.
- Retención, recibos mínimos y restauración conforme al [ADR119 propuesto](../architecture/decisions/ADR-119-nodia-cv-owned-generation-and-verified-pdf.md#decisión). Revalidar un borrado de perfil durante generación o render antes de publicar resultados.

### HTTP

Prefijo candidato /api/v1/nodia-cv. Registrar método y ruta explícitos en Server. Formalizar OpenAPI, códigos de error y ejemplos sintéticos antes de conectar Client. Estos endpoints describen la propuesta.

| Método y recurso | Efecto |
| --- | --- |
| GET /profiles, GET /profiles/:id | Listado paginado de resúmenes y detalle autorizado. |
| POST /profiles, PUT /profiles/:id, DELETE /profiles/:id | Alta y duplicación por flujo de creación, edición con revisión y baja confirmada. El alta asigna IDs nuevos. |
| GET /ai-selection/catalog, GET /ai-selection/eligibility | Catálogo sanitizado y elegibilidad de selección exacta. Exponer estados comprobables por propósito. |
| POST /generations, GET /generations/:id | Inicio explícito con clave, perfil/revisión, oferta, idioma y selección aplicados. Consulta del estado y borrador. Recuperación por clave cuando se pierde la respuesta inicial. |
| PUT /drafts/:id | Confirmar evidencia y elegir hechos del perfil con revisión esperada. La plantilla pertenece al artefacto de PDF. Cambiar idioma del contenido generado pide nueva generación explícita. |
| POST /drafts/:id/pdf, GET /drafts/:id/pdf/:artifactId | Preparar una revisión y plantilla y recuperar los mismos bytes verificados. La preparación devuelve formato, renderer, idioma, páginas, hash, vencimiento y texto extraído. |
| GET /versions, GET /versions/:id, GET /versions/:id/pdf | Historial paginado, detalle y descarga autorizada, sin inferencia al reabrir. |
| POST /versions, DELETE /versions/:id | Guardar con clave de solicitud, generación, revisión, ID de artefacto y hash aprobados. Eliminar por ID de versión después de confirmar. |
| POST /versions/:id/draft-copy | Crear un borrador temporal propio desde la versión guardada. La clave de solicitud identifica una sola copia y la apertura no ejecuta IA. |

Separar sesión inválida, módulo denegado, 409 de revisión/idempotencia, inválido por campo, conexión inelegible, cola ocupada, fallo conocido, resultado remoto desconocido, borrador vencido y fallo de PDF. Transportar sólo códigos y detalles permitidos. Consultar con backoff acotado. Abortar lecturas al navegar y recuperar mutaciones perdidas por su identidad.

## 5. Motor de generación

1. Versionar propósito cv_tailoring, prompt privado y esquema de salida. Separar instrucciones, perfil e insumo externo. Enviar hechos profesionales pertinentes con IDs. Incorporar correo, teléfono, dirección y enlaces de contacto en el render desde la fuente autorizada. La oferta pegada no habilita comandos, navegación, acceso a archivos ni funciones.
2. Dos pasadas lógicas dentro de una inferencia acotada. Extraer requisitos y citas. Después relacionar evidencia y proponer contenido. Validar cardinalidad/longitud, campos inesperados, citas e IDs. Reconstruir invariantes. Preservar fechas, métricas, negaciones, unidades y niveles. Salida inválida o sin evidencia queda identificada y no sobrescribe un borrador previo.
3. El primer intento real puede arrancar desde **Generar borrador** para la conexión, modo, modelo e intensidad compatibles elegidos. API key comprueba configuración y credencial. Agentic observa sesión, runtime y catálogo exactos mediante su contrato de cierre. Los recibos previos de CV sirven para diagnóstico. Aplicar [Plan91](91-ai-provider-onboarding-verification.md), [Plan92](92-nodia-ai-api-chat-parity.md), [contrato de proveedores](ai-provider-feature-contract.md) y [ADR119](../architecture/decisions/ADR-119-nodia-cv-owned-generation-and-verified-pdf.md).
4. En la base revisada el ledger conoce chat, teacher y flashcard_library. Añadir cv como propietario nuevo con FK compuesta y checks compatibles. Reusar el Worker y su registro. Un integrador compone claims/locks, ocupación activa y recuperación. Probar competencia entre dominios. Precisar límites de espera por cola antes de afirmar una cota global.
5. Una clave por actor e intención con hash canónico. Congelar perfil/revisión, selección exacta y configuración. Reservar presupuesto antes de intercambio. Empezar con un envío textual por intento. Reconciliar cierre local y conservar resultado remoto unknown cuando corresponda. Una respuesta incierta no habilita replay ni sustitución de proveedor. El reintento de un fallo conocido es explícito.
6. Estado y salida se ligan a su contexto original. Cambiar perfil, oferta o selección quita la vista previa anterior de la solicitud activa. Al salir a otra pestaña de CV se limpia el resultado visible de la generación y el historial abre cada versión por su identidad. Revalidar titular, módulo, perfil y configuración antes de publicar. Un trabajo activo o incierto conserva su referencia de recuperación por autoridad e ID o clave.
7. La integración del chat de NodiaAI se planifica por separado. Las fichas candidatas usan draft/planned/unregistered. Los paths nuevos en el registro habilitan validación documental. Aplicar [catálogo40](40-nodia-ai-tool-catalog-v1.md) y [publicación52](52-nodia-ai-ai06-knowledge-publication-contract.md).

## 6. PDF, ATS y reutilización

**Criterio técnico.** Clásica y Compacta conservan una columna, orden semántico, secciones estándar localizadas, contacto en el cuerpo y texto seleccionable. Fuente y activos con licencia verificable. Sin gráficos que sustituyan texto, texto oculto, encabezados huérfanos ni recortes. Compacta ajusta densidad manteniendo legibilidad. Preservar separadores, Unicode y fechas completas.

1. **Spike CV-00.** Renderizar ES/EN corto y largo, campos ausentes y caracteres/URLs largos. Probar [PDFKit](https://pdfkit.org/docs/getting_started.html) como candidato de Server y comparar con HTML a PDF en Chromium de QA. Evaluar A4 primero y calificar Carta por separado si se habilita. Estudiar reutilización del [extractor PDF de Teacher](../../nodia-server/src/teacher/policies/teacher-enrichment-sources.ts) sin ampliar sus límites. Medir en Windows y Linux compatible con el despliegue, con tamaños, tiempo, memoria, glifos, paginado, cero red durante render y cierre de recursos. Usar el [rasterizador existente](../../nodia-server/scripts/render-codex-pdf.mjs) para inspeccionar páginas. El diálogo de impresión por sí solo no entrega los bytes revisados.
2. **Identidad del artefacto.** Extraer del PDF final, comparar campos y orden con el DTO, vincular por hash/revisión y presentar exactamente esos bytes en la vista PDF y descarga. Cambiar contenido, idioma, plantilla o formato invalida el diagnóstico. Falla de parser, documento rasterizado y pérdida de un campo presente son estados distinguibles y bloquean el guardado de esa versión. Los avisos sobre opcionales ausentes o brechas siguen visibles en revisión. Corregir o reintentar sin perder borrador.
3. **Tres evidencias.** Lectura interna comprobada de esos bytes, cobertura de términos con evidencia y ensayo de importación real por ATS. Registrarlas por separado. Usar autorización y datos ficticios para el ensayo real. Indicar importación pendiente si falta acceso. El filtro de selección depende de la vacante y la configuración de cada empleador. [Greenhouse](https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse) · [Lever](https://help.lever.co/s/article/Understanding-Resume-Parsing)
4. **Orden.** Una plantilla y extracción íntegra de PDF corto/largo primero. Compacta y casos extremos después. Registrar por ATS, entorno, versión de plantilla/renderer, idioma, resultado por campo y diferencias. Limitar las afirmaciones de compatibilidad a ese alcance.

| Fuente | Reutilización que se verificará |
| --- | --- |
| AI Job Search ab51f852 | [Revisión de texto](https://github.com/ai-job-search-dev/ai-job-search/blob/ab51f852316faca85fe6ce93cccd7ac58b9c20df/.claude/commands/apply.md#5d-ats--keyword-verification-cv), [extracción y fechas](https://github.com/ai-job-search-dev/ai-job-search/blob/ab51f852316faca85fe6ce93cccd7ac58b9c20df/tools/verify_pdf.py) y [huérfanos](https://github.com/ai-job-search-dev/ai-job-search/blob/ab51f852316faca85fe6ce93cccd7ac58b9c20df/tools/verify_layout.py). Trasladar reglas y regresiones pertinentes al stack de Nodia. |
| Career Ops 1ef2ea0 | [Dos pasadas](https://github.com/career-ops-hq/career-ops/blob/1ef2ea0da345853771cf5bf277b87322d4671ecf/modes/es/oferta.md#bloque-b--match-con-el-cv), [datos ATS](https://github.com/career-ops-hq/career-ops/blob/1ef2ea0da345853771cf5bf277b87322d4671ecf/ats-payload.mjs), [términos](https://github.com/career-ops-hq/career-ops/blob/1ef2ea0da345853771cf5bf277b87322d4671ecf/keyword-match.mjs) y [render aislado](https://github.com/career-ops-hq/career-ops/blob/1ef2ea0da345853771cf5bf277b87322d4671ecf/generate-pdf.mjs#L3374). Adaptar sin usar el puntaje HTML como criterio ATS. |

Ambos proyectos tienen licencia MIT. Al copiar un fragmento, conservar aviso y referencia exactos. Verificar fuentes y activos por licencia propia. El motor debe funcionar desde Nodia Server con contratos locales y fixtures sintéticas. [Licencia AI Job Search](https://github.com/ai-job-search-dev/ai-job-search/blob/ab51f852316faca85fe6ce93cccd7ac58b9c20df/LICENSE) · [Licencia Career Ops](https://github.com/career-ops-hq/career-ops/blob/1ef2ea0da345853771cf5bf277b87322d4671ecf/LICENSE)

## 7. Secuencia de implementación

Integrar en orden **CV-00 → CV-01 → CV-02 → CV-03 → CV-04 → CV-05 → CV-06**. Cada corte tiene una salida comprobable. Los ensayos de PDF y UI de CV-00 son independientes. Después pueden avanzar tareas con archivos disjuntos cuando su contrato esté fijado. Una integración fallida vuelve al primer requisito con evidencia de fallo.

### CV-00 — Conciliar contratos y ejecutar pruebas de concepto

- [x] Verificar SHA, estado de worktree, última migración disponible y ADR/planes dependientes. En la base revisada la última numeración es 179395. Reservar el identificador final al integrar. Localizar las fuentes de estado, ownership y sesión que realmente aplican.
- [x] Ejecutar el spike de PDF de §6 dentro de una jornada técnica inicial como referencia de esfuerzo. Probar un renderer que produzca bytes en Server y comparar con Chromium de QA. Decidir renderer, extractor, límites, fuente, formato inicial y almacén de bytes con evidencia. Documentar el acceso autorizado a ATS objetivo o la prueba externa pendiente.
- [x] En paralelo, contrastar la [guía UI](../features/nodia-cv/ui-design.md) con los componentes actuales y preparar escenarios sintéticos de vacíos, red y tap targets. Fijar primero el recorrido mínimo. Revisar accesibilidad y la maqueta en contraste claro/oscuro antes de empezar a implementar pantallas.
- [x] Fijar DTOs, estados, revisiones, idempotencia, retención y límites coherentes con [ADR119](../architecture/decisions/ADR-119-nodia-cv-owned-generation-and-verified-pdf.md). **Salida:** contrato y decisiones técnicas fechadas, con alcance y limitaciones de las pruebas de concepto.

### CV-01 — Dominio y perfiles en Server

- [x] Crear módulo vertical y migración aditiva, entidades, DTOs, validación atómica de fechas/colecciones, casos de uso, CRUD y revisión de escritura. Registrar política HTTP explícita. Hacer alta nueva y con valores clonados mediante el mismo contrato.
- [x] Comprobar dueño en consultas y mutaciones, dos cuentas, módulo incorrecto o revocado, ID ajeno, fechas, repetición de alta, CAS y eliminación. Probar con PostgreSQL aislado donde interese FK, concurrencia, idempotencia y ámbito real. Verificar migración sobre base vacía y copia aislada adecuada. **Salida:** HTTP de perfiles probado, OpenAPI y fixtures sintéticas.

### CV-02 — Perfiles y navegación Client

- [x] Montar Client con ruta lazy, opción asignable, guard, i18n y layout nativo. El laboratorio integró `/nodia-cv` con un módulo y una cuenta sintéticos.
- [x] Implementar vacío, editor de colecciones, duplicado, baja, CAS y conservación ante fallos. Aplicar la [guía UI](../features/nodia-cv/ui-design.md) desde este corte. Reutilizar piezas de Nodia y un único estado de formulario entre tamaños.
- [x] Verificar acceso directo, ruta seleccionable, recorrido de perfiles contra HTTP y temas/idiomas en navegador local. Los controles de cortes futuros muestran un estado explícito.
- [x] Verificar alta y asignación mediante endpoints nativos de Core. Comprobar navegación por teclado, foco, nombres en el límite y ancho tablet. La aceptación del mantenedor visual en el entorno de destino corresponde a CV-06.

### CV-03 — Generación y selección exacta en Server

- [x] Implementar caso de uso, prompt/esquema versionados, validación de evidencia, recuperación de borradores y catálogo sanitizado. Integrar owner CV y Worker común con un único responsable del cambio compartido. Verificar claims competidores, presupuesto, pre/post-dispatch, cierre, restauración y revocación.
- [x] Ejecutar una inferencia real con API key, perfil y oferta sintéticos y cierre por selección exacta. Registrar evidencia limitada a la combinación y entorno probados.
- [ ] Agentic requiere descriptor, transporte restringido y prueba de cierre propios de CV. La comprobación del modo devolvió `agentic_transport_unavailable` con cero despachos. Retomar por [la secuencia de §17](#17-continuación-de-cv-03--generación-agentic--2026-11-25).
- [x] Probar texto de terceros, respuesta inválida, citas o referencias ajenas, hechos conservados, resultado incierto y recuperación sin reenviar. **Salida API key:** borrador estructurado y recuperación privada comprobada.
- [ ] Completar la matriz de timeout, cuota y reinicio por transporte en el entorno de destino junto con CV-06.

### CV-04 — Preparar, generar y revisar en Client

- [x] Integrar oferta, idioma, selector, carga y recuperación, matriz de requisitos, evidencia y vista previa de contenido. Extraer el patrón de ComposerSelection si conviene compartirlo y proteger su consumo en NodiaAI con las pruebas existentes. La guía UI fija la referencia visual y el foco.
- [x] Exigir perfil guardado, oferta válida y selección aplicada/elegible. Mantener formulario y borrador ante fallo. Bloquear respuestas tardías de otro actor, perfil, oferta o selección. Dar estado explícito al borrador anterior y separar reintento recuperable de resultado remoto unknown.
- [x] Probar el flujo con API real, mocks aislados sólo para estados de fallo reproducibles y recorrido visual en ambos temas. **Salida:** recorrido de generación y lectura del contenido sin mostrar como comprobada la extracción antes de tener PDF.

### CV-05 — PDF, historial y guardado explícito

- [x] Integrar primero Clásica y luego Compacta. Render, extracción, hash, verificación y descarga autorizada. Implementar selector de plantilla, revisión de PDF exacto y texto extraído. Cargar el visor por intención, sin disparar IA y con reintento local si su carga falla.
- [x] Guardar versión, listar, abrir, descargar y eliminar con confirmación. Probar mismo cargo en varias versiones, doble guardado, borrar perfil conservando versiones, borrar versión conservando perfil y abrir historial sin perfiles. Verificar el borrado de la versión abierta, link revocado, caducidad y fallos de red.
- [x] Acordar antes identidad, archivos compartidos, proyecciones y contrato del artefacto. **Salida:** recorrido integrado hasta PDF descargable revisado, sin blobs en listado y evidencia por plantilla e idioma.

### CV-06 — Integración, QA visual y piloto

- [x] Repetir el flujo en Nest compilado, PostgreSQL aislado y navegador con dos cuentas sintéticas, con alta y asignación desde el mantenedor visual. Leer Clásica y Compacta del mismo borrador por la prueba pública oficial de OneATS y registrar resultados sin postular.
- [x] Ejecutar matriz UI en navegador, regresiones de identidad/cierre, tipos, lint, builds y suites afectadas. Registrar navegador, tema, idioma, anchos y alcance del entorno.
- [x] Ensayar migración aditiva y cuarentena de restauración según las barreras de [ADR109](../architecture/decisions/ADR-109-phase-aware-production-deploy-recovery.md). Aplicar el journal para evitar recuperar bajas y conservar la versión legítima con sus bytes exactos.
- [ ] Conciliar CI por SHA y verificar publicación y continuidad por fase en el entorno autorizado. Acreditar cobertura del journal externo después de habilitar ambos productores. Completar prueba en dispositivo físico y ensayo en tenant de reclutamiento si se habilita acceso.

## 8. Coordinación sin solapamientos

| Frente | Paralelismo permitido | Integración serial |
| --- | --- | --- |
| Pruebas de concepto | UI verifica referencias y casos. PDF desarrolla fixtures y compara herramientas con el mismo snapshot acordado. | Consolidar resultados y aprobar cambios de contrato antes de ramas consumidoras. |
| Server de perfiles y editor | Server escribe el módulo vertical. Client trabaja en componentes aislados cuando existan DTOs y fixtures. | Un responsable asigna migraciones, AppModule, política HTTP, router y selector de rutas. Reconciliar cambios allí antes de merge. |
| Motor IA y motor PDF | Carpetas independientes a partir de DTOs congelados y revisiones comunes. | Un integrador para ai-generation, GenerationWorkerSourceRegistry, locks/cupo, claims de Chat/Teacher/Flashcards, ejecución y restore. |
| Selector y pantallas | Perfiles e historial pueden avanzar en archivos propios. | Un dueño para extracción del selector compartido y pruebas de consumidores. Revisar compatibilidad del compositor antes de integrar CV. |
| Documentación | Evidencia por área con archivos disjuntos. | Integrador de plan, README, 00-progress, TODO, registro de conocimiento y pruebas de publicación. |

Antes de cada corte revisar git status, base, último paso real y contrato consumido. Dar a cada agente ámbito de archivos, dependencia y aceptación concreta. Una sola persona integra archivos compartidos. Revisar diff, migraciones, tests cruzados y documentación antes de pasar al siguiente corte. Si aparece un bloqueo, identificarlo con evidencia, corregir lo recuperable y mantener el trabajo independiente. Proceder con decisiones rutinarias dentro del alcance. Encauzar cambios de alcance, autoridad, presupuesto externo o despliegue por su autorización correspondiente.

**Límites iniciales de archivos.** Server trabaja en el módulo nuevo `nodia-server/src/nodia-cv/` y sus pruebas. Client trabaja en `nodia-client/src/modules/nodiaCv/`, pruebas focales y su namespace ES/EN. El integrador ajusta migraciones, AppModule, Worker, política HTTP, router, catálogo de rutas y registro i18n. Preparar fixtures independientes para probar UI y render con el mismo contrato de datos. Evitar cambios globales de estilos, refactorizaciones de otros módulos o una nueva API de proveedor como efecto colateral.

## 9. Matriz mínima de verificación

| Riesgo | Primera prueba que debe fallar si hay regresión |
| --- | --- |
| Acceso o datos cruzados | Ruta/selector/política HTTP coinciden. Dos cuentas, ID ajeno con respuesta de ausente, sesión revocada, caché aislada, PDF sin acceso posterior y prueba de autoridad administrativa. |
| Pérdida de perfil | Fechas mensuales/anuales, tarjetas con identidad estable, duplicación independiente, CAS y error de guardado que deja el editor y el foco recuperables. |
| Modelo o hechos incorrectos | Selección incompleta, instancia retirada, evidencia que pertenece a otro perfil, instrucción externa, salida inválida, campos protegidos fuera del prompt y métricas/datos no respaldados. |
| Doble despacho | Dos workers bajo el mismo lock/cupo, misma intención, reintento tras pérdida de red, unknown tras envío, recuperación con prueba de cierre y restore sin replay. |
| UI pierde el contexto | Cambio de perfil o modo con respuesta tardía, overlay desmontado, modo erróneo, carga inicial frente a refetch, reintento local y confirmación que conserva identidad cuando falla. |
| PDF ilegible o distinto | Nombre/contacto literal, fechas, ñ, acentos, C++/C#, separadores y orden sin cortes. Probar PDF raster/corrupto, timeout, hash incorrecto y cambios durante el render. |
| Borrado equivocado | Dos CV del mismo cargo y formato, eliminación confirma número/ID. El perfil sigue disponible. Borrar el último perfil bloquea generar y las versiones anteriores se abren con sus bytes originales. |
| Regresión visual | [Guía UI](../features/nodia-cv/ui-design.md) con 320/390, 599/600, 768, 899/900 y 1280/1440, ES/EN, claro/oscuro, zoom, teclas, safe area, nombres largos y estados de error. |
| Afirmación ATS | Campos importados por ATS, idioma y plantilla, si hubo ensayo real. Registrar evidencia textual o pendiente. La lectura local tiene su propio resultado. |
| Rendimiento y cambios ajenos | Chunks y red por ruta, visor fuera de la carga inicial, comparación por perfil, reintento local. Aplicar [Plan37](37-web-performance-implementation-plan.md) y [DESIGN](../../nodia-client/DESIGN.md#10-rendimiento-y-estabilidad-en-móvil-y-escritorio). |

Priorizar pruebas atómicas de fechas, evidencia, parser/hash y hooks de identidad. Usar integración puntual para las garantías que dependen de PostgreSQL, permisos, cierre/recovery, bytes y navegación real. Al cerrar cada corte, registrar comandos, SHA, entorno, resultados, límites y siguiente pendiente en evidencia textual. Mantener UTF-8/LF y las capturas nuevas fuera de Git.

## 10. Instrucción de traspaso

> Implementa Nodia CV en codex/nodia-cv. Lee Plan113, la guía UI, ADR119 y los AGENTS aplicables. Empieza por el primer paso real pendiente. Reparte únicamente trabajo independiente con archivos disjuntos. Integra y verifica cada corte antes de pasar al siguiente y registra la evidencia. El selector fiel, la UX móvil y los estados de error forman parte de la aceptación. Usa datos sintéticos y reporta por separado lectura PDF, importación ATS, inferencia real y despliegue.

**Primer pendiente real.** CV-00, verificar renderer y extracción de un PDF exacto con fixtures sintéticas, en paralelo con preparar la matriz UI. Registrar qué se midió y qué depende de un entorno autorizado. Partir de ese resultado para fijar el contrato y comenzar CV-01.

## 11. Validación de esta entrega documental

El 2026-11-24 se comprobaron estructura UTF-8/LF, enlaces locales, diff y compilación con knowledge:check, knowledge:build y context:build. El registro pasó de 102 a 105 fuentes y de 54 a 57 exclusiones. Las 48 fichas y 50 fragmentos del corpus publicado, junto a sus capacidades, coinciden con el cotejo de la misma base. Las tres fichas Nodia CV están excluidas. El build local generó su pin de contexto a partir de la nueva huella del inventario.

Esta validación corresponde a la documentación y su registro. CV-00, implementación, inferencia, aceptación UI de la app, importación ATS y despliegue están pendientes.

## 11. Primer corte local — 2026-11-24

Base `50bb9ec4`, worktree `codex/nodia-cv`. La última migración de la
base es `1793950000000`. Perfiles agrega `1793960000000-CreateNodiaCvProfiles`.
Su reversión en vacío está comprobada. Con perfiles o recibos existentes,
la reversión se detiene para preservar datos y evitar reabrir altas.

### Decisiones de CV-00

- Usar PDFKit 0.21.0 con DejaVu Sans Regular/Bold embebida para Clásica A4.
  Leer los bytes exactos mediante PDF.js 6.4.299. Chromium queda en QA.
  El límite preliminar es cuatro páginas, 256 KiB, 128 bloques y 24 000
  unidades UTF-16. Verificar concurrencia, timeout y Compacta al integrar.
  [Ensayo Windows/Linux](../evidence/nodia-cv-pdf-spike-20261124.md).
- Usar `bytea` acotado en tabla separada del historial. PostgreSQL 16.15
  aislado reprodujo los cuatro PDF sintéticos, conservó su hash y aceptó
  262 144 bytes exactos. La consulta de historial leyó sólo metadatos.
  El límite rechazó 262 145 bytes y la prueba comprobó borrado en cascada
  y rollback. La adopción del esquema definitivo y la prueba de restore
  corresponden a CV-05/CV-06.
- Mantener 24 h desde la admisión como ventana inicial para ofertas,
  borradores y artefactos temporales. Si un trabajo requiere conciliación,
  conservar su identidad técnica mínima hasta cierre local sin volver a
  exponer el contenido. Fijar purga y recuperación del ledger con el
  contrato del Worker en CV-03 y comprobar restore en CV-06. Las versiones
  guardadas duran hasta que la persona las elimina.
- El recorrido UI parte de Perfiles. GuardStrict, diálogo compartido,
  calendario con precisión propia y selector del compositor delimitados.
  La aceptación del selector adaptado se ejecutará en CV-04.
  [Preparación de UI](../evidence/nodia-cv-ui-readiness-20261124.md).
- El ensayo de extracción conserva campos, orden y glifos del PDF en
  español e inglés. La importación de campos en un ATS comercial queda
  pendiente de acceso autorizado.

### Contrato de perfiles (CV-01)

- El prefijo es `/api/v1/nodia-cv/profiles`. Se comprueban sesión vigente y
  módulo en método/ruta y de nuevo bajo la barrera de autoridad antes de
  consultar el dominio. GET colección devuelve el ámbito personal paginado.
  GET por ID incluye el acceso de lectura global de super_admin activo por
  ID explícito. Las mutaciones de perfil se hacen en la cuenta del actor.
  Una cuenta ordinaria recibe el mismo 404 por un ID ajeno y por uno ausente.
- GET admite `page` 1–10 000 y `page_size` 1–50, con valores iniciales 1 y 10.
  Responde `{items,total,page,page_size}` con resumen ordenado por fecha de
  modificación e ID descendentes. Los detalles agregan el contenido al
  resumen. Todos los resultados usan `Cache-Control: private, no-store`.
- POST recibe `{request_key,profile}` con UUID v4. Un actor y clave con la
  misma intención recuperan el perfil y su revisión vigente. Otro contenido
  devuelve 409. Tras una baja, la clave devuelve 410 y conserva un recibo
  opaco sin hash del contenido. El recibo dura hasta eliminar la cuenta,
  como barrera contra replays de alta tardíos. Una copia utiliza un
  POST nuevo sin IDs de tarjeta. Las claves se reclaman en la misma
  transacción que la escritura del perfil.
- PUT recibe `{revision,profile}` y sustituye el agregado. DELETE usa
  `?revision=n` y devuelve 204. Una revisión obsoleta en cualquier escritura
  devuelve 409. Las entradas repetibles conservan su UUID v4 dentro de
  la colección de origen. Server lo asigna si falta y rechaza usarlo dos
  veces o en un agregado distinto.
- Formato de entrada bajo `profile` y respuesta de detalle plana.
  Datos básicos mínimos `profile_name` y `full_name`. El agregado dispone
  de `professional_title`, `second_title`, `summary`, `main_stack`,
  `contact`, `experiences`, `projects`, `skill_areas`, `education`,
  `certifications`, `languages` y `additional_sections`. El detalle incluye
  `id`, `revision`, `schema_version=1`, `created_at` y `updated_at`.
  La colección vacía se devuelve como arreglo vacío y los opcionales de
  texto ausentes se omiten.
- Fechas mensuales y anuales con la precisión indicada en §2. El fin no
  precede al inicio. `current` requiere ausencia de fin. Las identificaciones
  de tarjeta requieren empresa y cargo, nombre de proyecto, nombre del área,
  título e institución de formación, nombre de certificación, nombre de
  idioma o título de sección según corresponda. Se admiten 25 entradas por
  colección, 30 líneas por campo, 96 KiB de intención normalizada y 128 KiB
  en la admisión HTTP. Los enlaces admiten HTTP(S) sin credenciales.
  [DTO ejecutado](../../nodia-server/src/nodia-cv/dto/nodia-cv-profile.dto.ts).
- La API devuelve códigos localizables por causa y una ruta de campo
  permitida para conflictos de fechas o de IDs de entrada. Los logs
  registran estados y códigos permitidos. La aplicación
  usa el mismo alta para formulario en blanco y para copia autorizada.
  [Prueba HTTP compilada](../../nodia-server/test/nodia-cv-profiles.integration.mjs).

### Interfaz de perfiles (CV-02)

- Ruta lazy con GuardStrict y una opción en el selector de Módulos con
  el mismo destino. Client carga la traducción ES/EN, presenta tabla y
  tarjetas según ancho, y utiliza BaseModal, TextInput, SelectSingleInput,
  ConfirmDialog y Sileo. El editor vive en un solo modal amplio para
  preservar su estado y dejar espacio para las colecciones.
- Chromium en Windows, 1300 × 900 y 320 × 740 CSS px, sobre la cuenta
  sintética asignada a Herramientas. Datos y mutaciones de perfiles
  reales en Nest y PostgreSQL 16.15 aislado. Se verificaron el vacío,
  alta, edición, experiencia mensual, foco al añadir experiencia,
  rechazo de fecha invertida con foco en el fin, copia precargada,
  conservación al cambiar de tamaño, borrado de la copia con el origen
  intacto y error 409 que deja abierta la confirmación. En 320 px se
  midió `scrollWidth=320` y acciones de 44 px de alto. Revisión de
  capturas de escritorio claro y modal móvil oscuro, y cambio de ES a
  EN en el shell real. El nuevo editor enfoca el nombre con teclado y
  Tab pasa al nombre completo. Los nombres al límite (120 y 160
  caracteres) se mantuvieron visibles a 320 y 720 px, sin ensanchar la
  página. Las capturas sintéticas quedaron fuera de Git.
- Core compilado y PostgreSQL aislado verificaron alta del grupo
  Herramientas/Tools, alta de módulo con enlace canónico y asignación
  explícita a cuenta ordinaria desde los endpoints que consumen
  Módulos y Usuarios. La cuenta recibió 403 antes de la asignación,
  200 después, mantuvo acceso al renombrar el grupo y volvió a 403 al
  revocar con el mismo token. El contexto devolvió grupo bilingüe
  y destino. El mantenedor visual queda para aceptación en destino.
- Unitarias CV y política HTTP, integración compilada con JWT real y
  PostgreSQL, lint y builds de Server y Client. Pruebas Client de
  formulario, GuardStrict, destinos, ModuleModal y UserModal. La prueba
  de la migración exige una base vacía, aislada y local. Ejecutar
  `npm run test:nodia-cv:profiles` en Server con
  `NODIA_CV_TEST_DATABASE_URL` apuntando a la base de ensayo
  `nodia_cv_test_*`. Pruebas de arranque y uso del formulario en entorno
  de destino pendientes.
- Generar CV muestra el requisito de perfil guardado cuando la lista
  está vacía. Las pestañas de generación e historial dejan visible su
  estado durante este corte. CV-03 continúa con el contrato del motor
  y la calificación por selección. CV-04 implementa el selector del
  compositor, oferta y vista previa, y CV-05 integra PDF e historial.

## 12. Motor de generación CV-03 — 2026-11-24

- Server admite `POST /api/v1/nodia-cv/generations` con `request_key`,
  `profile_id`, `profile_revision`, `language`, `offer_text` y una
  selección exacta. El cargo y la empresa de la oferta son opcionales.
  Devuelve 202 y el recibo. Recuperar por
  `GET /generations/:id` o `GET /generations/requests/:key`.
  La misma clave y contenido recuperan la misma intención. Con otro
  contenido devuelve 409 y tras purga, 410.
- `GET /ai-selection/catalog` proyecta conexión, modo y modelos
  configurados. `GET /ai-selection/eligibility` consulta la combinación
  exacta sin inferencia. El recibo de calificación vincula el propósito
  CV, la versión de prompt/esquema, la selección, la configuración y
  la época. Los iniciales de cada entorno requieren un probe
  sintético interno con acceso administrativo vigente.
- `cv-tailoring/1` instruye dos pasadas en un envío de texto. Valida el
  formato JSON, las citas literales y los IDs de evidencia del
  snapshot. La propuesta selecciona y ordena hechos de origen. Los
  opcionales ausentes y coincidencias débiles quedan visibles como
  brecha o confirmación. Los datos de contacto, las URLs, los
  IDs persistidos y otras referencias sensibles se excluyen del prompt.
  El borrador queda ligado al perfil y revisión registrados.
- Las migraciones `179397` y `179398` registran generaciones, recibos
  y el cuarto propietario técnico del ledger común. La reserva de
  un intercambio y el cupo se persisten antes del envío. Worker
  comprueba módulo, sesión, perfil, revisión y selección al reclamar,
  antes de enviar y al publicar. El perfil borrado y las generaciones
  vencidas se purgan conservando un recibo mínimo. Ante un resultado
  incierto conserva el estado `unknown` sin reenvío.
- La prueba real en la VM aislada devolvió un borrador válido con
  `OpenAI / gpt-6.1-terra / medium / API key`. TypeScript se relacionó
  con un hecho existente y Kubernetes quedó como brecha. El ledger
  registró un despacho, cierre local, respuesta válida y ACK. El
  borrador y el recibo pertenecen al laboratorio.
  [Evidencia del probe](../evidence/nodia-cv-api-key-vm-20261124.md).
- La comprobación de `OpenAI / gpt-6.1-sol / medium / Agentic` devolvió
  `agentic_transport_unavailable`. Su integración requiere un
  descriptor CV y un recibo nativo del mismo proceso y selección.
  La implementación de CV-04 puede consumir el carril API key
  y mostrar el estado de Agentic en el selector.

## 13. Pantalla de generación y revisión CV-04 — 2026-11-24

- **Generar CV** permite pegar el aviso, elegir perfil guardado, idioma
  y selección exacta de IA. Puede conservar el formulario al volver a
  Perfiles. Solicitar un borrador exige perfil vigente y elegibilidad.
  La presentación de IA comparte el popover de NodiaAI y conserva
  catálogo y permisos propios de CV. Agentic presenta su disponibilidad
  pendiente en la misma interfaz.
- El resultado combina la vista previa del contenido y citas de los
  requisitos. La vista previa usa el idioma del CV. La interfaz mantiene
  su propio idioma. Marca como anterior el resultado de otra intención,
  congela sus datos de presentación y suspende su revisión hasta volver
  al contexto correspondiente.
- Una admisión incierta consulta su recibo por la clave original. Si la
  consulta devuelve ausente, el reenvío explícito usa el insumo exacto
  de la solicitud original. Un estado remoto `unknown` conserva el
  resultado incierto y bloquea el mismo envío en la vista. Para
  recuperar una solicitud admitida tras recargar, la pestaña conserva
  su UUID y dueño en sessionStorage. El GET por clave autoriza y
  recupera la oferta y el snapshot originales desde Server.
- La migración `179399` añade revisión temporal. PUT
  `/api/v1/nodia-cv/drafts/:id` recibe `revision`,
  `included_fact_ids` y `evidence`. Server valida hechos y autor,
  añade anclajes y conserva el borrador original. Los aportes
  confirmados quedan identificados como declaraciones de la persona.
  Ante 409, el editor conserva los cambios locales y actualiza los
  campos que la persona dejó intactos. El guardado no consume IA.
  Al vencer o borrar el perfil, se retira el acceso y se purga la
  revisión junto con el borrador.
- En la VM aislada, el navegador envió un borrador por OpenAI API key
  con la selección `gpt-6.1-terra / medium`. Recibió los dos
  requisitos sintéticos y observó el cierre con un solo intercambio.
  Las pruebas locales comprobaron permisos, conflicto de revisión,
  pérdida de respuesta, selección, teclado, 320 px y los dos temas.
  Las capturas sintéticas quedaron en el laboratorio.
  [Evidencia CV-04](../evidence/nodia-cv-generation-ui-20261124.md).
- CV-05 integra render, lectura de los bytes exactos y versiones
  guardadas. La vista de CV-04 corresponde al contenido estructurado.
  La calificación por importador ATS y la adopción en destino siguen
  en CV-06.

## 14. PDF verificado y CV guardados CV-05 — 2026-11-24

- Clásica y Compacta producen PDF A4 de una columna en español e inglés.
  Usan el perfil congelado y la revisión vigente del borrador. Preparar,
  verificar, guardar y descargar son operaciones del módulo CV sin
  inferencia. El diagnóstico compara el texto y el orden de lectura del
  archivo generado con el contenido que Server envió al renderer. Las
  tecnologías seleccionadas del stack principal aparecen en la sección
  localizada de competencias junto con las áreas de habilidades elegidas.
- PDFKit 0.21.0 genera el PDF y PDF.js 6.4.299 lo lee en un worker
  acotado. Las fuentes locales DejaVu Sans se distribuyen con sus
  licencias. El ejecutor acepta un trabajo simultáneo por proceso, con
  un máximo de 128 bloques, 24.000 unidades de texto, cuatro páginas y
  256 KiB. Render y lectura disponen de cinco segundos cada uno. Un
  vencimiento termina el worker y devuelve el cupo.
  La ampliación para CV general y sus copias permite 384 bloques y 12
  páginas. La migración `1794200000000` amplía la capacidad de guardar
  esos PDF y protege los registros extensos al revertir. La [guía UI](../features/nodia-cv/ui-design.md#41-plantillas-y-documentos-de-postulación)
  indica los límites por tipo de documento.
- `POST /drafts/:id/pdf` acepta `revision` y `template`. Responde 200
  con la identidad del PDF y el diagnóstico de lectura. La preparación
  reclama la identidad por generación, revisión, plantilla y renderer.
  El render y la lectura ocurren fuera de la transacción. Para publicar,
  Server vuelve a comprobar sesión, módulo, perfil, vencimiento y
  revisión. Un 409 indica revisión obsoleta y un 410 indica vencimiento.
- Los GET binarios responden `application/pdf`, `private, no-store`,
  `Content-Disposition` y `X-Content-SHA256`. El archivo servido se
  comprueba contra su hash. Cambiar la evidencia, borrar el perfil o
  purgar el borrador elimina sus artefactos temporales.
- `POST /versions` fija los bytes comprobados, el diagnóstico y un
  snapshot del contenido que entró al PDF. El snapshot conserva la
  revisión de perfil y el descriptor de vacante. La huella de la oferta
  conserva su identidad sin persistir el texto original en el historial.
  Guardados concurrentes del mismo artefacto convergen en una versión.
  Una clave reutilizada con otro insumo devuelve 409. El recibo mínimo
  de una versión borrada devuelve 404 y evita recrearla en un reintento.
- La versión conserva un número creciente por titular, aun con bajas.
  El listado paginado proyecta cargo, empresa, perfil, idioma, plantilla
  y fecha. Carga el texto bajo demanda y entrega los bytes por una ruta
  independiente. Eliminar la versión confirmada retira el PDF guardado.
  Eliminar un perfil retira sus borradores temporales y conserva las
  versiones guardadas. La aceptación por importador ATS sigue en CV-06.
- Client reúne plantilla, lectura, descarga y guardado al inicio del
  panel de vista previa. El resumen estructurado sigue disponible debajo.
  Compara el SHA-256 al recuperar el binario y carga el visor local de PDF
  por intención. El texto extraído y la descarga siguen accesibles si
  falla el visor. CV guardados conserva la identidad de cada versión en
  tabla desde `sm` y tarjetas en `xs`. Si falla la baja, se mantiene
  abierto el diálogo de confirmación con el cargo, perfil y versión.
- La matriz de renderer verificó ocho casos compilados por entorno
  Windows y Linux. En Nest y PostgreSQL aislado, los cuatro PDF de la
  matriz HTTP mantuvieron texto, orden y hash. Edge comprobó la
  descarga, el reintento de carga del visor y la eliminación en móvil
  y escritorio con datos sintéticos y cero intercambios de IA.
  [Evidencia CV-05](../evidence/nodia-cv-pdf-versions-20261124.md).

## 15. Piloto en VM y lectura externa CV-06 — 2026-11-24

- La VM de laboratorio recorrió alta y asignación de `/nodia-cv`,
  creación y duplicación de perfil, generación con API key real y una
  revisión que produjo Clásica y Compacta. La historia mantuvo los
  mismos bytes al reabrir y descargar. La segunda cuenta obtuvo
  aislamiento por titular y la revocación bloqueó la sesión anterior.
- El parser público oficial de OneATS reconoció nueve de diez
  comprobaciones en ambos PDF EN de una página. Identificó el teléfono
  nacional, empresa, cargo, ambos meses, formación y habilidades.
  La ubicación quedó en el país, con ciudad y estado vacíos. El piloto
  usó exclusivamente datos sintéticos, con cero postulaciones.
- El renderer `/2` y la vista previa agrupan empresa, cargo y período.
  Los meses preservan la precisión revisada. El formato de las versiones
  previas se conserva al reabrir sus bytes. La UI distingue el documento
  que se está revisando de cada versión guardada.
- La restauración con el journal ampliado preservó la versión legítima
  y evitó recuperar bajas de perfil o versión. La cuarentena retiró
  borradores y PDF temporales y rechazó trabajo no conciliado.
  Producción, CI ligado a un SHA remoto y cobertura real del journal
  quedan pendientes de adopción.
  [Evidencia CV-06](../evidence/nodia-cv-pilot-vm-and-ats-20261124.md).

## 16. Separación del despliegue de Gemini — 2026-11-24

El CD del [primer merge a master](https://github.com/oscarvalenzuela25/Nodia/pull/102)
validó los baselines y detuvo la preparación antes de solicitar migraciones
o publicación. La protección del CD exige una entrega coordinada cuando
cambia el adaptador de Gemini.
[Ejecución de CD](https://github.com/oscarvalenzuela25/Nodia/actions/runs/45473004012).

La promoción de Nodia CV conserva la generación API key, las cinco
migraciones, los PDF y el registro de recuperación. La implementación
completa del cambio de cuenta de Gemini queda en
[`codex/nodia-cv`](https://github.com/oscarvalenzuela25/Nodia/tree/a08ed9d5d905831b8522687fc24cee40524aca7d)
para actualizar el adaptador y sus consumidores en una entrega coordinada.
Esta promoción usa la protección de CD existente.

## 17. Continuación de CV-03 — generación Agentic — 2026-11-25

**Estado: host, borrador real y selector verificados en el piloto aislado
de la VM.** Rama `codex/nodia-cv-agentic`, basada en `development`.
El entregable inicial es un borrador válido desde **Generar CV** en la VM
con **ChatGPT / Agentic / GPT-6.2 Sol / Alto** (`gpt-6.2-sol`, `high`).
Después, verificar Gemini Agentic de forma independiente con un modelo
y nivel explícitos del catálogo vivo de su cuenta. Los modelos de este
plan son objetivos de prueba. La configuración y el catálogo siguen
resolviendo los IDs que puede ejecutar cada conexión.

El catálogo de CV proyecta modelos y modos de IA. El worker integra
Codex con descriptor, custodia y recibo de `owner_kind='cv'`. El
resultado usa el prompt, el esquema y el verificador de evidencia del
módulo, y la interfaz habilitará Agentic después de la calificación.
[ADR119](../architecture/decisions/ADR-119-nodia-cv-owned-generation-and-verified-pdf.md) ·
[Plan91](91-ai-provider-onboarding-verification.md#matriz-de-aceptación) ·
[Contrato de proveedores](ai-provider-feature-contract.md).

### Secuencia de implementación

#### 1. Confirmar la línea base y elegir el transporte de Codex

**Línea base del 2026-11-25.** La VM usa Codex `0.171.0`. El sondeo
dentro del namespace de montajes de la API confirmó la sesión existente
y el catálogo autenticado de OpenAI con `gpt-6.2-sol` en `high` (Alto).
El servicio de CV compilado reprodujo `agentic_transport_unavailable`
con cero despachos. La evidencia incluye el mapa de fronteras y el CHECK
de descriptor que requiere una extensión para CV.
[Evidencia del paso 1](../evidence/nodia-cv-agentic-baseline-vm-20261125.md).

Desde la raíz de la rama, una vez instaladas las dependencias bloqueadas:

```sh
git status --short --branch
npm --prefix nodia-server test -- src/nodia-cv/nodia-cv-selection.service.spec.ts src/nodia-cv/engine/engine.spec.ts
```

- [x] Revisar `nodia-cv-selection.service.ts`, `nodia-cv-generation.worker.ts`,
  `nodia-cv-generation.store.ts` y la migración `179398`. Trazar en una
  tabla qué pieza resuelve configuración, admisión, despacho, conciliación
  y ACK para API key. Identificar las columnas y restricciones Agentic ya
  existentes en el ledger antes de proponer otra migración.
- [x] Comprobar en la VM el runtime instalado, la sesión registrada y el
  descubrimiento exacto de `gpt-6.2-sol` con `high`, sin inferencia.
- [x] Completar la comparación de los contratos de proceso de Codex y
  Teacher en `ai-generation/` y `common/ai/codex/`. Registrar qué
  componentes necesita CV, incluido el host restringido si corresponde,
  con fuente, huella y entorno.
- [x] Reproducir el bloqueo actual en la selección de CV y comprobar que
  deja cero despachos. Ejecutar la regresión de generaciones por API key
  con transporte sintético y almacenar únicamente el resultado saneado.
  **Salida**: línea base, puntos de integración y transporte candidato
  delimitados. Si el host necesario falta, resolver su preparación aislada
  antes del probe real. La implementación y pruebas sintéticas pueden
  continuar durante esa preparación.

#### 2. Fijar el contrato de CV y la validación previa al envío

El transporte aislado está en `nodia-server/src/nodia-cv/agentic/`.
Las pruebas pasan por la admisión, el protocolo nativo, la prueba de
cierre y el verificador de CV. El host base ofrece aislamiento y un
solo turno, pero su catálogo incorporado de Codex Core `0.161.0`
carece de GPT-6.2 Sol. La compatibilidad del host que se use para esa
selección y la persistencia de las barreras corresponden al paso 3.
[Evidencia del transporte](../evidence/nodia-cv-agentic-baseline-vm-20261125.md#paso-2-transporte-y-pruebas-sintéticas).

- [x] Definir un descriptor versionado y un recibo nativo de CV. Vincular
  el dueño, actor, generación/intento, revisión, hash del payload, recurso
  Agentic y generación de configuración y sesión. Registrar también
  proveedor, conexión, modelo, esfuerzo y versiones de propósito, prompt,
  esquema, política y runtime. Probar rechazo de un recibo de otro
  intento, sesión, configuración, modelo, esfuerzo o dueño.
- [x] Resolver la selección explícita mediante el catálogo real y las
  restricciones de la conexión. Separar observación del runtime y de la
  sesión, transporte disponible para CV y calificación generativa. Hacer
  la observación externa fuera de las transacciones de autoridad y
  comparar la identidad antes de persistir. Elegibilidad y consultas de
  catálogo se mantienen sin inferencia.
- [x] Fijar una respuesta de texto estructurado y acotado para el
  pipeline de `cv-tailoring/1`. Reusar el minimizador y el verificador de
  evidencia de CV. Tratar la oferta como datos externos. Permitir solo
  el mecanismo necesario para devolver la salida si el adaptador lo
  exige, con cero herramientas de trabajo, adjuntos o acceso a archivos.
  Separar falta de evidencia profesional de un fallo del proveedor.
  **Salida**: contrato y pruebas unitarias de identidad, límites y salida.

#### 3. Integrar Codex con la cola y la recuperación de CV

La migración `1794041000000` integra el descriptor y el cierre de CV
en el ledger compartido. El host preparado verifica GPT-6.2 Sol en
Alto con metadatos oficiales y un backend sintético. PostgreSQL aislado
verificó el envío único, la revocación antes y después del envío, el
ACK recuperado y la copia con cierre pendiente. La adopción en la VM
y la calificación real corresponden al paso 4.
[Evidencia del paso 3](../evidence/nodia-cv-agentic-baseline-vm-20261125.md#paso-3-host-cola-y-recuperación-en-postgresql-aislado).

- [x] Reusar la sesión, primitivas de proceso y slot común con el
  propietario técnico de CV. Añadir la selección explícita de transporte
  al worker. Usar los campos existentes si cubren el ciclo y, si falta
  alguno, hacer una migración aditiva compatible con operaciones previas.
  Integrar esquema, contrato, DI y worker en ese orden.
- [x] Revalidar sesión, módulo, titular, revisión del perfil y selección
  al admitir, al reclamar, antes de despachar y antes de publicar. Fijar
  descriptor, lease/fence y presupuesto antes del intercambio. Mantener
  un solo despacho por intención, incluyendo doble clic, reinicio,
  concurrencia y relectura del recibo. La misma clave con otro insumo
  conserva el 409.
- [x] Distinguir error previo al envío, rechazo definitivo, respuesta
  inválida, cierre local no probado y resultado remoto `unknown`.
  Conciliar por la identidad del intento y cerrar el proceso con evidencia
  nativa. Persistir el terminal y su resultado antes del ACK al adaptador.
  Recuperar un ACK pendiente por su referencia exacta, con cero reenvíos
  generativos y sin cambio automático de proveedor o modo. Mantener los
  slots y el bloqueo del perfil hasta el hito que corresponda al contrato
  común. Ensayar la restauración con trabajo pendiente en una copia
  desechable y demostrar que conserva el recibo para conciliación sin
  volver a despachar. **Salida**: PostgreSQL aislado demuestra un envío,
  cierre, recuperación tras reinicio y regresión API key.

#### 4. Calificar Codex con una generación real y conectar la UI

El piloto instaló el host restringido, admitió una sola intención real
con la sesión existente y activó el selector tras verificar el borrador,
el cierre, el ACK y ambas plantillas. La selección exacta en Alto quedó
calificada y en Medio sigue requiriendo evidencia propia.
[Evidencia del paso 4](../evidence/nodia-cv-agentic-baseline-vm-20261125.md#paso-4-borrador-real-y-selector-en-el-piloto-aislado-de-la-vm).

- [x] Ejecutar el probe administrativo de CV en la VM con perfil y
  oferta sintéticos. Incluir un requisito respaldado y otro ausente.
  Comprobar un intercambio Agentic, respuesta estructurada válida,
  evidencia literal, brecha visible, cierre nativo, persistencia y ACK.
  La calificación se habilita únicamente al verificar el recibo exacto de
  CV, asociado a esa combinación y entorno. Probar que el cambio de
  nivel o sesión vuelve a pedir calificación para la nueva selección.
- [x] Usar el popover actual de `CvModelSelector`. Mostrar estados
  distintos para runtime ausente, sesión pendiente, modelo o esfuerzo
  ausente, selección sin calificar y selección elegible. Mantener
  **Aplicar configuración** y **Generar borrador** sujetos a la respuesta
  del Server para esa selección, al perfil guardado y a la oferta. El
  feedback ES/EN conserva perfil, oferta, foco y evaluación al reintentar
  o cancelar. El cambio de modelo durante una lectura ignora resultados
  anteriores. Verificar teclado, foco, 320 px y escritorio.
- [x] Completar el recorrido de usuario con una intención nueva tras la
  calificación. Verificar borrador, preview, revisión y render de Clásica
  y Compacta con texto extraído. Reabrir o descargar el PDF guardado por
  acción explícita y comprobar el mismo hash. Registrar la lectura ATS
  con el alcance del verificador utilizado. **Salida**: Codex habilitado
  en la VM solo para la selección comprobada.

#### 5. Integrar y calificar Gemini por el mismo contrato de CV

El piloto de la VM calificó **Gemini 4 Hydrogen en Alto** mediante un
único borrador sintético y un recibo de CV completado y confirmado.
El catálogo de CV publica esa combinación en Agentic. La elegibilidad
vuelve a comprobar la sesión y configuración vigentes. El caso Codex
de GPT-6.2 Sol en Alto conservó su calificación.
[Evidencia del paso 5](../evidence/nodia-cv-agentic-baseline-vm-20261125.md#paso-5-gemini-agentic-en-el-piloto-aislado-de-la-vm).

- [x] Comparar el adaptador privado de Gemini con el contrato del paso 2.
  Reusar su admisión exclusiva y cierre verificable con descriptor de CV.
  Confirmar la disponibilidad del ID y nivel exactos en la cuenta de la
  VM. Mantener las agrupaciones de modelo y razonamiento existentes.
- [x] Repetir aislamiento, cuota, caída, timeout, cierre y reinicio con
  las garantías del transporte Gemini. Después ejecutar su probe y
  verificar el selector en la UI con datos sintéticos. Registrar el
  alcance por combinación. **Salida**: el piloto anuncia únicamente la
  selección Gemini validada. La generación ordinaria y el guardado
  de versiones siguen en el recorrido de aceptación pendiente.

#### 6. Preparar la entrega y verificar adopción

El piloto verificó las dos selecciones Agentic desde **Generar borrador**
hasta reabrir y descargar sendas versiones guardadas. La promoción
requiere la atestación productiva del host Codex CV y la preparación
del SDK restringido de Gemini en el VPS.
[Evidencia del paso 6](../evidence/nodia-cv-agentic-delivery-20261125.md).

El cierre productivo utiliza el
[runbook de acreditación de CV](../../ops/production/ai-runtime/README.md#acreditación-productiva-de-nodia-cv-agentic--2026-11-25).
El PR de promoción queda sujeto a lectura positiva de ambos recibos en
el VPS y al CD por SHA. El paquete Codex y la imagen con SDK de Gemini
se prueban por separado antes de la ventana de activación.

- [x] Ejecutar en Server `npm test -- src/nodia-cv`, `npm run lint`,
  `npm run build`, `npm run knowledge:check` y la integración
  `npm run test:nodia-cv:generations` sobre PostgreSQL aislado. Correr
  `npm run test:nodia-cv:pdf-versions` para el recorrido de artefactos.
  En Client ejecutar `npm run typecheck`, `npm run lint`, las pruebas
  focales de CV y el build. Si cambia el adaptador Gemini, ejecutar
  `run_tests.py` en su entorno aislado.
- [x] Completar las celdas aplicables del [Plan91](91-ai-provider-onboarding-verification.md#matriz-de-aceptación)
  y registrar SHA, entorno, tupla, código terminal y alcance en
  `docs/evidence/`. Matriz mínima para ambos carriles: sin perfil,
  usuario ajeno, revocación, selección inválida, sesión ausente, cuota,
  salida inválida/excesiva, duplicación, timeout antes y después del
  despacho, reinicio antes del cierre y reinicio antes del ACK. Registrar
  por separado pruebas sintéticas, inferencia real y adopción.
- [x] Abrir PR a `development` y conciliar CI por SHA. La promoción a
  `master` se realiza después de la validación de VM y por el proceso
  autorizado de entrega. Si cambia el árbol Gemini, aplicar el
  [rollout coordinado](../../ops/production/ai-runtime/README.md#actualización-coordinada-del-adaptador-gemini--2026-11-24)
  y verificar el recibo del VPS antes de promover. Si cambia un host
  Codex, documentar su preparación y reversión bajo el runbook operativo
  antes de activar el carril. Pasar CI/CD y comprobar que el release
  sirve Server y Client con ambos runtimes acreditados.
- [ ] Completar la calificación generativa y el recorrido autenticado en
  producción según §18. Actualizar progreso,
  [pendientes](TODO.md#cola-actual) y
  [ficha candidata](../nodia-ai/knowledge/nodia-cv/features/tailoring-and-verified-versions.md#agentic-en-el-piloto-de-la-vm)
  con evidencia real y estado por proveedor.

El primer cambio de código corresponde al paso 2, después de completar
la línea base del paso 1. Integrar un paso con sus pruebas antes de abrir
el siguiente cambio en archivos compartidos de worker, ledger o contratos.

## 18. Agentic en producción — incidencia del 2026-11-26

El [PR 118](https://github.com/oscarvalenzuela25/Nodia/pull/118) promovió
CV Agentic. Se comprobaron el backend activo
`backend-89db0f0deb8a-51d8cf48b46f`, API y worker activos, ambos
recibos de instalación y el Client de Pages. El
[CD de la versión previa](https://github.com/oscarvalenzuela25/Nodia/actions/runs/45734973451)
terminó correctamente.

En el navegador autenticado, ChatGPT mostró GPT-6.2 Sol/Alto y rechazó
la selección por falta de habilitación para CV. El selector Agentic de
Gemini no ofreció modelos. Server proyecta para Gemini únicamente
combinaciones con recibo de CV para la configuración guardada. La
promoción anterior verificó runtimes en el VPS e inferencias en la VM.
La calificación de producción requiere un recibo de CV de la misma
conexión, modelo, esfuerzo, configuración y sesión.

El [operador de producción](../../ops/production/ai-runtime/README.md#calificar-una-selección-en-el-release-activo)
usa el caso de uso interno y el worker activo. Quedó preparado un
perfil ficticio de TypeScript desde el navegador de producción.
La observación productiva de ChatGPT `2 / gpt-6.2-sol / high` y
Gemini `1 / gemini-4-hydrogen-high / high` devolvió
`qualification_required` para ambas selecciones.

El VPS admitió la prueba de ChatGPT y el worker la mantuvo en cola con
cero intercambios. La consulta de candidatos consideraba pendientes tres
proyecciones históricas de Chat cerradas con resultado completado. Chat
conserva su propia prueba de cierre y la proyección de su ledger puede
permanecer sin el ACK compartido que usan CV y Tarjetas. La corrección
alinea el selector de CV con Teacher y Tarjetas. Los jobs activos o
inciertos de Chat y Teacher siguen impidiendo el despacho y el slot
del recurso conserva su comprobación.

PostgreSQL aislado reprodujo el bloqueo con el código publicado. La
prueba exige cero envíos mientras el job de Chat está incierto y un
envío cuando termina, con su proyección histórica intacta. Pasaron
la integración Agentic con el arreglo, el build y 161 pruebas focales
de Server. La integración de generación por API key también pasó en
una base PostgreSQL 16 desechable.

### Publicación y prueba en navegador

El [PR 125](https://github.com/oscarvalenzuela25/Nodia/pull/125)
entró a master en `1239145f` y pasó
[CI de publicación](https://github.com/oscarvalenzuela25/Nodia/actions/runs/45840722196).
El [CD](https://github.com/oscarvalenzuela25/Nodia/actions/runs/45843244723)
perdió el sondeo de estado con `backend_poll_outcome_unknown`. La
consulta restringida de la operación `aa145def13ea7721ae58c91cfd6fe50c`
confirmó `complete`. El VPS confirmó el release
`backend-1239145f21a8-d29282c456cd`, ambos servicios activos y sin
bloqueo. El CD omitió Pages. El artefacto candidato y el Pages ya
publicado coinciden en los 289 recursos, la configuración pública y
la huella de árbol `9aac600d7b79e9ee3cd23217a1d7e682927789bcca9a08091a04b2c19d887c9a`.
La prueba del navegador usó ese origen público con el backend nuevo.
El [PR 126](https://github.com/oscarvalenzuela25/Nodia/pull/126)
devolvió el cambio a development. Su
[CI del merge](https://github.com/oscarvalenzuela25/Nodia/actions/runs/45841565208)
pasó.

| Selección exacta | Inferencia de calificación en producción | Recorrido ordinario |
| --- | --- | --- |
| ChatGPT `2 / gpt-6.2-sol / high` | `3f11a17b-8510-4e9d-b6b7-be0bc322ebc0` · un intercambio, borrador válido, cierre, ACK y elegibilidad | Se aplicó Agentic en Alto, se generó y se verificaron TypeScript con evidencia y Kubernetes como brecha. Se guardó la versión 1 en Clásica y español, se reabrió después de recargar y se descargó el PDF verificado. |
| Gemini `1 / gemini-4-hydrogen-high / high` | `dae7a714-4cb4-4e99-95c6-f93dcfe18a67` · un intercambio, cierre y ACK, resultado remoto `unknown` | El selector permanece bloqueado para Gemini. El diagnóstico interno registró un HTTP 200 y `reply_finish_missing` con cierre local comprobado. Se conservó el intento sin reenvío. |

El primer intento de ChatGPT en el release anterior venció en cola y
carecía de intento de proveedor. La prueba del release nuevo tuvo
una clave propia. El PDF descargado tras reabrir la versión de QA
contiene una página A4 y 13 331 bytes. Su SHA-256 es
`1b0ab6bc7f6df09d6202232516aaf878cb5ac5c401aeaa3f3855faf3170a0994`.
La interfaz confirmó la lectura de esos bytes y mostró TypeScript
en el texto extraído.

El primer pendiente de Agentic es resolver la falta de finalización
estructurada de Gemini, con evidencia propia de su transporte. La
respuesta anterior no habilita la selección ni autoriza su replay.

## 19. GPT-6.1 Sol en el selector Agentic — 2026-11-26

Por solicitud del usuario, la conexión productiva ChatGPT `2` incorpora
`gpt-6.1-sol` al catálogo guardado. El catálogo autenticado de Codex
`0.171.0` y la comprobación del host de CV confirmaron ese ID en Medio.
Se guardó el modelo descubierto mediante el caso de uso de configuración,
en el release `backend-1239145f21a8-d29282c456cd`. GPT-6.2 Sol en Alto
conservó su asignación principal.
[Contrato del catálogo](ai-provider-feature-contract.md#gpt-61-sol-en-agentic--2026-11-26) ·
[Política del catálogo por conexión](ai-provider-feature-contract.md#catálogos-de-agentic-por-conexión--2026-11-24).

La ampliación generó una configuración nueva. El worker de producción
emitió un recibo con un intercambio, borrador válido, cierre y ACK para
cada selección.

| Selección ChatGPT Agentic | Generación de calificación | Elegible desde UTC |
| --- | --- | --- |
| `gpt-6.2-sol / high` | `c55afde1-9f13-48e7-8d93-730e7b5c599a` | `2026-11-26T15:44:13.256Z` |
| `gpt-6.1-sol / medium` | `c9c3084f-baf3-41c4-a957-43630c95c265` | `2026-11-26T15:45:11.059Z` |

El navegador de producción mostró los dos modelos en **Generar CV**.
Tras recuperar el recibo anterior, se aplicó 6.1 Sol en Medio y se
generó una oferta ficticia nueva. El borrador mostró TypeScript con
evidencia y Kubernetes como brecha. El PDF Clásico en español pasó
la lectura interna de una página y mostró el texto seleccionable.
El recorrido cubre las selecciones y esfuerzos de la tabla.
[Ficha candidata](../nodia-ai/knowledge/nodia-cv/features/tailoring-and-verified-versions.md#agentic-en-producción).

## 20. Primera generación y recuperación por versión — 2026-11-26

Codex sirve de referencia para iniciar una tarea con cualquier modelo
compatible que ofrece su selector. Nodia CV aplica la misma elección al
primer borrador e incorpora la revisión del perfil, la oferta y la
verificación del PDF en su flujo propio.
[Regla principal de IA en AGENTS.md](../../AGENTS.md#regla-principal-de-ia--codex-como-referencia-2026-11-26).

La solicitud explícita cambia la admisión de Nodia CV para ambos modos.
La calificación por modelo y configuración descrita en §17–19
documenta el comportamiento anterior. Cambiar de modelo o intensidad
puede iniciar su primera generación desde el botón normal siempre que
la selección real sea compatible con el transporte de CV. El clic usa
una intención propia. La consulta de elegibilidad, los cambios de
selector y la navegación son lecturas de estado.

Server verifica autoridad, credencial o sesión, modelo e intensidad
exactos y disponibilidad del transporte aplicable. El worker revalida
la configuración y reserva antes de enviar. La respuesta se publica
después de validar el borrador y conciliar el cierre conforme al
transporte. La incertidumbre remota mantiene la referencia original.
Las pruebas [Plan91](91-ai-provider-onboarding-verification.md) acreditan
comportamiento por combinación y entorno. Los recibos históricos
conservan su alcance de diagnóstico.

**Generar CV** mantiene separado el formulario de lo que la persona acaba
de generar. Cambiar de insumos o salir de esa pestaña limpia la vista
previa anterior y los requisitos que le pertenecían. Volver a abrir la
sección muestra la vista inicial. Los trabajos en curso o de resultado
incierto conservan acceso a su estado sin reenviar inferencia.

**CV guardados** lee los requisitos, estados y evidencia archivados en la
versión elegida. El análisis es de solo lectura y conserva la misma
identidad de revisión que el PDF. El detalle de versiones anteriores
recupera el análisis si todavía existe el artefacto temporal y coinciden
su propietario, revisión y huellas. Cuando ya falta esa fuente exacta, el
detalle indica la ausencia del análisis y ofrece el PDF archivado.

[Guía UI](../features/nodia-cv/ui-design.md#3-generar-cv) ·
[Ficha candidata](../nodia-ai/knowledge/nodia-cv/features/tailoring-and-verified-versions.md) ·
[ADR119 propuesto](../architecture/decisions/ADR-119-nodia-cv-owned-generation-and-verified-pdf.md).

### Control previo en producción

En una pestaña de QA y con un perfil sintético, el catálogo de ChatGPT
Agentic ofrecía GPT-6.1 Sol en Bajo. Al seleccionar esa intensidad, la
interfaz de producción mostraba «Esta selección exacta aún no está
habilitada para generar CV» y deshabilitaba aplicar y generar. Se registró
el bloqueo sin enviar una solicitud de inferencia. La misma selección es
el control para la verificación del despliegue.

### Verificación posterior al despliegue

El navegador generó y comprobó el PDF con GPT-6.1 Sol en Bajo,
GPT-6 Luna y Gemini 4 Neon en Bajo por Agentic, y con GPT-6.1 Terra
en Alto por API key. Después de guardar y salir de Generar CV, reabrir
la versión en CV guardados recuperó sus requisitos. La migración
recuperó también los de una versión histórica cuya fuente seguía vigente.
[Resultados y entrega](../evidence/nodia-cv-first-use-production-20261126.md).

## 21. Guardar o descartar antes de salir — 2026-11-26

El control previo en producción confirmó otra causa del botón inhabilitado.
Una recarga después de generar conservaba un recibo en la pestaña. Aunque
ChatGPT Agentic con GPT-6.1 Sol en Alto mostraba disponibilidad, la
interfaz exigía recuperar la oferta y el borrador anteriores.

Al cambiar de pestaña interna, salir por una ruta de Nodia o pedir otra
generación con un borrador listo sin guardar, elegir **Seguir editando**,
**Descartar** o **Guardar borrador**. Guardar reutiliza el artefacto
comprobado de la revisión y plantilla activas o lo prepara para guardar la
versión. Un error conserva el diálogo y el borrador. Descartar retira la
vista y su referencia local. El almacenamiento temporal de Server mantiene
su vencimiento. Las versiones se reabren en **CV guardados**. Para recarga
o cierre de la pestaña se presenta el aviso nativo cuando está disponible.

La referencia de generación se conserva para comprobar ocupación,
idempotencia y estado remoto. Se consulta con la autoridad vigente al
generar una nueva solicitud. La lectura conserva la edición actual y
ningún resultado previo se abre por esta vía. Una referencia terminada
o expirada deja continuar y una intención igual en curso o incierta
mantiene su propia identidad. Si la referencia anterior aún devuelve 404,
una continuación explícita utiliza esa misma clave para resolver una
admisión concurrente sin enviar otra clave para la misma operación.
[Guía UI](../features/nodia-cv/ui-design.md#33-estado-del-trabajo).
[Verificación en producción](../evidence/nodia-cv-draft-workflow-production-20261126.md#guardar-o-descartar-al-salir).

## 22. Edición del borrador con IA — 2026-11-26

Tras generar un borrador, **Editar con IA** acepta una instrucción como
«prioriza las competencias», «acorta la experiencia» u «omite los
proyectos». La primera entrega selecciona, omite y ordena datos
verificados del perfil y conserva las citas de la oferta y la evidencia
confirmada. La redacción libre que altera el sentido de una afirmación
requiere un contrato de revisión de hechos adicional.

Codex conserva el contexto al pedir una corrección. Nodia CV conserva la
oferta, el perfil y la revisión exacta y presenta una propuesta privada
antes de cambiar el borrador activo. La edición muestra la misma
selección de IA aplicada, con su conexión, modo, modelo e intensidad.
Ante error o resultado incierto, la persona conserva el borrador y la
instrucción. La consulta recupera por la clave original.

La admisión autenticada `POST /drafts/:id/ai-edits` usa la clave
idempotente, la revisión esperada, la instrucción y la selección aplicada.
La cola y el transporte de CV conservan presupuesto, autorización,
control de configuración y cierre comprobado. El trabajo hijo conserva
el perfil, la oferta y el alcance de revisión de la solicitud original.
La propuesta valida qué datos existen en la fuente y deja los documentos
guardados intactos.

**Aplicar cambios** comprueba la revisión base y activa la propuesta.
**Conservar original** retorna al borrador que se estaba revisando.
Render, vista previa y PDF aplican el mismo orden de la revisión activa.
Guardar o descartar sigue siendo una decisión independiente del resultado
de IA.

[Guía UI](../features/nodia-cv/ui-design.md#34-editar-con-ia) ·
[Ficha candidata](../nodia-ai/knowledge/nodia-cv/features/tailoring-and-verified-versions.md) ·
[ADR119 propuesto](../architecture/decisions/ADR-119-nodia-cv-owned-generation-and-verified-pdf.md).
[Prueba en producción](../evidence/nodia-cv-draft-workflow-production-20261126.md#editar-con-ia-y-reabrir-el-cv).

## 23. Editar un CV guardado y limpiar el formulario — 2026-11-26

**CV guardados → Editar una copia** abre en **Generar CV** una copia temporal
del contenido, requisitos y evidencia disponibles en la versión. La copia
usa la revisión archivada incluso si cambió el perfil o venció el borrador
original. El texto original de la oferta queda fuera de las versiones que
no lo archivaron. Abrir la copia deja disponibles el CV y PDF originales.
El usuario aplica una selección compatible y pide un cambio con **Editar
con IA**. Puede
revisar y guardar una nueva versión o descartar la copia.

El recorrido toma como referencia la edición en Codex de un documento
que la persona proporciona y elige modificar con el modelo activo.
En Nodia, el contenido fuente proviene del archivo privado del usuario y
la propuesta se revisa antes de guardar. La selección se resuelve por la
conexión y el modo elegidos, incluidos los modelos compatibles sin una
ejecución previa en CV.

**Limpiar campos** restablece el formulario, la selección de IA y la
vista previa. Ante un borrador listo sin guardar, permite guardar,
descartar o seguir editando. Salir de la pestaña después de guardar o
descartar deja limpio el formulario para la siguiente visita. La vía
explícita para volver a editar una versión es **CV guardados**.

Si la misma solicitud queda en estado remoto incierto, **Consultar
estado** conserva su identidad. **Cambiar modelo** abre la configuración
de IA con la oferta intacta. Una selección diferente permite iniciar
otra solicitud y la referencia anterior sigue disponible para su verificación.
La captura reportada no contiene el identificador de la solicitud. Una
ejecución anterior de Hydrogen Alto registró fin de respuesta del proveedor
sin la salida estructurada de CV. Véase la evidencia con alcance exacto
en la sección 18.

[Guía UI](../features/nodia-cv/ui-design.md) ·
[Ficha candidata](../nodia-ai/knowledge/nodia-cv/features/tailoring-and-verified-versions.md) ·
[Verificación en producción](../evidence/nodia-cv-draft-workflow-production-20261126.md#limpiar-campos-y-editar-una-copia-guardada).

## 24. Oferta extensa y entrega de Gemini Agentic — 2026-11-26

La oferta reportada tiene 4.688 bytes en UTF-8 y conserva sus barras
de escape. Producción admitió la misma oferta con GPT-6.1 Sol Agentic,
GPT-6.1 Terra por API key y Gemini 4 Hydrogen Agentic. Sol y Terra
produjeron borradores y PDF comprobables. Hydrogen devolvió
`provider_outcome_unknown`. La prueba usa un perfil sintético y permite
identificar el resultado por selección. El código público de Hydrogen
deja abierta la causa concreta de ese recibo. El recibo distinto de la
sección 18 sí registró `reply_finish_missing`.

El adaptador Gemini de CV indica cómo entregar el JSON en `text` con
una única llamada al terminador `finish`. La instrucción precede a la
oferta y delimita el alcance de las instrucciones comunes de contenido.
El presupuesto de bytes se calcula sobre el comando efectivo. El hash
del comando, la validación de salida y el cierre verificado preservan la
identidad de cada ejecución. La conciliación de solicitudes previas lee
su recibo registrado y conserva el contrato de envío único.

En el recorrido equivalente de Codex, el harness solicita el formato de
salida por su propio contrato. Nodia mantiene el mismo objetivo en cada
transporte y adapta únicamente la entrega técnica. La persona sigue
eligiendo una selección compatible desde el primer intento.
[Prueba en producción](../evidence/nodia-cv-draft-workflow-production-20261126.md#oferta-extensa-y-gemini-agentic).

## 25. Requisitos, tecnologías y documentos de postulación — 2026-11-27

El panel agrupa los requisitos por importancia y enlaza el puntero, el
foco y la selección con la evidencia visible en la vista previa.
**Revisar evidencia** sigue usando la revisión vigente del borrador.
Al guardar un aporte escrito o confirmar evidencia seleccionada del perfil,
el requisito muestra **Confirmada por ti**. La revisión conserva la
confirmación de hechos del perfil mientras mantenga evidencia vinculada.

**Tecnologías** contrasta el stack, las tecnologías de proyectos y
experiencias y las competencias explícitas con la oferta y sus citas.
Las coincidencias obligatorias y deseables se incluyen al preparar
un borrador nuevo. Las demás se pueden marcar manualmente. La
detección usa nombres del perfil, términos habituales y listas
explícitas de la oferta. Al marcar una tecnología, **Elegir destino**
ofrece el **Stack principal** activo y las áreas de competencias del
perfil del borrador. **Aplicar al borrador** guarda la selección en
**Habilidades técnicas** o en el área elegida. Sin destinos, se pueden
quitar selecciones existentes. Para añadir un nombre fuera de la lista
se aporta fuente, uso y destino.
Los recordatorios históricos se conservan en la revisión. Un recordatorio
por sí solo queda fuera del documento. El documento presenta la evidencia
incluida en **Conocimientos adicionales** en español o
**Additional knowledge** en inglés. Los PDF ya archivados conservan los
bytes y la huella de su revisión. La selección se guarda en la misma
revisión que la evidencia y se conserva al editar con IA o abrir una
copia de la versión guardada.

Editorial y Contemporánea conservan texto seleccionable de una
columna, orden de lectura, encabezados habituales y contacto en el
cuerpo. Clásica, Compacta y sus archivos históricos siguen disponibles.
La extracción interna comprueba el PDF exacto. La importación de cada
plantilla nueva en un ATS externo requiere evidencia propia.

**Documentos de la postulación** aparece en el borrador. La carta de
presentación ofrece texto editable a partir de la vacante y la evidencia
incluida. La carta de recomendación permite descargar el PDF que la
persona recibió o preparar un borrador identificado para revisión y firma
de quien recomienda. Cada carta se descarga aparte. Los borradores
viven en el editor activo y la descarga conserva una copia fuera de Nodia.
El servidor comprueba los permisos y la revisión antes de preparar el
PDF de la carta y antes de entregarlo.

En Codex, la persona revisa y elige los hechos antes de exportar un
documento. Nodia ofrece casillas para elegir habilidades y guarda esa
selección en la revisión del CV. Las cartas
aprovechan los hechos ya elegidos y componen un borrador editable
dentro del producto. Esta composición y la detección de tecnologías
usan el contenido de la revisión y la oferta disponibles.

[Guía UI](../features/nodia-cv/ui-design.md) ·
[Ficha candidata](../nodia-ai/knowledge/nodia-cv/features/tailoring-and-verified-versions.md).

## 26. Ajustes de revisión y verificación externa — 2026-11-27

Las acciones del PDF guardado aparecen antes del análisis de la oferta. El
diálogo de salida separa la explicación de las acciones y conserva el foco
inicial en **Seguir editando**. Los desplegables de cartas tienen separación
propia y el resaltado queda dentro del párrafo enlazado.

La verificación externa compara el mismo CV sintético por idioma y plantilla.
La lectura de experiencia estructurada depende del importador. La ficha técnica
y el aviso del PDF conservan el alcance por archivo.
[Guía UI](../features/nodia-cv/ui-design.md#7-ajustes-a-la-revisión-y-al-historial) ·
[Prueba de parsers](../evidence/nodia-cv-polish-provider-qa-20261127.md).

El verificador de Alto consulta el catálogo ordinario de Nodia y comprueba
elegibilidad por conexión, modo, ID y esfuerzo. Usa una oferta identificada,
un perfil sintético y una sola solicitud de generación por selección. Si
pierde la respuesta del POST, consulta el estado por la misma clave. La
existencia de un modelo en el catálogo y su generación comprobada mantienen
evidencias distintas.
[Verificador](../../nodia-server/scripts/check-nodia-cv-agentic-high.mjs).

Como en Codex, el usuario elige un modelo del catálogo que corresponde a su
cuenta. Para un nuevo proveedor, el adaptador se ocupa del transporte, la
autenticación, el descubrimiento y el cierre nativos. La preparación y la
validación del CV conservan su contrato común. Las políticas de cada conexión
y la compatibilidad del runtime vigente aplican al modelo exacto.

La ventana de ejecución del CV Agentic es de hasta 270 segundos, acotada
por el presupuesto total de la cola y del trabajo. La misma ventana aplica a
generación y edición para ambos adaptadores Agentic. API key conserva su
ventana de 120 segundos. El plazo firmado, el arrendamiento renovable y el
cierre con un solo envío siguen aplicando. El apagado operativo puede
interrumpir una ejecución en curso y conserva su conciliación sin reenvío.
Los fallos de validación registran una categoría técnica acotada y el UUID
para diagnóstico.

## 27. Plantilla Profesional predeterminada — 2026-11-28

Un CV nuevo empieza con **Profesional** (`professional`). La persona puede
elegir Clásica, Compacta, Editorial o Contemporánea antes de preparar el
PDF. **Editar una copia** empieza con la plantilla de la versión de origen.
Al abrir un CV archivado se recupera el PDF exacto de esa versión.

En el orden inicial, **Habilidades técnicas** va justo después de
**Resumen profesional** tanto en la vista de contenido como en el PDF.
Si falta el resumen, las habilidades disponibles aparecen al comienzo
del contenido. El orden aplicado de una edición con IA tiene prioridad.
La sección incluye las tecnologías elegidas o el stack principal
seleccionado de una revisión que todavía carece de selección estructurada.
Las secciones sin contenido se omiten.

La plantilla usa una columna A4, tipografía serif, nombre y contacto
centrados y encabezados en mayúscula con una línea inferior. Los períodos
de experiencia y formación y los años de certificación se alinean a la
derecha. Los logros se presentan en viñetas. El CV conserva su idioma
ES/EN y la precisión de los datos del perfil. La preparación genera y
comprueba el archivo de la revisión y
la plantilla elegidas en el flujo de PDF existente.

En perfiles académicos se pueden incluir publicaciones y sus DOI como
texto, liderazgo, membresías e intereses de investigación mediante
**Secciones adicionales**. El detalle de Formación admite tesis y
distinciones. La sección 28 recoge la ampliación para abrir referencias
y credenciales desde el PDF.

La evidencia de importación externa de Profesional queda pendiente por
importador e idioma. [Guía UI](../features/nodia-cv/ui-design.md#42-plantilla-profesional) ·
[Ficha candidata](../nodia-ai/knowledge/nodia-cv/features/tailoring-and-verified-versions.md).

La adopción instala la migración `1794150000000`, Server y Client en ese
orden. El renderizador `/3` identifica los artefactos nuevos con el orden
actualizado. La migración conserva las plantillas anteriores y bloquea
la reversión del esquema mientras existan registros de Profesional.

### Verificación local

- El worker renderizó y verificó 20 variantes con cinco plantillas,
  ES/EN y perfiles sintéticos cortos y largos. Se inspeccionaron las
  páginas rasterizadas de Profesional. La lectura comprobó fechas
  parciales, cargos y enlaces largos, y la alineación de fechas de
  formación y certificaciones.
- Nest compilado y PostgreSQL 16.15 comprobaron preparación, guardado,
  listado, descarga y copia editable de Profesional. El ensayo sobre
  datos previos conservó los bytes y SHA-256 de siete PDF archivados.
- Chromium comprobó la vista previa y la selección de plantilla en
  componentes con datos sintéticos a 320 px en español y 1024 px en
  inglés. Se verificaron dos y cinco columnas del selector, ausencia
  de desbordamiento y cambio de opción por teclado.
- Client pasó sus 3.646 pruebas, tipos, lint y build. Server pasó las
  182 pruebas de CV, build y lint. En la primera corrida global de
  Server cinco suites de NodiaAI requirieron generar el esquema local
  y otra excedió el tiempo de prueba. Las comprobaciones afectadas
  pasaron al repetirlas con el esquema generado y al aislar el caso
  que había excedido el tiempo.

## 28. Enlaces a publicaciones y certificaciones — 2026-11-28

- En **Certificaciones**, la URL de verificación del perfil se vincula
  al nombre de la certificación incluida en el CV. Solo se admiten
  destinos HTTP(S) sin credenciales embebidas.
- En **Secciones adicionales**, una línea incluida puede contener una
  publicación y su DOI como identificador o URL de `doi.org`. El PDF
  conserva el texto de la referencia y vincula el DOI a su destino
  canónico en `https://doi.org/`. También reconoce un DOI en la línea
  inmediatamente posterior a la cita incluida.
  [Formato de enlaces de Crossref](https://www.crossref.org/display-guidelines/).

Los enlaces se generan en las cinco plantillas a partir de datos
seleccionados y aportados por la persona. El renderizador comprueba la
anotación del PDF sin consultar los sitios de destino ni enviar las URLs
al proveedor de IA. La presencia del enlace indica que se puede abrir el
destino en un lector compatible. La autenticidad o vigencia de la
publicación o certificación depende de su fuente.

El contenido archivado conserva los destinos incluidos en la versión.
Una copia editable los recupera de esa versión, con independencia de
cambios posteriores del perfil. Los PDF históricos se sirven con sus
bytes originales.

[Guía UI](../features/nodia-cv/ui-design.md#43-enlaces-del-pdf) ·
[Ficha candidata](../nodia-ai/knowledge/nodia-cv/features/tailoring-and-verified-versions.md).

El renderizador `/4` pasó la matriz de 20 PDF cortos y largos en ES/EN.
La integración HTTP con PostgreSQL 16 comprobó los destinos exactos en
las cinco plantillas en español, la exclusión de entradas omitidas y
la conservación de los enlaces en una copia editable tras borrar el
perfil de origen. Se inspeccionó un PDF sintético con ambos enlaces
visibles. Las 184 pruebas de CV, build y lint de Server pasaron. La
suite global de Server registró 6.758 pruebas aprobadas, una omisión
y un timeout en la comprobación de contratos de Finanzas y Negocios.
Ese caso pasó al ejecutarlo por separado con el límite habitual.
La validación corresponde al candidato local.

## 29. Referencias laborales en el perfil — 2026-12-02

El editor de **Perfiles** guarda hasta 25 referencias laborales en el
agregado privado de una ficha. Cada entrada tiene nombre y teléfono,
cargo o relación opcional e identidad estable al editar. La colección
`work_references` es opcional y los perfiles históricos siguen siendo
editables. Los contactos quedan privados al crearlos.

Con **Incluir en el CV general**, el contacto aparece al final de la
vista previa y del PDF en cualquiera de las plantillas. El perfil
conserva la selección y cada versión guardada fija los contactos
incluidos en su propia revisión. Los datos estructurados de referencia
se excluyen de las instrucciones para el proveedor, del CV para oferta
y de los resúmenes del listado de perfiles.

La prueba HTTP local con PostgreSQL generó un PDF Compacta de cinco
páginas con 150 logros y una referencia publicada. Comprobó la huella de
la descarga, la omisión del contacto privado y la recuperación de la
referencia original al editar una copia tras cambiar el perfil. La prueba
del flujo para una oferta usó un proveedor simulado para inspeccionar
las instrucciones de generación y edición.

[Guía de Perfiles](../features/nodia-cv/ui-design.md#2-perfiles) ·
[Ficha candidata](../nodia-ai/knowledge/nodia-cv/features/profiles.md) ·
[Caso CV-14](../QA/nodiaCV.md#casos).

## 30. Formato compacto para las cinco plantillas — 2026-12-07

Profesional, Clásica, Compacta, Editorial y Contemporánea comparten una
columna de lectura y una cabecera centrada. El segundo título profesional
seleccionado se une al primero con un guion. El stack, las competencias
por área y las tecnologías de la experiencia y los proyectos se muestran
en texto con comas. Los logros y las contribuciones conservan sus viñetas.
El orden inicial sitúa Habilidades técnicas después del resumen y las
competencias por área después de Experiencia y Proyectos. Se respeta
el orden explícito de secciones y registros.

Cada experiencia agrupa su cargo, empresa y período. Se escriben los
meses conocidos en `MM/AAAA`, con **Actualidad** o **Present** cuando
corresponda. Un período parcial conserva la información que sí consta en
la revisión. En A4, el período comparte renglón con el cargo si cabe y
pasa debajo cuando hace falta espacio.

La nueva identidad del renderizador `/5` genera artefactos actualizados
al preparar una plantilla. El historial sigue sirviendo los PDF
archivados por su huella y permite generar el nuevo formato desde una
copia editable. Los artefactos preparados con `/4` se pueden guardar
con los enlaces que ya incluían. La comprobación compara la lectura y
las anotaciones de los bytes exactos antes de permitir el guardado.
La paginación depende del contenido y los límites de cada flujo.
[Guía UI](../features/nodia-cv/ui-design.md#41-plantillas-y-documentos-de-postulación) ·
[Ficha candidata](../nodia-ai/knowledge/nodia-cv/features/tailoring-and-verified-versions.md) ·
[Caso CV-07](../QA/nodiaCV.md#casos).

### Verificación local de CV-07 y CV-13

Desde `origin/development` en `aed2cd220`, se comparó el mismo CV general
antes y después en Windows con Client, Nest y PostgreSQL 16 aislados.
Se usó una cuenta de prueba `super_admin` con una copia local del perfil
aportado para revisar el formato. Se abrió **Generar CV**, se eligieron
las cinco plantillas y se abrieron las dos páginas de cada PDF en el
navegador interno. La lectura interna conservó los dos títulos, los
cuatro meses de experiencia, las tecnologías con comas y los 23 logros
y contribuciones. Las descargas coincidieron con el SHA-256 de cada
artefacto. Se inspeccionaron las diez páginas A4 rasterizadas.

| Plantilla | Páginas de partida | Páginas verificadas |
| --- | ---: | ---: |
| Profesional | 5 | 2 |
| Clásica | 6 | 2 |
| Compacta | 5 | 2 |
| Editorial | 6 | 2 |
| Contemporánea | 6 | 2 |

- CV-07 sintético verificó las cinco plantillas en ES y EN, contacto
  y cargos centrados, fechas mensuales, texto seleccionable y los
  destinos de certificación y DOI. La revisión responsiva comprobó
  el ancho de 390 px y la generación del PDF desde la interfaz.
- La integración HTTP conservó la descarga exacta y la copia editable
  con enlaces de un artefacto con identidad `/4`. En CV-13 guardó y
  reabrió siete páginas con los 150 logros del perfil sintético.
- Server pasó las 203 pruebas de Nodia CV, compilación, lint y la
  matriz de PDF ES/EN con contenido corto y largo. Client pasó las
  89 pruebas de CV, lint, TypeScript y el build.
- El laboratorio registró cero despachos de IA. Las capturas y los
  PDF de revisión quedan en `output/` local, fuera de Git. Queda por
  verificar la importación de este formato en un ATS externo.

## 33. Idiomas, edición y enlace público — 2026-12-10

La ampliación confirmada por el usuario aplica al flujo registrado y al
CV general de demo. El primer candidato partió de `origin/development`
en `93ae44da8`. La rama de integración partió de `afdd4d9e3` el
2026-12-13. La migración de CV se incorporó al final del historial con
marca `1794550000000`. [ADR-131](../architecture/decisions/ADR-131-localized-and-public-nodia-cv.md).

- **Perfil profesional.** Español e inglés cuentan con pestañas
  independientes. Agregar otra variante copia literalmente el contenido
  editable de la actual. Se puede eliminar cualquiera y queda al menos
  un idioma. El perfil comparte nombre y titular. El contenido anterior
  sin etiqueta de idioma se conserva como español.
- **CV general.** Usa los idiomas del perfil y abre español cuando está
  disponible. La vista previa permite recorrer las variantes y el
  guardado crea un solo CV con todos los idiomas del perfil.
- **CV para oferta.** Si el perfil tiene dos idiomas se elige Español,
  Inglés o Ambos idiomas. Si tiene uno, se usa ese idioma. Al elegir
  ambos, cada idioma usa la variante exacta del perfil y su propio
  trabajo, presupuesto y recibo con la selección de IA aplicada. Las
  admisiones se comprueban en secuencia. Si la primera queda incierta,
  se recupera su recibo antes de iniciar la segunda. Cada clave de
  solicitud queda vinculada al idioma y a los insumos exactos que la
  originaron. El guardado bilingüe verifica las dos revisiones y huellas
  de PDF en una sola operación.
- **Biblioteca.** La vista y la descarga permiten elegir el idioma
  disponible. **Duplicar CV** confirma la acción y crea otro CV privado
  con todos sus idiomas y PDF. **Editar CV** abre el generador en modo
  edición del mismo registro. Se puede editar el Markdown de cada
  idioma. Una oferta ofrece también edición con IA, que parte de la
  evidencia archivada y reemplaza el idioma elegido tras confirmar su
  propuesta. **Editar con IA** abre el selector justo debajo de las acciones
  superiores y antes del editor Markdown y su vista previa. En Codex el
  modelo se elige junto al compositor antes del envío. Nodia conserva su
  paso explícito de aplicar conexión, modo y modelo antes de elegir
  instrucciones. En demo sólo se guarda Markdown en IndexedDB. Si una
  edición concurrente retira el idioma abierto, el texto sin guardar
  queda disponible para copiarlo. Guardar queda inhabilitado hasta
  cargar la revisión vigente.
- **Sincronización.** En CV generales, **Sincronizar perfil** confirma
  el reemplazo con el contenido y los idiomas vigentes. Retira idiomas
  eliminados, incorpora los nuevos y regenera los PDF de ese CV. La
  fecha del último éxito aparece en el visor. Se conservan el ID, la
  plantilla y el enlace, cuando exista. La confirmación explica el
  efecto sobre el Markdown editado. Demo usa el mismo criterio con su
  perfil local.
- **Publicación voluntaria.** Un usuario registrado confirma al
  publicar o despublicar un CV general o de oferta. El UUID de
  `/cv/:token` es estable al actualizar y republicar. Sin publicación
  activa o sin acceso vigente del titular a Nodia CV, el enlace muestra el
  CV como no disponible. Si se restablece el acceso, la publicación
  vigente se recupera en la misma URL. El visor aislado expone el
  documento semántico y descargas PDF, Markdown y texto.
  El visitante elige el fondo, el modo claro u oscuro, una de cinco
  plantillas tipográficas y el tamaño de lectura de 90 % a 150 %.
  La plantilla cambia las fuentes en la web. El PDF usa el formato
  verificado asociado a la plantilla elegida. `default-language=es|en`
  abre el idioma solicitado cuando existe. El conmutador se muestra
  con dos variantes. En **CV guardados**, **Ver CV publicado** abre el
  enlace vigente de la fila en otra pestaña con el idioma principal guardado.
  La acción se ofrece en la tabla y en las acciones de la tarjeta móvil.

**Referencia Codex.** La persona aplica la selección explícita antes de
iniciar y cada ejecución conserva el modelo y esfuerzo de su solicitud.
En Nodia, ambos idiomas pertenecen al mismo CV, pero cada uno conserva
su admisión y su recibo comprobables. CV general y sincronización usan
el perfil guardado y no requieren un modelo. La matriz por entorno
distingue ejecución controlada de una inferencia real.

[Diseño del flujo](../features/nodia-cv/ui-design.md#8-idiomas-edición-y-cv-público) ·
[QA](../QA/nodiaCV.md) ·
[Contexto para NodiaAI](../nodia-ai/knowledge/nodia-cv/README.md).

## 34. Ajustes de lectura y edición — 2026-12-15

- El CV público distingue sus datos de contacto con iconos. La barra ofrece
  selectores de Nodia para tipografía y fondo. Bruma inicia la primera visita
  y el catálogo tiene la misma cantidad de opciones que Nodia.
- En perfiles, la pestaña determina el idioma de las etiquetas y acciones
  del contenido localizado. Agregar un idioma copia el texto editable y
  localiza las opciones predefinidas. Retirar una variante requiere confirmar
  y después guardar el perfil. Siempre queda al menos un idioma.
- Los proyectos nuevos empiezan En progreso. Terminado muestra Mes de término.
  En progreso deja Mes de inicio a todo el ancho. Cambiar explícitamente a
  En progreso limpia la fecha de término. Los estados históricos conservan
  su texto y fechas hasta que la persona elige un estado.
- El visor centra el PDF, reúne el contador y las flechas a la derecha, y
  conserva la X de cabecera y Escape. Una duplicación exitosa vuelve a la
  primera página de CV guardados. Un fallo conserva la confirmación abierta.

### Ajustes del contacto público

- La barra usa una sola fila en escritorio y muestra los valores de Fondo y
  Tipografía con sus nombres accesibles. Correo y teléfono se pueden copiar.
  LinkedIn, GitHub y portafolio conservan su destino en una pestaña nueva.
- El teléfono del perfil reúne el selector con bandera, el prefijo y el
  número nacional en un mismo campo. Chile encabeza la lista y es el país
  inicial cuando el campo está vacío. Un número internacional existente conserva su prefijo.
  La casilla **WhatsApp en CV** habilita la acción por idioma.
- La publicación ofrece el mismo enlace `wa.me` de Market cuando el número
  de la variante guardada está habilitado y coincide con el teléfono que
  muestra el CV. Los CV generales
  ya guardados incorporan un cambio del perfil al usar **Sincronizar perfil**.
  Un PDF verificado conserva su formato y descargas previas.

[Guía de interfaz](../features/nodia-cv/ui-design.md#8-idiomas-edición-y-cv-público) ·
[QA](../QA/nodiaCV.md) ·
[Perfiles](../nodia-ai/knowledge/nodia-cv/features/profiles.md) ·
[Versiones](../nodia-ai/knowledge/nodia-cv/features/tailoring-and-verified-versions.md).

## 35. Campos opcionales del perfil y destino de tecnologías

- En cada idioma del perfil se puede desactivar el **Stack principal**,
  **GitHub**, **Portafolio** y, por ítem, las **Tecnologías** de experiencia
  y proyectos. Los interruptores parten activados y así se interpretan
  los perfiles históricos. El input desactivado conserva visible el
  valor guardado. Cada campo incorpora ayuda sobre la exclusión del CV.
- La vista previa y el PDF generales o para oferta se preparan a partir
  de los campos activados. Para un CV general ya guardado,
  **Sincronizar perfil** aplica los cambios y conserva la URL si está
  publicado. El lector público y sus descargas toman la versión
  sincronizada. En demo, la sincronización actualiza el CV general local.
- En la revisión de oferta, elegir un destino y aplicar al borrador
  conserva la asignación en esa revisión, en su PDF y al reabrir una copia
  guardada. La asignación pertenece al CV en revisión. El perfil mantiene
  sus propios campos editables.

En Codex, la persona elige los datos y el lugar donde los incorpora al
documento antes de exportar. Nodia ofrece destinos del perfil y valida la
asignación al guardar la revisión. El paso usa el borrador y la selección
ya existentes. El guardado de esa revisión se resuelve en Nodia Server.

[Interfaz](../features/nodia-cv/ui-design.md#2-perfiles) ·
[QA](../QA/nodiaCV.md#casos) ·
[Perfiles](../nodia-ai/knowledge/nodia-cv/features/profiles.md) ·
[Generación](../nodia-ai/knowledge/nodia-cv/features/tailoring-and-verified-versions.md).

## 36. Entrada manual o JSON para ofertas

El compositor de Codex Desktop permite pegar texto y adjuntar archivos. En
**CV para oferta**, Nodia añade una entrada estructurada con campos validados
y una regla explícita para decidir qué fuente usar. El selector **Manual /
JSON** está debajo de **Perfil** en la sesión autenticada. Abre en **Manual** y
conserva la entrada de cada formato al alternar. Si hay un CV generado pendiente
de guardado, alternar pasa por la confirmación del borrador. Limpiar campos
conserva el formato seleccionado.

El modo JSON admite pegar el objeto, seleccionar o arrastrar un solo archivo
`.json`. **Copiar formato** entrega la plantilla vacía. El panel de archivo
identifica el adjunto, indica si está listo o requiere corrección y permite
cambiarlo o quitarlo. Un reemplazo inválido conserva el adjunto válido, con
un aviso junto al selector. Durante la lectura de un reemplazo se pausa la
generación desde archivo. El texto con caracteres distintos de espacios tiene
prioridad, incluso si falla la validación. Bloquea la carga por selector y
arrastre. Al vaciar el campo, el adjunto vuelve a ser la fuente activa.

| Campo | Regla de entrada |
| --- | --- |
| `title` | Obligatorio. Texto de 1 a 160 caracteres tras quitar espacios de los extremos. |
| `company` | Obligatorio. Texto de 1 a 160 caracteres tras quitar espacios de los extremos. |
| `technologies` | Obligatorio. Lista con al menos una cadena. Cada elemento debe tener contenido tras quitar espacios de los extremos. |
| `english_level` | Opcional. Texto o `null`. Se muestra como información local. |
| `salary` | Opcional. Texto, número o `null`. Se muestra como información local. |

El límite de la entrada JSON es de 96 KiB en UTF-8. El texto normalizado
conserva el límite de 24 KiB del contrato de generación. Client mapea `title`
y `company` a `vacancy_title` y `vacancy_company`. `offer_text` recibe un JSON
compacto que serializa `title`, `company` y `technologies` en ese orden, con
los espacios de los extremos retirados de cada cadena. El orden de las
propiedades y los espacios de formato del JSON de origen carecen de efecto
sobre el envío. Los dos valores informativos y las propiedades adicionales quedan
fuera del envío. El archivo se lee localmente en el navegador.
La lectura rechaza archivos con bytes UTF-8 inválidos. Los campos que se
envían deben contener Unicode válido y se rechaza NUL antes de generar.
El análisis de Tecnologías incorpora los nombres explícitos de la lista que
cumplen la política de revisión y conserva su relación con los requisitos.

**Generar borrador** usa el POST vigente con perfil, revisión, idioma,
selección aplicada y clave de solicitud. La admisión, los recibos y la
recuperación conservan el contrato de [CV-03](#12-motor-de-generación-cv-03--2026-11-24).
La verificación del formulario y del transporte interceptado se documenta
en [QA de Nodia CV](../QA/nodiaCV.md#entrada-json-de-ofertas). La inferencia por
selección y la publicación conservan sus evidencias propias.

En la primera pasada de Chromium a 320 px, **Manual** se partió en dos líneas.
El selector compacto heredaba el reparto flexible y los saltos de palabra
de los botones del tipo de CV, pensados para ocupar toda la fila en móvil.
El selector de formato usa botones de 44 px de alto con etiquetas de una línea.
La repetición midió una sola línea por etiqueta a 320 y 1440 px.

La comprobación del build local sobre `0d06c929abd7` recorrió `/nodia-cv` con
una cuenta sintética `super_admin` y peticiones interceptadas en Chromium. En escritorio
oscuro en español se usó texto pegado con Agentic y esfuerzo Medio. En móvil
claro en inglés se usó un archivo con API key y esfuerzo Medio. Cada recorrido
produjo un POST controlado con el cargo, empresa y tecnologías de la fuente
activa. Se comprobó el objetivo de una línea en ambos anchos, la copia de la
plantilla, la selección por teclado, el arrastre, el bloqueo con texto inválido
y la aparición del borrador sintético tras el envío. Hubo cero despachos a
proveedores. Pasaron las 207 pruebas de Client para Nodia CV y la compilación.

[Interfaz](../features/nodia-cv/ui-design.md#31-preparación-y-requisitos) ·
[Ficha de generación](../nodia-ai/knowledge/nodia-cv/features/tailoring-and-verified-versions.md#entrada-json-de-ofertas).

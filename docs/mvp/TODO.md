# TODO — núcleo de iniciativas y próximas entregas

> Revisado el 2026-11-20. Creado por solicitud explícita para reunir ideas y
> especificaciones que se implementarán después. No hay prioridad nueva entre
> iniciativas, fechas comprometidas ni autorización de despliegue por este índice.

## Cómo usar este núcleo

Este archivo es la entrada única para **trabajo futuro planificado**. El detalle
y checklist viven en cada documento canónico. [00-progress](00-progress.md)
conserva el estado operativo y las incidencias; [README](README.md) es el índice
de fuentes. [12-kanban](12-kanban.md) conserva su alcance/historia de MVP, no
se utiliza para reabrir tareas superadas por cortes posteriores.

Al retomar una iniciativa:

1. Leer README, progreso y este TODO; seleccionar la iniciativa que pide el usuario.
   Si no eligió una, la posición en la tabla no decide prioridad automáticamente.
2. Abrir la especificación enlazada, su checklist y dependencias/ADR/fichas.
3. Conciliar código, Git, evidencia y entorno actual. Una rama o un checkbox viejo
   no prueba qué falta hoy; tampoco un merge demuestra aceptación del usuario.
4. Continuar desde el primer paso incompleto real del alcance, conservando lo
   comprobado. No repetir despliegues, migraciones o inferencias inciertas.
5. Registrar resultado/evidencia y siguiente paso **primero en la fuente canónica**;
   actualizar después esta fila y progreso si cambió el estado operativo.
6. Cerrar por entrega/alcance con evidencia; no marcar documentos aprobados por
   haber terminado código. Si cambia una decisión, revisar dependencias y pendientes.

Estados: `especificado` (diseño/plan sin implementación), `implementado con
validación pendiente`, `en implementación`, `bloqueado` (dependencia concreta),
`cerrado por alcance`. El estado documental/aprobación lo conserva cada fuente.

## Cola actual

| ID / iniciativa | Estado comprobado por alcance | Documento para retomar | Primera acción pendiente y dependencia |
| --- | --- | --- | --- |
| **CV-LI V3 — Traducción de LinkedIn** | Candidato ES/EN con confirmación y bloqueo. Ambos sentidos pasaron en laboratorio con `gpt-6.1-terra`, OpenAI API key, en Medio. | [Plan123 §5](123-nodia-cv-linkedin-content-plan.md#5-v3--traducción-esen-del-borrador) | Verificar la entrega del candidato y registrar el smoke público. La cobertura de otras selecciones se mantiene por alcance. |
| **OCR-DRAFT — Borradores manuales y guardado por producto** | Borradores del corte anterior verificados en la rama candidata `codex/invoice-ocr-drafts`, basada en development. El alcance posterior guarda por fila. | [Plan122](122-invoice-ocr-manual-drafts-plan.md) · [ADR137 propuesto](../architecture/decisions/ADR-137-durable-manual-invoice-ocr-drafts.md) | Verificar el nuevo contrato y ejecutar NEG-13, NEG-29, NEG-32, NEG-33 y NEG-34 en el entorno de aceptación con las migraciones aplicadas. |
| **EDITORIAL-DB — Nodia DB** | Implementación y QA del Plan 124 completos para preparar release, con aceptación visual en escritorio y móvil emulado. | [Plan 124](124-nodia-db-editorial-ui.md) · [Cierre de diagramas densos](../evidence/nodia-db-editorial-dense-canvas-20261223.md) | Preparar la promoción del candidato verificado en `development`. |
| **EDITORIAL-CLIENT — Nodia** | Cierre editorial local verificado en Inicio, Configuraciones y Productos. Se corrigió la paginación de Ventas y se ensayó la reversión con ambos artefactos. Inicio con sesión cumple la meta de TBT móvil con 169 ms de mediana. Ecommerce aplazado. | [Plan 125](125-nodia-client-editorial-ui.md) · [Cierre transversal](../evidence/nodia-client-editorial-closure-20261225.md) · [Rendimiento de Inicio](../evidence/web-performance/home-session-admission-2026-12-26.md) | Acreditar las metas restantes de puntuación, FCP, LCP y transferencia de Inicio móvil según el [Plan 37](37-web-performance-implementation-plan.md#objetivos-y-condiciones-de-aceptación). |
| **GTC — Gemini Agentic con llamadas directas** | Pasaron el cotejo de Codex, la propuesta de Producto en cinco selecciones, dos pares estabilizados del conteo y la recuperación controlada. El candidato de modalidades separó los importadores del puente, acreditó cinco tipos de originales con Carbon en Medio y compactó con Opus. | [Plan119](119-gemini-agentic-tool-calling-plan.md) · [QA](../QA/gemini-agentic-tool-calling.md) · [Evidencia](../evidence/nodia-ai-gemini-sdk-modalities-20261208.md) | Acreditar el resultado de la extracción OCR, un destino de generación de imagen y los casos de chat pendientes por selección. El retiro del puente queda sujeto a GTC-04. |
| **EC — Nodia Ecommerce** | EC-F1-20 pasó CI. La preactivación de EC-F1-21, la recuperación de EC-F1-22 y el primer corte de F2 pasaron en laboratorio. La búsqueda pasó en preview. El dominio estable conserva el catálogo sintético. Compras deshabilitadas y corte estable en pausa. | [Plan118](118-nodia-ecommerce-research-plan.md) · [Recuperación](../evidence/ecommerce-f1-22-recovery-lab-20261213.md) · [Preparación del corte estable](../features/nodia-ecommerce/implementation/verification-and-rollout.md#preparación-del-corte-estable-del-catálogo) | Al reanudar el corte, confirmar comercio, responsables y SKUs, y medir CPU de la Function con el catálogo autorizado. Configurar Fintoc al final y calificar las cuentas con el sandbox oficial antes de habilitar compras. |
| **DB — migración de Nodia DB** | DB-07 publicó el editor en el dominio canónico después del piloto con copia y la fusión del [PR 214](https://github.com/oscarvalenzuela25/Nodia/pull/214). El candidato de navegación integra apariencia con Client. | [Plan 120](120-nodia-db-migration-plan.md) · [Comparación con el legado](../evidence/nodia-db-parity-live-20261212.md) | Validar una salida de reversión compatible para diagramas creados en el editor nuevo, incluidos campos, tipos, notas y áreas. |
| **Productos — ficha privada, publicación y galería** | PD-02 a PD-06 verificadas en laboratorio. | [Plan por etapas y mockup](../features/businesses/06-product-detail-publishing-plan.md) · [Recibo PD-06](../evidence/product-detail-pd06-20261202.md) | Registrar la adopción por entorno según el procedimiento de releases de Negocios. |
| **DEMO — Modo demo sin sesión** | Activo en producción desde el 2026-12-01. La ampliación de CV general y recuperaciones locales tiene alcance confirmado. | [CV general y PDFs locales](117-browser-demo-mode-plan.md#14-cv-general-y-pdfs-locales--2026-12-08) · [Recibo de activación inicial](../evidence/demo-activation-production-20261201.md) · [ADR125 propuesto](../architecture/decisions/ADR-125-local-browser-demo-mode.md) | Verificar persistencia, PDF exacto, aislamiento y bloqueo de IA en los [casos CV-DEMO](../QA/nodiaCV.md#casos). |
| **OpenCode — Agentic y API key** | Especificado. El ensayo Agentic gratuito llegó al servicio y devolvió 429. | [Plan115](115-opencode-provider-implementation-plan.md), [catastro QA](114-ai-model-usage-inventory.md) | Fijar versiones del runtime y presupuesto de prueba. Obtener acceso API y ejecutar los canaries de texto por modo. |
| **Productos — regla de precios entre productos** | Implementado y verificado localmente con PostgreSQL y HTTP. | [Plan94 §51](94-business-point-of-sale-and-product-refactor.md#51-confirmación-ocr-ventas-con-stock-cero-y-reglas-de-precios--2026-11-29) | Revisar los detalles de interacción con el usuario y adoptar el cambio fuera del entorno local. |

| **FreeLLMAPI — gateway privado para API key** | Especificado. Piloto e integración pendientes tras OpenCode. | [Plan116](116-freellmapi-integration-plan.md) y [catastro QA](114-ai-model-usage-inventory.md) | Después del cierre de OpenCode, montar dos orígenes controlados y probar selección exacta y un único envío en éxito y fallo. |
| **BIZ-STOCK-001 — Stock opcional por producto** | Implementado localmente con verificaciones aisladas. Validación operativa pendiente. | [Plan94 §47](94-business-point-of-sale-and-product-refactor.md#47-stock-opcional-por-producto), [ADR120 propuesto](../architecture/decisions/ADR-120-optional-product-stock.md) | Revisar los productos legados, medir la conversión y comprobar el corte coordinado Server/Client y la recuperación antes de retirar la columna anterior. |
| **CV-001 — Nodia CV** | Producción verificó el primer intento con cuatro modelos, la limpieza de la vista y la reapertura de requisitos y PDF. | [Plan113 §20](113-nodia-cv-implementation-plan.md#20-primera-generación-y-recuperación-por-versión--2026-11-26), [QA de producción](../evidence/nodia-cv-first-use-production-20261126.md), [plantilla Profesional](113-nodia-cv-implementation-plan.md#27-plantilla-profesional-predeterminada--2026-11-28) | Investigar el resultado remoto incierto de Gemini Hydrogen en Alto cuando exista una condición verificable nueva. Calificar Profesional por idioma cuando haya acceso a un importador ATS autorizado. |
| **TUX-CALENDAR — Calendario de estudio** | Calendario y gestión por estado verificados con Client, Nest y PostgreSQL | [Propuesta inicial](106-nodia-teacher-guided-ux-redesign.md#23-propuesta-de-calendario-de-estudio), [Plan111 §10](111-teacher-study-calendar-plan.md#10-gestión-del-calendario-y-filtro-de-actividad), [ADR116 propuesto](../architecture/decisions/ADR-116-teacher-study-calendar-ownership.md) | Validar la adopción en el entorno que corresponda y precisar la reprogramación de un calendario con avance. |
| **Teacher — Tarjetas de repaso** | Biblioteca, importación JSON y propuestas por partes con ámbito propio | [Plan112](112-teacher-flashcards-plan.md#propuestas-de-texto-e-imagen-en-la-biblioteca), [ADR118 propuesto](../architecture/decisions/ADR-118-teacher-flashcard-proposal-execution.md) | Calificar texto e imagen por selección exacta con un proveedor real en el entorno autorizado. |
| **Teacher — Sets de mazos** | Diseño implementado y recorrido autenticado verificado en la rama local con API y PostgreSQL reales. | [Plan112](112-teacher-flashcards-plan.md#prueba-local-con-api-y-postgresql-reales) | Adoptar la migración y verificar la biblioteca en el entorno de destino. |
| **NodiaAI — Calendarios y tarjetas de Teacher** | Fichas aprobadas y catálogo activado en la rama de Teacher | [Catálogo40](40-nodia-ai-tool-catalog-v1.md#calendarios-y-tarjetas-de-teacher) | Verificar una consulta y un cambio confirmado tras la adopción en el entorno de destino. |
| **Teacher — piloto de fragmentos interactivos** | Implementado y verificado en un plan sintético local | [Plan106 §22](106-nodia-teacher-guided-ux-redesign.md#22-piloto-de-fragmentos-interactivos--2026-11-22) | Abrir la lección original con una sesión autorizada. Recoger la evaluación del usuario antes de ampliar el piloto. |
| **PWA-002 — caché y actualización** | Base publicada con Teacher. La actualización explícita por pestaña se verificó en laboratorio | [Plan103 §4](103-pwa-progressive-implementation-plan.md#4-pwa-002--caché-estática-y-actualizaciones-controladas), [ADR112 propuesto](../architecture/decisions/ADR-112-pwa-controlled-release-updates.md) | Verificar cambio de versión, rendimiento de arranque y reversión en el despliegue autorizado. |
| **PWA-003 — desconexión** | Base publicada con Teacher. Avisos, reintento y conservación del borrador verificados en laboratorio | [Plan103 §5](103-pwa-progressive-implementation-plan.md#5-pwa-003--desconexión-y-recuperación-comprensibles), [ADR113 propuesto](../architecture/decisions/ADR-113-pwa-connection-recovery.md) | Verificar el flujo en el despliegue autorizado y las plataformas declaradas. |
| **PWA-004 — recordatorios de visitas de proveedores** | Publicado en Server y Client. Piloto completo en Chrome para Windows. En Chrome para Android se comprobó recepción con Nodia cerrada, apertura con el worker instrumentado y cero envíos en la visita posterior a la baja por API. Edge verificó el transporte WNS y la recepción con el sitio cerrado. | [Plan103 §6.7](103-pwa-progressive-implementation-plan.md#67-piloto-https-y-retirada--00405), [publicación §6.8](103-pwa-progressive-implementation-plan.md#68-publicación-de-proveedores-y-web-push--2026-11-21), [ADR111 propuesto](../architecture/decisions/ADR-111-web-push-provider-visit-reminders.md) | Verificar el registro autenticado y una entrega real en producción. Comprobar en Android la apertura con el worker original y la baja desde la interfaz, y el clic nativo en Edge. Validación en iPhone aplazada por decisión del usuario. |
| **PWA-005 — material de Teacher sin conexión** | Publicado. Descarga y reapertura sin red verificadas en Chrome para Windows | [Plan103 §7](103-pwa-progressive-implementation-plan.md#7-pwa-005--lectura-offline-por-módulo), [ADR114 propuesto](../architecture/decisions/ADR-114-teacher-offline-study-copies.md) | Probar plataformas pendientes, purga y cuota agotada. |
| **PWA-006 — sincronización del punto de lectura de Teacher** | Publicado. Guardado sin red, reintento y ambas resoluciones verificados en dos perfiles Chrome para Windows | [Plan103 §8.3](103-pwa-progressive-implementation-plan.md#83-publicación-https--2026-11-21), [ADR115 propuesto](../architecture/decisions/ADR-115-teacher-offline-reading-sync.md) | Repetir en dispositivos físicos distintos. |
| **OBS-001 — Grafana, primera entrega operativa** | Métricas, sondas, logs HTTP saneados, tablero y correo operativos. Uso observado y reversión aislada comprobados | [Plan104 §15](104-logs-and-monitoring-grafana-cloud.md#15-g6-consumo-observado-y-reversión-ensayada--2026-11-19), [ADR101 propuesto](../architecture/decisions/ADR-101-grafana-cloud-observability.md) | Conciliar series, ingesta de logs y ejecuciones del mes cuando el portal publique datos de uso |
| **Productos — disponibilidad y stock** | Revisión aplazada hasta abordar stock. El ajuste del listado retira el filtro y los indicadores de disponibilidad. | [Plan94 §48](94-business-point-of-sale-and-product-refactor.md#46-búsqueda-de-códigos-en-productos--2026-11-23) | Definir la relación entre existencias y disponibilidad comercial antes de restaurar controles en el listado. |

## Entregas cerradas por alcance

**CV-LI — Contenido de LinkedIn.** V1 manual y V2 con generación para
cuentas se publicaron en dos entregas el 2026-12-18. Ambas verificaron
respaldo y migración en laboratorio. [Plan123](123-nodia-cv-linkedin-content-plan.md) ·
[Evidencia de entrega](../evidence/nodia-cv-linkedin-delivery-20261218.md).

Aceptación humana registrada el2026-11-16 por instrucción del usuario: THEME-001
pasó QA; PWA-001, TUX-001 y NAIUX-001 funcionan bien y deben cerrarse. El cierre
sucede los pendientes humanos de esos alcances en los cortes anteriores. No
identifica nuevos dispositivos/entornos ni ejecuta adopciones o aprueba fichas/ADR.

El 2026-11-17 el usuario solicita cerrar PCON-001, OCR-001, BIZ-042 y TUX-03/05.
La integración en Git se comprobó para las cuatro entregas. La verificación
funcional por entorno conserva los límites documentados en sus planes.

El 2026-11-19 el usuario confirmó que CASH-001, LISTA-001 y NEWS-001 quedaron
listos. Se cierran por el alcance entregado y la evidencia registrada en sus
planes.

| ID / iniciativa | Entrega aceptada | Fuente de cierre y límites |
| --- | --- | --- |
| **THEME-001 — temas personales** | Cerrado: catálogo, selector y persistencia local; QA aceptado por el usuario | [Plan108 §9](108-user-theme-presets.md#9-cierre-por-aceptación-humana--2026-11-16). Evidencia técnica previa conservada; no se ejecutó despliegue nuevo |
| **PWA-001 — instalación online** | Cerrado: instalación/iconos/ventana propia y funcionamiento online aceptados | [Plan103 §15](103-pwa-progressive-implementation-plan.md#15-cierre-de-pwa-001-por-aceptación-humana--2026-11-16). Publicación HTTPS previa conservada; no acredita toda la matriz por dispositivo. PWA-002…006 siguen en cola |
| **TUX-001 — Teacher fácil de entender** | Cerrado: alta guiada, paneles, cabecera/drawer y revisión legible del plan entregados y aceptados | [Plan106 §14](106-nodia-teacher-guided-ux-redesign.md#14-cierre-tux-001-por-aceptación-humana--2026-11-16) |
| **NAIUX-001 — evolución UX/UI de NodiaAI** | Cerrado: workspace/compositor, historial/filtros, burbujas y cabecera móvil entregados y aceptados | [Plan107 §16](107-nodia-ai-ux-ui-upgrade-plan.md#16-cierre-naiux-001-por-aceptación-humana--2026-11-16). Despliegue base histórico conservado; continuaciones visuales no heredan una adopción nueva por la aceptación |
| **OPS-001 — entrega CD recuperable** | Cerrado: transporte v2, reserva/preflight, estado durable, continuación de bytes y archivo automático del inbox entregados en producción con cierre administrativo | [Plan99 §33](99-production-deployment-and-cicd-plan.md#33-cierre-ops-001-y-separación-de-ops-05--2026-11-16), [recibo completo](../evidence/durable-backend-uploads-20261116.md). Usuario solicita cierre; OPS-05 sigue en cola. Sin nuevas acciones productivas, limpieza o replay |
| **PCON-001 — apertura de Contactos** | Cerrado por alcance. Recuperación local ante fallo de carga integrada mediante PR 48 y 49 | [Plan31](31-provider-contacts-proposal.md#cierre-de-pcon-001--2026-11-17). Si reaparece el 404, capturar petición, error y versión de la sesión afectada |
| **OCR-001 — revisión de factura y selección IA** | Cerrado por alcance. Revisión compacta, defaults y selección exacta integrados mediante PR 48 y 49 | [Plan94 §43](94-business-point-of-sale-and-product-refactor.md#43-cierre-de-ocr-001-y-biz-042--2026-11-17), [QA local](../evidence/invoice-ocr-review-defaults-20261116.md) |
| **BIZ-042 — precios, división y proveedores OCR** | Cerrado por alcance. Ajustes de precios, proveedores y factura integrados mediante PR 50 y 51 | [Plan94 §43](94-business-point-of-sale-and-product-refactor.md#43-cierre-de-ocr-001-y-biz-042--2026-11-17), [QA local](../evidence/business-pricing-ocr-adjustments-20261117.md). Migración operativa y habilitación OCR requieren evidencia propia |
| **TUX-03/05 — guía y continuidad de Teacher** | Cerrado por alcance. Guía, diagnóstico opcional y continuidad integrados mediante PR 50 y 51 | [Plan106 §16](106-nodia-teacher-guided-ux-redesign.md#16-cierre-de-tux-0305--2026-11-17), [QA local](../evidence/teacher-guided-continuity-20261116.md) |
| **CASH-001 — Caja de Negocios** | Caja, resumen mensual y egresos de facturas manuales y OCR | [Plan109 §18](109-business-cash-ledger-plan.md#18-cierre-de-cash-001--2026-11-19) |
| **LISTA-001 — Listas de Market** | Alta, edición, actividad, copiado y checklist compartido | [Plan110 §10](110-market-shopping-lists-plan.md#10-cierre-de-lista-001--2026-11-19) |
| **OBS-002 — eventos de CI/CD** | Cerrado por alcance. Ingesta automática de un recibo real en Loki y verificación sintética de fallo y entrega parcial | [Plan104 §16](104-logs-and-monitoring-grafana-cloud.md#16-g7-eventos-del-recibo-de-entrega--2026-11-19), [reportero automático](https://github.com/oscarvalenzuela25/Nodia/actions/runs/44673802429). OBS-001 conserva la conciliación mensual de uso. |
| **OPS-05 — retención global y disco físico** | Retirada del inventario completada y política operativa definida. Los 25 ZIP tienen custodia y restauración verificadas en R2 con bloqueo de 90 días. Segunda copia de la clave comprobada con una restauración desde la bóveda privada | [Política](99-production-deployment-and-cicd-plan.md#política-permanente-de-retención-de-despliegues), [custodia en R2](99-production-deployment-and-cicd-plan.md#custodia-en-r2-verificada-para-los-25-zip), [prueba de la segunda copia](99-production-deployment-and-cicd-plan.md#segunda-copia-de-la-clave-de-custodia). Un traslado posterior de los originales requiere adaptar y ensayar los lectores de rutas locales. |
| **OPS-05 — rollback compatible y retención acotada** | Operadores adoptados y copias secundarias retiradas | [Plan de ejecución](99-production-deployment-and-cicd-plan.md#ops-05--plan-para-rollback-compatible-y-retención-acotada) y [ADR-139](../architecture/decisions/ADR-139-backend-schema-compatibility-and-release-retention.md). El primer pendiente es completar un deploy con recibo activo de compatibilidad. Ese recibo habilita la clasificación de releases históricos y la rotación. Los ZIP originales se consultan para verificar identidad y reconstrucción. |


Mantenimiento solicitado2026-11-16 completado:247capturas de validación
(16486902bytes) fuera del árbol Git, originales locales intactos/ignorados y
[catálogo de hashes/enlaces históricos](../evidence/validation-images-archive-20261116.md).
Sin reescritura del historial, assets funcionales o JSON de evidencia alterados.

## Añadir nuevas ideas sin perder el contexto

Añadir una fila con ID estable, resultado esperado, estado comprobado, documento
canónico, primer pendiente y dependencias. Si sólo existe una idea, escribir
«por especificar» y el problema que resuelve; no fingir que está lista para construir.
No crear una segunda especificación dentro de esta tabla. Cuando haya alcance
funcional, crear/actualizar fichas NodiaAI y enlaces conforme al estándar.

Mantener IDs originales de entregas como PWA-001. OBS/NEWS/TUX/NAIUX son identificadores
de seguimiento, no permisos, rutas, herramientas o prioridades. Una idea retirada
se conserva con motivo y destino si fue reemplazada, sin borrar evidencia histórica.

## Corte de verificación

Esta conciliación usa documentación/código y referencias Git disponibles en el
checkout; no consultó producción, cuentas Grafana o dispositivos. Plan103§12 y
evidencia posterior suceden el texto de publicación pendiente de103§11; la
comprobación HTTPS no acredita instalación humana. La primera versión de
Noticias publicó dos fuentes por105§15, con CI/CD y GET público comprobados.
El corte personal posterior de105§18 conserva su propia verificación. Los ADR
de Noticias siguen en revisión.
La confirmación humana2026-11-16 cierra THEME-001/PWA-001/TUX-001/NAIUX-001
por sus alcances entregados; no procede de automatización ni amplía pruebas por
dispositivo. Nuevas evidencias actualizan primero sus documentos enlazados.

**Nodia CV, idiomas y publicación.** El candidato local de
[Plan113 §33](113-nodia-cv-implementation-plan.md#33-idiomas-edición-y-enlace-público--2026-12-10)
incluye la biblioteca bilingüe y el visor público. Para promoverlo,
calificar el flujo bilingüe y la edición por modelo, modo y esfuerzo en
un entorno con conexiones reales configuradas.

# Contexto funcional de productos para NodiaAI

La planificación visual de [DB](../../mvp/124-nodia-db-editorial-ui.md) y
[Client](../../mvp/125-nodia-client-editorial-ui.md) tiene su evaluación
de impacto en las fichas de [editor](nodia-db/features/browser-editor.md)
y [apariencia](general-settings/features/interface-theme-presets.md).
El alcance es de presentación y rendimiento. La implementación, el QA
de interfaz y la publicación de contexto tienen seguimientos independientes.

La [ficha candidata de llamadas a herramientas con Gemini Agentic](nodia-ai/features/gemini-agentic-tool-calling.md)
enlaza la propuesta de migración al SDK, con el catálogo y la autoridad
comunes de NodiaAI.

La [ficha candidata de revisión OCR](businesses/features/product-price-calculator-and-invoice-binding.md#conflictos-de-código-de-barras-y-recuperación-del-borrador-ocr--2026-12-05)
describe el conflicto de código de barras, la búsqueda del proveedor
y la recuperación de una confirmación desde la pestaña original.
También explica cómo [retomar una revisión después de recargar](businesses/features/product-price-calculator-and-invoice-binding.md#recuperar-la-revisión-ocr-al-recargar--2026-12-05)
con el mismo ámbito.

La [ficha de borradores manuales de OCR](businesses/features/invoice-ocr-manual-drafts.md)
recoge el guardado de productos por fila y el registro manual de documentos en
Facturas del candidato de Negocios.

La [ficha candidata de stock](businesses/features/product-stock-tracking.md#multiplicador-de-cantidad-para-stock-desde-ocr--2026-12-05)
describe la conversión de cantidad de compra a unidades de inventario
y la configuración recordada en la revisión nativa de Facturas OCR. Para
productos nuevos, la columna Stock muestra la cantidad extraída con la
conversión aplicada desde el inicio de la revisión.

El [producto candidato Nodia Ecommerce](nodia-ecommerce/README.md) reúne
tiendas, catálogo público, compra y expansión según el
[Plan118](../../mvp/118-nodia-ecommerce-research-plan.md) y la
[especificación de implementación](../../features/nodia-ecommerce/implementation/README.md).
EC-F0-08 y EC-F0-09 incorporan la pestaña privada, el borrador y las
categorías por negocio. EC-F1-02 verifica ajustes, dominio y permisos.
EC-F1-03 incorpora fichas privadas ligadas a SKUs de Productos.
EC-F1-04 guarda medios, revisiones y publicación editorial.
EC-F1-05 comprueba catálogo público, búsqueda e invalidación en origen.
EC-F1-06 incorpora transferencia por CSV, revisión y vínculo por grupo.
EC-F1-07 y EC-F1-08 verifican contenido versionado en Market, vista previa,
publicación y vitrina con dos marcas.
La integración conversacional sigue sin registrar.
[Operación por tienda](nodia-ecommerce/features/multi-store-operations.md) ·
[Catálogo y publicación](nodia-ecommerce/features/storefront-and-publication.md).
La [propuesta del 2026-12-12](../../features/nodia-ecommerce/implementation/reference-template-and-demo.md)
plantea usar el host de Nodia para demo y prueba privada. Los candidatos C
y D verificaron en laboratorio la publicación local, la vitrina privada
del dueño y los escenarios de Ajustes. EC-F1-21E comprobó ambas vitrinas
en Pages preview. La compra real queda para la calificación de cada
instalación comercial.
[QA de referencia en Pages](../../evidence/ecommerce-f1-21e-reference-pages-preview-20261212.md).
La [revisión del 2026-12-07](../../features/nodia-ecommerce/implementation/market-f0.md)
sitúa el borrador interno de secciones y la gestión de categorías en
Negocios → Market → Ecommerce. El catálogo comercial y la asignación
de categorías se administran desde Productos.
El [recorrido editorial en Market](../../features/nodia-ecommerce/implementation/market-editorial-flow.md)
documenta la configuración, el borrador, la vista previa y la publicación.
El [discovery de catálogo de F2](../../features/nodia-ecommerce/implementation/f2-catalog-discovery.md)
propone colecciones manuales y filtros por atributos públicos para
dos comercios de ejemplo.

La [ficha candidata de detalle de producto](businesses/features/product-detail-and-publication.md)
registra la publicación base, la confirmación desde Facturas OCR y la ficha
privada con edición, vista previa y galería en PD-02 a PD-05. Su alcance es
el flujo nativo de Negocios.

La [ficha candidata de modo demo](general-settings/features/browser-demo-mode.md)
describe la navegación sin sesión, los datos en IndexedDB y su restablecimiento.
Incluye Calendario y Tarjetas de Teacher, perfiles de CV, Finanzas,
Arriendos y Productos e Inventario con POS de Negocios.

La [ficha candidata de división OCR por producto](businesses/features/product-price-calculator-and-invoice-binding.md#configurar-la-división-ocr-desde-productos--2026-11-30)
documenta el ajuste desde el menú de Productos. La
[revisión nativa de Facturas](businesses/features/product-price-calculator-and-invoice-binding.md#división-ocr-guardada-por-producto--2026-11-30)
aplica esa preferencia sobre los nuevos importes y también permite guardarla
al confirmar.

La [ficha del Worker durable](nodia-ai/features/durable-worker.md)
describe la conciliación automática de turnos Agentic. En las
[observaciones de chat](../../mvp/62-nodia-ai-ai16-observation-navigation.md#destinos-sin-representación-en-resultnavigation-v1),
los destinos que carecen de representación en ResultNavigation v1
conservan su recibo sin enlace.


La [ficha candidata de pagos combinados](businesses/features/combined-sale-payments.md)
documenta el POS manual y el filtro de Ventas. Las consultas activas de
NodiaAI conservan el contrato firmado y el alcance de solo lectura.

## Stock opcional de Negocios — 2026-11-25

La [ficha candidata de stock](businesses/features/product-stock-tracking.md)
enlaza la implementación local del control por producto, ajustes de
Facturas OCR, descuento al confirmar en POS y filtro por saldo. Las escrituras
corresponden a los flujos nativos de Negocios. La revisión 4 de las lecturas
de catálogo e historial admite los saldos decimales. [Plan94 §47](../../mvp/94-business-point-of-sale-and-product-refactor.md#47-stock-opcional-por-producto).

El [contexto candidato de Sets](studies/features/flashcard-sets.md)
describe los mazos independientes, la baja completa y la importación
revisable de hasta 30 mazos de 20 tarjetas a Sets nuevos o existentes.
La ficha candidata orienta al flujo nativo de Teacher. El catálogo
de NodiaAI conserva su contrato de importación por mazo.

## Calendarios y tarjetas de Teacher en NodiaAI

El usuario aprobó las revisiones 5 de Calendario de estudio y 6 de
Tarjetas de repaso. El catálogo `nodia-ai-teacher-study/1` activa en la
rama de Teacher las consultas propias y las preparaciones de cambios con
confirmación humana.
[Ficha de Calendario](studies/features/study-calendar.md#operaciones-desde-nodiaai) ·
[Ficha de Tarjetas](studies/features/flashcards.md#operaciones-desde-nodiaai) ·
[Aprobación](../../evidence/nodia-ai-teacher-catalog-approval-20261123.md).

## Tarjetas de repaso de Teacher — primer corte local del 2026-11-22

El [Plan112](../../mvp/112-teacher-flashcards-plan.md) y la
[ficha de tarjetas](studies/features/flashcards.md) describen la biblioteca
personal de mazos, tarjetas con imagen privada y repaso móvil. La
continuación agrega [importación JSON y propuestas de texto desde citas](../../mvp/112-teacher-flashcards-plan.md#importación-json-y-propuestas-de-texto).
Las [propuestas de biblioteca](../../mvp/112-teacher-flashcards-plan.md#propuestas-de-texto-e-imagen-en-la-biblioteca)
incluyen texto e imagen con vista previa. La calificación de la
generación por proveedor real sigue pendiente.

## Calendario de estudio de Teacher — propuesta del 2026-11-22

El diseño, los datos, el pegado y la gestión del estado del calendario
personal se describen en la ficha y el plan.
[Ficha de Calendario](studies/features/study-calendar.md) ·
[Plan111](../../mvp/111-teacher-study-calendar-plan.md).

## Catálogo de Productos y precios — 2026-11-21

El [catálogo40](../../mvp/40-nodia-ai-tool-catalog-v1.md#descubrimiento-de-productos-y-precios--2026-11-21)
describe la mejora de descubrimiento en español de
[`nodia_products_list`](businesses/features/products.md#lecturas-disponibles-en-ai-15).
La consulta utiliza precios del catálogo actual y el ámbito autorizado de
Negocios. Los resultados paginados incluyen el precio regular, el vigente y
la unidad. La revisión firmada de Productos sigue vigente.

Gemini Agentic usa el [perfil de consulta de catálogo](../../mvp/40-nodia-ai-tool-catalog-v1.md#lectura-de-catálogo-en-gemini-agentic--2026-11-21)
para solicitudes inequívocas de productos y precios con ambas lecturas
autorizadas. El perfil indica que, si la primera página trae todo el
catálogo, el modelo debe responder con esa lectura. Para un catálogo de
varias páginas, conserva el filtro de negocio y el límite. Gemini recibe
todas las filas con nombre, unidad, precios y origen del precio, junto con
la paginación. La revisión firmada de Productos conserva su contrato de
lectura y el alcance por negocio.

## Punto de lectura de Teacher sin conexión — 2026-11-21

La [ficha candidata de avance](studies/features/offline-reading-progress.md)
describe el guardado, la recuperación del envío y la elección si dos
dispositivos marcan puntos distintos.

## Material de Teacher sin conexión — 2026-11-21

La [ficha candidata de Estudios](studies/features/offline-study-material.md)
documenta la descarga, el acceso por cuenta y sesión y la vigencia de la
copia. [Plan103 §7](../../mvp/103-pwa-progressive-implementation-plan.md#7-pwa-005--lectura-offline-por-módulo).

## Recuperación de conexión de la PWA — 2026-11-21

La [ficha de instalación y evolución PWA](general-settings/features/pwa-installation.md)
registra el [candidato PWA-003](../../mvp/103-pwa-progressive-implementation-plan.md#5-pwa-003--desconexión-y-recuperación-comprensibles).
El reintento puede recuperar lecturas y mantiene el formulario abierto para
que la persona decida cuándo guardar.

## Actualización de la PWA — 2026-11-21

La [ficha de instalación y evolución PWA](general-settings/features/pwa-installation.md)
registra el [candidato PWA-002](../../mvp/103-pwa-progressive-implementation-plan.md#4-pwa-002--caché-estática-y-actualizaciones-controladas)
y distingue el aviso de versión de la recarga desde el menú. La actualización
se aplica por pestaña y los archivos públicos pueden reutilizarse desde caché.

## Horarios y recordatorios de visitas — 2026-11-20

Las candidatas de [horarios de Contactos](businesses/features/supplier-visit-schedules.md)
y [recordatorios de visitas](businesses/features/supplier-visit-reminders.md)
recogen el contrato nativo de hora por confirmar y la implementación local de
alarma, preferencias, suscripción y planificación de [PWA-004.02](../../mvp/103-pwa-progressive-implementation-plan.md#64-implementación-local-de-server--00402),
la entrega Server de [PWA-004.03](../../mvp/103-pwa-progressive-implementation-plan.md#65-entrega-web-push-desde-server--00403)
y la interfaz y apertura de [PWA-004.04](../../mvp/103-pwa-progressive-implementation-plan.md#66-client-y-apertura-del-negocio--00404).
La revisión aprobada de [Contactos](businesses/features/supplier-contacts.md)
conserva su cuerpo y firma. Las nuevas fichas quedan en borrador.

El catálogo `nodia-ai-business-pos/5` publica los apartados de consulta de
[Listas de Market](businesses/features/market-shopping-lists.md#consultas-de-solo-lectura-en-nodiaai)
y [Caja de Negocios](businesses/features/cash-ledger-and-invoice-expenses.md#consultas-de-solo-lectura-en-nodiaai).
La [verificación](../../evidence/nodia-ai-business-reads-20261119.md) cubre las
seis herramientas de solo lectura y la autorización vigente por negocio.

El [retiro de Noticias](../../mvp/105-on-demand-tech-news.md#20-retiro-de-noticias--2026-12-12)
saca sus fichas del catálogo. Se conserva el historial de [Noticias personales](news/features/personal-connections.md)
y la [lectura bajo demanda](news/features/on-demand-reading.md).

Los comentarios sobre Market y Caja actualizan el índice de
[Negocios](businesses/README.md), la ficha de
[Listas](businesses/features/market-shopping-lists.md) y la de
[Caja](businesses/features/cash-ledger-and-invoice-expenses.md). Los
cambios corresponden a navegación, presentación y guardado nativo de Caja.

## Edición de la propuesta en Teacher — 2026-11-20

El [producto Teacher](studies/README.md#edición-enfocada-de-la-propuesta--2026-11-20)
enlaza las fichas candidatas de experiencia guiada y planificación.
El [Plan106 §21](../../mvp/106-nodia-teacher-guided-ux-redesign.md#21-edición-enfocada-de-la-propuesta--2026-11-20)
registra la interacción del segundo paso y su impacto de presentación en Client.
El catálogo y el contexto publicados conservan su alcance.

## Corrección y continuidad en Teacher — 2026-11-20

El [producto Teacher](studies/README.md#quiz-continuidad-y-mis-fuentes--2026-11-20)
enlaza las fichas candidatas de práctica, experiencia guiada y fuentes.
El [Plan106 §20](../../mvp/106-nodia-teacher-guided-ux-redesign.md#20-corrección-del-quiz-continuidad-y-mis-fuentes--2026-11-20)
registra el alcance del Client y los límites de formatos de **Mis fuentes**.
Las herramientas y el contexto publicados conservan su alcance.

## Retoque transversal de Client — 2026-11-18

La [evaluación de interfaz](../../evidence/ui-refresh-20261118.md) cubre los
módulos de Client. El retoque cambia superficies, jerarquía visual, foco y
presentación responsive. Los conceptos, operaciones e interpretación de
resultados de las fichas siguen vigentes. Se conservan las revisiones de
contexto y el catálogo de herramientas publicado.

La [revisión móvil complementaria](../../evidence/mobile-ui-review-20261118.md)
cambia la presentación adaptativa y el foco. Los conceptos, acciones y
resultados que describen las fichas se aplican a ambas presentaciones.

## Verificación de Caja — CASH-07, 2026-11-17

[Plan109 §16](../../mvp/109-business-cash-ledger-plan.md#16-verificación-de-entrega--cash-07-2026-11-17),
[Caja revisión9](businesses/features/cash-ledger-and-invoice-expenses.md)
y [Negocios revisión65](businesses/README.md) registran la entrega
técnica y la verificación aislada de Client, HTTP y PostgreSQL. La ficha
de Caja conserva su estado candidato. Adoptar en un entorno operativo
requiere evidencia de ese entorno.

## Overview y guardado en Facturas/OCR — CASH-06, 2026-11-17

[Plan109 §15](../../mvp/109-business-cash-ledger-plan.md#15-resumen-mensual-y-guardado-desde-facturas-y-ocr--cash-06-2026-11-17),
[Caja revisión8](businesses/features/cash-ledger-and-invoice-expenses.md)
y [Negocios revisión64](businesses/README.md) registran el resumen
mensual y el guardado con categoría opcional y recibo en Client local.
La ficha de Caja conserva su estado candidato. La verificación integral
de la rama está documentada en CASH-07.

## Pestaña Caja en Negocios — CASH-05, 2026-11-17

[Plan109 §14](../../mvp/109-business-cash-ledger-plan.md#14-pestaña-caja-y-gestión-de-movimientos--cash-05-2026-11-17),
[Caja revisión7](businesses/features/cash-ledger-and-invoice-expenses.md)
y [Negocios revisión63](businesses/README.md) registran la interfaz local
de categorías y movimientos con filtros, totales, recibos y tarjetas
móviles. El impacto es de Client y del contexto candidato, sin nuevas
herramientas ni permisos publicados.

## Facturas y OCR vinculados con Caja — CASH-04, 2026-11-17

[Plan109 §13](../../mvp/109-business-cash-ledger-plan.md#13-facturas-y-ocr-vinculados-con-caja--cash-04-2026-11-17),
[Caja revisión6](businesses/features/cash-ledger-and-invoice-expenses.md)
y [Negocios revisión62](businesses/README.md) registran el egreso por
factura y el guardado atómico de la revisión OCR en Server local. Las
herramientas existentes conservan su contrato y revalidan la
compatibilidad de la factura. La publicación de Caja sigue pendiente de
una definición y aprobación propias.

## Movimientos y resúmenes de Caja — CASH-03, 2026-11-17

[Plan109 §12](../../mvp/109-business-cash-ledger-plan.md#12-movimientos-manuales-y-agregados--cash-03-2026-11-17),
[Caja revisión5](businesses/features/cash-ledger-and-invoice-expenses.md)
y [Negocios revisión61](businesses/README.md) registran el backend local de
movimientos manuales, revisión, auditoría, recibos y agregados por negocio.
La ficha sigue partial/draft/unregistered y conserva approval:null.

## Categorías y recibos de Caja — CASH-02, 2026-11-17

[Plan109 §11](../../mvp/109-business-cash-ledger-plan.md#11-categorías-y-recibos-implementados--cash-02-2026-11-17),
[Caja revisión4](businesses/features/cash-ledger-and-invoice-expenses.md)
y [Negocios revisión60](businesses/README.md) registran la implementación
local de categorías, unicidad concurrente y recibos autorizados por negocio.
La ficha sigue partial/draft/unregistered y conserva approval:null.

## Topbar y selección OCR de Negocios — 2026-11-17

[Ajustes](general-settings/README.md#acciones-de-cabecera-para-negocios-y-pwa--2026-11-17)
y [Negocios](businesses/README.md#estado-de-ia-y-modelos-ocr-desde-negocios--2026-11-17)
registran el estado de lectura de IA, la selección de modelos de facturas y
la recarga desde el avatar. Las herramientas publicadas de NodiaAI mantienen
su alcance.

## Caja de Negocios: contratos CASH-01 — 2026-11-17

[Plan109 §§3–7](../../mvp/109-business-cash-ledger-plan.md#3-reglas-de-caja-v1),
[Caja revisión3](businesses/features/cash-ledger-and-invoice-expenses.md) y
[Negocios revisión58](businesses/README.md) registran reglas, filtros, recibos
y frontera de confirmación OCR. Total, fecha y categoría del egreso se editan
desde su factura origen. La protección de propuestas previas debe verificarse
en el escritor común bajo lock. Caja sigue planned, draft y unregistered, con
approval:null. Su implementación comienza en CASH-02.

## Caja de Negocios: planificación y vistas — 2026-11-17

[Plan109](../../mvp/109-business-cash-ledger-plan.md),
[Negocios, corte revisión57](businesses/README.md) y
[Caja, corte revisión2](businesses/features/cash-ledger-and-invoice-expenses.md)
recogen el registro de ingresos/egresos, categorías comunes, filtros Ransack y
paneles coherentes con toda la tabla filtrada. Vínculo opcional factura→egreso
único y dos tarjetas mensuales de Overview; atomicidad/idempotencia OCR son
objetivos de CASH-04, sin garantías operativas nuevas. Ficha nueva
planned/draft/unregistered/approval:null y producto parcial por funciones ya
existentes. Sólo planificación/refinamiento visual con datos sintéticos, sin
implementación de Caja, migraciones, herramientas o publicación. Facturas aprobada
conserva cuerpo/firma; ventas/reportes R17 permanecen sólo lectura y Caja no está
disponible en runtime NodiaAI.

Refinamiento confirmado posterior: selectores con X para limpiar y + para alta
rápida con nombre/descripción, unicidad por negocio sin mayúsculas/whitespace y
nueva categoría seleccionada sólo tras éxito. Borrador/foco preservados y único
overlay activo. En factura, omitir el campo en PATCH conserva; null al guardar
retira el egreso, otra categoría conserva ID y reasignar tras retiro restaura el
mismo. Sustituye la recomendación inicial de impedir vaciar un vínculo. Retiro
lógico auditado separado de actividad y excluido incluso con Todos es propuesta
de consistencia; no hay borrado de evidencia. Facturas automáticas sólo egresos;
cierres de caja se registran manualmente como ingresos, sin integración POS ni
cierre/arqueo formal. No cambia la aprobación de fichas existentes ni habilita
efectos nuevos mediante propuestas antiguas, tampoco sobre vínculos retirados.

## Negocios: precios y proveedores OCR — 2026-11-17

[Plan94§42](../../mvp/94-business-point-of-sale-and-product-refactor.md#42-precios-de-venta-redondeados-división-local-y-proveedores-ocr--solicitud2026-11-17),
[Negocios55](businesses/README.md) y [calculadora/vinculación15](businesses/features/product-price-calculator-and-invoice-binding.md)
registran venta a decenas al salir del campo/guardar, sugerencia y división ya
redondeadas, preferencia OCR defaultfalse y folio manual opcional. Impacto
funcional local con CAS y confirmación de venta normalizada antes del hash;
comandos incompatibles requieren nueva revisión. No cambia autoridad ni habilita
escrituras de ventas/reportes. [Evidencia](../../evidence/business-pricing-ocr-adjustments-20261117.md)
separa pruebas, PG16 sintético, UI y adopción pendiente. La ficha aprobada Facturas5
conserva su corte histórico: no exigir folio manual por su frase anterior ni
trasladar la firma a esta ampliación. Nuevos contratos generados alinean sólo
comentarios del preparador y procedencia; cuerpos/firmas aprobados intactos,
96fuentes/52excluidas y44documentos/46fragmentos/153capacidades conservados.
Candidatas draft/partial/unregistered/approval:null; sin publicación nueva.

## Teacher: guía y continuidad TUX-03/05 — 2026-11-16

[Plan106§15](../../mvp/106-nodia-teacher-guided-ux-redesign.md#15-tux-0305-guía-y-continuidad-implementadas-localmente--2026-11-16),
[Estudios revisión44](studies/README.md), [experiencia guiada revisión6](studies/features/guided-setup-and-study-experience.md)
y [sesión revisión38](studies/features/session-setup-and-planning.md) registran
ayuda/diagnóstico opcionales, mensaje sin enviar protegido, preparación explícita
y continuidad desde cursor/material/intento comprobados. Impacto de presentación
y acceso a operaciones existentes; sin DTOs, autoridad, herramientas o permisos
nuevos. Teacher final277/42, global previa3171/383, tipos/build y lint de fuentes correctos;
Chromium sintético16perfiles y errores CAS/borrador/material en
[evidencia común](../../evidence/teacher-guided-continuity-20261116.md).
Aceptación del alcance nuevo e integración/adopción pendientes. TUX-001 mantiene
su cierre previo; draft/partial/unregistered/approval:null y publicación intactos.

## Contactos de proveedores: recuperación local — incidencia2026-11-16

[Plan31](../../mvp/31-provider-contacts-proposal.md#apertura-recuperable-de-contactos--incidencia-de-producción2026-11-16) y
[evidencia](../../evidence/providers-contacts-opening-20261116.md) registran
recuperación de carga secundaria y conservación de contexto/borradores. Impacto
visual/interacción y resiliencia local; sin nuevos conceptos, datos, contratos,
operaciones, herramientas, permisos o bindings. La ficha aprobada
[contactos](businesses/features/supplier-contacts.md) conserva bytes y aprobación;
plan31 cambia sólo su procedencia técnica compilada, con pins propios del candidato.
Focal67/9 correcta, incluidas12atómicas de hook/loader; QA fresh320/600/1440
verifica recuperación/foco/búsqueda. Global3139/380, tipos/lint/build y pins locales
correctos. El usuario confirma que recargar corrige el fallo observado; causa
exacta aún no aislada y fix local sin adoptar. Sin nueva aprobación/publicación.

## OCR manual: defaults y selección exacta — solicitud2026-11-16

[Plan94§41](../../mvp/94-business-point-of-sale-and-product-refactor.md#41-revisión-ocr-compacta-defaults-comerciales-y-selección-ia--solicitud2026-11-16),
[Negocios revisión54](businesses/README.md), [alias revisión2](businesses/features/product-alias-and-code-completeness.md)
y [calculadora/vinculación revisión14](businesses/features/product-price-calculator-and-invoice-binding.md)
registran reglas nuevas del importador manual: alias nuevo desde nombre,
preservación de alias/disponibilidad existentes, venta inicial30% sobre bruto
editable y modelo/intensidad desde configuración exacta. Impacto funcional y de
presentación; implementación local, tipos/lint/build y QA Chromium sintética
verificados en [evidencia propia](../../evidence/invoice-ocr-review-defaults-20261116.md).
Global2:3125/378 y focal posterior124/10 cubren sus respectivos cortes; tipos,
lint/build finales y pins locales correctos, sin atribuir la global a todo el árbol final.
Sin fichas nuevas, herramientas, permisos o bindings; draft/unregistered y
approval:null. Cuerpos aprobados, históricos y publicación se conservan.

## Capturas de validación archivadas — 2026-11-16

El usuario solicita excluir imágenes del repositorio.
[Archivo](../../evidence/validation-images-archive-20261116.md) y
[delta de procedencia](../../evidence/validation-images-knowledge-delta-20261116.json):
247capturas retiradas del índice con originales locales intactos; enlaces
permanentes al commit anterior. Sólo cuatro borradores actualizan referencias
y revisión (módulos9, NodiaAI84, audio Codex3 y ejecución35), sin cambiar fechas
o resultados de QA, contratos, capacidades o aprobación. Un path de metadata
apunta al catálogo textual en vez de a una PNG. Compilador/reglas intactos;
release cambia sólo por source_hashes de cuatro fuentes publicadas, manteniendo
44documentos/46fragmentos/153capacidades y su contenido. Pins derivados por build
soportado; no implica inferencia, adopción o publicación de capacidades nuevas.

## Noticias: preparación NEWS-06 — 2026-11-16

[Plan105§13](../../mvp/105-on-demand-tech-news.md#13-news-06-validación-final-y-preparación-de-entrega--solicitud2026-11-16),
[producto revisión8](news/README.md), [función revisión8](news/features/on-demand-reading.md)
y [evidencia final](../../evidence/news-final-validation-20261116.md) registran
primera versión RSS implementada y preparación técnica local terminada. JWT/SQL
reales de laboratorio y RSS reales separados de UI sintética; carga inicial
Boneyard corregida. Zoom nativo geométrico/teclado, captura visual fallida;
teléfono/Google/sesión humana y adopción no acreditados. CI del SHA se consulta en
la PR del candidato. Impacto de verificación/presentación, sin nuevas operaciones,
herramientas, permisos o inferencias. Draft/unregistered/approval:null y sin
publicación; los cortes inferiores conservan su evidencia histórica.

## Noticias: NEWS-04, segunda fuente Node.js — 2026-11-16

[Plan105§12](../../mvp/105-on-demand-tech-news.md#12-news-04-segunda-fuente-rss-nodejs--solicitud2026-11-16),
[producto revisión7](news/README.md) y [función revisión7](news/features/on-demand-reading.md)
registran web.dev/Node.js locales con lectura pública y fetch super_admin por
fuente explícita. Estado/reserva por fuente, dedupe con procedencias y selector
administrativo independiente. Node sólo título/URL/fecha, aviso MIT accesible;
fuente y alcance revisados en [evidencia primaria](../../evidence/news-nodejs-source-review-20261116.md),
con [verificación de integración separada](../../evidence/news-nodejs-integration-20261116.md).
Impacto: ampliar fuentes/procedencias de una función existente, sin autoridad,
herramientas, inferencias o escrituras externas nuevas. Draft/unregistered y
approval:null, sin publicación/adopción. NEWS-06 conserva aceptación/entrega;
daily.dev deshabilitada y GitHub candidata no bloquean RSS. La entrada inicial
inferior de primera fuente/revisión6 conserva su corte histórico.

## Cierre por aceptación humana — 2026-11-16

El usuario confirma QA/funcionamiento y solicita cerrar THEME-001, PWA-001,
TUX-001 y NAIUX-001 por sus entregas actuales. Los planes
[108](../../mvp/108-user-theme-presets.md),
[103](../../mvp/103-pwa-progressive-implementation-plan.md),
[106](../../mvp/106-nodia-teacher-guided-ux-redesign.md) y
[107](../../mvp/107-nodia-ai-ux-ui-upgrade-plan.md) registran esa aceptación;
el [TODO](../../mvp/TODO.md) conserva las evoluciones separadas. Este corte
sucede las menciones de aceptación humana pendiente en las entradas históricas
inferiores para esos alcances. No acredita dispositivos, despliegues o inferencias
nuevos. Impacto de seguimiento/aceptación, sin cambio de capacidades, contratos,
autoridad, herramientas o contexto funcional publicado. Las fichas candidatas
conservan su estado documental/registro y approval:null; cierre funcional no
equivale a aprobación de conocimiento o ADR.

## Noticias pública y catálogo inicial — 2026-11-16

[Plan105§8](../../mvp/105-on-demand-tech-news.md#8-news-01-acceso-público-y-catálogo-inicial--2026-11-16),
[producto revisión6](news/README.md), [función revisión6](news/features/on-demand-reading.md)
y [catálogo](../../features/news/source-catalog.md) registran acceso público bajo
Home. La [solicitud posterior105§9](../../mvp/105-on-demand-tech-news.md#9-obtención-exclusiva-super_admin-y-primera-integración-rss--2026-11-16)
reserva todo fetch a super_admin vigente. Producto/función revisión6
partial/implemented por primera fuente web.dev local, con
[pruebas/SQL/HTTP, UI sintética y RSS real](../../evidence/news-public-rss-implementation-20261116.md).
NEWS-05 [105§10](../../mvp/105-on-demand-tech-news.md#10-news-05-composición-editorial-y-chips-de-temas--2026-11-16)
completa chips y composición editorial local con [evidencia propia](../../evidence/news-editorial-design-20261116.md).
Evaluación visual/interacción, sin cambios de conceptos, contratos o herramientas;
global3087/375, tipos/lint/build y QA sintética correctos por alcance.
daily.dev sigue deshabilitada; Node/GitHub candidatas. Draft/unregistered,
approval:null, sin adopción, herramienta, publicación o aprobación documental nuevas.

## Temas personales — solicitud2026-11-16

[Plan108](../../mvp/108-user-theme-presets.md) y
[ficha candidata](general-settings/features/interface-theme-presets.md)
documentan paleta local independiente del modo claro/oscuro: Nodia inicial y
presets oficiales tweakcn adaptados a MUI desde el topbar para todos los roles.
Nuevo concepto de apariencia, sin cambio de datos, contratos o autoridad del
dominio. Implementación y [verificación local](../../evidence/user-theme-presets-20261116.md)
completadas:44opciones/86paletas importadas, QA sintética12perfiles,
global3059/370 y27focales tras el feedback final, tipos/lint/build correctos por
alcance. Ficha draft/implemented/unregistered/approval:null con path explícito
para validación; aceptación humana/sesión real/dispositivo y adopción pendientes,
sin binding, herramienta de chat, sincronización de cuenta o publicación nuevos.

## Teacher: revisión legible del plan — solicitud2026-11-16

[106§13](../../mvp/106-nodia-teacher-guided-ux-redesign.md#13-revisión-del-plan-legible-y-edición-progresiva--solicitud2026-11-16),
[producto42](studies/README.md#revisión-legible-del-plan--solicitud2026-11-16),
[sesión37](studies/features/session-setup-and-planning.md#revisión-legible-del-plan--solicitud2026-11-16)
y [experiencia guiada4](studies/features/guided-setup-and-study-experience.md#revisión-legible-del-plan--solicitud2026-11-16)
registran lectura inicial y edición/ajuste progresivos, sin perder campos o
borradores ni alterar aceptación/versionado. Impacto de presentación/acceso,
sin cambio de contexto, conceptos, operaciones o herramientas. Implementación y
[QA sintética local](../../evidence/teacher-plan-review-20261116/README.md)
verificadas en12perfiles, con borradores/identidad y503/409 conservados. Global3039/365
previa al guard final y al caso histórico;26focales posteriores y build/lint
finales correctos, sin otra global posterior afirmada. Candidatas draft/partial/
unregistered/approval:null; comprensión humana/UI autenticada/físico y adopción
pendientes, sin publicación o aprobación nuevas.

## NodiaAI: historial móvil desde cabecera — solicitud2026-11-16

[Plan107§15](../../mvp/107-nodia-ai-ux-ui-upgrade-plan.md#15-historial-móvil-desde-cabecera--solicitud2026-11-16),
[producto82](nodia-ai/README.md#historial-móvil-desde-cabecera--solicitud2026-11-16)
y [ficha18](nodia-ai/features/chat-composer-selection.md#historial-móvil-desde-cabecera--solicitud2026-11-16)
registran historial sólo en Drawer por debajo de900px y fila móvil con icono a la
izquierda/Nuevo chat compacto a la derecha. Impacto exclusivo de presentación y
acceso: sin cambio de contexto, contratos, autoridad o herramientas. Implementación
local y [QA sintética](../../evidence/nodia-ai-mobile-history-20261116/README.md)
comprobadas; tipos/lint/build finales,84focales y global3035/364 correctos. Draft/unregistered/approval:null, sin publicación ni adopción nuevas. Los cortes anteriores conservan su evidencia histórica.

## NodiaAI: continuidad del historial y filtros — continuación2026-11-16

[Plan107§14](../../mvp/107-nodia-ai-ux-ui-upgrade-plan.md#14-continuidad-del-historial-y-filtros--continuación2026-11-16),
[producto81](nodia-ai/README.md#historial-filtros-y-continuidad--continuación2026-11-16)
y [ficha17](nodia-ai/features/chat-composer-selection.md#historial-filtros-y-continuidad--continuación2026-11-16)
registran vacío filtrado, criterios activos/restablecimiento y acceso por teclado.
[Evidencia sintética](../../evidence/nodia-ai-history-filters-20261116.md).
Evaluación visual/de navegación sin cambio de contexto, autoridad o herramientas;
draft/unregistered/approval:null, sin adopción o publicación nueva.

## Teacher: cabecera, drawer y selector IA — solicitud2026-11-16

[Plan106§11](../../mvp/106-nodia-teacher-guided-ux-redesign.md#11-cabecera-drawer-adaptativo-y-selector-ia--solicitud2026-11-16),
[producto41](studies/README.md#cabecera-drawer-y-selector-ia--solicitud2026-11-16),
[sesión36](studies/features/session-setup-and-planning.md#cabecera-drawer-y-selector-ia--solicitud2026-11-16)
y [experiencia guiada3](studies/features/guided-setup-and-study-experience.md#cabecera-drawer-y-selector-ia--solicitud2026-11-16)
registran mockups aceptados y desarrollo autorizado en la misma rama: cabecera y
acciones, herramientas adaptativas en Drawer y selección horizontal en Popover,
sin «+». Implementación y QA sintética local verificadas; regresiones/tipos/lint/
build finales por alcance correctos (incluido último CSS xs) según [evidencia propia](../../evidence/teacher-drawer-chat-ui-20261116.md).
Impacto de presentación/acceso, sin cambio de contexto, operaciones o autoridad.
Draft/partial/unregistered/approval:null; no publica fichas ni acredita inferencia
o adopción productiva.

## Historial compacto y burbujas NodiaAI — solicitud2026-11-16

[Plan107§13](../../mvp/107-nodia-ai-ux-ui-upgrade-plan.md#13-historial-compacto-y-burbujas--solicitud2026-11-16),
[producto80](nodia-ai/README.md#historial-compacto-y-burbujas--solicitud2026-11-16)
y [ficha16](nodia-ai/features/chat-composer-selection.md#historial-compacto-y-burbujas--solicitud2026-11-16)
registran mockups aceptados e implementación local: marca34px, historial en iconos,
selector según texto, compositor16px y respuestas en globo con copia por icono.
Impacto sólo de presentación/acceso; sin cambio de contexto, herramientas,
autoridad o contratos. [QA sintética6perfiles/continuidad correcta](../../evidence/nodia-ai-sidebar-bubbles-20261116.md);
tipos/lint/build finales correctos y pruebas globales con revalidación focal
posterior. Draft/unregistered/approval:null,
sin despliegue, inferencia o publicación nueva, con fichas aprobadas intactas.

## Evolución UX/UI NodiaAI — planificación2026-11-15

[Plan107§11](../../mvp/107-nodia-ai-ux-ui-upgrade-plan.md#11-implementación-local-solicitada-en-la-misma-rama--2026-11-15),
[producto](nodia-ai/README.md), [ficha del compositor](nodia-ai/features/chat-composer-selection.md#evolución-uxui-del-chat--planificación2026-11-15)
y [evidencia](../../evidence/nodia-ai-ux-upgrade-20261115.md) registran la
continuación implementada de la propuesta: workspace/lectura, historial y
compositor2niveles con selección progresiva. Contratos, modos y recuperación
conservados; copia local sin herramienta nueva. Validación sintética local,
sin inferencia/despliegue; NAIUX-07 en [TODO](../../mvp/TODO.md). Producto
draft/partial y ficha draft/implemented, ambos unregistered/approval:null,
sin publicación o aprobación nuevas.

## Teacher guiado y continuidad futura — especificación2026-11-15

[Plan106](../../mvp/106-nodia-teacher-guided-ux-redesign.md),
[producto Teacher](studies/README.md) y
[ficha candidata](studies/features/guided-setup-and-study-experience.md) registran
el rediseño futuro centrado en comprensión: alta3pasos, revisión legible y primera
lección explícita, conservando contratos e historial. Sin implementación o nueva
herramienta; draft/planned/unregistered/approval:null. El [TODO central](../../mvp/TODO.md)
organiza PWA/Grafana/Noticias/Teacher sin publicar estas especificaciones como
capacidades operativas del chat.

## Teacher: runtime productivo activo — 2026-11-14/15

La [ficha candidata](studies/features/session-setup-and-planning.md#incidencia-productiva-posterior--2026-11-14)
separa el éxito VM del aprovisionamiento Teacher productivo: host release
activado con recibos/restauración comprobados y propuesta GPT/medium confirmada
por el usuario. La aceptación se limita a ese escenario;
no amplía contratos, autoridad o herramientas ni aprueba/publica fichas.
[Evidencia vigente](../../evidence/teacher-production-runtime-20261114.md).

## Producto recién guardado → venta local — VM development2026-11-14

[Checkout revisión4](businesses/features/point-of-sale-checkout-and-accessibility.md#alta-terminada-e-incorporación-automática--solicitud-posterior2026-11-14)
y [Negocios revisión53](businesses/README.md#producto-guardado--venta-local-actual--ampliación2026-11-14)
registran la nueva orden: alta terminada incorpora una unidad al carrito de
origen y limpia/enfoca el lector, con control de contexto y duplicados.
[Evidencia](../../evidence/pos-product-registration-autoadd-20261114.md).
Draft/partial/unregistered/approval:null; sin ampliar permisos/herramientas IA o
aprobar fichas. Client2994/362 y QA sintética correctos; adopción sólo Client VM
con213recursos exactos y runtime intacto. UI autenticada VM/lector físico aún
pendientes; los resultados del corte previo sin autoadd son históricos.

## Registro desde lector POS — VM development2026-11-14

[Checkout revisión3](businesses/features/point-of-sale-checkout-and-accessibility.md#barcode-desconocido-y-alta-nativa--solicitud2026-11-14)
y [Negocios revisión52](businesses/README.md#registro-desde-lector-pos--solicitud2026-11-14)
describen alta nativa con barcode precargado y retorno al escáner, preservando
carrito y asociación existente. [Evidencia por alcance](../../evidence/pos-unknown-barcode-registration-20261114.md).
Draft/partial/unregistered/approval:null; no añade herramienta IA ni cambia
los44 documentos aprobados. Client2986/362 y QA sintética6perfiles correctos;
adopción sólo Client VM con213recursos exactos y runtime intacto. Verificación y
adopción de esta ampliación separadas del cierre previo de alias/Teacher; UI
autenticada VM/lector físico pendientes de revisión humana.

## Alias de productos — VM development2026-11-14

[Negocios revisión51](businesses/README.md) y
[ficha nueva](businesses/features/product-alias-and-code-completeness.md)
describen alias independiente, revisión humana del borrador OCR, búsqueda por
nombre/alias y filtros de códigos. Regresiones y QA visual sintética en la
[evidencia](../../evidence/product-alias-and-code-completeness-20261114.md);
SQL y adopción VM tienen recibo separado: migración179366 única sin backfill,
datos preservados y respaldo final restaurado. UI real VM pendiente manual.
Draft/partial/unregistered/approval:null:
no habilita herramientas de alias, cambia los contratos publicados o modifica
las44 fichas aprobadas. Markdown y alias no son identidad de matching ni acceso.

## Chat compacto y GPT Agentic — VM development2026-11-14

[Compositor](nodia-ai/features/chat-composer-selection.md),
[preferencias](general-settings/features/ai-provider-interface-and-module-access.md)
y [Teacher](studies/features/session-setup-and-planning.md) registran Stop en
compositor, renombrado lateral, más espacio de mensajes y recuperación de
intensidades GPT sin inventar disponibilidad. Diagnóstico de host/sesión/runtime
específico. VM conserva su host existente y pasó elegibilidad y una generación
normal de plan GPT/medium con cierre, sin aceptar la propuesta. Producción
requiere aprovisionamiento y verificación propios, sin heredar ese resultado.
[Evidencia](../../evidence/nodia-ai-chat-space-gpt-selection-20261114.md).
Fichas draft/unregistered/approval:null, sin publicar ni cambiar fichas aprobadas.
El padding de página es exclusivamente visual y no modifica contexto/autoridad.

## Teacher: alta y primer intento — candidato local, 2026-11-14

[Producto rev36](studies/README.md#alta-y-primera-generación--candidato-local-2026-11-14)
y [ficha rev31](studies/features/session-setup-and-planning.md#primera-generación-y-alta--decisión-del-usuario-2026-11-14):
decisión explícita de generar con IA elegida sin canary previo, razonamiento
recuperable sin inventar opciones, formulario guiado y menú activo por subruta.
[ADR100 propuesto](../../architecture/decisions/ADR-100-teacher-first-generation-with-explicit-ai-selection.md)
y [evidencia local](../../evidence/teacher-ai-selection-first-generation-20261114.md).
Draft/partial/unregistered/approval:null; no modifica fichas aprobadas, herramientas,
historiales, publicación o gates de otros dominios. Sin inferencia/despliegue real.

## Selectores agrupados y residuos — candidato local, 2026-11-14

[Ficha candidata rev2](general-settings/features/ai-provider-interface-and-module-access.md#continuación-local-selectores-agrupados--2026-11-14)
y [contrato](../../mvp/ai-provider-feature-contract.md#selector-de-modelos-y-auditoría-de-residuos--2026-11-14):
sincronización, compositor y configuración agrupan variantes Gemini Agentic;
Teacher comparte algoritmo. IDs/tuplas reales, OCR efectivo y elegibilidad exacta
conservados. [Evidencia](../../evidence/model-selector-residual-audit-20261114.md)
de regresiones y navegador sintéticos. Draft/partial/unregistered/approval:null,
sin cambiar fichas aprobadas, herramientas, inferencia o publicación.

## PWA instalable online — candidato local, 2026-11-13

Continuación documental2026-11-15: [103§12/14](../../mvp/103-pwa-progressive-implementation-plan.md#14-estado-conciliado-para-el-todo--2026-11-15)
y evidencia HTTPS acreditan publicación posterior a este corte local. Instalación
física/standalone/auth siguen pendientes en [TODO](../../mvp/TODO.md); sin publicación
IA o aprobación de la ficha. El párrafo siguiente conserva el corte original.

[Plan103](../../mvp/103-pwa-progressive-implementation-plan.md),
[índice de producto](general-settings/README.md#instalación-pwa-online--planificación-2026-11-13)
y [ficha candidata](general-settings/features/pwa-installation.md) describen
PWA-001 como entrega completa e independiente de instalación/iconos/ventana
propia, usando las funciones online actuales. Actualizaciones, caché, push y
sincronización quedan en ítems posteriores. Candidato local con opción1,
manifiesto/iconos y validación CI/CD; build,90regresiones auth y82checks Node
correctos. Chrome/Edge interpretan el manifiesto local sin errores; instalación,
auth standalone, Android físico y publicación pendientes. Draft/partial,
approval:null y sin publicación o herramientas nuevas.

## Teacher: alta guiada y observación Agentic — candidato local, 2026-11-12

[Producto draft revisión35](studies/README.md#alta-guiada-y-estado-agentic--candidato-local-2026-11-12) y [ficha revisión30](studies/features/session-setup-and-planning.md#alta-guiada-y-selección-ia-visible--candidato-local-2026-11-12): ayudas, idioma validado, selección visible/48px y explicación del catálogo sin esfuerzos; selección exacta, elegibilidad y autoridad conservadas. Cabecera observa cuenta Codex de forma acotada compartida, sin convertir ausencia/desconocido en disponibilidad. [Verificación local y diagnóstico productivo por alcance](../../mvp/96-nodia-teacher-implementation-plan.md#verificación-local-y-diagnóstico-de-producción--2026-11-13); sin inferencia, despliegue, aprobación o publicación del lote.

## Ajustes locales de proveedores y acceso — 2026-11-12

[Ficha candidata](general-settings/features/ai-provider-interface-and-module-access.md): acciones contained, contexto de navegación del actor e identidad exacta NodiaAI, variantes Gemini con IDs reales/OCR independiente y preferencias API OpenAI xhigh/max; Ultra API no admitido. Super_admin conserva su bypass. Backend comprobado por alcance; build/lint Client, ProviderDetail38/helper5 y QA visual correctos; suite global Client consolidada: 2812 casos/349 archivos, dos fixtures de Home corregidos y revalidados; ProviderDetail38 separado. Draft/unregistered/approval:null, sin inferencia, despliegue o publicación de este lote. [verificación consolidada](../../mvp/ai-provider-feature-contract.md#verificación-consolidada-de-preferencias-y-acceso--2026-11-12).

## Login IA: preparación del host — 2026-11-12

[Candidata operativa](general-settings/features/ai-login-host-setup.md): runtime privado para los flujos existentes. Infraestructura activa; Codex y Antigravity conectados según pruebas humanas; inferencia pendiente. Sin nueva herramienta, aprobación o publicación.

## Conexiones IA: ajustes locales de estado — 2026-11-12

[Candidata UI](general-settings/features/ai-connection-settings-ui.md): Gemini oculta potencia sin modelos; Codex usa recarga accesible y las observaciones esperan sesión Nodia. Pruebas y visualización sintéticas; aceptación productiva/Google/proveedores pendiente. Sin nueva herramienta, aprobación, registro o publicación; fichas aprobadas intactas. [Contrato](../../mvp/ai-provider-feature-contract.md) y [verificación consolidada del alcance PR4](../../mvp/ai-provider-feature-contract.md#verificación-consolidada-del-arreglo-ui-incorporado-desde-pr4).

## Teacher: QA por alcance y adopción en development — 2026-11-11

[Plan101](../../mvp/101-nodia-teacher-adaptive-upgrade-plan.md) prioriza evidencia por objetivo, diagnóstico conectado y práctica adaptativa. F0–F9 y55criterios cerrados para Windows/API key exacta deR02; [102§13](../../mvp/102-nodia-teacher-phased-implementation-and-final-qa.md#13-cierre-pendiente-en-development--2026-11-11) registra por separado la continuación VM: ServerR14/ClientR41 adoptados en la VM de development, con autenticación Google normal y recorrido SQL desde la UI comprobados para la selección OpenAI Agentic configurada. Diagnóstico, evidencia por objetivo, propuesta/material, ayuda anclada, práctica y final quedaron registrados; el respaldo final posterior al QA pasó restauración de DB/configuración; la comprobación operativa y recarga de UI tras reanudar servicios pasaron. Práctica12/14 y final40/40 corresponden a respuestas del agente de QA, no a eficacia educativa humana ni55nuevas pruebas VM. [Recibo VM](../../evidence/teacher-upgrade-development-vm-20261111-r01.json). No se trasladan aceptaciones entre selecciones o entornos.

[ADR098](../../architecture/decisions/ADR-098-teacher-learning-evidence-and-adaptive-progression.md) sigue propuesto; el [producto Teacher](studies/README.md) y sus fichas permanecen draft/partial/unregistered/approval:null, sin herramientas o bindings nuevos ni publicación. Los gates V1/Agentic de96 conservan su alcance propio; adoptar código no acredita inferencia o eficacia educativa.

## Propuestas: presentación y etiquetas sin nueva autoridad — 2026-11-07

Client R38 adoptado: cabecera y Antes/Después responsive, detalles exactos plegables y borrador protegido. Las ventas históricas sólo reciben etiquetas de lectura; confirmed no acredita efecto aplicado. 218 pruebas/4 archivos, tipos/lint/build y QA sintética/autenticada por alcance correctos, sin confirmación comercial o inferencia nueva. [NodiaAI rev72](nodia-ai/README.md), [política rev20](nodia-ai/features/runtime-policy.md), [manual visual](../../features/nodia-ai/proposal-review-presentation.md) y [evidencia](../../evidence/nodia-ai-proposal-ui-20261107-r01.json). Las 44 fichas aprobadas permanecen intactas; sin aprobación o publicación nueva.

## OCR Gemini: diagnóstico adoptado, extracción bloqueada — 2026-11-07

NativeR16 incorpora diagnóstico estructural seguro y660Linux correctos; la nueva intención real vuelve a504/240s tras leer sin finish/resultado. Cierre local yPNG conservados; causa no aislada, sin replay/guardar/cambio de modelo o extensión de deadline. [Candidata rev12](businesses/features/product-price-calculator-and-invoice-binding.md), [Negocios rev49](businesses/README.md) y [evidencia R16](../../evidence/invoice-gemini-timeout-20261107-r02.json). Las44aprobadas siguen intactas; sin aprobación o publicación nueva.

## OCR Gemini: timeout real pendiente de diagnóstico — 2026-11-07

NativeR15 adoptado y659Linux correctos; nueva intención OCR504/240s con lectura completada sin resultado. Cierre local y archivo conservado; sin replay, guardado ni éxito remoto acreditado. R16 instrumentación segura pendiente, sin ampliar deadlines. [Candidata rev11](businesses/features/product-price-calculator-and-invoice-binding.md), [Negocios rev48](businesses/README.md) y [evidencia](../../evidence/invoice-gemini-timeout-20261107-r01.json). Drafts sin aprobar/publicar;44aprobadas conservadas.

## Productos: alineación del precio sugerido — 2026-11-07

ClientR37 adoptado y QA real1088/320px correcta: etiquetas/importe alineados sinCLP y sin desbordamiento;7pruebas, tipos/lint/build correctos. No Aplicar/Guardar o inferencias en esta ronda. Impacto exclusivamente visual sin nueva autoridad ni contexto operativo. [Candidata rev10](businesses/features/product-price-calculator-and-invoice-binding.md), [Negocios rev47](businesses/README.md) y [evidencia](../../evidence/product-price-result-alignment-20261107-r01.json).44fichas aprobadas conservadas; sin aprobación o publicación nueva.

## Productos: calculadora compacta sin nueva autoridad — 2026-11-07

ClientR36 activo en VM: calculadora compacta a la derecha del costo con impuestos desde sm600, porcentaje88px con%, importe visible e icono44px con tooltip «Usar precio sugerido». Un container query local de280px permite tres columnas (88+132+44+16); por debajo usa dos filas y conserva el importe entero. En xs el bloque va debajo del costo; no cambia el breakpoint global. Enter en el porcentaje evita enviar el formulario. Cambiar porcentaje/costo sólo actualiza la sugerencia; aplicar sólo cambia la venta del borrador.104pruebas/4archivos, tipos/lint/build aislado correctos. CUA autenticada1088/320px:30%→350,40%→377 con venta350 hasta aplicar, costos226/269 intactos y Cancelar/reabrir tras recarga recupera350/30%. Input/costo alineados, tooltip y targets44px comprobados; móvil sin overflow. Vista aislada600/320 verificó un importe1300000000 completo. No Guardar, mutaciones HTTP o inferencias; Server/Native/SQL/contratos/autoridad conservados. Una activación/recarga Nginx y185outputs actuales/18versiones históricas verificados. Sin publicación ni aprobación nueva. [Candidata rev9](businesses/features/product-price-calculator-and-invoice-binding.md), [Negocios rev46](businesses/README.md) y [evidencia](../../evidence/product-price-suggestion-ui-20261107-r01.json).44fichas aprobadas byte-idénticas, drafts excluidos; sin publicación.

## Facturas: evaluación visual de tabla provisional — 2026-11-07

ClientR35 activo en VM (R34 incorporó el menú y R35 corrigió sólo la anchura/nowrap de Acciones): menú por fila de tres acciones, control +/− junto a Precio Venta para cantidad/disponibilidad y columna del candado retirada. Las columnas empiezan ocultas y se abren al publicar una extracción con productos nuevos sin disponibilidad requerida; ocultarlas conserva valores y alinea el histórico. Objetivos44px y scroll horizontal local min1000/1200px.52pruebas/2archivos, tipos/lint y build aislado correctos. La nueva QA autenticada Gemini recibió409antes del dispatch por health_status; tras GET explícito, otra intención agotó240s y devolvió504 sin extracción. No se reenvió su resultado incierto. La comprobación visual escritorio/320/600px usa el componente R35 exacto en harness aislado, rotulado sintético y sin red; verifica menú/toggle/borrador, no inferencia real. Sin guardar factura/productos ni cambios Server/Native/SQL/modelos/permisos. Se preservó la pestañaR33 anterior. No acredita escritura final ni teléfono físico. [Candidata rev8](businesses/features/product-price-calculator-and-invoice-binding.md), [Negocios rev45](businesses/README.md) y [evidencia](../../evidence/invoice-provisional-table-ui-20261107-r01.json). Sin publicación o aprobación nueva;44cuerpos aprobados intactos.

## Facturas: QA de vinculación manual — 2026-11-07

QA autenticada de vinculación manual en VM el 2026-11-07: un OCR Gemini Agentic de factura sintética, búsqueda por nombre y relectura exacta del producto9 del mismo negocio. Cancelar conserva la fila detectada. Preparar actualización sólo cambia el borrador: costo neto1000→900 y bruto1190→1071; código, nombre y venta1200 conservados. Reabrir consulta otra vez el producto y muestra los valores originales. No se pulsó Guardar Factura y Productos ni hubo mutaciones comerciales. ServerR12, ClientR33 y NativeR14 sin nueva adopción. Tabla provisional con columnas demasiado estrechas observada; pendiente visual. No acredita guardado final, concurrencia, atomicidad global ni otros proveedores. [Candidata rev7](businesses/features/product-price-calculator-and-invoice-binding.md), [Negocios rev44](businesses/README.md) y [evidencia](../../evidence/invoice-manual-match-qa-20261107-r01.json). Ambas fichas siguen draft/partial/unregistered/approval:null; no se publica ni se cambia el contexto aprobado.

## Cabecera: evaluación de padding — 2026-11-06

ClientR33 retira sólo padding inferior del header compartido, con geometría320/600/1088px comparada. No modifica el contexto, operaciones o interpretación de salud. [Ajustes Generales revisión22](general-settings/README.md#evaluación-visual-padding-inferior-de-cabecera--2026-11-06) conserva draft/partial/unregistered/approval:null;44fichas aprobadas intactas, sin nuevas herramientas o publicación. [Evidencia](../../evidence/topbar-bottom-padding-20261106-r01.json).


## Cabecera: actualización manual de salud — 2026-11-06

Cabecera IA — Client R32 activo: botón «Actualizar estado de IA» en la sesión validada y con el acceso de módulo existente. Un clic reconsulta la caché de salud compartida; sin reconectar cuentas, cambiar selección o generar contenido.17 pruebas/2 archivos, tipos/lint/build y QA autenticada de un GET200, tooltip/teclado y320/599/600/1088px correctos. Sin desbordamiento;44px y segunda fila móvil conservados. Carga/error/doble clic comprobados por unidad; la lectura real rápida no permitió capturar el estado pendiente. Server R12, Native R14, SDK y timers intactos; una activación/recarga Client. La evaluación de contexto queda en [Ajustes Generales rev21](general-settings/README.md#actualización-manual-de-salud-en-la-cabecera--2026-11-06); ficha aprobada de modelos/salud intacta. Sin capacidades, herramientas, bindings, aprobación o publicación nuevos. [Evidencia](../../evidence/ai-topbar-manual-refresh-20261106-r01.json).


## OCR manual: identidad y recuperación sin nueva autoridad — 2026-11-06

Server R12, Client R31 y Native R14 activos y verificados. La cancelación real inicial con R13 cerró localmente y conservó el archivo, pero mostró un aviso genérico por un header omitido. R14 corrigió sólo esa allowlist: 655 casos Linux sin omitidos, incluidos 4 ASGI. La segunda intención real fue cancelada con controles bloqueados, motivo runtime_busy correcto, mismo Blob y cierre local observado; el GET explícito de disponibilidad habilitó Analizar sin reenviar. La tercera intención nueva completó la extracción validada en la UI tras104s sobre el mismo Blob:3 partidas sintéticas y total7140. No se guardó la factura ni hubo mutaciones comerciales. Client 78 casos/4 archivos y Server 30/3 son corridas separadas; no se suman 651 de R13 y 655 de R14. La excepción legada se ejecutó una vez y conserva unknown. ADR096 propuesto; sin nuevas capacidades, bindings, aprobación o publicación. [Plan94§37](../../mvp/94-business-point-of-sale-and-product-refactor.md#37-recuperación-identificada-del-ocr-manual-y-motivo-real-de-bloqueo--2026-11-06), [ADR096 propuesto](../../architecture/decisions/ADR-096-manual-invoice-ocr-cancellation-recovery.md), [candidata rev6](businesses/features/product-price-calculator-and-invoice-binding.md) y [Negocios rev43](businesses/README.md).[Evidencia final](../../evidence/invoice-gemini-cancel-recovery-20261106-r01.json).44cuerpos aprobados/46fragmentos/153capacidades conservados; drafts excluidos, sin publicar ni cambiar aprobación/hashes históricos.

## Productos: implementación adoptada y contexto compatible — 2026-11-06

[Plan94 §35](../../mvp/94-business-point-of-sale-and-product-refactor.md#35-precios-independientes-calculadora-local-y-vinculación-ocr-revisada--2026-11-06), [ADR095 propuesto](../../architecture/decisions/ADR-095-independent-product-prices-and-reviewed-invoice-binding.md), [candidata rev2](businesses/features/product-price-calculator-and-invoice-binding.md), [Negocios rev42](businesses/README.md), [POS rev13](businesses/features/multi-sale-workspace.md) y [evidencia](../../evidence/business-product-pricing-20261106-r01.json). ServerR11 y ClientR28 adoptados y verificados. R10 aplicó una sola migración44→45 con2DROP e invariantes de94tablas; su arranque falló por hashes estáticos de26contratos y quedó detenido. R11 recuperó el runtime con5JSON/assets,0DDL/0escriturasDB adicionales y API/Worker estables30s; no se repitió la migración. ClientR28 tuvo una activación/recarga,186outputs actuales verificados y assets históricos conservados. NativeR12, flags, entorno, auth y timers preservados. Client: 308 pruebas/25 suites, typecheck y lint correctos. Server: corrida inicial315/23 y posterior de metadatos159/3, parcialmente solapadas y sin sumarlas; typecheck de producción/lint correctos y fallo de specs WIP ajenos conservado. Una regresión adicional de bundle pasó (100casos filtrados, no101pruebas) y se verificaron153contratos/12familias más el constructor real LoadNodiaAiKnowledge. CUA autenticada1088/320 comprobó precios normal/oferta16px/700 y oferta roja, ausencia de margen, sugerencia30→40% con venta350intacta, venta manual990sin cambiar costos226/269 y Aplicar377sólo en borrador. Cancelar/reabrir conservó venta guardada350 y reinició30%; no se pulsó Guardar ni ejecutó OCR/proveedor. Móvil: diálogo288px, acciones256×44 y catálogo310client=scroll, sin overflow. La vinculación OCR se acredita con pruebas atómicas y fixture sintética, no con OCR/guardado reales. Conocimiento cerradoR04: release430bf6e7…/registrob9bdd8b2…; checkout96923334…/checkb8ad5d88… independiente por la admisión audioWIP no adoptada.81fuentes/37excluidas/44aprobadas/46fragmentos/153capacidades; cuerpos aprobados y fragmentos byte-idénticos, candidata excluida y sin aprobación/publicación nueva. ADR095 propuesto y fichas draft/partial/unregistered/approval:null; Teacher y las aprobaciones previas conservan su alcance.

## Teacher: código de lecciones copiable — 2026-11-06

[Producto rev28](studies/README.md) y [lecciones rev19](studies/features/lessons-practice-and-review.md) registran ClientR27 activo: bloques fenced/indentados monoespaciados, extensión sólo por lenguaje declarado/alias y scroll horizontal literal; inline intacto. Copia44px exacta del texto renderizado/newline, sin cabecera; disabled/inFlight y success sólo tras fulfilled, error/guía manual sin API o con rechazo. Nueva interacción local sin detección/syntax highlighting/ejecuciónHTML, dependencias o cambios NodiaAI compartidos.6pruebas/1suite9,88s, tipos/lint/build y adopción correctos; CUA1088/320 verificó presentación/scroll y toast tras writeTextfulfilled, sin verificar bytes del clipboard OS. [96§41](../../mvp/96-nodia-teacher-implementation-plan.md#41-bloques-de-código-copiables-en-lecciones-teacher--2026-11-06) y [evidencia](../../evidence/teacher-code-blocks-20261106-r01.json). Sin herramientas, aprobación/publicación o cierreV1; fichas draft/partial/unregistered/approval:null y bloqueadores conservados. Cortes inferiores históricos.

## Teacher: recorrido y trabajo visible en Mis planes — 2026-11-06

[Producto rev27](studies/README.md), [definición rev24](studies/features/session-setup-and-planning.md) y [lecciones rev18](studies/features/lessons-practice-and-review.md) registran ClientR26/ServerR09 adoptados: StudyJourney compacto/selección real sin progreso inventado, botones contained y excepción móvil auto/centrado para consultar material. Retorno manual a Mis planes sin cancelar Worker; latest_job por batch autorizado, chip separado de sesión y pollingGET5s sólo queued/running visibles. Error conserva último estado y recuperación; ready no implica plan aceptado o curso completed.50pruebas Client/8suites y2Server/1suite, tipos/lint/build correctos; PostgreSQL aisladoR03 pasó5checks. CUA1915/320 verificó recorrido/controles y cuatro tarjetas reales con ready/failed_known, sin generación activa observable o nuevas inferencias. [96§40](../../mvp/96-nodia-teacher-implementation-plan.md#40-recorrido-compacto-y-generación-visible-en-mis-planes--2026-11-06), [contrato97](../../mvp/97-nodia-teacher-technical-contracts.md#proyección-de-generación-en-el-listado-teacher--2026-11-06) y [evidencia](../../evidence/teacher-study-journey-20261106-r01.json). Sin nueva ejecución, permisos, migración o publicación; bloqueadoresV1 y draft/partial/unregistered/approval:null conservados. Cortes inferiores históricos.

## Teacher: controles, padding y carga inicial — 2026-11-06

[Producto rev26](studies/README.md) y [definición rev23](studies/features/session-setup-and-planning.md) registran la evaluación visual/carga del ClientR25 activo: padding único reusable TextInput multiline, título22px/700 y botones contained en PlanReview, otros Button/paginación Teacher outlined cuando corresponde y retryVariant optativo en QueryErrorAlert sin alterar otros consumidores. TeacherLoading/Boneyard inicial con initialBones conserva contenido/edición durante refetch; controles, errores y borradores mantienen sus guards.83pruebas únicas/12suites, tipos/lint/build y QA visual acotada correctos; ClientR25 adoptado. PlanReview se acredita por fuente/unidad, sin reabrir el plan personal aceptado. [96§39](../../mvp/96-nodia-teacher-implementation-plan.md#39-controles-padding-multilínea-y-carga-inicial-teacher--2026-11-06) y [evidencia](../../evidence/teacher-ui-controls-20261106-r01.json). Sin nuevos contratos, capacidades, herramientas, permisos o inferencias acreditadas; bloqueadoresV1 y draft/partial/unregistered/approval:null conservados, sin publicación. Cortes inferiores históricos.

## Teacher: modelo e intensidad separados — 2026-11-05

[Producto rev25](studies/README.md) y [definición rev22](studies/features/session-setup-and-planning.md) registran ClientR24 activo con agrupación de variantes Gemini Agentic observadas: una opción visual e intensidad aparte, por concordancia léxica inequívoca entre etiqueta, sufijo de ID y preferencias existentes. No inventa ID base ejecutable ni deduce soporte/familia interna; elegir intensidad conserva ID real+esfuerzo, elegibilidad exacta y Aplicar habitual. Históricos cruzados/colisiones/datos ausentes siguen planos; API/Codex intactos.ClientR24 adoptado,28pruebas focales/2suites, tipos/lint/build y CUA escritorio/320px correctos. Low quedó no calificado y sin aplicar; Cancelar restauró high, sin inferencias nuevas. [96§38](../../mvp/96-nodia-teacher-implementation-plan.md#38-modelo-gemini-e-intensidad-separados-en-teacher--2026-11-05), [contrato97](../../mvp/97-nodia-teacher-technical-contracts.md#agrupación-visual-de-variantes-gemini-y-selección-exacta--2026-11-05) y [evidencia](../../evidence/teacher-model-effort-20261105-r01.json). Server/SDK/runtime/DB/defaults/proofs e inferencias conservados, sin transferir calificaciones; bloqueadores y draft/partial/unregistered/approval:null intactos, sin publicación. Cortes inferiores históricos.

## Teacher: preferencia visual de16px — 2026-11-05

La [ficha de definición rev21](studies/features/session-setup-and-planning.md) registra16px como preferencia posterior, sin cambios de conceptos, operaciones ni interpretación del contexto. ClientR23 y geometría escritorio/320px comprobados; producto rev24 y contratos conservados. [96§37](../../mvp/96-nodia-teacher-implementation-plan.md#37-separación-de-mensajes-ampliada-a16px--2026-11-05) y [evidencia](../../evidence/teacher-message-gap16-20261105-r01.json). Sin nuevas herramientas, aprobación o publicación; cortes inferiores históricos.

## Teacher: evaluación visual del espaciado — 2026-11-05

La [ficha de definición rev20](studies/features/session-setup-and-planning.md#evaluación-exclusivamente-visual-separación-de-mensajes--2026-11-05) registra el ajuste ClientR22:8px entre mensajes en escritorio/320px, sin cambios de conceptos, operaciones o interpretación de resultados; sin nueva ficha, herramienta o publicación. [96§36](../../mvp/96-nodia-teacher-implementation-plan.md#36-separación-real-entre-mensajes-del-chat--2026-11-05) y [evidencia](../../evidence/teacher-message-gap-20261105-r01.json). Producto rev24 y contratos anteriores conservados; cortes inferiores históricos.

## Teacher: estado integrado y mensajes propios guardados — 2026-11-05

[Producto rev24](studies/README.md) y [definición rev19](studies/features/session-setup-and-planning.md) registran ClientR21 adoptado: estado del trabajo bajo el título del chat, check sólo para mensajes propios persistidos por GET, caption normal de éxito oculto y etiquetas «Define tu plan con Nodia Teacher»/«Implementar plan». El botón conserva propuesta/confirmación, revisión y aceptación separadas; el check no significa lectura/respuesta IA. Errores, reintento, conflicto y recuperación se conservan. [95§20](../../mvp/95-studies-adaptive-learning.md#20-comprender-la-definición-y-el-trabajo-en-curso--2026-11-05), [contrato97](../../mvp/97-nodia-teacher-technical-contracts.md#estado-integrado-y-mensajes-propios-guardados--2026-11-05) y [evidencia](../../evidence/teacher-inline-status-20261105-r01.json). 73pruebas focales, build/tipos/lint y CUA escritorio/320px correctos; no se heredan inferencias del corte anterior ni se grabó audio. Draft/partial/unregistered/approval:null, sin publicar; sin nuevas operaciones, herramientas o DTOs. Cortes inferiores históricos.

## Teacher: conversación compartida y selección al pie — 2026-11-05

[Producto rev23](studies/README.md) y [definición rev18](studies/features/session-setup-and-planning.md) registran ClientR19/R20: burbujas, editor/dictado común sin adjuntos, autoguardado y propuesta confirmada, con selección exacta en el pie.105regresiones focales, build/tipos/lint y CUA escritorio/320px; no hubo audio real ni nuevas inferencias. [96§34](../../mvp/96-nodia-teacher-implementation-plan.md#34-chat-de-planificación-y-selectores-al-pie--2026-11-05) y [evidencia](../../evidence/teacher-chat-ui-20261105-r01.json). Los bloqueadores Gemini anteriores permanecen; fichas draft/partial/unregistered/approval:null, sin publicar. Cortes inferiores históricos.

## Teacher: QA R16 con bloqueadores — 2026-11-05

[Producto rev22](studies/README.md) y [definición rev17](studies/features/session-setup-and-planning.md) registran el bloqueo de intenciones durante preparación y la verificación real. Codex propuesta/ajuste y Gemini plan/material/práctica10/10 pasaron; la final fallada0/24 dio refuerzo con material existente. Una escrita posterior unknown120s y una nueva generación unknown/reply_framing impiden el cierre completo. Recuperación conservó notaNULL sin replay; sesionesQA archivadas, cursos personales y runtime conservados. [96§32](../../mvp/96-nodia-teacher-implementation-plan.md#32-qa-final-solicitado-y-prevención-de-intenciones-superpuestas--2026-11-05) y [evidencia](../../evidence/teacher-final-qa-20261105-r01.json) conservan los fallos reales. Fichas draft/partial/unregistered/approval:null; sin publicación o aceptación implícitas. Los cortes inferiores son históricos.

## Teacher: definición y preparación estable — 2026-11-05

[Definición rev16](studies/features/session-setup-and-planning.md) y [producto rev21](studies/README.md) registran ClientR15/NativeR12: tres acciones explicadas, borrador no enviado bloqueando Proponer, barra estable y espera acotada Teacher ante observaciones reales. Calificación actual y propuesta normal Worker Gemini verificadas, un POST cada una/cierre/ambosACK; técnico archivado sin aceptar y curso original conservado. Inglés estaba activo antes del arreglo y conserva ambas14/14; los cortes de pausa anteriores son históricos. [96§31](../../mvp/96-nodia-teacher-implementation-plan.md#31-definición-clara-y-estado-de-preparación-estable--2026-11-05) y [evidencia](../../evidence/teacher-preparation-ux-20261105-r01.json) separan implementación, adopción, recuperación e inferencias reales. Fichas draft/partial/unregistered/approval:null, sin publicar conocimiento o transferir esta calificación a otras modalidades.

## Teacher: material corregido y práctica de Inglés — 2026-11-04

Consolidación al retomar2026-11-05: respaldo POST único, copia/GCM/restauración aislada44/94 y limpieza verificados; fuentes/recibos y runtime revalidados por lectura. No hubo nueva generación, respaldo o restauración durante la reanudación.

[Lecciones rev17](studies/features/lessons-practice-and-review.md) y [planes rev24](studies/features/adaptive-plans-and-day-material.md) registran ServerR08/ClientR14, guía de ejemplos ficticios no sensibles y sustitución explícita por versión nueva con confirmación/CAS/recuperación. Cinco bloques nuevos revisados: deletreo completo y sin referencia a compartir credenciales. Práctica nueva14/14, feedback Gemini6/6 y pausa/recargaQ5 confirmados; práctica anterior14/14 separada/conservada. Las tres opciones correctas aparecen primero en esta muestra, sin garantía pedagógica universal, pronunciación certificada o curso completo. [Evidencia](../../evidence/teacher-material-correction-practice-20261104-r01.json), [96§30](../../mvp/96-nodia-teacher-implementation-plan.md#30-corrección-de-ejemplos-y-continuación-de-práctica--2026-11-04). Fichas draft/partial/unregistered/approval:null; check44documentos/46fragmentos aprobados intactos, sin publicación. Los cortes inferiores conservan su historia.

## Teacher: borrador privado y nueva sesión en página — 2026-11-04

[Definición rev15](studies/features/session-setup-and-planning.md) y [planes rev23](studies/features/adaptive-plans-and-day-material.md) registran el mensaje Server/CAS, pausa atómica, continuidad del mismo actor validado e inerte y /nodia-teacher/new con sesión+cola202 en una transacción. ServerR07/ClientR13 están adoptados; Gemini completó plan nuevo300s y primera unidad, con curso pausadoQ1 sin respuestas/notas. La muestra tiene defectos de contenido registrados y no acredita nivel, pronunciación ni curso completo. DB POST44/copia/GCM/restore y runtime final verificados. [Evidencia](../../evidence/teacher-setup-draft-new-page-20261104-r01.json), [96§29](../../mvp/96-nodia-teacher-implementation-plan.md#29-mensaje-persistente-y-alta-en-página--2026-11-04). Draft/partial/unregistered/approval:null, sin capacidades, aprobación o publicación nuevas;44documentos/46fragmentos aprobados conservados.

> Recorrido Gemini completo: [27](../../mvp/96-nodia-teacher-implementation-plan.md#27-recorrido-completo-gemini--continuación-solicitada) y [evidencia](../../evidence/teacher-gemini-journey-20261103-r01.json) acreditan refuerzo focal, variantes, final40/40 y sesión completed; Codex mantiene elegibilidad actual sin nueva inferencia. DB POST/restore/GCM, runtime operativo y copias/GCM de ambos cifrados verificados independientemente; captura original fallida y corte de snapshot preservados. Fichas draft/unregistered/approval:null, sin publicación.

## Teacher: alcance operativo VM comprobado — 2026-11-03

Las cinco [fichas Teacher](studies/README.md) siguen draft/partial/unregistered/approval:null. Gemini R11 publicó material real por Worker con un POST/FINISH DONE/cierre y ambos ACK; cuatro bloques revisados y primera práctica2/2, sin afirmar final/práctica Gemini completas. Codex mantiene elegibilidad actual sin otra generación y acredita plan/final directa12/40/refuerzo/material/práctica14/14. ClientR03 conserva latest_job_id, quiz y bookmark de escritorio/móvil sin inferencia; compatibilidad Chat verificada por separado. Nueve unknown históricos y seis borradores archivados preservan su evidencia sin replay. DB final/restore/GCM y captura privada final/copia/GCM/reanudación pasaron.

La autorización300s se limita a learning_packet/assessment_only; los demás propósitos conservan120s y siempre rige el menor deadline. La revisión de contenido es una muestra con límites, sin garantía universal. [Evidencia](../../evidence/teacher-v1-vm-process-20261103-r01.json) y [contrato97](../../mvp/97-nodia-teacher-technical-contracts.md). No hay nuevas herramientas o publicación; las44fichas aprobadas mantienen sus bytes. Los cortes inferiores son históricos.

## Teacher en VM: selección Codex calificada, Gemini pendiente — 2026-11-01

La [evidencia VM](../../evidence/teacher-agentic-vm-20261101-r01.json) y [96 §23](../../mvp/96-nodia-teacher-implementation-plan.md#23-adopción-vm-y-ambos-proveedores-agentic-en-curso) registran esquema Teacher/ownership neutral incorporado mediante cinco migraciones, preservando filas, IDs, permisos y asignaciones previos. Login Nodia y conexión Codex verificados en UI real; la selección Codex persistida calificó texto Teacher y completó Worker/publisher con cierre y ambos ACK. Gemini Teacher permanece bloqueado: init.tools es inventario global y no demuestra el contexto efectivo sólo finish/cero I/O. Sus dos unknown siguen cerrados/ACK sin replay; tres borradores técnicos archivados. NodiaAI texto/MCP pasó en ambos proveedores, alcance independiente de Teacher. El respaldo DB POST/restore pasó; captura privada posterior consistente y copia local GCM verificadas. Las cinco fichas permanecen draft/unregistered/approval:null y las44aprobadas se preservan, sin herramientas o publicación nuevas ni transferencia de modalidades.

## Teacher: alcance operativo local exacto — 2026-11-01

[96 §22](../../mvp/96-nodia-teacher-implementation-plan.md#22-activación-local-por-operador) y el [recibo de activación](../../evidence/teacher-local-activation-20261101-r01.json) registran el alta y la asignación individual autorizadas, un borrador técnico mediante DTOs/casos de uso bajo sesión real existente y una canary adicional de un POST que calificó la selección API exacta local. API/Client/Worker locales se arrancaron; OAuth/navegador con sesión real sigue pendiente, sin VM ni concesiones masivas. Las cinco fichas Teacher incorporan ese alcance parcial, conservando draft/unregistered/approval:null. No se registran herramientas Teacher en NodiaAI ni se publican estas fichas; las 44 aprobadas intactas. Los baselines anteriores de tablas/calificaciones vacías conservan su corte.

Elegibilidad posterior confirmada; borrador técnico archivado con historial y cero nuevas generaciones. Entrada local HTTP 200 y Teacher anónimo 401 comprobados; el recorrido autenticado en navegador sigue pendiente. Los procesos arrancados no constituyen un servicio instalado de inicio automático.

## Teacher — seguimiento local2026-11-01

[Plan96 §21](../../mvp/96-nodia-teacher-implementation-plan.md#21-implementación-local-y-evidencia) y [recibo](../../evidence/teacher-local-implementation-20261101-r01.json): cinco fichas Teacher draft/unregistered actualizadas con implementación y verificación local parcial. Se conserva approval:null. Ninguna herramienta Teacher se registra en NodiaAI; Teacher consume su fachada HTTP privada y la infraestructura común sin herramientas comerciales/nativas. Las44fichas aprobadas y sus contratos publicados permanecen íntegros.

## Nodia Teacher: paquete de implementación completo — 2026-11-01

[95 R06](../../mvp/95-studies-adaptive-learning.md), [96 R05](../../mvp/96-nodia-teacher-implementation-plan.md), [97](../../mvp/97-nodia-teacher-technical-contracts.md) y [entrega98](../../mvp/98-nodia-teacher-start-handoff.md): datos/contratos/estados, política V1, runtime común,16 tareas/aceptación y mensaje para comenzar el2026-11-02. [Producto/planes rev6](studies/README.md), [definición rev3](studies/features/session-setup-and-planning.md), [evaluación rev4](studies/features/diagnostic-and-skip-assessment.md) y [lecciones rev5](studies/features/lessons-practice-and-review.md) siguen draft/planned/unregistered/approval:null.97 es fuente de diseño explícita;98 es handoff de desarrollo, no prompt runtime. Sin nuevos source_paths, herramientas/bindings, inferencias o publicación de borradores.

## Nodia Teacher — final de sección≥90% R05, 2026-11-01

[95 R05](../../mvp/95-studies-adaptive-learning.md#17-práctica-y-prueba-final-de-sección-r05) y [96 R04](../../mvp/96-nodia-teacher-implementation-plan.md): usuario confirma final aprobada desde90%; práctica y final, feedback inmediato o tras entrega, evaluación directa y variantes de reintento como propuestas. [Producto/planes rev5](studies/README.md), [evaluación rev3](studies/features/diagnostic-and-skip-assessment.md) y [lecciones rev4](studies/features/lessons-practice-and-review.md) siguen draft/planned/unregistered/approval:null. Sin nuevas fuentes, capacidades/bindings, inferencia o publicación; no se aprueba el documento completo por confirmar el umbral.

## Nodia Teacher — primera unidad y continuidad R04, 2026-11-01

[95 R04](../../mvp/95-studies-adaptive-learning.md#preparar-la-primera-unidad-y-guardar-su-material-r04) y [96 R03](../../mvp/96-nodia-teacher-implementation-plan.md): paquete de lección preparado/reutilizado, validado y guardado antes de listo; teoría/práctica y quiz por pregunta, borrador/envío separados y pausa/retorno confirmados. [Producto rev4](studies/README.md), [planes rev4](studies/features/adaptive-plans-and-day-material.md) y [lecciones rev3](studies/features/lessons-practice-and-review.md) draft/planned/unregistered/approval:null. Otros contextos, source_paths, capacidades y bindings conservados; sin inferencias, lecciones impartidas o publicación nuevas.

## Nodia Teacher — revisión y guardado R03, 2026-11-01

[95 R03](../../mvp/95-studies-adaptive-learning.md#revisar-y-ajustar-el-plan-r03) y [96 R02](../../mvp/96-nodia-teacher-implementation-plan.md) detallan revisar/ajustar y crear/guardar: edición manual sin inferencia, candidata asistida comparada, revisión aceptada y preparación posterior separada. [Producto rev3](studies/README.md), [definición rev2](studies/features/session-setup-and-planning.md) y [planes rev3](studies/features/adaptive-plans-and-day-material.md) siguen draft/planned/unregistered/approval:null; otras funciones conservadas. Sin source_paths, capacidades/bindings, publicación o implementación nuevos.

## Nodia Teacher — alcance general R02, 2026-11-01

[95 R02](../../mvp/95-studies-adaptive-learning.md), [plan96](../../mvp/96-nodia-teacher-implementation-plan.md), [ADR089 R02 propuesto](../../architecture/decisions/ADR-089-versioned-study-plans-and-content.md) y [producto Teacher](studies/README.md): sesiones de tema libre con formulario/chat, opciones por jornadas/tópicos, plan y prompts internos versionados, material/quizzes progresivos y continuidad. Sustituye la organización de Inglés como módulo del corte R01 inferior. Producto rev2 y tres funciones rev2, más [definición de sesión rev1](studies/features/session-setup-and-planning.md), todos draft/planned/unregistered/approval:null. Cinco fuentes explícitas; sin capacidades/bindings o publicación nuevos. Plan y mensaje de implementación preparados para entregar el2026-11-02; sin implementación, inferencias o despliegue.

## Edición exclusiva del precio manual — R26, 2026-10-31

R26 implementado y desplegado con respaldo/fallbackR25 y un reload Nginx. Client2486pruebas/297archivos en399.03s,12focales/3archivos, tipos/lint0 y build32.075s correctos. QA sintética ESoscuro/ENclaro en320/390/600/1569: input108px (84px en320), iconos44px centrados, bloqueos, rechazo400 con borrador, cancelar/guardar, teclado/panelmóvil/escala200% y0overflow correctos. 173estáticos/169assets actuales/32previos y túnel5174 verificados; runtime Server/KB/Native/keyring/timers intacto. Cero SQL, inferencias o mutaciones comerciales reales;44Markdown aprobados byte-idénticos. Sin nueva aprobación/publicación documental ni aceptación física móvil.

La [ficha existente de precios](businesses/features/sale-line-price-adjustments.md#edición-exclusiva-y-presentación-r26--2026-10-31) registra el input compacto y el bloqueo de otros cambios mientras se edita. Es interacción de POS manual, sin herramientas nuevas o cambios en los importes/contratos. Continúa draft/unregistered/approval:null, sin publicar esta revisión. [Evidencia R26](../../evidence/business-pos-price-editor-20261031-r26.json).

## Evaluación visual del menú colapsado — R25, 2026-10-31

La [ficha existente de presentación/orden](general-settings/features/module-presentation-and-order.md#evaluación-visual-r25--2026-10-31) registra nombres traducidos en tooltip/foco para los iconos del Sidenav. Es una ayuda visual sin conceptos, consultas, permisos, herramientas o publicación nuevos. [Evidencia R25](../../evidence/sidenav-collapsed-tooltips-20261031-r25.json). Los44Markdown aprobados conservan sus bytes y la ficha continúa draft/unregistered/approval:null.

## Negocios: precio por partida y salida del POS — R24, 2026-10-31

Negocios40, workspace11 e impresión manual4 describen el nuevo corte: ajuste sólo para una venta frente a cambio permanente de Producto, descarte seguro al salir, vista previa siempre detallada y dos acciones explícitas de impresión. La [nueva ficha de precios](businesses/features/sale-line-price-adjustments.md) se añade como fuente draft/unregistered/approval:null; no se publican escritores de ventas ni impresión IA. La familia local de lectura sales-read/3 mantiene sólo get/list. [Plan94 §33](../../mvp/94-business-point-of-sale-and-product-refactor.md#33-precios-por-partida-salida-del-pos-y-legibilidad--r24-2026-10-31) y [ADR091 propuesto](../../architecture/decisions/ADR-091-manual-sale-line-prices-and-pos-exit.md) separan decisión, implementación y adopción.

Tabla9/12, consulta intacta y encabezados de contraste son presentación sin nuevas capacidades. La [evidencia R24](../../evidence/business-pos-usability-20261031-r24.json) acredita CI/QA,11checks SQL desechables y adopción Client/Server con respaldos. El runtime controlado conserva71fuentes/27exclusiones,44documentos/46fragmentos y153capacidades; renueva cuatro hashes técnicos de trazabilidad y2lecturas sales-read/3, sin nuevos cuerpos o escritores. La autoría local79fuentes/35exclusiones no se despliega. Impresión/teléfono físicos y nueva inferencia real siguen sin calificar. Se preservan los44 cuerpos aprobados y la aprobación explícita previa no se transfiere a estas revisiones. Los apartados R22/R23 inferiores conservan sus cortes históricos.

## Vale y detalle opcional — R22, 2026-10-30

[Plan94 §31](../../mvp/94-business-point-of-sale-and-product-refactor.md#31-vale-y-ticket-con-detalle-opcional--r22-2026-10-30), [workspace10](businesses/features/multi-sale-workspace.md) y [ticket/vale3](businesses/features/manual-sale-ticket-printing.md): vale omite únicamente los productos, ticket los conserva, Mostrar detalle inicia apagado en cada confirmación y gobierna su impresión. Client desplegado/verificado con respaldo, QA ES/EN320–1569 y runtime Server/KB070 preservado. [Evidencia R22](../../evidence/business-pos-receipt-detail-20261030-r22.json) distingue suite global previa al último CSS y verificaciones finales. Fichas draft/unregistered,44aprobadas byte-idénticas; sin herramientas IA, publicación, SQL o impresión física nuevas.

## Acciones POS y Chrome de caja — R21, 2026-10-30

[Plan94 §30](../../mvp/94-business-point-of-sale-and-product-refactor.md#30-acciones-guardadas-filas-de-ventas-y-chrome-de-caja--r21-2026-10-30), [workspace9](businesses/features/multi-sale-workspace.md) y [ticket2](businesses/features/manual-sale-ticket-printing.md): consulta redundante retirada, Anular/Imprimir equivalentes y ventas abiertas en filas. Client desplegado/verificado; acceso Chrome de caja con perfil propio y kiosk-printing preparado. Aceptación física80mm y Opera pendientes, sin driver/registro alterados o impresión realizada. [Evidencia R21](../../evidence/business-pos-followup-20261030-r21.json) distingue globalR01/focales finales, QA, primer rollback y recuperación R02 independiente. Fichas draft/unregistered,44aprobadas intactas, sin autoridad IA o publicación nuevas.

## Ticket manual80mm — R20, 2026-10-30

[Plan94 §29](../../mvp/94-business-point-of-sale-and-product-refactor.md#29-presentación-de-precios-y-ticket-térmico80mm--r20-2026-10-30) y [ficha candidata](businesses/features/manual-sale-ticket-printing.md): vista previa, guardado antes de imprimir y reimpresión con lectura fresca de la venta confirmada. Papel80mm confirmado; Client desplegado/verificado y PDF sintético inspeccionado, impresión física pendiente. La escala incluye texto e imágenes y Colaboradores queda al final. [Evidencia R20](../../evidence/business-pos-ticket-20261030-r01.json). La fuente nueva sólo se registra en autoría local como draft excluido: no añade herramientas, permisos o publicación al Server activo. NodiaAI conserva ventas/reportes de sólo lectura y las44 fichas aprobadas mantienen sus bytes.

## Ventas y reportes de solo lectura — R17, 2026-10-30

La decisión vigente del [plan94 §26](../../mvp/94-business-point-of-sale-and-product-refactor.md#26-nodiaai-ventas-y-reportes-de-solo-lectura--r17-2026-10-30) retira de NodiaAI la preparación y ejecución de ventas: sólo puede consultar y mostrar ventas/reportes autorizados. Conserva el POS manual, la lectura histórica y los registros técnicos del chat. La [ficha candidata](businesses/features/sales-and-reporting-read-only.md) sigue draft/unregistered/approval:null; el contexto aprobado POS5 se limita a «Filtros e informes», sin cambiar sus bytes ni inventar aprobación. La [evidencia R17](../../evidence/nodia-ai-sales-readonly-20261030-r01.json) distingue verificación local, SQL desechable y adopción. Las capacidades de escritura descritas en cortes inferiores son históricas y no restituyen autoridad actual.

## Estudios e Inglés — borrador inicial 2026-10-29

[Propuesta95](../../mvp/95-studies-adaptive-learning.md), [ADR089 propuesto](../../architecture/decisions/ADR-089-versioned-study-plans-and-content.md) y [producto Estudios](studies/README.md): diagnóstico y salto de secciones, planes/material por jornada y lecciones/práctica/repasos. Objetivo cotidiano/tecnológico y pausa con material guardado confirmados; generación por etapas, rúbricas, duración, voz y exportación en discusión. Cuatro fuentes candidatas para validación, todas draft/planned/unregistered y approval:null. Sin nuevas capacidades, bindings, publicación de estas fichas ni inferencia.

## Presentación Markdown y recarga — R08, 2026-10-29

[Plan93 R08](../../mvp/93-nodia-ai-chat-composer-redesign.md), [ficha candidata10](nodia-ai/features/chat-composer-selection.md) y [producto71](nodia-ai/README.md): texto visible del asistente con Markdown y recarga44px a la derecha de la alerta, sin cambiar operaciones/confirmación ni contexto enviado. Usuario/adjuntos revisados/restringido siguen literales; tablas/código accesibles con scroll local, HTML no ejecutable, sin imágenes remotas y enlaces absolutos permitidos. [Evidencia consolidada](../../evidence/nodia-ai-chat-markdown-20261029-r01.json): Client2187/264, tipos/lint/build y QA320–1569px correctos; VM R08 adoptada con173archivos,169assets actuales/46previos, respaldo/fallback y Server/KB/Native preservados. Historial real autenticado muestra Markdown sin nuevos mensajes o confirmaciones. Permiso observado granted, reset autorizado no aplicado al rechazarlo la herramienta; ningún otro permiso modificado ni reconocimiento/captura nuevos. Se conserva dictado del navegador. Draft/unregistered/approval:null, sin bindings ni publicación ni cambios en cuerpos aprobados.

## Título editable en cabecera — VM, 2026-10-29

[Plan93 R04](../../mvp/93-nodia-ai-chat-composer-redesign.md) y [evidencia](../../evidence/nodia-ai-chat-title-20261029-r01.json): lápiz, aceptar/cancelar inline, revisión fijada y borrador conservado ante error. Client2126/260, tipos/lint/build y Edge sintético320–1569px correctos. Entrega172archivos, respaldo Nginx y fallback anterior preservados; sin SQL/inferencias ni reinicios de Server/Native. La ficha candidata revisión6 conserva draft y no se publica.

## Ajustes del chat adoptados en VM — 2026-10-29

[Plan93 R03](../../mvp/93-nodia-ai-chat-composer-redesign.md) y [evidencia](../../evidence/nodia-ai-chat-feedback-20261029-r01.json): avatar de Topbar, actividad temporal en globo, cabecera estable y compositor con Enter/Shift+Enter, menú de adjuntos y gap8px. Client2118/259 y Edge sintético320–1569px correctos;172archivos adoptados con respaldo de configuración/fallback. Server, knowledge y Native preservados, sin nuevas inferencias ni SQL. La ficha candidata sigue draft; proveedor real y teléfono físico no se aceptan por este ajuste.

## Punto de venta de Negocios — prueba natural R08, 2026-10-28

[Plan94 R08](../../mvp/94-business-point-of-sale-and-product-refactor.md) y [evidencia](../../evidence/business-pos-nodia-ai-natural-20261028-r01.json): conexión1/OpenAI Agentic/gpt-6.1-sol/medium con MCP real y consultas naturales de ventas/ranking vacío contrastadas con BD. Propuesta ready1×1200CLP/efectivo/draft para producto9 marcado, sin challenge/ejecución/venta guardada; el humano debe confirmar antes de expires_at. Reportes positivos y reports_run no ejercitados. [Negocios rev25](businesses/README.md) sigue draft/partial/unregistered y approval:null; las44 fichas aprobadas, Server/Client/knowledge b49 permanecen intactos. Cinco sesiones temporales revocadas y runtime quiet. No aceptación de otros proveedores/modos, hardware o UI autenticada. Las secciones R07 e inferiores conservan sus cortes históricos.

## Punto de venta de Negocios — despliegue VM R07, 2026-10-28

[Plan94 R07, sección16](../../mvp/94-business-point-of-sale-and-product-refactor.md#16-adopción-en-vm-r07) y [recibo de adopción](../../evidence/business-pos-vm-adoption-20261028-r01.json): despliegue autorizado y respaldado de Server `/opt/nodia/releases/nodia-server-business-pos-r02` (manifiesto `22f928167d186565cb08fed6eb0572d43263e0a0a424f235aad26e0c7063ef24`) y Client `/opt/nodia/releases/nodia-client-business-pos-20261028-r02` (manifiesto `b2043f5c54117fb3bc2bd38cd71435247e94d2d684a8f7d42af60943f753f7e7`). Knowledge efectivo `b49fde74a53483fad4fe80b8175b36bb7c337415097dd9cfa4349285f9e1e2ea` conserva 158 capacidades, 44 documentos, 46 fragmentos y los 44 cuerpos aprobados. Dos migraciones dejan 34 registros/70 tablas, con las 65 tablas previas y 36 tablas IA preservadas por alcance.

Smoke HTTP real de productos, code/barcode, precio alternativo mayor al normal, borrador, confirmación, anulación y reportes en cero: comprobado; un negocio/dos productos de prueba quedan inactivos. Delivery de estáticos y assets previos del chat verificado; navegador anónimo acredita Login/guard, no POS autenticado. Imagen R02 pasó PUT PNG→JPEG/ready, asociación, metadatos actuales, retirada y eliminación R2 con GET404; URL firmada GET200 y acceso sin firma rechazado sin imagen comprobados. Los tres intentos quedaron sin objeto actual tras la limpieza; tres respaldos cifrados se verificaron y los timers fueron restaurados. El fix multipart tiene cuatro integraciones Nest, compilación Linux y runtime R02 estable30s.

[Negocios rev24](businesses/README.md) permanece draft/partial/unregistered y approval:null. La [ficha POS rev5 aprobada](businesses/features/point-of-sale-and-sales.md) y las otras43 fichas aprobadas conservan bytes; su [autorización específica](../../evidence/business-pos-knowledge-publication-authorization-20261028-r01.json) no se extiende a otros documentos ni a efectos individuales. Los índices locales posteriores no reconstruyen ni despliegan el release compilado R06 más overlay controlado. Inferencia natural por proveedor/modelo/modo y lector físico conservan aceptación pendiente; cada cambio comercial mantiene confirmación humana exacta. Los cortes siguientes son históricos.

### Refinamiento de registro de barcode — Client R02 adoptado

[Plan94](../../mvp/94-business-point-of-sale-and-product-refactor.md#aclaración-de-registro-de-barcode-durante-el-despliegue) y [verificación del sucesor](../../../ops/lab/artifacts/business-pos-deployment-20261028-r01/barcode-client-r02/client-followup-verification.json): Nuevo/Editar producto permite enfocar barcode para escanear/escribir y sustituir el valor actual; el Enter HID no envía ni se propaga. Ayuda ES/EN y guardado explícito, sin escucha global. Barcode sigue opcional/textual e independiente de code; CSV conserva ceros/valores suministrados y omisiones, y permite asignarlo después.

Client R02 adoptado y conciliado en VM sin repetir activación/reload ni reiniciar API/worker/Native:2101pruebas/258 archivos,15focales,tipos/lint/build y Edge sintético320/390/600/1280 correctos; API `/api/v1`. [Delivery HTTP final](../../../ops/lab/artifacts/business-pos-deployment-20261028-r01/barcode-client-r02/client-web-final-readonly.json):172 estáticos/4SPA con hashes exactos, BusinessDetail y ayuda ES/EN actuales,4muestras de fallback R01/chat, health200 y productos/ventas/reportes401 sin JWT, sin429. Refinamiento de interacción existente sin nuevos datos, contratos, permisos, herramientas o fuentes. No altera fichas aprobadas ni reconstruye knowledge; lector/móvil físico e inferencia natural mantienen sus límites.

### Corte R06 anterior al despliegue

[Plan94 R06](../../mvp/94-business-point-of-sale-and-product-refactor.md#15-aprobación-y-publicación-local-r06) y [autorización humana exacta](../../evidence/business-pos-knowledge-publication-authorization-20261028-r01.json): la [ficha POS/ventas rev5](businesses/features/point-of-sale-and-sales.md) está approved/implemented/verified. La aprobación específica permite su publicación; conserva cuerpo y contentHash `148a52fe4478f514b20283f0d6df5ac6db39c1f7340169e0afab5aab9f603a40`. El artefacto se aplicó localmente a siete herramientas de ventas (dos lecturas/cinco preparadores), binding y dos fuentes de informes; `knowledge:check` verifica 158 capacidades, 44 documentos, 46 fragmentos y 25 excluidos.

[Negocios rev22](businesses/README.md) sigue draft/partial/unregistered, approval:null; esta aprobación no se extiende a índices, ADR085 u otras fichas. La publicación local y la [verificación técnica](../../evidence/business-pos-implementation-20261028-r01.json) no acreditan despliegue, migración de la BD objetivo, inferencia real, hardware o disponibilidad por proveedor/modelo/modo. Cada efecto comercial conserva confirmación humana exacta. Plan94 mantiene pendientes la aceptación natural y la adopción/smoke objetivo; los cuerpos aprobados y cortes históricos anteriores se preservan.

### Corte R05 anterior a la aprobación y publicación

[Plan94](../../mvp/94-business-point-of-sale-and-product-refactor.md), [ADR085 propuesto](../../architecture/decisions/ADR-085-business-sales-and-product-availability.md) y [ficha POS/ventas rev5](businesses/features/point-of-sale-and-sales.md): alcance funcional R04 implementado localmente, con contratos/lecturas/preparadores e informes candidatos verificados por alcance. Imagen opcional, code/barcode separados, disponibilidad manual, precio normal/alternativo por flag, CLP, cinco medios informativos y America/Santiago. [Recibo técnico](../../evidence/business-pos-implementation-20261028-r01.json) y [patch de publicación revisable](../../../nodia-server/config/nodia-ai-pos-publication.candidate.json). Ficha draft/implemented/verified, approval:null; siete herramientas y dos fuentes permanecen sin publicar hasta aprobación/binding compilado. [Negocios rev21](businesses/README.md) conserva draft/partial/unregistered. Código y fixtures no acreditan proveedor real, botón humano, hardware o despliegue; aprobaciones/cuerpos publicados anteriores se preservan.

## Mantenimiento del catálogo Codex — 2026-10-28

La [actualización solicitada de modelos](../../features/ai-providers/openai-codex-agentic.md#actualización-del-catálogo-solicitada--2026-10-28) utiliza el descubrimiento de la conexión y su persistencia, conforme a la ficha de [modelos y salud](general-settings/features/ai-models-and-health.md). El tratamiento de un PID desaparecido durante el cierre continúa verificando el grupo completo; conserva los contratos funcionales y de autoridad. No introduce herramientas ni capacidades de modelos, ni modifica o publica fichas aprobadas. La [evidencia de esta ronda](../../evidence/codex-model-catalog-refresh-r01.json) separa regresión sintética, adopción, catálogo real e inferencia/MCP no acreditados por una sincronización.

## API key en el chat: revisiones aprobadas y adopción acotada — 2026-10-27

La [ficha API chat revisión1](nodia-ai/features/api-key-chat-parity.md) y [plan92](../../mvp/92-nodia-ai-api-chat-parity.md) reúnen la ampliación sobre gateway/permisos/confirmación comunes. API1, [seguridad5](general-settings/features/secure-ai-interaction.md), [coordinación18](nodia-ai/features/conversation-coordination.md), [OCR2](nodia-ai/features/invoice-ocr-product-comparison.md), [imágenes4](nodia-ai/features/image-generation.md) y [adjuntos11](nodia-ai/features/attachments-and-voice.md) recibieron [aprobación humana explícita sobre R02](../../evidence/api-chat-knowledge-human-approval-r01.json). Sus frontmatters approved/partial/verified y sus aprobaciones permanecen intactos; se publicaron en el release `184d9c…`, con 43 documentos y 45 fragmentos, según la [entrega verificada](../../evidence/api-chat-verification-final-r01.json). La aceptación real de texto/function calling no califica automáticamente OCR conversacional, audio, generación de imágenes u otros MIME en una selección operacional; cada uno conserva sus gates92. El [informe R02](../../evidence/api-chat-knowledge-review-r02.json) y los [originales byte exactos](../../../ops/lab/artifacts/api-chat-parity-r01/catalog.json) conservan la revisión documental. Los índices padre y [gateway](nodia-ai/features/capability-registry-gateway.md) siguen draft y no se incluyen en esa aprobación. Este ajuste corrige únicamente el estado resumido del índice: no modifica cuerpos aprobados, capacidades, permisos ni reglas. Los cortes inferiores son históricos y conservan sus evidencias originales.

La [ronda posterior OCR/multimedia](../../evidence/api-ocr-media-verification-r01.json) adoptó el fix Server R02/knowledge ad41d3… con las mismas seis fichas aprobadas, sin cambiar sus cuerpos. Distingue turno OCR OpenAI, extracción Gemini con planner sintético, PNG/PDF/WAV aceptados por alcance y bloqueos Gemini400/imagen429. Las acceptances desechables no habilitan conexiones operacionales; tests, publicación documental y disponibilidad real conservan sus recibos propios.

## Retirada Web solicitada el 2026-10-27

[Modos Agentic/API key](general-settings/features/agentic-api-modes.md), [plan90](../../mvp/90-agentic-api-only-web-retirement.md) y [pruebas de proveedor91](../../mvp/91-ai-provider-onboarding-verification.md). Seis fichas con reglas operativas Web se revisan sin aprobarlas automáticamente; sus originales aprobados se conservan en [catálogo privado](../../../ops/lab/artifacts/agentic-api-mode-retirement-r01/catalog.json). Los hechos de evidencias anteriores permanecen intactos.

2026-10-26, corte posterior: [guardado comercial, idempotencia, Stop/conciliación y retención Agentic](../../evidence/nodia-ai-agentic-commercial-cancellation-retention-20261026-r01.json), sobre Source R03/Native R10. Cuatro confirmaciones UI exactas produjeron cuatro efectos sintéticos; comparación de tabla manual, sin otra OCR. [Generación de imágenes](nodia-ai/features/image-generation.md) conserva sus dos recorridos positivos y sigue draft/partial/unregistered, approval:null. La retención observada51ready/HEAD no completa7d/24h; C05/AI41/AI38 y NodiaAI global permanecen abiertos. Los cortes inferiores conservan sus coordenadas históricas.

2026-10-26: [OCR conversacional aprobado](nodia-ai/features/invoice-ocr-product-comparison.md), publicado en [Server R05](../../evidence/nodia-ai-invoice-ocr-known-rejection-server-adoption-20261026-r01.json) y con [P1 nativo4695 adoptado](../../evidence/nodia-ai-antigravity-option-identity-native-adoption-20261026-r02.json), Client4157/nginx9f94/política89 conservados. La [aceptación natural actual Antigravity Low](../../evidence/nodia-ai-antigravity-invoice-ocr-natural-acceptance-20261026-r01.json) verifica proveedor explícito antes de una sola extracción PDF, cuatro ceros/cuatro null, lectura/comparación fresca del mismo resultado y reload byteidéntico; dominio40/esquema y quiet0 conservados. El PNG positivo anterior706 tiene cuatro null y ningún cero en ese oráculo. Products vacío impide acreditar variaciones reales; no hubo guardado comercial. Codex conserva su [aceptación acotada anterior](../../evidence/nodia-ai-invoice-ocr-chat-acceptance-20261026-r01.json).

El NR26 PDF natural anterior quedó incierto en planificación y fue conciliado/ACK sin replay; el control directo del componente positivo no acepta ese chat. High, otras selecciones/MIME/entornos y Web/API no se generalizan. [Core/PG R08](../../evidence/nodia-ai-c05-core-mcp-isolated-acceptance-20261026-r08.json) demuestra un efecto efímero/recibo/idempotencia/cleanup aislados, sin MCP/proveedor/UI real. Guardado y canales seguros conservan confirmación humana; AI36/C05/AI38 globales y los gates temporales/externos siguen abiertos. El producto padre permanece revisión67 draft/partial/unregistered/approval:null; las fichas aprobadas y sus hashes no cambian. Los cortes siguientes son históricos.

Acceso y privacidad2026-10-26: [política89](../../mvp/89-module-access-and-user-data-scope.md), [autorización candidata](nodia-ai/features/module-authorization.md) y [privacidad candidata de Negocios](businesses/features/business-data-privacy.md). Módulos sin bloqueo por acciones; super_admin bypass; datos por propietario/colaborador explícito. [Implementación validada en PostgreSQL y desplegada](../../evidence/module-access-and-user-data-deployment-r01.json). Estas revisiones documentales siguen en revisión: el pin técnico Server2029 conserva los documentos/fragmentos históricos aprobados, sin aprobar ni publicar automáticamente textos nuevos.


Corte anterior posterior a adopcióncf5a,2026-10-25: [metadatos positivos y cohorte detenida en MCP](../../evidence/nodia-ai-c03-cache-metadata-and-mcp-stop-20261025-r01.json). Preflight metadata primer intento positivo; execute3observaciones/1retry sólo metadata,0retries inferencia.1start nativo admitido9e161c28,callbacks0/RPC6/1155events, mcp_result_unknown; CANCEL/reconcile/ACK1completados, terminal acknowledgedtrue/pendingidentityfalse, misma epochcf5a/sinreplay. PNG/PDF/WAV/WebM no intentados; MCP/C03/0/null/UIretry/AI36/38 sin aceptación. Coste/llamadas internas desconocidos; no derivar modalidad o causa por health/modelo/1155events. Root registra diagnóstico terminal antes de nuevas inferencias, sin parar servicios o repetir MCP. La adopción cache/capacidad exitosas, fda151/42 y C03 aprobado3/hash conservan su evidencia y alcance.

Corte anterior de adopción2026-10-25,23:24UTC: [caché parcial validada adoptada](../../evidence/nodia-ai-c03-agentic-status-evidence-cache-adoption-20261025-r01.json): imagencf5a/CID5f77/StartedAt23:24:23.136960345Z, sóloagentic_service.py b20f entre51módulos,20FakeRunner Docker+29guardasLinux correctos. TTL30 original/earliestexpiry/invalidación y presupuesto12/18 intactos; no se cachea elegibilidad final ni se crea proof por health. API239972/worker239973 Server4276 y Client17f/nginx8ea/fda151/42/41tablas+schema/proveedores preservados; backup53f4c6f7 ready7d/cipher1403763B/SHAb6343485, timers restaurados y free4425900032≥guard270540828/reserva268443676. Cero generaciones/efectos/migraciones/restore/replay en adopción, con checks no generativos separados. [Build cache retirado en operación aparte](../../evidence/nodia-ai-unused-build-cache-retirement-20261025-r01.json), sin imágenes/volúmenes/releases borrados; ampliación CANCELADA, mergeAccessDenied pendiente sin causa C03. Nueva cohorte MCP+PNG/PDF/WAV/WebM separada pendiente al corte de adopción, CF652/5f35 histórico; UI retry/C03/0/null y AI36/38 sin aceptación. C03 aprobado3/hash/publicación no cambian. [Recibos y generador](../../../ops/lab/artifacts/c03-agentic-status-evidence-cache-adoption-verification-r01/README.md).

Corte anterior2026-10-25,22:13UTC tras [adopción nativa R02](../../evidence/nodia-ai-c03-agentic-status-timeout-adoption-20261025-r02.json): imagen cf652/contenedor138e361d/StartedAt22:13:11.898521833Z. Sólo `agentic_service.py` a626 cambia entre51módulos para clasificar TimeoutError como agentic_timeout; no se atribuye a ello la causa de todos los fallos históricos de elegibilidad ni se afirma disponibilidad. Build1COPY/29pruebasLinux del operador/7FakeRunner de candidata correctos; fracaso de construcción R01/diagnóstico y catálogos originales conservados. API/worker196756/196757 activos en Server4276; Client17f/nginx8ea/41tablas+schema/proveedores/knowledge fda151/42 preservados. Backup4cabb174 ready/siete días y reserva final271552512≥guard270540828/reserva268443676; timers restaurados, cero generaciones/efectos/migraciones/restore/replay en adopción. **MCP+PNG+PDF+WAV+WebM pendientes en la nueva epoch, cero casos de recalificación ejecutados al corte.** Proofs8320 históricos; UI del retry y C03/0/null aún sin aceptar, AI36/38 abiertos. Helpers de lectura duraderos con SHA/cuerpoquiet intactos; no cambian C03 aprobado3/hash, publicación o permisos. [Paquete y recibos](../../../ops/lab/artifacts/c03-agentic-status-timeout-adoption-verification-r02/README.md).

Corte anterior2026-10-25 tras [adopción real del Client de retry](../../evidence/nodia-ai-c03-attachment-policy-client-adoption-20261025-r01.json): Client17f activo,172 estáticos target/59legacy HTTP/hash/MIME/COOP y108 assets compartidos byteidénticos. R07 retenido con fallback nginx sólo hashed, sin mezclar salidas. Once pruebas Linux root sin skips; dos intentos HTTP de convergencia tras reload, sin repetir CAS/reload/inferencia. Server4276/configuración/epoch Gemini/knowledge fda151/42 exactos, API/worker136500/136501 sin restart, cero SQL/SDK/generación del operador. Capacidad final277995520≥guard275861329/reserva268443676, sin reducir maxdump/retención. La UI autenticada del retry y un PNG nuevo siguen pendientes; la observación de Preferencias en la SPA anterior no prueba cache miss. El texto conservado con panel de adjuntos vacío mantiene causa raíz pendiente. No hay extracción C03 aceptada ni cierre AI36/38 o disponibilidad nueva del proveedor. [Paquete](../../../ops/lab/artifacts/c03-attachment-policy-client-r01/README.md) y [recibos duraderos](../../../ops/lab/artifacts/c03-attachment-policy-client-adoption-verification-r01/README.md); no se cambian fichas aprobadas, publicación ni aprobación.

Corte anterior2026-10-25 al adoptar4276: [conciliación, continuidad y diagnóstico de elegibilidad](../../mvp/82-nodia-ai-ai36-integral-coverage.md#conciliación-continuidad-y-diagnóstico-de-elegibilidad--2026-10-25). [Unknown original conciliado](../../evidence/nodia-ai-c03-reconciliation-20261025-r01.json) sin replay/efectos y [continuidad aditiva real Codex](../../evidence/nodia-ai-additive-continuity-20261025-r01.json) con historial/selección/knowledge fda conservados, tres propuestas expired sin ejecutar; NR-31/32 sólo parcial compatible. [Lectura original alineada](../../evidence/nodia-ai-c03-original-read-fix-adoption-20261025-r01.json), pero [dos nuevos originales PNG/PDF](../../evidence/nodia-ai-c03-originals-eligibility-gate-20261025-r01.json) fallan eligibility_changed antes del segundo dispatch y sin C03 prepare/complete o extracción0/null aceptados. [Diagnóstico seguro4276 adoptado](../../evidence/nodia-ai-c03-eligibility-diagnostic-adoption-20261025-r02.json),146focales capturadas/11casos compiladosLinux/8+6guardasLinux; causa aún indeterminada al adoptar. Publicación fda151/42 y ficha C03 aprobada3/hash exactos, sin knowledge build ni nueva aprobación. Source6ef ya no está en su ruta VM, con [archivo de código recuperable](../../../ops/lab/artifacts/c03-first-fix-recovery-r01/README.md); capacidad de backup recuperada sin reducir retención ni atribuir el retiro del pending no reconsultado. AI-36/C05 y AI-38 abiertos; AI-40 Linux mantiene su cierre propio. Este índice no publica ni aprueba productos completos.

Corte anterior de publicación2026-10-25: [C03 revisión3 aprobado y publicado en VM](../../mvp/82-nodia-ai-ai36-integral-coverage.md#publicación-c03-aprobada-y-adoptada-en-vm--2026-10-25), con [autorización específica](../../evidence/nodia-ai-ai36-c03-publication-authorization-r01.json) y [adopción real](../../evidence/nodia-ai-ai36-c03-VM-publication-r01.json).151 capacidades/302 contratos/42 fragmentos de40 documentos aprobados; knowledge `fda677f49788f6dcfd250660f20a0483695969c23083044edb301052b415aefd`. La sección de análisis usa imagen/PDF original del mensaje actual hasta10MiB y entrega extracción revisable sin registros comerciales. El [primer PDF al traspaso](../../evidence/nodia-ai-c03-handoff-readback-20261025-r01.json) quedó unknown tras selección, sin prepare/complete; su conciliación y ensayos sucesores constan arriba. Se conserva la ficha aprobada3/hash; el producto Negocios continúa draft/unregistered y este índice no lo aprueba ni publica.

Corte anterior2026-10-25: [C05 y contrato privado C03](../../mvp/82-nodia-ai-ai36-integral-coverage.md#continuación-c05-propuestas-reales-csv-y-contrato-privado-c03--2026-10-25): propuestas de tres familias y CSV con Codex sin efectos. [Gemini MCP y cuatro MIME Agentic](../../evidence/nodia-ai-gemini-requalification-20261025-r01.json) verificados en imagen8320; Web falla y queda conciliado/ACK. En ese corte se conservaba publicación150/41 y C03 aún no estaba aprobado/publicado. La adopción del endpoint puro y actualizar un índice no habilitaron el analizador; su aprobación y publicación posteriores constan arriba.

2026-10-25: [aceptación UI Core87](../../mvp/87-core-feedback-module-order-plan.md#aceptación-ui-y-paginado-canónico--2026-10-25), [ficha de orden revisión7](general-settings/features/module-presentation-and-order.md) y producto Ajustes revisión17, ambos draft/partial/unregistered y approval null. Movimientos positivos/sidenav, cruce de página y filtros comprobados con sesión real; paginado Client normalizado a limit. Sin herramientas o publicación nueva. [Recibo y pendientes](../../evidence/core-fx04-live-acceptance-r02.json).

2026-10-25: [arrastre Core87 adoptado como Server DnD R03/Client DnD R02](../../mvp/87-core-feedback-module-order-plan.md#adopción-de-la-ampliación-de-arrastre--2026-10-25) y [ficha revisión6](general-settings/features/module-presentation-and-order.md), producto Ajustes revisión16 draft/partial/unregistered, approval null. Asa antes de ID; Pointer/teclado y before/after atómico conservando ámbito/huecos.171 assets HTTP/SHA/MIME y UI autenticada con dos drops unchanged, sin cambio positivo de orden sobre la BD de uso;60 tablas/orden conservados. [Recibo](../../evidence/core-module-drag-delivery-r01.json). Positivos en SQL aislada/navegador sintético, sin dispositivo físico. Cero migraciones adicionales, inferencias, herramientas o publicaciones nuevas; FX-04 sigue parcial y ninguna ficha aprobada cambia.

Corte vigente AI-40, 2026-10-24: [cierre técnico Linux](../../mvp/86-nodia-ai-ai40-codex-acceptance.md). AI-40 completado técnicamente en la VM Linux local. R08/ClientR04, cuenta real Codex/MCP y matriz por alcance verificados. Las dos variantes finales están cerradas: categoría2 activa/elegible y factura1 de importe0 con PDF real en R2; la UI descarga1894bytes/SHA exactos. La actualización de la misma preferencia se confirma por botón humano, deja un recibo/revisión2 y pasa readback/contextos/recarga con la categoría nueva. Snapshot64mensajes/34runs/51dispatches, cero pendientes; finanzas/configuración/cuatro proofs/servicios conservados. Fixtures retenidos y marcados; respaldo cifrado previo,27 backups sin expirados y journal histórico confirmado. PDF/audio originales permanecen bloqueados para el scope observado; descarga PDF no acredita entrada al modelo. Windows/API/OpenAIWeb/producción, otras cuentas/selecciones y77 candidatos mantienen su alcance separado. AI-36/C05 y AI-38 conservan sus gates; sin aprobación documental ni publicación nuevas.

Ajuste visual solicitado el2026-10-24: [botones contained verificados](../../evidence/nodia-ai-ai40-contained-buttons-r01.json).84 botones text/predeterminados pasan a contained en21 TSX de NodiaAI; seis outlined e IconButton conservados.98 regresiones atómicas existentes, lint/tipos y dos builds reproducibles correctos. Client65c1… adoptado con172 archivos HTTP/SHA/MIME; recarga autenticada conserva chat, selección y dos preferencias. Preferencias/drawer/adjuntos observados en1045×892, oscuro/ES, controles44px y sin scroll horizontal del documento; no prueba móvil ni todos los estados Alert. Sólo presentación: no cambia contexto funcional, contratos, permisos, herramientas ni confirmación. Operador sin SDK/escrituras SQL; no mensajes, confirmaciones o efectos de negocio nuevos desde UI. Backend/configuración/proofs/finanzas conservados; la renovación normal de sesión no se confunde con identidad física de toda la BD. AI-40 sigue parcial.

Corte anterior AI-40: [Helpers, memoria aceptada y conjunto independiente](../../evidence/nodia-ai-ai40-common-tools-validation-r01.json): cuatro intenciones UI/ocho dispatches/18RPC con Codex real; tres helpers leen recibos propios y después dos preferencias aceptadas. R01 caduca sin ejecución; R02 se confirma por botón humano sobre revisión/hash nuevos y produce una ejecución/dos recibos, sin movimiento financiero nuevo. Readback valida los dos recuerdos y sus fingerprints en el run y ambas etapas nativas; ocho terminales/ACK y cierre limpio. SQL38mensajes/20runs/28dispatches/seis adjuntos/dos ejecuciones/tres recibos, dos preferencias y cero pendientes. 116 unidades existentes,17 checks de recibos y11 de readback correctos. Workflow de dos pasos independientes sinbindings; no acepta dataflow dependiente. R07/Client compilado5e30/configuración/proofs/finanzas conservados; relojes/refresh observados sin causa exclusiva ni fix. AI-40 parcial por agregados/relaciones, artefactos, observaciones externas y variantes explícitas; sin aprobación/publicación/cambio45/registry. Producto57/contexto32 draft/unregistered; compactación8/imágenes6 sin cambios.

Corte anterior AI-40: [reversión Client y matriz reconciliada](../../evidence/nodia-ai-ai40-client-roundtrip-validation-r01.json). Reversión Client A→descriptor404→A verificada, un reload por fase,172 assets y API/SHA conservados. Misma pestaña autentica y restaura historial/selección/borrador tras GET fresco; ES/EN/ES y Cancelar sin Aplicar comprobados, borrador retirado sin enviar. Oráculo propio byteidéntico30/16/20/seis adjuntos/un efecto histórico, cero generaciones/confirmaciones/efectos nuevos o pendientes; R07/proofs/PIDs/época actual conservados. Matriz11gates reconciliada e inventario74 contrastado con runtime: cuatro bloques restantes por mecanismo (preferencias/workflows, agregados/filtros, archivos, observaciones IA), más móvil/continuidad de preferencias reales. AI-40 parcial; Windows/API/producción y77candidatos separados, sin aprobación/publicación/checklist nuevos. Producto56/contexto31 draft/unregistered; compactación8/imágenes6 sin cambios.

Corte anterior AI-40: [Client compilado nginx y continuidad](../../evidence/nodia-ai-ai40-compiled-client-nginx-validation-r01.json).172 archivos reproducibles/HTTP/SHA/MIME, SPA/asset404/cache/COOP/API verificados; mismo origen5174 por SSH, Vite/3100 apagados. Sesión renovada e historial/borrador conservados después de drawer/Inicio/volver/reload con GET frescos. SQL/hash/revisión/selección idénticos,30/16/20/6/1/1/efecto1, cero admisiones/generaciones/pendientes. Producto55/contexto30 siguen draft/unregistered; compactación8/imágenes6 intactos. R07/proofs preservados; época actual Gemini registrada sin inferencia nueva. AI-40 parcial por variantes/familias y matriz final de entorno, sin aprobación/publicación nuevas.

Corte anterior AI-40: [instalación y lectura de Reservas](../../evidence/nodia-ai-ai40-reservations-install-validation-r01.json). Un seed compilado R07 registra módulo9 activo y dos traducciones; navegación/asignaciones/dominio conservados. Backup cifrado nuevo restaurado aislado y cuarentena retirada.21 herramientas visibles; una lista UI/worker Codex devuelve0 real frente a SQL, dos dispatches/callbacks, dos ACK/cierre y recarga conservada. SQL30/16/20/6/1/1/efecto1 y cero pendientes, cuatro proofs intactos. START tuvo un check inmediato fallido conservado y estado posterior verificado sin repetición.54 atómicos pasan. Producto54/contexto29 siguen draft/unregistered, compactación8/imágenes6 intactos. No nuevas herramientas, contratos, aprobación o publicación; AI-40 parcial por variantes/familias y entrega Client compilada/entornos.

Corte anterior AI-40: [Core y Reservas](../../evidence/nodia-ai-ai40-core-reservations-validation-r01.json). Lista Core real desde UI/worker Codex: total8 contrastado con SQL, dos dispatches/callbacks, dos ACK y cierre físico; recarga conservada. Reservas bloqueado por módulo ausente/403/discovery vacío pese a21 contratos y tabla; total null/sin COUNT, sin seed ni inferencia de dominio. SQL28/15/18/6/1/1/0pendientes, cuatro proofs conservados y42 atómicos correctos. Producto53/contexto28 siguen draft/unregistered; compactación8/imágenes6 no cambian. AI-40 parcial por instalación/aceptación de Reservas, otras variantes/familias y Client compilado. No aprobación/publicación nuevas.

Corte anterior AI-40: [recuperación real](../../evidence/nodia-ai-ai40-recovery-acceptance-r01.json) verifica cancelación nativa, revocación del módulo con403 y exclusión de cinco consumidores. ACK/cierre/cleanup y SQL operativo intactos; los [fallos previos del harness](../../evidence/nodia-ai-ai40-recovery-harness-validation-r01.json) se conservan sin replay. MCP y tres MIME recalificados con pruebas nuevas y ACK, fixtures R07 reutilizados y sin otra UI/R2. Producto52/contexto27/compactación8/imágenes6 permanecen draft/unregistered; no se aprueba ni publica ninguna capacidad. AI-40 sigue parcial; no UI Stop ni contención O_EXCL directa.

Corte anterior AI-40: R07 incorpora [progreso cero-RPC de compactación](../../evidence/nodia-ai-ai40-compaction-progress-fix-validation-r01.json), [MCP nuevo](../../evidence/nodia-ai-ai40-r07-mcp-qualification-r01.json) y [snapshot literal/reutilización reales](../../evidence/nodia-ai-ai40-r07-compaction-validation-r01.json), con límites de fixture explícitos y ACK/cierre propios. Los [tres MIME nuevos](../../evidence/nodia-ai-ai40-r07-native-images-r01.json) y el [PNG UI→R2→worker→recarga](../../evidence/nodia-ai-ai40-r07-ui-image-validation-r01.json) verifican originales sin interpretación y semántica exacta.26/14/16/6/1/1/0pendientes; MCP preservado. Producto51/contexto26/compactación7/imágenes5 siguen draft/unregistered; ninguna ficha aprobada, binding o capacidad publicada cambia.265 focales/tipos producción/lint pasan; tipos globales fixtures202 errores no verde. AI-40 parcial por gates Linux independientes; consumidor Ajustes/global y ajustes locales pospuestos, Windows/producción/API/candidatos aparte.

Corte anterior AI-40: [compactación R06 incierta](../../evidence/nodia-ai-ai40-compaction-validation-r01.json) tras un único dispatch SQL armado, sin inferencia efectiva completada acreditada ni snapshot/continuidad aceptados. Cierre/ACK, staging vacío y fixture retirado sin replay; causa en investigación offline. MCP y PNG/JPEG/WebP quedan actualmente sin verificar por invalidación legítima. Los [tres positivos nativos R06](../../evidence/nodia-ai-ai40-r06-native-images-r01.json) y las lecturas UI anteriores conservan evidencia histórica.24/13/15/5 y único efecto operativo intactos,0pendientes; siguiente PNG UI preparado pero no iniciado. Contexto25/producto50/compactación6 siguen draft/unregistered; no aprobación, publicación ni modificación de plan45. C40-09 bloqueado; otros gates Linux y bloqueo de módulo Reservas se distinguen de Windows/producción/API/candidatos.

Corte anterior AI-40: [Negocios leído desde UI](../../evidence/nodia-ai-ai40-r06-business-read-validation-r01.json) añade una lista acotada al [GET financiero previo](../../evidence/nodia-ai-ai40-r06-finance-read-validation-r01.json): oráculo SQL estable, dos dispatches/callbacks por turno, terminales/ACK y cero efectos nuevos.24 mensajes/13runs/15dispatches/cinco adjuntos/un efecto histórico, MCP R06 preservado. Reservas tiene tabla pero carece de módulo operativo; destino no autorizado, oráculo null/no COUNT y sin seed. Contexto24/producto49/compactación5 siguen draft/unregistered; no se cambia aprobación o publicación. No es aceptación de todas las familias, compactación, formatos o entrega completa.

Corte anterior AI-40: [R06 adoptado/revertido/re-adoptado](../../evidence/nodia-ai-ai40-r06-selective-delivery-r01.json), [MCP técnico nuevo](../../evidence/nodia-ai-ai40-r06-mcp-qualification-r01.json) y [GET financiero desde UI](../../evidence/nodia-ai-ai40-r06-finance-read-validation-r01.json) positivos en su alcance. Una intención nueva, dos dispatches/callbacks, dos ACK y respuesta contrastada con SQL; marcador/gasto históricos y recarga conservados, cero efectos nuevos. Imágenes actuales sin proof; otras familias, compactación y entrega completa siguen pendientes. Contexto23/producto48/compactación5 permanecen draft/unregistered; no se modifica conocimiento aprobado o publicación.

Corte anterior AI-40: [unknown real conciliado](../../evidence/nodia-ai-ai40-real-unknown-reconciliation-r01.json), [contexto y ejecución](nodia-ai/features/context-execution.md) revisión23, [producto](nodia-ai/README.md) revisión48 y [compactación](nodia-ai/features/long-context-compaction.md) revisión5, todas draft/unregistered. El nuevo turno financiero sólo selecciona capacidades, sin lectura ni respuesta; cierre/ACK administrativo y0pendientes comprobados sin replay. El fallo invalida MCP y tres MIME de imagen actuales; sus positivos previos conservan carácter histórico y requieren reaceptación. [Correcciones selectivas](../../evidence/nodia-ai-ai40-selective-fixes-validation-r01.json) comprobadas por322 pruebas focales/5 archivos, tipado/lint; candidato R06 sin WAV, sin aceptación operativa. No cambia ninguna ficha aprobada, binding o capacidad publicada.

Corte anterior AI-40: [PDF revisado y WAV por separado](../../evidence/nodia-ai-ai40-document-audio-validation-r01.json), [ficha de audio candidata](nodia-ai/features/codex-audio-inputs.md) y [operador real](../../evidence/nodia-ai-ai40-audio-native-probes-r01.json). PDF raw rechazado por el CLI instalado; PDF extraído/revisado completa UI/R2/worker como texto en R05, sin enviar el original. Dos grabaciones WAV distintas terminan con cierre/ACK y staging limpio, sin aceptación semántica, proof de audio o adopción del candidato. El segundo rechazo explícito no demuestra causa ASR ni incompatibilidad global. R05/proofs MCP-imagen conservados;61fuentes/30excluidas,31fragmentos/74capacidades, fichas draft/unregistered y AI-40 parcial. Los [positivos de imágenes](../../evidence/nodia-ai-ai40-ui-image-flow-r01.json) conservan sus recibos históricos.

Continuación AI-40: [Codex en la ficha de contexto y ejecución](nodia-ai/features/context-execution.md#aceptación-acotada-ai-40-en-linux), [especificación86](../../mvp/86-nodia-ai-ai40-codex-acceptance.md) y [validación acotada](../../evidence/nodia-ai-ai40-validation-r02.json). La ficha conserva draft/unregistered; estas pruebas no amplían las capacidades publicadas.

Esta es la ubicación canónica de las explicaciones que permiten a NodiaAI entender los productos de Nodia. Convención establecida por solicitud del usuario el 2026-10-14. Aplica al especificar un producto nuevo, ampliar una funcionalidad o cambiar sus reglas. La incorporación de este estándar no aprueba especificaciones ni implementa su publicación en el chatbot.

Los requisitos aprobados de producto, los ADR y los contratos efectivos del backend mantienen su autoridad. Estas fichas explican su significado y enlazan sus fuentes; no mantienen una segunda copia de DTOs, esquemas o reglas técnicas. Ante diferencias, registrar la discrepancia y resolverla antes de publicar contexto operativo.

## Ubicación y nombres

```text
docs/nodia-ai/knowledge/
  README.md                         # estándar e índice de productos
  _templates/
    product.md                      # copiar al README del producto
    feature.md                      # copiar a una ficha de funcionalidad
  <product-key>/
    README.md                       # propósito, conceptos e índice de funciones
    features/
      <feature-key>.md              # contexto de una capacidad o flujo coherente
```

Usar claves estables ASCII en minúsculas y kebab-case. La identidad documental es `product-key.feature-key`; no es un permiso, un ID de BD ni un nombre de herramienta MCP. En cada ficha registrar por separado los módulos de destino reales según el catálogo/backend. Un producto puede incluir varios módulos con permisos diferentes.

Mantener un archivo por funcionalidad, actualizándolo en lugar de crear copias por fecha o versión. Separar funciones cuando tengan semántica, reglas o evolución independientes; no crear una ficha por cada alias HTTP. La ficha del producto enlaza sus funciones y este índice enlaza cada producto. Las plantillas quedan excluidas de cualquier publicación de contexto.

## Índice de productos y cobertura

Todos los productos/módulos actuales pertenecen al alcance funcional confirmado. [AI-05/51](../../mvp/51-nodia-ai-ai05-product-knowledge.md) entregó inicialmente cuatro productos/27 funcionalidades sin publicar. El registro actual, tras publicación C03 revisión3, contiene63 fuentes explícitas y el manifiesto publica40 documentos,42 fragmentos y151 capacidades;23 documentos quedan excluidos. Los67 contratos iniciales de lectura/referencia conservan su alcance dentro del catálogo ampliado. [Organización del chat](nodia-ai/features/conversation-organization.md) conserva controles humanos y búsqueda autorizada. [Preferencias aceptadas](nodia-ai/features/accepted-preferences.md) y [entrega79](../../mvp/79-nodia-ai-ai33-accepted-preferences.md) describen memoria personal explícita; su publicación posterior conserva preparación y confirmación separadas. Publicación no certifica cada dependencia, capacidad, modo o cuenta ni sustituye el botón humano. Las entregas de cada etapa conservan sus cifras históricas. Ampliar el índice cuando se incorpore otro producto.

| Producto | Carpeta documental elegida | Fuentes de partida | Fichas de contexto |
|---|---|---|---|
| Nodia CV (propuesto) | `nodia-cv/` | [Plan113](../../mvp/113-nodia-cv-implementation-plan.md), [guía UI](../../features/nodia-cv/ui-design.md) y [ADR119 propuesto](../../architecture/decisions/ADR-119-nodia-cv-owned-generation-and-verified-pdf.md) | [Producto](nodia-cv/README.md), [perfiles](nodia-cv/features/profiles.md), [preparación y versiones](nodia-cv/features/tailoring-and-verified-versions.md) y [CV general en demo](nodia-cv/features/tailoring-and-verified-versions.md#cv-general-en-modo-demo). Integración conversacional sin registrar. |
| Nodia DB | `nodia-db/` | [Plan 120](../../mvp/120-nodia-db-migration-plan.md) · [Intercambio con agentes](../../features/nodia-db/intercambio-con-agentes/README.md) | [Producto](nodia-db/README.md), [editor y portabilidad](nodia-db/features/browser-editor.md) y [piloto de intercambio](nodia-db/features/agent-schema-handoff.md). La revisión 17 incorpora el selector de color de Estructura y la visualización de puntos durante el arrastre de relaciones. Fichas en borrador, sin integración NodiaAI. |
| Nodia Ecommerce (propuesto) | `nodia-ecommerce/` | [Plan118](../../mvp/118-nodia-ecommerce-research-plan.md) y [ADR-128 propuesto](../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md) | [Producto](nodia-ecommerce/README.md), [alta y operación](nodia-ecommerce/features/multi-store-operations.md), [catálogo público](nodia-ecommerce/features/storefront-and-publication.md), [compra y pedidos](nodia-ecommerce/features/checkout-orders-and-fulfillment.md) y [evolución](nodia-ecommerce/features/growth-and-extensibility.md). Administración inicial comprobada en el candidato local, integración sin registrar. |
| Noticias, retirado | `news/` | [Plan105 §20](../../mvp/105-on-demand-tech-news.md#20-retiro-de-noticias--2026-12-12) | [Producto](news/README.md), [lectura pública](news/features/on-demand-reading.md) y [conexiones personales](news/features/personal-connections.md) como historial |
| Nodia Teacher en Estudios | `studies/` | [Especificación95](../../mvp/95-studies-adaptive-learning.md), [plan96](../../mvp/96-nodia-teacher-implementation-plan.md), [upgrade101 en revisión](../../mvp/101-nodia-teacher-adaptive-upgrade-plan.md) y [ADR098 propuesto](../../architecture/decisions/ADR-098-teacher-learning-evidence-and-adaptive-progression.md) | [Producto](studies/README.md), cuatro funciones base parciales y seis nuevas planned; fichas draft/unregistered, sin publicación. Evidencia/gates de V1 no acreditan el upgrade |
| Negocios | `businesses/` | [PRD](../../features/businesses/01-prd.md), [inventario de endpoints](../../mvp/39-nodia-ai-current-capabilities-inventory.md), [Caja109](../../mvp/109-business-cash-ledger-plan.md), [Listas110](../../mvp/110-market-shopping-lists-plan.md) | [Producto](businesses/README.md) draft excluido. Secciones de consulta publicadas para [Caja](businesses/features/cash-ledger-and-invoice-expenses.md) y [Listas de Market](businesses/features/market-shopping-lists.md). Las demás lecturas, [preparadores de efectos](businesses/features/confirmed-business-effects.md) y [análisis C03](businesses/features/active-invoice-analysis.md) conservan sus alcances. |
| Finanzas personales | `personal-finance/` | [Contratos](../../mvp/22-personal-finance-contracts.md) | [Producto](personal-finance/README.md) excluido;4 funciones con secciones de lectura y [efecto confirmado](personal-finance/features/confirmed-movement-effect.md) publicados |
| Reservas | `reservations/` | [Especificación](../../mvp/26-rental-reservations-spec.md), [contratos](../../mvp/28-rental-reservations-contracts.md) | [Producto](reservations/README.md) excluido;9 funciones de lectura y secciones publicadas de [configuración](reservations/features/confirmed-configuration.md), [ciclo comercial](reservations/features/confirmed-reservation-lifecycle.md), [dinero](reservations/features/confirmed-money.md) y [ocupación/preparación](reservations/features/confirmed-occupancy-preparation.md) |
| NodiaAI (nuevo producto en implementación) | `nodia-ai/` | [Plan45](../../mvp/45-nodia-ai-implementation-plan.md), [política50](../../mvp/50-nodia-ai-ai04-runtime-policy.md) | [Producto](nodia-ai/README.md) draft excluido; secciones de [coordinación](nodia-ai/features/conversation-coordination.md), [preferencias](nodia-ai/features/accepted-preferences.md) y [adjuntos/voz](nodia-ai/features/attachments-and-voice.md) publicadas; otras fichas conservan estados propios |
| Ajustes Generales | `general-settings/` | [PRD Core](../../mvp/02-prd-v1.md), [contrato IA](../../mvp/ai-provider-feature-contract.md), [inventario](../../mvp/39-nodia-ai-current-capabilities-inventory.md) | [Producto](general-settings/README.md) excluido;7 funciones de lectura y secciones publicadas de [administración](general-settings/features/confirmed-administration.md), [configuración IA](general-settings/features/confirmed-ai-configuration.md) e [interacción segura](general-settings/features/secure-ai-interaction.md) |

Estos nombres organizan documentación y no sustituyen las claves reales de módulos. [El catálogo40](../../mvp/40-nodia-ai-tool-catalog-v1.md) conserva la correspondencia operativa y las excepciones de v1.

## OCR conversacional y comparación de Productos: estado por capa

La [ficha de NodiaAI](nodia-ai/features/invoice-ocr-product-comparison.md) tiene aprobación explícita y publicación propia; el producto padre sigue draft/unregistered. [ADR-080 propuesto](../../architecture/decisions/ADR-080-conversational-invoice-ocr-product-comparison.md) separa planificación terminal/ACK, OCR real, lectura/comparación y guardado por propuesta/botón humanos. El recorrido natural está [adoptado y verificado con Codex en el alcance superior](../../evidence/nodia-ai-invoice-ocr-chat-acceptance-20261026-r01.json); el guardado y los otros modos/MIME conservan gates separados. No se modifican la aprobación ni los hashes históricos de C03 revisión3. La aprobación de esta función no aprueba automáticamente NodiaAI completo ni permite escrituras comerciales sin confirmación humana.

## Contenido obligatorio

Desde [AI-06/52](../../mvp/52-nodia-ai-ai06-knowledge-publication-contract.md), los metadatos canónicos se escriben **sólo en frontmatter JSON estricto** entre delimitadores `---`; retirar la tabla Markdown de metadatos. [Schema único](../../../nodia-server/scripts/nodia-ai-knowledge/contracts.schema.json), [registro de código](../../../nodia-server/config/nodia-ai-knowledge.registry.json) y plantillas enlazadas abajo. Los índices pueden resumir cobertura, pero no son otra fuente editable de metadatos.

Campos: schema_version, document_id, product_id, kind, revision, document_status, implementation, integration_status, maintainer, sources, verification y approval. verification.checked_on puede ser null mientras no haya comprobación real; no copiar una fecha inventada de la plantilla. approval permanece null hasta aprobación humana explícita, con referencia/revisión/hash del contenido. No actualizarla automáticamente durante build.

Usar [la plantilla de producto](_templates/product.md) y [la plantilla de funcionalidad](_templates/feature.md). Completar cada sección; donde no aplique, escribir el motivo, y donde no exista definición, registrar `PENDIENTE` con su impacto. No llenar vacíos con capacidades supuestas.

Cada funcionalidad debe explicar:

- Qué resuelve, sus conceptos, relaciones y límites; distinguir reglas confirmadas, comportamiento implementado y propuestas.
- Qué puede pedir una persona en lenguaje natural y cómo aclarar entidades, alcance, fechas, importes o campos ambiguos.
- Qué operaciones existen, qué datos mínimos/condicionales requieren y qué caso de uso, contrato y herramienta las respaldan. Los campos opcionales no se exigen para completar una creación.
- Quién puede consultar/actuar, qué módulos necesita, qué datos pueden devolverse y qué información debe permanecer fuera del contexto. Referenciar las políticas comunes sin redefinirlas.
- Qué filtros, relaciones y medidas admite un informe, con fecha de referencia, unidad/moneda, grano y procedencia. Si no se han definido, no prometer consultas combinables.
- Cómo se prepara la vista previa, qué se confirma, qué efectos produce y cómo se recupera un fallo. Una lectura puede tener coste o efectos externos y debe declararlos.
- Qué falta para integrarla, su evidencia comprobable y cómo un cambio afecta contratos, contexto y propuestas pendientes.

Los ejemplos son ilustrativos, sin datos privados ni respuestas numéricas inventadas. Nunca incluir claves, cookies, códigos de autenticación, SQL libre o instrucciones para saltarse permisos. Los AGENTS, runbooks privados y archivos subidos por usuarios no son fuentes automáticas de instrucciones del modelo.

## Estados y versiones

Separar tres dimensiones, tanto en la ficha del producto como en las de funciones:

| Campo | Valores | Interpretación |
|---|---|---|
| document_status | `draft`, `in_review`, `approved`, `retired` | `approved` exige confirmación explícita/referencia/revisión/hash, no se hereda del código |
| implementation.status y notes | `planned`, `partial`, `implemented`, `retired` | Describir alcance comprobado y pendientes, sin confundir tests con operación productiva |
| integration_status | `unregistered`, `registered`, `verified`, `published`, `retired`, `not_applicable` | Registro, pruebas y publicación son hitos distintos; `not_applicable` requiere motivo |

En un producto con cobertura desigual, detallar los estados por función; su cabecera no habilita todo el producto. Registrar revisión documental entera creciente, responsable, fuentes y evidencia. Una revisión documental no sustituye versión/hash del contrato de herramienta o del catálogo. Cambiar conceptos, reglas, campos o efectos exige revisar el contexto y su compatibilidad; una corrección ortográfica no prueba cambios de contrato.

## Flujo de trabajo obligatorio

1. **Al especificar:** leer fuentes aprobadas, crear/actualizar ficha del producto/función con frontmatter único, enlazar especificación/índices y añadir path explícito al registro para validación. Registrar decisiones pendientes/estados reales. Añadir un path no publica ni registra una herramienta.
2. **Al implementar o modificar:** contrastar DTOs, entidades, casos de uso y autorización; actualizar el contexto conforme al resultado real. Declarar herramientas/filtros/medidas requeridos y tareas de integración. No presentar un endpoint nuevo como una herramienta publicada.
3. **Al integrar NodiaAI:** actualizar registro, esquemas/proyecciones estrictos y referencias de contexto; comprobar permisos, paridad, vista previa/confirmación y recuperación donde corresponda. Registrar evidencia por adaptador/modo, sin inferir capacidades por nombre de modelo. Aplicar [contratos41](../../mvp/41-nodia-ai-v1-contracts.md) y [arquitectura43](../../mvp/43-nodia-ai-execution-architecture.md).
4. **Al publicar:** ejecutar knowledge:check/build del Server conforme52. Sólo emitir bindings de documentos aprobados/verificados ligados a capacidades efectivamente publicadas, con revisiones/hashes/schemas/módulos compatibles. Corte vigente C03:63fuentes,40documentos aprobados publicados,23excluidos,151capacidades y42bindings/fragmentos explícitos; las cifras de54fichas/67lecturas/27bindings pertenecen a entregas anteriores. Los resúmenes y las funcionalidades adicionales aún no publicadas conservan sus estados documentados. AI-07/08 incorporan política compartida, transversalidad y barreras; AI-12 carga fragmentos autorizados desde assets compilados. AI-14 implementa registro/gateway; AI-15 publica las lecturas y las ampliaciones C05/C03 conservan evidencia y aceptación propias. No explorar la carpeta por conversación ni publicar borradores porque el runtime ya funcione.
5. **Al evolucionar o retirar:** actualizar estados, índices y registro. Preservar la versión del turno en curso, invalidar propuestas incompatibles y permitir descubrimiento en el siguiente turno; manejar recibos bajo la política de conservación vigente sin repetir efectos. [AI-04/50](../../mvp/50-nodia-ai-ai04-runtime-policy.md) no crea un archivo perpetuo: resueltos se eliminan con chat, sólo pendientes mínimos hasta cerrar.

Una función exclusivamente visual se evalúa en la ficha existente: si no cambia conceptos, operaciones ni interpretación de resultados, registrar que no afecta el contexto y el motivo. No exige una herramienta ni una ficha nueva para cada ajuste de estilo. Una función fuera de la paridad v1, como bulk/import, se documenta con su exclusión y no se publica por añadir el archivo.

## Comprobación de entrega

- [ ] Especificación, ficha del producto, ficha de función e índices enlazados y sin duplicar fuentes normativas.
- [ ] Reglas, mínimos obligatorios, dudas y ejemplos contrastados; propuestas y pendientes señalados.
- [ ] Módulos, autoridad, operaciones, resultados e informes trazados a fuentes reales o identificados como pendientes.
- [ ] Estados y revisiones correctos; ninguna aprobación, disponibilidad o evidencia inventada.
- [ ] Integración y regresiones necesarias registradas; cambios incompatibles y retiro tratados.
- [ ] Enlaces comprobados; sin secretos ni datos privados en las fichas.

## Historial de entregas y límites por etapa

AI-05 completa 4 productos/27 funcionalidades; AI-06 migra36 fichas a frontmatter y añade [la función de publicación](nodia-ai/features/knowledge-publication.md). AI-07 añade [módulo/autorización](nodia-ai/features/module-authorization.md), alcanzando entonces38 fichas draft/unregistered, incluyendo las del propio NodiaAI. Contrato/compilador de build implementados en [52](../../mvp/52-nodia-ai-ai06-knowledge-publication-contract.md), con [validación](../../evidence/nodia-ai-ai06-knowledge-publication-validation.json) y manifiesto vacío. El registro identifica la ruta NodiaAI; su existencia/actividad y permisos se validan en cada BD. Las plantillas están excluidas. AI-08/12 incorporan barreras y carga selectiva; ningún Markdown habilita operaciones por sí solo.

AI-08 añade [autoridad compartida](nodia-ai/features/shared-authority.md) y actualiza fichas afectadas. Corpus39 draft/unregistered; cero capacidades publicadas. Estado y límites en[54](../../mvp/54-nodia-ai-ai08-transversal-authority.md).

AI-09 añade [persistencia de conversación](nodia-ai/features/conversation-persistence.md): corpus40 draft/unregistered, sin contenido/capacidades publicados. [Entrega55](../../mvp/55-nodia-ai-ai09-conversation-persistence.md), con11 tablas M1 y contratos internos; admisión/runtime pendientes.

AI-10 añade [admisión/retención](nodia-ai/features/chat-admission-retention.md); AI-11/12 implementan [worker](nodia-ai/features/durable-worker.md) y [contexto/pipeline](nodia-ai/features/context-execution.md), con worker Agentic independiente, delegación Web→Agentic y cancelación/conciliación SQL comprobados con Gemini real en VM. Al cierre de AI-11/12 había 43 fichas draft/unregistered, cero documentos/fragmentos/herramientas de negocio publicados. [56](../../mvp/56-nodia-ai-ai10-admission-retention.md), [57](../../mvp/57-nodia-ai-ai11-durable-worker.md), [58](../../mvp/58-nodia-ai-ai12-context-execution.md) y [evidencia real](../../evidence/nodia-ai-ai11-ai12-live-validation.json) distinguen integración técnica, aprobación documental y aceptación productiva. El backend carga assets compilados y filtra por autoridad; no explora Markdown o BD por conversación. En esa entrega, la UI AI-13 y el registro AI-14 seguían pendientes. Las actualizaciones posteriores se registran debajo; los gates de despliegue/conservación mantienen su alcance independiente. Sin cambios visuales en la entrega AI-11/12.

AI-14 implementa [registro de capacidades y ToolGateway](nodia-ai/features/capability-registry-gateway.md), con tres ayudantes técnicos y tres rutas GET compartidas entre HTTP/MCP. [Entrega60](../../mvp/60-nodia-ai-ai14-capability-registry.md): 44 fichas draft/unregistered; cero documentos/fragmentos/familias reales publicados. No se aprueba ni habilita una ficha por añadir su path al registro. Al cierre de AI-14, el transporte admitía 32 herramientas / 64 KiB; su evolución verificada aparece en AI-15.

[AI-15/61](../../mvp/61-nodia-ai-ai15-product-reads.md) publica67 contratos:59 lecturas SQL, cinco observaciones externas y tres referencias privadas de archivos/exportación. El contexto compilado selecciona27 fragmentos de las fichas funcionales; las otras17 fichas quedan excluidas y no hay escrituras publicadas. El catálogo completo de72 herramientas conserva128 KiB de metadatos y64 KiB de argumentos/resultados. Gemini real completó SQL multifamilia y referencias/CSV; las observaciones externas y el siguiente turno Web conservan resultados parciales/unknown y no se reenvían. R2 no configurado devuelve503 y mantiene abierto invoice_binary_download_r2_real. Las fichas explican disponibilidad, autenticación y cuotas desconocidas sin inventarlas; aprobación de contexto no garantiza que toda inferencia produzca una llamada válida. Nuevas ampliaciones requieren revisar límites o selección explícita; no hay invocador genérico ni SQL libre.

AI-16 añade [observación/navegación62](../../mvp/62-nodia-ai-ai16-observation-navigation.md) a la [ficha de coordinación](nodia-ai/features/conversation-coordination.md), todavía draft/unregistered. Reutiliza eventos M1, resultados exactos y autoridad actual; no publica una ficha ni amplía herramientas por documentarla. QA de escritorio/móvil sintética y evidencia SQL/proveedor real se separan en la entrega.

Entrega de confirmación AI-18: [64](../../mvp/64-nodia-ai-ai18-human-confirmation.md) y [coordinación](nodia-ai/features/conversation-coordination.md) documentan canal humano, edición registrada y admisión condicionada; NodiaAI sigue draft/unregistered y no se amplía el release de67 lecturas/27 fragmentos.

Entrega financiera AI-19: [65](../../mvp/65-nodia-ai-ai19-financial-effect.md) y [ficha de efecto confirmado](personal-finance/features/confirmed-movement-effect.md), draft/unregistered. El registro incorpora45 fuentes y excluye18 documentos; conserva las67 lecturas y27 fragmentos autorizados.


Entrega de recuperación AI-20: [66](../../mvp/66-nodia-ai-ai20-execution-recovery.md), con worker de efecto financiero local, cancelación y resume humanos, receipt histórico y purga de pendientes resueltos. Actualiza cinco fichas draft existentes sin añadir fuentes ni aprobar/publicar fragmentos; se conservan45 fuentes,18 excluidas y67 capacidades/27 fragmentos publicados.


AI-22 añade [efectos confirmados de Negocios](businesses/features/confirmed-business-effects.md), draft/unregistered, con catorce puertos internos sin publicación MCP. El registro pasa a46 fuentes y19 documentos excluidos; las67 lecturas/referencias y27 fragmentos conservan su publicación. Las siete fichas aprobadas de lectura de Negocios mantienen sus cuerpos. [Entrega68](../../mvp/68-nodia-ai-ai22-business-operations.md) distingue metadatos de factura, referencias/CSV existentes, nuevo upload/promoción pendiente de AI-32 y gate R2 binario real. Verificación final de la etapa pendiente de consolidar; no aprobación documental automática.

AI-23 actualiza el [producto NodiaAI](nodia-ai/README.md) y la [coordinación](nodia-ai/features/conversation-coordination.md), todavía draft/unregistered: conjuntos secuenciales de hasta ocho borradores, primer binding proveedor→contacto, efectos parciales conservados y corrección pendiente con nuevo botón. [Entrega69](../../mvp/69-nodia-ai-ai23-dependent-workflows.md) y [ADR-050 propuesto](../../architecture/decisions/ADR-050-nodia-ai-dependent-workflows.md) separan contrato, implementación y evidencia en curso. No hay nueva sourcepath ni aprobación/publicación de escrituras; se conservan46 fuentes,19 excluidas,67 capacidades y27 fragmentos publicados.

AI-24 añadió [configuración confirmada de Reservas](reservations/features/confirmed-configuration.md) y actualizó su [resumen draft](reservations/README.md): seis puertos internos de casas, colaboradores y políticas, revisión exacta y recibos nativos. [Entrega70](../../mvp/70-nodia-ai-ai24-rental-configuration.md) separa implementación/verificación de laboratorio y publicación. La ficha permanece draft/unregistered y registrada por path explícito para validación; las nueve fichas aprobadas de lectura de Reservas mantienen sus cuerpos. Ese build comprobó47 fuentes/20 excluidas y conservó67 lecturas/referencias/27 fragmentos publicados; el pin sólo incorporó la revisión del registro y release. No aprobación automática ni escrituras Gemini acreditadas.

AI-25 añade [ciclo comercial de Reservas](reservations/features/confirmed-reservation-lifecycle.md), con borradores, edición y transiciones bajo reglas nativas. [Entrega71](../../mvp/71-nodia-ai-ai25-rental-reservation-lifecycle.md) registra seis puertos internos verificados en laboratorio privado; disponibilidad sigue siendo lectura sin hold y cancelación no paga la devolución. Ese build verificó48 fuentes/21 excluidas; las nueve fichas aprobadas de Reservas y las67 capacidades/27 fragmentos publicados conservan su alcance. Las escrituras siguen sin publicación MCP; la nueva ficha permanece draft/unregistered y approval null.


AI-26 añade [dinero confirmado](reservations/features/confirmed-money.md) y [bloqueos/preparación](reservations/features/confirmed-occupancy-preparation.md), conforme [72](../../mvp/72-nodia-ai-ai26-rental-money-occupancy-preparation.md). Diez puertos internos en implementación; corpus objetivo50 fuentes/23 excluidas y67 capacidades/27 fragmentos conservados. Fichas draft/unregistered y approval null, sin publicación MCP ni escritura Gemini acreditada.


AI-29 añade [interacción segura IA](general-settings/features/secure-ai-interaction.md), draft/unregistered, con [contrato75](../../mvp/75-nodia-ai-ai29-secure-human-flows.md) y [ADR-053 propuesto](../../architecture/decisions/ADR-053-nodia-ai-secure-human-interaction.md). Ocho preparadores internos, canal humano y pausa sin lease; validación y aceptación externas separadas. El registro incorpora una fuente draft; no publica herramientas ni modifica aprobaciones.


AI-30 añade [fuentes e informes restringidos](nodia-ai/features/restricted-reports.md), draft/unregistered: once fuentes y motor SQL interno, sin tabla analítica ni informes MCP publicados. [Entrega76](../../mvp/76-nodia-ai-ai30-restricted-reports.md) separa implementación, verificación y alcance pendiente de AI-31.

AI-32 añade la ficha [adjuntos y notas de voz](nodia-ai/features/attachments-and-voice.md):55 fuentes,28 excluidas y27 funcionalidades/fragmentos aprobados intactos. [Entrega78](../../mvp/78-nodia-ai-ai32-attachments-voice.md) distingue implementación, copia a factura y evidencia por modo. Sólo cambian el path del borrador y la procedencia del adaptador en el release; no se publica este borrador ni nuevas herramientas de negocio.

AI-32-R01 actualiza las fichas draft de [producto](nodia-ai/README.md) y [adjuntos/voz](nodia-ai/features/attachments-and-voice.md) con la [revalidación vigente](../../evidence/nodia-ai-ai32-r01-validation.json): imagen/PDF en Web y Agentic; audio español y archivo+MCP sintético de lectura en Agentic. Audio Web, R2 real, micrófono físico y traslado legacy siguen pendientes. Sin fuentes/bindings nuevos ni aprobación:55 fuentes/28 excluidas,67 lecturas/27 fragmentos publicados conservados.

AI-32-R02 actualiza las fichas draft de [adjuntos/voz](nodia-ai/features/attachments-and-voice.md), [producto NodiaAI](nodia-ai/README.md) y [efectos de Negocios](businesses/features/confirmed-business-effects.md): evidencia por MIME, audio WAV Web verificado y traslado legacy con SQL real/storage sintético. [Delta R02](../../evidence/nodia-ai-ai32-r02-knowledge-delta.json):55 fuentes/28 excluidas,67 lecturas/27 fragmentos y registry intactos; sólo cambia procedencia técnica de dos documentos aprobados, no su contenido ni aprobación. R2/micrófono físico y audio Web comprimido siguen pendientes.

AI-32-R03 conserva55 fichas/28 excluidas y67 lecturas/27 fragmentos publicados. Actualiza sólo borradores propios: preservación de entidades Web y diagnóstico por fase, verificados en [entrega78](../../mvp/78-nodia-ai-ai32-attachments-voice.md#revalidación-ai-32-r03--entidades-html-y-diagnóstico-por-fase). Web PNG/PDF/WAV y Agentic PNG/PDF/WebM comprobados; WebM/Ogg Web, R2 real y micrófono físico pendientes. No aprueba documentos ni publica herramientas.

AI-32-R04 verifica WebM/Ogg Web con dos frases, metadata explícita de audio y originales intactos; conserva PNG/PDF/WAV, Agentic PNG/PDF/WebM y archivo+MCP. [Entrega78](../../mvp/78-nodia-ai-ai32-attachments-voice.md#revalidación-ai-32-r04--clasificación-explícita-del-audio-web) cierra esos gates de formato, con R2 real/micrófono físico/aceptación productiva pendientes.55 fichas/28 excluidas y67 lecturas/27 fragmentos publicados conservados; cambios sólo en borradores propios, sin aprobación ni publicación de herramientas.

## Revalidación AI-32-R05

[Entrega78](../../mvp/78-nodia-ai-ai32-attachments-voice.md#revalidación-ai-32-r05--r2-micrófono-y-contención-del-compositor) verifica R2, grabación física y lectura Web desde la app, descarga privada y recarga; corrige contención del formulario y captura durante consultas del historial. Se actualizan sólo borradores de producto y adjuntos/voz, sin aprobación o nuevos bindings. El ajuste visual no cambia permisos, herramientas ni semántica. Corpus55/28 y67 lecturas/27 fragmentos conservados; purga/promoción cloud y aceptación productiva separados.

## Revalidación AI-32-R06

[Entrega78](../../mvp/78-nodia-ai-ai32-attachments-voice.md#revalidación-ai-32-r06--purga-y-copias-de-factura-con-r2-real) verifica purga y copia/traslado de facturas con R2 real, SQL desechable e inspector real. Se actualizan sólo borradores NodiaAI de producto/adjuntos y efectos confirmados de Negocios, manteniendo approval null y unregistered. No cambian contratos, permisos o bindings:55 fuentes/28 excluidas y67 lecturas/27 fragmentos conservados. Aceptación productiva, preparación MCP y descarga nativa de factura se distinguen de esta prueba.

## Revalidación técnica AI-32-R07

R07 cierra técnicamente AI-32 en laboratorio: cuatro casos nuevos de lifecycle del inspector correctos Windows/Linux; diez checks SQL/R2 sobre PUT posterior al commit de expiración y janitor en PID distinto, sin modificar ventana70s. Un PUT/un DELETE y GET404 en cota superior real70.01s; nueve guardas offline. Falla inicial de montaje DI del arnés antes de PUT preservada, corregida sólo en pruebas. Sin código/configuración/migraciones/inferencias de aplicación nuevos; base y objeto sintéticos retirados, chat R05 intacto. No prueba SLA/producción ni publica MCP. [Entrega78](../../mvp/78-nodia-ai-ai32-attachments-voice.md#revalidación-ai-32-r07--aceptación-técnica-y-recuperación-tras-put-tardío) y [consolidado R07](../../evidence/nodia-ai-ai32-r07-validation.json). Fichas y ADR conservan sus aprobaciones previas; el build de conocimiento no publica borradores.


AI-34 añade la ficha draft de [contexto largo y compactación](nodia-ai/features/long-context-compaction.md), con [entrega80](../../mvp/80-nodia-ai-ai34-long-context-compaction.md). Añadir contexto documental no publica herramientas ni aprueba fichas.


## Ampliación de alcance: Codex Agentic en NodiaAI

Solicitud del 2026-10-18: [AI-39/40](../../mvp/45-nodia-ai-implementation-plan.md#e11--codex-agentic-en-nodiaai) extienden el plan a 40 tareas. Se actualizan la ficha de [ejecución conversacional](nodia-ai/features/context-execution.md#extensión-planificada-codex-ai-3940) y su producto, manteniendo draft/unregistered. Se reutilizan las fichas existentes: no se agregan paths, bindings o herramientas al registro de 58 fuentes. La base Codex de sesión/OCR no acredita chat/MCP; los nuevos adaptadores, interfaz y aceptación permanecen planificados.


AI36-C01 actualiza las fichas draft de [producto NodiaAI](nodia-ai/README.md), [registro/gateway](nodia-ai/features/capability-registry-gateway.md) y [coordinación](nodia-ai/features/conversation-coordination.md): 73 contratos MCP cerrados y adaptadores candidatos con validación nativa y botón humano independiente. [Entrega82](../../mvp/82-nodia-ai-ai36-integral-coverage.md) y [evidencia C01](../../evidence/nodia-ai-ai36-c01-validation.json) separan compilación, pruebas PostgreSQL desechables y publicación pendiente. No se añaden paths ni aprobaciones:58 fuentes,31 excluidas,67 lecturas/27 fragmentos conservados. AI-36 sigue abierto por C02..C04 y los gates de publicación/aceptación.


AI36-C02 actualiza fichas draft existentes de [NodiaAI](nodia-ai/README.md), su [registro/gateway](nodia-ai/features/capability-registry-gateway.md) y [coordinación](nodia-ai/features/conversation-coordination.md), más [Ajustes Generales](general-settings/README.md) e [interacción segura](general-settings/features/secure-ai-interaction.md). Cuatro contratos MCP candidatos completan la preparación de claves/login/logout propio, conservando canal humano y publicación pendiente. [Entrega82](../../mvp/82-nodia-ai-ai36-integral-coverage.md) y [evidencia C02](../../evidence/nodia-ai-ai36-c02-validation.json) distinguen contratos, SQL aislado y cuenta real. No se añaden paths/aprobaciones:58 fuentes,31 excluidas,67 lecturas/27 fragmentos.


AI36-C03 añade la ficha draft de [análisis de factura en generación activa](businesses/features/active-invoice-analysis.md) al registro explícito:59 fuentes/32 excluidas,67 lecturas y27 fragmentos publicados conservados. El nuevo path cambia la procedencia/release compilada; no publica el analizador. [Entrega82](../../mvp/82-nodia-ai-ai36-integral-coverage.md) y [evidencia C03](../../evidence/nodia-ai-ai36-c03-validation.json) separan parser puro, gateway, SQL aislado y aceptación real pendiente.


AI36-C04 actualiza las fichas draft de [registro/gateway](nodia-ai/features/capability-registry-gateway.md), [coordinación](nodia-ai/features/conversation-coordination.md), [adjuntos](nodia-ai/features/attachments-and-voice.md), [preferencias](nodia-ai/features/accepted-preferences.md) y su producto. Seis ayudantes candidatos cerrados, sin nuevos paths/bindings o aprobación.59 fuentes/32 excluidas,67 lecturas/27 fragmentos conservados; cambia la huella del schema de publicación por admitir las dos clases de preparación previstas, sin publicar herramientas. [Entrega82](../../mvp/82-nodia-ai-ai36-integral-coverage.md#continuación-ai36-c04--seis-ayudantes-comunes) y [evidencia C04](../../evidence/nodia-ai-ai36-c04-validation.json) distinguen runtime/SQL sintético y aceptación real pendiente.

Continuación AI-40,2026-10-23: [texto sin enviar](nodia-ai/features/conversation-organization.md) y [ficha candidata de imágenes Codex](nodia-ai/features/codex-image-inputs.md), ambas draft/unregistered. La ficha aprobada de adjuntos y los31fragmentos/74capacidades conservan su alcance. El índice explícito valida60fuentes/29excluidas; ninguna modalidad se habilita por documentación. Evidencia y pendientes en[86](../../mvp/86-nodia-ai-ai40-codex-acceptance.md). No hubo cambio visual/layout: se preservan tema, controles y contratos responsive existentes.

Continuación AI-40 del2026-10-23: [borrador en navegador y PNG/JPEG/WebP nativos](../../mvp/86-nodia-ai-ai40-codex-acceptance.md#aceptación-2026-10-23--borrador-en-navegador-e-imágenes-codex-reales). Corpus60fuentes/29excluidas,31fragmentos/74capacidades conservados. Fichas actualizadas draft/unregistered; formatos acreditados sólo en candidato aislado, sin adopción/publicación.


## UI conversacional y dictado del navegador — R07, 2026-10-29

[Plan93 R07](../../mvp/93-nodia-ai-chat-composer-redesign.md) y [ficha candidata revisión9](nodia-ai/features/chat-composer-selection.md): micrófono a texto editable mediante el navegador, cuyo posible servicio remoto eligió expresamente el usuario; sin adjunto ni autoenvío, con actividad Web Audio y reproducción de audio manual/histórico autorizado. [Evidencia](../../evidence/nodia-ai-voice-dictation-20261029-r01.json): código local y 22 pruebas sintéticas del hook; Edge156 network/Chrome156 no-speech con start() exacto y text:null, sin transcripción real validada. Client2166/263, tipos/lint/build y QA sintético320–1569px correctos; VM R07 estática adoptada,172archivos/168assets actuales/46previos con respaldo/fallback y Server/KB/Native preservados. ASR real y UI autenticada siguen pendientes. [ADR086](../../architecture/decisions/ADR-086-browser-dictation-and-authorized-audio-preview.md) sigue propuesto; ficha draft/unregistered, approval:null y sin publicación. Los despliegues de UI anteriores conservan sus alcances fechados.

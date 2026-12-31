---
{
  "schema_version": 1,
  "document_id": "nodia-cv",
  "product_id": "nodia-cv",
  "kind": "product",
  "revision": 19,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "El candidato local incorpora ES/EN, edición y sincronización de CV, y publicación por enlace. La lectura por enlace requiere publicación vigente y acceso del titular al módulo. Las verificaciones productivas anteriores cubrieron generación para oferta y reapertura del PDF original."
  },
  "integration_status": "unregistered",
  "maintainer": "Nodia",
  "sources": [
    {
      "path": "docs/mvp/113-nodia-cv-implementation-plan.md",
      "kind": "specification"
    },
    {
      "path": "docs/mvp/123-nodia-cv-linkedin-content-plan.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-cv/ui-design.md",
      "kind": "specification"
    },
    {
      "path": "docs/architecture/decisions/ADR-119-nodia-cv-owned-generation-and-verified-pdf.md",
      "kind": "specification"
    },
    {
      "path": "docs/architecture/decisions/ADR-131-localized-and-public-nodia-cv.md",
      "kind": "specification"
    },
    {
      "path": "docs/mvp/89-module-access-and-user-data-scope.md",
      "kind": "specification"
    }
  ],
  "verification": {
    "checked_on": "2026-12-13",
    "evidence_paths": ["docs/evidence/nodia-cv-multilingual-local-20261210.md", "docs/evidence/nodia-cv-pdf-spike-20261124.md", "docs/evidence/nodia-cv-api-key-vm-20261124.md", "docs/evidence/nodia-cv-generation-ui-20261124.md", "docs/evidence/nodia-cv-pdf-versions-20261124.md", "docs/evidence/nodia-cv-pilot-vm-and-ats-20261124.md", "docs/mvp/113-nodia-cv-implementation-plan.md", "docs/evidence/nodia-cv-first-use-production-20261126.md", "nodia-server/test/nodia-cv-pdf-versions.integration.mjs"],
    "notes": "El laboratorio comprobó perfiles, CV guardados y enlace público bilingüe en el navegador de GPT. La generación y edición de oferta se probaron con transporte controlado."
  },
  "approval": null
}
---

# Nodia CV — contexto de producto para NodiaAI

## Propósito y alcance

Nodia CV permite organizar la trayectoria profesional en perfiles y preparar
un **CV general** desde los datos guardados o un **CV para oferta** adaptado
al texto de una vacante con IA. Ambos flujos permiten revisar el documento
y decidir si guardar una versión. El
alcance está descrito en el [Plan113](../../../mvp/113-nodia-cv-implementation-plan.md)
y la [guía UI](../../../features/nodia-cv/ui-design.md).

Las tres secciones son **Perfiles**, **Generar CV** y **CV
guardados**. La versión guardada conserva una copia de los datos del CV y el
vínculo al PDF exacto que se revisó. Las versiones adaptadas conservan
también el análisis de requisitos y su evidencia de esa misma revisión.
**Editar CV** en **CV guardados** abre la misma versión en **Generar CV**.
**Duplicar CV** crea una versión independiente con todos sus idiomas.
Publicar permite compartir una URL estable que lee el contenido
vigente al abrirla. [Plan113 §33](../../../mvp/113-nodia-cv-implementation-plan.md#33-idiomas-edición-y-enlace-público--2026-12-10).

El alcance de demo comprende el perfil local, la preparación del **CV
general** y las versiones de **CV guardados** en IndexedDB. El mismo
navegador recupera el PDF guardado. **CV para oferta** y las acciones de
IA requieren sesión. La cuenta conserva su propia biblioteca.
[CV general en modo demo](features/tailoring-and-verified-versions.md#cv-general-en-modo-demo) ·
[Perfiles en demo](features/profiles.md#perfiles-en-demo--candidato-2026-11-30).

## Conceptos y relaciones

| Concepto | Significado para el usuario | Relación y fuente |
| --- | --- | --- |
| Perfil profesional | Datos base reutilizables para elaborar CV, con experiencias, proyectos, competencias y contactos de referencia | Puede haber varios perfiles. [Perfiles](features/profiles.md) |
| Copia de perfil | Formulario de un perfil nuevo con los datos de otro perfil autorizado | Existe como recurso independiente al guardar. [Guía UI](../../../features/nodia-cv/ui-design.md#21-duplicar-y-eliminar) |
| Oferta | Información de la vacante ingresada manualmente o en JSON para orientar el contenido y la revisión | Se procesa como datos externos. [Entrada JSON de ofertas](features/tailoring-and-verified-versions.md#entrada-json-de-ofertas) |
| Borrador de CV | Documento temporal preparado desde el perfil o adaptado a la oferta | La preparación se inicia en Nodia CV y la versión se guarda con una acción posterior. [Guía UI](../../../features/nodia-cv/ui-design.md#31-preparación-y-requisitos) |
| Plantilla | Presentación del mismo contenido con estructura de documento definida | Profesional es el formato inicial de los CV nuevos. Una copia abre con la plantilla del original. [Plan113 §27](../../../mvp/113-nodia-cv-implementation-plan.md#27-plantilla-profesional-predeterminada--2026-11-28) |
| Versión guardada | CV de una revisión concreta con su propio contenido y PDF | Se puede reabrir, renombrar y descargar con otra plantilla en el candidato. El borrado del perfil y el de la versión son operaciones independientes. [Guía UI](../../../features/nodia-cv/ui-design.md#5-cv-guardados-y-confirmaciones) |

El usuario puede decir «currículo», «currículum» o «CV» para referirse al
documento. Si alguien dice «mi perfil», aclarar cuál cuando tenga varios.
La lectura del PDF indica qué contenido fue extraíble con el verificador
usado. La aceptación por un importador o la selección en un proceso de
reclutamiento requiere su propia evidencia.

## Módulos y autoridad

El destino propuesto es `/nodia-cv`. La regla propuesta para el flujo
ordinario combina sesión vigente, acceso al módulo y el ámbito del recurso
resuelto en Server. La autoridad de acceso por módulo y su ámbito
administrativo se rigen por [autoridad89](../../../mvp/89-module-access-and-user-data-scope.md)
y la aplicación específica del [Plan113](../../../mvp/113-nodia-cv-implementation-plan.md).
En administración, distinguir a quien realiza la asignación de la cuenta
que la recibe. El grupo del menú es navegación y el destino canónico
identifica al módulo, conforme al [ADR092](../../../architecture/decisions/ADR-092-stable-module-navigation-routes.md).

Las conexiones de IA se seleccionan desde CV entre las que el flujo
autorice. Esa selección afecta la generación del CV. La asignación del
módulo no cambia los permisos de administración de proveedores ni los
de otras vistas. Identificadores, filtros y versiones históricas se
revalidan en el ámbito autenticado.

## Índice de funcionalidades

| Función | Ficha relativa | Implementación | Integración NodiaAI | Módulos de destino |
| --- | --- | --- | --- | --- |
| Gestionar perfiles y copias | [Perfiles profesionales](features/profiles.md) | Implementada en la rama de CV | Sin herramientas registradas | `/nodia-cv` |
| Preparar, revisar y guardar CV | [Generación y versiones verificadas](features/tailoring-and-verified-versions.md) | CV general desde el perfil con PDF verificado e historial. El modo para oferta adapta el CV con IA desde su interfaz. | Sin herramientas registradas | `/nodia-cv` |
| Duplicar, editar, sincronizar y publicar | [Idiomas, edición y publicación de un CV](features/tailoring-and-verified-versions.md#idiomas-edición-y-publicación-de-un-cv) | Implementación local con ES/EN. La URL pública de un CV se mantiene al actualizar su contenido. | Sin herramientas registradas | `/nodia-cv` y `/cv/:token` |
| Preparar contenido de LinkedIn | [Contenido de LinkedIn](features/linkedin-content.md) | V1 manual publicada para cuenta y demo. V2 publicada para cuenta, con 40 combinaciones reales en Medio verificadas en laboratorio. [Recibos](../../../evidence/nodia-cv-linkedin-delivery-20261218.md). | Sin herramientas registradas | `/nodia-cv` |
| Postular, enviar correos o automatizar portales | Exclusión de [generación y versiones](features/tailoring-and-verified-versions.md#reglas-acceso-y-restricciones) | Fuera del alcance descrito | Sin herramientas registradas | No aplica |

## Interpretación de solicitudes que combinan funciones

«Duplica mi perfil y adapta el CV a esta oferta» combina preguntas sobre
el perfil de origen, la copia y el documento final. La copia se guarda
primero en [Perfiles](features/profiles.md). [Generar CV](features/tailoring-and-verified-versions.md)
usa un perfil guardado y la oferta elegida. La preparación de una versión,
su guardado y cualquier borrado son decisiones separadas en la interfaz.

Remitir estas solicitudes a Nodia CV mientras no exista un contrato
conversacional registrado y verificado. Evitar pedir información privada
para intentar reproducir el flujo en el chat.

## Restricciones y pendientes

- La admisión de generación se comprueba en Server por la selección
  exacta de modelo y el ámbito de la persona. El flujo admite el primer
  intento con cualquier selección compatible del catálogo de la conexión.
  [Plan113 §20](../../../mvp/113-nodia-cv-implementation-plan.md#20-primera-generación-y-recuperación-por-versión--2026-11-26).
- El ensayo público OneATS reconoció los datos principales de Clásica
  y Compacta EN. La ubicación estructurada quedó en el país. Queda
  pendiente la verificación en tenants ATS autorizados.
- Producción verificó Agentic con GPT-6.1 Sol, GPT-6 Luna y Gemini 4 Neon,
  y API key con GPT-6.1 Terra.
  [QA de producción](../../../evidence/nodia-cv-first-use-production-20261126.md).
- La entrada manual y la carga local de un JSON pertenecen a **Generar CV**.
  La búsqueda de ofertas, el envío a terceros y la operación del producto
  desde el chat quedan fuera de esta revisión.
- El [contrato de publicación](../../../mvp/52-nodia-ai-ai06-knowledge-publication-contract.md)
  mantiene estas fichas en borrador fuera del contexto publicado hasta
  completar los procedimientos aplicables.

## Evolución y trazabilidad

El [corte editorial del Plan 125](../../../evidence/nodia-client-editorial-cv-20261225.md)
actualiza composición, navegación por teclado y recuperación de foco.
La selección de modelos, los datos de cada versión y la vigencia de su
publicación conservan los contratos descritos en estas fichas.

| Revisión | Cambio funcional | Fuentes/evidencia | Impacto en fichas y catálogo |
| --- | --- | --- | --- |
| 19 | Entrada Manual o JSON para adaptar un CV a una oferta. | [Plan113 §36](../../../mvp/113-nodia-cv-implementation-plan.md#36-entrada-manual-o-json-para-ofertas) · [QA](../../../QA/nodiaCV.md#entrada-json-de-ofertas). | La [ficha de generación](features/tailoring-and-verified-versions.md#entrada-json-de-ofertas) describe la fuente activa y sus campos. El flujo pertenece a la interfaz de Nodia CV. |
| 13 | Formato compacto de las cinco plantillas, dos cargos en cabecera y períodos por mes. | [Plan113 §30](../../../mvp/113-nodia-cv-implementation-plan.md#30-formato-compacto-para-las-cinco-plantillas--2026-12-07) | Presentación y lectura del resultado en la [ficha de generación](features/tailoring-and-verified-versions.md). |
| 12 | Se reúnen CV general y CV para oferta en una entrada del índice. | [Ficha de generación](features/tailoring-and-verified-versions.md) | Ajuste documental. |
| 8 | Enlaces del PDF a DOI y páginas de verificación de certificaciones | [Plan113 §28](../../../mvp/113-nodia-cv-implementation-plan.md#28-enlaces-a-publicaciones-y-certificaciones--2026-11-28) | [Ficha de generación](features/tailoring-and-verified-versions.md), sin registro de herramientas |
| 7 | Plantilla Profesional y habilidades técnicas después del resumen en el orden inicial | [Plan113 §27](../../../mvp/113-nodia-cv-implementation-plan.md#27-plantilla-profesional-predeterminada--2026-11-28) | [Ficha de generación](features/tailoring-and-verified-versions.md), sin registro de herramientas |
| 6 | Edición de una copia de una versión guardada y limpieza del formulario | [Plan113 §23](../../../mvp/113-nodia-cv-implementation-plan.md#23-editar-un-cv-guardado-y-limpiar-el-formulario--2026-11-26) | [Ficha de generación](features/tailoring-and-verified-versions.md), sin registro de herramientas |
| 5 | Primer intento con selección compatible y análisis recuperable por versión | [Plan113 §20](../../../mvp/113-nodia-cv-implementation-plan.md#20-primera-generación-y-recuperación-por-versión--2026-11-26) | Fichas candidatas, sin registro de herramientas |
| 3 | Piloto VM, lectura pública OneATS y bajas de CV comprobadas en restore | [Plan113 §15](../../../mvp/113-nodia-cv-implementation-plan.md#15-piloto-en-vm-y-lectura-externa-cv-06--2026-11-24) | Fichas candidatas, sin registro de herramientas |
| 2 | PDF verificado en Clásica y Compacta, descarga e historial privado | [Plan113 §14](../../../mvp/113-nodia-cv-implementation-plan.md#14-pdf-verificado-y-cv-guardados-cv-05--2026-11-24) | Fichas candidatas, sin registro de herramientas |
| 1 | Descripción inicial de perfiles, generación en UI y versiones verificables | [Plan113](../../../mvp/113-nodia-cv-implementation-plan.md), [guía UI](../../../features/nodia-cv/ui-design.md) y [ADR119 propuesto](../../../architecture/decisions/ADR-119-nodia-cv-owned-generation-and-verified-pdf.md). Evidencia de producto pendiente | Dos fichas de funcionalidad en borrador, sin registro de herramientas |

La ampliación de la visita conecta perfiles, preparación y archivo local.
La ficha de modo demo registra esa evolución y sus límites de sesión.
[Modo demo de Nodia](../general-settings/features/browser-demo-mode.md#evolución-y-compatibilidad).

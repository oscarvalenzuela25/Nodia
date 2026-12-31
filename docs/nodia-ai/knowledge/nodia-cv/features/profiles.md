---
{
  "schema_version": 1,
  "document_id": "nodia-cv.profiles",
  "product_id": "nodia-cv",
  "kind": "feature",
  "revision": 8,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "Perfiles ES/EN implementados con Server e IndexedDB. Al eliminar un idioma el perfil conserva la variante vigente."
  },
  "integration_status": "unregistered",
  "maintainer": "Nodia",
  "sources": [
    {
      "path": "docs/mvp/113-nodia-cv-implementation-plan.md",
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
      "path": "docs/mvp/89-module-access-and-user-data-scope.md",
      "kind": "specification"
    }
  ],
  "verification": {
    "checked_on": "2026-12-10",
    "evidence_paths": ["docs/evidence/nodia-cv-multilingual-local-20261210.md", "docs/mvp/113-nodia-cv-implementation-plan.md", "docs/evidence/nodia-cv-ui-readiness-20261124.md", "docs/mvp/117-browser-demo-mode-plan.md", "nodia-server/test/nodia-cv-profiles.integration.mjs"],
    "notes": "El navegador verificó copia inicial, edición y eliminación de variantes. Nest y PostgreSQL comprobaron revisiones, estabilidad de IDs y compatibilidad de escrituras históricas."
  },
  "approval": null
}
---

# Perfiles profesionales — contexto funcional para NodiaAI

## Perfiles en demo — candidato 2026-11-30

En modo demo, **Perfiles** permite crear, editar, duplicar y eliminar
perfiles de ejemplo con el editor habitual. Los registros persisten
en el perfil y origen del navegador. La copia recibe una identidad local
independiente. **Generar CV** usa los perfiles locales para preparar el
CV general. Los perfiles y PDF locales se restablecen desde Inicio.
El editor con sesión usa los datos privados de la cuenta.
[Alcance de CV local](tailoring-and-verified-versions.md#cv-general-en-modo-demo) ·
[Plan117 §14](../../../../mvp/117-browser-demo-mode-plan.md#14-cv-general-y-pdfs-locales--2026-12-08) ·
[Modo demo](../../general-settings/features/browser-demo-mode.md).

## Qué resuelve y qué significa

Un perfil profesional reúne los datos base que la persona quiere reutilizar
al preparar CV. Puede guardar varios perfiles y duplicar uno para conservar
una base al cambiar el cargo objetivo. La copia adquiere identidad
independiente al guardarla. El **Resumen profesional** describe la trayectoria
en el perfil y se incluye en el CV cuando corresponda.

Cada perfil admite Español e Inglés. Al agregar el segundo idioma, la
interfaz copia el contenido editable para traducirlo o ajustarlo. Se puede
quitar cualquiera mientras quede al menos uno. En demo, las variantes
residen en el navegador. **Sincronizar perfil** aplica los idiomas
actuales a un CV general guardado. [Plan113 §33](../../../../mvp/113-nodia-cv-implementation-plan.md#33-idiomas-edición-y-enlace-público--2026-12-10).

Cada idioma puede excluir del CV el **Stack principal**, **GitHub**,
**Portafolio** y las **Tecnologías** de cada experiencia o proyecto.
La exclusión bloquea la edición del campo y conserva el valor en el perfil.
Al reactivarlo recupera el valor. **Sincronizar perfil** incorpora los campos
activados al CV general guardado y actualiza su lectura pública si está
publicado. [Plan113 §35](../../../../mvp/113-nodia-cv-implementation-plan.md#35-campos-opcionales-del-perfil-y-destino-de-tecnologías).

**Referencias laborales** guarda nombres y teléfonos de contactos, con
un cargo o relación opcional. La casilla **Incluir en el CV general**
controla cuáles aparecen en un documento nuevo. Las referencias están
ausentes del flujo para oferta y del catálogo de NodiaAI.

El [Plan113](../../../../mvp/113-nodia-cv-implementation-plan.md) y la
[guía UI](../../../../features/nodia-cv/ui-design.md#2-perfiles)
describen el alcance previsto. Para iniciar [Generar CV](tailoring-and-verified-versions.md)
hace falta elegir un perfil guardado elegible. Las versiones guardadas
conservan su propio contenido y la identidad del PDF revisado.

## Solicitudes en lenguaje natural

| Solicitud ilustrativa | Intención | Datos faltantes/ambigüedad | Aclaración esperada |
| --- | --- | --- | --- |
| «Quiero ver qué perfiles tengo» | Listar perfiles de la cuenta | Puede haber varios perfiles parecidos | Remitir a **Perfiles** de Nodia CV. Identificar por el registro elegido antes de localizar su detalle |
| «Copia mi perfil para una búsqueda distinta» | Crear una copia editable | Perfil de origen y nombre de la copia | Elegir el origen en **Perfiles**, luego **Duplicar perfil** y **Guardar perfil** para crear la nueva ficha |
| «Agrega la experiencia del año pasado» | Editar un perfil | Perfil, trabajo, fechas y datos que la persona pueda confirmar | Elegir el perfil y añadir o actualizar la experiencia desde la UI. Solicitar solo la precisión disponible |
| «Borra el perfil Backend» | Eliminar un perfil | Identidad exacta si el nombre coincide con otro | Seleccionar el registro y confirmar **Eliminar perfil** en Nodia CV |
| «Muéstrame el perfil de otra cuenta» | Acceder a un recurso ajeno | Autoridad y propósito de acceso | Aplicar autoridad vigente en Server. El chat carece de herramienta para resolverlo o consultar esos datos |

Estas solicitudes orientan al usuario hacia el flujo de la UI. La ficha
carece de capacidades ejecutables desde el chat.

## Operaciones y contratos

| Operación semántica | Clase/efecto | Herramienta y estado real | Endpoint/DTO/caso de uso | Resultado público |
| --- | --- | --- | --- | --- |
| Listar perfiles y abrir detalle | Lectura de recursos autorizados | Sin herramienta registrada | [API de perfiles](../../../../mvp/113-nodia-cv-implementation-plan.md#contrato-de-perfiles-cv-01) | Resumen de los perfiles del ámbito o detalle solicitado |
| Crear y editar perfil | Escritura propia desde formulario | Sin herramienta registrada | [API de perfiles](../../../../mvp/113-nodia-cv-implementation-plan.md#contrato-de-perfiles-cv-01) | Registro guardado con identidad y revisión según contrato |
| Duplicar perfil | Preparar un formulario de creación a partir de una lectura autorizada | Sin herramienta registrada | Guía UI y contrato de creación de Plan113 | Edición precargada. El guardado crea otro registro |
| Eliminar perfil | Retirar el perfil seleccionado tras confirmación | Sin herramienta registrada | Plan113 y guía UI de borrado | Confirmación de la baja o error con formulario conservado |

Las operaciones de perfiles de cuenta exigen el módulo autenticado y
validación de dominio en Server. El catálogo de herramientas Chat permanece sin este
alcance. Crear, editar, copiar y eliminar perfiles no generan un CV por sí
mismos.

## Datos mínimos y resolución de dudas

| Dato/concepto | Obligatorio, condicional u opcional | Significado y fuente contractual | Resolución/aclaración |
| --- | --- | --- | --- |
| Identidad y nombres | Según los mínimos de Plan113 | El nombre de perfil distingue su finalidad y el nombre profesional se proyecta al CV | Confirmar cuál perfil se edita sin deducir identidad por texto |
| Contacto, enlaces y resumen profesional | Opcionales según contrato | Datos elegidos por la persona como contenido del CV, según Plan113 y guía UI | Conservar ausencias. El resumen se edita en el perfil |
| Trabajos y proyectos | Repetibles según contrato | Experiencias, logros, rol, tecnologías y período que puede confirmar el usuario | Agregar o quitar por registro. Mantener la precisión disponible |
| Referencias laborales | Opcionales y repetibles | Nombre y teléfono por contacto, con cargo o relación opcional | Elegir cuáles incluir en el CV general desde **Perfiles** |
| Formación, certificaciones, idiomas y otras secciones | Opcionales según contrato | Formación, credenciales, nivel de idiomas y datos complementarios | Usar la descripción o el dato confirmado. Evitar interpretar un nivel a partir de un nombre |
| Origen de duplicación | Requerido al pedir una copia | Detalle de perfil guardado y autorizado, según guía UI | Pedir la elección si un nombre identifica varias fichas |
| Identidad y revisión guardadas | Administradas por Server | Permiten recuperar el recurso correcto y detectar edición concurrente | Mantener la edición ante conflicto y seguir la recuperación del contrato |

La [sección de perfiles](../../../../features/nodia-cv/ui-design.md#2-perfiles)
describe el formulario. Los DTO, nulabilidad y validaciones definitivos se
verifican en los cortes del [Plan113](../../../../mvp/113-nodia-cv-implementation-plan.md).

## Reglas, acceso y restricciones

Se propone el módulo `/nodia-cv` con sesión vigente y ámbito del recurso
resuelto en Server según [autoridad89](../../../../mvp/89-module-access-and-user-data-scope.md)
y Plan113. Los datos base son privados. Cambiar un ID, una búsqueda o un
nombre no concede acceso. Distinguir asignar el módulo de consultar o
cambiar los datos de un perfil concreto.

El usuario revisa el nombre y el destino al guardar una copia. El nombre
sirve para presentación. Las acciones y ediciones conservan identidad
estable por registro. El borrado de un perfil requiere su confirmación y
se rige por el plan para borradores activos. Las versiones guardadas se
abren por su identidad propia y tienen copias de los datos usados.

## Filtros e informes

| Campo/medida | Predicados o agregaciones admitidos | Fecha/moneda/unidad/grano | Relaciones y procedencia | Fuente |
| --- | --- | --- | --- | --- |
| Perfiles profesionales | Listado autorizado con los filtros y paginado definidos por el contrato | Un perfil por registro | Ámbito personal según Server. El detalle contiene las secciones de la ficha | [Plan113](../../../../mvp/113-nodia-cv-implementation-plan.md) |
| Informes y métricas profesionales | Fuera de esta función | No aplica | Los períodos sirven al contenido del CV | [Guía UI](../../../../features/nodia-cv/ui-design.md#2-perfiles) |

## Vista previa, confirmación y recuperación

El formulario de creación o duplicación muestra los datos editables antes
de **Guardar perfil**. El diálogo de eliminación identifica el perfil
seleccionado y explica el efecto sobre sus versiones archivadas. Cancelar
vuelve al editor. Los cambios terminan al recibir la confirmación de Server.

Cada pestaña de idioma localiza el contenido del editor. Si hay dos idiomas,
la X de cada pestaña pide confirmar su retiro antes de guardar el perfil.
Los proyectos nuevos empiezan En progreso. Terminado habilita la fecha de
término y En progreso conserva sólo el mes de inicio en el formulario.
El estado y las fechas históricas se conservan hasta una elección explícita.
[Plan113 §34](../../../../mvp/113-nodia-cv-implementation-plan.md#34-ajustes-de-lectura-y-edición--2026-12-15).

El teléfono se edita con un prefijo internacional y un número nacional. Cada
variante puede habilitar WhatsApp para su propio número. El ajuste requiere
un número válido y se aplica al CV general ya guardado al sincronizarlo.

El campo reúne bandera, prefijo y número en un solo borde. La casilla
**WhatsApp en CV** conserva el mismo ajuste por idioma. Este cambio de
presentación conserva los datos, la autorización y el contrato de publicación.

Ante conflicto o fallo, conservar la edición y la identidad de la operación.
Recuperar o reintentar conforme a [Plan113](../../../../mvp/113-nodia-cv-implementation-plan.md)
y a la [guía UI](../../../../features/nodia-cv/ui-design.md). Las garantías de
concurrencia y recuperación esperan sus pruebas.

### Evaluación del cambio de interfaz — 2026-11-24

El encabezado de Nodia CV comparte la identidad visual de Nodia IA y
Nodia Teacher. La ayuda contextual de cada campo explica los datos y
formatos del editor. Los campos, la validación y las operaciones que
documenta la ficha conservan el mismo significado. El cambio es de
presentación y no afecta el contexto operativo de NodiaAI.
[Guía de interfaz](../../../../features/nodia-cv/ui-design.md#2-perfiles).

## Integración y evidencia

- [ ] Contratos de lectura, escritura y asignación comprobados.
- [ ] Ámbito de los recursos y respuesta a identificadores ajenos comprobados.
- [ ] Datos mínimos, validación de fechas y conservación de edición comprobados.
- [ ] Duplicación, conflicto y eliminación con versiones asociadas comprobados.
- [ ] Recorrido de perfiles íntegro verificado en navegador y Server.

La ficha está en borrador y el alcance inicial usa la interfaz nativa.
La documentación no registra una herramienta ni publica contexto por sí sola.
Toda integración conversacional futura requeriría el contrato y la
verificación del [proceso de publicación](../../../../mvp/52-nodia-ai-ai06-knowledge-publication-contract.md).

## Evolución y compatibilidad

| Revisión | Cambio y fuentes | Herramientas/contexto afectados | Compatibilidad/propuestas pendientes |
| --- | --- | --- | --- |
| 4 | El perfil de demo alimenta el CV general local. | [Generación y PDFs de demo](tailoring-and-verified-versions.md#cv-general-en-modo-demo) | El perfil conserva su ámbito local. Cambiar la fuente no modifica los archivos guardados. |
| 1 | Perfiles, copia editable, eliminación y relación con versiones según [Plan113](../../../../mvp/113-nodia-cv-implementation-plan.md) | Sin registro de herramientas o fragmentos publicados | Implementación, validación y evidencia pendientes |
| 2 | Perfiles manuales en IndexedDB según [Plan117](../../../../mvp/117-browser-demo-mode-plan.md#10-candidato-demo-03--2026-11-30) | Candidato de Client. Herramientas de Chat fuera del alcance. | Datos de la demo independientes de los perfiles de cuenta. |

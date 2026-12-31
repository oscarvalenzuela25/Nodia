---
{
  "schema_version": 1,
  "document_id": "nodia-cv.tailoring-and-verified-versions",
  "product_id": "nodia-cv",
  "kind": "feature",
  "revision": 28,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "El candidato local abarca las entradas Manual y JSON de la oferta, el guardado bilingüe, la edición, la sincronización desde el perfil, el duplicado y la publicación por enlace. Las verificaciones previas de generación real corresponden a la selección y el entorno acreditados."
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
    "evidence_paths": ["docs/evidence/nodia-cv-multilingual-local-20261210.md", "docs/mvp/113-nodia-cv-implementation-plan.md", "docs/evidence/nodia-cv-api-key-vm-20261124.md", "docs/evidence/nodia-cv-generation-ui-20261124.md", "docs/evidence/nodia-cv-pdf-versions-20261124.md", "docs/evidence/nodia-cv-pilot-vm-and-ats-20261124.md", "docs/evidence/nodia-cv-agentic-baseline-vm-20261125.md", "docs/evidence/nodia-cv-agentic-delivery-20261125.md", "docs/evidence/nodia-cv-first-use-production-20261126.md", "nodia-server/test/nodia-cv-pdf-versions.integration.mjs"],
    "notes": "La integración local probó PDF por idioma, edición, copia, sincronización, URL pública estable y baja. Dos modelos sintéticos con esfuerzo Medio verificaron la admisión bilingüe y la edición de oferta."
  },
  "approval": null
}
---

# Generación y versiones verificadas — contexto funcional para NodiaAI

## Qué resuelve y qué significa

**Generar CV** ofrece **CV general** y **CV para oferta**. CV general
prepara las variantes de idioma de un [perfil guardado](profiles.md)
sin inferencia. El texto, los encabezados y las fechas corresponden al
idioma del perfil. CV para oferta puede usar Español, Inglés o Ambos
idiomas con la entrada manual o JSON de la vacante y una selección de IA. Muestra qué
requisitos encuentran respaldo y cuáles requieren revisión. En ambos
modos, **Guardar versión** fija el documento y el PDF revisados.

En el flujo autenticado, el PDF del **CV general** y de sus copias
editables admite hasta 12 páginas. El PDF de **CV para oferta** admite
hasta cuatro páginas.
El CV general incluye las referencias laborales habilitadas en la
revisión del perfil. Al guardar, la versión fija los contactos que se
incluyeron. Sus copias editables los recuperan de esa versión.

La vista del documento ayuda a revisar el contenido. **Texto extraído** y
**Comprobaciones ATS** muestran evidencia de lectura del PDF exacto según
el alcance comprobado. El [Plan113](../../../../mvp/113-nodia-cv-implementation-plan.md),
la [guía UI](../../../../features/nodia-cv/ui-design.md) y el
[ADR119 propuesto](../../../../architecture/decisions/ADR-119-nodia-cv-owned-generation-and-verified-pdf.md)
describen el flujo implementado y los pendientes de aceptación.

Los requisitos enlazan su evidencia con la vista previa. **Confirmada por
ti** identifica una evidencia del perfil seleccionada y confirmada durante
la revisión, o un aporte con fuente y detalle guardados. En **Tecnologías**
la persona marca las tecnologías que conoce, elige el **Stack principal**
activo o un área de competencias y aplica el destino al borrador. El PDF
presenta las tecnologías del stack en **Habilidades técnicas** y las de
un área bajo su nombre en **Competencias**. Si faltan destinos, se pueden
retirar selecciones existentes. Para añadir una tecnología fuera de la lista
se aporta fuente y uso además del destino. Una edición con orden explícito
conserva ese orden al aplicarse.

La vista y los PDF nuevos titulan la sección de evidencia incluida
**Conocimientos adicionales** en español y **Additional knowledge** en inglés.
El cambio es de presentación y conserva el criterio de inclusión, la confirmación
y las operaciones existentes. Los PDF archivados conservan sus bytes y huellas.

**Profesional** es la plantilla inicial para un CV nuevo. También se
puede elegir Clásica, Compacta, Editorial y Contemporánea. Duplicar
conserva la plantilla y el contenido de todos los idiomas guardados.
La extracción interna y la importación ATS externa tienen
comprobaciones distintas.
[Plan113 §27](../../../../mvp/113-nodia-cv-implementation-plan.md#27-plantilla-profesional-predeterminada--2026-11-28).

Las cinco plantillas nuevas centran nombre, títulos y contacto. Si el CV
incluye dos cargos profesionales, aparecen unidos por un guion. Las
tecnologías se leen separadas por comas y los períodos muestran los meses
disponibles. Es un cambio de presentación y de lectura del archivo.
Conserva las operaciones, la autoridad y el alcance de la evidencia ATS.
[Plan113 §30](../../../../mvp/113-nodia-cv-implementation-plan.md#30-formato-compacto-para-las-cinco-plantillas--2026-12-07).

Un PDF nuevo vincula el nombre de una certificación incluida a la URL
de verificación aportada en el perfil. Los DOI de las referencias
incluidas desde **Secciones adicionales** enlazan con `doi.org`.
Preparar el PDF comprueba los enlaces como parte del archivo exacto.
La fuente externa es la que permite consultar la publicación o acreditar
la certificación.
[Plan113 §28](../../../../mvp/113-nodia-cv-implementation-plan.md#28-enlaces-a-publicaciones-y-certificaciones--2026-11-28).

El editor dispone de cartas separadas para la postulación. La de
presentación se puede editar a partir de la oferta y hechos seleccionados.
La de recomendación puede provenir de un PDF recibido o de un
borrador para revisión y firma. El usuario descarga cada documento
desde el borrador activo. [Plan113 §25](../../../../mvp/113-nodia-cv-implementation-plan.md#25-requisitos-tecnologías-y-documentos-de-postulación--2026-11-27).

## Entrada JSON de ofertas

En **Generar CV → CV para oferta**, una persona con sesión elige **Manual**
o **JSON**. Puede pegar JSON, elegir un `.json` o arrastrarlo al panel de
archivo. **Copiar formato** entrega la plantilla para completarla. Se exigen
`title`, `company` y una lista `technologies` con al menos una tecnología.
`english_level` y `salary` son opcionales y se muestran como datos
informativos en el navegador. El texto con contenido tiene prioridad sobre
el archivo incluso si es inválido. Al borrar el texto se recupera el adjunto.

Client extrae cargo, empresa y tecnologías para el contrato vigente de
generación. El archivo y sus valores informativos se utilizan en el navegador.
La persona sigue aplicando la selección de IA y pulsando **Generar borrador**.
Esta entrada pertenece a la interfaz autenticada de Nodia CV.
[Plan113 §36](../../../../mvp/113-nodia-cv-implementation-plan.md#36-entrada-manual-o-json-para-ofertas) ·
[Casos de QA](../../../../QA/nodiaCV.md#entrada-json-de-ofertas).

## CV general en modo demo

En modo demo, preparar el CV general desde un perfil local guardado y
revisar el PDF. Guardar conserva ese archivo en IndexedDB, dentro del
perfil del navegador. **CV guardados** recupera esa versión después de
recargar. **Restablecer demo** retira perfiles y PDFs del navegador.
Para adaptar un CV a una oferta o usar otras acciones de IA, iniciar
sesión y operar desde la cuenta. Esta vía local de Client carece de
herramientas NodiaAI.
[Plan113 §31](../../../../mvp/113-nodia-cv-implementation-plan.md#31-cv-general-en-modo-demo--2026-12-08) ·
[Casos CV-DEMO](../../../../QA/nodiaCV.md#casos).

## Nombre y plantillas en CV guardados

En el candidato, **Guardar versión** propone una etiqueta editable y
conserva el formulario si el nombre está ocupado. El lápiz cambia el
nombre de esa versión. Desde la vista previa se puede abrir y descargar
el mismo contenido con cualquiera de las cinco plantillas. La plantilla
original recupera el PDF guardado. Las alternativas se preparan a partir
del contenido de la versión y mantienen su idioma. El recorrido
corresponde a la interfaz nativa con sesión y al CV general en demo.
[Plan113 §32](../../../../mvp/113-nodia-cv-implementation-plan.md#32-nombres-y-plantillas-en-cv-guardados--2026-12-09) ·
[QA](../../../../evidence/nodia-cv-saved-versions-20261209.md).

## Idiomas, edición y publicación de un CV

El candidato local guarda las variantes en un CV con una identidad común.
En el visor se elige el idioma para leer o descargar la variante.
**Duplicar CV** crea otro registro privado y vuelve al listado con la copia.
**Editar CV** abre el mismo
registro para editar Markdown. En ofertas también admite una propuesta
de IA sobre la evidencia archivada, con confirmación para aplicarla.
La cabecera adaptable reúne el idioma, la acción de IA y el regreso a
la biblioteca. La acción abre el selector debajo de la cabecera, antes del
Markdown y de la vista previa. La ubicación y el foco son ajustes de
presentación del selector existente.

**Sincronizar perfil** incorpora los idiomas actuales y el contenido del
perfil en un CV general. Confirma el reemplazo del contenido editado
y muestra la fecha de la última sincronización. En demo, el CV general
se edita y sincroniza en IndexedDB.

Un usuario registrado puede publicar o despublicar el CV general o de
oferta después de confirmar. Con el enlace activo, cualquier visitante
puede ver el documento en los idiomas disponibles, cambiar el fondo,
la tipografía y el tamaño de lectura, o descargar PDF, Markdown y texto.
Estos controles de presentación conservan las reglas de publicación
y el formato de PDF asociado a cada plantilla. Actualizar el CV
conserva esa dirección.
En **CV guardados**, **Ver CV publicado** abre en otra pestaña el enlace
vigente de la fila con su idioma principal, desde la tabla o la tarjeta móvil.
El acceso directo reutiliza la lectura pública y las reglas de autoridad vigentes.
El visor centra el PDF y reúne la navegación de páginas. El CV público
distingue sus contactos con iconos e inicia con Bruma en una visita nueva.
Se puede copiar el correo y el teléfono. El enlace de WhatsApp usa el mismo
formato `wa.me` de Market y se ofrece cuando la versión publicada autoriza
el mismo teléfono que muestra.
El ajuste visual conserva el alcance de los datos y operaciones de la ficha.
Las operaciones quedan en la interfaz de Nodia CV y carecen de
herramientas de chat registradas. [Plan113 §34](../../../../mvp/113-nodia-cv-implementation-plan.md#34-ajustes-de-lectura-y-edición--2026-12-15).

## Agentic en el piloto de la VM

El piloto aislado de la VM habilitó GPT-6.2 Sol en Alto y Gemini 4
Hydrogen en Alto en **Generar CV**.
La prueba del piloto registró conexión, modo, modelo, esfuerzo y sesión.
La generación exige perfil guardado y oferta.
La recuperación consulta el recibo sin reenviar.
[Recorrido ordinario comprobado](../../../../evidence/nodia-cv-agentic-delivery-20261125.md).
[Continuación de CV-03](../../../../mvp/113-nodia-cv-implementation-plan.md#17-continuación-de-cv-03--generación-agentic--2026-11-25).

## Agentic en producción

El navegador generó con **ChatGPT → Agentic → GPT-6.1 Sol → Medio**
y leyó el texto del PDF. El recorrido con **GPT-6.2 Sol → Alto**
incluyó guardado, reapertura y descarga.
[Plan113 §18](../../../../mvp/113-nodia-cv-implementation-plan.md#publicación-y-prueba-en-navegador) y [§19](../../../../mvp/113-nodia-cv-implementation-plan.md#19-gpt-61-sol-en-el-selector-agentic--2026-11-26).

## Primera generación y reapertura por versión

El primer borrador puede iniciar la ejecución con la conexión, modo, modelo
e intensidad compatibles elegidos. La disponibilidad real se comprueba
mediante la inferencia y el cierre del transporte.
[QA de producción](../../../../evidence/nodia-cv-first-use-production-20261126.md).
[Plan113 §20](../../../../mvp/113-nodia-cv-implementation-plan.md#20-primera-generación-y-recuperación-por-versión--2026-11-26).

## Solicitudes en lenguaje natural

| Solicitud ilustrativa | Intención | Datos faltantes/ambigüedad | Aclaración esperada |
| --- | --- | --- | --- |
| «Quiero mi currículum con lo que guardé en el perfil» | Preparar un CV general | Perfil guardado e idioma del documento | Remitir a **Generar CV → CV general** y a la vista previa para elegir plantilla |
| «Adapta un CV a esta oferta» | Preparar un borrador | Perfil guardado, oferta, idioma y selección válida | Remitir a **Generar CV** y orientar al formato Manual o JSON según cómo tiene la oferta |
| «Haz clicable la referencia de mi publicación» | Vincular la referencia en el PDF | DOI aportado por la persona y referencia incluida en la revisión | Añadir el DOI a esa línea de **Secciones adicionales** en Perfiles, incluir el contenido y preparar el PDF |
| «Incluye esta habilidad que olvidé» | Revisar un requisito | Habilidad y respaldo que la persona confirma | Usar **Revisar** o actualizar el perfil conforme al flujo. Mantener el requisito pendiente si falta respaldo |
| «¿El CV pasa los filtros ATS?» | Consultar comprobaciones de lectura o importación | Versión exacta y qué importador interesa | Dirigir a las comprobaciones. Explicar el alcance concreto de la evidencia disponible |
| «Abre o borra el CV para Ingeniería» | Abrir una versión o pedir su baja | Identidad de la versión cuando hay varios CV del mismo cargo | Elegir en **CV guardados** por perfil y número de versión. La baja pide confirmación |
| «Envía el CV a esa empresa por mí» | Postular o enviar a un tercero | Destinatario y canal, fuera del alcance | Remitir al usuario a descargar su versión desde Nodia CV y gestionar el envío por su cuenta |

Los ejemplos guían hacia la interfaz. El chat carece de herramientas
registradas para leer la oferta o actuar sobre un borrador o versión.

## Operaciones y contratos

| Operación semántica | Clase/efecto | Herramienta y estado real | Endpoint/DTO/caso de uso | Resultado público |
| --- | --- | --- | --- | --- |
| Preparar CV general | Borrador temporal desde la revisión autorizada del perfil | Sin herramienta registrada | POST /api/v1/nodia-cv/drafts/from-profile con clave de solicitud, perfil, revisión e idioma | Borrador listo para revisar, con tipo `profile` y sin selección de IA |
| Generar borrador | Preparación temporal con Nodia IA. Puede consumir uso del proveedor | Sin herramienta registrada | POST /api/v1/nodia-cv/generations con recibo recuperable | Identidad y estado del trabajo. Borrador al completarse en el alcance autorizado |
| Revisar evidencia de un requisito | Escritura de revisión temporal confirmada por el titular | Sin herramienta registrada | PUT /api/v1/nodia-cv/drafts/:id con revisión esperada | Hechos seleccionados y aportes declarados. La vista del contenido refleja el resultado |
| Preparar PDF y observar sus comprobaciones | Artefacto privado y lectura verificable | Sin herramienta registrada | POST /drafts/:id/pdf y GET /drafts/:id/pdf/:artifactId | Archivo y texto extraído ligados a revisión, plantilla y huella |
| Guardar versión | Escritura explícita de una copia revisada | Sin herramienta registrada | POST /versions con clave, generación, revisión, artefacto y hash | Identidad propia de la versión guardada |
| Listar, abrir y descargar versiones | Lectura de metadatos y artefactos privados | Sin herramienta registrada | GET /versions, GET /versions/:id y GET /versions/:id/pdf | Lista del ámbito y versión exacta en su lectura o descarga |
| Duplicar o editar un CV guardado | Escritura privada confirmada | Sin herramienta registrada | POST /versions/:id/duplicate, GET y PATCH /versions/:id/content, POST /versions/:id/draft-copy y POST /versions/:id/replace para la edición de oferta | Copia de todas las variantes o revisión actualizada del idioma seleccionado |
| Sincronizar el CV general | Escritura privada confirmada | Sin herramienta registrada | POST /versions/:id/sync | Contenido e idiomas del perfil actual bajo la misma identidad |
| Publicar o despublicar y consultar CV | Escritura privada confirmada y lectura por enlace activo | Sin herramienta registrada | PATCH /versions/:id/publication y GET /public/:slug | Vista pública del documento, con PDF, Markdown y texto |
| Eliminar CV guardado | Baja de la versión elegida tras confirmación | Sin herramienta registrada | DELETE /versions/:id | Baja de la versión y del acceso a sus bytes |

El contrato de la UI autentica y autoriza cada operación. Guardar o borrar
una versión son acciones humanas distintas de preparar o consultar un
resultado. Los endpoints usan el prefijo `/api/v1/nodia-cv` y revalidan
la sesión y el acceso al módulo.

## Datos mínimos y resolución de dudas

| Dato/concepto | Obligatorio, condicional u opcional | Significado y fuente contractual | Resolución/aclaración |
| --- | --- | --- | --- |
| Perfil guardado | Obligatorio para generar | Fuente revisada de la experiencia. La identidad y revisión proceden de Server | Crear o seleccionar el perfil desde Nodia CV. Con cero perfiles, la generación permanece deshabilitada |
| Oferta e idioma | La oferta corresponde al CV adaptado. Ambos modos requieren idioma | Entrada manual o JSON de la vacante y lengua de presentación del CV. El idioma de interfaz se configura aparte | Revisar los campos de la fuente activa. Ver [entrada JSON de ofertas](#entrada-json-de-ofertas) |
| Selección de IA aplicada | Obligatoria para adaptar a una oferta | Conexión, modo, modelo e intensidad cuando corresponda | Aplicar una selección válida para CV. Distinguir configuración y disponibilidad comprobada |
| Requisito y evidencia | Dependen de la oferta y de los datos confirmados | El respaldo puede proceder de experiencia, proyectos y competencias | Remitir a revisión cuando un requisito quede sin respaldo |
| Plantilla, PDF e identidad de verificación | Según la revisión u operación solicitada | Presentación, bytes y prueba de lectura de un mismo documento | Usar la vista y estado de la identidad exacta |
| Identidad de versión | Requerida al abrir, descargar o eliminar | Snapshot guardado con número y datos para distinguirlo de otros CV | Elegir una versión cuando la referencia por cargo sea ambigua |

Las fechas, campos opcionales y datos ausentes conservan su significado en
la salida. Los esquemas y validaciones se enlazan desde
[Plan113](../../../../mvp/113-nodia-cv-implementation-plan.md).

## Reglas, acceso y restricciones

- Se propone el módulo `/nodia-cv` con sesión vigente. El ámbito de perfiles,
  borradores, versiones y archivos se resuelve en Server conforme a
  [autoridad89](../../../../mvp/89-module-access-and-user-data-scope.md)
  y su aplicación en Plan113.
- El texto de la oferta y los contenidos de perfil son datos. La
  generación usa las instrucciones controladas por el dominio. Un
  requisito de una oferta se muestra para revisión cuando falta evidencia
  que permita atribuírselo a la persona.
- La adaptación a oferta usa una selección de IA propia de la tarea. Calificación
  de una selección en otro producto y un catálogo cargado no acreditan
  inferencia real de CV. La evidencia por selección y entorno sigue
  [Plan91](../../../../mvp/91-ai-provider-onboarding-verification.md)
  para las pruebas aplicables.
- La verificación de lectura cubre lo comprobado del PDF y el verificador
  usado. La compatibilidad con un ATS externo se describe por importador
  probado. La decisión de contratación queda en el proceso de la empresa.
- La preparación general y la adaptación a oferta se realizan en la interfaz de CV.
  Automatizar portales, postular, enviar a terceros o consultar los datos
  de CV desde Chat son exclusiones de esta revisión.
- La eliminación de la versión se confirma por su identidad propia. El
  perfil se gestiona en **Perfiles** y conserva su operación de baja
  independiente. La retención y eliminación técnica de datos temporales
  se rige por [ADR119 propuesto](../../../../architecture/decisions/ADR-119-nodia-cv-owned-generation-and-verified-pdf.md)
  y Plan113.

## Filtros e informes

| Campo/medida | Predicados o agregaciones admitidos | Fecha/moneda/unidad/grano | Relaciones y procedencia | Fuente |
| --- | --- | --- | --- | --- |
| CV guardados | Listado autorizado con filtros y paginado definidos por contrato | Una versión por registro | Snapshot y PDF revisados. El perfil de origen puede haberse eliminado | [Plan113](../../../../mvp/113-nodia-cv-implementation-plan.md) |
| Requisitos de la oferta | Evidencia vinculada o revisión pendiente en el borrador | Un requisito del análisis | Oferta y perfil de la generación seleccionada | [Guía UI](../../../../features/nodia-cv/ui-design.md#31-preparación-y-requisitos) |
| Comprobaciones ATS | Lectura del PDF exacto y evidencia por importador cuando exista | Un PDF verificado | Identidad de versión y plantilla, con su resultado | [Guía UI](../../../../features/nodia-cv/ui-design.md#4-vista-previa-y-comprobaciones-ats) |

El alcance descrito incluye navegación y revisión de versiones. El plan
carece de informes combinables de postulaciones, resultados o puntuación
de selección.

## Vista previa, confirmación y recuperación

Elegir perfil y oferta, aplicar la selección de IA y lanzar
**Generar borrador**. La preparación conserva un resultado temporal para
revisión. Mostrar el documento y, cuando exista, el texto extraído
del PDF correspondiente. Si cambian los insumos o se sale de **Generar CV**,
se limpian la vista previa y los requisitos del borrador completado.
Cambiar plantilla mantiene el contenido y permite
preparar y verificar otro PDF con la misma revisión.

Antes de cambiar de sección, de ruta o de generación con un borrador sin
guardar, elegir guardar, descartar o seguir editando. Guardar desde ese
diálogo verifica el PDF de la revisión y deja la versión en **CV
guardados**. Descartar retira el resultado temporal de la vista. Una
referencia de un trabajo anterior se comprueba sin sustituir la oferta
actual ni abrir su borrador.
[Plan113 §21](../../../../mvp/113-nodia-cv-implementation-plan.md#21-guardar-o-descartar-antes-de-salir--2026-11-26).

**Editar con IA** prepara una propuesta temporal a partir del borrador
activo y una instrucción de la persona. Puede seleccionar, omitir y
reordenar datos del perfil. La persona compara el resultado, aplica la
propuesta o conserva el original. Guardar archiva la revisión elegida.
[Plan113 §22](../../../../mvp/113-nodia-cv-implementation-plan.md#22-edición-del-borrador-con-ia--2026-11-26).

Desde **CV guardados**, **Editar CV** abre la revisión de la variante
elegida en **Generar CV**. Para empezar otro borrador, **Limpiar campos**
restablece el formulario y pide una decisión si la revisión actual
sigue sin guardar. [Plan113 §33](../../../../mvp/113-nodia-cv-implementation-plan.md#33-idiomas-edición-y-enlace-público--2026-12-10).

**Guardar versión** confirma la versión concreta que la persona revisó.
Al abrirla después se conserva su snapshot y el PDF exacto. La versión
también muestra los requisitos y la evidencia archivada de solo lectura
cuando contiene ese análisis. **Eliminar CV**
muestra el cargo, número de versión y perfil en su confirmación. Cancelar
vuelve a la vista anterior. La UI conserva contexto y edición frente a
errores recuperables. Si la sincronización concurrente retira el idioma
editado, el texto sin guardar queda disponible para copiarlo. Repetir un
guardado verificado devuelve un conflicto si cambió el conjunto de
idiomas o la huella de alguno de los PDF solicitados.

Para timeout, pérdida de red o concurrencia, recuperar la intención y su
estado conforme al [Plan113](../../../../mvp/113-nodia-cv-implementation-plan.md).
En un intento bilingüe, cada idioma tiene su clave y recibo. La segunda
admisión automática espera la aceptación de la primera. Si una respuesta
se pierde, la consulta de recuperación conserva el idioma y la selección
de la solicitud.

La lectura por enlace depende de la publicación y del acceso vigente del
titular al módulo. Durante el retiro del acceso, el documento público y
sus descargas quedan indisponibles. Al recuperar el permiso vuelve la
publicación vigente en la misma dirección. [ADR-131](../../../../architecture/decisions/ADR-131-localized-and-public-nodia-cv.md).
El resultado incierto queda pendiente de conciliación según el
[ADR119 propuesto](../../../../architecture/decisions/ADR-119-nodia-cv-owned-generation-and-verified-pdf.md).
Revalidar o recargar conserva la relación con esa intención.
Preparar o consultar una versión guardada no genera inferencias. La
verificación interna de lectura conserva su alcance por archivo.

## Integración y evidencia

- [x] Admisión, privacidad y recuperación comprobadas en laboratorios de Server y Client.
- [x] Revisión de requisitos y evidencia comprobadas con casos límite.
- [x] Extracción del PDF exacto comprobada en Clásica y Compacta, en español e inglés.
- [x] Guardado, apertura, descarga y baja de versión comprobados por identidad.
- [ ] Proveedor, modo y modelo comprobados para el alcance real de CV.
- [x] Lectura de Clásica y Compacta EN en el [piloto público de OneATS](../../../../evidence/nodia-cv-pilot-vm-and-ats-20261124.md).
- [ ] Verificación en el tenant de reclutamiento autorizado.

El alcance inicial se ejecuta desde la interfaz de CV. La ficha
permanece en borrador y cualquier integración conversacional futura
requeriría contrato, registro y verificación según el
[proceso de publicación](../../../../mvp/52-nodia-ai-ai06-knowledge-publication-contract.md).

## Evolución y compatibilidad

| Revisión | Cambio y fuentes | Herramientas/contexto afectados | Compatibilidad/propuestas pendientes |
| --- | --- | --- | --- |
| 28 | Entrada manual o JSON para ofertas. [Plan113 §36](../../../../mvp/113-nodia-cv-implementation-plan.md#36-entrada-manual-o-json-para-ofertas). | Preparación de ofertas en la interfaz autenticada. | El contrato de generación conserva sus campos vigentes y los valores informativos se muestran en el navegador. |
| 27 | Las tecnologías se sitúan en el área elegida o en el stack activo. [Plan113 §35](../../../../mvp/113-nodia-cv-implementation-plan.md#35-campos-opcionales-del-perfil-y-destino-de-tecnologías). | Generación, edición y sincronización según el perfil del idioma elegido. | Candidato local. Los CV guardados conservan sus asignaciones y la identidad de su PDF. |
| 26 | Selección de tecnologías de la oferta, confirmación de evidencia y posición del selector al editar con IA. [Plan113 §25](../../../../mvp/113-nodia-cv-implementation-plan.md#25-requisitos-tecnologías-y-documentos-de-postulación--2026-11-27) · [Diseño](../../../../features/nodia-cv/ui-design.md#8-idiomas-edición-y-cv-público). | Revisión nativa de ofertas y edición de un CV guardado. | Candidato local. Las revisiones históricas sin confirmación conservan su estado de análisis. |
| 25 | Acceso al CV publicado desde las acciones de su fila. [Diseño](../../../../features/nodia-cv/ui-design.md#8-idiomas-edición-y-cv-público). | Acceso desde el listado a la lectura pública existente. | Candidato local. |
| 20 | Nombre al guardar, renombrado y selección de plantilla desde el mismo CV. | [Plan113 §32](../../../../mvp/113-nodia-cv-implementation-plan.md#32-nombres-y-plantillas-en-cv-guardados--2026-12-09) | Candidato local. |
| 19 | Formato compacto de las cinco plantillas y períodos mensuales. | [Plan113 §30](../../../../mvp/113-nodia-cv-implementation-plan.md#30-formato-compacto-para-las-cinco-plantillas--2026-12-07) | Las versiones archivadas conservan sus bytes. |
| 18 | El resumen identifica el origen del CV general y conserva las verificaciones del flujo para oferta. | Ajuste documental. | Se conserva la evidencia por selección y entorno. |
| 15 | DOI y certificaciones enlazados desde el PDF cuando sus datos están presentes en el contenido seleccionado. [Plan113 §28](../../../../mvp/113-nodia-cv-implementation-plan.md#28-enlaces-a-publicaciones-y-certificaciones--2026-11-28) | Forma parte de la preparación de PDF existente | Las copias recuperan los enlaces de la versión guardada. Los PDF históricos conservan los bytes de origen |
| 14 | Profesional como plantilla inicial de un nuevo CV y habilidades técnicas después del resumen. [Plan113 §27](../../../../mvp/113-nodia-cv-implementation-plan.md#27-plantilla-profesional-predeterminada--2026-11-28) | Cambia la presentación y elección inicial de PDF. Catálogo y autoridad de CV conservan su alcance | Los PDF guardados conservan sus bytes. Importación externa de Profesional pendiente |
| 12 | Copia editable de una versión guardada, limpieza explícita y cambio de modelo ante resultado incierto. [Plan113 §23](../../../../mvp/113-nodia-cv-implementation-plan.md#23-editar-un-cv-guardado-y-limpiar-el-formulario--2026-11-26) | Sin herramientas registradas o fragmentos publicados | Una versión histórica puede carecer del análisis estructurado |
| 10 | Primera generación con selección compatible, limpieza al cambiar de pestaña y análisis por versión. [Plan113 §20](../../../../mvp/113-nodia-cv-implementation-plan.md#20-primera-generación-y-recuperación-por-versión--2026-11-26) | Sin herramientas registradas o fragmentos publicados | PDF histórico disponible cuando falta el análisis |
| 3 | Piloto VM y lectura pública de las dos plantillas en OneATS. Restore con bajas preservadas | Sin herramientas registradas o fragmentos publicados | CI, Agentic y adopción en destino pendientes |
| 2 | Render verificado en Clásica y Compacta, descarga e historial por versión según [Plan113 §14](../../../../mvp/113-nodia-cv-implementation-plan.md#14-pdf-verificado-y-cv-guardados-cv-05--2026-11-24) | Sin herramientas registradas o fragmentos publicados | Agentic y evidencia por importador pendientes |
| 1 | Generación acotada, comprobación del PDF y archivo manual según [Plan113](../../../../mvp/113-nodia-cv-implementation-plan.md) | Sin herramientas registradas o fragmentos publicados | Implementación, pruebas del flujo y evidencia por importador pendientes |

La ampliación local se registra en la revisión de modo demo.
Sus casos de aceptación se verifican por separado de los contratos
autenticados de preparación y archivo.
[Modo demo de Nodia](../../general-settings/features/browser-demo-mode.md#evolución-y-compatibilidad).

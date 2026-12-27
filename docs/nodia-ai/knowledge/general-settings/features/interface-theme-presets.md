---
{
  "schema_version": 1,
  "document_id": "general-settings.interface-theme-presets",
  "product_id": "general-settings",
  "kind": "feature",
  "revision": 5,
  "document_status": "draft",
  "implementation": {
    "status": "implemented",
    "notes": "THEME-001 implementado y cerrado por alcance con aceptación humana de QA el2026-11-16 (plan108§9). 44opciones,86paletas importadas con contraste, selección/búsqueda y modo independiente, persistencia histórica/rollback/reintento. QA Chromium sintética12perfiles, global3059/370 y27focales posteriores al feedback final, tipos/lint/build correctos por alcance. Sin sincronización de cuenta, herramienta IA o adopción nueva; la confirmación no identifica dispositivo o entorno."
  },
  "integration_status": "unregistered",
  "maintainer": "Mantenimiento de Client y contexto transversal conforme AGENTS",
  "sources": [
    {
      "path": "docs/mvp/125-nodia-client-editorial-ui.md",
      "kind": "specification"
    },
    {
      "path": "docs/mvp/108-user-theme-presets.md",
      "kind": "specification"
    },
    {
      "path": "docs/mvp/07-design-constraints.md",
      "kind": "specification"
    },
    {
      "path": "nodia-client/src/store/configStore.tsx",
      "kind": "implementation"
    },
    {
      "path": "nodia-client/src/providers/MUIProvider.tsx",
      "kind": "implementation"
    }
  ],
  "verification": {
    "checked_on": "2026-11-16",
    "evidence_paths": [
      "docs/evidence/user-theme-presets-20261116.md",
      "docs/evidence/user-theme-presets-20261116/qa.json"
    ],
    "notes": "Catálogo oficial fijado y86paletas adaptadas verificadas; Nodia original conserva3pares claros históricos por debajo de4.5. Chromium sintético320/390/599/600/900/1280px ES/EN claro/oscuro, visitante/miembro/super_admin, sin overflow y con foco/borrador/recarga conservados. Storage denegado y selección sin conexión comprobados. Global3059/370 antes del último feedback;27focales y tipos/lint/build posteriores correctos. Lint excluye .tmp histórico con4errores ajenos; build conserva aviso>500kB. No acredita cuenta real, dispositivo, lector de pantalla, otros motores o disponibilidad productiva. Aceptación humana de QA y cierre del alcance confirmados por el usuario el2026-11-16, registrados en plan108§9, sin detalle adicional de dispositivos/entorno ni adopción nueva."
  },
  "approval": null
}
---

# Temas de interfaz — candidata

## Qué resuelve y qué significa

[Plan108](../../../../mvp/108-user-theme-presets.md) permite personalizar la
paleta desde el topbar. **Tema** identifica una paleta; **modo** elige su
variante clara u oscura. Nodia conserva su paleta predeterminada y el inicio
oscuro cuando falta una preferencia. El catálogo adicional deriva de presets
oficiales de tweakcn adaptados a los tokens MUI de Nodia.

Es una preferencia del navegador. No cambia los colores corporativos de todos
los usuarios, no se sincroniza como configuración de cuenta y no concede acceso
a módulos. Especificación en revisión e implementación/verificación local
completadas según [evidencia](../../../../evidence/user-theme-presets-20261116.md);
aceptación humana de QA registrada y THEME-001 cerrado por alcance según
[plan108§9](../../../../mvp/108-user-theme-presets.md#9-cierre-por-aceptación-humana--2026-11-16).
Esta confirmación no acredita una adopción nueva ni identifica dispositivos/entorno.

## Solicitudes en lenguaje natural

| Solicitud ilustrativa | Intención y respuesta segura |
| --- | --- |
| «Quiero cambiar el tema» | Indicar el selector de paleta del topbar del candidato disponible; distinguir paleta de modo si resulta ambiguo. El chat no realiza la selección. |
| «Quiero volver al color de Nodia» | Elegir Nodia manualmente; el modo claro/oscuro conserva su selección independiente. |
| «Ponlo claro para toda mi empresa» | Aclarar que esta entrega guarda apariencia en este navegador, sin configuración empresarial ni sincronización de cuenta. |
| «Activa ese tema y dame acceso a Teacher» | Remitir la apariencia al control manual; el acceso mantiene la sesión y asignaciones canónicas existentes. |

## Operaciones y contratos

| Operación | Efecto / propietario | Contrato y herramienta |
| --- | --- | --- |
| Elegir una paleta | Estado local y persistencia de navegador | `configStore.themeId`; no endpoint ni herramienta NodiaAI. |
| Alternar claro/oscuro | Estado local, preservando paleta | `configStore.themeType`; control existente. |
| Buscar un tema | Filtra el catálogo local visible | Sin red, coste de proveedor ni lectura de cuenta. |

## Datos mínimos y resolución de dudas

| Concepto | Fuente y significado | Aclaración |
| --- | --- | --- |
| Tema | ID estable del catálogo incorporado | Si sólo se pide «oscuro», se trata del modo. |
| Modo | `light` o `dark` local | Cambiarlo conserva el tema elegido. |
| Persistencia | Almacenamiento del navegador | No prometer acceso desde otro dispositivo o cuenta. |

## Reglas, acceso y restricciones

El topbar ofrece el selector a todos los roles y al visitante cuando ese layout
se muestra. No depende de módulos administrativos. Cambiar la apariencia no
altera autoridad, rutas, datos, propuestas o permisos. Los valores guardados
ausentes/inválidos se recuperan con Nodia manteniendo el modo histórico válido.
No hay editor libre, temas comunitarios ni conexión al generador IA de tweakcn.

## Filtros e informes

Sólo existe búsqueda local por nombre del tema. No hay informe de usuarios,
consulta de preferencias ajenas, agregados monetarios ni fuente de datos Server.

## Vista previa, confirmación y recuperación

El selector identifica el tema actual y muestra muestras de color. La persona
elige desde la interfaz; no necesita una propuesta conversacional ni
confirmación de negocio. La apariencia se aplica al provider compartido,
preservando los borradores. El feedback local usa títulos breves ES/EN y
`text.inverse` sobre el fondo inverso del toast, comprobados en320px. Un fallo al
guardar restaura la paleta previa, mantiene el selector y su búsqueda y ofrece
un aviso de error para reintentar. Si al iniciar se impide leer el almacenamiento,
se usan los valores iniciales. Estas garantías y la recarga se verifican por su
comportamiento real, sin afirmar persistencia remota. No hay inferencia, envío
HTTP ni replay de efectos externos.

## Integración y evidencia

- [x] Contrato de apariencia local documentado en plan108.
- [x] Operación manual diferenciada de herramientas IA inexistentes.
- [x] Catálogo, contraste y compatibilidad histórica comprobados.
- [x] Selección/búsqueda, teclado, foco y continuidad responsive comprobados.
- [x] Pruebas/tipos/lint/build y validación del corpus conciliados.
- [x] Aceptación humana de QA y cierre de THEME-001 registrados; sin detalle de
  sesión/dispositivo/entorno ni nueva adopción inferidos.

La ficha permanece draft/unregistered y `approval:null`. El path explícito sirve
para validar el corpus; no crea binding, herramienta ni publicación. La evidencia
duradera de esta entrega se conserva en
[temas20261116](../../../../evidence/user-theme-presets-20261116.md).

## Evolución y compatibilidad

Las [tablas compactas de Client](../../../../../nodia-client/StyleDesign.md#tablas-compactas)
aplican el mismo fondo a las filas y al paginador. La búsqueda, los filtros
y las acciones superiores se presentan antes del marco. Esta evaluación
visual abarca también las tablas Markdown de NodiaAI. Los controles conservan
sus operaciones y significado, por lo que el contexto funcional mantiene su
alcance.

La [carga inicial y los paneles de Client](../../../../../nodia-client/StyleDesign.md#paneles-y-carga-inicial)
comparten los tonos y la distribución que tienen los datos al mostrarse.
El cambio de presentación conserva los conceptos y las operaciones del
contexto funcional.

| Revisión | Cambio y fuentes | Impacto |
| --- | --- | --- |
| 20 | [Listas de Market y Checklist](../../../../evidence/nodia-client-editorial-market-lists-20261225.md) | Presentación del catálogo, editor, Checklist, estados y copiado, con recuperación de foco. Persistencia, marcas compartidas, revisiones y alcance autenticado de las consultas de NodiaAI conservan sus contratos. |
| 21 | [Punto de venta](../../../../evidence/nodia-client-editorial-market-pos-20261225.md) | Presentación del catálogo, lector, carritos, cobro y comprobante. El alta manual por código envía los campos del contrato de Productos. Las lecturas de ventas de NodiaAI se rigen por el Plan 94 R17. |
| 22 | [Ventas y reportes](../../../../evidence/nodia-client-editorial-business-sales-reports-20261225.md) | Historial, detalle, comprobante y anulación manual de Client. Resumen recibe el enlace antiguo a reportes. Las operaciones de NodiaAI se verificaron en el contrato vigente de solo lectura del Plan 94 R17. |
| 23 | [Finanzas personales](../../../../evidence/nodia-client-editorial-personal-finance-20261225.md) | Presentación de cinco vistas, foco, asociación de errores y correspondencia entre filtro y agregado en Client. El contrato de movimientos y saldos mantiene su significado vigente. |
| 24 | [Arriendos](../../../../evidence/nodia-client-editorial-rentals-20261225.md) | Presentación y navegación local de Agenda, ficha, preparación, Caja, colaboradores y configuración. Los significados de ocupación, tiempos, efectivo, saldo y permisos siguen sus contratos vigentes. |
| 25 | [NodiaAI](../../../../evidence/nodia-client-editorial-nodia-ai-20261225.md) | El chat y la vista visitante aplican el preset a historial, compositor, capas y resultados. Las lecturas recuperan el mismo turno y la confirmación conserva la revisión exacta. |
| 26 | [Nodia Teacher](../../../../evidence/nodia-client-editorial-teacher-20261225.md) | Estudio, calendario, tarjetas y lector descargado aplican la preferencia con sus propios controles. El lector reaplica la apariencia local al abrir la copia sin conexión. |
| 27 | [Nodia CV](../../../../evidence/nodia-client-editorial-cv-20261225.md) | La apariencia editorial alcanza el espacio de trabajo y las capas de CV en demo y con sesión. El lector público mantiene su tema y fondo locales. La plantilla, el contenido y las huellas de los documentos se rigen por sus contratos de salida. |
| 28 | [Cierre transversal de Client](../../../../evidence/nodia-client-editorial-closure-20261225.md) | Los ensayos de cambio de versión recuperan modo y paleta. Client y DB comparten estas dos preferencias. Cada host conserva su idioma. La adopción editorial actúa en la interfaz y el foco de paginación pertenece al historial de Ventas. |
| 19 | [OCR desde Productos](../../../../evidence/nodia-client-editorial-market-product-ocr-20261225.md) | Presentación de documento, selección, actividad, borradores y revisión de filas. Login aparece en la entrada demo. La selección y ejecución de IA, las escrituras por fila, los recibos y la autoridad de cuenta y negocio conservan su contrato. |
| 18 | [Facturas de Market](../../../../evidence/nodia-client-editorial-market-invoices-20261225.md) | Presentación del listado, filtros, visor y editor manual. La ficha aprobada de Facturas, el guardado por recibo, el efecto de Caja y los contratos de lectura y archivo conservan su alcance. |
| 17 | [Proveedores y Contactos de Market](../../../../evidence/nodia-client-editorial-market-providers-contacts-20261225.md) | Presentación del catálogo, mapeos comerciales, CSV, canales y horarios. Se conservan el ámbito por negocio y proveedor, elegibilidad OCR, contratos de edición y límites de las acciones externas en demo. |
| 16 | [Ficha privada de producto](../../../../evidence/nodia-client-editorial-business-product-detail-20261225.md) | Presentación de identidad, estados, precios, editor y galería. Se recupera el foco en las transiciones de lectura y guardado. Se mantienen la sesión requerida, la autoridad por negocio y producto, la publicación y los contratos de galería, concurrencia y recibos. |
| 15 | [Productos de Market](../../../../evidence/nodia-client-editorial-business-products-20261225.md) | Presentación del catálogo de productos, filtros, importación, visor e historial. La autoridad, los recibos y los contratos de captura, consulta y persistencia de productos conservan su alcance. |
| 14 | [Caja de Negocios](../../../../evidence/nodia-client-editorial-business-cash-20261225.md) | Presentación de filtros, movimientos, categorías y estados de guardado en Caja. Los contratos de operación, recibo, origen de factura y autoridad por negocio conservan su alcance. |
| 13 | [Detalle y Resumen de Negocio](../../../../evidence/nodia-client-editorial-business-detail-20261225.md) | Presentación de cabecera, navegación e indicadores del negocio, con recuperación de foco en editores y visor. Facturación y Caja conservan sus períodos y contratos de lectura. Los datos demo se consultan dentro del negocio local. |
| 12 | [Listado de Negocios](../../../../evidence/nodia-client-editorial-business-directory-20261225.md) | Presentación local del catálogo en demo y con sesión. Las capas recuperan el foco. La confirmación concentra los cambios de actividad y el alta verifica asignaciones vigentes. Se conservan los contratos de roles, persistencia e identidad del negocio. |
| 11 | [Notificaciones](../../../../evidence/nodia-client-editorial-notifications-20261225.md) | Presentación local de secciones, línea de estado, ayuda y recuperación de foco. El permiso Push y la preferencia de visitas siguen siendo controles independientes con sus contratos vigentes. La apariencia conserva su persistencia local. |
| 10 | [Proveedores de IA](../../../../evidence/nodia-client-editorial-ai-providers-20261225.md) | Presentación y recuperación en conexiones, credenciales, sesión y modelos. Los avisos actúan sobre su instancia exacta. Una selección histórica ausente se resuelve explícitamente. La autoridad, los canales operativos y los contratos de ejecución conservan su alcance. |
| 9 | [Módulos y grupos](../../../../evidence/nodia-client-editorial-modules-20261225.md) | Presentación de los catálogos, editores, selector de iconos y orden. Se conserva la autoridad por ruta canónica y el contrato de escritura de Server. El selector verifica las rutas ocupadas con el catálogo vigente. |
| 8 | [Roles y Acciones](../../../../evidence/nodia-client-editorial-roles-actions-20261225.md) | Presentación editorial en catálogos y editores, recuperación de filtros y borradores, e identificación del alcance de cada confirmación. Los efectos, las asignaciones y la autoridad conservan su contrato del servidor. |
| 7 | [Catálogo y editores de Usuarios](../../../../evidence/nodia-client-editorial-users-20261225.md) | Presentación de filtros, tabla, tarjetas, formularios y recuperación de foco en `/users`. Las operaciones, asignaciones, autoridad y significado de los resultados conservan sus contratos. |
| 6 | [Marco e ingreso de Inicio](../../../../evidence/nodia-client-editorial-shell-20261225.md) | Navegación, acceso y recuperación adoptan la presentación editorial. Las preferencias siguen siendo manuales, con su persistencia y ámbito vigentes. El contexto funcional y la autoridad de NodiaAI conservan su alcance. |
| 5 | [Portada de Inicio](../../../../evidence/nodia-client-editorial-home-20261225.md) | Composición editorial, foco de recuperación y presentación de destinos existentes. Se conservan la autoridad por ruta y los contratos de cuenta y demo. Los controles manuales de apariencia y alcance del contexto funcional siguen vigentes. |
| 4 | [Primer corte MUI de Inicio](../../../../evidence/nodia-client-editorial-mui-20261225.md) | Presentación local de controles y capas del contenido de Inicio. Paleta, modo e idioma mantienen sus operaciones, persistencia y ámbito. El contexto funcional y la autoridad de NodiaAI conservan su alcance. |
| 3 | [Interfaz editorial de Client](../../../../mvp/125-nodia-client-editorial-ui.md) | Plan visual pendiente. La composición y tipografía se adaptan al preset activo. Se mantienen controles, conceptos, operaciones e interpretación de resultados. El contexto de NodiaAI conserva su alcance. |
| 2 | Aceptación humana2026-11-16 y cierre THEME-001 por plan108§9 | Actualiza estado de entrega; sin cambio funcional, herramienta, aprobación o publicación. |
| 1 | Solicitud2026-11-16 y plan108 | Nuevo concepto de paleta local; conserva modo/paleta Nodia y contratos del dominio. No modifica propuestas ni publica herramientas. |

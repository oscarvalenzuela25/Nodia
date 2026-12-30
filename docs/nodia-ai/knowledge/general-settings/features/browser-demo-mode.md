---
{
  "schema_version": 1,
  "document_id": "general-settings.browser-demo-mode",
  "product_id": "general-settings",
  "kind": "feature",
  "revision": 12,
  "document_status": "draft",
  "implementation": {
    "status": "implemented",
    "notes": "Client ofrece navegación sin sesión, acceso rápido y restablecimiento en IndexedDB. El candidato local incluye Teacher, CV, Finanzas, Arriendos y las operaciones manuales de Negocios documentadas en Plan117."
  },
  "integration_status": "not_applicable",
  "maintainer": "Mantenimiento de Client y Ajustes Generales conforme AGENTS",
  "sources": [
    {
      "path": "docs/mvp/117-browser-demo-mode-plan.md",
      "kind": "specification"
    },
    {
      "path": "docs/architecture/decisions/ADR-125-local-browser-demo-mode.md",
      "kind": "specification"
    },
    {
      "path": "docs/mvp/14-authentication.md",
      "kind": "specification"
    },
    {
      "path": "docs/mvp/110-market-shopping-lists-plan.md",
      "kind": "specification"
    }
  ],
  "verification": {
    "checked_on": "2026-12-01",
    "evidence_paths": ["docs/mvp/117-browser-demo-mode-plan.md", "docs/evidence/demo-activation-local-20261201.md"],
    "notes": "La evidencia local registra navegación, sesión, persistencia, operaciones por producto y el ensayo de reversión. Adopción pública por CI/CD."
  },
  "approval": null
}
---

# Modo demo de Nodia — contexto funcional para NodiaAI

## Qué resuelve y qué significa

El [Plan117](../../../../mvp/117-browser-demo-mode-plan.md) propone que una
visita anónima pueda recorrer Nodia y probar operaciones manuales en un conjunto
de datos local del navegador. Las funciones privadas o de IA muestran una
previsualización bloqueada. El candidato de Client permite recorrer la app,
guardar un acceso rápido, crear calendarios y tarjetas, gestionar perfiles de
CV, registrar movimientos, deudas y reservas, operar Productos con fotos del
navegador, Proveedores y Contactos con visitas, Listas de Market, facturas
manuales con adjuntos, Caja y POS de un negocio de prueba. Inicio permite
restablecer los datos locales.

## Solicitudes en lenguaje natural

| Solicitud ilustrativa | Intención | Datos faltantes/ambigüedad | Respuesta operativa prevista |
| --- | --- | --- | --- |
| «Quiero probar el calendario de estudio». | Probar un caso manual. | Perfil del navegador. | Abrir Nodia Teacher y elegir Calendario de estudio. Puede crear uno o importar un plan JSON. |
| «Quiero dejar Noticias como acceso rápido». | Cambiar la sección enlazada en Inicio demo. | Sesión visitante y almacenamiento disponible. | En Inicio seleccionar Noticias y guardar. La lectura de Noticias requiere sesión. |
| «¿Dónde quedó mi negocio de ejemplo?». | Encontrar un registro. | Si se creó en demo o en una cuenta. | Aclarar el contexto. En demo, abrir Negocios en el mismo perfil del navegador. |
| «Pasa estos datos a mi cuenta». | Trasladar datos locales. | Alcance del origen y destino. | Explicar que los datos se quedan en su contexto. Una operación en la cuenta crea su propio registro autenticado. |
| «Genera las tarjetas en demo». | Solicitar una generación. | La acción es de IA. | Remitir a iniciar sesión para generación. La biblioteca manual se abre en la pestaña Tarjetas. |
| «Quiero mi CV con el perfil de demo». | Preparar un CV general local. | Elegir un perfil guardado en el navegador. | En **Generar CV**, preparar y revisar el PDF. Poner el nombre al guardar. Buscar la versión en **CV guardados** para cambiar su nombre o descargarla con otra plantilla. |
| «Quiero probar una deuda y ver el saldo». | Probar un registro manual de Finanzas. | Categoría, monto y pagos de prueba. | Abrir Finanzas personales y elegir Préstamos y deudas. Los movimientos vinculados se consultan en el navegador que los guardó. |
| «¿Puedo probar una reserva en demo?». | Probar el flujo manual de Arriendos. | Alojamiento de ejemplo, fechas y datos de prueba. | Abrir Reservas de alojamiento y crear un alojamiento local. La disponibilidad se calcula con las reservas y bloqueos del navegador. |
| «Quiero hacer una venta de prueba». | Usar el POS manual. | Negocio, producto, cantidad y medio de pago de prueba. | Abrir el negocio de la demo y elegir Punto de venta. El comprobante y el stock se guardan al confirmar. |
| «Quiero preparar una lista de compras de prueba». | Crear y marcar una lista manual. | Negocio, catálogo de productos y cantidades. | Abrir Listas en el negocio de demo. La lista y su checklist se guardan localmente y el texto se puede copiar. |
| «Quiero agregar una foto a un producto en demo». | Guardar una imagen local desde Productos. | Producto, negocio y archivo JPEG, PNG o WebP. | Abrir el editor de producto, seleccionar o retirar la imagen, revisar la vista previa y guardar. La foto queda en el navegador con el producto. |
| «Quiero probar una factura manual y ver el egreso». | Registrar una factura local ligada a Caja. | Negocio, importe, fecha y categoría de egreso. | Abrir Facturas y registrar manualmente. El adjunto admitido queda en el navegador y Caja muestra el egreso vinculado. |
| «Quiero dejar agendada una visita en demo». | Guardar un horario o una fecha local. | Negocio, proveedor y contacto. | Abrir Proveedores y elegir Contactos. Los envíos de recordatorios requieren sesión. |

## Operaciones y contratos

| Operación | Efecto | Herramienta y estado | Resultado previsto |
| --- | --- | --- | --- |
| Explorar y consultar | Abre vistas de presentación y muestra el acceso rápido. | DEMO-01 y DEMO-02 en Client. | Navegación y elección del navegador actual. |
| Guardar el acceso rápido | Persiste una sección del catálogo demo en IndexedDB. | UI implementada en DEMO-02. | Enlace disponible tras recargar, con revisión para detectar cambios concurrentes. |
| Guardar datos de un producto | Persiste registros mediante el adaptador del dominio. | [Teacher](../../studies/README.md#calendario-y-tarjetas-sin-sesión--candidato-2026-11-30), [Perfiles](../../nodia-cv/features/profiles.md#perfiles-en-demo--candidato-2026-11-30), [Finanzas](../../personal-finance/README.md#finanzas-sin-sesión--candidato-2026-11-30) y [Arriendos](../../reservations/README.md#arriendos-sin-sesión--candidato-2026-11-30). | Confirmación del guardado local o error recuperable. |
| Restablecer demo | Borra los registros locales de todos los productos demo y reinstala la semilla. | UI de Inicio con confirmación explícita. | Acceso rápido inicial y actualización de las demás pestañas. |
| Abrir una función privada | Muestra el aviso y permite ir a Login. | UI implementada en DEMO-01. La operación privada usa su contrato autenticado vigente. | Recuperación del destino cuando lo permita el acceso de la cuenta. |

## Datos mínimos y resolución de dudas

La sesión de aplicación y el perfil local son contextos distintos. Los datos de
una operación demo se validan según el dominio. No pedir credenciales, datos
privados o información de otra cuenta para probar el flujo. Ante dudas sobre el
origen de un registro, aclarar primero dónde se creó.

## Reglas, acceso y restricciones

La propuesta se aplica al estado `anonymous`. Restauración y fallos de sesión
siguen la recuperación de [Autenticación](../../../../mvp/14-authentication.md).
NodiaAI, Noticias y los generadores de IA requieren sesión. El CV general
de demo y su PDF guardado forman parte de los datos locales de CV.
[CV general en modo demo](../../nodia-cv/features/tailoring-and-verified-versions.md#cv-general-en-modo-demo).
Las operaciones manuales de Teacher, CV, Finanzas y Arriendos dependen de
IndexedDB. Iniciar sesión abre los datos de cuenta y salir recupera los datos
de demo del mismo origen y perfil del navegador. Cada contexto conserva sus
registros. Se excluyen las transferencias y la sincronización entre ambos.
Las secciones bloqueadas incluyen una
entrada al Login y comprobación de autoridad después de validar la sesión.
El navegador guarda el acceso rápido para ese origen y perfil. El
restablecimiento solo abre la base local de la demo y preserva cuentas,
preferencias visuales y copias privadas.

## Filtros e informes

Cada pantalla lee y agrega los registros de su propio contexto conforme al
contrato de la superficie. Un reporte de demo usa los registros locales y su
período, moneda, estado y unidad aplicables. El modo demo carece de capacidad
para responder consultas conversacionales sobre esos registros.

El selector del POS demo muestra los productos activos del negocio. Si un
producto controla stock y está agotado, se ve en el selector. El permiso
de venta con saldo cero o la reposición de stock permiten añadirlo al
carrito. [Plan117 §16](../../../../mvp/117-browser-demo-mode-plan.md#16-visibilidad-del-catálogo-en-el-pos-demo--2026-12-29).

## Vista previa, confirmación y recuperación

La persona confirma el restablecimiento y las operaciones manuales que lo
requieran desde su interfaz. Ante error de persistencia, conservar el borrador y
ofrecer reintento. Abrir una vista bloqueada muestra la previsualización y su CTA.

## Integración y evidencia

`not_applicable` corresponde a un flujo de Client sin sesión. Los registros
locales no se exponen a las herramientas ni al contexto ejecutable de NodiaAI.
La ficha consta como borrador y el QA sigue el checklist del Plan117.

## Evolución y compatibilidad

| Revisión | Cambio y fuentes | Impacto |
| --- | --- | --- |
| 1 | Especificación en Plan117 y ADR125 propuesto. | Nueva ficha candidata de una experiencia de Client. |
| 2 | DEMO-01 incorpora la presentación sin sesión y el retorno por destino. | Ficha parcial. Operaciones manuales y persistencia pendientes. |
| 3 | DEMO-02 persiste un acceso rápido y agrega restablecimiento confirmado. | Operaciones locales de dominio pendientes. |
| 4 | DEMO-03 habilita Calendario, Tarjetas y perfiles de CV en Client. | Operaciones manuales por visitante, sin herramienta conversacional registrada. |
| 5 | DEMO-04 añade Finanzas y Arriendos en IndexedDB. | Saldos y disponibilidad calculados sobre el conjunto local del visitante. |
| 6 | DEMO-05 añade Productos, inventario y ventas del POS. | Historial, comprobantes y reportes de prueba. [Negocios](../../businesses/README.md#productos-inventario-y-pos-sin-sesión--candidato-2026-11-30). |
| 7 | Precisa la separación permanente entre demo y cuenta en Plan117 y añade Listas del candidato de Negocios. | Cambiar de sesión conserva ambos ámbitos. Las listas, cantidades y marcas de demo se guardan en IndexedDB. [Plan110](../../../../mvp/110-market-shopping-lists-plan.md#12-listas-de-market-en-modo-demo--2026-12-01). |
| 8 | Completa las operaciones manuales de Negocios de la matriz Plan117 y verifica el cambio entre demo y cuenta. | Proveedores, contactos, visitas, facturas, fotos, adjuntos y Caja se guardan por negocio en el navegador. [Evidencia local](../../../../evidence/demo-activation-local-20261201.md). |
| 10 | Añade nombre al guardar, renombrado y descarga por plantilla desde el CV local. | Candidato de Client. [Plan117 §15](../../../../mvp/117-browser-demo-mode-plan.md#15-nombre-y-selección-de-plantilla-en-cv-guardados--2026-12-09). |
| 9 | Amplía CV general y PDFs guardados al navegador. | El restablecimiento abarca los archivos locales. [Plan117 §14](../../../../mvp/117-browser-demo-mode-plan.md#14-cv-general-y-pdfs-locales--2026-12-08). |
| 11 | El POS demo muestra el producto activo agotado e indica cuándo está bloqueado. | Recorrido local verificado. [Plan117 §16](../../../../mvp/117-browser-demo-mode-plan.md#16-visibilidad-del-catálogo-en-el-pos-demo--2026-12-29). |
| 12 | Productos y POS muestran la foto local de IndexedDB. | Previsualización en catálogo y venta manual de demo. [Plan117](../../../../mvp/117-browser-demo-mode-plan.md#fotos-manuales-de-productos--2026-12-01). |

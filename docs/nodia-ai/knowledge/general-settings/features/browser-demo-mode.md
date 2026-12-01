---
{
  "schema_version": 1,
  "document_id": "general-settings.browser-demo-mode",
  "product_id": "general-settings",
  "kind": "feature",
  "revision": 6,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "Client ofrece navegación sin sesión, acceso rápido y restablecimiento en IndexedDB. El candidato local incluye Teacher, CV, Finanzas, Arriendos y el alcance de Productos, inventario y POS de Negocios."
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
    }
  ],
  "verification": {
    "checked_on": "2026-11-30",
    "evidence_paths": ["docs/mvp/117-browser-demo-mode-plan.md"],
    "notes": "Plan117 §8 a §12 registran el alcance local y la verificación de navegación, sesión, IndexedDB y adaptadores por producto. Adopción pendiente."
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
CV, registrar movimientos, deudas y reservas, operar Productos y el POS de
un negocio de prueba y restablecer los datos locales.

## Solicitudes en lenguaje natural

| Solicitud ilustrativa | Intención | Datos faltantes/ambigüedad | Respuesta operativa prevista |
| --- | --- | --- | --- |
| «Quiero probar el calendario de estudio». | Probar un caso manual. | Perfil del navegador. | Abrir Nodia Teacher y elegir Calendario de estudio. Puede crear uno o importar un plan JSON. |
| «Quiero dejar Noticias como acceso rápido». | Cambiar la sección enlazada en Inicio demo. | Sesión visitante y almacenamiento disponible. | En Inicio seleccionar Noticias y guardar. La lectura de Noticias requiere sesión. |
| «¿Dónde quedó mi negocio de ejemplo?». | Encontrar un registro. | Si se creó en demo o en una cuenta. | Aclarar el contexto. En demo, abrir Negocios en el mismo perfil del navegador. |
| «Pasa estos datos a mi cuenta». | Trasladar datos locales. | Alcance del origen y destino. | Informar el alcance local del demo y dirigir al flujo autenticado correspondiente. |
| «Genera las tarjetas en demo». | Solicitar una generación. | La acción es de IA. | Remitir a iniciar sesión para generación. La biblioteca manual se abre en la pestaña Tarjetas. |
| «Quiero probar una deuda y ver el saldo». | Probar un registro manual de Finanzas. | Categoría, monto y pagos de prueba. | Abrir Finanzas personales y elegir Préstamos y deudas. Los movimientos vinculados se consultan en el navegador que los guardó. |
| «¿Puedo probar una reserva en demo?». | Probar el flujo manual de Arriendos. | Alojamiento de ejemplo, fechas y datos de prueba. | Abrir Reservas de alojamiento y crear un alojamiento local. La disponibilidad se calcula con las reservas y bloqueos del navegador. |
| «Quiero hacer una venta de prueba». | Usar el POS manual. | Negocio, producto, cantidad y medio de pago de prueba. | Abrir el negocio de la demo y elegir Punto de venta. El comprobante y el stock se guardan al confirmar. |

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
NodiaAI, Noticias, los generadores de IA y CV guardados requieren sesión.
Las operaciones manuales de Teacher, CV, Finanzas y Arriendos dependen de
IndexedDB. Inicio y cierre
de sesión conservan los datos separados. Las secciones bloqueadas incluyen una
entrada al Login y comprobación de autoridad después de validar la sesión.
El navegador guarda el acceso rápido para ese origen y perfil. El
restablecimiento solo abre la base local de la demo y preserva cuentas,
preferencias visuales y copias privadas.

## Filtros e informes

Cada pantalla lee y agrega los registros de su propio contexto conforme al
contrato de la superficie. Un reporte de demo usa los registros locales y su
período, moneda, estado y unidad aplicables. El modo demo carece de capacidad
para responder consultas conversacionales sobre esos registros.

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

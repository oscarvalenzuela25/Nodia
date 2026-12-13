---
{
  "schema_version": 1,
  "document_id": "nodia-ecommerce.multi-store-operations",
  "product_id": "nodia-ecommerce",
  "kind": "feature",
  "revision": 19,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "EC-F1-21C verifica Market demo. EC-F1-21D añade el gestor de referencia y los escenarios por administrador en el candidato de laboratorio. EC-F1-14 añade API administrativa, permisos y seguimiento de entrega en laboratorio. EC-F1-15 incorpora posventa en laboratorio con Fintoc simulado y compras reales deshabilitadas. EC-F1-16 incorpora conciliación y reportes por API en laboratorio con extractos sintéticos. EC-F1-17 registra obligaciones fiscales y avisos por pedido en laboratorio. Sin correo ni emisión reales. EC-F1-18 integra el panel de pedidos, finanzas y privacidad de ensayo en Market."
  },
  "integration_status": "unregistered",
  "maintainer": "PENDIENTE de designación por el proyecto Nodia",
  "sources": [
    {
      "path": "docs/evidence/ecommerce-reference-pilot-market-20261213.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/ecommerce-reference.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-18-market-operations-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-client/src/modules/business/pages/BusinessDetail/components/EcommerceTab/Operations/OrderWorkspace.tsx",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-17-communications-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/communication.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/notifications/notification-worker.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/fiscal/fiscal.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/checkout/cart-pilot.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-16-settlements-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/settlement.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/settlements/apply-statement.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/settlements/financial-report.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/settlements/reconcile-case.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-15-aftercare-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/aftercare.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/aftercare/refund-admission.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/aftercare/refund-worker.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/aftercare/returns.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/order-command.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/order-read.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-client/src/modules/business/pages/BusinessDetail/components/EcommerceTab/StorePermissionsView.tsx",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/reference/reference-settings.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/evidence/ecommerce-f1-21d-reference-settings-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-client/src/modules/business/infrastructure/demoEcommerce.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/reference-template-and-demo.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/market-f0.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/shared-runtime.md",
      "kind": "specification"
    },
    {
      "path": "docs/mvp/118-nodia-ecommerce-research-plan.md",
      "kind": "specification"
    },
    {
      "path": "docs/architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/integrations-and-chile.md",
      "kind": "specification"
    },
    {
      "path": "nodia-server/src/ecommerce/ecommerce.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/use-case/ecommerce-store-draft.use-case.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/storefront/storefront.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/ecommerce/ecommerce-store-admin.controller.ts",
      "kind": "implementation"
    }
  ],
  "verification": {
    "checked_on": "2026-12-12",
    "evidence_paths": [
      "docs/evidence/ecommerce-f1-18-market-operations-local-20261212.md",
      "docs/evidence/ecommerce-f1-17-communications-local-20261212.md",
      "docs/evidence/ecommerce-f1-16-settlements-local-20261212.md",
      "docs/evidence/ecommerce-f1-15-aftercare-local-20261212.md",
      "docs/evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md",
      "docs/evidence/ecommerce-f1-21c-market-demo-20261212.md",
      "docs/evidence/ecommerce-f0-08-market-activation-20261210.md",
      "docs/evidence/ecommerce-f0-09-market-draft-20261210.md",
      "docs/evidence/ecommerce-f1-01-two-stores-20261210.md",
      "docs/evidence/ecommerce-f1-02-store-domains-20261210.md",
      "docs/evidence/ecommerce-f1-20-pages-preview-20261211.md"
    ],
    "notes": "Doble comercio en PostgreSQL aislado, verificación DNS y TLS del dominio y permisos por colaboración activa. Probados despacho, retiro manual, aislamiento, cancelación y captura tardía en PostgreSQL. Verificados reintegros, devolución por lotes, reembolsos parciales y totales, concurrencia, recuperación y seguimiento privado. Verificados control de Bruma por 32.570 CLP, recuperación, diferencias, aislamiento y exportación acotada. Verificados contrato descargable, siete avisos de servicio y dos modelos fiscales con ajustes en laboratorio. EC-F1-18 incorpora pruebas de navegador y contratos HTTP de operaciones por tienda en laboratorio."
  },
  "approval": null
}
---

# Alta, dominios y operación de tiendas — contexto funcional para NodiaAI

El contrato técnico propone publicación del contenido, control separado de nuevas compras y operación del ciclo de datos.
[Especificación técnica](../../../../features/nodia-ecommerce/implementation/shared-runtime.md).

## Qué resuelve y qué significa

La propuesta permite habilitar una tienda para un negocio con configuración
propia y verificar el proceso con dos comercios. El dominio es un alias
verificado de una tienda. Su ID conserva identidad aunque se cambie el dominio.
En el candidato local, el dueño o `super_admin` abre
Negocios → Market → Ecommerce en el negocio autorizado. La lectura
muestra el nombre registrado o el aviso de tienda sin configurar.
EC-F0-09 permite configurar y guardar el borrador interno y las
categorías planas. La plantilla mantiene Inicio y Productos y permite
activar Nosotros, Contacto y Preguntas frecuentes por tienda. Apagar
una sección conserva su contenido para otro guardado.
EC-F1-02 agrega Configuración, Dominios y Permisos en Market.
El dueño o `super_admin` registra el host, consulta el TXT, verifica
DNS y TLS y elige el principal. Puede activar, pausar, reanudar o
retirar la tienda. Puede conceder lectura o edición de ajustes a un
colaborador activo del negocio. La revisión publicada conserva su
identidad y se administra en el flujo editorial. El candidato de
Server también admite la vinculación administrada de
`ecommerce.nodia-tools.cv`, mediante un comando de operador que
comprueba la asociación activa en Pages. Vincular conserva el
canónico de la tienda hasta elegir el principal. La prueba se
ejecutó con PostgreSQL descartable.
[Evidencia A/B](../../../../evidence/ecommerce-f1-02-store-domains-20261210.md) ·
[F0 de Market](../../../../features/nodia-ecommerce/implementation/market-f0.md) ·
[Producto](../README.md) · [Plan118 §2](../../../../mvp/118-nodia-ecommerce-research-plan.md#2-piloto-comercial-propuesto).

EC-F1-20 prepara el subdominio de Pages existente con un comando de
operador que acredita el proyecto y el hostname, exige una sesión
vigente de `super_admin` y registra el vínculo por negocio y tienda.
El preview con datos sintéticos se verificó en Pages. El corte anterior
queda en pausa. El alcance propuesto incorpora un negocio semilla protegido
contra borrado que empieza con Market y sin tienda activa. EC-F1-21B
acreditó el alta manual y la selección única de referencia por su dueño
`super_admin` en laboratorio. EC-F1-21C incorpora **Abrir Market demo**,
disponible con sesión vigente o como visitante. En demo, una segunda
activación pide desactivar primero el negocio seleccionado. Desactivar
preserva el borrador y la publicación. El restablecimiento de la demo limpia
los registros y la selección de ese perfil. EC-F1-21D añade el gestor de
referencia en Ajustes Generales. El propietario activo puede consultar su
estado y abrir la vitrina privada. Los administradores autorizados pueden
guardar su propio escenario de demo. La selección se audita por versión y
sólo afecta la previsualización simulada. En el modo dedicado de
Market de referencia, Server reserva los endpoints de administración
de Ecommerce al `super_admin` dueño del negocio semilla. Client abre
Market demo para el resto de accesos de Ecommerce en esa instalación.
El modo ordinario mantiene las capacidades de cada tienda autorizada.
[Evidencia EC-F1-21D](../../../../evidence/ecommerce-f1-21d-reference-settings-20261212.md).
[Evidencia EC-F1-21B](../../../../evidence/ecommerce-f1-21b-reference-seed-20261212.md).
[Revisión de EC-F1-21](../../../../features/nodia-ecommerce/implementation/reference-template-and-demo.md).
[Recibo de preview](../../../../evidence/ecommerce-f1-20-pages-preview-20261211.md).

## Solicitudes en lenguaje natural

| Solicitud ilustrativa | Intención | Datos faltantes o ambigüedad | Aclaración esperada |
| --- | --- | --- | --- |
| «¿Mi tienda se puede publicar?» | Revisar estados de alta. | Cuál tienda y ambiente. | Identificar comercio y diferenciar configuración de disponibilidad comprobada. |
| «Activa el dominio nuevo» | Asociar dominio y publicar. | Control DNS y rol. | Pedir el dominio esperado y remitir su verificación al flujo propio. |
| «Cambia la clave de la pasarela desde aquí» | Editar una credencial. | Cuenta y responsable. | Remitir al formulario seguro cuando exista. |

## Operaciones y contratos

| Operación semántica | Clase y efecto | Herramienta y estado | Fuente y resultado previsto |
| --- | --- | --- | --- |
| Consultar tienda | Lectura privada por negocio | Sin registrar | EC-F0-08 implementa `GET /api/v1/ecommerce/stores?businessId=…`. Devuelve `store: null` o `id`, `businessId` y `displayName`. Dominio y conexiones corresponden a fases posteriores. |
| Guardar secciones y gestionar categorías | Configuración administrativa interna | Sin registrar | EC-F0-09 guarda el borrador con revisión y permite crear, editar, archivar y reactivar categorías planas. Las secciones opcionales empiezan desactivadas. Los recibos recuperan intentos del mismo actor con autoridad vigente. |
| Preparar tienda y dominio | Operación administrativa | Sin registrar | EC-F1-02 guarda ajustes, registra TXT, comprueba el ingreso HTTPS y permite cambiar principal o revocar. Operación configura el ingreso del comercio. |
| Activar, pausar o retirar | Cambio de estado de la tienda | Sin registrar | EC-F1-02 registra revisión, recibo y auditoría. Pausar conserva la navegación y retirar revoca los dominios. |

## Datos mínimos y resolución de dudas

Negocio y tienda autorizados, acción, rol y estado de destino. Agregar
dominio exacto para DNS, y ambiente y cuenta de comercio para conexiones.
La interfaz segura debe enmascarar credenciales. Consultar verificación de
dominio y proveedor por separado.

## Reglas, acceso y restricciones

El control administrativo requiere módulo, acción y pertenencia que Server
compruebe. El host público se valida contra la configuración vigente.
Exportaciones, artefactos y logs mantienen ámbito. Las solicitudes de
privacidad siguen la regla del comercio y del tipo de dato.
[ADR-128 propuesto](../../../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md).

## Filtros e informes

Estado de dominio, estado de tienda, fecha de activación y evidencias por
ambiente son filtros candidatos. PENDIENTE de DTO, paginación y procedencia
por integración. La lista de tiendas se restringe a la autoridad vigente.

## Vista previa, confirmación y recuperación

El flujo de alta debería mostrar el dominio canónico, alcance del cambio y
validaciones pendientes. Un fallo de DNS/TLS conserva el estado recuperable
del alta. Una pausa conserva los trabajos de cobros y devoluciones abiertos.
PENDIENTE de precondiciones y recibos en Server.

## Integración y evidencia

[EC-F1-18](../../../../evidence/ecommerce-f1-18-market-operations-local-20261212.md) integra Pedidos, Conciliación, Informes y Privacidad en
Market. Server acredita estados, permisos y revisión. Soporte puede
revisar entregas, posventa, avisos y documentos según su permiso. El
operador confirma el reembolso con una cotización y recupera una
intención incierta por su clave. Finanzas consulta diferencias y exporta
datos autorizados. Privacidad registra expedientes sintéticos. Los
artefactos y la ejecución sobre datos se califican en EC-F1-22. NodiaAI
no ejecuta estas operaciones.

[EC-F1-17](../../../../evidence/ecommerce-f1-17-communications-local-20261212.md) verificó avisos de servicio y registro fiscal en
laboratorio. Antes de aceptar se pueden consultar y guardar las condiciones.
La confirmación incluye la copia aceptada y un enlace de un solo uso
válido por diez minutos. Si se desconoce el resultado del envío, se
consulta su referencia. Un rebote bloquea envíos posteriores al mismo
contacto en la tienda. Market separa lectura, reenvío y registro por
permiso. Se probaron boleta con nota de crédito y voucher con reversa
según la tienda. No hay emisión automática ni correo real. NodiaAI no
gestiona avisos ni documentos fiscales.

[EC-F1-16](../../../../evidence/ecommerce-f1-16-settlements-local-20261212.md) verificó liquidaciones y reportes de ventas web
en laboratorio. Market separa los permisos de consulta, importación,
resolución y exportación. El resumen distingue la fecha del pedido, la
del movimiento y la del extracto. Los campos desconocidos se conservan
como nulos. Un abono por sí solo no confirma un pedido y resolver una
diferencia tampoco ejecuta un pago o reembolso. Los datos del POS se
mantienen separados. La prueba usó un CSV sintético sin conexión externa.
El panel de operación queda pendiente. NodiaAI no ejecuta estas acciones.

[EC-F1-15](../../../../evidence/ecommerce-f1-15-aftercare-local-20261212.md) verificó en laboratorio que recepción, reintegro y
reembolso son decisiones independientes. El operador autorizado puede
recibir por lotes y dejar unidades en inspección. Reintegrar requiere
permiso adicional. El importe se calcula con el precio, descuento e
impuesto originales. Un reembolso pendiente o incierto ocupa saldo.
Sólo la confirmación comprobada modifica el pago en el pedido del
invitado. Market permite asignar permisos por tienda. Las acciones
administrativas se probaron por API con Fintoc simulado. El panel de
operaciones y la configuración externa quedan pendientes. NodiaAI
no autoriza ni ejecuta operaciones de posventa.

[EC-F1-14](../../../../evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md) verificó la API administrativa de pedidos, el despacho
y el retiro manual en laboratorio. Las capacidades de lectura, datos
privados, referencia de pago, entrega y cancelación se asignan por
tienda. La persona autorizada para consultar su pedido ve los eventos
de entrega sin constancias internas. Tras el traspaso corresponde una
devolución. Cancelar antes del traspaso con cobro previo o tardío exige
revisión. Los fondos y el stock debitado no se restituyen automáticamente.
El panel de pedidos y los avisos externos están pendientes. NodiaAI
no ejecuta estas operaciones.

- [x] Verificadas la lectura, autoridad y separación de dos negocios en [EC-F0-08](../../../../evidence/ecommerce-f0-08-market-activation-20261210.md).
- [x] Operación del mismo artefacto para dos negocios en laboratorio.
- [ ] Contrastados DNS/TLS del comercio y exportaciones.
- [x] Comprobados revocación, rechazo de cruce de ámbitos y recuperación por recibo en laboratorio.
- [ ] Resuelta integración conversacional y publicación si se solicita.

## Evolución y compatibilidad

| Revisión | Cambio y fuente | Herramientas o contexto | Pendiente |
| --- | --- | --- | --- |
| 1 | Alta y retirada candidatas en [Plan118](../../../../mvp/118-nodia-ecommerce-research-plan.md). | Contexto documental | F0 y contrato de administración. |
| 2 | Alta, trabajos y retención detallados. | Contexto candidato | Validar permisos, dominios y recuperación desde F0. |
| 3 | Borrador de secciones fijas y categorías en Market para dueño o `super_admin`. | Contexto candidato | Comprobar el panel y el borrador en F0. |
| 4 | Pestaña y lectura autenticada comprobadas en el candidato local. | Contexto candidato | Alta y borrador en EC-F0-09. |
| 5 | Alta y borrador versionados, categorías y recibos locales. | Contexto candidato | Publicación de vitrina en F1. |
| 6 | Lectura de vitrina por dominio canónico y revisión en EC-F1-01. | Contexto candidato | Administración de dominio en EC-F1-02. |
| 7 | Gestión de tienda, pruebas TXT/HTTPS y permisos vigentes de colaboradores. | Contexto candidato | Alta del dominio comercial y adopción del piloto. |
| 12 | Selección única y borradores de Ecommerce en Market demo. | Contexto candidato | Gestor de referencia y escenarios en Settings. |
| 13 | Ajustes de Ecommerce con acceso privado del dueño y escenarios auditados por administrador. | Contexto candidato | Calificación en Pages preview. |
| 14 | [Pedidos y entrega en laboratorio](../../../../evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md). | Contexto candidato | Posventa en EC-F1-15. |
| 15 | [Devoluciones y reembolsos en laboratorio](../../../../evidence/ecommerce-f1-15-aftercare-local-20261212.md). | Contexto candidato | Conciliación en EC-F1-16. |
| 16 | [Liquidaciones y reportes en laboratorio](../../../../evidence/ecommerce-f1-16-settlements-local-20261212.md). | Contexto candidato | Avisos y documentos fiscales en EC-F1-17. |
| 17 | [Contrato, avisos y registro fiscal en laboratorio](../../../../evidence/ecommerce-f1-17-communications-local-20261212.md). | Contexto candidato | Panel de operaciones en EC-F1-18. |
| 18 | [Panel operativo en laboratorio](../../../../evidence/ecommerce-f1-18-market-operations-local-20261212.md). | Contexto candidato | QA del candidato comercial en EC-F1-19. |

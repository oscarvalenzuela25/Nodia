---
{
  "schema_version": 1,
  "document_id": "nodia-ecommerce.multi-store-operations",
  "product_id": "nodia-ecommerce",
  "kind": "feature",
  "revision": 8,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "EC-F1-02 comprueba ajustes, dominio, estado y permisos por tienda en Market. EC-F1-20 prepara el dominio de Pages mediante un comando de operador verificado en laboratorio."
  },
  "integration_status": "unregistered",
  "maintainer": "PENDIENTE de designación por el proyecto Nodia",
  "sources": [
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
    "checked_on": "2026-12-11",
    "evidence_paths": [
      "docs/evidence/ecommerce-f0-08-market-activation-20261210.md",
      "docs/evidence/ecommerce-f0-09-market-draft-20261210.md",
      "docs/evidence/ecommerce-f1-01-two-stores-20261210.md",
      "docs/evidence/ecommerce-f1-02-store-domains-20261210.md",
      "docs/evidence/ecommerce-f1-20-pages-preview-20261211.md"
    ],
    "notes": "Doble comercio en PostgreSQL aislado, verificación DNS y TLS del dominio y permisos por colaboración activa."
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
El preview con datos sintéticos se verificó en Pages. La asociación
del catálogo real se conserva en el plan de EC-F1-21.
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

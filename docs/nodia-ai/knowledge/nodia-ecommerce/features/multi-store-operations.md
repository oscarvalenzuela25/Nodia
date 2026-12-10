---
{
  "schema_version": 1,
  "document_id": "nodia-ecommerce.multi-store-operations",
  "product_id": "nodia-ecommerce",
  "kind": "feature",
  "revision": 6,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "EC-F0-09 verifica alta, borrador y categorías. EC-F1-01 lee una revisión publicada por dominio canónico activo con Server aislado."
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
    }
  ],
  "verification": {
    "checked_on": "2026-12-10",
    "evidence_paths": [
      "docs/evidence/ecommerce-f0-08-market-activation-20261210.md",
      "docs/evidence/ecommerce-f0-09-market-draft-20261210.md",
      "docs/evidence/ecommerce-f1-01-two-stores-20261210.md"
    ],
    "notes": "Autoridad privada, revisión por dominio y dos perfiles en el mismo artefacto verificados en laboratorio."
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
EC-F1-01 resuelve dos hosts sintéticos con su tienda y revisión publicada.
La asociación del dominio y la revisión se sembraron en laboratorio.
La gestión de dominio real continúa en EC-F1-02.
[Evidencia A/B](../../../../evidence/ecommerce-f1-01-two-stores-20261210.md) ·
[F0 de Market](../../../../features/nodia-ecommerce/implementation/market-f0.md) ·
[Producto](../README.md) · [Plan118 §2](../../../../mvp/118-nodia-ecommerce-research-plan.md#2-piloto-comercial-propuesto).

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
| Preparar tienda y dominio | Operación administrativa con efecto externo eventual | Sin registrar | PENDIENTE de caso de uso. Confirmar ajustes y acreditar control. |
| Pausar o exportar | Estado comercial o artefacto privado | Sin registrar | PENDIENTE de contrato. Resolver alcance y conservación de efectos pendientes. |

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
- [ ] Comprobados revocación, rechazo de cruce de ámbitos y recuperación tras fallo.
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

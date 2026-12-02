---
{
  "schema_version": 1,
  "document_id": "businesses.product-history-panel",
  "product_id": "businesses",
  "kind": "feature",
  "revision": 1,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "Vista nativa en el candidato local de Client. Su disponibilidad se verifica por entorno."
  },
  "integration_status": "not_applicable",
  "maintainer": "Mantenimiento de Negocios y NodiaAI conforme AGENTS",
  "sources": [
    {
      "path": "docs/mvp/94-business-point-of-sale-and-product-refactor.md",
      "kind": "specification"
    },
    {
      "path": "nodia-server/src/product/product-log.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-server/src/product/entities/product-log.entity.ts",
      "kind": "implementation"
    },
    {
      "path": "nodia-client/src/modules/business/pages/BusinessDetail/components/ProductsTab/ProductsTab.tsx",
      "kind": "implementation"
    }
  ],
  "verification": {
    "checked_on": null,
    "evidence_paths": [],
    "notes": "Casos NEG-20 y NEG-DEMO-08 definidos para verificar el panel."
  },
  "approval": null
}
---

# Panel de historial de productos

## Qué resuelve y qué significa

En **Negocios → Market → Productos**, **Ver historial** en el menú
de la fila o tarjeta móvil abre la cronología del producto. El panel muestra
los registros disponibles y, cuando existen dos valores históricos
comparables, presenta el valor anterior junto al resultante. La definición
corresponde a la [especificación de Productos](../../../../mvp/94-business-point-of-sale-and-product-refactor.md#55-historial-de-cambios-desde-productos--2026-12-01).

## Solicitudes en lenguaje natural

| Solicitud ilustrativa | Intención y resolución |
| --- | --- |
| «Quiero ver qué cambió en este producto» | Abrir el menú del producto y elegir **Ver historial**. Si hay varios candidatos, identificar primero el negocio y el producto. |
| «¿A cuánto estaba antes?» | Cotejar el precio guardado y el valor anterior cuando haya evidencia comparable. Si falta, informar el valor disponible. |
| «Quiero corregir una entrada desde el panel» | El panel sólo ofrece consulta. Las operaciones disponibles por contrato se documentan en la [ficha del historial](product-logs.md). |

## Operaciones y contratos

Con sesión, Client consulta `GET /api/v1/product-logs` con
`q.product_id_eq`. En demo, consulta los registros locales del producto en
IndexedDB. La presentación sólo pertenece a Client. Las lecturas en NodiaAI
siguen el [contrato de las herramientas publicadas](product-logs.md).

## Datos mínimos y resolución de dudas

La lectura usa un ID de producto y el contexto de negocio. La fecha y
la hora proceden del registro y se muestran en `America/Santiago`. Los datos
históricos ausentes conservan su incertidumbre. Tanto cero como un estado
desactivado se muestran cuando están registrados.

## Reglas, acceso y restricciones

Server aplica la sesión, el acceso al módulo de Negocios y el ámbito
autorizado del producto. El historial de visitantes pertenece al
navegador y al negocio demo. La cronología cubre los registros guardados
del catálogo. La información de ventas o movimientos de inventario se
consulta en sus fuentes correspondientes.

## Filtros e informes

El panel lee por producto y agrega las páginas al seguir consultando.
La agrupación por día facilita recorrer los eventos y la comparación
muestra los valores registrados por campo.

## Vista previa, confirmación y recuperación

Abrir el panel inicia una lectura. El panel tiene estados diferenciados
para carga, ausencia de registros y error. Un fallo de lectura permite
reintentar. La consulta no requiere confirmación comercial.

## Integración y evidencia

El panel usa la lectura nativa existente. Su presentación e interacción
se comprueban con [NEG-20 y NEG-DEMO-08](../../../../QA/Negocios.md#casos).
La consulta de NodiaAI conserva los esquemas, los permisos y el contenido
firmado de la [ficha de registros](product-logs.md).

## Evolución y compatibilidad

| Revisión | Cambio y fuentes | Alcance |
| --- | --- | --- |
| 1 | Panel de consulta desde [Negocios](../README.md) | Presentación de registros existentes en Client, también con datos históricos incompletos. |

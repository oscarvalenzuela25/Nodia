---
{
  "schema_version": 1,
  "document_id": "nodia-ecommerce.growth-and-extensibility",
  "product_id": "nodia-ecommerce",
  "kind": "feature",
  "revision": 6,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "El primer corte F2 de colecciones, atributos y filtros está verificado en laboratorio. Las capacidades avanzadas siguen como inventario candidato."
  },
  "integration_status": "unregistered",
  "maintainer": "PENDIENTE de designación por el proyecto Nodia",
  "sources": [
    {
      "path": "docs/evidence/ecommerce-f2-first-catalog-20261212.md",
      "kind": "evidence"
    },
    {
      "path": "nodia-server/src/ecommerce/organization/ecommerce-organization.controller.ts",
      "kind": "implementation"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/parity-expansion.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/implementation/f2-catalog-discovery.md",
      "kind": "specification"
    },
    {
      "path": "docs/mvp/118-nodia-ecommerce-research-plan.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/shopify-capability-matrix.md",
      "kind": "specification"
    },
    {
      "path": "docs/features/nodia-ecommerce/integrations-and-chile.md",
      "kind": "specification"
    }
  ],
  "verification": {
    "checked_on": "2026-12-12",
    "evidence_paths": [
      "docs/evidence/ecommerce-f2-first-catalog-20261212.md"
    ],
    "notes": "QA del primer corte de catálogo en dos tiendas sintéticas. Las capacidades de expansión conservan su calificación propia."
  },
  "approval": null
}
---

# Mercados, omnicanalidad y extensibilidad — contexto funcional para NodiaAI

La especificación técnica vincula cada capacidad avanzada con dependencias, pasos de trabajo y pruebas propuestas por entrega.
[Especificación técnica](../../../../features/nodia-ecommerce/implementation/parity-expansion.md).

## Qué resuelve y qué significa

La [matriz de Shopify](../../../../features/nodia-ecommerce/shopify-capability-matrix.md)
propone capacidades posteriores de cuentas, campañas, automatización, POS,
mercados, B2B, APIs y conectores. Tener una fila de investigación indica una
tarea candidata, con disponibilidad sujeta a implementación y validación.
[Producto](../README.md) · [Plan118 §5](../../../../mvp/118-nodia-ecommerce-research-plan.md#5-entregas-y-dependencias).

El primer corte de F2 amplía la vitrina F1.1 con colecciones manuales,
atributos de catálogo y filtros. Se verificó antes del bloque de
checkout, pagos y despacho. Las colecciones organizan fichas de la tienda.
Los filtros usan atributos públicos del catálogo publicado. La muestra
verificó Marca y Presentación, una ficha por resultado y coincidencia
de las condiciones simultáneas en el mismo SKU.
[QA F2](../../../../evidence/ecommerce-f2-first-catalog-20261212.md).
[Discovery de catálogo de F2](../../../../features/nodia-ecommerce/implementation/f2-catalog-discovery.md).

## Solicitudes en lenguaje natural

| Solicitud ilustrativa | Intención | Datos faltantes o ambigüedad | Aclaración esperada |
| --- | --- | --- | --- |
| «¿Por qué canal está publicado el producto?» | Consultar proyecciones por canal. | Tienda, mercado y conector. | Separar publicación local de aceptación remota por canal. |
| «Quiero vender a otras empresas» | Activar un recorrido B2B. | Empresas, sedes, catálogo y condiciones. | Identificar modalidad específica y estado del plan. |
| «Activa un conector con acceso a todas las tiendas» | Conceder acceso a un tercero. | Autoridad, tiendas, scopes y finalidad. | Remitir al flujo de autorización por tienda con permisos revisables. |

## Operaciones y contratos

| Operación semántica | Clase y efecto | Herramienta y estado | Fuente y resultado previsto |
| --- | --- | --- | --- |
| Consultar capacidad o canal de una tienda | Lectura de configuración y estado | Sin registrar | PENDIENTE de contrato por capacidad. Informar ámbito y resultado observado. |
| Configurar mercado, campaña o perfil B2B | Escritura con efectos por canal | Sin registrar | PENDIENTE de especificación y caso nativo. |
| Conectar o retirar una integración | Cambio administrativo con efecto externo | Sin registrar | PENDIENTE de scopes, conexión y revocación. |

## Datos mínimos y resolución de dudas

Tienda, actor, país, canal, modalidad y objetivo. Para B2B identificar la
empresa y sede y cuáles reglas se desean. Los datos del proveedor, límites,
resultados y mercados admitidos se consultan por configuración real y evidencia
del conector.

## Reglas, acceso y restricciones

Scopes mínimos, credenciales por conexión, consentimiento aplicable,
aislamiento de datos y auditoría de ejecución. Las tareas precisas de IA
requieren especificación y comparación con Codex según las reglas vigentes
del proyecto. La [política de ventas y reportes](../../../../mvp/94-business-point-of-sale-and-product-refactor.md#26-nodiaai-ventas-y-reportes-de-solo-lectura--r17-2026-10-30)
rige las capacidades conversacionales existentes.

## Filtros e informes

Canal, mercado, moneda, fecha, segmento, estado y origen son conceptos
candidatos. PENDIENTE de definición, grano y conciliación por feed, inventario
y pedidos. Los informes entre monedas requieren una regla de conversión
trazable y distinguir moneda de compra y liquidación.

## Vista previa, confirmación y recuperación

Propuesta de revisión de alcance y permisos antes de activar un canal,
mercado, campaña o integración externa. PENDIENTE de contratos de eventos,
reintentos, recibo, revocación y reconciliación. Calificar estas garantías por
cada conector y flujo incorporado.

## Integración y evidencia

- [ ] Priorizada y especificada cada función seleccionada de F2, F3 o E.
- [ ] Acreditados país, permisos, conector, efectos externos y recuperación.
- [ ] Creada ficha específica al ampliar un contrato y evaluada la publicación si aplica.

## Evolución y compatibilidad

| Revisión | Cambio y fuente | Herramientas o contexto | Pendiente |
| --- | --- | --- | --- |
| 1 | Familias de expansión en [matriz](../../../../features/nodia-ecommerce/shopify-capability-matrix.md). | Contexto documental | Resultados de F1 y elección por cliente. |
| 2 | Tickets F2, F3 y E por capacidad. | Contexto candidato | Calificar prioridades y alcance por comercio. |
| 3 | Catálogo y navegación como primer corte de F2. | Contexto de discovery | Confirmar atributos y filtros iniciales. |
| 4 | Ampliación de la vitrina antes del modelo de compra. | Contexto de discovery | Validar publicación y navegación. |
| 5 | Colecciones manuales, atributos tipados y filtros con muestra de minimarket. | Propuesta de discovery | Confirmar el vocabulario y validar los casos de EC-F2-04/06. |
| 6 | Primer corte de catálogo comprobado en laboratorio. | Contexto candidato | Probar próximas capacidades por separado. |

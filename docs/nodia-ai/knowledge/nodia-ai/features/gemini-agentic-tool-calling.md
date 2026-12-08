---
{
  "schema_version": 1,
  "document_id": "nodia-ai.gemini-agentic-tool-calling",
  "product_id": "nodia-ai",
  "kind": "feature",
  "revision": 1,
  "document_status": "draft",
  "implementation": {
    "status": "partial",
    "notes": "Piloto de lectura de Productos integrado con Worker y host privado en la VM. La primera lectura autenticada pasó por la API del chat. La paridad de chat está pendiente."
  },
  "integration_status": "unregistered",
  "maintainer": "Mantenimiento del módulo NodiaAI conforme a AGENTS",
  "sources": [
    {
      "path": "docs/mvp/119-gemini-agentic-tool-calling-plan.md",
      "kind": "specification"
    },
    {
      "path": "docs/architecture/decisions/ADR-130-gemini-agentic-native-tool-calls.md",
      "kind": "specification"
    },
    {
      "path": "docs/mvp/ai-provider-feature-contract.md",
      "kind": "specification"
    },
    {
      "path": "docs/mvp/40-nodia-ai-tool-catalog-v1.md",
      "kind": "specification"
    }
  ],
  "verification": {
    "checked_on": "2026-12-07",
    "evidence_paths": [
      "docs/evidence/nodia-ai-gemini-sdk-tool-calling-vm-20261207.md",
      "docs/evidence/nodia-ai-gemini-sdk-worker-vm-20261207.md"
    ],
    "notes": "Se comprobó el SDK fijado, la autorización del perfil dedicado y la lectura de Productos en cuatro selecciones con Medio, recibos, cierre y ACK. La continuación con Opus requiere revisión. La matriz por selección sigue en QA."
  },
  "approval": null
}
---

# Llamadas a herramientas con Gemini Agentic

## Qué resuelve

El [Plan119](../../../../mvp/119-gemini-agentic-tool-calling-plan.md)
propone que Gemini Agentic registre funciones en el SDK, en línea con el
patrón de herramientas dinámicas de Codex. El chat conserva el selector
de conexión, modo, modelo y esfuerzo. Gemini usa la selección compatible
elegida desde su primer envío, una vez comprobadas la sesión y la
compatibilidad de esa conexión. El transporte actual de Gemini usa MCP
privado mientras se implementa y verifica el nuevo recorrido.

## Solicitudes y contrato

| Solicitud ilustrativa | Resultado esperado y autoridad |
| --- | --- |
| «¿Cuántos productos activos tiene Minimarket Prueba?» | Resolver el negocio autorizado con `nodia_businesses_list` y consultar `nodia_products_list`; el total procede de la lectura filtrada. Pedir aclaración cuando el nombre coincida con varios negocios. |
| «Prepara la desactivación de un producto de mi negocio para revisar». | Sólo si el catálogo vigente tiene un preparador aplicable y el recurso está autorizado, construir la propuesta revisable. La ejecución exige confirmar la revisión exacta. |
| «Crea o anula una venta desde aquí». | Remitir al flujo manual de Negocios. Las consultas publicadas de ventas y sus informes son de solo lectura. |
| «Te paso mi contraseña para conectar Gemini». | Orientar al flujo seguro de autenticación de la conexión, fuera de la conversación. |

Las operaciones existentes conservan sus esquemas y proyecciones en el
[catálogo40](../../../../mvp/40-nodia-ai-tool-catalog-v1.md).
`ToolGateway` autoriza sesión, grant, módulo y acceso al recurso antes
de la lectura o preparación. Modelo, esfuerzo y credencial provienen del
[contrato de conexiones](../../../../mvp/ai-provider-feature-contract.md).
Los filtros, importes y paginación corresponden a cada dominio y a los
resultados de esas herramientas.

## Confirmación, disponibilidad y recuperación

El SDK entrega los resultados validados del gateway. Las vistas previas,
la revisión y la confirmación humana se rigen por el
[contrato común41](../../../../mvp/41-nodia-ai-v1-contracts.md).
El acceso a herramientas se informa por selección. Una sesión disponible
o un catálogo descubierto no acreditan una consulta. Los errores de
credencial, permisos o formato se muestran según su causa. Cuando un
turno termina con resultado remoto incierto, reabrir o conciliar conserva
el intento original, sus recibos y límites.

## Integración y evidencia

- [x] Fuentes del alcance contrastadas y estado candidato documentado.
- [x] Registro de funciones y restauración de su esquema comprobados con el
  SDK de la VM y respuestas simuladas del proveedor.
- [x] Canal privado y Worker candidatos instalados en la VM. Permisos y
  recuperación verificados con pruebas controladas.
- [x] Sesión del SDK y primera consulta autenticada por la API del chat
  comprobadas para el piloto de Productos.
- [ ] Lectura real, límites, permisos, confirmación y recuperación verificados.
- [ ] Modalidades, cambio de runtime, retiro del puente y reversión verificados.

La [matriz de QA](../../../../QA/gemini-agentic-tool-calling.md) conserva
la evidencia por selección. La revisión 1 describe el candidato y queda
fuera del registro de publicaciones hasta completar los controles y
contar con la aprobación correspondiente.

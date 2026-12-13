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
    "notes": "Candidato de texto y lecturas de Negocios integrado con Worker y host privado en la VM. Se verificaron operaciones por la API del chat y desde la interfaz. La paridad de chat está pendiente."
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
    "checked_on": "2026-12-08",
    "evidence_paths": [
      "docs/evidence/nodia-ai-gemini-sdk-tool-calling-vm-20261207.md",
      "docs/evidence/nodia-ai-gemini-sdk-worker-vm-20261207.md",
      "docs/evidence/nodia-ai-gemini-sdk-business-reads-vm-20261208.md",
      "docs/evidence/nodia-ai-gemini-sdk-modalities-20261208.md"
    ],
    "notes": "En Medio se comprobaron texto con Carbon y lectura paginada con Opus, cierre y ACK. Proveedores, Caja y Ventas se verificaron en cinco selecciones. Una sonda acreditó originales PNG, JPEG, WebP, PDF y WAV con Carbon en Medio. La matriz de chat sigue en QA."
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
| «¿Qué egresos manuales registró la caja de ese negocio?» | Consultar la lectura autorizada de Caja. Comunicar período, ámbito, importes y paginación del resultado. |
| «Extrae los datos de esta factura». | Para el corte del 13 de diciembre, el OCR de Gemini Agentic acepta imágenes PNG, JPEG o WebP conforme al adaptador seleccionado. Pide una imagen si la factura viene en PDF. La preparación y el borrador requieren negocio y proveedor comercial autorizados. |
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

El candidato reconoce solicitudes explícitas de edición de Producto y
puede ofrecer el preparador publicado junto con lecturas autorizadas de
Negocios y Productos. Si identificar el negocio y el producto consume
las dos llamadas del turno, el usuario vuelve a pedir el cambio sobre
el producto identificado. La revisión y la confirmación corresponden
al flujo común de propuestas.

El candidato anuncia los tipos de archivo acreditados para la conexión,
modelo y esfuerzo seleccionados. La extracción conversacional de una
factura usa el original autorizado y entrega un borrador para revisión.
Los CSV de Productos y Proveedores y el archivo de factura requieren sus
permisos de lectura. El chat entrega las descargas por referencias privadas.
La compactación conserva el historial y registra las citas usadas para
continuar. La orden `/imagen` queda indisponible en la conexión piloto
hasta acreditar un destino de generación de imagen en el SDK.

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
- [x] Texto con Carbon y continuación de Productos con Opus comprobados
  desde NodiaAI en la VM.
- [x] Listas de Proveedores, Caja y Ventas contrastadas con sus módulos
  para las cinco selecciones compatibles con Medio de la conexión.
- [x] Desactivación de un producto sintético preparada por el SDK y
  confirmada mediante Nodia con Carbon y Opus en Medio. La prueba de
  Opus incluyó el botón de confirmación y la reapertura del recibo.
- [x] Acreditación privada de PNG, JPEG, WebP y WAV y de documentos PDF
  con Carbon en Medio, ligada a la sesión de la conexión 1 de la VM.
  El recorrido funcional por formato se registra en la evidencia de QA.
- [x] PNG, PDF y WAV leídos desde el chat con Carbon en Medio y compactación
  verificada con Opus en Medio. Los recorridos cerraron con sus ACK.
- [x] CSV de Productos descargado desde el evento del chat con Carbon en
  Medio y comprobado contra el fixture de la VM.
- [ ] Matriz completa de lecturas, permisos, confirmación y recuperación
  verificada.
- [ ] Modalidades, cambio de runtime, retiro del puente y reversión verificados.

La [matriz de QA](../../../../QA/gemini-agentic-tool-calling.md) conserva
la evidencia por selección. La revisión 1 describe el candidato y queda
fuera del registro de publicaciones hasta completar los controles y
contar con la aprobación correspondiente.

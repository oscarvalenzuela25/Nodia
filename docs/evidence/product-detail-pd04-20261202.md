# PD-04 · Ficha privada de producto

Verificación local del 2026-12-02 en `codex/product-detail-cms`. La
autorización se comprobó en el endpoint HTTP de Nest compilado con
PostgreSQL 16.15 desechable, sesiones sintéticas y un firmador de prueba.
El recorrido de interfaz usa el router y los componentes de Client
con una cuenta sintética `super_admin` y el fixture de Negocios.

## Acceso y respuesta HTTP

| Comprobación | Resultado |
| --- | --- |
| Propietario con módulo y `super_admin` activo sin asignación al módulo | Ambos obtuvieron 200 para el par exacto de producto y negocio. El ID bigint se conservó íntegro como texto. |
| Colaborador, actor ajeno con módulo, producto inexistente o par incorrecto | 404 con el mismo código funcional, sin cuerpo de detalle ni llamadas al firmador. El colaborador conservó 200 en la lectura del catálogo existente. |
| Ausencia o revocación de sesión, dueño sin módulo y usuario al que se retiró el rol global | 401 sin sesión vigente y 403 sin autoridad de módulo. |
| Cambio de propietario en plena firma | El dueño anterior pasó a ser colaborador y obtuvo 404. Su respuesta careció de URL firmada. El nuevo propietario obtuvo 200 con su sesión vigente. |
| Proyección de datos | La ficha devolvió únicamente la portada lista y vigente con URL temporal y `Cache-Control: private, no-store`. Una fila sin portada devolvió `images=[]`. Una referencia de proveedor cruzada devolvió `provider=null`, sin datos de otro negocio. |

La suite ampliada de Facturas/Caja pasó 17 comprobaciones, incluida la
de ficha privada. La suite de Productos/POS pasó sus 47 comprobaciones.
Pasaron 389 pruebas focalizadas de Producto, Imagen y Autorización en Server.

## Navegación e interfaz

| Comprobación | Resultado |
| --- | --- |
| Entrada desde Productos | En Edge, el icono de la primera columna abrió la ficha con Enter y tuvo un área de al menos 44 × 44 px. El menú abrió el mismo destino. En la tarjeta móvil funcionaron los dos accesos. Volver restauró el foco del acceso utilizado. Las pruebas de Client comprobaron además la búsqueda, los filtros, la página y la expansión. |
| Historial | La cronología inicial coincidió entre tabla y ficha. Desde la ficha fue posible cargar la segunda página. El drawer se abrió al lado derecho en escritorio y ocupó el ancho en móvil. Escape devolvió el foco al botón de acciones. |
| Acciones | Abrieron el editor de campos con Publicado, la división OCR, la regla de precios, el visor de portada y la confirmación de actividad. Los modales y el drawer se cerraron en la misma ruta y devolvieron el foco. Una respuesta de error simulada conservó la confirmación abierta. El reintento de desactivación y la posterior activación actualizaron el estado visible. |
| Acceso directo y estados | La ficha sin portada mostró su estado vacío y el regreso a Productos. Un 404 simulado ocultó el detalle. Un 503 simulado mostró el reintento, que recuperó la ficha. |
| Pantallas | Lectura sin desplazamiento horizontal a 1440 y 390 px en español con tema claro, y a 768 y 320 px en inglés con tema oscuro. |

Pasaron 160 pruebas focalizadas de Client, incluidas la navegación, la ficha,
el editor compartido y el diálogo OCR. Se ajustó el fixture de conflicto de
PD-03 para simular la respuesta HTTP 409 que recibe Client. Compilaron
Client y Server. Vite produjo un fragmento diferido para la ficha de
32,45 kB minificado y 12,83 kB en gzip.

Los recorridos de navegador se ejecutaron con datos de fixture. Las pruebas
HTTP usaron un firmador sintético y la base de laboratorio. Se cerraron el
navegador y Vite de QA, se eliminaron las dos bases y cuentas de prueba y
se detuvo PostgreSQL. La revisión corresponde al entorno local de trabajo.

[Integración HTTP de PD-04](../../nodia-server/test/business-product-detail.integration.mjs) ·
[Caso NEG-23](../QA/Negocios.md) ·
[Contrato de la ficha](../features/businesses/06-product-detail-publishing-plan.md#4-ruta-autorización-y-contratos).

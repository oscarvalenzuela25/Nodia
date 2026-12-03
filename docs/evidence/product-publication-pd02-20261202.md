# PD-02 · Publicación de productos y regresión POS

Verificación local del 2026-12-02 en `codex/product-detail-cms`, con Nest
compilado, PostgreSQL 16.15 desechable y datos sintéticos. Los casos de
publicación y checkout usaron los controladores de Productos, Historial y POS
con una cuenta de laboratorio `super_admin`. La sesión se inyectó mediante
el fixture de autenticación. El acceso a negocio y las escrituras pasaron por
los casos de uso reales.

| Comprobación | Resultado observado |
| --- | --- |
| Migración | Productos anteriores activos e inactivos quedaron con `is_publish=false` y revisión editorial 1. Precio, stock y versión comercial se conservaron. Los logs históricos mantuvieron valor desconocido. La reversión funcionó antes de registrar cambios editoriales y se rechazó después. |
| Alta y edición | Alta omitida o false aceptada. Alta true, null, cadenas y números rechazados. Edición false/true válida con ambas revisiones. Omitir preservó el valor. Repetir el valor no creó un evento adicional. Un editor con revisión editorial desactualizada obtuvo conflicto. BulkUpdate rechazó el campo. |
| POS con producto activo | El catálogo y la búsqueda por barcode mantuvieron el producto en ambos estados de publicación. Un carrito con la versión anterior al cambio se cobró por CLP 1.500, descontó el saldo de 5 a 4 una vez y recuperó el recibo original. Al volver a prepublicación el siguiente cobro dejó el saldo en 3. |
| POS con producto inactivo | El catálogo activo excluyó el producto con publicación apagada y encendida. Checkout devolvió conflicto de producto no disponible en ambos estados y conservó el stock. |
| Historial nativo | La API devolvió las dos transiciones de publicación del producto. La comparación comercial y la proyección conversacional conservan su alcance. |
| Integraciones | 47 comprobaciones de Productos/POS, 9 de precios y 15 de facturas/Caja pasaron sobre PostgreSQL aislado. Las facturas usaron fixtures del tramo comercial. |
| Client | Pasaron 123 pruebas focalizadas de formulario, catálogo, historial, recuperación de imágenes, alta desde el lector y caja. El alta muestra el switch apagado y bloqueado. Publicar un producto con un precio histórico fuera del redondeo conserva su valor y su regla vinculada. Un rechazo por revisión obsoleta conserva el formulario. |
| Server | La corrida final focalizada de Productos, imágenes, POS y lecturas de negocio pasó 487 pruebas en 32 archivos. Los manifiestos de conocimiento compilaron con las huellas de implementación actualizadas. |

La suite general de Client comenzó antes del último ajuste de recuperación.
Pasaron 3.814 pruebas. La prueba agregada durante la corrida leyó el módulo
previo en caché y falló. En una ejecución nueva con el código final, esa prueba
y las otras 122 pruebas focalizadas pasaron. Las compilaciones de Client y
Server y el lint de Client pasaron.

Se eliminaron las tres bases y cuentas desechables y se detuvo el servidor
de laboratorio. La comprobación de interfaz usó componentes de Client en
Vitest. El checkout, el catálogo y las consultas de historial se probaron
por HTTP con PostgreSQL. El despliegue sigue pendiente.

[Casos de integración](../../nodia-server/test/business-product-publication.integration.mjs) ·
[Suite que los ejecuta](../../nodia-server/test/business-sales.integration.mjs) ·
[Contrato PD-02](../features/businesses/06-product-detail-publishing-plan.md#3-publicación-y-actividad).

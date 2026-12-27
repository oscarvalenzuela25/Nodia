# Negocios · QA sintética

Abrir `/src/test/manual/business/index.html` con Vite. Rutas y componentes reales; Axios intercepta todas las peticiones y rechaza operaciones desconocidas. No escribe en BD ni consume IA.

Parámetros: `theme=dark|light`, `lang=es|en`, `list=1`, `empty=1`, `error=products|providers|invoices|product-logs` (primer GET falla, reintento funciona), `failSave=1` (primera actualización de negocio falla). Filtros y paginación aplicados en transporte. Comprobar cinco pestañas, contactos, formularios y últimas páginas.

Con `slow=1`, cada respuesta sintética tarda 4,5 segundos. Cotejar el
marco, fondo y retícula de los paneles antes y después de recibir datos
en escritorio y móvil. Aplicar un filtro después de cargar y comprobar
que los resultados visibles se mantienen durante la reconsulta.

En Productos, el primer menú de fila tiene 22 registros con cambios de precio y
stock. El segundo permite comprobar el historial vacío.

Con `section=products`, abrir la ficha desde la flecha de una fila o su menú
de acciones. El primer producto tiene portada y la misma cronología en ambos
lugares. `product=401` abre directamente su ficha, `denyDetail=1` simula una
denegación y `error=product-detail` permite comprobar el reintento.

En la ficha, **Editar producto** permite añadir, ordenar y quitar imágenes,
previsualizar y guardar. `product=402` inicia sin imágenes.
`loseDetailSave=1` simula un guardado aplicado cuya respuesta se pierde.
`conflictDetailSave=1` simula una revisión concurrente antes del primer
guardado. Los recursos del escenario se conservan mientras la página de
pruebas sigue cargada.

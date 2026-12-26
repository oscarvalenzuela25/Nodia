# Plan 125 · Catálogo de Productos de Market

25 de diciembre de 2026. Candidato local en
`codex/plan-125-client-editorial` sobre `4465f1bf3`. Referencia
Portafolio `989c8a7` y base de Caja `69714eb48ca4719444d53a3e`.
Recorridos en `/business/:id?section=products` y
`/business/demo-…?section=products` desde Negocios → Market.
[Plan 125 §5.1](../mvp/125-nodia-client-editorial-ui.md#51-negocios).

## Alcance y correcciones

- El catálogo aplica tipografía condensada, reglas finas y acciones
  del tema editorial. La actividad figura junto al nombre. Costo,
  venta y stock usan cifras tabulares. La tabla desplaza sus columnas
  en un carril propio y mantiene a mano las acciones de fila. Las
  columnas adicionales se controlan desde la barra de herramientas.
  Desde la tabla y las tarjetas se puede abrir la ficha vigente.
- Los filtros conservan el estado aplicado al reabrir y Limpiar
  restaura Activo. La búsqueda mantiene el debounce de 650 ms.
  Código de factura y barcode son campos independientes. La consulta
  recibe el barcode como texto, incluidos sus ceros iniciales.
- La confirmación de actividad responde a Escape y conserva el
  destino de foco aun si la tabla se convierte en tarjetas. Si un
  filtro retira la fila, el foco va al título de Productos. El
  menú móvil presenta cada acción una sola vez. El alta y el editor
  agrupan identidad, precio e inventario y distinguen el estado de
  publicación del saldo y de la actividad.
- El visor valida un candidato de reemplazo antes de sustituir la
  imagen confirmada. Las reglas de precio rotulan valor vigente y
  propuesto. El Historial agrupa por días civiles, conserva el día
  al anexar resultados y lleva el foco de Cargar anteriores al
  primer registro agregado. Su pie permanece disponible durante
  el desplazamiento.
- Importación masiva y exportación CSV se ejercitaron desde el
  catálogo autenticado. La demo usa las operaciones locales de
  catálogo en IndexedDB. Esta ronda cubre la entrada al editor de
  ajustes OCR del producto. Las pantallas de revisión OCR, ficha de
  producto y Ecommerce tienen sus propios cortes.

## QA funcional

Edge 159 en Windows. Casos representativos a 390 y 1440 px en ES/EN
y claro/oscuro. Composición revisada a 320, 390, 599, 600, 768, 899,
900, 1199, 1200 y 1440 px. Sesión autenticada con una cuenta de
laboratorio `super_admin`, Server `4465f1bf3`, PostgreSQL y Redis
aislados. La demo usa negocios locales y contextos efímeros.

| Caso | Comprobación observada |
| --- | --- |
| NEG-02 · Catálogo con sesión | Con 36 activos, la búsqueda desde la segunda página volvió a la primera. Nombre, alias, código de factura y `00042` devolvieron el mismo producto. La consulta se emitió tras la pausa de escritura, sin términos intermedios. Los filtros de presencia y actividad se aplicaron antes de paginar. Limpiar devolvió Activo. El segundo negocio mantuvo su catálogo independiente. |
| NEG-03 · Edición y actividad con sesión | Alta de un registro sintético con cero inicial. El PUT de barcode duplicado devolvió 409, mantuvo el alias editado, el barcode y la venta en cero. Se corrigió a `00077` y se guardó con el mismo ID. Baja y filtro Inactivo recuperaron ese registro. Un primer intento rápido mostró un restablecimiento de alias que no se reprodujo al repetir con captura de valores y respuesta. Su causa quedó sin atribuir. |
| NEG-20 · Historial | En ambos tamaños se leyeron 20 → 23 eventos mediante dos GET HTTP 200, reunidos en cuatro días de Santiago. Se comprobaron 22 pares anterior/actual, incluido el registro en el límite de página. El foco pasó de Cerrar al primer evento agregado al paginar y regresó a la fila al cerrar. |
| NEG-EDITORIAL-04 · Capas y lecturas | Se cruzaron 599 y 600 px con una confirmación abierta. Escape volvió al botón de la variante vigente. La ayuda del menú permaneció abierta al pulsar su marcador. El primer fetch bloqueó escrituras. El 503 mostró reintento y el 403 retiró los registros y bloqueó las acciones. Se recuperó el catálogo al recibir una respuesta válida. |
| NEG-EDITORIAL-04 · CSV e importación | La exportación filtrada real devolvió una fila con `00042`. La importación real bloqueó la venta −3, aceptó la corrección a 0 y guardó `00088`. El fixture también comprobó descarga general, plantillas ES/EN, retorno al abrir el archivo con teclado, cancelación de la edición de fila y recuperación tras 422, con ámbito y versión de actualización. |
| NEG-EDITORIAL-04 · Precio y galería | En el fixture autenticado se contrastaron CLP 1.550 y CLP 650, se verificó un 409 de regla y otro de ajustes OCR con borrador persistente, y se conservó el campo protegido durante revisión. El visor rechazó un archivo inválido. Un archivo válido conservó los bytes preparados para una sola carga y, tras un 409 de vinculación, se adoptó la revisión vigente para completar la misma intención. Cero peticiones de inferencia. |
| Demo · Catálogo local | En dos negocios, alta, búsqueda por nombre/alias/barcode/código, stock, filtros, edición, actividad, imagen local, historial y recarga. El rechazo de cuota dejó los datos para reintentar. Con trece activos se verificó la página siguiente, el reinicio de página por búsqueda o filtro y el cruce de 599/600 px. Cero llamadas a API de producto. |
| NEG-04 · Inventario compartido con POS | Con la base editorial de Caja y el Server real, dos carritos pudieron coexistir. Cobrar dos unidades a CLP 1.500 redujo el saldo de 5 a 3. Ventas mostró un solo comprobante de CLP 3.000 tras recargar. El recibo conservó su identidad y su ámbito de negocio. |

La galería remota se ejercitó con transporte interceptado para
comprobar bytes, rechazo y recibo. La demo decodificó la imagen
guardada localmente. El laboratorio real cubrió catálogo, historial,
stock y CSV. La ejecución de OCR y la lectura de imágenes desde un
almacén R2 activo no forman parte de esta acreditación.

## Artefactos

El ON provisional `989e7b8867dc92c55c9a30d5` se usó para la
matriz de editores y las lecturas autenticadas extensas. Su índice
tiene SHA-256
`3c79dbfecc1d0c582774fc7862a7bc5f946854ffdb8f30d6807ebec46449d827`.
El ON final `22939a28a21d252f2a75f013` cambia el registro de foco
del catálogo demo y tiene índice SHA-256
`6fea845d44e6d5b390edebbff333100b8456ce21e45fbe5cb412b2979acad693`.
El OFF `7a5e0d52ae64705c79df3628` tiene índice SHA-256
`4f4270f7399a458c226e82bcf2e184210db5c4e83ba3ae736d8debcf41bfdc4e`.
En OFF el enlace directo de Productos demo abrió Login en ambos
anchos. El visitante no consultó Productos ni creó el almacén demo.

## Validación técnica

- Node 24.22.2. Instalación limpia con `npm ci --install-links`.
  Pasaron **486 pruebas focalizadas** de Client en 39 suites del
  catálogo, Negocios y editores. **61 pruebas focalizadas** de Server
  en seis suites. El verificador del corpus admitió 48 documentos y
  50 fragmentos después de registrar el impacto de presentación.
- TypeScript y ESLint pasaron. Se excluyó de lint
  `nodia-client/.tmp`, directorio local de fixtures ajenos al corte.
  Los dos builds usaron el mismo lockfile. La reversión en el mismo
  origen mantuvo la sesión, el modo elegido y el enlace al catálogo.
  Se compararon los controles de la barra superior y el portal de
  configuración de Ecommerce antes y después.
- La pasada amplia de Client alcanzó **4.178/4.181** en 549 suites
  con seis workers. Proveedores y Ecommerce agotaron la espera de la
  vista de contactos y del visor de imágenes publicadas,
  respectivamente. Ambos casos pasaron al ejecutarlos por separado.
  En POS una prueba buscaba un ID fijo del formulario. Se actualizó
  para usar el formulario asociado a Guardar y mantener ambos intentos
  de envío manual y sus aserciones de escritura única. La suite de POS
  pasó **3/3** con ese ajuste.
- Las comprobaciones de foco, dimensiones y selector de archivos
  se hicieron en Edge con móvil emulado. El árbol accesible y los
  recorridos de teclado cubrieron navegación y cierre de capas. Se
  probó ayuda táctil en el menú y foco de tabla con colores forzados
  a 720 × 450. El laboratorio no incluyó lector de pantalla con voz
  ni teléfono físico.
- El ON final pasó cinco reaperturas rápidas de alta a 390 px y
  otras cinco a 1440 px. Todos los intentos conservaron nombre y
  barcode antes de cancelar. El restablecimiento aislado observado
  durante desarrollo no se reprodujo en esos intentos.

## Rendimiento local

Tres pasadas secuenciales por ancho, modalidad y build. Edge sin
extensiones, catálogo vacío, sesión interceptada y negocio demo
guardado en IndexedDB. Se comparó el mismo enlace directo. Cada
celda contiene la mediana de la base y la del ON final, en ese orden.

| Perfil | LCP / FCP en frío, ms | TBT, ms / CLS | Solicitudes / bytes en frío | Abrir alta, ms | Recarga, ms |
| --- | --- | --- | --- | --- | --- |
| Sesión 390 | 852 / 224 · 780 / 240 | 78 / 0,087 · 61 / 0,088 | 116 / 3.422.572 · 116 / 3.426.161 | 77,5 · 83,7 | 930 · 927 |
| Sesión 1440 | 884 / 220 · 844 / 224 | 44 / 0,026 · 33 / 0,031 | 117 / 3.428.932 · 118 / 3.447.125 | 80,4 · 87,2 | 939 · 923 |
| Demo 390 | 532 / 388 · 528 / 372 | 31 / 0 · 18 / 0 | 79 / 2.832.993 · 83 / 2.855.626 | 90,6 · 90,4 | 908 · 936 |
| Demo 1440 | 548 / 372 · 556 / 360 | 43 / 0,001 · 36 / 0,001 | 80 / 2.839.353 · 83 / 2.847.486 | 91,2 · 132,9 | 929 · 941 |

En recarga, el ON final registró LCP de 408 a 640 ms, FCP de
92 a 108 ms, TBT 0 ms y CLS de hasta 0,021. Demo transfirió 7.043
bytes en recarga. La primera carga usó entre cuatro y seis fuentes.
La intercepción de la sesión deshabilitó la caché HTTP del perfil
autenticado. Cero solicitudes a terceros. Se midió Enter al abrir
el alta y dos cuadros posteriores a su primera presentación.
La primera apertura del alta demo en escritorio tardó 42 ms más.
En tres repeticiones diagnósticas, el candidato solicitó en ese
momento la fuente local DM Sans de 14,5 kB, con 51–57 ms de
transferencia. La base ya la había cargado. Reabrir en el mismo
documento midió 52 ms en la base y 57 ms en el candidato. El
detalle del perfil quedó en `perf-action.log`.
Esta medición de laboratorio excluye INP de campo y puntaje Lighthouse.

## Evidencia local

- Capturas de catálogo en `output/playwright/plan125-products/`.
  Los directorios `plan125-products-demo`, `plan125-products-editors`
  y `plan125-products-lab` del mismo árbol conservan los recorridos
  de demo, editores y Server.
- Trazas y recibos en `.tmp/plan125-products/`,
  `.tmp/plan125-products-demo/` y `.tmp/plan125-products-lab/`.
- Contextos efímeros de demo e interceptos cerrados. El laboratorio
  autenticado registró logout HTTP 204 y retiró Server, proxy,
  PostgreSQL y Redis de prueba con sus datos sintéticos.

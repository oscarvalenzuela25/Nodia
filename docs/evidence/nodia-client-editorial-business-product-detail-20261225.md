# Plan 125 · Ficha privada de producto

25 de diciembre de 2026. Candidato local de Client en
`codex/plan-125-client-editorial` sobre `4465f1bf3`.
Referencia visual de Portafolio `989c8a7` y base del catálogo
de Productos `22939a28a21d252f2a75f013`.
Entrada desde Negocios → Market → Productos o directamente en
`/business/:businessId/products/:productId` con sesión.
[Plan 125 §5.1](../mvp/125-nodia-client-editorial-ui.md#51-negocios).

## Composición y correcciones

- Portafolio aporta Barlow Semi Condensed para títulos, IBM Plex
  Sans para cuerpo, reglas finas y cifras tabulares. La ficha
  coloca actividad y publicación junto a la identidad. Desde
  900 px, galería y precios comparten la retícula. En móvil
  el estado queda por encima de las imágenes y la acción
  Editar producto ocupa todo el ancho en `xs`.
- Edición y vista previa conservan la ruta privada. El formulario
  agrupa identificación, precios, inventario, publicación e
  imágenes. Explica el código de factura y compara la revisión
  vigente con el borrador por campo. Tras un 409, la revisión
  requiere confirmación antes de otro envío. La recuperación de
  una escritura incierta queda dentro de la confirmación activa.
- La galería muestra portada, posición y selección con etiquetas,
  color y marca visible. Escape devuelve el foco desde la
  ampliación y desde la confirmación de retiro. Al agotar una
  operación de orden, superar el límite de carga o recuperar
  una imagen, el foco permanece en la galería.
- Escape cierra una confirmación disponible y la ayuda de
  Publicación. El reintento de carga enfoca el título si
  recupera la ficha. Si vuelve a fallar, conserva la opción
  de reintento. El cruce de tamaño conserva una sola capa
  activa y vuelve al control disponible al cerrar.
- La primera comparación de artefactos expuso un cruce de
  tema en el portal de Categorías de la tienda. El tema
  anidado heredaba el indicador editorial por la mezcla de
  objetos de MUI y el radio bajaba de 16 a 8 px. El portal
  recibe el tema exterior completo mediante el proveedor.
  La regresión comprueba el tema del contenido montado.

## QA funcional

Edge 159.0.4402.78 en Windows, móvil emulado y escritorio. Controles a
320, 390, 599, 600, 768, 899, 900, 1199, 1200 y 1440 px.
Matriz principal a 390 y 1440 en ES/EN, claro y oscuro y
teclado. Foco visible con colores forzados y movimiento
reducido a 720 × 450. El laboratorio real usó una sola
cuenta sintética `super_admin`, Server `4465f1bf3`,
PostgreSQL y Redis aislados.

| Caso | Resultado observado |
| --- | --- |
| NEG-23 · Entrada y alcance | Se abrió la ficha desde tabla, menú móvil y enlace directo. Desde página 2 se recuperaron búsqueda, filtros, página y foco al volver al catálogo. Los cruces de negocio/producto y una ficha inexistente devolvieron 404 sin proyectar datos. Coincidieron historial de ficha y catálogo. La integración aislada también verificó propietario, colaborador, tercero y revocación. |
| NEG-24 · Galería y borrador | La undécima imagen se rechazó. Cambiar portada, reordenar, cancelar retiro, abrir vista previa y volver conservó la selección y el borrador. Descartar recuperó los archivos guardados con cero escrituras. La retirada de la última imagen dejó un estado vacío y devolvió el foco a Añadir imágenes. |
| NEG-24 · Recibo con Server real | Tras reservar y subir un PNG, el Server guardó el alias y la portada una sola vez. Se omitió deliberadamente la entrega de su respuesta 200 al navegador. Comprobar guardado recuperó por GET la revisión 25 y las tres imágenes sin reenviar el comando. |
| NEG-24 · Concurrencia y lectores | Una escritura interpuesta llevó el Server a revisión 26 y el intento anterior obtuvo 409. La comparación conservó el alias local y recuperó el código remoto. Un PUT posterior confirmó revisión 27. Ficha, lector singular anterior, catálogo y POS recibieron la misma portada. Precio CLP 1.500, stock 5 y barcode `00042` se conservaron. |
| NEG-EDITORIAL-05 · Edición y capas | Pasaron cinco perfiles de editor. Se comprobó precio 0, stock 0, permiso de venta en cero, precio vinculado vigente frente al propuesto e invalidación de la confirmación al editarlo. Un recibo pendiente seguido por un 409 enfocó Comparar dentro del mismo diálogo. La galería controlada cubrió archivos inválidos, 422, reintento con las mismas subidas y recarga sin duplicados. |
| NEG-EDITORIAL-05 · Estados de lectura | A 390 y 1440 px una respuesta demorada mostró carga sin acciones de edición. Un cuerpo inválido mostró la alerta y recuperó el título al recibir un cuerpo válido. Un 403 mostró aviso local y toast, sin identidad ni edición. |
| NEG-25 · Compatibilidad aplicable | Cero solicitudes de ficha o módulo antes de abrirla desde el catálogo. El bloqueo del módulo exigió dos solicitudes y recuperó el mismo documento. Una lectura 503 inducida se recuperó con GET 200. Ambos caminos enfocaron el H1. Se cotejaron los lectores sobre la misma base. La migración, restauración y reversión de datos siguen acreditadas por [PD-06](product-detail-pd06-20261202.md). |

La guía local de diálogos se aplica con `ConfirmDialog` y
`BaseModal`, con foco de retorno probado tras Escape. La guía
de menús se aplica con el disparador nombrado, las acciones
MUI de teclado y un único diálogo tras elegir. La galería
emplea botones con `aria-pressed` y una marca de selección
visible. Los números de miniatura tuvieron contraste mínimo
16,2:1 y la marca, 6,29:1 en los perfiles medidos.

El laboratorio sustituyó sólo las operaciones del almacén de
objetos por un adaptador local para medios sintéticos. Autorización,
normalización de imagen, mutaciones y recibos pasaron por Server.
La matriz detallada de rechazos y teclado usó respuestas controladas.
No se ejecutó inferencia OCR. En 320 px, el aviso global puede
cruzar transitoriamente el pie del editor. Los controles de
recuperación permanecieron visibles y con foco.

## Artefactos y rendimiento

Base del catálogo con índice SHA-256
`6fea845d44e6d5b390edebbff333100b8456ce21e45fbe5cb412b2979acad693`.
El laboratorio con Server probó el ON
`9d80b6e80cad0bc5ca688456`, índice SHA-256
`b990344be1edd547e61a8a47422a22e400151ff7663e35de2de336c87429c88a`.
El ON final `c499db33224442f83b5bf874` incorpora la corrección
de aislamiento de Categorías. Su índice tiene SHA-256
`901ab342876063ac87ea043ec9e8dc280e1e2ffb2d5105217d70843d40e8aae0`.
En ese ON se repitieron la matriz de composición, los reintentos,
los cinco perfiles de editor y los dos perfiles de galería, incluida
la retirada de la última imagen.
El OFF final `76a847215cb90d4783f5fca7` tiene índice SHA-256
`7c56be0240fddb3f1b14bc17115412444fb168b9f00af3d354ac6d92a5cd2200`.
Con visitante ON, el enlace privado presentó el directorio
demo sin leer la ficha. En OFF abrió Login. Se obtuvieron
cero peticiones de producto privado en ambos anchos.
La reversión en el mismo origen conservó enlace, sesión,
paleta alternativa y modo. Los cuatro controles de la barra
superior y el portal de Categorías coincidieron con la base
a 390 y 1440 px. El portal recuperó DM Sans y radio de 16 px.

Medianas de tres pasadas alternadas sobre los builds de producción,
con la misma ficha sintética, servicios interceptados y cero recursos
de terceros. Arranque con contexto nuevo, seguido por recarga en el
mismo contexto. La intercepción inhabilita la caché HTTP de Playwright.
La acción mide Enter hasta dos cuadros tras aparecer Guardar cambios.
Los tiempos están en ms y la transferencia total en bytes.

| Perfil | Build | FCP / LCP / TBT / CLS | FCP / LCP en recarga | Apertura | Bytes / solicitudes | Fuentes / bytes de fuente |
| --- | --- | --- | --- | --- | --- | --- |
| 390 px | Base | 216 / 508 / 2 / 0 | 108 / 272 | 56,6 | 2.859.011 / 66 | 3 / 43.752 |
| 390 px | Ficha | 252 / 600 / 9 / 0 | 116 / 308 | 67,8 | 2.915.103 / 67 | 4 / 98.444 |
| 1440 px | Base | 220 / 536 / 0 / 0 | 108 / 280 | 55,7 | 2.865.371 / 67 | 4 / 50.112 |
| 1440 px | Ficha | 228 / 580 / 0 / 0 | 116 / 316 | 63,7 | 2.936.067 / 69 | 6 / 119.408 |

El incremento fue de 56.092 bytes en móvil y 70.696 bytes en
escritorio. Las fuentes locales explicaron 54.692 y 69.296 bytes,
respectivamente. Los perfiles quedaron por debajo de los límites
de FCP, LCP, TBT y CLS del Plan 37. La medición no aporta INP de
campo ni una puntuación de Lighthouse. Se comprobó teclado,
nombres accesibles, foco y contraste en emulación. Quedan fuera
de este registro teléfono físico y lector de pantalla.

## Validación y limpieza

- Node 24.22.2, instalación limpia con `npm ci --install-links`
  y builds ON/OFF con el mismo lockfile.
- Client pasó 505 pruebas focalizadas en 44 suites de ficha,
  catálogo, Negocios y tarjetas móviles. La suite completa
  pasó 4.188 pruebas en 552 archivos. TypeScript, ESLint y
  `git diff --check` pasaron. ESLint excluyó el directorio
  `nodia-client/.tmp` de fixtures locales ajenos al corte.
- Server pasó 25 pruebas focalizadas en tres suites y la
  integración HTTP de autorización. La compilación de
  conocimiento admitió 48 documentos y 50 fragmentos.
- Logout HTTP 204, cero sesiones activas y retiro de procesos,
  bases y medios sintéticos del laboratorio. Sin cambios
  productivos.

Capturas locales en `output/playwright/plan125-product-detail/`,
`output/playwright/plan125-product-detail-editors/` y
`output/playwright/plan125-product-detail-gallery/`.
Registros en `.tmp/plan125-product-detail/`,
`.tmp/plan125-product-detail-lab/receipt.md` y
`.tmp/plan125-product-detail-gallery/receipt.md`.

# Plan 125 · Punto de venta de Negocios

25 de diciembre de 2026. Candidato local de `codex/plan-125-client-editorial`
sobre `4465f1bf3`. Se comparó la composición con Portafolio `989c8a7`
y con el cierre de Listas `72854c04f3915d7b12556286`.
[Plan 125 §5.1](../mvp/125-nodia-client-editorial-ui.md#51-negocios) ·
[Plan 94 §48](../mvp/94-business-point-of-sale-and-product-refactor.md#48-cabecera-de-negocios-búsqueda-de-productos-y-rediseño-del-pos--2026-11-25) ·
[QA de Negocios](../QA/Negocios.md).

| Artefacto | Versión PWA | SHA-256 de `index.html` |
| --- | --- | --- |
| Base · Listas | `72854c04f3915d7b12556286` | `05f1cb636902724b69809160b38d3a452b1e8f5f39cb9eac16edb8ec4a9493f9` |
| POS · Demo ON | `cef29de33c62095f7440e32a` | `12e2266112976a84b2d41576b38a004323421fdf5e9625086183dfe2c1e67b2a` |
| POS · Demo OFF | `b87c13d19d773be0b33d70f6` | `bb3a7f217bd4ebab2a2eddd92c0ceb7a7be02027fc663e38220504978fe03ca8` |

## Interfaz

- Las ventas abiertas, el lector, el pedido y el cobro usan jerarquía
  tipográfica y divisores del patrón de Portafolio. Por debajo de 1200 px,
  la página apila las regiones. **Ir al cobro** muestra el total y lleva
  el foco al pago. **Volver al lector** enfoca el campo del carrito activo.
- La búsqueda conserva el paginado por intención. El popup mejora la
  lectura de nombres largos y expone el criterio fuera del campo.
  Reintentar una lectura devuelve el foco a la búsqueda al recuperar
  resultados. El lector de códigos sigue disponible durante esa consulta.
- La cantidad conserva el texto introducido y asocia el mensaje de stock
  insuficiente con el control. Flechas y Enter conservan el foco en el
  selector de venta. El pago combinado deja ancho al importe, diferencia
  faltante, exceso y pago completo por texto, y abre en el primer importe.
- Las confirmaciones de POS admiten Escape cuando están disponibles.
  La vista previa empieza en Cancelar y el pago combinado vuelve a
  Confirmar venta tras cancelar. La ayuda de registro queda en el
  diálogo activo y se puede abrir con teclado o toque.
- El laboratorio encontró un HTTP 400 al editar Precio Venta durante
  el alta por un código desconocido. El formulario retenía el borrador,
  pero la marca interna `sale_price_edited` llegaba al DTO. El adaptador
  POS la retira del cuerpo y la prueba focal verifica el precio real.
  Se fijó también la precedencia del padding local de Cantidad tras
  observar un dígito recortado con el tema oscuro.
  [CLIENT-UI-21](../../ERRORES.md#client-ui-21--punto-de-venta-perdía-el-foco-de-teclado-y-dejaba-el-cobro-fuera-de-alcance-inicial).

## Matriz de QA

Edge en Windows. Demo por `/business/demo-…?section=pos` y
`/demo/market/demo-…?section=pos`. Con sesión por
`/business/:id?section=pos` desde el listado y el selector de sección.
El laboratorio usó una cuenta sintética `super_admin`, Server
`4465f1bf3`, PostgreSQL 16 y Redis descartables. La aserción externa
de Google se controló en el laboratorio. El servidor autenticó la
sesión, autorizó los recursos y persistió las ventas.

| Caso | Resultado |
| --- | --- |
| NEG-04 · Carritos y efectivo | Dos carritos con partidas independientes. El cobro en efectivo por CLP 3.000 descontó dos unidades de un saldo de cinco. El recibo entregó vale y detalle con la misma identidad. |
| NEG-05 · Stock | Una cantidad por encima del saldo quedó inválida y bloqueó confirmar. Otro carrito vendió la última unidad por CLP 1.700. El carrito con la revisión anterior recibió 409, conservó su partida y mostró el nuevo saldo al revisar. Un producto sin control conservó su saldo. |
| NEG-06 · Cobro y recuperación | Se bloquearon faltante y exceso de CLP 1. El reparto móvil válido registró CLP 900 en efectivo y CLP 1.300 en transferencia. Tras perder la respuesta de un HTTP 201, Consultar resultado recuperó la misma venta y la misma clave mediante GET, con un solo POST de cobro. |
| NEG-DEMO-02 y 03 · IndexedDB | En 390 oscuro ES y 1440 claro EN, los dos carritos mantuvieron su contenido durante la alternancia. Dos pestañas concurrieron por el saldo restante. Sólo una lo consumió y la pestaña obsoleta conservó el cobro para corregir. El reparto CLP 400 + CLP 800 guardó stock cero permitido en 0 y conservó el producto sin control. Dos ventas y dos recibos sobrevivieron a la recarga. Después del cambio de sesión, Market explícito siguió leyendo el almacenamiento local. Restablecer desde Inicio retiró el negocio de otra pestaña. Cero peticiones de producto. |
| NEG-EDITORIAL-10 · Presentación y foco | 320, 390, 599, 600, 768, 899, 900, 1199, 1200 y 1440 px en ambos modos, con texto largo y sin desborde horizontal. Se verificaron los saltos, el foco al redimensionar y al cerrar las capas, color forzado a 720 × 450 y controles táctiles de cantidad de 44 px. En catálogo, GET 503 → 200 devolvió el foco al buscador. La segunda página se cargó una vez con teclado. |
| NEG-EDITORIAL-10 · Registro y asociación | En la compilación final, el alta móvil desde `000777123` devolvió 201 con CLP 1.200 y añadió una partida a la venta activa. En escritorio, la asociación mostró ambos códigos y devolvió el lector después del PUT 200. El reescaneo agregó el producto con saldo 2. Demo conservó el producto tras recargar y mantuvo la partida anterior en su carrito al escanear la revisión nueva en otro. |

Los tres cobros del laboratorio se realizaron con el primer candidato
`5c596d0092b6cd40e0064f6b`. En la compilación final se repitieron alta,
asociación, controles de cantidad y lectura del comprobante desde
Ventas tras recargar. La auditoría final confirmó tres cobros, tres
recibos, tres eventos, cuatro líneas y dos partes de pago. Se cerró sesión
y se eliminaron PostgreSQL y Redis del laboratorio.

La comparación misma-origen verificó preferencia de idioma, tema y
paleta, barra superior, estilo de Ventas y portal de Ecommerce.
La reversión conservó el enlace abierto y la preferencia seleccionada.
Con Demo OFF, una visita anónima a POS llevó a Login y una sesión
autorizada cargó la presentación editorial.

La prueba de impresión inspeccionó el documento que el navegador entrega
a un iframe aislado, ancho de 80 mm y margen de 4 mm. El vale omite el
detalle y ambos formatos conservan el recibo y el total. La validación
del navegador usó teclado y viewport móvil emulado. Impresión en papel,
lector físico y anulación desde Ventas requieren sus casos propios.

## Validación técnica

- Node 24.22.2. `npm ci --install-links --prefer-offline`, TypeScript,
  ESLint y builds productivos con Demo ON y OFF aprobaron.
- Client aprobó 4.213 pruebas en 553 archivos y las 105 focales del POS.
  La integración de ventas de Server aprobó 49 controles con PostgreSQL.
- La comprobación de fichas de NodiaAI y `git diff --check` aprobaron.

## Rendimiento local

Tres pasadas secuenciales por perfil y variante, en Chromium sin extensiones,
con los builds productivos en el mismo equipo y una partida de CLP 1.500.
El control caliente recargó el mismo destino. La apertura mide el intervalo
desde Enter en Confirmar venta hasta dos frames con la vista previa presente.
Los valores son medianas de base → POS. FCP, LCP, TBT y apertura están en ms.

| Perfil | FCP frío | LCP frío | TBT | CLS | Apertura | FCP caliente | LCP caliente |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Sesión · 390 | 236 → 236 | 768 → 812 | 57 → 69 | 0 → 0 | 44,1 → 46,2 | 116 → 112 | 532 → 536 |
| Sesión · 1440 | 236 → 244 | 780 → 808 | 32 → 65 | 0 → 0,002 | 42,8 → 43,6 | 112 → 116 | 536 → 548 |
| Demo · 390 | 380 → 388 | 528 → 544 | 0 → 0 | 0 → 0 | 43,5 → 44,0 | 108 → 100 | 412 → 404 |
| Demo · 1440 | 372 → 372 | 920 → 928 | 26 → 31 | 0,001 → 0 | 43,1 → 44,6 | 104 → 108 | 732 → 732 |

| Perfil | Bytes propios fríos | Bytes propios calientes | Peticiones frías | Fuentes frías | Bytes de fuentes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Sesión · 390 | 3.459.388 → 3.450.977 | 3.460.484 → 3.452.073 | 116 → 116 | 5 → 4 | 113.048 → 98.444 |
| Sesión · 1440 | 3.465.748 → 3.471.941 | 3.466.844 → 3.473.037 | 117 → 118 | 6 → 6 | 119.408 → 119.408 |
| Demo · 390 | 3.014.911 → 3.021.148 | 7.043 → 7.043 | 86 → 87 | 5 → 5 | 113.048 → 113.048 |
| Demo · 1440 | 3.021.271 → 3.027.508 | 7.043 → 7.043 | 87 → 88 | 6 → 6 | 119.408 → 119.408 |

Cero recursos o bytes de terceros observados. El mayor aumento de TBT fue
33 ms en escritorio con sesión y el mayor aumento de LCP fue 44 ms en
móvil con sesión. Los cuatro perfiles quedaron dentro de los umbrales de
FCP, LCP, TBT y CLS del Plan 37. Las 24 muestras de esta prueba de navegador
quedaron en `.tmp/plan125-pos/perf-final.txt`.

Las capturas locales están en `output/playwright/plan125-pos`,
`output/playwright/plan125-pos-lab`,
`output/playwright/plan125-pos-catalog` y
`output/playwright/plan125-pos-checkout`. En `.tmp/plan125-pos` están
los scripts, mediciones y los resultados de Client. La traza autenticada
está en `.tmp/plan125-pos-lab/receipt.md`.

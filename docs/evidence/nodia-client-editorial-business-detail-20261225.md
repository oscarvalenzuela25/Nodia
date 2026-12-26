# Plan 125 · Detalle y Resumen de Negocio

Entrega local del 2026-12-25 sobre `4465f1bf3` en
`codex/plan-125-client-editorial`. Referencia de Portafolio `989c8a7`.
Comparación con el listado de Negocios `6c2b6a9fefe3ece2c49a63b9`.

## Alcance y correcciones

- La cabecera y Resumen usan títulos condensados, separadores finos y el
  preset activo. El mismo `h1` conserva el nombre accesible al plegar y
  se muestra junto al estado al expandir. El control de 44 px conserva
  su lugar junto a pestañas o selector. La sesión recuerda el plegado
  por negocio y los editores se ligan a la identidad y sesión de apertura.
- En escritorio Market conserva dos niveles de navegación. En móvil los
  selectores de sección y subsección conservan el destino. El panel está
  asociado a su pestaña o a su nombre localizado. Los enlaces históricos
  con `section=reports` abren Resumen. Atrás y Adelante recorren destinos
  sin volver a abrir altas abandonadas.
- Resumen sitúa catálogo, facturación y Caja antes de los recientes.
  El selector de Facturación tiene nombre accesible y usa el locale de la
  app. Caja muestra el mes civil de Santiago devuelto por su consulta.
  Los contadores y montos distinguen cero de una lectura incompleta.
  Los proveedores y las facturas recientes se presentan de forma separada.
- Se recupera el foco al reintentar el visor y al cerrarlo desde menú,
  incluso cuando refluye la vista. La lectura rechazada por autoridad
  retira las facturas cacheadas y sus acciones. Los editores de cabecera
  reutilizan el bloqueo de envío y la recuperación del borrador.
- En demo, el Resumen consulta los datos del negocio en IndexedDB y abre
  Blob local desde el visor. El mes de Facturación se elige por separado
  del mes civil de Caja. Se conservan las altas locales disponibles y la
  entrada de Login para colaborar. La variante explícita de Market
  conserva su presentación de referencia.
- Una primera revisión compilada ensanchaba el documento a 936 px en
  el perfil de 600 px. La pista Grid absorbía el ancho mínimo de la
  tabla. El panel ahora cede al espacio disponible y deja el
  desplazamiento dentro de la tabla. En demo, cerrar una alta rápida
  volvía a `BODY`. Ahora enfoca el selector de Market o la pestaña de
  destino, según el ancho.

El patrón de pestañas se implementó con selección por activación para
mantener historial y lectura controlados. Las guías de menú, diálogo y
anuncio de errores guiaron el retorno de foco, reintento y bloqueo de capas.
[Plan 125 §5.1](../mvp/125-nodia-client-editorial-ui.md#51-negocios).

## QA del compilado

| Candidato | Versión PWA | SHA-256 de `index.html` |
| --- | --- | --- |
| Demo ON | `b6863eb882623873ca06ec2a` | `3b4d1e0e35fdfd7abc7dc83bf2a4735af7fc07fdcd325712ba6f5f3e5182f8d5` |
| Demo OFF | `046ee8d51094137ea8ab8fd5` | `bb42320f27bded3435b461d8c21772d188913f066cfe48eb45b3cdb63ec570fb` |

Edge Chromium 159 en Windows, móvil emulado y escritorio, ES/EN y
claro/oscuro. La cabecera y navegación pasaron ocho perfiles a 390 y
1440 px y diez anchos de 320 a 1440 px. El control de la cabecera mide
44 px. Pasaron teclado, foco, colores forzados a 720 × 450 px y
reversión al build del listado en el mismo origen. Se cotejaron los
controles de la barra superior y el diálogo de configuración de
Ecommerce. Coincidieron los estilos computados con la base. Demo OFF
abrió Login sin lectura privada del negocio.
Recibos en `.tmp/plan125-detail/{qa-final,scope-final}.log` y capturas
en `output/playwright/plan125-detail/`.

### NEG-EDITORIAL-02 y NEG-01 · Sesión

- Dos negocios y una cuenta `super_admin` sintética en HTTPS, con
  Nodia Server `4465f1bf3`, PostgreSQL y Redis aislados. La identidad
  de Google se simuló. Se verificaron el nombre plegado y expandido,
  edición y asignación del UUID correcto, acceso directo a Listas,
  alias de Reportes, cambio de negocio y regreso desde Caja.
  Las lecturas de Caja pertenecieron al UUID seleccionado.
- Los ingresos y egresos de Caja del negocio A fueron CLP 10 000 y
  3 000 en su mes civil. Facturación usó el mes seleccionado de su
  consulta. Recientes mostró facturas vigentes y conservó el alcance
  del negocio. Se cotejaron cero, importes y separadores ES/EN.
- Las altas rápidas de producto, proveedor y factura abrieron el destino
  y su editor. Cancelar devuelve foco a pestaña o selector. Atrás y
  Adelante conservaron la sección sin reabrir el editor ni escribir.
  El laboratorio confirmó la ruta y el alta rápida de factura del
  negocio B con Server activo.
- En cabecera, tabla y tarjetas se comprobó contención sin desborde.
  A 600 px, el documento midió 600 y la tabla del fixture real 958
  dentro de un panel de 552. El desplazamiento horizontal quedó en
  la tabla. Pasaron también los casos de 768 y 899 px. Los textos de
  los indicadores con borde semántico alcanzaron al menos 19,80:1
  en los perfiles medidos.
- El visor abrió desde Recientes. La lectura real devolvió 500 con
  «Missing R2 credentials». Reintentar abrió un PDF de fixture por
  HTTP 200. Escape devolvió foco al invocador a ancho fijo y al
  encabezado de Recientes al cambiar de 1440 a 390. El ensayo del PDF
  acredita interfaz y recuperación. La lectura de archivos desde R2
  queda pendiente en un laboratorio con credenciales del almacén.
  En el fixture 403 no quedaron acciones de facturas cacheadas.

[Suite de Negocios](../QA/Negocios.md#casos). Recibos locales en
`.tmp/plan125-detail-lab/` y `.tmp/plan125-detail-overview/`.

### NEG-DEMO-10 · Demo

- Se abrieron dos negocios y se cotejaron datos de cada ID local,
  cabecera, Market, selector móvil, alias de Reportes, recarga y
  navegación por historial. Las facturas de noviembre aparecieron en
  su período y Caja conservó diciembre. El resumen, visor y altas
  locales usaron IndexedDB y los flujos existentes.
- Pasaron ocho cierres de altas rápidas con Escape o Cancelar en
  390 y 1440 px. El foco volvió a Market en móvil y a la subsección
  de Facturas o Proveedores en escritorio. Atrás y Adelante
  conservaron destino sin repetir la apertura.
- El PDF local abrió como Blob. El visor devolvió el foco y el
  reintento de lectura de IndexedDB enfocó el encabezado de Facturas.
  La entrada de Colaboradores ofrece Login. Pasaron tema y portales
  del Market explícito y Ecommerce. Cero peticiones API y cero
  excepciones de página en la matriz demo.

Recibo en `.tmp/plan125-detail-demo/receipt.md` y capturas en
`output/playwright/plan125-detail-demo/`.

## Rendimiento local

Medianas de tres pasadas secuenciales por ancho, variante y build,
en perfiles limpios y sin compresión HTTP. Primer acceso por URL
directa y recarga cálida del mismo negocio. La acción medida es
expandir la cabecera en sesión y abrir el editor con teclado en demo.
Cada celda muestra base del listado / candidato.

| Perfil | FCP ms | LCP ms | TBT ms | CLS | Acción ms | Recarga ms | Bytes | Peticiones · fuentes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sesión 390 px | 220 / 228 | 788 / 804 | 51 / 51 | 0,001 / 0,021 | 24,7 / 36,2 | 942 / 918 | 3 341 627 / 3 407 273 | 115 · 3 / 119 · 4 |
| Sesión 1440 px | 228 / 232 | 776 / 800 | 17 / 55 | 0,039 / 0,030 | 24,5 / 34,4 | 907 / 920 | 3 347 987 / 3 428 237 | 116 · 4 / 121 · 6 |
| Demo 390 px | 428 / 388 | 560 / 544 | 39 / 26 | 0,083 / 0,028 | 49,0 / 48,4 | 927 / 417 | 2 545 667 / 2 646 890 | 54 · 3 / 63 · 5 |
| Demo 1440 px | 376 / 380 | 612 / 616 | 49 / 61 | 0,009 / 0 | 54,4 / 52,6 | 440 / 427 | 2 552 027 / 2 638 750 | 55 · 4 / 63 · 5 |

Las cuatro métricas cumplen los umbrales locales de §6.2. El TBT subió
38 ms en la mediana autenticada de escritorio y quedó en 55 ms.
El candidato añadió 65 646–101 223 bytes, de los cuales
54 692–69 296 corresponden a las fuentes editoriales observadas.
Cero solicitudes a terceros. Lighthouse e INP de campo quedan fuera
de esta medición. Datos en `.tmp/plan125-detail/perf-final.log`.

## Pruebas técnicas y limpieza

- Node 24.22.2. `npm ci --install-links --prefer-offline` instaló 500
  paquetes. Pasaron TypeScript, ambos builds y ESLint con
  `--ignore-pattern '.tmp/**'` para excluir los laboratorios locales.
  Se observó el aviso de Vite por chunks mayores de 500 kB.
- Pasaron 18 pruebas focales del detalle, 22 de Resumen y visor, siete
  de demo y 38 de Server. Se restauraron el título, la actividad de la
  factura y la asignación del laboratorio. Logout 204 y cero sesiones
  o asignaciones activas al limpiar. Se cerraron los navegadores, vistas
  previas y servicios locales. Docker volvió a detenido.
- El verificador de conocimiento comprobó 118 fuentes y 48 documentos.
  Calculó el identificador
  `63460d48048c0c1d04f0bbeb2a832e905656e9aa5aee7e0ef9239634804e1439`
  en modo `--check`.
- La suite completa pasó 4 171 de 4 172 pruebas en 546 de 547 archivos
  con ocho workers. El caso «Contactos de Envases Modernos» agotó su
  espera de 5 s con «Cargando contactos…» visible. Es el mismo caso
  intermitente observado en C6. En aislamiento pasaron los 16 casos
  del archivo con el mismo código y la misma espera. Recibos en
  `.tmp/plan125-detail/{vitest,provider-recheck}.log`.

Quedan pendientes la lectura contra R2, teléfono físico y lector de
pantalla instalado. El siguiente loop es
[Caja, §5.1](../mvp/125-nodia-client-editorial-ui.md#51-negocios).

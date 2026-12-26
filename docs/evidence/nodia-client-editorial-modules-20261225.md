# Nodia Client · Módulos y grupos C4

Base C0–C3 `c937537f7ebcc31886e8a3c4` sobre `4465f1bf3`. Referencia
visual de Portafolio `989c8a7` y catálogo editorial de Usuarios.

## Hallazgos en la base

- Al reabrir Filtros de Módulos el componente sólo vuelve a copiar la
  actividad aplicada. Las claves y los grupos descartados permanecen en
  sus estados de borrador. El catálogo móvil también ofrece filtrar desde
  Sólo grupos mientras que el control de escritorio depende de que el
  panel de módulos esté visible.
- En 390 y 1440 px, un movimiento por flecha guardó correctamente y el
  locator recuperó la fila. El foco pasó a `BODY` al deshabilitar y
  reubicar el asa. Evidencia en `.tmp/plan125-c4-order/`.
- La consulta de rutas disponibles podía devolver 503 y habilitar la
  selección de rutas ocupadas, al interpretar la ausencia del catálogo
  como una lista vacía. La capa de iconos de base tiene radio de 12 px
  y las opciones no quedaban accesibles por teclado. Evidencia en
  `.tmp/plan125-c4-editors/`.
- La base fuerza dos marcos de tarjeta y cabeceras de color pleno. Los
  contenedores de tabla carecen de un punto de tabulación y de un nombre
  de región para acceder al desplazamiento local con teclado.
  En los cuatro perfiles de `.tmp/plan125-c4-baseline.log`, el módulo sin
  traducción muestra «-» como nombre. A 600 y 1440 px su fila larga eleva
  la tabla a 1 604 px. A 390 y 1440 px se reprodujo el grupo cancelado.

## Hallazgo de reflujo al integrar

Al cruzar 599/600 px durante un PATCH, volvió el foco al asa correcta.
A 600 px el documento medía 844 px de ancho. El `Collapse` de Grupos
aportaba los 820 px de mínimo intrínseco de su tabla a una columna `auto`
del grid exterior. El grid usa una columna `minmax(0, 1fr)` para mantener
los 820 px dentro de la región local. Evidencia en
`.tmp/plan125-c4-order/diagnostic-reflow.log`.

La primera captura en 1440 px conservó el fondo de acento en las tablas
y partió «Actions» en dos líneas. Los slots globales `MuiTableHead` y
`MuiTableCell.head` fijan ese fondo para los catálogos previos. C4 aplica el
estilo de cabecera de Usuarios a estas dos tablas y deja espacio para las
etiquetas. Se alinearon verticalmente controles y datos en la misma fila.
El placeholder de grupos prometía búsqueda por nombre aunque el predicado
real es `key_cont`; se ajustó el texto al criterio que ejecuta.

Durante una reapertura consecutiva del selector de iconos, el foco quedó
en el papel del popover. Se recupera el buscador al completar la entrada
si el usuario aún sigue en el disparador o en el papel. En el editor de
grupo a 390 px, el panel medía `clientWidth=356` y `scrollWidth=435` tras
seleccionar un icono. La columna única del formulario queda acotada con
`minmax(0, 1fr)`. Reproducción en `.tmp/plan125-c4-editors/`.

## Implementación

- Las dos secciones comparten las primitivas de Usuarios y el ámbito
  editorial. Búsquedas, actividad y paginación permanecen independientes.
  Se restaura todo el filtro aplicado al reabrir. El control rápido desde
  un grupo se comporta igual en tabla y tarjeta. Las consultas iniciales
  son paralelas y la perspectiva directa de Módulos sigue disponible
  mientras carga Grupos.
- Las tarjetas llegan hasta 599 px. Desde 600 px hay dos regiones
  desplazables por teclado y encabezados de columna y de fila. Cada franja
  de módulos muestra sólo el nombre del grupo, también cuando empieza
  en una página posterior. Si faltan traducciones se muestra la clave real.
- Cada editor conserva valores y foco al fallar. El selector consulta el
  inventario cuando se abre, mantiene la ruta propia y bloquea rutas
  ocupadas, incluso si se descubre una reserva al revalidar. Iconos
  admite búsqueda, selección, borrado y retorno al valor automático.
- Las confirmaciones identifican el registro, enfocan Cancelar y conservan
  el objetivo al fallar. Si desaparece la fila se enfoca su catálogo. Ordenar
  conserva los movimientos existentes de Pointer y flechas, con un asa
  de 44 px sin tooltip. Un evento de captura de otro puntero ya no cancela
  el gesto propio. Se recupera el foco por ID al reubicar la fila.
- Cada escritura de orden conserva el contrato compare-and-swap. Un fallo
  incierto se concilia por lectura y bloquea el próximo movimiento mientras
  falte confirmar el estado. Terminar vuelve a los criterios y páginas normales.

## Contrato verificado con Nodia Server

Nodia Server `4465f1bf3`, PostgreSQL y Redis aislados, proveedor de identidad
de laboratorio y una cuenta `super_admin`. Se ingresó por Login de Client.

- 25 comprobaciones autenticadas de orden. El grupo sintético cruzó de
  página 3 a 4 y el módulo Teacher de 7 a 8 con límite 1. El locator leyó
  la página correspondiente. Los destinos incompatibles y precondiciones
  obsoletas dieron 409. La colocación equivalente conservó posiciones.
- 20 comprobaciones autenticadas de edición y dependencias. Un grupo con
  hijos activos y otro con sólo inactivos devolvieron 409 al borrar.
  Alta 201, clave de módulo inmutable 403, traslado por edición y limpieza
  204 con lectura posterior 404 en las entidades sintéticas. Cambiar las
  traducciones actualizó el menú y conservó sus rutas.
- Server aceptó en un módulo sintético inactivo una ruta ya asignada con
  HTTP 200. El laboratorio restauró la ruta y retiró ese módulo. La
  exclusión de rutas ocupadas y el rechazo durante revalidación se verifican
  en Client. La prueba de respuesta 409 al guardar en navegador es simulada.
- En el candidato `ee65a0c74827fd7446600627`, un grupo en móvil y un
  módulo en escritorio cruzaron página 1→2→1 con cuatro PATCH 200.
  El foco volvió al asa tras cada cruce. El DELETE de un grupo con sólo
  dependencias inactivas dio 409, conservó la confirmación y el mensaje,
  y devolvió el foco a la acción de la fila al cancelar.
- CORE-07 autenticado pasó cinco PUT y tres recargas en el candidato.
  Teacher y Reservas mostraron los iconos explícitos y volvieron a
  automático. Se comprobó la precedencia del icono explícito en el menú,
  el retorno con Escape y la exclusión de la ruta ocupada en el selector.
- CORE-04 comprobó cuatro PATCH adicionales, recargas y restauración del
  menú y de las búsquedas. En la prueba de resultado incierto se descartó en
  el navegador un PATCH real 200 y se indujo 503 en el primer locator.
  Recuperar orden leyó rango 2 con una sola escritura. Otra flecha deliberada
  restauró rango 1. El candidato emitió diez PATCH 200, cinco PUT 200 y un
  DELETE 409 en el conjunto de recorridos autenticados.

Dos pruebas rápidas de la base alcanzaron el límite HTTP de ráfaga y
devolvieron 429. Los casos acreditados espaciaron las fases con la misma
configuración de Server y verificaron el estado leído tras recargar.

El recibo de PostgreSQL confirmó el orden, los iconos, las rutas y las
asignaciones iniciales, cero sesiones y cero registros transitorios.
Playwright, proxy, Server, PostgreSQL y Redis del laboratorio se cerraron.
Bitácora en `.tmp/plan125-c4-session/` y capturas en
`output/playwright/plan125-c4-lab/`.

## Artefactos y QA del compilado

| Build | Versión PWA | SHA-256 de `index.html` |
| --- | --- | --- |
| Demo ON | `ee65a0c74827fd7446600627` | `5f63c1a88f0633e49cea3bd0758290b090289b55b9945ce8451cf3c82846659d` |
| Demo OFF | `7291e396812ac6029e645b5f` | `36f0ad0b3d19ed7671f716d0d8b01f26ba7a14ab1d58582df8008ea384076c94` |

Windows y Edge Chromium `159.0.4402.78`, preset Nodia, claro y oscuro, ES y EN.
Perfiles nuevos con datos sintéticos y móvil emulado. Se probaron 320, 390,
599, 600, 768, 899, 900, 1199, 1200 y 1440 px a escala CSS 100 %.

| Caso | Resultado exacto | Evidencia local |
| --- | --- | --- |
| Catálogos | El documento coincide con el viewport en los diez perfiles. Título y secciones comparten eje. En 599 px hay tarjetas y desde 600 px las dos tablas sólo desbordan dentro de sus regiones tabulables. Etiquetas de cabecera legibles y clave visible sin traducción. | `.tmp/plan125-c4-catalog-final.log`, `output/playwright/plan125-c4/` |
| Perspectivas, filtros y agrupación | La perspectiva de módulos abre con Grupos aún en espera. Pasaron las tres perspectivas, plegado, filtro rápido desde Sólo Grupos, cancelación y reapertura. El grupo partido se identifica en la siguiente página y el cruce 599/600 conserva resultados y genera cero lecturas nuevas. | `.tmp/plan125-c4-catalog-final.log` |
| Capas y editores | Cuatro perfiles de 320 a 1440 px. Pasaron grupo requerido, 503 con reintento, exclusión local de rutas ocupadas, 409 simulado al guardar, borrador bilingüe, bloqueo durante la petición y retorno de foco. El panel del grupo mide 356/356 px de ancho visible/contenido a 390 px y 286/286 a 320. | `.tmp/plan125-c4-editors/exact.log`, `output/playwright/plan125-c4-editors/` |
| Iconos | Pasaron búsqueda sin coincidencias, selección, reapertura, borrado y automático. Se cotejaron los SVG de School y Calendar para Teacher y Reservas con el menú de demo en ES y EN. | `.tmp/plan125-c4-editors/exact.log` |
| Ordenar y Terminar | 390 oscuro y 1440 claro. Pasaron flechas, arrastre con ratón y toque emulado por CDP, indicador de destino, Escape y pérdida o cancelación de captura. El modo carga activos e inactivos sin predicados parciales y restaura las dos búsquedas al terminar. Cruce de página con foco por ID. Cuatro reordenamientos al cruzar 599/600 px conservaron el foco del módulo o grupo correcto y el ancho de documento. | `.tmp/plan125-c4-order/qa-final.log`, `qa-reflow-final.log` |
| Recuperación del orden | Un 409 reconcilió los datos y devolvió el foco. Un timeout posterior simuló escritura aplicada y relectura 503. El asa quedó deshabilitada hasta recuperar por GET. Dos PATCH deliberados y cero reenvíos automáticos. | `.tmp/plan125-c4-order/qa-recovery-final.log` |
| Alcance, recuperación de catálogo y reversión | Con Grupos en 503, Módulos permanece visible. Reintentar repone los grupos. La barra superior conserva geometría y estilos computados. Volver al artefacto C2–C3 conserva modo, ruta, consulta y fragmento. Demo ON abre vista previa. OFF lleva a Login. Cero lecturas privadas del visitante. | `.tmp/plan125-c4-scope-final.log` |
| Reflujo y accesibilidad | Con contraste forzado y movimiento reducido, el filtro cabe y mantiene foco en 720 × 450 px, equivalente al espacio CSS de un viewport de 1440 × 900 al 200 %. Escape devuelve el foco. Se usó el árbol de accesibilidad y el teclado de Edge. | `.tmp/plan125-c4-scope-final.log` |

Queda pendiente probar en un teléfono físico y con un lector de pantalla instalado.

Se aplicaron las guías locales `responsive-table` para las regiones
tabulables, `dialog` para el foco seguro en confirmaciones y `drag-and-drop`
para conservar un único puntero durante cada gesto. Ningún arrastre es
imprescindible para mover un registro. Las flechas usan el mismo contrato.

## Rendimiento

Tres pasadas secuenciales por build a 390 y 1440 px, con perfil nuevo,
datos equivalentes y servidor estático sin compresión. Se midieron carga
fría, apertura de Filtros por teclado y recarga cálida. Cero peticiones a
terceros en la fixture. Cada celda muestra base C2–C3 / candidato.

| Ancho | FCP ms | LCP ms | TBT ms | CLS | Filtros ms | Recarga ms | Bytes | Peticiones · fuentes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 390 px | 216 / 224 | 708 / 708 | 32 / 37 | 0,036 / 0 | 36,2 / 53,7 | 934 / 936 | 2 484 386 / 2 598 061 | 53 · 3 / 55 · 4 |
| 1440 px | 220 / 216 | 708 / 704 | 18 / 16 | 0,173 / 0 | 38,5 / 53,6 | 935 / 932 | 2 490 746 / 2 619 025 | 54 · 4 / 57 · 6 |

Se cumplieron los umbrales locales de FCP, LCP, TBT y CLS. El candidato
transfirió 113 675 bytes adicionales en móvil y 128 279 en escritorio.
Las fuentes añadieron 54 692 y 69 296 bytes, respectivamente. La apertura
de Filtros añadió 17,5 ms en móvil y 15,1 ms en escritorio. Son medidas
de laboratorio, sin puntuación Lighthouse ni INP de campo. Datos crudos
en `.tmp/plan125-c4-perf-final.log`.

## Pruebas técnicas y cierre

- `npm ci --install-links --prefer-offline` instaló los 500 paquetes.
  Con Node CI 24.22.2 pasaron TypeScript, el lint completo y los dos
  builds. Vite conservó el aviso de chunks mayores de 500 kB.
- La suite general pasó 4 140 de 4 141 pruebas en 545 de 546 archivos.
  El caso de Proveedores «opens only the selected provider's contacts on
  demand and returns to the provider list» agotó los 5 s de espera del
  título «Contactos de Envases Modernos», también observado en C2–C3.
  La suite de Proveedores pasó 16 de 16 en aislamiento, sin cambios al
  código ni al timeout. `.tmp/plan125-c4-vitest.log` y
  `.tmp/plan125-c4-providers-recheck.log`.
- La validación del corpus conservó 118 fuentes, 48 documentos y la
  versión `6cc3dfee7d05e6876eb0d9522ed76b9159cf78ec557cfe4801734373316075b2`.
  La evaluación se anotó en la ficha de apariencia en borrador.
- Se cerraron las sesiones de navegador y los servidores de la ronda.
  Quedaron libres los puertos 4310–4316 y Docker Desktop volvió al estado
  detenido inicial.

C4 queda verificado en local. El primer pendiente es C5, Proveedores de IA.

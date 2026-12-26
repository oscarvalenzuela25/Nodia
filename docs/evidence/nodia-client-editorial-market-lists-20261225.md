# Plan 125 · Listas de Market y Checklist

25 de diciembre de 2026. Ronda local en la rama
`codex/plan-125-client-editorial` sobre `4465f1bf3`. Referencia Portafolio
`989c8a7`. Base del cierre de OCR `6f4dc9c5d805dcff97c509a1`, índice
SHA-256 `ea626c40a58760f937ef830c5bb1e90babd896f994a2f4d8ca1a11049f00442d`.
Entrada con sesión en `/business/:id?section=lists` y en demo por
`/business/demo-…?section=lists` y `/demo/market/demo-…?section=lists`.
[Plan 125 §5.1](../mvp/125-nodia-client-editorial-ui.md#51-negocios)
· [Contrato de Listas](../mvp/110-market-shopping-lists-plan.md).

## Interfaz y correcciones

- La composición de Portafolio se aplica al nombre de cada lista, a las
  reglas del catálogo y a los encabezados de las capas. La tabla usa
  cifras tabulares, conserva el estado y fija el carril de acciones
  en el desplazamiento horizontal. En móvil, la fila presenta nombre,
  estado, cantidad de partidas y el mismo acceso visible al Checklist.
- Editar, Copiar y Activar o Desactivar se agrupan en un menú por fila.
  La búsqueda por nombre y el paginado siguen el contrato aprobado.
  La lista inicial y los resultados incluyen activas e inactivas.
  En el candidato, el texto activo pasó del verde de acento al color
  de lectura del tema. El contraste medido pasó de 2,15:1 a 19,80:1
  en claro. En oscuro fue 21:1.
- El editor conserva nombre, productos y cantidades del borrador
  ante un fallo. La etiqueta Cantidad queda visible. Agregar y quitar
  trasladan el foco al campo pertinente. La recuperación de un conflicto
  pide confirmar antes de sustituir el borrador por la revisión leída.
- En Checklist, la casilla y su texto permanecen juntos y comparten
  su zona de toque. El cuerpo desplaza las partidas cuando disminuye
  la altura. Si falla la lectura tras un conflicto, una sola acción de
  reintento recupera la revisión y permite decidir otro cambio.
- Escape cierra la confirmación de actividad cuando está disponible.
  Al cruzar móvil y escritorio, la capa del Checklist y el menú
  recuperan la misma fila. Si se bloquea la copia, la capa ofrece el
  texto ordenado y seleccionable con independencia de las marcas.
  La presentación elimina los ceros finales de una cantidad decimal
  recibida, conservando hasta tres decimales y el separador local.

Las partidas del Plan 110 exponen cantidad, posición, nombre y marca.
El producto de origen puede cambiar de unidad, desactivarse o trasladarse.
Se alineó la cantidad disponible en el contrato. La unidad histórica de una
partida requeriría un dato de negocio persistido y una regla para las listas
existentes. El copiado conserva el formato aprobado nombre × cantidad.

La guía de tablas responsivas fijó la relación entre encabezados,
identidad y carril de acciones. Las guías de diálogos y anuncio de
errores orientaron el regreso al disparador y la recuperación localizada.
React Query conserva la consulta paginada al cambiar la representación.

## QA funcional

Edge en Windows, móvil emulado y escritorio. Se revisaron 320, 390,
599, 600, 768, 899, 900, 1199, 1200 y 1440 px. Los recorridos de
editor y Checklist cruzaron ES/EN, claro/oscuro y colores forzados.
El laboratorio autenticado usó dos negocios sintéticos, una sola
cuenta `super_admin`, Server `4465f1bf3`, PostgreSQL 16 y Redis
aislados. El original de las pruebas de conflicto fue una partida
sintética creada en la interfaz.

| Caso | Resultado |
| --- | --- |
| NEG-11 · Alta y edición | El POST autenticado devolvió 201 y conservó Café `2.25` y Arroz `1` en sus posiciones. Editar en móvil guardó `1.125` en la segunda partida y conservó la identidad y marca de la primera. Cancelar un retiro mantuvo la partida. El producto inactivo y el de otro negocio quedaron fuera del selector. |
| NEG-11 · Búsqueda, actividad y ámbito | Búsqueda sin tildes y caso distinto recuperó la misma lista. Cancelar no emitió PUT de actividad. Desactivar y reactivar actualizaron la misma lista y conservaron orden, cantidades y revisión de marca. El mismo ID consultado desde el segundo negocio devolvió 404. Un 403 controlado retiró resultados y acciones cacheados. El reintento con 200 recuperó la lectura. |
| NEG-11 · Copia | La copia controlada devolvió `Café de montaña QA × 2,25` y `Arroz grano largo QA × 1,125`, incluida la partida marcada. Al denegar el portapapeles, la alternativa presentó y seleccionó esas dos líneas. Escape devolvió el foco al menú. |
| NEG-11 · Conflictos reales | Dos pestañas partieron de la misma revisión de marca. La primera escritura confirmó 200 y la segunda obtuvo 409. El móvil recuperó el estado vigente por GET sin repetir el PUT. Dos editores partieron de v3. El segundo recibió 409 y conservó su borrador al cancelar. Al confirmar la relectura adoptó las cantidades `2.25` y `0.375` de v4 sin reenviar. |
| NEG-DEMO-04 · Lista local | Dos negocios se aislaron en IndexedDB. En las dos entradas de demo se conservaron la cantidad fraccionaria, el orden, la marca y el estado al recargar. Dos pestañas recuperaron la marca vigente al simular una vista antigua. La copia incluyó las dos líneas en ES y EN. Market explícito conservó sus datos al simular una sesión autenticada. Restablecer demo desde Inicio retiró la lista en la otra pestaña. No salieron solicitudes de producto del recorrido local. |
| NEG-EDITORIAL-09 · Foco y geometría | Al cruzar el breakpoint con el Checklist abierto y usar Escape, el foco volvió al disparador equivalente de la misma lista. El menú abierto se cerró y enfocó Acciones. La confirmación de actividad enfocó Cancelar. A 320 × 320 px, el drawer conservó 156 px para las partidas y la primera casilla visible. La casilla midió 44 px y el nombre dispuso de 232 px a 320 px de ancho. |
| NEG-EDITORIAL-09 · Relectura | PUT 409 y GET 503 dejaron un solo Reintentar. GET 200 recuperó la casilla y su foco. Espacio emitió el siguiente PUT con la revisión leída. Una prueba de dos partidas simultáneas confirmó que la lectura de una no habilita otra cuya relectura posterior falló. |

La prueba de Clipboard controló éxito y denegación en el navegador.
El laboratorio usó HTTP, autoridad, transacciones y persistencia reales.
En la carrera de marcas se retrasó la entrega de un PUT, y la revisión y
el 409 fueron emitidos por Server. La comparación visual y los 403/503
usaron transporte controlado. El QA móvil se efectuó con emulación y
teclado. Quedan fuera del registro un teléfono físico, teclado virtual
y lector de pantalla.

## Artefactos y verificación

- ON del laboratorio autenticado `823afdbff046fa9a35da43c7`, índice
  SHA-256 `6db01b75242eff839f80b9ffdcdbaa9e81978125d5fc1f30314aceb7982fd9b2`.
- ON final `72854c04f3915d7b12556286`, índice SHA-256
  `05f1cb636902724b69809160b38d3a452b1e8f5f39cb9eac16edb8ec4a9493f9`.
- OFF final `b1889b410a036869b5d99ed8`, índice SHA-256
  `cfe9c0a90ab01ed7e026ec1d14501609fa4a21b17f3a0ba52de08310cc82deb6`.
- El último ajuste difirió el cierre de las capas al cuadro siguiente
  para recuperar el disparador ya montado. En el laboratorio, el smoke
  final cotejó foco, cantidades y marca con siete GET 200. Logout
  devolvió 204, quedaron cero sesiones y se retiraron los recursos
  efímeros.
- La reversión probada en el mismo origen conservó sesión, enlace,
  paleta alternativa y modo. La barra superior y el portal de Ecommerce
  coincidieron con la base en los controles medidos. OFF llevó al
  visitante a Login y mantuvo la composición editorial con sesión.
- Node `24.22.2`, instalación con `npm ci --install-links`,
  ESLint y ambos builds con TypeScript correctos. Server compilado
  pasó los cinco grupos de integración de Listas, con PostgreSQL aislado.
  La compilación de conocimiento verificó 118 fuentes, 48 documentos y
  50 fragmentos.
- La corrida completa de Client registró 4.209 casos correctos de 4.210.
  El único fallo fue el plazo de espera de la primera carga de Productos
  demo al buscar el enlace de Login del OCR. Pasó en la repetición
  aislada. La prueba prepara ahora la importación de Productos antes
  de montar la pantalla y mantiene la aserción del enlace. Pasaron
  20 regresiones en siete archivos después del ajuste.
- Capturas en `output/playwright/plan125-lists/`,
  `output/playwright/plan125-lists-editor/`,
  `output/playwright/plan125-lists-checklist/` y
  `output/playwright/plan125-lists-lab/`. Trazas en
  `.tmp/plan125-lists*`.

## Rendimiento

Medianas de tres pasadas alternadas por perfil con el ON final y la base.
En cada pasada se abrió `section=lists`, se abrió el Checklist con Enter
y se recargó el catálogo. La apertura se midió al encontrar el contenido
visible más dos cuadros. Los tiempos están en ms. La caché HTTP del perfil
con sesión quedó condicionada por el transporte controlado y el perfil
demo conservó IndexedDB y la caché de recarga.

| Perfil | Build | FCP / LCP / TBT / CLS | FCP / LCP en recarga | Abrir | Bytes / solicitudes | Fuentes / bytes |
| --- | --- | --- | --- | --- | --- | --- |
| Sesión 390 | Base | 228 / 768 / 0 / 0 | 112 / 532 | 48,0 | 3.495.044 / 120 | 5 / 113.048 |
| Sesión 390 | Final | 244 / 792 / 2 / 0 | 108 / 524 | 49,9 | 3.487.562 / 119 | 4 / 98.444 |
| Sesión 1440 | Base | 232 / 820 / 0 / 0,001 | 112 / 556 | 48,2 | 3.501.404 / 121 | 6 / 119.408 |
| Sesión 1440 | Final | 244 / 816 / 0 / 0,001 | 116 / 576 | 52,3 | 3.508.526 / 121 | 6 / 119.408 |
| Demo 390 | Base | 404 / 544 / 0 / 0 | 100 / 404 | 39,8 | 2.746.893 / 73 | 5 / 113.048 |
| Demo 390 | Final | 416 / 556 / 0 / 0 | 96 / 404 | 39,2 | 2.753.980 / 73 | 5 / 113.048 |
| Demo 1440 | Base | 360 / 540 / 0 / 0,001 | 116 / 420 | 37,8 | 2.753.253 / 74 | 6 / 119.408 |
| Demo 1440 | Final | 368 / 548 / 0 / 0,001 | 116 / 416 | 80,2 | 2.745.840 / 73 | 5 / 104.908 |

Se registraron cero solicitudes externas. FCP, LCP, TBT y CLS
quedaron dentro de los umbrales de laboratorio. INP de campo queda
fuera de esta medición.

Se repitió la apertura del Checklist vacío a 1440 px en demo con
observación de mutaciones del DOM. La mediana hasta presentar el
contenido pasó de 31,8 a 70,6 ms. El diálogo entró al DOM a los 15,6
y 51,7 ms respectivamente. Ambas variantes hicieron una lectura de
IndexedDB por apertura. Esa lectura tomó como máximo 0,9 ms.
El incremento se concentra antes de montar el diálogo.

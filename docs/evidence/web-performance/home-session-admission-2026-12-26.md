# Plan 37 · Montaje de Inicio con sesión · 2026-12-26

## Atribución y cambio

Se reprodujo el TBT del build anterior `ea1fdbaf7e0b291c1893d30f`.
Las tres navegaciones móviles con sesión dieron 236, 231 y 384 ms.
La traza separó una respuesta de `/auth/me` con 66,6 ms de
trabajo de React en un montaje síncrono y una tarea posterior de
layout del shell. La tarea de layout coincidió con la primera carga
de DM Sans. El marcador pasivo de la prueba no forzó layout.

En la entrada `/`, la actualización de la sesión se aplica de
inmediato. React agenda aparte el primer render de la vista del
actor. La vista solo se monta cuando el actor programado coincide
con el actor vigente y se cumplen las mismas condiciones de acceso.
La recuperación y el retorno de foco siguen activos hasta que la
vista está montada. Un actor sustituido pierde su vista en la
actualización síncrona. Una interrupción de la misma sesión
conserva su borrador dentro de una vista inerte.
[API de React](https://react.dev/reference/react/useDeferredValue).

## Comparaciones de diagnóstico

Las pruebas alternan los artefactos en el mismo host. Lighthouse
13.5.0, Chrome 159 sin extensiones, gzip nivel 6 y fixture local
con la misma cuenta `super_admin`. El marcador pasivo acredita
título, catálogo, cuenta y respuestas 200 de `/auth/me` y
`/authorization/context`. La geometría se revisa después de la
medición.

| Ensayo | TBT del control (ms) | TBT del ensayo (ms) | Resultado |
| --- | --- | --- | --- |
| Adelantar autenticación y permisos | 333 / 306 | 270,4 / 303 | Adelanta la primera lectura de sesión unos 30 ms. La lectura de permisos no se adelanta y el FCP empeora en ambos pares. |
| Montaje diferido de Inicio | 335 / 274 / 301 | 148,5 / 213 / 162,5 | Mediana 301 a 162,5 ms. En la primera traza del tratamiento, la respuesta de autenticación deja de contener una tarea de más de 50 ms. |
| Montaje diferido y precarga DM Sans | 395 / 328 | 384 / 221,5 | En esos pares, el montaje diferido sin la precarga registró 251 / 160 ms. La precarga acorta el layout directo en una traza pero eleva la mediana simulada del tratamiento. |
| Montaje diferido y precarga IBM Plex | 335 / 274 / 301 | 201 / 227,5 / 164 | Mediana 201 ms. El montaje diferido por sí solo dio menos bloqueo en esa matriz. |

El layout del shell continúa visible en la traza incluso con el
montaje diferido. Las precargas de fuentes quedaron como ensayos.
Los recibos individuales de la ronda están en
`.tmp/plan37-audit/tbt-200-*`.

## Matriz del candidato exacto

Candidato `630a5d6ceacd6f64aa6de2cc`, SHA-256 de `index.html`
`82bf1f816276c1216fe6f5df42f95b96efa5018efaa83d0676536e1e87b57232`.
Control `ea1fdbaf7e0b291c1893d30f`. Build de producción con
Node 24.22.2, demo habilitada y API relativa. Se alternó el orden
con tres navegaciones frías por build y perfil. Lighthouse
calificó 24 de 24 navegaciones sin errores, advertencias, terceros
ni transferencias duplicadas. En sesión se observó una lectura
200 por cuenta, autorización y estado de proveedores. Demo hizo
cero lecturas de API.

Las cifras son medianas del control y del candidato. Tiempos en
milisegundos y JavaScript en bytes.

| Inicio | Puntuación | FCP | LCP | TBT | CLS | JS | Solicitudes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Móvil con sesión | 62 → 67 | 4.501,7 → 4.502,4 | 5.610,0 → 5.288,6 | **278 → 169** | 0 → 0 | 654.614 → 654.673 | 24 → 24 |
| Móvil demo | 63 → 65 | 5.102,4 → 5.075,2 | 5.852,8 → 5.797,7 | 163,5 → 126 | <0,00001 en ambos | 676.584 → 676.639 | 26 → 26 |
| Escritorio con sesión | 97 → 97 | 841,7 → 842,1 | 1.142,0 → 1.047,2 | 8 → 0 | 0,00020 → 0 | 654.614 → 654.673 | 26 → 26 |
| Escritorio demo | 96 → 96 | 989,4 → 982,7 | 1.136,3 → 1.123,0 | 20 → 14 | 0,00009 → 0,00009 | 676.584 → 676.639 | 27 → 27 |

El control simultáneo móvil con sesión dio 298, 271 y 278 ms.
El candidato dio 300, 169 y 164 ms. La mediana cumple 200 ms y
el primer par muestra que el layout residual aún puede exceder
esa meta. En la primera traza exacta del control, la respuesta de
sesión tuvo una tarea de 57,7 ms, con 55,1 ms de React. Esa tarea
larga desapareció del candidato. El LCP simulado mejora 321 ms.
La mediana directa del H1 en Chrome sin throttling fue 620 a
640 ms. Las diferencias de demo son comparaciones de laboratorio
de una rama que conserva el camino existente.

La meta móvil de TBT con sesión queda acreditada. Puntuación, FCP,
LCP y transferencia móvil siguen fuera del presupuesto del plan.
Escritorio cumple los objetivos de puntuación, tiempos y CLS en
ambos modos. La ronda corresponde a Chrome de laboratorio con
una sesión de QA sintética.

Recibos completos, resumen y ocho trazas en
`.tmp/plan37-audit/tbt-200-final-matrix*`. SHA-256 del JSONL
`c5d3e6750519b3e2b293a3d7353fdf323decbe347b636696786e88068a013596`.

## QA funcional y pruebas técnicas

Playwright completó ocho recorridos en ambos builds, con demo y
sesión, a 390 × 844 px en oscuro y 1440 × 900 px en claro. Conservó
geometría del titular y de la barra superior. Se verificaron teclado,
menú lateral, editor de accesos, selector demo y cambio ES/EN.
En las dos pruebas con sesión del candidato se indujo un 503 de
permisos y, luego, un 503 de restauración de sesión. El catálogo
esperó la lectura válida y recuperó el foco desde el botón de
reintento de sesión hasta el contenido de Inicio. Quedan las capturas
y el recibo `.tmp/plan37-bootstrap-trial/browser-verified.log`.

Pasaron el tipado, el build de producción, ESLint con la exclusión
habitual de `.tmp/**` y las 59 pruebas focalizadas en ocho archivos.
La prueba de admisión comprueba el primer montaje
programado, el borrador inerte durante una caída y la retirada
síncrona de la vista al reemplazar al actor. Otra comprueba el retorno
a Inicio con el mismo actor validado y sin remonte de la vista.

## Correcciones en la integración

En el PR 299, la prueba de Contactos empezó a escribir antes de
que el editor devolviera el foco a Gestionar proveedores. Se
reprodujo la pérdida del término en `P` al retener ese frame.
La prueba espera el foco y pega el término antes de forzar el
fallo del chunk. Mantiene las comprobaciones del término, el ID,
la lista, el reintento y el alta única.

En Checklist, si el error de lectura llega a la fila antes que a
la alerta compartida, se conserva la restauración pendiente hasta
que aparezca el reintento de lectura. La prueba retiene y libera
las notificaciones de React Query. Verifica foco, un solo GET de
reintento y otra escritura únicamente por acción explícita.
Pasaron 22 pruebas de estos recorridos y de Ficha de producto
con `CI=true` y dos workers. La comparación de los 24 recursos
descargados por Inicio entre ambos builds detectó nueve idénticos
y quince con diferencias solo de nombres de assets con hash.
`.tmp/plan37-audit/tbt-200-pr-final-asset-comparison.json`.

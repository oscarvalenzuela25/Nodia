# Plan 37 · Arranque de Inicio con sesión · 2026-12-26

## Cambio verificado en el grafo

Inicio elige su entrada dinámica de demo o de sesión dentro de `Guard`.
Ambas usan el mismo titular y presentación de catálogo. El navegador
con sesión evita descargar el panel local de la demo, sus selectores y
su diálogo. La demo mantiene el acceso rápido y las operaciones locales.

El catálogo y el dock móvil reutilizan el resultado de su lectura de
autorización. Cada uno mantiene un solo observador para sus módulos y
estados de consulta. La proyección exige sesión validada y usa el
resultado de la consulta del actor vigente. React Query ya deduplicaba
la petición de red antes del cambio. El control de revalidación comprueba
un observador, el foco de la tarjeta y su recuperación cuando se revoca
el destino.

El grafo estático de la parte exclusiva de Inicio con sesión pasa de
106.894 a 26.992 bytes sin comprimir. La diferencia de transferencia se
mide por separado. El cambio afecta la entrega de código y la suscripción
del cliente. No requiere actualizar fichas de herramientas ni capacidades
de NodiaAI.

## Protocolo

- Build productivo de Client con `VITE_DEMO_MODE=true` y API relativa.
  Base R2 `1b88b002fd85b22f280b2843`, candidato
  `ea1fdbaf7e0b291c1893d30f`. SHA-256 de los dos `index.html` en el
  recibo de cada corrida.
- Lighthouse 13.5.0, Chrome 159 sin extensiones, Node 24.22.2 en
  Windows, HTTP local y gzip equivalente. Cada grupo compara tres
  navegaciones frías por build en orden alternado. Las corridas son
  secuenciales y el entorno de prueba bloquea el service worker.
- Cuenta aislada `super_admin` y respuestas sintéticas iguales para ambos
  builds. La navegación autenticada debe alcanzar el titular, el catálogo
  y el control de cuenta, con `/auth/me` y `/authorization/context`
  en 200. La navegación demo verifica el panel local y los destinos
  de producto. Se comprueba la geometría después de la corrida.
- El marcador del Plan 125 usaba `innerText` y `getClientRects()`.
  Una traza R2 registró 88,2 ms de layout directo forzado por esas
  lecturas. El marcador pasivo conserva la verificación mediante
  `textContent`, nodos de la pantalla y solicitudes de la auditoría.
  La traza de control registró 0 ms de layout forzado por el marcador.
  Lighthouse verifica BFCache después de registrar la navegación
  principal. La vuelta al documento se acredita por separado.

El TBT histórico de 262 ms sigue siendo el dato del cierre editorial.
Al repetir su verificador, el R2 dio 293, 290 y 291 ms. Los resultados
comparables de esta entrega son los pares frescos con el marcador pasivo.

## Matriz de Lighthouse

24 de 24 corridas alcanzaron la pantalla prevista. Medianas del R2 y
del candidato, respectivamente. Los tiempos están en milisegundos y
la transferencia JS en bytes.

| Inicio | Puntuación | FCP | LCP | TBT | CLS | JS | Solicitudes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Móvil con sesión | 64 → 64 | 4.501,9 → 4.501,8 | 5.747,7 → 5.595,6 | 233 → 236 | 0 → 0 | 682.306 → 654.614 | 28 → 24 |
| Móvil demo | 66 → 65 | 4.982,5 → 5.061,2 | 5.612,7 → 5.770,0 | 102,5 → 107 | <0,00001 en ambos | 682.306 → 676.584 | 25 → 26 |
| Escritorio con sesión | 97 → 97 | 841,7 → 841,7 | 1.179,8 → 1.131,1 | 5 → 0 | 0,00020 → 0,00020 | 682.306 → 654.614 | 30 → 26 |
| Escritorio demo | 97 → 96 | 955,3 → 980,7 | 1.108,3 → 1.119,3 | 7 → 12,5 | 0,00009 → 0,00009 | 682.306 → 676.584 | 26 → 27 |

R2 registró 274, 226 y 233 ms de TBT móvil con sesión. El final
registró 236, 292 y 204 ms. Dos pares mejoraron y la mediana
subió 3 ms. La traza del primer par muestra que el layout largo
del shell persiste (86,1 ms en R2 y 84,1 ms en el final). El ahorro
de 27.692 bytes de JS (4,1 %) se repitió en las seis corridas del
grupo y la transferencia total pasó de 790.213 a 762.521 bytes.
En demo se ahorran 5.722 bytes de JS con una solicitud extra y el
LCP móvil sube 157 ms. Las 24 auditorías quedaron libres de errores,
advertencias, transferencias estáticas duplicadas y terceros.

La matriz anterior del candidato `c61499cf4dd904749c0c0680` había
registrado una mediana de TBT móvil con sesión de 436 a 256 ms.
Se repitió la matriz desde cero al mover el selector a su propio
módulo por Fast Refresh. La calibración de CPU de las seis corridas
móviles con sesión varió entre 2.708 y 3.149 en la matriz anterior
y entre 3.538 y 3.690 en la matriz final. Se conserva la mejora
reproducible de transferencia y LCP, con las dos series separadas.

Las medianas de escritorio cumplen las metas de puntuación, FCP, LCP,
TBT y CLS. El TBT con sesión excede 200 ms en las tres corridas
móviles. Los perfiles móviles siguen fuera de las metas de
puntuación, FCP, LCP y JS de 400 KiB. La medición corresponde al
laboratorio y conserva pendiente la aceptación de campo y producción.

SHA-256 de `index.html` R2
`7d0abaa03910f7ce85a0e61923673ccf2a414eff0e7420199bdde6d44e1ab88c`.
SHA-256 del candidato
`fd936f9dfde4952d25e17a1697214a9b4fe1ef5144419c3da34a6f02e9e869c0`.
JSONL, informes Lighthouse, trazas y datos agregados en
`.tmp/plan37-audit/final-r2-v-home-lint*` para el final y
`.tmp/plan37-audit/final-r2-v-home.jsonl*` para el anterior.
SHA-256 del JSONL final
`0ad60807af809e462c7694914e8458a66a239e0cc04ddf236ea87d6c88776aa8`.
SHA-256 del JSONL anterior
`29169ff64efca9e23f8fddddb575ae295c31d30eaf5911a648abef0dc0175d13`.

## Ensayos descartados

| Ensayo | Control | Candidato | Decisión |
| --- | --- | --- | --- |
| Adelantar el módulo de Inicio durante la restauración | TBT 341 ms | 484 ms | Piloto con el marcador anterior. La solicitud del módulo incluso precedió al despacho de `/auth/me`. Se conserva el orden del guard y del lazy existente. |
| Localización MUI en calendarios y relojes | TBT 248 y 340 ms | 345 y 248 ms | Ahorra 10.349 bytes de JS. El bloqueo y el LCP carecen de mejora consistente. |
| Zod Mini en esquemas de entrada, sobre el corte de Inicio | TBT 270 y 266 ms | 432 y 244 ms | Ahorra 10.699 bytes de JS transferido. El ahorro y la paridad de esquemas no acreditan una mejora de TBT. |
| Precarga de Barlow en R2 | TBT 316 ms | 333 ms | Piloto sin mejora de LCP ni TBT. |
| Precarga de DM Sans 400/700 e IBM Plex para Inicio, sobre el corte | TBT 283 y 256 ms | 332 y 372 ms | El tiempo de layout de una traza directa baja de 143 a 31 ms y FCP simulado mejora unos 299 ms. Aumenta el TBT en ambos pares. |
| Titular persistente y montaje del drawer móvil al abrir, sobre el corte | TBT 295 y 276 ms | 319 y 277 ms | Tres solicitudes menos. El TBT no mejora en ninguno de los pares. |

Los informes individuales de los ensayos están en `.tmp/plan37-audit/`
y `.tmp/plan37-render/`. La precarga de fuentes del shell probó un
encabezado `Link` limitado a `/`, con reutilización de cada fuente en
Chromium. [Referencia de encabezados de Pages](https://developers.cloudflare.com/pages/configuration/headers/).

## QA de comportamiento

Playwright ejecutó ocho recorridos, cuatro sobre el R2 y cuatro
sobre el candidato, en 390×844 px con tema oscuro y 1440×900 px en
claro. Los dos modos conservaron geometría de titular y barra
superior, tipografía, color de fondo y cero desbordamiento horizontal.
Desde la entrada normal se comprobó un único titular, el catálogo
del modo correcto y el cambio ES a EN por teclado. En escritorio
se plegó y reabrió el menú por teclado. En móvil se verificó la
apertura del drawer y el retorno de foco al cerrarlo con Escape.

Demo conservó el selector del acceso rápido y su foco al cerrar.
Registró cero solicitudes privadas. La sesión conservó una lectura
200 de cuenta y otra de permisos por navegación y el editor de
accesos recuperó el foco en móvil. En ambos tamaños, un 503
sintético de permisos mostró error sin un catálogo obsoleto.
Reintentar por teclado recuperó el catálogo. El navegador confirmó
que cada entrada del candidato carga su propio módulo inicial.
Ocho recorridos completos, cero errores de JS o regresiones de
geometría, sin guardar cambios comerciales. Se eliminaron los
contextos efímeros. Capturas y recibo `browser-home-verified.log` en
`.tmp/plan37-audit/`.

## Verificación técnica

Tipado y build de producción correctos con Node 24.22.2. ESLint
pasó sobre Client con `--ignore-pattern '.tmp/**'`, la exclusión
también usada en el corte editorial para fixtures de laboratorio.
La selección de la ruta se separó en `HomeRoute.tsx` para delimitar
Fast Refresh. Vite conserva la advertencia de tamaño de entrada.

76 pruebas focalizadas pasaron en 12 archivos. Incluyen el catálogo,
demo, las asignaciones de la sesión y el dock. La regresión de
catálogo comprueba que la página autenticada no importa el panel demo
y mantiene un solo observador de autorización. En la primera suite
completa hubo 4.254 de 4.255 pruebas correctas. La única falla fue
en la ficha de producto. La suite completa final quedó en
4.253 de 4.255 pruebas correctas (556 de 558 archivos). En la
confirmación de la ficha, el foco estaba en `Cancelar` cuando
se esperaba `Comparar con la versión actual`. En el Checklist,
el contenedor del diálogo tomó el foco cuando se esperaba
`Reintentar` después de un conflicto. Estas suites de Market
ejercitan sus componentes directamente, fuera de la entrada de
Inicio. Al repetir ambos archivos de forma aislada con un
trabajador, pasaron las cinco pruebas. Se conserva el resultado
global y el detalle de los fallos en `tests-final.log`, junto con
la repetición en `tests-market-isolated.log`.

## Continuidad

El presupuesto de Inicio móvil sigue en [Plan 37](../../mvp/37-web-performance-implementation-plan.md#objetivos-y-condiciones-de-aceptación).
El grafo inicial conserva ambos idiomas de todos los catálogos y el
renderizador de notificaciones. La separación de catálogos secundarios
requiere la decisión sobre el alcance de ADR-002 registrada en WP-05.
El comportamiento de la primera notificación también requiere validación
si se propone diferir su renderizador. Ecommerce conserva su fase aplazada.

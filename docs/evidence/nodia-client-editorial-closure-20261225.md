# Plan 125 · Cierre transversal de Nodia Client

Rama `codex/plan-125-client-editorial` sobre `4465f1bf3`.
[Plan 125 §5.7 y §6](../mvp/125-nodia-client-editorial-ui.md#57-cierre-por-producto) ·
[QA por producto](../QA/README.md) · [Plan 37](../mvp/37-web-performance-implementation-plan.md).

El alcance recorre Inicio, el marco de Client, Configuraciones, Negocios
y Market, Finanzas personales, Arriendos, NodiaAI, Teacher y CV. Las
pruebas de cuenta usan respuestas de contrato y una cuenta
`super_admin` sintética en el origen del laboratorio. La demo y la
reversión usan el almacenamiento local y el service worker del navegador.
Las operaciones IA se prueban con resultados preparados. Ecommerce
queda para otra entrega.

## Identidad de los artefactos

| Artefacto en `.tmp/` | Versión PWA | SHA-256 de `index.html` |
| --- | --- | --- |
| `plan125-base`, base anterior a la adopción | `4dccd15ab140f9041e351574` | `3aedd48ba88c6fe6bf761a01bcdaef77e3948e8a1c9cffb0f05af9880af3b9e8` |
| `plan125-cv-r3-on`, candidato integrado antes del cierre | `27fb35833610c13d977d090b` | `0ab168b65d7056ebe522a76a066184906899df7c2843cb066957fe956dd53683` |
| `plan125-cv-r3-off`, candidato integrado sin demo | `4a531778ad3a5b9304d8d440` | `c4f3dfc0a4605c9e154abd15482af32a0079551a16d598f9a2621a448b9caae2` |
| `plan125-closure-on`, primera corrección de foco | `504589e5b9d7d58438ea3760` | `267aaad92df66935da2cfca3c4fdc27cec35cddf7529ed11969d55f4a788525f` |
| `plan125-closure-r2-on`, cierre con demo | `1b88b002fd85b22f280b2843` | `7d0abaa03910f7ce85a0e61923673ccf2a414eff0e7420199bdde6d44e1ab88c` |
| `plan125-closure-r2-off`, cierre sin demo | `d88cadf2fabd43aee8bcb7ff` | `fe075d2aede7176b196dc5325bf32f7174457becd31b43d97a123cd8e97f044a` |

## Regresión de paginación en Ventas

En el candidato anterior, el historial deshabilitaba ambas flechas al
pedir otra página. Chromium dejaba el foco en `BODY` durante la espera,
con respuestas inmediatas y retenidas 300 ms a 390 y 1440 px. La
regresión en jsdom dejaba el foco allí al volver a la página inicial en
los dos anchos. La corrida global de CV también lo registró al llegar
a la última página.

La primera corrección devolvía el foco al control correcto, pero
conservaba el desplazamiento de la página corta. Al volver a la
primera página, la flecha quedó a 4.270 px en una vista de 844 px y a
1.903 px en una vista de 960 px. La corrección final permite el
desplazamiento del navegador al enfocar el destino de paginación.

El paginador recibe el foco antes de deshabilitar las flechas si la
acción partió desde la flecha enfocada. Al terminar, el foco pasa a la
flecha disponible o al control de recuperación. Si la persona tabula a
otro control durante la lectura, conserva ese nuevo destino. Las dos
flechas quedan deshabilitadas hasta recibir la respuesta y las filas
siguen ligadas a los mismos criterios y total filtrado.

La prueba focal quedó en 13/13. Comprueba retorno de última y primera
página, el destino durante la espera y el avance voluntario con Tab.
[Regresión registrada](../../ERRORES.md#reincidencia-en-el-cierre-del-plan-125).

En el build final con sesión, las cuatro combinaciones de ancho y
respuesta inmediata o retenida 450 ms hicieron tres lecturas, páginas
1, 2 y 1. El total se mantuvo en CLP 228.625. En móvil, la flecha de
regreso quedó entre 616 y 660 px en un viewport de 844 px, por encima
del dock. En escritorio quedó entre 896 y 940 px en un viewport de 960
px. La traza `sales-browser-r2.log` registra las dos direcciones, el
foco estable durante la espera y la posición visible.

En demo a 390 y 1440 px se registraron dos transacciones por la
interfaz. Se amplió el almacén de prueba a 26 transacciones sintéticas
para recorrer las dos páginas con teclado. Persistieron las operaciones
locales, el filtro y el aislamiento por negocio. Se verificó el regreso
a la primera página y no hubo peticiones privadas.
`sales-demo-r2.log` registra la ronda.

Con contraste forzado y texto ampliado al 200 %, ambos anchos
conservaron el indicador de 2 px, la flecha dentro de la vista y
el ancho del documento. Evidencia en `sales-accessibility-r2.log`.

## Matriz de navegador

La matriz integrada completó 218 verificaciones sobre el build
`504589e5b9d7d58438ea3760`, 106 en demo y 112 con sesión. Hubo 54 entradas
por Inicio, más enlaces directos. Se usaron 320, 390, 768 y 1440 px. A
390 y 1440 se cruzaron ES/EN y claro/oscuro. De 212 mediciones que
también pasaron en la revisión previa, coincidieron títulos, familias
computadas y ancho de raíz. Coincidieron por bytes 97 de 109 capturas
comparables.

En el build final `1b88b002fd85b22f280b2843`, Chromium
`159.0.8154.113` completó otras 36/36 comprobaciones a 390 px
en ES/oscuro y a 1440 px en EN/claro. Se incluyeron demo y sesión
en ambos tamaños. El candidato contiene los mismos flujos cubiertos
por la matriz completa más el ajuste de desplazamiento en Ventas.
El detalle local está en `.tmp/plan125-closure-matrix/output/quick-r2.log`.

| Ámbito | Comprobaciones |
| --- | --- |
| Inicio, marco y Configuraciones | Catálogo y entrada habitual con y sin sesión, rutas directas y controles protegidos. Usuarios conserva el filtro al cruzar 599/600, 899/900 y 1199/1200. Escape devuelve el foco desde la capa. Se recorrieron C0–C6 en sus destinos autorizados. |
| Negocios y Market | Listado y detalle, Resumen, Caja, Productos, Proveedores, Facturas, Listas, POS y Ventas en su alcance de demo y sesión. Ventas hizo sus recorridos específicos de paginación y foco. |
| Finanzas y Arriendos | Finanzas conserva el agregado después de recuperar una lectura 503 y enfoca su encabezado. Reservas lee el calendario de la propiedad elegida. Dos alojamientos de demo conservan el mes y recuperan el foco al salir de bloqueos y Caja. |
| NodiaAI, Teacher y CV | NodiaAI 4/4, Teacher 14/14 y CV 14/14 en los recorridos de recuperación, lectura o salida preparados. Las pruebas llegan al producto mediante su ruta normal y verifican su respuesta o estado esperado. |

El navegador observó cero excepciones de página, solicitudes privadas
de la demo, despachos reales a proveedores y mutaciones desde el smoke
de lectura con sesión. Los casos que escriben pertenecen a sus
recorridos controlados. Los recibos por producto conservan el detalle
funcional de cada loop.

## Reversión y actualización

La transición en un mismo origen verificó la base inicial, el build de
entrada de Nodia CV y los dos artefactos de cierre. Se ejecutó en 390 px
oscuro y 1440 px claro. Una apertura nueva en OFF llevó a Login al
visitante. Volver a ON recuperó `/nodia-cv?ref=transversal#perfiles`,
la paleta, el modo, el idioma del host y los datos de la demo.
La sesión sintética mantuvo sus lecturas autorizadas y separadas de la
demo. El cierre de sesión devolvió al visitante al espacio local.

- Con un worker real y dos pestañas, cambiar ON → OFF → ON conservó
  el borrador de acceso rápido, el destino y el foco. La segunda
  pestaña aplicó su propia actualización. El fallback sin red y
  Reintentar reabrieron el mismo enlace al volver la conexión.
- Un perfil CV y una tarjeta con imagen creados desde la interfaz
  reaparecieron tras revertir y al volver a ON. Teacher recuperó una
  imagen WebP de 544 bytes, con SHA-256
  `3e39f476f669ce244022ddd435353a47c72dc966911955fa7c7395ea499df446`.
  Cancelar el restablecimiento conservó el estado. Confirmar vació los
  siete almacenes de producto y repuso el acceso inicial de la demo.
  La prueba pobló CV, tarjetas, imágenes y el espacio de trabajo.
- Client y el build local de DB compartieron Violet Bloom y el modo.
  Client conservó EN y DB conservó ES. El selector recuperó el foco y
  el cambio de host preservó las preferencias verificadas.

Los dos builds de cierre conservan dos precargas del shell. Las trazas
de transición, worker y aspecto están en
`.tmp/plan125-closure-rollback/{transition-r2,pwa-r2,shared-appearance-r2}.log`.

## Rendimiento

Edge `159.0.4402.78`, Windows, perfil sin extensiones. La base
`4dccd15ab140f9041e351574` y el candidato final compartieron origen,
datos y compresión local. Se alternaron los builds durante tres
pasadas por combinación. Cada pasada incluyó una navegación fría y
otra con caché HTTP. El navegador confirmó la vista antes de medir.

Se registraron 204 pares frío/caché, 408 navegaciones, en Inicio,
Usuarios, Negocios, Finanzas, Arriendos, NodiaAI, Teacher y CV, más
Ventas con sesión. No hubo fallos de recorrido o interacción.
El mayor valor entre las medianas del candidato fue de 432 ms en FCP,
908 ms en LCP, 41 ms en TBT y 0,048 en CLS. La mediana máxima de
HTML y recursos propios con caché fue de 7.053 bytes. El laboratorio
observó cero solicitudes de recursos a terceros.

| Interacción | 390 px, base / candidato | 1440 px, base / candidato |
| --- | ---: | ---: |
| La página 2 de Ventas queda operable, de entrada a presentación | 49,7 / 42,3 ms | 47,2 / 35,0 ms |
| LCP frío de Ventas | 748 / 820 ms | 816 / 908 ms |

Ventas añadió 90.064 bytes fríos a 390 px y 104.668 a 1440 px,
incluidos 54.692 y 69.296 bytes de fuentes. Hubo seis lecturas API
en cada build, con 23.152 bytes en total. El CLS final fue 0,037 en
móvil y 0,008 en escritorio. El cambio de página quedó disponible
antes en ambos perfiles.

En Inicio, las medianas de LCP directo quedaron entre 524 y 588 ms,
frente a 512–592 ms en la base. La transferencia inicial comprimida
aumentó entre 58 y 73 kB según el perfil. La navegación con caché
pasó de 7.043 a 7.053 bytes. Los recibos de rendimiento guardan
también la búsqueda de paleta y las interacciones de cada ruta.

### Lighthouse en Inicio

Chrome sin extensiones, Lighthouse 13.5.0 y tres navegaciones válidas
por variante. El marcador de preparación se leyó durante la navegación
auditada. Las corridas con sesión verificaron autorización, Inicio y
su catálogo. La limitación de CPU y red de Lighthouse corresponde
a esta tabla y se mide por separado de la matriz directa.

| Perfil | Puntuación base / candidato | LCP base / candidato | TBT base / candidato |
| --- | ---: | ---: | ---: |
| Demo móvil | 67 / 66 | 5,46 / 5,61 s | 103 / 106 ms |
| Sesión móvil | 66 / 63 | 5,55 / 5,74 s | 195 / 262 ms |
| Demo escritorio | 96 / 97 | 1,07 / 1,11 s | 8 / 7 ms |
| Sesión escritorio | 97 / 97 | 1,08 / 1,17 s | 0 / 0 ms |

La meta móvil de puntuación y LCP queda por acreditar. En Inicio con
sesión, el TBT del candidato también superó 200 ms en las tres corridas
(210, 361 y 262 ms). El JS comprimido aumentó 3.093 bytes, sin
transferencias estáticas duplicadas. La fase de render domina el LCP.
La muestra diagnóstica encontró tiempo en el arranque común, React
y la generación de variables de tema MUI. Los recuentos de layout no
crecieron en esa muestra. Ver `.tmp/plan125-closure-perf/report.md` y
`lighthouse-final-verified.jsonl`.

Se ensayó compartir el tema editorial entre proveedores hermanos.
El artefacto experimental, fuera de la entrega, redujo la creación
observada del tema a una llamada de 1,3–2,1 ms. En seis auditorías
alternadas de Inicio móvil con sesión, la puntuación mediana se
mantuvo en 61 y el LCP en 5,77 s. El TBT mediano pasó de 309 a 286 ms,
pero la variante sólo mejoró una de tres comparaciones pareadas y ambas
medianas superan 200 ms. Se descartó el ensayo. El bloque no modifica
la composición del tema. Sigue abierto el trabajo de rendimiento del
[Plan 37](../mvp/37-web-performance-implementation-plan.md#etapas-cambios-y-comprobaciones).
`lighthouse-theme-trial.jsonl` conserva las seis corridas.

## Verificación técnica y limpieza

Node `24.22.2`, según CI. Pasaron la reinstalación con enlaces,
tipos, ESLint y los dos builds del cierre. El build conserva el aviso
existente sobre chunks minificados de más de 500 kB. La revisión de
contexto funcional se ejecutó en modo comprobación.

La suite completa pasó **4.255 de 4.255 pruebas en 558 archivos**.
Incluye la regresión de foco de Ventas que falló en el corte previo
y los casos de respuesta retenida y Tab voluntario. Los recibos
técnicos están en `.tmp/plan125-closure/`, incluido `full-r2.log`.

Se cerraron los perfiles de Chromium y Edge y se detuvieron los
servidores aislados. Los datos de prueba quedaron en contextos
desechables. Se conservaron los logs y las capturas en
`output/playwright/plan125-closure*/` y los recibos de
`.tmp/plan125-closure*/`.

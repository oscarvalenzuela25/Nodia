# Nodia Client · Portada editorial I01–I06

**Entorno.** Rama `codex/plan-125-client-editorial` sobre `4465f1bf3`.
Referencia de composición y tipografía de Portafolio `989c8a7` y build
local del corte MUI §2.4. Artefactos finales ON
`f027586aeab910b8f004ed4b` y OFF `7c0e162f15f63de23249c84f`, con
`VITE_API_URL=/api/v1`. Chromium 159 en Windows. La prueba
autenticada usa Nodia Server compilado de `4465f1bf3`, PostgreSQL 16 y
Redis 7 desechables, y un solo `super_admin` de QA. Se simularon la
emisión de Google y las respuestas HTTP adversas.

## Hallazgos en la base MUI

- A 1440 px, `/` expone dos encabezados de nivel 1. El árbol de
  accesibilidad muestra «Nodia» para la marca del carril y el saludo
  para el contenido. `RailBrand` hereda el elemento `h1` de `LogoTitle`.
- En `/` con un grupo que contiene sólo `legacy_without_destination`
  sin `link`, el catálogo muestra «Registro sin destino» con href `/`.
  No aparece «Sin módulos disponibles». `getModulePath` devuelve `/`
  para una clave desconocida y el render anterior convierte todos los
  módulos visibles en enlaces. Un grupo con `modules: []` sí da el
  vacío porque `useVisibleModules` ya lo filtra. Comparación local
  en `output/playwright/plan125-home/session-base-1.png` y
  `session-base-2.png`.
- Una respuesta HTTP 200 controlada con `modules: null` reemplaza la
  portada por «Algo salio mal». El navegador registra `TypeError: Cannot
  read properties of null (reading 'map')`. La lectura anterior copia
  la respuesta a la caché sin verificar el arreglo que `useVisibleModules`
  recorre para renderizar portada y navegación. El DTO de Server declara
  `modules: ModuleGroupContext[]`. Captura `session-base-3.png`.
- Al incorporar la validación, tres casos de `GuardStrict` dejaron de
  encontrar `Home page`. Un contexto con `modules` ausente o nulo
  pasaba antes por la redirección de acceso denegado. El nuevo error de
  lectura genérico detenía la ruta en la alerta privada. El tercer caso
  usaba una acción como cadena, aunque Server entrega un objeto con
  clave y traducciones.
- Guardar el acceso rápido y descartar un borrador en conflicto dejan
  `document.activeElement` en `BODY` en el build base. El botón de
  guardado se deshabilita al iniciar y el de descarte se desmonta.
- Con IndexedDB denegada, Reintentar recupera Teacher y pierde el
  foco al desmontar la alerta. Tras un conflicto real de revisión y el
  descarte, un borrador nuevo queda con «Guardar sobre la versión
  actual» deshabilitado. La UI estaba aplicando el último error de
  escritura a cualquier borrador, aunque pertenezca a otro intento.
- En la primera pasada con sesión a 390 px, la regla que cierra el
  primer grupo queda pegada a la que abre el siguiente. Los grupos
  están dentro del wrapper DOM de Boneyard, así que el `gap` de la
  retícula exterior sólo alcanza el wrapper. Se aplica la separación
  entre grupos al contenedor interior.

## Intervención

- La portada comparte eje, divisores y una retícula de 1/2/4 columnas.
  En demo, el acceso rápido acompaña al saludo desde 900 px y se apila
  debajo en los tamaños menores. Con sesión, el catálogo ocupa todo el
  ancho y conserva el orden del contexto autorizado. La marca pasa a ser
  un elemento de identidad sin nivel de encabezado.
- Barlow Semi Condensed 600 e IBM Plex Sans se sirven localmente en
  WOFF2 desde el chunk de Inicio, con sus licencias OFL. Los títulos
  tienen un fallback de ancho y métricas ajustados al saludo ES/EN.
  Se mantienen la tipografía de la barra superior, el estilo de los
  portales de preferencias y las fuentes de otras rutas.
- Cada entrada usa un enlace con nombre y descripción accesibles.
  Los destinos demo conservan la política de ruta. El catálogo distingue
  acceso local, vista previa, estudio de Teacher y acceso con sesión.
  Los grupos que sólo resuelven al propio Inicio producen el vacío.
- Boneyard reserva la primera carga, el progreso de revalidación no
  sustituye enlaces y Reintentar conserva la alerta durante la espera.
  La validación del contexto rechaza una respuesta incompatible antes
  de publicarla en caché. Si desaparece un enlace enfocado, el foco pasa
  al catálogo. La navegación directa conserva sus guards.
- El acceso guardado se distingue del selector en edición. El pie
  separa Restablecer de Guardar. Las transiciones que retiran o bloquean
  su disparador devuelven el foco al selector. La confirmación conserva
  el foco seguro, el error local y el reintento.

## QA por fila

| Fila | Variante y resultado observado |
| --- | --- |
| I01 · Saludo y portada | Un solo `h1` y rejilla alineada con el catálogo. Comparación con Portafolio en 390 y 1440 px, claro y oscuro. Pasaron 20 perfiles de demo en 320, 390, 599, 600, 768, 899, 900, 1199, 1200 y 1440 px. |
| I02 · Catálogo demo | Entradas locales y de vista previa, acceso directo, historial y CTA de ingreso. Verificación del build OFF y del retiro de Noticias. |
| I03 · Catálogo con sesión | Una lectura inicial de contexto. Orden de Server y destino de Usuarios coinciden entre catálogo y menú. El cambio de actividad de Roles desde Módulos recibió HTTP 200 y quedó reflejado al recargar. Fixtures de grupo único/vacío, destino ausente, títulos iguales con rutas distintas, icono por defecto, y descripción larga o ausente. |
| I04 · Carga, revalidación y error | Carga lenta con esqueleto y sin enlaces accionables. Respuestas 500, 403 y 200 malformada muestran la alerta y se recuperan con una lectura adicional. El foco vuelve al catálogo. La ruta directa `/users` redirige a Inicio con un contexto inicial malformado y sólo consulta Usuarios tras recuperar el contexto. El error 503 de restauración se recupera por su flujo de sesión. |
| I05 · Acceso rápido | Diez perfiles ES/EN, claro/oscuro, 320–1440 px. Nodia Teacher antes de guardar y Nodia CV después. Recarga, cuota, lectura denegada, reintento y mantenimiento del foco. Guardado en curso con dimensiones estables. Dos pestañas verificaron descartar y sobrescribir explícitamente. Un conflicto de revisión de IndexedDB sin BroadcastChannel deja guardar un nuevo borrador después de descartar. |
| I06 · Restablecer | Cancelar conserva datos. Escape mantiene la política de confirmación y Tab queda dentro. Con cuota insuficiente se conservan la revisión y siete almacenes. El reintento borra los registros, repone la semilla y actualiza la otra pestaña. Otro origen y el almacenamiento ajeno a demo conservan sus datos. En sesión se preservó el cambio de actividad de Roles. |

Capturas de la portada y sesión en `output/playwright/plan125-home/`.
Los recorridos de cuota usaron excepciones de IndexedDB controladas. El
visitante generó cero lecturas de producto. Borradores y cuentas de la
ronda se limitaron a contextos y servicios de QA desechables.

El saludo en inglés conservó su altura antes y después de cargar fuentes
y con las descargas bloqueadas en 320, 390 y 1440 px. Se comprobó el
reflujo equivalente a zoom del 200 % y el contorno de foco en colores
forzados. Inicio mostró márgenes exteriores de 16/24/32 px, sin desborde
horizontal. En sesión quedaron 24 px entre grupos, incluido el caso de
módulo único que detectó el divisor doble en la primera pasada.

Los tres disparadores y los menús de preferencias coincidieron en
geometría, radio, color y tipografía con la base a 320, 390, 600 y
1440 px. En Nodia y Violet Bloom se volvió al build anterior sobre el
mismo origen y se reaplicó el candidato. Persistieron el destino
guardado, la paleta y el modo. En la muestra de catálogo, la relación
mínima fue 19,80:1 para el título, 7,68:1 para el detalle y 5,72:1 para el
icono. Las rutas históricas de Noticias llevaron a 404 y el destino
retirado recuperó Nodia Teacher al leer un registro de demo anterior.

La matriz autenticada se ejecutó sobre `ee2e15e39c06582f5c410d6e`.
La repetición sobre `f027586aeab910b8f004ed4b` acreditó el guard directo,
la recuperación y el foco con Server real a 390 y 1440 px. Hubo un solo
usuario activo de QA y cero sesiones activas al terminar. Los dos
laboratorios quedaron sin contenedores, procesos ni puertos residuales.
Recibos en `.tmp/plan125-home-session/session-qa-final.txt`,
`guard-smoke-result.txt` y `guard-cleanup.json`.

## Rendimiento local

Medianas de tres aperturas en frío por build y ancho, en demo. Loopback
sin limitar CPU ni red, perfiles sin extensiones, service worker
bloqueado y transferencia sin compresión. El coste de apertura acaba
en el fotograma inicial con opciones en el DOM. La vuelta cálida vuelve
de la vista previa de NodiaAI al acceso rápido por historial.

| Ancho | FCP, ms | LCP, ms | TBT, ms | CLS | Selector, ms | Vuelta cálida, ms | Bytes transferidos |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 390 px | 408 → 380 | 520 → 520 | 22 → 19 | 0 → 0 | 27,5 → 23,1 | 47 → 52 | 2.324.027 → 2.382.008 |
| 1440 px | 376 → 372 | 568 → 580 | 34 → 31 | 0,057 → 0 | 22,3 → 28,5 | 61,6 → 61,6 | 2.330.387 → 2.373.868 |

El build añade 68.696 bytes de fuentes WOFF2 propias. Las solicitudes
totales pasan de 22 a 23 en móvil y se mantienen en 23 en escritorio.
El cambio de fuente no aumentó el desplazamiento acumulado en estas
pasadas. Las diferencias del selector en frío quedan dentro del orden
de un fotograma. Recibo crudo `.tmp/plan125-home-perf.log`.

SHA-256 de `index.html` ON y OFF, respectivamente
`671519e57a9f5a63bba8807bab6b501a71e7db8f897588d964b974e4cdb242a1` y
`f56758e3b40b6b4da210122d26b3a684a55e760ee738f5f92796e6c737f8d93b`.

Los anchos fueron emulados. Se comprobó el árbol de accesibilidad y
se recorrieron las capas por teclado en Chromium. La ronda no incluyó
dispositivo físico ni lector externo. Service worker, actualización
PWA y entrada pública completa corresponden a I07–I15.

## Pruebas técnicas

- Node 24.20.0, `npm ci --install-links --prefer-offline`, tipado y
  builds productivos locales ON/OFF correctos. Los artefactos incluyen
  los dos WOFF2 latino y sus licencias OFL.
- Las cinco suites focalizadas de autorización, contexto, actualización
  de catálogo, navegación y panel de demo pasaron 47 pruebas después de
  restaurar la redirección desde rutas protegidas. El chequeo del
  corpus de conocimiento validó 118 fuentes.
- La suite completa `npm test -- --maxWorkers=12` pasó 4.104 pruebas
  de 544 archivos sobre el código final. Lint pasó con la exclusión
  `--ignore-pattern '.tmp/**'` de las fixtures locales históricas.
- Playwright final completó la matriz de Inicio, la reversión, el
  acceso rápido y el conflicto sin BroadcastChannel. Los recibos están
  en `.tmp/plan125-home-browser-release.log`,
  `.tmp/plan125-home-rollback-release.log`, `.tmp/plan125-i05-i06-release.log`
  y `.tmp/plan125-i05-stale-cas-release.log`.

## Continuación

El siguiente loop de [§6.3](../mvp/125-nodia-client-editorial-ui.md#63-registro-y-checklist)
empieza por I07, el marco `BaseLayout`. La ronda de portada se completó
en los builds locales. La lista de Configuraciones empieza después de
I07–I15.

# Nodia Client · Catálogo y Usuarios C0–C1

Base local I07–I15 `f3d720cc06db98092ede74c1`, sobre `4465f1bf3`.
Referencia visual Casos de estudio de Portafolio `989c8a7`.

## Hallazgos de la base

- Al seleccionar «Persona 1», cerrar los filtros y reabrir, la opción
  seguía seleccionada sin haberla aplicado. `onOpen` sólo restauraba el
  borrador de actividad. Los otros cuatro criterios retenían la edición.
- Al desactivar la única fila de la segunda página, el catálogo mostró
  «No hay usuarios disponibles» en la segunda página, aunque el servidor
  informó diez resultados. El listado conservaba el índice anterior aun
  cuando el total lo dejaba fuera de rango.
- Después de confirmar esa desactivación con el menú de la fila abierto,
  el foco quedó en `BODY`. El invocador del menú dejó de existir al salir
  la fila del filtro. El diálogo carecía de un destino lógico alternativo.
- El selector múltiple exponía una lista de menú dentro de un listbox y
  controles interactivos anidados. El buscador tenía un marcador visual
  sin nombre propio. Limpiar la búsqueda o aplicar filtros podía dejar
  el foco en `BODY`.
- El editor mostraba un rol ficticio ante un catálogo vacío o fallido.
  El campo de correo rechazaba por validación nativa sin asociar un mensaje
  accesible. Escape podía cerrar el editor durante un POST pendiente.

Reproducción en Edge en `.tmp/plan125-users-baseline.log`. Capturas con el
mismo conjunto de datos en `output/playwright/plan125-users/`.

## Hallazgos durante la revisión del candidato

- La captura de escritorio mostró «Acciones» partido en dos líneas y
  desplazó los identificadores largos al segundo renglón. El ancho útil
  incluía el padding de una columna normal y el botón de copia de 44 px.
- La búsqueda conservaba el marco redondeado de `InputSearch`. Su estilo
  propio ganaba al radio de la barra. Las asignaciones y los estados
  coloreaban el texto completo con el acento semántico, con baja
  legibilidad de los acentos claros sobre el fondo.
- En el reintento de un catálogo del editor, MUI retenía el foco en el
  contenedor del diálogo hasta que React habilitaba el selector. Se movió
  la restitución de foco al momento en que el selector vuelve a estar
  disponible.
- El primer build recortó el estado como «Acti…» al sumar el icono al
  chip. El padding de la columna reducía el espacio útil a 64 px.
  El ID sintético de 16 cifras también separó su último dígito. Se ajustó
  el ancho útil de ambas columnas y se repitió la lectura en ES y EN.
- Al llegar la primera respuesta, la paginación provisional salió del
  primer viewport móvil y causó el único desplazamiento medido.
  `PerformanceObserver` atribuyó 0,125 a la paginación de la base y
  0,136 a la del candidato (`.tmp/plan125-users-cls.log`). La paginación
  se monta cuando hay un total confirmado. Una reconsulta con datos
  conserva ambas filas del paginador y sus acciones.
- Algunas pruebas de consumidores compartidos pulsaban marcadores
  decorativos, buscaban opciones como `menuitem` o incluían el asterisco
  visual en el nombre accesible del campo. Se actualizaron las consultas
  a los nombres, opciones y descripciones accesibles. Se conservan las
  aserciones sobre IDs, filtros, datos y guardado de esos recorridos.

## Alcance de la implementación

- El catálogo reutiliza la fábrica MUI de Client y las fuentes de
  Portafolio dentro de `/users`. Título, búsqueda y primera columna
  comparten eje. Hay una regla entre herramientas y resultados, y otra
  entre las filas y la paginación.
- Usuarios conserva sus predicados y una consulta de resultados por
  intención. Los borradores de filtro se reponen al abrir. Un nombre
  repetido se distingue por correo e ID. Al desaparecer la última fila
  de una página se recupera una página válida.
- Bajo 600 px hay tarjetas. Desde 600 px la tabla usa 780 px de ancho
  mínimo con desplazamiento local operable por teclado. Ambas variantes
  comparten datos, estado y editor. El cierre devuelve el foco a la
  acción del registro o al encabezado del catálogo cuando sale del filtro.
- Editor y confirmación conservan sus campos, permisos y mutaciones.
  Roles y módulos cargan por separado y conservan las etiquetas ya
  asignadas. Los rechazos mantienen el formulario, sus valores, el foco
  y un camino de reintento. Al confirmar una desactivación se enfoca
  Cancelar antes de la acción.
- El campo de traducción con `TranslationInput` comienza a ejercitarse en
  Roles (C2). Usuarios verifica las etiquetas traducidas de asignaciones
  y filtros al cambiar de idioma. La barra superior, Roles y las rutas
  pendientes conservan el ámbito de tema previo. Ecommerce sigue aplazado.

## QA local

Edge Chromium `159.0.4402.78` en Windows, preset Nodia. Perfiles de 320,
390, 599, 600, 768, 899, 900, 1199, 1200 y 1440 px en ES/EN, claro y
oscuro. Móvil emulado con toque. En el editor a 320 px se simuló un
teclado de 225 px, con campo de imagen y pie alcanzables.

| Recorrido | Resultado |
| --- | --- |
| Entrada y alcance | Alias conserva consulta y fragmento. Con demo activa se muestra la vista previa protegida, con demo desactivada se redirige a Login. Cero lecturas de Usuarios como visitante. En Roles y en la barra superior coinciden los estilos computados con la base. La reversión local recupera el estilo previo de Usuarios y conserva el modo. |
| Retícula | Una sola representación en cada ancho y una sola consulta de resultados en la entrada. Título, búsqueda y primera columna comparten el gutter de 16, 24 o 32 px según viewport. Sin desplazamiento horizontal de raíz. El área de tabla se desplaza con teclado a 600 px y la paginación queda alcanzable por encima del dock al final de la lista móvil. |
| Catálogo | Paginado del servidor, término final de búsqueda, Activo, Inactivo, Todos y Limpiar. Filtros de correo, rol y módulo combinados. Cancelar descarta lo editado y la frontera 599/600 conserva el borrador abierto. Quitar un chip mantiene los demás criterios. Cambio ES/EN conserva los IDs y traduce las etiquetas. |
| Teclado y estados | Las opciones múltiples tienen nombre, estado y foco. Escape cierra primero el selector. Limpiar vuelve al buscador y aplicar vuelve al disparador de filtros cuando termina la consulta. Una reconsulta con 503 conserva filas y paginación. Error inicial, reintento y vacío quedan diferenciados. El estado de actividad se lee completo también en la tabla de 600 px. |
| Edición | Registros con nombre ausente o repetido, correos largos y varias asignaciones. La fila y el editor preservan su ID al cruzar 599/600. Error de catálogo y reintento del selector por separado. Error asociado al correo inválido. Mientras se guarda, Escape y cierre quedan bloqueados. Tras el fallo se conservan los valores, IDs de asignación y foco. Reabrir muestra los valores confirmados. |
| Autoridad y recuperación | Contra Server local, login 200, GET de Usuarios 200 y logout 204. El correo duplicado devuelve el HTTP 500 existente de Server por la restricción de unicidad. La interfaz conserva el borrador y la corrección guarda con 200. Desactivar/reactivar actualiza el listado. El intento sobre el último `super_admin` devuelve 403 localizado y el registro sigue activo. Se comprueba el regreso a la página válida y al encabezado cuando la fila de origen desaparece. |

Se usó una sola cuenta activa `super_admin` en Server local `4465f1bf3`
con Google simulado y datos sintéticos. El recorrido real terminó con
`f78f5a8d20f63b28a4d50ad0`. La compilación final corrige la aparición
provisional del paginador y recupera el espaciado móvil compartido. Se
repitieron en ella la matriz de viewport, los filtros, el editor, el
reintento de lectura y el control de alcance con respuestas controladas.
Al cerrar el laboratorio quedaron cero sesiones vigentes y se retiraron
Server, proxy, Postgres y Redis de prueba. El alcance de QA es navegador
local y emulación móvil.

- Casos de navegador en `.tmp/plan125-users-layout-qa.log`,
  `plan125-users-boundaries-qa.log`, `plan125-users-filter/candidate-qa.log`,
  `plan125-users-filter/roles-scope-qa.log` y `plan125-users-editor/final-qa.log`.
- Sesión real y limpieza en `.tmp/plan125-users-session/receipt.md`,
  `final-smoke.log` y `cleanup.log`.
- Capturas en `output/playwright/plan125-users/`,
  `output/playwright/plan125-users-filter/` y `output/playwright/plan125-users-lab/`.

## Rendimiento

Medianas de tres arranques en frío por artefacto y ancho, con el mismo
fixture, loopback y sin extensiones, limitación de red/CPU o worker
activo. El tiempo de filtro abarca la apertura por teclado hasta que
el diálogo es visible. La transferencia es local. Cero peticiones
externas.

| Ancho | FCP, ms | LCP, ms | TBT, ms | CLS | Abrir filtros, ms | Bytes | Peticiones · fuentes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 390 px | 228 → 224 | 736 → 700 | 39 → 28 | 0,13 → 0,00 | 33,3 → 48,8 | 2.568.861 → 2.683.542 | 58 → 60 · 3 → 4 |
| 1440 px | 240 → 252 | 732 → 780 | 30 → 27 | 0,02 → 0,00 | 34,1 → 53,5 | 2.575.221 → 2.704.506 | 59 → 62 · 4 → 6 |

Las cuatro métricas de pintura, bloqueo y estabilidad quedan en los límites
del Plan 37 en este laboratorio. El arranque transfiere 114.681 bytes más
en móvil y 129.285 en escritorio. La apertura de filtros aumenta unos
16–19 ms en estas pasadas. Registro bruto en
`.tmp/plan125-users-perf-final.log`.

## Artefactos

| Perfil | Release PWA | SHA-256 de `index.html` |
| --- | --- | --- |
| Demo ON | `abbc0cfd8ba905070f50c2f8` | `029b764f707b57183ed500bd8926683e088460f8ecad2c4aeec41ad08ad058d4` |
| Demo OFF | `0bde5ba969edbfa8f064edaa` | `47f7ef5690867300f0ae249e3ddc1139c913cbd28eedf5f18ebe1271a5da28ef` |

El corpus de conocimiento validó 118 fuentes y 48 documentos. La ficha
de apariencia registra el impacto de presentación. Los contratos de
Usuarios y el fragmento aprobado de lecturas conservan su revisión.

## Validación técnica y continuidad

- Instalación reproducida con `npm ci --install-links --prefer-offline`.
  Tipado, ESLint de Client con exclusión de fixtures locales de `.tmp/`
  y ambos artefactos ejecutados con Node `24.22.2`, versión de CI.
- La suite completa ejecutó 4.124 pruebas en 545 archivos. Pasaron
  4.105 en esa corrida y 19 detectaron aserciones que dependían del
  marcador visual, de `menuitem`, del texto dentro del botón o del
  asterisco decorativo. Las nueve suites afectadas se revalidaron con
  los selectores accesibles. Las dos rondas focales sumaron 252 pruebas
  aprobadas en 16 archivos. Registros `.tmp/plan125-users-suite-complete.log`,
  `plan125-users-consumers-final.log` y `plan125-users-consumers-recovery.log`.

Sigue C2–C3 de Configuraciones, Roles y Acciones.
[Checklist del Plan 125](../mvp/125-nodia-client-editorial-ui.md#63-registro-y-checklist).

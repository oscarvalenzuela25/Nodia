# Nodia Client · Roles y Acciones C2–C3

Base de comparación local C0–C1 `abbc0cfd8ba905070f50c2f8`, sobre
`4465f1bf3`. La referencia visual sigue siendo Casos de estudio de
Portafolio `989c8a7` y su aplicación al catálogo de Usuarios.

## Hallazgos iniciales

- En el editor de Roles en español a 320, 600 y 1440 px, el botón de
  traducciones se anunciaba como «toggle translations» y carecía de
  estado expandido y relación con sus campos. El disparador medía 30 px
  antes de abrir y el marco del identificador conservaba radio de 8 px.
  El componente compartido usaba el nombre fijo en inglés, el tamaño
  pequeño de MUI y un estilo explícito de radio.
- A 600 px de viewport, el diálogo mide 500 px y aplica dos columnas
  de idiomas a un panel interior más estrecho. La media query del
  componente medía el viewport en lugar del espacio de edición. El
  borrador ya se conservaba al plegar y volver a abrir.
- Roles recuperaba identificadores y acciones descartados al reabrir
  Filtros. Acciones recuperaba la clave descartada de Sistema. Ambos
  disparadores sólo reponían el criterio de actividad en `onOpen`.
- Roles exponía Desactivar y el control de actividad de `super_admin`
  aunque Server rechaza la desactivación. El editor conserva disponibles
  las traducciones del identificador protegido.
- En Acciones, cerrar con la X durante un PUT podía perder el borrador.
  El diálogo seguía permitiendo el cierre aunque el guardado estuviera
  ocupado. La confirmación de Negocio decía «permanentemente» para
  `DELETE /business-action/:id`, que cambia la actividad y mantiene la
  identidad. Se comprobó el texto de base en navegador contra Server.

Reproducción en `.tmp/plan125-core-translation-baseline.log` y capturas en
`output/playwright/plan125-core/`.
Los recorridos específicos de navegación y rechazo de la base están en
`.tmp/plan125-roles/baseline.log`, `.tmp/plan125-actions/baseline.log` y
`.tmp/plan125-core-session/ui-baseline.log`.

## Hallazgos en la revisión integrada

- En la primera pasada de Acciones a 320 px en EN, el documento ocupó
  565 px. La repetición sobre el candidato en desarrollo dio 320 px
  y alineó título y búsqueda a 16 px. Fue un fallo transitorio de la
  integración y se repitió en el artefacto, sin atribuirlo a un nodo
  que ya no estaba disponible para inspeccionar.
- En Roles a 1440 px, la cabecera «Nombre» empezaba 16 px a la derecha
  del nombre de la fila. `CatalogTableScroll` aplicaba el gutter cero
  mediante `:first-of-type`, que también seleccionaba la primera celda
  `th` aunque fuera la segunda de la fila. El estilo ahora se aplica
  sólo a la primera celda real.
- En la primera revisión del build, aún quedaban 12 px de diferencia
  en el mismo encabezado. La regla de Roles con `:nth-last-of-type`
  seleccionaba también el `th` de fila. Ese selector queda limitado a
  las celdas de cabecera y las celdas de datos correspondientes.
- En Roles a 600 px, la tabla de 850 px partía «Identificador» y el
  nombre «Administrador». La tabla fija su mínimo en 940 px dentro de
  la región desplazable para que esos textos dispongan de espacio.
- En Acciones a 1440 px, el último dígito de un identificador de 16
  cifras saltaba de línea en su celda con el botón de copiar. El texto
  de actividad usaba el verde de estado sobre fondo claro. Se ajustó el
  identificador a monoespaciada de 12 px y el estado adoptó texto neutro
  con icono semántico, como en Usuarios.
- En la vista combinada de Acciones a 390 px, `PerformanceObserver`
  atribuyó 0,225 de CLS a la sección de Sistema. Se pintaba desde
  y=421,8 px y se desplazaba fuera del viewport cuando llegaban las
  primeras tarjetas de Negocio. En la base, el paginador provisional y
  los controles de las dos secciones también se desplazaban (0,200).
  Diagnóstico en `.tmp/plan125-core-cls-dev.log`.
- El primer lint completo del candidato devolvió 11 errores en Acciones.
  Tres actualizaciones síncronas desde efectos registraban la primera
  respuesta de Negocio y corregían la página. Seis diagnósticos venían de
  pasar callbacks que usan refs a una función de menú invocada durante el
  render. Los dos restantes detectaron helpers de ID de DOM exportados por
  el mismo archivo que el componente. Recibo en
  `.tmp/plan125-core-lint-initial.log`.

## Correcciones

- Roles y los dos ámbitos de Acciones usan las primitivas de Usuarios.
  El título, el buscador y los datos comparten el mismo eje. Las tarjetas
  llegan hasta 599 px. Desde 600 px las tablas conservan sus encabezados y
  el desplazamiento queda en la región de resultados, alcanzable por teclado.
- Roles muestra el resumen de asignaciones con expansión en tabla y tarjetas.
  Si dos etiquetas coinciden, la clave distingue las opciones en el editor.
  `super_admin` conserva el identificador de sólo lectura y la actividad
  protegida. Sus traducciones permanecen editables. Al confirmar un cambio,
  se recupera una página válida y el foco si desaparece la fila.
- Las traducciones usan un disparador localizado de 44 px, con estado
  expandido y relación al panel visible. El editor adapta las columnas al
  espacio interior y respeta la preferencia de movimiento reducido.
- Cada ámbito de Acciones conserva su paginación, sus peticiones y la
  identificación de fila por ámbito e ID. Ambas lecturas comienzan en
  paralelo. La presentación inicial en vista combinada conserva el orden
  de las secciones. La vista directa de Sistema sigue disponible mientras
  Negocio carga.
- Cancelar filtros descarta el borrador. Los editores conservan valores y
  foco ante un rechazo y bloquean el cierre mientras guardan. Las
  confirmaciones enfocan Cancelar, mantienen la selección ante un fallo y
  recuperan el foco al cerrar. La baja de Negocio explica cómo reactivar el
  registro. La de Sistema explica la eliminación.
- Acciones ajusta la página sólo con una respuesta estable y monta sus dos
  menús mediante JSX. Los identificadores de cada menú y disparador se
  resuelven en un módulo TypeScript compartido por los dos ámbitos.

## QA funcional con Nodia Server

Nodia Server `4465f1bf3`, PostgreSQL y Redis aislados. Se utilizó una cuenta
`super_admin` y un proveedor de identidad de laboratorio. El flujo entró por
Login de Client y su endpoint normal. Pasaron 41 comprobaciones HTTP y 18
controles de navegador sobre los candidatos previos al último ajuste visual.

| Caso | Resultado en laboratorio |
| --- | --- |
| Demo y autoridad | Los alias conservan consulta y fragmento. Demo emitió 0 peticiones a los catálogos privados. Los tres GET anónimos directos dieron 401. Desactivar, renombrar y borrar `super_admin` dieron 403. La clave permaneció activa. |
| Roles | Un rol vacío devolvió 0 asignaciones. Otro conservó 9 asignaciones y pudo filtrarse por clave de acción. Una clave exclusiva de Negocio se rechazó con 400 sin guardar cambios. El DELETE permitido dio 204, retiró las traducciones y asignaciones del rol, y conservó al usuario asociado. |
| Acciones | La clave de prueba existía en ambos ámbitos con identidad propia. DELETE de Negocio dio 200 y conservó el ID inactivo y sus cuatro traducciones. DELETE de Sistema dio 204 y su lectura posterior dio 404. Las operaciones conservaron el catálogo hermano. |
| Capas y persistencia | Seis cancelaciones enviaron 0 escrituras. Las tres confirmaciones emitieron una sola petición cada una en el build `b0d57023ff0c8890d9cc3322`. En `8c233c8923fe578d6aa06c99` se volvieron a leer los efectos de borrado y baja, con cero escrituras de producto. |

La base produjo inicialmente un 429 al enviar las comprobaciones HTTP sin
pausas. El pase acreditado espació las solicitudes con la misma configuración.
El rechazo de borrado por dependencia se reprodujo con HTTP 409 simulado
para comprobar la recuperación de Client. El borrado permitido de Server
sí limpia las relaciones dependientes. Logs y recibo en
`.tmp/plan125-core-session/`. Las capturas de sesión están en
`output/playwright/plan125-core-lab/`. Logout 204, cero sesiones activas,
laboratorio retirado y Docker Desktop devuelto a su estado detenido.

## QA del compilado local

| Build | Versión PWA | SHA-256 de `index.html` |
| --- | --- | --- |
| Demo ON | `c937537f7ebcc31886e8a3c4` | `55f02bf8be1bedf89b3bea2bfc1d2674648f9ab39f904bed93ab9ee738420323` |
| Demo OFF | `daf82bcf488f8e70f7145b4a` | `451a4b5f84caf61e3b333927e86fae810ea21f8da37db04ed761c63f2e5047d4` |

Windows, Edge Chromium `159.0.4402.78`, origen local, escala 100 % y preset
Nodia. Navegador limpio con datos sintéticos. Se cruzaron español e inglés y
modos claro y oscuro. Las pruebas móviles se ejecutaron por emulación.

| Caso | Resultado | Evidencia local |
| --- | --- | --- |
| Catálogos y tamaño | 20 perfiles entre 320 y 1440 px. El ancho del documento coincide con el viewport. Hay una sola representación por sección. El título y el buscador comparten eje y las regiones de tabla son tabulables. A 600 px «Identificador» queda en una línea en Roles. | `.tmp/plan125-core-layout-exact.log`, `output/playwright/plan125-core/` |
| Roles y editor | Cuatro recorridos entre 320 y 1440 px en `1e42182c69d0df062573ab6d`. Pasaron filtros, homónimos por clave, asignaciones, recarga, 503 con reintento y 409 con borrador o confirmación conservados. Al cruzar 599/600 px se conservan página, editor y foco. Cancelar devuelve el foco. Retirar una fila devuelve el foco al catálogo. La matriz del build definitivo repitió la presentación de Roles. | `.tmp/plan125-roles/exact.log`, `output/playwright/plan125-roles/` |
| Traducciones | En 320, 600 y 1440 px, se leyó el nombre localizado y el estado expandido desde la interfaz accesible. Se comprobó el destino de `aria-controls`, el disparador de 44 px, los campos de radio 0, el borrador y el foco al plegar y reabrir. | `.tmp/plan125-core-translation-final-exact.log` |
| Acciones y editores | Seis recorridos en 390 px ES oscuro y 1440 px EN claro en el build definitivo. Pasaron POST en ambos ámbitos, reapertura bilingüe, descripción opcional, cancelación, 422 conservando borrador, 403 con reintento, borrado de Sistema y baja reversible de Negocio con clave e ID coincidentes en la fixture. Cero excepciones de página. | `.tmp/plan125-core-actions-workflow-exact.log`, `output/playwright/plan125-actions/` |
| Lecturas independientes | En 390 px, ambas lecturas se iniciaron antes de resolver Negocio. Sistema abrió en su perspectiva directa con Negocio aún retenido. Volver a la vista combinada restauró ambas secciones. | `.tmp/plan125-core-parallel-final-exact.log` |
| Alcance, reversión y demo | Roles y Acciones adoptan la tipografía editorial. Se conservaron los estilos computados de los títulos de Usuarios y Módulos y la geometría y estilos de los controles de la barra superior. Restaurar la base en el mismo origen conserva la URL y el modo elegido. Demo ON abre la vista previa con consulta y fragmento intactos. OFF dirige a Login. Cero lecturas protegidas como visitante. | `.tmp/plan125-core-scope-exact.log` |
| Contraste forzado y reflujo | Con colores forzados, movimiento reducido y un viewport de 720 × 450 px, equivalente al espacio CSS de 1440 × 900 px al 200 %, los dos filtros conservan el foco dentro de la capa y Escape lo devuelve al disparador. La capa cabe en ambos perfiles. En colores normales, el título y el texto de estado muestreados superan 4,5:1 en claro y oscuro. | `.tmp/plan125-core-scope-exact.log` |

La suite comparó nombres, estados y foco en el árbol de accesibilidad. Queda
pendiente la comprobación con lector de pantalla instalado y dispositivo físico.

## Rendimiento

Medianas de tres pasadas secuenciales por build, ruta y ancho, con perfiles
nuevos. Se compararon carga fría, apertura de Filtros con teclado y recarga
cálida. El servidor estático local sirvió archivos sin compresión. No hubo
peticiones a terceros en esta fixture. Tiempos en ms. Los pares muestran la
base C0–C1 y el candidato, respectivamente.

| Ruta, ancho | FCP | LCP | TBT | CLS | Filtros | Recarga | Bytes | Peticiones · fuentes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Roles, 390 px | 220 / 228 | 696 / 724 | 28 / 41 | 0,125 / 0 | 31,6 / 31,8 | 918 / 933 | 2 468 407 / 2 583 662 | 53 · 3 / 56 · 4 |
| Roles, 1440 px | 232 / 224 | 740 / 700 | 62 / 22 | 0,017 / 0 | 39,4 / 36,0 | 931 / 935 | 2 474 767 / 2 604 626 | 54 · 4 / 58 · 6 |
| Acciones, 390 px | 244 / 248 | 744 / 740 | 50 / 47 | 0,200 / 0 | 39,2 / 51,0 | 943 / 920 | 2 443 338 / 2 503 529 | 52 · 3 / 53 · 4 |
| Acciones, 1440 px | 232 / 224 | 728 / 712 | 19 / 57 | 0,082 / 0 | 34,4 / 38,7 | 928 / 937 | 2 449 698 / 2 524 493 | 53 · 4 / 55 · 6 |

El candidato cumple los umbrales locales de FCP, LCP, TBT y CLS del Plan 37.
La transferencia aumenta entre 60 191 y 129 859 bytes según el perfil.
Las fuentes editoriales explican 54 692 bytes adicionales en móvil y
69 296 en escritorio. En Acciones a 390 px abrir Filtros tardó 11,8 ms más.
La evidencia local no incluye puntuaciones de Lighthouse ni INP de campo.
Mediciones crudas en `.tmp/plan125-core-perf-final.log`.

## Pruebas técnicas y cierre

- `npm ci --install-links --prefer-offline` instaló 500 paquetes. TypeScript
  y el lint completo terminaron con código 0 tras las correcciones. Los dos
  builds de Client terminaron con código 0 y el aviso existente de Vite por
  chunks superiores a 500 kB.
- Pasaron las 32 pruebas enfocadas de Roles, las 19 de Acciones y las 7 de
  `TranslationInput`. La ejecución general pasó 4 128 de 4 130 pruebas en
  544 de 545 archivos. Los dos fallos fueron esperas de 5 s de los títulos
  «Contactos de Envases Modernos» y «Contactos de Proveedor Nuevo» en
  `ProvidersTab.test.tsx`, durante la ejecución concurrente con los builds.
  La suite de Proveedores pasó 16 de 16 dos veces en aislamiento, sin editar
  el recurso ni sus pruebas. Evidencia en `.tmp/plan125-core-vitest.log` y
  `.tmp/plan125-core-providers-recheck-{1,2}.log`.
- La validación del corpus conservó 118 fuentes y 48 documentos
  en la versión `6cc3dfee7d05e6876eb0d9522ed76b9159cf78ec557cfe4801734373316075b2`.
  El cambio de contexto se registró en la ficha de apariencia, que permanece
  en borrador. Se validó el corpus existente.

C2–C3 queda verificado en local. El próximo loop es C4, Módulos y grupos,
desde perspectivas y filtros.

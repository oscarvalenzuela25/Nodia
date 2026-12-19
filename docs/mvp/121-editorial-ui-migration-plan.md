# Plan 121 — Migración editorial de Nodia DB y Nodia base

> Estado documental · Especificación para revisión. La implementación comienza
> en Nodia DB y continúa en Nodia base.
>
> Corte de inventario · 2026-12-16, desarrollo
> `b86e489b750687c8328e9fefbd0dcb6ca0e0d903`. El código del corte y
> las fuentes funcionales enlazadas resuelven campos, nombres y acciones.

- [Alcance, sistema visual y orden de trabajo](#sistema-visual)
- [Piloto Nodia DB](#piloto-nodia-db)
- [Navegación, Inicio y administración](#nodia-base-core)
- [Negocios, Finanzas y Reservas](#nodia-base-operaciones)
- [NodiaAI, Teacher y CV](#nodia-base-productos)
- [Validación y continuidad](#validacion-y-continuidad)

<a id="sistema-visual"></a>

## 1. Alcance y referencia visual

Adoptar la dirección editorial de «Casos de estudio». El prototipo de Nodia
traslada sus superficies carbón, títulos condensados, divisores finos y retícula
a la aplicación. Conserva el carril, el catálogo de Inicio, el acceso rápido y
las acciones existentes. Negocios demuestra el patrón de búsqueda y listado y
NodiaAI muestra una interfaz de conversación con acceso condicionado a la
sesión. [Referencia de la composición](https://portfolio.nodia-tools.cv/).

1. Terminar primero Nodia DB como aplicación autónoma. Sus recorridos de edición,
   archivos y recuperación ponen a prueba el lenguaje visual en una interfaz
   densa. El piloto incluye toda la lista de la sección 4.
2. Aplicar el lenguaje a Nodia base en `nodia-client`. La migración cubre el
   shell, entradas públicas, Inicio, ajustes, flujos operativos y productos
   incrustados en el cliente, incluidas las vistas de Teacher y CV.
3. Tratar el storefront autónomo `nodia-ecommerce` y sus plantillas como otro
   producto. Este plan abarca sus puntos de entrada, administración y
   contenedores de vista previa dentro de Nodia. Los marcos mantienen el contrato
   de comunicación y la identidad visual de su contenido.
4. Mantener las rutas por destino canónico, permisos, banderas, modelos
   seleccionados, contratos HTTP, datos, importaciones y exportaciones, PDFs,
   formatos y persistencia. Los cambios a estas reglas se tramitan en las
   especificaciones del producto. El retiro de Noticias conserva sus pruebas
   de ruta, navegación y almacenamiento. [ADR-092](../architecture/decisions/ADR-092-stable-module-navigation-routes.md)
   · [QA de Noticias](../QA/Noticias.md).

**Primer paso pendiente** · levantar Nodia DB desde `development`, preparar
una copia desechable de datos y registrar la referencia de los recorridos de
la sección 4. Las referencias de este plan fijan el punto de partida y cada
fase debe reconciliarlas con la revisión sobre la que trabaja.

### Cómo ejecutar cada bloque

- Abrir el punto de entrada enlazado, seguir el árbol que se monta realmente
  y registrar las variantes que dependen de ruta, permisos, sesión o
  configuración. La UI accesible tiene prioridad sobre archivos históricos o
  componentes que dejaron de montarse.
- Abrir cada menú, pestaña, modal y drawer con la acción original. Anotar
  disparador, nombre visible, destino, origen de datos, éxito, error, cancelación
  y destino de foco. Fotografiar la referencia solo cuando ayude a comparar.
- Aplicar primero el tema y las variantes compartidas. Encapsular las reglas
  de geometría locales en los componentes que las requieren. Conservar
  los hooks, traducciones y componentes de entrada existentes.
- Probar cada fila del plan en el flujo original. Cuando haya otro estado
  o subpanel conectado a la misma pantalla, agregarlo a la fila antes de
  marcarla terminada. Mantener aquí el enlace a la evidencia por bloque.

## 2. Sistema visual que debe salir del piloto

### 2.1 Tokens, fuente y preferencias

El conjunto inicial se reproduce con los valores siguientes. Los valores
de semántica y contraste se comprueban antes del primer cambio compartido.

| Rol | Oscuro | Claro | Aplicación |
| --- | --- | --- | --- |
| Lienzo de aplicación | `#181C22` | `#F5F2EB` | Contenido, fondo base y superficies de lectura. |
| Panel | `#1E232B` | `#EEEBE4` | Menú, panel de acceso rápido, cabeceras de tabla, modal y drawer. |
| Superficie alterna | `#202630` | `#E9E6E5` | Vista seleccionable, bloque secundario y bandas suaves. |
| Hover y selección tenue | `#252D38` | `#E5E2E8` | Combinar con texto, indicador y estado accesible. |
| Texto principal | `#F3EFE7` | `#25242B` | Títulos, cuerpo destacado, datos y controles. |
| Texto secundario | `#BAC2CE` | `#514D57` | Ayudas, fechas y campos secundarios legibles. |
| Divisor tenue | `#424B58` | `#C4BFB8` | Separación visual de filas, zonas y paneles. |
| Contorno de control | `#788393` | `#827A83` | Límites cuya visibilidad permite identificar un control. |
| Acento y foco | `#C5C9F5` | `#50449A` | Acción principal, foco y selección. Usar contorno visible en teclado. |
| Texto sobre acento | `#161C29` | `#FFFDF8` | Texto de botón principal y etiquetas de alto énfasis. |
| Actividad positiva | `#A7D2BB` | `#266546` | Estado activo con etiqueta y color. |

- Barlow Semi Condensed 600 para encabezados de pantalla, sección y diálogo.
  IBM Plex Sans 400/500/600 para cuerpo de 14–16 px, formularios, navegación
  y números. Karmatic Arcade conserva su función de marca. Mantener la fuente
  monoespaciada de código y los tamaños propios del editor y de los documentos
  exportados. Empaquetar fuentes con licencias y fallback métrico, sin
  dependencia de solicitudes a Google Fonts. Mantener español, inglés y los
  glifos requeridos por los datos.
- Inicio usa título de 44–72 px según ancho. Las pantallas de trabajo usan
  títulos de 28–44 px, secciones de 22–30 px y títulos de diálogo de 22–26 px.
  La tipografía de acciones y tablas queda en la familia de cuerpo. En un
  editor denso, mantener visible el primer conjunto de controles con 200 % de
  zoom.
- Extender `@nodia/ui-preferences` a través de su [fábrica y catálogo](../../packages/nodia-ui-preferences/src/theme/index.ts).
  Usar los tokens semánticos de MUI y sus variantes con Emotion. Mantener
  constantes de diseño comunes en el paquete y geometría del producto en sus
  propios estilos. Mapear primero el preset Nodia de referencia para DB
  mediante un punto de activación por aplicación. Activar el patrón en Client a partir de la etapa 4. Aplicar divisores,
  tipografía y estados
  coherentes a las demás paletas respetando su acento y contraste.
  [Componentes temáticos MUI](https://mui.com/material-ui/customization/theme-components/).
- Mantener IDs de presets, selección y valores por defecto. La preferencia de
  paleta y modo compartida entre los dos hosts conserva el contrato HTTPS y
  su fallback por origen. Idioma, datos, sesión y permisos de carpeta mantienen
  su almacenamiento. Probar cambiar la selección en ambos sentidos y volver
  a una preferencia anterior después de la activación y de una reversión.
  [ADR-131](../architecture/decisions/ADR-131-nodia-db-standalone-browser-editor.md).
- Para canvas, dejar a tema los colores de alrededor, rejilla, controles y
  selección. Mapear bordes, handles, etiquetas de relación y vista de
  diagnóstico en las piezas del motor actual. El color guardado por el
  usuario sigue diferenciándose del valor de presentación por defecto.
- Validar 4,5:1 para texto de tamaño normal, 3:1 para texto grande y
  componentes gráficos necesarios. Conservar severidades de MUI y texto o
  icono explícito para distinguir éxito, aviso, error, bloqueo y estado
  desconocido. Considerar el divisor tenue un separador decorativo y usar
  el contorno de control donde el límite identifica una interacción.
  [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

### 2.2 Patrones de composición

| Patrón | Composición y estados | Aplicación a tamaños pequeños |
| --- | --- | --- |
| Cabecera de pantalla | Título único a la izquierda. Contexto sólo si cambia la acción disponible. Alinear CTA principal al borde del contenido y debajo del título cuando falte ancho. Separar filtros con una regla de 1 px. Reservar el espacio de controles también en carga. | Desde `xs` conservar padding lateral de 16 px. Desde `sm`, 24 px y desde `md`, 32 px en `PageContent`. CTA principal de ancho completo en `xs`. Respetar excepciones de cada módulo. |
| Panel y listado editorial | Una superficie principal. Separar filas y secciones con divisores, alternar fondos sólo cuando expresen selección o jerarquía. Usar sombras en superficies flotantes según los niveles de MUI. Alinear cifras, fechas y acciones al patrón de tabla. | Tarjetas en vistas con excepción móvil aprobada. Tablas restantes conservan mínimo de 650 px y scroll en el contenedor. Debe haber un solo estado de consulta, orden y paginado por listado. |
| Pestañas y subpestañas | Divisor inferior, indicador de acento y texto seleccionado. Mantener `Tab`, `TabPanel`, navegación de teclado y relación nombre/panel. Conservar el parámetro de ruta, filtros y ámbito de cada pestaña al recargar y volver. | Dejar el scroll horizontal dentro del conjunto de pestañas. Llevar la pestaña activa a la vista y mantener sus controles de desplazamiento. Conservar los selectores móviles que ya existen. |
| Filtros | Conservar `Filter`, `InputSearch` y `ActiveStatusSelect`. Separar campos, chips aplicados y acciones. El criterio de actividad de recursos empieza en Activo, Limpiar lo restaura y Todos omite el predicado. | Replegar en el diálogo o drawer existente. Mantener aplicado, borrador, foco y reinicio de la página al aplicar. Probar abrir con filtros activos, redimensionar, limpiar y volver con historial. |
| Formularios y selectores | Etiquetas persistentes, ayuda debajo y error asociado al campo. Usar `TextInput`, `TranslationInput` y `SelectSingleInput`/`SelectMultipleInput` según el contrato. Mostrar actividad con el patrón `UserModal`, etiqueta a la izquierda, switch a la derecha y estado activo verde. | Una columna, targets de 44 px donde lo exige la guía, teclado virtual y barras fijas sin ocultar errores, fechas o CTA. Mantener teclado, pegado y selectores traducidos. |
| Modal de edición | `BaseModal` donde ya se emplea. Cabecera con título de acción, cuerpo con scroll propio, pie separado con Cancelar y Guardar. Pie estable durante solicitudes. Conservar campos y foco ante fallo, cerrar tras éxito y emitir `sileo` traducido. | Adaptar alto al viewport y `safe-area`. Usar el ancho o pantalla completa del patrón vigente. El último campo y las acciones deben poder alcanzarse con teclado. |
| Confirmación | `ConfirmDialog` para decisiones de estado y borrados. Informar entidad y consecuencia exactas. Cancelar recibe foco inicial en acciones destructivas y el estado pendiente impide doble activación. Conservar revisión, versión e identidad en confirmaciones con contrato. | Dialog con scroll sólo si el texto crece. Cierre por Escape según contrato y retorno a disparador o al punto accesible equivalente si desapareció. |
| Drawer y hoja inferior | Mantener dock persistente donde el usuario consulta y modal sólo en la variante que ya bloquea. Cabecera estable con título y cierre, cuerpo scrolleable y pie de acciones cuando corresponda. El historial, la selección y los borradores sobreviven a abrir y cerrar. | Reservar barras, teclado y `safe-area`. Usar focus trap sólo en variantes modales. Si queda desmontado el disparador, restaurar foco al siguiente control lógico. |
| Menú, popover y tooltip | Conservar semántica MUI, ancla, retorno de foco y teclado. Etiqueta visible o accesible para acciones de icono. Una regla agrupa acciones destructivas. Mantener lectura de errores y tooltip por teclado. | Reposicionar dentro del viewport, permitir desbordamiento interno y preservar nombre cuando queda sólo icono. |
| Estados y feedback | `boneyard-js` para primera carga informativa. Refetch con progreso sutil y contenido previo visible. Controles accionables en progreso/deshabilitados según el contrato. Vacío solicita la siguiente acción disponible y error ofrece reintento cuando existe. Mutaciones emiten toast traducido y el error conserva el mensaje del servidor aplicable. | Evitar tarjetas vacías, variaciones bruscas de ancho o modales que desaparecen por un error. Avisos de PWA, sesión y scroll se acomodan al contenido. |

Mantener los breakpoints de [MUI compartido](../../packages/nodia-ui-preferences/src/theme/breakpoints.ts)
y los patrones vigentes de [Client](../../nodia-client/DESIGN.md), en particular
los apartados 6, 9 y 10. Aplicar el patrón de scrollbar de `AGENTS.md` a
cualquier contenedor con scroll. Reutilizar Material Outlined en los iconos de
acción y respaldar toda elección visual por un estado accesible.

## 3. Secuencia de trabajo

| Entrega | Resultado verificable | Dependencia para avanzar |
| --- | --- | --- |
| 1. Referencia de Nodia DB | Rutas del editor abiertas en un previsualizador, diagrama de prueba con tablas y relaciones, variantes sin datos, permisos de carpeta y archivos anteriores. Registrar estado visual, interacción y rendimiento base. | Fuentes del plan 120 y configuración local verificadas. |
| 2. Tema y shell de Nodia DB | Tema editorial aplicado al editor, biblioteca, navegación, superficies flotantes y controles comunes. Instalar y probar ambos consumidores del paquete de preferencias. | Tokens, contraste, preferencias entre hosts y funcionamiento previo de Client comprobados. |
| 3. Editor, archivos y cierre de Nodia DB | Migrar en el orden interno de la sección 4. Conectar toda la matriz DB a evidencia, incluidas sesiones con persistencia, recuperación y exportación. | Recorridos editoriales completos de Nodia DB y comparación aprobable en claro y oscuro. Registrar alcance y hallazgos antes del primer cambio de Client. |
| 4. Nodia base · shell, Inicio y Core | Recorrer sección 5. Validar modo demo, sesión, navegación de escritorio y móvil, login y formularios de administración. | Migración DB concluida por alcance y patrones compartidos comprobados. |
| 5. Nodia base · módulos de operación | Migrar Negocios, Finanzas y Reservas según sección 6. Separar cambios por ruta o conjunto de pestañas con pruebas comunes. | Shell, tablas, filtros y modales consolidados por la etapa 4. |
| 6. Nodia base · productos de contenido e IA | Migrar NodiaAI, Teacher y CV según sección 7. Conservar la definición, el contenido, las versiones, el compositor y las fronteras PWA/pública. | Componentes compartidos estables. Referencia de cada producto y suite preparada. |
| 7. Cierre transversal | Verificar rutas canónicas, contexto de sesión, descargas, tema, traducciones, teclado y comparación de rendimiento. Consolidar evidencias por producto y actualizar `DESIGN.md` con patrones observados. | Aceptación técnica por fase y registro de los casos con acceso o ambiente pendiente. |

<a id="piloto-nodia-db"></a>

## 4. Nodia DB — primer piloto

El piloto aplica el lenguaje editorial a la SPA pública de [Nodia DB](https://db.nodia-tools.cv/).
El prototipo cubre el acceso desde el portal y aporta referencias de tipografía,
superficies, divisores y foco. La composición del editor se propone y valida en
este piloto. La línea base funcional es el checkout `b86e489b7`, el
[Plan 120](120-nodia-db-migration-plan.md), [ADR-131](../architecture/decisions/ADR-131-nodia-db-standalone-browser-editor.md)
y la [suite P01–P13](../QA/nodiaDB.md#casos).

### 4.1. Rutas, cabecera y estados de entrada

| Superficie | Aplicación visual | Equivalencia y aceptación |
| --- | --- | --- |
| Portada `/` y [WorkspaceWelcome](../../nodia-db/src/modules/workspace/pages/WorkspacePage/WorkspaceWelcome.tsx) | Dar jerarquía al título, la ilustración relacional y Crear diagrama sobre el fondo de puntos. Mantener Importar esquema y Recorrido del editor en el mismo bloque. Apilar en móvil. | Entrar desde perfil limpio, crear o importar, volver al inicio y reabrir. El [tour](../../nodia-db/src/modules/editor/components/WorkspaceTour/WorkspaceTour.tsx) resalta acciones reales de creación, biblioteca, importación, tabla, conexión y DBML. Probar avance, retroceso, reinicio y retorno de foco con Escape. P01 y P09. |
| `/diagrams/:id`, `/diagrams/file/:filename`, `/templates/:id`, [router](../../nodia-db/src/routes/index.tsx) y [WorkspacePage](../../nodia-db/src/modules/workspace/pages/WorkspacePage/WorkspacePage.tsx) | Mantener un marco de trabajo común y dar espacio independiente al título, el motor y los metadatos. | Abrir por URL profunda, recargar y usar Atrás/Adelante con ID estable, nombre de archivo con espacios y plantilla restaurada. Un destino ausente conserva recuperación visible. P01–P03. |
| `/maintenance`, `/404`, fallback y error de ruta, [SystemPage](../../nodia-db/src/modules/core/pages/SystemPage/SystemPage.tsx) | Componer título, descripción y retorno existente en una superficie de lectura simple. | Verificar fallback de navegación a `/404`, regreso al editor y 404 HTTP de un asset ausente, además de las rutas de aplicación. P01 y QA-CD. |
| Carga diferida, fallo y destino inválido, [WorkspaceRoute](../../nodia-db/src/routes/WorkspaceRoute/WorkspaceRoute.tsx) y [WorkspacePage](../../nodia-db/src/modules/workspace/pages/WorkspacePage/WorkspacePage.tsx) | Mantener estable la zona del editor. Distinguir carga, problema del chunk, lectura, permiso, formato inválido y contenido ausente con mensajes y acciones existentes. | Forzar fallo de carga y reintentar sin recargar. Comprobar foco en reintento y luego en el workspace. Recuperar lectura desde Mis diagramas y mantener el destino actual ante una carga tardía. P01–P03. |
| Enlace `/?shareId=…`, [SharedDiagram y lector](../../nodia-db/src/modules/legacyShare/) | Aplicar el marco de lectura a carga, aviso y recuperación con la importación existente. | Con broker deshabilitado, cero solicitudes. En laboratorio interceptar 200, 404, identidad inválida, caída y timeout. Ante éxito sintético, la copia recibe un nuevo ID local y conserva `loadedFromGistId`. Importar JSON/DDB sigue disponible en producción. P12. |
| [WorkspaceLayout](../../nodia-db/src/layouts/WorkspaceLayout/WorkspaceLayout.tsx) y [resumen del documento](../../nodia-db/src/modules/workspace/pages/WorkspacePage/WorkspaceDocumentHeader.tsx) | Cabecera continua con divisor fino, marca, título, logos de motores, conteos y guardado. Alinear metadatos sin desplazar acciones por título largo. | El icono Inicio lleva al portal, la marca a `/` y el salto a `workspace-content`. Mantener idioma, tema, modo y Mis diagramas en su orden. Ante guardando, pendiente y guardado confirmado, comprobar estado, fecha localizada y controles a 320–390 px. P02, P07 y P11. |

### 4.2. Lienzo, paneles, comandos y formularios

| Superficie | Aplicación visual | Equivalencia y aceptación |
| --- | --- | --- |
| [Lienzo, nodos, conectores, gestos y navegación](../../nodia-db/src/modules/editor/components/DiagramCanvas/) | Fondo continuo de puntos y nodos opacos con encabezados legibles. Ajustar foco, selección y contraste de relaciones incidentes/atenuadas. Preservar colores de entidades y vínculos. Agrupar desplazamiento, acciones y zoom, con el menú compacto existente y espacio bajo el encuadre. | Mantener coordenadas negativas y decimales, cámara, ancho histórico, ajuste y restablecimiento, pan, zoom, selección simple/aditiva/por región, plegado, bloqueo, visibilidad y tamaños. Verificar movimiento por encabezado y flechas, Espacio temporal, cancelación, endpoints por columna y conectores curvos/ortogonales. La cuadrícula conserva origen, zoom y ocultación. Contrastar geometría de la vista y salida visual. P04–P07 y P10. |
| [Workbench](../../nodia-db/src/modules/editor/components/EditorWorkbench/EditorWorkbench.tsx) e [Inspector Estructura](../../nodia-db/src/modules/editor/components/EditorInspector/) | Panel izquierdo desde 600 px y drawer a demanda en móvil. Separar selector Estructura/DBML, pestañas de entidad, búsqueda y detalle con divisores. Usar filas continuas con color de tabla expandida, chevrón y acciones secundarias. Mantener los popovers de campo, índice y color anclados. | Conservar tablas, vistas, relaciones, notas, áreas y, según dialecto, enums y tipos. Probar seleccionar, localizar, alta, edición, visibilidad, duplicación y baja según entidad. En tablas, verificar nombre, comentario, tipo, clave, nulabilidad, valores por defecto, índices/constraints y orden de sus columnas. Asas y menú de reordenamiento conservan selección, foco, coordenadas y un único paso de historial. P04–P07. |
| [DBML](../../nodia-db/src/modules/editor/components/DbmlPanel/) y [proyección/conciliación](../../nodia-db/src/modules/editor/dbml/) | Dar jerarquía a texto mono, números, conteos, copia y diagnóstico plegable. Alinear números y texto tras scroll o resize. | Abrir por acción, selector o `Alt+E`. Probar aplicación por blur/guardar y copia del borrador visible, incluido texto inválido. Diagnóstico de posición conserva modelo y borrador. Lote válido usa una revisión, preserva IDs y contenido ajeno a DBML, y admite deshacer. Probar error del chunk, reintento y descarte de respuesta tras cambiar de documento. P08. |
| [Menús y barra de comandos](../../nodia-db/src/modules/editor/components/EditorWorkbench/EditorWorkbench.tsx) y [Vista/presentación](../../nodia-db/src/modules/workspace/pages/WorkspacePage/PresentationMenu.tsx) | Separar grupos flotantes con iconos, nombres, ayudas y atajos existentes. Dar jerarquía a Añadir tabla, mantener Nuevo diagrama y conservar salida visible de presentación. | Archivo mantiene guardar, guardar como, descargar, detalles, importar, exportar y generar datos. Añadir mantiene relación, vista, nota, área, enum y tipo según motor. Más mantiene motor, detectar, ordenar, opciones, catálogo, problemas, historial, tour, duplicar, portapapeles, borrar y pantalla completa. Vista mantiene paneles, herramientas y presentación. Probar `presentation=true`, `hideHeader`, `hideSidebar`, `hideToolbar` (`true`/`force` según regla vigente), `tour_step` y `theme=light\|dark`. P01 y P07. |
| [Atajos y acciones de edición](../../nodia-db/src/modules/editor/components/EditorWorkbench/EditorWorkbench.tsx) | Mostrar las combinaciones existentes junto a los comandos y en las ayudas de navegación, con foco visible. | Probar `Ctrl/Cmd+S`, `K`, `Z/Y`, `Shift+Z`, `C/X/V`, `Ctrl/Cmd+Shift+G/F/M`, `Alt+E`, Supr, flechas, Espacio y Escape en su contexto. Los overlays suspenden acciones de fondo y DBML gestiona su guardado sin disparar otro global. P07 y P08. |
| Buscar, Problemas, Historial, Motor y Opciones, [WorkbenchPanels](../../nodia-db/src/modules/editor/components/EditorWorkbench/WorkbenchPanels.tsx) y [opciones del lienzo](../../nodia-db/src/modules/editor/application/viewOptions.ts) | Resultados y avisos en filas delimitadas, estado del historial legible además del color y grupos de preferencias por interacción y detalle. Mantener Buscar en el portal del autocomplete. | Buscar entidad o columna, excluir ocultas y conservar límite, flechas/Enter/Escape. Cambiar motor con diagnóstico y restricciones vigentes. Verificar snap, ancho, multiselección, cuadrícula, comentarios, tipos, cardinalidades, etiquetas, coordenadas, resumen de campos y modo estricto. Autodetección confirmada no duplica relaciones al repetir. P04–P07. |
| [WorkspaceDialog](../../nodia-db/src/components/WorkspaceDialog/), [modales de tabla/campo](../../nodia-db/src/modules/editor/components/TableDialogs/), [relaciones](../../nodia-db/src/modules/editor/components/RelationshipDialog/), [vistas](../../nodia-db/src/modules/editor/components/ViewDialog/), [entidades](../../nodia-db/src/modules/editor/components/EntityDialogs/) y [catálogo de tipos](../../nodia-db/src/modules/editor/components/CustomTypeDialog/) | Encabezado identificable, grupos de campos con divisores, scroll de cuerpo y pie alcanzable. Reservar espacio para listas, pares, vista SQL, diagnósticos y errores de formulario. | Mantener alta y edición de tabla, campo, comentario, índices y restricciones, FK compuesta, vista, nota, área, enum, tipo/dominio y catálogo según motor. Verificar `id INTEGER` editable con PK al crear tabla manualmente y una operación de historial. Conservar color nativo y hex, dirección, cardinalidad, acciones referenciales, joins, condiciones y materialización donde corresponda. Cerrar sólo tras éxito o cancelación explícita y conservar entradas al fallar. P04–P07. |

### 4.3. Biblioteca, persistencia y formatos

| Superficie | Aplicación visual | Equivalencia y aceptación |
| --- | --- | --- |
| Mis diagramas, [drawer, formularios y filas](../../nodia-db/src/modules/library/components/LibraryDialog/) | Drawer derecho de altura completa, búsqueda común, secciones plegables, filas legibles y pie para importar y respaldo. Diferenciar registro activo, carga, refresco, lista vacía, filtro sin coincidencias y error. | Buscar por nombre/archivo/motor, mantener estado al cambiar ancho y restaurar foco. Crear, abrir, renombrar, duplicar, descargar y borrar con confirmación. Toda la fila abre su documento y el menú de tres puntos actúa independientemente. Conservar la sugerencia JSON del título hasta editarla y recuperarla al vaciar. P01–P03. |
| Detalles, guardado, permisos y cambio de documento, [WorkspacePage](../../nodia-db/src/modules/workspace/pages/WorkspacePage/WorkspacePage.tsx), [useWorkspaceDocument](../../nodia-db/src/modules/workspace/pages/WorkspacePage/useWorkspaceDocument.ts), [aviso de escritura](../../nodia-db/src/modules/workspace/pages/WorkspacePage/WorkspaceWriteAlert.tsx) y [repositorios](../../nodia-db/src/modules/library/infrastructure/) | Agrupar nombre, archivo y guardado automático en Detalles. Usar aviso multilínea con acciones alcanzables y tratamiento destructivo para el descarte confirmado. | Mantener IndexedDB, carpeta local, guardado manual/automático/preventivo, guardar como, conexión/cambio/refresco y autorización de lectura/escritura por gesto. Comprobar denegación, cambio externo, conflicto y descarga del borrador. El cierre de un aviso y el fallo conservan edición y archivo previo. P02–P03. |
| Importación y respaldo de biblioteca, [TransferReview](../../nodia-db/src/modules/library/components/LibraryDialog/TransferReview.tsx) y [transferencia](../../nodia-db/src/modules/library/application/transfer.ts) | Separar registros, decisiones de conflicto y recibo. El pie conserva el botón de aplicar y reintentar con nombres largos. | Restaurar JSON/DDB y ZIP en sus recorridos vigentes. Verificar diagramas y plantillas, identidades, conflicto antes de aplicar, ZIP truncado y repetición sin duplicados. P02–P03 y P09. |
| Importación de esquema, [ImportDialog](../../nodia-db/src/modules/formats/components/ImportDialog.tsx), [DeferredFormatDialog](../../nodia-db/src/modules/formats/components/DeferredFormatDialog.tsx) y [plan de importación](../../nodia-db/src/modules/formats/domain/importPlan.ts) | Ordenar formato, motor y origen (archivo/texto), diagnóstico, revisión y confirmación. Hacer visibles las diferencias entre anexar y reemplazar en la revisión existente. | Probar JSON/DDB, DBML y DDL por motor, Oracle en su recorrido histórico, error de posición, fallos de worker/carga, cancelación y reintento. La vista y el modelo de destino se conservan hasta aplicar. En Inicio la revisión lleva a elegir destino. P09 y P13. |
| Exportar y generar datos, [modales de formatos](../../nodia-db/src/modules/formats/components/), [exportadores](../../nodia-db/src/modules/formats/application/exportFormats.ts) y [salidas visuales](../../nodia-db/src/modules/formats/visual/) | Agrupar esquema, documentación, imagen y código. Dar jerarquía a opciones, vista previa, avisos, copia y descarga. | Validar SQL, JSON, DBML, Mermaid, Markdown, SVG, PNG, JPEG, PDF, copia PNG y su fallback de descarga. Verificar Prisma, Drizzle, TypeScript, TypeORM, Laravel Eloquent, Django, SQLAlchemy y Kysely. Para SQL/JSON/CSV sintéticos, comprobar selección de tablas, cantidad y opciones. Comparar archivo, lector, MIME, geometría, tema, cancelación y reintento. P10. |

### 4.4. Apariencia, offline y criterio de cierre

- Consumir [@nodia/ui-preferences](../../packages/nodia-ui-preferences/package.json) desde
  los [controles de DB](../../nodia-db/src/preferences/AppearanceControls.tsx).
  Aplicar tipografía editorial a títulos de portada y cabeceras. Mantener
  la legibilidad del editor, el acento del preset efectivo y contraste claro/oscuro.
  Verificar ES/EN, almacenamiento por origen, preferencias históricas o
  inválidas, override temporal por URL y recorrido portal → DB → portal.
  El contrato compartido sólo contiene ID de preset y modo. Tema e idioma
  conservan cámara, selección, foco, historial y borrador.
  [Contrato de apariencia](120-nodia-db-migration-plan.md#5-apariencia-idioma-y-modern-web-guidance).
- Integrar el aviso de herramientas offline en el patrón visual de
  recuperación y preservar preparación silenciosa, reintento y huellas.
  En build productivo, cortar la red tras preparar herramientas y antes
  de abrir los módulos diferidos. Editar, importar, guardar, deshacer,
  reabrir, exportar y hacer respaldo. Alterar un recurso en laboratorio
  y comprobar reintento. Registrar qué conserva cada navegador sin selector
  de carpeta. El alcance verificado corresponde a una pestaña y assets
  preparados, acorde al Plan 120.
  [Aviso offline](../../nodia-db/src/modules/workspace/offline/OfflineTools.tsx) ·
  [Service worker](../../nodia-db/public/offline.js) ·
  [Verificación de build](../../nodia-db/scripts/check-build.mjs).
- Comparar base y candidato a 320/390/599/600/900/1440 px y a 1573 px para
  el desplegable de Buscar. Probar zoom al 200 %, teclado, puntero, toque,
  claro/oscuro, ES/EN, nombres largos, objetivos de 44 px, contraste
  WCAG 2.2 AA y scroll local. Ejecutar P01–P13 y las regresiones de lienzo,
  modales y editor. Probar Firefox/Safari con navegador y archivos
  portables cuando falte el selector. Registrar esperado, observado,
  build y entorno con fixtures sintéticos.
  [QA de DB](../QA/nodiaDB.md) · [Fixtures y Safari](../../ops/lab/nodia-db/README.md).
- Ejecutar instalación bloqueada con `--install-links`, tipos, lint,
  pruebas, build y `test:build`. Medir tres pasadas comparables con
  100/500 tablas: arranque, archivo, importación, pan, zoom, edición y carga
  diferida. Revisar el artefacto exacto de CI en preview, dominio, HTTPS,
  rutas, MIME, caché y marcador. Ensayar reversión de Pages y reapertura
  local conforme al Plan 120. Conservar capturas fuera de Git. El piloto
  queda pendiente de ejecución y aceptación visual.
  [CI](../../.github/workflows/ci.yml) · [Pages](../../.github/workflows/nodia-db-pages.yml) ·
  [Entrega y reversión](120-nodia-db-migration-plan.md#6-cicd-a-cloudflare).

<a id="nodia-base-core"></a>

## 5. Nodia base — navegación, Inicio y administración

### 5.1 Shell autenticado y modo demo

| Superficie y fuente | Adaptación editorial | Contrato y prueba de aceptación |
| --- | --- | --- |
| `BaseLayout` y `PageContent` | Aplicar fondo de aplicación, separador al chrome, una sola área de contenido y un encabezado por ruta. Delegar el padding al contenedor. Contener las superficies densas en sus propios scrolls. | Abrir la misma ruta por enlace, URL y atrás/adelante. El destino y el grupo corresponden a la ruta. Al cargar contenido, conservar geometría y evitar scroll horizontal de la raíz. [BaseLayout](../../nodia-client/src/layouts/BaseLayout/BaseLayout.tsx). |
| Carril, submenú y estado colapsado | Partir de los anchos vigentes de 64 px para carril, 272 px para menú expandido y 88 px colapsado. Marca existente, regla vertical y nombres sobre fondo de panel. Distinguir el grupo explorado del destino activo mediante borde, texto y los estados ARIA de sus controles. El destino Nodia DB va inmediatamente bajo Inicio. | Alternar grupo conserva URL. Al abrir destino o volver, se alinea el panel al grupo de la ruta. Hover/foco y Escape en estados compactos siguen CORE-02/06. Nodia DB abre en su dominio y recibe apariencia compatible. Teacher mantiene el gesto y destino canónicos. [Sidenav](../../nodia-client/src/layouts/components/Sidenav/Sidenav.tsx). |
| Drawer del menú móvil y estados intermedios | Bajo `lg` usar el drawer existente. Alinear título, cierre y accesos. Dividir grupos con reglas. Usar mismo catálogo visible y marca que en escritorio. Mantener seguras las áreas de scroll y las acciones de la barra. | Abrir con botón, cerrar con Escape y validar retorno de foco. Al elegir un destino de la misma pestaña, cerrar el drawer y mantener la URL resultante. Cambiar ancho con drawer abierto sin dejar backdrop ni bloqueo de teclado. |
| Barra superior e indicadores de IA | Mantener altura base de 64 px en escritorio y 56 px en móvil según guía vigente. Colapso o menú al inicio, estado Demo o indicadores autorizados, idioma, preset, modo y cuenta al final. Separar con línea fina. Usar acento para control activo, etiquetas y tooltips para estado, superficies discretas para estado desconocido. | En visita, mostrar Demo e Ingresar cuando proceda. Con sesión, indicadores según acceso y datos reales. Cambiar idioma y apariencia en móvil sin truncar acceso al perfil. Confirmar que montar el indicador conserva consultas y medición existente. [Topbar](../../nodia-client/src/layouts/components/Topbar/Topbar.tsx) · [Indicadores](../../nodia-client/src/layouts/components/Topbar/components/AiProviderIndicators/AiProviderIndicators.tsx). |
| Menú de cuenta | Cabecera de lectura con nombre y correo, divisor y acciones en filas de al menos 44 px. Mantener Notificaciones, actualizar información y cerrar sesión. El cierre de sesión destaca por su efecto y el menú conserva su ancla. | Probar teclado, cierre, recarga, cierre de sesión pendiente y recuperación de demo con sus propios datos. Usar mismo control de sesión y mismos cambios de contexto. |
| Idioma, preset y modo | Conservar los selectores compartidos. Idioma ofrece etiquetas traducidas. Preset muestra vista de muestra, selección y foco en el menú. Modo indica la acción y estado con icono y nombre accesible. Mantener el mismo contraste del selector sobre Topbar y en DB. | Cambiar modo y preset de forma independiente, recargar, abrir DB y volver. Probar cookie ausente o inválida, preferencia histórica y sesión cerrada. Verificar que las opciones de un preset no comprometan límites de contraste y que se conserva el ámbito por origen del idioma. [Preferencias compartidas](../../packages/nodia-ui-preferences/README.md). |
| Barra inferior móvil y candado | Conservar Inicio fijo y cuatro posiciones configurables del catálogo vigente. Línea superior fina, icono y nombre, indicador con texto accesible y acción de candado. Mantener la reserva de `MobileBottomNav`, el inset y la coordinación con teclado y overlays. | Verificar que la ruta activa coincide con el acceso. Rotar y abrir el teclado sin superponer la barra al último control. Validar slots vacíos, demo, sesión y cambio de contexto. [MobileBottomNav](../../nodia-client/src/layouts/components/MobileBottomNav/MobileBottomNav.tsx). |
| Hoja de atajos `MobileShortcutDialog` | Cabecera con nombre de ranura y cierre, búsqueda arriba del scroll, lista semántica con selección, indicador de ocupado y vacío/recuperación. Mantener Quitar y Guardar al pie. Aplicar foco y fondo de selección editorial a las filas en vez de convertir cada una en tarjeta elevada. | Probar teclas de lista, identidades duplicadas, guardar, quitar, fallo de almacenamiento y reintentar. Conservar búsqueda/selección al corregir error y restaurar foco al cerrar. [Diálogo](../../nodia-client/src/layouts/components/MobileShortcutDialog/MobileShortcutDialog.tsx). |
| Suspense y avisos de aplicación/PWA | Mantener shell al cargar una ruta. Envolver `RouteLoader` y los avisos de conexión, actualización y disponibilidad con las mismas superficies y jerarquías del tema. Reservar espacio para aviso de red y mostrar la acción de reintento sólo donde tiene permitido operar. | Probar abrir, perder y recuperar red, recargar y aplicar actualización con otra pestaña abierta. Preservar borradores/sesión y flujos sin sesión, incluido acceso a copias de estudio. [PWA](103-pwa-progressive-implementation-plan.md). |

### 5.2 Inicio, sesión y páginas de sistema

| Superficie | Adaptación editorial | Aceptación |
| --- | --- | --- |
| Inicio con sesión | En `Home`, título y texto principal condensados. Mostrar cada grupo autorizado como sección con título, línea y retícula de enlaces. Cada enlace conserva icono, nombre y descripción si existe. Presentar error de catálogo con reintento y vacío explícito si no hay módulos asignados. | La vista lista los módulos reales y sus rutas con permisos cargados, conserva carga y recuperación, y se adapta a una columna en móvil. Tomar autorización y traducciones del catálogo real del producto. [Inicio](../../nodia-client/src/modules/home/pages/Home/Home.tsx). |
| Inicio de demo | En escritorio, colocar el saludo y `DemoWorkspacePanel` en dos zonas. En móvil, saludar y luego mostrar acceso rápido. Separar productos y ajustes con encabezado y regla. Mantener el catálogo del código, incluidos los destinos de sólo previsualización. | CORE-DEMO-02/03/06/07. Verificar catálogo en demo ON y OFF, selección inicial real y cero peticiones de producto para el visitante. [Política demo](../../nodia-client/src/routes/demoPolicy.ts). |
| Acceso rápido de demo | Presentar `Sección del acceso rápido` como selector etiquetado, Abrir como acción principal y Guardar cuando cambie la elección. Explicar ámbito local y mostrar estado de guardado, conflicto, restauración y recuperación en el mismo panel. | Guardar en una pestaña y comprobar otra, recargar y probar sobre cuota o conflicto controlado. Conservar destino elegido y manejo de revisiones. Verificar que volver con sesión y salir recupera cada ámbito. [Panel](../../nodia-client/src/modules/home/pages/Home/components/DemoWorkspacePanel/DemoWorkspacePanel.tsx). |
| Confirmación Restablecer demo | Nombre de acción, consecuencia y ámbito del navegador arriba de la acción. Cancelar visible y confirmación pendiente. Usar variante destructiva con alerta local si falla. | Cancelar deja los datos. Confirmar restaura el acceso rápido y los almacenes demo vigentes. Probar otra pestaña, fallo de cuota y reintento. El reset respeta bases con otro origen y datos de cuenta. |
| Login `/login` y layout público | Composición de una columna, marca, título, descripción y contenedor del SDK Google con espacio reservado. Aplicar el tema al marco del botón provisto por Google. Mantener controles públicos de idioma/modo, Volver a inicio, aviso de estado y progreso al entrar. | Verificar selector en ambos idiomas, SDK ausente y error recuperable, login en progreso, vuelta tras un guard y retorno autorizado desde demo. Al reintentar o cambiar idioma se remonta sólo el límite de Google. [Login](../../nodia-client/src/modules/auth/pages/Login/Login.tsx) · [PublicLayout](../../nodia-client/src/layouts/PublicLayout/PublicLayout.tsx) · [Autenticación](14-authentication.md). |
| Mantenimiento, ruta inexistente y error | Tarjeta o columna de lectura con título, explicación visible y acción ya disponible. La vista de ruta/límite de error conserva la recuperación y evita texto técnico en interfaz pública. Presentar diferenciados mantenimiento, destino inexistente, lectura fallida y sesión recuperable. | Entrar directamente en `/maintenance`, `/404` y ruta inválida y reproducir un error controlado. Validar acción de salida, idioma, tema y ausencia de salto de foco. [Vistas Core](../../nodia-client/src/modules/core/pages). |

### 5.3 Catálogos administrativos y sus diálogos

En cada catálogo empezar por el título, estado, búsqueda y CTA existentes.
Agrupar los filtros con sus chips y reservar el paginador. Validar los menús
de contexto con foco y los estados de solicitud por identidad. Conservar las
columnas y prioridades de datos en escritorio y las tarjetas móviles ya
definidas. Los catálogos utilizan los contratos junto a sus componentes.
[QA de Core](../QA/Core.md) · [Orden y feedback](87-core-feedback-module-order-plan.md).

#### Usuarios `/users`

- **Listado.** Orden visual nombre y correo, identidad secundaria, roles,
  módulos y estado. Alinear la columna de acciones sin confundir asignaciones
  con actividad. Conservar los filtros y chips aplicados por rol/módulo y
  estado, el paginado y el tratamiento de ámbitos heredados.
- **Menú por registro y confirmación de actividad.** Mostrar Editar y las
  acciones disponibles para la fila. La confirmación identifica al usuario
  y el nuevo estado. Mantener las restricciones a la propia cuenta, fila
  protegida, pendiente y error. Restituir el foco al registro o al filtro si la
  fila desaparece del listado Activo.
- **Modal `UserModal`.** Estado en cabecera del formulario, identidad
  y contacto en un grupo, roles y módulos en grupos separados, imagen en zona
  secundaria. Mantener los selectores, identidades y opciones permitidas. Pie
  fijo del modal, scroll del cuerpo y feedback en fallo. Probar asignación,
  revisión del resultado en menú y recarga. [Usuarios](../../nodia-client/src/modules/generalSettings/pages/Users/Users.tsx)
  · [Formulario](../../nodia-client/src/modules/generalSettings/pages/Users/components/UserModal/UserModal.tsx).

#### Roles `/roles`

- **Listado y menú.** Jerarquía nombre traducido, clave o descripción de
  catálogo y estado. Mantener la guardia del rol protegido y los controles
  `Filter`. El menú ubica Editar y actividad antes de Eliminar.
- **Modal `RoleModal`.** Campo de actividad según patrón compartido,
  sección de traducciones y bloque de acciones asociadas según datos del
  formulario. Si una edición depende de una lista remota, preservar carga,
  reintento y selección. Probar editar texto ES/EN y asignación legítima.
- **Confirmaciones de actividad y borrado.** Dos intenciones distintas con
  nombre de rol, alcance del efecto y error de dependencia si corresponde.
  Probar cancelación, acción restringida, recarga y protección de asignaciones.
  [Roles](../../nodia-client/src/modules/generalSettings/pages/Roles/Roles.tsx)
  · [Formulario](../../nodia-client/src/modules/generalSettings/pages/Roles/components/RoleModal/RoleModal.tsx).

#### Acciones `/actions`

- **Ámbitos sistema y negocio.** Diferenciar los dos bloques mediante título
  y contexto e indicar negocio elegido donde exista. Mantener filtros,
  tablas, búsqueda y total por ámbito. Al cambiar negocio, verificar identidad,
  estado aplicado y paginador propios. Señalar la autoridad específica que habilita una
  acción de negocio.
- **Modal `ActionModal`.** Conservar actividad, clave, nombres y
  descripciones bilingües. Distinguir campos bloqueados en edición.
  **Modal `BusinessActionModal`.** Priorizar contexto de negocio y
  clave sobre traducciones y descripciones. Conservar advertencias y
  validación de claves y estado. Formulario en una columna en móvil.
- **Menús y confirmaciones.** Mantener efectos separados para activar y
  desactivar o borrar acciones de sistema y de negocio. Mostrar nombre,
  alcance y pendiente en la variante correspondiente. Probar vistas de sólo
  lectura y error del servidor conservando estado. [Acciones](../../nodia-client/src/modules/generalSettings/pages/Actions/Actions.tsx)
  · [Componentes](../../nodia-client/src/modules/generalSettings/pages/Actions/components).

#### Módulos `/modules`

- **Lista de módulos y grupos.** Líneas de grupo, nombre, clave, ruta canónica y
  estado. Mantener colapsados, filtros y selección. En modo ordenar, dar
  prioridad a instrucciones, manejadores y controles alternativos de teclado.
  Mostrar cambios pendientes y acciones de guardar o cancelar orden.
- **Modal `ModuleModal`.** Actividad visible, identidad, ruta,
  grupo, icono y traducciones en campos separados. Tratar ruta y pertenencia
  con el campo y la validación autorizados. Mantener búsqueda y vista de
  iconos donde el formulario la ofrece. **Modal `ModuleGroupModal`.**
  Actividad, identidad y traducciones. Mantener superficie más compacta que
  la edición del módulo con datos equivalentes.
- **Menús y cuatro confirmaciones.** Actividad de módulo y de grupo localizan
  el objetivo y su efecto. Borrar módulo/grupo presenta la dependencia
  específica y el bloqueo del servidor. CORE-04 comprueba mover, recargar,
  restaurar, navegación y asignaciones intactas. Los cambios de grupo conservan la
  autorización por destino canónico. [Módulos](../../nodia-client/src/modules/generalSettings/pages/Modules/Modules.tsx)
  · [Componentes](../../nodia-client/src/modules/generalSettings/pages/Modules/components).

### 5.4 Proveedores de IA `/ai-providers`

| Superficie | Adaptación y equivalencia | Aceptación |
| --- | --- | --- |
| Listado, filtros, conexiones y alertas | Encabezado, acción de nueva conexión y filtro de actividad inequívoco. En cada fila, proveedor e instancia primero, estado, predeterminada y modos después. Presentar alertas y error fuera de las filas. Mantener la autorización de la acción y el selector de predeterminada ligado a conexión activa. | Revisar dos instancias del mismo proveedor, actividad, cambio y reasignación predeterminada. Recarga y ajuste de ancho preservan instancia. [Listado](../../nodia-client/src/modules/generalSettings/pages/AiProviders/AiProviders.tsx). |
| Alta y configuración | `AddProviderModal` presenta proveedor y campos actuales con ayuda localizada. `ConfigureProviderModal` separa conectar/configurar de retirar o cambiar estado. Mantener máscara de credencial, permisos, persistencia y ambiente. El error conserva el formulario según su contrato. | Probar creación, conflicto/error y reintento en ambiente aislado. Verificar ausencia de secretos en HTML, URLs, logs y capturas. [Modales](../../nodia-client/src/modules/generalSettings/pages/AiProviders/components). |
| Detalle y pestaña API key | Cabecera con nombre de conexión, actividad y alerta real. Mantener `ApiKeyManager`, listado/máscaras, acciones y confirmaciones, modelo de chat y OCR donde corresponda, razonamiento y preferencias visibles por configuración real. Una clave guardada y un catálogo visible tienen sus propios estados. | Cambiar de instancia y modo, reabrir detalle, comprobar que la UI representa máscara, persistencia, ausencia de modelos e indisponibilidad correcta. Revisar acceso y bloqueo en demo o sin permiso. [Detalle](../../nodia-client/src/modules/generalSettings/pages/AiProviders/components/ProviderDetail/ProviderDetail.tsx). |
| Detalle y pestaña Agentic | Usar cabecera de estado de sesión, lista de capacidades reales y acciones de conexión/desconexión separadas. `CodexSessionPanel` conserva carga por intención y estados. Otras conexiones conservan sus controles y no heredan señales de Codex. | Comprobar error, carga suave, sesión no verificada, caducidad y retorno al modelo correcto. Distinguir autenticación de inferencia, disponibilidad desconocida de ausencia de sesión y selección de valor anterior. |
| Ingreso Agentic | `AgenticLoginModal` mantiene pasos reales, enlace/código sólo cuando el flujo los entrega, progreso y salida segura. En móvil, cuerpo scrolleable con acciones visibles, errores localizados y sin mostrar datos sensibles en evidencia. | Probar estado previo, cancelación, error y caso de sesión válida conforme a suite. Conservar alcance de credencial y sesión por instancia, modo y entorno. |
| Sincronización y configuración de modelos | `SyncModelsModal` separa lo descubierto de lo seleccionado y del estado de uso. Mantener nombres largos, selección exacta, variantes de razonamiento y razones de acción deshabilitada. Los cambios se aplican al modo e instancia visibles. | Probar catálogo vacío, error, modelos nuevos, modelo previo ausente y un cambio de modo durante carga. Verificar coherencia con el selector del compositor y los formularios que consumen esa configuración. |

Aplicar la [suite de proveedores](../QA/ProveedoresIA.md), el
[contrato de proveedores](ai-provider-feature-contract.md) y los
[planes 90](90-agentic-api-only-web-retirement.md) y
[91](91-ai-provider-onboarding-verification.md) según el impacto del cambio.
Agentic y API key mantienen sus rutas, presupuesto, descubrimiento y
calificación independientes. La UI conserva selección exacta desde el
primer intento y estados operativos comprobables.

### 5.5 Notificaciones y Ajustes de Ecommerce

- **Notificaciones `/notifications`.** Dos paneles editoriales con
  título y estado de dispositivo, descripción y acción correspondiente. En el
  dispositivo, distinguir listo, activo, reactivar, revocación pendiente,
  denegado e indisponible, más carga/error. Mantener activar, reactivar,
  desactivar y reintentar según el estado. El panel de Negocios conserva el
  permiso y enlace a la preferencia de visitas existente. Probar el caso
  autorizado de la suite con una cuenta y navegador por ronda. [Pantalla](../../nodia-client/src/modules/notifications/pages/NotificationSettings/NotificationSettings.tsx)
  · [QA de Notificaciones](../QA/Notificaciones.md).
- **Ajustes de Ecommerce `/ecommerce-settings`.** Separar vitrina
  privada y escenario de referencia. En la primera, mostrar estado, ayuda y
  accesos a vista privada y Market. En la segunda, selector de escenario,
  Guardar y Abrir vista previa. Mantener versión, mercado y autoridad de la
  cuenta. El botón de preview de escenario conserva su condición de selección
  guardada. Verificar estado sin referencia, expiración y reintento.
- **Modal `ReferencePreview` en ambos modos.** Cabecera con nombre
  de modo, aviso de autoridad vencida y progreso local. Mantener dimensiones
  útiles del iframe con su título, comunicación y expiración de contexto.
  Validar scroll del modal/iframe, cerrar y reabrir, pérdida de acceso y
  ausencia de acciones comerciales en la referencia. [Ajustes](../../nodia-client/src/modules/generalSettings/pages/EcommerceSettings/EcommerceSettings.tsx)
  · [QA de Ecommerce](../QA/nodiaEcommerce.md).

<a id="nodia-base-operaciones"></a>

## 6. Nodia base — Negocios, Finanzas y Reservas

Inventario comprobado en el checkout b86e489b7. Las tres entradas delegan la visita a su variante demo cuando corresponde. La sesión utiliza GuardStrict con la autoridad del módulo canónico. Cada consulta, editor y borrador se liga a la identidad activa del negocio, propietario o alojamiento y a la sesión que lo abrió. [Router](../../nodia-client/src/routes/index.tsx) · [Autoridad](89-module-access-and-user-data-scope.md) · [Rutas canónicas](../architecture/decisions/ADR-092-stable-module-navigation-routes.md) · [Modo demo](117-browser-demo-mode-plan.md).

Usar fondo carbón y retícula en el lienzo. Dar a las superficies de lectura y edición un fondo que distinga filas, campos y foco. Reservar la tipografía condensada para títulos y nombres de recurso. Mantener cuerpo legible, cifras tabulares y separadores finos. Expresar cada estado con texto además del color. Aplicar ambos temas, área táctil de 44 × 44 px y márgenes laterales de 16 px en móvil, 24 px desde sm y 32 px desde md. Las tablas sin variante de tarjetas conservan su mínimo de 650 px y scroll local. [DESIGN](../../nodia-client/DESIGN.md).

### 6.1 Negocios

Entradas **/business**, **/business/:id?section=…** y **/business/:businessId/products/:productId**. Las pestañas principales son Resumen, Caja, Market, Punto de venta, Ventas y Colaboradores. Market agrupa Proveedores, Productos, Facturas, Listas y Ecommerce cuando corresponde. El enlace antiguo **section=reports** abre Resumen. Componer dos líneas de navegación en escritorio y reutilizar los selectores de sección y subsección en móvil. Al plegar los datos del negocio, mantener su nombre como encabezado accesible. [Detalle](../../nodia-client/src/modules/business/pages/BusinessDetail/BusinessDetail.tsx) · [Rutas](../../nodia-client/src/modules/business/constants/routes.ts).

| Superficie y controles | Cambio editorial | Comprobación funcional |
| --- | --- | --- |
| **Listado.** Tarjetas, búsqueda, Actividad, paginación y perspectiva propia/todos para el rol habilitado. Menú, alta/edición de negocio, alta de colaborador y confirmación de actividad. | Alinear nombre, estado, cifras y menú en una retícula común. Apilar búsqueda y filtros en móvil y ubicar el alta a ancho completo. | Verificar identidad y alcance al abrir una tarjeta. La búsqueda y los filtros reinician página. Los cambios de actividad requieren confirmación. |
| **Detalle y Resumen.** Cabecera plegable, edición de negocio, alta de colaborador, indicadores, mes, tarjetas de Caja, proveedores y facturas recientes con menús y visor de adjunto. Acciones rápidas de alta. | Priorizar nombre, estado y mes. Mostrar importes en cifras alineadas. Separar proveedores y facturas con reglas. Poner los indicadores antes de los recientes en móvil. | Probar URL directa, Atrás, cambio de negocio, acciones rápidas y acceso antiguo a Reportes. Los totales de Caja usan su mes y los demás indicadores reflejan sus consultas. |
| **Caja.** Filtros, búsqueda, tabla/tarjetas, diálogo de ingreso/egreso y edición, confirmación de actividad, drawer de categorías con alta/edición y confirmaciones. Entrada al editor de factura desde su movimiento. | Alinear tipo, importe, fecha y origen. En el drawer, mantener cabecera y acciones y desplazar el cuerpo. Mostrar el vínculo a factura junto al origen. | Probar categoría, fechas y filtros, movimiento manual y movimiento originado por factura, actividad y guardado rechazado. Editar un movimiento de factura por su entrada nativa. Verificar recibo y efecto único. [Caja](109-business-cash-ledger-plan.md). |
| **Productos.** Tabla y tarjetas, búsquedas/filtros, columnas extra, menú Administrar productos, importación masiva con editor de fila y descarga CSV. Alta/edición, confirmación de actividad, vista de imagen con revisión, regla de precios, división, ajustes OCR y drawer Historial. | Fijar la jerarquía nombre/estado y alinear costo, venta y stock. Mantener ayudas de menú operables por teclado y tacto. En Historial, agrupar por día y mostrar anterior/actual, Cargar más y Cerrar. | Validar búsqueda por nombre, alias, código de factura y barcode con ceros iniciales. Conservar debounce de 650 ms, filtros antes de paginar y limpieza a Activo. Abrir acciones desde fila y tarjeta, recuperar foco y distinguir actividad, publicación, stock y precio. [Productos y POS](94-business-point-of-sale-and-product-refactor.md). |
| **Ficha privada de producto.** Identidad, estado, precios, inventario y galería. Editor en la misma ruta, ampliación y edición de galería, historial, regla de precios, ajustes OCR, confirmaciones, revisión de conflicto y recuperación de recibo. Diálogo de categorías de tienda cuando se ofrece. | Reunir identidad y estado, y separar precios e inventario de imágenes. Mantener miniaturas accesibles y una sola columna en móvil. | Abrir URL directa y volver conservando búsqueda, filtros, página y foco. Verificar autoridad por negocio y producto. Guardar con revisión y recibo y conservar el borrador ante concurrencia o fallo. [Ficha](../features/businesses/06-product-detail-publishing-plan.md). |
| **Proveedores y Contactos.** Catálogo, filtros, alta/edición, CSV y confirmación de actividad. Contactos por proveedor, modal de alta/edición, horarios, acciones de contacto y confirmación de actividad. | Mostrar proveedor y estado en la línea principal, y alinear horario por día dentro de Contactos. Agrupar teléfono, correo y horarios en el formulario con etiquetas persistentes. | Buscar por parte del nombre o ID completo dentro del negocio y con su filtro. Verificar carga y reintento al cambiar de proveedor. Conservar calendario y visita en el ámbito que los admite, y comprobar el acceso con sesión de las acciones externas. [Contactos](31-provider-contacts-proposal.md). |
| **Facturas.** Filtros, tabla/tarjetas, alta/edición manual, baja/reactivación y visor de archivo. Entradas a visor o editor desde Resumen y Caja. | Dar prioridad a folio y proveedor y alinear fecha, total y actividad. Agrupar adjunto y categoría junto al importe en el editor. Mantener acciones del visor legibles. | Comprobar identidad de factura y adjunto, vista previa, recuperación de archivo y efecto en Caja. El error conserva campos y último adjunto válido. [Facturas en Caja](109-business-cash-ledger-plan.md). |
| **OCR desde Productos.** Proveedor, archivo, selector de IA, análisis/cancelación y revisión provisional. Editor de fila, coincidencia manual, alias, precio, división y ajuste de stock, aviso de barcode, categoría de Caja, confirmación, retomar/descartar borrador y recuperar recibo. | Separar la identidad de la factura y selección IA de la tabla. Mantener visibles el estado de revisión y la acción de confirmación. En anchos reducidos, contener la tabla, habilitar las ayudas de fila y truncar la conexión con nombre accesible. | Conservar conexión, modo, modelo y esfuerzo exactos. Verificar coincidencias, fecha, folio, cero, dato ausente, precio, cantidad facturada y stock, publicación y categoría. Probar cancelar, recargar y consultar el recibo con la clave original. La aplicación de cambios requiere confirmación explícita. [OCR](34-invoice-analysis-console-plan.md) · [Contrato de factura](../features/businesses/04-invoice-ocr-spec.md). |
| **Listas.** Filtros, tabla/tarjetas, editor de alta/edición, Checklist, activación/desactivación y modal para copiar como texto cuando se necesita. | Hacer principal el nombre y el checklist. Alinear cantidad y unidad. En móvil, dejar la casilla y su partida juntas. | Verificar orden, cantidades fraccionarias, marcas, copia completa, actividad y conflicto de revisión. Recargar el mismo negocio y encontrar la misma lista. [Listas](110-market-shopping-lists-plan.md). |
| **Punto de venta.** Catálogo, buscador y lector, carritos abiertos, cantidades, líneas y medios. Diálogos de pago combinado y previa de cobro/ticket, revisión de catálogo y precio, cierre y salida, registro por barcode desconocido y asociación/confirmación con un producto. | Conservar catálogo y carrito en regiones distintas en escritorio. Priorizar total y cobro en móvil, con acceso al carrito, al escáner y a la cantidad por encima del teclado y la navegación fija. Conservar las reglas de impresión del ticket. | Recuperar varios carritos, probar stock insuficiente, cero permitido y sin control, y corregir pago combinado. Confirmar una vez, verificar recibo y stock posterior, y devolver el lector al ámbito correcto tras registrar o asociar. [POS en DESIGN](../../nodia-client/DESIGN.md). |
| **Ventas y reportes.** Historial con búsqueda y filtros, detalle de venta, comprobante, reimpresión, último recibo y anulación con motivo. Reportes de Negocios desde la lectura de Resumen y NodiaAI. | Alinear fecha, medio, estado y total. Desplegar comprobante y anulación en una columna móvil, con estado y acción legibles. | Recuperar el recibo emitido, reimprimir y comprobar una sola anulación manual confirmada. Conservar el alcance de consulta de ventas y reportes en NodiaAI. [Plan94, R17](94-business-point-of-sale-and-product-refactor.md#26-nodiaai-ventas-y-reportes-de-solo-lectura--r17-2026-10-30). |
| **Colaboradores.** Tabla/tarjetas, alta desde listado o cabecera, edición de asignación y confirmación de retiro. | Priorizar identidad y estado. Envolver los permisos y mantener el menú alcanzable en móvil. | Verificar alta, edición, revocación, vacío y rechazo dentro de un negocio. Respetar autorización real y retorno de foco. |
| **Ecommerce abierto desde Market** y **categorías de tienda desde ficha de producto**. Pestaña privada del negocio o acceso Ecommerce Demo cuando corresponda. | Aplicar el marco editorial a la entrada, paneles de esta superficie y diálogo de categorías. Conservar indicación de carga y reintento en sitio. | Activación por intención, URL, Atrás y cambio de negocio conservan el ámbito. Foco y hover por sí solos no cargan la pestaña. Consultar categorías al abrir su editor. Mantener revisiones y borradores. El acceso local conserva una selección activa y su vitrina de prueba. [QA de Ecommerce en Market](../QA/Negocios.md#ecommerce-en-market). |

#### Ecommerce dentro de Market

Conservar la selección `ecommerceView`, el alcance por tienda y el conjunto de
vistas que permite cada capacidad. Usar el selector compacto móvil en las
condiciones actuales. Validar Atrás, recarga y cambios de negocio con una vista
abierta. Las escrituras conservan revisión, conflicto, recibo y reintento.
[Entrada y vistas](../../nodia-client/src/modules/business/pages/BusinessDetail/components/EcommerceTab/EcommerceTab.tsx)
· [QA de Ecommerce](../QA/Negocios.md#ecommerce-en-market).

| Vista | Composición y overlays | Criterio por vista |
| --- | --- | --- |
| **Resumen** | Encabezar con identidad de tienda, estado, referencia y acciones. Separar estado de publicación, datos operativos y acceso a vistas. Configurar tienda en su modal con el nombre y los campos vigentes. La confirmación de referencia muestra el efecto de activarla o desactivarla. | Verificar tienda ausente, privada y delegada. Conservar alcance de cada acceso y retorno de foco al cancelar. |
| **Pedidos** | Filtros y cursor encima del listado. En el detalle, ubicar identidad, estado, importe y resumen antes de hechos e historial. Separar preparación, Registro fiscal y Avisos. Reusar confirmaciones de preparación, registro fiscal, reenvío y postventa, con el pedido y el efecto visibles durante toda la revisión. | Abrir desde listado y volver a filtros y cursor. Confirmar cada intención habilitada una sola vez con su revisión. Probar permisos de lectura, error y reintento en el mismo pedido. |
| **Conciliación** | Resumen de importaciones, casos y registro con fechas y cifras alineadas. Mantener carga de archivo en su confirmación y revisión de caso en su diálogo. Ubicar archivo, estado y motivo antes del pie. | Conservar filtros, archivo ante rechazo, selección del caso, versión, permiso y resultado de conciliación visible. |
| **Informes** | Separar período, cifras y exportación en bloques de lectura con las acciones existentes. Mostrar vacío, error y resultado incompleto junto al rango correspondiente. | Cotejar rango, filtros y archivos exportados. Comprobar la salida con refetch y con una parte de los datos ausente. |
| **Privacidad** | Listado y detalle con estado y alcance de la solicitud. Aplicar el patrón de modal al registro y el de confirmación a transiciones, con acción, motivo y solicitud visibles. | Aplicar los permisos propios. Conservar borrador ante fallo y evitar que otro registro herede datos o foco. |
| **Contenido** | Ordenar los campos del borrador por área existente y conservar la vista previa en su propia región. Modales de selección de imagen, revisión de cambios y confirmación de descarte. En móvil, ubicar la revisión después del estado del borrador. | Preservar identidad y revisión del borrador al abrir, cerrar o reintentar. La vista previa conserva el contrato del iframe y la publicación requiere su acción vigente. |
| **Categorías** | Jerarquía y estado visibles en el listado. En alta y edición, ubicar nombre, relación y datos de publicación en los grupos que ofrece el editor. Confirmaciones con categoría y efecto. | Verificar creación, edición y transiciones autorizadas desde Market y desde la ficha de producto. Mantener asociación, selección y retorno. |
| **Organización** | Subpestañas Colecciones y Atributos. Mostrar colecciones con estado y miembros, y sus editores, selector de miembros, vista previa y confirmaciones. En Atributos, priorizar nombre y tipo en filas. Mantener separados editor de definición, sus valores y confirmación de publicación. | Conservar la carga por intención de cada subpestaña, estado de selección y revisión. Probar apertura, cancelación, guardado rechazado y preview dentro de la misma tienda. |
| **Inventario** | Dar prioridad a identidad de SKU, cantidad y disponibilidad. Alinear controles y lectura de existencias. Apilar metadatos en móvil alrededor del control operativo existente. | Cotejar SKU, datos de inventario, estados de acceso y resultado al cambiar de tienda. Mantener las acciones habilitadas por el contrato. |
| **Ajustes** | Mostrar estado y valores consultados antes de Editar. Agrupar campos del modal por propósito. Las transiciones usan su confirmación propia y presentan el impacto. | Conservar los controles de dueño y delegación, edición de versión vigente y restricciones de la referencia privada. |
| **Dominios** | Dominio y estado en la misma fila. Modal de registro con campo y feedback asociado. Mostrar acción de dominio y su alcance en el título de cada confirmación. | Conservar controles de verificación, actividad y error. Comprobar acceso y ausencia de la pestaña en la referencia privada. |
| **Permisos** | Listar personas, estado y capacidades. El diálogo de edición muestra identidad y agrupa las capacidades vigentes con su selección. Rótulos claros en móvil. | Comprobar guardar, cancelar, conflicto y acceso delegado. Los permisos dependen de la respuesta de autoridad. |
| **Publicaciones** | Listado con estado y acciones. Separar ficha web, composición editorial, atributos y medios en sus editores. Mantener modales de SKU, reutilización de foto, imagen ampliada y vista previa. Confirmar publicación, archivo y descarte de medios desde su editor. | Verificar versión, identidad de foto y SKU, foco al volver de una capa anidada y borrador ante fallo. Probar preview y revisión con capacidades de lectura y escritura. |
| **Transferencias** | Separar importación, revisión de grupos/filas y exportación. Mostrar archivo, validación y resumen antes de confirmar la aplicación. Mantener los motivos junto a su fila. | Probar archivo rechazado, revisión parcial, cancelación, aplicación protegida por revisión y salida exportada con los mismos datos. |
| **Ecommerce Demo** | Mantener editor de contenido, editor de publicación y visor de prueba como capas con título propio. Confirmaciones de activar, publicar y retirar junto a la entidad. | Conservar borrador, selección activa, revisión y recibo locales. El acceso vuelve al negocio o producto de origen. [Entrada demo](../../nodia-client/src/modules/business/pages/DemoBusiness/DemoEcommerceTab.tsx). |

En demo, **/business/demo-…** y **/demo/market/:id?** usan negocios locales. Resumen, Productos e historial, fotos, Proveedores/Contactos, Facturas manuales con archivo, Caja, POS, Ventas y Listas conservarán su variante IndexedDB. OCR, colaboradores y recordatorios salientes presentan Iniciar sesión en su punto de entrada. Verificar dos negocios, recarga, dos pestañas, restablecimiento y regreso de sesión. Registrar cero solicitudes de producto en el recorrido local. [NEG-DEMO](../QA/Negocios.md#casos) · [Matriz demo](117-browser-demo-mode-plan.md#3-matriz-de-destinos-y-operaciones).

### 6.2 Finanzas personales

Entrada **/finances-personal?tab=…**. General es inicial. El ámbito propio se abre primero. Sólo super_admin dispone del selector de propietario. Ubicarlo junto al título en escritorio y debajo en móvil. Mantener el selector de sección móvil y una sola consulta por pestaña. **Ver todos los movimientos** copia los filtros de General a Movimientos, vuelve a página 1 y enfoca el panel. [Pantalla](../../nodia-client/src/modules/finances/pages/PersonalFinance/PersonalFinance.tsx) · [Plan Client](24-personal-finance-client-plan.md).

| Vista y controles | Cambio editorial | Comprobación funcional |
| --- | --- | --- |
| **General.** Filtros y período civil, ingresos/egresos/neto, conteos de estado, saldo de obligaciones, últimos movimientos y desgloses por categoría y grupo. | Alinear las cifras de las tarjetas y filas. En móvil, ordenar totales, movimientos y desgloses. | Cotejar agregados del ámbito y de todas las páginas. Confirmados y pendientes aparecen según su estado. Un movimiento de una categoría en varios grupos sólo suma una vez al total global. Distinguir cero, vacío y error. |
| **Movimientos.** Filtros, tabla/tarjetas, alta y edición, confirmaciones de actividad y eliminación. | Dar prioridad a descripción e importe, con dirección, categoría, fecha y estado junto a ellos. Usar una columna móvil y dar ancho completo a la acción principal. | Conservar filtros por sección, actividad y paginación. El importe en CLP sigue entero. Recibido/pagado entra al agregado según la dirección. Probar fallo de lectura, guardado y recarga. |
| **Préstamos y deudas.** Tabla/tarjetas, alta/edición, registro de pago desde la obligación y confirmaciones de actividad y eliminación protegida. | Mostrar saldo y dirección antes de los metadatos, con acción de registro junto al saldo. Hacer visible el efecto del borrado en su confirmación. | Conservar el movimiento de origen, dirección de los pagos y saldo histórico. Probar sobrepago, archivo con historia preservada y rechazo al borrar un origen protegido. |
| **Categorías** y **Grupos de categorías.** Listados, filtros, altas/ediciones, asociación múltiple y confirmaciones de actividad o eliminación cuando corresponden. | Mostrar nombre, dirección y estado en filas compactas. En el editor, usar etiquetas legibles y espacio flexible para los miembros y selecciones múltiples. | Cotejar IDs, asociaciones y actividad, con el propietario elegido en cada consulta. Cancelar o fallar una escritura conserva los vínculos anteriores. |

La demo reutiliza las cinco vistas con almacenamiento local. El selector administrativo requiere sesión. Validar pago, saldo, concurrencia y sobrepago en dos pestañas con el mismo perfil local. Recargar y comparar filtros y registros sin llamadas a la API. [Contratos](22-personal-finance-contracts.md) · [QA FIN y FIN-DEMO](../QA/Finanzas.md#casos).

### 6.3 Reservas

Entrada **/reservations?property=…&tab=…**, con **demoProperty** en demo. La cabecera reúne selección/alta de alojamiento y **Nueva reserva**. Agenda es inicial. Caja recoge General y Gastos y abre Cobros y devoluciones. El menú administrativo abre Gastos e Historial según disponibilidad. En móvil, colocar selector de alojamiento antes del selector de sección y conservar visibles todos los accesos. Cambiar de alojamiento limpia la selección anterior y mantiene el ámbito del destino. [Pantalla](../../nodia-client/src/modules/rentals/pages/RentalReservations/RentalReservations.tsx) · [Workspace](../../nodia-client/src/modules/rentals/components/RentalWorkspace/RentalWorkspace.tsx) · [Plan de Reservas](36-reservations-redesign-proposal.md).

| Vista y controles | Cambio editorial | Comprobación funcional |
| --- | --- | --- |
| **Agenda.** Agenda/Mes/Semana, período, leyenda y vista previa, detalle, preparación y alta desde intervalo. Panel de bloqueos con alta/edición. | Aplicar reglas finas a la cuadrícula sin restar legibilidad a eventos o selección. Alinear período, fecha y acciones. En móvil, contener el scroll y hacer alcanzables los controles por teclado y tacto. | Comparar Agenda, Semana y Mes en la misma ventana. Mantener la ocupación desde entrada hasta antes de la noche de salida, horarios, zona del alojamiento y bloqueos. El borrador conserva las fechas de origen. |
| **Reservas.** Filtros, tabla/tarjetas y asistente de alta/edición con Estadía, Huésped y Acuerdo. Ficha con horario, saldo, huésped, política congelada y referencia. Diálogos de confirmación, inicio, cierre y cancelación con cálculo previo. | Encabezar con intervalo, estado y saldo. Mantener el paso y los avisos de disponibilidad visibles con teclado abierto. Adaptar el detalle y las acciones en una columna móvil. | El borrador y el abono conservan sus efectos propios. Confirmar comprueba disponibilidad, abono y acuerdo. Inicio/cierre usan su ventana. Cancelar muestra el cálculo, libera ocupación al confirmar y mantiene recuperable la ficha de origen. |
| **Preparación.** Listado, diálogo de recambio, horarios previstos/efectivos y aprobación de transición del mismo día. | Representar salida y entrada juntas para comparar horas. Mostrar estado y acción de aprobación junto al aviso contextual. | Comprobar plan, aprobación, horarios y limpieza efectiva al iniciar estadía. Conservar borrador y alojamiento en el diálogo ante fallo. |
| **Caja / General y Gastos.** Período e indicadores, listado de gastos, diálogos de alta/edición, pagar y anular. Modal de Cobros y devoluciones por alojamiento o reserva, alta de pago, devolución y anulación. Acceso a auditoría desde Historial. | Diferenciar cobrado, saldo, devolución y gasto con rótulos y alineación. Poner la reserva o filtro antes del importe en el diálogo. Dar a la auditoría una lista cronológica, legible y localmente desplazable. | Cotejar fecha efectiva, saldo y canal, liquidación neta de plataforma, gasto pendiente/pagado y recibo de cada intención. Probar rechazo, reintento y respuesta perdida sin duplicar efectos. |
| **Colaboradores.** Tabla/tarjetas, modal de alta/edición y confirmación de actividad/revocación. | Agrupar identidad, permisos y acción. Envolver capacidades en móvil con etiquetas accesibles. | Cotejar alcance por alojamiento y actor. El visitante conserva la vista bloqueada y el acceso a Iniciar sesión. |
| **Configuración.** Datos de casa, zona horaria, valores iniciales, políticas de cancelación y actividad. Modales de propiedad y política, y confirmaciones de actividad. | Separar casa, valores iniciales y políticas en paneles. Apilar en móvil y mantener visible el alojamiento en las confirmaciones. | Aplicar los valores iniciales a las operaciones futuras según contrato. Conservar acuerdos, política histórica, actividad y referencias de los registros existentes. |

La demo conserva alojamientos, agenda, reservas, bloqueos, preparación y caja en IndexedDB. El canal de plataforma en los registros manuales identifica su procedencia. Colaborar con usuarios reales y sincronizar con terceros requieren sesión. Validar dos pestañas en conflicto, ocupación civil, abono y recarga del alojamiento sin tráfico de producto. [Contratos](28-rental-reservations-contracts.md) · [Plan Client](30-rental-reservations-client-plan.md) · [QA ARR y ARR-DEMO](../QA/Arriendos.md#casos).

### 6.4 Criterios de salida

- Diferenciar primera carga, reconsulta, vacío, error y mutación en cada superficie. Usar Boneyard para contenido informativo sin datos, progreso discreto con datos presentes y bloqueo de controles afectados. Mostrar error traducido con reintento y conservar campos, archivos, filtros y foco cuando se rechaza un guardado.
- Recorrer 320, 390, 768 y 1440 px, ES y EN, claro y oscuro. Verificar teclado, tacto, Escape, retorno de foco, zoom y teclado virtual. Revisar paginado, scroll local y áreas seguras. Conservar filtros, página y texto del formulario al cambiar de ancho.
- Ejecutar NEG-01–31 y NEG-EC para las entradas descritas, FIN-01–07 y ARR-01–08, más los casos demo. Usar una cuenta super_admin y entidades sintéticas diferenciadas en laboratorio. En OCR, aplicar la matriz IA a las combinaciones ejecutadas y distinguir transporte sintético de inferencia real. [QA Negocios](../QA/Negocios.md#casos) · [Ejecución y matriz IA](../QA/README.md).
- Registrar ruta, ámbito, ancho, tema, estado, resultado y evidencia por caso. Verificar las fichas de conocimiento de las superficies afectadas y registrar el impacto de presentación según su estándar. Acreditar autoridad, integridad e idempotencia con sus pruebas de servidor. [Contexto NodiaAI](../nodia-ai/knowledge/README.md).

<a id="nodia-base-productos"></a>

## 7. Nodia base — NodiaAI, Nodia Teacher y Nodia CV

Inventario de `b86e489b7`. Los tres productos adoptan el tema editorial del
prototipo de Nodia. En oscuro, carbón, texto marfil y acento frío. En claro,
papel, texto tinta y un acento equivalente en contraste. Titulares condensados
para identificar la pantalla, tipografía de lectura para datos y formularios,
retícula estable y filetes finos entre regiones. Color, icono y texto conservan
el significado de cada estado. Aplicar el tema al shell, overlays y
componentes de presentación. Los documentos, gráficos, código, imágenes,
propuestas y PDF conservan su contenido, semántica y proporciones.

Las rutas, guardas y alias se verifican en el
[router de Client](../../nodia-client/src/routes/index.tsx). Aplicar el
[plan de demo](117-browser-demo-mode-plan.md) y la
[guía de QA](../QA/README.md). Las variantes clara y oscura cubren ES y EN,
escritorio, móvil, teclado y texto ampliado. Para la aceptación visual usar
historial y trabajos de laboratorio preexistentes o fixtures controlados.
El contador esperado es cero despachos a proveedores en los recorridos de
presentación, recarga, reintento de lectura y navegación. Los casos de
inferencia de las suites quedan como referencia contractual de paridad.

### 7.1. NodiaAI

Entrada canónica `/nodia-ai`, alias histórico `/tools/nodia-ai` y
selección de conversación por `?chat=<id>`. Separar las variantes de sesión
autorizada, lectura compartida, chat sin abrir y visitante. Las fuentes son
[ChatPage](../../nodia-client/src/modules/nodiaAi/pages/NodiaAI/NodiaAI.tsx),
[catálogo de demo](../../nodia-client/src/routes/demoPolicy.ts),
[ficha de NodiaAI](../nodia-ai/knowledge/nodia-ai/README.md) y
[diseño de revisión de propuestas](../features/nodia-ai/proposal-review-presentation.md).
La presentación conserva el [contrato de proveedor](ai-provider-feature-contract.md)
y los modos [Agentic y API key](90-agentic-api-only-web-retirement.md).

| Superficie comprobada | Escritorio y móvil | Comportamiento y aceptación |
| --- | --- | --- |
| Cabecera, bienvenida y chat vacío | Cabecera con título condensado y «Nuevo chat» junto a sus acciones. La bienvenida ocupa la columna de lectura sin tapar información de acceso. En móvil, título en una línea si cabe y botón nombrado para abrir «Conversaciones». | Abrir la ruta, una conversación y un enlace con ID inválido. Conservar destino, identidad, estados de acceso, carga y reintento. La vista compartida mantiene su indicación y controles de solo lectura. |
| Historial y menú de conversación | Carril plegable con filas separadas por filetes, selección visible y búsqueda encima de los filtros. En móvil, usar el drawer existente con cuerpo desplazable y cabecera fija. Renombrado y confirmaciones de organización muestran nombre y acción exacta en un diálogo breve. | Verificar búsqueda, filtros de conversaciones propias o autorizadas, fijadas y archivo. Mantener la identidad al renombrar, fijar, archivar o restaurar. Cerrar el drawer o el diálogo devuelve el foco y conserva el término, filtros, chat abierto y borrador. |
| Conversación y paginación anterior | Columna de lectura con ancho moderado, bloques Markdown y márgenes regulares. Tratar código, tablas y adjuntos con desplazamiento local. En móvil, mensajes con ancho flexible y composición accesible con teclado virtual abierto. | Conservar el ancla al cargar mensajes anteriores y al plegar historial. Seguir al final sólo cuando ya correspondía. Reabrir mantiene orden y recibos. Distinguir primer acceso, error recuperable, reconsulta, chat vacío y lectura compartida. |
| Composer y selector de IA | Composer fijo a su región con franja separada para conexión, modo, modelo e intensidad. En escritorio los controles se leen de izquierda a derecha. En móvil, distribuir los campos dentro del selector anclado al composer, con ancho limitado al viewport. «Enviar mensaje» y «Detener» conservan nombres y posición reconocible. | Aplicar la tupla exacta `connection_id` / `mode` / `model_id` / `effort_id`. Conservar Agentic y API key, catálogo dinámico, aplicación manual del selector, permisos, selección explícita y motivo de bloqueo. Cancelar devuelve selección, borrador y foco. Los valores ausentes anuncian «Sin asignar» según el campo, y los resultados de elegibilidad mantienen su fuente. |
| Selector anclado y drawer de preferencias | Configuración del chat en el popover del composer, con resumen de selección aplicada, campos y acciones diferenciados. Preferencias en su drawer derecho, con lista, editor y revisión de propuesta. En móvil, popover dentro del viewport y drawer con ancho disponible, cuerpo desplazable y área segura. | Verificar apertura por intención, edición y cancelación. El popover conserva el disparador y devuelve foco al cerrar. Las cargas fallidas conservan el editor y permiten reintento local. La transición entre historial y preferencias conserva el contexto de conversación. |
| Adjuntos y voz | Adjuntos como filas compactas con nombre, estado y acciones individuales. Reproductor, dictado y estados de grabación en la región de composición. En móvil, nombres largos se ajustan y los controles respetan áreas táctiles. | Mantener borrador y adjuntos al abrir y cerrar paneles. Verificar formatos o tamaños inválidos, progreso, cancelación, permisos, controles deshabilitados y error de carga con evidencia controlada. |
| Actividad, informes, artefactos y propuestas | Aplicar la retícula a subtítulos, metadatos y grupos plegables. Propuesta con estado, revisión y fechas verificadas, vista previa técnica y acción de confirmación propia. Los resultados y artefactos se leen en la secuencia del mensaje. En móvil, tablas o bloques técnicos se desplazan dentro de su región. | Conservar IDs, hashes, fuente, alcance, estado, fecha y diferencia entre propuesta y recibo de efecto. Expansión y cierre preservan editor, posición y borrador. Conservar autoridad, confirmación de la revisión exacta, recuperación e idempotencia. Las ventas y reportes conservan su política de solo lectura incluso al reabrir una propuesta histórica. |
| Interacción segura y recuperación | El modal seguro mantiene el formulario aislado, un encabezado de alcance y el estado vigente. Procesando, cancelando, completado, fallido e incierto se distinguen por texto y posición, con reintento de consulta junto al aviso. | Ejercitar bloqueo, pérdida de permiso y recuperación con fixtures. Cada acción conserva el turno, la revisión, el resultado remoto y el cierre local originales. Los secretos permanecen bajo los controles actuales. |
| Vista visitante | Composición del chat como fondo inerte y aviso central visible con «Iniciar sesión». En móvil, mensaje y CTA antes del área de composición decorativa. | El único acceso de chat conduce al Login con retorno válido. `AI-DEMO-01` registra cero tráfico privado, streams, adjuntos y llamadas de proveedor. |

Aceptar con [AI-DEMO-01 y AI-12](../QA/nodiaAI.md#casos). En chat de prueba
con historial largo, verificar apertura, plegado, carga de anteriores,
transcript inmóvil al inspeccionar un mensaje antiguo, regreso al final
cuando proceda y borrador intacto al volver de un drawer. Revisar las
presentaciones de salidas, propuestas y recuperación de AI-01, AI-06 a AI-11
y AI-14 a AI-15 con registros controlados y capturas en ambos temas.

### 7.2. Nodia Teacher

Entradas `/nodia-teacher`, `/nodia-teacher/new` y
`/nodia-teacher/:sessionId`. `/nodia-teacher/downloads` sirve la
[biblioteca PWA](../../nodia-client/nodia-teacher/downloads.html) cuando el
entorno admite su entrada. La raíz ofrece **Mis planes de estudio**,
**Calendario de estudio** y **Tarjetas**. En modo demo, las rutas de
generación muestran el acceso bloqueado y las dos pestañas manuales
conservan el almacenamiento local.
[Guía de Teacher](106-nodia-teacher-guided-ux-redesign.md) ·
[Calendario](111-teacher-study-calendar-plan.md) ·
[Tarjetas](112-teacher-flashcards-plan.md) ·
[Fichas de Estudios](../nodia-ai/knowledge/studies/README.md) ·
[QA de Teacher](../QA/nodiaTeacher.md#casos).

| Superficie comprobada | Escritorio y móvil | Comportamiento y aceptación |
| --- | --- | --- |
| Mis planes, retomar y acciones de plan | Cabecera común y pestañas subrayadas. Planes en filas de lectura con tema, estado y continuación visible. En móvil, estado y acción bajo el nombre, menú separado y sin depender del hover. | Preservar listado, paginación, estado, enlaces y revisión activa. Retomar llega a la unidad, intento o cursor guardado. Mantener accesible la biblioteca de descargas en entornos compatibles. |
| Nuevo estudio y salida de borrador | Tres pasos con encabezado estable, «Qué quieres aprender», «Cómo quieres organizarte» y «Revisar y preparar». Columna de lectura y acciones abajo. En móvil, presentar paso actual y controles en el orden del formulario. Diálogo de salida con edición, guardar y salida según el estado. | Volver y continuar conservan formulario, validaciones y foco en el encabezado de paso. Error o estado incierto conserva entradas y opción de recuperación. Avanzar y retroceder acreditan cero despachos. |
| Preparación, propuesta, material y revisión | Jerarquía separada para objetivo, selector disponible, organización, propuesta y versiones. Usar filetes para unidades y capítulos y una barra final para acciones existentes. En móvil, revisión, campos y acciones apilados. Conservar los diálogos o confirmaciones de edición y nueva versión. | Preservar borrador de conversación, ámbito de curso, propuesta exacta, selección, estado de trabajo y aceptación explícita. Historial y versiones conservan identidad. Plegar la conversación de preparación mantiene sus mensajes y borrador. |
| Curso, diagnóstico, lección, práctica y evaluación | Índice del curso junto a una columna de lectura. Material con títulos, código, visuales y anclas de fragmento. Pregunta, navegación, resultado y refuerzo en regiones sucesivas. En móvil, índice y controles antes del contenido, ancho legible y regreso al encabezado correspondiente. Confirmaciones de archivo, asistencia y diagnóstico conservan contexto visible. | Preservar puntuación exacta, evidencia, restricciones de asistencia y evaluación, notas pendientes y respuestas parciales. Recuperar el intento con el mismo cursor y las mismas soluciones reservadas. El control de ayuda muestra su efecto previo a confirmar. |
| Drawer del espacio adaptativo y aclaraciones | Panel derecho con Mis fuentes, Evidencia y diagnóstico, Repasar, Actividades, Conceptos y Aclaraciones. Citas y referencias con jerarquía propia. En móvil, ancho completo y navegación por secciones sobre el contenido. Mantener la vista de aclaración por tópico y fragmento. | Carga diferida por intención, reintento local, foco y borradores retenidos al cambiar de sección o plegar. Descartar resultados de aperturas obsoletas al cambiar sesión. Preservar cita y revisión exactas, propiedad, permisos y restricciones durante evaluación. |
| Calendario y categorías | En escritorio, listado y tablero de jornadas con avance visible. En móvil, jornadas como bloques verticales y filtros con etiqueta. Drawers de creación, importación, categorías, edición de plan y día o actividad. El diálogo para activar, desactivar o eliminar conserva la identidad del calendario. Duplicar sigue disponible en demo desde su acción propia. | Separar pegar, revisar y aplicar JSON. Durante error mantener texto y selección. Preservar fecha o día numerado, duplicados independientes, filtro de estado y avance derivado de actividades. Repetir guardado y recarga en demo y sesión. |
| Biblioteca de tarjetas | Árbol de sets, mazos, «Sin set» y «General» junto al contenido seleccionado en escritorio. En móvil, selector y acciones de colección antes de las tarjetas. Separar selección, expansión y acciones de fila. Drawers de set, mazo, creación, edición, lectura, importación, generación desde apuntes y regeneración donde corresponda. Diálogo de baja identifica set, mazo o tarjeta. | Mantener pertenencia, filtros, resultados y selección. Importación de mazo o set conserva validación y vista previa hasta confirmación. Baja aplica sólo al recurso y sus descendientes según contrato. Conserva General. Demo permite manuales e imagen local y mantiene las acciones generativas detrás de sesión. |
| Repaso y lectura descargada | Cara de pregunta y de respuesta centradas en un ancho de lectura. Colocar controles de revelar y calificar en el orden actual. Biblioteca offline de filas, visor con punto de lectura y aviso de estado. Conflicto de sincronización con los dos puntos claramente identificados. | Ejercitar teclado y toque sin duplicar calificación. Verificar lectura de la versión descargada, reconexión y elección del cursor. Conservar ámbito privado, permisos y estado offline. |

Aceptar con TEA-DEMO-01 a 03 y TEA-01, 02, 06, 08, 11 a 13 y 17 en la
[suite de Teacher](../QA/nodiaTeacher.md#casos). Revisar visualmente resultados
y revisiones ya preparados para TEA-03 a 05, 07, 09, 10 y 14 a 16.
Mantener las reglas de recuperación de [lectura offline](../nodia-ai/knowledge/studies/features/offline-reading-progress.md)
y las de [importación y pertenencia](../nodia-ai/knowledge/studies/features/flashcard-sets.md).

### 7.3. Nodia CV

Entradas `/nodia-cv` y `/cv/:token`. La raíz agrupa **Perfiles**,
**Generar CV** y **CV guardados**. En móvil se conserva la navegación por
selector de sección. Distinguir el editor autenticado, las operaciones de
demo local y el lector público por enlace. El tema editorial de Nodia y la
plantilla PDF **Editorial** son niveles independientes de diseño.
[Plan113](113-nodia-cv-implementation-plan.md) ·
[Guía visual de CV](../features/nodia-cv/ui-design.md) ·
[Ficha Nodia CV](../nodia-ai/knowledge/nodia-cv/README.md) ·
[QA de CV](../QA/nodiaCV.md#casos).

| Superficie comprobada | Escritorio y móvil | Comportamiento y aceptación |
| --- | --- | --- |
| Perfiles, alta, duplicado y baja | Listado con nombre, estado y acciones alineadas. En móvil, fila o tarjeta con etiqueta y botones visibles. Formularios con títulos de sección y eje común para etiquetas. La confirmación de baja identifica el perfil exacto. | Mantener modo lista/editor, copia independiente, retorno al disparador y errores de revisión con el borrador intacto. Mantener estado vacío y recuperación de carga. |
| Editor de perfil ES/EN | Pestañas de idioma sobre el formulario. Separar datos de contacto, resumen y bloques reordenables tipográficamente. Mantener navegación de secciones, control integrado de bandera, prefijo y número y los campos largos. En móvil, una columna y acciones accesibles sobre el área segura. | Conservar campos comunes, texto por idioma, orden, fechas, proyectos, referencias, teléfono y WhatsApp por idioma. Confirmar retirada de idioma y conservar entradas al cancelar. Verificar validación y guardar un cambio por intención. |
| Generar CV y selector IA | Diferenciar CV general y CV para oferta. Preparación y análisis en una columna y vista previa en otra cuando haya espacio. En móvil, selección de perfil, oferta, idioma y estado antes de la revisión. Reusar el selector de IA y mostrar elegibilidad y motivo junto a su control. | Preservar perfil, idiomas disponibles, texto de oferta y tupla exacta. Presentar estados de preparación, rechazo, trabajo incierto y recuperación. La demo mantiene CV general local y muestra el aviso y acceso a sesión para oferta por IA. |
| Revisión de requisitos, tecnología y edición | Análisis con Requisitos y Tecnologías, evidencia enlazada al documento y visor con detalle. Diálogos de evidencia y tecnologías muestran fuente, estado y acción. Editor Markdown conserva acceso y vista previa. En Editar con IA, comparar original y candidato en columnas y apilar con encabezados en móvil. | Preservar selección y resaltado sincronizados, «Para estudiar», citas exactas, base de revisión, aplicación explícita y «Conservar original». Mantener borradores ES/EN, estados pendientes y recuperación desde la revisión exacta. |
| PDF, plantillas, guardado y documentos de postulación | Visor de PDF con propios controles de página, zoom y salida. Separar estado de verificación, texto extraído y plantilla de la interfaz exterior. Selector de Profesional, Clásica, Compacta, Editorial o Contemporánea. Diálogo de nombre al guardar, diálogo de salida con borrador y controles de documentos de postulación existentes. En móvil, visor ajustado y controles que no tapan el documento. | La revisión, evidencia ATS, plantilla, idioma y bytes descargados conservan correspondencia. Cambiar idioma o plantilla conserva el flujo de verificación y las huellas previstas. Guardado repetido respeta la identidad de la versión y conserva el enlace de retorno. |
| CV guardados y detalle | Tabla de versiones en escritorio y presentación estrecha de los mismos datos y acciones. Detalle con visor, selector de idioma y plantilla, lápiz de nombre, acciones de descargar, duplicar, editar y gestionar publicación según permisos. Diálogos para renombrar, duplicar, eliminar, publicar, despublicar y sincronizar identifican la versión. | Mantener foco y posición al volver a la biblioteca, versiones históricas y nombre disponible. La sincronización conserva identidad y revisión esperadas. El enlace, los archivos verificados y sus permisos permanecen vinculados a la publicación correspondiente. Revisar publicación, cambio de idioma, retirada de enlace y acceso ajeno según el entorno aislado. |
| CV público | Franja de lectura propia con idioma, apariencia, controles de texto y descarga. Retícula de documento con secciones ordenadas, contacto copiable y enlaces accesibles. En móvil, barra compacta y lectura fluida con preferencias persistidas. | Conservar token y `default-language`, temas y fondos elegidos por el visitante, jerarquía y estilos del documento y permisos de lectura y descarga. Verificar enlaces públicos, correo y teléfono, contacto opcional por idioma y estado de enlace no disponible. |

Aceptar con CV-DEMO-01 a 05, CV-01, 02, 05, 07 a 17 y CV-19 a 23.1 en
la [suite de CV](../QA/nodiaCV.md#casos), usando trabajos y borradores
preparados para las comprobaciones de evidencia, edición y recuperación.
Cotejar CV-03, 04, 06, 18, 18.1 y 21 contra registros existentes al revisar
sus pantallas. Verificar que revisar, reabrir, editar presentación, alternar
tema y descargar los mismos artefactos conserva identidad, permisos y
huellas según cada caso.

Registrar el impacto de presentación de los tres productos conforme al
[estándar de contexto funcional](../nodia-ai/knowledge/README.md). Los
contratos, acciones y capacidades documentados en las fichas siguen siendo
la fuente para la aceptación.

<a id="validacion-y-continuidad"></a>

## 8. Validación y publicación por fase

### 8.1 Preparación y evidencia

| Dimensión | Comprobación |
| --- | --- |
| Entorno y datos | Registrar SHA de base y candidato, build real, origen, navegador, plataforma, usuario o condición de visitante, tamaño, tema, idioma y nivel de zoom. En DB usar visitante, dos orígenes y carpetas de laboratorio. En base seguir la cuenta única `super_admin` de [QA](../QA/README.md#ejecución). Cubrir demo y permisos con sus fixtures y contextos autorizados. |
| Casos visuales y de interacción | Para cada ruta y overlay, documentar primera vista, abierta/seleccionada, carga inicial, refetch con datos, vacío, error, pendiente, confirmación, cierre y recuperación que apliquen. Comparar antes/después con el mismo dato, modelo, estado y tamaño. Incluir textos largos, nombres repetidos y ausencia de campos opcionales. |
| Responsive | Cubrir 320 y 390 px en móvil, 768 px en tablet, 900 y 1200 px para cambios de layout y 1440 px en escritorio. Probar a ambos lados de los breakpoints tocados. Validar 200 % de zoom, reflow, superposición con teclado y barras del sistema. Registrar limitaciones de dispositivo. |
| Accesibilidad | Ejecutar teclado de inicio a fin, ancla de scroll, foco al abrir/cerrar capas, Escape, flechas en pestañas/listas, nombres accesibles y contraste en claro y oscuro. Probar con un lector de pantalla las superficies representativas y usar revisión automatizada como complemento. Verificar movimiento reducido, alto contraste y texto largo traducido. |
| Persistencia | Guardar un borrador, simular fallo conocido y recuperar. Probar recarga, historial, cambio de dimensiones, permisos y cierre de sesión según el contrato. En DB comparar documento, geometría, revisión y exportación portable antes/después. En Client cotejar payload, ruta, ID, permisos, y número de solicitudes y efectos observados. |
| Rendimiento | Medir como indica [plan37](37-web-performance-implementation-plan.md) y [DESIGN10](../../nodia-client/DESIGN.md#10-rendimiento-y-estabilidad-en-móvil-y-escritorio). Comparar arranque frío/cálido, ruta y perfil, fuentes, tamaño de artefacto, estabilidad visual, apertura de editores por intención y respuesta a gestos. Mantener lazy loading, recuperación y estados de foco. Acreditar paridad mediante recorridos medidos y comparables. |
| Evidencia duradera | Registrar por fila ruta, configuración y acción exactas, resultado esperado y observado, limitación y siguiente pendiente. Guardar capturas y salidas transitorias en `.tmp/` u `output/`. Si hace falta un recibo duradero, usar texto en `docs/evidence/` y enlazarlo desde el plan o el QA. Guardar capturas de referencia en la ubicación de evidencia autorizada, fuera de Git. |

### 8.2 Verificación técnica en cada PR de implementación

En la aplicación afectada, instalar desde el lockfile con Node del workflow.
Seguir la configuración y los scripts de `package.json` del corte de
implementación.

| Cambio | Comprobaciones mínimas |
| --- | --- |
| Nodia DB | En `nodia-db` ejecutar `npm ci --install-links`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` y `npm run test:build`. Recorrer los casos aplicables de [QA Nodia DB](../QA/nodiaDB.md). |
| Tema compartido | Validar los comandos de DB y Client. Revisar exportaciones del paquete compartido, artefacto y tema/idioma en ambos orígenes. Confirmar que los artefactos respectivos conservan sus límites. |
| Nodia base | En `nodia-client` ejecutar `npm ci --install-links`, `npm run typecheck`, `npm run lint`, `npm test` y `npm run build`. Repetir casos de Core y la suite del producto afectado. Agregar pruebas de regresión focalizadas cuando falte cobertura de una regla o interacción en riesgo. |
| NodiaAI o flujos asistidos | Comparar el recorrido visual equivalente con Codex. Conservar el proveedor, modo, modelo y esfuerzo exactos. Para pruebas funcionales marcadas IA, seguir la [matriz de QA](../QA/README.md#matriz-de-ia) y los controles de [plan91](91-ai-provider-onboarding-verification.md). Mantener la distinción entre revisión de UI, configuración e inferencia. |

Clasificar impacto en conocimiento siguiendo el
[estándar de fichas](../nodia-ai/knowledge/README.md). El plan cambia color,
tipografía, estructura visual y distribución responsive. Las operaciones,
conceptos, permisos, contratos y semántica de los resultados siguen sus fichas
aprobadas. Registrar la evaluación visual en la ficha existente al implementar
cada bloque. Si el cambio toca un concepto, operación o interpretación,
actualizar la especificación y su ficha antes de modificar ese comportamiento.

### 8.3 Integración y reversión

1. Partir de `development` al día. Abrir un PR por etapa o bloque
   verificable, indicar rutas y estados recorridos, y vincular el recibo local.
   Integrar tras CI verde en el commit revisado y verificación del alcance.
2. Probar el artefacto de Nodia DB en un entorno de vista previa con datos
   sintéticos y permisos por origen. Probar el artefacto de Nodia base en el
   entorno aislado de QA con sus suites. Para una publicación autorizada usar
   los carriles de artefacto existentes y verificar los dominios y el hash
   asociados al despliegue. [Plan120](120-nodia-db-migration-plan.md)
   · [CI/CD de Nodia](99-production-deployment-and-cicd-plan.md).
3. Preparar reversión del punto de activación del tema o del PR de superficie.
   Conservar compatibilidad de datos, IDs de preset, versiones de PWA y rutas
   con el artefacto anterior. Verificar la reapertura de documentos de DB,
   borradores de Client y preferencias después de aplicar y retirar el piloto.
4. Actualizar este plan y el [núcleo de pendientes](TODO.md) con el último
   bloque confirmado, recibo y siguiente acción real. Registrar cambios
   operativos en [progreso](00-progress.md). Cambiar `DESIGN.md` cuando
   el patrón ya tenga verificación por producto.

### 8.4 Checklist de continuidad

- [ ] Capturar y verificar línea base de Nodia DB con el recorrido de la
  sección 4 y datos desechables.
- [ ] Integrar tokens piloto y composición de Nodia DB. Acreditar los dos
  consumidores de preferencias y la reversión.
- [ ] Cerrar los recorridos de editor, archivos, persistencia, offline y
  accesibilidad de Nodia DB.
- [ ] Aplicar el tema en shell, Inicio, autenticación y Core de Nodia base.
- [ ] Migrar Negocios, Finanzas y Reservas por conjunto de pestañas y overlays.
- [ ] Migrar NodiaAI, Teacher y CV manteniendo sus contratos de acceso y
  comportamiento.
- [ ] Completar QA transversal, actualizar el sistema de diseño y dejar el
  recibo de cierre por producto.

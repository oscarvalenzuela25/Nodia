# StyleDesign de Nodia

Toda tarea de frontend parte de esta guía y de las reglas de la aplicación que
renderiza la interfaz. [Casos de estudio de Portafolio](https://portfolio.nodia-tools.cv/)
marca la dirección editorial. El [Plan 124](docs/mvp/124-nodia-db-editorial-ui.md)
y su [piloto en Nodia DB](docs/evidence/nodia-db-editorial-dense-canvas-20261223.md)
muestran cómo adaptarla a un producto de trabajo. El
[Plan 125](docs/mvp/125-nodia-client-editorial-ui.md) ordena la adopción en
Client. La fase de Ecommerce queda aplazada y se aplica el
[contrato visual de la vitrina](docs/features/nodia-ecommerce/implementation/storefront-design.md)
y de su administración.

Las guías de [DB](nodia-db/StyleDesign.md),
[Client](nodia-client/StyleDesign.md) y
[UI](packages/nodia-ui-preferences/StyleDesign.md) indican cómo aplicar esta
referencia en cada destino.

## Preparar la intervención

1. Abrir la ruta y sus variantes desde la acción habitual del producto.
   Identificar la tarea principal, la jerarquía, la densidad, las capas
   y los estados con el contenido real de la superficie.
2. Junto a la interfaz vigente, revisar Casos de estudio al mismo ancho,
   tema e idioma. Usar como referencia su título condensado, su retícula
   asimétrica, sus divisores finos y su forma de alternar etiqueta, dato
   y acción. La referencia de las dos especificaciones corresponde al
   commit de Portafolio `989c8a7`.
3. Revisar los componentes, tokens y contratos vigentes. Aplicar
   [frontend-quality](nodia-client/skills/frontend-quality/SKILL.md) y,
   según el alcance, [create-component](nodia-client/skills/create-component/SKILL.md),
   [frontend-design](nodia-client/skills/frontend-design/SKILL.md),
   [responsive-design](nodia-client/skills/responsive-design/SKILL.md)
   y [accesibilidad](nodia-client/skills/accessibility/SKILL.md).

## Composición y tema

| Decisión | Cómo aplicarla |
| --- | --- |
| Jerarquía | Alinear título, dato inicial y acción por su borde común. Usar la zona de mayor ancho para la tarea frecuente y el espacio secundario para acciones de apoyo. Un fondo de trabajo continuo y divisores de 1 px bastan para agrupar la mayoría de las secciones. |
| Tipografía editorial | Barlow Semi Condensed 600 en títulos e IBM Plex Sans 400/500/600 en cuerpo y acciones donde se active la tipografía editorial. Usar el ámbito [compartido](packages/nodia-ui-preferences/src/theme/typography.ts) y la escala del producto. Aplicar fuentes locales con fallback de métricas compatibles. Mantener marca, código y documentos en sus familias propias. |
| Paleta | Resolver fondo, panel, texto, divisor, selección, foco y estados desde el preset y el modo activos. Usar `primary.contrastText` sobre el acento y reservar los colores semánticos para su estado. Añadir texto, icono o forma cuando el color comunique una diferencia. |
| Controles | Usar las variantes del tema MUI. Los controles y superficies del inventario editorial tienen radio de 0. Los diálogos usan un borde fino del tema. La esquina corta de 0,15 rem de Portafolio sigue siendo una referencia para elementos decorativos. Usar iconos Material Outlined alineados con su etiqueta. Reservar elevación para capas y controles flotantes. |
| Datos densos | Alinear importes y conteos comparables con cifras tabulares. Mantener etiquetas y nombres completos consultables al recortar. Usar separadores, espacio y columnas para guiar la lectura de las tablas. |
| Contenido y movimiento | Incluir texto, imágenes y adornos cuando orienten, expliquen o permitan actuar. Dar prioridad al contenido y al estado de la interfaz. Mantener dimensiones al interactuar y respetar la preferencia de movimiento reducido. |

## Tema MUI y paquete compartido

1. En cada frontend MUI, crear una guía local que enlace esta referencia y
   documente el punto de composición del tema y su alcance. Enlazarla desde
   el AGENTS de la aplicación. Hacerlo al incorporar el proyecto o al abrir
   su adopción editorial.
2. Consumir la [fábrica MUI y los controles de
   @nodia/ui-preferences](packages/nodia-ui-preferences/README.md). Definir
   los estilos comunes por componente MUI en el tema según el
   [inventario editorial](packages/nodia-ui-preferences/StyleDesign.md#inventario-mui-editorial).
   Usar las variantes semánticas de MUI y reservar los estilos del módulo
   para layout y necesidades del recorrido.
3. Activar la configuración editorial en la aplicación o superficie que
   adopta el diseño con `createNodiaTheme` y la opción `{ editorial: true }`.
   DB la usa en su tema. Client la adopta por bloques del Plan 125. Incluir
   portales de menús y diálogos al comprobar el alcance de la configuración.
4. Compartir en UI las piezas que tengan un contrato reutilizable entre
   aplicaciones. El paquete mantiene presentación, tema, tokens y la API
   común de cada control. La aplicación conecta sus traducciones, estado y
   acciones de producto.
5. Ante un cambio compartido, reinstalar el paquete conforme a los lockfiles
   y verificar DB y Client. Comparar estilos computados, variantes, estados,
   teclado y tamaños en las superficies donde se usan.

En Nodia DB y Client la barra superior protege los disparadores de idioma
y paleta, sus menús, opciones y muestras, y el interruptor de modo.
Conservar su ubicación, orden, aspecto, tamaño, foco y persistencia en
cada host. Verificar que cambiar paleta conserva modo y que cambiar
modo conserva paleta. El idioma pertenece a cada origen y se comparten
paleta y modo según el [ADR-131](docs/architecture/decisions/ADR-131-nodia-db-standalone-browser-editor.md).

## Controles y estados

- **Formularios.** Mostrar etiqueta persistente y asociar ayuda y error.
  Alinear iconos y adornos. Conservar los valores y el borrador cuando falle
  el guardado. Mantener el tamaño de los controles al mostrar progreso.
- **Botones y listas.** Dar prioridad a una acción por contexto. Usar
  la variante rellena para la acción principal, contorno para la secundaria
  y texto para la terciaria, según el contrato del producto. Conservar la
  forma funcional de botones de icono, interruptores, asas y conectores.
  Usar nombres accesibles, distinguir selección, foco, bloqueo y espera y
  conservar los IDs al filtrar o paginar. Respetar los objetivos táctiles de
  cada producto y comprobar 44 px donde apliquen.
- **Capas.** Alinear título, contenido y acciones. Dar al cuerpo el
  desplazamiento principal de la capa. En diálogos modales y drawers
  temporales, probar foco inicial, contención y devolución al cerrar.
  Escape cierra primero la capa superior. Si desaparece el disparador,
  llevar el foco a un destino lógico. Un panel persistente convive con
  el contenido y conserva su operabilidad.
- **Carga y recuperación.** Mantener el contenido disponible al
  revalidar. Mostrar vacío y error como estados distintos. Ofrecer
  reintento según el contrato. Cerrar formularios al confirmar el
  guardado y emitir el feedback traducido que corresponda.
- **Pantallas estrechas.** Respetar los breakpoints y áreas seguras
  de la aplicación. En Client, `PageContent` aporta el padding exterior.
  Comprobar reflujo, teclado virtual y acceso al último campo y a
  las acciones sin scroll horizontal de la página. Aplicar
  [las reglas responsive de Client](nodia-client/DESIGN.md#94-espaciado-dinámico-y-prohibición-de-doble-padding)
  en sus consumidores.

## Verificar y dejar evidencia

- Comparar base y candidata con los mismos datos. Cubrir móvil y
  escritorio, claro y oscuro, ES/EN donde corresponda y al menos el
  preset habitual y otro al tocar tokens. Probar nombres extensos,
  estado activo y error, zoom y reflujo según la superficie.
- Recorrer las acciones afectadas con teclado y tacto o puntero.
  Revisar el nombre accesible, el foco visible y su retorno, y el
  orden de lectura. Cotejar como mínimo 4,5:1 en texto normal y
  3:1 en texto grande y componentes gráficos necesarios sobre su
  fondo efectivo. En una capa con scroll, revisar sus extremos.
- Medir el render cuando cambien rutas, capas, listas o superficies
  densas. Usar el mismo perfil y la misma interacción, distinguir
  frío y caliente, y registrar el coste junto al resultado.
  Aplicar [DESIGN §10](nodia-client/DESIGN.md#10-rendimiento-y-estabilidad-en-móvil-y-escritorio)
  en Client. Para cambios del lienzo DB, repetir pan, zoom y selección
  con 100 y 500 tablas según el [Plan 124](docs/mvp/124-nodia-db-editorial-ui.md#db-lienzo).
  Conservar geometría, relaciones y datos en recorridos afectados.
- Usar la [suite de QA del producto](docs/QA/README.md) en las
  entradas normales. Registrar build o SHA, ruta, tema, ancho,
  estado, resultado y limitaciones verificadas. Conservar las
  capturas y trazas nuevas en `output/` o `.tmp/`, con resultados
  textuales duraderos en [evidencia](docs/evidence/README.md).

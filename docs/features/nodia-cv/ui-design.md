# Nodia CV — diseño de interfaz

La [sección 8](#8-idiomas-edición-y-cv-público) describe los controles
vigentes cuando se gestionan idiomas o se abre un CV guardado.

**Estado: en revisión.** Propuesta del 2026-11-24, hora de Santiago.
El [plan de implementación](../../mvp/113-nodia-cv-implementation-plan.md)
define los contratos, la secuencia y la verificación por entrega. Esta guía
describe las pantallas a partir de la maqueta revisada en la conversación.
Los registros y resultados de ejemplo pertenecen a las pruebas.
El [primer recorrido real](../../mvp/113-nodia-cv-implementation-plan.md#interfaz-de-perfiles-cv-02)
usa tabla nativa en escritorio, tarjetas en móvil y un editor modal amplio.
[CV-04](../../mvp/113-nodia-cv-implementation-plan.md#13-pantalla-de-generación-y-revisión-cv-04--2026-11-24) implementa la oferta, el selector, la matriz de requisitos y la vista previa del contenido. [CV-05](../../mvp/113-nodia-cv-implementation-plan.md#14-pdf-verificado-y-cv-guardados-cv-05--2026-11-24) añade PDF verificado, descarga y versiones guardadas.

## 1. Navegación y composición

- Entrada **Nodia CV** en `/nodia-cv` con
  [GuardStrict](../../../nodia-client/src/routes/GuardStrict.tsx). Publicar en el
  [selector de rutas](../../../nodia-client/src/routes/navigationOptions.ts) al
  integrar el destino funcional. Las asignaciones se realizan mediante
  [Módulos](../../../nodia-client/src/modules/generalSettings/pages/Modules/CONTRACT.md)
  y administración de usuarios. El grupo de navegación cumple el
  [ADR092](../../architecture/decisions/ADR-092-stable-module-navigation-routes.md).
- El visitante con demo activa usa la misma ruta con el contexto
  local de [generación en modo demo](#8-generación-local-en-modo-demo).
- Cabecera compacta con título **Nodia CV**, con la tipografía y el
  degradado de producto compartidos con **Nodia IA** y **Nodia Teacher**.
  Las pestañas son **Perfiles**, **Generar CV** y **CV guardados**. La
  entrada inicial abre **Perfiles**.
  Una selección controla las pestañas, sus paneles y la navegación adaptable.
  Si a 320 px las etiquetas dejan de caber con objetivos de 44 px, usar un
  `SelectSingleInput` rotulado en `xs` y conservar las pestañas desde `sm`.
- Montar en `BaseLayout`. Usar el fondo, la tipografía, superficies, radios y
  colores semánticos del tema de Nodia. `PageContent` aporta 16 px verticales y
  16/24/32 px laterales en `xs`/`sm`/`md+`. Separar paneles con 24 px verticales
  y 16 px horizontales. Los interiores conservan de 12 a 16 px en móvil.
- Reutilizar la navegación inferior y la reserva de safe area del shell.
  La aplicación sigue desplazable con el teclado en pantalla. La etiqueta,
  el error y el control enfocado quedan a la vista. El área de la vista
  previa puede contener su propio desplazamiento cuando el documento lo requiere.

| Vista | Espacio suficiente | Pantalla estrecha |
| --- | --- | --- |
| Perfiles | Lista compacta a la izquierda y editor del seleccionado a la derecha | Selector o lista, editor y acciones en orden vertical |
| Generar CV | Preparación y requisitos a la izquierda, vista previa a la derecha | Preparación, requisitos y vista previa en ese orden, con acceso directo a la vista previa al quedar lista |
| CV guardados | Tabla de registros con acciones por versión | Tarjetas de registro en `xs` con el mismo orden, paginado y acciones |

Medir el ancho que queda con el menú lateral abierto y cerrado. Aun en `md`
apilar cuando la composición de dos paneles recorte los campos o el documento.
Mantener una sola instancia por editor, formulario o lector y una sola consulta
por conjunto de datos. Conservar selección, ediciones y scroll durante el cambio
de ancho. Seguir [DESIGN §9–10](../../../nodia-client/DESIGN.md#9-lineamientos-y-reglas-estrictas-para-dispositivos-móviles-mobile-first-guidelines).

## 2. Perfiles

1. Mostrar **Nuevo perfil** y un vacío explicativo cuando se obtiene una lista
   vacía. Un error de carga conserva su propio mensaje y acción **Reintentar**.
2. En el editor, agrupar identificación y títulos, contacto y enlaces, resumen
   profesional, habilidades, experiencia, proyectos, formación,
   certificaciones e idiomas conforme al plan. Las secciones adicionales son
   opcionales. Las etiquetas identifican los campos aun cuando tienen valor.
   Formar el currículo con contenido presente y autorizado por la persona.
   Cada campo tiene un icono de ayuda contextual en español e inglés,
   disponible al pasar el puntero, recibir foco o tocarlo. La ayuda explica
   qué escribir y conserva visibles las etiquetas y mensajes de validación.
3. Mostrar experiencia y proyectos en tarjetas repetibles. Mantener una acción
   de agregar por grupo y el nombre de la fila editable visible en su cabecera.
   Dar nombre accesible a las acciones de quitar, por ejemplo **Quitar
   experiencia en [empresa]**. Al agregar, enfocar el primer campo de la
   nueva tarjeta. Al quitar una fila local, devolver el foco a una fila vecina
   o a la acción de agregar cuando quede vacío.
4. Usar React Hook Form con Zod y `useFieldArray`. El
   [editor de jornadas](../../../nodia-client/src/modules/teacher/components/StudyCalendar/CalendarDayEditor.tsx)
   ya aplica este patrón. Separar la clave interna de la tarjeta del ID
   persistido y validar el contrato en el límite. Los valores y errores
   acompañan a la tarjeta al agregar, quitar o reordenar registros.
5. Mantener el corte de las fechas que conoce la persona, por ejemplo mes y
   año en experiencia o año en formación. El
   [DateInput compartido](../../../nodia-client/src/components/inputs/DateInput/DateInput.tsx)
   es de fecha civil completa. Si el contrato de CV admite otras precisiones,
   componer controles para esa precisión con textos localizados. Validar
   orden del período y coherencia de trabajo actual con su fecha fin.
6. **Guardar perfil** habilita su uso para generar. Tras confirmar el guardado,
   conservar el ID elegido y reflejar la revisión de Server. Ante error de
   validación, llevar al primer campo inválido y conservar los campos
   restantes. Un conflicto de revisión ofrece recuperar la revisión actual
   con aviso y preserva la edición pendiente para revisión.
7. **Referencias laborales** admite contactos repetibles. Cada contacto
   requiere su nombre y teléfono y admite un cargo o relación opcional.
   **Incluir en el CV general** empieza desmarcado. Al activarlo, los datos
   de ese contacto aparecen en la vista previa y en el PDF del CV general.
8. Conservar el separador entre ítems de una misma sección. El último ítem
   cede la separación a la regla superior de la siguiente sección.
9. Junto a la etiqueta de **Stack principal**, **GitHub**, **Portafolio**
   y **Tecnologías** de cada experiencia o proyecto, mostrar un interruptor
   activo al inicio y un botón de ayuda. Al desactivar un campo, su valor
   queda visible y el input se bloquea. Al reactivar, se permite editar
   el mismo valor. Revisar alineación con las etiquetas vecinas en móvil
   y escritorio.

### 2.1 Duplicar y eliminar

- Mostrar **Duplicar perfil** en el detalle de un registro guardado. Cargar su
  detalle autorizado, abrir el modo de creación con los campos precargados y
  sugerir un nombre editable. Enfocar el nombre. El bloque con datos
  precargados es un borrador hasta pulsar **Guardar perfil**. **Cancelar**
  vuelve al origen y devuelve el foco al control que inició la acción.
- Respetar la identidad y los permisos del nuevo perfil. Después de guardar,
  escoger la copia por el ID real devuelto. Al editar sus trabajos o
  tecnologías, la otra ficha conserva sus propios datos. El nombre sirve
  para mostrar y encontrar registros.
- **Eliminar perfil** está en el detalle de un registro guardado. Al
  confirmar, mostrar el nombre guardado y explicar que las versiones
  archivadas de CV se pueden abrir desde **CV guardados**. El plan define
  la relación entre la eliminación y un borrador abierto.
- Tras eliminar un perfil activo, ofrecer explícitamente otro perfil válido
  para selección. Con cero perfiles, volver al vacío de Perfiles y
  deshabilitar **Generar borrador**. La acción **Nuevo perfil** recibe el
  foco cuando desaparece el último registro.

### 2.2 Contenido de LinkedIn

Perfiles incorpora un icono de LinkedIn junto a Editar, Duplicar y Eliminar.
Abre un modal compacto con **Titular** y **Acerca de**. La barra superior
agrupa las pestañas de idioma, el menú para agregar o quitar variantes y la
acción de traducción en cuentas autorizadas. Quitar una variante con
contenido abre la confirmación de retiro.

A partir de 900 px, la edición ocupa la columna izquierda. A la derecha,
una sola tarjeta reúne el titular, el resumen y la copia por campo. Ambas
columnas comparten el desplazamiento del cuerpo. En móvil, **Editar / Vista
previa** alterna las dos superficies sobre el mismo borrador. La barra de
idiomas y las acciones de guardado quedan al alcance durante la lectura.
**Enlace de Acerca de** se despliega en el editor y se incorpora al texto
copiable cuando está habilitado.

El editor manual está disponible en cuenta y demo. En cuenta,
**Generar con IA** aparece junto a cada campo como acción secundaria.
En ese diálogo, el prompt se puede redimensionar, **Generar** queda junto
a **Resultado** y **Guardar** aplica el resultado editable al borrador. El
diálogo permanece bloqueado durante la generación. Al terminar, vuelven
los controles y aparece **Generar de nuevo** junto al resultado.

**Traducir al inglés** o **Traducir al español** toma el idioma de origen
de la pestaña activa. El primer uso abre la selección de IA. Si el idioma
de destino tiene contenido, se confirma antes de traducir. Desde el envío
hasta aplicar el resultado se bloquean el editor y el cierre. Después se
abre la pestaña traducida para revisarla y guardar.
[Diseño elegido y contrato](../../mvp/123-nodia-cv-linkedin-content-plan.md#6-ajuste-visual-del-editor--2026-12-19) ·
[QA](../../QA/nodiaCV.md#contenido-de-linkedin) ·
[Maqueta histórica de V1 a V3](linkedin-mockup.html).

## 3. Generar CV

**Generar CV** con sesión usa el divisor de las pestañas como separación del
contenido. **Preparar borrador** y **Vista previa del contenido** se abren con
su título y el espaciado de columna. La captura anterior mostraba una segunda
línea bajo las pestañas porque ambas columnas tenían el borde superior de
`cvWorkspaceSection`. En Chromium local, con sesión de prueba y a 1440 px en
oscuro y 390 px en claro, se verificó el paso de 1 px a 0 px en ambas columnas
y la edición de la oferta. El divisor de pestañas de escritorio mide 1 px.
El ajuste visual carece de impacto en capacidades y contratos de NodiaAI.

### 3.1 Preparación y requisitos

- Debajo de **Preparar borrador** y encima de **Perfil**, elegir el tipo de
  CV con el control **CV general / CV para oferta**. **CV general** es el modo
  inicial. El perfil y el idioma se comparten. El formulario conserva la
  oferta y la selección de IA al alternar de modo.
- **CV general** abre la vista previa al seleccionar un perfil guardado.
  Nodia compone el documento con el contenido de esa revisión, omite las
  secciones vacías y localiza los encabezados y el formato de fecha.
  La preparación funciona sin una conexión de IA. La vista previa, las
  plantillas, el PDF verificado, la descarga y el guardado usan el flujo de CV.
- **CV para oferta** muestra **Manual / JSON** debajo de **Perfil**, alineado
  a la derecha. **Manual** es el formato inicial y muestra **Cargo de la
  oferta**, **Empresa** y **Oferta de trabajo**. Al alternar el formato se
  conservan los datos ingresados en cada uno. Con un CV generado pendiente de
  guardado, el cambio de formato usa la confirmación de salida del borrador.
  El idioma del CV es independiente del idioma de interfaz.
- **JSON** muestra un `TextInput` multilínea para pegar el objeto y **Copiar
  formato** para obtener la plantilla vacía. Un solo `.json` puede adjuntarse
  por arrastre o con **Elegir archivo**. El panel muestra el nombre, el progreso
  de lectura y el resultado de validación. Ofrece **Cambiar archivo** y **Quitar
  archivo**, también disponibles por teclado.
- El texto que contiene caracteres distintos de espacios tiene prioridad aunque
  sea inválido. Mientras exista, se bloquean el selector y el arrastre de archivos.
  El adjunto queda en espera y vuelve a ser la fuente activa al borrar el texto.
  La ayuda del campo y el panel del adjunto presentan los errores junto a la fuente
  correspondiente. **Generar borrador** exige una entrada activa válida, un perfil
  guardado y la selección de IA aplicable. [Contrato de entrada JSON](../../mvp/113-nodia-cv-implementation-plan.md#36-entrada-manual-o-json-para-ofertas).
- Sin perfil guardado, el selector de perfil y **Generar borrador** quedan
  deshabilitados. Indicar **Crea y guarda un perfil para generar el
  borrador** y dejar **Crear perfil** accesible. La oferta se puede pegar
  antes de guardar el perfil. Mantener ese texto al volver de Perfiles.
- Tras generar, presentar los requisitos obligatorios y deseables con
  evidencia vinculada o revisión pendiente. Identificar el trabajo,
  proyecto o habilidad que respalda el requisito. **Revisar** permite
  proponer o confirmar evidencia conforme al plan. Tras guardar un aporte
  o confirmar evidencia seleccionada, mostrar **Confirmada por ti** como
  estado del requisito. Confirmar sin evidencia conserva el estado del análisis.
- Agrupar por importancia y mantener Requisitos y Tecnologías junto a la
  vista previa. Puntero, foco y selección enlazan una fila con los ítems
  correspondientes del CV. Un toque permite localizar la vista previa en
  pantalla estrecha. Cuando falta evidencia, indicar la brecha junto al
  documento.
- Tecnologías distingue coincidencias, otras del perfil y sugeridas por
  confirmar. Al marcar una casilla se abre **Elegir destino**. Se puede
  elegir el **Stack principal** activo o un área de competencias del perfil.
  Confirmar prepara la selección. **Aplicar al borrador** la muestra en
  **Habilidades técnicas** o en el área elegida. Cuando faltan destinos,
  se deshabilitan las nuevas selecciones y se permite desmarcar las previas.
  **Añadir tecnología** pide fuente, uso y destino para un nombre nuevo.
- Ocultar la vista previa, los requisitos y las acciones de versión cuando
  cambien el perfil, su revisión, la oferta, el idioma o la selección.
  Usar IDs de perfil y trabajo más la identidad exacta de la solicitud
  para ignorar respuestas tardías. Mantener la oferta y la edición del
  formulario frente a un fallo recuperable.

### 3.2 Selector de IA

- Adaptar la presentación de
  [ComposerSelection](../../../nodia-client/src/modules/nodiaAi/components/ComposerSelection/ComposerSelection.tsx).
  El botón texto de 44 px muestra modelo y modo en dos líneas, con
  chevrón que indica si está abierto. Mostrar el nombre completo de manera
  accesible aun cuando la línea visual use elipsis.
- Abrir un Popover MUI anclado arriba e izquierda del botón, con margen de
  16 px al viewport. La referencia actual limita ancho a
  `min(36rem, calc(100vw - 32px))` y alto a `min(50dvh, 28rem)`. Permitir
  scroll local con pista transparente y verificar foco con altura reducida.
  Cabecera **Configuración de IA**, línea **IA aplicada** con modelo, conexión,
  modo e intensidad cuando corresponda y botón accesible de cierre.
- Cuatro controles de 44 px con forma de pastilla, en orden **Conexión**,
  **Modo**, **Modelo** e **Intensidad**. Una fila en escritorio con espacio
  suficiente y dos columnas en móvil. Conservar los labels accesibles aunque
  se oculten visualmente. Usar `SelectSingleInput` y opciones provistas por
  el contrato. Expresar falta de modelo o intensidad como estado explícito.
- Distinguir tupla aplicada de edición del selector. Aplicar cambios
  habilita la selección definida por Server. Pendiente, inválida, ocupada o
  con edición sin aplicar bloquea **Generar borrador**. Una respuesta de
  elegibilidad anterior queda asociada a su tupla. El contrato del módulo
  conserva la identidad de conexión, modo, modelo e intensidad. Una
  selección compatible puede tener su primera ejecución desde el botón de
  generación. La disponibilidad del catálogo y la ejecución se verifican
  por separado.
- **Cancelar** recupera la edición de la tupla aplicada. Escape o clic
  exterior sigue el comportamiento del Popover correspondiente. Cierre
  explícito y confirmación satisfactoria devuelven el foco al disparador.
  Error de aplicación mantiene abierto el panel con la edición y un
  reintento explícito. Deshabilitar controles mientras se confirma.
- Mantener pruebas del compositor existente al extraer una presentación
  compartida. Cada producto conserva su contrato de catálogo, elegibilidad,
  aplicación y estado. Evitar cargar UI de chat en la ruta de CV.

### 3.3 Estado del trabajo

Mostrar vacío inicial con la acción que habilita el recorrido. Pedir una
decisión al salir o reemplazar un CV para oferta sin guardar, una copia
abierta o un CV general cuya plantilla se haya elegido. **Seguir editando**
conserva el trabajo y recibe el foco. **Guardar borrador** prepara y comprueba el
PDF de la plantilla elegida y guarda la versión. Continuar solo al
confirmar el guardado. **Descartar** limpia la vista local del borrador.
Al salir después de guardar o descartar se limpian el formulario, la
vista previa y los requisitos. **Limpiar campos** junto a **Preparar
borrador** restablece los insumos y usa la misma confirmación si hay un
borrador sin guardar. La reapertura de versiones ocurre desde
**CV guardados**.

Durante la preparación, mostrar el estado junto al botón y bloquear
doble envío también en el handler. Una referencia de otra visita se
consulta al iniciar una solicitud para evitar reenvíos. Su oferta y
borrador permanecen fuera del formulario activo. Una solicitud terminada
permite generar con los insumos actuales. La incertidumbre de la misma
intención conserva su clave. **Consultar estado** actualiza su recibo y
**Cambiar modelo** abre la configuración de IA con la oferta intacta.

### 3.4 Editar con IA

- Abrir **Editar con IA** desde una vista previa lista. Mostrar modelo,
  modo e intensidad de la selección aplicada y admitir una instrucción
  junto a ejemplos del alcance de selección, orden y énfasis.
- Mantener el borrador actual, su análisis y su PDF mientras se prepara
  la propuesta. Conservar el texto ante fallo y consultar el recibo
  de la generación incierta antes de ofrecer un nuevo envío.
- Comparar lo que cambió en el contenido o el orden. **Aplicar cambios**
  exige la revisión base que vio la persona. **Conservar original** vuelve
  al borrador activo. Tras aplicar, la vista previa y el PDF corresponden
  a la nueva revisión. Guardar archiva sólo la revisión elegida.
- Al abrir una copia desde **CV guardados**, presentar el contenido
  archivado y la plantilla de esa versión. La persona aplica una
  selección de IA y pide el cambio desde la copia. Los requisitos y
  la evidencia disponibles acompañan al contenido. Una oferta sin
  texto archivado conserva ese estado.

## 4. Vista previa y comprobaciones ATS

- Panel **Vista previa** con estado del borrador y selector de plantilla
  al comienzo. En móvil, preparar, leer y guardar quedan antes del
  contenido estructurado para evitar recorrer todo un CV largo.
  Mostrar las opciones del selector según el plan. Mantener una columna
  documental con el contacto dentro del cuerpo y jerarquía legible.
  Agrupar empresa, cargo y período en la vista de contenido y en el PDF.
  Cambiar de plantilla conserva el contenido y permite preparar y comprobar
  otro PDF del mismo borrador.
- La vista estructurada queda debajo de los controles con texto
  seleccionable. El **Resumen profesional** se edita en Perfiles.
  En el orden inicial lo sigue **Habilidades técnicas** en la vista y en el PDF.
  La vista del PDF usa las plantillas a partir de la revisión.
- **Ver PDF** carga y comprueba los bytes por intención. **Texto extraído**
  muestra la lectura devuelta por Server del PDF exacto. Vincularla a la misma identidad de documento y plantilla que
  se muestra y descarga. El texto de la vista HTML se puede mostrar como
  representación local con una etiqueta que indique ese origen. Usar
  componentes React y texto seguro para contenido de oferta, perfil y modelo.
- La comprobación de lectura comunica la legibilidad del archivo y
  ofrece el texto con encabezados, contacto, cargos, fechas y habilidades
  presentes. Los requisitos de la oferta tienen su propio panel.
  Si falla la extracción o falta evidencia externa, mostrar
  **No verificado** o el error correspondiente al caso. El estado de lectura
  local y la evidencia por importador son distintos. El piloto público
  OneATS aporta evidencia de los dos PDF sintéticos que se cargaron. Los filtros de
  selección de una empresa quedan fuera del control del panel.
- El estado de revisión y guardado sale del plan. **Guardar versión** es una
  acción explícita y conserva la identidad exacta aprobada. Preparar,
  escoger plantilla, alternar lectura o abrir versión son pasos de revisión.
  El éxito muestra el registro en **CV guardados**. Un fallo conserva la
  selección, la vista previa y el contexto del borrador.
- Cargar el lector o el archivo privado por intención, con un mensaje visible
  de carga y un reintento local. Liberar object URLs al cerrar o reemplazar el
  documento. Revocar también al cambiar sesión, perfil o versión y ante una
  denegación de acceso de Server. Evitar URLs persistentes o datos privados
  en caché del navegador fuera del alcance que admite el plan.

### 4.1 Plantillas y documentos de postulación

- El selector de PDF empieza en Profesional para un CV nuevo y también
  ofrece Clásica, Compacta, Editorial y Contemporánea. La revisión,
  extracción y guardado identifican la plantilla elegida.
- Las cinco plantillas presentan una columna en A4 con nombre, cargos
  y contacto centrados. El segundo cargo incluido va junto al primero,
  separado por ` - `. Los enlaces de contacto breves comparten línea
  cuando caben y cada uno conserva su destino.
- Experiencia reúne cargo, empresa y período. Los meses se escriben
  como `MM/AAAA` y el período vigente muestra **Actualidad** o
  **Present** según el idioma. Cuando solo se conoce un extremo, se
  muestra con su etiqueta. La fecha pasa debajo del cargo cuando el
  ancho disponible impide compartir el renglón.
- El stack principal, las competencias por área y las tecnologías de
  empleos y proyectos aparecen en líneas de texto separadas por comas
  con ajuste al ancho. Los logros y las contribuciones usan viñetas.
  Habilidades técnicas sigue al resumen y Competencias por área va
  después de Experiencia y Proyectos en el orden inicial. Se preservan
  el orden explícito de la revisión y los campos incluidos.
- El PDF de **CV general** y sus copias editables admite hasta 12 páginas
  en cualquiera de las plantillas. El render aplica un máximo de 384
  bloques, 24.000 unidades de texto y 256 KiB. Si el documento excede esos
  límites, la vista muestra un aviso para revisar su extensión. **CV para
  oferta** admite hasta cuatro páginas y cada carta admite una página.
- **Documentos de la postulación** distingue **Carta de presentación**
  y **Carta de recomendación**. La primera ofrece un borrador editable a
  partir de la oferta y el CV revisado. Para recomendación se puede
  seleccionar un PDF recibido y descargarlo aparte o escribir un
  borrador identificado para revisión y firma de la persona que recomienda.
  Cada PDF se descarga por separado desde el editor abierto.

### 4.2 Plantilla Profesional

Profesional usa página A4 de una columna, tipografía serif y nombre y
contacto centrados. Los encabezados van en mayúscula con una línea
inferior. En experiencia, el cargo y la organización identifican la
entrada. El orden visual coincide con la lectura del PDF. Clásica usa
tipografía sans y líneas bajo los encabezados. Compacta reduce márgenes
y separación. Editorial combina titulares serif con reglas cálidas.
Contemporánea usa acentos azules y barras junto a los encabezados. Los
títulos de sección mantienen el idioma del CV.

El selector conserva el formato elegido en la revisión y muestra todas
sus opciones al ajustar el ancho de pantalla. Al editar una copia,
el selector muestra la plantilla de la versión de origen. El archivo
guardado conserva la plantilla y los bytes de la revisión original.
[Plan113 §27](../../mvp/113-nodia-cv-implementation-plan.md#27-plantilla-profesional-predeterminada--2026-11-28).

### 4.3 Enlaces del PDF

En **Perfiles**, la URL de verificación se guarda en la certificación
correspondiente. Una referencia en **Secciones adicionales** admite un
DOI escrito como identificador o enlace de `doi.org`. Si se incluye
ese contenido en el CV, un lector de PDF compatible permite abrir la
fuente al pulsar el nombre de la certificación o el DOI. Preparar el
PDF conserva la selección de contenido y plantilla.
[Plan113 §28](../../mvp/113-nodia-cv-implementation-plan.md#28-enlaces-a-publicaciones-y-certificaciones--2026-11-28).

## 5. CV guardados y confirmaciones

- Reutilizar [MobileRecordCard](../../../nodia-client/src/components/MobileRecordCard/MobileRecordCard.tsx)
  en `xs` y el patrón de tabla de DESIGN §9.6 desde `sm`, con scroll
  horizontal dentro del contenedor y paginado fuera. Identificar cada versión
  por cargo o título, número de versión, perfil, idioma y plantilla con
  la metadata disponible del contrato. Envolver identificadores y nombres
  largos. Compartir consulta, selección y acciones entre representaciones.
- **Abrir vista previa** recupera el snapshot exacto, incluso cuando se
  eliminó su perfil de origen. Mostrar los requisitos y su evidencia de
  solo lectura cuando la versión contenga el análisis. Las versiones
  históricas sin análisis siguen mostrando el contenido y el PDF y
  comunican esa ausencia. **Editar una copia** abre una copia temporal en
  **Generar CV** con el foco en esa pestaña. **Eliminar CV** identifica
  cargo, versión y perfil en la confirmación. Dos versiones con igual cargo se distinguen
  por su versión y operan con IDs diferentes. Tras confirmar la eliminación
  de la versión abierta, cerrar esa vista y actualizar el listado.
- Usar [ConfirmDialog](../../../nodia-client/src/components/ConfirmDialog/ConfirmDialog.tsx)
  para ambos borrados, con el patrón destructivo de DESIGN §9.6 en la acción
  de origen. El componente compartido cierra desde **Cancelar** o **Cerrar**
  y mantiene su política de Escape y clic exterior.
  Si se necesita color destructivo específico dentro del diálogo, exponerlo
  como variante optativa y verificar consumidores actuales.
- **Cancelar** conserva el registro sin petición y devuelve el foco al
  iniciador. Durante la escritura, bloquear confirmaciones duplicadas.
  Fallar conserva diálogo, destino y campos con error y reintento. Confirmar
  con éxito devuelve el foco al vecino por ID o a la acción del estado vacío.
  Si se elimina el último registro de una página posterior, cargar la
  anterior una vez confirmado.

## 6. Estados y verificación

- MUI y Emotion con los componentes de Nodia. Texto de interfaz, mensajes,
  accesibilidad y toasts en ES/EN. Usar i18next, TanStack Query y Axios según
  [las reglas de Client](../../../nodia-client/AGENTS.md). Un responsable emite
  cada Sileo y, en errores, usa el mensaje permitido del servidor o un
  fallback traducido. El Alert contextual conserva el detalle y reintento.
- Carga inicial informativa con Boneyard. Controles con estado deshabilitado
  o loading durante la petición. Refetch y mutaciones con datos conservan
  registros y borradores, con progreso suave. Mantener un solo árbol
  interactivo y errores asociados a sus campos. Al salir por cambio de
  cuenta o revocación, retirar las vistas y cachés privadas de esa identidad.

| Prueba | Resultado observable |
| --- | --- |
| 320 y 390 px, 599/600 px, 768 px, 899/900 px, 1280/1440 px | Acciones visibles sin hover, objetivos de 44 px, sin cortes ni scroll horizontal del documento, mismos datos al cruzar bordes |
| Teclado, vista móvil horizontal, poco alto y 200 % de texto | Orden coherente, foco visible y recuperable, navegación y cierre por sus controles, CTA alcanzable con teclado virtual |
| ES/EN y claro/oscuro con nombres, enlaces y errores largos | Campos, chips, avisos y selector legibles. Contraste del tema y contenido completo accesible |
| Perfiles con duplicación, varias tarjetas, error y confirmación | Identidad por registro, fechas precisas, datos de la copia independientes y formularios retenidos tras fallo |
| Generación con cero perfiles, selección sucia, retardo, fallo y resultado incierto | Sin generación inválida, trabajo indeterminado recuperable, respuesta antigua fuera del editor activo |
| Primera generación con modelo compatible y navegación interna | El botón inicia el modelo e intensidad elegidos. Volver a Generar CV muestra la vista inicial. Abrir la versión guardada recupera los requisitos de esa revisión |
| Cambiar de sección o ruta con un borrador sin guardar | Seguir editando conserva vista y foco. Descartar sale y retira el borrador. Guardar solo sale después de confirmar el PDF y la versión. El error mantiene el diálogo |
| Recargar con una referencia anterior y preparar otra oferta | El botón admite iniciar una solicitud nueva con una selección válida. La comprobación no recupera la vista ni reemplaza la oferta |
| Editar con IA, comparar y guardar | Proponer cambios con una solicitud. Conservar borrador al fallar o cancelar. Aplicar la edición y comprobar el orden y hechos del PDF guardado |
| Plantillas, documento y lectura ATS | Vista y lectura verificadas contra el mismo PDF. Errores y ausencia de evidencia explícitos. Solo guardado por clic |
| Dos CV del mismo cargo, borrar perfil y borrar versión | Abrir y borrar por identidad correcta, snapshot existente recuperable y confirmaciones diferenciadas |

Tomar los criterios pertinentes de la
[matriz responsive](../../../nodia-client/skills/responsive-design/references/responsive-verification.md).
Probar validación y transiciones en la unidad que las decide y recorrer la UI
en navegador con API aislada antes del piloto. Registrar ancho, tema, idioma,
fuente de datos y pruebas de teclado, touch o dispositivo físico por separado.
Mantener capturas fuera de Git según la [política de evidencia](../../evidence/README.md).

## 7. Ajustes a la revisión y al historial

El resaltado de la evidencia dentro de la vista previa usa un borde recto e
interior. Cada párrafo conserva su propio límite aunque también se resalte el
párrafo adyacente.

Los desplegables de documentos conservan una separación al expandirse o
cerrarse. El diálogo de salida muestra la explicación en el cuerpo y las tres
acciones juntas en escritorio. En móvil se apilan a ancho completo. **Seguir
editando** recibe el foco inicial. En el detalle guardado se muestran primero el
archivo, su comprobación y sus acciones. El análisis de la oferta queda debajo.

## 8. Generación local en modo demo

**Generar CV** abre el modo **CV general** y permite elegir un perfil
local guardado. Con la lista vacía, guiar hacia **Perfiles**.
Mantener los pasos de revisar el documento y guardar una versión.
Durante la preparación o el guardado, evitar envíos repetidos.
Ante un fallo, conservar el formulario y permitir reintentar.

En el selector, **CV para oferta** queda bloqueado con un tooltip
traducido que pide iniciar sesión para usar IA. Mantener el
disparador del aviso alcanzable con puntero, teclado y toque.
La acción de Login queda separada del inicio de generación y usa
el retorno de la ruta vigente. Los controles de sesión y
proveedores permanecen fuera del árbol de la visita.

**CV guardados** muestra las versiones del navegador, con identidad
por registro y acceso al archivo guardado. Contemplar estados de
carga, vacío y error. El restablecimiento de la demo se hace desde
Inicio con el diálogo habitual.
[Alcance en Plan113](../../mvp/113-nodia-cv-implementation-plan.md#31-cv-general-en-modo-demo--2026-12-08).

## 9. Nombre y plantillas de versiones guardadas

- **Guardar versión** abre un diálogo con el nombre automático
  en el campo de texto. El mismo diálogo se abre con el nombre
  actual desde el lápiz de la fila o tarjeta en **CV guardados**.
  Si hay un conflicto de nombre, el campo conserva el valor y asocia
  el mensaje con su descripción accesible. Enter confirma el formulario
  y Escape lo cierra mientras la escritura esté disponible para cancelar.
- La vista previa carga el PDF al abrir. El grupo **Plantilla del PDF**
  mantiene las cinco opciones visibles y adapta la cantidad de columnas
  al ancho disponible. Mientras se prepara la selección se bloquea
  la descarga. Al terminar, el visor y la descarga corresponden
  a la misma opción y a los bytes verificados. El texto extraído y el
  paginado del PDF permanecen disponibles. El error de preparación
  ofrece reintento en el mismo modal.
- La tabla y las tarjetas exponen un lápiz con nombre accesible que
  identifica el CV. Al terminar un renombrado, el foco vuelve a esa acción.
  El flujo de demo utiliza sus perfiles y versiones locales.

[Plan113 §32](../../mvp/113-nodia-cv-implementation-plan.md#32-nombres-y-plantillas-en-cv-guardados--2026-12-09).

## 8. Idiomas, edición y CV público

**Perfiles.** La cabecera mantiene el nombre de la ficha y la identidad.
Cada pestaña muestra en su idioma las etiquetas, ayudas y acciones del
contenido localizado. El botón Agregar idioma se separa de las pestañas y
selecciona la nueva variante. El botón tiene 12 px libres debajo en la fila
horizontal y en la fila apilada.
Cuando hay dos idiomas, cada pestaña tiene una X.
La confirmación retira la variante del borrador y pasa el foco al idioma
restante. Guardar aplica el cambio al perfil. Los errores conservan el
formulario y el idioma activo.

El campo Teléfono agrupa la bandera, el prefijo y el número nacional en un
solo borde. El selector permite buscar por nombre de país o prefijo. Chile
(+56) encabeza la lista y queda seleccionado si el número está vacío. Un
número guardado con prefijo recupera su país. La casilla **WhatsApp en CV**
habilita WhatsApp para esa variante.
Arranca desmarcada y requiere un teléfono internacional válido.

Los proyectos nuevos empiezan En progreso. Terminado habilita Mes de término.
En progreso deja Mes de inicio a todo el ancho. Las etiquetas se muestran en
el idioma de la variante. Los estados anteriores que requieren revisión
conservan su texto y fechas hasta que la persona selecciona un estado.

**Generar CV.** CV general toma los idiomas disponibles del perfil. La vista
previa usa botones de idioma cuando hay dos. CV para oferta muestra el
selector de idioma sólo con dos variantes, con una opción de ambos. Los
PDF para el guardado corresponden a la plantilla elegida y cada idioma.

**CV guardados.** El visor indica los idiomas disponibles y permite elegir
cuál verificar y descargar. El PDF se centra en el visor y el paginador único
queda a la derecha. La X del encabezado y Escape cierran el diálogo. La barra
diferencia abrir el enlace público, sincronizar y despublicar por jerarquía,
icono y color. En el listado, **Ver CV publicado** abre el documento de la
fila en otra pestaña, en el idioma principal guardado. La acción aparece en
la columna **Acciones** de la tabla y en el menú de la tarjeta móvil cuando
la publicación está activa. Duplicar y sincronizar tienen confirmación. Tras duplicar,
se cierra el visor y el listado vuelve a la primera página con el CV nuevo.
Editar lleva a Generar CV. Una cabecera agrupa el nombre de la versión, el
selector compacto de idioma, la acción de IA cuando corresponde y el regreso
a CV guardados. Los controles pasan a otra fila si el espacio es estrecho
y ocupan todo el ancho en móvil. El modo edición muestra Markdown y una vista
previa en dos columnas donde caben, y en una en móvil. **Editar con IA**
abre la configuración debajo de la cabecera y antes de ambas columnas.
El foco pasa al título del panel y al cancelar vuelve al disparador.
Cambiar de idioma
con modificaciones pendientes ofrece guardar o descartar. Si una
sincronización concurrente retira el idioma abierto, se conserva el texto
sin guardar y se ofrece cargar la revisión vigente. El PDF registrado
conserva encabezados, listas, texto y enlaces de línea completa.
La vista Markdown admite énfasis adicional. El PDF verificado es el
archivo que se descarga. La edición con
IA de una oferta conserva su diálogo de propuesta y confirmación. En demo,
se presenta inhabilitada y se ocultan las acciones de publicación.

**CV público.** Se compararon Editorial, Dossier técnico y Perfil moderno
con un perfil sintético. Se aplica el diseño Editorial al marco aislado.
La plantilla tipográfica elegida cambia las fuentes, manteniendo la
composición del documento. En escritorio,
la hoja tiene márgenes amplios y encabezados con una columna de contenido
legible. En móvil se apila y la barra mantiene controles operables. La barra
incluye idioma condicional, selectores Nodia de fondo y tipografía, modo
claro u oscuro, ajuste de texto y descargas PDF, Markdown y texto.
El selector de fondo empieza en Bruma en un navegador nuevo. Presenta
una muestra por fondo y ofrece tantas opciones como temas tiene Nodia.
El ajuste va de 90 % a 150 % en pasos de diez
puntos. Fondo, modo y tamaño se recuerdan en ese navegador. La
descarga de PDF conserva el formato verificado de su plantilla.
Fondo y Tipografía muestran el valor seleccionado y conservan el nombre
accesible. Cada contacto tiene espacio propio. Correo y teléfono ofrecen un
botón de copia al final de su fila. El teléfono muestra también la acción de
WhatsApp si la variante publicada habilitó el número visible. Usa el mismo
enlace `wa.me` de los contactos de proveedores en Market. LinkedIn,
GitHub y portafolio abren una pestaña nueva. A 320 px, los controles y el
documento refluyen dentro de la ventana.
El estado de carga conserva el espacio del documento y
la ruta retirada muestra un mensaje propio. El documento delimita el
idioma y expone encabezados, secciones, listas y enlaces mediante HTML.

Las capturas permanecen en `output/` del worktree. Los casos se registran en
[QA de Nodia CV](../../QA/nodiaCV.md).

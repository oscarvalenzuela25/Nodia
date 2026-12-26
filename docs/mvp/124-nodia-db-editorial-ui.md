# Plan 124 — Nodia DB · diseño editorial por componente

**Estado de implementación** · Cierre técnico y visual para preparar
release. El inventario inicial se levantó sobre `development` en
`b5204b25d`. El piloto cubre la [aplicación pública de diagramas](https://db.nodia-tools.cv/).
El [plan del portal](125-nodia-client-editorial-ui.md) organiza la adopción en Client.

**Primera adopción en preview** · DB-UI-02 a DB-UI-07 cuentan con QA de
laboratorio. CI y Pages verificaron el candidato de `development`
`528804424`. Se probó Orca y se ensayó la reversión con los
paquetes de CI en un mismo origen aislado.
El cierre para el candidato de release usa QA visual en escritorio
y móvil emulado, según el alcance acordado. El presupuesto del
lienzo encuadrado y de la primera apertura de Exportar se comprueba
con el mismo fixture de 500 tablas.
[QA del piloto](../evidence/nodia-db-editorial-bases-20261222.md).
[QA de acceso, biblioteca y archivo activo](../evidence/nodia-db-editorial-access-20261223.md).
[QA del lienzo editorial](../evidence/nodia-db-editorial-canvas-20261223.md).
[QA de comandos, inspector y edición](../evidence/nodia-db-editorial-workbench-20261223.md).
[QA de formatos y trabajo sin conexión](../evidence/nodia-db-editorial-formats-20261223.md).
[QA y entrega local](../evidence/nodia-db-editorial-delivery-20261223.md).
[CI, Pages, lector de pantalla y reversión](../evidence/nodia-db-editorial-adoption-20261223.md).
[Cierre para diagramas densos](../evidence/nodia-db-editorial-dense-canvas-20261223.md).

[Referencia](#db-referencia) · [Bases y topbar](#db-bases) ·
[Controles y capas](#db-controles) · [Portada y biblioteca](#db-archivo) ·
[Lienzo y rendimiento](#db-lienzo) · [Editor y modales](#db-editor) ·
[Formatos y offline](#db-formatos) · [QA y cierre](#db-qa)

## 1. Cómo trabajar cada entrega

1. Actualizar la referencia de `origin/development`, abrir una rama aislada
   y anotar el SHA. Revisar [AGENTS de DB](../../nodia-db/AGENTS.md),
   [StyleDesign de DB](../../nodia-db/StyleDesign.md),
   [guía del paquete UI](../../packages/nodia-ui-preferences/StyleDesign.md),
   [reglas de Client](../../nodia-client/AGENTS.md#modern-web-guidance),
   [diseño y rendimiento](../../nodia-client/DESIGN.md),
   [Plan 120](120-nodia-db-migration-plan.md), [ADR-131](../architecture/decisions/ADR-131-nodia-db-standalone-browser-editor.md)
   y [QA P01–P13](../QA/nodiaDB.md). Reconciliar nombres, rutas, acciones
   visibles y límites de formato con la revisión de partida.
2. Seguir el orden de los bloques. Dentro de cada bloque implementar y revisar
   una fila por vez. Abrirla desde el control real en el build de referencia,
   identificar quién conserva su estado, aplicar el cambio en el nivel más
   pequeño y repetir la misma interacción en el candidato. Anotar el resultado
   por fila en el recibo del bloque. Reutilizar la misma acción, validación,
   traducción y fuente de datos en escritorio y móvil.
3. Cada fila hereda las pruebas de §9. Para cerrar, adjuntar comparación,
   resultado de la suite asociada y limitaciones pendientes. Si una capa abre
   otra, registrar el elemento enfocado antes de abrir, después de cerrar y
   tras una operación que retira ese elemento. Actualizar las filas si aparece
   una variante montada que falte aquí.
4. Mantener el editor autónomo en React, MUI y Emotion. Procesar localmente
   archivos, formatos, historial y permisos. La fuente de verdad de datos,
   validaciones, comandos y rutas es el contrato del editor. Cualquier cambio
   funcional requiere revisar la especificación correspondiente. Evaluar el
   [impacto de presentación](../nodia-ai/knowledge/nodia-db/features/browser-editor.md)
   por bloque según el [estándar](../nodia-ai/knowledge/README.md).

<a id="db-referencia"></a>

## 2. DB-UI-00 · referencia reproducible

Desde la raíz, en un perfil desechable y con las versiones de Node y npm
compatibles con el [manifiesto](../../nodia-db/package.json) y el lockfile,
preparar estos [datos de laboratorio](../../ops/lab/nodia-db/README.md).

```powershell
node ops/lab/nodia-db/generate-fixtures.mjs scale 100
node ops/lab/nodia-db/generate-fixtures.mjs scale 500
python ops/lab/nodia-db/generate-backup.py
python -m zipfile -t .tmp/nodia-db-fixtures/legacy-backup.zip
```

En `nodia-db/`, ejecutar `npm ci --install-links`, `npm run build`,
`npm run test:build` y `npm run preview`. Registrar la URL que devuelve Vite.
Usar un origen aislado por build. Copiar la carpeta del laboratorio a un
destino temporal por ronda. Conservar el original para repetir fallos.

- Preparar cuatro estados. Abrir portada limpia, diagrama Genérico vacío,
  diagrama con dos tablas y relación compuesta de `dialects/generic.json`
  y copia de carpeta con cámara guardada. Añadir las dos escalas de §6.
- Registrar desde las mismas acciones la portada, Crear, Mis diagramas,
  editor con selección, menú, inspector desplegado, color y campo inválido,
  DBML con error, revisión de importación, exportación y fallo de guardado.
  Incluir los dos temas con el preset Nodia, otro preset y nombres extensos.
- Comparar con «Casos de estudio» de [Portafolio](https://portfolio.nodia-tools.cv/).
  Referencia local revisada en `989c8a7`, `src/styles/home.css` y
  `src/theme/nodia-presets.json`. Verificar la jerarquía de título, retícula
  asimétrica, ritmo de divisores, controles y foco. Adjuntar una comparación
  a igual escala entre la referencia y cada patrón elegido para DB.
- Registrar en [evidencia](../evidence/README.md) los resultados en texto.
  Mantener imágenes y trazas en `output/` o `.tmp/`. Identificar capturas
  con bloque, superficie, estado, ancho, idioma, tema y revisión.

<a id="db-bases"></a>

## 3. DB-UI-01 · bases y preferencias

### 3.1. Tema y tipografía

| Pieza y fuente | Intervención | Comprobación de salida |
| --- | --- | --- |
| [Fábrica](../../packages/nodia-ui-preferences/src/theme/index.ts) y [presets](../../packages/nodia-ui-preferences/src/themes/) | Resolver con `createNodiaTheme`. Exponer variantes editoriales con activación explícita por aplicación. Mantener la llamada histórica de Client durante el piloto. Colores semánticos de cada preset para fondo, papel, texto, divisor, acción, selección y foco. | Comparar el tema resuelto en ambos consumidores antes y después. Comprobar cada preset en ambos modos, su ID, el valor por defecto y la recuperación ante un valor inválido. |
| [Arranque](../../nodia-db/src/main.tsx) y [App](../../nodia-db/src/App.tsx) | Servir localmente Barlow Semi Condensed 600 en títulos e IBM Plex Sans 400/500/600 en cuerpo y acciones. Revisar licencias, cobertura latina, símbolos y alternativa de métricas similares. Inventariar usos reales de Inter y DM Sans antes de retirar pesos. Conservar marca, monoespaciada y métricas de exportación. | Medir bytes y cambios de layout al cargar y al bloquear una fuente. Revisar tildes, eñes, cifras, nombres mixtos y signos SQL. Verificar primer pintado y recarga en frío sin destello de otro modo. |
| [Marco](../../nodia-db/src/layouts/WorkspaceLayout/) | Título de portada fluido de 44 a 72 px, sección de 22 a 30 px y diálogo de 22 a 26 px. Cuerpo de 14 a 16 px. Alinear título, texto y acción por el borde del contenido. Usar cifras tabulares para conteos y zoom. En el lienzo manda la altura real de fila y su geometría. | Revisar ascendentes, descendentes, línea base e iconos a 100 % y 200 %. El título puede envolver. El nombre completo de un dato recortado debe ser consultable con teclado y tacto. |
| Superficies y estados | Reglas de 1 px entre zonas. Reservar elevación para menús, controles flotantes y ventanas. Usar la esquina corta de los filtros de Portafolio, 0,15 rem, como referencia en controles rectangulares. Mantener la forma funcional de asas, conectores y botones circulares. | Comparar bordes colindantes, evitar líneas dobles, sombras apiladas y tarjetas anidadas. Probar selección y foco simultáneos. Cada acento debe explicar una acción, selección o estado. |

El preset Nodia de Portafolio da esta referencia de color para comparar.
Resolver los valores desde la paleta vigente. Evitar duplicarlos en estilos
locales o imponer una segunda paleta a otros presets.

| Rol | Oscuro | Claro |
| --- | --- | --- |
| Fondo | `#000000` | `#F7F9F3` |
| Panel | `#1A212B` | `#FFFFFF` |
| Acento | `#818CF8` | `#4F46E5` |

Calcular contraste sobre el color final compuesto. Exigir 4,5:1 en texto
normal, 3:1 en texto grande y límites o indicadores gráficos necesarios.
Distinguir un separador tenue del borde que identifica un input. Validar
texto sobre acento y estados de error. Para foco de teclado partir de
un contorno de 2 px con separación de 4 px. Ajustar el desplazamiento en
filas densas para conservar el contorno completo sin tapar controles vecinos.
En colores de entidad elegidos por la persona, resolver legibilidad con
texto, borde o indicador independiente del color persistido.

### 3.2. Topbar protegida · P11

Tomar como contrato [WorkspaceLayout](../../nodia-db/src/layouts/WorkspaceLayout/WorkspaceLayout.tsx),
[AppearanceControls](../../nodia-db/src/preferences/AppearanceControls.tsx)
y los [controles compartidos](../../packages/nodia-ui-preferences/src/controls/).
Congelar ubicación, tamaño, orden, iconos, espaciado, menús, ayudas,
atajos y comportamiento de los tres selectores. Aislarlos de cambios
globales de botones, radios, textos o márgenes. La pila horizontal actual
usa `spacing={{ xs: 0.5, sm: 2 }}`. Comparar rectángulos y capturas a igual
ancho y contenido, antes y después, incluyendo estados abiertos.

1. `LanguageSelector` llama a `changeLanguage`. Probar Español e Inglés
   en este orden, recarga y fallo de persistencia. El idioma es local al origen.
2. `ThemePresetSelector` llama a `changeTheme` para la paleta. Probar selección,
   previsualización, cierre y recuperación ante fallo sin cambiar el modo.
3. `ThemeModeToggle` alterna el modo con `changeMode`. Probar
   `?theme=light` y `?theme=dark`, quitar el override al alternar y comprobar
   que los demás parámetros, hash, scroll y ruta se conservan.
4. Después de los tres controles continúa el espacio de acciones de la página,
   incluido Mis diagramas cuando corresponde. Verificar foco y orden de
   tabulación, título largo, modo compacto, página sin cabecera y estado ocupado.
   Contrastar los mensajes traducidos de éxito y error.
5. Recorrer portal, DB y regreso en los hosts HTTPS. Sólo se comparten ID de
   preset y modo. Probar cookie ausente o inválida, preferencia histórica y
   almacenamiento por origen en preview. Repetir con DBML inválido y campo
   seleccionado. Comprobar cámara, identidad, foco al volver, historial y borrador.

<a id="db-controles"></a>

## 4. DB-UI-02 · controles y capas, en este orden

Resolver primero las variantes de uso común. Usar como muestras reales
Crear diagrama, Editar campo, Opciones, Buscar y Mis diagramas. Comparar
reposo, hover, foco de teclado, pulsado, seleccionado, inválido, ocupado,
deshabilitado y sólo lectura donde corresponda. Cambiar color, borde o
subrayado sin desplazar el contenido. Reservar el espacio del icono o
indicador de espera.

DB es el primer consumidor del [inventario MUI del paquete
UI](../../packages/nodia-ui-preferences/StyleDesign.md#inventario-mui-editorial).
Centralizar el radio de 0 de botones, diálogos, cajones, menús, popovers,
autocompletados, campos y alertas en los slots correspondientes del
tema. `DialogSection` y el Inspector persistente usan el token
`editorialBorderRadius`. Revisar la prioridad de estilos locales y los
portales en las rutas afectadas. Cotejar también la apariencia e
interacción de los controles de la barra superior en sus estados
cerrado y abierto.

**QA local del piloto MUI.** Sobre el build estático, con base
`f03c29618`, se revisaron 390 × 675 y 1440 × 900 en claro y oscuro.
Se midió radio de 0 px en acciones, Biblioteca, Estructura, diálogos,
menús de Archivo y Formato, autocompletado, campos e Inspector. El
borde de diálogo midió 1 px. Se probó el cierre por teclado y la
devolución del foco, la corrección de un nombre inválido y el foco
inicial en Cancelar al eliminar. Idioma y paleta conservaron 8 px en
sus disparadores y opciones y 12 px en sus capas. Se comprobó el
cambio ES/EN y se retiró el diagrama de prueba. Pasaron las 277 pruebas
de DB y la verificación de artefactos del build.

| ID · pieza | Detalle de diseño | Prueba mínima en su flujo |
| --- | --- | --- |
| 02.1 · Botones | Aplicar el radio de 0 a los botones convencionales desde el override compartido de `MuiButton`, activo en el tema editorial de DB. Usar `Button` de MUI con su variante semántica y conservar la forma funcional de los controles especializados y la barra superior. Una acción primaria por decisión. Relleno para confirmar, contorno para alternativa, texto para cancelar y color de error en la acción destructiva. Alinear alturas, indicador e iconos. En móvil la acción primaria ocupa el ancho disponible en formularios. | Verificar el radio en Crear diagrama desde portada y Biblioteca y en acciones de diálogo. Probar Tab, Shift+Tab, Espacio, Enter, toque, doble clic y fallo. Una sola ejecución. Los secundarios de formulario conservan su tipo y el nombre sigue disponible en espera. |
| 02.2 · Iconos y tooltips | Material Outlined con tamaño óptico uniforme. Centrar en objetivo de 44 px donde el patrón lo admite. Diferenciar el área de toque de la marca visible. Mantener nombres accesibles en botones sin texto y ayudas para atajos. | Abrir por foco y hover, cerrar con Escape y probar sin hover. A 320 px revisar cierre, búsqueda, fila de biblioteca y zoom. Verificar que un tooltip no oculta el siguiente objetivo. |
| 02.3 · [FormInput](../../nodia-db/src/modules/editor/components/EditorDialog/FormInputs.tsx), TextField y área de texto | Borde identificable, etiqueta visible, ayuda inmediata y error asociado. Igual inset óptico con y sin adornos. Delimitar grupos con espacio y leyenda. Respetar tamaño compacto, multilínea, campos requeridos, números y la validez por dialecto. | En Editar campo probar vacío, cero, texto largo, pegado y error tras interacción. Al enviar, llevar al campo inválido, corregir y volver a enviar. Enter en texto multilínea conserva el salto. Verificar composición IME. |
| 02.4 · Select simple y múltiple | Alinear indicador, etiqueta y selección. Permitir que el texto largo de opción envuelva. Conservar estado seleccionado mediante marca y texto. Mantener el panel visible al desplazar o redimensionar el diálogo. | Tipo de campo, herencia y columnas de índice. Teclado, opción histórica, menú sin opciones y múltiples valores en orden. Escape cierra primero la lista, luego la ventana. |
| 02.5 · [ChoiceCards](../../nodia-db/src/components/ChoiceCards/) y [DatabaseEngineIcon](../../nodia-db/src/components/DatabaseEngineIcon/) | Mantener radios dentro de fieldset y legend. Motor en retícula, destino en filas. Reservar caja para el logo local y alinear nombre, descripción e indicador. | Probar flechas, clic en la etiqueta completa y opción deshabilitada. Revisar logo en claro y oscuro, Genérico, falta de soporte de carpeta y nombre largo del destino. |
| 02.6 · FormFlag, checkbox y switch | Etiqueta pulsable, alineación de casillas y leyendas. Distinguir activado, foco y bloqueo. Respetar tipo de control según formulario. | Probar PK, nulabilidad, opciones por dialecto, cuadrícula y autosave. Confirmar que cancelar no aplica cambios pendientes y que Espacio no desplaza el lienzo. |
| 02.7 · FormColor y [TableColorPicker](../../nodia-db/src/modules/editor/components/EditorInspector/TableColorPicker.tsx) | Muestra con borde visible incluso sobre su mismo color. Entrada hexadecimal LTR en el diálogo y control nativo en Estructura. Conservar distancia a la lista contigua. | Probar color abreviado histórico, inválido y válido, vista previa, cierre, deshacer una vez y recarga. Distinguir prueba de evento de interacción real con la paleta del sistema. |
| 02.8 · [WorkspaceDialog y DialogSection](../../nodia-db/src/components/WorkspaceDialog/) | El papel de `MuiDialog` lleva radio de 0 y un borde de 1 px del tema compartido. Mantener anchos pequeño, medio y grande según uso. Encabezado con título, explicación necesaria y cierre. Desplazar el cuerpo entre reglas finas. Pie estable con acciones alcanzables y safe area. | Verificar esquinas y borde del diálogo abierto. Abrir a 320 × 568 y 390 × 675, con teclado virtual y último campo enfocado. Tabulación contenida, cierre por botón, Escape y fondo según contrato. Bajo `busy` impedir segundo envío y cierre accidental. |
| 02.9 · [EditorDialog](../../nodia-db/src/modules/editor/components/EditorDialog/EditorDialog.tsx) y confirmaciones | Reutilizar el diálogo común. Presentar error junto al formulario. Identificar objeto y consecuencia en borrados y descartes. Acción inicial segura en la variante destructiva. | Probar rechazo del comando con borrador intacto y reintento. Verificar Cancelar, Conservar borrador y confirmación explícita. Tras baja, foco en la fila vecina o acción disponible. |
| 02.10 · Drawer y panel persistente | Biblioteca a la derecha, Estructura móvil desde abajo. Mantener cabecera y pie accesibles, una sola región con scroll por lista, sin doble fondo. En escritorio el panel de Estructura convive con el lienzo. | Abrir, filtrar, desplazarse, editar y volver al disparador. Cambiar 599/600 px con teclado y panel abiertos. Una sola instancia activa, sin bloqueo de scroll residual ni dos trampas de foco. |
| 02.11 · Menú, popover, autocompletado | Alinear icono, nombre, atajo y estado. Separar grupos con regla fina. Ajustar anclaje a bordes, scroll y cambio de zoom. Preservar portal de búsqueda y relación accesible con su disparador. | Activar con teclado, avanzar por opciones y cerrar sólo la capa superior. Verificar que el fondo no recibe el gesto de cierre. Probar en primera y última fila, con y sin espacio debajo. |
| 02.12 · Mensajes y progreso | Mantener espacio inicial del bloque informativo. Al refrescar, conservar filas y mostrar progreso local. Diferenciar lista vacía, búsqueda sin coincidencias y fallo con reintento. Integrar Alert y Sileo traducido sin tapar el pie o el dock. | Fallar al guardar y al leer. Verificar anuncio comprensible, edición intacta y recuperación. Revisar mensaje largo en ambos idiomas y ausencia de avisos duplicados. |

Aplicar [diálogos y foco](../../nodia-client/skills/modern-web-guidance/guides/ui-components/dialog.md),
[menús](../../nodia-client/skills/modern-web-guidance/guides/ui-components/menu.md),
[anuncio de errores](../../nodia-client/skills/modern-web-guidance/guides/accessibility/accessible-error-announcement.md)
y [Enter e IME](../../nodia-client/skills/modern-web-guidance/guides/forms/ime-safe-enter-submit.md)
a través de los componentes existentes. Mantener scrollbars del proyecto
en cada superficie desplazable, con pista transparente, sin flechas,
indicador de 6 px redondeado y equivalente estándar.

En 02.3, [EditorialTextField](../../nodia-db/src/components/EditorialTextField.tsx)
aplica el contorno fino de Portafolio a los campos de texto y mantiene su
etiqueta al escribir. El plano de inicio del icono coincide con el inset
del texto de un campo sin icono. FormInput conserva el foco de React Hook
Form y asocia los mensajes con el control. Editar campo comparte con el
dominio la regla de tamaño por motor y admite valores históricos cuando el
usuario edita otra propiedad. Las áreas de texto de formulario crecen
hasta seis filas y desplazan el resto dentro del propio campo. La entrada
de texto para importar tiene su límite de diez filas.

En 02.4, [EditorialSelectField](../../nodia-db/src/components/EditorialSelectField.tsx)
usa el mismo borde y etiqueta que los campos de texto. Cada opción
puede envolver palabras largas y reserva espacio para la marca de
selección. Los índices y la herencia presentan nombres en el orden
de elección. La lista usa el foco y los comandos de MUI. Mientras
está abierta, sigue al disparador cuando se desplaza su contenedor
y limita su tamaño al espacio de la ventana.

En 02.5, ChoiceCards conserva la agrupación nativa con `fieldset`,
`legend` y radios. Cada etiqueta completa activa la opción y la
tarjeta muestra su foco. Los motores se distribuyen en una
retícula con espacio reservado para el distintivo y el radio.
Las alternativas de almacenamiento forman filas que permiten
envolver sus nombres y explicaciones. DatabaseEngineIcon mantiene
los SVG locales en una caja fija y usa un símbolo genérico para
motores sin marca incorporada.

En 02.6, [los controles booleanos](../../nodia-db/src/components/EditorialBooleanControls.tsx)
comparten etiqueta pulsable, borde fino y contorno de foco. Las
propiedades de un campo y la selección de tablas usan casillas.
Opciones del lienzo, guardado automático y la inclusión de NULL
usan interruptores con el indicador a la derecha. La lista de
tablas usa una fila ligera por casilla. Los controles toman Tab
y Espacio del navegador y la vista previa conserva el borrador
hasta Aplicar donde el flujo lo requiere.

En 02.7, [la muestra editorial](../../nodia-db/src/components/EditorialColorSwatch.ts)
usa borde exterior, un borde de contraste sobre la muestra y foco de
teclado. FormColor permite escribir hexadecimal de izquierda a derecha
y muestra un error junto al valor nuevo inválido. El campo vacío
recupera el color del tema. Los valores históricos se conservan al
editar otros atributos, incluidos los que el lienzo representa con
el color del tema. La paleta RGB proyecta los colores con transparencia
y el texto conserva su valor exacto. En Estructura, la vista previa
queda dentro de la muestra. El evento de confirmación aplica un
comando y Deshacer recupera el valor original.

En 02.8, WorkspaceDialog adopta los títulos condensados de Portafolio
y deja el encabezado, el cuerpo y las acciones entre reglas finas.
DialogSection conserva su agrupación y nombra cada sección con su
título cuando lo hay. El cuerpo contiene el scroll mientras que el
cierre y las acciones conservan su posición. Con zoom normal, el
modal usa el viewport visual si el teclado reduce el espacio visible
y desplaza el último campo enfocado dentro del cuerpo. Los márgenes
respetan los cuatro insets. Durante `busy` se indica el estado, se
bloquea el envío y se rechaza el cierre por icono, Escape y fondo.
El foco y su retorno siguen a cargo del diálogo de MUI.

En 02.9, EditorDialog conserva el formulario y presenta el error
junto a las acciones, incluso cuando el cuerpo está desplazado.
La confirmación compartida de borrado, corte, reemplazo y descarte
nombra la operación, el objeto y sus consecuencias. La acción
segura recibe el foco inicial y confirmar requiere activar su
botón. Al cancelar se recupera el disparador. Si la operación
quita ese control, el foco pasa al filtro o a una acción disponible.
El historial sólo registra comandos aceptados.

En 02.10, Biblioteca conserva el acceso lateral derecho y Estructura
usa una hoja inferior hasta 599 px. Desde 600 px, Estructura se acopla
junto al lienzo. La misma instancia del panel conserva búsqueda,
selección de texto, scroll y edición DBML durante el traslado. La
hoja móvil libera el bloqueo de scroll al acoplarse o cerrarse.
El botón del lienzo colapsa el panel persistente cuando la barra de
herramientas está visible. La hoja móvil mantiene su acción Cerrar.
En la edición de una tabla, alinear tirador, nombre, tipo y acciones en
una fila. En un contenedor táctil estrecho, permitir que las acciones
pasen debajo para conservar objetivos de 44 px.
Biblioteca desplaza su lista entre la búsqueda y el pie. Al abrir
un formulario desde Biblioteca, la capa superior aplica el fondo
atenuado. Los dos paneles aprovechan el viewport visual con teclado.

En 02.11, los menús y popovers del editor usan la superficie activa,
reglas finas y foco visible. Los atajos tienen su propia columna y
las etiquetas pueden envolver. Sólo el anclaje abierto sigue el
scroll de sus antecesores. Buscar conserva su lista en el portal,
limita a 30 coincidencias ordenadas y mantiene la etiqueta completa.
Escape cierra primero la lista. Elegir un resultado enfoca su entidad
o campo en el lienzo.

En 02.12, cada origen de Biblioteca reserva una pista de progreso.
Durante el refresco conserva las filas y marca el origen ocupado.
El vacío se determina con el total de la fuente. El aviso de
búsqueda aparece cuando existen diagramas y el filtro no coincide.
El fallo de lectura tiene un reintento en la superficie afectada.
El fallo de guardado conserva el borrador y un aviso con salida
en el mismo flujo. Sileo presenta las confirmaciones y el feedback
cuando falta una superficie contextual.

<a id="db-archivo"></a>

## 5. DB-UI-03 · acceso, biblioteca y archivo activo

### 5.1. Portada y rutas · P01, P02, P03, P11 y P12

| Pieza | Intervención | Recorrido de aceptación |
| --- | --- | --- |
| [WorkspaceWelcome](../../nodia-db/src/modules/workspace/pages/WorkspacePage/WorkspaceWelcome.tsx) | En `/` componer título y acciones a la izquierda y el esquema de proyectos, tareas y miembros a la derecha sobre la retícula continua. Alinear la ilustración con los nodos reales del editor. Mantener su carácter decorativo. En móvil empezar por el texto y las acciones. | Desde estado limpio abrir Crear diagrama, Importar esquema y Recorrido del editor. Revisar jerarquía y encaje en ambas lenguas. Evitar que la ilustración intercepte clics o desplace las acciones principales fuera del primer bloque. |
| [WorkspaceTour](../../nodia-db/src/modules/editor/components/WorkspaceTour/) | Integrar el panel de ayuda, flecha, paso actual y botones con el patrón de diálogo. Mantener legible el control destacado. | Avanzar, volver, usar el control real, salir con Escape y reiniciar. Probar `tour_step` y destinos de crear, biblioteca, importar, tabla, enlace y DBML. Recuperar foco en cada entrada. |
| [Router](../../nodia-db/src/routes/index.tsx), [WorkspaceRoute](../../nodia-db/src/routes/WorkspaceRoute/) y [SystemPage](../../nodia-db/src/modules/core/pages/SystemPage/) | Mantener marco estable para carga diferida y errores. Diferenciar destino ausente, permiso, lectura, formato y fallo de carga. Mostrar la recuperación aplicable. | Probar `/diagrams/:id`, `/diagrams/file/:filename` con espacios y `/templates/:id` al recargar y navegar atrás/adelante. Reintentar chunk en sitio, descartar respuesta tardía tras cambiar ruta. Probar `/maintenance`, `/404`, ruta desconocida y recurso inexistente con 404 HTTP. |
| [WorkspaceDocumentHeader](../../nodia-db/src/modules/workspace/pages/WorkspacePage/WorkspaceDocumentHeader.tsx) | Mantener Inicio al portal, marca a `/` y salto a `workspace-content`. Alinear título, motor, conteos y fecha localizada sin mover la topbar protegida. | Comparar estados pendiente, guardando y guardado confirmado. Probar título muy largo a 320 px, foco del salto y regreso desde biblioteca. |
| [SharedDiagram](../../nodia-db/src/modules/legacyShare/) | Integrar aviso, copia y recuperación por archivo en `/?shareId=…`. | Con broker desactivado confirmar cero solicitudes al servicio. Interceptar en laboratorio 200, 404, identidad inválida, caída y timeout. Verificar ID local nuevo y `loadedFromGistId`, reabrir y descargar JSON. |

### 5.2. Mis diagramas y recuperación · P02, P03 y P09

Seguir los archivos del [directorio LibraryDialog](../../nodia-db/src/modules/library/components/LibraryDialog/)
y su [persistencia local](../../nodia-db/src/modules/library/infrastructure/).
Contrastar cada transición con [useWorkspaceDocument](../../nodia-db/src/modules/workspace/pages/WorkspacePage/useWorkspaceDocument.ts).
Probar cada acción desde biblioteca y desde el documento cuando existan ambas entradas.

| Componente | Diseño y apertura | Estado que debe sobrevivir |
| --- | --- | --- |
| LibraryDialog y LibrarySection | Drawer a altura completa con título, cierre, búsqueda y creación. Separar carpeta y navegador mediante encabezados plegables y conteos disponibles. Pie con importar y respaldar. | Buscar por nombre, archivo y motor. Alternar secciones, cambiar ancho, refrescar una fuente y fallar la otra. Conservar filtro, datos previos y estado activo. |
| LibraryRows | Reservar alineación de nombre, metadatos y menú. Indicar selección con señal además de color. | Abrir desde el borde interior de la fila. Más acciones sólo abre su menú. Probar renombrar, duplicar, descargar y borrar copia con confirmación. Verificar ID original, nuevo ID de copia y foco al cancelar. |
| LibraryForm | Nombre, motores y destino en orden de decisión. Mostrar archivo y permiso sólo cuando corresponde. Reutilizar las variantes de Crear, Renombrar, Duplicar y Guardar copia que abre la biblioteca. | Crear Genérico y PostgreSQL. Verificar sugerencia JSON al cambiar título, edición explícita, vaciado y recuperación. Conectar o cambiar carpeta sin perder motor y nombre. Probar cancelación nativa y denegación. |
| TransferReview y [transferencia](../../nodia-db/src/modules/library/application/transfer.ts) | Separar entradas, conflictos, decisiones y recibo. Pie legible con archivos largos. | Restaurar JSON, DDB y ZIP por sus entradas reales. Probar ZIP truncado, conflicto en otra pestaña antes de aplicar, repetición sin duplicados y traslado de plantillas a otro origen. |
| [WorkspacePage](../../nodia-db/src/modules/workspace/pages/WorkspacePage/WorkspacePage.tsx) | Detalles agrupa nombre, archivo, guardado automático, copia y descarga. Coordinar cambio de destino con el aviso de guardado. | Autosave activo e inactivo, guardado manual y preventivo antes de Nuevo diagrama. Verificar que un fallo bloquea el cambio, mantiene el documento y permite reintento. |
| [WorkspaceWriteAlert](../../nodia-db/src/modules/workspace/pages/WorkspacePage/WorkspaceWriteAlert.tsx) y descarte | Aviso multilínea con acciones visibles según el fallo y confirmación diferenciada para perder cambios. | Denegar y reautorizar lectura y escritura por gesto, forzar cambio externo y fallo de IndexedDB. Cerrar aviso, descargar borrador y cancelar descarte antes de probar recarga confirmada en una copia. |

En 03, la portada deja las acciones antes del esquema en móvil.
El resumen del archivo usa un estado de guardado breve en pantallas
estrechas y conserva el texto completo para tecnologías de asistencia.
Elegir el archivo ya activo en Biblioteca conserva su sesión y su
historial. Guardar copia mantiene la carpeta elegida dentro del
formulario hasta completar la escritura. Actualizar una revisión
obsoleta pide elegir de nuevo la decisión de cada conflicto.

Las rutas de documentos se resuelven en el navegador. Se comprueba
el estado ausente desde la SPA y el 404 HTTP con un recurso estático
inexistente, conforme al fallback de Pages del Plan 120.

<a id="db-lienzo"></a>

## 6. DB-UI-04 · lienzo y rendimiento con muchas tablas

### 6.1. Recorrido por capas · P04–P07 y P10

Trabajar desde [DiagramCanvas](../../nodia-db/src/modules/editor/components/DiagramCanvas/).
Mantener la composición actual de nodos HTML y conexiones SVG. Registrar
la geometría de los mismos datos con la cámara idéntica antes y después.

| Orden y archivo | Cambio visual | Prueba de aceptación |
| --- | --- | --- |
| 1 · `DiagramCanvas.tsx`, [WorkspaceGrid](../../nodia-db/src/components/WorkspaceGrid/) | Un solo origen de puntos bajo las superficies opacas del editor. Mantener escala y fase durante pan y zoom. Distinguir documento vacío de todas las entidades ocultas. | Probar sin cámara, con cámara explícita, coordenadas negativas y fraccionarias, panel abierto, cambio de ancho, cuadrícula oculta y presentación. El encuadre incluye relaciones y deja espacio al dock. |
| 2 · `CanvasNodes.tsx`, `geometry.ts` | En tabla alinear icono, título, acciones y borde de selección. Mantener columnas de clave, nombre, tipo y comentario con ancho estable. Usar el color propio como referencia de identidad. | Seleccionar con ratón y teclado, plegar campos sin relación, bloquear, ocultar, redimensionar y restaurar ancho histórico. Título e icono no saltan al seleccionar. Comprobar nombres largos y claves compuestas. |
| 3 · Vistas, notas y áreas en `CanvasNodes.tsx` | Distinguir cada entidad por cabecera y símbolo. El fondo del área permite seguir los vínculos. Texto de nota legible con saltos. | Alternar visibilidad, edición y desplazamiento. Probar bloqueo, tamaños donde se admiten y solapamiento sin capturar gestos ajenos. |
| 4 · `CanvasRelationship.tsx` y `wireRouting.ts` | Estados normal, incidente, atenuado y seleccionado. Conservar anclas por columna, cardinalidad, etiqueta y zona de pulsación. Diferenciar la conexión en curso de la guardada. | Probar curva y ortogonal, FK compuesta, enlace por dos clics y por arrastre, extremos a ambos lados, destino tras mover o plegar. El segmento que cruza la ventana sigue visible aunque sus nodos estén fuera. |
| 5 · `useCanvasGestures.ts` | Delimitar las asas, cursor y rectángulo de selección. Mostrar puntos al entrar sobre la tabla de destino durante la captura. Mantener alternativa accesible por teclado o comando. | Probar selección simple, aditiva y rectangular, paneo, Espacio temporal, rueda, toque, snap, arrastre individual y múltiple. Salir y volver, soltar, perder captura y cancelar con Escape. Un movimiento confirmado equivale a un paso de historial. |
| 6 · `CanvasDock.tsx` y `CanvasDiagnostics.tsx` | Agrupar desplazamiento, zoom, ajustar, restablecer, conector, búsqueda y comandos. Reservar espacio para diagnóstico y avisos de enlace. | Probar ancho efectivo del lienzo de 479 y 480 px con panel abierto y cerrado. Activar y desactivar coordenadas. Comprobar teclado, extremos de zoom y encaje al rotar. |
| 7 · [Salidas visuales](../../nodia-db/src/modules/formats/visual/) | Acordar geometría de encabezados, filas, nodos y conectores con el exportador antes de cambiar dimensiones. Aislar adornos de edición. | Comparar límites, anclas, texto, extremos, colores y contenido de SVG, PNG, JPEG y PDF, incluidos elementos fuera de la ventana. Revisar JSON tras reabrir. |

### 6.2. Medición repetible y decisión

1. En cada build importar `scale-100.json` y `scale-500.json` en sendos
   Genéricos vacíos. Registrar hash del fixture, 100/500 tablas, 400/2.000
   campos y 99/499 FK. Conservar coordenadas, misma cámara, mismo nivel
   de detalle, selección, tema y paneles. Medir por separado «Ajustar»
   con todo visible y una vista ampliada con recorte. Añadir una copia
   con una tabla muy conectada y relaciones cruzadas para aislar el coste
   del trazado. Identificarla como caso adicional.
2. Alternar base y candidato en el mismo equipo. Registrar navegador, SO,
   CPU, GPU, DPR, frecuencia de pantalla, perfil de energía, red, caché
   y emulación. Hacer al menos tres pasadas comparables por perfil, escala
   y build a 390 y 1440 px, sin extensiones. Separar carga fría, reapertura
   local en caliente y primera apertura de herramientas diferidas.
3. Grabar la misma secuencia por escala. Abrir, importar y aplicar, guardar,
   recargar, ajustar, desplazar cinco segundos en cada eje, ampliar y reducir,
   mover una tabla con FK durante cinco segundos, mover una selección, abrir
   Estructura, editar un campo, enlazar, deshacer, abrir DBML y exportar.
   Anotar distancia y zoom para repetir los gestos. Repetir cinco ciclos de
   abrir/cerrar panel y cambiar de documento para detectar retenciones.
4. Registrar mediana y rango de las pasadas. Para gestos continuos calcular
   por traza el p95 de intervalo entre cuadros, proporción de cuadros fuera
   del presupuesto de refresco, cuadros perdidos y tareas de más de 50 ms.
   A 60 Hz el presupuesto por cuadro es 16,7 ms. Objetivo propuesto del
   piloto a esa frecuencia, p95 dentro de dos intervalos de refresco y
   mediana dentro de uno, considerando la precisión del reloj. Para acciones
   discretas medir desde entrada hasta pintura, desglosando espera, JS y
   presentación. Objetivo de respuesta visible de 200 ms. Registrar aparte
   la duración total de importar, guardar y exportar.
5. Comparar nodos DOM y segmentos SVG montados frente al total, tiempo de
   scripting, estilo, layout, pintura, memoria retenida tras los ciclos,
   JS inicial y diferido en bytes gzip, fuentes, imágenes y saltos visuales.
   Usar Performance y trazas del build. Perfilar React aparte para atribuir
   montajes y renders. Distinguir medición de laboratorio y datos de campo.
   Conservar la comparación histórica de [QA-PERF del Plan 120](120-nodia-db-migration-plan.md)
   e identificar los módulos de parseo y PDF en el grafo de carga.
6. Si una métrica empeora fuera de la variación base, repetir en las mismas
   condiciones. Si persiste o se excede el objetivo, localizar la operación
   responsable y repetir con un cambio aislado. Descartar variantes regresivas
   o sin ahorro medible. Registrar perfiles pendientes y límites del entorno
   antes del cierre. [Plan 37](37-web-performance-implementation-plan.md)
   · [Diagnóstico de interacción](../../nodia-client/skills/modern-web-guidance/guides/performance/identify-inp-causes.md).

### 6.3. Dónde investigar según la traza

- **Pan y zoom.** `DiagramCanvas` ya calcula escena y trazados base con
  `useMemo`, recorta por `worldBounds(size, live, 120)` y conserva nodos
  enfocados o seleccionados. Comparar el número de piezas que atraviesan
  el recorte y las que se vuelven a renderizar. Si domina el filtrado,
  ensayar un índice espacial por revisión y cotejarlo con el barrido
  completo, incluidos foco, etiquetas y segmentos con extremos fuera.
- **Arrastre.** `useCanvasGestures` agrupa previsualizaciones con
  `requestAnimationFrame`. Al variar `positions` se invoca
  `relationshipWires` con la colección de relaciones. Si domina el tiempo,
  probar reutilización por ID de los trazados independientes. Invalidar
  geometría afectada por ambos extremos, obstáculos y opciones. Comparar
  contra el cálculo completo durante arrastre, cancelación, undo y redo.
- **Repintado.** Revisar estilos dinámicos por fila y lecturas de layout
  después de escrituras. Reutilizar estilos estables y transformación del
  mundo. Evitar blur, filtros, interpolación de dimensiones y sombras
  costosas multiplicadas por entidad. Conservar el gesto final aunque el
  puntero se suelte entre dos cuadros. La previsualización es transitoria.
- **Paneles y archivo.** Medir reordenamiento y búsqueda con 500 filas.
  Si la lista domina, evaluar render acotado sin perder foco, ancla,
  autoscroll ni acceso por teclado. Mantener carga por intención y limpieza
  de listeners, workers y URLs de descarga. Probar cierre mientras carga,
  reintento local y navegación a otro documento.

### 6.4. Cambios del candidato local

- El lienzo mantiene el recorte por cámara y la geometría compartida con
  exportación. Reutiliza la representación de las tablas y las conexiones
  que siguen visibles. La fila calcula el margen de su tooltip al
  colocarlo. El recorte conserva la entidad que tiene el foco.
- El trazado consulta un índice de obstáculos. Conserva las intersecciones
  estrictas, el orden de carriles, los candidatos a ruta y las cotas usadas
  por el exportador. Las salidas de puerto bloqueadas se descartan antes
  de combinar recorridos. Se cotejan segmentos y etiquetas con la base.
- Cabeceras condensadas, filas alineadas, bordes finos y acento por entidad.
  La cuadrícula agrupa pasos por potencias de dos al alejar la cámara,
  conservando el origen y el paso del ajuste de edición. Las notas admiten
  desplazamiento local. En paisaje de poca altura, el lienzo usa un mínimo
  menor para que el dock quede visible.
- Los casos funcionales y las mediciones por escala quedan en el
  [recibo DB-UI-04](../evidence/nodia-db-editorial-canvas-20261223.md).

<a id="db-editor"></a>

## 7. DB-UI-05 · comandos, inspector y edición

### 7.1. Comandos y ventanas auxiliares · P01, P04–P08

Desde [EditorWorkbench](../../nodia-db/src/modules/editor/components/EditorWorkbench/)
revisar cada entrada en la barra, `WorkbenchMenu` y `WorkbenchPanels`.
Contrastar los estados del menú con las [opciones del editor](../../nodia-db/src/modules/editor/application/viewOptions.ts).

| Entrada | Tratamiento y prueba |
| --- | --- |
| Barra y grupos | Distinguir herramienta seleccionada, pan y enlace de las acciones inmediatas. Probar Ajustar, Deshacer, Rehacer y DBML. Destacar Añadir tabla, conservar Nuevo diagrama y bloquearlo durante guardado. |
| Archivo | Separar Guardar, Guardar copia, Descargar y Detalles de Importar, Exportar y Generar datos. Comprobar disponibilidad en documento limpio, sucio y ocupado. Alinear descripciones y atajo. |
| Añadir | Revisar Relación sin campos, Vista sin tablas, Nota, Área, Enum y Tipo según dialecto. Contrastar estado deshabilitado y ausencia legítima. |
| Más | Agrupar Motor, Detectar, Ordenar, Opciones, Catálogo, Problemas, Historial y Recorrido. Separar Duplicar, Copiar, Cortar, Pegar, Borrar y Pantalla completa. Probar selección vacía, permiso de portapapeles denegado y pantalla completa no disponible. |
| [Vista](../../nodia-db/src/modules/workspace/pages/WorkspacePage/PresentationMenu.tsx) | Probar portada normal y sin cabecera, menú flotante del editor y salida visible de presentación. En Presentación, probar desplazamiento, zoom y ajuste con el panel de edición oculto. Verificar `presentation=true`, `hideHeader`, `hideSidebar` y `hideToolbar` con `true` y `force`. Conservar restricciones de [visibilidad](../../nodia-db/src/routes/workspacePresentation.ts), otros parámetros y foco al volver. |
| Buscar | Foco en el input y lista en portal, límites de ventana a 390 y 1573 px. Buscar entidad y columna, omitir tablas ocultas y sus campos, conservar máximo de 30 resultados y probar texto sin coincidencias, flechas, Enter y Escape. Comprobar centrado y selección. |
| Motor y detección | Mostrar cambios, limitaciones y diagnóstico antes de aplicar. Cancelar y comprobar el documento. Confirmar detección dos veces sin duplicar relaciones. Ordenar, deshacer y cotejar coordenadas. |
| Opciones | Agrupar snap, cuadrícula, multiselección, ancho y estilo de conector. Revisar comentarios, tipos, cardinalidades, etiquetas, coordenadas, resumen y modo estricto. Probar límites de ancho, cancelar y reabrir. |
| Problemas e Historial | Filas con severidad, texto y estado real. Verificar vacío, lista larga, diagnóstico con modo estricto y marca de entradas deshechas al retroceder y rehacer. |

Probar Ctrl o Cmd con S, K, Z, Y, Shift+Z, C, X, V y Shift+G/F/M para
cuadrícula, resumen y modo estricto. Probar Alt+E, Supr, flechas, Espacio y
Escape en su contexto. Escribir en un input, seleccionar texto y abrir una
capa. Verificar una sola acción pertinente, sin mutación del fondo.

### 7.2. Estructura y DBML · P04–P08

| Componente | Diseño y prueba de interacción |
| --- | --- |
| [EditorInspector](../../nodia-db/src/modules/editor/components/EditorInspector/) | Panel izquierdo desde 600 px, hoja inferior a demanda por debajo. Alinear selector Estructura/DBML, pestañas desplazables con conteos y búsqueda. Verificar tablas, vistas, relaciones, notas, áreas, enums y tipos según motor. Probar localizar, visibilidad, duplicar, editar y borrar donde aplique. |
| TableStructure | Mantener chevrón, asa, color de tabla expandida, nombre y menú de altas separados. Abrir comentario, índice y restricción única desde el menú. Arrastrar tabla plegada, abierta y campo por su asa. Verificar hueco, autoscroll, cancelar fuera o con Escape, alternativa por menú, orden persistido y coordenadas intactas al reordenar tablas. |
| InlineValue | Mantener anchura de la fila y error asociado. Enter y salida confirman, Escape cancela borrador, composición IME y sólo lectura se respetan. Rechazo conserva el texto. |
| InspectorPopover y FieldProperties | Anclar a la fila. Revisar comentario, default, check, único, incremento y array según motor. Probar cambios de ancho, último campo, foco al volver y error al aplicar. |
| IndexStructure | Alinear nombre, unicidad y columnas ordenadas. Probar selección múltiple, índice largo, edición, baja y actualización del resumen. |
| RelationshipStructure | Mostrar pares origen/destino en orden, cardinalidad y acciones referenciales. Probar localizar, invertir, editar y borrar con posterior deshacer. |
| [DeferredDbml](../../nodia-db/src/modules/editor/components/EditorWorkbench/DeferredDbml.tsx), [DbmlPanel y DbmlCode](../../nodia-db/src/modules/editor/components/DbmlPanel/) | Alinear texto mono, sintaxis y numeración al desplazar y redimensionar. Jerarquizar conteos, copia y diagnóstico plegable. Abrir por botón, selector y Alt+E. Probar error de carga, reintento y respuesta obsoleta tras cambiar de documento. |

Probar [conciliación DBML](../../nodia-db/src/modules/editor/dbml/) con
`invalid.dbml`. Copiar el texto visible, verificar posición del error y
selección desde el diagnóstico. Corregir y probar pausa de 500 ms, salida y guardado
con autosave desactivado. El lote válido conserva IDs y datos fuera de la
proyección y se deshace una vez. Un lote inválido conserva modelo y borrador.

### 7.3. Modales de entidad · P04–P06

En cada fila probar alta, edición y cancelación según disponibilidad.
Recorrer un ejemplo válido, otro con campo requerido vacío o combinación
inválida y una corrección. Revisar persistencia, foco y deshacer en el
historial del documento cuando aplique.

| Ventana | Campos y prueba específica |
| --- | --- |
| [Tabla](../../nodia-db/src/modules/editor/components/TableDialogs/TableDialogs.tsx) | Nombre, comentario y herencia si hay padres compatibles. Agrupar color, plegada, bloqueada y oculta. Crear desde barra y Estructura. Verificar `id INTEGER` primario inicial y un único deshacer. Mantener ancho histórico y ajuste en lienzo. |
| TableCommentDialog | Texto multilínea con saltos, vacío y contenido largo. Verificar el indicador al abrir y al retirar el comentario. |
| FieldDialog | Nombre, tipo, tamaño, valores de enum, PK, NN, UNIQUE, incremento, array y unsigned según dialecto. Agrupar default, check y comentario. Probar cambio de tipo, cero real, alias históricos, borrar campo referenciado y recuperar referencias. |
| ConstraintDialog | Separar entradas por regla fina, nombre, clase y columnas múltiples. Probar índice ordinario y restricción única compuesta, orden y eliminación de una entrada intermedia. |
| [Relación](../../nodia-db/src/modules/editor/components/RelationshipDialog/) | Nombre, tablas de origen y destino, pares numerados, cardinalidad, actualización, borrado y color. Añadir y retirar un par, cambiar un extremo y contrastar los campos disponibles, orden y dibujo. |
| [Vista](../../nodia-db/src/modules/editor/components/ViewDialog/) | Nombre, tabla base y materialización si aplica. Grupos de joins, lados y tipo, columnas y alias, condiciones, conectores, operadores y valores. Añadir varias filas, retirar la central y revisar identidad y foco. |
| [Nota y área](../../nodia-db/src/modules/editor/components/EntityDialogs/) | Título y contenido de nota o nombre de área, color y dimensiones. Probar texto extenso, tamaños límite y persistencia de posición. |
| EnumDialog | Nombre y valores por línea. Verificar orden, error de validación, corrección y referencia en campo. |
| TypeDialog | Nombre, clase y filas de nombre/tipo para compuesto. En PostgreSQL probar dominio, tipo base, condición y default. Cambiar variante, cancelar y comprobar el estado previo. |
| [Catálogo](../../nodia-db/src/modules/editor/components/CustomTypeDialog/) | Filas de tipo y color, agregar y retirar. Cambiar de motor y volver. Simular rechazo de almacenamiento y verificar borrador recuperable. |
| Confirmaciones de EditorWorkbench | Revisar por acción el título, efecto y verbo final. Probar cancelar y aplicar sobre una y varias entidades, incluidos corte, baja, detección y ordenación según el comando. |

### 7.4. Cierre local

El candidato conserva el foco al abrir y cerrar capas, recupera
el borrador de opciones y DBML y mantiene el mismo inspector al
cambiar de superficie. Distribución, corte y baja tienen confirmación.
Se midieron comandos, filtro, apertura de DBML y diálogo de Vista con
100 y 500 tablas. Resultados y límites en el
[recibo DB-UI-05](../evidence/nodia-db-editorial-workbench-20261223.md).

<a id="db-formatos"></a>

## 8. DB-UI-06 · formatos y trabajo sin conexión

Abrir desde Archivo y, para importar, desde portada. Revisar los
[componentes de formato](../../nodia-db/src/modules/formats/components/)
y la [lógica de importación](../../nodia-db/src/modules/formats/domain/importPlan.ts).
Cubrir P09, P10 y P13.

| Componente | Aplicación y prueba |
| --- | --- |
| DeferredFormatDialog y FormatDialogs | Mantener la posición y el título de la herramienta durante carga. Fallar el chunk y reintentar localmente. Cancelar trabajo pendiente y navegar antes de una respuesta tardía. Verificar un solo resultado para el documento correcto. |
| ImportDialog | Ordenar formato, motor, origen, diagnóstico y revisión. Probar JSON, DDB, DBML y DDL por archivo o texto según el motor, incluido Oracle histórico. Diferenciar anexar y reemplazar. Forzar fallo del worker, corregir y confirmar. La portada continúa a elegir destino. Cancelar conserva vista y datos previos. |
| ExportDialog | Distinguir esquema, documentación, imagen y código. Revisar opciones y dialectos disponibles. Probar SQL, JSON, DBML, Mermaid, Markdown, SVG, PNG, JPEG, PDF, Prisma, Drizzle, TypeScript, TypeORM, Laravel Eloquent, Django, SQLAlchemy y Kysely. Cotejar cada salida con su lector y [exportador](../../nodia-db/src/modules/formats/application/exportFormats.ts). |
| SeedDialog | Formato, filas por tabla, dialecto, nulos y selección con scroll local. Seleccionar todas, ninguna y subconjunto. Cambiar opciones después de generar. Verificar SQL, JSON y CSV, conteos, escapes y límites. |
| FormatPreview y avisos | Separar advertencias del contenido, permitir lectura y copia de texto largo. Validar tipo MIME, nombre y archivo descargado. Probar copia de PNG y descarga alternativa ante fallo. |
| [OfflineTools](../../nodia-db/src/modules/workspace/offline/OfflineTools.tsx) | Preparación silenciosa y aviso recuperable ante recurso alterado. Verificar [worker](../../nodia-db/public/offline.js) y huellas del manifiesto. Tras preparar y antes de abrir herramientas por primera vez, cortar red en esa pestaña. Editar, abrir DBML y recorrido, importar, corregir SQL inválido, aplicar, deshacer, rehacer, guardar, reabrir, exportar y respaldar. Repetir preparación fallida y reintento. |

La implementación local mantiene título, icono y posición de las
herramientas al cargar. La revisión de importación lleva al diagnóstico
o al resumen con el foco. La salida extensa se desplaza dentro de su
área y la copia de imagen descarta respuestas obsoletas. La preparación
offline se recupera desde un aviso en la misma pestaña.
[Recibo de QA y rendimiento](../evidence/nodia-db-editorial-formats-20261223.md).

<a id="db-qa"></a>

## 9. DB-UI-07 · QA y entrega

### Matriz de validación

- Ejecutar como visitante los [casos P01–P13](../QA/nodiaDB.md#casos)
  y las regresiones específicas de lienzo, modales y editor. Usar el mismo
  dato y estado por comparación. En cada fila registrar estado inicial,
  abierto, seleccionado, carga, refresco, vacío, error, espera, confirmación,
  cierre y recuperación aplicables. Justificar variantes incompatibles.
- Revisar ES y EN, claro y oscuro, 320, 390, 599, 600, 768, 900, 1200 y
  1440 px. Añadir 1573 px en Buscar y ambos lados de cada corte afectado.
  Verificar zoom al 200 %, reflujo de controles, teclado virtual, barras
  del sistema y scroll local. Revisar a escala real bordes, iconos, alineación,
  texto cortado, estados superpuestos y posición de los tres selectores.
- Recorrer por teclado, ratón y tacto. Comprobar lector de pantalla en
  portada, selector, diálogo, drawer, error, conexión y guardado. Validar
  alto contraste, movimiento reducido y alternativas al arrastre. Separar
  resultados de emulación, dispositivo y selector nativo. En Firefox y
  Safari probar navegador y archivos portables cuando falte acceso a carpeta.
- Comparar ID, revisión, referencias, historial, cámara, coordenadas,
  propiedades históricas y archivo reabierto tras cada riesgo de pérdida.
  Registrar diferencias previstas por la acción. Desconectar la carpeta y
  limpiar únicamente las copias y perfiles desechables creados para la ronda.
- Por cambio de implementación, desde `nodia-db/` ejecutar `npm ci --install-links`,
  `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` y
  `npm run test:build`. Si cambia el paquete compartido, repetir instalación,
  tipos, lint, pruebas y build en `nodia-client/` y verificar preferencias
  desde ambos hosts. Añadir pruebas focales para riesgos sin cobertura.
- Adjuntar por fila SHA base/candidato, URL y build, navegador, perfil,
  fixture, tamaño, zoom, idioma, preset, estado, pasos, esperado, observado,
  evidencia, limitación y siguiente pendiente. Asociar a cada cambio la guía
  local aplicada, la decisión y su prueba. Separar QA técnica y aceptación visual.

### Integración y reversión

Presentar bloques comprobables desde `development`. Verificar CI del SHA
revisado, ejecutar el [control del paquete](../../nodia-db/scripts/check-build.mjs)
mediante `npm run test:build` y probar en preview el artefacto exacto del
[workflow de Pages](../../.github/workflows/nodia-db-pages.yml). Para una publicación
autorizada seguir [Pages](120-nodia-db-migration-plan.md#6-cicd-a-cloudflare)
y [REL-010](../../ERRORES.md#rel-010--nodia-db-quedó-rezagado-después-de-una-ci-verde).
Comprobar marcador de build, dominio, HTTPS, rutas, MIME y caché. Ensayar
reversión del bloque o de la activación editorial y restauración de Pages.
Reabrir las mismas copias y verificar preferencias, datos y permisos del
origen. Registrar en el plan y [TODO](TODO.md) el alcance aceptado y el
primer pendiente verificable.

La ronda local consolidó P01–P13, perfiles visuales, teclado y
reversión en el mismo origen. La entrega local y sus límites
constan en el [recibo de DB-UI-07](../evidence/nodia-db-editorial-delivery-20261223.md).
La [verificación de preview](../evidence/nodia-db-editorial-adoption-20261223.md)
registra la CI del PR y de `development`, el artefacto de Pages,
las locuciones de Orca y la reversión con paquetes verificados.

### Checklist de continuidad

- [x] DB-UI-00 · Registrar la línea base visual y las mediciones de 100/500 tablas. [Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-00--línea-base).
- [x] DB-UI-01 · Validar fuentes en la portada, consumidores y topbar protegida en laboratorio.
- [x] DB-UI-02.1 · Verificar botones de portada y acciones de formularios en laboratorio.
- [x] DB-UI-02.2 · Verificar iconos de acción y ayudas de diálogo, biblioteca y editor en laboratorio.
- [x] DB-UI-02.3 · Verificar campos, recuperación y coste de edición. [Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-023--campos-de-texto-y-recuperación).
- [x] DB-UI-02.4 · Verificar selects, foco, opciones largas y rendimiento. [Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-024--selects-simples-y-múltiples).
- [x] DB-UI-02.5 · Verificar ChoiceCards, iconos de motor, teclado y rendimiento. [Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-025--choicecards-e-iconos-de-motor).
- [x] DB-UI-02.6 · Verificar FormFlag, casillas e interruptores con teclado, guardado y rendimiento. [Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-026--formflag-checkbox-y-switch).
- [x] DB-UI-02.7 · Verificar FormColor y TableColorPicker con validación, vista previa, historial, recarga y rendimiento. [Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-027--formcolor-y-tablecolorpicker).
- [x] DB-UI-02.8 · Verificar WorkspaceDialog y DialogSection con teclado, scroll, foco, bloqueo de guardado y rendimiento. [Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-028--workspacedialog-y-dialogsection).
- [x] DB-UI-02.9 · Verificar EditorDialog y confirmaciones con foco, borrador, reintento, borrado explícito y rendimiento. [Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-029--editordialog-y-confirmaciones).
- [x] DB-UI-02.10 · Verificar Biblioteca y Estructura con teclado, retorno del foco, scroll y cambio de 599 a 600 px. [Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-0210--drawer-y-panel-persistente).
- [x] DB-UI-02.11 · Verificar menú, popover y autocompletado con teclado, retorno del foco, scroll y límites. [Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-0211--menú-popover-y-autocompletado).
- [x] DB-UI-02.12 · Verificar mensajes y progreso con carga inicial, refresco y recuperación. [Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-0212--mensajes-y-progreso).
- [x] DB-UI-03 · Comparar portada, rutas, biblioteca, persistencia y recuperación. [Recibo](../evidence/nodia-db-editorial-access-20261223.md).
- [x] DB-UI-04 · Validar geometría y medir interacción por escala y perfil. El presupuesto pendiente de 500 tablas encuadradas queda registrado en el recibo.
- [x] DB-UI-05 · Recorrer comandos, inspector, DBML y cada modal de entidad. Los costes pendientes en diagramas densos están registrados en el recibo.
- [x] DB-UI-06 · Verificar formatos, lectores, reintentos y trabajo offline. [Recibo](../evidence/nodia-db-editorial-formats-20261223.md).
- [x] DB-UI-07 · Consolidar P01–P13, rendimiento, accesibilidad, preview y reversión local. [Recibo](../evidence/nodia-db-editorial-delivery-20261223.md).
- [x] Adopción en preview · Verificar CI, Pages, lector interactivo y reversión con los paquetes publicados. [Recibo](../evidence/nodia-db-editorial-adoption-20261223.md).
- [x] Aceptación del cierre visual en escritorio y móvil emulado
  según el alcance acordado para el candidato de release.
  [Matriz del cierre](../evidence/nodia-db-editorial-dense-canvas-20261223.md).

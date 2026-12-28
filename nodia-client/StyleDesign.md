# StyleDesign de Nodia Client

Aplicar la [guía editorial común](../StyleDesign.md), el
[Plan 125](../docs/mvp/125-nodia-client-editorial-ui.md) y las
[convenciones técnicas de Client](DESIGN.md) antes de diseñar, crear o
modificar un componente.

1. Abrir la ruta real y compararla con Casos de estudio de Portafolio
   al mismo ancho, modo e idioma. Definir acción primaria, jerarquía,
   estados y densidad del contenido.
2. Reutilizar los controles de Client y las bases de
   [@nodia/ui-preferences](../packages/nodia-ui-preferences/StyleDesign.md).
   Los estilos comunes de MUI viven en el tema compartido. Client conserva
   el estado, las traducciones y los contratos de sus módulos.
3. Dentro del [Plan 125](../docs/mvp/125-nodia-client-editorial-ui.md#client-mui),
   adoptar el [inventario
   MUI](../packages/nodia-ui-preferences/StyleDesign.md#inventario-mui-editorial)
   validado primero en DB. Revisar acciones, capas y formularios con
   feedback al activar `{ editorial: true }` en el ámbito migrado.
   Comprobar también los portales de diálogos, menús y popovers.
   Conservar la apariencia e interacción de la barra superior y de las
   superficies pendientes, incluido Ecommerce.
4. Verificar en móvil y escritorio los modos claro y oscuro, ES/EN y los
   estados de foco, bloqueo y espera. Registrar los resultados en el
   bloque correspondiente del plan antes de ampliar el ámbito.

`EditorialThemeProvider` monta el perfil compartido en el contenido de
`Home`. Los portales de sus controles heredan ese contexto. Los wrappers
que fijan radios propios deben ceder la geometría al slot temático en ese
ámbito. Las primitivas propias, como el disparador de `SelectSingleInput`,
usan el token editorial directamente. La barra superior conserva el tema raíz.
[Comprobación](../docs/evidence/nodia-client-editorial-mui-20261225.md).

El proveedor declara Barlow Semi Condensed e IBM Plex Sans. El navegador
solicita las fuentes al usarlas en el ámbito editorial. Sidenav, avisos y
edición de accesos móviles toman ese ámbito en `/`. Login y recuperación
usan la columna editorial común. Los controles de idioma, paleta y modo
quedan bajo el proveedor raíz, incluidos sus portales. Mantener el gutter
de `PageContent` para avisos y recuperación de foco.
[QA de Inicio](../docs/evidence/nodia-client-editorial-shell-20261225.md).

## Paneles y carga inicial

Agrupar en paneles los bloques de contenido que se leen como unidad, como
las tarjetas de catálogo, los indicadores y las secciones de configuración.
Usar [`contentPanel(theme)`](src/theme/contentPanel.ts) para tomar el fondo
del preset, un borde de 1 px y esquinas rectas, con una superficie plana.
Mantener la retícula y el espaciado del bloque en carga, contenido y vacío.

Usar Boneyard sólo para la primera carga informativa sin datos. El skeleton
reproduce la superficie, los márgenes internos y la distribución responsive
de la vista que reemplaza. Una tabla espera con cabecera y filas, o con
tarjetas si el listado usa esa representación en el ancho actual. Los
controles reales siguen visibles e inhabilitados cuando dependen de la
consulta. Mantener los datos a la vista durante revalidaciones y mutaciones.

## Tablas compactas

Las tablas de Client usan el [estilo compacto compartido](../packages/nodia-ui-preferences/StyleDesign.md#tablas-compactas-de-client).
El marco fino reúne cabecera, filas y paginación. Las filas y el pie
comparten el fondo del preset y la cabecera usa un tono propio. La búsqueda,
los filtros y las acciones superiores quedan sobre el fondo de la vista,
con 16 px de separación del marco. Sólo las columnas de la tabla se
desplazan horizontalmente. Mantener anchos, columnas fijas, alineación de
cifras, foco y estados. Los listados adaptados a tarjetas conservan su
representación móvil. Las tablas de Markdown de NodiaAI aplican el mismo
tratamiento visual.

## Catálogos y superficies por producto

Usuarios, Roles, Acciones y Módulos activan el perfil editorial en `/users`,
`/roles`, `/actions` y `/modules`. Las
[primitivas de catálogo](src/modules/generalSettings/catalogStyles.ts)
alinean título, herramientas y resultados y delegan el estado al recurso.
La tabla, filtros y formularios comparten el tema dentro de sus capas.
En los editores de Roles, Acciones y Módulos, `TranslationInput` ordena ES y EN
según el ancho del panel y anuncia el estado del desplegable.
Cada catálogo adopta el patrón al entrar en su loop del Plan 125.
[QA C0–C1](../docs/evidence/nodia-client-editorial-users-20261225.md) ·
[QA C2–C3](../docs/evidence/nodia-client-editorial-roles-actions-20261225.md) ·
[QA C4](../docs/evidence/nodia-client-editorial-modules-20261225.md).

En `/ai-providers`, el ámbito editorial abarca General, el detalle, las
credenciales, sesión y modelos. La barra superior conserva su proveedor
raíz. Las tablas y tarjetas de credenciales mantienen identidad y
paginación. Descubrimiento, selección y estado de sesión conservan textos
y estados independientes.
[QA C5](../docs/evidence/nodia-client-editorial-ai-providers-20261225.md).

En `/notifications`, dos secciones con regla superior comparten el eje del
título. El estado localizado del dispositivo ocupa su propia línea. Ayuda
y acciones se apilan en móvil y forman dos columnas desde `md`.
La consulta inicial conserva geometría de carga. Durante la reconsulta, el
último estado sigue visible y los controles se bloquean. Al resolver una
acción iniciada allí, el foco vuelve al botón disponible o al encabezado.
El acceso autorizado a Negocios mantiene la preferencia de visitas en su
propia interfaz.
[QA C6 y cierre de Configuraciones](../docs/evidence/nodia-client-editorial-notifications-20261225.md).

En el listado de `/business`, demo y sesión comparten el encabezado,
los filtros sobre reglas, la retícula de tarjetas y el eje de paginación.
La retícula responde al ancho disponible junto al menú lateral.
Cada tarjeta muestra nombre completo, actividad con texto y cifras tabulares.
Las capas del listado reciben el perfil editorial y devuelven el foco al
disparador o al título cuando la tarjeta desaparece del filtro.
[QA del listado de Negocios](../docs/evidence/nodia-client-editorial-business-directory-20261225.md).

En Detalle y Resumen de Negocio, la cabecera compacta conserva un
encabezado accesible y muestra el mismo nombre junto al estado al expandir.
La navegación de Market tiene dos niveles y el panel tiene un nombre
accesible. Resumen presenta los indicadores antes de proveedores y
facturas recientes. El período de Caja se identifica por separado del
selector de Facturación. El visor devuelve el foco al origen disponible
o al encabezado del bloque al cambiar de ancho.
[QA de Detalle y Resumen](../docs/evidence/nodia-client-editorial-business-detail-20261225.md).

En Caja, las acciones principales preceden al período aplicado y sus
indicadores. Desde `sm`, la tabla mantiene el desplazamiento dentro
de su región y alinea fecha e importe. Las tarjetas móviles conservan
tipo, actividad y origen por texto. Junto al folio queda el acceso al
editor nativo de la factura desde la fila o tarjeta.
El drawer de categorías fija cabecera y pie y desplaza su cuerpo.
Los editores muestran la operación pendiente de revisión. Al cerrar
una capa, el foco vuelve al disparador o al título de Movimientos si
el filtro retira el registro.
[QA de Caja](../docs/evidence/nodia-client-editorial-business-cash-20261225.md).

Las tablas de Negocios, Configuración, Finanzas personales y Arriendos
usan el orden de Colaboradores. El título es opcional, seguido del filtro,
los criterios aplicados y una fila con el buscador y las acciones.
[Patrón de `TableToolbar`](DESIGN.md#67-barras-de-herramientas-de-tablas-tabletoolbar).
[QA del orden de filtros y acciones](../docs/evidence/nodia-client-table-toolbar-20261227.md).

En Productos de Market, el encabezado de Stock incluye el control de
columnas adicionales. El nombre lleva el estado de actividad y las cifras de costo,
venta y stock se alinean. La tabla desplaza sus columnas en un carril
propio y fija las acciones al borde disponible. Las tarjetas presentan
los importes junto al nombre y usan los mismos disparadores de
edición, actividad e historial del catálogo correspondiente.
El Historial mantiene Cerrar en la cabecera y Cargar anteriores en el pie. Al anexar un
día o extenderlo, se conserva el contexto y se enfoca el primer evento
agregado. El visor de imagen valida el reemplazo antes de cambiar
la vista previa.
[QA de Productos](../docs/evidence/nodia-client-editorial-business-products-20261225.md).

En la ficha privada, la identidad del producto precede a actividad y
publicación. Las imágenes comparten una retícula con precio e inventario
desde `md`. En móvil se conserva una columna y el estado queda visible
antes de la galería. En el editor de la misma ruta, agrupar identidad,
precio, inventario, publicación y galería con etiquetas persistentes.
Conservar el foco en la imagen cuando reordenarla deshabilita la acción.
En una escritura incierta, mostrar la comprobación de recibo dentro de
la capa que retiene el foco. El portal de categorías mantiene el tema
vigente de Ecommerce.
[QA de la ficha privada](../docs/evidence/nodia-client-editorial-business-product-detail-20261225.md).

Proveedores sitúa el filtro de actividad encima del buscador, que usa
20 rem desde `sm` y ocupa el ancho disponible en móvil. El buscador
estándar indica el foco con el subrayado. En el editor, Impuesto
presenta su ayuda junto a la etiqueta y sus errores debajo del campo.
La búsqueda y el filtro se conservan al abrir Contactos. La tabla y
las tarjetas comparten un menú que devuelve el foco aunque cambie
el ancho. La tabla presenta los mapeos junto a
la identidad y ofrece sus instrucciones mediante un desplegable
nativo. Contactos agrupa canales y horario por día. Los editores
mantienen sus acciones al desplazar el cuerpo. Un rechazo de CSV
preserva la revisión y el foco se vincula a la identidad de su fila.
[QA de Proveedores y Contactos](../docs/evidence/nodia-client-editorial-market-providers-contacts-20261225.md).

Facturas reúne folio, proveedor y actividad. Fecha e importe se
comparan con cifras tabulares. Tabla y tarjetas conservan las
acciones de archivo y un destino de foco equivalente. La ayuda
del total identifica el alcance de la página. En el editor,
importe y categoría de egreso preceden al adjunto. La selección
de archivo queda disponible para teclado y el rechazo conserva el
último adjunto válido. [QA de Facturas](../docs/evidence/nodia-client-editorial-market-invoices-20261225.md).

OCR desde Productos separa el documento de la selección de IA y de la
revisión. La indisponibilidad se explica junto a la acción y la actividad
recibe el foco al cancelar. El catálogo mantiene **Guardar** junto a
**Acciones** para cada fila válida. En demo, el acceso a Login aparece en
Productos. [QA de OCR](../docs/evidence/nodia-client-editorial-market-product-ocr-20261225.md).

En Listas de Market, el nombre acentúa la identidad de la lista y el
Checklist queda visible junto al menú de acciones. La tabla y las filas
móviles conservan el mismo disparador al cambiar de ancho. Cada casilla
comparte su zona táctil con la partida. Las cantidades se alinean y se
copian en el orden guardado con su separador local. Una lectura fallida
tras un conflicto ofrece una única recuperación.
[QA de Listas](../docs/evidence/nodia-client-editorial-market-lists-20261225.md).

En Punto de venta, las ventas abiertas, el lector y el cobro forman
regiones con separadores y cifras tabulares. En la vista apilada,
**Ir al cobro** muestra el total y lleva el foco al pago. Desde allí,
**Volver al lector** permite seguir con el mismo carrito. La vista previa
y el reparto recuperan el disparador al cancelar. La lista de opciones
del catálogo conserva su búsqueda y paginado por teclado.
[QA de Punto de venta](../docs/evidence/nodia-client-editorial-market-pos-20261225.md).

En Ventas, el total filtrado pertenece al conjunto completo y acompaña
la búsqueda. Fecha, medio, estado e importe usan separadores y cifras
tabulares. La tabla conserva el scroll local y la tarjeta usa la misma
identidad de fila. El detalle abre en Ventas y distingue la asignación
del comprobante de la transacción. El foco vuelve a la fila disponible o
a la región del historial al cerrar. El alias de reportes abre Resumen.
[QA de Ventas y reportes](../docs/evidence/nodia-client-editorial-business-sales-reports-20261225.md).

En Finanzas personales, General separa los movimientos del período de
los saldos de obligaciones. Cada cifra pertenece al criterio que la
produjo y el resumen reserva su espacio al consultarlo por primera vez.
**Ver todos los movimientos** traslada los filtros y sus etiquetas
y enfoca la lista. Los ingresos muestran el importe en verde sin prefijo `+`
y los egresos se distinguen en rojo. **Registrar pago** ocupa la columna
siguiente al saldo en la tabla y queda junto al saldo en las tarjetas. Los editores
mantienen la ayuda y los errores junto a su campo. Si se rechaza un borrado
en móvil, el diálogo deja espacio para el aviso sin tapar sus controles.
[QA de Finanzas personales](../docs/evidence/nodia-client-editorial-personal-finance-20261225.md).

En Arriendos, la cabecera sitúa el alojamiento antes de la sección en
móvil y alinea el título y el selector cuando el ancho del contenido lo
permite. Agenda usa reglas finas, contexto por reserva y desplazamiento
local de la cuadrícula. Al cambiar de alojamiento conserva la ventana
civil y carga la selección del nuevo ámbito. Los editores mantienen su
paso, sus acciones y el retorno de foco. Caja presenta por separado el
efectivo del período y los pendientes de toda la casa.
[QA de Arriendos](../docs/evidence/nodia-client-editorial-rentals-20261225.md).

NodiaAI usa una cabecera compacta con la marca de producto, un carril de
historial y una columna de lectura con ancho acotado. La visita en móvil
presenta el acceso antes del fondo inerte. El compositor queda al pie
del panel y el hilo se desplaza dentro de su área. El selector separa la tupla aplicada de los controles editables
y reorganiza los campos según el ancho disponible. El historial y las
salidas usan filetes ligeros y estados por texto. Las tablas y el código
tienen desplazamiento y foco propios.
[QA de NodiaAI](../docs/evidence/nodia-client-editorial-nodia-ai-20261225.md).

Teacher usa pestañas subrayadas y filas de planes con título, objetivo,
estado y acceso al estudio. La cabecera del asistente y el índice del
curso distinguen el paso o la unidad vigente. El calendario adapta la
disposición al ancho disponible, y el árbol de tarjetas separa selección,
expansión y acciones. El lector sin conexión usa la preferencia de
apariencia de Nodia y separa el punto local del punto confirmado.
[QA de Teacher](../docs/evidence/nodia-client-editorial-teacher-20261225.md).

Nodia CV comparte una cabecera y un eje de navegación en demo y con
sesión. Mantiene la tipografía de marca. Usa pestañas en escritorio y
el selector de sección en móvil. Los perfiles y versiones mantienen
la identidad de la fila al pasar de tabla a tarjeta. En la generación
para oferta, análisis y revisión comparten una retícula cuando el ancho
del contenido lo permite. En el lector público, la barra conserva tema,
fondo, plantilla, idioma y tamaño como controles independientes.
[QA de Nodia CV](../docs/evidence/nodia-client-editorial-cv-20261225.md).

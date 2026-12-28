# Nodia Client · Orden de filtros y acciones de tablas

## Reproducción sobre la entrega de producción

La vista local vuelve a usar la base `890ffdcbc4c7e2010e52241c0ff5a600a93e9ba3`,
confirmada por el [recibo de entrega de Client](https://github.com/oscarvalenzuela25/Nodia/actions/runs/52139360546)
y contrastada con el marcador público `9ff69ad2513d69517e60795b`. Se reaplicaron
los ajustes locales conservando los paneles compactos y las transiciones de
carga de la entrega.

Edge comprobó el alta de categorías y la sugerencia `pago-de-hogar` a 1440 y
390 px en la demo. La primera pasada de Negocios dio 124 de 125 pruebas. En
Proveedores, `Unable to find an accessible element with the role "button" and
name "Quitar filtro: Activo"` señaló una expectativa de texto previa al
formato apilado. El criterio seleccionado tiene el nombre accesible
`Quitar filtro: Estado: Activo`. Con la expectativa corregida, pasaron las
17 pruebas de Proveedores. También pasaron las 16 comprobaciones de Edge
de Productos, Proveedores, Facturas y Colaboradores sobre esta base.

## Candidato original

27 de diciembre de 2026. Candidato local en `codex/docs-tickets-piloto` sobre
`0d06c929a`. Edge con una sesión sintética aislada y respuestas de API de
laboratorio. La disposición sigue [DESIGN §6.7](../../nodia-client/DESIGN.md#67-barras-de-herramientas-de-tablas-tabletoolbar).

## Verificación de Negocios

Desde `/business/:id`, se comprobaron Productos, Proveedores, Facturas y
Colaboradores en cuatro perfiles. Se usaron 1440 px oscuro en ES y EN, 600 px
claro en ES y 390 px claro en EN.

- El disparador tiene esquinas rectas y abre su diálogo. Escape lo cierra.
- Los criterios aplicados aparecen entre el disparador y el buscador. A 1440 px,
  el buscador y la acción principal comparten fila. A 390 px, el buscador y la
  acción principal se apilan y el documento conserva el ancho del viewport.
- En Productos, Enter sobre el botón en el encabezado de Stock alterna las
  columnas de fecha y publicación. La prueba dirigida conserva las filas
  actuales e históricas y comprueba que alternar el control no provoca lecturas.
- En Colaboradores, la prueba dirigida recorre con Tab el filtro, el criterio
  aplicado, el buscador y el botón de alta. Después aplica Inactivo, limpia a
  Activo y quita el criterio antes de buscar.

## Verificación de Configuración

En `/actions` y `/modules` se recorrieron los catálogos de sistema, de negocio,
de módulos y de grupos. En Edge a 1440 px claro en EN, la acción principal
queda en la fila del buscador. A 390 px oscuro en ES, el buscador y la acción
se apilan. En los ocho recorridos, los criterios quedaron debajo del filtro
y el modal abrió y cerró con Escape. Las pruebas dirigidas de Acciones y
Módulos confirmaron el cambio entre Activo, Inactivo y Todos, y el restablecimiento
de la página al cambiar el criterio de los grupos.

## Verificación del catálogo administrativo de Ecommerce

En Edge con una sesión sintética, Categorías, Colecciones y Publicaciones
mostraron el buscador y la creación en la misma fila a 1440 px. A 390 px se
apilaron sin desborde horizontal. Categorías y Publicaciones mostraron el
estado aplicado entre Filtro y el buscador. Escape cerró el diálogo y
devolvió el foco al disparador. Las seis comprobaciones hicieron una lectura
simulada por catálogo y ninguna escritura.

## Historial de obligaciones en Finanzas

En Edge a 1440 px, tema oscuro y español, se usó la demo local con un perfil
aislado. El filtro y su criterio aplicado ocuparon líneas distintas sobre
el buscador, que quedó centrado con la acción de alta. Al crear la categoría
se generó `categoría-verificación` a partir de su nombre. Registrar un pago de
CLP 3.000 desde la columna Pago, contigua al saldo, dejó CLP 7.000 pendientes
en una deuda de CLP 10.000.

Desde las acciones de la deuda, **Ver historial de movimientos** abrió la
pestaña Movimientos filtrada por esa obligación. Se desactivó el pago desde
sus acciones y se volvió a la deuda. El saldo siguió en CLP 7.000. Al reabrir
el historial, el panel recibió el foco y mostró el ingreso inicial de
`$10.000` en verde y el egreso de `$-3.000` en rojo con estado Inactivo.

## Caja y configuración de Arriendos

En Edge demo con un alojamiento sintético, Desde y Hasta compartieron
fila a 1440 y 390 px. Aplicar período quedó en la fila siguiente. A 390 px
el ancho del documento coincidió con el de la ventana. En Configuración
a 1440 px, el mensaje vacío de políticas se centró sobre los 1104 px de
la cuadrícula.

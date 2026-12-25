# StyleDesign del paquete UI de Nodia

Aplicar la [guía editorial común](../../StyleDesign.md) al mantener la
fábrica MUI, los presets, los tokens y los controles compartidos.

1. Buscar primero una variante o primitiva MUI existente. Definir los
   estilos por defecto con overrides del tema y resolver colores y medidas
   desde sus tokens. Aplicar `editorialBorderRadius` en los slots del
   inventario y conservar `theme.shape.borderRadius` en 8 px para las
   primitivas que heredan el valor base.
2. Exponer los estilos y componentes reutilizables por las rutas públicas
   del paquete. Usar un contrato común de props y callbacks. El consumidor
   conecta traducciones, datos, estado y acciones de su flujo.
3. El consumidor elige activar `{ editorial: true }` al llamar a
   `createNodiaTheme`. DB activa y sirve de piloto para el inventario.
   Client adopta la misma base según el
   [Plan 125](../../docs/mvp/125-nodia-client-editorial-ui.md#client-mui).
4. Reinstalar en los consumidores con `npm ci --install-links`.
   Verificar los builds y los comportamientos afectados en DB y Client,
   incluidas las variantes, los modos, el foco y los estados. Aplicar las
   guías de [DB](../../nodia-db/StyleDesign.md) y
   [Client](../../nodia-client/StyleDesign.md).

## Inventario MUI editorial

El token `editorialBorderRadius` vale 0 y se importa desde
`@nodia/ui-preferences/theme`. Portafolio usa 0,15 rem en sus filtros.
El diseño de Nodia aplica esquina recta a los slots siguientes y conserva
la referencia de Portafolio para la jerarquía, los divisores y el foco.
Los bordes de las superficies usan `theme.palette.divider`. Los
campos y alertas conservan los estados de validación y severidad.

| Grupo | Slot del tema | Primera validación en DB |
| --- | --- | --- |
| Acciones | `MuiButton.root` | Crear diagrama en portada y Biblioteca, guardar y cancelar en diálogo. |
| Diálogos | `MuiDialog.paper`, con borde de 1 px | Crear diagrama, confirmar una acción e Importar o Exportar. |
| Cajones | `MuiDrawer.paper` | Biblioteca lateral y hoja de Estructura en móvil. |
| Menús y capas ancladas | `MuiPopover.paper`, `MuiMenu.paper`, `MuiMenuItem.root` | Comandos del editor, opciones de tabla y listas de campos seleccionables. |
| Autocompletado | `MuiAutocomplete.paper` y `MuiAutocomplete.option` | Búsqueda de entidades con las opciones visibles y foco por teclado. |
| Campos y avisos | `MuiOutlinedInput.root` y `MuiAlert.root` | Editar campo, pegar DBML, mensajes de validación y de recuperación. |

`DialogSection` y el Inspector persistente de DB consumen directamente
el token. `MuiPaper` y `MuiCard` genéricos se evalúan por superficie
en el Plan 125. Los botones de icono, interruptores, chips, conectores,
tooltips y barras de desplazamiento conservan sus formas funcionales.
Los controles de idioma, paleta y modo de la barra superior conservan su
geometría, incluida la de sus menús, opciones y muestras.

Al ampliar el inventario, probar el slot en una ruta usuaria de DB y
comprobar que la configuración vigente de Client conserva su apariencia.
Verificar en los portales el radio y el borde computados, el foco y el
cierre. Usar regresiones focalizadas cuando una composición de MUI o un
override local pueda saltarse el tema.

# StyleDesign de Nodia DB

Aplicar la [guía editorial común](../StyleDesign.md) y el
[Plan 124](../docs/mvp/124-nodia-db-editorial-ui.md) antes de diseñar,
crear o corregir un componente.

1. Partir de la tarea real del editor y contrastarla con Casos de estudio
   de Portafolio. Priorizar lectura del esquema, jerarquía, densidad y espacio
   de trabajo.
2. Usar el tema editorial que DB compone en [App](src/App.tsx) con
   [@nodia/ui-preferences](../packages/nodia-ui-preferences/StyleDesign.md).
   `createNodiaTheme` con `{ editorial: true }` activa la geometría
   cuadrada para los componentes del [inventario
   MUI](../packages/nodia-ui-preferences/StyleDesign.md#inventario-mui-editorial).
   DB valida primero botones, capas, formularios y avisos en recorridos
   reales. `DialogSection` y el Inspector persistente aplican el token
   común por ser piezas propias del editor.
3. Mantener la geometría y las interacciones de idioma, paleta, sus
   menús y el control de modo en la barra superior. Respetar la forma
   funcional de los controles de icono y piezas interactivas del lienzo.
4. Antes de crear otra pieza, buscar una base MUI, un token o un control
   en el paquete UI. Si el contrato sirve a más de una aplicación, integrar
   la parte común en el paquete. El editor conserva sus comandos, formatos,
   permisos, traducciones y estado local.
5. Verificar esquinas y bordes en portada, Biblioteca, diálogos, menús,
   formularios e Inspector. Probar las capas portaleadas y la barra
   superior en claro y oscuro, móvil y escritorio. Revisar foco visible,
   teclado, reflujo y geometría en carga. Si el cambio afecta al lienzo,
   aplicar la medición de 100 y 500 tablas del Plan 124.

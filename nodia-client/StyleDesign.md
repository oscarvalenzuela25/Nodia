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

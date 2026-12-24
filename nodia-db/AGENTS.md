# Instrucciones para Nodia DB

## Diseño editorial obligatorio

Antes de crear o modificar cualquier componente del editor, leer y aplicar
[StyleDesign de DB](StyleDesign.md), la [guía común](../StyleDesign.md) y el
[Plan 124](../docs/mvp/124-nodia-db-editorial-ui.md).
Revisar [@nodia/ui-preferences](../packages/nodia-ui-preferences/README.md)
para reutilizar componentes y tokens compartidos. Las variantes comunes
viven en el tema MUI del paquete.

1. Contrastar la superficie actual con [Casos de estudio](https://portfolio.nodia-tools.cv/).
   Alinear títulos condensados, divisores finos y campos sobre el preset
   activo. Priorizar la lectura de tablas y relaciones y el espacio de trabajo.
2. Resolver primero las bases compartidas y luego cada control. Preservar
   la barra superior y el aspecto, posición, orden y comportamiento de
   `LanguageSelector`, `ThemePresetSelector` y `ThemeModeToggle`.
3. Verificar los estados de botones, inputs, modales, drawers y menús
   afectados en ambos modos, ES/EN, móvil y escritorio. Comprobar foco,
   borrador, zoom y persistencia. Si se afecta el render del lienzo, medir
   la misma interacción antes y después con 100 y 500 tablas y registrar
   la fluidez, el coste de actualización y la integridad del documento.

## Contratos y verificación

Leer las [reglas raíz](../AGENTS.md), el [Plan 120](../docs/mvp/120-nodia-db-migration-plan.md)
y su [suite de QA](../docs/QA/nodiaDB.md). El editor se entrega como SPA
estática. Los datos se procesan en el navegador y los permisos de carpeta
pertenecen al origen. El plan fija los flujos de cada fase.

Aplicar las [skills y convenciones de Nodia Client](../nodia-client/AGENTS.md#skills-locales-y-prioridad-sobre-superpowers).
Antes de tocar código, leer `frontend-quality`. Para componentes, aplicar
`create-component` y, cuando corresponda, `responsive-design` y las guías
locales de `modern-web-guidance`. Usar los presets, tokens y controles de
`@nodia/ui-preferences`. Cada aplicación administra sus traducciones.
El alcance de paleta y modo entre hosts se documenta en la
[ADR-131](../docs/architecture/decisions/ADR-131-nodia-db-standalone-browser-editor.md).

Instalar con `npm ci --install-links` desde nodia-db para respetar el
lockfile del paquete compartido. Validar tipos, lint, pruebas y build
con los scripts de este paquete.
La suite separa datos sintéticos, operaciones locales y evidencia del
despliegue. Las capturas se conservan fuera de Git.

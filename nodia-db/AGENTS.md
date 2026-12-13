# Instrucciones para Nodia DB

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

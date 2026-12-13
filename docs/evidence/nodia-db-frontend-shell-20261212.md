# Nodia DB — shell y preferencias compartidas (DB-01)

**Fecha:** 2026-12-12, America/Santiago. **Rama:** `codex/nodia-db-migration`.
Verificación local desde `7c361b5afa18d3031c92a9372825728da4b48937`,
con `origin/development` en `fb3cc1016dd8fca248ffb75011d60ac47d9c46d1`.
[Plan 120, DB-01](../mvp/120-nodia-db-migration-plan.md#db-01--crear-app-y-lenguaje-visual) ·
[Suite de QA](../QA/nodiaDB.md) ·
[Línea base del legado](nodia-db-legacy-baseline-20261212.md).

## Resultado de integración

- `nodia-db/` tiene entrypoint Vite, TypeScript estricto, rutas propias, páginas
  de mantenimiento y 404, espacio de trabajo con biblioteca e inspector,
  y recuperación de carga diferida. El build contiene HTML, CSS, JS,
  fuentes, icono y atribución. La aplicación servida funciona en su propio
  origen estático, sin servicios de aplicación.
- [`@nodia/ui-preferences`](../../packages/nodia-ui-preferences/README.md)
  comparte catálogo, fábrica MUI y los tres controles que usa Client.
  Cada aplicación aporta su store y su instancia de traducción. Los 44 presets
  y las 176 combinaciones de preset, modo y dirección coinciden con el
  tema base en las paletas, tokens y configuración MUI comparados. La
  regeneración de los 43 presets de tweakcn, su índice y la atribución
  produjo los mismos bytes que los originales.
- DB guarda preset y modo por separado en `configStore` por origen. Reconoce
  `settings.mode` histórico cuando no hay configuración nueva. `?theme=`
  aplica un override temporal. Un cambio explícito quita ese parámetro
  y preserva la ruta, los otros parámetros y el fragmento.
- La interfaz se tradujo a ES, EN y AR. Árabe se carga al seleccionarlo o
  restaurarlo. El selector conserva los 51 códigos históricos y sus alias.
  Las otras 48 opciones guardan el idioma elegido y avisan que la interfaz
  se muestra en inglés. `lang` y `dir` representan la interfaz efectiva.
  El paquete compartido conserva el selector ES/EN y la persistencia existentes
  en Client. [Configuración RTL de MUI](https://mui.com/material-ui/customization/right-to-left/).
- Se fijó React Router `8.5.4` para DB tras los avisos de la auditoría sobre
  la versión `8.3.0` del stack de referencia. Se repitió `npm ci`, la auditoría
  de dependencias de producción y los controles del build.
  [Aviso de React Router](https://github.com/advisories/GHSA-x8j4-g9rr-8j87) ·
  [Segundo aviso de React Router](https://github.com/advisories/GHSA-qhgm-jj2j-75wj).

## Comprobaciones

| Entorno | Resultado observado |
| --- | --- |
| Windows · Node 24.20.0 · npm 11.18.0 · Nodia DB | Instalación limpia, TypeScript, ESLint, 29 pruebas en 5 archivos, build y verificación del artefacto con su atribución. `npm audit --omit=dev` informó 0 vulnerabilidades. |
| Windows · Node 24.20.0 · npm 11.18.0 · Nodia Client | Instalación limpia, TypeScript, ESLint, 3.953 pruebas en 512 archivos y build de producción. Incluye los controles de preferencias y contraste de los presets. |
| Linux · Node 24.22.2 · npm 11.19.1 | `npm ci` de los dos paquetes desde una copia limpia. DB pasó TypeScript, ESLint, sus 29 pruebas, build y comprobación de artefacto. Client pasó TypeScript y build con el heap de 4 GB usado por Nodia CI. |
| Resolución de dependencias | En Windows y Linux, cada consumidor y el paquete compartido resolvieron la misma copia física de React, React DOM, MUI y Emotion. |
| Chrome 158 en Windows · preview estático de DB | Rutas `/`, diagrama, archivo, plantilla, mantenimiento y 404 directo e indirecto. Atrás y Adelante conservaron el nombre de archivo con espacio, acento y `%`. El reintento tras bloquear el chunk mantuvo URL y foco. Se conservaron las opciones de presentación URL. El registro del recorrido sólo contiene peticiones al origen estático. |
| Chrome 158 · preferencias de DB | Nodia, Catppuccin y Mocha Mousse. Preset y modo independientes después de recargar. ES, EN y AR, `dir=rtl`, fallback explícito con la opción japonesa y alias cubiertos en unidad. Un error de cuota simulado conservó el modo anterior y mostró feedback. El aviso en árabe quedó completo dentro de la pantalla a 320 px. |
| Chrome 158 · Nodia Client en modo demo | Los tres controles de Client conservaron `catppuccin`, `light` y `en` tras recargar en el mismo perfil. |
| Fichas de NodiaAI | `npm --prefix nodia-server run knowledge:check` validó 119 fuentes. El release compilado conservó `7c36efd11f33cf580cb05602253bd1ba0551442d6df53474a5d5cff0ad907149`. |

Para reproducir DB desde el checkout completo, entrar en `nodia-db/` y
ejecutar `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`,
`npm run build` y `npm run test:build`. Servir el build con
`npm run preview -- --port 17457`. El navegador se probó con perfiles
desechables. Las capturas de escritorio y móvil están en
`output/playwright/db01-integrated/`, fuera de Git.

## Modern Web Guidance

| Guía local | Decisión observada en el shell | Prueba |
| --- | --- | --- |
| [Dark mode](../../nodia-client/skills/modern-web-guidance/guides/visual-design/dark-mode.md) | Meta de esquemas y `color-scheme` en la raíz junto con la paleta MUI. | Nodia oscuro al iniciar, Catppuccin y Mocha Mousse en claro/oscuro, recarga y override sin escritura. |
| [Content first](../../nodia-client/skills/modern-web-guidance/guides/user-experience/content-first-noise-reduction.md) · [Form factor](../../nodia-client/skills/modern-web-guidance/guides/user-experience/form-factor-adaptation.md) | El lienzo ocupa el área principal. Biblioteca e inspector se abren en paneles bajo demanda en móvil. | Chrome a 320, 390, 599, 600, 900 y 1440 px. |
| [Size-aware styling](../../nodia-client/skills/modern-web-guidance/guides/css/size-aware-styling.md) | `@container` dimensiona el estado central según el ancho real del lienzo. | Sin scroll horizontal global en los seis anchos ni al aplicar `zoom: 200%` al contenido en un viewport de 640 px. |
| [Dialog](../../nodia-client/skills/modern-web-guidance/guides/ui-components/dialog.md) · [Menu](../../nodia-client/skills/modern-web-guidance/guides/ui-components/menu.md) | Foco inicial en el buscador de temas. Los paneles y menús devuelven el foco al disparador al cerrar con Escape. | Recorrido con teclado en los selectores y el panel móvil. |
| [Motion](../../nodia-client/skills/modern-web-guidance/guides/ui-behaviors/motion.md) | Los paneles y el menú de presentación respetan movimiento reducido. | Chrome con `prefers-reduced-motion: reduce`. |

## Límites de la verificación

- DB-01 cubre preferencias y navegación del shell. La persistencia de diagramas
  y su traslado se comprueban en DB-02. Canvas con documentos, DBML y formatos
  se comprueban en las fases que los implementan.
- Vite emitió el aviso de un chunk de entrada de 563,95 kB minificado
  (165,07 kB gzip) en el build de DB. Las mediciones comparables del editor
  completo corresponden a QA-PERF. El recorrido actual se verificó en Chrome.
- Esta ronda prepara el artefacto local. CI/CD, Cloudflare Pages y el
  dominio `db.nodia-tools.cv` se verifican en DB-06.

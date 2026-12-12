# Nodia DB — editor de diagramas y DBML (DB-03)

Fecha del 2026-12-12 en America/Santiago. Rama `codex/nodia-db-migration`.
Base de implementación `fae321d08`, con `origin/development` en
`fb3cc1016` como ancestro. Legado de referencia `92882d5`.
[Plan 120, DB-03](../mvp/120-nodia-db-migration-plan.md#db-03--implementar-editor-e-interacción) ·
[Suite de QA](../QA/nodiaDB.md) ·
[Línea base del legado](nodia-db-legacy-baseline-20261212.md).

## Editor disponible

- El lienzo y el inspector operan sobre el documento local ya abierto.
  Los comandos del dominio actualizan tablas, campos, índices, claves,
  relaciones con pares ordenados, vistas, enums, tipos, notas y áreas.
  Al eliminar campos o tablas, ajustan las referencias dependientes en
  el mismo cambio. El cambio de motor presenta conversiones y limitaciones
  antes de aplicar. Oracle se conserva como dialecto de documentos históricos.
- Copiar, cortar, pegar y duplicar trabajan con tablas, notas, áreas y vistas.
  Un grupo conserva las relaciones entre tablas incluidas y recibe identidades
  nuevas. El menú usa la Clipboard API por acción explícita, con una copia
  temporal en la aplicación como alternativa. El texto del portapapeles admite
  objetos individuales históricos y se acota a 2 MiB.
  [Clipboard API](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API).
- El historial retiene hasta 80 cambios del modelo en la sesión activa.
  Un gesto de arrastre o una aplicación DBML crea una entrada. Pan, zoom y
  título siguen su propio estado. El guardado en IndexedDB o en carpeta
  conserva la revisión esperada. Una escritura obsoleta mantiene el borrador
  y presenta el conflicto para recuperación.
- El lienzo monta los elementos visibles más un margen y conserva selección
  y objetivo de foco. Incluye arrastre, reordenación, enlaces por puntero
  o controles accesibles, opciones de proyección, ajuste, modo presentación
  y diagnóstico. El modo presentación oculta controles y solicita pantalla
  completa cuando el navegador la habilita. El inspector pasa de una columna
  lateral a un panel que se abre por gesto en móvil. DBML se acopla al
  lienzo desde 48 rem de ancho
  disponible y se apila en espacios más estrechos.
  [Fullscreen API](https://developer.mozilla.org/en-US/docs/Web/API/Fullscreen_API).
- DBML proyecta y reconcilia tablas, campos, relaciones simples y compuestas
  y enums. Los marcadores de identidad son comentarios DBML. Una edición válida
  mantiene la geometría, las identidades, las vistas, notas y áreas que quedan
  fuera de la proyección. Un cambio que eliminaría entidades pasa por
  confirmación. El editor usa un área de texto nativa, diagnóstico de línea
  y columna y un worker servido por Vite. El detalle textual del parser
  aparece en inglés. La interfaz, posición y resumen del error siguen los
  catálogos ES, EN y AR. [Lenguaje DBML](https://dbml.dbdiagram.io/docs/) ·
  [Web Workers en Vite](https://vite.dev/guide/features.html#web-workers).
- La validación tiene una pausa de 500 ms, acota el texto a 2 MiB y descarta
  resultados de borradores o documentos obsoletos. El cierre y reapertura
  del panel puede recuperar el borrador de hasta seis documentos en memoria
  durante la sesión. El navegador solicita los recursos estáticos desde
  el mismo origen. El análisis DBML y las operaciones del editor son locales.
  [Parser DBML](https://www.npmjs.com/package/@dbml/parse).

## Verificación del artefacto estático

Se usaron perfiles independientes sin cuenta y esquemas sintéticos.
El editor se abrió desde los flujos normales de la SPA servida por
Vite Preview en Windows. La prueba de escala del lienzo se ejecutó por
separado sobre el mismo componente con los fixtures de laboratorio.

| Caso | Resultado observado |
| --- | --- |
| P01 · Tour | Chrome. Desde inicio, avanzar al paso 2, cancelar y volver a abrir en el paso 1. |
| P04 · Tablas y campos | Chrome. Crear PostgreSQL desde inicio, añadir y reordenar campos, configurar PK y no nulo, aplicar restricción única compuesta. Eliminar un campo referenciado tras confirmación con foco inicial en Cancelar. Deshacer restauró el campo y su relación. |
| P04 · Portapapeles | Chrome. Una tabla con índice único anónimo se pegó con un ID nuevo y conservó el orden y la definición del índice en JSON. Copiar una nota a otro documento desde una segunda pestaña conservó texto, color y tamaño tras recargar. El cruce usó una Clipboard API sintética compartida entre las pestañas y no accedió al portapapeles del sistema. |
| P05 · Relaciones | Chrome. Crear una FK simple por clic en dos campos del lienzo y una compuesta en el inspector. Invertir y restaurar dirección y cardinalidad, reordenar pares, cambiar color, configurar ON DELETE CASCADE y ON UPDATE RESTRICT. Dos autodetecciones encontraron una FK en la primera y ninguna nueva en la segunda. Autolayout preservó la tabla bloqueada y cambió posiciones de las demás. La línea alternó entre curva y ortogonal. |
| P06 · Elementos y motor | Chrome. Crear enum, dominio con default y CHECK, nota, área de 480 × 300 y vista materializada. La consulta mostró dos columnas con alias, LEFT JOIN y LIKE con comilla escapada. Guardar y recargar conservó los cinco elementos. El catálogo local conservó el tipo de usuario asignable. Al convertir PostgreSQL a SQLite, JSONB se convirtió a TEXT y se señalaron las limitaciones de enum, dominio y vista materializada. |
| P07 · Interacción | Chrome. Ctrl+K localizó un campo por teclado. El lienzo movió la tabla de X=-100 a X=-72, deshizo y rehízo, y mantuvo zoom 1.2 al recargar. La pasada aislada del lienzo ejercitó cancelación del arrastre, conexión por teclado y por puntero, selección por región, teclas de movimiento, clic/toque y pellizco emulado. |
| P07 · Opciones y presentación | Chrome. Se alternaron coordenadas, tipos, etiquetas, cardinalidad y modo estricto. Presentación ocultó encabezado y herramientas y los restauró al salir. En Chromium a 320 px, en ES y AR, los botones de zoom, ajuste y restablecimiento midieron 44 × 44 px sin solaparse. |
| P08 · DBML vivo | Chrome, Firefox 162 y WebKit 27.2 de Playwright en Windows. Ctrl+S antes de terminar la pausa de validación guardó con autosave apagado. Recargar conservó IDs. Un borrador inválido mantuvo el modelo y el diagnóstico al cerrar/reabrir o cambiar de modo. Salir del campo aplicó texto válido y Deshacer revirtió el lote. En Chrome, Timeline registró la aplicación y dos pestañas confirmaron conflicto por revisión sin sobrescribir el otro esquema. |
| P11 · Preferencias y reflujo | Chrome. Cambio a Catppuccin, claro y árabe RTL mantuvo selección y coordenadas. El ancho del documento coincidió con el viewport a 320 y 390 px. Con DBML abierto, a 1440 px se midieron columnas de 575 y 460 px para lienzo y código. A 390 px se apilaron a 358 px sin desbordamiento horizontal. |
| Carga diferida | Firefox y WebKit solicitaron el panel al abrirlo y el worker al validar. Se sirvieron recursos del mismo origen. Chrome registró cero errores de JS y cero solicitudes externas en los recorridos integrados. |
| Validación del paquete | TypeScript, ESLint, 132 pruebas en 18 archivos, build y verificación del artefacto estático. Windows con Node 24.20.0 y npm 11.18.0. Linux con Node 24.22.2 y npm 11.19.1 desde una instalación limpia. `npm audit` informó cero vulnerabilidades en ambas pasadas. |
| Escala del lienzo | Chromium. En los fixtures de 100 y 500 tablas se materializaron 12 nodos inicialmente en el viewport de prueba. Ajustar mostró 100 y 500, respectivamente. Un worker procesó 500 tablas sintéticas en una pasada separada. Estas comprobaciones no miden latencia ni constituyen QA-PERF. |

## Modern Web Guidance

- Las asas de arrastre usan captura y limpian el gesto al cancelar. Las flechas
  y los controles de clic o toque ejecutan los mismos comandos. Los controles
  del lienzo mantienen objetivos táctiles de 44 px.
  [Arrastre](../../nodia-client/skills/modern-web-guidance/guides/ui-behaviors/drag.md) ·
  [Adaptación del formato](../../nodia-client/skills/modern-web-guidance/guides/user-experience/form-factor-adaptation.md) ·
  [Pointer capture](https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture).
- El diálogo de borrado enfoca Cancelar. El campo DBML anuncia el error y se
  asocia con su diagnóstico mientras el borrador es inválido. El editor
  adapta sus columnas al ancho real del lienzo y respeta movimiento reducido.
  [Diálogos](../../nodia-client/skills/modern-web-guidance/guides/ui-components/dialog.md) ·
  [Anuncio de errores](../../nodia-client/skills/modern-web-guidance/guides/accessibility/accessible-error-announcement.md) ·
  [Estilos por ancho](../../nodia-client/skills/modern-web-guidance/guides/css/size-aware-styling.md) ·
  [Movimiento](../../nodia-client/skills/modern-web-guidance/guides/ui-behaviors/motion.md).

El build emite el panel DBML en 17,29 kB minificados (6,81 kB gzip) y
el worker del parser en 492,68 kB minificados. Ambos forman recursos
separados del punto de entrada. La comprobación del artefacto compara
los bytes de las licencias de dependencia. El chequeo de contexto
NodiaAI mantuvo el mismo identificador de publicación.

## Reproducción y límites

- En `nodia-db`, ejecutar las comprobaciones del paquete y servir `dist`
  con `npm run preview -- --port 17457`. Entrar por `/` y crear un
  diagrama con destino navegador. Los recorridos usan datos sintéticos.
- La evidencia de navegador se guardó fuera de Git en
  `output/playwright/db03-integrated/`, `db03-model-p06/`,
  `db03-model-p04-p05/`, `db03-model-clipboard-fix/`, `db03-canvas/`,
  `db03-dbml-firefox/` y
  `db03-dbml-webkit/`. El log de instalación limpia y validación Linux
  está en `db03-integrated/linux-validation.log`.
- WebKit de Playwright cubre ese motor en Windows. Safari nativo y un
  dispositivo táctil físico quedan para la aceptación por navegador.
  Las importaciones por archivo y DDL, exportaciones de P10 y semillas
  siguen en [DB-04](../mvp/120-nodia-db-migration-plan.md#db-04--completar-importaciones-y-exportaciones).

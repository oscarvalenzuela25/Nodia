# Nodia Client · Primer corte editorial de MUI

**Entorno.** Rama `codex/plan-125-client-editorial`, base `4465f1bf3`
con el piloto compartido del PR 298. Artefactos locales de producción con
demo activa y `VITE_API_URL=/api/v1`, servidos en loopback. Chromium de
Edge 159.0.4402.78 en Windows, a escala 1. La ronda del 24 de diciembre
en hora local corresponde al 25 de diciembre UTC. La sesión `super_admin`
y los errores de API se simularon en el transporte del navegador.

## Hallazgos antes de la corrección

- En `4465f1bf3`, `ConfirmDialog` aplicaba radios de 16 px al diálogo y
  12 px a sus botones. `SelectSingleInput` aplicaba 12 px al disparador y
  al popover, y 8 px a la búsqueda. Los selectores de los wrappers y los
  botones estilizados pisan los slots de MUI. El candidato deja que esos
  slots resuelvan su acabado dentro del tema editorial de Inicio.
- En la primera comparación del candidato, el disparador y el borde de
  búsqueda del preset Nodia claro usaban `rgba(0, 0, 0, 0.15)` por
  `palette.border.default`. Sobre blanco, el borde da 1,41:1. La forma del
  control requiere un borde perceptible en reposo. Se verifica la corrección
  con el color computado sobre el fondo de cada campo.
- El placeholder «Buscar…» seguía en 3,01:1 en modo claro. El estilo
  de MUI aplica opacidad `0.42` sobre negro. La búsqueda editorial usa
  texto secundario opaco para que la indicación visible llegue a 4,5:1.

## Activación

| Grupo | Verificado desde Inicio | Decisión aplicada |
| --- | --- | --- |
| Acciones | Abrir, Guardar, Restablecer, Cancelar, Confirmar y Reintentar | `MuiButton` resuelve el radio compartido. Los botones de la confirmación dejan de fijar el radio local en el perfil editorial. |
| Capas | Opciones del destino y confirmación de restablecimiento | El contexto React alcanza los portales en `body`. El popover usa el borde divisor del tema. La confirmación usa el borde de 1 px de `MuiDialog` y conserva su sombra sin repetir el borde. |
| Campos y avisos | Disparador, búsqueda, alerta de almacenamiento y alerta de catálogo | El disparador usa el token compartido y la búsqueda cede el radio al slot de `MuiOutlinedInput`. Ambos campos usan el color secundario de texto en su borde de reposo. Las alertas toman el radio compartido y conservan severidad. |

El perfil se monta al renderizar `Home`. `MUIProvider` sigue controlando
las variables raíz. La barra superior, su menú de cuenta y preferencias,
el drawer y la barra móvil quedan fuera de ese proveedor. El editor de
accesos móviles tiene un radio propio en `ShortcutSheet` y `BaseModal`
fija el suyo en `.MuiDialog-paper`. Revisarlos con el drawer de navegación
en I07–I15. Los autocompletados MUI, `MuiCard` y `MuiPaper` genéricos se
revisan cuando aparezcan en la superficie migrada.

## Comparación visual y de interacción

- Portafolio `989c8a7`, Casos de estudio a 390 y 1440 px, en ambos modos.
  Se cotejaron el acabado de los controles, el contraste y la separación
  mediante reglas finas. La comparación mantiene como objetivo de I01
  la escala del título y su relación con el primer grupo.
- Demo en 320, 390, 600 y 1440 px con el preset Nodia claro y oscuro.
  Inglés a 320 px y español en los otros anchos. Las opciones respondieron
  a flechas y Enter. Escape cerró el selector y devolvió foco al disparador.
  Guardar habilitó el nuevo acceso tras persistir la selección. Cancelar
  conservó el acceso guardado y devolvió el foco a Restablecer. La
  confirmación enfocó Cancelar, contuvo Tab y conservó su política de
  Escape. El fallo de cuota mantuvo abierto el diálogo y el reintento
  recuperó el destino inicial. Cero peticiones de producto del visitante.
- Sesión sintética en 390 y 1440 px, alerta de contexto con HTTP 500 y
  recuperación con una única lectura adicional. El catálogo volvió a
  mostrar los destinos autorizados de la fixture. El menú de cuenta,
  el selector de escenario y el modal de Ecommerce conservaron radio,
  borde, fondo, tipografía y regreso de foco. El modal de previsualización
  mantuvo su radio de 0 en móvil y 16 px a 1440 px.
- Los rectángulos de los tres disparadores de preferencias y los estilos
  de sus menús coincidieron con la base en los cuatro anchos. A 390 y
  1440 px se eligió Violet Bloom con teclado, se alternó el modo y se
  cambió de ES a EN. La recarga conservó las tres preferencias. El CTA
  de `/users` mantuvo su estilo y el historial regresó a Inicio. Al servir
  el build base en el mismo origen se recuperó el radio previo junto con
  las preferencias guardadas.
- El borde en reposo supera 3:1. Las relaciones mínimas medidas fueron
  10,09:1 en el disparador y 8,75:1 en la muesca de búsqueda. «Buscar…»
  alcanza 11,83:1 en claro y 8,75:1 en oscuro.

Capturas de base, candidato y Portafolio, y recibos de automatización
en `output/playwright/plan125/` y `.tmp/plan125-*.log`. Cada ronda de
navegador cerró sus contextos desechables. Las mutaciones de demo se
limitaron a IndexedDB del contexto de prueba.

## Rendimiento y pruebas técnicas

Medianas de tres aperturas en frío por build y ancho, en demo y con
perfiles desechables. Loopback sin limitación de red o CPU, sin extensiones
y con el service worker bloqueado. TBT recoge el tiempo de bloqueo desde
FCP hasta que el acceso rápido y las fuentes están disponibles. El tiempo
del selector termina en el primer fotograma con la lista en el DOM.

| Ancho | FCP, ms | LCP, ms | TBT, ms | CLS | Selector, ms | Transferencia, bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 390 px | 364 → 364 | 504 → 504 | 16 → 16 | 0 → 0 | 22,5 → 24,6 | 2.323.218 → 2.324.027 |
| 1440 px | 344 → 332 | 556 → 544 | 23 → 20 | 0,057 → 0,057 | 21,7 → 20,1 | 2.329.578 → 2.330.387 |

La descarga aumenta 809 bytes en ambos anchos. El chunk `Home` pasa de
17.044 a 17.446 bytes. Se mantienen 22/23 solicitudes y 3/4 fuentes
en móvil/escritorio. Cero solicitudes externas durante la medición.
Las diferencias de tiempo caben en la variación de las pasadas locales.
Los perfiles de Lighthouse del Plan 37 se reservan para el loop de portada.

- Node 24.20.0. `npm ci --install-links --prefer-offline`, tipado y build
  de Client pasaron. Lint pasó con `--ignore-pattern '.tmp/**'` tras
  detectar seis errores en fixtures preexistentes de ese directorio.
- Vitest global de Client registró 4.098 de 4.099. La espera de
  `Contactos de Envases Modernos` en `ProvidersTab.test.tsx` agotó el
  plazo de 5 s durante la carga diferida. El archivo pasó sus 16 pruebas
  al repetirlo aislado con el mismo plazo. La pasada global precede al
  ajuste final del placeholder. El candidato final pasó 44 pruebas en
  las 9 suites de tema, controles, Inicio y persistencia de demo.
- Tipado, 17 pruebas de preferencias y verificación del artefacto de DB
  pasaron. El compilador de conocimiento validó 118 fuentes con las
  versiones de Ajv declaradas por Server instaladas en el laboratorio
  aislado. El chequeo no publica la ficha.

SHA-256 de `index.html` del candidato final
`6c7a084b00fb76c88f7a89a7aa5d97d622aedbd5e9b9fd45d395c0d544fd6b53`.

## Alcance y continuidad

La evaluación de impacto es visual. Las operaciones, traducciones,
preferencias y autoridad del contexto funcional siguen sus contratos.
[Ficha de apariencia](../nodia-ai/knowledge/general-settings/features/interface-theme-presets.md#evolución-y-compatibilidad).

Reversión local mediante el build base con la misma configuración pública.
El corte no requiere migraciones de preferencias ni de IndexedDB. El
primer loop de entrega sigue siendo I01–I06, composición de la portada y
QA con demo y sesión. Luego I07–I15, Configuraciones y Productos. La
aceptación de dispositivo físico, sesión real, PWA y publicación queda
pendiente de sus respectivos recorridos.
[Plan 125 §6.3](../mvp/125-nodia-client-editorial-ui.md#63-registro-y-checklist).

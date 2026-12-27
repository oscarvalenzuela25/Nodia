# AGENTS

## QA de secciones con IA

Cuando se solicite QA de una sección con IA integrada, consultar
[QA-IA.md](QA-IA.md) y ejecutar los casos aplicables desde la interfaz del
producto según el [checklist raíz](../QA-IA.md).

## Diseño editorial obligatorio

Antes de crear o modificar una pantalla o un componente, leer y aplicar
[StyleDesign de Client](StyleDesign.md), la [guía común](../StyleDesign.md)
y el [Plan 125, §§2 y 6](../docs/mvp/125-nodia-client-editorial-ui.md).
Revisar [@nodia/ui-preferences](../packages/nodia-ui-preferences/README.md)
para reutilizar el tema, los tokens y los componentes que Client comparte
con DB. La adopción empieza por Inicio, continúa con Configuraciones y
sigue por producto. Ecommerce queda aplazado.

1. Comparar la tarea con [Casos de estudio](https://portfolio.nodia-tools.cv/)
   y con la pantalla vigente. Definir jerarquía, retícula, densidad y acción
   principal antes de tocar estilos. Usar títulos condensados, divisores
   finos y los tokens del preset activo. Evitar paneles y adornos repetitivos.
2. Reutilizar controles y variantes MUI. Mantener la barra superior tal como
   está, incluidos orden, aspecto, posición y comportamiento de
   `LanguageSelector`, `ThemePresetSelector` y `ThemeSelector`.
3. Verificar cada estado de inputs, botones, modales, drawers y menús
   afectados, incluido el retorno de foco y la recuperación del borrador.
   Comparar ambos modos y ES/EN en móvil y escritorio. Registrar evidencia
   de interacción, accesibilidad y coste por ruta según DESIGN §10.

## Teacher: controles y carga inicial (2026-11-06)

- Las acciones `Button` de Nodia Teacher deben declarar `contained` u `outlined`; no usar `text` ni depender de su valor por defecto. En la revisión del plan se usa `contained`. Los iconos, selectores, menús y acordeones conservan su semántica propia.
- Boneyard debe tener geometría visible durante la primera carga informativa sin datos; las reconsultas conservan el contenido y los formularios. No envolver controles interactivos en huesos de carga.
- `TextInput` multilínea conserva un solo padding, propiedad de la raíz MUI; el textarea interno tiene padding cero. No añadir otro inset al textarea en futuras pantallas. Ver `DESIGN.md`.

Guia de contexto para agentes IA que trabajen en este repositorio.

## Calidad Frontend Obligatoria

**Antes de crear, modificar, corregir, refactorizar o revisar código frontend, leer y aplicar [skills/frontend-quality/SKILL.md](skills/frontend-quality/SKILL.md).** Esto incluye componentes, páginas, layouts, estilos, hooks, servicios HTTP, validaciones, caché, permisos, paginación, integraciones y sus pruebas. Esta obligación no depende de que la herramienta descubra o invoque automáticamente la skill.

- Aplicar `frontend-quality` junto con `create-component` cuando se creen o modifiquen componentes, páginas o layouts; consultar las otras skills locales según la tecnología y el alcance.
- Consultar contratos de Nodia Server y decisiones aprobadas cuando el cambio dependa de datos o reglas de negocio. **Toda información operativa debe tener una fuente comprobable en el backend, SDK o respuesta real del proveedor.** Prohibido inventar cuotas, límites, capacidades, disponibilidad, latencias, fechas de comprobación, funciones no implementadas o deducir capacidades por el nombre del modelo. La configuración guardada no demuestra disponibilidad actual y una sesión autenticada no demuestra que una inferencia funcione.
- Si el servicio no entrega un dato: devolver `null` o estado explícito de desconocido, ocultar la cifra o capacidad correspondiente en la interfaz, sin agregar valores de respaldo para completar la interfaz, y conservando los ceros reales (cero y desconocido son distintos). Los datos simulados solo pueden existir en fixtures de pruebas, claramente identificados y separados del código de producción.
- Seleccionar los escenarios pertinentes de [skills/frontend-quality/references/regression-scenarios.md](skills/frontend-quality/references/regression-scenarios.md). Un cambio visual menor no exige ejecutar toda la matriz ni auditar el backend.
- Crear o actualizar regresiones de comportamiento para las garantías modificadas. No quitar assertions ni desactivar checks para hacer pasar una implementación defectuosa.
- Antes de entregar, probar datos ausentes, respuestas inválidas, servicio caído y configuración histórica. Entregar evidencia de los checks ejecutados, indicando con precisión qué se comprobó realmente y qué sigue pendiente (distinguiendo lo implementado de dependencias de Server, Gemini o staging). Un cambio de UI no demuestra autorización HTTP, atomicidad ni operación real del proveedor.
- Conservar las reglas de Nodia y la prioridad de sus skills locales frente a metodología de Superpowers/plugins globales. Esta skill complementa las convenciones existentes; no autoriza cambiar stack, ampliar el alcance ni imponer nuevas aprobaciones.

## Contexto de productos para NodiaAI

Al especificar o ampliar funciones de producto, aplicar el [estándar de contexto NodiaAI](../docs/nodia-ai/knowledge/README.md) y la regla de [AGENTS raíz](../AGENTS.md). Mantener las fichas al cambiar comportamiento/interpretación de datos y contrastar contratos con Server. Para ajustes exclusivamente visuales, registrar la evaluación de impacto indicada en el estándar sin inventar herramientas nuevas.

## Contexto General

- Proyecto: frontend template con React + TypeScript + Vite.
- UI: MUI + Emotion.
- Estado: Zustand.
- Datos remotos: Axios + React Query.
- Ruteo: React Router con `Guard` (demo), `GuardStrict` (sesión y módulo, con bypass super_admin y retorno a Inicio si falta acceso) y `NoGuard` (login). Política y privacidad en [89](../docs/mvp/89-module-access-and-user-data-scope.md); las acciones no bloquean funcionalidades.
- Traducciones: i18next en `src/translate`.

## Arquitectura Base (Resumen)

- Auth centralizada:
  - `src/store/authStore.tsx`
  - `src/hooks/useAuth.tsx`
  - `src/config/authSession.ts` para restauración, renovación e interceptores de sesión
- API:
  - `src/config/api.ts` conecta el transporte con un único gestor de sesión
  - `mainInstance` como base común
  - `createApiInstance(...)` para APIs derivadas
  - `src/config/axiosInstance.ts` solo configura transporte y normaliza errores HTTP
- Query client:
  - `src/config/reactQuery.ts`
- Tema MUI:
  - `src/providers/MUIProvider.tsx` usa la [fábrica MUI compartida](../packages/nodia-ui-preferences/src/theme/index.ts)
  - presets y tokens comunes en `packages/nodia-ui-preferences`
  - modo via `src/hooks/useThemeType.tsx` (`configStore`)
- Rutas:
  - `src/routes/index.tsx`
  - `src/routes/Guard.tsx`
  - `src/routes/GuardStrict.tsx`
  - `src/routes/NoGuard.tsx`
- Errores globales:
  - `src/modules/core/components/AppErrorBoundary/AppErrorBoundary.tsx`
  - `src/modules/core/pages/RouteError/RouteError.tsx`

## Reglas Operativas

1. Mantener estado de auth en `authStore`, acceso React en `useAuth` y coordinación HTTP de sesión en `config/authSession.ts`.
2. Los servicios deben importar `mainInstance` o `createApiInstance` desde `config/api.ts`. No usar la fábrica de transporte `createAxiosInstance` directamente en servicios, porque no instala autenticación.
3. Todo texto visible debe usar traduccion `t("namespace:key")`.
4. Toda key nueva de traduccion debe existir en `src/translate/es/*` y `src/translate/en/*`.
5. Usar `Guard` para rutas que admiten demo y `GuardStrict` para destinos funcionales privados con el `modulePath` canónico del recurso. Las URLs no dependen de grupos del menú; aliases históricos sólo redirigen al destino guardado. Mantener `NoGuard` en login. Ver ADR-092 y `docs/mvp/14-authentication.md` desde la raíz del repositorio.
6. Mantener tipado estricto en TypeScript; evitar `any` innecesario.
7. No crear themes MUI en componentes de modulo; la composicion del theme debe quedarse en `MUIProvider`.
   - Para tablas con paginado, seguir el [patrón de diseño de Modules](../docs/mvp/07-design-constraints.md#patrón-de-tablas-paginadas--confirmado-el-2026-10-04): barra superior, contenedor con cabecera/fila/paginado y adaptación móvil.
8. Probar la lógica en la unidad más pequeña que la posee: funciones, validadores, custom hooks y componentes atómicos con comportamiento propio. Extraer lógica de páginas/secciones a hooks o funciones cuando reduzca acoplamiento y permita probarla directamente; no crear abstracciones solo para satisfacer un test.
9. `src/test` debe replicar la ruta de la unidad probada en `src`: por ejemplo, `src/hooks/useAuth.tsx` se prueba en `src/test/hooks/useAuth.test.tsx`. No exigir un test adicional de página por lógica ya cubierta en sus unidades.
10. Crear la ruta espejo y su archivo `*.test.ts` o `*.test.tsx` al incorporar una regresión de valor. Las páginas, layouts y secciones compuestas no requieren una suite por defecto; aplicar la política de la sección **Tests**.
11. Estados de carga: usar `boneyard-js` (`Skeleton`) obligatoriamente para `isLoading` (primer fetch sin datos en caché) en tablas, paneles informativos y objetos de datos no accionables. Prohibido re-renderizar skeletons en `isFetching` o `isMutating` (refetch o mutación con datos existentes); usar soft loading (representación interna y sutil) o ningún cambio que altere la UI.
12. Botones, formularios, menús e inputs: ante cualquier petición en curso (`isLoading`, `isFetching` o `isMutating`), el estado debe representarse exclusivamente como `disabled` o `loading` (sin skeletons) para evitar dobles envíos o interacciones inválidas. No tienen estado vacío ni estado de error custom en la vista si el endpoint falla o viene vacío; permanecen vacíos en su estado normal.
13. Estados vacíos: prohibido dejar vistas o contenedores en blanco o nulos (`null`). Si un endpoint responde vacío, mostrar un Empty State con mensaje informativo (genérico o custom) y llamado a la acción (CTA) si corresponde, usando traducción i18n.
14. Estados de error y feedback: toda petición HTTP debe emitir un toast con `sileo` (`sileo.error(...)`), extrayendo el mensaje del backend o fallback genérico i18n. En tablas y paneles, además del toast, se debe renderizar un estado visual de error (ej. `Alert` de MUI con opción de reintento) en lugar de dejar el componente roto.
15. Scrollbars: en cualquier contenedor con scroll (`overflow: auto`, `overflow-y: auto`, etc.), el track debe ser completamente transparente (`background: transparent !important`), sin botones de flecha (`display: none`), y el thumb sutil, redondeado (`border-radius: 9999px`) y adaptado al tema claro/oscuro.
16. Veracidad de información operativa: toda información operativa debe tener una fuente comprobable (backend, SDK o respuesta real del proveedor). Antes de implementar cada dato de la interfaz, verificar su origen. Prohibido inventar cuotas, límites, capacidades, disponibilidad, latencias, fechas de comprobación o funciones no implementadas. No deducir capacidades a partir del nombre del modelo. La configuración guardada no demuestra disponibilidad actual y una sesión autenticada no demuestra que una inferencia funcione. Si el servicio no entrega un dato: devolver `null` o estado explícito de desconocido, ocultar la cifra o capacidad en la interfaz, no agregar valores de respaldo de relleno, y conservar los ceros reales (cero y desconocido son distintos). Los datos simulados solo pueden existir en fixtures de pruebas claramente identificados y separados de producción. Antes de entregar, probar datos ausentes, respuestas inválidas, servicio caído y configuración histórica, indicando qué se comprobó realmente y qué sigue pendiente.

## Manejo de Estados: Carga (Loading), Vacío (Empty) y Error

### 1. Estados de Carga con TanStack Query (`isLoading`, `isFetching` e `isMutating`)

- Los skeletons conservan el fondo, marco, espaciado y retícula de la vista
  cargada en cada ancho. Aplicar [Paneles y carga inicial](StyleDesign.md#paneles-y-carga-inicial)
  y [Tablas compactas](StyleDesign.md#tablas-compactas) a cada fallback.
  La búsqueda, los filtros y las acciones superiores quedan fuera del
  panel de tabla también durante la carga inicial.
- Al entrar o volver a una ruta, revalidar sus consultas principales en
  el montaje con los datos en caché visibles. Usar el comportamiento
  predeterminado de TanStack Query o `refetchOnMount: "always"` si esa
  consulta conserva un `staleTime` extendido. Mantener esta política en el
  observador de la sección y respetar el ámbito de sesión. Los cambios de
  búsqueda o fragmento conservan el montaje de la ruta.
- **`isLoading` (primer fetch / datos ausentes en caché):**
  - **Tablas, Paneles Informativos y Métodos de Visualización de Datos (NO accionables):** Usar `<Skeleton loading={isLoading}>` de `boneyard-js/react`.
  - **Botones, Accionables e Inputs:** `disabled={isLoading}` o `loading={isLoading}`. Inhabilitados para interacción; sin skeletons.
- **`isFetching` o `isMutating` (revalidación o mutación con datos en caché):**
  - **Prohibido** volver a mostrar el Skeleton de boneyard para no provocar parpadeo ni desmontar los datos visibles.
  - Usar un **soft loading** o indicador visual sutil (ej. linear progress discreto de 2px, opacidad leve o spinner en la cabecera) que no tape ni limite la información previa, o mantener la UI sin cambios invasivos.
  - **Accionables e interactivos:** Los 3 estados (`isLoading`, `isFetching`, `isMutating`) deben dejar a los controles en `disabled` o `loading` para evitar clics concurrentes o dobles envíos en medio de una petición HTTP.

### 2. Estados Vacíos (`Empty State`)
- **Nunca dejar contenedores en blanco o retornar `null`:** Si la respuesta contiene 0 registros o viene vacía, mostrar un componente/mensaje explicativo.
- **Tablas y Paneles:** Mensaje informativo descriptivo (ej. *"No hay registros disponibles actualmente. Agregue uno nuevo para comenzar"*) con botón CTA opcional. Claves traducidas en `es` y `en`.
- **Botones e Inputs:** No poseen estado vacío ni mensajes custom; permanecen vacíos/por defecto.

### 3. Estados de Error (`Error State`)
- **Toasts HTTP obligatorios:** Disparar `sileo.error(...)` tras fallos de red/servidor. Mostrar el `message` que retorne el backend si existe, o el mensaje genérico internacionalizado del sistema si no viene provisto.
- **Tablas y Paneles:** Mostrar un estado visible en el contenedor (ej. `<Alert severity="error">` con opción a `refetch`) además del toast.
- **Botones e Inputs:** No muestran mensajes custom de error de endpoint a nivel de vista; permanecen en su estado normal. (Las validaciones de formulario se gestionan con React Hook Form + Zod).

## Tests

- Política acordada con el usuario el 2026-10-23: priorizar pruebas unitarias de funciones puras, validadores, transformaciones, custom hooks y componentes atómicos que tengan lógica observable. Probar entradas, salidas, transiciones, interacción, accesibilidad funcional y efectos pertinentes, incluidos errores y casos límite.
- Mantener la unidad real bajo prueba; simular sus fronteras externas, sin sustituir la regla que se quiere verificar. Los hooks se prueban de forma aislada y los componentes con el mínimo contexto necesario, evitando montar toda la sección o aplicación.
- No crear por rutina suites de UI para páginas/secciones completas ni repetir las combinaciones ya verificadas en unidades pequeñas. Reservar pruebas de integración o recorridos UI puntuales para riesgos concretos entre unidades (por ejemplo, borrador conservado ante error, foco o confirmación humana); explicar qué garantía no demuestra una prueba unitaria y usar el montaje mínimo.
- No escribir tests espejo de la implementación, snapshots masivos, assertions de mera delegación ni tests de markup/estilos estáticos sin comportamiento. La cantidad de tests y el porcentaje de cobertura no sustituyen una regresión observable que falle ante el defecto anterior.
- Esta política orienta pruebas nuevas y las revisadas por un cambio; no autoriza borrar suites existentes, quitar assertions o desactivar checks sin evaluar y conservar las garantías que aportan.
- En pruebas nuevas o modificadas, correr `npm run lint:changed-tests` desde Client. La CI de PR usa la base del PR. El aviso `nodia/prefer-observable-ui-test` señala posibles pruebas de estilo o markup estático. Revisar si el caso comprueba una interacción, transición o contrato observable, como el orden de Tab o el paso del skeleton a los resultados. El aviso es heurístico y permite mantener comprobaciones visuales junto a esa cobertura.
- Runner: Vitest con entorno `jsdom`.
- Componentes: React Testing Library, `@testing-library/jest-dom` y `@testing-library/user-event`.
- Ubicacion obligatoria: `src/test/**/*.test.{ts,tsx}`.
- Los tests deben importar las APIs de Vitest explicitamente para conservar el tipado y las reglas de lint.
- Comandos disponibles: `npm run test`, `npm run test:watch` y `npm run test:coverage`.

## Skills Locales y Prioridad sobre Superpowers

Las convenciones del proyecto y sus skills locales tienen prioridad sobre guías genéricas de Superpowers y plugins en los cambios de Client. Consultar la entrada y sólo sus referencias pertinentes. El inventario vive en esta tabla.

| Skill | Cuándo usarla |
| --- | --- |
| [frontend-quality](skills/frontend-quality/SKILL.md) | Obligatoria en todo cambio o revisión de código frontend. Usar sus escenarios pertinentes para contratos, estado, autorización y recuperación. |
| [create-component](skills/create-component/SKILL.md) | Obligatoria al crear o modificar componentes, páginas o layouts. Aplicar React, MUI/Emotion, estilos, traducciones, formularios y datos del destino. |
| [responsive-design](skills/responsive-design/SKILL.md) | Obligatoria si el cambio afecta el layout, el contenido o la interacción móvil. En Client usar su [perfil responsive](skills/responsive-design/references/nodia-profile.md) y el layout padre. |
| [modern-web-guidance](skills/modern-web-guidance/SKILL.md) | Al cambiar una interfaz o usar APIs del navegador. Elegir por comportamiento según la [matriz de Client](#modern-web-guidance). |
| [accessibility](skills/accessibility/SKILL.md) | Al implementar o verificar semántica, teclado, nombre accesible, foco, contraste o anuncios. |
| [composition-patterns](skills/composition-patterns/SKILL.md) | Al diseñar APIs de componentes reutilizables o simplificar variantes, estado compartido y contextos. |
| [frontend-design](skills/frontend-design/SKILL.md) | Al diseñar una página, plantilla o experiencia visual. Aplicar dentro del tema, identidad y convenciones del destino. |
| [react-best-practices](skills/react-best-practices/SKILL.md) | Al medir render, hidratación, cascadas de datos, carga diferida o tamaño de los paquetes. En Client seguir también [DESIGN §10](DESIGN.md#10-rendimiento-y-estabilidad-en-móvil-y-escritorio). |
| [typescript-advanced-types](skills/typescript-advanced-types/SKILL.md) | Cuando genéricos, uniones discriminadas u otros tipos avanzados aclaran un contrato real. Verificar datos externos con el esquema en runtime. |
| [vite](skills/vite/SKILL.md) | Al cambiar configuración, plugins, artefactos, prerender o SSR. Consultar manifiesto y lockfile del paquete afectado. |
| [vitest](skills/vitest/SKILL.md) | Al escribir o ejecutar pruebas de lógica, componentes, hooks o render, o modificar su configuración. |
| [seo](skills/seo/SKILL.md) | Al cambiar rutas indexables, canonical, sitemap, datos estructurados o descubrimiento de la vitrina. Aplicar el [contrato de SEO de Ecommerce](../docs/features/nodia-ecommerce/implementation/storefront-seo.md). |

El panel de Ecommerce en Market usa los contratos de Client y su perfil responsive. La vitrina pública tiene su propia navegación, tema, sesión y origen. Allí se reutilizan los patrones compatibles de React, MUI y datos según sus instrucciones y el contrato de catálogo. Para cambios de negocio y persistencia en NestJS, consultar [las guías de Nodia Server](../nodia-server/AGENTS.md).

### modern-web-guidance

Consultar [la skill](skills/modern-web-guidance/SKILL.md) al inicio de un cambio de interfaz, HTML, CSS o JavaScript que afecte al usuario, y al diagnosticar problemas de compatibilidad, accesibilidad o rendimiento en el navegador. Elegir las guías según el comportamiento que se quiere mejorar. Las tareas de backend, infraestructura, tooling o edición de texto siguen sus propias reglas.

| Caso | Guías de partida | Aplicación en Nodia |
| --- | --- | --- |
| Filtros, tarjetas, tablas o paneles que conviven en distintos anchos | [Estilos por ancho del contenedor](skills/modern-web-guidance/guides/css/size-aware-styling.md), [tablas responsive](skills/modern-web-guidance/guides/ui-atoms/responsive-table.md) | Usar el theme y el perfil de `responsive-design`. Conservar filtros, paginado, foco y el scroll local de las tablas. |
| Modales, drawers, menús, selects o popovers | [Diálogos](skills/modern-web-guidance/guides/ui-components/dialog.md), [menús](skills/modern-web-guidance/guides/ui-components/menu.md) | Revisar nombre accesible, tabulación, Escape y retorno de foco con los componentes MUI compartidos, `BaseModal` y `ConfirmDialog`. Conservar el borrador si falla el guardado. |
| Formularios, errores de validación, autocompletado o envío con Enter | [Validación tras interactuar](skills/modern-web-guidance/guides/forms/validate-input-after-interaction.md), [anuncio de errores](skills/modern-web-guidance/guides/accessibility/accessible-error-announcement.md), [envío con IME](skills/modern-web-guidance/guides/forms/ime-safe-enter-submit.md) | Integrar con los inputs compartidos, React Hook Form, Zod e i18n. Asociar el error al campo, mantener el foco y coordinar su anuncio con Sileo. |
| Temas, scroll o animaciones | [Tema oscuro](skills/modern-web-guidance/guides/visual-design/dark-mode.md), [scrollbars](skills/modern-web-guidance/guides/visual-design/customize-scrollbar-color-and-thickness.md), [movimiento](skills/modern-web-guidance/guides/ui-behaviors/motion.md) | Usar los tokens del theme y los estilos de scroll comunes. Comprobar contraste, ambos temas y `prefers-reduced-motion` según el cambio. |
| Latencia al interactuar, saltos de layout o carga de contenido pesado | [Diagnóstico de INP](skills/modern-web-guidance/guides/performance/identify-inp-causes.md), [renderizado diferido](skills/modern-web-guidance/guides/performance/defer-rendering-heavy-content.md) | Medir por ruta antes y después según [DESIGN.md §10](DESIGN.md#10-rendimiento-y-estabilidad-en-móvil-y-escritorio). Mantener la recuperación local de cargas diferidas y el estado del usuario. |
| Fechas, instantes o calendarios | [Temporal y calendarios](skills/modern-web-guidance/guides/js/support-global-calendar-systems.md) | Distinguir fecha civil, hora e instante. Reutilizar `DateInput`, `TimeInput`, `DateTimeInput` y las utilidades temporales del dominio. |
| Instalación PWA, contenido externo o una nueva API del navegador | [Instalación PWA](skills/modern-web-guidance/guides/pwa/install-web-app.md), [sanitización HTML](skills/modern-web-guidance/guides/security/sanitize-untrusted-html.md) | Revisar compatibilidad y fallbacks. Para PWA seguir [Plan103](../docs/mvp/103-pwa-progressive-implementation-plan.md). Para contenido externo conservar los contratos de Server y la validación de Client. |

1. Leer primero los Markdown locales de `skills/modern-web-guidance/guides/`. Buscar por patrón de interfaz o API si el caso queda fuera de la tabla. Si hace falta el CLI, usar la versión publicada que corresponda a la revisión fijada en `skills/skills-lock.json`.
2. Adaptar el patrón a [DESIGN.md](DESIGN.md), `frontend-quality`, `create-component` y `responsive-design` según el alcance. Las reglas y contratos de Nodia prevalecen al elegir componentes, estilos, estado, validación y permisos.
3. Confirmar soporte en los navegadores objetivo para cada API nueva. Mantener una alternativa usable cuando falte soporte y comprobarla junto con la mejora. Evaluar passkeys, IA del navegador, WebMCP o WASM en el alcance que los solicite, con sus dependencias y permisos.
4. Al entregar, indicar qué guía cambió una decisión y qué se verificó. Reservar `legacy-scan` para una revisión general de modernización solicitada expresamente.

## Checklist Antes de Finalizar

Para cambios de código frontend, comprobar primero las invariantes de `frontend-quality` que aplican al cambio y las regresiones correspondientes. Para cambios exclusivamente documentales o de instrucciones, validar estructura, enlaces y consistencia; no ejecutar pruebas de producto sin necesidad.

Comprobaciones para cambios de código:

```bash
npm run test
npm run typecheck
npm run lint
```

Ejecutar también `npm run build` cuando cambien imports, rutas, dependencias, configuración o integración de librerías. Probar datos ausentes, respuestas inválidas, servicio caído y configuración histórica. Registrar los checks realmente ejecutados, qué se comprobó realmente y qué dependencias o aspectos siguen pendientes.

Si se tocan variables de entorno:

1. Actualizar `.env.example`.
2. Verificar consistencia con `src/config/.envs.ts`.

- Listados CRUD nuevos y adaptaciones móviles: seguir `DESIGN.md` 9.6; tarjetas en xs y tabla desde sm, con una consulta/estado de filtros y paginado compartidos. Referencias: ReservationTable, Modules, Users y Actions.

## Filtro de actividad obligatorio en `Filter`

- Usar exclusivamente `src/components/Filter/components/ActiveStatusSelect` para el criterio de actividad: `SelectSingleInput` con exactamente **Activo / Inactivo / Todos**, traducidos desde `core:active_filter` en ES/EN. No usar switch, checkbox, toggle ni selector local de dos opciones dentro de `Filter` para este criterio.
- Selector y consulta inicial: **Activo**. La acción **Limpiar filtros** restaura Activo. **Todos** es una opción explícita, sin limpiar el select ni mostrar un placeholder: incluye activos/inactivos y omite `is_active_eq` en contratos Ransack o envía `active: "all"` cuando ese es el contrato del endpoint. No alterar el contrato del backend.
- Mantener borrador separado del filtro aplicado; reabrir debe reflejar el estado aplicado. Aplicar/quitar criterio reinicia la página y conserva búsqueda/otros filtros; redimensionar no cambia la selección. Deshabilitar durante carga/mutación correspondiente.
- Aplicar a todos los consumidores de `Filter` con actividad en su contrato, incluidos wrappers de Negocios, Finanzas y Reservas. No inventar actividad en historial monetario/auditoría ni sustituir estados comerciales (ej. reserva confirmada/cancelada). Los switches de formularios de creación/edición siguen el patrón UserModal.

## Campos temporales compartidos

Usar DateInput para fechas civiles, TimeInput para horarios por reserva y DateTimeInput para instantes con zona explícita del recurso. Conservar borradores/ref/validación y el LocalizationProvider único; no añadir inputs nativos type=date. Detalle en [DESIGN.md 9.9](DESIGN.md) y [ADR-025](../docs/architecture/decisions/ADR-025-reservation-calendar-date-inputs.md).

## Rendimiento móvil y escritorio

- Seguir [DESIGN.md sección10](DESIGN.md) y el [plan37](../docs/mvp/37-web-performance-implementation-plan.md), aprobado explícitamente e implementación por etapas en curso. Aplicar frontend-quality/react-best-practices y las skills de componentes/responsive según alcance; conservar stack/theme/contratos. Distinguir patrones ya verificados en DESIGN10.5–10.7 de metas, rutas y aceptación pendientes.
- Medir build productivo por ruta/perfil, con sesión legítima cuando corresponda, entorno sin extensiones y tres ejecuciones comparables. Registrar mediana, LCP/FCP/TBT/CLS, recursos e interacción; separar laboratorio/campo y app/terceros/extensiones. No prometer mejora por estimaciones de cobertura ni cambiar el minificador por código inyectado.
- Preservar auth/permisos, aislamiento por usuario, feedback Sileo, formulario ante fallo, recuperación de escrituras inciertas y estado al redimensionar/refetch. No ocultar errores, quitar funcionalidades o modificar caché de permisos para elevar el score.
- Dividir código por ruta/intención con error/reintento y provider único; no retrasar la tarea principal ni montar duplicados móvil/desktop. Memoización, imports y reflow se corrigen a partir de profiler/grafo/trazas, no por sustituciones globales.
- Cada etapa implementada debe entregar pruebas de comportamiento y medición antes/después; actualizar DESIGN con el patrón final y referencias verificadas, el plan con resultados/pendientes y AGENTS si cambia una regla reusable. Mantener AGENTS como índice y no duplicar detalle del producto.
- GoogleOAuthProvider solo en Login con client ID, antes de GoogleLogin; mantener locale/reintento recuperable y mutación fuera de la frontera que se remonta. Inicio no solicita GIS. Referencias y límites en DESIGN10.5; no mover validación de sesión o logout para reducir carga.
- Editores secundarios por intención: loading/disabled y feedback traducido, reintento local sin recargar la página, foco de regreso y borrador conservado. Ignorar importaciones tardías tras cambio de cuenta/sesión/ruta o desmontaje; compartir importación satisfactoria y permitir retry tras rechazo. Referencia MobileShortcutDialog/useShortcutDialog y medición real en DESIGN10.6; no aplicar automáticamente el retry con recarga de lazyRoute a formularios secundarios.
- Separar metadatos de selectores administrativos del runtime compartido cuando el grafo pruebe ahorro. IconSelect importa iconCatalog directamente; navegación conserva ICON_REGISTRY y resolutores, sin cargar etiquetas/keywords mediante barrels. Mantener claves, catálogo y componentes originales; verificar el grafo transitivo y sesión real. Referencia DESIGN10.7.
- Listas con hijos li válidos; nombre accesible de controles incluye su texto visible ES/EN, con traducciones y foco preservados. Usar `component` para jerarquía semántica y `variant` para estilo. Referencias Sidenav/LanguageSelector/Home en DESIGN10.5.
- No conservar refactors que solo redistribuyen chunks: comparar descarga y primera interacción en ambos perfiles y retirar una variante sin ahorro/regresiva. El experimento health IA de37 fue descartado; conservar validación estricta, caché compartida y preferencias móviles.
- En una misma máquina, ejecutar mediciones y suite completa sin compilaciones pesadas concurrentes; registrar una espera fallida y repetirla aislada antes de atribuir regresión. No modificar tests/timeouts para ocultar el fallo. Referencia y límites en DESIGN10.4/10.6 y evidencia de37.

## Proveedores IA: Agentic y API key

La retirada de Web y el contrato de dos modos se implementan conforme al [plan90](../docs/mvp/90-agentic-api-only-web-retirement.md). Todo proveedor/modo nuevo o cambio de adaptador debe cumplir el [plan91 de incorporación y verificación](../docs/mvp/91-ai-provider-onboarding-verification.md): registrar capacidades reales por selección, verificar UI/contratos/negativos y una inferencia real completada de cada camino habilitado. No atribuir disponibilidad a un flag, clave guardada, login o catálogo; no introducir fallbacks ni listas cerradas de modelos. Client usa exclusivamente `agentic` y `api_key`, etiquetas **Agentic**/**API key**, flags `use_agentic`/`can_use_agentic` y configuración `fields.agentic`. API verde en topbar informa clave configurada, no inferencia. Las selecciones retiradas requieren reconfiguración explícita. Conservar fuentes/evidencias históricas como tales.

Para chat API, aplicar también [A01..A08 del plan91](../docs/mvp/91-ai-provider-onboarding-verification.md#contratos-adicionales-para-chat-api-key): Client verifica selección/caché exactas, booleanos estrictos de tools/imágenes sin MCP ficticio, configuración distinta de inferencia, capacidades por evidencia y borrador/confirmación humana conservados. Los gates compartidos de gateway/permisos, presupuesto por POST, proof HTTP schema3, unknown/ACK sin replay y calificación MIME requieren su evidencia Server/SQL/proveedor; una fixture UI no los acredita. El detalle y los comandos pertenecen al plan91, no a este índice.

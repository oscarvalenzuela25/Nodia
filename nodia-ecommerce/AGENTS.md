# Instrucciones para Nodia Ecommerce

Leer [AGENTS raíz](../AGENTS.md), [MVP](../docs/mvp/README.md) y
[progreso](../docs/mvp/00-progress.md). Retomar el primer paso
pendiente del [índice de ejecución](../docs/features/nodia-ecommerce/implementation/README.md)
y contrastar sus contratos con Server. Registrar decisiones,
verificaciones y pendientes en la documentación del ticket.

Consultar [StyleDesign.md](../StyleDesign.md) en cada cambio frontend.
Aplicar sus pautas de interacción y QA dentro del
[contrato visual de la vitrina](../docs/features/nodia-ecommerce/implementation/storefront-design.md)
y las reglas de Client en el panel privado. La adopción editorial de
Ecommerce del [Plan 125](../docs/mvp/125-nodia-client-editorial-ui.md)
queda aplazada.

## Alcance de cada aplicación

- `nodia-ecommerce` sirve la vitrina pública. EC-F1-01 crea el paquete
  y sus entrypoints con el render calificado en EC-F0-03. F0 prepara
  el laboratorio y la administración inicial.
- La administración se abre desde **Negocios → Market → Ecommerce**
  en `nodia-client`. Aplicar allí su [AGENTS.md](../nodia-client/AGENTS.md)
  y [DESIGN.md](../nodia-client/DESIGN.md). El tab y sus consultas se
  cargan al activarlo. Los cambios comerciales de SKU y la asignación
  de categorías parten de **Market → Productos**.
- Server conserva el módulo vertical Ecommerce, la autoridad por
  negocio y tienda, los DTOs y la proyección pública. Para sus cambios
  aplicar [AGENTS de Server](../nodia-server/AGENTS.md).
- F1.1 publica la vitrina de catálogo. El primer corte de F2 incorpora
  colecciones, atributos y filtros según el contrato de publicación.
  Checkout, pagos y despacho siguen la secuencia acordada.
  [Plan118](../docs/mvp/118-nodia-ecommerce-research-plan.md) ·
  [F0 de Market](../docs/features/nodia-ecommerce/implementation/market-f0.md) ·
  [Secuencia de F1](../docs/features/nodia-ecommerce/implementation/f1-scope.md).

## Stack y composición

Tomar el [manifiesto](../nodia-client/package.json) y el
[lockfile de Client](../nodia-client/package-lock.json)
como referencia para React, TypeScript, Vite, MUI, Emotion, React
Router, TanStack Query, Axios, React Hook Form, Zod, i18next, Sileo
y boneyard-js. Fijar las versiones del paquete independiente al
abrir EC-F1-01 según compatibilidad y evidencia de render. Compartir
primitivas desacopladas cuando ya exista un contrato compatible.

Usar la misma plantilla para tiendas con marcas y catálogos
distintos. La configuración publicada determina idioma, moneda,
marca, secciones y navegación. En resolución de rutas públicas
conservar host, tienda y revisión efectivos. En render de servidor,
crear cliente HTTP y caché por petición. La proyección pública sólo
expone campos autorizados listos para HTML y caché. Mantener borradores
y previsualizaciones en su contexto privado.
[Aplicaciones y transporte](../docs/features/nodia-ecommerce/implementation/client-and-storefront.md) ·
[Render, caché e indexación](../docs/features/nodia-ecommerce/implementation/storefront-seo.md).

## Skills reutilizadas de Nodia Client

Consultar las skills en [nodia-client/skills](../nodia-client/skills)
y su [matriz de activación](../nodia-client/AGENTS.md#skills-locales-y-prioridad-sobre-superpowers).
Leer cada `SKILL.md` aplicable antes de escribir, refactorizar o
revisar código. Usar el perfil de Client al editar el panel de Market,
y el contrato de la vitrina al aplicar los mismos principios al
storefront.

| Trabajo | Skills locales |
| --- | --- |
| Todo cambio de código frontend | [frontend-quality](../nodia-client/skills/frontend-quality/SKILL.md). |
| Componentes, páginas, layouts y tema | [create-component](../nodia-client/skills/create-component/SKILL.md), [frontend-design](../nodia-client/skills/frontend-design/SKILL.md) y [composition-patterns](../nodia-client/skills/composition-patterns/SKILL.md) según el cambio. |
| Diseño adaptable, accesibilidad y APIs web | [responsive-design](../nodia-client/skills/responsive-design/SKILL.md), [accessibility](../nodia-client/skills/accessibility/SKILL.md) y [modern-web-guidance](../nodia-client/skills/modern-web-guidance/SKILL.md). |
| Rendimiento React, build, SSR o prerender | [react-best-practices](../nodia-client/skills/react-best-practices/SKILL.md) y [vite](../nodia-client/skills/vite/SKILL.md), según el runtime calificado. |
| Rutas públicas, metadatos y SEO | [seo](../nodia-client/skills/seo/SKILL.md) junto con el contrato de indexación de Ecommerce. |
| Tipos y pruebas | [typescript-advanced-types](../nodia-client/skills/typescript-advanced-types/SKILL.md) y [vitest](../nodia-client/skills/vitest/SKILL.md) según la tarea. |

## Interacción y calidad

- Confirmar campos, tipos y estados contra los DTOs y casos de uso
  de Server. Los loaders y hooks preservan el ámbito de la tienda.
  Usar respuestas efectivas para precio, disponibilidad y revisión.
- En el panel privado, seguir las reglas de Client para i18n ES/EN,
  feedback de mutaciones con Sileo, carga inicial, reintento y
  formularios que conservan datos ante errores. En la vitrina,
  aplicar sus estados públicos de carga, vacío, error y retiro.
- Conservar navegación semántica y foco visible. Verificar móvil
  y escritorio con textos largos, imágenes ausentes y variantes.
  Aplicar el diseño de cada marca a partir de tokens aprobados.
  [Boceto de la vitrina](../docs/features/nodia-ecommerce/implementation/storefront-design.md).
- Priorizar pruebas de reglas, tipos y componentes atómicos. Usar
  recorridos de integración para autorización, caché, SEO, revisiones
  y aislamiento que una unidad no pueda acreditar. Calificar dos
  tiendas sintéticas antes del piloto.
  [QA y release](../docs/features/nodia-ecommerce/implementation/verification-and-rollout.md).
- Al cambiar una regla funcional, actualizar y enlazar el
  [contexto candidato de NodiaAI](../docs/nodia-ai/knowledge/nodia-ecommerce/README.md)
  según el estándar. Mantener los estados de aprobación e integración
  acordes con la evidencia del alcance.

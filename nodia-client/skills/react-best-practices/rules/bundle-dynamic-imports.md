---
title: Dynamic Imports for Heavy Components
impact: CRITICAL
impactDescription: directly affects TTI and LCP
tags: bundle, dynamic-import, code-splitting, next-dynamic
---

## Diferir código que la vista aún no necesita

Usar `import()` con ruta analizable. Montar el editor o la pestaña secundaria al activarlos. Usar `lazy` y un límite de `Suspense` o la carga de rutas de React Router, según el destino. Conservar un estado de carga acotado y reintento local que respete el borrador, el foco y el ámbito.

Verificar en red que el chunk y las solicitudes aparecen después de la acción correspondiente. Para catálogo, conservar en el primer HTML los enlaces, el contenido indexable y los medios principales. [Carga por intención en Client](../../../DESIGN.md#106-patrón-verificado--editor-secundario-por-intención-2026-10-10) · [Referencia de lazy](https://react.dev/reference/react/lazy).

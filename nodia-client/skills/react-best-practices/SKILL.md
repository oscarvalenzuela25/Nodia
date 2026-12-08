---
name: vercel-react-best-practices
description: Medir y optimizar render, hidratación, carga diferida y dependencias de datos en React con Vite o React Router. Usar cuando un cambio afecta el build, los tiempos por ruta o el trabajo de render del catálogo.
license: MIT
metadata:
  author: vercel
  version: "1.0.0"
---

# Rendimiento de React

Guía adaptada de Vercel Engineering al stack de Nodia. Seleccionar reglas según lo que se mida en la ruta afectada.

1. Consultar [DESIGN §10](../../DESIGN.md#10-rendimiento-y-estabilidad-en-móvil-y-escritorio) para Client y la [prueba de render](../../../docs/features/nodia-ecommerce/implementation/storefront-seo.md) para la vitrina. Registrar el perfil y la ruta con costes observables antes de cambiar carga, CSS, caché o render.
2. Mantener identidad, foco y estado al diferir una vista. En Client, comprobar de nuevo cada efecto ante cambios de negocio, reintento y respuesta tardía. Para Market → Ecommerce, medir requests y chunks antes y después de activar la pestaña. [Entrada de Market](../../../docs/features/nodia-ecommerce/implementation/market-f0.md).
3. En Client la compilación ya incorpora React Compiler. Medir antes de añadir memoización manual. Conservar claves de TanStack Query con el ámbito completo y una única fuente por intención. En la vitrina, tomar la primera representación del loader o de la revisión publicada y aislar la hidratación por solicitud o trabajo de render.
4. Comprobar tipos, build, carga inicial y navegación posterior. Para la vitrina probar dos hosts con datos diferentes, caché fría y caliente y retirada de contenido.

| Cambio | Referencias |
| --- | --- |
| Cascadas de red | [Lecturas en paralelo](rules/async-parallel.md) · [Dependencias parciales](rules/async-dependencies.md) |
| Paquetes grandes y carga diferida | [Imports analizables](rules/bundle-analyzable-paths.md) · [Imports específicos de MUI](rules/bundle-barrel-imports.md) · [Import dinámico](rules/bundle-dynamic-imports.md) · [Carga por intención](rules/bundle-conditional.md) |
| Listeners y extras | [Eventos globales](rules/client-event-listeners.md) · [Terceros](rules/bundle-defer-third-party.md) · [Scripts opcionales](rules/rendering-script-defer-async.md) |
| Render e hidratación | [Estado por render](rules/server-no-shared-module-state.md) · [Datos de loader](rules/server-serialization.md) · [Primer render estable](rules/rendering-hydration-no-flicker.md) · [Recursos críticos](rules/rendering-resource-hints.md) |
| Estado React | [Estado derivado](rules/rerender-derived-state-no-effect.md) · [Transiciones](rules/rerender-transitions.md) · [Componentes estables](rules/rerender-no-inline-components.md) |
| Coste de JavaScript | [Mapas de búsqueda](rules/js-index-maps.md) · [Trabajo no crítico](rules/js-request-idle-callback.md). Consultar las demás reglas de `rules/` según el perfil. |

---
title: Prevent Hydration Mismatch Without Flickering
impact: MEDIUM
impactDescription: avoids visual flicker and hydration errors
tags: rendering, ssr, hydration, localStorage, flicker
---

## Componer un primer render estable

Construir la representación del servidor y la primera representación del navegador desde la misma revisión, tema, locale y datos. En Ecommerce cada host conserva su ámbito y la caché de Emotion es por solicitud o render. Reservar dimensiones para los medios y comprobar el CSS inicial y los activos referidos por la build que lo creó.

Leer `window`, preferencias persistidas y APIs de navegador una vez que el componente puede usarlas. Resolver preferencias visuales con el tema y CSS del destino cuando sea posible. Probar HTML sin JavaScript y la hidratación con dos hosts y revisiones diferentes. [Contrato de render](../../../../docs/features/nodia-ecommerce/implementation/storefront-seo.md) · [hydrateRoot](https://react.dev/reference/react-dom/client/hydrateRoot).

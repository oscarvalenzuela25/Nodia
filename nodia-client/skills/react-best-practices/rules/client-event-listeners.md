---
title: Deduplicate Global Event Listeners
impact: LOW
impactDescription: single listener for N components
tags: client, event-listeners, subscription
---

## Compartir listeners globales cuando haya varios consumidores

Usar un listener local con cleanup si sólo un componente consume el evento. Si varios componentes activos escuchan la misma fuente global, compartir la suscripción en el provider o store existente y eliminar el listener cuando se retire el último consumidor. Registrar y limpiar con el mismo objetivo y opciones. Reservar `useSyncExternalStore` para lecturas de una fuente externa que necesita instantáneas coherentes. [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore).

---
title: Dependency-Based Parallelization
impact: CRITICAL
impactDescription: 2-10× improvement
tags: async, parallelization, dependencies
---

## Paralelizar por dependencia real

Iniciar lecturas independientes juntas. Encadenar una segunda lectura a la que determina su entrada. Pasar la misma señal de cancelación y comprobar el ámbito resuelto antes de pedir recursos de una tienda.

```ts
const [navigation, listing] = await Promise.all([
  loadPublishedNavigation(store, signal),
  findPublishedListing(store, slug, signal),
])
```

Si la tercera lectura depende de `listing`, enlazarla desde su promesa cuando resulte útil. Si el contrato de Server puede devolver la proyección completa, preferir esa consulta frente a una solicitud por ficha.

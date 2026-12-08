---
title: Suppress Expected Hydration Mismatches
impact: LOW-MEDIUM
impactDescription: avoids noisy hydration warnings for known differences
tags: rendering, hydration, ssr, nextjs
---

## Revisar diferencias de hidratación

Corregir primero las diferencias de revisión, locale, render o tema según [el primer render estable](rendering-hydration-no-flicker.md). React admite `suppressHydrationWarning` para un único nodo cuya diferencia sea inevitable. Usarlo después de localizar y documentar la causa. Confirmar hidratación, contenido y navegación con la misma entrada inicial. [Advertencias de hidratación en React](https://react.dev/reference/react-dom/client/hydrateRoot#suppressing-unavoidable-hydration-mismatch-errors).

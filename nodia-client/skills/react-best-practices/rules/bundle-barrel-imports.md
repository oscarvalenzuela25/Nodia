---
title: Avoid Barrel File Imports
impact: CRITICAL
impactDescription: 200-800ms import cost, slow builds
tags: bundle, imports, tree-shaking, barrel-files, performance
---

## Usar entradas específicas en dependencias grandes

Comprobar el coste en frío y el árbol de módulos. En MUI y los iconos seguir los imports específicos que usa Nodia Client, en especial en el punto de entrada y las rutas con carga diferida.

```tsx
import Button from '@mui/material/Button'
import SearchIcon from '@mui/icons-material/Search'
```

Los `index.ts` propios pueden mantener una API pequeña. Si un import abre todo un módulo o bundle, medir el árbol y ajustar sólo las rutas que quedan afectadas. [Optimización del bundle de MUI](https://mui.com/material-ui/guides/minimizing-bundle-size/).

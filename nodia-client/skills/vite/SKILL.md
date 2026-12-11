---
name: vite
description: Vite build tool configuration, plugin API, SSR, and Vite 8 Rolldown migration. Use when working with Vite projects, vite.config.ts, Vite plugins, or building libraries/SSR apps with Vite.
metadata:
  author: Anthony Fu
  version: "2026.1.31"
  source: Generated from https://github.com/vitejs/vite, scripts at https://github.com/antfu/skills
---

# Vite

Usar la versión del manifiesto y del lockfile del paquete. En [Nodia Client](../../package.json) la base es Vite 8 con TypeScript y ESM. Conservar los plugins, alias, targets y comandos de su [configuración](../../vite.config.ts). Revisar la guía de migración sólo cuando se cambie de versión.

Las variables con prefijo `VITE_` pueden quedar en el cliente. Mantener la configuración y las credenciales del render en el entorno de servidor cuando sólo ese entorno las consume. [Variables y modos en Vite](https://vite.dev/guide/env-and-mode.html).

## Core

| Topic | Description | Reference |
|-------|-------------|-----------|
| Configuration | `vite.config.ts`, `defineConfig`, conditional configs, `loadEnv` | [core-config](references/core-config.md) |
| Features | `import.meta.glob`, asset queries (`?raw`, `?url`), `import.meta.env`, HMR API | [core-features](references/core-features.md) |
| Plugin API | Vite-specific hooks, virtual modules, plugin ordering | [core-plugin-api](references/core-plugin-api.md) |

## Build, prerender y SSR

- Client genera una SPA. La configuración existente integra Vite y Vitest y conserva alias y transformaciones entre desarrollo, build y pruebas.
- Para el candidato React Router Framework Mode, usar la configuración, loaders y entrypoints de Router. La prueba de Ecommerce compara prerender por publicación y SSR con caché sobre la misma build. Usar el build y manifiesto verificados, resolver host y revisión antes de servir y comprobar HTML, datos de navegación e hidratación con el mismo ámbito. [Contrato de render](../../../docs/features/nodia-ecommerce/implementation/storefront-seo.md) · [Prerender de React Router](https://reactrouter.com/how-to/pre-rendering).
- Consultar [Build y SSR de bajo nivel](references/build-and-ssr.md) para integración del runtime, salidas multipágina o uso de la API JavaScript de Vite. [SSR en Vite](https://vite.dev/guide/ssr).

## Referencias según el cambio

| Tema | Referencia |
| --- | --- |
| Plugins compartidos por navegador y servidor | [Environment API](references/environment-api.md) |
| Migración a Rolldown y Oxc | [Migración de Vite 8](references/rolldown-migration.md) · [Documentación de migración](https://vite.dev/guide/migration) |

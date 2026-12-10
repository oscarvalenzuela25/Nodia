---
title: Avoid Shared Module State for Request Data
impact: HIGH
impactDescription: prevents concurrency bugs and request data leaks
tags: server, ssr, concurrency, security, state
---

## Mantener identidad y recursos por render

El proceso de render puede atender varias tiendas a la vez. Resolver el ámbito por solicitud o trabajo y pasar la identidad efectiva a loaders y servicios. Crear QueryClient, caché de Emotion y transporte con estado por render cuando el runtime los requiera. Conservar en alcance de módulo recursos inmutables y funciones puras.

Para persistir una representación pública, usar la clave y revisión del catálogo verificadas por el contrato de entrega. Probar A y B con el mismo slug simultáneamente y repetir con caché caliente. [Ámbito y caché del storefront](../../../../docs/features/nodia-ecommerce/implementation/storefront-seo.md).

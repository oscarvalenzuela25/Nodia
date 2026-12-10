---
title: Project Loader Data for the Browser
impact: HIGH
impactDescription: reduces data transfer size
tags: server, loader, serialization
---

## Proyectar datos de loader para el navegador

En React Router, el loader construye los datos que necesita el árbol y su navegación. Usar la proyección pública de Server y seleccionar los campos que la UI usa. Verificar la pertenencia al host antes de serializar. La configuración de sesión, credenciales, PII y objetos internos del Server quedan fuera del HTML y de los datos públicos de navegación.

Comprobar HTML, respuesta de datos e hidratación con la misma tienda y revisión. Medir bytes y evitar pedir de nuevo en el montaje lo que ya entregó el loader. [Carga de datos en React Router](https://reactrouter.com/start/framework/data-loading) · [Contrato de publicación](../../../../docs/features/nodia-ecommerce/implementation/storefront-seo.md).

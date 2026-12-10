# EC-F1-01 — Dos tiendas en un build de Nodia Ecommerce

Ronda local del 2026-12-10 en `codex/nodia-ecommerce-f0-implementation`,
sobre la base `fa14b8a0a`. Perfil sintético. La activación de dominios y la
revisión publicada son fixtures de laboratorio. La gestión desde Market
continúa en EC-F1-02 y la escritura de publicaciones en EC-F1-04.
[Contrato del ticket](../features/nodia-ecommerce/implementation/client-and-storefront.md#base-implementada) ·
[Perfiles](../features/nodia-ecommerce/implementation/storefront-pilot-profile.md) ·
[QA](../QA/nodiaEcommerce.md#vitrina-base--ec-f1-01).

## Candidato y preparación

- Node 24.22.2 y npm 11.19.1. React 19.2.8, React Router Framework Mode
  8.5.4, Vite 8.4.2, TypeScript 6.0.3, MUI 9.3.1 y Zod 4.6.7.
  Se actualizaron las dependencias del paquete nuevo a versiones
  compatibles con parches disponibles y se repitió el QA del artefacto.
  La auditoría de su lockfile reportó cero avisos al momento de verificar.
  [Lockfile](../../nodia-ecommerce/package-lock.json) ·
  [Avisos de React Router](https://github.com/remix-run/react-router/security/advisories).
- Nest compilado con PostgreSQL 16.15 y Redis 7.4.11 descartables.
  Instalación completa con 105 migraciones. La última fue
  `CreateEcommerceStorefrontBootstrap1794290000000`.
- Los dos negocios y borradores se crearon mediante HTTP de Market. El
  fixture asoció cada tienda a su dominio canónico, activó su estado y
  sembró la revisión publicada de la plantilla `standard` v1. Cada
  borrador privado quedó en revisión 2 con un título exclusivo. La
  publicación de cada tienda provenía de su proyección independiente.
- SHA-256 de `build/server/index.js`: `a1df3839b82c32179ffd0aab3a429a8e957f5c6310aadfcbbc9b7b4c3f43957a`.
  SHA-256 del árbol de `build/`: `3413c04faaa0462e9abc3d79fac982a5b9c7c1b6e8835baa0158323047836c0e`.
  La huella del árbol ordena las rutas relativas y concatena cada ruta
  y SHA-256 individual. Las dos tiendas reutilizaron ocho referencias
  JS/CSS idénticas del HTML inicial.

## Resultado por host

| Host | Revisión | Inicio y Productos | Nosotros | Marca y tema |
| --- | --- | --- | --- | --- |
| `a.ecommerce.test` | 1 | `200` / `200`. «Tu almacén de todos los días», introducción de despensa y cuidado del hogar. | `404`, oculto en la navegación. | Almacén Naranjo, `#fffaf3` y `#933e27`. |
| `b.ecommerce.test` | 2 | `200` / `200`. «Objetos para tu casa», introducción de textiles y madera. | `200`, visible en la navegación. | Casa Bruma, `#faf8f2` y `#404830`. |

- **ECO-01 y ECO-02.** HTTP comprobó HTML con títulos, enlaces, canonical
  HTTPS por host, CSS y `noindex` para hosts de prueba. Edge 158.0.4370.61
  abrió la navegación de Naranjo a 390 px y de Bruma a 1440 px sin
  desbordes. Dominio y ruta desconocidos devolvieron `404`. Cero llamadas
  del navegador a la API o a rutas `.data`. Compra desactivada en Server.
- **ECO-03.** El OpenAPI compilado expuso el DTO, ambas cabeceras
  y las respuestas `200`, `403`, `404` y `503`. Edge con un único `super_admin` abrió Naranjo desde Market y
  Bruma desde el enlace privado directo con el contenido de su propio
  borrador. Client reutilizó el build de EC-F0-09, revisión
  `de357ed9ca2e90165936dbfe`. La vitrina omitió ambos borradores y la
  credencial. La cabecera `X-Forwarded-Host` con el host opuesto conservó
  la tienda del host real. Server devolvió `403` para las claves ausente
  e incorrecta. La integración probó clave interna contra rutas privadas,
  ausencia de publicación, dominio pendiente, alias, revocación,
  retirada, precisión bigint y rechazo de asociación cruzada.
- **ECO-04.** Una pausa de Server devolvió `503` en ambas vitrinas,
  `noindex` y caché privada. Tras reanudar, las dos volvieron a `200`.
  El enlace Reintentar recuperó el Inicio de Naranjo en Edge. El handler compilado generó cinco documentos por
  host y ruta sin cambiar el build. Nginx 1.28.3 sirvió esos archivos con
  Server pausado. Las respuestas `200` coincidieron byte por byte con
  sus archivos. Nosotros de Naranjo y el host desconocido dieron `404`.
  Edge abrió Nosotros de Bruma desde el archivo servido por Nginx
  durante la pausa.

## Repetición y límite de la evidencia

1. Compilar Server con `npm run build` y ejecutar
   `node test/business-ecommerce-storefront.integration.mjs` en
   `nodia-server`. La integración prepara y retira PostgreSQL 16 y
   prueba el contrato HTTP de bootstrap. También pasaron las dos
   regresiones de Market, 26 pruebas focalizadas de Server y las 47
   comprobaciones de instalación/migración.
2. Ejecutar el job de Ecommerce en `nodia-ecommerce`. En Linux y Windows
   pasaron instalación desde lockfile, typecheck, lint, 17 pruebas
   unitarias, build y la prueba de HTML compilado en `npm run test:build`.
   La selección de CI pasó 27 pruebas con un caso de nombres de archivo
   omitido en Windows. `actionlint` validó el workflow.
3. Para el recorrido integrado, iniciar Server sobre una base de
   laboratorio migrada. Para cada perfil, crear negocio y borrador con
   `POST /api/v1/business` y `POST /api/v1/ecommerce/stores`, usando
   sesión autorizada y clave de idempotencia para el alta de tienda.
   Con sus IDs, marcar la tienda activa, asociar su host canónico
   activo en `ecommerce_store_domains` e insertar su revisión JSON en
   `ecommerce_storefront_publications` dentro de una transacción
   exclusiva del fixture. Usar el [contrato de integración](../../nodia-server/test/business-ecommerce-storefront.integration.mjs)
   y los títulos y colores del perfil. Con la misma clave efímera
   en ambos procesos, configurar el origen fijo de Server y
   ejecutar `npm run start`. Usar `curl --resolve` o la resolución de
   host de Edge. Probar los [casos ECO-01 a ECO-04](../QA/nodiaEcommerce.md#vitrina-base--ec-f1-01).
   Para la comprobación de archivos invocar `renderStorefront` con una
   `Request` HTTPS por host/ruta y guardar cada respuesta `200` en el
   directorio de su host. Descargar por Nginx con la API pausada.
4. Al cerrar la ronda, Market devolvió `204` al finalizar la sesión.
   Se retiraron los procesos, contenedores, red y credenciales
   temporales. La promoción a producción, DNS/TLS comercial, vigencia
   de caché externa y regeneración por evento quedan para los tickets
   de adopción.

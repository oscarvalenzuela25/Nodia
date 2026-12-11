# EC-F1-20 — Preview de Nodia Ecommerce en Cloudflare Pages

Ronda del 2026-12-11. El proyecto Direct Upload
`nodia-ecommerce-pilot` entregó Almacén Naranjo sintético desde la rama
`ec-f1-20-preview`. Se comprobó el alias mediante el marcador de build.
[Despliegue inmutable](https://71c6afff.nodia-ecommerce-pilot.pages.dev) ·
[Alias de preview](https://ec-f1-20-preview.nodia-ecommerce-pilot.pages.dev).

## Procedencia y entrega

| Campo | Valor observado |
| --- | --- |
| Rama y fuente | `codex/nodia-ecommerce-f0-implementation`, `42c845fc820df0cac9fb9190b3da54762649d8f3` |
| CI | `48708408027`, intento `1`, resultado `success` |
| Artefacto | `16484448657`, ZIP de 292.641 bytes |
| SHA-256 del ZIP | `3469df04bcb264fea3c0c714bdd48f829391492c3a4a7a7de6d3ac73078669eb` |
| SHA-256 del build de vitrina | `392d430df87b29d2d4738412ec72afb504b42941549b46773826751f02478a28` |
| SHA-256 del manifiesto de archivos públicos | `5a5b5f94b843fa35dff72ed9e249afe5ad0b380cd54acd2aac6834a67bc909b9` |
| ID de preview | `71c6afff-091c-4f24-805c-2eb6d4ea4a54` |
| Producción antes y después | `e158ff6d-e8ed-4cf6-be67-1540b914be12`, rama `piloto` |
| SHA-256 de Inicio estable antes y después | `2bd6e3930f57346616fd3723a5ee1a9dd6acd6ee479848593dad1dc715ce38f6` |

Se descargó el ZIP oficial del CI exitoso y se verificaron su digest,
el identificador de fuente y cada archivo del manifiesto. El cargador de
CD de la rama usó Wrangler 4.170.0 y la sesión local autorizada de
Cloudflare en memoria. El API comprobó proyecto y rama de producción
antes y después del envío. La reconciliación con el mismo recibo
recuperó el mismo ID de preview.
[Corrida de CI](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48708408027) ·
[Artefacto](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48708408027/artifacts/16484448657) ·
[Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/).

## Resultados de QA

- **ECO-34.** El exportador rechazó el host ajeno y el ID de Casa
  Bruma contra el hostname de Naranjo. El paquete inicial incluyó seis
  documentos, un JPEG y archivos versionados. El ensayo local y CI usaron
  PostgreSQL descartable.
- **ECO-35.** La revisión de precio `6` regeneró sitemap, catálogo,
  categoría y ficha de Leche entera. Reutilizó Inicio, Nosotros, la
  ficha de Té negro y robots. El retiro `7` regeneró tres documentos,
  reutilizó cuatro y excluyó la ficha, el JPEG y su entrada de sitemap.
- **ECO-36.** Por HTTPS se verificaron los 32 archivos entregados
  por Pages, con SHA-256 idénticos al artefacto. `_headers` es la
  configuración de Pages. Los seis documentos declararon el canónico
  estable, todos los HTML comprobaron `noindex`, la ruta ausente devolvió
  `404` y el JPEG se entregó como `image/jpeg`. Edge navegó desde Inicio
  por Bebidas a Leche entera. A 390 px el ancho del contenido fue
  390 px, la imagen se decodificó y el registro de consola estuvo
  limpio. La captura local quedó en
  `output/playwright/ecommerce-f1-20-preview-ficha-390.png`.
- **ECO-37.** La suite de dominios comprobó proyecto ajeno, error de
  HTTPS, actor y tienda incompatibles, repetición por clave, colisión
  entre negocios, revocación y auditoría. La migración se probó en
  PostgreSQL aislado. La vinculación real corresponde a EC-F1-21.

La revisión `5` se exportó en 195 ms en el runner de CI. Antes del
marcador de build, la captura ocupó 760.564 bytes. El máximo RSS del
proceso de la fixture fue 361.356 KiB e incluye el laboratorio Nest.
Es una medición del runner, y Pages entrega los archivos sin runtime
adicional en el VPS. Se retiraron la base efímera y la sesión de Edge.

## Automatización y siguiente corte

Se creó `ecommerce-pages-preview` en GitHub con política exclusiva para
`development` y variable `CLOUDFLARE_ACCOUNT_ID`. El primer preview usó
el mismo cargador de la rama con el artefacto exacto, desde la sesión
autorizada local.

El 2026-12-11 se creó `nodia-ecommerce-pages-preview-github` con sólo
`Pages Write` en la cuenta del proyecto. GitHub confirmó
`CLOUDFLARE_API_TOKEN` en `ecommerce-pages-preview`. El entorno
`production` conserva su política de `master`.

El CD automático del merge `6fc55a99` consumió el CI
`48714493089` y publicó el preview `62de7a69` en el mismo proyecto.
El recibo confirmó el mismo despliegue `e158ff6d` y el mismo SHA-256
de Inicio en el dominio estable antes y después.
[CD automático](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48716737227) ·
[Preview del merge](https://62de7a69.nodia-ecommerce-pilot.pages.dev) ·
[Recibo](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48716737227/artifacts/16488018056).

El preview de F1.1 ofrece navegación estática por documentos. Búsqueda,
variantes por query y paginación corresponden a la entrega con origen.
El alcance comercial y la asociación del dominio estable al catálogo
real se verifican en EC-F1-21.
[Operación](../../ops/ci/README.md#preview-de-nodia-ecommerce-en-cloudflare-pages) ·
[Release](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-20--paquete-staging-y-migración).

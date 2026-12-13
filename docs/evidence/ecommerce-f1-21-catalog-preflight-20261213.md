# EC-F1-21 — Preactivación del catálogo con el corte en pausa

13 de diciembre de 2026, hora de Santiago. Rama
`codex/nodia-ecommerce-f0-implementation`.
La CI `49062638993` del candidato `6efe978e1` pasó EC-F1-20
con el paquete SSR, el ensayo de migración y dos tiendas sintéticas.
La ronda de EC-F1-21 abarcó la comprobación pública de solo lectura y
el catálogo sintético con compras deshabilitadas.
[CI del candidato](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49062638993) ·
[Alcance del piloto](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-21--habilitar-las-tiendas-del-piloto).

## Host estable y referencia

La ronda usó 47 solicitudes anónimas GET y HEAD en cURL con
verificación TLS. El subdominio estable y su proyecto de Pages
conservaron la captura sintética del recibo anterior. El SHA-256
del cuerpo de Inicio obtenido con cURL en el host estable, el host
de Pages y el hash histórico `e158ff6d` fue
`2bd6e3930f57346616fd3723a5ee1a9dd6acd6ee479848593dad1dc715ce38f6`.

| Comprobación pública | Resultado |
| --- | --- |
| `ecommerce.nodia-tools.cv` | Inicio y Productos `200`. Carrito y checkout `404` por GET y HEAD, con `no-store`. |
| Indexación del snapshot | `noindex,nofollow`. Los canónicos y el sitemap siguen apuntando a `nodia-ecommerce-pilot.pages.dev`, como en la captura sintética. |
| Caché | El HTML del catálogo se revalida. Los assets versionados conservan la política inmutable. |
| Preview de referencia cualificado | La raíz lleva a `/demo`. Los visores anónimos de demo y preview conservan `private,no-store` y `noindex,nofollow`. El marcador público indica `acceptsNewOrders=false`. Carrito y checkout responden `404`. |
| Snapshot anterior de referencia | Sus tres visores retirados devuelven `404`. |

La comparación del hash identifica la respuesta obtenida con cURL.
En el dominio propio, urllib recibió los mismos bytes con una
inserción adicional de 367 bytes. La lectura pública coteja HTML,
cabeceras y accesibilidad de rutas.
La identidad administrativa del despliegue y las cuentas de pago
quedan fuera de esa comprobación.
[Vitrina estable](https://ecommerce.nodia-tools.cv/) ·
[Captura histórica](https://e158ff6d.nodia-ecommerce-pilot.pages.dev/) ·
[Preview de referencia](https://ec-f1-21e-reference.nodia-ecommerce-pilot.pages.dev/) ·
[Recibo de referencia ECO-REF-12](ecommerce-f1-21e-reference-pages-preview-20261212.md).

## Catálogo A/B en laboratorio

Con Node 24.22.2 pasaron 25 casos de snapshots y conectores de Pages
simulados. Las integraciones de contenido y caché con PostgreSQL
desechable confirmaron publicación y restauración por host,
invalidación selectiva de precio, retiro de ficha y medio y
exclusión del sitemap. La otra tienda conservó su caché vigente.

El recorrido desde Market usó Edge 159.0.4402.55, una sesión de
`super_admin` de laboratorio y PostgreSQL 16.15 desechable con la
migración `1794540000000`. Los hashes locales del módulo Ecommerce,
el manifiesto PWA y los 36 assets de vitrina coincidieron con CI.
La parte SSR del navegador fue el build local de Windows.

| Caso | Resultado en Market y la vitrina |
| --- | --- |
| ECO-38 | Ambas tiendas publicaron la revisión 1. La ficha de pan de Almacén Naranjo pasó de `404` a `200` con el precio de CLP 2.290, medio del propio host y sitemap actualizado. |
| ECO-39 | Market aceptó el cambio a CLP 2.790. La ficha mostró ese importe tras la invalidación. Casa Bruma conservó su propio precio de CLP 24.990. |
| ECO-40 | Market retiró la ficha. Ficha y medio devolvieron `404`, el sitemap dejó fuera la ruta y el SKU siguió en Market. Bruma conservó ficha, medio y caché. |

Al republicar, Almacén Naranjo recuperó ficha, medio y sitemap en
la revisión 13 a CLP 2.790. La exportación de Casa Bruma mantuvo
la revisión 6 y los mismos 52 hashes en las cinco etapas.
El bootstrap de ambas tiendas mantuvo `acceptsNewOrders=false`.
Carrito y checkout devolvieron `404` durante el ensayo.

El primer intento acelerado recibió `429`. La repetición con
pausas de 11 segundos completó las comprobaciones con los mismos
límites de Server. El cierre de sesión devolvió `204`. Se retiraron
los contenedores, la red y los listeners temporales. El resumen
del ensayo y las capturas quedan en `.tmp/ec-f1-21-qa-20261213`.

## Puerta de activación

El corte estable y las compras reales permanecen pausados según la
instrucción vigente. El cierre de EC-F1-21 requiere confirmar el
comercio y sus responsables, el catálogo y los SKU autorizados, y
los resultados de calificación por cuenta para el alcance comercial.
El perfil del piloto mantiene esas confirmaciones pendientes.
La preactivación cerró con éxito. Para esta ronda el usuario
autorizó usar ese resultado para iniciar las pruebas de recuperación
de EC-F1-22 en laboratorio.
[Confirmaciones del comercio](../features/nodia-ecommerce/implementation/storefront-pilot-profile.md#confirmaciones-del-comercio).

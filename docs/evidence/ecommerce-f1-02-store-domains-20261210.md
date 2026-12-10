# EC-F1-02 — Configuración, dominios y permisos por tienda

Ronda local del 2026-12-10 en `codex/nodia-ecommerce-f0-implementation`
sobre `533500ebe`. Perfiles Almacén Naranjo y Casa Bruma. Las
revisiones públicas de los perfiles son fixtures separados de los
borradores de Market. El alta de dominios, permisos y cambios de estado
se ejecutó por las rutas de la aplicación.
[Contrato](../features/nodia-ecommerce/implementation/platform-catalog-inventory.md#corte-de-vitrina) ·
[Casos](../QA/nodiaEcommerce.md#tienda-dominios-y-permisos--ec-f1-02).

## Entorno

- Node 24.22.2 y npm 11.19.1. Server compilado, PostgreSQL 16.15,
  Redis 7.4.11 y una red Docker descartable. Se instalaron 107
  migraciones y arrancaron la API y OpenAPI. La última migración
  fue `AddEcommerceDomainVerification1794310000000`.
- Edge 158.0.4370.61. Client compilado en loopback y una sola
  cuenta sintética `super_admin` para el panel. Bruma se abrió desde
  el enlace directo de Market. Las vitrinas se
  probaron como visitante. El cliente resolvió los hosts
  `.ecommerce.test` a loopback durante la ronda.
- El worker de Server consultó un resolver DNS de la red de
  laboratorio. Verificó el marcador del vhost en Nginx 1.28.3
  mediante HTTPS con un certificado de prueba confiado por Node.
  El ingreso era fijo. Las respuestas DNS de los fixtures y el
  certificado se usaron sólo en esa red. Una regresión comprueba que
  un override de DNS vacío conserva el resolver del sistema.
- El SHA-256 de `nodia-ecommerce/build/server/index.js` fue
  `a191aecfaf4cb7b9f17f238fc5170eb4d80e34d5477dad550964351d98a30687`.
  Ambos perfiles cargaron los mismos ocho assets JS/CSS iniciales.

## Casos verificados

| Caso | Comprobación | Resultado observado |
| --- | --- | --- |
| ECO-05 | Abrir Market y activar Ecommerce. Editar Configuración en dos pestañas. | Cero solicitudes o descargas de Ecommerce antes de seleccionar la pestaña. Los tres paneles administrativos tienen chunks separados. La edición concurrente devolvió `200`. El guardado obsoleto devolvió `409` con el texto intacto. Editar el nombre privado conservó la identidad pública de Naranjo. |
| ECO-06 | Registrar Naranjo desde Edge. Comprobar con TXT ausente y luego instalar su valor en el resolver privado. Registrar Bruma y un dominio sin marcador HTTPS. | Alta `201` y verificación `202`. Market mostró el TXT ausente y permitió reintentar. Naranjo y Bruma quedaron activos tras DNS y HTTPS. El host con TXT correcto y marcador ausente quedó en `pending_tls` con `TLS_ENDPOINT_MISMATCH` y vitrina `404`. |
| ECO-07 | Activar ambas tiendas, abrirlas con el mismo build y probar alias, cambio de principal, pausa y retiro. | Naranjo y Bruma devolvieron `200` con su contenido y canonical. El alias de Naranjo redirigió `308` a su principal y conservó la ruta. Cambiar el principal invirtió el destino. Revocar el alias devolvió `404` y restauró el principal disponible. Bruma pausada sirvió `200` y retirada devolvió `404`. Naranjo siguió en `200`. |
| ECO-08 | Otorgar lectura desde Permisos y recuperar un ajuste con pérdida controlada de respuesta. Probar colaboraciones, revocación y recibos en PostgreSQL. | Market confirmó `store:read`. El ajuste se guardó y su recibo se recuperó en Edge con una sola mutación y el formulario intacto. El servidor rechazó edición del lector, ámbito ajeno y acceso retirado. |

El alta simultánea del mismo host quedó limitada por PostgreSQL. Una
alta de `A.ECOMMERCE.TEST.` desde Bruma, con el host reservado en Naranjo,
devolvió `409 DOMAIN_IN_USE`. Las integraciones también comprobaron
activación concurrente de una misma revisión, cambio canónico,
desafío vencido con renovación, revocación con verificación en curso
y recuperación de un lease expirado. La tabla de eventos persistió
cambios de principal, activación de alias, revocación y estado. Tras
recompilar Server se repitió el alta y la verificación de un alias,
la redirección y su revocación sobre el esquema de la ronda.

## Repetición

1. Compilar `nodia-server` y aplicar migraciones en una base
   descartable. Ejecutar las integraciones de
   [administración](../../nodia-server/test/business-ecommerce-store-admin.integration.mjs),
   [dominios](../../nodia-server/test/business-ecommerce-domains.integration.mjs)
   y [bootstrap](../../nodia-server/test/business-ecommerce-storefront.integration.mjs).
   Las regresiones F0 y las 47 comprobaciones de instalación/migración
   pasaron con el módulo ampliado.
2. Compilar Client y la vitrina desde sus lockfiles. Pasaron el typecheck
   y el build de las tres aplicaciones, lint focalizado de Client, lint
   de Server y vitrina, 26 pruebas focalizadas de Client, 47 de Server y
   22 de vitrina. La prueba del handler compilado comprobó Inicio A/B
   y `308`. `actionlint` validó el workflow.
3. Para probar DNS/TLS reales con los [perfiles sintéticos](../features/nodia-ecommerce/implementation/storefront-pilot-profile.md),
   iniciar un resolver y un ingreso HTTPS aislados. Configurar Server
   con su clave de desafío, resolver de laboratorio e ingreso fijo.
   Confiar únicamente el certificado de esa ronda en el proceso
   de Server. Completar el alta, agregar el TXT emitido por el panel
   y comprobar el marcador en cada vhost.
4. La ronda cerró la sesión de Market con `204` y retiró los procesos,
   contenedores, red y credenciales sintéticas. La adopción del dominio
   de comercio, su certificado y la vigencia de la entrega estática
   se verifican en el corte de despliegue.

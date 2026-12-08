# EC-F0-02 — Dominios y aislamiento entre tiendas

Ensayo local del 2026-12-08 en `codex/nodia-ecommerce-f0-implementation`,
partiendo de `564596424` y ejecutando el mismo build de Server de
`7d3be2501`. Se recreó la base descartable de EC-F0-01 con 100
migraciones, PostgreSQL 16.15, Redis 7.4.11 y Node 24.22.2.
[Base del laboratorio](ecommerce-f0-01-baseline-20261208.md) ·
[Casos de EC-F0-02](../features/nodia-ecommerce/implementation/feasibility.md#ec-f0-02--probar-ámbito-y-dominio).

Las pruebas de autoridad usaron la API compilada de Negocios y su
persistencia real. El ensayo de tienda usó `ecommerce_probe`, un
esquema candidato de PostgreSQL con una FK a los negocios creados por
la API, más un origen y un proxy HTTPS descartables. Las fichas de la
vitrina usaron una proyección sintética. El catálogo efectivo de F1,
la administración de Ecommerce y el despliegue al CDN se verifican
en sus propios tickets.

## Dominios y sesiones de visitante

| Dominio canónico inicial | Negocio creado por la API de Negocios | Ficha candidata en `/productos/arroz` |
| --- | --- | --- |
| `a.ecommerce.test` | Almacén Naranjo, `6d46acc8-b6e4-48db-ad8a-437dcd7c41ee`, SKU `1` | Arroz grano largo Naranjo, `ARROZ-01`, imagen `/media/store-a/arroz.svg` y stock interno 17. |
| `b.ecommerce.test` | Casa Bruma, `7f2a7440-8b29-4eb3-8642-81fd9b9b1714`, SKU `2` | Arroz integral Bruma, `ARROZ-01`, imagen `/media/store-b/arroz.svg` y stock interno 4. |

Los dos productos de Negocios tenían también un código compartido,
`EC-F0-02-SKU-1`, con stock 12 en A y 4 en B. La proyección de
ensayo publicó la disponibilidad. Los saldos y notas de proveedor
quedaron en el ámbito privado.

El DNS de la red Docker resolvió ambos canónicos y los dos alias de A
al mismo proxy. El proxy publicó HTTPS en `127.0.0.1`, normalizó el
`Host` y generó la señal de ámbito al origen con una credencial
efímera del ensayo. Node verificó el certificado local y negoció
TLS 1.3 con ambos hosts. Chromium 158 usó un mapeo de nombres a loopback
y confianza limitada a la clave pública de ese certificado, en dos
perfiles descartables. La verificación de dominio se modeló con
estados y un desafío de prueba. El alta en DNS público y la emisión
del certificado del comercio se validan con el entorno objetivo.

| Caso de transporte | Resultado observado |
| --- | --- |
| Origen privado | Cero puertos publicados. Una consulta de resolución sin credencial recibió `403` y la ruta interna por el proxy recibió `404`. |
| Inicio y misma ruta de producto | Ambos inicios respondieron `200` con su propia marca. Chromium siguió el enlace a `/productos/arroz` y comprobó los títulos, canonical e imágenes de A y B. Ambas imágenes cargaron en su host. |
| Normalización y forwarding | `A.ECOMMERCE.TEST.` resolvió A. Con B en `X-Forwarded-Host`, el proxy conservó la tienda y el canonical de A. |
| Alias y host desconocido | `alias.a.ecommerce.test` devolvió `308` al canónico verificado de A. El alias pendiente, el dominio retirado y el desconocido devolvieron `404` sin redirección. |
| Caché compartida en ambos órdenes | Con conexiones HTTPS independientes, A→B→A→B y B→A→B→A dieron `MISS, MISS, HIT, HIT`. Cada ficha conservó su título, imagen y canonical. |
| Estado editorial y objetos | Borrador, privado, inactivo y legado sin datos editoriales devolvieron `404`. El artículo activo agotado conservó `200` y `out_of_stock`. Las imágenes propias dieron `200` y las cruzadas `404`, incluso después de calentar las imágenes propias. |
| Sesión invitada y pedido | El pedido propio dio `200`. El otro pedido, la sesión ajena y la petición anónima dieron `404`. Las cookies fueron de host, `Secure`, `HttpOnly` y `SameSite=Lax`. En Chromium, cada perfil abrió su pedido y obtuvo `404` al abrir el pedido del otro comercio. Los pedidos usaron `private, no-store` y evitaron la caché compartida. |
| Pausa | A conservó ficha y pedido previo con `200`. Un intento nuevo sintético devolvió `409` con estado `paused`. La consulta posterior confirmó cero filas para ese intento. |
| Cambio de canonical y retiro | A pasó a `alias.a.ecommerce.test`. El canónico previo redirigió allí con `308`. Al retirarlo, su HTML y su objeto caliente devolvieron `404`. En Chromium, el perfil autenticado en el host anterior abrió la ficha en el nuevo canonical y recibió `404` al consultar allí el pedido. |
| Reenlace de dominio | El host previo de A quedó en `404` mientras su vínculo con B estaba pendiente. Tras el desafío nuevo y la activación del fixture, devolvió `308` al canonical de B. Chromium mostró la ficha de B y el pedido propio de B seguía protegido por su sesión. |
| Restauración | Se restauraron ambos hosts y revisiones con `200` y `MISS` inicial. El perfil original de A volvió a abrir su propio pedido. La consulta SQL final confirmó los dos canónicos activos. |

Pasaron **12 grupos de comprobaciones HTTPS**, además de las dos
sesiones de navegador. El primer reinicio en frío detectó que el
puerto TCP podía abrir antes que HTTPS. La repetición esperó una
respuesta TLS válida de un host sin asignar, manteniendo frías las dos
rutas de catálogo.

La caché del ensayo identifica host, negocio, tienda, canonical,
estado, revisión y ruta. El proxy resuelve el vínculo vigente antes
de usarla. El navegador recibe `no-store` en esta prueba. El retiro
bloqueó el acceso al objeto por el dominio retirado aunque el archivo
seguía en el laboratorio. EC-F0-03 medirá estas garantías con la
entrega estática y SSR, caché externa y regeneración bajo el presupuesto
del despliegue actual.

## Datos y permisos

La prueba REST de Negocios pasó **48 comprobaciones** con el
`AuthGuard` y `ModuleAccessGuard` reales. Las cuentas y las sesiones
fueron sintéticas, creadas con el caso de uso de sesión de Server para
probar la autorización HTTP de manera aislada. Se usó un solo
`super_admin` activo para los casos de administración global.

| Actor o recurso | Resultado observado en Negocios |
| --- | --- |
| Dueños distintos | Detalle del negocio y SKU propios `200`. Negocio ajeno `403`; SKU ajeno `404`. Buscar por el SKU común conservó el ámbito antes de paginar. El filtro explícito por negocio ajeno devolvió `200`, lista vacía y total 0. |
| Mutaciones cruzadas | Crear, modificar o incluir un SKU ajeno en un lote se rechazó. Las consultas a PostgreSQL confirmaron ausencia de cambios en las filas y la auditoría afectadas. |
| Colaborador activo de A | Leyó A con `200` y recibió `404` para datos de B. Administración de ficha y miembros de A devolvió `403`. La API de Productos permitió editar el alias de un SKU propio con `200` y se restauró el valor. Las acciones de Negocios funcionan como metadatos en la autoridad vigente. |
| Colaborador revocado | La misma sesión siguió válida en `/auth/me` con `200`. El listado quedó vacío y detalle y escritura dieron `404`, sin efectos en la base. |
| Colaborador asignado sin módulo y visitante | El colaborador con sesión válida pero sin módulo recibió `403`. La lectura privada como visitante recibió `401`. |
| `super_admin` activo | `all_businesses=true` permitió ver ambos negocios. El mismo parámetro en un dueño mantuvo su ámbito. |

EC-F0-08 y EC-F0-09 deben comprobar por separado el guard de sesión y
módulo, el ámbito de negocio y tienda, y la regla confirmada de dueño
o `super_admin` para administrar Ecommerce.
[F0 de Market](../features/nodia-ecommerce/implementation/market-f0.md) ·
[Contrato de ámbito vigente](../architecture/decisions/ADR-081-module-access-and-business-data-scope.md).

En PostgreSQL pasaron **25 comprobaciones** del esquema candidato.
Las FKs compuestas rechazaron asociar un producto, pedido o trabajo
al ámbito ajeno con SQLSTATE `23503`. Crear otra tienda activa para el
mismo negocio dio `23505`. El consumidor de trabajos de prueba observó
el pedido A bajo su ámbito y dejó el pedido B intacto cuando se le pasó
una referencia ajena. La observación de pedidos exigió tienda, negocio,
pedido, sesión y revisión efectivos.

La prueba de RLS confirmó que el dueño de la tabla veía ambos ámbitos
con `ENABLE`. El lector separado veía cero filas sin contexto y sólo
el ámbito asignado por transacción. Con `FORCE` el dueño de la tabla
quedó sujeto a la política. La misma conexión volvió al pool tras
rollback con el rol y ámbito restablecidos. El candidato conserva
consultas acotadas y FKs compuestas como primera barrera. La adopción
de RLS queda pendiente de validar las escrituras, el runtime real,
los workers y las migraciones.
[ADR-128](../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md) ·
[Políticas de filas de PostgreSQL 16](https://www.postgresql.org/docs/16/ddl-rowsecurity.html).

## Reproducción y cierre

1. Recrear EC-F0-01 en Docker Desktop y comprobar el marcador
   `nodia-disposable:ecommerce-f0-01` de `ecommerce_f0`. En esa
   base descartable crear el rol lector `ecommerce_probe_reader`
   con `NOLOGIN NOBYPASSRLS` y conceder a `ecommerce_lab` la
   posibilidad de asumirlo explícitamente con `WITH INHERIT FALSE, SET TRUE`.
2. En el worktree de la rama, ejecutar
   `.tmp/ec-f0-02/nest/run.ps1 -Mode seed` y luego `-Mode verify`.
   La semilla devuelve los IDs de ambos negocios para la FK del
   candidato. Las comprobaciones REST espacian las solicitudes de
   acuerdo con el límite de ráfaga en el API compilado.
3. Ejecutar `.tmp/ec-f0-02/transport-lab.ps1 -Action Start`.
   El arnés crea la proyección, TLS local y el proxy, con el validador
   de ámbito en el origen privado. Ejecutar `node /app/probe/data/cli.mjs verify`
   dentro de `nodia-ec-f0-02-origin` y desde el worktree ejecutar
   `node .tmp/ec-f0-02/verify-transport.mjs`. El primero revierte los
   escenarios SQL. El segundo restaura el fixture de dominios al salir.
4. Abrir dos sesiones de Playwright CLI con
   `.tmp/ec-f0-02/browser.config.json`. Usar el puerto de
   `transport.json`, entrar por cada inicio y seguir el enlace al
   producto. Crear un visitante en cada perfil y abrir el pedido
   propio y el del otro host. Durante cambio de canonical, retiro y
   reenlace, volver a comprobar la URL final, título y respuestas de
   ficha y pedido.
5. Cerrar las dos sesiones, ejecutar `transport-lab.ps1 -Action Stop`
   y después detener EC-F0-01. El cierre observado dejó cero
   contenedores, cero redes y cero volúmenes identificados de la
   ejecución. Se retiraron los archivos de entorno y la clave TLS
   sintéticos. El arnés y las salidas locales se conservan en
   `.tmp/ec-f0-02/`.

| Salida local consolidada | SHA-256 de la ejecución observada |
| --- | --- |
| `nest/scope-results.json` | `e2a9fa0c5c8128b62f63dc62ac0bed5e328a0b0c734c5851d74fa057c921dd4e` |
| `data/verify.json` | `bbf3afe4435abd0473478159b4b358141954a099bedbc577aadb85dbfc0cb5b2` |
| `transport-results.json` | `de6cee2dbda59ee4c3ceb8b6eb430d3dd19cb802915fd3dd1c750d2507662e86` |

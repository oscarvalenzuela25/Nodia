# EC-F1-21 — Preview de Ecommerce para el subdominio propio

Ronda del 2026-12-11 en America/Santiago. Se emplearon dos negocios
sintéticos en Nodia Server con PostgreSQL 16 descartable y la
vitrina compilada en Node 24.22.2. El candidato partió de
`9121066fe` con cambios locales y se registró como checkout con
cambios en Pages. Los tres despliegues fueron de tipo `preview`
en la rama `ec-f1-21-custom-domain-preview`. Cada despliegue declaró
uso de Functions. El HTML y el sitemap probaron el canónico
`ecommerce.nodia-tools.cv` y se sirvieron con `noindex`.

| Revisión de Naranjo | Despliegue de preview | Resultado |
| --- | --- | --- |
| 10 | `701a5cf5` | Ficha Pan de molde a $2.290. Ficha y medio servidos con los bytes del paquete. |
| 11 | `a05d9366` | Pan de molde a $2.790. La revisión de Casa Bruma y su ficha homónima conservaron los datos y la revisión 6. |
| 12 | `60024ab0` | La ficha retirada dio `404`. Su URL exacta de imagen dio `302` hacia un `404`. El sitemap excluyó la ficha. |

Los dos despliegues sintéticos anteriores devolvieron `404` en la
ficha y el medio al retirarlos del proyecto. En el navegador de GPT
se comprobó Inicio → Productos → Leche entera en la revisión 12.
El marcador del paquete y el bootstrap del laboratorio verificaron
`acceptsNewOrders=false`. Carrito y checkout devolvieron `404`.
[Preview final](https://60024ab0.nodia-ecommerce-pilot.pages.dev/).

## Conexión del renderer

Workerd local con compatibilidad `2026-12-06` ejecutó el Worker
compilado contra el API de Nodia Server aislado. Búsqueda, HEAD,
consulta de variante y consulta de página devolvieron `200`.
Las consultas dinámicas usaron `private, no-store`. El Worker
rechazó el host canónico como entrada al artefacto de preview.
Con los bindings ausentes, la búsqueda del preview público
respondió `503` y `Retry-After: 5`. Queda por probar la conexión
HTTPS desde Pages y medir CPU por invocación en Cloudflare.

La revisión automática rechazó iniciar el Quick Tunnel del
laboratorio. En el VPS, el job de sondeo en la sesión administrativa
privada recibió `sudo: interactive authentication is required`,
también al repetirlo al cierre. Sigue pendiente revalidar la
sesión para instalar el origen HTTPS dedicado y configurar los
bindings. La aprobación del negocio y los SKUs sigue siendo
necesaria para el alta y la publicación real.
[Operación del corte](../../ops/ci/README.md#corte-estable-del-catálogo-de-ecommerce).

El proyecto conservó la rama productiva `piloto` y el despliegue
`e158ff6d-e8ed-4cf6-be67-1540b914be12`. Inicio por el subdominio
conservó el SHA-256
`2bd6e3930f57346616fd3723a5ee1a9dd6acd6ee479848593dad1dc715ce38f6`.
Se verificaron el build de la vitrina, las pruebas del runtime y
la integración de adopción de dominio de Server con PostgreSQL
descartable.
[Dominio estable](https://ecommerce.nodia-tools.cv/) ·
[Validación del piloto](../features/nodia-ecommerce/implementation/verification-and-rollout.md#preparación-del-corte-estable-del-catálogo).

El laboratorio cerró la sesión con `204` y rechazó el token
anterior con `401`. Se comprobaron cero puertos, contenedores,
redes, volúmenes y archivos de credenciales de la ronda.

## Origen HTTPS de producción después de reautenticar

El usuario reautenticó la sesión administrativa del VPS. El
registro A de `api.nodia-tools.cv` usa DNS only. Nginx sirve ese
hostname con un certificado público de Let's Encrypt, válido
hasta el 2027-03-12, y permite GET y HEAD en el prefijo de
storefront. El resto de la API conserva su entrada existente.

El primer intento revirtió al superar los 25 segundos de la
comprobación de salud. El API anterior volvió a dar `200`. La
siguiente ejecución observó la recuperación a los 29 segundos
y entró en una simulación de renovación que se interrumpió tras
prolongarse varios minutos. Se confirmó su reversión y el
`200` del API. El intento final usó una ventana de salud de 120
segundos y reutilizó el certificado emitido. Certbot simuló
la emisión inicial con éxito. El temporizador de renovación y
su hook de recarga están habilitados. Se repitió la simulación
de renovación como operación aislada y acotada, sin espera
aleatoria, y pasó junto con el hook. Se verificaron el mismo
certificado y proceso del API, el `200` del API previo y el
`403` del origen sin credencial.

El renderer se configuró como secreto dedicado de `nodia-api`
y como `secret_text` de Pages en el ambiente `production`.
La verificación pública por HTTPS devolvió `403` sin credencial
y `404` con la credencial correcta para la tienda aún sin asignar.
Pages confirmó el valor del origen y conservó como canónico
el despliegue `e158ff6d-e8ed-4cf6-be67-1540b914be12`.

## Búsqueda conectada en Cloudflare preview

El despliegue inmutable `05817c57-cafa-43ad-ba0e-31212787c7d2`
usó la Function del candidato en la rama
`ec-f1-21-connected-preview`. El origen HTTPS de ensayo atendió
Nodia Server del release productivo con PostgreSQL y Redis
descartables en loopback. Naranjo tenía la revisión 10 y Casa
Bruma la 6. El origen de ensayo usó una clave dedicada y el
binding se configuró sólo en `preview`.

El navegador de GPT abrió Buscar, envió el término «leche» y
mostró Leche entera. Desde Cloudflare, GET y HEAD de la búsqueda
devolvieron `200`. La búsqueda «cojin» excluyó las fichas de Casa
Bruma. La consulta por variante y la primera página del catálogo
dieron `200` con `private, no-store`. El preview sirvió `noindex`.
La revisión del catálogo registró `acceptsNewOrders=false`.
Carrito y checkout devolvieron `404` en preview y en el dominio
estable. La muestra de latencia de las consultas desde SCL
estuvo entre 607 y 1541 ms de tiempo total. La medición de CPU
por invocación sigue pendiente.

El origen, la credencial de preview y el DNS temporal se
retiraron al terminar la prueba. La verificación DNS autoritativa
dio NXDOMAIN para `preview-api.nodia-tools.cv`. El binding
productivo y el dominio estable conservaron el despliegue
`e158ff6d-e8ed-4cf6-be67-1540b914be12`. Sigue pendiente la
confirmación del negocio y sus SKUs.

Se revocó la sesión de ensayo del VPS y se verificó que su
credencial previa devolviera `401`. Se retiraron el proceso,
PostgreSQL, Redis, volúmenes, red, archivos de credenciales y
listeners de la ronda. El API productivo respondió `200` con
el mismo proceso y release antes y después de esa limpieza.

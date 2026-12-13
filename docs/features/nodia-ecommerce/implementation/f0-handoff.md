# EC-F0-07 — Cierre de administración y vitrina

El [cierre comercial del 2026-12-12](f0-commerce-handoff.md) continúa
desde este hito y fija la entrada a EC-F1-09.

Cierre técnico del 2026-12-10 en `codex/nodia-ecommerce-f0-implementation`,
sobre el candidato `9a960d6c3` y la base `origin/development`
`4ff848bfb`. El alcance reúne la administración privada y los
requisitos para comenzar la vitrina de catálogo. El
[ADR-128](../../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md)
conserva su estado propuesto.

## Matriz de decisiones y evidencia

| Alcance | Resultado comprobado | Decisión para F1.1 y condición de adopción |
| --- | --- | --- |
| Base y laboratorio | EC-F0-01 comprobó el runtime de CI, arranque API y worker y regresiones de Negocios. EC-F0-09 instaló 104 migraciones en PostgreSQL 16 aislado. [Base](../../../evidence/ecommerce-f0-01-baseline-20261208.md) · [Candidato vigente](../../../evidence/ecommerce-f0-09-market-draft-20261210.md). | Reutilizar un artefacto por aplicación. Calificar primero en laboratorio y conservar un recibo por revisión, esquema y ambiente. |
| Negocio, tienda y dominio | EC-F0-02 pasó 12 grupos HTTPS, 48 comprobaciones de autoridad y 25 comprobaciones de persistencia candidata. Los dos hosts conservaron sus fichas y objetos incluso con caché caliente. [Ámbito](../../../evidence/ecommerce-f0-02-scope-and-domains-20261208.md). | Reutilizar Server y aislar por `business_id` y `store_id`. Resolver el host vigente en un proxy confiable y verificar las FKs compuestas en las escrituras. El mismo artefacto atendió A y B. El dominio real requiere confirmación del responsable de DNS/TLS del piloto. |
| HTML y publicación | EC-F0-03 produjo 14 respuestas HTML idénticas entre prerender y SSR con caché. En la ronda fría de 208 solicitudes, SSR hizo 208 renders y 208 lecturas de catálogo. El prerender hizo cero. Nginx atendió la prueba desde disco y la retirada conservó el otro comercio. [SEO y carga](../../../evidence/ecommerce-f0-03-render-and-vps-20261208.md). | Elegir prerender con React Router y regeneración selectiva. Servir desde Nginx y cachear primero assets versionados en Cloudflare. HTML en CDN requiere evidencia de actualización y retirada en los dos dominios objetivo. |
| Entrada de administración | EC-F0-08 comprobó cero solicitudes de Ecommerce antes de elegir la pestaña, PWA activa, y reintento de carga local. Server exige sesión, módulo y dueño o `super_admin`. [QA de Market](../../../evidence/ecommerce-f0-08-market-activation-20261210.md). | Ampliar la misma ruta `/business/:id?section=ecommerce`. Preservar la descarga por activación, la clave de caché del actor/sesión/negocio y la cancelación al cambiar de ámbito. |
| Borrador y categorías | EC-F0-09 preservó contenido apagado, versiones, categorías archivadas ya asignadas y los datos comerciales del SKU. Dos pestañas reprodujeron el conflicto y recuperaron un guardado confirmado con recibo. [QA del borrador](../../../evidence/ecommerce-f0-09-market-draft-20261210.md). | Conservar la identidad de tienda y la revisión privada. Separar el lector público y su publicación de la escritura del borrador. La asignación del SKU tiene su propia revisión. |
| Perfil editorial | EC-F0-06 reúne dos perfiles sintéticos con la misma plantilla, distinto surtido y dominio de ensayo. [Perfil de vitrina](storefront-pilot-profile.md). | Usar A/B como datos iniciales de F1.1. Para publicar en un dominio del comercio, su responsable confirma el surtido, identidad, contacto, medios y control del dominio. |

El ensayo de render registró 224,9 MiB RSS de pico en la creación
del lote grande y 212,8 MiB durante un cambio. La lectura del VPS
del 2026-12-08 observó 6,13 GiB de memoria disponible. La primera
calificación integrada debe medir un generador a la vez con el límite
inicial de 512 MiB, medir cola, disco, API y POS y conservar el
manifiesto vigente si un lote falla. La lectura de memoria tiene fecha
y el dimensionamiento de producción se verifica al adoptar.
[Resultados y presupuesto](../../../evidence/ecommerce-f0-03-render-and-vps-20261208.md#vps-actual-y-carril-de-adopción).

## Contratos que recibe F1.1

- **Tienda y catálogo.** Reutilizar `Product.id` como identidad operativa
  del SKU y conservar las categorías y asignaciones de F0. Las fichas
  simples y las variantes se crean como proyecciones por tienda. Serializar
  IDs `bigint` y revisiones como cadenas decimales. Usar disponibilidad
  únicamente cuando la proyección tenga un dato comprobado. F1.1 conserva
  `acceptsNewOrders=false`.
- **Exposición.** Leer por host autorizado, tienda y revisión publicada.
  Publicar rutas indexables con HTML, canonical, datos estructurados y
  sitemap coherentes. Conservar el aislamiento de medios y caché. El
  retiro debe ganar sobre una copia anterior y sobre la restauración de la
  revisión. [Contrato de SEO](storefront-seo.md).
- **Reloj.** Usar `timestamptz` y UTC en los instantes persistidos y
  transportados. La zona IANA de la tienda convierte fechas civiles para
  el comercio. Locale y moneda se toman de la configuración confirmada.
  [Contratos comunes](platform-catalog-inventory.md#convenciones-compartidas).
- **Escritura y recuperación.** Los comandos administrativos revalidan
  autoridad y ámbito, aplican revisión esperada y guardan el efecto con
  el recibo transaccional. La recuperación lee el recibo del mismo actor
  antes de reenviar una intención. El lector público recibe sólo el
  contenido publicado. [Contrato local](market-f0.md#contrato-de-ec-f0-09-en-el-candidato-local).
- **Compra y operación.** EC-F0-04 fija la autoridad de reserva y stock
  antes de F1-09. EC-F0-05 observa las transiciones y retorno del carril
  de pago antes de F1-12. La parte comercial de EC-F0-06 confirma
  operación, despacho, emisión y devoluciones. Estos ensayos se retoman
  tras validar la vitrina, según la [secuencia confirmada](f1-scope.md#secuencia-confirmada).

## Recorrido editorial revisado

En el candidato de Market, **Configurar tienda** identifica el negocio
y abre el borrador. **Guardar borrador** confirma revisión y hora. El
selector de la ficha se abre con **Editar categorías de la tienda** y
las categorías archivadas figuran como vínculos históricos. El caso
de revisión 3→4→5 del QA comprobó la comparación de dos ediciones.
El boceto de Inicio, Catálogo y Ficha permite llevar los mismos datos
a los perfiles A/B. La comprobación de **Vista previa**, **Publicar
contenido**, **Publicar ficha** y **Activar tienda** sigue en F1.1,
incluidos los estados de preparación, entrega y retiro.
[Recorrido del dueño](market-editorial-flow.md) ·
[Bocetos y estados](storefront-design.md) ·
[QA de EC-F0-09](../../../evidence/ecommerce-f0-09-market-draft-20261210.md).

## Primer ticket habilitado y límites

El siguiente ticket es [EC-F1-01](client-and-storefront.md#ec-f1-01--crear-la-base-de-las-aplicaciones).
Debe crear el paquete de vitrina, usar las versiones medidas en el
laboratorio y demostrar el mismo artefacto en dos hosts sintéticos.
El alta real del comercio, su dominio, el retiro de contenido con caché
externa y la publicación se comprueban durante F1.1 y su adopción.
F1-19 registra cada resultado por ambiente, y F1-21 controla la apertura
comercial.

El cierre administrativo y de preparación de vitrina se conserva
como evidencia técnica. En F1 quedan pendientes las pruebas de la
aplicación integrada y la aceptación del comercio piloto.
[QA y adopción](verification-and-rollout.md).

## Control del cierre

Se reutilizaron los recibos de navegador y render de sus revisiones.
Se recompiló Server del candidato y se repitieron las integraciones
HTTP de tienda y borrador contra PostgreSQL descartable. La ronda
usó Node 24.22.2, `npm run build` y los arneses
`test/business-ecommerce-store.integration.mjs` y
`test/business-ecommerce-draft.integration.mjs` de Server. El laboratorio
de F0 cerró las sesiones y retiró contenedores, redes y credenciales
de prueba. Los recibos del repositorio enlazan las recetas con las
que se reproduce cada alcance.

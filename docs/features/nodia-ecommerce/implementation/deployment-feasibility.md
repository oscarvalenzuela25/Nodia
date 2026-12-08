# Viabilidad de CDN, SSR y Next.js en el despliegue de Nodia

> Estudio del 2026-12-07. Incluye revisión del despliegue versionado,
> precios publicados, compatibilidad local de Next.js y prueba acotada
> de memoria en el VPS. EC-F0-03 agrega la comparación de laboratorio,
> la prueba de Nginx y la lectura de capacidad del 2026-12-08.

**Resultado.** Mantener React Router para F1 y servir desde Nginx en el
VPS actual el HTML generado al publicar. Cloudflare Free cachea primero
los assets versionados. Habilitar caché de HTML por host después de
verificar vigencia y retiro con los dominios piloto.
Next.js funciona como export estático y como servidor Node con regeneración
incremental. Su ventaja es integrar la regeneración en el framework. En
Nodia todavía habría que resolver el ámbito por comercio, las páginas
afectadas y la invalidación del CDN.
[Render, regeneración y SEO](storefront-seo.md) ·
[Métricas de EC-F0-03](../../../evidence/ecommerce-f0-03-render-and-vps-20261208.md).

## Despliegue comprobado

| Componente | Evidencia y encaje para Ecommerce |
| --- | --- |
| Client | GitHub Actions compila Vite y empaqueta sus archivos estáticos. CD publica el artefacto promocionado en Cloudflare Pages. El recibo del 2026-12-01 verificó el sitio público, backend y recursos PWA. Market y su pestaña Ecommerce usan esa misma entrega. [CI](../../../../.github/workflows/ci.yml) · [CD](../../../../.github/workflows/cd.yml) · [Recibo de producción](../../../evidence/demo-activation-production-20261201.md). |
| API y worker | El plan de producción sitúa Nest y el worker en Truobox con systemd. Nginx publica el endpoint de API. Redis es local y PostgreSQL está en Northflank según el plan de producción. Un origen para la tienda requiere un vhost de Nginx y su artefacto propio. Un render Node se conecta a la API publicada de Ecommerce con el ámbito verificado. [Proxy y unidades](../../../../ops/production/README.md#publicación-https-de-la-api) · [Topología](../../../mvp/99-production-deployment-and-cicd-plan.md#2-topología-objetivo). |
| Capacidad y almacenamiento | El inventario histórico registra 4 vCPU y 7,8 GiB provisionados en el VPS. API, worker y servicios residentes comparten recursos. R2 ya tiene usos de almacenamiento privado y custodia. Para el primer ensayo, usar artefactos en disco en el VPS con rotación por revisión y medir su tamaño. [Inventario y despliegue](../../../mvp/99-production-deployment-and-cicd-plan.md) · [Contrato de medios privados](../../../architecture/decisions/ADR-126-product-detail-gallery-commit.md). |

La topología y los recibos acreditan componentes instalados. La
[lectura del VPS](#ram-del-vps-y-ensayo-de-regeneración) registra
el margen de memoria observado y el consumo del render sintético.
La integración con escrituras, el presupuesto de disco y el consumo
restante de Cloudflare requieren sus propias mediciones. Las tarifas
de abajo son públicas y expresadas en USD.

## Cómo sirve una página el CDN

Cloudflare recibe las peticiones del dominio proxied. Si su nodo tiene una
copia válida para ese dominio y URL, la entrega desde caché. Si falta,
pide la página al origen y puede guardar la respuesta. Los visitantes de
otro nodo pueden necesitar otra lectura o revalidación. Las imágenes, CSS
y JS son candidatos habituales. Para hacer elegible el HTML público en el
proxy genérico hay que configurar las reglas de caché.
[Comportamiento del proxy](https://developers.cloudflare.com/cache/concepts/default-cache-behavior/) ·
[Cache Rules](https://developers.cloudflare.com/cache/how-to/cache-rules/).

```mermaid
flowchart LR
    Visitante["Navegador o Google"] --> CDN["Cloudflare CDN"]
    CDN -->|Copia vigente| Respuesta["Entrega HTML"]
    CDN -->|Falta una copia| Proxy["Nginx en el VPS"]
    Proxy --> Archivos["HTML generado"]
    Evento["Publicación en Nodia Server"] --> Render["Generador Node"]
    Render --> Archivos
```

Por ejemplo, con 1.000 visitas y 95 % de aciertos de caché, unas 50
solicitudes llegarían al origen. Es un ejemplo de cálculo. Al servir
archivos estáticos, esas solicitudes leen HTML generado previamente.
Con SSR en el origen, los fallos de caché pueden generar render y
consultas. En ambos casos el HTML inicial puede contener título,
enlaces, precio editorial y datos estructurados.
[Google y HTML de páginas JavaScript](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics).

## Costo incremental de Cloudflare

| Modalidad | Precio o límite publicado | Implicación para Nodia |
| --- | --- | --- |
| **CDN Free** | Precio mensual de **USD 0**. Hasta 10 Cache Rules. Purga por URL disponible con cuotas. | Probar una regla para HTML anónimo por host y URL. Usar encabezados de origen y expulsar las rutas afectadas al publicar. [Free](https://www.cloudflare.com/plans/free/) · [Reglas](https://developers.cloudflare.com/cache/how-to/cache-rules/) · [Purga](https://developers.cloudflare.com/cache/how-to/purge-cache/). |
| **Pages estático** | Solicitudes gratuitas e ilimitadas cuando la petición sólo entrega archivos. La descripción de Free publica 500 despliegues al mes. Verificar el cómputo de Direct Upload en la cuenta antes de automatizar despliegues por dato. | Encaja con Client y con un export de Next. Para el catálogo editable, una publicación de producto puede actualizar archivos directamente en Nginx. [Precios de Pages](https://developers.cloudflare.com/pages/functions/pricing/) · [Límites](https://developers.cloudflare.com/pages/) · [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/). |
| **Workers y Pages Functions** | Free ofrece 100.000 solicitudes/día compartidas y 10 ms de CPU por invocación. Paid parte de **USD 5 al mes por cuenta**, con cuotas y excedentes tarifados. | Es otro runtime para ejecutar la tienda en Cloudflare. El carril de Nginx y CDN usa el VPS y evita depender de esa capacidad. [Precio de Workers](https://developers.cloudflare.com/workers/platform/pricing/). |
| **R2 Standard** | Por cuenta incluye 10 GB-mes, 1 millón de operaciones A y 10 millones de B mensuales. Excedentes de USD 0,015/GB-mes, USD 4,50/millón A y USD 0,36/millón B. La transferencia de salida es gratuita en R2. | Usar R2 para nuevos artefactos suma consumo al uso de Nodia. Revisar la cuota real antes de elegirlo. El piloto se puede probar con disco existente. [Precio de R2](https://developers.cloudflare.com/r2/pricing/). |

El piloto puede usar subdominios bajo la zona de Nodia. Para dominios de
clientes, calificar control DNS, TLS y modo de proxy por separado. Si
se elige Cloudflare for SaaS para administrarlos, su cuadro incluye
100 hostnames y cobra USD 0,10 por cada adicional en Free, Pro y Business.
El registro del dominio se presupuesta según su titular.
[Dominios en Pages](https://developers.cloudflare.com/pages/configuration/custom-domains/) ·
[Cloudflare for SaaS](https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/plans/).

## Qué consume un render SSR

| Recurso | Trabajo que agrega una solicitud de render |
| --- | --- |
| CPU de Node | Ejecutar los componentes, calcular estilos, serializar datos y construir HTML. También se consume CPU al generar el mismo documento para publicarlo como archivo. |
| RAM de Node | Proceso residente, código cargado, objetos del catálogo y respuestas simultáneas. Más renders en paralelo pueden elevar memoria y pausas del recolector. |
| API y PostgreSQL | Leer publicación, catálogo y oferta. El tiempo de red o espera de consultas puede dominar el tiempo de respuesta aun cuando el proceso Node use poca CPU. |
| Disco y red | Leer/guardar artefactos y caché, transferir HTML, JS e imágenes. ISR autoalojado puede mantener su caché en disco. Los aciertos del CDN evitan llegar a ese origen. |

La carga de render de la tienda propuesta sigue el ritmo de las
publicaciones. La venta, el carrito y la oferta vigente usan la API.
La referencia de medición es el costo en CPU, RAM, consultas y p95 de
latencia de API/POS durante lecturas en frío, aciertos de caché y una
ráfaga de cambios de catálogo. [Render de React](https://react.dev/reference/react-dom/server) ·
[Caché de Next.js autoalojado](https://nextjs.org/docs/app/guides/self-hosting).

## Resultado para Next.js

| Modalidad | Viabilidad técnica en este entorno | Costo y operación |
| --- | --- | --- |
| **Next estático en Pages** | `output: 'export'` produce `out/`. El catálogo se genera durante el build. | Puede usar alojamiento estático. El HTML depende de otra build/publicación o de un generador propio al cambiar un SKU. ISR pertenece a la modalidad con runtime. [Export estático](https://nextjs.org/docs/app/guides/static-exports) · [Guía Pages](https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/). |
| **Next en el VPS** | `output: 'standalone'` genera un servidor Node autoalojable. ISR usa la caché de la instancia y `revalidatePath` puede refrescar fichas concretas. Empaquetar también `.next/static` y los activos públicos de la misma build. | Vercel es opcional. Requiere un proceso systemd, ruta de Nginx y disco para la caché. El costo marginal de hosting podría ser cero si el VPS tiene margen. Nodia debe purgar HTML y datos de navegación del CDN tras invalidar la caché del framework. [Standalone](https://nextjs.org/docs/app/api-reference/config/next-config-js/output) · [ISR](https://nextjs.org/docs/app/guides/incremental-static-regeneration) · [CDN en Next](https://nextjs.org/docs/app/guides/cdn-caching). |
| **Next en Cloudflare Workers** | Cloudflare documenta `vinext` para nuevos proyectos y OpenNext para aplicaciones existentes. Usar ISR persistente exige calificar el adaptador y su caché. | Runtime y cuotas diferentes de Pages y del VPS. Queda fuera de la opción inicial de reutilizar el despliegue. [Next en Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/). |
| **React Router y HTML generado** | Un generador en Node, basado en la build del storefront, publica archivos por ruta. Nginx sirve archivos desde el VPS. Cloudflare cachea el catálogo donde la regla de vigencia lo permite. | Reutiliza React Router/Vite y un origen conocido. Implementar trabajo durable, alcance de páginas y activación de revisión. Es el candidato recomendado si supera la prueba de capacidad con el presupuesto actual. [Regeneración selectiva](storefront-seo.md#entrega-estática-y-regeneración-selectiva). |

Next aporta la caché y la revalidación del framework. El evento de cambio
de un producto sigue teniendo que calcular fichas, categorías, variantes
y sitemap afectados. En dominios con la misma ruta exterior, la clave y
la ruta interna de revalidación deben identificar la tienda. Con CDN, el
HTML y los datos de navegación tienen variantes en caché que se purgan
por separado de la caché de ISR. El SEO depende de la respuesta pública
final y su vigencia. [ISR y reescrituras](https://nextjs.org/docs/app/guides/incremental-static-regeneration) ·
[Caché HTTP y RSC de Next](https://nextjs.org/docs/app/guides/cdn-caching) ·
[HTML y SEO de Google](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics).

### Prueba local del 2026-12-07

- **Entorno.** Windows, Node 24.20.0, Next.js 16.5.0, React/React DOM
  19.2.8, Material UI 9.3.1 y adaptador MUI 9.6.0 para App Router.
  Fixture local con tres fichas, dos hosts y el mismo slug `camisa`.
  CI del monorepo fija Node 24.22.2 para la entrega. [Workflow CD](../../../../.github/workflows/cd.yml).
- **Export.** `next build` con `output: 'export'` produjo HTML con
  nombre, precio, canonical por tienda y CSS de MUI. El archivo
  exportado conservó su contenido después de modificar el fixture.
- **Standalone e ISR.** `next build` con `output: 'standalone'`
  y arranque de `server.js` en loopback. Dos requests a
  `/productos/camisa` con hosts A/B resolvieron precios y canonicals
  distintos. Asset estático `200` y slug ausente `404`. Tras
  `revalidatePath('/tiendas/a/productos/camisa')`, A pasó de CLP 1.000
  a CLP 1.500. El registro de renders tras el cambio contiene sólo
  esa ficha. B y la otra ficha de A conservaron su resultado.
- **Alcance.** Compatibilidad de build y efecto selectivo de ISR
  verificados con datos sintéticos. La integración Linux de este
  candidato y propagación del CDN siguen en el ensayo EC-F0-03.

## RAM del VPS y ensayo de regeneración

Medición del **2026-12-07, entre 02:22 y 02:27 CLST**, en el VPS de
Truobox con API, worker y Nginx activos.

| Lectura | Resultado |
| --- | --- |
| RAM utilizable y disponible | `MemTotal` de **7,75 GiB** y `MemAvailable` de **6,12 GiB**. `MemFree` era **0,49 GiB**. El kernel registraba **3,21 GiB** de caché de archivos y **2,57 GiB** de estructuras recuperables. [Memoria disponible en Linux](https://www.kernel.org/doc/html/latest/filesystems/proc.html#meminfo). |
| Historial de sysstat | **1.008 muestras** de los siete días anteriores, aproximadamente una cada 10 minutos. De 2026-11-30 02:30 a 2026-12-07 02:20 CLST. Mínimo observado **5,72 GiB**, percentil 5 **6,04 GiB** y mediana **6,15 GiB** disponibles. |
| Prueba en el VPS | Tres ejecuciones secuenciales con Linux x64, Node 24.22.2, React 19.2.8, MUI 9.3.1 y Emotion 11.14.0. Cada ejecución generó **24 fichas y 3 listados de 24 tarjetas**, con CSS y metadatos, y escribió 621.574 bytes en un directorio temporal. |
| Consumo de la prueba | **74,2 MiB** de pico RSS de Node y **1,29–1,31 s** por lote. El proceso usó una unidad temporal de usuario con límite de 192 MiB y 25 % de un núcleo. Cero terminaciones por falta de memoria en el ensayo. La unidad y los archivos temporales se retiraron y API, worker y Nginx seguían activos. |

**Resultado por RAM.** El carril de HTML generado por lotes cabe en
el VPS actual para la carga ensayada. Usar un trabajo a la vez y un
presupuesto inicial de **512 MiB** para medir el generador ya integrado.
La prueba usó fichas sintéticas y escritura local. EC-F0-03 debe medir
las consultas al catálogo, la publicación y purga reales y la latencia
de Nodia bajo carga concurrente.

## Prueba de adopción con el presupuesto actual

1. Usar el artefacto Linux de CI, un origen estático en Nginx y un
   generador transitorio con un trabajo a la vez en Truobox. Calificar
   la memoria, CPU, disco y el efecto sobre la API del piloto antes
   de habilitar los dominios. Usar el perfil acotado probado como
   referencia de arranque.
2. Mantener checkout, preview y sesiones fuera de la caché compartida.
   Para el HTML, medir `CF-Cache-Status`, `Age`, purga por URL y el
   tiempo hasta ver un cambio/retirada desde ambas tiendas. Si una
   ruta exige retirada más rápida que la demostrada por la caché,
   servir su HTML preparado desde Nginx y usar CDN para los assets
   versionados. [Estado de caché](https://developers.cloudflare.com/cache/concepts/cache-responses/) ·
   [Purga por URL](https://developers.cloudflare.com/cache/how-to/purge-cache/purge-by-single-file/).
3. Contrastar la entrega de Nginx con el recibo de F0 y los presupuestos
   de regeneración, disco y API del piloto. Registrar cuota y consumo
   reales de las cuentas antes de ampliar la caché de documentos. En
   Cloudflare, la regla de HTML debe conservar host y parámetros
   relevantes. Un `HIT` de Cloudflare y la caché del navegador se
   verifican por separado durante una retirada.
   [Claves de caché](https://developers.cloudflare.com/cache/how-to/cache-keys/) ·
   [Purga y TTL del navegador](https://developers.cloudflare.com/cache/how-to/edge-browser-cache-ttl/set-browser-ttl/).

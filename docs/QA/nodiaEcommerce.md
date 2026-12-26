# QA de Nodia Ecommerce

[QA por producto](README.md) · [Plan de verificación](../features/nodia-ecommerce/implementation/verification-and-rollout.md) ·
[Perfiles sintéticos](../features/nodia-ecommerce/implementation/storefront-pilot-profile.md).

## Vitrina base · EC-F1-01

Usar PostgreSQL y Nodia Server descartables. Preparar Almacén Naranjo y
Casa Bruma desde los contratos de alta y borrador de Market. Sembrar las
revisiones publicadas del perfil con el
[procedimiento de laboratorio](../evidence/ecommerce-f1-01-two-stores-20261210.md#repetición-y-límite-de-la-evidencia).
Usar puertos de loopback y resolución local de `*.ecommerce.test`.
Compilar una sola vez el paquete de vitrina. Abrir sus rutas de comprador
como visitante y usar una cuenta sintética `super_admin` para el panel.
Registrar versiones, huella del build, resultados y limpieza.

| Caso | Pasos | Resultado esperado |
| --- | --- | --- |
| ECO-01 · Tiendas en un build | Abrir ambos hosts, seguir Productos y volver a Inicio. Alternar los hosts. Revisar móvil y escritorio. | Cada tienda usa su marca, colores y contenido. Las páginas iniciales traen `200`, con el mismo conjunto de assets versionados en ambos hosts. |
| ECO-02 · Rutas y HTML | Leer el HTML inicial y abrir `/paginas/nosotros` en ambos hosts. Abrir un dominio y una ruta desconocidos. | Canonical HTTPS por host y ruta. Los dominios de laboratorio llevan `noindex`. Nosotros abre en Casa Bruma. En Almacén Naranjo queda fuera de la navegación y devuelve `404`. Dominio y ruta desconocidos devuelven `404`. |
| ECO-03 · Aislamiento | Guardar títulos diferentes en los borradores privados. Abrir el panel mediante Market y desde el enlace directo. Como visitante abrir las vitrinas y enviar cabeceras de forwarding que indiquen la otra tienda. Consultar bootstrap con clave ausente e incorrecta. | El panel autorizado ve su borrador. La vitrina contiene sólo la revisión publicada de su host, sin borradores, credenciales ni contenido cruzado. Server rechaza las claves ausente e incorrecta con `403`. |
| ECO-04 · Dependencia y render de archivos | Pausar la API del laboratorio y recargar ambas vitrinas. Restaurar y descargar el HTML inicial con el mismo build por cada host. Servir los archivos generados con Nginx. | El render devuelve `503` con `noindex` y se recupera a `200`. El HTML estático conserva la marca y canonical del host y se sirve con Server fuera de línea. |

## Tienda, dominios y permisos · EC-F1-02

Preparar dos tiendas sintéticas y un resolver DNS privado de la ronda.
Configurar un ingreso HTTPS aislado con certificado confiable para las
pruebas y un marcador fijo por host. Usar una sola cuenta activa
`super_admin` en el navegador. Las pruebas de colaboradores usan la
integración HTTP aislada. Sembrar revisiones públicas separadas para
comprobar la resolución de la vitrina.

| Caso | Pasos | Resultado esperado |
| --- | --- | --- |
| ECO-05 · Administración y revisión | Abrir Market de Naranjo. Elegir Ecommerce y luego Configuración, Dominios y Permisos. Cambiar un ajuste y abrir Bruma por enlace directo. Repetir una edición con versión obsoleta. | Cero descargas ni consultas de Ecommerce antes de activarlo. Lecturas por vista y negocio. Guardar actualiza la revisión de configuración. Edición obsoleta devuelve `409` y conserva lo escrito. El contenido publicado sigue asociado a su revisión. |
| ECO-06 · TXT y TLS | Agregar dominio, solicitar verificación con TXT ausente y reintentar al instalarlo. Para otro host, instalar TXT válido con TLS o marcador pendiente. Probar desafío vencido y renovar. | Verificar devuelve `202`. El trabajo distingue TXT ausente, verificación DNS y HTTPS pendiente. Sólo un certificado válido para el host y su marcador exacto permiten activar. Un host pendiente sigue en `404`. |
| ECO-07 · Principal, alias y retiro | Confirmar ambos hosts y elegir el principal de cada negocio. Activar. Verificar un segundo dominio para Naranjo, cambiar el principal, revocarlo y confirmar que Bruma sigue navegable. Pausar y retirar Bruma. | Destino propio en cada dominio. Un alias activo redirige con `308` a HTTPS y al mismo destino de navegación. Revocado y retirado devuelven `404`. Pausar conserva las páginas y la compra sigue desactivada. |
| ECO-08 · Permisos y recibo | Guardar un permiso de lectura en Naranjo. Probar desde la integración un colaborador lector y uno con permiso de configuración. Retirar permiso y repetir desde la sesión original. Repetir una clave de intención tras perder una respuesta. | Lector accede a Configuración y recibe rechazo al editar. El permiso de edición actúa sólo en su tienda. Grant o colaboración retirada impide recuperar lecturas y recibos previos. Repetir la misma intención recupera el resultado y cambiarla con la misma clave da `409`. |

[Contrato EC-F1-02](../features/nodia-ecommerce/implementation/platform-catalog-inventory.md#ec-f1-02--tienda-dominio-autoridad-y-configuración).

## Catálogo privado · EC-F1-03

Preparar Almacén Naranjo y Casa Bruma con SKUs separados. Usar una
cuenta sintética `super_admin` en el navegador. Los permisos
delegados, revocaciones y restricciones concurrentes se verifican
desde la integración HTTP con PostgreSQL descartable.

| Caso | Pasos | Resultado esperado |
| --- | --- | --- |
| ECO-09 · Activación y ámbito | Abrir Market y recorrer Ecommerce antes de elegir Publicaciones. Abrir la lista y luego el selector de SKU. Cambiar de negocio y volver. | Consultas de catálogo al activar Publicaciones y consultas de SKUs al abrir el selector. El catálogo y los SKUs pertenecen al negocio y tienda seleccionados. |
| ECO-10 · Borrador y precio | Crear una ficha simple, vincular un SKU, guardar y reabrir. Editar título, slug y opciones. Revisar en móvil y consultar un SKU con oferta inválida. | Datos editoriales y metadatos conservados. El precio vigente viene de Productos. Cero es válido; una oferta habilitada sin importe devuelve motivo. Los cambios del borrador preservan las respuestas públicas. |
| ECO-11 · Variantes, conflictos y recibo | Reordenar tres opciones. Omitir una asignación, repetir combinación y usar un SKU ajeno o ya vinculado. Repetir intención y guardar dos ediciones con la misma revisión. | UUID estable al reordenar. Catálogo consistente ante un error. La edición obsoleta devuelve `409` y conserva lo escrito. El recibo recupera una única alta o edición. |
| ECO-12 · Permiso y proyección | Probar `catalog:write` con y sin colaboración vigente. Revocar el permiso y repetir la consulta, el guardado y la lectura del recibo. Comparar los datos comerciales del SKU y el bootstrap publicado. | Escrituras y lecturas sujetas a la autoridad actual. El catálogo sólo expone los campos admitidos. Los cambios se limitan al borrador de su tienda. |

[Contrato EC-F1-03](../features/nodia-ecommerce/implementation/platform-catalog-inventory.md#ec-f1-03--ficha-sku-variante-colección-y-precio) ·
[Evidencia](../evidence/ecommerce-f1-03-catalog-drafts-20261210.md).

## Medios, revisiones y publicación · EC-F1-04

Preparar ambas tiendas activas con dominios canónicos sintéticos,
SKUs elegibles y almacenamiento HTTP compatible con S3 aislado.
En navegador usar una cuenta sintética `super_admin`. Usar la
integración HTTP para probar delegación y concurrencia.

| Caso | Pasos | Resultado esperado |
| --- | --- | --- |
| ECO-13 · Galería privada | Abrir Medios y publicación, cargar un PNG y reutilizar una imagen del SKU. Ordenar como portada, completar textos alternativos y guardar. Intentar adjuntar un medio de la otra tienda. | Vista previa privada, orden y alt recuperables desde el borrador. El medio ajeno se rechaza. Conteos, bytes y dimensiones respetan los límites. |
| ECO-13a · Precio en vista previa privada | En una ficha sin publicar, abrir Medios y publicación → Publicación → Vista previa privada. Usar una variante activa cuyo SKU tenga precio y esté desmarcado para publicación en Productos. | El visor muestra el precio vigente y el motivo de inelegibilidad. La ficha sigue sin publicar y su URL pública devuelve 404. |
| ECO-14 · Publicar una revisión | Guardar y confirmar publicación. Editar texto o galería del borrador. Abrir el historial y consultar la imagen desde ambos hosts. Repetir la confirmación con la misma clave. | Una revisión fija y un recibo por intención. La edición del borrador se refleja como pendiente. El derivado responde en el dominio de su revisión vigente. |
| ECO-15 · Retiro y autoridad | Retirar con una descarga del derivado en curso. Archivar la ficha retirada. Simular purga retrasada. Revocar permiso de publicación y repetir comando/recibo. Cambiar la marca de publicación de uno y luego de todos los SKUs. | El retiro revoca la entrega del medio. El recurso de la otra tienda sigue disponible. La autoridad vigente controla comandos y recibos. La ficha conserva visibilidad con al menos un SKU elegible. |
| ECO-16 · Recuperación | Hacer que el almacenamiento confirme el PUT y pierda la respuesta. Consultar el intento y dejar que el worker verifique el objeto. Vencer una imagen lista sin referencias. | La misma intención recupera la carga por digest. El worker retira el huérfano y preserva derivados referenciados. |

[Contrato EC-F1-04](../features/nodia-ecommerce/implementation/platform-catalog-inventory.md#ec-f1-04--medios-y-publicación-editorial) ·
[Evidencia](../evidence/ecommerce-f1-04-editorial-publication-20261210.md).

El flujo privado conserva los [casos de Market](Negocios.md#ecommerce-en-market).

## Catálogo público, búsqueda e invalidación · EC-F1-05

Usar un build de la vitrina con los dos dominios de prueba, Server
compilado, PostgreSQL 16 descartable y caché privada de origen.
Abrir la vitrina como visitante. Usar los comandos privados
del fixture para preparar categorías, SKU, fichas y publicaciones.

| Caso | Pasos | Resultado esperado |
| --- | --- | --- |
| ECO-17 · Catálogo y variantes | Abrir Inicio, Productos, una categoría y una ficha en ambas tiendas. Abrir el mismo slug en los dos dominios. Seleccionar una variante y probar una de la otra tienda. | Fichas y medios del host correcto, misma build, precio de la variante y 404 para la variante ajena. Una ficha aparece una sola vez por categoría. |
| ECO-18 · Búsqueda y paginado | Buscar con y sin acento, abrir página 2 directamente, buscar con resultados empatados y usar el cursor después de un cambio editorial. Repetir con el cursor en el otro host. | Páginas estables, búsqueda sin mezclar tiendas, página fuera de rango 404, cursor de otro host 400 y revisión obsoleta 409 recuperable. |
| ECO-19 · Cambios públicos | Guardar el borrador de un nuevo slug y publicar. Cambiar el slug de la categoría. Confirmar precio, oferta nula, stock fraccionario y ocultación del último SKU visible. | El borrador preserva la URL publicada. Los slugs anteriores redirigen a su destino vigente. Tras el retiro dejan de resolver. El precio cero se conserva y los datos se toman del SKU elegible. |
| ECO-20 · Caché caliente | Abrir ambas vitrinas dos veces. Cambiar el precio de una ficha de Naranjo, comprobar Bruma y una ficha intacta de Naranjo. Suspender el acuse y retirar la ficha. Reanudar el acuse y revocar el host de Naranjo. | Una lectura de revisión autoriza el hit. Sólo se regeneran rutas afectadas. La ficha, los medios y el host retirado dejan de estar disponibles. El evento vuelve a confirmarse y Bruma conserva sus documentos. |
| ECO-21 · Descubrimiento | Leer HTML y sitemap en ambos hosts. Abrir búsqueda, categoría sin fichas y variante. Comprobar estado después del retiro. | Canonical por host y ruta, ficha única para variantes, búsqueda con noindex, sitemap limitado a URLs vigentes y datos de producto sin ofertas de compra. |
| ECO-22 · Recuperación | Reconstruir la proyección dos veces con la misma clave y repetir el acuse. Probar actualización de Producto mientras otra transacción espera el SKU para publicar. | Una revisión por reconstrucción, historial de outbox recuperable y escrituras concurrentes sin bloqueo circular. |

[Contrato EC-F1-05](../features/nodia-ecommerce/implementation/platform-catalog-inventory.md#ec-f1-05--api-pública-búsqueda-y-caché) ·
[Evidencia](../evidence/ecommerce-f1-05-public-catalog-cache-20261210.md).

## Administración editorial y vitrina · EC-F1-07 y EC-F1-08

Preparar dos negocios sintéticos y dominios de laboratorio con la
migración `1794350000000`. Usar una cuenta sintética `super_admin`
en Market y abrir las vitrinas por su dominio en contexto de comprador.
Confirmar el build, el entorno y la revisión antes de cada recorrido.

| Caso | Pasos | Resultado esperado |
| --- | --- | --- |
| ECO-23 · Entrada y alta | Abrir Market y después Ecommerce. Abrir el enlace directo de Contenido. Configurar un negocio sin contenido publicado e intentar activar. | Ninguna consulta editorial antes de activar la pestaña. Inicio muestra el estado y el requisito de publicación. El enlace abre la vista correcta del negocio. |
| ECO-24 · Borrador y vista previa | Guardar apariencia y secciones. Abrir la vista previa en escritorio y ancho móvil. Intentar leer un medio de otro negocio o una revisión anterior. | La vista previa usa la revisión guardada y la autoridad vigente. Muestra secciones, marca y catálogo efectivo. El borrador queda fuera del host público hasta confirmarlo. |
| ECO-25 · Publicación y recuperación | Publicar contenido, perder el recibo y repetir la misma intención. Recuperar una revisión anterior y aplicar un cambio mientras otro editor usa su revisión guardada. | Una publicación por intención, historial conservado y conflicto recuperable. La restauración crea una revisión nueva. |
| ECO-26 · Identidad y navegación | Abrir Naranjo y Bruma. Recorrer Inicio, categoría, búsqueda y ficha con teclado y en distintos tamaños. Volver a la tarjeta de origen y comprobar imagen ausente o fallida. | Cada dominio muestra su marca y secciones. Conserva página, filtro y foco al volver. Una imagen fallida mantiene legibles el título, precio y navegación. |
| ECO-27 · Publicación caliente y SEO | Calentar Inicio, sitemap y sección opcional. Apagar y publicar la sección. Renombrar una categoría. Inspeccionar HTML y cabeceras con JavaScript deshabilitado. | El retiro cambia navegación, ruta y sitemap. Inicio recupera el cambio de categoría. Bruma conserva sus documentos. Las rutas mantienen canónicos, estados y metadatos correctos. |

[Market](../features/nodia-ecommerce/implementation/client-and-storefront.md#ec-f1-07--administración-de-tienda-y-catálogo) ·
[Vitrina](../features/nodia-ecommerce/implementation/client-and-storefront.md#ec-f1-08--tienda-pública-y-descubrimiento) ·
[Evidencia](../evidence/ecommerce-f1-07-08-editorial-storefront-20261210.md).

## Transferencia de catálogo · EC-F1-06

Crear Almacén Naranjo y Casa Bruma en una base descartable con la
migración `1794360000000`. En navegador usar una sesión sintética
`super_admin`. Ejecutar los casos de revocación con la integración HTTP.
Conservar el archivo original y la clave de cada intención.

| Caso | Pasos | Resultado esperado |
| --- | --- | --- |
| ECO-28 · Alta comercial | Abrir un CSV Shopify con un SKU faltante. Revisar el error por fila y descargar la planilla a Productos. Completar datos comerciales y confirmar en su importador. Repetir el ensayo de Ecommerce. | Productos genera el SKU propio del negocio. La revisión nueva lo propone para vínculo. Saldo y precio del SKU se rigen por Productos. |
| ECO-29 · Ensayo y selección | Abrir un archivo mixto de simples, variantes e imágenes. Revisar un grupo inválido y dos válidos y confirmar sólo uno. | La vista previa preserva ambos catálogos. La selección crea fichas en borrador por grupo y el resto puede confirmarse en otro bloque. |
| ECO-30 · Recuperación y autoridad | Repetir el mismo archivo con la misma clave. Cambiar bytes o selección bajo una clave previa. Revocar la sesión antes de aplicar. | La misma intención recupera el identificador. Los parámetros distintos devuelven conflicto. El worker bloquea el avance y una sesión autorizada puede confirmar los grupos pendientes. |
| ECO-31 · SKU y transacción | Probar SKU ausente, ajeno y ambiguo. Cambiar el producto después del ensayo y provocar un fallo dentro de una aplicación. | El ensayo identifica cada impedimento. El grupo que falla queda en conflicto y conserva la ficha y sus vínculos anteriores. |
| ECO-32 · Exportación y reimportación | Exportar Nodia con variantes, datos ausentes y texto con prefijo de fórmula. Reimportar aportando el mapa de SKUs del segundo negocio y repetir el vínculo. | CSV por ámbito y revisión, texto literal, campos ausentes y opciones preservadas. La repetición conserva identidades y los precios se leen de Productos. |
| ECO-33 · Dominio de prueba | Consultar DNS, HTTPS, canónico, robots y sitemap de Pages. Repetir el GET del asset versionado con su `ETag` y navegar con un viewport de 390 px. | La captura sintética conserva `noindex`, rutas y assets. TLS es válido y quedan documentadas las señales de red y caché observadas. |

En la instalación aislada de Market Nodia se verificó que el CSV
original llega a revisión con seis conflictos cuando omite los UUID
de fichas ya existentes. El CSV exportado con esos UUID completó los
seis grupos de prueba y conservó sus borradores, variantes y versiones.
[Reimportación del piloto](../features/nodia-ecommerce/implementation/verification-and-rollout.md#piloto-de-market-con-checkout-de-prueba).

[Transferencia](../evidence/ecommerce-f1-06-catalog-transfer-20261210.md) ·
[Dominio de prueba](../evidence/ecommerce-f1-pilot-domain-and-cdn-20261210.md).

## Repetir el cierre integrado · EC-F1-19

La CI del candidato de F1.1 prepara Server y la vitrina con la versión
de Node fijada en el [workflow](../../.github/workflows/ci.yml).
La integración usa PostgreSQL descartable y el handler compilado
de la vitrina. Para repetirla fuera de CI, construir los dos paquetes
y ejecutar los casos de Server desde `nodia-server`.

- **Tienda, autoridad y esquema.** `business-ecommerce-store.integration.mjs`,
  `business-ecommerce-draft.integration.mjs`,
  `business-ecommerce-domains.integration.mjs`,
  `business-ecommerce-store-admin.integration.mjs` y
  `business-ecommerce-storefront.integration.mjs`.
- **Catálogo y transferencia.** `business-ecommerce-public-catalog.integration.mjs`
  y `business-ecommerce-catalog-transfer.integration.mjs`.
- **Publicación entre aplicaciones.** `business-ecommerce-content-and-storefront.integration.mjs`
  y `business-ecommerce-storefront-cache.integration.mjs`.
  Ambos consumen el mismo build de vitrina y Server.

Para el recorrido en navegador, preparar Almacén Naranjo y Casa Bruma
con SKUs distintos. Usar una sesión `super_admin` para Market y otra
sesión de navegador como visitante. Confirmar que Market mantiene el
borrador privado hasta publicar. Leer los dos dominios con la caché
caliente, publicar un cambio y comprobar su revisión desde la vitrina.
Volver desde una ficha al catálogo y revisar las rutas, el canon y
el sitemap por tienda. Retirar la publicación y comprobar su salida
de la vitrina. Cerrar la sesión y retirar los recursos del laboratorio.

[Resultados de la ronda EC-F1-19](../evidence/ecommerce-f1-19-integrated-f11-20261210.md) ·
[Verificación y release](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-19--integración-y-qa-por-alcance).

## Entrega estática a Pages · EC-F1-20

Usar los builds de CI y PostgreSQL descartable para generar el paquete
sintético. El despliegue de la ronda debe ser un preview separado en el
proyecto `nodia-ecommerce-pilot`.

| Caso | Pasos | Resultado esperado |
| --- | --- | --- |
| ECO-34 · Export y aislamiento | Exportar Naranjo por el host exacto. Repetir con la tienda Bruma y con un host ajeno. | Manifiesto y HTML sólo de Naranjo. Rechazo de host o tienda discordantes. |
| ECO-35 · Cambio de precio y retiro | Cambiar el precio de una publicación. Regenerar, retirar la ficha y exportar una tercera revisión. | Cambian los documentos afectados. Se reutilizan los restantes y se retiran el HTML, el medio y la entrada en sitemap. |
| ECO-36 · Entrega de preview | Usar CI verde y su artefacto exacto. Abrir el desplegado por HTTPS, Inicio, Productos, categoría y ficha. Revisar `noindex`, sitemap, recurso estático y URL inexistente. | Preview comprobado con bytes iguales a CI, 404 real y despliegue estable verificado antes y después. |
| ECO-37 · Dominio administrado | Probar proyecto ajeno, fallo TLS, actor sin rol y tienda de otro negocio. Vincular con operador y repetir la intención. | Se conserva un vínculo y auditoría por ámbito. Rechazo de autoridad ajena con migración reversible mientras no haya vínculos. |

[Resultados del preview](../evidence/ecommerce-f1-20-pages-preview-20261211.md) ·
[Release y operación](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-20--paquete-staging-y-migración).

## Preactivación del catálogo · EC-F1-21

Usar los builds del `development` integrado, PostgreSQL descartable,
Almacén Naranjo y Casa Bruma. Entrar a Market con una sola sesión
`super_admin` y abrir las vitrinas en contexto de visitante. Mantener
`acceptsNewOrders=false` en cada comprobación.

| Caso | Pasos | Verificación |
| --- | --- | --- |
| ECO-38 · Publicar ficha | Abrir el borrador en Market → Ecommerce. Comprobar la URL antes de publicar. Publicar y leer ficha, listado, imagen y sitemap. | El borrador devuelve `404`. La revisión publicada entra al catálogo de la tienda y su medio responde en el host correcto. |
| ECO-39 · Cambiar precio | Calentar ambas vitrinas y editar el precio del SKU de Naranjo desde Market → Productos. Guardar y volver a consultar ficha y catálogo público. | La revisión publicada muestra el precio nuevo. Casa Bruma conserva su precio y su ficha. |
| ECO-40 · Retirar ficha | Con la caché caliente, retirar la publicación desde Market → Ecommerce. Consultar la URL de la ficha y el derivado anterior. Volver a Productos. | La ficha y su medio devuelven `404`, el sitemap excluye la ruta y el SKU sigue en Market. La otra tienda conserva su publicación. |

Registrar las revisiones de origen y de los paquetes estáticos por
separado. Una prueba local de exportación comprueba qué documentos se
regeneran, se reutilizan o salen de la siguiente revisión. Antes de
activar un catálogo autorizado, repetir el retiro en el mecanismo
que entregará el dominio estable y verificar las rutas de revisión
anterior alcanzables. Conservar el recibo del host estable.

Para el candidato del dominio propio, comparar el HTML servido por
el hash de preview con el paquete. Comprobar canónicos y sitemap de
`ecommerce.nodia-tools.cv`, `noindex`, carrito y checkout en `404` y
aislamiento entre revisiones. Calificar búsqueda, paginación y variante
con un origen autorizado. Registrar si las consultas de la Function
se probaron en Workerd o desde Pages. El `503` con bindings ausentes
acredita el cierre ante fallo del origen.

[Resultados ECO-38 a ECO-40](../evidence/ecommerce-f1-21-market-preactivation-20261211.md) ·
[Preview del subdominio](../evidence/ecommerce-f1-21-custom-domain-preview-20261211.md) ·
[Preactivación del 13 de diciembre](../evidence/ecommerce-f1-21-catalog-preflight-20261213.md).

Para la ronda conectada, repetir ECO-38, ECO-39 y ECO-40 en cada tienda
mientras el conector observa las revisiones del Server de prueba.
Verificar la nueva revisión en el alias y en la URL inmutable antes de
seguir con la acción siguiente. Conservar las URLs de ficha, imagen y
sitemap y las referencias a sus despliegues. Después del retiro comprobar
su ausencia en la revisión vigente y en los despliegues anteriores de
esa tienda. En el alias y hash vigentes de Pages, solicitar las URL
originales sin parámetros ni cabeceras especiales. Comprobar `302`
a un destino del mismo host y `404` al seguirlo. Confirmar `404`
directo en los hashes previos. A cada paso, comparar la revisión y el
catálogo de la otra tienda y acreditar `acceptsNewOrders=false`.
El dominio estable se verifica por ID de despliegue y hash de Inicio.
[Operación del conector](../../ops/ci/README.md#revisiones-de-market-en-preview) ·
[Resultados en Pages](../evidence/ecommerce-f1-21-market-pages-preview-20261211.md).

## Vitrina de referencia y Market demo · EC-F1-21C

Usar Client compilado y el mismo build SSR de Ecommerce en dos orígenes
de laboratorio. Preparar dos negocios y catálogos sintéticos mediante
Market demo. Usar una cuenta de QA `super_admin` para comprobar la transición
de sesión con Server y PostgreSQL descartables.

| Caso | Pasos | Verificación |
| --- | --- | --- |
| ECO-REF-01 · Entrada de referencia | Abrir Inicio directo y seguir el enlace Market demo. Pedir carrito, checkout, una ficha y sitemap. | Mantenimiento con `noindex` y `private, no-store`. El catálogo requiere una vitrina abierta desde Market. Las rutas de compra, ficha directa y sitemap devuelven `404`. |
| ECO-REF-02 · Proyección | Activar sin publicar. Guardar un borrador con categoría, opciones y foto local. Publicar y cambiar el borrador. | Mantenimiento hasta publicar. La vitrina muestra los recursos y datos visibles de la revisión publicada. Los cambios pendientes permanecen en Market. |
| ECO-REF-03 · Aislamiento y canal | Abrir el visor, buscar y cambiar de negocio desde otra pestaña. Recargar, abrir un perfil independiente y repetir en viewport móvil. Probar ventana, origen, esquema y revisión discordantes y pérdida de conexión. | La revisión anterior se invalida con sus medios y búsqueda. El perfil nuevo empieza vacío. El canal rechaza mensajes no autorizados y vuelve a mantenimiento al perder la conexión. |
| ECO-REF-04 · Sesión | Iniciar sesión con el visor abierto en otra pestaña. Abrir el Market de cuenta y volver al Market demo desde la vitrina. Cerrar sesión y comprobar el token anterior. | Las rutas de cuenta muestran únicamente la cuenta. La entrada explícita abre el mismo perfil local. La vitrina sólo recibe la proyección. Las operaciones de la demo carecen de escrituras de producto en Server. |

[Casos de Market](Negocios.md#ecommerce-en-market) ·
[Contrato de referencia](../features/nodia-ecommerce/implementation/reference-template-and-demo.md#market-demo-y-acceso-a-la-vitrina) ·
[Resultados de EC-F1-21C](../evidence/ecommerce-f1-21c-market-demo-20261212.md).

## Ajustes y vitrina privada de referencia · EC-F1-21D

Usar Server y PostgreSQL descartables con el negocio semilla, Client
compilado y el mismo build SSR de A a C. Ejecutar el recorrido funcional
con el propietario `super_admin` de QA. Ejecutar el control de autorización
por HTTP con cuentas sintéticas por separado.

| Caso | Pasos | Verificación |
| --- | --- | --- |
| ECO-REF-05 · Entrada y autoridad | Abrir `/preview` directamente. Iniciar sesión e ingresar por Ajustes Generales → Ecommerce. Pedir Settings, catálogo y medios como anónimo, cuenta ordinaria, otro administrador y dueño con sesión revocada. | La entrada directa ofrece el enlace a Ajustes y carece de datos de tienda. Sólo el dueño activo recibe la proyección. Otro administrador puede gestionar su propio escenario. El HTML y las respuestas privadas usan `noindex` y `private, no-store`. |
| ECO-REF-06 · Publicación privada | Activar desde Market, publicar contenido y luego una ficha con portada. Revisar el visor abierto en escritorio y en móvil. | Mantenimiento inicial, después catálogo vacío y finalmente ficha con imagen. La tienda comercial sigue en borrador, sin dominio público. Carrito, checkout, ficha directa y sitemap devuelven `404`. |
| ECO-REF-07 · Retiro de la vista | Desactivar y reactivar Market desde otra pestaña con el visor abierto. Cerrar sesión y probar una revisión o digest obsoletos. | La desactivación retira catálogo y revoca imágenes. La reactivación recupera la publicación. Cerrar la sesión desmonta el iframe y Server rechaza el token anterior. |
| ECO-REF-08 · Escenarios | Guardar y previsualizar mantenimiento, error de sistema, error de pago y pagos deshabilitados. Reintentar ambos errores y recargar tras volver a normal. Enviar dos cambios desde la misma versión y repetir una clave. | Sólo el visor de escenario cambia. El reintento de sistema recupera la publicación local y el reintento de pago conserva la referencia. Pagos deshabilitados permite ver el catálogo. La versión y auditoría conservan un único cambio efectivo. No se crean pedidos ni se hacen intentos de pago. |

Con `ECOMMERCE_REFERENCE_MARKET_ONLY=true`, comprobar que el detalle
del negocio para otra cuenta anuncia el modo demo. Abrir **Ecommerce
demo** por la pestaña y por un enlace de Ecommerce de cuenta. La ruta
abre Market demo con los datos del navegador. Probar también que
Server rechaza el resumen de tienda y una mutación de otro negocio,
y que sólo el propietario activo puede cargar la referencia real.
[Ensayo del Market dedicado](../evidence/ecommerce-reference-pilot-market-20261213.md).

[Contrato de Settings](../features/nodia-ecommerce/implementation/reference-template-and-demo.md#implementación-del-candidato-d) ·
[Resultados de EC-F1-21D](../evidence/ecommerce-f1-21d-reference-settings-20261212.md).

## Las dos vitrinas en Pages preview · EC-F1-21E

Usar el alias dedicado de Pages y registrar el ID de su despliegue.
Preparar Client y Server con datos sintéticos según EC-F1-21C y D.
Abrir ambos visores desde el origen exacto de Client del paquete.
Comparar los bytes del marcador en el alias y la URL inmutable.

| Caso | Recorrido y resultado esperado |
| --- | --- |
| ECO-REF-09 · Bordes de preview | Abrir las tres rutas de visor y probar GET y HEAD. Comprobar `private, no-store`, `noindex`, CSP con el origen de Client, assets versionados, robots y ausencia de catálogo en HTML directo. La URL inmutable permite verificar el marcador. Las rutas de visor requieren el alias exacto. Carrito, checkout, ficha directa, sitemap y API quedan cerrados. |
| ECO-REF-10 · Market demo en Pages | Repetir ECO-REF-01 a 04 con el iframe del alias HTTPS. Publicar desde el agregado local y cambiar de negocio o revisión desde otra pestaña. Verificar la pérdida de medios y el aislamiento del perfil y de Market de cuenta. |
| ECO-REF-11 · Vitrina privada en Pages | Repetir ECO-REF-05 a 08 con el iframe del alias HTTPS. Comprobar publicación y portada, retiro y recuperación, logout cruzado y separación de los escenarios. Verificar ausencia de credenciales y solicitudes hacia Server en los iframes. |
| ECO-REF-12 · CPU y corte estable | Separar la CPU emitida por Cloudflare de la duración y de la latencia HTTP. Identificar despliegue o script, ventana, muestras por ruta o alcance del agregado y errores `1102`. Comparar ID productivo y SHA-256 de Inicio antes y después. |

[Operación del preview de referencia](../../ops/ci/README.md#vitrinas-de-referencia-en-pages-preview) ·
[Resultados de EC-F1-21E](../evidence/ecommerce-f1-21e-reference-pages-preview-20261212.md).

## Descubrimiento de catálogo · EC-F2-04 y EC-F2-06

Usar Server y PostgreSQL descartables y dos vitrinas compiladas con el
mismo renderer. Preparar Almacén Naranjo y Casa Bruma con la misma ruta
de colección y catálogos independientes. Usar en Market al administrador
de QA. Mantener compras deshabilitadas.

| Caso | Recorrido y resultado esperado |
| --- | --- |
| ECO-F2-01 · Colección editorial | Abrir Organización desde Market. Ordenar fichas, previsualizar y publicar. El borrador queda fuera de la vitrina y el orden se aplica al publicar. Editar, retirar miembros o archivar y comprobar alias, navegación y sitemap. |
| ECO-F2-02 · Atributos publicados | Preparar Marca y Presentación, asignar un término de ficha y valores de variante. Guardar un mapeo explícito entre una opción F1 y un término. La vitrina conserva los valores vigentes hasta publicar y muestra los de la variante seleccionada. Comprobar el decimal de la cantidad en facetas y en ficha con `es-CL` y `en-US`, con la misma clave de filtro y los términos editoriales intactos. |
| ECO-F2-03 · Facetas y ofertas | Combinar opciones de Marca con Presentación. Cotejar conteos por ficha, OR de un campo y AND entre campos sobre el mismo SKU. Comparar una combinación vacía, precio cero y la oferta de una variante con un enlace directo. |
| ECO-F2-04 · Navegación | Aplicar filtros en móvil y escritorio. Comprobar Escape, foco, chips, datos proporcionales al ámbito y consulta sólo al aplicar. Pasar de lote, abrir una ficha y volver. El cursor queda fuera de la URL compartible. Una revisión retirada reinicia el lote con aviso. |
| ECO-F2-05 · Aislamiento y caché | Probar los mismos slugs por los dos hosts. Descartar cursores de otra tienda y comprobar publicación, cambio y retiro con caché caliente. Sitemap sólo incluye colecciones elegibles y las rutas filtradas usan `noindex`. GET de carrito y checkout devuelve `404` y el runtime local bloquea POST de checkout por método. |
| ECO-F2-06 · Concurrencia y carga | Correr la migración sobre F1 publicado. Ejercitar versiones simultáneas, recuperación de recibo e idempotencia. Medir SQL y HTTP con una muestra declarada por número de fichas, variantes y facetas. |

[Contrato de catálogo](../features/nodia-ecommerce/implementation/f2-catalog-discovery.md) ·
[Primera ronda de F2](../evidence/ecommerce-f2-first-catalog-20261212.md) ·
[Revalidación con el surtido de prueba](../evidence/ecommerce-f2-pilot-assortment-20261213.md).

## Inventario compartido · EC-F0-04

Usar PostgreSQL 16 descartable, dos tiendas sintéticas con el mismo
código de SKU y un `super_admin` activo. Mantener el checkout web
deshabilitado. Preparar una unidad rastreada en la primera tienda.
Confirmar esperas con otra conexión antes de cerrar el lock inicial.

| Caso | Qué verificar |
| --- | --- |
| ECO-INV-01 · Escritores nativos | Contrastar checkout y fin de borrador POS, ajuste y baja de Productos y confirmación OCR `add`/`replace` frente a una reserva de laboratorio. Registrar saldo, compromiso y efectos. Repetir las intenciones recuperables y cotejar la segunda tienda. |
| ECO-INV-02 · Candidato de reserva | Calificar web/web y los dos órdenes web/POS, OCR, ajuste, cambio de elegibilidad y varios SKU invertidos. Releer holds después del lock y comprobar que el perdedor o el rollback no dejan efectos parciales. |
| ECO-INV-03 · Cierre de reserva | Competir captura y expiración, comprobar reloj de DB tras la espera, cobro simulado tardío con y sin unidades, restitución repetida y apertura `shadow` idempotente. Verificar fracciones, negativos legados sin seguimiento y FKs de ámbito. |
| ECO-INV-04 · Coste y limpieza | Registrar escala del fixture, muestras, espera, sección crítica y plan de consulta por SKU y vencimiento. Comprobar compras deshabilitadas, revocar la sesión y retirar los recursos de ensayo. |
| ECO-INV-05 · Disponibilidad | En Market de cuenta abrir Ecommerce, Inventario y filtrar incidencias. Recargar y abrir el producto en móvil y escritorio. Comprobar `inventory:read`, revocación, paginación, estados de sombra, sin inscripción, reservado y agotado. El renderer autorizado sólo recibe clases por variante publicada de su host con `private, no-store`. |
| ECO-INV-06 · Recuperación | Migrar desde cero y un respaldo anterior. Comparar factura, venta, producto, imágenes e historial. Probar rollback vacío y rechazo con datos. En base descartable quitar una apertura, un recibo de conversión y las líneas de una reserva. Exigir alerta y permitir sólo la reparación de apertura con saldo explicable, actor y efecto repetible. |

[Candidatos y resultados](../evidence/ecommerce-f0-04-shared-inventory-20261212.md) ·
[Casos nativos de stock y confirmación OCR](Negocios.md#casos).

## Pasarela de pago · EC-F0-05

Probar cada carril en su ambiente de integración, con comercio, datos y
tarjetas de prueba. Usar el simulador HTTP y PostgreSQL descartable
para instrumentar pérdida de respuesta, reservas y efectos repetidos.
Mantener compras públicas deshabilitadas.

| Caso | Qué verificar |
| --- | --- |
| ECO-PSP-01 · Alta y checkout alojado | Crear una intención y abrir el formulario de prueba. En Webpay, repetir el alta en una transacción de QA y comparar identidad. Aprobar y rechazar, registrar método y forma del retorno y cotejar estado, código, importe, orden y sesión. |
| ECO-PSP-02 · Retorno, reembolso y vigencia | Probar abandono y recepción perdida, observar la referencia original, comparar antes y después de `commit` y cotejar reversa total y anulación parcial. Medir si el estado y el retorno respaldan el vencimiento. |
| ECO-PSP-03 · Recuperación | Perder la respuesta del alta antes y después del efecto, perder la referencia local y revertir la escritura de confirmación. Reabrir desde otra conexión. Verificar que los duplicados, señales desordenadas, importe ajeno y `429` conservan identidad y efecto. |
| ECO-PSP-04 · Inventario al cobrar tarde | Vencer el hold, intentar otro enlace y recibir cobro confirmado con y sin saldo. Preservar la evidencia financiera y bloquear despacho cuando se consumió la unidad. Repetir el reembolso y verificar que el dinero y la restitución física son independientes. |

[Resultados y cuentas de prueba](../evidence/ecommerce-f0-05-payment-qualification-20261212.md) ·
[Contrato EC-F1-12](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-12--psp-señales-y-conciliación-técnica).

## Perfil comercial · EC-F0-06

Con los builds locales de Server y vitrina, ejecutar el
[ensayo de contrato](../evidence/ecommerce-f0-06-commerce-profile-20261212.md#entorno-y-repetición).
Usar exclusivamente el [perfil sintético](../features/nodia-ecommerce/implementation/commerce-pilot-profile.md).
Mantener las compras bloqueadas.

| Caso | Qué verificar |
| --- | --- |
| ECO-PER-01 · Transferencia | Leer los CSV por cuenta. Comprobar grupos, SKU, precio, cero de stock y aviso sobre ubicación. Repetir con SKU duplicado, corregir y renombrar una opción con y sin ID. |
| ECO-PER-02 · Entrega | Contrastar C1 y C2, país o región ajenos, restricción del pan, falta de stock, superposición, retiro gratuito en A y ausente en B. Comparar promesa antes y al corte de mediodía local. |
| ECO-PER-03 · Dinero | Comprobar precio efectivo y por litro, oferta sin importe, IVA por línea y flete, diferencia con redondeo global, tasa cero y desconocida. Repartir IVA por unidad y conciliar devolución parcial con comisión explícita, cero y ausente. |
| ECO-PER-04 · Condiciones y límites | Cotejar copia íntegra contra la versión aceptada, monto y dominio de prueba por tienda. Identificar documentos, fuentes, responsables y pendientes del comercio. Repetir bloqueo de compras y no enviar mensajes externos. |

Al integrar F1, ejecutar por separado los recorridos de compra, entrega,
devolución, emisión, conciliación y privacidad del
[plan de verificación](../features/nodia-ecommerce/implementation/verification-and-rollout.md).

## Cierre comercial · EC-F0-07

Usar PostgreSQL 16 descartable por banco, dos tiendas sintéticas y un
proveedor HTTP local. Preservar los recibos anteriores. Mantener el corte
estable en pausa. [Traspaso](../features/nodia-ecommerce/implementation/f0-commerce-handoff.md) ·
[Repetición y límites](../evidence/ecommerce-f0-07-commerce-handoff-20261212.md).

| Caso | Qué verificar |
| --- | --- |
| ECO-CIE-01 · Inventario | Repetir ECO-INV-02 y 03 en el esquema de ensayo y medir ECO-INV-04. Contrastar la lectura de compromisos en la sentencia que espera y en la posterior. Reservar ECO-INV-01 con el nuevo escritor para F1-09. |
| ECO-CIE-02 · Recuperación | Repetir ECO-PSP-03 y 04 en loopback. Añadir retorno ambiguo, contradicción posterior al rechazo y pérdida del comprobante parcial. Separar el vencimiento local de la decisión remota. |
| ECO-CIE-03 · Integridad | Verificar el vínculo de pedido e intento, las reservas por propósito, ubicación y variante. Probar dos decisiones sobre una línea devuelta y duplicado con efecto diferente. Revertir las tablas de ensayo. |
| ECO-CIE-04 · Aislamiento | Repetir los controles automatizados del perfil y del artefacto de referencia. Revisar los comprobantes de pruebas anteriores por entorno y confirmar que las compras siguen cerradas. Retirar recursos propios y verificar puertos y credenciales. |

## Inventario integrado · EC-F1-09

Repetir ECO-INV-01 a 06 desde el release de laboratorio. Ejecutar
`npm run test:business-ecommerce-inventory:integration` en Server con
Docker local. Usar los perfiles sintéticos y un único super_admin en
la visita de Market. La simulación de orden e intento se limita a la
transacción de prueba. Conservar checkout cerrado. Comparar los resultados
con [EC-F1-09](../evidence/ecommerce-f1-09-shared-inventory-20261212.md) y repetir al integrar los pedidos.

## Carrito y cotización · EC-F1-10

Entrar por el contrato HTTP del storefront en Nest y PostgreSQL
descartables. Ejecutar `npm run test:business-ecommerce-cart:integration`
desde Server. Usar las [dos tiendas de ensayo](../features/nodia-ecommerce/implementation/commerce-pilot-profile.md)
y un contexto por invitado. Las acciones de operador se comprueban con
sesiones sintéticas de autorización. La visita de comprador por navegador
corresponde a EC-F1-13. No habilitar pedidos ni exponer credenciales del renderer.
[Resultados de laboratorio](../evidence/ecommerce-f1-10-cart-quotes-20261212.md).

| Caso | Verificación |
| --- | --- |
| ECO-CAR-01 · Configuración | Guardar y publicar entrega e impuestos. Comprobar versión, recibo, revocación, comercio ajeno, solapamiento, tasas y ubicación. Un borrador no cambia la tarifa efectiva. |
| ECO-CAR-02 · Invitado | Probar modo cerrado, credencial de renderer, origen, CSRF, cookie, alta simultánea, pérdida de respuesta, ETag ausente y vencido, límites e independencia entre sesiones. Reemplazar el carrito exige versión posterior. |
| ECO-CAR-03 · Importes | Cotizar despacho y retiro de Naranjo y despacho de Bruma. Comparar bruto, descuento, entrega, neto, IVA, total, fechas y reparto por unidad. Distinguir gratuidad, destino ausente, restricción y zona sin servicio. |
| ECO-CAR-04 · Cambios | Cambiar oferta, tarifa, impuestos, stock y publicación. La opción vieja queda inválida, el resumen previo permanece intacto y se puede retirar una línea oculta. Reutilizar la clave con otra dirección devuelve conflicto. |
| ECO-CAR-05 · Concurrencia | Abrir una reserva externa sobre el último stock mientras se cotiza. Observar la espera SQL y el saldo actualizado. Expirar durante la espera. Comprobar que cotizar no reserva ni descuenta, no vende y mantiene el bootstrap cerrado. |
| ECO-CAR-06 · Recuperación | Aislar dirección, invalidar cookie, expirar, purgar con dos workers y retener cotización aceptada y carrito bloqueado. Verificar inmutabilidad de revisión y snapshot, reversión vacía y protección de historial. |
| ECO-CAR-07 · Entrega en Market | Abrir Entrega como gestor de la tienda en sandbox. Partir con retiro y sin zonas. Agregar una zona con ventanas distintas de entrega al cliente y traspaso al transportista. Guardar, recargar y comprobar ambas ventanas. Antes de aplicar sigue ofreciéndose sólo retiro. Aplicar y cotizar un destino cubierto y otro sin cobertura. El primero ofrece el despacho con la ventana del cliente. El segundo mantiene el retiro. La respuesta al comprador omite el horario de traspaso. Comprobar que los borradores de productos conservan su estado. |

## Pedido e intento de invitado · EC-F1-11

Ejecutar `npm run test:business-ecommerce-attempts:integration` en Server.
Usar Nest y PostgreSQL descartables, las dos tiendas de laboratorio y
conexiones sintéticas. Verificar bootstrap cerrado al terminar y destruir
los recursos. [Evidencia](../evidence/ecommerce-f1-11-guest-attempts-20261212.md).

| Caso | Verificación |
| --- | --- |
| ECO-ATT-01 · Revalidación | Cambiar precio con el SKU bloqueado, vencer el resumen y cruzar tienda y sesión. Exigir una aceptación nueva y comprobar el reemplazo persistido cuando sea calculable. |
| ECO-ATT-02 · Atomicidad | Repetir la clave en paralelo, perder una respuesta y cambiar el cuerpo. Forzar fallos antes de la reserva y al commit. Contar pedidos, intentos, reservas, recibos y tareas. |
| ECO-ATT-03 · Datos | Comparar vendedor, políticas, importes, líneas y cantidades con la cotización y la reserva. Verificar custodia del contacto y domicilio e inmutabilidad del pedido. |
| ECO-ATT-04 · Autorización | Confrontar dos aperturas y dos canjes. Verificar CSRF, origen, CSP, no-store, pausa, cambio de secreto, enlace de consulta sin permiso de pago, pérdida de sesión y reemplazo del carrito. |
| ECO-ATT-05 · Última unidad | Enfrentar dos visitantes y un visitante con POS en ambos órdenes. Comprobar saldo y variantes afectadas. |
| ECO-ATT-06 · Recuperación | Competir conversión y vencimiento. Recuperar un lease previo al envío. Simular pérdida después del envío. Exigir una liberación, bloqueo ante incertidumbre y revisión al agotarse la observación. |

## Sesiones Fintoc · EC-F1-12A

En Server ejecutar `npm run test:business-ecommerce-fintoc:integration`.
Usar sólo PostgreSQL descartable, transporte local y claves efímeras
generadas por la prueba. [Resultados y límites](../evidence/ecommerce-f1-12a-fintoc-local-20261212.md).

| Caso | Verificación |
| --- | --- |
| ECO-FIN-01 · Conexión | Sin cuenta, en modo incorrecto, con clave real simulada o con identidad ajena se bloquea la llamada antes de enviar. |
| ECO-FIN-02 · Sesión | Usar las cotizaciones CLP de Naranjo y Bruma, confirmar referencias y verificar plazo, modo, importe y destino del alta. |
| ECO-FIN-03 · Aislamiento | Cortar el transporte tras crear. Recuperar el mismo efecto. Impedir la expiración desde otra cuenta o intento. |
| ECO-FIN-04 · Expiración | Expirar y observar por ID. Una repetición del alta tras expirar no entrega un enlace aunque repita el recibo de creación. |
| ECO-FIN-05 · Incertidumbre | Validar errores de transporte, 429, cuerpos rotos, destinos ajenos, respuestas incoherentes y pago pendiente al finalizar el checkout. |
| ECO-FIN-06 · Cierre | Revisar cada pedido, reserva, tarea, lanzamiento y bootstrap. Confirmar cierre de listeners y base de pruebas. |

## Checkout alojado del Market piloto

Usar el único Market del [piloto aislado](../features/nodia-ecommerce/implementation/verification-and-rollout.md#piloto-de-market-con-checkout-de-prueba)
con una cuenta Fintoc autorizada en modo test. Anotar saldo y cero pedidos
antes del recorrido. Entrar por el catálogo público de laboratorio como
visitante y reservar una unidad mediante retiro simulado.

| Caso | Resultado esperado |
| --- | --- |
| ECO-FIN-P01 · Apertura | Repetir el envío del mismo pedido y la solicitud de apertura. Un recibo y un único 303 a la sesión enlazada en `test.pay.fintoc.com`. Un visitante ajeno carece de acceso. El saldo permanece igual durante la reserva. |
| ECO-FIN-P02 · Retorno y cierre | Confirmar la transferencia de prueba y regresar a la vista de estado. Recargar y contrastar Market y PostgreSQL. Server verifica sesión y pago de modo test con Fintoc. Hay un pedido confirmado, una captura, una reserva convertida y un movimiento de −1 unidad. |
| ECO-FIN-P03 · Posventa | Recibir y reintegrar la unidad desde Market. Confirmar el reembolso total vinculado a la devolución y cerrar ésta. Consultar el efecto de modo test en Fintoc. Market muestra el reembolso confirmado y el stock inicial de 18. PostgreSQL conserva un reintegro, un reembolso y una captura original. |
| ECO-FIN-P04 · Cancelación impaga | Crear un segundo pedido de una unidad y cancelar desde Market antes de abrir la pasarela. Si ya existe una sesión de prueba en `created`, expirar sólo la sesión vinculada y confirmar el estado por GET. Verificar pedido cancelado, reserva liberada, carrito abierto, stock en 18 y cero capturas, reembolsos o movimientos para ese pedido. |
| ECO-FIN-P05 · Cancelación pagada | Pagar una unidad en el sandbox y comprobar el débito. Antes de preparar el pedido, cancelar desde Market, recibir la unidad para reintegro, confirmar el reembolso total vinculado y cerrar la devolución. Verificar pedido cancelado y reembolsado, `succeeded` por consulta a Fintoc y stock original de 18. |
| ECO-FIN-P06 · Devolución parcial | Comprar dos avenas por CLP 3.580 con stock inicial de 18 y confirmar el retiro simulado en Market. Recibir y reintegrar solo una unidad. Solicitar CLP 1.790 vinculados a la devolución, verificar `succeeded` en el sandbox oficial y cerrarla. Market muestra **Reembolso parcial** y stock 17. PostgreSQL registra una captura, un reembolso y movimientos de −2 y +1. |
| ECO-FIN-P07 · Reembolso total acumulado | Continuar el pedido de P06. Abrir y recibir una devolución por la avena restante, reintegrarla y reembolsar CLP 1.790. Cerrar la segunda devolución tras confirmar el reembolso. Market muestra **Reembolsado**, dos devoluciones cerradas y stock 18. Fintoc confirma dos reembolsos distintos de CLP 1.790 vinculados al mismo pago de CLP 3.580. |
| ECO-FIN-P08 · Devolución y reembolso agotados | Continuar el pedido de P07. Confirmar que Market ya no ofrece abrir una devolución ni cotizar un reembolso. Probar ambos comandos de Server con una unidad adicional y comprobar conflictos 409 por límite. Verificar stock de 18, dos devoluciones y dos reembolsos por CLP 3.580 sin efectos adicionales. |
| ECO-FIN-P09 · Devolución sin reintegro | Comprar una avena por CLP 1.790 con stock inicial de 18 y confirmar el retiro simulado. Recibirla con **Dar de baja** y confirmar el reembolso vinculado en Fintoc test. Cerrar la devolución. Market muestra una unidad dada de baja, cero reintegradas, reembolso confirmado y stock 17. PostgreSQL registra solo el débito de la compra. |
| ECO-FIN-P10 · Devolución mixta | Comprar dos avenas por CLP 3.580 con stock inicial de 17 y confirmar el retiro simulado. Abrir una devolución por ambas unidades. Registrar una recepción para reintegro y otra para baja. Confirmar un único reembolso por CLP 3.580 en el sandbox de Fintoc y cerrar la devolución. Market muestra una unidad reintegrada, otra dada de baja y stock 16. PostgreSQL registra movimientos de −2 y +1. |
| ECO-FIN-P11 · Abandono en pasarela | Abrir la sesión de Fintoc para una avena y cerrar el navegador comprador antes de autenticarse. Esperar el vencimiento informado por Fintoc, confirmar liberación de la reserva y verificar en Market que la avena sigue en 16. |
| ECO-FIN-P12 · Pago rechazado | Usar una cuenta de prueba con rechazo para una leche. Verificar el rechazo en la pasarela y que Market conserve el stock en 24 sin confirmar el pedido. Observar si la sesión sigue abierta a otro intento y comprobar la liberación al obtener el cierre definitivo sin cobro. |
| ECO-FIN-P13 · Posventa de un solo SKU | Pagar una avena y un pan en el sandbox. Tras el retiro, devolver y reintegrar solo la avena. Confirmar CLP 1.790 y stock de avena en 16 mientras el pan conserva el saldo posterior a la compra de 11. |
| ECO-FIN-P14 · Última unidad entre dos compradores | Preparar un saldo temporal de un pan. Desde dos sesiones invitadas independientes, cotizar y confirmar en paralelo. Verificar un pedido, una reserva, saldo 1 y disponibilidad 0 durante la prueba. Cancelar el pedido impago, comprobar la liberación y restaurar el saldo previo de 11. |

El 17 de diciembre pasaron la apertura y el retorno oficiales en Edge
con un único pedido. También pasó la posventa total desde Market en el
navegador de GPT, con devolución cerrada y una sola reposición. El
pedido 2 pasó la cancelación impaga tras verificar el vencimiento de su
sesión Fintoc y la liberación de la reserva. El pedido 3 pasó la
cancelación después de pagar, con un reembolso total confirmado y stock
restaurado de 17 a 18. El pedido 4 pasó la devolución parcial después
del retiro simulado. Market mostró el reembolso de CLP 1.790 confirmado
y stock de 17, con una sola unidad recibida y reintegrada. La segunda
devolución del pedido 4 también pasó. Market mostró el pedido
reembolsado y stock de 18. Fintoc confirmó ambos reembolsos por un total
de CLP 3.580. Market bloqueó una tercera devolución y un tercer
reembolso. Server confirmó ambos conflictos por límite y el stock
siguió en 18. El pedido 5 pasó la devolución sin reintegro. Posventa
mostró una unidad dada de baja y el reembolso confirmado por CLP 1.790.
Productos mantuvo el stock en 17. El pedido 6 pasó la devolución mixta
con una unidad reintegrada, una dada de baja, un único reembolso de
CLP 3.580 confirmado y stock de 16. Se recuperó por consulta la sesión original tras
corregir el host del sandbox. La apertura concurrente se cubrió en el
ensayo HTTP con simulador. En la ronda siguiente, el pedido 7 venció sin
pago y dejó 16 avenas disponibles. La pasarela rechazó el pago del
pedido 8. Fintoc mantuvo inicialmente `in_progress` y después confirmó
el fallo. Market mostró el pedido cancelado y rechazado, con 24 leches
disponibles y sin captura. En el pedido
9 se reembolsó solo la avena por CLP 1.790 y el pan conservó su stock
posterior a la compra. El pedido 10 fue el único en reservar la última
unidad de pan. Tras cancelar ese pedido impago, se restauró el saldo
de pan a 11. [Resultado y cierre del piloto](../features/nodia-ecommerce/implementation/verification-and-rollout.md#piloto-de-market-con-checkout-de-prueba).

## Intentos de pago Fintoc · EC-F1-12B

Repetir el comando de EC-F1-12A y ejecutar `npm run test -- src/ecommerce/checkout/fintoc`
en Server. El simulador de HTTP queda limitado a loopback. [Resultados](../evidence/ecommerce-f1-12b-fintoc-payments-local-20261212.md).

| Caso | Verificación |
| --- | --- |
| ECO-FIN-07 · Lectura | Con tarjeta y transferencia validar importe CLP, modo, tienda, sesión y medio. Comparar sesión, intento financiero y sesión mediante GET. Repetir el éxito sin nuevos efectos. |
| ECO-FIN-08 · Espera | Simular una sesión finalizada con autorización o pago pendientes. Diferenciar éxito posterior, rechazo y fallo del intento. |
| ECO-FIN-09 · Abandono | Cerrar antes de empezar y durante el pago. Mantener la evidencia hasta expiración explícita. Distinguir el abandono informado por el proveedor. |
| ECO-FIN-10 · Incertidumbre | Sustituir intento, estado, modo, medio, monto o moneda. Simular resultado indeterminado, pérdida de respuesta y 429. Exigir lectura incierta sin reenvío automático. |
| ECO-FIN-11 · Aislamiento | Denegar acceso cruzado al intento. Excluir datos del pagador, tokens y referencias bancarias del resultado. Comprobar pedido, reserva, tarea, stock, movimientos y cierre de compras en ambas tiendas. |

## Webhooks y conciliación local · EC-F1-12C

En Server ejecutar `npm run test:business-ecommerce-fintoc:integration`
y `npm run test -- src/ecommerce/checkout/fintoc`. Repetir las integraciones
de intentos e inventario en bases independientes. Mantener las claves
efímeras, la ruta de recepción y el proveedor simulado dentro del laboratorio.
[Resultados](../evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md).

| Caso | Verificación |
| --- | --- |
| ECO-FIN-12 · Autenticidad | Probar los bytes exactos, secreto de otro endpoint, tiempo firmado fuera de tolerancia, cuerpo excesivo y modo o recurso incompatibles. |
| ECO-FIN-13 · Persistencia | Impedir el commit mediante bloqueo. Exigir 503 y cero señales. Reenviar en paralelo y confirmar un solo registro antes de 204 sin consultar el pago desde la petición. |
| ECO-FIN-14 · Identidad | Reintentar un pago recibido antes de verificar el vínculo. Repetir un ID en dos comercios. Rechazar una colisión de tipo o recurso dentro de la misma conexión. |
| ECO-FIN-15 · Conciliación | Entregar un pendiente tardío y un fallo incompatible con un éxito verificado. Conservar lecturas, abrir revisión y mantener el pedido sin confirmar. |
| ECO-FIN-16 · Recuperación | Interrumpir al observador con la tarea tomada. Probar recuperación sin webhook, respuesta tardía de otra generación y una señal durante un GET. |
| ECO-FIN-17 · Plazos | Probar 429 con espera mínima, presupuesto agotado y vencimiento. Rechazar consultas adicionales fuera de plazo y proteger la evidencia de una reversión destructiva. |
| ECO-FIN-18 · Reserva | Hacer competir la expiración de checkout e inventario con una conversión tardía. Repetir la expiración y verificar un único efecto por reserva. |

## Reembolsos y confirmación del pedido · EC-F1-12D y E

Ejecutar en Server `npm run test:business-ecommerce-fintoc:integration`
con Node 24 y Docker. El comando prueba el simulador, compila Server y
ejercita A a D y E en bases descartables separadas. Repetir las integraciones
de intentos e inventario y las pruebas de Ecommerce.
[Evidencia de D y E](../evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md).

| Caso | Verificación |
| --- | --- |
| ECO-FIN-19 · Importe | Solicitar dos parciales sobre tarjeta y competir por el último saldo reembolsable. Rechazar importe excesivo, identidad ajena y clave reutilizada con otro importe. |
| ECO-FIN-20 · Respuesta perdida | Cortar la respuesta al alta. Exigir recuperación explícita con la misma clave y lectura actual. Comprobar una sola devolución y traza de ambos resultados. |
| ECO-FIN-21 · Fondos | En transferencia probar cancelación, fallo y total pendiente por falta de saldo. Incorporar ventas simuladas del medio correcto. Conciliar importes y comisiones por separado. |
| ECO-FIN-22 · Consumidor | Duplicar el envío del pedido y hacer competir los consumidores. Simular pérdida al crear, indisponibilidad al leer y cambio de generación. Bloquear la apertura al comprador. |
| ECO-FIN-23 · Atomicidad | Forzar fallo SQL al registrar los efectos tras convertir stock. Verificar reversión completa y recuperación sin otra petición al proveedor. Repetir señal de éxito. |
| ECO-FIN-24 · Cierre negativo | Observar rechazo, abandono con sesión aún abierta y sesión expirada sin pago. Verificar disponibilidad del carrito y un solo cierre de reserva. |
| ECO-FIN-25 · Pago tardío | Competir con expiración, obtener otra reserva y confirmar. Probar última unidad ocupada y SKU suspendido. Conservar el pago sin despacho cuando no se pueda convertir. |
| ECO-FIN-26 · Revisión | Simular cancelación admitida y contradicción posterior al éxito. Preservar evidencia, evitar cargos o movimientos adicionales y registrar tareas locales sin emitir avisos ni documentos. |

## EC-F1-13 · Compra invitada local

Ejecutar con datos sintéticos desde la ficha de cada tienda, sin sesión
de cuenta en el navegador del comprador. Usar la [preparación y resultados](../evidence/ecommerce-f1-13-storefront-purchase-local-20261212.md).
No configurar Fintoc ni abrir compras públicas.

| Caso | Comprobación |
| --- | --- |
| ECO-BUY-01 · Disponibilidad | Pausar el piloto y revisar carrito. Reanudar, probar dirección sin cobertura y comprobar que sólo se ofrecen alternativas devueltas. Agotar la cantidad disponible en Bruma. |
| ECO-BUY-02 · Dos pestañas | Modificar cantidad y precio. Quitar desde otra pestaña con versión anterior. Exigir 412, diferencia de precio y acción explícita para aplicar otra vez. |
| ECO-BUY-03 · Cotización | Probar correo inválido y corte de red. Reintentar sin perder datos, cambiar ubicación y comprobar que se invalida la revisión. Cambiar precio al confirmar y exigir otra aceptación. |
| ECO-BUY-04 · Recuperación | Perder el recibo después del commit y confirmar desde otra pestaña. Comprobar un intento, recuperación desde el carrito y limpieza de un falso éxito en la URL. |
| ECO-BUY-05 · Pago | Contrastar la confirmación simulada, el total en CLP, la captura y el movimiento de inventario. Revisar soporte, privacidad del HTML y cabeceras tras recargar. |
| ECO-BUY-06 · Enlace | Denegar pedido ajeno y canje cruzado. Canjear en otro perfil autorizado, verificar retiro del fragmento y denegar reutilización y acceso vencido. |
| ECO-BUY-07 · Retiro | Omitir dirección. Probar rechazo, vencimiento y revisión. Contrastar reserva, carrito y ausencia de captura en cada caso. |
| ECO-BUY-08 · Pasarela | Verificar en móvil el envío explícito de un único formulario al destino sintético. Volver atrás y recargar sin repetir el lanzamiento. Cerrar el laboratorio. |

## EC-F1-14 · Pedidos y entregas

Usar el [laboratorio de pedidos](../evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md) con Server compilado,
PostgreSQL descartable, dos tiendas, operador y colaborador sintéticos.
Mantener el pago externo desconectado y las compras reales cerradas.

| Caso | Comprobación |
| --- | --- |
| ECO-ORD-01 | Consultar página, cursor, orden y filtros combinados. Medir el plan con 5.000 pedidos y exigir una consulta de lista. |
| ECO-ORD-02 | Denegar petición ajena, revocar permisos entre comandos y verificar el acceso separado a datos privados, búsqueda e intento. Rotar la clave local. |
| ECO-ORD-03 | Preparar, despachar y entregar. Rechazar otra modalidad, fechas fuera de secuencia y enlace ajeno. Forzar fallo de aviso y revisar rollback, reintento y auditoría. |
| ECO-ORD-04 | Preparar retiro, marcar disponibilidad y recoger con verificación manual. Probar evidencia incompleta y bloqueo de cancelación tras traspaso. |
| ECO-ORD-05 | Cancelar antes de exposición y tras envío. Hacer competir cancelación, despacho y cobro. Contrastar reserva, stock, recibo y revisión de reembolso. |
| ECO-ORD-06 | Consultar el pedido como invitado en móvil y escritorio. Comparar historial, entrega y seguimiento con administración. Descartar datos privados en enlaces y eventos. |
| ECO-ORD-07 | Reconstruir desde el snapshot, probar reversión con datos operativos y cerrar navegador, listeners y contenedores efímeros. |

## EC-F1-15 · Devoluciones y reembolsos

[Laboratorio de posventa](../evidence/ecommerce-f1-15-aftercare-local-20261212.md). Ejecutar con dos tiendas
sintéticas, servidor compilado y PostgreSQL temporal. Conservar el piloto
cerrado fuera de la instancia de prueba y usar sólo el transporte simulado.

| Caso | Comprobación |
| --- | --- |
| ECO-RET-01 | Abrir una devolución con dos operadores concurrentes. Rechazar líneas ajenas, duplicadas o en exceso. Comprobar la revisión y la revocación de permisos incluso al repetir un recibo. |
| ECO-RET-02 | Recibir por lotes. Abrir Disposición con un solo clic en Registrar recepción mientras el aviso de apertura de la devolución se superpone al selector. Comprobar en móvil y verificar que Escape devuelva el foco al selector y conserve la cantidad. Reintegrar, suspender el SKU, conservar la inspección y resolver tras reactivarlo. Contrastar movimientos únicos, merma y saldo financiero. |
| ECO-RET-02 · Recuperación | Ensayar un rechazo antes de guardar y comprobar que el diálogo conserve cantidad y disposición. Perder la respuesta después de guardar, recuperar con la misma clave y comprobar un recibo y un reintegro. Confirmar desde otra pestaña con la revisión anterior y verificar el conflicto y la actualización sin otro reintegro. [Evidencia](../features/nodia-ecommerce/implementation/verification-and-rollout.md#recuperación-del-guardado-de-una-recepción). |
| ECO-RET-02 · Inspección | Recibir para reintegro con el SKU suspendido. Verificar que la inspección y el stock se conserven si se intenta resolver hacia inventario. Confirmar un reembolso vinculado y comprobar que la inspección siga pendiente. Reactivar, reintegrar y cerrar. En otro ensayo, resolver como baja con el SKU suspendido. Bloquear toda repetición después del cierre. [Evidencia](../features/nodia-ecommerce/implementation/verification-and-rollout.md#inspección-y-resolución-de-una-devolución-con-sku-suspendido). |
| ECO-RET-02/03 · Confirmación en Posventa | Resolver a stock con un SKU suspendido. Comprobar HTTP 409 `INVENTORY_NOT_ELIGIBLE`, el mensaje con las opciones de resolución y la conservación de los campos. Con el aviso de cotización sobre Solicitar reembolso, pulsar una vez en la zona superpuesta y comprobar que se admita una sola solicitud. [Evidencia](../features/nodia-ecommerce/implementation/verification-and-rollout.md#primer-clic-de-reembolso-y-mensaje-de-sku-suspendido). |
| ECO-RET-03 | Cotizar por unidad y sólo flete. Contrastar descuento, reparto de impuestos y exención. Denegar cotización vencida, ajena, alterada u obsoleta y competir por el saldo final. Confirmar un reembolso sólo de flete y repetir la cotización a la revisión vigente con saldo de producto. Exigir HTTP 409 REFUND_LIMIT_EXCEEDED y un solo abono de flete. |
| ECO-RET-04 | Interrumpir el alta del trabajo. Perder la respuesta del proveedor y recuperar con la misma clave. Contar operaciones y descartar reposición automática. |
| ECO-RET-04 · Recuperación en Market | Descartar la respuesta de Server después de registrar la solicitud de reembolso. Comprobar que Recuperar guardado reenvíe la misma clave y devuelva la misma solicitud. Confirmar un solo abono y comparar el inventario antes y después. [Evidencia](../features/nodia-ecommerce/implementation/verification-and-rollout.md#recuperación-de-una-solicitud-de-reembolso-en-market). |
| ECO-RET-04 · Respuesta de Fintoc | Perder la respuesta después de que Fintoc simulado acepte el abono. Desde Resultado incierto, programar Observar reembolso y verificar que se recupere el mismo abono. Conciliar el extracto y comprobar un único abono con el inventario intacto. [Evidencia](../features/nodia-ecommerce/implementation/verification-and-rollout.md#respuesta-de-fintoc-perdida-tras-aceptar-un-reembolso). |
| ECO-RET-05 | Cancelar con y sin débito, rechazar un reembolso y solicitar otro. Exigir cierre físico cuando corresponda. Verificar la captura tardía sin movimiento de stock. |
| ECO-RET-06 | Alterar el importe observado. Bloquear el rechazo de unidades comprometidas y revisar sólo con GET. Interrumpir el registro fiscal y comprobar que la recuperación confirme una vez el asiento, aviso y ajuste pendiente. |
| ECO-RET-06 · Revisión en Market | Solicitar un reembolso de CLP 730 y simular una observación de CLP 731. Verificar Resultado incierto, el bloqueo de otra cotización y un solo reembolso pendiente. Repetir la observación por GET y comprobar que el libro siga sin abonos y el inventario conserve el saldo. [Evidencia](../features/nodia-ecommerce/implementation/verification-and-rollout.md#importe-distinto-observado-en-un-reembolso-de-fintoc). |
| ECO-RET-06 · Corrección del importe observado | Recrear la observación de CLP 731 y devolver CLP 730 en la siguiente consulta del mismo reembolso. Verificar un solo asiento de abono, una fila conciliada y cero movimientos adicionales de inventario. [Evidencia](../features/nodia-ecommerce/implementation/verification-and-rollout.md#corrección-del-importe-observado-de-fintoc). |
| ECO-RET-07 | Recargar el pedido en móvil y escritorio antes y después del reembolso. Verificar entrega, devolución y pago independientes, sin referencias ni datos privados de operación. Cerrar navegador, procesos y PostgreSQL. |

## EC-F1-16 · Conciliación de liquidaciones y reportes

Usar el [laboratorio financiero](../evidence/ecommerce-f1-16-settlements-local-20261212.md) y el perfil de Bruma.
Aislar dos tiendas, una venta presencial y el transporte simulado.

| Caso | Comprobación |
| --- | --- |
| ECO-SET-01 | Probar cuenta ajena, límite de carga, revocación, dos altas simultáneas, reintento con contenido cambiado, formato futuro y vencimiento de fuente cifrada. |
| ECO-SET-02 | Interrumpir la segunda inserción. Verificar rollback y recuperación con dos consumidores. Repetir archivo y filas en otro orden. Comprobar huella y un único hecho. |
| ECO-SET-03 | Comparar dos cobros con un abono y un reembolso en período posterior. Verificar ajuste tardío, neto, ceros, nulos y ausencia de doble conteo. |
| ECO-SET-04 | Forzar cuenta distinta con igual ID, falta de fila, importe inválido, diferencia de moneda y monto, comisión ausente. Paginar, filtrar, reobservar y resolver con evidencia. Verificar historial y versión. Con un aviso pasivo visible, abrir Ver diferencia y Ver liquidación con un solo clic en escritorio y móvil. Comprobar apertura con teclado. |
| ECO-SET-05 | Comparar los tres ejes y el CSV al cambiar el offset. Verificar límites de fecha, 5.000 y 5.001 hechos, celdas de fórmula, acceso y auditoría sin PII. |
| ECO-SET-06 | Importar abono de pedido pendiente. Verificar que POS, pedidos, pagos y stock se mantienen, no se consulta al proveedor y la purga conserva evidencia. Probar reversión y cerrar PostgreSQL. |

## EC-F1-17 · Avisos y documentos fiscales

Usar [el laboratorio de comunicaciones](../evidence/ecommerce-f1-17-communications-local-20261212.md) con Naranjo y Bruma.

| Caso | Comprobación |
| --- | --- |
| ECO-COM-01 | En escritorio y móvil, revisar vendedor y soporte, abrir con teclado y descargar las condiciones. Cotejar texto. Cambiar oferta y comprobar que se exige aceptación nueva. |
| ECO-COM-02 | Confirmar, revisar pago, despachar, entregar, preparar retiro, retirar, cancelar y reembolsar parcialmente. Verificar los siete avisos, huella y copia del contrato. Cotejar en Listo para retirar las instrucciones del punto y el horario local aceptado. Canjear en otro perfil, probar tienda incorrecta, repetición y caducidad. |
| ECO-COM-03 | Competir por el trabajo y el reenvío. Perder la respuesta y cortar persistencia tras aceptar el mensaje. Observar por referencia con firma falsa y válida. Verificar un único envío por trabajo y la separación de estados. |
| ECO-COM-04 | Fallar identidad y transporte, corregir, reenviar y provocar rebote. Comprobar supresión, permisos revocados, cursor ajeno, destinatario enmascarado, auditoría y ausencia de contenido privado en recibos. |
| ECO-COM-05 | Registrar boleta y nota de crédito, voucher y reversa. Comparar importes y entrega. Probar comprobante ajeno, faltante, tardío, folio duplicado, respuesta perdida y ajuste con otro reembolso. Comprobar que pagos, pedidos y stock se conservan. Verificar rollback y cierre. |
| ECO-RET-06 / ECO-COM-05 · Reintento fiscal | Fallar la creación del ajuste cuando el proveedor ya confirmó el abono. Reanudar el trabajo y comprobar un asiento, un ajuste y un aviso. Fallar el guardado de la nota de crédito y comprobar que Recuperar guardado conserve el folio y la evidencia, y que quede documentada una sola nota vinculada a la boleta y al reembolso. [Evidencia](../features/nodia-ecommerce/implementation/verification-and-rollout.md#reintento-del-ajuste-fiscal-y-de-la-nota-de-crédito). |
| ECO-COM-05 · Respuesta perdida al documentar | Descartar la respuesta HTTP 201 después de guardar la nota de crédito. Verificar que Recuperar guardado conserve la clave y que Market muestre una sola nota con el mismo folio al volver a cargar el pedido. Comparar el identificador del documento y el recibo originales. [Evidencia](../features/nodia-ecommerce/implementation/verification-and-rollout.md#respuesta-perdida-al-guardar-la-nota-de-crédito). |
| ECO-COM-05 · Segunda nota con otro folio | Con la nota original documentada, comprobar que Market retire la acción de registro. Intentar por API una nota para el mismo reembolso con un folio, evidencia y clave nuevos. Exigir HTTP 409 `FISCAL_DOCUMENT_CONFLICT` y conservar el documento, el abono y el stock originales. [Evidencia](../features/nodia-ecommerce/implementation/verification-and-rollout.md#bloqueo-de-una-segunda-nota-con-otro-folio). |

## EC-F1-18 · Panel de pedidos y operación

Abrir Negocios, elegir Naranjo y entrar en Market → Ecommerce como
`super_admin` del ensayo. Usar [los datos y casos integrados](../evidence/ecommerce-f1-18-market-operations-local-20261212.md).
Para permisos de menor alcance usar otra sesión de laboratorio.

| Caso | Comprobación |
| --- | --- |
| ECO-OPS-01 | Activar Pedidos por teclado. Probar lista vacía, primera lectura fallida, respuesta inválida y reintento. Elegir un estado y pulsar Aplicar filtros una vez al cerrar el selector. Comprobar las filas. Filtrar por referencia y fecha, paginar y entrar al detalle. Al volver conserva filtros, cursor y foco. Probar tarjetas en móvil y tabla desde 600 px. |
| ECO-OPS-02 | Preparar, despachar, entregar y retirar. Simular una segunda revisión y perder un acuse. Conservar campos, releer revisión, reenviar con la misma clave y comprobar un solo evento. Verificar estados y trazabilidad en detalle. |
| ECO-OPS-03 | Confirmar una cancelación con y sin cobro. En el caso pagado, registrar devolución y disposición, cotizar, confirmar reembolso y cerrar sólo tras verificar el importe completo. Para devolución parcial, cotejar líneas e importe con el recibo y el historial. Comprobar que la cotización muestre el saldo de unidades global y por devolución. Tras agotar un SKU, dejar disponible el flete pendiente. Tras devolver el flete, conservar las unidades elegibles y retirar la opción de flete. |
| ECO-OPS-04 | Reenviar un aviso confirmado y registrar el documento fiscal con evidencia de ensayo. Simular evidencia incorrecta. Comprobar que el diálogo conserva campos y distingue registro, trabajo pendiente, entrega y resultado incierto. |
| ECO-OPS-05 | Generar informe con monto CLP y descargar CSV. Importar extracto, observar recibo y fila con problema. Buscar la referencia exacta, revisar una discrepancia con motivo y consultar su constancia. Comprobar que no se emite otro cobro. Verificar encabezados y estados completos en escritorio, desplazamiento horizontal local con teclado a 768 px y tarjetas legibles a 390 px sin desbordar la página. |
| ECO-OPS-06 | Registrar solicitud de privacidad con referencia de ensayo, verificar, revisar y registrar decisión. Probar filtros, revisión concurrente e historial. El estado de una decisión pendiente no equivale a borrado o artefacto emitido. |
| ECO-OPS-07 | Probar acceso directo con otro negocio, colaborador con lectura parcial, revocación de permiso y dos pestañas. Cerrar laboratorio y contrastar roles, estado y resultados con Server. |

## EC-F1-19 · Candidato comercial F1.2/F1.3

Identificar los builds de Server, Market y vitrina antes de cada ronda.
Usar PostgreSQL desechable y Naranjo y Bruma con hosts HTTPS de ensayo.
Abrir Negocios y Market con una cuenta activa de `super_admin`. Abrir
cada compra desde un perfil invitado separado. Los colaboradores y las
revocaciones se comprueban en la integración de autoridad.
[Casos de aceptación](../features/nodia-ecommerce/implementation/verification-and-rollout.md#casos-de-aceptación-que-pasan-a-la-suite).

| Casos | Repetición |
| --- | --- |
| EC-QA-09 a EC-QA-15 | Preparar las dos vitrinas con compras pausadas. Habilitar sólo el ensayo en memoria. Crear despacho y retiro de Naranjo y despacho de Bruma. Confirmar una tarjeta y una transferencia en el simulador, perder un recibo y comprobar que un retorno no confirmado carece de efecto. Cerrar nuevas compras. Repetir las carreras de carrito, stock, POS, OCR sintético, rechazo, expiración y cobro tardío. |
| EC-QA-16 a EC-QA-19 | Abrir en Market los mismos pedidos. Preparar, despachar, entregar y retirar. Tramitar devolución, reembolso parcial y cancelación con reembolso total. Verificar constancia de liquidación, CSV y aviso de servicio con canje. Recargar la vitrina y cotejar posventa e historial con Market. |
| EC-QA-20 y EC-QA-21 | Comprobar teclado, condiciones descargables, modos de carga y error y tamaño de los paneles. Medir los dos hosts con navegador frío y caliente. Comprobar el host canónico, la ausencia de cookies en el catálogo y las cabeceras privadas del flujo comercial. Registrar qué perfiles y ayudas técnicas se ejercitaron. |
| EC-QA-22 | Restaurar un respaldo en un segundo PostgreSQL con la compra cerrada y un intento de pago abierto. Fallar una lectura del simulador y recuperar dos consumidores. Comprobar un recibo, una captura, un débito y ausencia de sesión de pago nueva. |
| EC-QA-23 y EC-QA-24 | Revisar la privacidad de ensayo sujeta a permiso y tienda. Exportar cada tienda con montos cotejados y sin registros ajenos. Comprobar que ambas vitrinas siguen cerradas a nuevos pedidos. Eliminar los recursos del laboratorio. |

La ronda local pasó las pruebas comerciales con Fintoc simulado. La
calificación externa, los entornos de release y los efectos operativos
de privacidad conservan sus pasos en el plan.
[Matriz, resultados y reproducción](../evidence/ecommerce-f1-19-commercial-candidate-local-20261212.md).

## EC-F1-20 · Staging comercial

Usar el paquete SSR sellado y los builds de Server y Market del
mismo SHA e intento. Ejecutar el recorrido con PostgreSQL desechable,
hosts de ensayo y Fintoc simulado. Conservar las compras cerradas
al inicio y al terminar.

| Caso | Comprobación |
| --- | --- |
| ECO-STAGE-01 | Verificar el paquete antes de instalar dependencias. Probar artefacto ausente, intento incompatible, archivo modificado y control tras la adopción. |
| ECO-STAGE-02 | Arrancar el runtime de catálogo del paquete. Cotejar canónico, TLS, assets y caché por dominio. Reiniciar, leer la revisión y comprobar que se recupera la caché del mismo runtime. |
| ECO-STAGE-03 | Probar cierre inicial, rechazo de origen y host ajenos, CSRF y tamaño de cuerpo. Habilitar la simulación, crear tres pedidos y comprobar posventa y exportaciones separadas. Cerrar y volver a comprobar el bloqueo. |
| ECO-STAGE-04 | Migrar el prefijo F1.1 con escrituras pausadas, fallar al confirmar, restaurar y comparar negocio, catálogo, ventas y stock con el candidato. Cerrar los recursos y registrar el recibo de CI con el alcance verificado. |

[Resultados y reproducción](../evidence/ecommerce-f1-20-commercial-staging-20261212.md).

## EC-F1-22 · Recuperación en laboratorio

Usar Server compilado, dos tiendas sintéticas, origen y destino
PostgreSQL desechables y el simulador. Mantener la pausa de compras
en el destino y ejercitar la recuperación por referencia.

| Caso | Comprobación |
| --- | --- |
| EC-QA-22 | Restaurar catálogo, inventario y pedidos de ambas tiendas desde el mismo respaldo. Observar el pago y reembolso pendientes por sus referencias originales. Comprobar un solo efecto de cada tipo, stock coherente y ausencia de nuevas operaciones de proveedor. Medir respaldo, restauración, primera lectura y conciliación. |
| ECO-RET-04 y ECO-RET-06 | Perder la respuesta o observar un importe distinto en un reembolso. Mantenerlo en revisión y verificar un recobro de estado sin duplicar la operación. Cotejar dinero e inventario por separado. |
| ECO-SET-02 y ECO-COM-03 | Interrumpir la importación y perder el acuse de un aviso. Recuperar un solo resultado por trabajo y conservar su historial. |
| ECO-OPS-06 | Confirmar el aislamiento de las solicitudes de privacidad y registrar la decisión pendiente. Conservar la trazabilidad del caso. |
| ECO-STAGE-04 | Verificar la reversión de una migración ante un fallo de transacción y su aplicación repetible sobre una copia de ensayo. |

[Resultados y reproducción](../evidence/ecommerce-f1-22-recovery-lab-20261213.md).

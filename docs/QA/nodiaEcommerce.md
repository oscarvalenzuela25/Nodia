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
[Preview del subdominio](../evidence/ecommerce-f1-21-custom-domain-preview-20261211.md).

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

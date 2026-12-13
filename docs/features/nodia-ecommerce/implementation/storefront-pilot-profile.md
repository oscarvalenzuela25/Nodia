# EC-F0-06 — Perfiles de vitrina para F1.1

**Revisión 1 · 2026-12-10.** Almacén Naranjo y Casa Bruma son comercios
sintéticos para ensayar configuración, publicación y navegación con
un mismo artefacto. Los nombres, precios y contenidos vienen del
boceto. Los códigos del catálogo son sus claves de oferta reutilizadas
como códigos de semilla. Los datos de identidad comercial que requieren
confirmación del piloto están al final de este perfil.

[Alcance de EC-F0-06](feasibility.md#ec-f0-06--preparar-perfil-y-operación-del-comercio) ·
[Decisiones de F1.1](f1-scope.md#decisiones-confirmadas-el-2026-12-07) ·
[Bocetos y medios de muestra](storefront-design.md#muestra-y-plantilla).

## Identidad, contenido y dominio

| Dato | Almacén Naranjo | Casa Bruma |
| --- | --- | --- |
| Clave de ejemplo y nombre público | `naranjo`, Almacén Naranjo | `bruma`, Casa Bruma |
| Marca de muestra | Nombre tipográfico. Fondo claro `#fffaf3` y acento terracota `#933e27`. | Nombre tipográfico. Fondo claro `#faf8f2` y acento oliva `#404830`. |
| Inicio | «Tu almacén de todos los días». Bienvenida «Abarrotes, bebidas, limpieza y cuidado personal.» | «Objetos para tu casa». Bienvenida «Textiles y madera para el día a día.» |
| Introducción de Productos | «Encuentra tus productos de despensa y cuidado del hogar.» | «Textiles y piezas de madera para tu casa.» |
| Nosotros | Apagado en el estado inicial. Alternar con un texto de prueba para comprobar el retiro sin perder el contenido. | Encendido. «En Casa Bruma reunimos textiles y objetos de madera para acompañar lo cotidiano.» |
| Contacto y Preguntas frecuentes | Apagados. Contacto de ensayo `soporte@naranjo.invalid`. | Apagados. Contacto de ensayo `soporte@bruma.invalid`. |
| Host local | `a.ecommerce.test` | `b.ecommerce.test` |
| Idioma, moneda y zona | `es-CL`, CLP, `America/Santiago` | `es-CL`, CLP, `America/Santiago` como valores del ejemplo visual. |

Usar `templateKey=standard` y `templateVersion=1` en ambas tiendas.
Inicio y Productos son destinos fijos. Al crear cada tienda, las secciones
opcionales empiezan apagadas. La revisión de muestra de Casa Bruma activa
Nosotros después de editar el borrador. Mantener `acceptsNewOrders=false`.
Los correos sintéticos sirven para revisar el formulario local. La
marca productiva requiere logo o nombre y colores
confirmados por el comercio. [Plantilla de Server](../../../../nodia-server/src/ecommerce/dto/ecommerce-content.dto.ts) ·
[Borrador de Market](market-f0.md#plantilla-de-la-primera-versión) ·
[Recorrido editorial](market-editorial-flow.md#punto-de-partida).

El operador del laboratorio controla el mapeo local y el certificado
de prueba de ambos hosts. El piloto usa `ecommerce.nodia-tools.cv`
sobre el proyecto `nodia-ecommerce-pilot`. Operación de Nodia
acredita el control de Pages y de la zona DNS. En el corte del
catálogo aprobado, valida canónicos, HTTPS, redirecciones y retiro
en el subdominio.
[Dominio confirmado](f1-scope.md#dominio-estable-en-pages) ·
[Prueba HTTPS y autoridad por host](../../../evidence/ecommerce-f0-02-scope-and-domains-20261208.md#dominios-y-sesiones-de-visitante).

## Catálogo de muestra

Sembrar o reutilizar cada SKU desde **Market → Productos** en su negocio.
Usar los IDs de negocio, tienda, producto, ficha y variante devueltos por
cada ambiente. Los códigos de muestra identifican SKUs dentro del
negocio. El `variantId` publicado identifica la variante de la tienda.
Las presentaciones empaquetadas de esta muestra usan `measurement_unit=unit`.
Los importes siguientes son precios regulares de prueba en unidades
menores de CLP, con la oferta promocional apagada.
[Unidad de SKU en Server](../../../../nodia-server/src/product/product-measurement-unit.ts) ·
[Ficha, variantes y precio](platform-catalog-inventory.md#ec-f1-03--ficha-sku-variante-colección-y-precio).

| Tienda | Ficha pública · slug | Código de SKU | Opción | Categorías de la ficha | Precio CLP | Medio del boceto |
| --- | --- | --- | --- | --- | ---: | --- |
| Naranjo | Pan de molde · `pan` | `pan-500g` | Simple, envase de 500 g | Abarrotes | 2290 | Pan rebanado |
| Naranjo | Leche entera · `leche` | `leche-500ml` | Presentación 500 mL | Bebidas | 890 | Envase individual |
| Naranjo | Leche entera · `leche` | `leche-1l` | Presentación 1 L | Bebidas | 1490 | Envase familiar |
| Naranjo | Arroz grano largo · `arroz` | `arroz-1kg` | Simple, envase de 1 kg | Abarrotes | 1650 | Bolsa de arroz |
| Naranjo | Té negro en bolsitas · `te` | `te-25un` | Simple, caja de 25 | Abarrotes y Bebidas | 1790 | Caja de té |
| Naranjo | Jugo de naranja · `jugo` | `jugo-1l` | Simple, botella de 1 L | Bebidas | 1890 | Botella de jugo |
| Naranjo | Lavalozas líquido para vajilla · `lavalozas` | `lavalozas-750ml` | Simple, botella de 750 mL | Limpieza | 2190 | Botella de lavalozas |
| Naranjo | Champú de uso diario · `champu` | `champu-400ml` | Simple, envase de 400 mL | Cuidado personal | 2490 | Ausente en el boceto |
| Bruma | Bandeja de madera · `bandeja` | `bandeja` | Simple, bandeja de nogal de 30 × 20 cm | Mesa | 24990 | Bandeja de nogal |
| Bruma | Funda de cojín · `cojin` | `cojin-arena` | Color Arena | Textiles | 14990 | Funda de lino Arena |
| Bruma | Funda de cojín · `cojin` | `cojin-oliva` | Color Oliva | Textiles | 16990 | Funda de lino Oliva |

Usar los slugs de categoría `abarrotes`, `bebidas`, `limpieza` y
`cuidado` en Naranjo, y `mesa` y `textiles` en Bruma. Asignar cada
categoría al SKU correspondiente desde su ficha privada. Publicar
una ficha por slug y tienda. La ficha de té mantiene la misma URL
canónica desde Abarrotes y Bebidas.

Las fotos generadas de portada, producto y variante están en los bocetos
locales `almacen-naranjo-f2.html` y `casa-bruma-vitrina.html`. Registrar su
procedencia como material sintético y
usar únicamente copias de ensayo propias. Verificar el texto alternativo
de cada imagen informativa. La revisión de adopción del piloto registra
quién entregó y autorizó cada medio comercial. El caso del champú
conserva título, precio y navegación ante una portada ausente.
[Medios y publicación editorial](platform-catalog-inventory.md#ec-f1-04--medios-y-publicación-editorial).

El boceto aporta identidad, variantes y precios de muestra. La matriz arranca con
disponibilidad `unknown` y omite el indicador y su marcado estructurado.
Ejercitar por separado una variante con fuente de disponibilidad sintética
calificada, primero `in_stock` y luego `out_of_stock`, manteniendo la
ficha agotada en `200`. Guardar la fuente y la observación de esa ronda.
Para comprobar el caso de precio cero, usar otra revisión de una ficha y
distinguir el `0` de un precio ausente. Estos cambios de prueba quedan
separados de los valores base de la tabla.
[Contrato de proyección](platform-catalog-inventory.md#ec-f1-05--api-pública-búsqueda-y-caché) ·
[Estados públicos](storefront-seo.md#rutas-y-reglas-de-indexación).

## Repetición y origen de los datos

| Perfil | Fichas | SKUs | Categorías | Asignaciones SKU–categoría |
| --- | ---: | ---: | ---: | ---: |
| Almacén Naranjo | 7 | 8 | 4 | 9 |
| Casa Bruma | 2 | 3 | 2 | 3 |

El alta de estas muestras parte de Nodia. Antes de publicar, cotejar
los conteos por negocio, el vínculo de cada combinación, y las categorías
de la tabla. Repetir el vínculo a un SKU ya existente y comprobar que
conserva su precio, saldo e identidad. Usar el perfil como entrada de
EC-F1-02 a EC-F1-05 y repetir las pruebas de EC-F1-19 con el mismo artefacto
en ambos hosts.
[Evidencia de borrador y vínculos de F0](../../../evidence/ecommerce-f0-09-market-draft-20261210.md) ·
[Matriz de QA de F1](verification-and-rollout.md#casos-de-aceptación-que-pasan-a-la-suite).

Para aislamiento, reutilizar el caso `/productos/arroz` y el código
común `ARROZ-01` de EC-F0-02 en ambos hosts. Sus fichas y medios
pertenecen a tiendas diferentes. Ese ensayo conserva sus propios
valores de semilla. En EC-F0-03 se usaron también monedas diferentes y
catálogos de 24 y 240 fichas para medir el render. Los conteos y la
moneda de esas pruebas corresponden a sus fixtures.
[Evidencia de separación de tiendas](../../../evidence/ecommerce-f0-02-scope-and-domains-20261208.md) ·
[Mediciones F0 de render](../../../evidence/ecommerce-f0-03-render-and-vps-20261208.md#entorno-y-alcance).

Si el piloto requiere migrar, el ensayo de EC-F1-06 parte de dos
exportes sintéticos en CSV UTF-8, uno por tienda, con fila simple y
grupo de variantes. Usar alias de la cuenta de origen, handle y clave
de oferta para trazar cada vínculo hacia su SKU, ficha y tienda.
Comparar filas, fichas agrupadas, variantes, vínculos y errores por
archivo antes de confirmar. Conservar un informe por fila o grupo que
pueda corregirse. El alcance real depende de la fuente y los permisos
del comercio.
[Importación de catálogo](platform-catalog-inventory.md#ec-f1-06--alta-repetible-e-importaciónexportación-inicial) ·
[Protocolo de corte](../integrations-and-chile.md#protocolo-del-corte).

## Confirmaciones del comercio

Estas confirmaciones aplican a la salida pública de un comercio real.
La [revisión del 2026-12-12](reference-template-and-demo.md) propone un
negocio de prueba sembrado para el host de referencia y pausa esa salida.

| Responsable | Confirmación para F1.1 |
| --- | --- |
| Dueño del comercio | Negocio exacto en Market, persona que aprobará la salida, nombre público, país, idioma, moneda y zona horaria. Confirmar logo o nombre de marca, colores, textos de Inicio y secciones opcionales visibles. Definir qué contacto público se mostrará si se activa Contacto. |
| Encargado de catálogo del comercio | Fuente y alcance de la primera publicación. Identificar los SKUs autorizados por código o confirmar la selección que ya existe en Market. Revisar fichas, opciones, unidades, categorías, precios vigentes y fotos. Mostrar disponibilidad cuando la fuente esté acreditada. |
| Dueño del comercio y responsable de contenidos | Autorizar la publicación y la indexación del borrador revisado, incluidos marca, precios, textos y medios. Elegir los medios comerciales y revisar sus textos alternativos. |
| Operación de Nodia | Validar y vincular el proyecto de Pages existente a la tienda autorizada. La confirmación del comercio identifica la tienda. La verificación del host y HTTPS corresponde a Nodia. |
| Responsable de datos del comercio | Si hay importación, autorización de exportación, cuenta de origen, campos de identidad, archivo de muestra, conteos, mapeo a SKUs, propiedad de históricos y responsable del corte. |

El comercio real y sus responsables siguen pendientes de confirmar.
Para preparar el borrador basta identificar el negocio de Market,
el nombre público y la selección inicial de productos. La revisión
del borrador completa la confirmación de contenidos antes de
publicar. En el bloque comercial se completan ubicación de stock, reserva y corte,
formas de pago, despacho o retiro, zonas, tarifas, emisión, términos,
devoluciones, datos personales, avisos y conciliación. Las decisiones
del comercio quedan registradas con su fuente y responsable en ese
bloque.
[Perfil de operación comercial](commerce-pilot-profile.md) ·
[Alcance de EC-F0-06](feasibility.md#ec-f0-06--preparar-perfil-y-operación-del-comercio).

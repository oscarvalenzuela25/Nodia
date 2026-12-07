# F1 — Alcance y decisiones de discovery

> Discovery del 2026-12-07. Incluye las decisiones de producto
> confirmadas para F1.1 y los puntos a afinar para compra y operación.

[Plan118](../../../mvp/118-nodia-ecommerce-research-plan.md) ·
[F0 de Market](market-f0.md) · [Orden de tickets](README.md#2-orden-de-ejecución).

## Punto de partida desde F0

El primer corte administrativo de F0 está especificado para comenzar
desde EC-F0-01 cuando se abra el desarrollo. Están definidas la pestaña
bajo demanda de Market, la plantilla de Inicio y Productos con tres
secciones opcionales, las categorías planas asignadas desde la ficha
del producto y el borrador interno para el dueño o `super_admin`.
Los tickets EC-F0-08 y EC-F0-09 delimitan su entrega y aceptación.

El carril de vitrina de F0 requiere ensayos de ámbito A/B y dominio,
render y retirada de contenido. Hay evidencia parcial de compatibilidad
y RAM de la regeneración. EC-F0-07 registrará los resultados por alcance.
Los ensayos de reserva de inventario con POS/OCR, pago y entrega se
retoman al preparar el bloque comercial.
[Ensayos y dependencias de F0](feasibility.md) ·
[Evidencia de despliegue](deployment-feasibility.md).

## Secuencia confirmada

El 2026-12-07 el usuario priorizó la experiencia visual de la tienda y
reservó el modelo de compra, pagos y despacho para el bloque final.
El orden del trabajo de producto es el siguiente.

1. **F0 y F1.1 · Base y vitrina.** Preparar el panel Market → Ecommerce,
   editar la marca y las secciones, publicar el catálogo y completar
   la navegación y la ficha pública. Los productos y SKUs se gestionan
   en Market → Productos.
2. **Primer corte de F2 · Catálogo y navegación.** Completar la vitrina
   con colecciones manuales, atributos y filtros a partir de las
   publicaciones y la autoridad verificadas en F1.1.
   [Alcance de catálogo de F2](parity-expansion.md#primer-corte-de-f2).
3. **F1.2 y F1.3 · Compra y operación.** Con la vitrina validada,
   diseñar el modelo final de carrito, checkout, entrega, cobro,
   confirmación y postventa. Sus ensayos de inventario y pasarela
   habilitan la prueba sandbox y luego la salida comercial por tienda.

### Criterio de cierre de la vitrina

El [boceto de la vitrina](storefront-design.md) concreta Inicio,
Catálogo y Ficha en móvil y escritorio para Casa Bruma y Almacén
Naranjo. El [discovery de F2](f2-catalog-discovery.md) propone
colecciones, atributos y filtros en la misma plantilla. El usuario
consideró suficiente el boceto para continuar la planificación.

Preparar el diseño de escritorio y móvil de Inicio, Productos,
categorías, colecciones y ficha con galería y variantes. Acordar cómo
se ven la marca, navegación, pie, búsqueda, filtros y secciones
opcionales. Cubrir catálogo vacío, resultado sin coincidencias,
variante agotada cuando hay un dato comprobado y disponibilidad
desconocida. La aceptación observa la publicación y el retiro de
contenido, aislamiento en dos tiendas, SEO y navegación por teclado.
La salida de vitrina de cada tienda mantiene `acceptsNewOrders=false`.

## Entregas de F1

| Entrega | Resultado esperado | Evidencia de entrada y salida |
| --- | --- | --- |
| **F1.1 · Tienda y catálogo** | El dueño prepara marca, contenido y ficha web a partir del borrador de F0. El comprador navega catálogo, categorías y fichas del dominio correcto. | Ámbito y render calificados en EC-F0-02 y EC-F0-03 y gestión inicial de F0 para ampliar el panel. Dos tiendas A/B con el mismo artefacto y una prueba de publicar y retirar fichas y secciones bajo caché. |
| **F1.2 · Compra completa** | El comprador invitado arma carrito, elige entrega, recibe una cotización, paga en una pasarela alojada y consulta el estado de su pedido. | Inventario calificado con POS/OCR, modalidad de pasarela elegida y datos comerciales del piloto. Recorrido sandbox con aprobación, rechazo, expiración, callback duplicado y pago tardío. |
| **F1.3 · Operación y piloto** | El comercio prepara y entrega pedidos, gestiona cancelaciones y devoluciones, concilia, exporta y puede pausar o recuperar la operación. | Compra verificada y operación habilitada por tienda. Reembolso, entrega, emisión cuando aplique, recuperación y activación de cobros según el comercio autorizado. |

F1.1 será la primera salida pública, con `acceptsNewOrders=false`
y un dominio existente del comercio piloto. Primero se valida el
catálogo en dos dominios sintéticos y luego se acredita el dominio
del comercio. El alojamiento parte del VPS y las cuotas existentes,
con el presupuesto actual como criterio de adopción. La primera
venta real se califica en EC-F1-21. Los hallazgos de IVA, entrega y
devolución del comercio entran al preparar su operación de compra.

## Primer recorrido de F1.1

1. El dueño o `super_admin` abre Market → Ecommerce y elige la tienda
   por negocio. Completa logo, colores dentro de la plantilla, idioma,
   moneda y textos públicos. Inicio y Productos son destinos fijos.
   Nosotros, Contacto y Preguntas frecuentes siguen su visibilidad
   guardada. La vista previa interna identifica el comercio y la revisión.
2. Los productos y SKUs se crean y editan en Market → Productos. En
   la ficha del producto se asignan las categorías de F0. En
   Ecommerce → Publicaciones se enlazan los SKUs y se prepara la
   ficha web con título, slug, descripción, medios y metadatos SEO.
   Una variante básica representa una opción de un SKU existente del
   negocio, por ejemplo la talla M de una prenda.
3. El operador publica la configuración y la ficha web. Server
   verifica dominio, ámbito, revisión, medios, precio y elegibilidad
   comercial de los SKUs, incluida la marca editorial de Productos.
   Registrar el recibo del comando y la activación pública. Mostrar
   al operador el estado pendiente si el trabajo de publicación aún
   está en curso. Retirar una ficha actualiza navegación y sitemap.
4. El visitante abre Inicio, Productos, sus categorías y una ficha.
   La navegación y la paginación funcionan desde URLs públicas
   estables. La búsqueda opera sobre la proyección publicada. La
   misma publicación alimenta HTML inicial, medios, precio y datos
   estructurados. El estado de disponibilidad procede de una
   lectura calificada. Si está desconocido, el catálogo sigue visible
   y omite la indicación de stock.
5. Verificar con dos tiendas el mismo slug en dominios distintos y
   confirmar que cada uno abre su marca, catálogo, SEO y medios.
   Repetir la consulta tras publicar un cambio, retirar una ficha y
   deshabilitar una sección. Guardar los resultados del cierre
   correspondiente a EC-F1-19 y EC-F1-20.

[Catálogo y publicación](platform-catalog-inventory.md#ec-f1-03--ficha-sku-variante-colección-y-precio) ·
[Contrato público y SEO](storefront-seo.md) ·
[Aceptación por fase](verification-and-rollout.md#ec-f1-19--integración-y-qa-por-alcance).

### Recorrido editorial a revisar en Market

Usar Almacén Naranjo como caso de revisión del panel. Seguir al
dueño desde la preparación de la tienda hasta la confirmación de qué
versión ve el visitante.

| Paso del comercio | Punto a revisar en discovery |
| --- | --- |
| **Configuración en F0** | Abrir Market → Ecommerce, editar Inicio y Productos, ajustar los switches y guardar el borrador interno. Crear Bebidas y asignar la categoría a la leche desde Market → Productos. |
| **Preparación en F1.1** | Recuperar ese borrador, completar la identidad de la tienda y vincular un dominio verificado antes de la salida pública. En Publicaciones, preparar la ficha de leche con los SKUs de 500 mL y 1 L. Usar el pan para revisar el recorrido de un SKU único. |
| **Vista previa y publicación en F1.1** | Distinguir el borrador de la revisión visible. Revisar en qué pantalla se previsualiza, dónde se confirma la publicación y cómo se pasa del recibo inicial al enlace público una vez que la revisión queda activa. Contemplar validación pendiente, error recuperable y conflicto con otra edición. |
| **Mantenimiento en F2** | En Organización, preparar Para la once, ordenar sus fichas y revisar Marca y Presentación. Ensayar el recorrido editorial de reordenar o retirar una ficha y ver cómo se actualizan la colección, los filtros y los enlaces públicos. |

El caso sirve para decidir los pasos y mensajes del operador y
preparar la futura prueba con dos negocios. La primera salida
requiere el dominio y el surtido del piloto. El modelo de checkout,
pagos y despacho se revisa al cerrar este recorrido de vitrina.
[Pantallas de administración](client-and-storefront.md#ec-f1-07--administración-de-tienda-y-catálogo) ·
[Colecciones y atributos de F2](f2-catalog-discovery.md).

### Decisiones confirmadas el 2026-12-07

| Decisión | Alcance confirmado | Consecuencia para los tickets |
| --- | --- | --- |
| Primera salida pública | Catálogo público primero y checkout en una entrega posterior. | F1.1 prueba publicación y navegación. F1.2 valida la compra en sandbox. La primera venta real se habilita por comercio cuando cumple los requisitos del piloto. |
| Productos de la primera entrega | Productos simples y variantes básicas ligadas a SKUs de Market. | La ficha simple enlaza un SKU. La multivariante elige un SKU por combinación válida. Altas, edición comercial y asignación de categorías siguen en Productos. |
| Dominio de la tienda inicial | Reutilizar un dominio existente que controle el comercio piloto. | Usar dos hosts de ensayo para desarrollar los casos A/B. Verificar control DNS/TLS del dominio elegido antes de publicar, dentro del presupuesto actual. |
| Navegación del catálogo | Categorías planas de F0 como agrupaciones públicas. Colecciones manuales en una ampliación posterior. | F1.1 proyecta categorías y su pertenencia. Las colecciones se retoman en el [primer corte de F2](parity-expansion.md#primer-corte-de-f2). |

### Datos para completar el ejemplo del piloto

- Identificar el comercio, el dominio que ya controla y quién puede
  verificar DNS. Registrar moneda, idioma, zona horaria, marca y textos
  de las secciones que el comercio activará.
- Reunir un producto simple y otro con tallas o colores ya cargados
  en Market, sus SKUs, categorías, fotos y precios. Confirmar volumen
  de catálogo y si el alta requiere importar archivos o basta con
  vincular los productos existentes.
- Fijar qué campos se muestran en ficha y listado, cómo se presenta
  una disponibilidad desconocida y qué revisión debe ver el operador
  en la previsualización. La ficha privada de Productos conserva la
  información comercial y la edición editorial prevista se hace en
  Ecommerce → Publicaciones.

## Modelo final de compra y operación

Definir en conjunto el recorrido carrito → cotización y entrega →
reserva → pago verificado → pedido → despacho o retiro → postventa.
El comercio elige métodos de pago, modalidades de entrega, políticas
y operación a partir de ese recorrido y del perfil real del piloto.
Fijar los montos y datos que confirma Server, los estados visibles
del pedido y del cobro, y los casos de recuperación ante reintento,
expiración, cancelación, devolución o respuesta incierta del PSP.
Calificar en sandbox importe, cuenta, moneda y estado antes de
activar el checkout público. [Especificación de compra](purchase-payments-fulfillment.md).

| Fase | Decisiones concretas antes del desarrollo |
| --- | --- |
| **F1.2** | Confirmar si el comercio piloto opera en Chile, en qué moneda, en qué ubicación controla sus SKUs y si ofrece retiro y despacho. Definir zonas con tarifa y plazo, contacto y términos visibles, devolución, emisión fiscal cuando corresponda y una cuenta de pago alojada en modo explícito. El experimento de F0 fija capacidades y estados de la integración. |
| **F1.3** | Identificar quién prepara, despacha, cancela, devuelve y concilia. Acordar qué avances debe ver el comprador, qué avisos reciben las personas autorizadas, qué comprobante y exportación hacen falta y quién responde ante una venta incierta o una entrega fallida. |

### Dependencias para conservar los límites

- EC-F1-05 admite una proyección de catálogo de lectura antes de
  EC-F1-09. La disponibilidad calificada, reservas y compra dependen
  del contrato de inventario. La falta de ese dato se conserva como
  `unknown`, con carrito y pago deshabilitados en el recorrido de catálogo.
- EC-F1-06 puede preparar alta y enlaces comerciales con datos ya
  existentes. El saldo de apertura y corte de stock depende de EC-F1-09.
- EC-F1-13 requiere lectura de pedido propio de EC-F1-14 y la
  comunicación con enlace de EC-F1-17 para los recorridos de
  seguimiento que lo usan. Las vistas de preparación, devolución y
  conciliación completan la operación en F1.3.
- EC-F1-19 y EC-F1-20 identifican el alcance de cada candidato. EC-F1-21
  registra el catálogo público de F1.1 en el dominio del comercio, y
  la habilitación comercial cuando la tienda cumple el piloto F1.3.

Antes de considerar lista una entrega para su desarrollo, registrar
las decisiones que cambian su alcance, el recorrido de ejemplo del
comercio, los contratos afectados y la evidencia que aceptará cada
ticket. Comprobar costos en el despliegue actual y continuar con datos
sintéticos donde la fecha, dominio o cuenta real sigan por definir.

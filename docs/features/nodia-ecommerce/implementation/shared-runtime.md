# F1 — trabajos durables, contenido y ciclo de datos

[Índice](README.md) · [Plataforma y catálogo](platform-catalog-inventory.md) ·
[Compra y postventa](purchase-payments-fulfillment.md) ·
[Operación](verification-and-rollout.md).

Estas capacidades forman parte de los tickets indicados. Crear la composición
relacionada al primer consumidor que ejecute el contrato. Los nombres son
candidatos para el esquema de F1 y se contrastan con Server.

## Persistencia y ejecución de trabajos de F1-01 y F1-02

El [primer consumidor de pago](../../../evidence/ecommerce-f1-11-guest-attempts-20261212.md) separa
`ecommerce_payment_outbox` y `ecommerce_payment_job_attempts` del registro
de revisiones públicas según el [ADR-136](../../../architecture/decisions/ADR-136-ecommerce-guest-order-and-payment-outbox.md).
El efecto `create_session` versión 1 se identifica por intento. Se toman
hasta 20 tareas con lease de 10 s y hasta 50 vencimientos. Se guarda cada
generación y se recupera únicamente una preparación sin envío. El adaptador
de red y la medición operativa del conector corresponden a F1-12.

| Registro | Contrato propuesto |
| --- | --- |
| `ecommerce_outbox` | UUID, ámbito validado, `kind`, `payloadVersion`, referencia de agregado, `effectKey`, payload de campos autorizados, fecha, `availableAt`, estado, generación de lease, `leaseUntil`, intentos, clase de último fallo y fecha terminal. Unicidad por tienda, tipo y efecto. Índice de reclamación por estado, fecha y UUID, e índice de investigación por tienda/agregado. |
| `ecommerce_job_attempts` | Trabajo y generación, ambiente, inicio, fin, resultado local, clasificación remota, referencia remota permitida y próximo paso. Un solo resultado por generación. Los payloads sensibles pertenecen al recurso de negocio, con política propia de acceso y retención. |
| Inbox de proveedor | El ticket F1-12 posee la recepción, identidad del evento y su evidencia. Aceptar sólo las señales válidas de la integración fijada. La referencia aceptada dispara un trabajo del outbox en la transacción de admisión. |
| Entrada de consumidor | Validador por tipo/versión y función que accede al agregado con su ámbito. Declara límite de concurrencia, error recuperable, capacidad de reintentar el efecto y cómo observar un resultado remoto. |

1. Definir la función que persiste evento o tarea con el EntityManager del
   cambio local. Fijar un `effectKey` de dominio reproducible y contrastar
   la semántica si vuelve a usarse. Un rollback elimina tanto el cambio como
   su trabajo. Un transporte de señales opcional puede despertar un worker.
   PostgreSQL conserva la evidencia y autoridad del trabajo pendiente.
2. Crear un worker con lotes, presupuesto y apagado acotados. Reclamar
   trabajos disponibles en transacción corta con locks que permiten que
   varios workers tomen lotes disjuntos. El lease incrementa generación.
   Salir de la transacción antes de llamar al proveedor y terminar con
   actualización condicional al lease exacto. La generación anterior queda
   registrada como evidencia y el reconciliador lee el resultado vigente.
   [Bloqueos de PostgreSQL 16](https://www.postgresql.org/docs/16/explicit-locking.html).
3. Definir transiciones `ready → leased → completed`, con estados explícitos
   para observación, fallo terminal y cancelación local. Un lease expirado
   devuelve a cola un efecto puro/idempotente comprobado. Ante un posible
   efecto externo ya aceptado, pasar a observación, usando la referencia
   conocida y regla del conector. Los trabajos posteriores esperan evidencia
   suficiente del estado anterior. Separar observación remota de reenvío de
   la mutación. Usar espera progresiva acotada y límites por integración.
4. Implementar recuperación autorizada mediante los comandos y vistas del
   ticket dueño del agregado. Exponer estado y próximo paso por tienda en
   el panel operativo. Durante una pausa de compras, procesar la verdad
   de efectos previos, de acuerdo con las políticas de tienda e integración.
   En una restauración se inicia en observación para efectos externos
   hasta reconciliar las referencias del corte.
5. Cuantificar crecimiento de tabla, edad de trabajo y tamaño de lotes.
   Conservar deduplicación y una identidad de efecto por el período que
   necesita la recuperación, aunque se retire un cuerpo transitorio.
   Auditar por referencia y evitar etiquetas de métricas de alta cardinalidad.
6. Probar dos workers, rollback, lease vencido, entrega repetida, estado
   antiguo, caída antes y después de la red, apagado y reanudación. Cerrar
   cuando cada efecto se observa con su identidad y los casos inciertos
   son recuperables sin duplicar escritura o cobro.

## Marca, navegación, páginas y políticas de F1-02 a F1-08

**Objetivo.** En [F0](market-f0.md), el dueño o `super_admin` guarda una
revisión interna de la plantilla de su tienda. En F1 se incorpora el
contrato de publicación. El storefront resuelve la revisión efectiva
por host y la aceptación de compra fija las políticas que se mostraron.

| Registro | Contrato propuesto |
| --- | --- |
| `ecommerce_store_content_revisions` | UUID y ámbito, revisión creciente por tienda, clave y versión de plantilla y configuración tipada por sección. F0 incluye `home`, `products` y las claves opcionales registradas con su `enabled`. F1 completa branding, tokens, navegación, políticas, publicación e historial. El borrador se edita con su versión y la publicación queda inmutable. |
| Contenido y políticas | Página con slug y cuerpo tipado. En F1, título y descripción SEO opcionales en la misma revisión de contenido. Menú declarado por destino seguro. Políticas con `policyRevisionId`, tipo (condiciones, privacidad, entrega o postventa), texto, locale y referencia de contenido. Cada revisión referida por un pedido se conserva según su régimen. |
| Selección efectiva | Puntero de contenido publicado por tienda, con revisión y fecha. FKs comprueban el ámbito de la revisión y activo media. El cambio de puntero y el trabajo de invalidación se guardan juntos. |
| Activación de compra | Estado de tienda más habilitación de checkout por tienda y ambiente, revisión y evidencia de la cuenta/configuración usada. `acceptsNewOrders` se calcula desde estos hechos y sus precondiciones. Publicar catálogo y navegar F1.1 es posible con checkout deshabilitado. |

1. Fijar el esquema Zod/DTO de la plantilla con claves y orden definidos
   por versión. `home` y `products` son obligatorias. Cada sección
   opcional combina contenido tipado y visibilidad. Apagar conserva su
   contenido. En F1.1, ampliar destinos, marca, medios aprobados y
   límites por campo según el alcance de vitrina. Los textos exigidos
   para el checkout se completan con el modelo de compra. Limitar recursos externos a
   tipos y hosts verificables. Para contenido enriquecido, validar y
   renderizar nodos tipados o Markdown bajo una política de sanitización.
2. Bajo `/api/v1/ecommerce/stores/:storeId`, definir `GET /content` y
   `PUT /content/draft` con `expectedVersion` para recuperar y guardar
   la configuración interna. En F1, ampliar la lectura con la revisión
   publicada y definir `POST /content/publications` con clave de intención y
   `{expectedVersion,action,targetRevisionId?}` para publicar o volver a una
   revisión previa compatible. La acción normal valida el conjunto completo,
   sus enlaces y activos. Volver a una versión previa crea una nueva
   publicación y deja historial de la que se reemplaza. Usar
   `catalog:publish` para el catálogo y una capacidad de contenido explícita
   para estas operaciones. Proyectar borradores bajo autorización y
   `private, no-store`.
3. Resolver en `GET /api/v1/ecommerce/storefront` el manifiesto de la revisión
   efectiva con identidad visible, marca, secciones habilitadas y menús.
   Incluir la política de compra en el alcance comercial. Exponer
   `GET /storefront/pages/:slug` con el DTO
   público de la sección habilitada y sus referencias. UI F1-07 muestra borrador, revisión
   previa y previsualización. F1-08 renderiza sólo campos del manifiesto y ruta.
   Registrar invalidación por tienda, rutas afectadas y revisión.
4. En F1.2, vincular en cotización la política de entrega, postventa y condiciones
   mostradas con revisión y aceptación. Si se publica una revisión
   precontractual distinta antes de crear un intento, Server recotiza y pide
   nueva aceptación. El pedido y el correo preservan la revisión aceptada
   aunque cambien tienda, plantilla, dominio o validez pública.
5. Versionar los esquemas de contenido. Migrar un borrador viejo mediante
   transformaciones revisables y conservar la revisión publicada si una
   nueva plantilla falla. Probar el mismo activo lógico en tiendas
   distintas, previsualización privada, colisión de slug, cambio concurrente,
   revisión incompatible, recuperación de recibo y convergencia de caché.

**Cierre.** En vitrina, un operador publica su configuración y las
páginas se sirven desde la revisión correcta por tienda. En compra,
el pedido conserva las condiciones aceptadas. La activación comercial
se acredita en [F1-21](verification-and-rollout.md#ec-f1-21--habilitar-las-tiendas-del-piloto).

### Contrato de contenido de EC-F1-07 y EC-F1-08

El borrador conserva la revisión de secciones de F0 y admite
`appearance` con fondo, acento, logo y portada de Inicio. Logo y
portada seleccionan derivados listos de la propia galería publicada.
La marca tipográfica y el Inicio de texto siguen disponibles hasta
que el comercio escoja un medio. Los valores del formulario se
guardan con la misma revisión que las secciones.

| Operación bajo `/ecommerce/stores/:storeId/content` | Contrato |
| --- | --- |
| `GET /preview` | Vista privada de versiones exactas de contenido y ajustes. La respuesta contiene proyección, errores de publicación y una muestra acotada del catálogo efectivo. |
| `GET /brand-images` | Selector paginado de derivados disponibles en la tienda. Su lectura individual usa bytes autenticados y `private, no-store`. |
| `GET /publications` | Estado actual e historial reciente. Identifica borrador, ajustes y revisión de contenido publicada. |
| `POST /publications` | Publica o recupera una revisión con las versiones esperadas y una clave de intención. Recuperar crea una revisión nueva. La operación idempotente se consulta con `publish_store_content` en los recibos de tienda. |

`content:publish` corresponde al dueño y `super_admin` en este
corte. La migración `1794350000000` lleva los manifiestos anteriores
al historial y exige contenido registrado al activar la tienda.
El puntero, la revisión, el recibo y el evento de invalidación se
confirman en una transacción. Una incompatibilidad de contenido,
versión o medio mantiene vigente el manifiesto anterior.

La vitrina pide composición 2 con
`X-Nodia-Storefront-Composition`. El manifiesto incorpora los medios
de marca y las secciones habilitadas de Nosotros, Contacto y
Preguntas frecuentes. Las páginas nativas consumen esa proyección
en la misma carga de bootstrap. El contrato anterior conserva su
forma para el despliegue compatible de ambos builds.

## Configurar entrega, fiscalización y conectores para F1-10 a F1-17

**Resultado del 2026-12-12.** [EC-F1-10](../../../evidence/ecommerce-f1-10-cart-quotes-20261212.md)
implementó los puntos 1 a 3 en Server para el perfil CLP de impuesto
incluido. Los [DTOs](../../../../nodia-server/src/ecommerce/dto/checkout-config.dto.ts)
y el [controlador](../../../../nodia-server/src/ecommerce/checkout/config.controller.ts)
usan `store:manage` dentro de la tienda. GET recibe `businessId`.
PUT exige `businessId,expectedVersion,config`. Publicar recibe
`businessId,expectedVersion`. Ambas escrituras requieren Idempotency-Key.
La lectura inicial devuelve versión «0», sin borrador ni revisión publicada.
Cada escritura incrementa la versión. El borrador conserva el ID efectivo
anterior hasta la publicación. Los conectores, credenciales y generación
de intentos pertenecen a los cortes posteriores.

1. Bajo `/api/v1/ecommerce/stores/:storeId` implementar lecturas y
   actualización de borrador `GET/PUT /delivery-config` y
   `GET/PUT /tax-config`, con `expectedVersion`. Añadir una publicación
   explícita e idempotente vía `POST /delivery-config/publications` y
   `POST /tax-config/publications`. Validar capacidad de gestión y ámbito
   de la ubicación. Al guardar un borrador devolver errores por campo.
   Al publicar guardar revisión efectiva y recibo en la misma transacción.
2. El modelo candidato de entrega usa una revisión por tienda, una
   ubicación activa de F1-09, destinos normalizados por país y región,
   comunas de cada zona, tarifa en moneda de tienda, límites aplicables
   y rango de entrega con unidad explícita. El retiro guarda punto,
   horarios, zona horaria e instrucciones. Definir rechazo de zonas
   superpuestas o fijar su precedencia con casos de prueba. Requerir
   tarifa explícita para elegibilidad, incluido cero permitido. La pantalla
   **Market → Ecommerce → Entrega** permite gestionar el punto de retiro
   y las zonas, el calendario de fechas hábiles y el corte de preparación.
   Para una primera configuración, la API de Entrega lista las ubicaciones
   activas del negocio bajo el mismo permiso de gestión de tienda.
   Cada zona admite una ventana opcional de traspaso al transportista en
   la zona horaria de la tienda. El traspaso es información operativa.
   La cotización pública utiliza la ventana de entrega al cliente de la
   revisión efectiva. Las zonas históricas pueden omitir el traspaso.
   Guardar y aplicar la entrega son operaciones distintas de las
   publicaciones de productos. [Pantalla de Market](client-and-storefront.md#ec-f1-07--administración-de-tienda-y-catálogo).
3. El modelo fiscal propuesto guarda clase de producto, tratamiento de
   entrega, tasas y alcance, precios con o sin impuesto, nivel/regla de
   redondeo, referencia de validación y tipo de operación del emisor.
   Resolver para cada variante la clase autorizada de producto más la
   política fiscal de su tienda. Si falta regla para una línea, explicar el
   dato que debe corregirse antes de cotizar. La aceptación fija desglose
   e importes exactos en el snapshot de F1-11.
4. Implementar `ecommerce_connections` y sus generaciones con ámbito,
   tipo de integración, proveedor, carril, entorno, cuenta
   (identidad restringida), estado y referencia al secreto. Usar una
   credencial propia del comercio por conexión. Persistir sólo referencia
   a un almacén cifrado o ciphertext autenticado bajo administración de
   Server. Los endpoints de lectura entregan únicamente labels, máscara,
   última comprobación y resultado. Los permisos para alta, prueba,
   rotación y revocación se verifican por tienda. Reutilizar un mecanismo
   transversal compatible si existe, sin mezclar cuentas de productos.
5. Definir `GET/POST /connections` y
   `POST /connections/:id/transitions` para alta, verificación, rotación,
   pausa y revocación. Alta/rotación reciben el material sólo por la vía
   administrativa segura y devuelven un recibo sin secreto. Registrar
   cuál evento o prueba acredita modo, cuenta, entorno y capacidades.
   Validar que la conexión activada para el medio pertenece al comercio,
   tiene la generación exacta y satisface el perfil de checkout.
   El callback resuelve una referencia opaca de conexión sin confiar en
   esa referencia como autenticación.
6. Al rotar, identificar qué intentos, reembolsos y avisos requieren
   la generación previa o el modo de consulta que define el proveedor.
   Un cambio de cuenta o credencial preserva la procedencia del efecto y
   nunca enruta una devolución a otro comercio. Probar rotación con un
   pago en verificación, una firma obsoleta y retirada de acceso.
7. En Client F1-07 y F1-18 habilitar la configuración, revisión, prueba,
   publicación y consulta del estado desde permisos y datos de Server.
   Verificar retry con el mismo recibo, conflicto de revisión, reglas de
   una tienda fuera de ámbito, moneda/estado desconocidos y diferencia
   entre conexión guardada, verificada y habilitada para comprar.

**Cierre.** La cotización y el intento usan las revisiones efectivas
permitidas. Las tarifas y clases fuera de política quedan acotadas a su
tienda y la rotación permite seguir observando efectos previos. La cuenta
real y el circuito fiscal se califican por comercio en F1-21.

## Privacidad, retención y salida de F1-17 a F1-22

La [investigación de cumplimiento](../integrations-and-chile.md#consumo-privacidad-y-comunicaciones)
ubica las obligaciones y comprobaciones por comercio. Definir las reglas de
tratamiento de F1-06 antes de usar datos reales. Registrar aceptación de
términos, preferencias opcionales por propósito, y la autoridad del comercio
para tramitar derechos. La compra física y avisos necesarios se ejecutan con
los datos y finalidades acreditados.

1. Crear inventario de datos con recurso/propósito, almacén, rol de lectura,
   fuente, plazo acordado, obligación de conservar, responsable y destinos
   externos. Aplicarlo a carrito, sesión, pedido/dirección, avisos, DTE,
   recibos PSP, importación, backups, logs y exportaciones. Guardar contacto y
   credenciales en el recurso restringido. En colas y métricas guardar
   únicamente referencias operativas permitidas.
2. Modelar `ecommerce_privacy_requests` con ID UUID, ámbito, referencia
   protegida del solicitante, tipo, estado y revisión, medio y fecha de
   verificación, responsable, plazo de respuesta, decisión y prueba de
   conservación, manifiesto de recursos y fechas. Definir transiciones
   recepción, verificación, revisión, atendida o cerrada con motivo. El canal
   F1 para recibir una petición es el contacto público configurado del
   comercio, seguido de registro administrativo por actor autorizado.
3. Exponer en administración `GET/POST /privacy-requests`,
   `GET /privacy-requests/:requestId` y
   `POST /privacy-requests/:requestId/transitions` bajo la tienda. La
   transición exige capacidad `privacy:manage`, verificación del
   solicitante, clave de intención, versión y evidencia mínima. Validar
   ámbito en cada consulta/archivo y permitir exportar en un trabajo
   registrado acotado al solicitante. Dar acceso a un artefacto con
   vigencia y revocación. Bloquear solicitudes cruzadas incluso si
   comparten correo o referencia comercial.
4. Implementar restricción, corrección, baja o seudonimización conforme a
   la decisión registrada. Mantener separado el dato comercial que debe
   conservar identidad/importe/referencia. Proteger auditoría con códigos
   y comprobantes de la decisión. Un worker de retención opera por
   expiración, ámbito y efecto deduplicado. Antes de borrar o entregar,
   releer versión y condición aplicable. Registrar disposiciones de
   backup, restauración y revocación de copias de trabajo.
5. En Client incluir el flujo de atención en la configuración/operación de
   tienda con lista, filtros, detalle, confirmación y resultado o motivo
   pendiente. Probar actor sin acceso, solicitante no verificado,
   exportación y caducidad, historial bajo obligación y ejecución repetida.
   Probar restauración con datos suprimidos y reaplicación de restricciones
   antes de reabrir el sitio.

**Cierre.** EC-QA-23 registra el efecto por tienda y caso. Existe trazabilidad
del dato entregado, restringido, corregido o tratado bajo su regla de
conservación, incluidos artefactos generados y resultado de su limpieza.

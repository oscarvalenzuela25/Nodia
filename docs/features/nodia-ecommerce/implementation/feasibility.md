# F0 — ensayos que fijan la implementación

> Especificación del 2026-12-05. Cada ensayo produce criterios para una
> decisión. Los fixtures y resultados de F0 corresponden a un entorno aislado.

[Índice de ejecución](README.md) · [Plan118](../../../mvp/118-nodia-ecommerce-research-plan.md) ·
[ADR-128 propuesto](../../../architecture/decisions/ADR-128-ecommerce-store-scope-and-inventory.md).

F0 incorpora también el corte de [Market → Ecommerce](market-f0.md).
La prueba administrativa de ámbito puede alimentar EC-F0-08 mientras se
califica el acceso público por host.

## Orden de los ensayos

La vitrina toma los ensayos EC-F0-01, EC-F0-02 y EC-F0-03,
la gestión de EC-F0-08 y EC-F0-09, y el perfil editorial de EC-F0-06.
El [cierre técnico EC-F0-07](f0-handoff.md) conserva la evidencia de ese
alcance. El catálogo F1.1 y el primer corte de catálogo y navegación de F2
consumen esa base.

Después de validar la vitrina, retomar el bloque de compra. EC-F0-04
califica reserva y concurrencia de stock con POS/OCR, EC-F0-05
califica la pasarela y EC-F0-06 completa la operación comercial,
incluidos despacho, fiscalización y devoluciones.
[Secuencia confirmada](f1-scope.md#secuencia-confirmada).

## EC-F0-01 — Fijar baseline y laboratorio

**Entrada.** Rama de Ecommerce y acceso a las dependencias locales de
desarrollo. Usar la versión de Node del manifiesto, lockfile y CI de esa
revisión. Consultar el mecanismo de laboratorio que corresponda al host.

1. Registrar `git status --short --branch`, `git rev-parse HEAD`,
   `git merge-base HEAD origin/development` y el hash del ref de integración
   consultado. Si se adopta otra base, identificar los contratos o
   migraciones que cambiaron en Negocios, Core y CI/CD.
2. Leer [manifiesto Client](../../../../nodia-client/package.json),
   [manifiesto Server](../../../../nodia-server/package.json),
   [CI](../../../../.github/workflows/ci.yml) y
   [DataSource](../../../../nodia-server/src/config/data-source.ts).
   Registrar Node, npm, versiones bloqueadas de dependencias, motor y
   major de PostgreSQL usados por el candidato y el entorno objetivo. El
   harness actual de ventas usa PostgreSQL 16 por defecto.
3. Preparar un PostgreSQL descartable, Server y worker del mismo commit,
   un navegador y una entrada HTTP/TLS local o de lab. Asignar database,
   puertos, raíz de medios y secretos de prueba exclusivos. Comprobar el
   destino de cada comando de escritura contra esas identidades.
4. Instalar con `npm ci` en los paquetes modificables. Comprobar que
   Server compila y que el harness de negocio crea, migra y retira su base
   de prueba. Tomar el comando de integración desde el manifiesto y
   verificar los nombres vigentes de las suites de publicación, POS y OCR.
   Grabar la línea base de las mismas rutas/contratos que se compararán al
   introducir reservas o proyecciones públicas.
5. Dejar datos, scripts descartables y salidas de medición bajo
   `.tmp/` u `output/`. Preparar un método reproducible de sembrar,
   reiniciar y retirar exclusivamente los recursos del ensayo.

**Cierre.** Ficha de baseline con versión y ambiente, prueba de conexión
aislada, lista de migraciones, resultados previos y comando de reproducción.
Un fallo de herramienta o dependencia queda asociado al ensayo que afecta.
[Harness de ventas](../../../../nodia-server/test/business-sales.integration.mjs) ·
[Laboratorio Nodia](../../../mvp/vps-local-vm-lab.md).

**Base verificada el 2026-12-08.** El commit `7d3be2501` arrancó
Server y worker en Docker Desktop con PostgreSQL 16 y Redis 7
dedicados. El recibo conserva las 100 migraciones aplicadas, las
regresiones existentes, la reproducción y la limpieza del ensayo.
[Evidencia EC-F0-01](../../../evidence/ecommerce-f0-01-baseline-20261208.md).

## EC-F0-02 — Probar ámbito y dominio

**Entrada.** F0-01 y el ámbito candidato del ADR-128. Trabajar con dos
negocios distintos. Las pruebas técnicas de autoridad usan usuarios de
laboratorio específicos. La ronda de QA funcional usa una cuenta activa
`super_admin` y la navegación como visitante cuando corresponda.

1. Crear negocios A y B con propietarios distintos. Crear un colaborador
   activo con permiso de lectura acotado en A, otro que pierde su acceso y
   usuarios visitantes en sesiones de navegador separadas. Vincular una
   tienda candidata a cada negocio. Usar hosts sintéticos
   `a.ecommerce.test` y `b.ecommerce.test`. Probar en A un alias
   pendiente y uno verificado. Mantener la resolución DNS y certificados
   de prueba acotados al laboratorio.
2. Usar el mismo slug, código de SKU y ruta pública en las dos tiendas,
   con título, imagen y cantidad distintos. Añadir uno en borrador, uno
   activo y agotado, uno privado de Negocios y un registro legado sin
   valores editoriales históricos. El fixture de pedidos usa datos sintéticos.
3. Ensayar cómo se resuelve el host normalizado y cómo llega a Server.
   Acreditar el origen de la señal de ámbito en el proxy y el contrato
   de transporte. Aceptar alias sólo tras confirmar DNS y activación.
   Confirmar que host desconocido o retirado no abre una tienda y que los
   redirects llevan sólo a un dominio verificado de la tienda resuelta.
4. Verificar que la misma ruta presenta A o B según el dominio. Probar
   consulta autenticada de A con un recurso de B, lista con filtros de
   ámbito, restricción de autorización al revocar y actor sin módulo.
   Incluir dos solicitudes HTTP independientes calentando caché en
   sentidos A→B y B→A. Probar lectura de pedido con el acceso de la otra
   sesión y un trabajo de background con referencia fuera de su ámbito.
5. Ejercitar pausa con tienda pública disponible, rechazo de compra nueva
   y observación de un intento previo. Cambiar dominio canónico, probar
   retirada, reenlace a otro negocio tras el proceso y política de caché.
   Medir qué datos sobreviven en navegador, API, proxy y objetos.

**Cierre.** Registrar el recurso que resuelve cada ámbito, permiso,
resultado HTTP, caché y estado observado. Si la frontera comparte proceso
o infraestructura, analizar FKs/consulta, credencial de origen y aislamiento
de caché por separado. Elegir si una segunda barrera RLS aporta aislamiento
verificable para todas las conexiones, workers y migraciones.
[Datos de Negocios](../../../architecture/decisions/ADR-081-module-access-and-business-data-scope.md) ·
[Rutas estables](../../../architecture/decisions/ADR-092-stable-module-navigation-routes.md).

**Ensayo verificado el 2026-12-08.** El mismo slug y SKU resolvieron
Almacén Naranjo y Casa Bruma según el host, incluidos caché caliente,
cambio de canonical, retiro y reenlace. La API real de Negocios y el
esquema candidato verificaron el ámbito de datos, la revocación y el
acceso a pedidos. El recibo registra los límites de la prueba de RLS
y la regla de dueño o `super_admin` que deberá probar el módulo de
Ecommerce al implementarse.
[Evidencia de EC-F0-02](../../../evidence/ecommerce-f0-02-scope-and-domains-20261208.md).

## EC-F0-03 — Comparar render y caché

**Entrada.** Fixture A/B de F0-02 y versiones bloqueadas de Client.
Comparar la entrega recomendada de HTML por CDN con regeneración
selectiva y el SSR en Node con caché HTTP. Ambos usan Framework Mode
de React Router y la proyección del módulo en `nodia-server`.
[Contrato de SEO](storefront-seo.md#entrega-estática-y-regeneración-selectiva).
El [estudio de despliegue](deployment-feasibility.md) ya verificó
export estático y Next.js standalone con ISR en local. El
[ensayo de RAM](deployment-feasibility.md#ram-del-vps-y-ensayo-de-regeneración)
comprobó margen para regenerar 27 páginas sintéticas en el VPS. La
adopción requiere medir publicación, lecturas concurrentes y
vigencia del contenido en CDN con el presupuesto actual.

1. Construir las dos muestras con versiones bloqueadas y build de
   producción. Usar el mismo parser de datos, rutas, CSS, imágenes y
   respuesta de API. Incluir inicio, catálogo, categoría con página 2,
   producto con variante, producto agotado, búsqueda con `noindex`,
   slug redirigido y ficha retirada. La lista sintética incluye un
   conjunto pequeño y otro mayor con tamaño declarado y repetible.
2. Probar la respuesta HTML y HTTP sin depender de hidratación. Revisar
   título, meta, enlace canónico, contenido, imagen crítica, `Product`,
   `Offer`, `ProductGroup` si aplica, robots y sitemap. Registrar el
   comportamiento para ruta inexistente, producto en borrador y
   dependencia pública temporalmente indisponible. Comprobar hidratación,
   datos de navegación de la misma build, apertura directa de variante
   y manejo del foco al navegar.
3. Medir en frío y caliente con la misma máquina, red, navegador, perfil
   y conjunto de datos. Registrar TTFB, LCP, CLS, interacción
   representativa y descarga JavaScript/medios. Medir CPU, RAM,
   renders en Node y consultas a Server/SQL durante tráfico de
   lectura, edición y pico de publicaciones. Si comparten máquina,
   observar la latencia de POS y API durante la regeneración.
   Contar lecturas en
   almacenamiento de artefactos por separado. Calificar la navegación
   del catálogo con cero render y cero llamadas de catálogo a
   `nodia-server` en aciertos de caché del modo estático. Reportar
   repeticiones, dispersión y el carácter de laboratorio de INP.
4. Cambiar precio, portada, pertenencia y orden de productos con dos
   dominios de slugs iguales. Registrar qué páginas se regeneran y
   qué artefactos se reutilizan. Verificar que una variación de saldo
   con la misma disponibilidad pública conserva los artefactos.
   Medir convergencia de HTML, navegación, datos estructurados y sitemap.
   Retirar ficha, medio y host con caché caliente. Repetir con worker
   reiniciado, eventos duplicados o fuera de orden y purga retrasada.
   La cotización sigue consultando la oferta vigente en Server.
5. Probar que las respuestas de sesión, carrito, pedido, preview, error
   dependiente del actor y retorno de pago quedan fuera de la caché
   compartida. Verificar que el HTML público cacheable carece de cookie o
   estado privado serializado. Incluir el efecto del service worker
   existente si la topología comparte origen con Client.
6. Registrar la decisión técnica con métricas, carga operativa, forma de
   invalidación, plazo medido de publicación y retiro, rollback y costo
   medible por tienda. Elegir entrega estática para las rutas donde
   reduzca carga, conserve el contrato SEO y supere el ensayo de
   vigencia y aislamiento. Medir SSR con la política de caché aplicable
   al resto de rutas.

**Cierre.** Elegir hosting y confirmar el modo de render para F1, con
estrategia por tipo de ruta y presupuestos verificables. Adjuntar
muestras de ámbito y SEO por dominio. [Framework Mode](https://reactrouter.com/start/framework/rendering) ·
[Prerender con React Router](https://reactrouter.com/how-to/pre-rendering) ·
[Caché HTTP RFC 9111](https://datatracker.ietf.org/doc/html/rfc9111) ·
[SEO de tiendas](https://developers.google.com/search/docs/specialty/ecommerce/designing-a-url-structure-for-ecommerce-sites).

**Ensayo verificado el 2026-12-08.** Una misma build de React Router
entregó el mismo HTML indexable en los dos modos. Con caché fría,
prerender sirvió archivos sin render ni consultas de catálogo por
lectura. Es el carril de Inicio, Catálogo, categorías y fichas de F1.1.
Usar Nginx en el VPS actual con el generador acotado y cachear primero
los assets versionados en Cloudflare. La adopción por comercio
comprueba los límites de regeneración y la vigencia del HTML externo.
[Resultados de SEO, carga y publicación](../../../evidence/ecommerce-f0-03-render-and-vps-20261208.md).

## EC-F0-04 — Probar inventario con POS y OCR

**Entrada.** PostgreSQL de F0-01 y SKUs de F0-02. Usar stock rastreado y
`allow_zero_stock_sales=false` para el SKU compartido inicial. Incluir
un producto legado con ajustes y cantidad fraccionada para comparar sus
contratos con Negocios.

1. Rastrear productores de stock con `rg` y lectura del código ejecutado.
   Incluir checkout directo, confirmar borrador POS, ajustes/alta/edición
   masiva, edición de ficha y confirmación OCR. Para cada escritor anotar
   endpoint o job, guard, tipo de modificación, tipo de unidad, cálculo
   de disponibilidad, versión, orden de locks y manager transaccional.
   Incluir rollback, historial, actualización del precio y anulación POS.
2. Construir una prueba mínima con PostgreSQL del saldo actual, suma de
   reservas activas y lock del SKU. En el primer diseño candidato,
   `Product.stock` conserva el saldo operativo y las reservas fijan
   unidades comprometidas. Serializar cambios de los mismos efectos en
   el mismo lock común y en orden determinista por SKU. Usar FKs o
   validaciones que comprueben tienda, negocio y SKU del efecto.
3. Crear una unidad física en A y probar las carreras controladas con
   dos conexiones independientes, barreras y persistencia real.

   | Carrera | Resultado requerido |
   | --- | --- |
   | Dos intentos web | Uno crea un compromiso válido y el otro obtiene conflicto recuperable. Saldo disponible cero mientras dura la reserva. |
   | Web reserva antes de POS | POS rechaza consumir una unidad comprometida. Web convierte una vez y tiene un pedido conciliable. |
   | POS confirma primero | POS termina y el inicio de pago web rechaza falta de stock antes de crear una sesión remota. |
   | OCR o ajuste durante reserva | Adición incrementa disponibilidad. Reducción bajo lo reservado produce un conflicto y conserva la transacción del escritor. |
   | Dos SKUs en orden invertido | Cada camino adquiere los locks de inventario en la misma secuencia. Verificar deadlocks/timeout y efecto local ante rollback. |
   | Expiración contra confirmación | Un efecto gana la transición. El saldo y la cantidad reservada concuerdan con el intento terminal. |
   | Pago confirmado tarde | Con stock disponible, reasignar con nueva identidad y confirmar una vez. Con la unidad consumida, registrar cobro y excepción, sin generar guía ni saldo negativo. |
   | Restitución repetida | El mismo efecto de devolución produce un movimiento. La anulación de POS conserva la semántica de su contrato. |

4. Comparar operaciones actuales con productos legados y casos de cantidad
   fraccionada, control desactivado y permiso de vender a cero. Probar qué
   ocurre si se intenta cambiar unidad, control de stock, actividad o
   permiso con un compromiso activo. Registrar qué escritores preservan
   una promesa sin necesitar contar sólo el saldo persistido.
5. Probar backfill y modo de activación sólo para SKUs seleccionados.
   Comparar saldo y revisiones antes/después con una ejecución repetida.
   Medir tiempo de lock, latencia, número de consultas, sección crítica
   y volumen esperado por catálogo. Consultar el plan de ejecución de
   la consulta de reservas y verificar el índice necesario.
6. Si un escritor crítico no puede adoptar la autoridad de stock común
   del candidato, documentar el hallazgo y ensayar stock asignado a web
   con transferencias trazadas para el mismo producto. La suma de las
   asignaciones debe corresponder al saldo físico de la prueba. Dejar
   definido el contrato anterior a F1-09 en el ADR.

**Cierre.** Matriz de escritores y locks, condiciones de habilitación,
resultados de las carreras, trayectoria de compatibilidad y evidencia de
datos recuperables por intención. [Descuento POS](../../../../nodia-server/src/sale/sale.service.ts) ·
[Escritura OCR](../../../../nodia-server/src/invoice/use-case/save-cash-invoice.use-case.ts) ·
[Locks PostgreSQL 16](https://www.postgresql.org/docs/16/explicit-locking.html).

El ensayo se ejecutó el 2026-12-12. El candidato usa locks de Product
en orden ascendente y vuelve a leer las reservas vigentes en una
sentencia posterior. Las rutas nativas aún operan con el saldo
persistido. EC-F1-09 debe integrar la barrera común y recalificar
las carreras con el esquema y los escritores del release.
[Matriz y resultados](../../../evidence/ecommerce-f0-04-shared-inventory-20261212.md).

## EC-F0-05 — Calificar carriles de pago

**Entrada.** [Integraciones en Chile](../integrations-and-chile.md) y
capacidad de ensayar con datos sintéticos. Preparar el adaptador simulado
para escenarios de transporte y el sandbox oficial del carril candidato
cuando haya credenciales permitidas.

1. Registrar por carril país, cuenta/ambiente, modalidad, credencial,
   moneda y medios, método de creación, referencia de negocio, plazo de
   armado de pago, autorización/captura, confirmación, recursos
   consultables, firma cuando aplica y devolución. Guardar referencias
   públicas y la versión del SDK/API que se cualifica. Comparar Webpay Plus
   REST, Mercado Pago Checkout Pro Preferencias y Checkout Pro Orders por
   separado cuando sus cuentas y contratos lo permitan.
2. Bosquejar una compra única con clave de intención, importe y moneda
   definidos para el fixture. Registrar cuál respuesta permite redirigir,
   qué identidad persiste antes y después de la red y cómo observar estado
   tras un corte antes o después de guardar la referencia remota. Para
   Webpay verificar el paso `commit` y consulta `status` documentados.
   Para Checkout Pro validar notificación y recurso autoritativo de su
   modalidad. El resultado HTTP del navegador ofrece seguimiento al cliente.
3. Probar compra aprobada, rechazo, abandono, retorno perdido, evento repetido
   o fuera de orden si aplica, pérdida de respuesta al crear, expiración y
   reembolso total/parcial. Distinguir operación de ensayo sin soporte del
   carril, estado desconocido y rechazo confirmado. Anotar tiempo y efecto
   autorizado bajo cada transición y plazo de observación.
4. Ajustar reserva, expiración de sesión de PSP, importe confirmado y
   seguimiento a una política única por carril. Ejecutar el caso tardío
   con stock del ensayo F0-04. Probar que un nuevo enlace queda retenido
   si el intento anterior puede todavía producir cobro.
5. Documentar manejo de notificación, captura de errores, deduplicación,
   reintentos con garantía del proveedor y soporte para conciliación.
   Acordar qué evidencia del PSP es suficiente para mostrar cobrado y
   qué reportes de liquidación y contracargos aporta la cuenta objetivo.
6. Evaluar si el proveedor permite aceptación completa bajo la política
   de inventario del piloto y cumplimiento acordado. Elegir un carril
   inicial para F1-12 por evidencia. Anotar los pendientes de afiliación,
   homologación, comisiones, reembolso y liquidación real por comercio.

**Cierre.** Tabla de transiciones por carril y entorno, política de compra
vencida, forma de recuperar estado y contrato del adaptador seleccionado.
Los resultados del simulador, sandbox y comercio productivo tienen
identidades distintas. La pasarela real se activa en F1-21.

El ensayo del 2026-12-12 deja Webpay Plus estándar REST v1.2 como
carril inicial candidato de EC-F1-12. La prueba de integración usó
credenciales oficiales sintéticas. Las dos modalidades de Mercado
Pago tienen evaluación documental y sandbox pendiente por cuenta. La política de
incertidumbre, reserva y reembolso queda en el
[ADR-134 propuesto](../../../architecture/decisions/ADR-134-ecommerce-first-payment-lane.md).
[Resultados del ensayo y límites por entorno](../../../evidence/ecommerce-f0-05-payment-qualification-20261212.md).

## EC-F0-06 — Preparar perfil y operación del comercio

Para vitrina, completar identidad, marca, contenidos, dominio y
responsable de DNS/TLS, idioma, moneda, zona horaria, catálogo de
muestra y origen de los datos. El perfil de checkout reúne ubicación
de stock, zonas y tarifas de despacho, retiro, políticas de compra,
emisión y devoluciones cuando se retome el bloque comercial.

**Entrada.** Identificar qué comercio puede validar las hipótesis y qué
persona de esa operación confirma catálogo, cobros, impuestos, entrega,
datos y soporte. Mientras falta el comercio real, completar los fixtures
para ensayar la integración.

1. Levantar identidad del vendedor, contacto de soporte, país, moneda,
   zona, idioma, origen de despacho y requisitos de migración. Seleccionar
   muestras de SKUs simples y con variantes, medidas, precios, saldos,
   ofertas y restricciones de entrega. Acordar qué productos y
   condiciones salen en la primera tienda.
2. Preparar zonas tarifadas y retiro opcional con sus plazos, fechas
   civiles, horarios, costos y tratamiento fiscal. Incluir dirección
   fuera de cobertura, retiro no disponible y devolución postentrega.
3. Verificar el documento efectivo del comercio para boleta, comprobante
   de pago, factura y ajustes, y quién emite y concilia cada caso.
   Usar el escenario tributario explícito en las pruebas de dinero.
   Definir versión de condiciones de compra, retracto, garantía y
   conservación de aceptación y confirmación escrita.
4. Identificar qué datos mínimos usan pago, envío, avisos y fiscalización.
   Acordar finalidad, responsables, acceso, retención y ejercicio de
   derechos. Verificar remitente, dominio, correo de contacto y
   devolución. Los ensayos de notificación tienen destinatarios de prueba.
5. Preparar inventario y plan de migración de Shopify si aplica. Fijar
   formato y campo de identidad de origen, permisos para exportar,
   conteos, archivo de errores, corte de stock, dominios y dueño de
   pedidos/compras históricas. Ensayar primero una muestra sintética.

**Cierre.** Perfil versionado con valores, dueño de confirmación y fuente.
Identificar supuestos pendientes y tickets que pueden avanzar con datos
sintéticos. [Pagos, logística, tributación y migración](../integrations-and-chile.md).

**Perfil editorial preparado.** Almacén Naranjo y Casa Bruma disponen
de [datos sintéticos para F1.1](storefront-pilot-profile.md). La confirmación
del comercio, dominio y fuentes reales precede su alta pública.

**Preparación comercial de laboratorio, 2026-12-12.**
El [perfil EC-F0-06-lab-1](commerce-pilot-profile.md) define dos orígenes
independientes, surtido, despacho, retiro, importes, condiciones, datos,
modelos de emisión y responsables. Se comprobó la muestra con el parser
de Server y precios de Product. La [evidencia](../../../evidence/ecommerce-f0-06-commerce-profile-20261212.md)
distingue las simulaciones de los datos pendientes del vendedor.
El [traspaso comercial EC-F0-07](f0-commerce-handoff.md) reúne sus condiciones. Compras deshabilitadas.

## EC-F0-07 — Cerrar decisiones por carril

**Cierre comercial de laboratorio, 2026-12-12.**
La [matriz de decisiones](f0-commerce-handoff.md) reúne los ensayos y
dio paso al [inventario compartido de EC-F1-09](../../../evidence/ecommerce-f1-09-shared-inventory-20261212.md). El [recibo de control](../../../evidence/ecommerce-f0-07-commerce-handoff-20261212.md)
separa las pruebas repetidas de las integraciones pendientes. Conservar
el bloqueo de compras y la pausa del corte estable.

**Cierre de administración y vitrina, 2026-12-10.** El
[traspaso a F1.1](f0-handoff.md) registra las decisiones, recibos,
comprobaciones y límites. Los demás criterios se aplican al carril
comercial en la secuencia acordada.

1. Reunir la evidencia de F0-02 a F0-06 por tema. Registrar interpretación,
   resultado, alternativa descartada por una observación y costo de
   adopción. Actualizar el ADR-128 y el Plan118 con la referencia examinada
   y resultado por alcance. Una aprobación documental requiere la
   confirmación que definen las reglas del proyecto.
2. Fijar los contratos comunes de tienda, exposición, stock y reloj,
   integraciones y estados de retorno. Verificar que la obra de F1 tenga
   datos de entrada mínimos y que los archivos que dependen del mismo
   contrato apunten a su fuente.
3. Autorizar el paso técnico a F1.1 cuando ámbito y render tienen
   evidencia suficiente. Para ampliar la gestión desde Client, adjuntar
   el cierre de carga al seleccionar y de administración inicial de
   [EC-F0-08 y EC-F0-09](market-f0.md). F1-09 requiere decisión de inventario propia.
   F1-12 y su adopción siguen el alcance del carril y la cuenta calificados.
   La apertura comercial usa los requisitos de F1-21. Anotar el próximo
   ticket viable por carril y el motivo de los pendientes.
4. Cerrar el entorno de F0. Retirar seeds, bases, credenciales sintéticas,
   archivos de prueba y hosts del ensayo según el procedimiento. Guardar
   sólo el recibo sanitizado y la referencia para repetirlo.

**Cierre.** La matriz de decisiones enlaza cada contrato nuevo a su
ensayo y a los tickets que lo implementarán. El índice indica dónde
retomar sin asumir que el piloto está listo por una prueba parcial.

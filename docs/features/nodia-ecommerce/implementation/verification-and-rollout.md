# F1 — verificación, release y operación del piloto

[Índice](README.md) · [Ensayos F0](feasibility.md) ·
[QA por producto](../../../QA/README.md) ·
[Proceso CI/CD vigente](../../../mvp/99-production-deployment-and-cicd-plan.md).

## Inventario de F1.2 en laboratorio

[EC-F1-09](../../../evidence/ecommerce-f1-09-shared-inventory-20261212.md) cubre la migración, consulta y
concurrencia de los escritores nativos. Ante un corte, drenar versiones
antiguas, inscribir en sombra y ejecutar `auditInventory` por negocio y
tienda. Verificar usuarios, ubicaciones, historial, saldos y unidades.
Detener la activación si se detecta cualquier divergencia. Con actividad
previa, conservar esquema y trazabilidad. Si se pausa la entrada de nuevos
pedidos, seguir atendiendo expiración, captura y conciliación de los
pendientes. Suspender la posición tras drenar reservas. Probar pedidos,
pagos y decisiones de devolución con sus futuros consumidores antes de
habilitar la compra.

## Cotización de F1.2 en laboratorio

[EC-F1-10](../../../evidence/ecommerce-f1-10-cart-quotes-20261212.md) se ejecuta con datos sintéticos,
política de simulación inyectada y calendario controlado. Antes de F1-11
repetir las pruebas de inventario y carrito contra el mismo build.
Comprobar que desactivar nuevas cotizaciones conserva el proceso de
retención y limpieza. Mantener URL, checkout y DNS estables sin cambios.

## Pedido invitado de F1.2 en laboratorio

Ejecutar [EC-F1-11](../../../evidence/ecommerce-f1-11-guest-attempts-20261212.md) con la cadena de migraciones
completa y los dos pilotos inyectados exclusivamente en la prueba.
Comprobar la correspondencia de reservas e intentos antes de migrar
una base con actividad de ensayo anterior. No fabricar pedidos para
resolver referencias ajenas. Ante un fallo, detener nuevas admisiones,
conservar la observación y resolver cada efecto por su identidad.
La reversión con pedidos se rechaza. F1-12 requiere el ensayo separado
de señales y conciliación antes de considerar la integración comercial.

## Cierre de F1.1 en Pages

El usuario confirmó `ecommerce.nodia-tools.cv` como dirección
pública del piloto. El proyecto `nodia-ecommerce-pilot` ya entrega
la captura sintética por HTTPS en ese subdominio.
[Decisión vigente](f1-scope.md#dominio-estable-en-pages) ·
[Evidencia de Pages](../../../evidence/ecommerce-f1-pilot-domain-and-cdn-20261210.md).

1. **EC-F1-19.** Integrar el candidato de Server, Client y vitrina en
   `development`. Extender la CI que ya construye la vitrina con las
   integraciones de catálogo, publicación, invalidación y transferencia
   de F1.1. Repetir los flujos desde Market y el catálogo público con
   dos negocios sobre el candidato integrado. Registrar el commit y
   los resultados antes de promoverlo.
2. **EC-F1-20.** Preparar la asociación de ese hostname de Pages con
   la tienda autorizada en Server. El flujo actual de dominio propio
   exige un TXT. El alta administrada debe acreditar el control sobre
   el proyecto y la asociación exacta entre hostname, tienda y negocio.
   Probar un host ajeno y verificar que sus solicitudes quedan fuera
   del ámbito. Mantener la autenticación de la administración y las
   credenciales de publicación en el lado servidor.
3. **EC-F1-20.** Empaquetar la vitrina en CI y usar Direct Upload al
   mismo proyecto de Pages. Conectar los eventos de publicación y
   retiro con la regeneración selectiva de rutas y la promoción de la
   revisión. Ensayar una vista previa antes de activar el despliegue
   estable. Medir el trabajo de regenerar y publicar dentro del
   presupuesto actual. Mantener la entrega estática del catálogo.
   Si falla la promoción, conservar el recibo y mostrar la revisión
   que todavía sirve Pages frente a la pendiente de entrega.
   [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/).
4. **EC-F1-21.** Configurar el negocio que operará en Market. Probar
   la publicación, el cambio de precio, el retiro, la restauración y
   la vuelta a la última publicación recuperable desde la misma URL.
   Verificar búsqueda, variantes, medios, sitemap y caché después de
   los cambios. Habilitar indexación al publicar un catálogo autorizado
   con los metadatos comprobados. Mantener `acceptsNewOrders=false`.

## EC-F1-19 — Integración y QA por alcance

Incorporar primero los [casos de carga y ámbito de F0 en Market](market-f0.md#aceptación-a-incorporar-en-qa).
Los casos siguientes amplían la comprobación a publicaciones, compra y
operación. La ruta interna parte del negocio seleccionado.

**Entrada.** Candidato identificable de F1.1, F1.2 o F1.3. Para cada ronda
registrar commit, build de Server/worker y de cada app, esquema, ambiente,
host, navegador, alcance y estado inicial del simulador o PSP.

1. Crear dos negocios A/B y sus dominios de prueba en la base descartable
   F0. Sembrar por comandos de prueba compatibles con el esquema actual,
   con una referencia de ronda que se pueda retirar. Para F1.1 preparar
   catálogo simple y con variantes, casos de precio cero y configuración
   histórica. Para F1.2 añadir pedidos, reservas, SKU fraccionario
   legado y el ambiente de pago del alcance. Usar valores verificados con DB.
2. Crear pruebas atómicas cerca del comportamiento. Cubrir parser y
   normalizador de host, políticas y cantidades de inventario, cálculo e
   importes exactos, máquina de estados, parser de PSP, reembolso,
   idempotencia y cast de versiones. En Client probar hooks, formulario y
   errores observables con los datos mínimos. Probar la regla real y
   valores límite. La integración focalizada cubre garantías entre DB,
   HTTP, workers, PSP y caché que una unidad no puede demostrar.
3. Ejecutar lint, tests y build de Server. Según ticket ejecutar
   `npm run test:business-sales:integration` y los harness de producto,
   galería/PD-06 y confirmación OCR conforme al manifiesto y evidencia
   del commit. Para comprobar stock OCR usar una confirmación con
   extracción sintética cuando se prueba la transacción comercial. Si la
   ronda pide un caso `IA`, aplicar la matriz vigente con selección
   **Medio** y evidencia real por caso, proveedor, conexión, modo y modelo.
4. Ejecutar `npm run typecheck`, `npm run lint`, `npm run test` y
   `npm run build` en los packages UI afectados. Arrancar el Server
   compilado y consumir el artefacto del storefront producido en CI.
   Verificar rutas normales y entrada directa con datos válidos,
   ausencia, errores de API y configuración anterior. Asegurar que un
   build SSR hospeda el mismo commit y datos de configuración recibidos.
5. Crear la suite `docs/QA/nodiaEcommerce.md` al construir los recorridos
   y enlazarla desde [QA](../../../QA/README.md). Incorporar los casos
   siguientes, mantener IDs y estado por etapa. Usar una sola cuenta
   activa `super_admin` en QA funcional y un perfil visitante bajo otros
   orígenes. Probar dueños, colaboradores, revocación y workers como
   integración de autorización en entorno propio, con actores distintos.
6. Ejecutar la matriz en el ambiente de cada fila. Clasificar `pasa`,
   `falla`, `bloqueado` y `no soportado` con el estado observado y
   referencia segura. Repetir afectados tras una corrección. Anotar qué
   cambió en el entorno. Retirar fixtures, órdenes, objetos y sesiones
   que correspondan y guardar evidencias sanitizadas sin PII.

### Casos de aceptación que pasan a la suite

| ID | Fase y ambiente | Pasos observables | Resultados y evidencia |
| --- | --- | --- | --- |
| EC-QA-01 | F1.1 · UI aislada | Abrir los negocios A y B. En cada detalle entrar a Market → Ecommerce y configurar marca, moneda, locale, aviso y navegación. Abrir sus tiendas en ventana privada. | Mismo build, configuración por tienda, identidades y recibos distintos. |
| EC-QA-02 | F1.1 · HTTP/edge | Probar host no registrado, pendiente, alias verificado, cambio de dominio canónico y retiro. Calentar A y B en sentido cruzado. | 404 o redirect definido. Canónico y TLS coherentes. Sin referencias cruzadas. |
| EC-QA-03 | F1.1 · autorización aislada | Entrar desde `/business/:id?section=ecommerce` con el dueño de A y repetir las acciones con colaboradores según sus permisos, un miembro revocado y un usuario sin módulo. Repetir con IDs de B. | Autoridad de `/business`, ámbito y acción comprobados sobre la ruta y la API. Los recibos se consultan bajo autoridad vigente. |
| EC-QA-04 | F1.1 · UI | Dar de alta SKUs en Productos, asignarles categorías y enlazarlos a una ficha simple y otra con dos variantes en Ecommerce. Revisar precio, opciones, disponibilidad confirmada y desconocida, imagen y revisión. Probar guardado concurrente. | SKU, moneda y proyección correctos. Mostrar una ficha por categoría cuando califica más de uno de sus SKUs. La disponibilidad desconocida queda sin indicador. Conflicto recuperable conserva borrador e intención. |
| EC-QA-05 | F1.1 · HTTP/objeto | Cargar medio válido e inválido. Publicar con portada, retirar revisión y repetir trabajo de media. Leer URL anterior desde el dominio correcto, otro y fuera de sesión. | El derivado coincide con revisión publicada, originales privados y retirada según política comprobada. |
| EC-QA-06 | F1.1 · formatos/importación | Importar productos desde Productos. En la pestaña Ecommerce, revisar vínculos a SKUs existentes y probar CSV con SKU faltante, ajeno, duplicado u opciones incompatibles. Repetir confirmación y recuperar una respuesta perdida. | Cada flujo conserva su vista previa y recibo. Los SKUs se crean en Productos y los vínculos en Ecommerce. Los grupos inválidos se pueden corregir sin duplicar efectos. |
| EC-QA-07 | F1.1 · SEO | Pedir HTML y cabeceras sin JS para inicio, categoría, página 2 y ficha en A/B. Inspeccionar enlaces, variante, agotado, retiro, búsqueda, slug anterior y sitemap. Repetir con la caché caliente tras publicar. | Canónicos, HTML, datos estructurados y oferta coinciden por dominio. `noindex`, redirecciones y estados HTTP cumplen el [contrato de indexación](storefront-seo.md#rutas-y-reglas-de-indexación). |
| EC-QA-08 | F1.1 · UI | Buscar y filtrar en Market → Ecommerce. Cambiar a Productos, volver con historial, usar teclado y reintento. Cambiar de negocio y entregar una respuesta atrasada en laboratorio. | Filtros y foco coherentes. Las solicitudes de Ecommerce se inician en su pestaña y las respuestas tardías quedan en su ámbito. Error conserva contenido permitido. |
| EC-QA-09 | F1.2 · UI visitante | Agregar, modificar y eliminar líneas. Abrir en dos pestañas y usar una revisión antigua. Cambiar disponibilidad y selección desde el catálogo. | Cantidad absoluta, versión fresca y recuperación guiada. La reserva empieza en el checkout. |
| EC-QA-10 | F1.2 · UI/SQL | Cotizar despacho admitido y dirección fuera de cobertura, elegir retiro, cambiar cantidad y cambiar costo o precio entre resumen y envío. | Desglose y costos del servidor, sólo método elegible, revisión de importe obligatoria. Aceptación guarda revisión exacta. |
| EC-QA-11 | F1.2 · PostgreSQL | Ejecutar dos webs sobre una unidad y repetir web contra POS en ambos órdenes. Intercalar un ajuste OCR y un producto legado fraccionado. | Un efecto ganador por unidad, stock y recibos coherentes. Las regresiones legadas pasan bajo sus condiciones. |
| EC-QA-12 | F1.2 · simulador/PSP | Probar compra aprobada, rechazo, formulario abandonado y caso sin retorno. Confirmar desde el estado en tienda tras recargar. | Comparar intento, PSP/consulta, pedido, reserva y dato mostrado. Si queda incierto, mostrar su próximo paso permitido. |
| EC-QA-12a | F1.2 · apertura y reloj | Probar precarga GET, dos formularios simultáneos, sesión ajena, CSRF inválido, corte después de admitir la entrega y contradicción previa. Vencer sólo el plazo local con PSP aún incierto. | Única apertura voluntaria autorizada. Consultar el mismo intento ante pérdida. Distinguir expiración del proveedor de la reserva y mantener bloqueo si aún puede cobrar. |
| EC-QA-13 | F1.2 · HTTP/worker | Interrumpir el transporte en creación, antes de guardar la respuesta y al recuperar. Repetir la intención, el callback y el arranque de worker. | Una creación/confirmación por efecto conforme al contrato. Referencia original o excepción por resultado incierto. |
| EC-QA-14 | F1.2 · PostgreSQL/PSP | Forzar expiración y llegada de un cobro válido tardío con stock disponible y luego sin stock. | Reasignación explícita y única cuando aplica. Sin stock, conciliación visible y despacho bloqueado. |
| EC-QA-15 | F1.2 · sesión invitada | Abrir pedido propio, recargar desde su sesión e intentar consultarlo desde otra sesión o tienda. Pausar mientras un intento está abierto. | Proyección mínima y alcance correctos. Compra nueva bloqueada y seguimiento previo disponible según estado. |
| EC-QA-16 | F1.3 · UI/worker | Preparar, registrar guía, despachar y entregar. Preparar retiro en otro pedido, avisar y marcar recogido. Probar paso inválido y reenvío con misma intención. | Estados cronológicos, una operación válida por intención y aviso esperado en cada transición. |
| EC-QA-17 | F1.3 · UI/PSP/SQL | Cancelar pendiente, y en otro pedido crear devolución con una y varias líneas. Registrar recepción y restitución parcial. Solicitar reembolso, simular corte y observar. | Reembolso conciliable, dos recepciones parciales y una reposición por decisión, bloqueo de otra anulación Webpay con resultado incierto, saldo y guardas de despacho correctos. |
| EC-QA-18 | F1.3 · finanzas | Importar liquidación y repetir importación. Añadir diferencia de comisión o monto, dos monedas de muestra si se ejercita reporte multi, y registros de reembolso. | Casos por procedencia, totales del período y moneda exactos. La exportación excluye otra tienda y conserva huellas de origen. |
| EC-QA-19 | F1.3 · fiscal/avisos | Probar confirmación con su revisión aceptada, canje del enlace y variantes vencida, repetida y de otra tienda. Cubrir emisor disponible/pendiente, rechazo de documento, reenvío y rebote. | Referencia, autorización y vigencia observadas. Documento único, error operable y nueva evidencia de entrega. |
| EC-QA-20 | F1.1–F1.3 · UI | Usar 320/390/768/1440 px, zoom, teclado y lector en formularios, confirmaciones y compra. Revisar Error, Vacío, Carga y dato ausente, ES/EN en las superficies de UI. | Sin pérdida de foco o formulario, errores anunciados, acciones alcanzables y feedback traducido. Medir también en móvil físico antes del piloto cuando aplique al PSP. |
| EC-QA-21 | F1.1–F1.3 · medición | Ejecutar perfiles de F0 en los hosts A/B y confirmar catálogo, carrito y compra con caché fría/caliente. | Presupuesto fijado en F0, resultados observados por ruta, consultas y carga de terceros. Identificar bloqueo o regresión concreta. |
| EC-QA-22 | F1.3 · release | Restaurar en aislado, aplicar migraciones, arrancar old/new en combinaciones soportadas, simular fallo de worker y del canal de despliegue con un intento abierto. | Estado y recibos recuperados, sin duplicar cargos o efectos. Operador encuentra camino de pausa y recuperación soportado. |
| EC-QA-23 | F1.3 · privacidad | Consultar, exportar, restringir o tramitar eliminación de los datos de un invitado desde un actor autorizado y con otro ámbito. | Sólo datos de la tienda, conservación con fundamento, artefactos protegidos y auditoría sin PII innecesaria. |
| EC-QA-24 | F1.3 · operativo | Completar altas de A y B con mismo artefacto, seguir una compra por dominio, tramitar devolución y exportar por separado. | Tiempo/pasos/soporte medidos, efecto aislado por tienda y catálogo/branding independientes. Distinguir ensayo sintético y comercio real. |

Como regresión de F1-09 y publicación, seleccionar
[Negocios](../../../QA/Negocios.md) NEG-04 a NEG-06, NEG-13, NEG-15 y
NEG-21 a NEG-25 según el cambio. Registrar qué caso usa stock compartido,
qué caso usa producto legado y cuáles usan portadas/galerías históricas.

**Cierre.** Suites y evidencia por ruta, actor, ambiente y fase. El paso al
piloto requiere resolver fallos que impidan los recorridos de su alcance y
documentar las capacidades pendientes de la cuenta real.

La aplicación de EC-F1-19 para F1.1 ejecuta las pruebas de catálogo,
transferencia, publicación e invalidación con Server compilado y el
build de vitrina de la misma ejecución de CI. El flujo de Market y
los dos dominios se contrastan en el laboratorio de navegador.
[Resultados y alcance de la ronda](../../../evidence/ecommerce-f1-19-integrated-f11-20261210.md).

### Candidato comercial F1.2/F1.3 en laboratorio

Market, Server y la vitrina del mismo candidato verificaron los pedidos
invitados de Naranjo y Bruma y su seguimiento tras operar en Market.
La restauración de PostgreSQL mantuvo un único cobro observado y un
único débito de stock tras recuperar un intento abierto. Se probó Fintoc
con transporte sintético. Se agregó el job que exige las tres builds del
mismo SHA y ejecución. La CI remota, la compatibilidad de releases y el
paquete de staging quedan por comprobar en el siguiente corte comercial.
[Matriz EC-QA-09 a EC-QA-24](../../../evidence/ecommerce-f1-19-commercial-candidate-local-20261212.md).

## EC-F1-20 — Paquete, staging y migración

**Entrada.** Artefactos F1 reproducibles, casos F1-19 del candidato y
decisión de alojamiento F0-03. Verificar [CI](../../../../.github/workflows/ci.yml),
[CD](../../../../.github/workflows/cd.yml), [contrato ops/ci](../../../../ops/ci/README.md)
y [operación Server](../../../../ops/production/README.md) en la base efectiva.

1. Ampliar el [clasificador de cambios](../../../../ops/ci/classify-changes.mjs)
   con paquetes de storefront, contrato compartido, rutas y artefacto.
   Ampliar el gate de resultados para exigir sus jobs por alcance. Si un
   cambio de contrato Server afecta al storefront, ejecutar ambos jobs.
   Probar clasificación de cambio documental, sólo checkout, zonas en
   Server, componente compartido y configuración de release.
2. Generar un paquete de storefront distinto a Client, con artefacto
   determinista para el alojamiento elegido. Incluir SHA de fuente,
   run/attempt, hashes, tipo de runtime, versión de contratos, revisión de
   configuración de build y archivos públicos referidos. Para SSR
   incluir entrypoint/Node, dependencias congeladas y activos de cliente.
   Para prerender incluir manifiesto de rutas y proceso de regeneración
   verificable por tienda. Incorporar verificador y pruebas de artefacto
   ausente, contenido alterado y release de fuente incompatible.
3. Conectar promoción a CD con checks de procedencia y adopción. El
   pipeline vigente de producción pide un CI exitoso del push a
   `master` con run/attempt exactos. Descargar de la entrega verificada
   y publicar el artefacto, sin recompilar en el destino. Usar baseline
   real de cada componente y sus versiones de contrato. Registrar estados
   de preflight, resultado desconocido, finalización y conciliación.
4. Aprovisionar staging con servicios, dominio y certificados de ensayo,
   DB y almacenamiento aislados, secrets por ambiente y configuración
   versionada por tienda. Añadir el PSP de prueba para F1.2 y el canal
   de avisos para F1.3. Separar origin público
   y administración. Demostrar DNS/certificado, lista de forwarding,
   CORS/CSRF, políticas de caché, salud de Server/worker, límites de
   tráfico, reloj y recuperación sin depender del proyecto Pages de
   Client. Verificar credenciales y entorno sin imprimirlas.
5. Preparar la migración por lotes reversibles antes de uso. Introducir
   esquema aditivo, reconciliar índices y revisar tiempos. Ejecutar
   respaldo previo, comprobación de restauración aislada, quiescencia
   de escritores y gate de esquema/migración de la operación vigente.
   Si reservas y stock cambian escritores, Server y worker que comparten
   inventario se tratan como unidad para habilitar carriles nuevos.
6. Verificar DB migrada con releases compatibles anterior y candidato.
   Comprobar POS/OCR y que la configuración antigua no se publique
   sola. Aplicar backfill sólo donde sea el contrato F1-09, comparar
   conteo y monto, reintentar sólo con recibo idempotente leído.
   Habilitar el worker y comprobar cola, leases, reintentos y
   observaciones de resultados pendientes antes de habilitar compras.
7. Activar storefront con compras pausadas. Para F1.1 comprobar HTML,
   CDN, navegación, puertos públicos y bloqueo de compras. Para F1.2
   ejecutar compra controlada en sandbox y recuperación. Para F1.3
   comprobar avisos, expiración de enlaces y operación del alcance.
   Verificar retrocompatibilidad en cada ronda.
   Registrar versión activa de artefacto y compatibilidad de Server/worker.
   Ensayar retiro de versión y restauración aislada antes de proponer el
   corte del entorno del comercio.

**Cierre.** Un artefacto verificable pasa de CI a staging, con recibo del
esquema, recursos y versiones. El mismo proceso puede dar de alta dos
tiendas sin rebuild de aplicación. La reversión se califica por
configuración, storefront y Server/worker compatible.

### Adopción en staging comercial

CI sella el storefront SSR después de la compilación y la
verificación del runtime. El job comercial exige Server, Market
y el SSR del mismo intento. Verifica el paquete, instala el
lockfile y ejecuta el ensayo de migración y el recorrido en
staging aislado. El SSR y sus assets se sirven desde el paquete
descargado. El recibo deja identificados origen, archivos y
resultado de las dos tiendas.

La prueba funcional usa Fintoc simulado y mantiene las compras
reales deshabilitadas. La CI remota con resultado satisfactorio
es la puerta para avanzar a EC-F1-21. El corte estable conserva
su pausa.
[QA de staging](../../../QA/nodiaEcommerce.md#ec-f1-20--staging-comercial) ·
[Evidencia del candidato](../../../evidence/ecommerce-f1-20-commercial-staging-20261212.md) ·
[Recibo de CI del 2026-12-13](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49062638993/artifacts/16654759561).

### Preparación de F1.1 en Pages

El artefacto de preview se genera con Naranjo y Bruma en el laboratorio
y contiene únicamente las rutas de la tienda autorizada. El exportador
lee el sitemap y la revisión mediante el contrato privado de Server.
Los eventos de productos, precio, publicación y retiro reutilizan las
rutas de la revisión anterior que conservan contenido. Antes de cerrar el
paquete, el exportador vuelve a consultar host, tienda y revisión.
El recibo de entrega se registra después de verificar las URLs en Pages.
[Operación del preview](../../../../ops/ci/README.md#preview-de-nodia-ecommerce-en-cloudflare-pages) ·
[Recibo del despliegue](../../../evidence/ecommerce-f1-20-pages-preview-20261211.md).

La captura estática de preview cubre Inicio, Productos, categorías,
fichas y secciones con enlaces a documentos. Búsqueda, variantes por
query y paginación requieren el origen y quedan fuera de esta captura.
El paso al catálogo real debe calificar esas rutas y la retirada
efectiva también en despliegues históricos. Los previews se alimentan
sólo con datos sintéticos.

El operador puede preparar el vínculo Pages tras aplicar
`1794370000000`, con un token de Pages de lectura, una sesión vigente
de `super_admin` en `NODIA_ECOMMERCE_ADMIN_ACCESS_TOKEN` y la
configuración explícita de autenticación y PostgreSQL del release.

```sh
node dist/ecommerce/domains/bind-ecommerce-pages-domain.cli.js \
  --business-id <uuid> --store-id <uuid> --project-id <project-id> \
  --hostname ecommerce.nodia-tools.cv --request-key <uuid-v4> --apply
```

`CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_API_TOKEN` se suministran sólo
al comando. El candidato verifica el proyecto Direct Upload y la
rama `piloto`, y exige que el dominio solicitado esté activo en ese
proyecto y responda por HTTPS. La transacción acredita el ámbito
negocio y tienda, conserva el canónico existente y registra recibo
y auditoría. El operador verifica el canónico antes de exportar.
Aplicar el vínculo real después de la confirmación del negocio.
[Consulta de proyecto Pages](https://developers.cloudflare.com/api/pages/methods/get/) ·
[Consulta de dominio](https://developers.cloudflare.com/api/pages/domains/methods/get/).

## EC-F1-21 — Habilitar las tiendas del piloto

**Entrada.** F1-19 y F1-20 por alcance. Para F1.1, usar el perfil
editorial de F0-06 y el [dominio de Pages confirmado](f1-scope.md#dominio-estable-en-pages).
Para la activación comercial F1.3, usar el perfil operativo, cuenta y
credenciales calificadas. Autorizar el efecto correspondiente
antes de activar una cuenta, DNS externo o cobro.

Los pasos de catálogo, dominio y apertura acreditan F1.1 con
`acceptsNewOrders=false`. Las pruebas de cobro y operación acreditan
la activación comercial de F1.3 en su propio recibo.

1. Crear las dos tiendas en borrador con el mismo release desplegado.
   Replicar el proceso de alta por configuración, con distintas marcas,
   dominio y catálogo. Verificar operadores, contenido, contactos
   públicos, idioma, moneda y reloj. Registrar tiempos, pasos manuales
   y capacidad de recuperación de la publicación.
2. Para tienda existente, ensayar importación, congelar o conciliar el
   delta editorial y comparar conteos, atributos, precios y medios.
   Verificar redirects de migración previstos. La conciliación de
   stock y la responsabilidad por pedidos previos se verifican al
   preparar la activación comercial.
3. Validar la publicación conectada en el dominio autorizado del comercio.
   Para `ecommerce.nodia-tools.cv` este paso queda en pausa según la
   [revisión de referencia](reference-template-and-demo.md). El recorrido
   de F1.2 usa un host aislado de laboratorio. Mantener las compras
   bloqueadas en estable, demo y tienda privada.
   Verificar DNS, HTTPS, canónicos, sitemap, rutas de tienda, medios
   y caché. Acreditar apertura de la tienda en ese hostname y
   conservar una referencia del último build compatible.
   Validar que una falla de alta de B no cambia el contenido de A.
   Con acceso autorizado de la tienda, verificar dominio en Search
   Console, enviar sitemap y registrar inspección de URLs representativas.
   El feed comercial se califica cuando la compra esté habilitada.
   [Validación SEO por tienda](storefront-seo.md#secuencia-de-validación).
4. Para el corte comercial, verificar inventario, impuestos aplicables,
   términos de compra, despacho o retiro y cuentas. Ejecutar la prueba
   de checkout por cada modo habilitado con su cuenta.
   Cuando el usuario autorice el cobro real de calificación, usar una
   sesión de prueba de acceso restringido con el mismo módulo y contrato
   de compra, ámbito, importe, conexión y vencimiento fijados. Admitir
   únicamente la intención autorizada y mantener el checkout público pausado.
   Registrar el importe antes de cobrar, consultarlo en el PSP, verificar
   depósito y comisión en la ventana de liquidación y ejecutar una
   devolución controlada. Revocar el acceso de prueba y acordar la
   habilitación comercial independiente para la tienda.
   Comprobar factura, boleta o comprobante cuando aplique, aviso por
   correo y una entrega o retiro de la operación correspondiente.
5. Acreditar conciliación, catálogo, producción y recuperación por tienda.
   Mantener el registro si A es real y B es comparativa en sandbox.
   El resultado de A no habilita automáticamente a B. Activar compra
   en la tienda que cumple sus propios criterios y observar por la
   ventana acordada con la operación.
6. Ante regresión, pausar nuevas compras, conservar observación de los
   intentos en curso y comparar evidencia de cola, DB, PSP y DNS.
   Recuperar frontend o configuración anterior compatible. Un indicador
   remoto incierto exige conciliación por la referencia existente antes
   de decidir reenvío, refund o reapertura.

**Cierre.** Para F1.1, recibo de dominio y catálogo público con revisión
vigente, ámbito A/B verificado y compras deshabilitadas. Para F1.3,
recibo de operación con versiones, altas, proveedor/cuenta y alcance de
cada una, cobros/devoluciones y fiscalización probados para los
comercios reales que correspondan. Registrar responsables, coste
observado por comercio y alcance comercial efectivo.

### Estado previo al corte del piloto

El recorrido de publicación, precio y retiro pasó en el laboratorio
desde Market. Las compras permanecieron deshabilitadas en las dos tiendas.
[Resultado de preactivación](../../../evidence/ecommerce-f1-21-market-preactivation-20261211.md).

El release productivo comprobado en la preactivación era `a9dc7c5cf`.
Client coincide con su despliegue registrado y el API productivo
devuelve `404` para el bootstrap de Ecommerce. El candidato de
`development` es `6fc55a99`. Su CD entrega datos sintéticos en preview.
El dominio estable conserva la captura `e158ff6d`.
[Recibo productivo](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48230629247/artifacts/16250580234) ·
[Recibo de preview](../../../evidence/ecommerce-f1-20-pages-preview-20261211.md).

El perfil editorial conserva pendiente el negocio real y sus SKUs
autorizados. Para el corte, desplegar Client, Server y las migraciones
Ecommerce, comprobar el vínculo del dominio por negocio y tienda con el
comando de operador y conectar la entrega estable con las revisiones
publicadas desde Market. La activación de catálogo exige
`acceptsNewOrders=false` en el bootstrap y la vitrina.

La entrega conectada del laboratorio comprobó en Pages publicación,
precio y retiro desde Market en Naranjo y Bruma. Las fichas y medios
retirados dieron `302` hacia un `404` en sus aliases y hashes
vigentes. Los siete hashes supersedidos quedaron en `404`, con
compras deshabilitadas en ambos canales. La calificación del dominio
estable debe repetir la prueba con su mecanismo de entrega y las
revisiones anteriores accesibles.
[Evidencia en Pages](../../../evidence/ecommerce-f1-21-market-pages-preview-20261211.md) ·
[Identidad editorial del piloto](storefront-pilot-profile.md) ·
[Alias de preview de Pages](https://developers.cloudflare.com/pages/configuration/preview-deployments/#preview-aliases).

### Preparación del corte estable del catálogo

El procedimiento siguiente conserva la evidencia del corte público anterior.
Su ejecución queda en pausa para `ecommerce.nodia-tools.cv` mientras se
revisa la [propuesta de plantilla y vitrina de referencia](reference-template-and-demo.md).
El primer trabajo propuesto es EC-F1-21A en laboratorio.

Preflight de lectura del 2026-12-11 a las 02:41, hora de Santiago.
Pages confirmó la rama `piloto` y el despliegue productivo
`e158ff6d-e8ed-4cf6-be67-1540b914be12`. Inicio respondió `200` por
HTTPS y su SHA-256 coincidió con el hash publicado en el recibo de
preview. Inicio, Productos y sitemap conservan `noindex`.
`/carrito` y `/checkout` devuelven `404`. El bootstrap del API
productivo devolvió `404 Cannot GET`. El último CD de Client y Server
cierra en `a9dc7c5cf`; el CD de Ecommerce de `6fc55a99` es preview.
[Host de Pages comprobado en el preflight](https://nodia-ecommerce-pilot.pages.dev/) ·
[CD de Client y Server](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48230629247) ·
[CD de preview](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48716737227).

El release productivo posterior `78694c91` ya fue verificado en
Client y Server. El subdominio público sirve la captura `e158ff6d`
con el mismo SHA-256 de Inicio. El candidato de Server admite la
asociación de `ecommerce.nodia-tools.cv`. La preparación ya usa ese
host para los canónicos y el sitemap. El preview de Pages comprobó
los documentos, las rutas retiradas y las compras deshabilitadas.
La Function consultó Nodia Server durante la prueba aislada en
Workerd. Pages ya tiene `api.nodia-tools.cv` como origen HTTPS
productivo y el secreto del renderer. La comprobación autenticada
devuelve `404` hasta que se asigne el dominio a una tienda.
La búsqueda de preview pasó desde Cloudflare en un origen HTTPS
separado con Nodia Server y base descartable. También se comprobó
la búsqueda desde el navegador de GPT.
[Verificación del preview del subdominio](../../../evidence/ecommerce-f1-21-custom-domain-preview-20261211.md).
[Recibo de release](../../../evidence/ecommerce-f1-21-stable-delivery-preparation-20261211.md) ·
[Subdominio verificado](f1-scope.md#dominio-estable-en-pages).

1. Identificar el negocio y el conjunto inicial de SKUs autorizados.
   Preparar en Market el borrador editorial y comprobar fichas, precios,
   categorías, variantes, medios y datos visibles con quien aprueba
   por el comercio. Si hay catálogo externo, conciliar la importación
   y las URLs previas aplicables.
   [Confirmaciones](storefront-pilot-profile.md#confirmaciones-del-comercio).
2. Calificar el release de Client y Server con la migración
   `1794370000000`. Antes del corte, comprobar la identidad de la
   tienda, el proyecto y el resultado de vincular el host estable.
   Mantener `acceptsNewOrders=false` desde el primer borrador.
3. Preparar una entrega estable vinculada a las revisiones de Market.
   El conector ensayado exige origen de laboratorio y sólo admite
   los dos aliases sintéticos. El export de preview aplica
   `noindex` y omite búsqueda, selección por query y paginación.
   Calificar estos recorridos con la entrega candidata y ensayar
   publicación, precio, retiro y restauración con caché caliente.
   Incluir las URL exactas de ficha y medio, los despliegues
   históricos y un recibo que confirme la revisión pública vigente.
   [Conector de preview](../../../../ops/ci/README.md#revisiones-de-market-en-preview).
4. Cuando el comercio apruebe el borrador, promover esa revisión a
   la rama `piloto`. Antes de promover, conservar el ID productivo y
   seleccionar un despliegue anterior compatible para recuperar
   la vitrina sin volver a exponer contenido retirado. Comprobar
   HTTPS, búsqueda, variantes, canónicos, sitemap e indexación de
   las rutas autorizadas. Confirmar `404` en carrito y checkout.
   Con acceso autorizado, registrar el sitemap y las inspecciones
   de URL en Search Console.
   [Recuperación en Pages](https://developers.cloudflare.com/pages/configuration/rollbacks/) ·
   [SEO del piloto](storefront-seo.md#secuencia-de-validación).

El comando de corte estable ya prepara el paquete en privado y
comprueba que los SKUs públicos coincidan con la selección autorizada.
Workerd local verificó búsqueda, variantes, paginación, retiros y
compras deshabilitadas con la Function compilada. El preflight del
proyecto confirmó que sigue en la captura sintética. Para ejecutar
el corte quedan medir CPU de la Function y recibir la confirmación
del negocio y los SKUs para preparar y verificar la revisión real.
[Preparación comprobada](../../../evidence/ecommerce-f1-21-stable-delivery-preparation-20261211.md) ·
[Comando de corte](../../../../ops/ci/README.md#corte-estable-del-catálogo-de-ecommerce).

Client y Server quedaron desplegados y comprobados en
`78694c91`. El bootstrap está registrado en el Server productivo.
El origen HTTPS de la Function y la credencial del renderer están
configurados en producción. La tienda y la revisión autorizada
siguen pendientes. El dominio estable conserva el despliegue
`e158ff6d`.
[CD productivo](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48729664998) ·
[Recibo y comprobaciones públicas](../../../evidence/ecommerce-f1-21-stable-delivery-preparation-20261211.md#release-productivo-verificado).

La preactivación del 13 de diciembre pasó en dos tiendas de prueba.
El dominio estable conservó la captura sintética. Ese resultado
habilitó la recuperación de EC-F1-22 en laboratorio por decisión
del usuario. [Recibo de preactivación](../../../evidence/ecommerce-f1-21-catalog-preflight-20261213.md).

## EC-F1-22 — Operar y recuperar por tienda

**Entrada.** Roles, efectos y eventos de F1-16, F1-17 y F1-20. Definir
responsables por alerta, disponibilidad y respuesta antes de operar.

1. Instrumentar por operación y resultado. Medir intentos aceptados,
   verificados e inciertos, edad de reserva y backlog, diferencias
   de conciliación, entrega de avisos, errores de publicación,
   expiración TLS, tiempos de locks/consultas y saturación. Correlacionar
   con request/artefacto en logs sanitizados. Mantener etiquetas de
   métricas acotadas e IDs sólo donde la política lo permite.
2. Definir umbrales a partir de F0 y del ritmo, ventana de reserva,
   PSP, SLA y operación del piloto. Probar alarmas con errores
   controlados. Documentar operador, contacto backup, primer dato
   verificable, acción por estado y medio de escalamiento.
3. Crear runbook mínimo por caso.

   | Caso | Observar | Actuar y comprobar |
   | --- | --- | --- |
   | Pago sin respuesta | Intento local, fase, lease y referencia remota conocida. | Pausar pago nuevo si puede haber cargo. Observar PSP y conciliar según carril. Desbloquear sólo al determinar el estado permitido. |
   | Compra cobrada sin stock | Pago confirmado, recibo de reserva y movimientos posteriores. | Bloquear preparación. Resolver reasignación o devolución con el estado del pago y un responsable. |
   | Refund incierto | Orden, intento de reembolso, monto, referencias y estado contable. | Observar proveedor y registro de fondos. Recuperar un único efecto, revisar documento rectificatorio y stock por separado. |
   | Stock no reconciliado | Reserva activa, saldo físico, lectores/escritores y última mutación. | Mantener bloqueo del SKU afectado, conciliar autoridad con movimientos y reactivar sólo tras comprobar disponibilidad. |
   | Dominio o media erróneos | Host canónico, propiedad, TLS, revisión, objeto y caché. | Pausar la ruta afectada, retirar exposición o regenerar derivado, comprobar ambos hosts y la fuente de origen. |
   | Trabajo atrasado | Inbox/outbox, intento, próximo paso y lease vigente. | Reanudar desde checkpoint, verificar clave y distinguir trabajo repetible de efecto externo incierto. |
   | Aviso o documento no entregado | Referencia del aviso/documento, proveedor, estado y destinatario permitido. | Recuperar entrega o conciliar emisión con su referencia. Separar reenviar un aviso de volver a emitir un DTE. |

4. Implementar export y retirada. Validar rol y contexto de negocio,
   registrar la solicitud, producir artefacto cifrado o de acceso corto,
   verificar contenidos y cerrar el acceso al terminar. Pausar ventas
   nuevas, atender efectos pendientes, revocar conexiones y dominio,
   y aplicar retención en datos activos y copias. Probar plazo, espacio
   recuperado, artefactos y efecto de restauración antes de cerrar.
   Aplicar el [contrato de privacidad y retención](shared-runtime.md#privacidad-retención-y-salida-de-f1-17-a-f1-22)
   para pedidos de datos y limpieza de artefactos por comercio.
5. Verificar respaldo y restore en destino aislado. Contrastar catálogo,
   reservas, pedidos, pagos, reembolsos, eventos y relaciones A/B.
   Iniciar worker en modo de observación sin emitir efectos reales por
   defecto. Reconciliar referencias y operaciones posteriores al punto
   de recuperación antes de liberar escritura. Medir RPO/RTO
   observados y límites por tienda.
6. Para revertir, distinguir pausa comercial, vuelta de configuración,
   rollback del artefacto web y transición de esquema.
   Conservar evidencias de los pagos y reembolsos posteriores a una
   promoción. Si el binario anterior ignora reservas o estados activos,
   detener sus escritores en la migración o recuperar con versión
   compatible. Después de admitir compras reales, verificar
   conciliación antes de restaurar una base a un estado anterior.

**Cierre.** El operador recupera las operaciones pendientes por referencia
y sin repetir efectos. Se comprobó observabilidad, export, retirada y
restore en ambiente aislado. Un resultado real se registra con titular,
entorno y autorización aplicable.

El ensayo del 13 de diciembre acreditó la restauración por tienda,
la reconciliación de efectos pendientes y las lecturas con compras
pausadas. El recibo incluye tiempos observados, comandos y casos
complementarios del laboratorio.
[Resultados de recuperación](../../../evidence/ecommerce-f1-22-recovery-lab-20261213.md).

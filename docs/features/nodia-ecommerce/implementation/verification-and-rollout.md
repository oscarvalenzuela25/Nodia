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

### Piloto de Market con checkout de prueba

El usuario eligió probar el checkout de Ecommerce en el sandbox oficial de
Fintoc. El piloto usa una instalación comercial aislada con un único
negocio propiedad de su cuenta `super_admin`. El surtido real y su aprobación
editorial corresponden a EC-00.2.

El 17 de diciembre de 2026 se inició sesión con Google en Client local
sobre `de5fe251d`. Se registró el destino canónico de Negocios y se creó
**Market Piloto Ecommerce** desde la interfaz. La tienda se configuró en
`es-CL`, `CLP` y `America/Santiago`. El selector de Publicaciones y la vista
previa privada mostraron los tres productos sintéticos vinculados.

| Producto | SKU de Market | Precio cotejado en Ecommerce |
| --- | --- | ---: |
| Avena integral 500 g | `PILOTO-AVENA-500` | CLP 1.790 |
| Leche entera 1 L | `PILOTO-LECHE-1L` | CLP 1.390 y CLP 1.490 tras el cambio en Market |
| Pan de molde 500 g | `PILOTO-PAN-500` | CLP 2.190 |

PostgreSQL confirmó un negocio, una tienda, tres productos, tres fichas y
cero pedidos en la base del piloto durante la ronda de borradores.

El 17 de diciembre se vinculó `market-piloto.example.test` como dominio
principal con DNS privado y un certificado firmado por la CA del
laboratorio. Server registró el TXT y el TLS verificados. Desde Market se
publicó la revisión 1 de contenido, se activó la tienda y se publicaron las
tres fichas. Un cliente HTTPS con la CA del laboratorio obtuvo `200` en
`/productos` y en las tres fichas, con sus precios y la cabecera
`X-Robots-Tag: noindex, nofollow`. Carrito y checkout devolvieron `404`.
La base conservó un solo negocio, una tienda activa y cero pedidos.

El candidato añade una composición optativa para
`nodia_ecommerce_sandbox` y `market-piloto.example.test`. Server carga
`NODIA_ECOMMERCE_FINTOC_SANDBOX_FILE` sólo en esa base. El archivo privado
montado en sólo lectura contiene negocio, tienda, conexión, generación,
revisión de condiciones, clave Fintoc de modo `test` y clave de sellado. La
generación y el material de sellado deben persistir durante el intento.
El bootstrap público mantiene `acceptsNewOrders=false`. La entrada de
compra pasa por la vitrina HTTPS de laboratorio y sólo habilita este Market.

El ensayo usa una unidad de un SKU sintético, retiro simulado, CLP y
transferencia bancaria de prueba. El checkout alojado de Fintoc v2 devuelve
al mismo estado de pago tras intentar completar o cancelar. Server guarda
la sesión Fintoc vinculada al intento, entrega un único 303 a
`test.pay.fintoc.com` desde la sesión original con CSRF y activa consultas
acotadas. El retorno abre la vista privada de seguimiento. La conciliación
comprueba la sesión, el pago vinculado y la sesión de nuevo antes de aplicar
la captura y el débito en una transacción. La consulta de seguimiento no
acepta resultados de pago del navegador. Si se pierde el recibo del alta,
la recuperación comprueba la identidad y la huella del pedido por GET
sobre la sesión existente. La apertura se permite durante la reserva
original hasta un minuto antes del vencimiento de la sesión de Fintoc.

El auxiliar de laboratorio lee la credencial autorizada desde un archivo
privado fuera de Git.
La vitrina privada de compra usa `hosted-storefront.mjs` en el puerto 443
de loopback, con el DNS y la CA del laboratorio o una resolución equivalente
restringida al entorno de QA. Para desactivar admisión, cerrar esa vitrina.
Conservar la conexión y Server mientras haya un resultado incierto. Tras
conciliar, detener el contenedor de sandbox y volver al contenedor de
catálogo. Mantener el secreto fuera de los logs, Git y el chat.

Se publicaron las revisiones de retiro e impuestos sintéticos y se
habilitaron las tres posiciones de inventario. PostgreSQL registró una
tienda, cero pedidos y cero débitos de compra. Stock inicial de Avena,
Leche y Pan: 18, 24 y 12 unidades. El catálogo público siguió devolviendo
`200` por HTTPS y carrito y checkout continuaron en `404` por el origen
de catálogo. El adaptador HTTPS de compra en el puerto 443 pasó la
lectura de checkout y API de carrito con la CA local. Al apuntar a Server
sin credenciales, la API no emitió una sesión de carrito.

El ensayo HTTP con PostgreSQL desechable y Fintoc simulado recuperó
la sesión de un alta con respuesta perdida por GET. Obtuvo un único 303 remoto entre dos aperturas simultáneas. Rechazó la sesión
invitada ajena y confirmó un pedido, una captura y un débito de una
unidad por consultas al simulador, sin señales de webhook. La vitrina
probó el 303 de Fintoc y el rechazo de destinos cambiados.

**Resultado oficial del 17 de diciembre de 2026.** La cuenta autorizada
aceptó la clave de prueba desde Server. Edge recorrió el catálogo, el
carrito, el retiro simulado y la confirmación del pedido 1 por CLP 1.790.
El sandbox creó una Checkout Session de modo `test`. El primer intento
de vincularla quedó en revisión porque el destino devuelto
(`test.pay.fintoc.com`) difería del ejemplo de la referencia. Se corrigió
la validación, se recuperó la sesión original por consulta autenticada
contra la referencia y huella del alta, y se abrió una sola vez desde el
navegador original. Fintoc mostró la transferencia de prueba exitosa y
devolvió el navegador al seguimiento privado. Server concilió mediante
consultas al proveedor. La recarga y el detalle mostraron «Pedido
confirmado» y «Pago · Pagado».

| Control | Lectura final |
| --- | --- |
| Sesión y pago Fintoc | Una sesión `finished`, pago `succeeded`, modo `test`, transferencia, CLP 1.790. |
| PostgreSQL `nodia_ecommerce_sandbox` | Un pedido confirmado, una captura, reserva convertida, cero señales de webhook. |
| Stock de avena | 18 durante la reserva y 17 tras conciliar. Un movimiento `checkout_capture` de −1 unidad. Leche y Pan conservaron 24 y 12. |

Se cerró el checkout de prueba tras el ensayo y se conservó el pedido
como evidencia en la instalación aislada. La calificación corresponde
a este Market y a una transferencia en modo `test`.

El 17 de diciembre se completó el retiro simulado del pedido 1 desde
Market con la referencia `PILOTO-RETIRO-001`. La vista mostró **Cerrado**,
**Pagado** y **Retirado**. PostgreSQL confirmó 17 unidades de avena, una
captura y el mismo movimiento de −1 unidad registrado al confirmar el
pago.

El mismo negocio de laboratorio se adoptó como base de pruebas con el
nombre **Market Nodia**. Desde Market se actualizaron el negocio, el
nombre público y el título de Inicio. La revisión 2 sirvió el nombre nuevo
en Inicio, catálogo y ficha por HTTPS. Se conservaron el dominio, los IDs
del negocio y la tienda, las tres fichas y sus precios. El pedido 1
conservó el nombre del vendedor de su compra en el snapshot. La avena
siguió en 17 unidades, con una captura y un único débito de compra. El
catálogo quedó accesible y carrito y checkout devolvieron `404`.

**Posventa oficial del 17 de diciembre de 2026.** En **Market Nodia**
se abrió la devolución comercial del pedido 1, se recibió la avena con
decisión de reintegro y se cerró la devolución. La vista de Productos
mostró 18 unidades. PostgreSQL confirmó un solo movimiento `restock`
de +1 unidad y conservó el débito de compra original.

Market admitió el reembolso total de CLP 1.790, vinculado a la
devolución. El operador ejecutó el consumidor de reembolsos sólo para
el pedido del piloto. Server conservó el origen de retorno de la
sesión alojada al verificar el pago y comprobó el reembolso mediante
`GET /v1/refunds/{id}`. El recurso remoto correspondió al pago de
transferencia original, en modo `test`, por CLP 1.790 y estado
`succeeded`. Market mostró **Reembolsado** en la cabecera y **Confirmado**
en Posventa. PostgreSQL conserva un reembolso y un asiento por el mismo
importe. El alcance oficial de esta ronda corresponde al reembolso total
por transferencia del pedido 1.
[Pruebas de reembolso de Fintoc](https://docs.fintoc.com/guides/payments/payment-initiation-test-your-integration#test-refunds).

**Cancelación antes del pago, 17 de diciembre de 2026.** El pedido 2
reservó una avena de CLP 1.790 con stock físico de 18. Desde Posventa de
Market se solicitó la cancelación y el pedido entró en revisión. El
operador cerró en Fintoc la sesión de prueba vinculada, que seguía en
`created` y jamás se había abierto. Un GET autenticado devolvió
`expired` y `payment_resource=null`. El consumidor concilió el intento;
Market mostró **Cancelado** y **Vencido**. PostgreSQL confirmó reserva
`released`, carrito `open` y cero capturas, reembolsos o movimientos de
stock para ese pedido. Productos mostró 18 unidades de avena.
[Vencimiento de sesiones en Fintoc](https://docs.fintoc.com/api/payments-api/checkout-sessions/checkout-sessions-expire).

**Cancelación después del pago, 17 de diciembre de 2026.** El pedido 3
compró una avena por CLP 1.790 mediante transferencia en el sandbox
oficial. Server confirmó la captura y convirtió la reserva. Market mostró
**Confirmado** y **Pagado**, con 17 unidades disponibles. Antes de iniciar
la preparación, se solicitó la cancelación desde Posventa, se recibió la
unidad con reintegro y se confirmó el reembolso total vinculado a esa
devolución. Un GET autenticado de Fintoc comprobó `succeeded`, modo
`test`, CLP 1.790 y el vínculo al pago original. El cierre de la devolución
completó la cancelación. Market mostró **Cancelado**, **Reembolsado** y
**Confirmado** en el reembolso. Productos y PostgreSQL confirmaron 18
unidades. El pedido conserva exactamente una captura, un reembolso, un
débito de −1 y un reintegro de +1.

**Devolución parcial después del retiro, 17 de diciembre de 2026.** El
pedido 4 compró dos avenas por CLP 3.580 en el sandbox oficial de Fintoc.
La captura descontó ambas unidades, de 18 a 16. Tras confirmar el
retiro simulado en Market, se recibió y reintegró una unidad mediante
una devolución comercial. Posventa confirmó un único reembolso de
CLP 1.790 vinculado a esa devolución. La consulta autenticada a Fintoc
devolvió HTTP 200, `succeeded`, modo `test` y el vínculo al pago
original. Market mostró el pedido **Cerrado** y **Retirado**, con
**Reembolso parcial** y la devolución cerrada. Productos mostró 17
unidades de avena. PostgreSQL confirmó una captura, un único reembolso,
un débito de −2 y un reintegro de +1.

**Segunda devolución del pedido 4, 17 de diciembre de 2026.** Market
recibió y reintegró la avena restante mediante una segunda devolución
comercial y confirmó otro reembolso de CLP 1.790. Sendos GET autenticados
devolvieron HTTP 200, `succeeded` y modo `test` para dos reembolsos
distintos vinculados al mismo pago de CLP 3.580. Posventa mostró
**Reembolsado**, ambos reembolsos confirmados y las dos devoluciones
cerradas. Productos mostró 18 unidades de avena. PostgreSQL confirmó
una captura de CLP 3.580, dos anotaciones de reembolso de CLP 1.790,
un débito de −2 y dos reintegros de +1.

**Límite de posventa del pedido 4, 17 de diciembre de 2026.** Con las dos
avenas devueltas y reembolsadas, al actualizar el pedido Market dejó
de ofrecer **Abrir devolución** y **Cotizar reembolso**. Una prueba
transaccional de Server sobre ese pedido rechazó una unidad adicional
con los conflictos 409 `RETURN_LIMIT_EXCEEDED` y
`REFUND_LIMIT_EXCEEDED`. No se confirmó una solicitud ni se contactó
a Fintoc. El pedido siguió **Reembolsado** y Productos mostró 18 unidades.
PostgreSQL conservó dos devoluciones, dos cotizaciones, dos reembolsos
por CLP 3.580 y los tres movimientos de inventario previos.

**Devolución sin reintegro, 17 de diciembre de 2026.** El pedido 5
compró una avena por CLP 1.790 en el sandbox oficial de Fintoc. La
captura dejó el stock en 17, desde 18. Tras el retiro simulado, Market
recibió la unidad con la disposición **Dar de baja** y confirmó el
reembolso de CLP 1.790 vinculado a la devolución. Un GET autenticado
a Fintoc devolvió HTTP 200, `succeeded`, modo `test` y el vínculo al
pago original. Posventa mostró el pedido **Reembolsado**, la devolución
cerrada, una unidad dada de baja y cero reintegradas. Productos mostró
17 unidades. PostgreSQL confirmó que el único movimiento de inventario
del pedido fue el débito de la compra.

**Devolución mixta, 17 de diciembre de 2026.** El pedido 6 compró dos
avenas por CLP 3.580 en el sandbox de Fintoc. La captura dejó el stock
en 15, desde 17. Tras el retiro simulado, Market registró una sola
devolución comercial con dos recepciones. Una unidad se reintegró
y la otra se dio de baja. Posventa mostró **Reembolsado**, el reembolso
de ambas unidades por CLP 3.580 confirmado y la devolución cerrada.
Fintoc devolvió HTTP 200, `succeeded` y modo `test` al consultar
el reembolso vinculado al pago original. Productos mostró 16 unidades.
PostgreSQL confirmó una captura, un reembolso, un débito de −2 y un
reintegro de +1.

**Abandono y rechazo, 17 de diciembre de 2026.** En el pedido 7 se cerró
el navegador desde la pasarela alojada antes de iniciar el pago. Fintoc
devolvió `expired` sin recurso de pago tras el vencimiento programado.
Market mostró **Cancelado** y **Vencido**. Inventario mostró 16 avenas,
cero reservadas y 16 disponibles. No hubo captura ni movimiento.

En el pedido 8 la pasarela de prueba mostró el rechazo de la cuenta
BCI prevista para ese escenario y ofreció reintentar. La consulta
autenticada de Checkout Session y Payment Intent siguió devolviendo
`in_progress` después de la fecha de expiración de la sesión. En la
siguiente consulta programada, Fintoc entregó sesión `finished` y pago
`failed`. Market mostró **Cancelado** y **Rechazado**, con 24 leches
registradas, cero reservadas y 24 disponibles. La reserva local
venció sin captura ni movimiento.
[Escenarios de prueba de Fintoc](https://docs.fintoc.com/guides/payments/payment-initiation-test-your-integration#test-special-values).

**Posventa por SKU y última unidad, 17 de diciembre de 2026.** El pedido
9 compró una avena y un pan por CLP 3.980 en el sandbox de Fintoc.
Productos mostró avena 15 y pan 11 tras la captura. Después del retiro
simulado, se devolvió y reintegró solo la avena. Market mostró
**Reembolso parcial** confirmado por CLP 1.790 y la devolución cerrada.
Fintoc confirmó el abono en modo `test` sobre el pago original. Market
mostró avena 16 y pan 11.

Para la prueba de última unidad se ajustó temporalmente el saldo de pan
de 11 a 1 desde Productos. Dos compradores con sesiones independientes
cotizaron y enviaron la confirmación en paralelo. Uno vio el aviso de
falta de disponibilidad. PostgreSQL confirmó dos carritos cotizados,
un único pedido de prueba (10) y una reserva. Inventario mostró saldo
1, reservado 1 y disponible 0. Se canceló el pedido sin abrir
su pasarela, Fintoc confirmó el vencimiento de su sesión y Market
mostró saldo 1, reservado 0 y disponible 1. Se restauró el saldo de
pan a 11. El pedido 10 no registró captura ni movimiento de inventario.

**Lote de catálogo de prueba, 17 de diciembre de 2026.** En el mismo
Market Nodia se crearon seis SKUs por el importador de Productos. Los
códigos tienen el prefijo `PRUEBA-MN-` y los nombres muestran
**[PRUEBA]**. Los costos y saldos iniciales son simulados. Las seis
fichas se guardaron desde el editor de Ecommerce como **Borrador**,
cada una vinculada a su SKU. PostgreSQL confirmó que ninguna tenía
una revisión publicada. Las seis rutas de ficha devolvieron 404 por
HTTPS y el catálogo siguió mostrando las tres publicaciones del piloto.

**Fallo observado en transferencia de catálogo.** Con el formato
**Catálogo Nodia** y el alias `market-nodia-prueba-202612`, la acción
**Preparar revisión** devolvió un error genérico. Al elegir
**Recuperar guardado**, Market mostró el error de verificación de carga.
La primera importación pasó de
`validating` a `failed` con `IMPORT_SOURCE_UNAVAILABLE` tras cinco
intentos de validación, sin confirmación de aplicación.

**Corrección y reimportación en el piloto.** El Server de catálogo no
tenía configurado el almacenamiento de objetos. En la composición
aislada, el arranque `.tmp/ecommerce-reference-pilot/start-catalog-storage.ps1`
habilita S3rver en el loopback del contenedor con un volumen dedicado.
Se comprobó escritura, lectura acotada y eliminación de un objeto de
ensayo mediante `StorageService`.

La revisión del CSV original reportó seis conflictos de
slug y SKU existente. La exportación de Market, filtrada a los seis
borradores y reimportada con su identidad Nodia, completó seis grupos.
Se conservaron los identificadores de las seis fichas y sus variantes,
los seis SKU y la versión 1.
El catálogo conservó sus tres publicaciones previas. Las seis fichas
de prueba siguen en borrador, con cero revisiones publicadas, y sus
rutas devuelven 404. [S3rver](https://github.com/jamhall/s3rver).

**Precios en la vista previa privada.** El visor muestra el precio vigente
de las variantes activas y conserva el motivo por el que un SKU no es
elegible para publicación. En el Client local, con la sesión de
`super_admin` del piloto, se abrieron las seis vistas en el navegador
de GPT. Se comprobaron títulos, descripciones y precios unitarios
en CLP. En las seis, Market mostró **Sin publicar** y mantuvo
deshabilitada la acción **Publicar ficha**. PostgreSQL confirmó la
versión 1, sin publicación vigente y con `is_publish` desactivado
en los seis SKUs. La vitrina no incluyó los borradores y sus seis
rutas devolvieron 404 por HTTPS.

**Ronda repetible antes del catálogo real.** Sobre la rama del piloto en
`de5fe251d` más los cambios locales, se construyeron Server y vitrina
con Node 24.22.2. El auxiliar local `.tmp/ecommerce-reference-pilot/qa-loop.ps1`
ejecuta los casos en orden, conserva log y resultado por caso y compara
el estado de Market Nodia al inicio y al cierre.

1. **Medios y variantes.** Galería, portada, texto alternativo, autoridad,
   stock agotado, ofertas y variantes sobre fichas de PostgreSQL descartable.
2. **CSV.** Grupos válidos e inválidos, aplicación parcial, recuperación
   y conflictos de identidad mediante la integración HTTP descartable.
3. **Vitrina.** Catálogo, búsqueda, colecciones y filtros, publicación por
   revisión, retiro con caché caliente y revocación de la entrega de medios.
   Las escrituras de prueba pasan por las dos tiendas descartables.
4. **Operación.** Conciliación y recuperación con proveedores simulados.
5. **Market Nodia.** Comprobaciones HTTPS del piloto y equivalencia de sus
   datos al inicio y al cierre. En el navegador de GPT se comprobó el
   visor privado a 390 y 1280 px, el cierre con Escape y el retorno del foco.
   El selector de Pedidos interceptaba el primer clic mientras se animaba
   su cierre. Se corrigió la capa que capturaba el puntero. En el navegador
   de GPT, **Aplicar filtros** respondió con un clic en los estados
   **Cerrado** y **Cancelado**, con cinco pedidos en cada caso. Al volver
   del pedido 9 se conservaron el filtro **Cerrado** y el foco en su fila.
   En móvil a 390 px, un clic devolvió las cinco tarjetas de pedidos
   cerrados. Market conservó el filtro y devolvió el foco a la tarjeta.

Las ocho integraciones pasaron en las dos rondas iniciales y volvieron a
pasar al corregir el filtro. La última ronda reutilizó los builds de Server
y vitrina, pasó las 72 pruebas de Client de Ecommerce y limpió sus
contenedores. El piloto conservó seis borradores sin publicar, diez pedidos
y cero reservas activas. Los saldos de Avena, Leche y Pan fueron 16, 24 y 11. Las seis
rutas de borrador respondieron 404 y la vitrina mantuvo tres publicaciones.

Queda seleccionar el lote comercial y revisar en privado sus precios,
textos, categorías y medios con el responsable del comercio. Antes de la
salida pública, repetir el retiro en el mecanismo de entrega del dominio
estable, incluidas las revisiones históricas alcanzables. La activación
de ventas requiere cerrar el perfil operativo del comercio.
[Confirmaciones del comercio](storefront-pilot-profile.md#confirmaciones-del-comercio) ·
[Preactivación](../../../QA/nodiaEcommerce.md#preactivación-del-catálogo--ec-f1-21).

**Publicación y retiro en Market Nodia, 17 de diciembre de 2026.**
Con una sola sesión `super_admin` se creó un SKU descartable y su ficha
`qa-publicacion-retiro-20261217`, con portada sintética y un precio de
CLP 990. El navegador de GPT confirmó HTTP `404` antes de publicar y
`200` para la misma ficha en la revisión pública 1. La ficha apareció en
Productos y en el sitemap. La portada se cargó con su texto alternativo.

Tras confirmar **Retirar publicación**, la misma URL volvió a responder
`404` en el navegador y salió del catálogo y del sitemap. Una lectura
directa al origen HTTPS con la CA del laboratorio confirmó también
`404` para el derivado anterior de la portada. El navegador usó un
acceso temporal de solo lectura al mismo origen HTTPS porque no
resolvía el DNS privado.

Se archivó la ficha descartable con una única revisión en el historial.
Se desmarcó la publicación del SKU de prueba y quedó inactivo.
PostgreSQL confirmó que los seis borradores conservaron sus
identidades, versiones, estado de publicación y saldos.
Las tres publicaciones originales siguieron disponibles, con diez
pedidos en Market y cero reservas activas.

**Preparación del primer lote comercial, 17 de diciembre de 2026.**
El dueño eligió las seis fichas existentes como base del catálogo de
Market Nodia y confirmó retiro y despacho. Se revisaron los seis precios en
la vista previa privada del navegador de GPT. Las fichas conservan
versión 1 y estado sin publicar. Las seis tienen descripción y carecen de
portada y categorías. Los costos y saldos cargados corresponden a la
muestra de prueba. Quedan por validar precio comercial, saldo, costos,
categorías y medios autorizados.

En la lectura pública, `ecommerce.nodia-tools.cv` conservó el mismo
SHA-256 de Inicio de la captura de Almacén Naranjo. Inicio, Productos
y sitemap respondieron `200` con `noindex`. El canónico y el sitemap
todavía usan el host de Pages. Carrito y checkout respondieron `404`.
Los dos hosts históricos retirados respondieron `404`. Pasaron las
20 pruebas del mecanismo de entrega estable. El preflight autenticado
se detuvo por falta de credenciales de lectura de Pages.

Las integraciones de carrito, pedidos, comunicaciones y conciliación
pasaron en PostgreSQL descartable. Sus datos sintéticos cubren retiro,
despacho, avisos, comprobantes y conciliación. La revisión 2 de entrega
en Market Nodia tiene un punto de retiro de prueba y cero zonas de
despacho. Configurar los datos aprobados del comercio antes de abrir
ventas.

**Categorías del lote candidato.** Desde Market se crearon cuatro
categorías activas y se guardaron seis asignaciones por SKU. Arroz y
spaghetti quedaron en **Arroz y pastas**. Lentejas y porotos quedaron en
**Legumbres**. Aceite quedó en **Aceites** y atún en **Conservas**.
PostgreSQL confirmó los mismos precios y saldos de prueba y las seis
fichas en la versión 1 sin publicación. Por HTTPS, las fichas
devolvieron `404`. Las cuatro categorías abrieron vacías y quedaron
fuera del sitemap. Las tres publicaciones originales siguieron
disponibles y las compras continuaron cerradas.

Tras cerrar el selector múltiple con Escape, el primer clic en
**Guardar** se perdió una vez. La asignación se confirmó al repetir
el clic. En las cinco siguientes, el guardado completó esperando el
cierre del selector. La vitrina devolvió un `503` transitorio en el
chequeo posterior a las lecturas en paralelo. El reintento secuencial
confirmó el catálogo y las tres fichas con HTTP `200`.

**Portadas de prueba del lote candidato.** Desde **Medios y publicación**
se cargó una portada distinta por ficha, rotulada **Imagen de prueba**,
con dimensiones de 960 × 720 px y su texto alternativo. Se abrieron
los seis visores privados en el navegador de GPT. En cada uno cargó
la imagen completa y se comprobaron título, descripción y precio
vigente. A 390 px se verificó el encuadre de la portada de atún.

PostgreSQL confirmó una portada lista en posición 1 por ficha y la
versión 2 del borrador. Los precios, saldos, categorías y estados de
publicación conservaron sus valores. Las seis fichas devolvieron
`404` por HTTPS y no aparecieron en catálogo ni sitemap. Las tres
publicaciones originales siguieron disponibles y carrito y checkout
devolvieron `404`.

**Retiro en tienda para la primera etapa.** El dueño eligió empezar
con retiro en tienda y postergar el despacho hasta evaluar proveedores.
PostgreSQL confirmó que la revisión 2 de entrega del sandbox tiene
retiro de prueba gratuito de 10:00 a 17:00, plazo de un día y cero
zonas de despacho. Los seis borradores permanecen sin publicar.
Quedan por confirmar la dirección, el horario y el plazo de
preparación del punto de retiro del negocio.

**Verificación de retiro como única opción.** Se guardó la dirección
simulada **Calle Sandbox 100, Santiago** en la revisión 4 de entrega.
Se conservaron el retiro gratuito, el horario de 10:00 a 17:00, un día
hábil de preparación y cero zonas de despacho.

En un navegador de prueba, **Buscar opciones** mostró un único control
de retiro a CLP 0. Se probó con región y comuna vacías y con los códigos
sintéticos R1 y C1. Con los códigos, Market mostró que no había envíos
a esa comuna. En ambos casos el selector mostró la dirección simulada y
el horario. La revisión del pedido creó una cotización HTTP `201` sin
confirmación de compra ni apertura de Fintoc. Se vació el carrito de la
verificación final. Un carrito de un intento previo quedó abierto hasta
su vencimiento, con una unidad en el carrito y cero reservas.

Se restauró la composición de catálogo. PostgreSQL conservó diez
pedidos, diez intentos de pago, dieciocho movimientos, cero reservas
activas y seis fichas de prueba sin publicar. La vitrina volvió a
responder `200` y carrito y checkout volvieron a `404`. El arranque del
Server de checkout necesitó más tiempo que el plazo inicial.

**Aviso Listo para retirar.** La comprobación en el buzón simulado
reprodujo que el aviso omitía la dirección y la ventana de retiro.
La nueva plantilla toma ambos datos de la copia verificada del pedido.
El enlace de seguimiento se conserva en los pedidos históricos cuya
copia no se puede verificar.

Con un pedido simulado de pan en PostgreSQL descartable y pago
Fintoc simulado, Server pasó el retiro a **Listo para retirar** y
procesó el aviso una vez. En el buzón en memoria se verificaron
**Calle Sandbox 100, Santiago**, **10:00–17:00**, la zona horaria del
pedido y el enlace de seguimiento. La suite verificó la entrega
simulada y el cierre del retiro. Pasaron la compilación, las 254
pruebas de Ecommerce y la integración de comunicaciones.

Market Nodia conservó seis borradores en versión 2 sin publicar,
diez pedidos y cero reservas activas. El ensayo usó una base
descartable, un simulador de pagos y un buzón en memoria.

**Entrega SMTP y enlace de retiro.** En una tienda descartable con el
nombre Market Nodia y el mismo punto de retiro, PostgreSQL aislado y
Fintoc simulado, el pedido de ensayo #1 llegó a **Listo para retirar**.
El trabajador de avisos envió una copia del aviso por SMTP autenticado
a un Mailpit local. El destinatario autorizado fue qa@naranjo.invalid
y el remitente de prueba fue pedidos@market-nodia.invalid. Se verificaron
el remitente y la dirección de respuesta en el correo recibido. Mailpit
rechazó credenciales incorrectas y destinatarios fuera de la lista.
El historial de Market registró la entrega al observar el mensaje en
el buzón.

El aviso recibido mostró **Calle Sandbox 100, Santiago** y la ventana
**10:00–17:00** de Santiago. En un perfil de navegador limpio, el enlace
recibido abrió el pedido por su identificador exacto y mostró **Listo para
retirar**. Un segundo perfil recibió HTTP 404 al intentar reutilizarlo.
Se eliminaron el buzón y la base descartable. El Market del piloto
conservó diez pedidos, dieciocho movimientos y cero reservas activas.
Las seis fichas siguieron en borrador, versión 2, y sus rutas públicas
respondieron HTTP 404. Queda pendiente validar el remitente y la
entrega en el entorno de pruebas de un proveedor de correo. La composición
del piloto carece de conexión de correo externo y el trabajador actual
restringe las direcciones a .invalid. Para el siguiente ensayo se
requieren proveedor, identidad, buzón y acceso de sandbox autorizados.
El dueño decidió dejar esta prueba externa para el cierre del piloto.

**Boleta y nota de crédito para un retiro.** Con un solo super_admin en el
panel real de Market, una tienda descartable con el nombre Market Nodia y
pago de Fintoc simulado, se registró la boleta de ensayo folio **2701** en
Documentos fiscales del pedido **#1**. Se confirmó el retiro de una unidad
de pan, se recibió su devolución con reintegro y se confirmó el reembolso
total de **CLP 2.290**. Luego se registró la nota de crédito de ensayo
folio **2702** por el mismo importe.

Al recargar Market, los dos folios mostraron **Documentado** y evidencia
verificada en laboratorio. La nota identificó la boleta original y el
reembolso exactos. PostgreSQL confirmó un pedido, un reembolso y un
reintegro de una unidad. Se retiró la base descartable. El Market del
piloto conservó diez pedidos, dieciocho movimientos, cero reservas activas
y las seis fichas sin publicar. Sus seis rutas públicas devolvieron 404.

**Conciliación del retiro.** Se repitió el caso del pedido #1 en una base
descartable, con un solo super_admin en Market. El simulador de Fintoc
aportó las referencias e importes del cobro y del reembolso total. Se
normalizaron en un extracto de dos filas con el formato de ensayo lab-v1
y se cargó en **Conciliación → Liquidaciones**.

Market mostró la liquidación **Aplicada** y las filas **Cobro** y
**Reembolso** como **Coincide**, cada una por **CLP 2.290**. Los netos
fueron CLP +2.290 y CLP −2.290, con saldo neto CLP 0, sin comisiones ni
retenciones en este ensayo. La liquidación mantuvo dos coincidencias,
cero diferencias y cero movimientos sin fila al reabrirla. PostgreSQL
vinculó ambas filas al mismo pedido y conservó un cobro y un reembolso.
Se cerró el laboratorio descartable. Las seis fichas del Market piloto
conservaron el estado de borrador y sus rutas públicas devolvieron 404.
En escritorio de 1.440 px, algunas celdas de la tabla parten palabras
como Coincide. Los importes y los estados se pudieron comprobar.

**Diferencia de CLP 1 en el extracto.** Se repitió el retiro de CLP 2.290
en un laboratorio descartable con Fintoc simulado. Al importar desde
**Conciliación → Liquidaciones**, la fila de cobro del extracto lab-v1
informó CLP 2.291. La fila de reembolso conservó CLP 2.290. Market mostró
la liquidación **Aplicada con diferencias**, con una coincidencia y una
diferencia de importe.

Desde el detalle de la liquidación se abrió el único caso, vinculado al
cobro del pedido de ensayo #1. En Market figuró **Abierta**, con importe
local esperado de CLP 2.290 e importe observado de CLP 2.291. El reembolso
mostró **Coincide**. Los registros de cobro y reembolso antes y después
de la importación conservaron CLP 2.290 cada uno, y el pedido siguió
reembolsado. El caso quedó sin resolución al cerrar la base descartable.
Las seis fichas del Market piloto siguieron en borrador y sus rutas
públicas devolvieron 404.

**Cierre de la diferencia de CLP 1.** Se recreó el caso en un laboratorio
descartable de Market con Fintoc simulado. Desde **Revisar diferencia** se
registró una **resolución externa** con el motivo del descuadre introducido
en el extracto y la referencia de evidencia de ensayo
**LAB-FINTOC-CLP1-FF4250E2**.

Tras recargar Market y volver al caso, el estado mostró **Resuelta**.
La última decisión conservó el motivo y la referencia de evidencia.
PostgreSQL confirmó una decisión vinculada al super_admin del ensayo.
El detalle conservó CLP 2.290 como importe local y CLP 2.291 como importe
del extracto. Los registros de cobro y reembolso siguieron en CLP 2.290
cada uno. Se eliminó la base descartable. El Market piloto conservó sus
seis fichas en borrador y sus rutas públicas devolvieron 404.

**Exportación del informe financiero.** En Market se recreó el pedido de
retiro #1 y el cierre de su diferencia de CLP 1 en laboratorio. Desde
Informes se descargaron dos CSV nativos para el 17 de diciembre de 2026
en America/Santiago. La vista por movimiento de pago registró un cobro
web y un reembolso web por CLP 2.290 cada uno. La vista por contabilización
del extracto conservó el cobro informado de CLP 2.291 con estado
amount_mismatch, el reembolso de CLP 2.290 conciliado y el neto informado
de CLP 1. El caso seguía resuelto.

Se verificaron las filas de ambos CSV descargados en el navegador.
Se eliminaron la tienda y la base descartables. El Market piloto
conservó los seis borradores sin publicar y sus rutas devolvieron 404.

#### Legibilidad de la tabla de conciliación

El 18 de diciembre de 2026, el navegador de GPT mostró el extracto de
dos filas en Market, con Nest y PostgreSQL descartable y Fintoc simulado.
A 1.440 px, «Fila», «Movimiento», «Contabilización», «Reembolso» y
«Coincide» se renderizaron completos en una línea cada uno. A 768 px,
la región de la tabla conservó el foco y se desplazó horizontalmente
con el teclado. El documento no desbordó el ancho disponible.

A 390 y 320 px, las dos tarjetas quedaron dentro del ancho de la
pantalla. A 390 px, «Contabilización», «Reembolso» y «Coincide» se
leyeron completos. Se retiró la base descartable y se confirmó que
las seis fichas del Market piloto siguieron en borrador con HTTP 404
en sus rutas públicas.

El cambio sólo afecta la presentación de Client. Las fichas de
conocimiento de NodiaAI conservan sus contratos y conceptos.
[Registro del fallo](../../../../ERRORES.md#rel-020--palabras-partidas-en-la-tabla-financiera-de-market) ·
[Caso de QA](../../../QA/nodiaEcommerce.md#ec-f1-18--panel-de-pedidos-y-operación).

#### Guardado de categorías al cerrar el selector

El 18 de diciembre de 2026, el navegador de GPT reprodujo en el borrador
de atún que el Popover cerrado con Escape interceptaba el primer clic
en Guardar. Con la búsqueda Aceites también se reprodujo el bloqueo
temporal del botón al reiniciar el texto. Se corrigieron ambos casos en
Client y se cubrieron con regresiones que fallaron antes de cada cambio.

Con el selector filtrado, Escape devolvió el foco a Categorías de la
tienda. Un clic inmediato guardó Aceites junto a Conservas y, al abrir
de nuevo el formulario, ambas categorías seguían guardadas. Se quitó
Aceites sin aplicar una búsqueda y se guardó de nuevo con un solo clic
tras Escape. El borrador recuperó su categoría Conservas. Market y
PostgreSQL confirmaron que las seis fichas seguían en borrador, versión 2,
y sus rutas públicas devolvieron HTTP 404.

Pasaron 21 pruebas dirigidas, el chequeo de tipos y lint de los archivos
modificados. Los contratos de asignación y las operaciones descritas en
las fichas de conocimiento de NodiaAI se aplican al flujo corregido.
[Registro del fallo](../../../../ERRORES.md#rel-021--guardar-categorías-pierde-el-primer-clic-después-de-escape) ·
[Caso de QA](../../../QA/Negocios.md#ecommerce-en-market).

#### Tecleo continuo en la búsqueda de categorías

El 18 de diciembre de 2026, el navegador de GPT reprodujo que sólo se
registraba la primera letra de «Aceites». El campo perdía el foco al
arrancar la carga. Con el ajuste en Client, se escribieron «Ac» y las
letras restantes durante la carga sin perder el foco. Las opciones
pendientes estaban deshabilitadas. Al terminar, apareció sólo Aceites.
Al sustituir la consulta por «Legumbres», apareció sólo Legumbres.

Una regresión mantuvo una consulta pendiente, comprobó que se pudiera
seguir escribiendo y verificó el guardado tras Escape. Las seis fichas
continuaron sin publicar y el atún conservó su categoría Conservas.
El ajuste es de interacción de Client. Los contratos de asignación y
las operaciones descritas en las fichas de NodiaAI siguen vigentes.
[Registro del fallo](../../../../ERRORES.md#rel-022--la-carga-de-categorías-interrumpe-el-tecleo) ·
[Caso de QA](../../../QA/Negocios.md#ecommerce-en-market).

#### Asignación de categorías en vista móvil

El 18 de diciembre de 2026, desde el navegador de GPT a 390 × 844 px se
abrió el borrador del atún por Market → Productos. Después de escribir
Aceites, se eligió el resultado, se cerró el selector tocando fuera y se
confirmó con una pulsación de Guardar. Market mostró la confirmación.
Al recargar el producto y reabrir el editor aparecieron Aceites y
Conservas. Se retiró la asignación temporal y se guardó sólo Conservas.

El formulario cupo en el ancho disponible. Las seis tarjetas de prueba
de Publicaciones conservaron el estado Borrador. La lectura de la base
confirmó la categoría original del atún y las seis rutas públicas
devolvieron HTTP 404. [Caso de QA](../../../QA/Negocios.md#ecommerce-en-market).

#### Revisión privada del lote y configuración de horarios

Se abrieron las seis vistas privadas en el navegador de GPT. Cada ficha
mostró su descripción, el precio de prueba y una portada sintética de
960 px que cargó con su texto alternativo. PostgreSQL confirmó que los
seis SKU conservaron sus categorías, precios y stocks simulados. Las
seis fichas siguieron en borrador, versión 2.

La revisión activa de entrega del sandbox conserva **Calle Sandbox 100,
Santiago**, retiro de **10:00 a 17:00**, un día hábil de preparación y
cero zonas de despacho. En **Ecommerce → Contenido → Contacto** se
comprobó el campo **Horario de atención**, que forma parte del borrador
de contenido de la vitrina. El contrato de Server admite la ventana de
retiro y la ventana de entrega por zona de despacho. El panel de
Market todavía carece de un editor para esos datos de checkout.

El dueño pidió que Market pueda activar el despacho y configurar los
horarios de retiro, despacho y atención. Queda por precisar si el
horario de despacho corresponde a la entrega al cliente, al traspaso
al transportista o a ambos. Quedan por confirmar los valores de la
operación comercial.

#### Pantalla Entrega y horarios por zona

El 18 de diciembre de 2026, **Market → Ecommerce → Entrega** se probó
con el navegador de GPT, un super_admin y PostgreSQL descartable. La
pantalla permite gestionar el retiro y el despacho por zonas, con
ubicación, calendario de fechas hábiles, tarifas y plazos. Cada zona
puede guardar un horario de traspaso al transportista independiente
de la ventana prometida al cliente.

El sandbox partió ofreciendo sólo retiro de **10:00 a 17:00**. Se
agregó la zona sintética R1/C1 con despacho de **14:00 a 18:00**,
traspaso al transportista de **09:00 a 11:00** y tarifa **CLP 1.490**.
Un término de traspaso anterior al inicio se rechazó en el formulario.
Guardar el borrador conservó ambos horarios al recargar y el checkout
siguió ofreciendo sólo retiro. Aplicar la configuración habilitó ambos
métodos para el destino cubierto. Un destino fuera de zona conservó
sólo retiro. La cotización de despacho mostró la ventana de entrega y
la tarifa, y omitió el horario de traspaso. El formulario cupo a 390 px.

Pasaron las pruebas focalizadas de Client y Server, la integración
HTTP de carrito y la compilación de ambos. En el Market piloto quedó
disponible la pantalla Entrega con la configuración de retiro existente.
Las seis fichas de prueba siguieron sin publicar y sus rutas públicas
devolvieron HTTP 404. [Contrato de entrega](shared-runtime.md#configurar-entrega-fiscalización-y-conectores-para-f1-10-a-f1-17) ·
[QA de carrito y entrega](../../../QA/nodiaEcommerce.md#carrito-y-cotización--ec-f1-10).

#### Borrador de despacho para Market Nodia

El 18 de diciembre de 2026 se guardaron dos zonas de prueba de la Región
Metropolitana en **Market Nodia → Ecommerce → Entrega**, en el mismo
sandbox del piloto. Se usaron los códigos de comuna del INE.
[Catálogo BIDAT de códigos de comunas](https://bidat.gob.cl/details/ficha/dato/codigos-comunas-2/catalogo-datos).

| Comunas | Tarifa de prueba | Plazo hábil | Entrega al cliente | Traspaso al transportista |
| --- | ---: | --- | --- | --- |
| Santiago (13101) y Providencia (13123) | CLP 1.490 | 1 a 2 días | 14:00–18:00 | 09:00–11:00 |
| Ñuñoa (13120) y Las Condes (13114) | CLP 2.490 | 2 a 3 días | 15:00–19:00 | 10:00–12:00 |

El navegador confirmó los valores al recargar el borrador. PostgreSQL
registró la versión de edición 5 con dos zonas y conservó aplicada la
revisión 4, que ofrece retiro de **10:00 a 17:00** y contiene cero zonas
de despacho. Las seis fichas de prueba conservaron la versión 2 en
borrador y sus rutas públicas devolvieron HTTP 404.

#### Cotizaciones de las comunas del borrador

El 18 de diciembre de 2026 se copió el borrador de Entrega versión 5 de
Market Nodia a PostgreSQL descartable y se aplicó sólo allí. Se usó la
ubicación de inventario del laboratorio. Cada destino se comprobó con
una sesión de carrito y una cotización HTTP de checkout.

| Destino | Opciones ofrecidas | Método cotizado | Tarifa | Ventana | Plazo hábil |
| --- | --- | --- | ---: | --- | --- |
| Santiago | Retiro y despacho | Despacho | CLP 1.490 | 14:00–18:00 | 1 a 2 días |
| Providencia | Retiro y despacho | Despacho | CLP 1.490 | 14:00–18:00 | 1 a 2 días |
| Ñuñoa | Retiro y despacho | Despacho | CLP 2.490 | 15:00–19:00 | 2 a 3 días |
| Las Condes | Retiro y despacho | Despacho | CLP 2.490 | 15:00–19:00 | 2 a 3 días |
| Puente Alto | Sólo retiro | Retiro | CLP 0 | 10:00–17:00 | 1 día |

Checkout devolvió el estado sin cobertura para Puente Alto y mostró la
ventana de entrega al cliente en los despachos cubiertos. El horario
operativo del transportista permaneció en la configuración interna.
Las cinco cotizaciones se verificaron con cero pedidos, intentos de
pago o reservas en la base descartable, que se eliminó al cerrar el
ensayo. El Market piloto conservó el borrador de entrega versión 5,
la revisión vigente 4 con cero zonas de despacho y seis fichas en
borrador cuyas rutas públicas devolvieron HTTP 404.
[Código territorial de Puente Alto](https://bidat.gob.cl/details/ficha/dato/codigos-comunas-1/catalogo-datos).

#### Pedido con despacho y entrega confirmada en laboratorio

El 18 de diciembre de 2026 se repitió el tramo de despacho de
[ECO-OPS-02](../../../QA/nodiaEcommerce.md#ec-f1-18--panel-de-pedidos-y-operación)
con el checkout y Market del worktree del piloto (base `de5fe251d`).
Se aplicó la copia del borrador de Entrega versión 5 únicamente a
PostgreSQL descartable, con la ubicación de inventario del laboratorio.
Se cotizó una unidad de pan para una dirección sintética en Santiago.
El producto costó CLP 2.290 y el despacho CLP 1.490. Checkout ofreció
la ventana de 14:00 a 18:00. El simulador de tarjeta confirmó un cobro
de CLP 3.780 tras la consulta y conciliación del backend.

En el navegador de GPT, una sesión de laboratorio con rol
`super_admin` abrió el pedido #1 desde Pedidos. En Market se inició la
preparación, se registró el despacho con seguimiento
`LAB-DESP-001` y se confirmó la entrega con referencia
`LAB-ENTREGA-001`. Al recargar, Market mostró Cerrado, Pagado y
Entregado. El historial conservó un registro de pago y un evento por
cada transición de entrega. PostgreSQL confirmó una captura, una
reserva convertida y un único débito de inventario de 5 a 4 unidades.

Se cerró el sandbox descartable. En el piloto persistió la revisión
vigente 4 con cero zonas de despacho, el borrador de Entrega versión 5
y 10 pedidos. Los seis productos de prueba quedaron como borradores y
sus rutas públicas devolvieron HTTP 404.

#### Devolución de un pedido despachado y reembolso de la tarifa

El 18 de diciembre de 2026 se probó el tramo de posventa de
[ECO-OPS-03](../../../QA/nodiaEcommerce.md#ec-f1-18--panel-de-pedidos-y-operación)
en otro PostgreSQL descartable con el mismo worktree del piloto
(base `de5fe251d`). El pedido #1 del laboratorio quedó entregado después
de un cobro simulado por CLP 3.780. En el navegador de GPT, una sesión
`super_admin` registró una devolución comercial y recibió una unidad de
pan con disposición Reintegrar a stock.

La primera cotización, vinculada a la devolución, incluyó el producto
por CLP 2.290 y mostró CLP 0 de despacho. Tras la confirmación del
simulador, Market mostró Reembolso parcial. Una segunda cotización,
solicitada mediante Incluir costo de despacho y con las cantidades
vacías, reembolsó sólo la tarifa de CLP 1.490. El simulador confirmó
ambos importes y Market mostró Reembolsado. El cargo original de
CLP 3.780 y la tarifa original conservaron sus valores.

Se cerró la devolución en Market. Al recargar se conservaron una
unidad reintegrada, ambos reembolsos confirmados y sus eventos del
historial. El inventario del laboratorio volvió de 4 a 5 unidades con
un único movimiento de reintegro. El selector de cantidades seguía
mostrando una unidad como seleccionable después del reembolso del
producto. El [ensayo siguiente](#saldo-reembolsable-y-bloqueo-de-un-segundo-reembolso-de-despacho)
verificó el bloqueo de flete y corrigió la disponibilidad.

Se cerró el sandbox. En el piloto el despacho siguió desactivado y
las seis fichas en borrador siguieron devolviendo 404 en la vitrina.

#### Saldo reembolsable y bloqueo de un segundo reembolso de despacho

El 18 de diciembre de 2026 se probaron ECO-RET-03 y el tramo de
cotización de ECO-OPS-03 con una base PostgreSQL descartable, el
Server compilado y Market en el navegador de GPT. Se usaron dos
pedidos entregados y Fintoc simulado.

- Pedido #1. El primer reembolso de despacho quedó confirmado por
  CLP 1.490. Una segunda cotización sólo de despacho con la revisión
  vigente recibió HTTP 409 `REFUND_LIMIT_EXCEEDED`. Los CLP 2.290
  del producto seguían disponibles. La comprobación dejó un solo
  abono remoto de despacho y el inventario en 4 unidades, con el
  movimiento original de la venta. Market ocultó el selector de flete.
- Pedido #2. Después de reembolsar una de dos unidades, Market mostró
  un máximo de una unidad. En la devolución ya asociada a la primera
  unidad no volvió a ofrecer cantidades. El formulario rechazó el
  ingreso de dos unidades. Una vez confirmado el segundo abono de
  producto por CLP 2.290, Market sólo permitió cotizar los CLP 1.490
  de despacho. Se verificó después de recargar.
- El detalle sólo devolvió `refundAvailability` para `refunds:manage`.
  El operador sin `returns:manage` no recibió identificadores de
  devoluciones en esa proyección. La cotización conserva la validación
  del saldo con la revisión vigente.

Se cerró el sandbox. El piloto conservó cero zonas de despacho
activas, 10 pedidos y los seis productos en borrador. Sus seis rutas
públicas devolvieron HTTP 404.

#### Rechazo del reembolso de despacho y liberación de la tarifa

El 18 de diciembre de 2026 se probó el rechazo de un reembolso de
despacho de ECO-RET-05 y su recuperación en Market mediante
ECO-OPS-03. Se usó PostgreSQL descartable, Fintoc simulado, Server
compilado del worktree local (base `de5fe251d`) y una sesión
`super_admin` en el navegador de GPT.

Se solicitó en Market un reembolso de CLP 1.490 sólo por despacho
sobre el pedido #1 entregado, con un cobro original de CLP 3.780.
Mientras Market mostró Pendiente de verificación, la cotización no
ofreció la tarifa. El simulador devolvió el estado `failed` y el
trabajador lo verificó. Tras recargar, el pedido conservó Pagado y
Entregado. Posventa mostró el abono como Fallido y el historial
registró Reembolso fallido. Market volvió a cotizar CLP 1.490 por
despacho. Se canceló esa revisión antes de solicitar otro abono.

Inventario de Market mostró 4 unidades registradas y disponibles de
`pan-500g`, con 0 reservadas. El saldo coincidió con el previo a la
solicitud. PostgreSQL conservó sólo el débito original de la venta y
cero reembolsos confirmados. Se cerró el sandbox. El piloto conservó
cero zonas de despacho activas y los seis productos en borrador.

#### Reintento confirmado del reembolso de despacho

El 18 de diciembre de 2026 se repitió el tramo de reintento de
ECO-RET-05 en otro PostgreSQL descartable. Una sesión `super_admin`
abrió Posventa en el navegador de GPT con Server compilado del
worktree local (base `de5fe251d`). Para el pedido #1 entregado se
solicitó un reembolso de CLP 1.490 sólo por despacho. Fintoc simulado
rechazó la primera solicitud y confirmó la segunda tras una nueva
cotización con la misma tarifa.

Al recargar, Market mostró Reembolso parcial, un intento Fallido y
un único reembolso Confirmado de CLP 1.490. El historial registró ambos
resultados. El formulario dejó de ofrecer la tarifa y conservó
disponible el producto. En el simulador y en PostgreSQL, el cobro
original de CLP 3.780 quedó registrado con un único abono confirmado y
CLP 2.290 reembolsables. Inventario mostró 4 unidades disponibles de
`pan-500g` y 0 reservadas. El historial de stock sólo tuvo el débito
original de la venta.

Se cerró el sandbox. En el piloto permanecieron cero zonas de
despacho activas y seis fichas en borrador con HTTP 404 en la vitrina.

#### Conciliación del reintento de reembolso de despacho

El 18 de diciembre de 2026 se probó la conciliación del reintento
de despacho con PostgreSQL descartable, Server compilado del
worktree local (base `de5fe251d`) y Fintoc simulado. Se reconstruyó
el pedido entregado con una captura de CLP 3.780, una solicitud de
reembolso de despacho fallida y otra confirmada de CLP 1.490.

Una sesión `super_admin` importó desde Market en el navegador de
GPT un extracto `lab-v1` con las referencias de la captura y del
único reembolso confirmado. Ambos movimientos coincidieron con el
pedido, con cero diferencias. El informe por creación del pedido
mostró un cobro de CLP 3.780, un reembolso confirmado de CLP 1.490 y
un neto de CLP 2.290, con comisión y retención cero en el extracto
sintético. La consulta y el CSV por contabilización del extracto
confirmaron el mismo neto y sólo dos filas. El intento fallido no
se contabilizó como abono. El stock del sandbox quedó en 4 unidades.

Se cerró el sandbox. El piloto conservó la revisión vigente sin
zonas de despacho activas y los seis productos en borrador.

#### Conciliación del despacho con comisión

El 18 de diciembre de 2026 se probó el neto de ECO-SET-03 en
PostgreSQL descartable, con Server compilado del worktree del piloto
(base `de5fe251d`) y Fintoc simulado. El caso de despacho conservó
un cobro de CLP 3.780 y un único reembolso confirmado de CLP 1.490.
Se configuró una comisión sintética de CLP 190 en el cobro y
comisión cero en el reembolso. El extracto informó retenciones cero.

Una sesión `super_admin` importó el CSV de ensayo en Conciliación
desde el navegador de GPT. Ambas filas coincidieron y el cobro figuró
con neto de CLP 3.590. Informes mostró CLP 190 en Comisiones y
CLP 2.100 en Neto. El recuento de Comisiones mostró las dos filas con
importe informado, incluida la de comisión cero. El CSV financiero
por contabilización conservó la columna de comisión y ambas filas
conciliadas. El stock del sandbox permaneció en 4 unidades.

Se cerró el sandbox. Market piloto conservó cero zonas de despacho
activas y sus seis productos en borrador.

#### Abono bancario conciliado con el neto del lote de despacho

El 18 de diciembre de 2026 se repitió el caso de abono de ECO-SET-03
en PostgreSQL descartable, con Fintoc simulado y Server compilado del
worktree del piloto (base `de5fe251d`). El lote de ensayo reunió el
cobro de CLP 3.780 con comisión de CLP 190, el reembolso confirmado
de CLP 1.490 y un abono bancario simulado de CLP 2.100.

Una sesión `super_admin` importó el extracto en Market desde el
navegador de GPT. La liquidación quedó aplicada con tres filas que
coincidieron y cero diferencias. La fila de Abono por CLP 2.100
coincidió con el lote. En Informes, por contabilización del extracto,
Market mostró Neto de CLP 2.100 y un Abono de CLP 2.100 en filas
separadas. El CSV financiero conservó los tres movimientos y la
coincidencia del abono. El stock del sandbox se mantuvo en 4 unidades.

Se cerró el sandbox. En el piloto continuaron cero zonas de despacho
activas y los seis productos en borrador.

#### Diferencia de CLP 1 en el abono bancario del lote de despacho

El 18 de diciembre de 2026 se probó la diferencia de importe de
ECO-SET-04 con PostgreSQL descartable y Fintoc simulado. Se reconstruyó
el lote de despacho con cobro de CLP 3.780, reembolso confirmado de
CLP 1.490 y comisión de CLP 190. El abono informado en el extracto
fue de CLP 2.099.

Una sesión `super_admin` importó el extracto en Market con el
navegador de GPT. La liquidación quedó aplicada con dos coincidencias
y una diferencia. Market abrió un caso `amount_mismatch` para
`ABONO-BANCARIO-DESPACHO`. El detalle mostró CLP 2.100 esperados
y CLP 2.099 observados, sin vincular el abono a un pedido. El caso
quedó abierto hasta el cierre del sandbox.

El informe por contabilización conservó Neto de CLP 2.100 y Abonos
de CLP 2.099. El CSV conservó las tres filas y la diferencia de la
fila del abono. El saldo de stock del sandbox se mantuvo en
4 unidades. El piloto conservó cero zonas de despacho activas
y los seis productos en borrador.

#### Cierre documentado de la diferencia del abono bancario

El 18 de diciembre de 2026 se reprodujo la diferencia de ECO-SET-04
en otro PostgreSQL descartable con Server compilado del worktree del
piloto (base `de5fe251d`) y Fintoc simulado. La importación desde
Market abrió un caso por el abono de CLP 2.099 frente a CLP 2.100
esperados. La liquidación conservó dos coincidencias y una diferencia.

Una sesión `super_admin` cerró el caso en el navegador de GPT con
Registrar resolución externa, documentó el faltante de CLP 1 y
registró la evidencia simulada `LAB-ABONO-CLP1-88265524`. Al recargar,
el detalle mostró Resuelta, ambos importes originales y el motivo y
la referencia en Última decisión registrada. PostgreSQL conservó una
única decisión con la observación de diferencia de importe.

El informe y el CSV conservaron el neto de CLP 2.100 y el abono
observado de CLP 2.099. El cobro siguió en CLP 3.780, el reembolso
confirmado en CLP 1.490 y el stock del sandbox en 4 unidades. Se
cerró el sandbox. El piloto conservó cero zonas de despacho activas
y los seis productos en borrador.

#### Reimportación del mismo extracto con la diferencia resuelta

El 18 de diciembre de 2026 se repitió ECO-SET-02 con el lote de
despacho en otro PostgreSQL descartable, Fintoc simulado y Server
compilado del worktree (base `de5fe251d`). En el navegador de GPT,
una sesión `super_admin` importó el extracto, cerró la diferencia
con la evidencia `LAB-ABONO-CLP1-A04728F2` y volvió a enviar el
mismo CSV a la misma cuenta.

Las dos solicitudes, con claves de idempotencia distintas, devolvieron
HTTP 202 y el mismo identificador de liquidación. La segunda devolvió
el resultado previo, aplicada con diferencias. Market mostró una sola
fila de abono por CLP 2.099. El caso permaneció Resuelto, con
CLP 2.100 esperados, CLP 2.099 observados y la única decisión previa.
El informe por contabilización mostró un Abono de CLP 2.099 y mantuvo
el Neto en CLP 2.100. PostgreSQL conservó una importación, tres filas
del extracto y un solo movimiento de abono. El CSV de Market conservó
esos tres movimientos.

Se cerró el sandbox. El despacho del piloto siguió desactivado y los
seis productos siguieron en borrador.

#### Reimportación del extracto con filas invertidas

El 18 de diciembre de 2026 se probó el tramo de ECO-SET-02 que
reordena las filas del extracto, en PostgreSQL descartable y con
Fintoc simulado. Una sesión `super_admin` importó el lote desde
Market en el navegador de GPT y cerró la diferencia original de
CLP 1. Volvió a importar las mismas tres filas en orden inverso,
sin modificar el contenido de cada fila.

Market generó otra liquidación. El recibo mostró tres filas
duplicadas, cero coincidencias nuevas y cero filas inválidas.
Conciliación registró tres casos abiertos de tipo Duplicado,
uno para el abono, otro para el reembolso y otro para el cobro.
La diferencia original permaneció resuelta con su única decisión.
PostgreSQL conservó sólo los tres movimientos financieros originales.

En el informe por contabilización y en el CSV, el único abono siguió
en CLP 2.099. El informe mantuvo el neto de CLP 2.100. El stock del
sandbox permaneció en 4 unidades. Se cerró el sandbox. El despacho
del piloto siguió apagado y los seis productos quedaron en borrador.

#### Extracto mixto con tres duplicados y un cobro nuevo

El 18 de diciembre de 2026 se probó una segunda importación de
ECO-SET-02 en PostgreSQL descartable con Fintoc simulado. Una sesión
`super_admin` importó el lote base desde Market en el navegador de
GPT. Por contabilización del extracto, el informe mostró Neto de
CLP 2.100 y un único abono por CLP 2.099.

La segunda importación repitió las tres filas del lote base e incluyó
un cobro de retiro de otro lote por CLP 2.290, con comisión cero. El
intervalo del extracto se amplió para incluir el cobro nuevo. Market
marcó como Duplicado el cobro, el reembolso y el abono originales.
La única fila nueva quedó como Coincide. PostgreSQL confirmó un solo
movimiento financiero nuevo en esa importación.

El informe mostró dos cobros por CLP 6.070, un reembolso por CLP 1.490,
comisiones de CLP 190 y Neto de CLP 4.390. Se mantuvo un único abono
de CLP 2.099. El CSV conservó los cuatro movimientos únicos. El stock
del sandbox, tras los dos cobros, se mantuvo en 3 unidades durante
ambas importaciones.

Se cerró el sandbox. El despacho del piloto siguió apagado y los seis
productos siguieron en borrador.

#### Cobro contabilizado al día siguiente

El 18 de diciembre de 2026 se probaron los períodos de ECO-SET-03 y
ECO-SET-05 en PostgreSQL descartable con Fintoc simulado y Server
compilado del worktree del piloto (base `de5fe251d`). Se confirmó
un cobro de retiro por CLP 2.290 el 18 de diciembre y se simuló su
contabilización a las 00:00 del 19 de diciembre en America/Santiago.
El extracto registró el cobro como Coincide, sin diferencias.

Una sesión `super_admin` comparó los dos días en Market desde el
navegador de GPT. Por movimiento de pago, Cobros acreditados mostró
un cobro de CLP 2.290 el día 18 y cero cobros el 19. Por
contabilización del extracto, éste mostró cero cobros el 18 y un
cobro de CLP 2.290 el 19. El límite exclusivo de las 00:00 asignó
el movimiento del extracto al período siguiente. En el CSV por
contabilización, sólo el período del 19 incluyó la fila, con ambas
fechas originales.

Se cerró el sandbox. En el piloto siguió apagado el despacho y los
seis productos permanecieron en borrador.

#### Cierre mensual con pago en diciembre y contabilización en enero

El 18 de diciembre de 2026 se ensayó el corte mensual de ECO-SET-05
en PostgreSQL descartable, con Fintoc simulado y Server compilado del
worktree del piloto (base `de5fe251d`). La prueba fijó la fecha de
registro de un cobro de CLP 2.290 al insertarlo en la base desechable
y restauró el valor por defecto inmediatamente después. La captura
quedó fechada el 31 de diciembre de 2026 a las 23:59:59. El extracto
la contabilizó el 1 de enero de 2027 a las 00:00:00. Las dos horas
corresponden a America/Santiago.

Una sesión `super_admin` importó el extracto en Market desde el
navegador de GPT. El cobro quedó conciliado sin diferencias. Al
comparar diciembre y enero completos, el informe por movimiento de
pago mostró un cobro en diciembre por CLP 2.290 y cero en enero.
Por contabilización del extracto, mostró cero en diciembre y un
cobro en enero por CLP 2.290. El CSV por contabilización incluyó la
fila sólo en enero y conservó las dos fechas.

Se cerró el sandbox. El despacho del piloto siguió apagado y sus seis
productos de prueba permanecieron en borrador.

#### Cobro de diciembre con reembolso confirmado en enero

El 18 de diciembre de 2026 se verificaron los períodos de ECO-SET-03
y ECO-SET-05 con PostgreSQL descartable, Fintoc simulado y el Server
compilado del worktree del piloto (base `de5fe251d`). Se confirmó
un cobro de retiro por CLP 2.290, se solicitó cancelar el pedido y
se confirmó el reembolso total con el simulador. Los registros
financieros de ensayo se fecharon al insertarlos en el sandbox.
El cobro quedó el 31 de diciembre de 2026 a las 23:59:59 y el
reembolso el 1 de enero de 2027 a las 09:00, en America/Santiago.
Los valores por defecto de las columnas se restauraron después
de cada inserción.

Una sesión `super_admin` importó el extracto desde Market en el
navegador de GPT. Ambas filas conciliaron sin diferencias. El
informe por movimiento de pago mostró un cobro de CLP 2.290 y cero
reembolsos en diciembre. En enero mostró un reembolso confirmado de
CLP 2.290 y cero cobros. Por contabilización del extracto, diciembre
tuvo un neto de CLP 2.290 y enero un neto de -CLP 2.290. El CSV
mensual conservó exactamente la fila correspondiente a cada período.

Se cerró el sandbox. El despacho del piloto continuó apagado y los
seis productos siguieron en borrador.

#### Informe por creación del pedido con reembolso en otro mes

El 20 de diciembre de 2026 se actualizó la rama
`codex/ecommerce-reference-market-pilot` a `origin/development`
(`b5204b25d`). Git avanzó la rama y reaplicó los cambios locales del
piloto sin conflictos. Server se compiló con las dependencias del
lockfile actualizado. Pasaron 49 pruebas focalizadas de Server
y 19 de Client.

En un PostgreSQL descartable se recreó el pedido de retiro de
ECO-SET-03 con Fintoc simulado. El cobro de CLP 2.290 quedó fechado
el 31 de diciembre de 2026 y su reembolso confirmado, de igual
importe, el 1 de enero de 2027 en America/Santiago. Market importó
ambas filas y las concilió sin diferencias.

Una sesión `super_admin` generó el informe Por creación del pedido
en el navegador de GPT. Diciembre mostró un pedido, un cobro de
CLP 2.290, un reembolso confirmado de CLP 2.290 y Neto de CLP 0.
Enero mostró cero pedidos. El CSV de diciembre vinculó ambos
movimientos al mismo pedido y conservó sus fechas de origen.

Se cerró el sandbox. El piloto conservó cero zonas activas de
despacho y los seis productos siguieron en borrador. Sus seis
rutas públicas devolvieron HTTP 404.

#### Saldo por creación del pedido tras un reembolso parcial en otro mes

El 21 de diciembre de 2026 se ensayó el escenario parcial de
ECO-SET-03 con PostgreSQL descartable y Fintoc simulado. En el
worktree del piloto (base `b5204b25d`), se confirmó el cobro de
un pedido de retiro de dos unidades por CLP 4.580, fechado el 31 de
diciembre de 2026. El reembolso de una unidad por CLP 2.290 se
confirmó con fecha 1 de enero de 2027, en America/Santiago. Market
aplicó el extracto con dos coincidencias y cero diferencias.

Una sesión `super_admin` generó el informe Por creación del pedido
en el navegador de GPT. Diciembre mostró un pedido, un cobro de
CLP 4.580, un reembolso confirmado de CLP 2.290 y Neto de CLP 2.290.
Enero mostró cero pedidos para ese criterio. El CSV mantuvo ambos
movimientos y sus fechas en el mismo pedido. Fintoc simulado dejó
CLP 2.290 disponibles para otro reembolso.

Se cerró el sandbox. El piloto conservó cero zonas activas de
despacho y los seis productos de prueba permanecieron en borrador.

#### Cierre financiero con dos reembolsos en enero

El 21 de diciembre de 2026 se encadenaron cuatro verificaciones de
ECO-RET-03, ECO-SET-02, ECO-SET-03 y ECO-SET-05 en PostgreSQL descartable
con Fintoc simulado. El pedido de retiro #1 del laboratorio tuvo un cobro
de CLP 4.580 el 31 de diciembre de 2026 y dos reembolsos de CLP 2.290 el
1 y el 15 de enero de 2027, en America/Santiago.

1. Market mostró el pago como Reembolsado. El informe de diciembre por
   creación del pedido pasó de Neto CLP 2.290 a Neto CLP 0 tras conciliar
   el segundo reembolso. El pedido siguió en Cancelación en revisión
   con la disposición física de ambas unidades pendiente.
2. La cotización de un tercer reembolso devolvió HTTP 409
   `REFUND_LIMIT_EXCEEDED`. El registro y el simulador conservaron dos
   reembolsos confirmados.
3. La reimportación del segundo archivo reutilizó la misma liquidación.
   Quedaron dos importaciones, tres movimientos y cero diferencias.
4. En el navegador de GPT, una sesión `super_admin` verificó diciembre
   por creación del pedido y enero por movimiento de pago y por
   contabilización. Enero mostró dos reembolsos por CLP 4.580 en total
   y un neto contable de CLP −4.580. El CSV de diciembre conservó los
   tres movimientos conciliados en el mismo pedido. El CSV contable
   de enero conservó dos filas de CLP −2.290.

El stock del artículo de ensayo se mantuvo en tres unidades desde
el cobro hasta el fin del recorrido. Se cerró el sandbox. El piloto
conservó diez pedidos y cero zonas de despacho activas. Los seis
productos siguieron en borrador y sus fichas públicas devolvieron
HTTP 404.

#### Cierre de cancelación con reintegro y baja

El 21 de diciembre de 2026 se recreó el pedido de retiro con dos
reembolsos confirmados en otro PostgreSQL descartable, con Fintoc
simulado. El recorrido cubrió los tramos de recepción, cierre y
repetición de ECO-RET-01, ECO-RET-02 y ECO-RET-05. Una sesión
`super_admin` operó desde Posventa en el navegador de GPT.

1. La primera recepción reintegró una unidad. Market mostró la
   devolución como Recibida parcialmente, conservó Cancelación
   en revisión y mantuvo oculta la acción Cerrar devolución.
2. La segunda recepción registró una baja. Al cerrar la devolución,
   Market mostró el pedido como Cancelado y su pago como Reembolsado.
   El stock pasó de tres a cuatro unidades, con un solo movimiento
   de reintegro. El historial registró dos recepciones y una
   confirmación de cancelación.
3. Con la revisión vigente, la API administrativa rechazó repetir
   la recepción, el cierre y la apertura de otra devolución con
   HTTP 409 `INVALID_RETURN_TRANSITION`. La versión, las dos
   disposiciones y los movimientos de inventario se conservaron.
4. Market y el CSV de diciembre por creación del pedido conservaron
   un cobro de CLP 4.580, los dos reembolsos de CLP 2.290 y un neto
   de CLP 0. El simulador y el registro financiero conservaron los
   dos reembolsos originales. Conciliación siguió sin diferencias.

Se cerró el sandbox descartable. La revisión efectiva del piloto
conservó cero zonas de despacho activas y sus seis borradores
siguieron sin publicar. El catálogo respondió HTTP 200 y las seis
fichas de prueba devolvieron HTTP 404.

#### Reembolso total con comisión no devuelta

El 21 de diciembre de 2026 se verificó el neto de ECO-SET-03 y su
exportación de ECO-SET-05 en PostgreSQL descartable, con Fintoc
simulado y retiro como única opción de entrega. El pedido de ensayo
tuvo un cobro de CLP 2.290 con una comisión de CLP 190 y un
reembolso confirmado por los mismos CLP 2.290 sin cargo adicional.
El simulador partió con CLP 190 de saldo para financiar el reembolso
total. Ese saldo inicial quedó fuera del extracto del pedido.

Market concilió las dos filas sin diferencias. El extracto conservó
CLP 2.100 de neto para el cobro y CLP −2.290 para el reembolso.
En el navegador de GPT, una sesión `super_admin` verificó Comisiones
por CLP 190 y Neto por CLP −190, tanto por creación del pedido como
por contabilización del extracto. El CSV contable conservó los
importes, la comisión y los netos por fila.

Se cerró el sandbox descartable. El piloto conservó cero zonas de
despacho activas y los seis borradores sin publicar. El catálogo
respondió HTTP 200 y las seis fichas devolvieron HTTP 404.

#### Abono bancario con una venta adicional y comisión no devuelta

El 21 de diciembre de 2026 se repitió ECO-SET-03 en PostgreSQL
descartable, con Fintoc simulado y retiro como única opción de
entrega. El ensayo reprodujo un cobro de CLP 2.290 con comisión
de CLP 190 y un reembolso total de CLP 2.290. Se confirmó una
segunda venta de CLP 2.290 en la misma conexión, con comisión cero
como dato del escenario. Ambas capturas y el reembolso quedaron
en el mismo lote del extracto simulado.

En el navegador de GPT, una sesión `super_admin` verificó un
neto de CLP 2.100 y un abono bancario de CLP 2.100 en el informe
por contabilización. Conciliación mostró las cuatro filas del lote
como Coincide y cero diferencias. El CSV conservó dos cobros por
CLP 4.580 en total, el reembolso de CLP 2.290, la comisión de
CLP 190 y el abono agregado, sin atribuirlo a un pedido.

Se cerró el sandbox. El piloto conservó cero zonas activas de
despacho y los seis productos de prueba siguieron en borrador.
Sus fichas devolvieron HTTP 404.

#### Abono bancario único al cambiar de mes

El 21 de diciembre de 2026 se repitieron los tramos de corte,
conciliación y exportación de ECO-SET-03 y ECO-SET-05 en PostgreSQL
descartable, con Fintoc simulado y retiro como única opción. El lote
conservó dos cobros por CLP 4.580, un reembolso de CLP 2.290 y una
comisión de CLP 190 en diciembre. El abono de CLP 2.100 se fechó
el 31 de diciembre a las 23:59:59 y se contabilizó el 1 de enero
de 2027 a las 00:00, hora de America/Santiago.

En el navegador de GPT, una sesión `super_admin` verificó el
informe por contabilización. Diciembre mostró neto CLP 2.100 y
cero abonos. Enero mostró un abono de CLP 2.100, sin movimientos
que integren el neto de ese mes. El período combinado mostró
el mismo abono una sola vez. Conciliación marcó las cuatro filas
del lote como Coincide y mantuvo cero diferencias.

El CSV de diciembre conservó tres movimientos y el de enero,
una fila de abono con ambas fechas. Una exportación conjunta
dentro del límite de 31 días conservó las mismas cuatro filas
y el abono único.

Se cerró el sandbox. El piloto conservó cero zonas de despacho
activas y seis borradores sin publicar. Las seis fichas públicas
de prueba devolvieron HTTP 404.

#### Abono de enero conciliado con un archivo de diciembre

El 21 de diciembre de 2026 se verificó la conciliación de
ECO-SET-03 con dos archivos en PostgreSQL descartable y Fintoc
simulado. El primer archivo importó dos cobros de CLP 2.290 y un
reembolso de CLP 2.290, con comisión total de CLP 190. Market
aplicó sus tres filas y mostró un neto de diciembre de CLP 2.100
antes de importar el abono.

El segundo archivo incluyó sólo el abono de CLP 2.100 para la
misma conexión y lote. Su fecha de origen quedó al cierre del
31 de diciembre y la contabilización el 1 de enero de 2027 a
las 00:00, hora de America/Santiago. La ventana del archivo
incluyó la fecha de origen para conservar ambas fechas.

Una sesión `super_admin` comprobó en el navegador de GPT dos
importaciones Aplicadas. La primera conservó tres coincidencias.
La segunda mostró una única fila de abono como Coincide. El
informe y el CSV conservaron el neto de CLP 2.100 en diciembre y
un abono de igual importe en enero, con cero diferencias. El
primer intento de abrir el detalle de diciembre dejó la lista
visible. El segundo clic abrió el detalle y enero abrió al
primer intento.

Se cerró el sandbox. El piloto conservó cero zonas activas de
despacho y los seis borradores siguieron sin publicar. Las
seis fichas públicas de prueba devolvieron HTTP 404.

#### Abono importado antes de los movimientos del lote

El 21 de diciembre de 2026 se invirtió el orden de los archivos
en PostgreSQL descartable, con Fintoc simulado y retiro como única
opción. El ensayo cubrió la verificación y resolución de ECO-SET-03
y ECO-SET-04. El abono de enero de CLP 2.100 abrió un caso Por
verificar. La API rechazó confirmar antes de recibir el lote con
HTTP 409 `MATCH_NOT_VERIFIED`.

La segunda importación aplicó los tres movimientos de diciembre
y acreditó un neto de CLP 2.100. El caso del abono siguió abierto.
Una sesión `super_admin` usó Volver a observar en Market y comprobó
que la nueva observación fue Coincide. Luego usó Confirmar
coincidencia verificada y dejó el caso Resuelto con motivo y
evidencia `SANDBOX-ABONO-LOTE-2100`. El historial guardó ambas
decisiones y no quedaron casos abiertos.

El recibo de la primera importación conservó el resultado
histórico Aplicada con diferencias. El registro conciliado y el
CSV contable mostraron un único abono de enero de CLP 2.100 como
Coincide. En el navegador de GPT, Ver diferencia requirió un
segundo clic al abrirlo por primera vez después de entrar a
Conciliación.

Se cerró el sandbox. El piloto conservó cero zonas de despacho
activas y seis productos en borrador. Sus fichas públicas de
prueba devolvieron HTTP 404.

#### Primer clic en los detalles de Conciliación

El 21 de diciembre de 2026 se reprodujo REL-016 en el navegador
de GPT, con una sesión `super_admin`, PostgreSQL descartable y
Fintoc simulado. El registro de eventos mostró que el cuerpo
expandido de un aviso pasivo de Sileo recibía el primer clic
sobre Ver diferencia y Ver liquidación, aunque estuvieran
habilitados.

Dentro de Conciliación, la descripción de un aviso sin acción
dejó de capturar el puntero. Su encabezado conserva la
interacción y los avisos con acciones preservan su comportamiento.
Con el aviso de error visible en escritorio, cada acción abrió
el detalle correspondiente con un solo clic. A 390 px, ambas
acciones de tarjeta también abrieron con un clic. Se comprobó
además la apertura de Ver liquidación con Enter. La regresión
de Client falló antes del cambio y pasó después. Pasaron las
4.115 pruebas de Client, el tipado, el lint y la compilación.

Se cerró el sandbox. El piloto conservó cero zonas de despacho
activas y los seis productos siguieron en borrador. Sus fichas
públicas de prueba devolvieron HTTP 404.

#### Reimportación de los dos archivos tras resolver el abono

El 21 de diciembre de 2026 se repitieron ECO-SET-02 y ECO-SET-04
en PostgreSQL descartable, con Fintoc simulado y retiro como
única opción de entrega. Se importó primero el abono de enero
de CLP 2.100 y luego los tres movimientos de diciembre. Se
verificó su coincidencia y se cerró el caso con motivo y
referencia `SANDBOX-REIMPORTACION-ABONO-2100`.

Se enviaron ambos archivos con sus bytes originales y nuevas
claves de intención. Market devolvió los identificadores de las
dos importaciones originales. El worker no recibió otra tarea.
Quedaron cuatro filas conciliadas, un caso resuelto, ningún caso
abierto y las dos decisiones originales en el historial.

En el navegador de GPT, una sesión `super_admin` comprobó el
caso Resuelta con observación Coincide y su referencia intacta.
El informe por contabilización de enero mostró un solo abono de
CLP 2.100 y el CSV conservó una sola fila de abono. El recibo
histórico de enero conservó la diferencia observada al importar.

Se cerró el sandbox. El piloto conservó cero zonas de despacho
activas y los seis borradores sin publicar. Las seis fichas
públicas devolvieron HTTP 404.

#### Ajuste tardío sobre un lote con el abono conciliado

El 21 de diciembre de 2026 se verificó el tramo de ajuste tardío
de ECO-SET-03 y ECO-SET-04 en PostgreSQL descartable, con Fintoc
simulado y retiro como única modalidad. El lote del abono de
CLP 2.100 partió con neto CLP 2.100 y un caso Resuelto.

Se importó en un tercer archivo un ajuste de CLP −100, fechado
y contabilizado el 2 de enero de 2027 en America/Santiago.
Market registró una nueva Diferencia de importe para el abono.
El detalle mostró CLP 2.000 esperados y CLP 2.100 observados.
El ajuste también generó su propio caso Por verificar.

Una sesión `super_admin` comprobó ambos casos abiertos y el caso
anterior Resuelto en el navegador de GPT. El caso anterior
conservó su versión, las dos decisiones y la evidencia
`SANDBOX-CIERRE-ANTERIOR-2100`. Informes mostró el neto combinado
de CLP 2.000 y un solo abono de CLP 2.100. El CSV de enero
conservó el abono original con Diferencia de importe y la fila
del ajuste por CLP −100, por verificar.

Se cerró el sandbox. El piloto conservó cero zonas de despacho
activas y seis productos en borrador. Las seis fichas públicas
devolvieron HTTP 404.

#### Resolución del descuadre con un ajuste compensatorio

El 21 de diciembre de 2026 se repitieron ECO-SET-03 y ECO-SET-04
en PostgreSQL descartable, con Fintoc simulado y retiro como
única modalidad. El ajuste tardío de CLP −100 dejó el neto del
lote en CLP 2.000 frente a un abono de CLP 2.100. El caso nuevo
registró esa observación antes de importar la compensación.

Un archivo separado registró CLP +100 en el mismo lote con
fecha de contabilización 3 de enero de 2027 en America/Santiago.
El neto combinado volvió a CLP 2.100 y la diferencia siguió
abierta hasta la revisión. En el navegador de GPT, una sesión
`super_admin` volvió a observar la diferencia, obtuvo Coincide
y confirmó el cierre con evidencia
`SANDBOX-COMPENSACION-100`.

El caso nuevo conservó los importes observados al abrirse y
las tres decisiones en orden: descuadre comprobado, coincidencia
reobservada y cierre confirmado. El caso anterior conservó su
versión, decisiones y evidencia. Los casos de revisión de los
dos ajustes siguieron abiertos. El informe y el CSV confirmaron
un solo abono de CLP 2.100, con los dos ajustes preservados en
filas separadas y efecto neto de CLP 0 entre ambos.

Se cerró el sandbox. El despacho del piloto conservó cero zonas
activas y los seis productos siguieron en borrador. Las seis
fichas públicas de prueba devolvieron HTTP 404.

#### Cierre documentado de los casos de ambos ajustes

El 21 de diciembre de 2026 se repitió ECO-SET-04 en PostgreSQL
descartable, con Fintoc simulado y retiro como única modalidad.
Se recrearon los dos casos del abono ya resueltos y los dos
casos abiertos de ajuste del lote
`FINTOC-CIERRE-DOS-AJUSTES`.

Una sesión `super_admin` cotejó el importe observado de cada
fila y registró la decisión Registrar resolución externa en
Conciliación desde el navegador de GPT. Cada caso quedó Resuelta
con una decisión, motivo y evidencia de prueba propios.

| Fila del extracto | Contabilización en America/Santiago | Importe | Evidencia |
| --- | --- | --- | --- |
| AJUSTE-TARDIO | 2 de enero de 2027 | CLP −100 | `SANDBOX-AJUSTE-NEG-100` |
| AJUSTE-COMPENSATORIO | 3 de enero de 2027 | CLP +100 | `SANDBOX-AJUSTE-POS-100` |

La observación Por verificar se conservó junto al estado
Resuelta de cada caso. Quedaron cuatro casos resueltos y cero
abiertos, con el historial de ambos casos del abono intacto.
El informe y el CSV de enero conservaron los dos ajustes,
con efecto neto de CLP 0, y un único abono de CLP 2.100.

Se cerró el sandbox. El piloto conservó cero zonas activas de
despacho y seis borradores sin publicar. Las seis fichas
públicas devolvieron HTTP 404.

#### Reimportación de los ajustes tras cerrar ambos casos

El 21 de diciembre de 2026 se verificó el tramo de repetición
de ECO-SET-02 y la conservación del historial de ECO-SET-04 en
PostgreSQL descartable, con Fintoc simulado. Se recreó el lote
con ajustes de CLP −100 y CLP +100. Ambos casos se cerraron con
resolución externa y evidencia de ensayo.

Se reimportaron los dos archivos con los mismos bytes y nuevas
claves de intención. Market devolvió los recibos originales y
el worker quedó sin trabajos adicionales. Se conservaron las
cuatro importaciones, los seis movimientos y las decisiones de
los cuatro casos resueltos. El recibo de cada ajuste mantuvo el
resultado histórico de su carga, Aplicada con diferencias.

En el navegador de GPT, una sesión `super_admin` comprobó ambos
casos Resuelta y sus referencias `SANDBOX-AJUSTE-NEG-100` y
`SANDBOX-AJUSTE-POS-100`. Quedaron cero casos abiertos. Informes
y el CSV de enero conservaron los dos ajustes por CLP 0 neto y
un solo abono de CLP 2.100.

Se cerró el sandbox. El piloto conservó cero zonas activas de
despacho y seis productos en borrador. Las seis fichas
públicas devolvieron HTTP 404.

#### Venta por retiro con una copia del borrador de atún

El 21 de diciembre de 2026 se encadenaron publicación, pago,
retiro y conciliación en PostgreSQL descartable con Fintoc
simulado. La prueba recorrió los tramos de publicación, retiro
y conciliación de ECO-25, ECO-ORD-04 y ECO-SET-03. Se copió el
borrador de atún Máxima de 160 g con su SKU, descripción,
categoría Conservas, portada de prueba, precio de CLP 730 y
stock inicial de 20 unidades.

1. La vitrina temporal por HTTPS devolvió HTTP 404 antes de
   publicar y HTTP 200 al publicar la copia. Catálogo y ficha
   mostraron el artículo. La ficha conservó descripción,
   precio y texto alternativo de la portada.
2. El checkout de ensayo ofreció retiro como única opción.
   Fintoc simulado confirmó un cobro de CLP 730 y Market
   convirtió la reserva en un solo descuento de stock. El
   saldo pasó de 20 a 19 unidades.
3. Una sesión `super_admin` usó el navegador de GPT para iniciar
   preparación, marcar Listo para retirar y confirmar el
   retiro simulado con evidencia `QA-RETIRO-ATUN-730`. El pedido
   quedó Cerrado y Pagado. Inventario mostró 19 disponibles y
   cero reservadas. El historial registró un retiro confirmado.
4. Se importó un extracto simulado de un cobro. Market
   concilió una fila sin diferencias. El informe y el CSV
   por creación del pedido conservaron un cobro y un neto de
   CLP 730. El stock del ensayo siguió en 19.

Se cerró el sandbox. El borrador original de atún conservó sus
20 unidades. El piloto conservó cero zonas activas de despacho
y los seis productos siguieron sin publicar. La vitrina del
piloto respondió HTTP 200 en catálogo y HTTP 404 en cada una
de las seis fichas.

[QA del piloto](../../../QA/nodiaEcommerce.md#checkout-alojado-del-market-piloto) ·
[Alta oficial de Checkout Session](https://docs.fintoc.com/api/payments-api/checkout-sessions/checkout-sessions-create).
[Alcance de Fintoc](purchase-payments-fulfillment.md#ec-f1-12a--fintoc-en-laboratorio-local).

#### Devolución y reembolso de la copia de atún

El 21 de diciembre de 2026 se recreó la venta por retiro del
atún Máxima de 160 g en un PostgreSQL descartable, con Fintoc
simulado. Se comprobaron las rutas de recepción, reintegro,
reembolso y conciliación de ECO-RET-02, ECO-RET-03 y ECO-SET-03.

1. En el navegador de GPT, una sesión `super_admin` confirmó el
   retiro del pedido #1, recibió una unidad por cambio comercial,
   seleccionó Reintegrar a stock y cerró la devolución. Market
   mostró una unidad recibida y reintegrada, y cero dadas de baja.
2. Se solicitó un reembolso de CLP 730 vinculado a esa devolución.
   El worker registró una sola confirmación del simulador. En
   Market, el pago quedó Reembolsado y Posventa mostró un único
   reembolso Confirmado por CLP 730. El inventario registró un
   descuento y un reintegro. Market mostró 20 unidades disponibles
   y cero reservadas.
3. En Informes, por creación del pedido, Market mostró un cobro
   de CLP 730, un reembolso de CLP 730 y neto CLP 0. El extracto
   simulado concilió los dos movimientos sin diferencias. El CSV
   conservó los dos movimientos conciliados con su signo.

El selector Disposición permaneció cerrado tras dos intentos de
clic y sí abrió con Enter. El flujo de recepción se completó
mediante el teclado.
[Verificación del primer clic](#primer-clic-de-disposición-en-registrar-recepción).

El sandbox se eliminó. El piloto conservó la configuración de
entrega activa con cero zonas de despacho, sus diez pedidos y
los seis borradores sin publicar. El catálogo del piloto devolvió
HTTP 200 y la ruta pública de cada borrador devolvió HTTP 404.

[QA del piloto](../../../QA/nodiaEcommerce.md#checkout-alojado-del-market-piloto).

#### Primer clic de Disposición en Registrar recepción

El 21 de diciembre de 2026 se repitió ECO-RET-02 en el navegador de
GPT con una sesión `super_admin`, una copia del atún y PostgreSQL
descartable. A 597 px, el aviso de apertura de la devolución
recibía el clic en el centro de Disposición y el selector seguía
cerrado. Con la corrección, el aviso seguía superpuesto y visible,
el selector recibió ese mismo clic y abrió la lista una vez.
Escape devolvió el foco al selector y conservó la cantidad.

A 390 px, la lista abrió al primer clic. En móvil se eligió
Reintegrar a stock, se confirmó la recepción y Market mostró una
unidad reintegrada. El ensayo terminó con un solo reintegro y el
stock de 20 unidades. Se eliminaron los sandboxes. El piloto
conservó cero zonas activas de despacho y sus seis fichas sin
publicar.

[QA del piloto](../../../QA/nodiaEcommerce.md#checkout-alojado-del-market-piloto) ·
[Registro del fallo](../../../../ERRORES.md#rel-017--el-selector-disposición-no-abrió-con-clic-en-una-recepción).

#### Recuperación del guardado de una recepción

El 21 de diciembre de 2026 se retomó ECO-RET-02 en PostgreSQL
descartable con una sesión `super_admin` en el navegador de GPT.
Cada caso recreó una compra por retiro de una unidad de atún de
CLP 730 y abrió la devolución. El cobro simulado dejó 19 unidades.

| Caso | Resultado en Market y en Server |
| --- | --- |
| Rechazo HTTP 422 ensayado antes de llegar a Server | El diálogo conservó 1 unidad y Reintegrar a stock al editar la selección. La segunda confirmación guardó una recepción. |
| HTTP 502 del intermediario después de guardar | El diálogo conservó la revisión y ofreció Recuperar guardado. Market reenvió el mismo cuerpo con la misma clave, y Server devolvió el recibo almacenado. |
| Cierre de la conexión después de guardar | El navegador reenvió automáticamente el mismo cuerpo con la misma clave. Server devolvió el mismo recibo. |
| Dos pestañas con la misma revisión | Server aceptó la primera y respondió HTTP 409 `VERSION_CONFLICT` a la segunda. Al revisar la versión vigente, Market mostró la recepción y deshabilitó una nueva confirmación. |

En cada caso, Market mostró una unidad recibida y reintegrada,
20 unidades disponibles y cero reservadas. PostgreSQL confirmó
una disposición de recepción y un movimiento de reintegro. Los
dos reenvíos de resultado incierto recuperaron un solo recibo
persistente por caso. El cobro quedó pagado y la prueba no
solicitó reembolsos.

Los sandboxes se eliminaron. El piloto conservó sus diez pedidos,
cero zonas de despacho activo y los seis borradores sin publicar.
El catálogo devolvió HTTP 200 y las seis rutas de las fichas
devolvieron HTTP 404.

[QA del piloto](../../../QA/nodiaEcommerce.md#checkout-alojado-del-market-piloto).

#### Inspección y resolución de una devolución con SKU suspendido

El 21 de diciembre de 2026 se verificaron los tramos de inspección,
reembolso vinculado y resolución de ECO-RET-02, ECO-RET-03 y
ECO-SET-03. Se usaron dos PostgreSQL descartables, Fintoc simulado
y una sesión `super_admin` en el navegador de GPT. En cada ensayo
se compró y retiró una unidad de atún de CLP 730. El cobro dejó
19 unidades. La suspensión y la reactivación se aplicaron al
inventario de las copias mediante la función del laboratorio.

1. Con el SKU suspendido, se eligió Reintegrar a stock al recibir.
   Market registró una unidad en inspección y conservó 19 unidades.
   Resolverla con destino a stock mientras seguía suspendida
   devolvió HTTP 409 `INVENTORY_NOT_ELIGIBLE`. Se conservó la
   inspección y no se registró un movimiento de reintegro.
2. Se confirmó un reembolso vinculado de CLP 730 mientras seguía
   en inspección. Market mostró el pago Reembolsado y el reembolso
   Confirmado. El stock siguió en 19. Antes del extracto, el neto
   estaba sin dato. Tras conciliar las dos filas, Informes mostró
   un cobro de CLP 730, un reembolso de CLP 730 y neto CLP 0.
3. Al reactivar el SKU, el saldo siguió en 19 hasta resolver la
   inspección. En Market se reintegró una unidad y se cerró la
   devolución. El inventario terminó con 20 unidades y cero
   reservadas. Market dejó de ofrecer Resolver inspección y
   Server rechazó un nuevo intento con `INVALID_RETURN_TRANSITION`.
   Persistió un solo movimiento de reintegro y un solo reembolso.
4. En el otro sandbox se resolvió la inspección con Dar de baja.
   Se cerró la devolución con el SKU aún suspendido, 19 unidades
   y cero movimientos de reintegro. Server rechazó una segunda
   resolución tras el cierre.

A 597 px, el aviso «Cotización lista para confirmar» recibió el
primer clic dirigido a «Solicitar reembolso». El teclado permitió
confirmar. El error de reintegro también mostró el texto genérico
«No se pudo consultar el inventario. Inténtalo de nuevo», aunque
Server había identificado que el SKU no era elegible.
[Incidentes](../../../../ERRORES.md#rel-018--el-aviso-de-cotización-intercepta-solicitar-reembolso).

Se eliminaron los sandboxes. Market Nodia conservó sus diez pedidos,
cero zonas de despacho activo y los seis borradores sin publicar.
La vitrina devolvió HTTP 200 en el catálogo y HTTP 404 en las
seis fichas.

[QA del piloto](../../../QA/nodiaEcommerce.md#checkout-alojado-del-market-piloto).

#### Primer clic de reembolso y mensaje de SKU suspendido

El 21 de diciembre de 2026 se repitieron ECO-RET-02 y ECO-RET-03
en un PostgreSQL descartable con Fintoc simulado y una sesión
`super_admin` en el navegador de GPT.

1. Se recibió una unidad de atún con el SKU suspendido. Al intentar
   resolver hacia stock, Server devolvió HTTP 409
   `INVENTORY_NOT_ELIGIBLE` y el mensaje específico de suspensión.
   En español, el diálogo indicó que se podía reactivar el inventario
   o elegir Dar de baja. Al editar la selección seguían visibles la
   cantidad 1 y Reintegrar a stock. La unidad siguió en inspección
   y el saldo se mantuvo en 19.
2. A 597 px, el aviso pasivo «Cotización lista para confirmar»
   todavía cubría parte de «Solicitar reembolso». Un clic en el área
   superpuesta llegó al botón. El diálogo cerró y Market mostró
   una sola solicitud de CLP 730. Server registró un HTTP 202
   para la solicitud y el simulador confirmó un solo reembolso.
3. Se reactivó la copia del SKU y se volvió a resolver. Market
   cerró la devolución con un solo reintegro, 20 unidades
   disponibles y cero reservadas.

El build de Client, sus 11 pruebas focalizadas, el lint y la
integración de Posventa con PostgreSQL pasaron. Se eliminó el
sandbox. El piloto mantuvo cero zonas de despacho activas y los
seis borradores sin publicar. Cada ficha pública devolvió HTTP 404.

[QA del piloto](../../../QA/nodiaEcommerce.md#checkout-alojado-del-market-piloto) ·
[Incidentes](../../../../ERRORES.md#rel-018--el-aviso-de-cotización-intercepta-solicitar-reembolso).

#### Recuperación de una solicitud de reembolso en Market

El 21 de diciembre de 2026 se probó el tramo de admisión de
ECO-RET-04 en PostgreSQL descartable, con Fintoc simulado y una
sesión `super_admin` en el navegador de GPT. Se recreó la
compra por retiro de una unidad de atún de CLP 730. La devolución
se cerró y reintegró antes de solicitar el reembolso. Market
mostró 20 unidades disponibles y cero reservadas.

1. Server aceptó la solicitud con HTTP 202. El intermediario
   del sandbox descartó esa respuesta y devolvió HTTP 502 al
   navegador. Market conservó la revisión de CLP 730 y ofreció
   Recuperar guardado. PostgreSQL mostró una solicitud, un
   trabajo, un recibo de admisión y cero abonos.
2. Recuperar guardado reenvió el mismo cuerpo con la misma
   clave de idempotencia. Server devolvió el mismo recibo con
   HTTP 202. Market mostró una sola solicitud de CLP 730.
3. El worker confirmó un único abono de CLP 730 en Fintoc
   simulado. El libro de reembolsos registró una fila y Market
   mostró el reembolso Confirmado. Con el extracto conciliado,
   Informes mostró un cobro, un reembolso y neto CLP 0. El
   saldo quedó en 20 unidades, con cero reservas y sin nuevos
   movimientos de inventario durante la recuperación y el abono.

Se eliminó el sandbox. El piloto conservó sus diez pedidos,
cero zonas de despacho activo y los seis borradores sin
publicar. La vitrina respondió HTTP 200 en catálogo y HTTP 404
en cada borrador.

[QA del piloto](../../../QA/nodiaEcommerce.md#checkout-alojado-del-market-piloto).

#### Respuesta de Fintoc perdida tras aceptar un reembolso

El 21 de diciembre de 2026 se repitió ECO-RET-04 en PostgreSQL
descartable, con el simulador de Fintoc y una sesión
`super_admin` en el navegador de GPT. Se recreó una compra por
retiro de atún por CLP 730 y se cerró la devolución con el
reintegro previo de una unidad. El inventario de ensayo quedó
en 20 unidades antes de solicitar el reembolso.

1. Fintoc simulado registró el abono y cortó la conexión antes
   de devolver la respuesta. Market mostró Resultado incierto.
   El proveedor llevó el abono a éxito. El libro local seguía
   sin asientos de reembolso y el saldo permaneció en 20.
2. Desde Observar reembolso, Market programó una observación
   del reembolso original. El simulador registró un reenvío
   con la misma clave de idempotencia y el mismo abono. Market
   confirmó el reembolso y el libro local registró un solo
   asiento de CLP 730.
3. En Conciliación, la liquidación aplicada mostró una fila de
   reembolso de CLP 730 con neto −CLP 730 y estado Coincide.
   El cobro también coincidió. Informes mostró un reembolso y
   neto CLP 0. Inventario conservó 20 unidades disponibles y
   cero reservadas. La pérdida de respuesta y su recuperación
   no generaron movimientos de inventario.

Se eliminó el sandbox. El piloto conservó sus diez pedidos,
cero zonas de despacho activas y los seis borradores sin
publicar. La vitrina devolvió HTTP 200 en catálogo y HTTP 404
en cada borrador.

[QA del piloto](../../../QA/nodiaEcommerce.md#checkout-alojado-del-market-piloto).

#### Importe distinto observado en un reembolso de Fintoc

El 21 de diciembre de 2026 se probó la revisión por importe de
ECO-RET-06 en PostgreSQL descartable, con Fintoc simulado y una
sesión `super_admin` en el navegador de GPT. Se reprodujo una venta
por retiro y se cerró la devolución física de una unidad de atún
antes de solicitar el reembolso. El saldo inicial de esta prueba
fue de 20 unidades después del reintegro.

1. Market solicitó CLP 730. El simulador registró un solo abono
   de CLP 730. La respuesta de la consulta de prueba informó
   CLP 731. Server guardó ambos importes con `AMOUNT_MISMATCH`
   y Market mostró Resultado incierto. El pago siguió Pagado.
2. Market dejó de ofrecer Cotizar reembolso. Server rechazó una
   nueva cotización con HTTP 409 `REFUND_UNAVAILABLE`. Se solicitó
   Observar reembolso y se repitió la consulta por GET manteniendo
   la diferencia. El proveedor conservó un solo abono y el libro
   local siguió con cero abonos y cero trabajos fiscales de
   reembolso. La observación no envió otro POST de abono.
3. Informes mostró un reembolso pendiente de CLP 730 y cero
   confirmados. Inventario mostró 20 unidades disponibles y
   cero reservadas. La diferencia y la segunda consulta no
   añadieron movimientos de stock.

Se eliminó el sandbox. El piloto conservó sus diez pedidos,
cero zonas de despacho activas y los seis borradores sin
publicar. La vitrina devolvió HTTP 200 en catálogo y HTTP 404
en cada borrador.

[QA del piloto](../../../QA/nodiaEcommerce.md#checkout-alojado-del-market-piloto).

#### Corrección del importe observado de Fintoc

El 22 de diciembre de 2026 se recreó ECO-RET-06 en PostgreSQL
descartable, con Fintoc simulado y una sesión `super_admin`
en el navegador de GPT. La copia de la venta por retiro de
atún tuvo un cobro de CLP 730. La devolución física se cerró
con un reintegro previo que restableció el saldo a 20 unidades.

1. Se solicitó el reembolso de CLP 730. La primera observación
   alterada informó CLP 731. Market mostró Resultado incierto y
   el libro de reembolsos seguía sin asientos.
2. Desde Observar reembolso se programó una consulta del mismo
   abono. Fintoc simulado devolvió CLP 730 en el siguiente GET.
   Market mostró Confirmado. El proveedor conservó el mismo
   abono y un solo POST de creación en todo el ensayo. Server
   registró un asiento de CLP 730, un evento de confirmación y
   un trabajo fiscal. Una ejecución adicional del worker quedó
   sin trabajo.
3. La liquidación de Market mostró una fila de reembolso de
   CLP 730 con estado Coincide. El cobro también coincidió y el
   informe quedó con neto CLP 0. Inventario mostró 20 unidades
   disponibles y cero reservadas. La confirmación conservó los
   movimientos de stock existentes.

Se eliminó el sandbox. El piloto conservó sus diez pedidos, cero
zonas de despacho activas y los seis borradores sin publicar.
La vitrina devolvió HTTP 200 en catálogo y HTTP 404 en cada
borrador.

[QA del piloto](../../../QA/nodiaEcommerce.md#checkout-alojado-del-market-piloto).

#### Reintento del ajuste fiscal y de la nota de crédito

El 22 de diciembre de 2026 se probaron ECO-RET-06 y ECO-COM-05
en PostgreSQL descartable, con Fintoc simulado y una sesión
`super_admin` en el navegador de GPT. Se usó una compra por
retiro de atún de CLP 730, con la devolución física cerrada,
20 unidades en inventario y la boleta simulada 7301 documentada.

1. Fintoc simulado confirmó el abono. Se interrumpió la creación
   del trabajo fiscal dentro de la transacción de confirmación.
   Market mostró el reembolso Pendiente de verificación. La boleta
   siguió documentada y el libro local quedó con cero abonos,
   cero ajustes creados y cero notas de crédito.
2. Se reanudó el trabajo a partir del resultado ya guardado por
   el adaptador. Se registraron un abono de CLP 730, un trabajo
   fiscal y un aviso en la cola. El contador de llamadas al
   simulador se mantuvo. Market mostró el reembolso Confirmado
   y una nota de crédito pendiente.
3. Se interrumpió el primer guardado de la nota, con HTTP 500.
   Market conservó el folio y la referencia de evidencia.
   Recuperar guardado reenvió la misma clave y los mismos datos.
   La nota de crédito simulada 7302 quedó Documentada una sola
   vez, vinculada a la boleta 7301 y al abono original. Market
   mostró un solo reembolso confirmado. Inventario conservó
   20 unidades disponibles, con cero reservas y el mismo
   historial de movimientos.

Se eliminó el sandbox. El despacho del piloto conservó cero
zonas activas. Los seis borradores siguieron sin publicar.
La vitrina respondió HTTP 200 en catálogo y HTTP 404 en cada
borrador.

[QA del piloto](../../../QA/nodiaEcommerce.md#checkout-alojado-del-market-piloto).

#### Respuesta perdida al guardar la nota de crédito

El 22 de diciembre de 2026 se probó ECO-COM-05 en PostgreSQL
descartable, con Fintoc simulado y una sesión `super_admin`
en el navegador de GPT. El pedido por retiro de atún tenía
la boleta de prueba 7301 y un reembolso confirmado de CLP 730.

1. Server guardó y vinculó la nota de crédito simulada 7302.
   El intermediario del sandbox descartó el HTTP 201 y devolvió
   HTTP 502 al navegador. Market conservó el folio y la evidencia
   y ofreció Recuperar guardado. La base ya contenía una nota y
   un recibo de la operación.
2. Recuperar guardado reenvió la misma clave de idempotencia y
   los mismos datos. Server devolvió el recibo original con el
   mismo identificador de documento. Market mostró una sola
   nota Documentada con folio 7302 y evidencia verificada en
   laboratorio. El resultado persistió al recargar el pedido.
3. PostgreSQL confirmó una nota de crédito vinculada a la
   boleta 7301 y un solo asiento de reembolso de CLP 730. El
   reintento conservó las 20 unidades y el historial de stock.

Se eliminó el sandbox. El piloto conservó sus diez pedidos,
cero zonas de despacho activas y los seis borradores sin
publicar. La vitrina respondió HTTP 200 en catálogo y HTTP 404
en cada borrador.

[QA del piloto](../../../QA/nodiaEcommerce.md#checkout-alojado-del-market-piloto).

#### Bloqueo de una segunda nota con otro folio

El 22 de diciembre de 2026 se cerró este caso de ECO-COM-05 en
PostgreSQL descartable con Fintoc simulado. Una sesión
`super_admin` verificó en el navegador de GPT el pedido de
retiro de atún, la boleta de prueba 7301 y una nota de crédito
documentada con folio 7302. Market retiró la opción de registrar
otro documento para ese reembolso.

Se intentó registrar por la API de Market el folio 7303 para la
misma obligación, con otra evidencia simulada válida y una nueva
clave de idempotencia. Server respondió HTTP 409
`FISCAL_DOCUMENT_CONFLICT`. Al recargar, Market seguía mostrando
sólo el folio 7302 con su documento original. Se comprobó un abono
de CLP 730, una nota y 20 unidades de atún.

[QA de documentos fiscales](../../../QA/nodiaEcommerce.md#ec-f1-17--avisos-y-documentos-fiscales).

#### Cierre local del candidato de Market Nodia

El 22 de diciembre de 2026 se verificó la revisión local
`ec947a09b30fcd643cfe9767a9283f0e48db9a2a`. Pasaron 302 pruebas de Server,
106 de Client y 64 de vitrina, además de 24 pruebas del artefacto SSR.
Se ejecutaron los ensayos HTTP de carrito, posventa, comunicaciones y
liquidaciones, y la migración con reversión y restauración en PostgreSQL
descartable.

El recorrido EC-F1-20 usó los builds de Server y Market, el paquete SSR
sellado, Node 24.22.2 y Fintoc, extractos y avisos simulados. Validó TLS,
catálogo, tres pedidos de dos tiendas sintéticas y el seguimiento del
comprador tras retiro, despacho, devolución parcial y cancelación pagada.
Market verificó documentos de prueba, conciliación y exportación CSV.
El recibo local quedó en `output/playwright/ec-f1-20/candidate.json`.
El paquete volvió a pasar `verify-lab --installed` al final del ensayo.

El piloto conservó diez pedidos, cero zonas de despacho activas y seis
borradores. Los seis devolvieron HTTP 404 en la vitrina. Carrito y checkout
también devolvieron HTTP 404. Quedan pendientes los datos aprobados del
negocio, el lote y el dominio, la calificación de pagos, correo y emisión
fiscal, y la compra controlada con autorización de apertura por retiro.

#### Compatibilidad de Entrega al promover Server y Client

La vista de Entrega consulta ubicaciones por una ruta nueva de Server.
La promoción debe comprobar Server antes de publicar el Client que la
consume. Los cambios del piloto conservan las migraciones existentes.

La configuración puede incluir `zones[].carrierHandoff` en JSONB. El
Server anterior acepta las revisiones existentes sin el campo, pero
rechaza una revisión que lo incluya al validar la entrega. Antes de
habilitar esa escritura en un comercio, verificar que el Server de
reversión lea el campo o que pueda recuperarse la última revisión
compatible sin perder el historial. El perfil Fintoc de laboratorio
queda fuera del entorno comercial y las compras requieren una activación
separada por tienda.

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

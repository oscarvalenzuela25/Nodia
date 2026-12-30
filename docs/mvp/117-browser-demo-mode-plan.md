# Plan117 — Modo demo de Nodia con IndexedDB

> Propuesta R01 · 2026-11-30 · `codex/demo-mode` desde `origin/development` (`c74511da5`).
> El modo demo se activó en producción el 2026-12-01 con la matriz completa. [Recibo y comprobaciones](../evidence/demo-activation-production-20261201.md).
> El usuario eligió un solo lanzamiento público con la matriz completa de §3 y confirmó la separación permanente entre los datos de demo y de cuenta. El 2026-12-01 indicó verificar en laboratorio local y continuar a producción para este lanzamiento.

## 1. Experiencia de visita

Quien entra a Nodia sin sesión puede recorrer la app desde Inicio y la navegación
normal. Todas las secciones de producto aparecen por defecto, incluidas las que
requieren sesión. Los flujos manuales que se puedan resolver en el navegador
permiten crear, editar y consultar datos con persistencia en **IndexedDB**. Las
operaciones que requieren IA, identidad, datos privados o servicios externos
quedan bloqueadas en demo.

1. Abrir `/` sin sesión muestra el modo demo y los destinos de producto en Inicio,
   el menú de escritorio y la navegación móvil. El visitante puede ir a una URL
   canónica directamente, recargarla y usar Atrás/Adelante. El acceso a Login
   queda disponible durante todo el recorrido.
2. Mostrar «Modo demo» en la interfaz común y explicar el alcance en un lugar
   visible: «Los cambios se guardan en este navegador». Los datos iniciales
   están identificados como ejemplos. Se propone conservarlos tras cerrar el
   navegador y ofrecer «Restablecer demo» con confirmación.
3. NodiaAI muestra un fondo que reproduce la estructura visual de la
   sección con un mensaje centrado: «Esta sección solo está disponible para
   usuarios con sesión iniciada». CTA «Iniciar sesión». Para una función dentro
   de una vista local, usar «Esta función solo está disponible para usuarios con
   sesión iniciada». Traducir etiquetas, mensajes, acciones y feedback en ES/EN.
4. En Teacher, el aviso del generador se limita al panel **Mis planes** y a sus
   rutas protegidas. **Calendario** y **Tarjetas** siguen accesibles desde sus
   pestañas. En cualquier pantalla mixta, el bloqueo se aplica a la función
   afectada y los controles locales siguen operativos.
5. El CTA lleva al Login existente. Tras validar la sesión, devolver a la ruta
   correspondiente cuando el destino sea interno y reconocido, y volver a
   comprobar su autoridad. Mantener el retorno autenticado vigente de Negocios
   y su validación. Para un ID de demo, devolver al listado o tab equivalente
   del producto autenticado. Al iniciar sesión se abre el conjunto de datos de
   la cuenta. Al cerrar sesión se muestra la demo y se recuperan sus registros
   del mismo origen y perfil del navegador. Ambos recorridos conservan el
   aprovisionamiento de cuentas existente.

La vista bloqueada ocupa el área de contenido bajo el topbar. El fondo usa
componentes de presentación o una composición liviana con datos sintéticos y
`inert` cuando corresponda. Los componentes de runtime privado quedan fuera del
árbol, incluidas sus consultas, formularios, cargas y listeners. El título y el
CTA del bloqueo son accesibles por teclado y lector de pantalla. Mantener
navegación y tabs fuera del fondo inerte, contraste en ambos temas, foco de
navegación y el padding y safe area de Client. Probar desde 320 px, en bordes de
breakpoint y en escritorio. [Guía de Client](../../nodia-client/DESIGN.md).

## 2. Sesión, autoridad y referencia Codex

El panel demo general se habilita en `sessionStatus === "anonymous"`.
EC-F1-21C incorpora la entrada explícita `/demo/market` al candidato.
El enlace de la vitrina de referencia abre Market local tanto para visitantes
como para cuentas con sesión vigente. La ruta limita ese acceso al agregado
de Negocios y lo cierra al salir o cambiar de sesión. `/business` y sus
rutas autenticadas conservan la autoridad de cuenta.
[Contrato de Ecommerce](../features/nodia-ecommerce/implementation/reference-template-and-demo.md#market-demo-y-acceso-a-la-vitrina).

EC-F1-21D permite que un `super_admin` con acceso a Ajustes Generales
previsualice un escenario de Ecommerce. Ese visor sólo lee la revisión
publicada del agregado local en este perfil. La escritura de Settings
guarda el escenario por actor en Server y conserva por separado los datos
de Market demo y la vitrina privada del dueño.
[Contrato de escenarios](../features/nodia-ecommerce/implementation/reference-template-and-demo.md#implementación-del-candidato-d).

`restoring`, `unavailable` y renovación siguen la recuperación vigente. Las
rutas de cuenta conservan `GuardStrict` o `Guard requireSession` según su
destino, el contexto de autorización y los scopes del backend. El menú demo se
compone con destinos y labels públicos declarados en Client. Sus entradas son
de presentación y las asignaciones reales siguen siendo responsabilidad de
Server. Conservar aliases explícitos y el destino canónico de [ADR092](../architecture/decisions/ADR-092-stable-module-navigation-routes.md).

**Noticias.** El [retiro del módulo](105-on-demand-tech-news.md#20-retiro-de-noticias--2026-12-12)
elimina el destino del catálogo demo. Los accesos rápidos guardados que
apuntaban a Noticias muestran Teacher y admiten una nueva selección.

**Referencia Codex.** El equivalente para IA es iniciar una tarea con un modelo
OpenAI. En Codex CLI y escritorio el flujo documentado pasa por la
autenticación compatible. Se contrastó con el comando `codex login --help` de la
CLI instalada y la guía oficial. Nodia aplica su propia sesión de aplicación
antes de mostrar el flujo privado, y éste conserva la conexión, modelo y modo
explícitos desde el primer intento conforme a [Plan91](91-ai-provider-onboarding-verification.md)
y al [contrato de proveedores](ai-provider-feature-contract.md). La diferencia
para el visitante es que puede continuar con los flujos manuales desde el
menú demo. La especificación de bloqueo se verifica sin abrir credenciales, sin
inferencias y sin ampliar la calificación de modelos. [Autenticación de Codex](https://learn.chatgpt.com/docs/auth?surface=cli).

## 3. Matriz de destinos y operaciones

**Local** requiere persistencia y reglas de negocio comprobadas. **Vista
bloqueada** muestra el diseño y el CTA. Las operaciones bloqueadas dentro de
una vista local se señalizan en el punto donde hoy se iniciarían. La matriz
cubre los destinos actuales del [router](../../nodia-client/src/routes/index.tsx),
el [mapa de aliases](../../nodia-client/src/routes/moduleDestinations.ts) y el
lector PWA de Teacher.

| Ruta o superficie | Disponible en demo | Bloqueado con sesión requerida |
| --- | --- | --- |
| `/` y navegación | Inicio, tarjetas de producto, idioma y tema, accesos rápidos y restablecimiento demo. | Identidad, información de cuenta y funciones del avatar que dependen de sesión. |
| `/nodia-ai` | Vista bloqueada con el diseño del chat. | Chat, historial, composer y voz, adjuntos, memoria, herramientas MCP, todas las selecciones y ejecuciones Agentic/API key. |
| `/nodia-teacher` · Mis planes, `/nodia-teacher/new`, `/nodia-teacher/:sessionId` | Vista bloqueada del generador, con acceso a las pestañas locales desde Teacher. | Diagnóstico, planes, material y sesiones privadas, tutor, práctica adaptativa, evaluación y fuentes privadas. |
| `/nodia-teacher` · Calendario | Calendarios propios de demo por fechas o días numerados, jornadas, categorías, actividades y avance, filtros, duplicado e importación por pegado con vista previa. | Cualquier acción que abriese material o fuentes de una cuenta. |
| `/nodia-teacher` · Tarjetas | Sets, mazos con y sin set, tarjetas manuales, imagen local, importación JSON, orden y repaso de biblioteca. | Texto e imagen por IA, regeneración, creación desde una cita de un plan privado y sus propuestas. |
| `/nodia-teacher/downloads` | El lector PWA conserva su entrada y presenta su estado de acceso. | Abrir o sincronizar copias privadas. La demo no usa la base cifrada de Teacher. |
| `/nodia-cv` | Perfiles manuales y CV general desde un perfil local. Vista previa, guardado y reapertura del PDF en **CV guardados**, con datos en IndexedDB. | CV para oferta, selector de modelos, análisis, edición y extracción con IA. Acceso a versiones y documentos privados de la cuenta. |
| `/business` y `/business/:id` · Gestión y Market | Crear negocios de ejemplo y operar Resumen, Proveedores/Contactos, Productos, Facturas manuales, Listas, y horarios/fecha de visita. Precios, stock, archivos permitidos y cálculos de demo. | Facturas OCR, comparación y propuestas IA, adjuntos de Server, colaboradores/cuentas y envío de recordatorios. |
| `/demo/market` y `/demo/market/:id` · Candidato Ecommerce | Mismo Market local y mismo IndexedDB del navegador. Ecommerce permite editar, activar, publicar, retirar y abrir la vitrina conectada. Una sola selección activa por perfil. | Compras, checkout y proyección de datos de cuenta. |
| `/business/:id` · Caja, POS, Ventas y Reportes | Caja, borradores concurrentes de POS, cobro de práctica con los medios comerciales del contrato, historial, recibos locales y agregados con los datos de demo. | Cobro o emisión externa, sincronización y cualquier operación de NodiaAI. |
| `/finances-personal` | General, Movimientos, Préstamos y deudas, categorías/grupos y filtros, pagos y agregados propios del conjunto local. | Selector administrativo y datos de otras cuentas. |
| `/reservations` | Propiedades, agenda, reservas, bloqueos, operación, caja/preparación y reportes; registrar una plataforma como procedencia local. | Usuarios y colaboradores reales, sincronización o confirmaciones a terceros. |
| `/users`, `/roles`, `/actions`, `/modules` | Previsualizaciones de administración con ejemplos de lectura. | Gestión de identidades, permisos, asignaciones, catálogo operativo y acciones administrativas reales. |
| `/ai-providers`, `/notifications` | Vistas bloqueadas con ejemplos visuales. | Conexión, sesión, claves, modelos, salud y cuotas IA. Suscripción y envío Web Push, incluidas solicitudes de permiso. |
| `/login`, `/maintenance`, `/404` | Sus funciones públicas y de sistema actuales. | Acciones protegidas durante la admisión/recuperación de sesión. |

**Decisiones de alcance propuestas.** La administración de usuarios y permisos
se muestra con previsualizaciones. Crear una identidad demo aparente sería
confuso porque no puede iniciar sesión ni otorgar acceso. En CV el visitante
usa su perfil y conserva sus versiones en el navegador. El PDF de la cuenta
sigue su contrato de render, historial y recibos autenticados.
[Corte de CV general en demo](#14-cv-general-y-pdfs-locales--2026-12-08).
Los recordatorios salientes y la sincronización con terceros permanecen
autenticados. Guardar un horario, adjuntar una imagen permitida, filtrar y
exportar un reporte que ya admite generación local son operaciones distintas.

## 4. Persistencia y contratos técnicos

### 4.1. Acceso por operación

- Seleccionar el contexto de datos antes de montar la página o subflujo. Cada
  operación declara si usa demo local, sesión o una presentación bloqueada.
  Toda ruta nueva aparece en una revisión de cobertura. Una operación sin
  adaptador local o sin política registrada queda bloqueada hasta tener contrato.
- Compartir UI, DTOs/validadores apropiados, filtros, formatos y funciones puras
  entre modos. Introducir interfaces pequeñas por dominio en los puntos donde
  hoy los hooks acceden a servicios. Mantener los servicios HTTP autenticados
  como opción existente y añadir implementaciones IndexedDB progresivamente.
  Evitar emular la API entera, interceptar Axios o falsificar un `user.id`,
  `super_admin`, Bearer, sesión o respuesta de proveedor.
- Separar claves de consultas por origen de datos y contexto. Ante cambio de
  sesión, cerrar sus vistas, cancelar o descartar resultados tardíos y purgar
  cachés del contexto saliente. Las cachés del modo autenticado conservan su
  alcance por actor y versión de sesión. La base demo queda separada de los
  datos de cuenta, del lector offline de Teacher y del service worker de Push.
- Ante modo demo, la UI envía **cero consultas o escrituras de producto** a
  Nodia Server, proveedores, News, storage externo, streams, OCR, IA y Push.
  La carga de recursos públicos y la autenticación iniciada por el usuario
  siguen sus flujos vigentes. El backend conserva sus guardas y contratos. La
  frontera de transporte existente es una barrera adicional a la selección de
  datos y al montaje condicionado de vistas. Los avisos de red deben distinguir
  el guardado local disponible de las acciones que requieren conexión.

Puntos iniciales de integración: `src/routes`, `src/hooks/useAuth.tsx`,
`src/providers/AuthSessionProvider.tsx`, `src/config/authSession.ts`,
`src/layouts` y `src/modules/home` en Client. Auditar acceso HTTP mediante
Axios, `fetch`, streams, `sendBeacon`, workers, SDKs y URLs de adjuntos. Revisar
las consultas del shell y las entradas indirectas como selectores de modelos,
menús de tarjeta, atajos, links a lecciones, uploads y reportes.

### 4.2. IndexedDB

- Una base dedicada por origen y perfil de navegador, con versión de esquema
  entera, migraciones aditivas o comprobadas y semillas sintéticas versionadas.
  Inicializar datos y marca de instalación en una transacción idempotente.
  Si falla, abortar y ofrecer reintento. Al instalar un build nuevo se preserva
  lo que el visitante editó y las semillas eliminadas por él.
- Stores por entidades o agregados donde aporten independencia, con claves
  locales, referencias compatibles con los tipos de cada dominio e índices por
  sus filtros principales (ámbito local, actividad, fecha, estado, relación).
  Identificar explícitamente los enlaces a registros demo donde haya IDs en
  URLs. Al cambiar de contexto, resolverlos al destino equivalente sin enviar
  esos IDs a rutas operativas que pudieran tener un registro de igual valor.
  Guardar metadatos de versión y recibos locales al lado del agregado que
  modifican. Indicadores y reportes se derivan de los registros persistidos.
  Mantener fechas civiles, horas e instantes según el contrato, decimales con
  su precisión comercial y cursores/orden estables en listas.
- Validar antes de iniciar escrituras. En una transacción `readwrite`, leer
  revisiones y disponibilidad, aplicar unicidad e invariantes, guardar el
  agregado y los efectos dependientes. Confirmar éxito al completarse la
  transacción. Para acciones repetibles usar la misma clave de operación y
  devolver su resultado existente. Dos pestañas no pueden cobrar dos veces la
  misma venta, duplicar un pago ni reservar el mismo intervalo. Invalidar las
  vistas tras commit entre pestañas, con recarga al recuperar el foco como
  recuperación. Si hay edición concurrente incompatible, preservar el borrador
  y ofrecer relectura antes de reintentar.
- Manejar `versionchange` y apertura bloqueada entre pestañas, esquema más nuevo
  al volver a una release anterior y fallos de cuota, permisos o apertura.
  Mostrar error y reintento, y conservar el borrador en el formulario. Con la
  base indisponible, siguen alcanzables el shell, los fondos de presentación y
  Login. El feedback nunca informa un guardado hasta que exista commit local.
- Guardar imágenes y adjuntos admitidos como `Blob` con tamaño/tipo acotados y
  validación según el dominio. Resolver el visor con URL local revocable y
  limpiar los binarios según sus referencias. Mantener el contenido cargado por
  el visitante en su navegador. Las semillas con imagen usan recursos públicos
  propios. Tratar imports, enlaces y datos almacenados como entrada no confiable.
- El restablecimiento confirma el alcance, reinicia datos y semillas de demo de
  forma coherente y avisa a otras pestañas. El borrado de esa operación se limita
  a la base de demo. Iniciar o cerrar sesión conserva las dos bases y sólo cambia
  el contexto activo. Se excluyen la importación, sincronización, copia,
  promoción y borrado de registros entre demo y cuenta. Las preferencias
  visuales globales vigentes tienen su propio ciclo de vida.

IndexedDB persiste según la política del navegador. Sus datos pueden perderse
al limpiar el sitio, en navegación privada o por presión de almacenamiento.
El texto inicial habla de datos guardados en el navegador y aclara que son de
prueba, sin prometer respaldo, recuperación en otro dispositivo ni duración
garantizada. IndexedDB permite operar vistas ya cargadas cuando cae la conexión.
La recarga en frío sin red depende del shell y su caché, una garantía diferente
que este plan no generaliza. Mantener la caché de recursos admitida por [Plan103](103-pwa-progressive-implementation-plan.md)
y el contrato de copias privadas de Teacher. [IndexedDB, W3C](https://www.w3.org/TR/IndexedDB-3/) · [Storage Standard, WHATWG](https://storage.spec.whatwg.org/) · [Política de almacenamiento de WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/).

### 4.3. Reglas que requieren paridad comprobada

| Dominio | Comprobación antes de habilitar la operación local | Fuente |
| --- | --- | --- |
| Calendario | Fecha civil o día numerado, actualización por revisión, actividad y avance derivado. Importación validada antes de guardar jornadas/actividades. | [Plan111](111-teacher-study-calendar-plan.md) · [ADR116](../architecture/decisions/ADR-116-teacher-study-calendar-ownership.md) |
| Tarjetas | Sets opcionales, mazos independientes, límites de importación, baja en cascada de set, validación de imagen y registro idempotente del repaso manual. Reusar parser y preparación local de imágenes. | [Plan112](112-teacher-flashcards-plan.md) · [ADR123](../architecture/decisions/ADR-123-teacher-standalone-decks-and-bulk-import.md) |
| CV | Editor y validadores de perfiles, revisión y propiedad local de sus bloques. Mantener el pipeline de PDF verificado para cuentas. | [Plan113](113-nodia-cv-implementation-plan.md) · [ADR119](../architecture/decisions/ADR-119-nodia-cv-owned-generation-and-verified-pdf.md) |
| Negocios | Stock opcional y venta con saldo cero según negocio, precios y unidades, integridad de factura manual/Caja, pago dividido, idempotencia del cierre POS, ventas, stock y recibo en una transacción. Validar importaciones manuales y reportes por período. | [Plan94](94-business-point-of-sale-and-product-refactor.md) · [Caja109](109-business-cash-ledger-plan.md) · [Listas110](110-market-shopping-lists-plan.md) |
| Finanzas | Integridad del saldo y pagos de obligaciones, moneda y filtros. Una transacción para obligación, pago y movimiento asociado. | [Contratos22](22-personal-finance-contracts.md) |
| Reservas | Solapamiento por propiedad y regla de temporalidad del contrato. Crear o cancelar con sus efectos de disponibilidad y dinero, y registrar bloqueos con la misma comprobación transaccional. | [Especificación26](26-rental-reservations-spec.md) · [Contratos28](28-rental-reservations-contracts.md) |

Extraer reglas puras si el código y los contratos admiten reutilización. Si la
garantía reside en SQL o en transacciones de Server, reproducir la semántica
observable en IndexedDB y contrastarla con los mismos escenarios. IndexedDB
carece de las restricciones relacionales de PostgreSQL. Si una operación aún
no conserva una garantía, se mantiene bloqueada hasta verificarla.

## 5. Fases de implementación

| Paso | Entrega | Condición para cerrar el paso |
| --- | --- | --- |
| **DEMO-01 · Navegación y bloqueo** | Preparar el catálogo público, política por destino/operación, rama anónima, shell desktop/móvil, retorno seguro de Login y fondos bloqueados. Enumerar operaciones remotas indirectas por destino. | Entrada directa, enlaces antiguos y recuperación de sesión comprobados. IA, Noticias, proveedor, admin y Push no montan el runtime privado. Cero tráfico de producto en vista anónima. |
| **DEMO-02 · Base del navegador** | Esquema, sembrado sintético, transacciones, tipos de error, scopes de consulta, aislamiento y restablecimiento. Implementar una escritura y lectura de punta a punta desde la UI. | Recarga, perfil alterno, dos pestañas, upgrade bloqueado, rollback de transacción y fallos de cuota cubiertos. |
| **DEMO-03 · Teacher y CV** | Completar Calendario y Tarjetas manuales de Teacher y Perfiles de CV. Mantener bloqueados generador, IA contextual y artefactos privados. | Entrar, crear, editar, recargar y recuperar en otra pestaña del mismo perfil. Verificar imports válidos/errores, progreso, aislamiento del lector PWA y controles IA sin tráfico. |
| **DEMO-04 · Finanzas y Arriendos** | Movimientos/obligaciones, propiedades/reservas, operaciones manuales y reportes locales. | Comprobar saldos, períodos, concurrencia, disponibilidad y ausencia de acciones externas. |
| **DEMO-05 · Negocios** | Catálogo y Market, facturas manuales, adjuntos locales, Caja, POS, Ventas y Reportes. | Un flujo completo negocio–producto–venta–stock–recibo–reporte. Contrastar montos, pagos, reglas de precio, filtros y reintento sin duplicado. OCR, consulta de IA y recordatorios bloqueados. |
| **DEMO-06 · QA y adopción** | Completar matriz, documentación y validación en build candidato aislado. Habilitar para visitas anónimas en el release adoptado. | Todas las operaciones declaradas locales pasan, los bloqueos no despachan y la regresión autenticada está documentada. Reversión de la activación ensayada sin perder datos demo. |

Cada fase deja pruebas y evidencia por alcance. Las primeras fases pueden
probarse tras una activación reversible de Client en un entorno aislado. La
activación pública cubre toda la matriz de la versión elegida. El interruptor
controla la experiencia de visita y carece de efectos sobre permisos. Al
desactivarlo se vuelve a la navegación pública vigente y se conserva el
almacenamiento de la demo para recuperarlo en una versión compatible.

## 6. QA y criterios de aceptación

Usar [QA por producto](../QA/README.md), desde las rutas y controles normales,
en un release y entorno aislado identificados, con perfiles de navegador
separados y una sola cuenta activa `super_admin` para la regresión autenticada.
Actualizar los casos afectados de Core y Noticias y enlazar el recorrido demo
desde las suites de Teacher, CV, Negocios, Finanzas, Arriendos, Proveedores IA y
Notificaciones durante la fase que cambia su comportamiento. La comprobación
de bloqueos demo no es una prueba de inferencia. Para casos autenticados
marcados `IA`, aplicar la matriz de QA a todas las selecciones aplicables con
esfuerzo Medio y evidencia por proveedor, modelo, modo y entorno.

| Caso | Resultado observable |
| --- | --- |
| D01 · Primer ingreso y enlaces | Navegación y todos los destinos de producto visibles por defecto. Alias, query y hash conservados conforme al router. Login y retorno autorizado válidos desde bloqueo; links a IDs de demo aterrizan en el destino autenticado equivalente. |
| D02 · Bloqueos | Abrir URLs directas, tabs, overlays, enlaces antiguos, acciones embebidas y menús. Fondo y CTA accesibles, navegación normal activa. Un registro de red confirma cero tráfico de producto, despacho IA, OCR, Push o lectura de Noticias, durante navegación e interacción. |
| D03 · Persistencia y aislamiento | Crear/editar manualmente, recargar y cerrar/reabrir. Otra pestaña del mismo origen ve los datos tras commit. Un perfil nuevo u otro origen parte de sus propias semillas. Login abre datos privados de la cuenta y logout recupera los de demo. Las respuestas tardías jamás reaparecen en el modo incorrecto. |
| D04 · Inicio y recuperación de sesión | Comprueba sesión activa, restauración, refresh, 401/403 terminal, fallo temporal y cambio entre pestañas. La recuperación conserva sus avisos y comprueba el contexto de autorización. |
| D05 · Transacciones y errores | Semilla única, cuota, IndexedDB deshabilitado, upgrade con dos pestañas, rollback, doble clic y recarga tras confirmación. No aparece un éxito falso, el borrador puede corregirse y la operación se recupera sin duplicar efectos. |
| D06 · Restablecimiento | Cancelar conserva todo. Confirmar reinicia la demo en ambas pestañas. Los datos privados, las copias cifradas de Teacher y la configuración ajena a la base demo siguen accesibles bajo su contrato. |
| D07 · Flujos locales | Ejecutar el caso principal y su fallo relevante de cada fila local, incluido soporte de legados donde aplique. Probar en Chromium, Firefox y WebKit/Safari, escritorio/móvil, tema claro/oscuro y ES/EN. Registrar dispositivos y diferencias. |
| D08 · Integridad de sesión | La matriz de endpoints protegidos conserva 401/403 y filtros de autoridad. Revalidar los flujos autenticados afectados con la cuenta acordada y verificar una reversión del interruptor en el entorno candidato. |

Priorizar pruebas de selectores de política, parsers, validadores, migraciones,
límites de los repositorios y sus funciones puras. Añadir integración focalizada
para aislamiento, transacciones, persistencia y concurrencia que la unidad no
puede demostrar. Recoger trazas sanitizadas y capturas fuera de Git. Registrar
release, navegador, caso, resultado, bloqueos y limpieza de recursos de QA.

## 7. Estado y seguimiento

- [x] Inventario documental y de rutas en `c74511da5`. Revisión de límites de
  sesión, navegador y flujos de IA. Propuesta y borradores enlazados.
- [x] DEMO-01 · Rama anónima, catálogo público y vistas bloqueadas del candidato.
  [Alcance del corte](#8-candidato-demo-01--2026-11-30).
- [x] DEMO-02 · Persistencia, aislamiento y restablecimiento en IndexedDB.
  [Alcance del corte](#9-candidato-demo-02--2026-11-30).
- [x] DEMO-03 · Calendario y Tarjetas de Teacher y perfiles de CV en IndexedDB.
  [Alcance del corte](#10-candidato-demo-03--2026-11-30).
- [x] DEMO-04 · Finanzas y Arriendos en IndexedDB.
  [Alcance del corte](#11-candidato-demo-04--2026-11-30).
- [x] DEMO-05 · Productos, inventario, POS, Ventas y Reportes de Negocios.
  [Alcance del corte](#12-candidato-demo-05--2026-11-30).
- [x] Listas de Market implementadas y verificadas por alcance en el candidato
  local. [Plan110 §12](110-market-shopping-lists-plan.md#12-listas-de-market-en-modo-demo--2026-12-01).
- [x] Proveedores, Contactos, horarios y fechas de visita, facturas manuales,
  adjuntos admitidos, fotos de producto y Caja manual con Resumen incorporados
  al candidato local. [Resultados del candidato](../evidence/demo-activation-local-20261201.md).
- [x] DEMO-06 · [QA local, ensayo de reversión y plan de activación](#13-qa-y-preparación-de-la-activación--2026-11-30).
- [x] Adopción pública por CI/CD y comprobaciones de la entrega de §13.
  [Evidencia de producción](../evidence/demo-activation-production-20261201.md).

La revisión documental pasó `git diff --check`, la comprobación de enlaces y
`knowledge:check`. El build aislado de conocimiento validó 48 documentos,
50 fragmentos y 179 capacidades. La única entrada nueva del registro es
la ficha de demo en borrador, excluida del contenido compilado. El identificador
de release del build cambia por el hash del registro.

[ADR125 propuesto](../architecture/decisions/ADR-125-local-browser-demo-mode.md) ·
[Ficha candidata de modo demo](../nodia-ai/knowledge/general-settings/features/browser-demo-mode.md) ·
[Seguimiento en TODO](TODO.md#cola-actual).

## 8. Candidato DEMO-01 — 2026-11-30

Client toma `VITE_DEMO_MODE=true` al levantar Vite o compilar. El interruptor
queda apagado si falta o tiene otro valor. El catálogo público sirve Inicio,
el menú lateral y la barra móvil. En xs la barra muestra Inicio, Teacher,
Negocios, Finanzas y Reservas. El menú móvil y las tarjetas de Inicio dan
acceso a los 13 destinos. El contexto de autorización de una cuenta usa su
catálogo habitual.

NodiaAI y Noticias muestran un aviso centrado sobre una representación inerte
de su diseño, sin mensajes, artículos o datos operativos. En Teacher, el aviso
se limita a **Mis planes de estudio** y a la entrada a creación y detalle.
Los tabs **Calendario de estudio** y **Tarjetas de repaso** permiten explorar sus
paneles. DEMO-02 incorpora la base local. DEMO-03 implementa las operaciones
de Teacher. Los restantes productos muestran su estado de sesión requerida o de
funcionalidad local pendiente. La copia cifrada del lector offline sigue bajo
el contrato PWA.

El CTA entrega un destino canónico validado a Login. En una URL de detalle de
Teacher vuelve a Mis planes. Para creación vuelve a `/nodia-teacher/new`. En
Negocios se admite el UUID del contrato de retorno existente. Los aliases
mantienen consulta y fragmento al llegar a la presentación. El retorno desde
Login se limita a las rutas permitidas y vuelve a pasar por los guards.

**Entradas indirectas revisadas.** Topbar condiciona los indicadores IA a la
sesión, y las páginas privadas de chat, Noticias, creación, detalle, módulos
administrativos y Push cargan tras su guard. El visitante usa paneles de
presentación sin montar compositores, selector de proveedor, feeds, formularios
ni consultas de calendario o biblioteca. La reconciliación de Web Push en el
proveedor de sesión requiere un actor autenticado. El aviso de red de la API
queda fuera del shell demo. El control de restauración permanece disponible al
recuperar una sesión.

**Verificación local.** El build de Client con la demo activa se recorrió en
Edge 158 con Playwright, sin configurar backend en uso ni credencial de Google.
Inicio y el menú presentaron los 13 destinos. Se comprobó navegación desde
Inicio, menú móvil, alias con consulta y fragmento, recarga y Atrás/Adelante.
Las tres vistas bloqueadas se verificaron a 320, 599, 600, 900 y 1280 px sin
desborde horizontal. Se verificó teclado en las pestañas, cambio de tema e
idioma ES/EN y entrada a Login con el retorno de Noticias. El recorrido
anónimo registró cero solicitudes a la API o a otros orígenes y cero errores
de ejecución en la página. Una ronda de 16 entradas directas, con creación y
detalle de Teacher y detalle de Negocios, tampoco descargó los bundles de
las páginas protegidas. La suite general de Client pasó 3.724 pruebas en 469
archivos. El lote focal final pasó 217 pruebas, incluido el retorno con sesión
sintética, la denegación por falta de módulo, la restauración y el interruptor
apagado. Pasaron `typecheck`, el build de Client y el lint al omitir los
experimentos preexistentes de `nodia-client/.tmp/`.

**Límites del corte.** Es una entrega local de Client. La verificación de Login
usa una sesión sintética controlada y la matriz real de proveedor/modelo queda
fuera de este bloqueo de presentación. La prueba de sesión con Google, la
habilitación pública y el QA integral por producto se mantienen para su propio
alcance de adopción.

## 9. Candidato DEMO-02 — 2026-11-30

En Inicio, la persona puede elegir el destino del **Acceso rápido de la demo**,
guardarlo y abrir el destino guardado. La semilla inicial enlaza a Nodia Teacher.
La elección persiste al recargar en el mismo perfil y origen. **Restablecer
demo** pide confirmación y vuelve a instalar esa semilla. El restablecimiento
abarca los datos demo del navegador, incluidas sus otras pestañas. Cuenta,
preferencias globales y copias privadas de Teacher tienen otros ámbitos.

Client abre `nodia-demo` (versión física 1). La creación del store `workspace`
y la semilla `current` ocurren en la misma transacción de instalación. El
registro conserva versión de esquema, versión de semilla, acceso rápido y
revisión. Guardar comprueba la revisión de edición dentro de `readwrite`.
Restablecer limpia los stores de la base demo y vuelve a sembrar con revisión
nueva en una sola transacción. La UI anuncia el guardado tras `complete`.
Ante cuota, aborto o dato inválido, la operación conserva lo que estaba
guardado y muestra su recuperación. Los registros inválidos de v1 pueden
restablecerse explícitamente. Una versión física futura conserva sus datos
al volver a este candidato. [Transacciones de IndexedDB](https://www.w3.org/TR/IndexedDB-3/#transaction-construct).

Las consultas usan el prefijo de caché `demo` y solo se hidratan con el
interruptor activo y estado `anonymous`. Las pestañas reciben una invalidación
por `BroadcastChannel` tras un commit. Volver al foco permite relectura aunque
el canal esté indisponible. La notificación transporta una señal de cambio.
El guardado local puede completarse sin red con la vista ya cargada.
Al cambiar a cuenta, Client solicita cancelar las operaciones demo pendientes
y descarta su feedback. Volver a demo vuelve a leer IndexedDB.
[Mensajería entre pestañas, WHATWG](https://html.spec.whatwg.org/multipage/web-messaging.html#broadcasting-to-other-browsing-contexts).

DEMO-02 valida la base con una preferencia funcional, el acceso rápido. Las
operaciones de Calendario, Tarjetas y perfiles CV corresponden a DEMO-03.
Las operaciones de Finanzas, Arriendos y Negocios se incorporan en sus fases.

**Verificación local.** Edge 158 con Playwright recorrió el build candidato.
Guardar un destino actualizó dos pestañas, persistió al recargar y quedó
aislado de un perfil nuevo. Una edición concurrente mantuvo el borrador hasta
confirmar sobre la revisión nueva. Cancelar el reset conservó el valor. Un
fallo de cuota controlado mantuvo abierto el diálogo y el reintento confirmó
el reset en ambas pestañas. Un fallo inicial de acceso se recuperó con
**Reintentar**, y un registro inválido v1 con **Restablecer demo**.

La sesión sintética restaurada vía `/auth/me` ocultó el panel de visita. El
cierre desde el menú de cuenta recuperó el destino local y se comprobó el
guardado sin red con la vista ya cargada. Antes de simular sesión, el recorrido
anónimo registró cero peticiones de API. Se verificó a 320 px en ES/EN, con
modo claro/oscuro, foco inicial en Cancelar y retorno al activador. En español
se verificó el ancho de página a 320, 599, 600 y 1280 px. La ronda usó un origen
de laboratorio y credenciales sintéticas. Queda pendiente la adopción del
candidato fuera del entorno local.

El repositorio se ejercitó directamente con IndexedDB nativa en otro contexto
aislado de Edge. Pasaron primera apertura concurrente, rollback de guardado y
reset con cuota inducida, cancelación antes de commit, rechazo de escritura
anterior a un reset y preservación de una segunda base de prueba. Se provocó
un bloqueo nativo pidiendo v2 con v1 todavía abierta y se comprobó el reintento.
Una base física v2 rechaza lectura y reset desde v1 sin perder su contenido.

Pasaron tipado, build, lint de Client excluyendo experimentos preexistentes en
`.tmp/` y `knowledge:check`. La ejecución general de Vitest pasó 3.727 pruebas
y detectó un montaje de prueba de Inicio que carecía del contexto de consultas.
Se corrigió el aislamiento de esa prueba y el lote final pasó 233 de 233,
incluidos Inicio, hooks de demo, rutas, layout y confirmación.

## 10. Candidato DEMO-03 — 2026-11-30

El visitante puede crear, editar, duplicar y eliminar calendarios de estudio,
organizar categorías, marcar actividades y recuperar su avance. Puede crear
planes por fechas civiles o días numerados, e importar un plan JSON después
de revisar las jornadas y las categorías que desea crear. La copia de un
calendario conserva el contenido y empieza con el avance en cero.

Tarjetas admite sets, mazos con o sin set, creación y edición manual, carga
de imágenes locales, importación JSON con revisión y repaso. En CV, **Perfiles**
usa las validaciones del editor existente y admite altas, edición, copia y
eliminación. En este corte inicial, **Mis planes**, las acciones IA de
Tarjetas, **Generar CV** y **CV guardados** requieren sesión, igual que
NodiaAI y Noticias. El alcance vigente de CV está en
[§14](#14-cv-general-y-pdfs-locales--2026-12-08). El lector
privado de Teacher conserva sus reglas de acceso y su almacenamiento aparte.

La versión física 2 de `nodia-demo` conserva el registro `workspace/current`
de DEMO-02. Agrega los stores `teacherCalendars`, `teacherFlashcards`,
`teacherFlashcardImages` y `cvProfiles`. Cada adaptador consulta su contexto
local explícito. Tarjetas guarda las imágenes como `Blob` y actualiza sus
referencias en la misma transacción que los metadatos. La instalación
deja los tres dominios vacíos para alta manual o importación explícita.
**Restablecer demo** borra los cuatro stores y reinstala el acceso rápido
de Inicio en una sola transacción. Las otras pestañas releen tras el
commit y se vuelve a consultar al recuperar el foco. Las operaciones
activas se cancelan ante un cambio de sesión y las vistas autenticadas
siguen su propio contrato de datos.

**Verificación local por caso.** En Edge y Chromium con Playwright,
`TEA-DEMO-01` cubrió los accesos directos a creación y detalle de Teacher y
las dos pestañas manuales. `TEA-DEMO-02` verificó una jornada numerada con
avance persistido, duplicación con avance en cero, importación por fechas
con 29 de febrero y una categoría nueva, rechazo de JSON inválido y un
conflicto entre pestañas que conservó el borrador hasta cargar la revisión
guardada. El mismo calendario se abrió desde otra pestaña y un contexto
de navegador limpio no tuvo acceso a él. La entrada directa al lector
PWA mostró su aviso de sesión y no abrió la base privada de Teacher.

`TEA-DEMO-03` recorrió el alta de un mazo independiente y una tarjeta en
General, la importación JSON de un set con dos mazos y la baja confirmada.
Se comprobó un WebP local tras recargar y el registro de repaso con la
pestaña ya cargada y sin conexión. Al recuperar la red, el indicador
anónimo se actualizó sin sondear la API. `CV-DEMO-01` verificó alta,
edición, duplicado, recarga y eliminación, además de los avisos de sesión
en ambas pestañas privadas de CV.

`CORE-DEMO-03` comprobó con las vistas de producto abiertas que cancelar
conserva los tres registros creados en la UI y confirmar los elimina y
recupera el acceso rápido inicial. El reset cerró un repaso ya terminado
en otra pestaña y esa biblioteca permitió volver a crear tarjetas.
La prueba nativa de IndexedDB verificó
la migración de v1, las escrituras serializadas, el rollback conjunto de
metadatos e imagen, la cancelación al entrar a una sesión y el borrado de
los cinco stores. El recorrido anónimo registró cero solicitudes a la
API o a otros orígenes y cero errores de ejecución de página. Se
verificaron Perfiles a 320 px y Tarjetas a 390 px.

Pasaron 3.740 pruebas generales en 474 archivos antes de los ajustes
finales de reconexión y selección tras restablecer. Después pasaron 643
pruebas en 116 archivos, incluidas las regresiones de esos ajustes y
los recorridos de rutas, Teacher, CV e Inicio. Pasaron el tipado, el
build, el lint excluyendo experimentos preexistentes en `.tmp/` y
`knowledge:check` con el mismo identificador de release de conocimiento.

El alcance de Client se documenta en la
[ficha demo](../nodia-ai/knowledge/general-settings/features/browser-demo-mode.md),
el [índice de Teacher](../nodia-ai/knowledge/studies/README.md#calendario-y-tarjetas-sin-sesión--candidato-2026-11-30)
y la [ficha de perfiles CV](../nodia-ai/knowledge/nodia-cv/features/profiles.md#perfiles-en-demo--candidato-2026-11-30).
Las fichas publicadas de Calendario y Tarjetas conservan su contenido
firmado. La verificación cubre la ruta anónima en Client. La adopción
pública y el QA integral de una release siguen en DEMO-06.

## 11. Candidato DEMO-04 — 2026-11-30

**Finanzas personales** conserva las pestañas General, Movimientos,
Préstamos y deudas, Categorías y Grupos de categorías. El visitante
registra sus ingresos, gastos, obligaciones y pagos en CLP. General
calcula los agregados con los filtros de la vista y el período civil de
Santiago. El movimiento inicial se guarda con la obligación. Cada pago
valida su dirección y el saldo disponible en la misma transacción que
actualiza el registro. Sólo los pagos confirmados reducen el saldo.
[Contratos de Finanzas](22-personal-finance-contracts.md) ·
[Ficha del producto](../nodia-ai/knowledge/personal-finance/README.md#finanzas-sin-sesión--candidato-2026-11-30).

**Reservas de alojamiento** almacena propiedades, reservas y bloqueos
de la visita. La disponibilidad se calcula para el alojamiento
seleccionado y se vuelve a validar al confirmar. Un borrador conserva
su acuerdo y sus fechas. La ocupación de noches comienza en la entrada
y termina antes de la fecha de salida. La procedencia de plataforma se
registra manualmente. Agenda, Preparación y Caja consultan los registros
de la misma propiedad. El visitante puede registrar el recambio, los
cobros, las devoluciones y los gastos de prueba. El panel de colaboradores
pide iniciar sesión.
[Contratos de Reservas](28-rental-reservations-contracts.md) ·
[Ficha del producto](../nodia-ai/knowledge/reservations/README.md#arriendos-sin-sesión--candidato-2026-11-30).

La versión física 3 de `nodia-demo` agrega los stores `personalFinance` y
`rentals` y conserva el acceso rápido y los registros anteriores. Las
transacciones de escritura comprueban las reglas con el valor que exista
dentro de IndexedDB. La caché de cada producto usa su contexto demo, y
la confirmación del guardado activa la actualización de otras pestañas.
El restablecimiento de Inicio borra los siete stores y reinstala el
acceso rápido inicial. Los flujos de cuenta conservan sus rutas y
autoridad autenticada.

La prueba nativa en Edge verificó la migración de v2, incluida una apertura
bloqueada con v2 activa, y una primera apertura concurrente de v3.
Pasaron las escrituras serializadas en ambos dominios, el rollback por
cuota, la cancelación al cambiar de sesión y el restablecimiento con
conservación de una base aparte.

**Verificación local por caso.** En Edge, `FIN-DEMO-01` verificó un ingreso
e identificó el movimiento inicial y el pago de una deuda. Una deuda
de CLP 10.000 quedó con CLP 7.000 tras registrar un pago confirmado de
CLP 3.000 y recargar. General mostró el neto de CLP 11.500 junto al
ingreso manual. Otro recorrido comprobó el filtro por grupos solapados,
un rango civil vacío y la restauración al limpiar. En `FIN-DEMO-02`,
dos pestañas enviaron pagos de CLP 4.000 sobre esos CLP 7.000. Quedó
un pago adicional y un saldo de CLP 3.000. Un intento de sobrepago
conservó el borrador. En 390 px se comprobó el guardado desde una vista
ya cargada sin red y la persistencia al reconectar y recargar.

`ARR-DEMO-01` creó un alojamiento y confirmó una reserva de dos noches
con procedencia de plataforma registrada manualmente. Verificó la
recarga, el calendario, la lectura en otra pestaña, el bloqueo de
colaboradores y el ancho de 390 px. Otro recorrido creó una política local
y registró un abono de CLP 25.001 en una cotización directa. En
`ARR-DEMO-02`, una reserva intersectada mostró el conflicto en la
revisión. Con IndexedDB nativa, dos pestañas enviaron confirmaciones
después de que ambas revisiones indicaran disponibilidad. Se confirmó
una reserva y la otra devolvió el conflicto de ocupación. El recibo de
confirmación se recuperó por la misma clave y otro borrador que cruzó
un bloqueo activo se rechazó.

`CORE-DEMO-04` verificó el borrado desde Inicio con los dos módulos
abiertos en otras pestañas, la restauración del acceso rápido y el
aislamiento entre contextos de navegador. Los recorridos anónimos
registraron cero peticiones a Nodia Server o plataformas y cero
errores de ejecución de página. NodiaAI, Noticias y el generador de
Teacher siguieron mostrando el aviso de sesión requerida.

El build, tipado, lint con exclusión de experimentos preexistentes en
`.tmp/` y `knowledge:check` pasaron. El repositorio de demo de Arriendos
se carga desde su entrada de visitante. El chunk compartido de
Arriendos quedó en 502,06 kB minificados y 143,68 kB comprimidos,
frente a 530,59 kB y 151,25 kB antes de separar el repositorio local.

La corrida general iniciada antes del último ajuste pasó 3.749
pruebas y falló un caso de lectura de una fila en Productos. Este
archivo pasó sus 19 casos en una repetición. El lote de regresión
final pasó 552 casos en 94 archivos. La carga inicial de NodiaAI
agotó el tiempo de su hook de prueba y se comprobó de nuevo en un
lote de 36 casos que pasó completo, con los siete casos de NodiaAI
y los de almacenamiento, rutas y los nuevos dominios locales.

## 12. Candidato DEMO-05 — 2026-11-30

El alcance solicitado conecta **Productos, inventario y POS de Negocios**.
En `/business` el visitante puede crear y editar negocios de prueba.
Los detalles demo usan `/business/demo-<uuid>`. Al entrar en una cuenta
desde ese destino, el router vuelve a la lista y descarta el identificador
local. Un detalle de cuenta abierto como visitante muestra el acceso a Login.

Productos guarda el catálogo por negocio, la actividad, la unidad y el
stock. El control de stock, el permiso de vender con stock cero y las
cantidades de tres decimales mantienen las reglas del producto. POS
reutiliza el carrito, los medios de pago informativos y el comprobante.
Los carritos de visita se conservan en memoria dentro de la pestaña
mientras está abierto el espacio de ventas. Confirmar registra la venta,
las partidas, el descuento y el recibo en una sola transacción local.
Repetir la misma intención devuelve su recibo. Anular conserva el stock
ya descontado. El historial y los reportes leen las ventas de ese negocio.
[Plan94](94-business-point-of-sale-and-product-refactor.md) ·
[Ficha de Negocios](../nodia-ai/knowledge/businesses/README.md#productos-inventario-y-pos-sin-sesión--candidato-2026-11-30).

La versión física 4 agrega el store `businesses` a `nodia-demo` y
preserva los siete anteriores. **Restablecer demo** borra también el
catálogo, stock, ventas y recibos del navegador. Facturas, OCR y
Colaboradores muestran su acceso con sesión. Las funciones de IA y el
procesamiento de pagos externos quedan fuera del modo visitante. Las
superficies adicionales previstas en §3 y §5 se detallan como pendientes
en el seguimiento.

**Verificación nativa de IndexedDB.** En Edge, la migración preservó las
seis áreas previas y el acceso rápido. Dos escrituras del directorio
conservaron ambas altas. Una edición de negocio con revisión anterior se
rechazó. Un intento fuera del ámbito abortó la transacción con el stock
anterior intacto. Se comprobó el rechazo de lectura a una sesión activa y
el restablecimiento de todos los almacenes.

Dos pestañas enviaron ventas por 0,875 sobre el mismo saldo de 1,125.
Se aplicó una sola confirmación y la otra recibió el conflicto de versión.
El cálculo con precio manual de CLP 2.401 resultó en CLP 2.101. Repetir el
reparto con la misma clave devolvió la misma venta. Un fallo de cuota
inducido después de serializar la escritura conservó el saldo, el
historial y el resultado sin confirmar de ese intento.

**Verificación de Client.** El recorrido desde Negocios creó dos negocios,
un producto de CLP 1.500 y saldo 5,25 y confirmó 1,25 unidades por
CLP 1.875. Recuperó el historial y el reporte al recargar, comprobó el
comprobante disponible, el saldo final 4 y el aislamiento del segundo
negocio. Las vistas de Facturas y detalle de cuenta mostraron sus
bloqueos. Al restablecer desde Inicio, dos detalles abiertos dejaron de
mostrar sus negocios y la lista se vació. El catálogo se comprobó a
390 px y el recorrido hizo cero peticiones a la API o a otros orígenes.
El build de vista previa repitió la venta con efectivo y con reparto.
El importe incorrecto bloqueó la confirmación. El reparto de CLP 600
en efectivo y CLP 1.275 en tarjeta conservó una sola venta y el mismo
descuento de stock.

Un recorrido adicional verificó el código de barras con ceros iniciales,
el rechazo de duplicados conservando el borrador y una regla de precio
que aplicó el cambio vinculado tras confirmar. La recarga conservó los
precios y el stock. El lote focal del catálogo pasó 346 pruebas y el de
POS y compatibilidad pasó 195.

Pasaron 3.760 pruebas generales en 478 archivos y el lote final de
27 regresiones de almacenamiento, rutas, catálogo y POS. Pasaron el
tipado, build, lint con exclusión de experimentos preexistentes en
`.tmp/`, verificación UTF-8/LF y `knowledge:check`. El identificador de
release de conocimiento conservó el mismo valor.

### Fotos manuales de productos — 2026-12-01

El editor de Productos admite JPEG, PNG y WebP en demo. Client verifica
los bytes y dimensiones antes de decodificar. Conserva sólo la foto
normalizada a JPEG de hasta 1.024 píxeles por lado y 2 MiB, sin los metadatos
del archivo de origen. El guardado persiste los campos del producto y su foto
en una transacción de IndexedDB. Reemplazar o retirar participa en ese mismo
guardado. La previsualización del editor usa una URL local revocable. Las fotos
de cuenta siguen su propio flujo de almacenamiento autenticado.

`NEG-DEMO-05` recorrió en Edge el alta con PNG, la persistencia después de
recargar, el reemplazo por WebP y la revocación de la URL anterior. Comprobó
la entrada JPEG válida, el rechazo de contenido inválido conservando la vista
previa y la retirada de la foto tras otra recarga. La traza del recorrido
careció de solicitudes a la API o a almacenamiento remoto. Las regresiones
focales cubren límites, revisión obsoleta, fallo de escritura y ámbitos.
[QA de Negocios](../QA/Negocios.md).

**Catálogo y POS demo, 2026-12-29.** Productos muestra la miniatura en
tabla y tarjetas y permite ampliar la foto guardada. El selector y el
carrito del POS usan la misma foto local. La lectura paginada lleva el
`Blob` de los productos solicitados y cada vista crea y revoca su URL.
Los cambios confirmados en Productos actualizan los lectores de la demo.
[Caso NEG-DEMO-05](../QA/Negocios.md#casos) ·
[Incidente CLIENT-UI-41](../../ERRORES.md#client-ui-41--la-foto-guardada-sólo-aparecía-en-el-editor-demo).

## 13. QA y preparación de la activación — 2026-11-30

La ronda se realiza sobre los flujos locales implementados de DEMO-01 a
DEMO-05. El alcance del candidato incluye los 13 destinos públicos, la
presentación bloqueada de destinos privados y las operaciones locales
documentadas en §8 a §12. La
[evidencia DEMO-06](../evidence/demo-06-qa-and-release-rehearsal-20261130.md)
registra navegador, resultados por caso y límites del laboratorio. Se
mantienen los contratos, la comprobación de autoridad y los permisos
de Server.

### Preparación del release

1. Cerrar y verificar la matriz completa de §3 para el primer lanzamiento
   público. En Negocios, guardar horarios y fechas de visita en el navegador,
   incluido el día con hora por confirmar. Los envíos de recordatorios siguen
   requiriendo sesión. Las facturas manuales y los adjuntos permitidos usan
   datos y archivos locales. Revisar el egreso vinculado con la factura, los
   agregados de Resumen y los filtros de Caja. Listas incluye cantidades,
   checklist, copiado local y actividad. La matriz conserva los bloqueos de
   IA, OCR, servicios externos y operaciones sobre datos de cuenta.
2. Incorporar `VITE_DEMO_MODE` al contrato público de configuración de Client
   en una entrega de infraestructura con OFF. La variable del environment
   `production` acepta ausencia, cadena vacía y `false` como OFF. El valor
   exacto `true` activa ON. Los demás valores se rechazan. El build registra
   `demo_mode_enabled` en el manifiesto y en los metadatos del artefacto. La
   huella de configuración incluye ese booleano y permite que el preflight
   de Pages rechace el estado contrario al solicitado. El primer marcador de
   Pages emitido con esta huella actualiza la referencia anterior. Comprobar la
   selección de Client cuando sólo cambia el interruptor y el rechazo ON → OFF
   y OFF → ON. [Contrato operativo de CI/CD](../../ops/ci/README.md#interruptor-de-modo-demo).
3. Identificar y custodiar los builds ON y OFF compatibles, con la misma
   versión de esquema y el mismo contrato de API. Registrar el SHA de cada
   fuente, estado efectivo, hash del artefacto, versión PWA, origen y
   autor de la promoción. Usar el flujo de publicación validado y la
   selección exacta de ejecución e intento de CI del
   [plan de producción](99-production-deployment-and-cicd-plan.md).
   Preparar la ruta de recuperación en ese flujo antes de publicar ON.
4. Para este lanzamiento, servir ON y OFF en el mismo origen del laboratorio
   local y usar el Server compatible aislado. Verificar toda la matriz,
   sesiones y autoridad con una cuenta de QA `super_admin`, perfiles
   separados, trazas de visitante, actualización PWA y ON → OFF → ON.
   Crear marcadores distintos desde la UI de demo y desde la cuenta. Confirmar
   que cada marcador reaparece en su contexto después de iniciar y cerrar
   sesión. Registrar los mecanismos de autenticación, navegadores y
   dispositivos efectivamente utilizados. Las pruebas con OAuth sintético,
   WebKit automatizado, emulación móvil o HTTP loopback tienen alcance local.
   Registrar Google OAuth con cookies HTTPS, Safari real y móvil físico por
   separado cuando exista evidencia de esos entornos. La matriz de inferencia
   aplica a los casos autenticados correspondientes a su alcance.

### Activación y comprobación

1. El responsable del release confirma la matriz completa, la evidencia
   local y la ruta de recuperación a OFF. Fija `VITE_DEMO_MODE=true` en
   `production` antes del merge de activación a `master`. El push activa CI.
   Tras el CI exitoso, `cd-dispatch.yml` solicita `cd.yml` para ese SHA,
   ejecución e intento. CD publica el artefacto verificado tras el preflight y
   la validación del Server compatible. Este lanzamiento abarca todo el origen.
2. En Pages, comprobar despliegue, HTML, `pwa-release.json` y
   `service-worker.js` con la misma versión. En visitante limpio,
   comprobar Inicio, una escritura y recarga local, restablecimiento y
   los bloqueos con cero peticiones de producto. Verificar también la respuesta
   de una ruta privada sin sesión. Si una cuenta de QA está disponible para
   la comprobación en ese origen, verificar Login/refresh, salida a demo,
   autoridad y una lectura privada. Mantener el resultado por navegador y
   entorno junto al recibo y la identidad del release.
3. Detener la promoción o iniciar la reversión ante cualquier filtración de
   datos, petición privada de visitante, acceso a IA, regresión de sesión,
   fallo que comprometa persistencia/restablecimiento, o discrepancia
   de identidad o actualización PWA entre los assets y el despliegue.

### Reversión

1. Fijar `VITE_DEMO_MODE=false` en `production` antes del merge de reversión a
   `master`. El push genera un artefacto OFF de Client compatible con el
   Server y el esquema de IndexedDB del lanzamiento. Entregar con el mismo
   circuito de CI/CD y registrar el SHA, la ejecución e intento, el ID de
   Pages, los hashes y la versión PWA adoptada.
2. Confirmar las rutas privadas hacia Login desde una pestaña nueva y desde
   otra actualizada, y comprobar el acceso de la cuenta. Mantener
   `nodia-demo`, la copia cifrada de Teacher y los datos de cuenta. Evitar
   el restablecimiento de la demo, la limpieza del almacenamiento del sitio,
   la retirada del service worker y las reversiones de PostgreSQL.
3. Orientar el cierre con la actualización de Nodia o una pestaña nueva.
   Una pestaña que siga abierta puede conservar el documento ON hasta
   que aplique la actualización. Mantener las comprobaciones de autoridad
   del API durante la convivencia de versiones. Verificar el estado OFF en
   el navegador actualizado y volver a ON en el mismo origen del laboratorio
   para confirmar que se recuperan los registros guardados.

## 14. CV general y PDFs locales — 2026-12-08

En `/nodia-cv`, una visita anónima con la demo activa abre las tres
pestañas. **Perfiles** conserva la edición local. **Generar CV** usa un
perfil guardado de esa demo para producir y revisar su CV general.
**CV guardados** lista las versiones locales y permite recuperar el PDF
exacto. Cada versión conserva su archivo y sus metadatos de identificación
en IndexedDB aunque después se edite o retire el perfil de origen.

El acceso a **CV para oferta** muestra la indicación de iniciar sesión,
alcanzable con puntero y teclado. El CTA usa el Login normal y devuelve a
Nodia CV cuando la cuenta tiene acceso. La rama de demo se monta con
operaciones locales y registra cero solicitudes de catálogo, modelos,
generación, análisis o persistencia al Server o a proveedores.

Los perfiles existentes conservan sus claves. Las versiones y
sus PDFs usan claves propias del almacén local de CV.
**Restablecer demo** elimina también esos registros. Una sesión
iniciada abre la biblioteca de la cuenta.
Cuando se vuelve al modo visitante, se recupera la biblioteca del
navegador. Los casos de aceptación incluyen recarga, cambio de contexto,
restablecimiento y el bloqueo de las acciones de IA.
[Plan113 §31](113-nodia-cv-implementation-plan.md#31-cv-general-en-modo-demo--2026-12-08) ·
[QA de Nodia CV](../QA/nodiaCV.md#casos).

## 15. Nombre y selección de plantilla en CV guardados — 2026-12-09

La biblioteca de CV sugiere el próximo nombre automático y permite
editarlo antes de guardar. IndexedDB comprueba los duplicados y conserva
el registro y su nombre dentro de la misma transacción de escritura.
El lápiz actualiza el nombre de la versión existente. La vista previa
usa el archivo original para su plantilla y genera las demás a partir
del perfil archivado, con las solicitudes privadas fuera del recorrido
de visitante. El cambio de plantilla permite descargar archivos
independientes desde el mismo CV guardado.

[Plan113 §32](113-nodia-cv-implementation-plan.md#32-nombres-y-plantillas-en-cv-guardados--2026-12-09) ·
[QA de Nodia CV](../QA/nodiaCV.md#casos).

## 16. Visibilidad del catálogo en el POS demo — 2026-12-29

El selector del POS demo lista y busca los productos activos de su negocio
en IndexedDB. Un producto con control de stock, saldo cero y el permiso de
venta con saldo cero apagado aparece con un aviso de stock y no se puede
añadir al carrito. Reponer el saldo o habilitar el permiso permite
seleccionarlo con las reglas de venta vigentes del [Plan94 §51](94-business-point-of-sale-and-product-refactor.md#51-confirmación-ocr-ventas-con-stock-cero-y-reglas-de-precios--2026-11-29).
La búsqueda conserva el nombre y alias y se aplica antes de paginar.
[Caso NEG-DEMO-11](../QA/Negocios.md#casos) ·
[Incidente CLIENT-UI-40](../../ERRORES.md#client-ui-40--el-pos-demo-ocultaba-el-producto-recién-creado-sin-stock).

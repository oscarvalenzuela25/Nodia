# Progreso del MVP — Nodia

**Nodia Client · presupuesto de TBT móvil con sesión del Plan 37.**
La vista de Inicio se monta fuera del trabajo síncrono de
validación de sesión. La mediana de TBT es de 169 ms frente a
278 ms del control alternado. Se mantiene abierta la aceptación
de las demás métricas móviles.
[Recibo del montaje diferido](../evidence/web-performance/home-session-admission-2026-12-26.md).

**Nodia Client · rendimiento de Inicio con sesión del Plan 37.**
Inicio separa las entradas de demo y sesión y reduce en 27.692 bytes el
JavaScript transferido con sesión en móvil. La repetición final confirma
la mejora de LCP. El TBT mediano queda en 236 ms frente a 233 ms de R2.
El objetivo de 200 ms y el resto del presupuesto móvil siguen abiertos.
[Evidencia de Inicio](../evidence/web-performance/home-session-2026-12-26.md).

**Nodia Client · cierre editorial transversal del Plan 125.**
El candidato local pasó el recorrido con demo y con sesión sintética,
en móvil y escritorio. Ventas mantiene el foco visible al paginar.
La reversión preservó enlaces, borradores, preferencias y datos de
demo. Lighthouse de Inicio móvil mantiene abierta la aceptación de
rendimiento según el [Plan 37](37-web-performance-implementation-plan.md#objetivos-y-condiciones-de-aceptación).
[Recibo transversal](../evidence/nodia-client-editorial-closure-20261225.md).

**Nodia Client · cierre editorial local de Nodia CV.**
Se verificaron perfiles y LinkedIn, generación y recuperación controlada,
versiones, archivos y lector público en demo y con sesión sintética.
Guardar y salir devuelve a la misma fila. El idioma y la descarga
del lector conservan el foco durante la espera.
[Recibo de Nodia CV](../evidence/nodia-client-editorial-cv-20261225.md).

**Nodia Client · cierre editorial local de Nodia Teacher.**
Se verificaron el estudio con sesión, calendarios, tarjetas y lectura
descargada. La demo conserva sus ediciones locales. El lector reabre la
misma copia sin red y recupera el punto elegido al reconectar. La sesión
sintética registró cero despachos a proveedores.
[Recibo de Teacher](../evidence/nodia-client-editorial-teacher-20261225.md).

**Nodia Client · cierre editorial local de NodiaAI.**
Se verificaron la entrada visitante, el historial, el compositor, las
salidas de herramientas y la recuperación del mismo turno en móvil y
escritorio. El candidato conserva foco y borrador y estabiliza la lectura
inicial. La sesión sintética usó el router real y registró cero despachos.
[Recibo de NodiaAI](../evidence/nodia-client-editorial-nodia-ai-20261225.md).

**Nodia Client · cierre editorial local de Arriendos.**
Se verificaron Agenda, reservas, bloqueos, preparación y Caja en demo y
con sesión. La Agenda conserva el intervalo al cambiar de alojamiento y
espera los eventos de la nueva ventana. Quedaron registrados el recambio
del mismo día, el cierre de estadía, la devolución parcial y la recuperación
de un cobro. [Recibo de Arriendos](../evidence/nodia-client-editorial-rentals-20261225.md).

**Nodia Client · cierre editorial local de Finanzas personales.**
Se verificaron las cinco vistas en demo y con sesión, incluidos el agregado
de grupos solapados, el propietario autorizado y el saldo que conserva el
historial de pagos. General reserva espacio al cargar y las confirmaciones
mantienen sus controles disponibles con avisos visibles a 320 px.
[Recibo de Finanzas personales](../evidence/nodia-client-editorial-personal-finance-20261225.md).

**Nodia Client · cierre editorial local de Ventas y reportes.**
Se verificaron el total filtrado entre páginas, el detalle con retorno
de foco, la reimpresión y una sola anulación completa en móvil y
escritorio, en demo y con sesión. El alias de reportes abre Resumen
y las pruebas de NodiaAI cubrieron el contrato de lectura R17.
[Recibo de Ventas y reportes](../evidence/nodia-client-editorial-business-sales-reports-20261225.md).

**Nodia Client · cierre editorial local de Punto de venta.**
Se verificaron catálogo, carritos, lector, cantidades, cobro y comprobante
en demo y con sesión. El laboratorio comprobó deducción de stock, recibo
recuperado tras perder una respuesta y alta desde el lector con precio
editado.
[Recibo de Punto de venta](../evidence/nodia-client-editorial-market-pos-20261225.md).

**Nodia Client · cierre editorial local de Listas de Market y Checklist.**
Se verificaron alta y edición, cantidades fraccionarias, copia, actividad,
marcas compartidas y recuperación de foco en demo y con sesión. Los conflictos
conservaron el borrador o recuperaron la marca vigente.
[Recibo de Listas](../evidence/nodia-client-editorial-market-lists-20261225.md).

**Nodia Client · cierre editorial local de OCR desde Productos.**
Se verificaron documento, selección de IA, cancelación, revisión de filas
y recuperación de borradores. Demo ofrece Login en Productos. NEG-12/14 con
proveedores reales quedan pendientes por falta de conexiones elegibles en
el laboratorio.
[Recibo de OCR](../evidence/nodia-client-editorial-market-product-ocr-20261225.md).

**Nodia Client · cierre editorial local de Facturas.**
Se verificaron filtros, edición manual, actividad y recuperación
de adjuntos en demo y con sesión, con entradas desde Resumen y
Caja. Retirar y restaurar la categoría conservó un único egreso.
[Recibo de Facturas](../evidence/nodia-client-editorial-market-invoices-20261225.md).

**Nodia Client · cierre editorial local de Proveedores y Contactos.**
Pasaron el catálogo, filtros, actividad, edición y horarios en demo
y con sesión. Se verificaron recuperación de lectura y retorno de
foco, y el CSV con sesión.
[Recibo de Proveedores y Contactos](../evidence/nodia-client-editorial-market-providers-contacts-20261225.md).

**Nodia Client · cierre editorial local de la ficha privada de producto.**
Con sesión se verificaron identidad, estados, galería, edición,
conflictos y recuperación por recibo. La portada coincide en ficha,
catálogo y POS.
[Recibo de la ficha privada](../evidence/nodia-client-editorial-business-product-detail-20261225.md).

**Nodia Client · cierre editorial local de Productos de Market.**
En demo y con sesión pasaron catálogo, filtros, acciones, edición,
actividad, imagen e historial. En sesión se verificaron importación
y exportación CSV.
[Recibo de Productos](../evidence/nodia-client-editorial-business-products-20261225.md).

**Nodia Client · cierre editorial local de Caja.**
Caja se verificó en demo y con sesión. Pasaron filtros, movimientos,
categorías, recuperación del recibo y retorno de foco. Retirar y restaurar
la categoría de la factura recuperó su único egreso.
[Recibo de Caja](../evidence/nodia-client-editorial-business-cash-20261225.md).

**Nodia Client · cierre editorial local de Detalle y Resumen.**
Cabecera plegable, navegación de Market, indicadores y visor se
verificaron en demo y con sesión. Facturación conserva su selector de
mes y Caja muestra el período civil de su consulta.
[Recibo de Detalle y Resumen](../evidence/nodia-client-editorial-business-detail-20261225.md).

**Nodia Client · cierre editorial local del listado de Negocios.**
El catálogo comparte patrón en demo y con sesión. Pasaron filtros,
paginación, edición, actividad, alta de colaborador y retorno de foco.
[Recibo de Negocios](../evidence/nodia-client-editorial-business-directory-20261225.md).

**Nodia Client · cierre editorial local de Configuraciones.** C6 aplica
el patrón a Notificaciones y recupera el foco tras cambios de suscripción
y reintentos. El QA en móvil y escritorio incluyó una regresión de las
seis rutas y sus controles compartidos.
[Recibo C6 y cierre C0–C6](../evidence/nodia-client-editorial-notifications-20261225.md).

**Nodia Client · cierre editorial local C5.** Proveedores de IA adopta el
patrón de Configuraciones. Pasaron conexiones, claves, sesión, selección
y retorno de foco en móvil y escritorio. El laboratorio verificó
identidad, persistencia y elección exacta. La inferencia real continúa
pendiente por selección.
[Recibo de Proveedores de IA](../evidence/nodia-client-editorial-ai-providers-20261225.md).

**Nodia Client · cierre local C4.** Módulos y grupos adoptan el catálogo
editorial de Usuarios. Pasaron perspectivas, filtros, editores e iconos.
El reordenamiento con teclado y arrastre devuelve el foco y recupera el
orden por lectura tras un resultado incierto.
[Recibo de Módulos y grupos](../evidence/nodia-client-editorial-modules-20261225.md).

**Nodia Client · cierre local C2–C3.** Roles y Acciones adoptan el catálogo
editorial de Usuarios. Pasaron el QA móvil y de escritorio, la recuperación
de borradores y foco, y los controles de autoridad y persistencia en
laboratorio.
[Recibo de Roles y Acciones](../evidence/nodia-client-editorial-roles-actions-20261225.md).

**Nodia Client · cierre local C0–C1.** Usuarios adopta el catálogo editorial
de Portafolio. Pasaron filtros, reglas de paginación, reflujo, edición y
recuperación en laboratorio.
[Recibo de catálogo y Usuarios](../evidence/nodia-client-editorial-users-20261225.md).

**Nodia Client · cierre local I07–I15.** El marco de Inicio, la navegación,
el ingreso y la recuperación adoptan el diseño de Portafolio. Pasaron la
comparación de barra superior, el foco de capas, el regreso de sesión y la
actualización PWA con borrador.
[Recibo de marco y recuperación](../evidence/nodia-client-editorial-shell-20261225.md).

**Nodia Client · cierre local I01–I06.** Inicio adopta la composición
editorial de Portafolio en demo y con sesión. Pasaron la retícula y el
foco en móvil y escritorio, el catálogo de una sesión local y el
guardado y restablecimiento de demo ante fallos y conflictos.
[Recibo de portada](../evidence/nodia-client-editorial-home-20261225.md).

**Nodia Client · base MUI editorial en Inicio.** El candidato local
adopta las esquinas rectas del tema en acciones, selector, confirmación
y alertas del contenido de `/`. Pasaron el teclado, el foco y el control
de alcance sobre la barra superior y Ecommerce. El corte preparó la
portada de demo y sesión. [Recibo](../evidence/nodia-client-editorial-mui-20261225.md).

**Ajustes IA · rotación de modelos Agentic, 2026-12-24.** Una
migración sustituye Hydrogen por Helium en el catálogo y las
preferencias de las conexiones existentes. Codex queda configurado
con Terra y Sol 6.2. Helium Medio completó un turno de Nodia en
el piloto SDK y conservó el resultado al reabrirlo.
[Contrato](ai-provider-feature-contract.md#rotación-del-catálogo-agentic--2026-12-24) ·
[QA](../evidence/gemini-helium-agentic-20261224.md).

**Nodia DB · cierre del Plan 124 para preparar release.** El lienzo
reduce el trabajo al encuadrar esquemas densos y recupera el detalle
al ampliar o interactuar con una tabla. Exportar abre en un solo
modal. Pasaron la comparación visual con Portafolio, el QA de
escritorio y móvil emulado, y la descarga completa con 100 y
500 tablas. [Recibo de cierre](../evidence/nodia-db-editorial-dense-canvas-20261223.md).

**Nodia DB · adopción en preview del Plan 124, 2026-12-23.** El
[PR 292](https://github.com/oscarvalenzuela25/Nodia/pull/292) pasó
CI y se integró en `development` con `528804424`. Se verificaron
CI de la rama, Pages, lectura con Orca y reversión con los
paquetes de ambos builds. Exportar con 500 tablas tarda 912 ms
en móvil y 859 ms en escritorio en la primera apertura.
[Recibo de adopción](../evidence/nodia-db-editorial-adoption-20261223.md).

**Nodia DB · QA y entrega local DB-UI-07, 2026-12-23.** Se consolidaron
P01–P13, foco, accesibilidad automatizada, zoom al 200 % y reversión
en el mismo origen. Con 500 tablas la mediana de vista previa JSON
pasó de 911 a 336 ms en móvil y de 930 a 287 ms en escritorio.
La respuesta visible del build final quedó entre 46 y 70 ms.
[Recibo de entrega local](../evidence/nodia-db-editorial-delivery-20261223.md).

**Nodia DB · formatos y trabajo sin conexión DB-UI-06, 2026-12-23.**
El candidato aplica el diseño editorial a importación, exportación y
datos de prueba. Se verificaron reintentos, foco, 17 exportaciones,
y edición, guardado, reapertura y respaldo sin red en una pestaña
preparada. Con 500 tablas, la apertura y la vista previa de
exportación superaban el objetivo en este corte. [QA de formatos](../evidence/nodia-db-editorial-formats-20261223.md).

**Nodia DB · comandos, inspector y edición DB-UI-05, 2026-12-23.**
El candidato aplica el acabado editorial a comandos, estructura,
DBML y modales de entidad. Pasaron teclado, foco al cruzar 599/600,
reintento de DBML, borradores inválidos y guardado. Las aperturas
repetidas de comandos mejoraron con 500 tablas. Los costes pendientes
de primer acceso y listas densas quedan en la evidencia.
[QA del editor](../evidence/nodia-db-editorial-workbench-20261223.md).

**Nodia DB · lienzo editorial DB-UI-04, 2026-12-23.** El candidato alinea
tablas, campos y relaciones con Portafolio. Se verificaron paneo,
zoom, encuadre, gestos, recarga y salidas a 390 y 1440 px. La prueba
con 100 y 500 tablas confirma menos trabajo al mover la cámara.
El encuadre completo de 500 conserva margen de mejora. DB-UI-05
queda pendiente. [QA del lienzo](../evidence/nodia-db-editorial-canvas-20261223.md).

**Nodia DB · cierre local de DB-UI-03, 2026-12-23.** Pasaron
portada, tour, acceso directo, Biblioteca y recuperación. Reabrir el
archivo activo conserva su historial y evita reconstruir el lienzo.
Se verificaron persistencia, conflicto y traslado en perfiles locales.
El siguiente alcance es DB-UI-04.
[QA de acceso y biblioteca](../evidence/nodia-db-editorial-access-20261223.md).

**Nodia DB · cierre local de DB-UI-02, 2026-12-23.** Las doce
filas de controles y capas tienen QA registrado. El refresco de
Biblioteca conserva filas y posición. Los fallos de guardado
mantienen el borrador y ofrecen reintento. El primer pendiente
es DB-UI-03, acceso, biblioteca y archivo activo.
[Cierre local](../evidence/nodia-db-editorial-bases-20261222.md#cierre-local-de-db-ui-02).

**Nodia DB · Biblioteca y Estructura, 2026-12-23.** La fila
02.10 alinea cabeceras, pie y reglas con Portafolio. Estructura
conserva su instancia, filtro, foco, scroll y DBML al cruzar
599/600 px. Biblioteca mantiene las acciones y deja un fondo
atenuado cuando se abre un diálogo encima.
[Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-0210--drawer-y-panel-persistente).

**Nodia DB · confirmaciones y reintento, 2026-12-22.** La fila
02.9 presenta el error junto a las acciones y conserva el
borrador. Las confirmaciones nombran el objeto, enfocan la
acción segura y requieren activación expresa para borrar,
reemplazar o descartar.
[Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-029--editordialog-y-confirmaciones).

**Nodia DB · diálogos compartidos, 2026-12-22.** La fila 02.8
aplica los títulos y las reglas de Portafolio. El cuerpo se
desplaza entre el título y las acciones. El QA verificó el
último campo con teclado móvil emulado, la vuelta al foco y
un solo guardado bajo intentos repetidos.
[Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-028--workspacedialog-y-dialogsection).

**Nodia DB · controles de color, 2026-12-22.** La fila 02.7
adopta el borde y el foco de Portafolio. Se verificaron la
entrada hexadecimal, la recuperación tras un valor inválido,
la vista previa local y el retorno al valor histórico tras
Deshacer y recargar. [Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-027--formcolor-y-tablecolorpicker).

**Nodia DB · casillas e interruptores, 2026-12-22.** La fila
02.6 alinea los booleanos con Portafolio. Se verificaron foco,
teclado, cancelación, cuadrícula, guardado automático y
bloqueo durante una escritura. El generador redujo el DOM de
la selección de tablas y mejoró los tiempos de cambiar una
casilla y quitar toda la selección.
[Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-026--formflag-checkbox-y-switch).

**Nodia DB · ChoiceCards e iconos de motor, 2026-12-22.** La fila
02.5 integra radios visibles, retícula de motores y filas de
destino con texto adaptable. Se verificaron teclado, estados
deshabilitados, carpeta de nombre largo y los iconos locales.
El QA registró tiempos de selección y apertura con 100 y 500
tablas y la variación del importador en el editor denso.
[Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-025--choicecards-e-iconos-de-motor).

**Nodia DB · selects, 2026-12-22.** La fila 02.4 integra contorno
editorial, opciones largas con reflujo y selección visible. Se
verificaron teclado, foco, orden persistido y límites de la lista.
La comparación de 100 y 500 tablas cerró en laboratorio.
[Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-024--selects-simples-y-múltiples).

**Nodia DB · campos de texto, 2026-12-22.** La fila 02.3 aplica
bordes finos, etiquetas visibles y foco editorial. Editar campo
asocia la validación al control y conserva el borrador hasta
corregirlo. QA local comprobó IME, texto multilínea, reapertura
y edición con 100 y 500 tablas. [Recibo](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-023--campos-de-texto-y-recuperación).

**Nodia DB · iconos y tooltips, 2026-12-22.** La fila 02.2 unifica
iconos de acción en el lienzo, biblioteca y diálogos. Escape cierra
primero la ayuda al usar teclado o ratón dentro de un diálogo.
El candidato pasó cinco perfiles visuales y conserva la cabecera
protegida. [QA de iconos](../evidence/nodia-db-editorial-bases-20261222.md#db-ui-022--iconos-y-tooltips).

**Nodia DB · bases editoriales, 2026-12-22.** Referencia de Portafolio
contrastada con el build de `b5204b25d` y diagramas de 100 y 500 tablas.
El candidato activa la tipografía editorial en la portada y preserva
la geometría de los controles superiores. Pasaron la regresión local
los botones de portada y formularios, con la acción primaria de ancho
completo en móvil. Comparación y mediciones en el
[recibo del piloto](../evidence/nodia-db-editorial-bases-20261222.md).

**Diseño editorial de DB y Client.** El [Plan 124](124-nodia-db-editorial-ui.md)
define el piloto por componente y la medición del lienzo. El [Plan 125](125-nodia-client-editorial-ui.md)
empieza en Inicio, sigue por Configuraciones y después por productos.
Ecommerce queda aplazado. La referencia de Portafolio y la conservación de
los controles superiores quedan en las instrucciones de ambos proyectos.
El inventario corresponde a `b5204b25d`.

**Nodia CV, traducción de LinkedIn V3 — 2026-12-18.** El candidato local
traduce el borrador entre ES y EN para el titular con sesión. Confirma si
el destino tiene texto y bloquea el editor durante la operación.
Chromium verificó ambos sentidos con una sesión de Nodia en laboratorio
y OpenAI API key, `gpt-6.1-terra` en Medio. Cada solicitud consumió un
intercambio y cerró con ACK. Pasaron también HTTP con PostgreSQL aislado
y los transportes Agentic controlados. [Plan123 §5](123-nodia-cv-linkedin-content-plan.md#5-v3--traducción-esen-del-borrador).

**Nodia CV, contenido de LinkedIn — 2026-12-18.** V1 y V2 se publicaron
por separado, con Server antes de Client en ambas. V1 permite edición
manual en cuenta y demo. V2 añade generación por campo para cuenta.
LV2-02 completó 40 de 40 combinaciones de inferencia real en Medio
en laboratorio.
[Plan123](123-nodia-cv-linkedin-content-plan.md) · [QA V1](../evidence/nodia-cv-linkedin-v1-local-20261217.md) ·
[QA V2 controlado](../evidence/nodia-cv-linkedin-v2-local-20261217.md) ·
[QA V2 real](../evidence/nodia-cv-linkedin-v2-real-20261218.md) ·
[Evidencia de entrega](../evidence/nodia-cv-linkedin-delivery-20261218.md).

**Borradores manuales de OCR — 2026-12-16.** El candidato local incorpora borradores
con nombre y adjunto, corrección desde el punto rojo y precios en pesos enteros.
El OCR guarda productos por fila. Las facturas se registran en su sección. La integración
HTTP con PostgreSQL 16 aislado verificó el retiro del producto del borrador en la
misma transacción, la idempotencia de stock y los conflictos. La adopción y
aceptación por entorno siguen pendientes. [Plan122](122-invoice-ocr-manual-drafts-plan.md).

**Nodia CV — contacto público, 2026-12-15.** El candidato local compacta la
barra de lectura, añade copia de correo y teléfono y abre los enlaces web
de contacto en otra pestaña. El editor reúne bandera, prefijo y número
nacional en un solo campo. Chile encabeza el selector. Cada idioma permite
habilitar el enlace de WhatsApp con el mismo formato que Market.
[Plan113 §34](113-nodia-cv-implementation-plan.md#ajustes-del-contacto-público) ·
[QA de contacto público](../evidence/nodia-cv-contacto-20261215.md) ·
[QA del campo Teléfono](../evidence/nodia-cv-telefono-20261215.md).

**Nodia CV — ajustes de editor y lectura, 2026-12-15.** El candidato local
incorpora controles de lectura Nodia y 44 fondos, edición ES/EN por pestaña,
estado de proyectos y mejoras del visor y del retorno al listado. Se
comprobaron los 14 comentarios en Edge con Client, Server y PostgreSQL
aislados. [Plan113 §34](113-nodia-cv-implementation-plan.md#34-ajustes-de-lectura-y-edición--2026-12-15) ·
[QA y capturas](../evidence/nodia-cv-browser-polish-20261215.md).

**Nodia CV — integración bilingüe, 2026-12-13.**
El candidato incorpora el alcance de edición y publicación del PR #207.
El ensayo de esquema pasó con la migración al final del historial.
Se añadieron regresiones de recuperación por idioma, retiro de acceso
público, borradores concurrentes y huellas PDF. La IA de este corte usó
transporte controlado.
[Evidencia](../evidence/nodia-cv-multilingual-local-20261210.md#integración-sobre-development--2026-12-13).

**Nodia Ecommerce — Market de referencia, 2026-12-13.**
Se preparó un único negocio de prueba con Server y PostgreSQL locales.
El `super_admin` dueño gestionó el catálogo privado. El resto de accesos
de Ecommerce en esa instalación va a Market demo. Compras
deshabilitadas y corte estable en pausa.
[Evidencia](../evidence/ecommerce-reference-pilot-market-20261213.md).

**Nodia Ecommerce — EC-F2-04 y EC-F2-06, 2026-12-13.**
Pasaron la publicación de Para la once y los filtros de Marca y
Presentación con el surtido sintético del piloto sobre `development`.
El surtido comercial sigue pendiente de confirmación. Compras
deshabilitadas y corte estable en pausa.
[Evidencia de QA](../evidence/ecommerce-f2-pilot-assortment-20261213.md).

**Nodia Ecommerce — EC-F1-22 recuperación, 2026-12-13.**
Se restauraron dos tiendas ficticias en PostgreSQL desechable.
La reconciliación recuperó un pago y un reembolso simulados sin duplicarlos.
Pasaron los ensayos complementarios de posventa, avisos, conciliación,
privacidad de solicitudes y reversión de esquema. Fintoc se configura
al final. Las compras siguen deshabilitadas y el corte estable en pausa.
[Recibo de laboratorio](../evidence/ecommerce-f1-22-recovery-lab-20261213.md).

**Nodia Ecommerce — EC-F1-21 preactivación, 2026-12-13.**
Pasaron publicación, cambio de precio, retiro y recuperación del
catálogo sintético. El dominio estable conserva su captura y las
compras siguen deshabilitadas. El usuario autorizó continuar con
EC-F1-22 en laboratorio. El corte comercial permanece en pausa.
[Recibo](../evidence/ecommerce-f1-21-catalog-preflight-20261213.md).

**Nodia Ecommerce — EC-F1-20 comercial, 2026-12-13.**
La CI del candidato corregido pasó la instalación limpia, la migración
desde F1.1 y el ensayo del paquete SSR en dos tiendas sintéticas.
EC-F1-20 comercial queda verificado. Sigue la preactivación de EC-F1-21
con compras y corte estable en pausa.
[Evidencia de staging](../evidence/ecommerce-f1-20-commercial-staging-20261212.md) ·
[CI](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49062638993).

**Nodia Ecommerce — EC-F1-19 comercial, 2026-12-12.**
La vitrina y Market operaron tres pedidos en dos tiendas sobre el mismo
Server. Se verificaron la recuperación de un intento en PostgreSQL y
los reportes separados por tienda. Fintoc se probó con simulador.
Compras deshabilitadas y corte estable en pausa.
[Evidencia](../evidence/ecommerce-f1-19-commercial-candidate-local-20261212.md) ·
[Sigue EC-F1-20 comercial](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-20--paquete-staging-y-migración).

**Nodia Ecommerce — EC-F1-18, 2026-12-12.**
Market incorpora Pedidos, Conciliación, Informes y Privacidad. El
laboratorio usa dos negocios y datos sintéticos. Las compras siguen
deshabilitadas y el corte estable continúa en pausa. Fintoc se configura
al final. [Evidencia](../evidence/ecommerce-f1-18-market-operations-local-20261212.md). Sigue [EC-F1-19, integración comercial](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-19--integración-y-qa-por-alcance).

**Nodia Ecommerce — EC-F1-17, 2026-12-12.**
El laboratorio verificó la copia del contrato, siete avisos de servicio y
el registro de ventas y ajustes con dos modelos fiscales sintéticos.
Sin correo ni emisión real. Fintoc se configura al final. Compras
deshabilitadas y corte estable en pausa. [Evidencia](../evidence/ecommerce-f1-17-communications-local-20261212.md).
Sigue [EC-F1-18, panel de pedidos y operación](../features/nodia-ecommerce/implementation/client-and-storefront.md#ec-f1-18--panel-de-pedidos-y-operación).

**Nodia Ecommerce — EC-F1-16, 2026-12-12.**
Conciliación y reportes verificados por API con PostgreSQL y un
extracto sintético. El control de Bruma cuadró en 32.570 CLP.
Configuración de Fintoc al final, compras deshabilitadas y corte
estable en pausa. [Laboratorio](../evidence/ecommerce-f1-16-settlements-local-20261212.md). Sigue [EC-F1-17, avisos y documentos fiscales](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-17--avisos-y-documentos-fiscales).

**Nodia Ecommerce — EC-F1-15, 2026-12-12.**
Se verificaron devoluciones parciales, reintegro autorizado y
reembolsos en PostgreSQL y Fintoc simulado. El seguimiento privado
distingue entrega, devolución y pago. Compras deshabilitadas y corte
estable en pausa. Configuración externa al final.
[Laboratorio](../evidence/ecommerce-f1-15-aftercare-local-20261212.md). Sigue [EC-F1-16, conciliación de liquidaciones, diferencias y reportes](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-16--conciliación-de-liquidaciones-diferencias-y-reportes).

**Nodia Ecommerce — EC-F1-14, 2026-12-12.**
En laboratorio se verificaron la administración de pedidos por API, los
permisos de tienda, el despacho, el retiro y la cancelación. Los cobros
previos o tardíos quedan en revisión. Compras deshabilitadas, Fintoc sin
configurar y corte estable en pausa.
[Resultados](../evidence/ecommerce-f1-14-orders-fulfillment-local-20261212.md) ·
[EC-F1-15, devoluciones, reembolsos y reintegro a stock](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-15--devoluciones-reembolsos-y-reintegro-a-stock).

**Nodia Ecommerce — EC-F1-13, 2026-12-12.**
Dos vitrinas de laboratorio verificaron carrito, cotización, pago simulado
y consulta privada. El correo queda para F1-17 y Fintoc para el final.
Compras deshabilitadas y corte estable en pausa.
[Resultados](../evidence/ecommerce-f1-13-storefront-purchase-local-20261212.md) ·
[EC-F1-14, pedidos, despacho, retiro y cancelación](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-14--órdenes-despacho-retiro-y-cancelación).

**Nodia Ecommerce — EC-F1-12D y E, 2026-12-12.**
Verificados en laboratorio reembolsos parciales y totales, comisión y saldo,
confirmación de pedidos con stock, pagos tardíos y revisión de diferencias.
Fintoc sin configurar. Compras deshabilitadas y corte estable en pausa.
[Resultados](../evidence/ecommerce-f1-12de-fintoc-refunds-settlement-local-20261212.md) ·
[EC-F1-13, carrito, pago y seguimiento en local](../features/nodia-ecommerce/implementation/client-and-storefront.md#ec-f1-13--carrito-pago-y-seguimiento).

**Nodia Ecommerce — EC-F1-12C, 2026-12-12.**
Verificados webhooks firmados, deduplicación y recuperación ante
interrupciones y señales contradictorias en PostgreSQL local. Sin cuentas
configuradas ni cobros. Compras deshabilitadas y corte estable en pausa.
[Resultados](../evidence/ecommerce-f1-12c-fintoc-webhooks-local-20261212.md) ·
[EC-F1-12D, reembolsos simulados](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-12d--reembolsos-simulados).

**Nodia Ecommerce — EC-F1-12B, 2026-12-12.**
Tarjeta y transferencia simuladas con dos tiendas y diez pedidos en
PostgreSQL. Sin cobros ni cambios de stock. Configuración al final,
compras deshabilitadas y corte estable en pausa.
[Resultados](../evidence/ecommerce-f1-12b-fintoc-payments-local-20261212.md) ·
[EC-F1-12C, webhooks y recuperación en local](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-12c--webhooks-y-conciliación-local).

**Nodia Ecommerce — EC-F1-12A, 2026-12-12.**
Fintoc primero. Adaptador interno de sesiones implementado y verificado
con dos comercios, PostgreSQL y HTTP local. Sin cuentas ni pagos externos.
La configuración del proveedor queda para el final. Compras deshabilitadas
y corte estable en pausa. [Resultados](../evidence/ecommerce-f1-12a-fintoc-local-20261212.md) ·
[EC-F1-12B, tarjeta y transferencia simuladas](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-12b--tarjeta-y-transferencia-simuladas).

**Nodia Ecommerce — EC-F1-11, 2026-12-12.**
Confirmación invitada, reserva atómica y apertura única verificadas
con Nest, PostgreSQL y preparación sintética en dos tiendas. Sin cobros.
Compras deshabilitadas y corte estable en pausa.
[Resultados de EC-F1-11](../evidence/ecommerce-f1-11-guest-attempts-20261212.md) ·
[EC-F1-12, señales y conciliación](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-12--psp-señales-y-conciliación-técnica).

**Nodia Ecommerce — EC-F1-10, 2026-12-12.**
Carrito de invitado, configuración de entrega e impuestos y cotizaciones
verificados en Nest y PostgreSQL aislados. Naranjo y Bruma reprodujeron
los tres totales de ensayo. Sin reserva ni pedido al cotizar.
Compras deshabilitadas y corte estable en pausa.
[Pruebas de EC-F1-10](../evidence/ecommerce-f1-10-cart-quotes-20261212.md) ·
[EC-F1-11, pedido e intento con reserva](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-11--confirmación-invitada-pedido-y-reserva).

**Nodia Ecommerce — EC-F1-09, 2026-12-12.**
POS, Productos y OCR respetan las reservas del inventario compartido
en laboratorio. Market consulta saldos y la vitrina recibe sólo la
clase de disponibilidad. Compras deshabilitadas y corte estable en pausa.
[Pruebas y límites](../evidence/ecommerce-f1-09-shared-inventory-20261212.md) ·
[EC-F1-10, carrito y cotización](../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md#ec-f1-10--carrito-y-cotización-reproducible).

**Nodia Ecommerce — cierre comercial EC-F0-07, 2026-12-12.**
El cierre fijó EC-F1-09 como siguiente paso en laboratorio. POS, Productos y OCR
deben respetar los compromisos sobre Product. La reserva local y
la confirmación remota del pago tienen vigencias independientes.
Compras deshabilitadas y corte estable en pausa.
[Decisiones y dependencias](../features/nodia-ecommerce/implementation/f0-commerce-handoff.md) ·
[Pruebas de cierre](../evidence/ecommerce-f0-07-commerce-handoff-20261212.md).

**Nodia Ecommerce — perfil comercial EC-F0-06, 2026-12-12.**
Naranjo y Bruma tienen muestras de despacho, retiro, IVA, devolución
y conciliación. Sigue el cierre comercial EC-F0-07. El comercio real
queda pendiente. Compras deshabilitadas y corte estable en pausa.
[Perfil](../features/nodia-ecommerce/implementation/commerce-pilot-profile.md) ·
[Ensayo de laboratorio](../evidence/ecommerce-f0-06-commerce-profile-20261212.md).

**Nodia Ecommerce — pasarela EC-F0-05, 2026-12-12.** Webpay Plus
estándar REST v1.2 fue calificado en integración y queda como
candidato inicial de EC-F1-12. PostgreSQL comprobó recuperación del
pago incierto y tratamiento del tardío. Mercado Pago requiere una
cuenta de pruebas por modalidad. Sigue el perfil comercial EC-F0-06.
Compras deshabilitadas y corte estable en pausa.
[Resultados y condiciones](../evidence/ecommerce-f0-05-payment-qualification-20261212.md).

**Nodia Ecommerce — inventario compartido EC-F0-04, 2026-12-12.**
PostgreSQL comprobó que releer los compromisos tras bloquear Product
protege la última unidad en el candidato. POS, Productos y OCR
requieren la barrera común de EC-F1-09. Sigue EC-F0-05 para calificar
la pasarela. Las compras siguen deshabilitadas y el corte estable
queda en pausa.
[Ensayo y condiciones de integración](../evidence/ecommerce-f0-04-shared-inventory-20261212.md).

**Nodia Ecommerce — primer corte de F2, 2026-12-12.** Market edita y
publica colecciones manuales y atributos de ficha o variante. La
vitrina filtra por la proyección vigente y conserva la oferta del SKU
coincidente. Dos tiendas sintéticas pasaron en laboratorio. Se midió
la consulta con 160 fichas. Las compras siguen deshabilitadas y el
corte estable queda en pausa.
[QA y medición](../evidence/ecommerce-f2-first-catalog-20261212.md).

**Nodia Ecommerce — EC-F1-21E, 2026-12-12.** La demo y la vitrina
privada pasaron en Cloudflare Pages preview. Se midió CPU de
la Function, se verificaron cabeceras y compras bloqueadas y se
cotejó el despliegue estable. El corte del dominio sigue en pausa.
[Vitrinas y medición](../evidence/ecommerce-f1-21e-reference-pages-preview-20261212.md).

**Nodia Ecommerce — EC-F1-21D, 2026-12-12.** Ajustes abre la vitrina
privada del dueño activo y administra escenarios de demo por actor. El
laboratorio verificó la publicación sin dominio público, el retiro de
medios al desactivar, la revocación de sesión y las simulaciones con
compras deshabilitadas.
[Resultados y limpieza](../evidence/ecommerce-f1-21d-reference-settings-20261212.md).

**Nodia Ecommerce — EC-F1-21C, 2026-12-12.** Market demo carga Ecommerce
al abrir la pestaña y conserva una selección activa en IndexedDB. El
visor muestra la publicación local y descarta el catálogo al cambiar de
negocio. El QA confirmó aislamiento de dos perfiles, login y logout, y
cero escrituras de negocio en Server. El Resumen ya no muestra el aviso
falso.
[Resultados y limpieza](../evidence/ecommerce-f1-21c-market-demo-20261212.md).

**Nodia Ecommerce — EC-F1-21B, 2026-12-12.** Seed idempotente del
negocio protegido del dueño `super_admin`. Market abrió con Ecommerce
inactivo. Activar creó el borrador y desactivar o reactivar conservó
sus datos. La integración PostgreSQL y el QA de Client pasaron con
las compras deshabilitadas. Sigue EC-F1-21C para Market demo.
[Prueba y operación](../evidence/ecommerce-f1-21b-reference-seed-20261212.md).

**Nodia Ecommerce — laboratorio EC-F1-21A, 2026-12-12.** Market abrió
Productos con Ecommerce inactivo y cargó la pestaña al seleccionarla.
Dos prototipos verificaron la demo local y la vitrina privada del dueño
con Server, con las compras deshabilitadas. Sigue EC-F1-21B para seed y
activación explícita.
[Resultados y pendientes](../evidence/ecommerce-f1-21a-reference-lab-20261212.md).

**Nodia Ecommerce — revisión de EC-F1-21, 2026-12-12.** El PR #212 quedó
integrado en `development` y el preview de Pages fue verificado. El corte
público en el dominio de Nodia queda en pausa. Se confirmó la plantilla
comercial reutilizable con ajustes a pedido. La propuesta dedica el host
a demo y prueba privada. Se precisó el arranque con Market y Ecommerce
inactivo y el acceso de prueba reservado al `super_admin` dueño.
EC-F1-21A es el primer trabajo de laboratorio
tras confirmar el alcance. Las compras siguen deshabilitadas.
[Propuesta](../features/nodia-ecommerce/implementation/reference-template-and-demo.md) ·
[Preview verificado](https://2409ecda.nodia-ecommerce-pilot.pages.dev/) ·
[PR #212](https://github.com/oscarvalenzuela25/Nodia/pull/212).

**Nodia DB — renovación visual, 2026-12-15.** El candidato local
renueva los modales, añade el acceso al portal, extiende la cuadrícula
por el fondo y acerca Estructura y DBML a la experiencia de edición
anterior. La revisión elimina el borde del lienzo, corrige el desplegable
de búsqueda y guarda el documento antes de abrir Nuevo diagrama. Pasaron
241 pruebas en esa ronda. El ajuste posterior añadió id INTEGER como clave
primaria inicial, nombre de archivo sugerido y las acciones + del inspector.
El corte de color y conexiones añade el selector directo y revela puntos
al arrastrar sobre otra tabla. Pasaron 251 pruebas y recorridos en Chrome
con datos sintéticos.
[Plan 120](120-nodia-db-migration-plan.md#renovación-de-modales-y-editor--2026-12-15) ·
[Verificación local](../evidence/nodia-db-visual-refresh-20261215.md).

**Nodia DB — paridad del lienzo, 2026-12-13.** El candidato local
encuadra JSON históricos sin cámara, conserva posiciones y restaura
el trabajo con relaciones y estructura. Se comprobó la reapertura de
la copia de referencia con 10 tablas, 68 campos y 8 relaciones.
[Plan 120](120-nodia-db-migration-plan.md#revisión-del-lienzo-y-de-la-apertura-json--2026-12-13) ·
[Verificación local](../evidence/nodia-db-editor-parity-20261213.md).

**Nodia DB y acceso al portal — 2026-12-13.** La ronda de interfaz
verificó el inicio con una cuadrícula a pantalla completa, una biblioteca
lateral y un recorrido accionable. La preparación sin conexión se hace
en segundo plano. El diagnóstico del login registró que el API público
rechazó el origen del portal nuevo. La activación de ese origen en
producción queda pendiente.
[Interfaz y QA](../evidence/nodia-db-workspace-20261213.md) ·
[Diagnóstico del login](14-authentication.md#portal-nodia-toolscv--2026-12-13).

**Nodia DB y Noticias — 2026-12-12.** El candidato desde development
incorpora Nodia DB debajo de Inicio y comparte paleta y modo entre
Client y DB. Chrome verificó demo, sesión sintética, enlace al editor
y recuperación de la preferencia. Server y Client retiran Noticias.
El comparativo funcional encontró diferencias de plantillas, importación
inversa y servicios históricos. [QA del candidato](../evidence/nodia-db-navigation-20261212.md) ·
[Paridad entre sitios publicados](../evidence/nodia-db-parity-live-20261212.md) ·
[Retiro de Noticias](105-on-demand-tech-news.md#20-retiro-de-noticias--2026-12-12).

**Nodia DB — DB-07, 2026-12-12.** Actions publicó y verificó una preview
de development en Cloudflare. Chrome, Firefox y WebKit recuperaron
cuatro diagramas y una plantilla de prueba en dos orígenes aislados.
Chrome verificó carpeta física, conflictos y cancelación del permiso
de escritura con reintento desde el editor. Safari 27.2 abrió el ZIP
desde disco dos veces y conservó tres elementos únicos tras recargar.
El piloto local con copia preservó el original. Se protegió master
y se fusionó el [PR 214](https://github.com/oscarvalenzuela25/Nodia/pull/214)
en `198b69466`. El segundo intento de CI pasó tras registrar la
configuración de Ecommerce en el verificador del VPS. La publicación
se comprobó en el dominio canónico y la comparación con el legado
identificó una brecha en la importación inversa.
[Corrección del verificador del VPS](../../ops/production/README.md#configuración-de-ecommerce-y-validación-del-vps--2026-12-12) ·
[Ensayo en preview](../evidence/nodia-db-preview-20261212.md) ·
[Comparación con el legado](../evidence/nodia-db-parity-live-20261212.md).

**Nodia DB — DB-06, 2026-12-12.** La CI prepara un candidato estático
con manifiesto y digest. Cloudflare tiene un proyecto Direct Upload
independiente del legado. Se ensayó el rollback de dos versiones en
un destino aislado. Queda confirmar la automatización con los secretos
de cada ambiente. El dominio canónico se reserva para DB-07.
[Plan 120](120-nodia-db-migration-plan.md) · [Recibo DB-06](../evidence/nodia-db-pages-20261212.md).

**Nodia DB — DB-05, 2026-12-12.** El editor permite importar, editar,
guardar y exportar sin red después de preparar la pestaña. El contrato
de enlaces se verificó con respuestas sintéticas. Sin un servicio HTTPS
acreditado, la aplicación ofrece importar una copia portable. Sigue DB-06
con CI y preview de Cloudflare.
[Plan 120](120-nodia-db-migration-plan.md) ·
[Recibo DB-05](../evidence/nodia-db-compatibility-20261212.md).

**Nodia DB — DB-04, 2026-12-12.** El frontend valida y revisa JSON, DDB,
DBML y SQL de seis motores antes de crear, anexar o reemplazar. Se
verificaron exportaciones de esquema, documentación, código e imagen,
y generación de datos de prueba. DB-05 continúa con el enlace histórico
y la operación después de perder la red.
[Plan 120](120-nodia-db-migration-plan.md) ·
[Recibo DB-04](../evidence/nodia-db-formats-20261212.md).

**Nodia DB — DB-03, 2026-12-12.** El frontend estático ya edita esquemas
en el lienzo, inspector y DBML. Se verificaron cambios de esquema,
claves compuestas, historial, guardado con revisión y reapertura.
DB-04 continúa con los formatos de importación, exportación y datos de prueba.
[Plan 120](120-nodia-db-migration-plan.md) ·
[Recibo DB-03](../evidence/nodia-db-editor-dbml-20261212.md).

**Nodia DB — DB-02, 2026-12-12.** Mis diagramas abre, guarda y traslada
registros locales. Se comprobó IndexedDB entre pestañas y orígenes,
escritura en carpeta, restauración ZIP y reapertura inversa en el legado.
DB-03 continúa con editor, operaciones de esquema y DBML.
[Plan 120](120-nodia-db-migration-plan.md) ·
[Recibo DB-02](../evidence/nodia-db-local-storage-transfer-20261212.md).

**Nodia DB — DB-01, 2026-12-12.** El shell web estático incluye rutas
independientes y comparte con Client 44 presets, modo claro/oscuro y
selector de idioma. Chrome verificó preferencias y recuperación de carga.
[Plan 120](120-nodia-db-migration-plan.md) ·
[Recibo DB-01](../evidence/nodia-db-frontend-shell-20261212.md).

**Nodia DB — DB-00, 2026-12-12.** Se fijó la línea base del legado
`92882d5` con lint y build, casos de navegador, fixtures por dialecto y tres
pasadas por volumen de 100/500 tablas. El recibo distingue defectos
observados y validaciones condicionadas por carpeta o servicio remoto.
[Plan 120](120-nodia-db-migration-plan.md) ·
[QA](../QA/nodiaDB.md) ·
[Recibo DB-00](../evidence/nodia-db-legacy-baseline-20261212.md).

**Nodia Ecommerce — conexión y búsqueda de EC-F1-21, 2026-12-11.**
Pages tiene configurado el origen HTTPS productivo
`api.nodia-tools.cv` y su renderer. La búsqueda pasó en un preview
de Cloudflare con el Nodia Server de ensayo y desde el navegador
de GPT. Las compras siguen deshabilitadas. La publicación en
`ecommerce.nodia-tools.cv` espera el negocio y los SKUs.
[Verificación](../evidence/ecommerce-f1-21-custom-domain-preview-20261211.md).

**Nodia Ecommerce — release de EC-F1-21, 2026-12-11.** Client,
Server y su esquema llegaron a producción con el release
`78694c91`. El flujo estable de Pages prepara y verifica el
paquete privado de la revisión autorizada. La captura sintética
sigue activa. Faltan el negocio y los SKUs confirmados, un
hostname HTTPS del API y los bindings del renderer para
calificar el corte de Pages. [Release y preparación](../evidence/ecommerce-f1-21-stable-delivery-preparation-20261211.md).

**Nodia Ecommerce — EC-F1-21, 2026-12-11.** El conector entregó
en Pages la publicación, el cambio de precio y el retiro de Naranjo y
Bruma desde Market. Las URL retiradas respondieron `302` hacia un
`404` en la revisión vigente. Siete hashes previos devolvieron
`404` directo. Las tiendas conservaron el aislamiento y
`acceptsNewOrders=false`. El corte estable requiere el negocio autorizado
y entregar las revisiones de Market desde el release productivo.
[QA en Pages](../evidence/ecommerce-f1-21-market-pages-preview-20261211.md).

**Nodia Ecommerce — EC-F1-20, 2026-12-11.** El artefacto exacto de CI
pasó el preview de Pages con Almacén Naranjo. Se comprobaron la
regeneración selectiva, el retiro en laboratorio y el vínculo Pages
administrado. El dominio estable conserva su despliegue de prueba.
El token dedicado de Pages está configurado. El primer CD automático
se verifica tras integrar el workflow en `development`. El catálogo
real corresponde a EC-F1-21.
[Recibo de preview](../evidence/ecommerce-f1-20-pages-preview-20261211.md).

**Nodia Ecommerce — EC-F1-19, 2026-12-10.** CI reutiliza la vitrina
compilada para las integraciones de publicación y caché con Server.
El QA de F1.1 recorre Market y dos dominios en el laboratorio. El
siguiente corte prepara la publicación conectada en Pages.
[QA integrado](../evidence/ecommerce-f1-19-integrated-f11-20261210.md) ·
[EC-F1-20](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-20--paquete-staging-y-migración).

**Nodia Ecommerce — EC-F1-06 y Pages, 2026-12-10.** Market prepara
transferencias de catálogo desde CSV de Nodia o Shopify, confirma por
grupo y exporta fichas. El dominio estable de Pages sirve una
captura sintética de Almacén Naranjo con HTTPS, `noindex` y recursos
versionados.
[Cierre en Pages](../features/nodia-ecommerce/implementation/verification-and-rollout.md#cierre-de-f11-en-pages).
[Transferencia](../evidence/ecommerce-f1-06-catalog-transfer-20261210.md) ·
[DNS, TLS y CDN](../evidence/ecommerce-f1-pilot-domain-and-cdn-20261210.md).

**Nodia Ecommerce — EC-F1-07 y EC-F1-08, 2026-12-10.** Market
guarda, previsualiza, publica y restaura versiones de la apariencia y
secciones. Inicio exige publicación y dominio canónico antes de activar.
Un build sirve ambas marcas con navegación, fichas, SEO y revalidación
por tienda.
[QA y evidencia](../evidence/ecommerce-f1-07-08-editorial-storefront-20261210.md).

**Nodia Ecommerce — EC-F1-05, 2026-12-10.** La vitrina sirve
catálogo, categorías, búsqueda y variantes en ambos dominios.
Server proyecta publicaciones vigentes y registra cambios públicos.
El origen invalida las rutas afectadas y comprueba dominio y revisión
antes de servir HTML preparado.
[QA y evidencia](../evidence/ecommerce-f1-05-public-catalog-cache-20261210.md).

**Nodia Ecommerce — EC-F1-04, 2026-12-10.** Market prepara la
galería, mantiene una revisión editorial y confirma publicación
o retiro. Server congela la revisión y persiste recibo y evento.
La ruta de medios comprueba el puntero vigente y el host antes
de servir bytes. EC-F1-05 continúa con catálogo público e
invalidación.
[QA y evidencia](../evidence/ecommerce-f1-04-editorial-publication-20261210.md).

**Nodia Ecommerce — EC-F1-03, 2026-12-10.** Market guarda fichas web
privadas y variantes ligadas al SKU del negocio. Server comprueba
revisión, ámbito, combinación y recibo. Precio y oferta provienen
de Productos. El corte conserva la revisión pública de las dos
tiendas. EC-F1-04 continúa con medios, revisiones y publicación.
[QA y evidencia](../evidence/ecommerce-f1-03-catalog-drafts-20261210.md).

**Nodia CV — candidato local del 2026-12-10.** Perfiles y CV
bilingües, edición en el mismo CV, duplicado, sincronización desde
el perfil y publicación por enlace. El navegador de GPT comprobó
la cara pública, la URL estable y las variantes en escritorio y móvil.
La IA se verificó en el laboratorio con un proveedor controlado.
[Plan113 §33](113-nodia-cv-implementation-plan.md#33-idiomas-edición-y-enlace-público--2026-12-10) ·
[Registro](../evidence/nodia-cv-multilingual-local-20261210.md).

**Nodia Ecommerce — EC-F1-02, 2026-12-10.** Market administra ajustes,
dominios y permisos por tienda. Server comprueba TXT y HTTPS, mantiene
un único dominio principal y registra cambios con revisión, recibo y
auditoría. Los dos comercios sintéticos comparten el build de vitrina.
EC-F1-03 continúa con fichas web, SKUs, variantes y precio.
[QA y evidencia](../evidence/ecommerce-f1-02-store-domains-20261210.md).

**Nodia Ecommerce — EC-F1-01, 2026-12-10.** Almacén Naranjo y Casa Bruma
usan el mismo build con su dominio, tema y contenido publicado. Se
comprobó HTML inicial y aislamiento del borrador de Market usando
Server compilado y PostgreSQL descartable. EC-F1-02 continúa con
tienda, dominio y autoridad.
[QA y evidencia](../evidence/ecommerce-f1-01-two-stores-20261210.md).

**Nodia Ecommerce — EC-F0-07, 2026-12-10.** Cerrada la verificación
técnica de administración y preparación de vitrina. Se conservaron
los contratos de ámbito, el render de archivos y el QA de Market.
Las integraciones HTTP de EC-F0-08 y EC-F0-09 pasaron de nuevo en
PostgreSQL aislado. Dos perfiles sintéticos habilitan EC-F1-01.
[Cierre y traspaso](../features/nodia-ecommerce/implementation/f0-handoff.md).

**Nodia Ecommerce — EC-F0-09, 2026-12-10.** Market configura la
tienda y guarda el borrador versionado. Categorías administra el
catálogo plano. La ficha de Productos abre el selector bajo demanda
y guarda sus vínculos con revisión propia. PostgreSQL y Edge
comprobaron dos negocios, conflictos, recibos y conservación de los
datos de producto.
[QA y evidencia](../evidence/ecommerce-f0-09-market-draft-20261210.md).

**Nodia Ecommerce — EC-F0-08, 2026-12-10.** El candidato local abre
Ecommerce en Market con sesión de dueño o `super_admin` y consulta una
tienda por negocio. Edge verificó cero descargas y GET de Ecommerce
antes de elegir la pestaña, reintentos locales y cambio de ámbito.
PostgreSQL verificó el aislamiento y la migración aditiva.
[QA y evidencia](../evidence/ecommerce-f0-08-market-activation-20261210.md).

**Nodia CV — nombre y plantillas de versiones, 2026-12-09.** El
candidato abre un modal al guardar, comprueba nombres repetidos y
permite renombrar desde la biblioteca. La vista previa cambia la
plantilla de la descarga con el contenido archivado. La paginación
mueve Proyectos cuando la sección completa cabe en una hoja.
[Plan113 §32](113-nodia-cv-implementation-plan.md#32-nombres-y-plantillas-en-cv-guardados--2026-12-09) ·
[QA](../evidence/nodia-cv-saved-versions-20261209.md).

**Nodia Ecommerce — EC-F0-03, 2026-12-08.** Los dos modos
entregaron el mismo HTML rastreable. En la ronda de 208 solicitudes
frías, el prerender evitó 208 renders y 208 consultas de catálogo.
El ensayo calificó Nginx con archivos generados al publicar y
Cloudflare primero para assets. Sigue EC-F0-08 para la entrada de
Ecommerce en Market.
[SEO, carga y margen del VPS](../evidence/ecommerce-f0-03-render-and-vps-20261208.md).

**Nodia Ecommerce — EC-F0-02, 2026-12-08.** Almacén Naranjo y Casa
Bruma abrieron Inicio y la misma ruta de producto en sus dominios
de laboratorio. Pasaron 12 comprobaciones HTTPS, 48 de autoridad
en Negocios y 25 de persistencia candidata. Chromium verificó
las sesiones de visitante y el cambio, retiro y reenlace de dominio.
[Resultados y límites](../evidence/ecommerce-f0-02-scope-and-domains-20261208.md).

**Nodia Ecommerce — EC-F0-01, 2026-12-08.** Base fijada en
`development` `7d3be2501`. El laboratorio aislado aplicó 100
migraciones y verificó API, worker y navegador. Pasaron 47
comprobaciones de Core, 49 de POS y catálogo y 11 de OCR y precios.
Client y la vitrina comparten 12 skills locales.
[Evidencia y reproducción](../evidence/ecommerce-f0-01-baseline-20261208.md) ·
[AGENTS de Ecommerce](../../nodia-ecommerce/AGENTS.md).

**Gemini Agentic — lecturas y propuesta de Producto en la VM, 2026-12-08.** La rama
`codex/gemini-agentic-tool-calling` parte de `origin/development` en
`7d3be2501`. En `localhost:5175`, el SDK corrigió la continuación de Opus
y completó dos páginas de Productos contrastadas con Market. Desde
NodiaAI pasaron texto con Carbon y la segunda página con Opus, ambos en
Medio. Pasaron las 15 combinaciones de Proveedores, Caja y Ventas
con cinco selecciones en Medio. Codex Agentic `gpt-6.2-sol` en
Medio acreditó sus herramientas y devolvió los mismos cinco
precios y 12 activos en el Negocio B. El conteo con las mismas
dos lecturas pasó en MCP y SDK y se midieron dos pares adicionales
con los runtimes estabilizados. Las cinco selecciones con Medio
pasaron la desactivación de Producto desde la revisión del chat
con un único efecto por propuesta.
La reversión con intentos y acuses pendientes pasó en PostgreSQL
desechable con un proveedor sintético. El candidato de modalidades
acreditó originales PNG, JPEG, WebP, PDF y WAV en una sonda real con
Carbon en Medio. Incorpora OCR conversacional, artefactos privados y
compactación y separa del puente los validadores que usan las rutas
nativas. Desde la API del chat, Carbon leyó PNG, PDF y WAV originales y
entregó el CSV de Productos. Opus recuperó historial compactado. Ambos
usaron esfuerzo Medio. El OCR queda pendiente de extracción válida.
La conexión SDK carece de un destino acreditado para `/imagen`. La
matriz de QA y el retiro del MCP siguen pendientes.
[Plan119](119-gemini-agentic-tool-calling-plan.md) ·
[QA](../QA/gemini-agentic-tool-calling.md) ·
[Comparación de precios](../evidence/nodia-ai-gemini-mcp-sdk-comparison-vm-20261208.md) ·
[Codex, conteo y propuestas](../evidence/nodia-ai-gemini-sdk-parity-vm-20261208.md) ·
[Pruebas de cierre](../evidence/nodia-ai-gemini-sdk-release-qa-20261208.md) ·
[Evidencia de modalidades](../evidence/nodia-ai-gemini-sdk-modalities-20261208.md).

**Negocios — stock inicial desde la factura OCR, 2026-12-07.** El campo
Stock de un producto nuevo propone la cantidad extraída al abrir la
revisión. Si hay un factor configurado, la propuesta incluye la conversión.
La confirmación conserva por separado la cantidad original de la factura.
[Plan94 §61](94-business-point-of-sale-and-product-refactor.md#61-stock-inicial-desde-la-factura-ocr--2026-12-07).

**Negocios — revisión OCR y navegación, 2026-12-07.** El candidato
local muestra la carga de proveedores, unifica la cantidad de stock entre
la fila y sus editores, y devuelve el nombre a la cabecera expandida.
El buscador compartido espera 650 ms. Reportes se retira del detalle y las
dos rutas nativas de informes responden 404 en la integración de Server.
[Plan94 §59](94-business-point-of-sale-and-product-refactor.md#59-ajustes-de-la-revisión-ocr-y-del-detalle-de-negocios--2026-12-07).

**Nodia CV — formato de las cinco plantillas, 2026-12-07.** El candidato
local centra la cabecera, reúne los cargos seleccionados y muestra
tecnologías con comas y períodos mensuales. Con el mismo perfil de
revisión, las plantillas pasaron de cinco o seis páginas a dos. Se
comprobaron vista, texto extraído y descarga en el navegador interno.
[Plan113 §30](113-nodia-cv-implementation-plan.md#30-formato-compacto-para-las-cinco-plantillas--2026-12-07).

**Negocios — borrador OCR al recargar, 2026-12-05.** El candidato local
guarda una copia cifrada de la revisión y su archivo en la misma pestaña.
Edge verificó la recarga, el descarte y la recuperación por recibo con datos sintéticos.
[Plan94 §58](94-business-point-of-sale-and-product-refactor.md#58-recuperar-la-revisión-ocr-al-recargar--2026-12-05).

**Negocios — diagnóstico y recuperación de Facturas OCR, 2026-12-05.**
La revisión identifica la otra fila o producto con el mismo código,
permite buscar el proveedor por ID y recupera el borrador en la misma
pestaña. Edge verificó la recuperación del envío con transporte sintético.
PostgreSQL 16 aislado comprobó la búsqueda por ID exacto.
[Plan94 §57](94-business-point-of-sale-and-product-refactor.md#57-conflictos-de-código-de-barras-y-recuperación-del-borrador-ocr--2026-12-05).

**Negocios — cantidad de stock desde OCR, 2026-12-05.** El candidato local
incorpora un multiplicador por producto al diálogo de precios y stock.
Edge con transporte simulado y Nest con PostgreSQL aislado comprobaron
la vista previa, la persistencia del factor y su reutilización.
[Plan94 §56](94-business-point-of-sale-and-product-refactor.md#56-multiplicador-de-cantidad-para-stock-desde-ocr--2026-12-05).

**Nodia CV — CV general en demo, 2026-12-08.** El candidato local
prepara el CV desde el perfil guardado y conserva sus versiones y el
PDF en IndexedDB. Las funciones de IA piden iniciar sesión.
En el navegador interno se comprobó el PDF exacto tras recargar,
el bloqueo accesible de IA y el guardado sin peticiones privadas.
[Plan113 §31](113-nodia-cv-implementation-plan.md#31-cv-general-en-modo-demo--2026-12-08) ·
[Casos CV-DEMO](../QA/nodiaCV.md#casos) ·
[Recibo de QA](../evidence/nodia-cv-demo-browser-20261208.md).

**Nodia Ecommerce — recorrido editorial, 2026-12-07.** Documentado
el flujo del dueño en Almacén Naranjo, desde configurar y guardar
en F0 hasta previsualizar, publicar y comprobar el sitio en F1.1.
Queda revisar las acciones y mensajes con el boceto como referencia
provisional, y calificar la entrega pública en los tickets previstos.
[Recorrido editorial paso a paso](../features/nodia-ecommerce/implementation/market-editorial-flow.md).

**Nodia Ecommerce — minimarket y F2, 2026-12-07.** El boceto compara
Casa Bruma y Almacén Naranjo con la misma plantilla. El primer corte
de F2 propone colecciones ordenadas, Marca y Presentación como filtros
de minimarket y reglas por SKU, URL y revisión. Queda por revisar con
el surtido del piloto.
[Comparación](../features/nodia-ecommerce/implementation/storefront-design.md#la-misma-plantilla-en-un-minimarket) ·
[Discovery de F2](../features/nodia-ecommerce/implementation/f2-catalog-discovery.md).

**Nodia Ecommerce — primer boceto de vitrina, 2026-12-07.** Casa Bruma
sirvió de comercio de ejemplo para revisar Inicio, Catálogo y Ficha
en móvil y escritorio.
[Boceto y recorrido](../features/nodia-ecommerce/implementation/storefront-design.md).

**Nodia Ecommerce — vitrina primero, 2026-12-07.** Se confirmó completar
la vitrina de F1.1 y su ampliación de F2 con colecciones manuales,
atributos y filtros. El modelo conjunto de checkout, cobro y despacho
se afina al cerrar la experiencia de catálogo. Pendientes la muestra
del comercio y los campos iniciales.
[Secuencia confirmada](../features/nodia-ecommerce/implementation/f1-scope.md#secuencia-confirmada) ·
[Primer corte de F2](../features/nodia-ecommerce/implementation/parity-expansion.md#primer-corte-de-f2).

**Nodia Ecommerce — discovery F1 del 2026-12-07.** Se confirmó publicar
el catálogo primero, con productos simples y variantes por SKU,
categorías de F0 y dominio existente del comercio. Las colecciones
quedan en una ampliación. Se detalló la evidencia por entrega y el
alcance de catálogo, compra en sandbox y apertura comercial.
[Decisiones y alcance de F1](../features/nodia-ecommerce/implementation/f1-scope.md).

**Nodia Ecommerce — stack y SEO del 2026-12-07.** Se documentó HTML
servido desde CDN y regeneración selectiva con React Router 8 en Node
como candidato. EC-F0-03 queda pendiente de comparar la carga, entrega
y retiro de páginas con el carril SSR y caché HTTP en dos dominios.
El estudio verificó Next.js exportado y Next.js standalone con ISR en
local. El candidato conserva Cloudflare Pages y Truobox/Nginx como
referencia de presupuesto. En Truobox, el mínimo observado de RAM
disponible durante siete días fue 5,72 GiB. La regeneración sintética
de 27 páginas alcanzó 74,2 MiB de pico RSS por proceso. Queda por
calificar la integración con catálogo y CDN.
[Render y SEO técnico](../features/nodia-ecommerce/implementation/storefront-seo.md) ·
[Viabilidad del despliegue](../features/nodia-ecommerce/implementation/deployment-feasibility.md).

**Nodia Ecommerce — administración F0 del 2026-12-07.** La rama
`codex/nodia-ecommerce-f0` parte de `origin/development` en `0e826d7d6`.
Se documentó la entrada de Ecommerce en Market, su carga por activación
y el borrador de Inicio y Productos con switches para Nosotros, Contacto
y Preguntas frecuentes. Las categorías se gestionan desde Ecommerce y
se asignarán desde la ficha del producto. Implementación y pruebas
funcionales pendientes.
[Alcance y decisiones](../features/nodia-ecommerce/implementation/market-f0.md).

**Nodia Ecommerce — especificación del 2026-12-05.** El plan incorpora
tickets con dependencias, pasos, contratos, pruebas y evidencia por
entrega. El punto de continuación es EC-F0-01, que fija baseline y
laboratorio. La implementación y calificación con comercios reales
quedan pendientes. [Índice de implementación](../features/nodia-ecommerce/implementation/README.md).

**Nodia Ecommerce — investigación del 2026-12-04.** Alcance propuesto y
matriz de Shopify documentados desde `origin/development` en `a07c0e086`.
El primer pendiente de F0 es probar la frontera tienda/negocio con dos
comercios sintéticos y la concurrencia de stock con POS. Chile y CLP
figuran como hipótesis del piloto. [Plan118](118-nodia-ecommerce-research-plan.md).

**Navegación de escritorio — 2026-12-04.** El candidato local adopta el
carril con submenú. El grupo se puede explorar desde el carril y al navegar
se selecciona el que corresponde a la ruta. Verificado en Chromium con el
modo demo en claro y oscuro, menú compacto y drawer móvil a 390 px, y con
regresiones de contexto autorizado e historial. Pasaron tipos, build y las
3.798 pruebas del cliente. La validación autenticada
en el entorno de uso queda pendiente. [Diseño](../../nodia-client/DESIGN.md#51-layout-de-escritorio-desktop-layout---lg) ·
[QA CORE-02](../QA/Core.md).

**Negocios — integración de ficha de producto, 2026-12-02.** PD-06
integra la migración, el worker, el Server y el Client de la ficha. La
versión anterior sigue leyendo una portada. El Client actual solicita
la galería completa. [Evidencia y procedimiento](../evidence/product-detail-pd06-20261202.md).

**Negocios — edición y galería de producto, 2026-12-02.** PD-05 añade
edición en la ficha, vista previa local, hasta diez imágenes y confirmaciones
al quitar una foto o salir con cambios. Campos y galería se guardan juntos
con control de versiones y recibo por intención.
[Evidencia](../evidence/product-detail-pd05-20261202.md).

**Negocios — ficha privada de producto, 2026-12-02.** PD-04 incorpora
el detalle desde la tabla y la tarjeta de Productos, con portada, historial
en drawer y acciones en modales. Nest y PostgreSQL aislados comprobaron
propiedad, `super_admin`, denegaciones y cambio de dueño durante la firma.
[Evidencia](../evidence/product-detail-pd04-20261202.md).

**Negocios — publicación en Facturas OCR, 2026-12-02.** PD-03 añade
**Publicado** al borrador de fila. Confirmar la factura guarda el cambio
tras comprobar la revisión editorial. Nest y PostgreSQL aislados comprobaron
confirmación, recibo y rechazo atómico de una revisión obsoleta.
[Evidencia](../evidence/ocr-product-publication-pd03-20261202.md).

**Negocios — publicación de productos, 2026-12-02.** PD-02 incorpora
`is_publish=false` al alta y la edición editorial con revisión independiente.
PostgreSQL y HTTP aislados confirmaron un carrito abierto antes de publicar
el producto. El detalle y la galería continúan en el
[plan por etapas](../features/businesses/06-product-detail-publishing-plan.md).
[Evidencia](../evidence/product-publication-pd02-20261202.md).

**Modo demo — activación pública del 2026-12-01.** La versión PWA
`080f1116fa15f9fdd105c07f` permite entrar sin sesión y usar las operaciones
manuales del catálogo demo. Producción pasó los recorridos de persistencia,
restablecimiento y bloqueos sin llamadas de producto. El cierre de sesión
y la separación de la cuenta se comprobaron en el laboratorio.
[CI/CD y resultados](../evidence/demo-activation-production-20261201.md).

**Modo demo — candidato de activación del 2026-12-01.** Negocios incorpora
Proveedores y Contactos, visitas, Listas, facturas manuales con adjuntos,
fotos de producto y Caja manual con Resumen. La prueba de sesión creó
marcadores separados, cerró sesión en dos pestañas y recuperó los datos
de demo. El interruptor se verificó con dos builds compatibles y su
adopción pública se ejecuta por CI/CD. [Resultados locales](../evidence/demo-activation-local-20261201.md).

**Modo demo — QA DEMO-06 del 2026-11-30.** El candidato local pasó la
separación visitante/cuenta, el restablecimiento en ocho almacenes y el
ensayo ON → OFF → ON en el mismo origen. Los bloqueos de visitante se
verificaron sin tráfico de producto. Se confirmó un primer lanzamiento con
la matriz completa y separación permanente entre demo y cuenta. El usuario
indicó validar en laboratorio y promover a producción para ese lanzamiento.
La ronda correspondió al alcance disponible al cierre de DEMO-06. [Resultados](../evidence/demo-06-qa-and-release-rehearsal-20261130.md) ·
[Plan de activación y reversión](117-browser-demo-mode-plan.md#13-qa-y-preparación-de-la-activación--2026-11-30).

**Modo demo — candidato DEMO-05 del 2026-11-30.** Negocios permite gestionar
Productos e inventario y confirmar ventas de prueba en POS sin sesión.
IndexedDB guarda la venta, el stock y el comprobante en la misma transacción.
[Plan117 §12](117-browser-demo-mode-plan.md#12-candidato-demo-05--2026-11-30).

**Actividad de conexiones IA — 2026-11-30.** La rama local incorpora los
interruptores del listado y del detalle y la reasignación transaccional del
predeterminado. Se comprobó con Edge y PostgreSQL aislado. La adopción en el
entorno de uso queda pendiente. [Contrato, mockup y verificación](ai-provider-feature-contract.md#actividad-y-proveedor-predeterminado--2026-11-30).

**Entorno local de Productos, OCR y POS — 2026-11-29.**
La base local se respaldó y pasó de 43 a 84 migraciones. Client y API
responden en localhost:5174. El adaptador OCR está iniciado y requiere
autenticar Gemini. [Recibo](../evidence/product-price-rules-and-zero-stock-20261129.md#arranque-del-entorno-local-para-uso).

**Stock cero, retiro de filas OCR y reglas de precios — 2026-11-29.**
El corte local activa el control de stock en altas, incorpora el permiso de
vender con saldo cero y pide confirmación para quitar una fila del OCR.
La regla de precios entre productos se implementa en Productos y OCR con
vigencia independiente de configuración y divisor. [Plan94 §51](94-business-point-of-sale-and-product-refactor.md#51-confirmación-ocr-ventas-con-stock-cero-y-reglas-de-precios--2026-11-29).

**NodiaAI — conciliación Agentic y recuperación de observación,
2026-11-29.** El candidato local reconcilia turnos inciertos con
recibo terminal nativo, conserva el ACK diferido y recupera las
consultas del chat ante HTTP 429. Teacher conserva el recibo cuando
v1 carece de enlace al destino. La aceptación productiva continúa
en el [plan de QA](../QA/plan-fix-nodiaai-lecturas-20261129.md).

**Negocios — edición y vinculación OCR, 2026-11-28.** El candidato local
incorpora código de barras, unidad, proveedor y precio alternativo a la
revisión del borrador. La cabecera de Negocios libera el espacio del
título y los estados iniciales de acceso comparten presentación.
[Plan94 §50](94-business-point-of-sale-and-product-refactor.md#50-edición-y-vinculación-de-productos-del-ocr--2026-11-28).

**Nodia CV — enlaces en PDF, 2026-11-28.** El candidato local enlaza los
DOI y las URL de verificación de las certificaciones seleccionadas.
La integración comprobó sus destinos en las cinco plantillas y en
copias editables. [Plan113 §28](113-nodia-cv-implementation-plan.md#28-enlaces-a-publicaciones-y-certificaciones--2026-11-28).

**Nodia CV — plantilla Profesional, 2026-11-28.** El candidato local
elige Profesional para los CV nuevos y sitúa Habilidades técnicas tras
el resumen en el orden inicial. [Plan113 §27](113-nodia-cv-implementation-plan.md#27-plantilla-profesional-predeterminada--2026-11-28).

**Biblioteca e importación de Sets grandes — 2026-11-28.** La rama
admite mazos independientes, restaura su asignación posterior a un
Set y añade selección por superficie en la biblioteca. El JSON v1
de Sets admite hasta 30 mazos de 20 tarjetas con revisión por mazo
y guardado transaccional. [Plan112](112-teacher-flashcards-plan.md#biblioteca-e-importación-de-sets-grandes--2026-11-28).

**Mazos y Sets de Teacher — 2026-11-28.** La rama local integra el árbol
con 30 mazos por página, creación manual y JSON con destino revisable.
La migración conserva los mazos históricos y la baja de un Set retira
sus descendientes. PostgreSQL aislado y Chromium con respuestas de
prueba verificaron los recorridos. [Plan112](112-teacher-flashcards-plan.md#mazos-y-sets--2026-11-28).

**Nodia CV — revisión de requisitos y documentos de postulación, 2026-11-27.**
La vista previa enlaza requisitos y evidencia. La revisión incorpora
tecnologías confirmadas y recordatorios de estudio. Editorial y
Contemporánea se incorporan a la preparación de PDF. Las cartas de
presentación y recomendación se descargan por separado desde el editor.
[Plan113 §25](113-nodia-cv-implementation-plan.md#25-requisitos-tecnologías-y-documentos-de-postulación--2026-11-27).

**Nodia CV — oferta extensa con Gemini Agentic, 2026-11-26.**
La oferta reportada generó borradores y PDF verificados con Hydrogen
Alto y Neon Bajo tras ajustar la entrega estructurada de Gemini. La
misma oferta también pasó con Sol Agentic y Terra por API key en el
release anterior.
[Verificación en producción](../evidence/nodia-cv-draft-workflow-production-20261126.md#oferta-extensa-y-gemini-agentic).

**Nodia CV — copia editable y limpieza del formulario, 2026-11-26.**
Producción verificó el regreso al formulario limpio, la edición de una
copia guardada, el PDF original intacto y la generación con otra
selección después de un resultado incierto de Hydrogen Alto.
[Verificación en producción](../evidence/nodia-cv-draft-workflow-production-20261126.md#limpiar-campos-y-editar-una-copia-guardada) ·
[Plan113 §23](113-nodia-cv-implementation-plan.md#23-editar-un-cv-guardado-y-limpiar-el-formulario--2026-11-26).

**Nodia CV — borrador editable con IA, 2026-11-26.** Producción verificó
el desbloqueo con una referencia antigua, guardado y descarte al salir,
edición aplicada con GPT-6.1 Sol Agentic y conservación del original
con GPT-6.1 Terra por API key. Se reabrió el PDF de la revisión editada.
[Pruebas en producción](../evidence/nodia-cv-draft-workflow-production-20261126.md).

**FreeLLMAPI después de OpenCode — 2026-11-26.** El
[plan116](116-freellmapi-integration-plan.md) define ocho pruebas de piloto
y la integración posterior por API key. La primera comprobación exige una
ruta explícita y un solo envío al destino ante éxito y fallos. La versión
actual se evaluó mediante lectura de código y documentación.

**Nodia CV — primera generación con selección compatible, 2026-11-26.**
El primer borrador puede usar el modelo elegido sin un recibo previo de
CV. Al salir de Generar CV se limpian la vista previa y los requisitos.
Las versiones nuevas conservan el análisis de la revisión para la reapertura.
El navegador verificó generación y PDF con cuatro modelos y recuperó los
requisitos de una versión nueva y otra histórica.
[QA de producción](../evidence/nodia-cv-first-use-production-20261126.md).
[Plan113 §20](113-nodia-cv-implementation-plan.md#20-primera-generación-y-recuperación-por-versión--2026-11-26).

**GPT-6.1 Sol en Nodia CV — 2026-11-26.** Producción ofrece GPT-6.1 Sol
en Medio y GPT-6.2 Sol en Alto. El navegador generó un borrador
y verificó la lectura del PDF con 6.1 Sol.
[Plan113 §19](113-nodia-cv-implementation-plan.md#19-gpt-61-sol-en-el-selector-agentic--2026-11-26).

**Nodia CV Agentic en producción — 2026-11-26.** El backend corregido
`1239145f` procesó la calificación de ChatGPT y el navegador generó,
guardó, reabrió y descargó un CV con GPT-6.2 Sol en Alto. La prueba de
Gemini Hydrogen en Alto cerró con resultado remoto incierto al faltar
la finalización estructurada. El selector de Gemini quedó bloqueado en ese release.
[Verificación por selección](113-nodia-cv-implementation-plan.md#publicación-y-prueba-en-navegador).

**Pagos combinados y filtro de Ventas — 2026-11-25.** Client y Server
incorporan el diseño aprobado en la rama local. El POS admite hasta tres
medios en un checkout y Ventas muestra sus importes por medio.
[Plan94 §49](94-business-point-of-sale-and-product-refactor.md#49-pagos-combinados-y-total-filtrado-en-ventas--2026-11-25).

**Incorporación de OpenCode — 2026-11-25.** El
[catastro de modelos](114-ai-model-usage-inventory.md) reúne los recorridos
de QA al incorporar un proveedor o selección. El
[plan de OpenCode](115-opencode-provider-implementation-plan.md) cubre Agentic
y API key. El primer ensayo gratuito devolvió HTTP 429. La implementación,
la inferencia válida y la adopción por entorno quedan pendientes.

**Punto de venta y búsqueda de Productos — 2026-11-25.** Client implementa
el diseño aprobado del POS con carritos laterales, cobro compacto y el último
producto agregado al inicio de su carrito. La cabecera y la búsqueda de
Productos se incluyen en la entrega local. [Plan94 §48](94-business-point-of-sale-and-product-refactor.md#48-cabecera-de-negocios-búsqueda-de-productos-y-rediseño-del-pos--2026-11-25).

**Stock opcional de Negocios — 2026-11-25.** Client y Server implementan
seguimiento por producto, descuento al confirmar en POS, ajuste en Facturas
OCR y filtro por stock máximo. PostgreSQL 16 aislado verificó la migración y
los efectos transaccionales. La activación operativa y el retiro de la
columna anterior quedan en [Plan94 §47](94-business-point-of-sale-and-product-refactor.md#47-stock-opcional-por-producto).

**Nodia CV Agentic — piloto en VM del 2026-11-25.** La sesión existente
de cada proveedor generó un borrador sintético con GPT-6.2 Sol en Alto
y Gemini 4 Hydrogen en Alto, respectivamente. Cada prueba cerró un
intercambio, confirmó el recibo y verificó el texto de ambas plantillas.
El selector de Gemini en CV publica únicamente Hydrogen en Alto.
El recorrido ordinario guardó, reabrió y descargó una versión por
proveedor en el piloto. La promoción requiere preparar y acreditar
los runtimes nativos en el VPS.
[Evidencia de entrega](../evidence/nodia-cv-agentic-delivery-20261125.md) ·
[Plan113 §17](113-nodia-cv-implementation-plan.md#17-continuación-de-cv-03--generación-agentic--2026-11-25) ·
[Evidencia](../evidence/nodia-cv-agentic-baseline-vm-20261125.md).

**Desconexión de Gemini Agentic — 2026-11-24.** La implementación
validada en laboratorio queda en
[`codex/nodia-cv`](https://github.com/oscarvalenzuela25/Nodia/tree/a08ed9d5d905831b8522687fc24cee40524aca7d).
Su publicación requiere una entrega coordinada del adaptador y Ajustes IA.

**Nodia CV — piloto CV-06 verificado en la VM aislada, 2026-11-24.**
Alta del módulo, dos cuentas, generación API key y los dos PDF exactos
en historial. OneATS público leyó los datos principales de ambas
plantillas y dejó incompleta la ubicación. La restauración aislada
confirmó que las bajas de CV se mantienen. Quedan pendientes CI por SHA
y adopción en destino.
[Plan113 §15](113-nodia-cv-implementation-plan.md#15-piloto-en-vm-y-lectura-externa-cv-06--2026-11-24) ·
[Evidencia CV-06](../evidence/nodia-cv-pilot-vm-and-ats-20261124.md).

**Nodia CV — CV-05 verificado, 2026-11-24.** Plantillas Clásica y
Compacta, verificación de orden y contenido del PDF exacto, descarga y
baja confirmada de versiones. Los laboratorios de Windows y Linux
comprobaron el renderer. Edge y PostgreSQL verificaron el guardado y
la recuperación de los bytes. CV-06 continúa con importación ATS
autorizada, integración en destino y restauración.
[Plan113 §14](113-nodia-cv-implementation-plan.md#14-pdf-verificado-y-cv-guardados-cv-05--2026-11-24) ·
[Evidencia CV-05](../evidence/nodia-cv-pdf-versions-20261124.md).

**Nodia CV — CV-04 verificado en navegador, 2026-11-24.** Oferta,
selector, borrador y evidencia confirmada integrados. La VM aislada
generó una vista previa con API key en un envío. La revisión temporal
usa versión y conserva el borrador del modelo.
[Plan113 §13](113-nodia-cv-implementation-plan.md#13-pantalla-de-generación-y-revisión-cv-04--2026-11-24) ·
[Evidencia UI](../evidence/nodia-cv-generation-ui-20261124.md).

**Nodia CV — CV-03 API key verificado en laboratorio, 2026-11-24.**
Motor con hechos del perfil, citas de la oferta, selección exacta y
recibo en el worker común. La VM aislada devolvió un borrador válido de
OpenAI API key con un envío y cierre confirmado. Agentic sigue pendiente
de transporte propio. [Plan113 §12](113-nodia-cv-implementation-plan.md#12-motor-de-generación-cv-03--2026-11-24).

**Nodia CV — perfiles verificados localmente, 2026-11-24.** La rama
`codex/nodia-cv` incluye el CRUD privado con idempotencia y revisiones,
la ruta asignable y el editor nativo. Chromium verificó Perfiles contra
Nest y PostgreSQL 16.15 aislados.
[Plan113 §11](113-nodia-cv-implementation-plan.md#11-primer-corte-local--2026-11-24)
registra el contrato y la [prueba de lectura PDF](../evidence/nodia-cv-pdf-spike-20261124.md).
Generación, versiones y prueba en ATS comercial quedan pendientes.

**Sets de mazos de Teacher — 2026-11-23.** Implementación local en
`codex/teacher-calendar-activity-layout` del árbol de Sets con filtros,
10 mazos por página, lista/cuadrícula y bajas confirmadas.
[Plan112](112-teacher-flashcards-plan.md#sets-de-mazos--propuesta-de-interfaz).

**CRUD de Teacher en NodiaAI — 2026-11-23.** La rama
`codex/teacher-study-calendar` activa siete lecturas y trece preparaciones
de cambios en `nodia-ai-teacher-study/1` con la aprobación de Calendario
revisión 5 y Tarjetas de repaso revisión 6. PostgreSQL aislado verificó la
composición, la confirmación, el comprobante, el avance derivado y el ámbito
por cuenta. La adopción en el entorno de destino queda pendiente.
[Catálogo40](40-nodia-ai-tool-catalog-v1.md#calendarios-y-tarjetas-de-teacher) ·
[Aprobación](../evidence/nodia-ai-teacher-catalog-approval-20261123.md) ·
[Verificación](../evidence/nodia-ai-teacher-catalog-20261123.md).

**Propuestas de tarjetas con imagen — 2026-11-23.** Teacher prepara
una tarjeta desde apuntes o citas y ofrece regenerar el texto, la
imagen o ambos desde el menú. Cada resultado se revisa antes de
incorporarlo al editor. PostgreSQL y Chromium verificaron el
recorrido con respuestas interceptadas. El carril de biblioteca
requiere una selección API key. La imagen se habilita con una
calificación propia por selección. Se aplicaron las dos migraciones
y se reiniciaron el API y el Worker locales. La instancia local
permanece sin conexiones de IA operativas.
[Plan112](112-teacher-flashcards-plan.md#propuestas-de-texto-e-imagen-en-la-biblioteca).

**Autoría de tarjetas de Teacher — 2026-11-23.** El pegado de JSON v1
tiene formatos de una tarjeta y de mazo, vista previa, selección y
guardado atómico, con categoría opcional. Las citas permiten preparar
una propuesta de pregunta y respuesta. Las tarjetas con cita accesible
permiten regenerar texto desde su menú. Las pruebas de integración
usaron Chromium y PostgreSQL aislado, con transporte de prueba para
la generación. La instancia local tiene aplicadas ambas migraciones.
Quedan pendientes la inferencia real por selección, los apuntes
independientes y las imágenes generadas.
[Plan112](112-teacher-flashcards-plan.md#importación-json-y-propuestas-de-texto).

**Tarjetas de repaso de Teacher — 2026-11-22.** La rama
`codex/teacher-study-calendar` incorpora mazos, creación manual,
imágenes privadas, edición, eliminación y repaso de una tarjeta a
la vez. El recorrido de lección guarda la cita y conserva el cursor.
Client y Server compilaron. Chromium con Nest y PostgreSQL aislado
verificó el primer corte en escritorio y a 320 px. La migración está
aplicada en la instancia local. El siguiente corte requiere definir
y calificar el propósito de generación y regeneración.
[Plan112](112-teacher-flashcards-plan.md#primer-corte-nativo).

**Calendario de estudio de Teacher — 2026-11-22.** La rama
`codex/teacher-study-calendar` incorpora la pestaña y el avance derivado
de las marcas por actividad. Chromium verificó el pegado, la finalización
y la reapertura tras recargar con Nest y PostgreSQL 16.15 aislados.
[Plan111 §8](111-teacher-study-calendar-plan.md#8-primer-corte-de-implementación).
La instancia local incluye gestión desde el menú de cada calendario y
filtros combinables de estado y categoría.
[Plan111 §10](111-teacher-study-calendar-plan.md#10-gestión-del-calendario-y-filtro-de-actividad).

**Teacher, piloto de fragmentos interactivos — 2026-11-22.** La comparación
de **sit** y **seat** y las fichas de **BEE–22** están disponibles en
desarrollo. El navegador verificó ambos ejercicios en un plan sintético
ya aceptado, con teclado, escritorio y móvil. Queda pendiente probar la
lección original con la cuenta autorizada del usuario.
[Plan106 §22](106-nodia-teacher-guided-ux-redesign.md#22-piloto-de-fragmentos-interactivos--2026-11-22).

**Aviso de venta y consulta de precios en NodiaAI — 2026-11-21.** La rama
`codex/fixes-pos-nodia-ai` incorpora el cierre local del aviso de venta y
corrige el descubrimiento en español del listado de productos y sus precios.
Chromium verificó el aviso en cuatro anchos y dos idiomas. En la VM, el
gateway compilado verificó precios de catálogo, paginado y alcance por
negocio en PostgreSQL 16 aislado. OpenAI API key completó un turno con
el modelo configurado y once precios cotejados con el catálogo del negocio.
[Evidencia de API key](../evidence/nodia-ai-products-real-api-20261121.md).
Codex Agentic resolvió el negocio por nombre y respondió con los once
precios. Gemini Agentic completó el `tools/list` de descubrimiento y agotó
el tiempo antes de consultar. [Evidencia de Agentic](../evidence/nodia-ai-products-agentic-20261121.md).
Gemini Agentic ya verificó la misma consulta sin ID con un perfil de
lectura acotado. El candidato aislado en la VM resolvió el negocio por
nombre y devolvió los once precios con una sola lectura de Productos.
El perfil avanza de página sólo cuando quedan registros y entrega al
modelo una vista acotada a los precios. [Diagnóstico y verificación](../evidence/nodia-ai-gemini-products-recovery-20261121.md#relecturas-del-catálogo-completo).
[Plan94 §47](94-business-point-of-sale-and-product-refactor.md#45-cerrar-el-aviso-de-venta-guardada--2026-11-21)
y [catálogo40](40-nodia-ai-tool-catalog-v1.md#descubrimiento-de-productos-y-precios--2026-11-21).

**Horarios de Proveedores y Web Push — 2026-11-21.** El lote PWA-004 se
publicó en Server y Client. Pasaron CI, el ensayo de las cuatro migraciones
y CD. El smoke confirmó los módulos de Notificaciones y la protección de la
configuración Web Push. La entrega real en producción sigue pendiente de
verificación. [Plan103 §6.8](103-pwa-progressive-implementation-plan.md#68-publicación-de-proveedores-y-web-push--2026-11-21).

**Experiencia del lector offline de Teacher — 2026-11-21.** En producción
se sirven la presentación formateada, la acción persistente para abrir la
copia y la comparación de los puntos en conflicto. Chrome comprobó el
recorrido offline y el foco en laboratorio. CI, CD y los archivos del
lector publicado pasaron la verificación. [Plan103 §8.4](103-pwa-progressive-implementation-plan.md#84-lectura-y-resolución-de-conflictos-más-claras--2026-11-21).

**Avance de lectura de Teacher sin conexión — 2026-11-21.** PWA-006 está
publicado. Dos perfiles Chrome con una misma cuenta verificaron persistencia
sin red, reintento tras un fallo de transporte y ambas elecciones de conflicto.
El cursor avanzó de 3 a 5 y la opción de conservar el punto del servidor no
generó otra escritura. El piloto local verificó además el reenvío idempotente.
[Plan103 §8.3](103-pwa-progressive-implementation-plan.md#83-publicación-https--2026-11-21).

**Material de Teacher sin conexión — 2026-11-21.** Chrome verificó PWA-005
con descargas de dos cuentas de prueba en el mismo perfil. El lector abrió
sin red desde una pestaña nueva, retiró la copia anterior al cambiar de cuenta
y comprobó caducidad, eliminación y revocación conocida. El origen publicado
confirmó descarga y reapertura sin red en dos perfiles de Chrome para Windows.
[Plan103 §7](103-pwa-progressive-implementation-plan.md#7-pwa-005--lectura-offline-por-módulo).

**Recuperación de conexión de la PWA — 2026-11-21.** PWA-003 se publicó con
Teacher. Chrome en laboratorio verificó la distinción entre desconexión y HTTP
503 con red, el reintento de lectura, el arranque sin red desde un registro
previo y la conservación del formulario real de Proveedores. El servidor de
prueba registró un solo guardado, iniciado por el operador tras recuperar la
conexión. [Plan103 §5](103-pwa-progressive-implementation-plan.md#5-pwa-003--desconexión-y-recuperación-comprensibles).

**Actualizaciones de la PWA — 2026-11-21.** PWA-002 se publicó con Teacher.
El build vincula el HTML, el worker y el manifiesto público
de versión. La persona puede aplazar la actualización y conservar la pestaña
con una edición abierta. El registro raíz continúa gestionando Web Push.
Chromium comprobó el cambio entre dos builds con un formulario en edición,
el guardado posterior y la conservación de la suscripción de prueba. Queda
pendiente repetir el cambio y la reversión en producción. [Plan103 §4](103-pwa-progressive-implementation-plan.md#4-pwa-002--caché-estática-y-actualizaciones-controladas).

**Contactos y recordatorios de visitas — 2026-11-20.** El alcance de Contactos
distingue una visita con hora por confirmar de un día sin visita. El contrato
y su verificación por canal se registran en
[Plan31](31-provider-contacts-proposal.md#día-de-visita-con-hora-por-confirmar--2026-11-20).
El [Plan103 §6.1](103-pwa-progressive-implementation-plan.md#61-regla-de-hora-y-destinatario)
registra el contrato de alarma opcional por proveedor, preferencia personal por
negocio y alta/baja por instalación. La [implementación local 004.02](103-pwa-progressive-implementation-plan.md#64-implementación-local-de-server--00402)
incorpora los contratos en Server, cálculo horario y planificación persistente.
Pasaron los ensayos HTTP y de concurrencia con PostgreSQL 16 aislado. La
[entrega 004.03](103-pwa-progressive-implementation-plan.md#65-entrega-web-push-desde-server--00403)
comprobó destinatarios, firma, cifrado, caducidad y recuperación del envío
con transporte sintético. La
[entrega 004.04](103-pwa-progressive-implementation-plan.md#66-client-y-apertura-del-negocio--00404)
incorporó el formulario, el consentimiento por negocio e instalación y la
apertura del destino bajo los permisos actuales. El
[piloto HTTPS 004.05](103-pwa-progressive-implementation-plan.md#67-piloto-https-y-retirada--00405)
verificó la entrega real en Chrome para Windows con la pestaña cerrada y
la apertura del negocio autorizado al pulsar el aviso del sistema. La baja
desde la interfaz HTTPS confirmó la revocación y retirada de la suscripción
local. Una visita de control posterior a la revocación por API completó su
ventana con cero intentos. En Edge para Windows, WNS aceptó el envío real y
el worker lo recibió con el sitio cerrado. En Chrome para Android, el
operador recibió el aviso con Nodia cerrada y abrió el negocio correcto desde
el aviso del worker instrumentado del piloto. Tras la baja por API, una nueva
visita completó su ventana con cero intentos. Quedan por verificar en Android
la apertura con el worker original y la baja desde la interfaz, además del
clic nativo en Edge.

**Grafana, emisión automática de CD comprobada — 2026-11-20.** El
[CD 44673206896](https://github.com/oscarvalenzuela25/Nodia/actions/runs/44673206896)
activó el [reportero 44673802429](https://github.com/oscarvalenzuela25/Nodia/actions/runs/44673802429).
Loki aceptó el evento y Explore mostró `succeeded` con ambos componentes en
`complete`. El fallo y la entrega parcial quedaron verificados en ensayos
sintéticos. OBS-002 queda cerrado por ese alcance.
[Plan104 §16](104-logs-and-monitoring-grafana-cloud.md#16-g7-eventos-del-recibo-de-entrega--2026-11-19).

**Grafana, medición operativa y reversión G6 comprobadas — 2026-11-19.** Explore
registró 294 series recientes, 103.991 bytes de líneas de logs en tres horas y
40 ejecuciones de sondas. Alloy promedió 0,91 % de una vCPU y su cgroup alcanzó
52,19 MiB. El retiro y la restauración pasaron en laboratorio. Queda pendiente
conciliar el acumulado mensual del proveedor. [Plan104 §15](104-logs-and-monitoring-grafana-cloud.md#15-g6-consumo-observado-y-reversión-ensayada--2026-11-19).

**Grafana, G5 de paneles y correo verificado — 2026-11-19.** El tablero de
observabilidad y cuatro reglas operativas quedaron activos. La prueba aislada
entregó fallo y recuperación al buzón administrador y quedó pausada.
[Plan104 §14](104-logs-and-monitoring-grafana-cloud.md#14-g5-paneles-y-correo-comprobados--2026-11-19).

**Grafana, G4 de logs HTTP verificado — 2026-11-19.** El VPS produjo
eventos saneados HTTP 200, 401 y 404. Loki confirmó los tres y registró
cero entradas fuera del esquema y cero coincidencias de los canarios.
[Plan104 §13](104-logs-and-monitoring-grafana-cloud.md#13-g4-logs-http-saneados--2026-11-19).

**Grafana Cloud Free, sondas externas verificadas — 2026-11-19.** Web y API
quedaron habilitadas con frecuencia de cinco minutos desde São Paulo y Norte
de Virginia. Grafana registró HTTP 200 y éxito para ambos destinos en ambas
ubicaciones. [Plan104 §12](104-logs-and-monitoring-grafana-cloud.md#12-sondas-externas-de-web-y-api--2026-11-19).

**Grafana Cloud Free, primeras métricas del VPS — 2026-11-19.** Alloy `1.22.0-1`
quedó activo y habilitado. Explore comprobó 56 series de CPU, memoria, disco
y estado de recolectores y unidades. API, worker y Nginx conservaron sus PID.
[Plan104 §11](104-logs-and-monitoring-grafana-cloud.md#primera-ingesta-comprobada).

**Teacher, edición enfocada de la propuesta — 2026-11-20.** El
[Plan106 §21](106-nodia-teacher-guided-ux-redesign.md#21-edición-enfocada-de-la-propuesta--2026-11-20)
registra el selector de bloques, el guardado desde la cabecera y la
conservación del borrador al recorrer el editor. La comprobación de la
integración se registra en ese apartado.

**Teacher, corrección del quiz y continuidad — 2026-11-20.** El
[Plan106 §20](106-nodia-teacher-guided-ux-redesign.md#20-corrección-del-quiz-continuidad-y-mis-fuentes--2026-11-20)
registra el rediseño de preguntas y resultados, el acceso para retomar desde
la cabecera y la revisión de **Mis fuentes**. La maqueta usa datos
sintéticos y la verificación de la integración se registra en ese apartado.

**Teacher, práctica interactiva en la lección — 2026-11-19.** El alcance
incluye pistas y soluciones plegadas, comprobación de respuestas con clave
explícita y revisión guiada para respuestas abiertas. La navegación por
secciones y los avisos de preparación se registran en
[Plan106 §19](106-nodia-teacher-guided-ux-redesign.md#19-práctica-interactiva-durante-el-estudio--2026-11-19).

**Noticias con sesión — 2026-11-19.** Client requiere sesión validada para
mostrar el enlace y abrir `/news`. Las visitas anónimas a ese destino llevan
a Login. Inicio sigue disponible para visitantes sin el aviso de modo demo.
Las fuentes se configuran por usuario en la vista personal. La verificación
y adopción del ajuste se registran en
[Plan105 §19](105-on-demand-tech-news.md#19-noticias-con-sesión-y-ajuste-de-inicio--2026-11-19).

**NodiaAI, consultas de Market y Caja — 2026-11-19.** La publicación de
esta rama añade dos lecturas de Listas de Market y cuatro de Caja. Los
lectores nativos reutilizan la transacción del gateway. PostgreSQL aislado
verificó los accesos permitidos, el aislamiento entre negocios y la
revocación de permisos. [Evidencia](../evidence/nodia-ai-business-reads-20261119.md).

**OPS-05, custodia y segunda copia verificadas — 2026-11-19.** Con
la llave cifrada descargada de la bóveda privada de Obsidian en
GitHub, Docker sin red restauró el ZIP del release activo descargado
de R2. Coincidieron el SHA-256 del ZIP y las 25 001 entradas del árbol.
El alcance de retirada, retención y custodia queda cerrado. Los
originales siguen en el VPS.
[Plan99 §37](99-production-deployment-and-cicd-plan.md#segunda-copia-de-la-clave-de-custodia).

**OPS-05, bloqueo en R2 verificado — 2026-11-19.** Los 25 cifrados y
tres catálogos del bucket privado quedan bajo una regla de 90 días.
Se verificaron los catálogos y la descarga del cifrado del release
activo después del cambio.
[Plan99 §37](99-production-deployment-and-cicd-plan.md#bloqueo-de-objetos-de-custodia-en-r2).

**OPS-05, custodia de 25 ZIP verificada en R2 — 2026-11-19.** Se
completó la copia cifrada de los seis ZIP restantes. Docker recuperó
los 25 originales del inventario byte por byte en los ensayos desde
R2. Los originales siguen en el VPS.
[Plan99 §37](99-production-deployment-and-cicd-plan.md#custodia-en-r2-verificada-para-los-25-zip).

**OPS-05, custodia en R2 verificada para 19 ZIP — 2026-11-19.** El
bucket privado dedicado contiene 19 cifrados. Docker recuperó los 19
ZIP descargados de R2 byte por byte y reconstruyó tres releases.
Quedan seis del último inventario por cotejar o copiar desde el VPS.
[Plan99 §37](99-production-deployment-and-cicd-plan.md#custodia-cifrada-y-restauración-aislada).

**OPS-05, copia cifrada y restauración aislada — 2026-11-19.** Se
prepararon 19 ZIP cifrados en almacenamiento privado del PC. Docker
recuperó los 19 byte por byte y reconstruyó tres releases, incluido el
activo del inventario. Quedan seis ZIP del último inventario y la
validación desde el destino permanente. Los originales siguen en el VPS.
[Plan99 §37](99-production-deployment-and-cicd-plan.md#custodia-cifrada-y-restauración-aislada).

**OPS-05, inventario de retirada completado — 2026-11-19.** La tanda
autorizada retiró 25 rutas de 11 grupos y recuperó 6,42 GiB. Los 11 ZIP
originales conservaron su SHA-256. API, worker y conciliación pasaron por
grupo. Sigue pendiente la custodia externa permanente.
[Plan99 §37](99-production-deployment-and-cicd-plan.md#retirada-en-bloque-y-cierre-del-inventario-de-ops-05).

**OPS-05, lista única preparada — 2026-11-19.** Se cotejaron los
11 originales y las referencias de las 25 rutas restantes (6,42 GiB
brutos). Docker las restauró en aislamiento. El VPS se usó en modo
lectura y la retirada sigue pendiente de autorización en bloque.
[Plan99 §37](99-production-deployment-and-cicd-plan.md#lista-única-para-los-11-grupos-restantes).

**OPS-05, quinto lote retirado — 2026-11-19.** Las tres rutas autorizadas
liberaron 1,08 GiB. Se verificó el ZIP original, la API respondió HTTP 200,
el worker mantuvo su PID y la conciliación siguió habilitada. Quedan 11
grupos para preparar.
[Plan99 §37](99-production-deployment-and-cicd-plan.md#retirada-efectiva-y-cierre-del-quinto-lote).

**OPS-05, quinto lote preparado — 2026-11-19.** Se cotejaron las
referencias, originales y copias de los 12 grupos. El lote 5 reúne tres
rutas de `20baee851cc3` (1,08 GiB brutos). Docker reconstruyó las tres
desde el ZIP original. La retirada queda pendiente de autorización.
[Plan99 §37](99-production-deployment-and-cicd-plan.md#revisión-de-los-12-grupos-y-quinto-lote).

**OPS-05, cuarto lote retirado — 2026-11-19.** Las tres rutas autorizadas
liberaron 1,08 GiB. Se conservó y verificó el ZIP original. La API
respondió HTTP 200, el worker mantuvo su PID y la conciliación siguió
habilitada. Quedan 12 grupos para preparar por tandas.
[Plan99 §37](99-production-deployment-and-cicd-plan.md#retirada-efectiva-y-cierre-del-cuarto-lote).

**OPS-05, cuarto lote preparado — 2026-11-19.** Se revisaron las
referencias y los ZIP originales de los 13 grupos pendientes. El lote 4
reúne tres rutas de `3beeedbcbf10` (1,08 GiB brutos). Docker reconstruyó
las tres desde el ZIP original. La retirada queda pendiente de autorización.
[Plan99 §37](99-production-deployment-and-cicd-plan.md#revisión-de-los-13-grupos-y-cuarto-lote).

**OPS-05, tercer lote retirado — 2026-11-19.** Las tres rutas autorizadas
liberaron 1,08 GiB. El ZIP original conservó su SHA-256, la API respondió
HTTP 200, el worker mantuvo su PID y la conciliación siguió habilitada.
Quedan 13 grupos para preparar por tandas.
[Plan99 §37](99-production-deployment-and-cicd-plan.md#retirada-efectiva-y-cierre-del-tercer-lote).

**OPS-05, tercer lote preparado — 2026-11-19.** Se cotejaron los originales,
copias y referencias de los 14 grupos pendientes. El lote 3 reúne tres
rutas de `bb83fd262a10` (1,08 GiB brutos). Docker reconstruyó las tres
desde el ZIP original. El VPS se consultó en modo lectura y la retirada
queda pendiente de autorización.
[Plan99 §37](99-production-deployment-and-cicd-plan.md#revisión-de-los-14-grupos-y-tercer-lote).

**OPS-05, segundo lote retirado — 2026-11-19.** Las tres rutas autorizadas
liberaron 1,09 GiB en el VPS. El ZIP original se verificó por SHA-256, la
API respondió HTTP 200, el worker siguió activo y la conciliación quedó
habilitada. [Plan99 §37](99-production-deployment-and-cicd-plan.md#retirada-efectiva-y-cierre-del-segundo-lote).

**OPS-05, política de retención y segundo lote — 2026-11-19.** Se definió
la conservación de releases, ZIP originales, diagnósticos y evidencias.
El lote 2 reúne tres rutas de `dd01e211e63b` con 1,09 GiB brutos y reversión
probada en Docker. Pendiente el cotejo privilegiado previo a ejecutar.
[Plan99 §37](99-production-deployment-and-cicd-plan.md#política-permanente-de-retención-de-despliegues).

**OPS-05, primer lote retirado — 2026-11-19.** Las tres rutas autorizadas
liberaron 1,09 GiB en el VPS. Se verificó el ZIP original por SHA-256, la API
respondió HTTP 200, el worker siguió activo y la conciliación quedó habilitada.
[Plan99 §37](99-production-deployment-and-cicd-plan.md#retirada-efectiva-y-cierre-del-primer-lote).

**OPS-05, primer lote simulado — 2026-11-19.** Se cotejaron tres rutas en el
VPS en modo lectura. Suman 1,09 GiB y se repusieron desde el ZIP original en
Docker local. El resultado incluye hashes, referencias y un plan de reversión.
[Plan99 §37](99-production-deployment-and-cicd-plan.md#primer-lote-en-simulación-y-plan-de-reversión).

**OPS-05, restauración y conciliación aisladas — 2026-11-19.** Tres ZIP
originales coincidieron con el inventario. La recuperación pasó de 57 a 58
migraciones y entre dos releases equivalentes de 58, con ambas API en HTTP
200. Los lectores de estado y conciliación pasaron en dos casos con las
copias secundarias y el directorio histórico ausentes del entorno de prueba.
[Plan99 §37](99-production-deployment-and-cicd-plan.md#ensayo-aislado-de-restauración-y-conciliación).

**OPS-05, inventario privilegiado del VPS — 2026-11-19.** El estado de
despliegue ocupa 15,14 GiB. La revisión por referencia y SHA-256 identificó
ocho directorios de release y 32 archivos secundarios para ensayar su
retirada. La lista suma 11,83 GiB brutos y conserva los ZIP originales y
la evidencia. [Plan99 §37](99-production-deployment-and-cicd-plan.md#inventario-privilegiado-y-lista-de-revisión).

**OPS-05, inventario inicial del VPS — 2026-11-19.** El disco estaba al 36 %
y 26 releases más dos candidatos sumaban 19,18 GiB. Se compararon los
manifiestos y se registró la propuesta de conservación. Queda por medir
los archivos privados y comprobar referencias. [Plan99 §37](99-production-deployment-and-cicd-plan.md#37-ops-05--inventario-de-disco-y-propuesta-de-retención--2026-11-19).

**Ensayo de migración con paquetes reales — 2026-11-19.** CI de `master`
incluye el ensayo antes de publicar el paquete de Server cuando cambia el
esquema. Con los dos ZIP originales de Caja, PostgreSQL 16.15 validó la
instalación limpia, la actualización 52→56 con datos, el rollback ante un
commit rechazado y el arranque de la API. La ejecución en Actions sigue
pendiente. [Plan99 §36](99-production-deployment-and-cicd-plan.md#36-continuidad-del-servicio-y-reintento-por-fase).

**Caja, Listas y Noticias personales — 2026-11-19.** El usuario confirmó
que CASH-001, LISTA-001 y NEWS-001 quedaron listos. Los planes documentan el
cierre de [Caja](109-business-cash-ledger-plan.md#18-cierre-de-cash-001--2026-11-19),
[Listas](110-market-shopping-lists-plan.md#10-cierre-de-lista-001--2026-11-19) y
[Noticias](105-on-demand-tech-news.md#189-cierre-de-news-001--2026-11-19).

**Revisión móvil de Client — 2026-11-18.** Se corrigieron controles táctiles,
oclusiones del compositor y de diálogos, navegación entre secciones y
recuperación de errores en pantallas estrechas. La
[evidencia móvil](../evidence/mobile-ui-review-20261118.md) identifica los
recorridos locales y el alcance de la emulación.

**Retoque transversal de Client — 2026-11-18.** La rama
`codex/ui-refresh` desde `origin/development` ajusta las superficies, la
jerarquía y el foco de los módulos. Pasaron 3345 pruebas de Client, la
compilación y los recorridos de Chromium con datos sintéticos.
[Diseño](../../nodia-client/DESIGN.md#11-retoque-transversal--2026-11-18) y
[evidencia de Client](../evidence/ui-refresh-20261118.md).

**daily.dev — piloto personal local, 2026-11-18.** Se implementó el circuito de
lectura manual breve para un solo dueño en desarrollo. Pasaron la vista por
fuente en Chromium, el build de ambos componentes y la comprobación de acceso,
aislamiento y migración aditiva con HTTP y PostgreSQL. El actualizador aislado
validó 59→60 y 77 entidades. La base local de pruebas avanzó al ledger 60 y la
vista habilita daily.dev para el dueño configurado. La lectura con PAT real,
el uso distribuido y OAuth conservan sus comprobaciones propias.
[Plan105 §18.8](105-on-demand-tech-news.md#188-piloto-personal-local-de-dailydev).

**Noticias personales — implementación local, 2026-11-18.** El corte de
[Plan105 §18](105-on-demand-tech-news.md#18-plan-de-noticias-personales) en
`codex/dev-news-sources` agrega el piloto DEV por dueño, retira web.dev y Node.js
del catálogo activo y conserva la respuesta pública vacía. En ese primer corte
daily.dev estaba pendiente. Pasaron el ensayo en navegador, las comprobaciones HTTP con PostgreSQL
16 y el actualizador real de CD en Linux aislado. El actualizador validó ledger
58→59 y esquema de 77 entidades. El fallo sintético de R2 restauró la API y
mantuvo bloqueado el CD antes de migrar. Consulta pública Forem 200, con el
recorrido con PAT real, PR/CI y adopción pendientes. El ensayo RSS queda en
`d373920e`, con la migración de laboratorio fuera de esta entrega.
[Resultados](105-on-demand-tech-news.md#185-implementación-y-verificación-local)
y [ADR110 propuesto](../architecture/decisions/ADR-110-personal-news-connection-ownership.md).

**Recuperación del CD antes de migrar — 2026-11-18.** El VPS adoptó el
actualizador y la política que pasaron el fallo de respaldo simulado en systemd
aislado. El ensayo confirmó el regreso de la API y el bloqueo del CD mientras
R2 seguía incierto. La adopción conservó el release y ambos procesos activos.
[Evidencia](../evidence/cd-backup-failure-recovery-20261118.md) y
[Plan99 §36](99-production-deployment-and-cicd-plan.md#36-continuidad-del-servicio-y-reintento-por-fase).

**Listas de Market — implementación verificada, 2026-11-18.** Alta, edición,
actividad, copiado y marcas compartidas implementadas en
`codex/market-shopping-lists`. Pasaron el recorrido de navegador, cinco
grupos de integración HTTP y el ensayo de instalación/actualización en
PostgreSQL 16. El actualizador SQL de producción verificó 56→57 y 76
entidades en Linux aislado con TLS. La CI ejecuta ambas comprobaciones de DB
antes de empaquetar. [Plan110](110-market-shopping-lists-plan.md),
[evidencia](../evidence/market-shopping-lists-20261118.md) y
[cierre de LISTA-001](110-market-shopping-lists-plan.md#10-cierre-de-lista-001--2026-11-19)
conservan el alcance y la evidencia de entrega.

**Entrega técnica de Caja, CASH-07 — 2026-11-17.**
[Plan109 §16](109-business-cash-ledger-plan.md#16-verificación-de-entrega--cash-07-2026-11-17)
registra los contratos HTTP y SQL, la comprobación móvil y la recuperación
de recibos de Caja, Facturas y OCR. El resultado de Nodia CI corresponde
al SHA de entrega en GitHub. El
[cierre de CASH-001](109-business-cash-ledger-plan.md#18-cierre-de-cash-001--2026-11-19)
registra el CD y la confirmación del usuario.

**Topbar y OCR de Negocios — 2026-11-17.** Corrección local en
`codex/business-cash-ledger`. El [estado IA](../features/ai-providers/topbar-mode-health.md#estado-de-ia-para-negocios--2026-11-17)
usa una proyección mínima para Negocios y el [selector OCR](94-business-point-of-sale-and-product-refactor.md#44-modelos-ocr-con-acceso-de-negocios--2026-11-17)
consulta su lectura exacta por conexión/modo. **Actualizar información** en
el avatar recarga la URL actual en el [alcance de plan103 §16](103-pwa-progressive-implementation-plan.md#16-recargar-la-página-desde-el-avatar--2026-11-17).

**CASH-01 cerrado por alcance documental — 2026-11-17.** La rama
`codex/business-cash-ledger` define contrato HTTP, cantidades exactas en CLP,
fecha civil de Santiago, autorización por negocio, orden de locks y recibos.
El [Plan109 §§6.2–6.4](109-business-cash-ledger-plan.md#62-factura-manual-revisiones-y-compatibilidad)
fija edición desde Facturas y un guardado OCR compuesto. Este corte define
los contratos que usan CASH-02 y las fases siguientes.

**PCON-001, OCR-001, BIZ-042 y TUX-03/05 cerrados — 2026-11-17.** El usuario
solicita el cierre por alcance. Contactos y OCR se integraron por PR 48 y 49,
y precios/proveedores OCR y Teacher por PR 50 y 51. La base verificada para la
rama `codex/business-cash-ledger` es `origin/development` `0049b5fc`, que
incorpora las cuatro entregas y el plan de Caja. El [TODO](TODO.md) recoge
los cierres. Las comprobaciones funcionales por
entorno, incluida la migración BIZ-042 en DB operativa, conservan sus límites.

**Caja de Negocios — plan/vistas2026-11-17:** [Plan109](109-business-cash-ledger-plan.md)
y [ADR106 propuesto](../architecture/decisions/ADR-106-business-cash-invoice-expense-consistency.md)
registran categorías compartidas, ingreso/egreso con categoría obligatoria,
filtros diarios/actividad, resumen filtrado y egreso único por factura manual/OCR.
Ampliación del usuario: dos cards mensuales de ingresos/egresos en Overview.
Sin implementación: los controles de las vistas son simulación local, no una
garantía SQL/HTTP. La planificación de [CASH-001](TODO.md) precede el cierre
documental de CASH-01. CASH-04 exige confirmación OCR identificada,
transaccional y recuperable. Ficha planned/draft/unregistered/approval:null,
sin aprobación documental, operaciones de BD, inferencias o despliegue nuevos.
R02 del mismo día sustituye la recomendación de impedir quitar categoría:
al guardar vacía se retira el egreso, sin aparecer tampoco en actividad Todos.
X/+ y modal contextual conservan borradores, validan nombres sin diferencias de
mayúsculas/espaciados y seleccionan la categoría nueva. Cierres manuales como
ingresos; sólo facturas automáticas como egresos. Actualización de plan/maqueta,
no implementación. Caja2 y Negocios57 identifican el corte previo de las fichas.

**Negocios: precios redondeados, división y proveedores OCR — solicitud2026-11-17:**
[Plan94§42](94-business-point-of-sale-and-product-refactor.md#42-precios-de-venta-redondeados-división-local-y-proveedores-ocr--solicitud2026-11-17)
registra venta manual libre hasta onBlur y normalización al guardar; sugerencias
por porcentaje y división de venta ya redondeadas a decenas. Neto conserva CLP
entero. `use_ocr` defaultfalse y filtro exclusivo del selector OCR; columnas
ocultas conservan mapeos, demás formularios muestran todos los proveedores.
Folio opcional, fecha civil inicial de hoy, Notas/Activo al final y Overview
sin chip Por confirmar. Migración1793680000000 preparada/verificada en PG16
sintético,7gates; sin SQL operativo. Client3225/387, focal OCR75/3, tipos/lint/build y Chromium32perfiles correctos;
Server6143/358 y1caso Linux omitido en Windows. Candidato de PR50 actualizado.
[Evidencia y límites](../evidence/business-pricing-ocr-adjustments-20261117.md).
NodiaAI muestra venta normalizada antes de confirmar; propuestas incompatibles
requieren revisión nueva. Candidatas Negocios55/calculadora15 sin nueva aprobación
ni publicación. Cierre e integración registrados en el plan94§43.

**Teacher: TUX-03/05 implementados y verificados localmente — 2026-11-16:**
[Plan106§15](106-nodia-teacher-guided-ux-redesign.md#15-tux-0305-guía-y-continuidad-implementadas-localmente--2026-11-16)
registra conversación/diagnóstico opcionales, borrador protegido, preparación y
recuperación explícitas, primera lección y continuidad desde contexto real.
Rama `codex/teacher-guided-continuity` desde development `6b7f15a5`.
Teacher final277/42 y global previa3171/383, tipos/build y lint de fuentes correctos;
Chromium sintético16perfiles320/600/900/1440 ES/EN y errores CAS/respuesta
verificados por [evidencia](../evidence/teacher-guided-continuity-20261116.md).
No hay generación automática, cambios Server/DB ni inferencia/despliegue nuevos.
Cierre e integración registrados en el plan106§16. Fichas candidatas
actualizadas sin aprobación/publicación.

**Proveedores: apertura recuperable de Contactos — incidencia2026-11-16:**
[Plan31](31-provider-contacts-proposal.md#apertura-recuperable-de-contactos--incidencia-de-producción2026-11-16) registra error/404 reportado en producción.
El usuario confirma que recargar la página corrige el fallo observado.
Assets/importación anónimos actuales correctos; causa exacta aún no aislada. Reproducción local de import404 confirmó escape al error global;
candidato contiene descarga/fallo con lista y borradores intactos, retry local y
scope vigente. Focal67/9 y QA fresh320/600/1440 de fallo/recuperación correctas;
global3139/380, tipos/lint/build y pins locales correctos por
[evidencia](../evidence/providers-contacts-opening-20261116.md). El plan31
registra el cierre por alcance. Si reaparece el fallo, capturar petición/error
autenticados antes de atribuir causa.

**OCR manual: defaults y selección exacta — solicitud2026-11-16:**
[Plan94§41](94-business-point-of-sale-and-product-refactor.md#41-revisión-ocr-compacta-defaults-comerciales-y-selección-ia--solicitud2026-11-16) documenta alias nuevo desde nombre,
alias existente editable/conservado, disponibilidad nueva true y updates intactos;
venta inicial30% sobre bruto editable, cantidad junto al alias y sin toggle.
Modelo/intensidad desde defaults persistidos por instancia/modo. Implementación
local, tipos/lint/build y QA Chromium sintética6perfiles correctos por
[evidencia](../evidence/invoice-ocr-review-defaults-20261116.md). Global2:3125/378;
focal posterior124/10 cubre último delta de recuperación. Tipos/lint/build finales
y conocimiento/pins locales correctos. Cierre e integración registrados en plan94§43.
Sin inferencia ni aprobación/publicación nuevas.

**News publicado; aceptación funcional pendiente — 2026-11-16:**
[105§15](105-on-demand-tech-news.md#15-promoción-y-publicación-comprobadas--2026-11-16)
concilia PR46/development y PR47/master ya integradas. Master03206aa1,
[CI43967669633](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43967669633)
y [CD43969486953](https://github.com/oscarvalenzuela25/Nodia/actions/runs/43969486953)
correctos; backend/Client complete para el mismo SHA y10recursos PWA verificados.
GET News anónimo posterior200/TLS normal, ambas fuentes y0artículos, sin éxito
o error de refresh registrados. No se ejecutó POST ni se disparó otra entrega.
Primer pendiente: actualización explícita super_admin y lectura/UI/aceptación
en producción, con teléfono/inspección visual nativa pendientes. TODO sucede
los estados inferiores de PR abierta o adopción aún no realizada.

**PR News a development y capturas archivadas — solicitud2026-11-16:**
[105§14](105-on-demand-tech-news.md#14-pr-a-development-y-capturas-fuera-de-git--solicitud2026-11-16)
conserva [PR46](https://github.com/oscarvalenzuela25/Nodia/pull/46), ya abierta y
lista para revisión. CI funcional8886e42f correcto: Client3104/376,
Server6092/355 sin omisiones y40checks de esquema. La actualización excluye
247capturas/16486902bytes del árbol, manteniendo originales locales ignorados,
SHA256/permalinks y JSON históricos según [catálogo](../evidence/validation-images-archive-20261116.md).
Sólo enlaces/procedencia cambian; contenidos44/fragmentos46/capacidades153 y
aprobaciones preservados. Sin modificaciones de aplicación, fusión, despliegue
o reescritura del historial. TODO actualizado: integración/promoción News después
del CI exacto de la actualización, QA manual/adopción separados; OPS-05 en cola.

**Noticias: NEWS-06 preparación técnica terminada — solicitud2026-11-16:**
[105§13](105-on-demand-tech-news.md#13-news-06-validación-final-y-preparación-de-entrega--solicitud2026-11-16)
y [evidencia final](../evidence/news-final-validation-20261116.md) consolidan
13gates HTTP con JWT/SQL reales de laboratorio, y14opt-in con dos POST admin/RSS
reales y110noticias recuperadas por GET anónimo. Sin tokens reales, Google,
DB configurada, inferencias o despliegue. UI del build: adversas/teclado/logout
correctos; defecto inicial Boneyard0px corregido y revalidado220px en320/900/1440,
41focales/5archivos, tipos/lint/build correctos. Globales de NEWS-04 conservan su
alcance anterior al fix; CI debe verificar el SHA final de la PR.
Zoom nativo200% geométrico/teclado correcto; captura visual fallida, teléfono y
sesión humana no acreditados. [Guía de entrega](../features/news/deployment-readiness.md)
Server→Client/migraciones, ledger append-only y recuperación explícita lista.
Fichas revisión8 implemented local/draft/unregistered/approval:null. NEWS-001 queda
como candidato preparado, con CI/promoción/adopción por sus fases; la preparación
no aprueba ADR105 ni sustituye aceptación humana.

**Noticias: NEWS-04 implementado localmente — solicitud2026-11-16:**
[105§12](105-on-demand-tech-news.md#12-news-04-segunda-fuente-rss-nodejs--solicitud2026-11-16)
integra segundo RSS Node.js con lectura pública y fetch exclusivo super_admin
por fuente explícita. Reservas/estado independientes, URLs agrupadas con
procedencias y metadata primaria correcta al filtrar. Aviso MIT completo con
atribución; sólo título/URL/fecha Node, sin extractos/cuerpos/medios.
[Evidencia por alcance](../evidence/news-nodejs-integration-20261116.md):27focales
Server y40Client, tipos/lint/build correctos;11gates SQL/HTTP en PostgreSQL
descartable, rollback conserva web.dev; adaptador compilado real100normalizadas
sin persistencia. UI sintética público oscuro ES/admin claro EN en320/600/900/1440
sin overflow, POST sólo Node mientras lectura filtra web.dev y503 conserva feed.
Fichas revisión7, draft/unregistered/approval:null. Sin adopción, migración de DB
configurada, publicación de conocimiento o aprobación del ADR105. Globales comunes:
Client3103/375, Server6091/355+1omitida histórica Linux; conocimiento96/52/44/46
conservado. NEWS-06 es el
primer pendiente; estados inferiores se conservan como cortes históricos.

**OPS-001 cerrado; OPS-05 independiente — solicitud2026-11-16:**
[99§33](99-production-deployment-and-cicd-plan.md#33-cierre-ops-001-y-separación-de-ops-05--2026-11-16)
concilia la instrucción del usuario con evidencia de entrega productiva y cierre
administrativo ya registrados en§32. Transporte v2 y archivo automático cerrados;
retención global/releases/diagnósticos y disco físico/offload siguen como OPS-05
en [TODO](TODO.md). Sin consultas productivas, limpieza, traslado o despliegue
nuevos. Las entradas inferiores conservan sus cortes históricos y se suceden
por esta separación de seguimiento.

**Cierre por aceptación humana — 2026-11-16:** el usuario informa que THEME-001
pasó QA y que PWA-001, TUX-001 y NAIUX-001 funcionan bien, y pide cerrarlos.
Se cierran por el alcance entregado en [108](108-user-theme-presets.md),
[103](103-pwa-progressive-implementation-plan.md),
[106](106-nodia-teacher-guided-ux-redesign.md) y
[107](107-nodia-ai-ux-ui-upgrade-plan.md). Esta aceptación sucede los pendientes
humanos de los cortes inferiores; no modifica sus resultados técnicos ni
acredita dispositivos/entornos no detallados. PWA-002…006 y Teacher TUX-03/05
conservan alcances futuros separados en [TODO](TODO.md). Sin nuevo código,
inferencia, migración o despliegue, ni aprobación documental de fichas/ADR.
News continúa por [105§11](105-on-demand-tech-news.md#11-pendientes-reales-de-news--conciliación2026-11-16):
segunda fuente RSS y aceptación/adopción; daily.dev sigue deshabilitada.
OPS-001 conserva únicamente la política global de disco/offload y retención
pendiente, según [99§32](99-production-deployment-and-cicd-plan.md#32-retención-automática-y-continuación-de-uploads--solicitud2026-11-16).

**Noticias: cierre editorial NEWS-05 local — solicitud2026-11-16:**
[Plan105§10](105-on-demand-tech-news.md#10-news-05-composición-editorial-y-chips-de-temas--2026-11-16)
completa la composición solicitada: chips visibles de selección única y foco
recuperable, barra editorial, grid por contenedor580/1020px y gaps24/16px,
titulares/metadatos y conteo real. Contratos, lectura pública/fetch super_admin
conservados. Global Client3087/375, focales24/4, tipos/lint/build y QA Chromium
10perfiles320–1440px correctos por [evidencia propia](../evidence/news-editorial-design-20261116.md),
incluidos teclado, paginado, sidenav colapsado, reflow720px y503 sintético.
Primera global interrumpida al corregir foco de limpiar; la final sigue al último
cambio. Sólo UI/documentación, sin nuevo Server/DB/RSS real, despliegue o aprobación.
Fichas revisión6, draft/unregistered/approval:null; evaluación visual sin cambio
de contexto/herramientas. NEWS-04 sigue segunda fuente; NEWS-06 aceptación humana,
zoom nativo200% (reflow no lo acredita), sesión auténtica/teléfono y adopción.

**Noticias pública y fetch super_admin — primera fuente local2026-11-16:**
[Plan105§9](105-on-demand-tech-news.md#9-obtención-exclusiva-super_admin-y-primera-integración-rss--2026-11-16)
registra la restricción posterior del usuario: cualquiera lee caché pública,
sólo super_admin vigente obtiene datos externos. Home→Noticias implementado,
GET público y POST administrativo con reserva durable/fencing; web.dev primero,
daily.dev deshabilitada y Node/GitHub candidatas por [catálogo](../features/news/source-catalog.md).
En `codex/news-implementation`, desde development `2585b767`, NEWS-02/03 locales
verificados: Client3078/374 y Server6088/1omitido histórico/355, tipos/lint/build
correctos por alcance;9gates SQL/HTTP descartables y lectura real de10artículos
por adaptador, sin credenciales. QA Chromium sintética8perfiles320–1440px,
ES/EN/claro/oscuro, filtros/drawer y503 con tarjetas conservadas según
[evidencia propia](../evidence/news-public-rss-implementation-20261116.md).
Migración179367 sólo ensayada en DB descartable; sin adopción de BD configurada,
VM/producción, aceptación humana o publicación/aprobación de fichas/ADR.
Revisión5 producto partial/función implemented por web.dev, unregistered y
approval:null; corpus44documentos/46fragmentos conservado.
[ADR105 propuesto](../architecture/decisions/ADR-105-public-news-and-source-access-tiers.md).
[NEWS-001](TODO.md) continúa segunda fuente y QA/adopción propios; no repetir
primera integración ni habilitar daily.dev por ser super_admin.

**Temas personales desde el topbar — solicitud2026-11-16:**
[Plan108](108-user-theme-presets.md) registra desarrollo autorizado de
44opciones: Nodia y43presets de tweakcn incorporados, con modo claro/oscuro
independiente y preferencia del navegador accesible a todos los roles.
Implementación y verificación local completadas: 86 paletas importadas con
contraste mínimo por alcance, QA Chromium sintética12perfiles, almacenamiento
denegado/rollback/reintento y selección sin conexión correctos. Global3059/370;
después del feedback final,27focales/7archivos, tipos/lint/build correctos por
[evidencia y límites](../evidence/user-theme-presets-20261116.md). Lint excluye
experimentos `.tmp` históricos y build conserva aviso>500kB. Primer pendiente:
aceptación visual humana con UI/sesión auténtica y teléfono; después adopción
por entorno si se solicita, sin repetir catálogo/construcción/QA local.
[Ficha candidata](../nodia-ai/knowledge/general-settings/features/interface-theme-presets.md)
draft/unregistered/approval:null, sin herramienta IA o despliegue nuevos.

**Teacher: revisión legible del plan — solicitud2026-11-16:**
[106§13](106-nodia-teacher-guided-ux-redesign.md#13-revisión-del-plan-legible-y-edición-progresiva--solicitud2026-11-16)
retoma TUX-04: resumen/recorrido primero, «Usar este plan» principal y edición o
ajuste con IA bajo demanda. Todos los campos, borradores, cantidades inválidas y
aceptación exacta conservan sus contratos. Implementación y QA sintética local
verificadas:12perfiles320–1280px y borradores/nodos/foco conservados, incluso
ante503/409. Global3039/365 previa al guard final y al caso histórico;26focales
posteriores y build/lint finales correctos. [Evidencia propia](../evidence/teacher-plan-review-20261116/README.md).
TUX-04 parcial: comprensión humana/UI autenticada/dispositivo y adopción
pendientes; sin inferencia, publicación o aprobación nuevas.

**NodiaAI: historial móvil desde cabecera — solicitud2026-11-16:**
[107§15](107-nodia-ai-ux-ui-upgrade-plan.md#15-historial-móvil-desde-cabecera--solicitud2026-11-16)
registra la petición de retirar la barra lateral por debajo de900px y abrir el
historial desde un icono de cabecera; fila móvil con «Nuevo chat» compacto a la
derecha. Escritorio conserva el panel colapsable; chat/borrador/URL y búsqueda
conservados en [QA Chromium sintética](../evidence/nodia-ai-mobile-history-20261116/README.md),
incluso al redimensionar y ante503. Implementación local, tipos/lint/build
correctos;84focales y global3035/364 correctos. Capturas anteriores
con barra móvil históricas, sin aprobar fichas o desplegar esta revisión.

**NodiaAI: claridad del historial y filtros — continuación2026-11-16:**
retomado NAIUX-001 desde [107§14](107-nodia-ai-ux-ui-upgrade-plan.md#14-continuidad-del-historial-y-filtros--continuación2026-11-16).
Vacío filtrado diferenciado, criterios activos/restablecimiento visibles,
selección accesible y Drawer móvil con nombre. QA Chromium sintética en cinco
perfiles correcta, con borrador/chat/foco y recuperación de consulta conservados;
global3034/364 y tipos/lint/build correctos. [Evidencia](../evidence/nodia-ai-history-filters-20261116.md).
UI autenticada/dispositivo y adopción de esta revisión pendientes; no se
modifican contratos, IA o autoridad ni se aprueban/publican fichas.

**Teacher: ResizeObserver — corrección local verificada2026-11-16:** solicitud en
la misma rama, sin cambiar diseño o borradores. [106§12](106-nodia-teacher-guided-ux-redesign.md#12-ciclo-de-medición-de-teacherloading--solicitud2026-11-16)
limita la medición Boneyard a la carga inicial tras reproducir el aviso; regresión
atómica (3 casos) y QA independiente de tres recorridos/seis perfiles sin avisos;
geometría conservada.
Revalidación focal actual 60/60, tipado, lint y build finales correctos por alcance;
global con fallo de test concurrente y revalidación posterior detallados en [evidencia](../evidence/teacher-drawer-chat-ui-20261116.md#corrección-del-ciclo-de-medición--solicitud2026-11-16).
Sin inferencia, despliegue o publicación de contexto.

**Teacher: cabecera, drawer y selector IA — solicitud2026-11-16:** mockups
aceptados y desarrollo autorizado en la rama actual `codex/durable-backend-uploads`.
[Plan106§11](106-nodia-teacher-guided-ux-redesign.md#11-cabecera-drawer-adaptativo-y-selector-ia--solicitud2026-11-16) registra estado a la derecha del título,
acciones/resultado integrados, aprendizaje adaptativo en Drawer con Mis fuentes
inicial y selección IA horizontal en Popover, sin botón «+». Implementación y QA sintética de seis perfiles/
continuidad verificadas; pruebas/tipos/lint/build finales correctos por alcance
(incluida la última alineación CSS xs); [evidencia propia](../evidence/teacher-drawer-chat-ui-20261116.md).
Contratos/autoridad/recuperación conservados; sin inferencia, despliegue o
aprobación/publicación de fichas por este lote.

**NodiaAI: historial compacto y burbujas — solicitud2026-11-16:** mockups
aceptados e implementación local en la rama actual `codex/durable-backend-uploads`.
[Plan107§13](107-nodia-ai-ux-ui-upgrade-plan.md#13-historial-compacto-y-burbujas--solicitud2026-11-16)
registra marca34px estilo Teacher, historial colapsado en iconos con tooltips,
compositor16px, selector según texto y respuestas en globo con copia sólo por
icono. [QA sintética6perfiles/continuidad correcta](../evidence/nodia-ai-sidebar-bubbles-20261116.md);
tipos/lint/build finales correctos y pruebas globales con corrección/revalidación
focal posterior. Contratos/contexto/autoridad conservados.
Sin adopción de este nuevo alcance, inferencia o aprobación/publicación de fichas.

**CD: entrega95b completada con upload v2 — 2026-11-16:**
[99§32](99-production-deployment-and-cicd-plan.md#32-retención-automática-y-continuación-de-uploads--solicitud2026-11-16)
y [recibo/evidencia](../evidence/durable-backend-uploads-20261116.md): PR39/40
integrados, CI master43878077045 y CD43879692520 completos correctos. Backend/
Client95b publicados con árbolesc01/bbb5 sin variación; transferencia v2 de
215982275bytes verified, recovered:false y sin fallos inyectados en producción.
SSH nuevo deployment_ready/blocked:false y writers activos; HTTPS API200/auth401/
Client200 con TLS0, Pages01ee1156 y PWA10recursos correctos. El mantenimiento previo
de adopción conservó6ba/PIDs sin restart; esta entrega normal activó95b.
Prueba root final: un archivo automático de215986320bytes, bytes/referencias
íntegros; inventario9ZIPs/1943826973bytes, tres archivos y un ledger verified,
sin parcial. Sudo invalidado, tmux cerrado y SSH posterior95b/blocked:false/activos.
Alcance v2 entregado y cierre administrativo completo. [TODO OPS-001](TODO.md)
continúa con política de disco físico/offload y retención global de releases/
diagnósticos. Fallos y reanudación probados en CI aislado; transferencia productiva
normal (recovered:false).
[ADR104 propuesto](../architecture/decisions/ADR-104-durable-upload-continuation-and-incoming-retention.md),
sin aprobación documental, inferencia IA, cambios de conocimiento o replay histórico.

**CD y NodiaAI: entrega productiva completada — 2026-11-16:**
PR36→development y PR37→master6ba2afb7, con CI correctos. CI43798403214 y
CD43799433169 correctos: backend6ba/c01 complete y Client6ba/bbb5 publicado,
PWA10recursos verificados. SSH nuevo confirma current, API/worker activos y
blocked:false; HTTPS API200/auth401/Client200 con TLS verificado.
[99§31](99-production-deployment-and-cicd-plan.md#312-entrega-nueva-completada-en-producción--2026-11-16)
y [evidencia/recibos](../evidence/deploy-upload-reconciliation-20261115.md)
separan mantenimiento sin restart de la entrega normal que sí activó release y
reinició servicios. No-op no usado por cambiosops; código integrado, caso remoto
elegible aún sin ensayar. CD antiguo/recibo unknown intactos, sin replay.
[TODO](TODO.md): NAIUX adopción operativa realizada, comprensión/UI real y teléfono
pendientes; OPS conserva preflight, ledger/reanudación y retención automática.
Sin nueva inferencia, aceptación humana o aprobación/publicación de fichas.
Sudo invalidado y tmux administrativo cerrado, comprobación SSH correcta.

**NodiaAI UX/UI — implementación local, 2026-11-15:** misma rama
`codex/nodia-ai-ux-ui-upgrade`. [Plan107§11](107-nodia-ai-ux-ui-upgrade-plan.md#11-implementación-local-solicitada-en-la-misma-rama--2026-11-15)
y [evidencia](../evidence/nodia-ai-ux-upgrade-20261115.md): workspace flex/historial
plegable, lectura editorial, compositor2niveles y selección modal progresiva.
Selección exacta, borradores/errores, adjuntos, voz, Stop, propuestas y recuperación
conservados; Teacher mantiene variante inline. Client3013/363, tipos/build y
lint de código correctos;28perfiles sintéticos, foco/ancla/GuardStrict y errores
comprobados. Lectura1440:565→616px; compositor320:195→120px; JS+1845bytes gzip,
sin ahorro de red afirmado. Una ronda global previa agotó espera RTL OCR; caso/
suite aislados y global final4workers pasaron sin alterar assertions/timeout.
Sin inferencia/despliegue o aprobación/publicación. [TODO](TODO.md): continuar
NAIUX-07, revisión humana/UI real/dispositivo y adopción propia del entorno.

**NodiaAI UX/UI — corte documental inicial, 2026-11-15:** sustituido en alcance
de implementación por la continuación superior. Rama
`codex/nodia-ai-ux-ui-upgrade`, creada desde origin/development actualizado
`d2baa8f1`. [Plan107](107-nodia-ai-ux-ui-upgrade-plan.md) fija referencia DeepSeek,
auditoría Client/contratos, dirección visual y entregas con aceptación/medición.
Compositor/Stop/scroll y propuestas actuales se preservan; selección progresiva,
jerarquía de mensajes y altura móvil son mejoras propuestas. Dictado320px tiene
una incidencia previa documentada; el resto de fricciones requiere baseline.
Sin código UI, inferencias o despliegue; [TODO NAIUX-001](TODO.md) empieza en
NAIUX-00, medición comparable con fixtures, y NAIUX-01, propuesta visual.
Evaluación en producto draft/partial y ficha draft/implemented para el compositor
vigente, ambos unregistered; el upgrade sigue planificado, sin aprobación o
publicación. Las decisiones vigentes de93 y los dos modos Agentic/API key siguen.

**CD: cuota de upload reparada, despliegue pendiente — 2026-11-15:**
CI43753748903 pasó; CD43754640640 rechazó backend antes de submit/publicación.
Incoming1,94GB más ZIP216MB excedía el límite2GiB, sin falta de disco.
Archivado reversible de un ZIP histórico complete deja8ZIPs/1727842713bytes,
con hash/recibos intactos; currente2c2eca3 y API/worker activos, sin nuevo deploy.
[99§30](99-production-deployment-and-cicd-plan.md#30-upload-de-backend-cuota-activa-y-diagnóstico--2026-11-15)
y [evidencia](../evidence/production-upload-quota-20261115.md). Candidato distingue
rechazos conocidos de unknown sin replay;130Node+27receiver+16archivo Linux
correctos. Gateway productivo no actualizado por esta intervención; siguiente
promoción/CI/CD nuevos y adopción operatoria propia del diagnóstico, sin repetir
el intento fallido. sudo invalidado y sesión administrativa cerrada.

**Teacher UX/UI — primera entrega local, 2026-11-15:** rama
`codex/teacher-guided-ui` desde `origin/development` actualizado en `ae35b02e`.
[106§10](106-nodia-teacher-guided-ux-redesign.md#10-primera-entrega-local--solicitud-de-desarrollo2026-11-15)
implementa alta3pasos, contexto opcional, resumen/edición y selección IA explícita
conservados al volver; pasos locales sin POST. Borrador sin IA y propuesta con
tupla exacta usan comandos existentes; guard SPA/recarga y salida con guardado
sólo tras acuse. [Evidencia local](../evidence/teacher-guided-setup-20261115.md)
registra Client2999/362, build/tipos/lint del código y Chromium sintético
320/600/900/1440; consultas IA iniciales2→0, JS total+6820bytes gzip. Sin cambio Server,
inferencia o despliegue. Observación/comprensión humana TUX-00/01 pendiente;
continuar TUX-03, después revisión/primera lección TUX-04/05. Fichas candidatas,
sin aprobación/publicación o aceptación heredada del Teacher histórico.

**Teacher UX/UI y núcleo de pendientes — especificación, 2026-11-15:** el usuario
reporta dificultad de uso, especialmente al crear un estudio, y pide documentar
un rediseño para implementar después. [Plan106](106-nodia-teacher-guided-ux-redesign.md)
propone alta3pasos, definición/diagnóstico opcionales, revisión primero legible y
primera lección con acciones explícitas. Contratos actuales/ADR100 conservados;
borrador de alta incompleto no se presenta como persistido. Sin UI o inferencias.
[TODO central](TODO.md) enlaza PWA, Grafana, Noticias y Teacher con estados,
dependencias y primer pendiente, sin prioridad nueva ni especificaciones duplicadas.
PWA-001: código y artefacto publicado verificados por103§12; instalación física,
standalone/auth y aceptación por dispositivo pendientes. No repetir deploy antiguo.
Fichas Teacher candidatas, sin aprobación/publicación. Este corte documental es anterior a la solicitud de desarrollo y entrega local
registradas arriba; su límite de no ejecutar quedó sustituido por esa solicitud.

**Noticias bajo demanda — investigación, 2026-11-15:** el usuario propone una
sección con botón para obtener noticias y confirma tecnología, programación e IA.
[Propuesta105](105-on-demand-tech-news.md) compara daily.dev, RSS, HN y DEV;
recomienda daily.dev más RSS, con conservación de resultados y control de cuota.
Discrepancia entre documentación Free y precios Plus de daily.dev pendiente de
cuenta real; condiciones de exhibición/retención y conexión por usuario también.
[Producto](../nodia-ai/knowledge/news/README.md) y
[función candidata](../nodia-ai/knowledge/news/features/on-demand-reading.md)
draft/planned/unregistered/approval:null, sólo registradas para validación.
Sin implementación, credenciales, consultas autenticadas, publicación o despliegue.
Continuación: cambios trasladados byte a byte a `codex/news-section-design`,
desde `origin/development` actualizado en `4e73a1ed`.
[Diseño editorial candidato](../features/news/editorial-design.md) inspirado en
Codrops, con metadatos de Smashing y filtros DEV; conserva sidenav/topbar,
theme y navegación móvil. Fichas revisión2, sin aprobación/publicación.
Maqueta local con fixtures en output: seis perfiles320/600/1440 claro/oscuro,
filtros/vacío y simulación sin HTTP correctos; sin overflow/errores JS. Shell
esquemático: no acredita la UI integrada, permisos, cuentas o teléfono físico.
Siguiente: revisar alcance/diseño/fuentes y resolver acceso/condiciones antes
de fijar contratos y construir una primera fuente de extremo a extremo.

**Teacher GPT: runtime productivo activo —2026-11-14/15:**
release `backend-3beeedbcbf10-d096d1b33274` confirmado; usuario ejecutó refresco
CAS de operadores y prepare del host release79960da7. Recibos/hashes comprobados,
API/worker/PID/current/keyrings/timers intactos durante preparación. Build release
offline y CLI del artefacto correctos;11 pruebas Cargo release correctas. Ensayo
DB actual sintético comprobó49 migraciones/68 entidades/102 tablas y cleanup.
Integración final113 casos Python Linux root sin omisiones, NodeCI15 y cinco
regresiones Node históricas, más bundle
correctos, con revisión independiente. Clave original localizada en su custodia
local protegida. Respaldo875a4409 y restore local exacto comprobados para49
migraciones/68 entidades/102 tablas, con GCM y cleanup completos. Ventana
aed9a8b7 completada:72 activo en ambos consumidores, nuevos PID877005/877006,
current/keyrings/timers conservados y nueve contadores quietos antes/después
de la parada. HTTPS200/auth401 comprobados. Usuario confirmó desaparición del
aviso y propuesta GPT/medium generada desde Teacher; alcance humano acotado a
ese escenario, sin login nuevo, fallback o aceptación de otras modalidades.
[99§29](99-production-deployment-and-cicd-plan.md#29-teacher-sigue-bloqueado-tras-el-cd-aprovisionamiento-separado--2026-11-14)
y [evidencia](../evidence/teacher-production-runtime-20261114.md).

**Favicon como PWA — añadido a PR25, 2026-11-14:** misma N esencial compartida,
URLs favicon versionadas por el hash del SVG para solicitar la marca actual;
sin cambiar los bytes de imagen o el manifiesto. Build/tipos,31checksLinux sin
omisiones y validación de10assets construidos correctos. [103§13](103-pwa-progressive-implementation-plan.md#13-favicon-web-igual-a-la-marca-pwa--2026-11-14).
Sólo visual/metadatos, sin nuevo despliegue ni aceptación de instalación/caché
de usuario. PR conserva base development y no se fusiona por esta solicitud.

**Alta POS con incorporación automática — VM development2026-11-14:** el usuario
retira el reescaneo del primer corte: guardar completamente añade una unidad
a la misma venta local y limpia/enfoca el lector; callback separado de cancelar,
guard de contexto y una sola incorporación por intención. [Plan94§40](94-business-point-of-sale-and-product-refactor.md#40-añadir-el-producto-recién-guardado-a-la-venta-actual--solicitud2026-11-14)
y [evidencia nueva](../evidence/pos-product-registration-autoadd-20261114.md).
Client2994/362,57focales/3archivos, build/tipos/lint y QA sintética320ESdark/
1280ENlight correctos. Client VM adoptado con213recursos exactos/212históricos
HTTP; procesos/env/timers intactos, rollback preparado y recibo propio. Siguiente:
revisión humana de UI autenticada VM/lector físico, sin heredarla de fixtures.
El cierre§39 siguiente es histórico y no acepta automáticamente autoadd.

**Lector POS: registro de barcode desconocido — VM development2026-11-14:**
404 product:not_found abre Registrar/No/Asociar existente. Registrar usa el
formulario nativo con barcode textual precargado y foco útil en nombre; No o
cancelar limpia y devuelve foco, sin cambiar carrito. [Plan94§39](94-business-point-of-sale-and-product-refactor.md#39-alta-de-producto-al-escanear-un-barcode-desconocido--solicitud2026-11-14)
y [evidencia](../evidence/pos-unknown-barcode-registration-20261114.md).
Client2986/362 y regresiones finales correctos; build/tipos/lint y Chromium
sintético320/600/1280 ES/dark y EN/light correctos. Client adoptado en VM:
213recursos exactos y212históricos direccionables, Nginx CAS/un reload y rollback
preparado; Server/DB/procesos/env/timers conservados. Sin migración, proveedor,
venta real, publicación IA o aprobación documental nueva. Siguiente: revisión
humana de UI autenticada VM/lector físico; no heredarla de la QA sintética.

**Alias de productos — VM development2026-11-14:** implementados alias independiente,
revisión OCR humana, búsqueda nombre OR alias, CSV/historial y filtros de
presencia de código/barcode. [Plan94§38](94-business-point-of-sale-and-product-refactor.md#38-alias-humano-de-productos-y-revisión-ocr--solicitud2026-11-14),
[ADR102 propuesto](../architecture/decisions/ADR-102-human-product-alias-and-code-completeness.md)
y [evidencia](../evidence/product-alias-and-code-completeness-20261114.md).
Client2964/360 y Server6063/353 correctos, una omisión Windows comprobada en
Linux;48Server finales tras ajustar whitespace SQL. Builds, lint del código,
cuatro gates HTTP aislados y Chromium sintético320/600/1280 correctos. SQL aislado
Linux:cinco gates correctos y cuatro HTTP adicionales, sin DB operativa ni proveedor.
Migración179366 adoptada una vez48→49 en VM,13productos/33logs preservados,
aliasNULL sin backfill. Respaldo final DB/configuración cifrado/restaurado con
igualdad exacta. Cierre de servicios/timers en recibo operativo de evidencia;
UI real VM pendiente de revisión manual por rechazo automático Chrome/túnel.
No producción, inferencia OCR, publicación ni rediseño POS.

**Chat compacto y GPT Agentic — VM development2026-11-14:** rama
`codex/nodia-ai-chat-space-gpt-selection` desde origin/development. Stop en el
compositor, sin botón de actividad ni cabecera título/modelo; renombrado lateral,
padding vertical16px y laterales16/24/32px. Preferencias GPT recuperables sin
inventar modelos/disponibilidad, elegibilidad Teacher con diagnóstico preciso.
Host Teacher existente preservado y overlay adoptado en VM: catálogo GPT con
seis preferencias, elegibilidad exacta y una creación normal start_plan:true
gpt-6.1-sol/medium pasaron. Un dispatch reservado/iniciado, trabajo ready con
propuesta de dos secciones; cierre Native/local y ACK persistidos. Sin aceptar
plan, fallback, replay o cambios de credenciales. El aviso inicial de sesión fue
causado por el harness sin el bind del bus que sí usa la API, no por logout.
[Evidencia y cierre operativo](../evidence/nodia-ai-chat-space-gpt-selection-20261114.md).
La revisión automática rechazó Chrome personal y el túnel SSH; interfaz real VM
pendiente de revisión manual, QA visual local sintética separada. La adopción no
acredita producción o publicación. El host ausente en rutas productivas revisadas
requiere su entrega propia según99§28; no se ejecutó CD. Los conteos de pruebas
locales previos conservan su recibo; la suite con productos se registra arriba.

Actualizado el 2026-11-14. Síntesis del estado y pendientes por alcance; no es una consulta en vivo de la VM ni acredita despliegue en Truobox. El upgrade Teacher tiene construcción y QA55/55 por alcance R02 del2026-11-11; los restantes QA citados conservan la fecha explícita de su evidencia.

La navegación está en el [índice del MVP](README.md). Las cronologías, checklists superados e incidencias anteriores se conservan en el [historial consolidado](00-progress-history.md), sin convertir sus «siguientes pasos» antiguos en tareas actuales.

## Próxima acción recomendada

**CD: convergencia pública de Pages, 2026-11-14:** CI43620970891 de
masterbb83fd26 pasó; CD43622185230 completó backend y publicó Pages, pero la
lectura inmediata PWA falló en digest. El ZIP original Client14125035031, con
SHA256 oficial comprobado, coincide después por HTTPS en los diez recursos,
incluido HTML. En `codex/fix-production-deploy`, desde development59118f99,
se añade verificación de snapshots completos durante120segundos/hasta25intentos,
sólo GET sin credenciales y conservando MIME/tamaño/SHA256 exactos. Fallo
permanente conserva deployment, ruta permitida y contador; no autoriza replay.
Ver [99§27](99-production-deployment-and-cicd-plan.md#27-pages-publicado-verificación-pública-durante-la-transición--2026-11-14)
y [evidencia](../evidence/pages-public-convergence-20261114.md).
Siguiente: PR hacia development y promoción a master con CI/CD nuevos;
no reejecutar CD43622185230 ni operación017edb5724bd1f86c6835130c7cc97cd.
Validación:28focales y108Node Linux/Node24.22.2 sin omisiones; control de una
sola ronda rechazado y módulo restaurado, más HTTPS del paquete original.

**Logs y monitoreo — documentación previa, 2026-11-14:** el usuario elige Grafana
Cloud Free y pide comprenderlo antes de instalar. Rama
`codex/plan-grafana-cloud-monitoring` desde development0639f0d9.
[Plan104](104-logs-and-monitoring-grafana-cloud.md) conserva la comparación,
límites oficiales, inventario del repositorio, flujo y casos Pages/endpoint500/
host caído; propone Alloy en VPS, almacenamiento/alertas Cloud y sondas externas.
Separar el futuro evento de CD: Alloy no ve por sí solo el runner de GitHub.
Saneamiento de logs HTTP/Redis requerido antes de exportar. Selección de
proveedor confirmada; plan en revisión y [ADR101 propuesto](../architecture/decisions/ADR-101-grafana-cloud-observability.md),
sin cuenta/stack/tokens, instalación, ingesta o cambios productivos en esta
entrega. Siguiente: revisar funcionamiento y continuar G1 con cuenta/región,
plan Free efectivo y correo receptor; configuración e integración por etapas.

**Teacher: alta y primer intento, 2026-11-14:** continuación en
`codex/unify-model-reasoning-selector`, sin canary previo por decisión expresa
del usuario. Opciones de razonamiento recuperadas desde catálogo real por
conexión, metadata advisory preservada al leer/guardar, mensajes de selección
precisos y edición durante elegibilidad. Formulario con título primero, ayudas
ES/EN y botones contained; marca igual al listado. Menú lateral/móvil conserva
el destino visible más específico en subrutas, sin ampliar acceso.
[96§43](96-nodia-teacher-implementation-plan.md#43-alta-de-estudio-razonamiento-recuperable-y-menú-persistente--2026-11-14),
[ADR100 propuesto](../architecture/decisions/ADR-100-teacher-first-generation-with-explicit-ai-selection.md)
y [evidencia](../evidence/teacher-ai-selection-first-generation-20261114.md)
separan pruebas locales, navegador y PostgreSQL descartable de proveedor real.
Client global2934 más focales finales53, Server261/31archivos, API32SQL y
Agentic36SQL pasaron; builds/lint del código y knowledge:check correctos. Chromium
320/600/1280 confirmó cambio de razonamiento y una creación sintética exacta.
Fichas draft/partial/unregistered/approval:null; sin despliegue, migración
operativa, inferencia real o publicación. La decisión sustituye el gate previo
de Teacher, conservando configuración, autoridad, presupuesto, cierre y no-replay.

**Selector de modelos y seed, 2026-11-14:** en
`codex/unify-model-reasoning-selector` desde development898aec84 se cerraron los
listados separados de sincronización, compositor y configuración; Teacher
comparte algoritmo. Preserva IDs/esfuerzos exactos, OCR efectivo y elegibilidad,
con regresiones de fallos y cambios de contexto. Suite global2912, finales29,
helper/Teacher/chat41, build/tipos y lint de código correctos; Chromium sintético
320/600/1280 sin overflow. Lint general conserva un fallo en un experimento
previo ignorado. [Evidencia](../evidence/model-selector-residual-audit-20261114.md).
La [consulta del seed](database-installation.md#configuración-inicial-del-superadministrador--consulta-de-código-2026-11-14)
documenta `super_admin`, cuatro asignaciones y bypass del catálogo activo; no
ejecutó bootstrap/migraciones. Candidato local sin commit/push, despliegue,
inferencia o publicación; siguientes pasos Git/aceptación por entorno separados.

**Pages: contrato real y preflight corregidos, 2026-11-14:** [99§25](99-production-deployment-and-cicd-plan.md#25-pages-respuesta-válida-rechazada-y-preflight-antes-del-backend--2026-11-14). CD43547384570 (CI43546497935/1, master0f69d505) completó backend y rechazó un check-missing HTTP200/success:true porque errors no estaba presente. Respuesta real y fuente Wrangler4.161.0 confirman el defecto; fixtures corregidos. Rama codex/fix-pages-protocol-contract añade validación correcta, preflight Pages antes del backend y recibo durable saneado. Preflight real del artefacto original verificado pasó sin rebuild/upload/deploy;13pruebas directas y101Node en Linux correctas, sin omisiones; actionlint correcto. SSH confirma API/worker activos, blocked=false y operación64c9a2f383709ee93ca5e584a9bc5b52 completa; Pages siguef01 sin marcador del CI fallido. Siguiente: PR/CI, promoción y CD nuevos, sin repetir la operación completa ni reejecutar el CD anterior. [Evidencia](../evidence/pages-protocol-contract-20261114.md). Publicación real pendiente; las entradas inferiores conservan sus cortes anteriores.

**CD parcial y Pages corregido, 2026-11-13:** PR14/PR13 integrados; CI43535099739 de master174c2ca5 pasó. CD43536680525 completó backend (SSH: API/worker activos, blocked=false) y falló antes de publicar Client. Pages sigue en f01. Causa reproducida con lectura real: deployments/per_page100 devuelve HTTP400/8000024;25 devuelve200. Rama codex/fix-pages-delivery desde development23982da9 corrige paginado25/80, conserva detección de duplicados/no-replay y añade operación/HTTP al error sin secretos. Validación y pasos en [99§24](99-production-deployment-and-cicd-plan.md#24-pages-paginación-rechazada-antes-de-publicar--2026-11-13) y Obsidian26.28. Siguiente: PR hacia development y promoción a master con CI/CD nuevos; no repetir el apply completado ni reejecutar el CD anterior. Las entradas inferiores conservan sus cortes históricos.

**CI de propuestas retenidas, 2026-11-13:** PR13 development→master se detuvo en Client/tests, después de lint/build correctos. useProposal.test leía el render inmediatamente después de refetch403; TanStack notifica al observador React por lotes. En codex/fix-proposal-readiness, desde developmente39cfc65, se espera el error exacto y fetch terminado para500 y401/403/404/410, conservando assertions inmediatas de ambas entradas de caché borradas. Se corrige también la observación de503 en un test cercano de detalle. Sólo pruebas: hooks, contratos y permisos permanecen iguales.62pruebas enfocadas, lint/build y suite global2895/353 correctos, sin pendientes; experimento local omitiendo limpieza hizo fallar los4rechazos y restauró íntegro el fuente. Promoción por PR hacia development, actualizando después PR13; CI remoto del fix conserva resultado propio. Ver [99§23](99-production-deployment-and-cicd-plan.md#23-prueba-de-propuestas-esperar-el-rechazo-observado--2026-11-13). No se ejecutó otro CD.

**Incidente CD/CORS cerrado operativamente, 2026-11-13:** CI43471624414 de master2cfce73d pasó; CD43473542741 falló al comprobar una parada SIGTERM satisfactoria. Se recuperó el mismo f01 tras verificar45migraciones, cero pendientes/trabajos y TLS; API/worker y timers activos, preflight público204 y401 anónimo con CORS correcto. Updater/política/receptor corregidos instalados y conciliación privada validada por ambos gates: SSH devuelve deployment_ready/blocked=false. El intento f452dfa… y BLOCKED siguen intactos y el ID no se puede repetir.60pruebas Python sin skips +4SQL/Node;28checks systemd del shutdown. CI ejecuta ahora los tests de ownership en contenedor aislado fijado por digest para evitar skips. Sudo invalidado y sesión cerrada. Siguiente: revisión/PR de codex/fix-backend-shutdown-recovery hacia development y posterior promoción a master con CI/CD nuevos; no reejecutar el intento anterior. Ver [99§22](99-production-deployment-and-cicd-plan.md#22-parada-limpia-por-sigterm-recuperación-de-disponibilidad-y-conciliación--2026-11-13) y [ADR099 propuesto](../architecture/decisions/ADR-099-pre-migration-deployment-reconciliation.md). Esta entrada sucede al estado preflight de abajo.

**PWA-001, candidato local 2026-11-13:** [plan103§11](103-pwa-progressive-implementation-plan.md#11-candidato-local-pwa-001--2026-11-13), rama `codex/pwa-001-installation` desde development actualizado a a780099b. Opción1 seleccionada explícitamente: N vectorial, favicon SVG/ICO/PNG, iconos192/512/Apple180 y variantes maskable; manifiesto/metadatos y validación CI/CD del mismo artefacto. Build con TypeScript,90regresiones auth y82checks CI/CD correctos;10checks Linux pendientes. Lint del código correcto excluyendo `.tmp/**`; el comando general detecta un experimento previo ignorado. Chrome/Edge locales interpretan el manifiesto sin errores de instalación, con archivos200/MIME correcto y guard anónimo conservado; no equivale a instalar la app. [Evidencia](../evidence/pwa-001-local-20261113.md) y [guía](pwa-installation-guide.md). Siguiente: PR/CI Linux, instalación y auth standalone Chrome/Edge, Android físico y publicación/verificación HTTPS. iOS sin verificar. Plan en revisión y ficha draft/partial con approval:null, sin publicación IA, SW/offline/push o deploy.

**CD backend: preflight corregido, 2026-11-13:** CI master60494715 correcto; CD43374689583 falló durante preparación sin efectos del flujo/migraciones. Causa confirmada: WRITABLE_STATE bajo ProtectSystem=strict en node_job; se conceden sólo home/codex como en las unidades de aplicación. Updater703791f5… instalado con pin y originales protegidos;70pruebas Python root y25checks systemd, preflight real con PostgreSQL TLS/Redis/R2 correctos. SQL45→48/3pendientes, sin migrar o activar candidato; f01/API/worker conservados y operación fallida intacta. Siguiente: versionar/promover por PR y generar una intención CI/CD nueva revisada, sin repetir/resetear la anterior. Ver [99§21](99-production-deployment-and-cicd-plan.md#21-primer-cd-preparación-fallida-y-diagnóstico-protegido--2026-11-13). El plan PWA se incorpora ahora a la misma promoción documental, sin implementar la función.

**CI de importación CSV, 2026-11-13:** master6b02816d pasó baseline/pipeline y lanes de backend/Python/native; Client falló en una consulta prematura al botón después de seleccionar CSV. Se corrigen tres tests para esperar FileReader/render y se añade una regresión de lectura pendiente/sin escritura implícita.57pruebas enfocadas (22de importación y35de helpers/precios), lint completo y build Client correctos; la suite global del commit nuevo se comprueba en GitHub y su resultado se registra en PR/Obsidian26.17. Rama codex/fix-product-import-test-readiness desde development, separada del plan PWA aún sin commit del checkout principal. Ver [99§20](99-production-deployment-and-cicd-plan.md#20-importación-csv-esperar-el-resultado-del-lector--2026-11-13). Sin cambio del importador productivo ni de contratos/autoridad.

**Siguiente promoción, 2026-11-13:** PR7 ya integrado en developmenta3d5bf38. El intento2 de master pasó baseline/pipeline, Server/worker, Python y host nativo; Client falló en la prueba del rechazo histórico. Se reprodujo y corrigió la sincronización de esa prueba con el render React, conservando limpieza de caché y datos ocultos para401/403/404/410. Rama codex/fix-observation-access-rejection desde development;13 casos, lint y build Client correctos, suite global en verificación al preparar el commit. Promoción development→master por PR sin merge automático; resultados finales en ese PR/Obsidian26.15. Ver [99§19](99-production-deployment-and-cicd-plan.md#19-prueba-de-rechazo-de-acceso-histórico-y-siguiente-promoción--2026-11-13). No cambia comportamiento/contratos ni fichas NodiaAI.

**Baseline CD corregido, 2026-11-13:** PR5/PR6 ya integrados, development80666e6a y master7aa1da88. El run43362648327 falló porque el receptor SSH rechazaba los drop-ins IA registrados; se corrigió reutilizando la política estricta del updater. Instalación sudo y SSH restringido verificadas: mismo f01/PID, deployment_ready y servicios activos. Reejecución sólo de jobs fallidos: baseline verde en intento2/job131684277110, pasos siguientes en curso, sin afirmar build/apply completos. [PR7 hacia development](https://github.com/oscarvalenzuela25/Nodia/pull/7) versiona arreglo,10+21 pruebas y29 comprobaciones aisladas; Obsidian actualizado. Ver [99§18](99-production-deployment-and-cicd-plan.md#18-promoción-a-master-y-baseline-detenido--2026-11-13). Las notas de preparación de PR inferiores conservan su corte histórico.

**Entrega Git y limpieza, 2026-11-13:** lote `codex/enable-ai-provider-login` preparado para PR hacia development, integrando su tip1cc7621d/PR4. El snapshot del checkout principal coincide con fe55638e, ya incorporado por PR3; no queda otro WIP de ese checkout sin representar. El merge conserva los dos arreglos de UI/auth y pasa build/lint Client y393pruebas en52archivos afectados. Limpieza100§9 consolida cinco JSON; el registro conserva un comprobante Markdown técnico bajo docs/evidence porque ese prefijo es obligatorio para los7 contratos. Fichas aprobadas intactas. Primero integrar este PR en development; después promover development a master mediante otro PR. Crear los PR no acredita CI remoto verde, migración o calificación Teacher; producción conserva f01.

**Teacher e indicador Agentic locales:** formulario con ayudas, selector de idiomas y campos IA de 48px; título con line-height normal. Cabecera Codex usa observación viva compartida por instancia/sesión, además de health snapshot; login y calificación Teacher permanecen separados. Build/lint y 382 regresiones afectadas correctos, QA Chromium320/1280 sin overflow. Diagnóstico SQL READ ONLY productivo confirmado: f01/45migraciones,0recibos Agentic y sin tabla por propósito; no se ha generado, cambiado configuración o desplegado este lote. Ver [96§42](96-nodia-teacher-implementation-plan.md#42-alta-guiada-selección-visible-y-estado-agentic--candidato-local-2026-11-12) y [verificación consolidada](96-nodia-teacher-implementation-plan.md#verificación-local-y-diagnóstico-de-producción--2026-11-13).

**Ajustes IA locales:** `codex/enable-ai-provider-login` incorpora acciones contained, navegación desde el contexto del actor actual y acceso ordinario NodiaAI por identidad exacta `nodia_ai`/`/nodia-ai`, con bypass super_admin preservado. Agrupa variantes explícitas Gemini Agentic conservando IDs reales y selección OCR independiente; OpenAI API admite xhigh/max como preferencias, con Ultra deshabilitado/rechazado. Build Server, autorización60, HTTP74 y API249 correctos; build/lint Client, ProviderDetail38/helper5 y QA visual correctos; suite global Client consolidada: 2812 casos/349 archivos, dos fixtures de Home corregidos y revalidados; ProviderDetail38 separado. Sin despliegue ni nueva inferencia acreditada, y sin causa productiva del síntoma de acceso probada. Ver [contrato](ai-provider-feature-contract.md#ajustes-locales-de-interfaz-acceso-y-preferencias--2026-11-12) y [verificación consolidada](ai-provider-feature-contract.md#verificación-consolidada-de-preferencias-y-acceso--2026-11-12).

**Login IA:** infraestructura Codex/Antigravity instalada y activa desde `codex/enable-ai-provider-login` (base origin/development9495751a). API/worker reiniciados con el mismo f01; keyring/handshake/contención/HTTP y guard CD estricto verificados. Codex y Antigravity conectan según pruebas del usuario; inferencia por alcance pendiente. Ver [99§17](99-production-deployment-and-cicd-plan.md#17-login-de-codex-y-antigravity-infraestructura-preparada--2026-11-12) y [operador](../../ops/production/ai-runtime/README.md).

**Fixes UI IA actuales:** rama codex/fix-ai-provider-state-ui desde development (9495751a). Sin controles de potencia Gemini cuando faltan modelos; recarga Codex mediante icono/tooltip; observaciones protegidas por sesión y fin del sondeo ante 401/403. El 503 no se oculta. Ver [contrato](ai-provider-feature-contract.md#ajustes-de-presentación-y-consultas-autenticadas--2026-11-12) y [verificación consolidada del alcance PR4](ai-provider-feature-contract.md#verificación-consolidada-del-arreglo-ui-incorporado-desde-pr4). Implementación local, sin despliegue o calificación IA nueva.

**Validación GitHub iniciada:** [PR3](https://github.com/oscarvalenzuela25/Nodia/pull/3), rama codex/development-ci-validation → development, snapshot completo autorizado. Primer run detectó skip transitivo y se corrigieron condiciones de lanes; comprobar Checks de la revisión actual antes del merge. El checkout local development conserva su WIP. Los cortes «sin commit/push» inferiores describen la preparación previa; no acreditan CI integral verde. Ver [99§16](99-production-deployment-and-cicd-plan.md#16-pr-completo-hacia-development-y-primera-ejecución-github--2026-11-12).

1. Continuar [producción99§15](99-production-deployment-and-cicd-plan.md#15-transporte-instalado-y-cierre-de-cicd-en-curso--2026-11-12): transporte/updater ya **instalados**, SSH nuevo con host pin verificado y sudo administrativo invalidado/sesión cerrada. Producción conserva f01; API/worker activos y HTTPS200, sin apply de otra app. Pasaron systemd real20, SSH/sudo real25, SQL47 con45→48 Teacher y Python34, con fronteras sintéticas documentadas. Código CI/CD implementado y probado localmente en **development**, sin commit/push/master, con TypeScript sólo en cada build y paquetes sin rebuild en CD. Validación:74Node Linux, actionlint5workflows y helper SSH real desde el PC. Siguiente: usuario termina/versiona development, reconcilia commits operativos de master remoto, verifica CI del SHA final y promueve cuando corresponda para acreditar la primera entrega real. [Preparación](../evidence/production-cd-preparation-20261112-r01.json). Secrets/variables reportados completos; GitHub default_branch=development comprobado. [Instalación viva](../evidence/production-cd-transport-live-20261112-r01.json). Rotación PostgreSQL expuesta, calificación IA91, monitoreo/logs, segunda copia offline y retención de paquetes/diagnósticos siguen pendientes propios. Obsidian§25.16–25.17 actualizado.
2. Retomar [limpieza100](100-repository-cleanup-and-documentation-consolidation-plan.md): L02 de estos dos índices consolidado; quedan auditoría general de dependencias/temporales L01 y L03–L05 según checklist. No borrar `ops/lab/artifacts` por patrón.
3. Antes de incluir cada feature en el piloto, abrir su plan y resolver/reconciliar sus gates actuales. Un pipeline verde no cierra OCR, Teacher, recuperación o calificación IA por entorno.
4. Teacher upgrade: QA55/55 cerrado por alcance R02 Windows/API key exacta. ServerR14/ClientR41 adoptados en la VM de development, con autenticación Google normal y recorrido SQL desde la UI comprobados para la selección OpenAI Agentic configurada. Diagnóstico, evidencia por objetivo, propuesta/material, ayuda anclada, práctica y final quedaron registrados; el respaldo final posterior al QA pasó restauración de DB/configuración; la comprobación operativa y recarga de UI tras reanudar servicios pasaron. Se preservan48migraciones/102tablas y los13unknown históricos cerrados; las correcciones R14/R40/R41 se revalidaron por alcance. Práctica12/14 (escrita6/6), final40/40 (escrita24/24) y ajuste candidato no activado comprobados; son respuestas del agente de QA, no eficacia educativa humana. Seguir [102§13](102-nodia-teacher-phased-implementation-and-final-qa.md#13-cierre-pendiente-en-development--2026-11-11) y [recibo VM](../evidence/teacher-upgrade-development-vm-20261111-r01.json). El cierre funcional está comprobado; queda revisión/versionado Git editorial; mantener development, sin master y separado de producción99.

## Checklist

- [x] Separar índice, estado actual e historia de README/00-progress conservando decisiones, límites y referencias.
- [x] Preparar plan99 y workflow CI por componentes en development; primer run auxiliar revisado y correcciones locales preparadas. CD y aprobación integral conservan sus gates.
- [x] Preparar plan100 con clasificación y límites de conservación; no se han ejecutado borrados de temporales/código.
- [ ] Completar los siguientes lotes de limpieza según100, sin editar fuentes publicadas/hashes para simular igualdad.
- [ ] Verificar CI del próximo SHA de development y completar checks/protecciones, CD, secretos y paquetes de release según99; promoción a master a cargo del usuario.
- [ ] Completar monitoreo y pendientes operativos según99; instalación, primer despliegue, TLS y backup/restore ya tienen evidencia por alcance.
- [ ] Resolver los bloqueadores funcionales por alcance y comprobar las modalidades IA que se habiliten en el entorno destino.

## Estado operativo

| Alcance | Último estado acreditado | Continuidad / fuente |
| --- | --- | --- |
| Producción | Frontend y API públicos sobre f01; API/worker habilitados, backup R2 y restore aislado verificados. Login y uso general confirmados por el usuario. | [Corte vivo](../evidence/production-backend-live-20261112-r01.json), [frontend](../evidence/production-frontend-live-20261112-r01.json) y [plan99](99-production-deployment-and-cicd-plan.md). CI preparado sin commit en development; ejecución integral del próximo SHA pendiente. Transporte/updater instalados según99§15; primer run real de CI/CD del SHA final, proveedores IA, logs, monitoreo y seguridad adicional pendientes. |
| NodiaAI | Agentic y API key operativos por alcances documentados; seis puntos Agentic cerrados en laboratorio y cierre técnico Linux de AI40. ClientR38 incorpora propuestas compactas y Antes/Después con borrador/guards conservados. | [Modos90](90-agentic-api-only-web-retirement.md), [verificación91](91-ai-provider-onboarding-verification.md), [API92](92-nodia-ai-api-chat-parity.md), [cobertura82](82-nodia-ai-ai36-integral-coverage.md) y [Linux86](86-nodia-ai-ai40-codex-acceptance.md). No extrapolar disponibilidad a otros modelos, modalidades o entornos. |
| OCR manual Gemini | La recuperación identificada y el cierre local están implementados; después de una extracción sintética válida, R15/R16 vuelven a HTTP 504 tras 240 s y la lectura del PNG, sin resultado. | Extracción real bloqueada; causa no aislada. [Plan94](94-business-point-of-sale-and-product-refactor.md) y [evidencia R16](../evidence/invoice-gemini-timeout-20261107-r02.json). Archivo conservado, sin replay ni guardado comercial. |
| Teacher | Upgrade101/102 F0–F9 y55TU cerrados para Windows/API key exacta; recorrido VM OpenAI Agentic sobre R14/R41 comprobado con diagnóstico, evidencia, material, ayuda, práctica y final. | [Matriz R02](../evidence/teacher-upgrade-acceptance-20261111-r02.md), [recibo R02](../evidence/teacher-upgrade-local-20261111-r02.json) y [recibo VM](../evidence/teacher-upgrade-development-vm-20261111-r01.json); respaldo/restauración y estado operativo final comprobados; revisión/versionado Git editorial pendiente. Sin eficacia humana,55nuevos TU VM o aceptación de otras selecciones; unknown históricos intactos. |
| Productos y POS manual | Precios normal/oferta independientes, sugerencia local explícita y mejoras de presentación adoptadas en laboratorio. ServerR11/ClientR28 suceden al arranque fallido R10; no repetir su migración. | [Plan94](94-business-point-of-sale-and-product-refactor.md) y [evidencia de precios](../evidence/business-product-pricing-20261106-r01.json). Vinculación OCR manual comprobó búsqueda/comparación/borrador, sin guardado comercial final; lector/teléfono/impresión física y compatibilidad mantienen su alcance propio. |
| Recuperación | Backups cifrados, journal externo y restauraciones aisladas comprobados por cortes concretos. | [Aceptación84](84-nodia-ai-ai38-environment-acceptance.md) mantiene pendientes de evidencia la retención real de siete días y la eliminación física en 24 h. [Operador](../../ops/nodia-ai-backups/README.md); el transcurso del tiempo no demuestra cierre. |
| Dictado | Implementación y pruebas sintéticas; la prueba real anterior de reconocimiento no fue positiva. | Servicio operativo y habla/Stop reales pendientes según [plan93](93-nodia-ai-chat-composer-redesign.md); no atribuir captura real a otras mejoras del chat o Teacher. |
| Finanzas y Reservas | Implementaciones y entregas locales/aisladas registradas, con evidencia por capa y evolución posterior del entorno. | Reconciliar los gates específicos en [Client24](24-personal-finance-client-plan.md), [Client30](30-rental-reservations-client-plan.md) y sus planes Server. FC-24/RC-38 históricos no justifican repetir instalaciones ya sucedidas ni acreditar aceptación universal. |
| Core y rendimiento | Acceso/privacidad y orden de módulos tienen fuentes propias; optimizaciones visuales y móviles acreditadas por perfil/ruta. | [Política89](89-module-access-and-user-data-scope.md), [plan87](87-core-feedback-module-order-plan.md), [rendimiento37](37-web-performance-implementation-plan.md) y [DESIGN Client](../../nodia-client/DESIGN.md). Mantener gates de concurrencia, sesión y aceptación por entorno de cada fuente. |

## Bloqueos actuales

- **OCR manual Gemini:** timeout real posterior a lectura, sin resultado ni causa confirmada. Conservar archivo/estado incierto y diagnosticar con la evidencia existente; no ampliar plazos, cambiar proveedor o repetir inferencias automáticamente.
- **Teacher V1:** feedback escrito Gemini unknown y framing de generación posterior, identificados en96§32. No confundir correcciones de UI o éxito de una unidad con cierre integral.
- **Aceptación de recuperación:** retención/limpieza física y demás gates efectivos de84 necesitan evidencia propia, además de un backup o restore puntual.
- **Dictado real y modalidades:** verificar reconocimiento positivo cuando se retome; API imagen está pospuesta en92, no es una invitación a consumir claves ni un bloqueo general de API chat/OCR.
- **Piloto productivo:** despliegue/transporte y restore Truobox verificados por el corte2026-11-12; login/uso general reportados; refresh/cookies y aceptación por feature conservan alcance propio. CI preparado en development, CD/logs/monitoreo/seguridad adicional pendientes; credenciales PostgreSQL expuestas aún sin rotar. La calificación IA conserva gates propios de99.

Las listas generales de P0 y «siguientes pasos» de cortes antiguos están en el historial. Reconciliar [revisión19](19-prelaunch-review.md) con sus cierres posteriores y el alcance que se lanzará; esta síntesis no declara todos esos hallazgos resueltos ni los reabre por antigüedad.

## Corte histórico Teacher R01: integración local y QA parcial — 2026-11-11

Este corte precede al cierre R02 de55TU registrado en el estado operativo y al final del documento; sus pendientes de proveedor/muestra/performance se resolvieron para ese alcance.

El usuario autorizó todas las fases después del corte documental inicial. [101 R03](101-nodia-teacher-adaptive-upgrade-plan.md) y [102 R02](102-nodia-teacher-phased-implementation-and-final-qa.md) registran construcción F0–F9 integrada y aceptación separada: evidencia por objetivo, diagnóstico previo al plan con banco manual revisable y mapeos explícitos, recomendaciones/práctica contextual, bloques prediction/check, repaso teacher-intervals/1, hilos, fuentes privadas, actividades/visuales declarativos y conceptos/equivalencias propios. No hay FSRS, banco automáticamente validado, hipótesis pedagógicas estructuradas automáticas ni transferencia de notas/verificaciones entre planes.

QA observado: Server133tests/25suites, Client174/29; SQL core8, enriquecimiento10incluido restore aislado, dominio14, runtime29con3POSTs locales sintéticos y HTTP nuevo9; builds Server/Client pasados. Conocimiento en modo check conserva87fuentes/43excluidas,44documentos/46fragmentos aprobados y release sin cambio. [Recibo](../evidence/teacher-upgrade-local-20261111-r01.json) y [matriz55TU](../evidence/teacher-upgrade-acceptance-20261111.md) delimitan resultados; estos conteos no son55TU aprobados. Restore comprobó igualdad del contenido ordenado de todas las tablas en PostgreSQL descartable, sin workers/POST al restaurar; no es backup operativo.

Navegador de paneles320/1280px y lote P2 revalidados por alcance; calificación por manifiesto/propósito protegida mediante protocolo de operador y13checks SQL sintéticos. Pendientes: muestra pedagógica de dos temas, proveedor/selección/propósito real91/92 y baseline medido de rendimiento. Sigue sin eficacia educativa o cierre V1 integral acreditados. ADR098 permanece propuesto; fichas draft/partial/unregistered/approval:null; sin publicación/despliegue ni cambios en base operativa. Continuar correcciones y QA por lotes sin aprobación por función; producción99 conserva sus gates independientes.

## Decisiones que invalidaron pasos posteriores

| Decisión vigente | Consecuencia |
| --- | --- |
| [Agentic/API key90](90-agentic-api-only-web-retirement.md) y [paridad API92](92-nodia-ai-api-chat-parity.md) | Web y `token_plan` están retirados. El antiguo pendiente «API chat no soportado» no describe el runtime actual. |
| [Ventas sólo lectura94, R17](94-business-point-of-sale-and-product-refactor.md#26-nodiaai-ventas-y-reportes-de-solo-lectura--r17-2026-10-30) | NodiaAI consulta ventas/reportes; no prepara ni ejecuta mutaciones de ventas, tampoco desde propuestas antiguas. POS manual conservado. |
| [Privacidad89](89-module-access-and-user-data-scope.md) y [ADR092](../architecture/decisions/ADR-092-stable-module-navigation-routes.md) | Autoridad por destino canónico y ámbito real; mover/renombrar grupos no concede acceso. Teacher tiene dominio propio. |
| [Piloto99](99-production-deployment-and-cicd-plan.md) | Truobox reemplaza Instabox Free como destino; PostgreSQL sigue en Northflank Free por elección explícita. Un volumen pequeño no acredita garantías comerciales ni autoriza upgrades automáticos. |

La aprobación humana de las seis revisiones R02 de API corresponde a sus selecciones/alcances y no aprueba automáticamente ADRs, fichas o modalidades adicionales. Las aprobaciones de otros dominios permanecen en sus fuentes; no derivarlas de un checkbox de implementación.

## Seguimiento técnico

| Trabajo | Fuente y evidencia de entrada |
| --- | --- |
| Propuestas ClientR38 | [Manual visual](../features/nodia-ai/proposal-review-presentation.md) y [QA2026-11-07](../evidence/nodia-ai-proposal-ui-20261107-r01.json) |
| OCR Gemini R16 | [Timeout y diagnóstico](../evidence/invoice-gemini-timeout-20261107-r02.json) |
| Productos/POS | [Plan94](94-business-point-of-sale-and-product-refactor.md) y [vinculación manual](../evidence/invoice-manual-match-qa-20261107-r01.json) |
| Teacher | Upgrade [101](101-nodia-teacher-adaptive-upgrade-plan.md)/[102](102-nodia-teacher-phased-implementation-and-final-qa.md), [matriz55TU](../evidence/teacher-upgrade-acceptance-20261111.md) y [recibo local](../evidence/teacher-upgrade-local-20261111-r01.json); historia en [96](96-nodia-teacher-implementation-plan.md) y [QA V1 con bloqueos](../evidence/teacher-final-qa-20261105-r01.json) |
| Proveedores IA | [Contrato recuperado](ai-provider-feature-contract.md) y [matriz obligatoria91](91-ai-provider-onboarding-verification.md): inferencia real por selección/modelo/esfuerzo/modalidad/entorno, sin fallback ni replay |
| Despliegue | [Plan99](99-production-deployment-and-cicd-plan.md), [runbook18](18-security-deployment-runbook.md) e [instalación](database-installation.md), con reconciliación del release vigente |
| Mantenimiento | [Plan100](100-repository-cleanup-and-documentation-consolidation-plan.md) y [registro](../../ops/maintenance/README.md) |

La consolidación documental de estos índices no ejecuta despliegues ni inferencias. El lote Teacher enlazado sí incluye builds y cambios de datos sintéticos en bases descartables; se distingue de base operativa/entorno destino. La comprobación del conocimiento se realiza en modo check, sin publicación; cada resultado conserva su alcance en la evidencia correspondiente.

## Historial

[00-progress-history.md](00-progress-history.md) conserva el contenido previo de progreso y los párrafos únicos del antiguo índice. Las evidencias originales y sus hashes no se reescriben. Las entradas nuevas deben resumir el estado vigente aquí y enlazar el detalle en su plan, evitando duplicar narraciones entre índices.

<details>
<summary>Referencias de cortes anteriores</summary>

Anclas conservadas para enlaces anteriores; cada entrada lleva a su registro histórico.

- <a id="productos-serverr11-y-clientr28-activos-y-comprobados--2026-11-06"></a>[Productos: ServerR11 y ClientR28 activos y comprobados — 2026-11-06](00-progress-history.md#progress-001)
- <a id="teacher-material-gemini-r11-listo-y-proceso-codex-probado--2026-11-03"></a>[Teacher: material Gemini R11 listo y proceso Codex probado — 2026-11-03](00-progress-history.md#progress-002)
- <a id="gemini-teacher-selección-calificada-en-native-r10--2026-11-02"></a>[Gemini Teacher: selección calificada en Native R10 — 2026-11-02](00-progress-history.md#progress-003)
- <a id="cierre-v1-teacher-auditado--r07-unknown--r08-local-2026-11-02"></a>[Cierre V1 Teacher auditado — R07 unknown / R08 local, 2026-11-02](00-progress-history.md#progress-004)
- <a id="corte-histórico-oauth-real-y-corrección-r07-preparada--2026-11-02"></a>[Corte histórico: OAuth real y corrección R07 preparada — 2026-11-02](00-progress-history.md#progress-005)
- <a id="corte-histórico-inicial-de-teacher-vm--2026-11-01"></a>[Corte histórico inicial de Teacher VM — 2026-11-01](00-progress-history.md#progress-006)
- <a id="teacher-en-vm-con-ambos-proveedores-agentic--en-curso-2026-11-01"></a>[Teacher en VM con ambos proveedores Agentic — en curso, 2026-11-01](00-progress-history.md#progress-007)
- <a id="teacher-activación-local-por-operador--2026-11-01"></a>[Teacher: activación local por operador — 2026-11-01](00-progress-history.md#progress-008)
- <a id="teacher-y-navegación-estable--implementación-local2026-11-01"></a>[Teacher y navegación estable — implementación local2026-11-01](00-progress-history.md#progress-009)
- <a id="teacher-inicio-en-contexto-nuevo-y-ampliación-de-rutas--2026-11-01"></a>[Teacher: inicio en contexto nuevo y ampliación de rutas — 2026-11-01](00-progress-history.md#progress-010)
- <a id="teacher-plan-de-implementación-completo--2026-11-01"></a>[Teacher: plan de implementación completo — 2026-11-01](00-progress-history.md#progress-011)
- <a id="teacher-final-de-sección-y-umbral-confirmado--r05-2026-11-01"></a>[Teacher: final de sección y umbral confirmado — R05, 2026-11-01](00-progress-history.md#progress-012)
- <a id="teacher-ciclo-de-primera-lección--r04-2026-11-01"></a>[Teacher: ciclo de primera lección — R04, 2026-11-01](00-progress-history.md#progress-013)
- <a id="teacher-detalle-de-revisión-y-guardado--r03-2026-11-01"></a>[Teacher: detalle de revisión y guardado — R03, 2026-11-01](00-progress-history.md#progress-014)
- <a id="nodia-teacher--planificación-r02-2026-11-01"></a>[Nodia Teacher — planificación R02, 2026-11-01](00-progress-history.md#progress-015)
- <a id="editor-de-precio-y-bloqueo-de-cambios--r26-2026-10-31"></a>[Editor de precio y bloqueo de cambios — R26, 2026-10-31](00-progress-history.md#progress-016)
- <a id="nombres-en-el-menú-lateral-colapsado--r25-2026-10-31"></a>[Nombres en el menú lateral colapsado — R25, 2026-10-31](00-progress-history.md#progress-017)
- <a id="precios-por-partida-y-salida-segura-del-pos--r24-2026-10-31"></a>[Precios por partida y salida segura del POS — R24, 2026-10-31](00-progress-history.md#progress-018)
- <a id="acciones-del-último-recibo--r23-2026-10-31"></a>[Acciones del último recibo — R23, 2026-10-31](00-progress-history.md#progress-019)
- <a id="vale-y-detalle-opcional--r22-adoptado-2026-10-30"></a>[Vale y detalle opcional — R22 adoptado, 2026-10-30](00-progress-history.md#progress-020)
- <a id="ajustes-pos-y-chrome-de-caja--r21-implementado-y-desplegado-2026-10-30"></a>[Ajustes POS y Chrome de caja — R21 implementado y desplegado, 2026-10-30](00-progress-history.md#progress-021)
- <a id="ticket-manual80mm-y-presentación--r20-implementado-y-desplegado-2026-10-30"></a>[Ticket manual80mm y presentación — R20 implementado y desplegado, 2026-10-30](00-progress-history.md#progress-022)
- <a id="unidades-y-cantidades-de-venta--r19-implementado-y-desplegado-2026-10-30"></a>[Unidades y cantidades de venta — R19 implementado y desplegado, 2026-10-30](00-progress-history.md#progress-023)
- <a id="nodiaai-ventas-de-solo-lectura--r17-2026-10-30"></a>[NodiaAI: ventas de solo lectura — R17, 2026-10-30](00-progress-history.md#progress-024)
- <a id="negocios-en-móvil--r16-2026-10-30"></a>[Negocios en móvil — R16, 2026-10-30](00-progress-history.md#progress-025)
- <a id="ventas-y-reportes-filtros-y-tabla-estándar--r15-2026-10-30"></a>[Ventas y Reportes: filtros y tabla estándar — R15, 2026-10-30](00-progress-history.md#progress-026)
- <a id="pos-lista-de-compra-y-producto-manual--r14-2026-10-30"></a>[POS: lista de compra y producto manual — R14, 2026-10-30](00-progress-history.md#progress-027)
- <a id="estudios-e-inglés--borrador-r01-2026-10-29"></a>[Estudios e Inglés — borrador R01, 2026-10-29](00-progress-history.md#progress-028)
- <a id="pos-varias-ventas-locales--r13-2026-10-29"></a>[POS: varias ventas locales — R13, 2026-10-29](00-progress-history.md#progress-029)
- <a id="pos-controles-y-checkout-sin-draft-ui--r12-2026-10-29"></a>[POS: controles y checkout sin draft UI — R12, 2026-10-29](00-progress-history.md#progress-030)
- <a id="productos-visor-y-reemplazo-de-imagen--r11-2026-10-29"></a>[Productos: visor y reemplazo de imagen — R11, 2026-10-29](00-progress-history.md#progress-031)
- <a id="editor-de-producto-imagen-y-recuperación--r10-2026-10-29"></a>[Editor de producto: imagen y recuperación — R10, 2026-10-29](00-progress-history.md#progress-032)
- <a id="resumen-de-negocio-filas-de-paneles--r09-2026-10-29"></a>[Resumen de negocio: filas de paneles — R09, 2026-10-29](00-progress-history.md#progress-033)
- <a id="presentación-markdown-y-recarga--r08-2026-10-29"></a>[Presentación Markdown y recarga — R08, 2026-10-29](00-progress-history.md#progress-034)
- <a id="dictado-prueba-real-de-la-app--2026-10-29"></a>[Dictado: prueba real de la app — 2026-10-29](00-progress-history.md#progress-035)
- <a id="dictado-del-navegador--vm-r07-2026-10-29"></a>[Dictado del navegador — VM R07, 2026-10-29](00-progress-history.md#progress-036)
- <a id="título-editable-en-cabecera--vm-2026-10-29"></a>[Título editable en cabecera — VM, 2026-10-29](00-progress-history.md#progress-037)
- <a id="ajustes-del-chat-adoptados-en-vm--2026-10-29"></a>[Ajustes del chat adoptados en VM — 2026-10-29](00-progress-history.md#progress-038)
- <a id="punto-de-venta-nodiaai--verificación-natural-acotada-2026-10-28"></a>[Punto de venta NodiaAI — verificación natural acotada 2026-10-28](00-progress-history.md#progress-039)
- <a id="punto-de-venta-y-refactor-de-productos--implementación-local-2026-10-28"></a>[Punto de venta y refactor de productos — implementación local 2026-10-28](00-progress-history.md#progress-040)
- <a id="chat-completo-en-vm-para-pruebas-humanas--2026-10-28"></a>[Chat completo en VM para pruebas humanas — 2026-10-28](00-progress-history.md#progress-041)
- <a id="backend-local-para-prueba-humana-del-chat--2026-10-28"></a>[Backend local para prueba humana del chat — 2026-10-28](00-progress-history.md#progress-042)
- <a id="rediseño-local-del-chat--2026-10-28"></a>[Rediseño local del chat — 2026-10-28](00-progress-history.md#progress-043)
- <a id="ampliación-solicitada-api-key-en-el-chat--2026-10-27"></a>[Ampliación solicitada: API key en el chat — 2026-10-27](00-progress-history.md#progress-044)
- <a id="decisión-actual--retirada-web-autorizada-el-2026-10-27"></a>[Decisión actual — retirada Web autorizada el 2026-10-27](00-progress-history.md#progress-045)
- <a id="adenda-vigente-cierre-de-seis-puntos-agentic-por-alcance--2026-10-27"></a>[Adenda vigente: cierre de seis puntos Agentic por alcance — 2026-10-27](00-progress-history.md#progress-046)
- <a id="adenda-anterior-agentic-guardado-idempotencia-y-cancelación-por-alcance--2026-10-26"></a>[Adenda anterior Agentic: guardado, idempotencia y cancelación por alcance — 2026-10-26](00-progress-history.md#progress-047)
- <a id="corte-anterior-ai41-imágenes-reales-codex-y-antigravity-verificadas-por-alcance--2026-10-26"></a>[Corte anterior AI41: imágenes reales Codex y Antigravity verificadas por alcance — 2026-10-26](00-progress-history.md#progress-048)
- <a id="corte-previo-ocr-aceptación-natural-agentic-por-alcance-r05-y-p1-adoptados--2026-10-26"></a>[Corte previo OCR: aceptación natural Agentic por alcance; R05 y P1 adoptados — 2026-10-26](00-progress-history.md#progress-049)
- <a id="corte-anterior-r03-aceptación-acotada-del-chat-ocr-con-codex--2026-10-26"></a>[Corte anterior R03: aceptación acotada del chat OCR con Codex — 2026-10-26](00-progress-history.md#progress-050)
- <a id="corte-anterior-r02-ocr-publicado-y-adoptado-comparación-en-investigación--2026-10-26"></a>[Corte anterior R02: OCR publicado y adoptado; comparación en investigación — 2026-10-26](00-progress-history.md#progress-051)
- <a id="corte-anterior-control-mcp-real-aceptado-en-la-nueva-época--2026-10-26"></a>[Corte anterior: control MCP real aceptado en la nueva época — 2026-10-26](00-progress-history.md#progress-052)
- <a id="corte-anterior56f6-continuidad-spa-y-observaciones-de-gemini"></a>[Corte anterior56f6: continuidad SPA y observaciones de Gemini](00-progress-history.md#progress-053)
- <a id="cortes-anteriores-inmediatos-adopciones-y-control-previo"></a>[Cortes anteriores inmediatos: adopciones y control previo](00-progress-history.md#progress-054)
- <a id="finanzas-personales--estado-de-client"></a>[Finanzas personales — estado de Client](00-progress-history.md#progress-059)
- <a id="tools--reservas-de-alojamiento"></a>[Tools — reservas de alojamiento](00-progress-history.md#progress-060)
- <a id="reservas-de-alojamiento--continuidad"></a>[Reservas de alojamiento — continuidad](00-progress-history.md#progress-063)

</details>

## Teacher — cierre vigente del upgrade R02

Cierre técnico del upgrade2026-11-11:55/55TU verificados para Windows y la selección API key exacta configurada.18POST reales, revisión de47ítems, QA HTTP/JWT/SQL y rendimiento comparado, correcciones y restore final comprobados. Alcance y límites en la [matriz R02](../evidence/teacher-upgrade-acceptance-20261111-r02.md) y el [recibo R02](../evidence/teacher-upgrade-local-20261111-r02.json). No adopta otros proveedores/entornos, no acredita eficacia humana ni despliega/publica o aprueba ADR/fichas.

El corte parcial de construcción anterior se conserva como historia. No reiniciar F0 ni repetir un resultado incierto. El siguiente hito operativo requiere paquete/configuración/credenciales/sesión propios del entorno adoptado; los18POST reales y la restauración de102tablas/37secuencias/827restricciones pertenecen al laboratorio documentado.

### Continuación VM del upgrade: cierre funcional y operativo comprobado

ServerR14/ClientR41 adoptados en la VM de development, con autenticación Google normal y recorrido SQL desde la UI comprobados para la selección OpenAI Agentic configurada. Diagnóstico, evidencia por objetivo, propuesta/material, ayuda anclada, práctica y final quedaron registrados; el respaldo final posterior al QA pasó restauración de DB/configuración; la comprobación operativa y recarga de UI tras reanudar servicios pasaron. La práctica obtuvo12/14 (escrita6/6); la final40/40 (escrita24/24), con passed/assisted=false persistido y ambas confirmaciones nativas del job escrito. Las respuestas pertenecen al agente de QA y no prueban aprendizaje humano. El ajuste real generó una candidata sólo de título que no se activó; el plan aceptado y sus objetivos/política no cambiaron. El detalle de R14/R40/R41, la selección exacta y sus límites se conserva en [102§13](102-nodia-teacher-phased-implementation-and-final-qa.md#13-cierre-pendiente-en-development--2026-11-11) y el [recibo VM](../evidence/teacher-upgrade-development-vm-20261111-r01.json). No son55aceptaciones nuevas de VM. Revisión/versionado Git pendientes; development sin promoción a master, aprobación/publicación o cambios de producción99.

# EC-F1-18 · Panel de operaciones de Market

12 de diciembre de 2026. Rama `codex/nodia-ecommerce-f0-implementation`.
[Contrato](../features/nodia-ecommerce/implementation/client-and-storefront.md#ec-f1-18--panel-de-pedidos-y-operación) ·
[Casos ECO-OPS](../QA/nodiaEcommerce.md#ec-f1-18--panel-de-pedidos-y-operación).

## Entorno

Market del worktree en loopback, Nest compilado, PostgreSQL 16 desechable
y transporte local de Fintoc. Naranjo y Bruma usan pedidos y contactos
sintéticos. El navegador usa una cuenta de ensayo de `super_admin`.
Mercado y Ecommerce cargan desde su ruta habitual. El arnés responde
los datos de arranque ajenos a Ecommerce y pasa las operaciones Ecommerce
al Server y a sus guards reales. Las compras quedan cerradas tras
preparar los pedidos de prueba. Corte estable en pausa.

## Contratos

- El detalle devuelve `actions` con el criterio de transición y permiso de
  Server. La proyección de inventario debitado se emite para
  `returns:manage`. Avisos y fiscal exponen `canResend` y `canRegister`
  según el estado vigente. Las escrituras vuelven a validar autoridad y
  estado al aplicar la revisión.
- Las consultas siguen el cursor de Server y conservan su ámbito por
  actor, sesión, negocio y tienda. El detalle de pedido admite enlace
  directo por UUID. No se guardan datos del comprador en la URL.
- Conciliación usa `GET /settlement-accounts`, autorizado por
  `settlements:import`. La lista de casos admite referencias exactas
  `entryKey` y `caseId`. La proyección incluye el intento local
  autorizado y el último registro de revisión. Informes exporta con
  `finance:export` y conserva ceros y montos no informados.
- La migración `1794540000000` agrega el permiso `privacy:manage`,
  expediente, estados e historial. El alta y las transiciones de ensayo
  están cerradas por defecto. La decisión y el rechazo o conservación
  se registran sin cambiar datos del comprador. La ejecución, revocación
  de artefactos y retención se tratan en EC-F1-22.

## Casos y regresiones

| Caso | Resultado |
| --- | --- |
| ECO-OPS-01 | Entrada desde Negocios → Market → Ecommerce. La lista no consulta antes de seleccionar Pedidos. En el ensayo se recuperó un 503 inicial y una respuesta con filas inválidas. Filtrar por número, abrir con Enter y volver conservó el filtro y el foco en el pedido. PostgreSQL verificó el cursor y el límite con 5.000 pedidos. |
| ECO-OPS-02 | Preparación, despacho, entrega, retiro e historial entre Chrome y Nest compilado. El despacho mantuvo transportista y código tras un 409. Después de perder un acuse, recuperar usó la misma clave y la misma intención. PostgreSQL guardó un solo despacho. |
| ECO-OPS-03 | Se documentaron recepción, reintegro de stock, cotización de Server y reembolso parcial constatado desde Market. La cancelación pagada de Bruma siguió pendiente tras el reintegro y el reembolso completo. Cerró al resolver la devolución desde Market. PostgreSQL verificó además una cancelación sin cobro y una captura tardía. |
| ECO-OPS-04 | El documento fiscal rechazó evidencia ajena a la obligación. La corrección conservó los campos y registró el mismo folio. El reenvío produjo un recibo 202 y se mostró como cola. |
| ECO-OPS-05 | Informe por creación de pedidos, CSV autorizado sin contactos ni tokens, admisión y aplicación de extracto con una diferencia y su fila. La referencia exacta recuperó el caso. Se perdió la respuesta de observación, se recuperó con la misma clave y quedó la nota del operador. PostgreSQL probó los otros ejes, filtros, intento, permisos, separación de venta presencial y ausencia de segundo cobro. |
| ECO-OPS-06 | Registro, verificación, revisión y decisión de privacidad desde Market. Quedaron cuatro eventos en PostgreSQL, con plazo, autoridad y sin artefacto emitido. El filtro conservó el foco y el caso se mostró en tarjetas en móvil. PostgreSQL probó el permiso revocado, la versión obsoleta y la protección del historial. |
| ECO-OPS-07 | PostgreSQL validó permisos parciales, ámbito de otra tienda y revocación. La prueba de Client conserva la cotización y bloquea el envío si se retira el permiso. El enlace directo a un pedido de otra tienda respondió 404. El navegador abrió el panel en español claro y en inglés oscuro. Se verificaron 320 y 390 px, la frontera de 599 a 600 px y el escritorio a 1.440 px. |

- Server compiló y pasó 282 pruebas dirigidas en 44 archivos. Las
  integraciones de administración de tienda, pedidos, posventa,
  liquidaciones, avisos y privacidad pasaron sobre PostgreSQL 16.
  Oxlint terminó sin errores y conservó dos avisos previos ajenos al corte.
- Market compiló y pasó TypeScript, ESLint y 71 pruebas en 25 archivos.
  La compilación reportó la advertencia habitual de chunks grandes.
  Los módulos de pedidos, finanzas y privacidad se emiten por separado,
  con 25,43, 16,67 y 10,03 kB gzip respectivamente. El manifiesto del
  service worker no los incluye entre los recursos iniciales. Chrome
  confirmó que los módulos y la consulta de pedidos se difieren hasta el
  ingreso a la sección correspondiente.
- Las 58 pruebas de conocimiento y su comprobación de fuentes pasaron.
  Las fichas de Ecommerce siguen como contexto candidato.

El recorrido real detectó un valor aún vacío al montar un campo de
recepción y una etiqueta compartida entre el permiso financiero y el
botón de descarga. Se corrigieron ambos y se repitieron recepción,
reembolso y descarga.

## Repetición y cierre

Compilar Server y Client con `npm run build` en cada paquete. Desde la
raíz ejecutar `node ops/lab/ecommerce/market-operations.browser.mjs`.
El arnés inicia el preview local, Nest, PostgreSQL y Chrome. Usa
`EC18_SCENARIO` con `orders`, `finance` o `privacy` para una sección.
Las capturas se guardan fuera de Git en `output/playwright/ec-f1-18/`.
Los registros de ejecución y los archivos de organización local están
en `.tmp/ec-f1-18/`. El CSV de la prueba se eliminó después de leerlo. El recorrido combinado
terminó con código 0. Se cerraron los navegadores, el preview local, el
Server de ensayo y los contenedores descartables. Sólo quedaron los
servicios de PostgreSQL y Redis que ya existían al comenzar.

Compras deshabilitadas y corte estable en pausa. Configuración de Fintoc
al final. Siguen la [integración comercial EC-F1-19](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-19--integración-y-qa-por-alcance)
y los efectos de privacidad de [EC-F1-22](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-22--operar-y-recuperar-por-tienda).

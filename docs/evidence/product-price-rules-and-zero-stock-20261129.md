# Productos, OCR y POS — verificación local del 2026-11-29

## Rama y punto de partida

Los seis cambios documentales previos se guardaron en
`codex/provider-visit-scheduling`, commit `b1840d70d`.
La implementación parte de `origin/development` en `d49821ee4`,
en la rama `codex/ocr-pos-stock-zero`.

## Contratos comprobados

- Quitar una fila OCR requiere confirmación, identifica el producto y
  conserva las demás filas y el borrador al cancelar. El foco empieza
  en Cancelar y vuelve a la acción al cerrar.
- Las altas activan el control con saldo cero. El permiso de vender con
  saldo cero empieza apagado. Al habilitarlo, el descuento consume sólo
  existencias disponibles y mantiene cero como piso.
- Productos persiste destino, campos y divisor. La edición de configuración
  deja los precios intactos. Los precios seleccionados cambiados se propagan
  una sola vez al destino revisado en la misma transacción.
- OCR incorpora reglas recordadas al borrador y admite vigencia independiente
  de relación y divisor. La confirmación guarda la factura, los efectos en
  productos e historial y el recibo con la huella de la intención revisada.
  Un reenvío recupera el resultado original.
- Se rechazan ciclos, autorreferencias, destinos de otro negocio,
  colisiones entre filas y versiones antiguas. La FK compuesta impide
  mover o eliminar destinos referenciados.
- Los preparadores históricos de NodiaAI conservan el alcance de un producto
  y requieren revisión nativa si el cambio necesita propagación.

## Pruebas de cliente

La corrida focalizada final de ocho archivos pasó 177 pruebas. Incluye
PriceRuleEditor, invoicePriceUpdate, ProductModal, ProductInvoiceImport,
ProductsTab, SalesWorkspace, importación CSV y recuperación de imágenes.
Comprueba división, vigencias, lectura exacta de destino, error de guardado
que conserva el formulario, confirmación y envío de versiones.
La verificación adicional del carrito local pasó 93 pruebas en cinco archivos,
incluida conservación del permiso tras recargar. Las corridas se solapan y
sus cantidades se registran por separado.
Después del ajuste de clave de caché pasaron 21 pruebas en cuatro archivos
de editor y selección de producto. ESLint y Oxlint focalizados pasaron.
Chromium abrió el editor funcional desde Productos, comprobó destino, divisor
y bloqueo con divisor cero. A 390 px, ancho visible y scroll horizontal
del diálogo coincidieron. El transporte de esta revisión visual es sintético.

## Pruebas de servidor y PostgreSQL

La corrida focalizada final de Productos y política de ventas pasó
320 pruebas en 29 archivos.

PostgreSQL 16.15 se ejecutó con un directorio nuevo bajo `.tmp/` y tres
bases explícitamente marcadas como desechables. Las integraciones usan
Nest compilado, HTTP y almacenamiento sintético.

| Integración | Resultado |
|---|---|
| `business-sales.integration.mjs` | 40 comprobaciones correctas, incluidas migraciones, venta con saldo cero, decimales, concurrencia y replay |
| `business-pricing-ocr.integration.mjs` | 9 comprobaciones correctas, incluido rechazo de propagación desde un escritor de un producto |
| `business-cash-invoice.integration.mjs` | 11 comprobaciones correctas, incluidas reglas nativas/OCR, vigencias independientes, versión exacta, efectos de un salto y recibos |

La migración de relaciones también se ejercitó bajo rollback externo en
tablas temporales. Se verificaron FK por negocio, columna generada, valores
iniciales, divisores no finitos y protección del rollback con configuración.

## Compilación y límites

Server compiló el conocimiento, políticas, Nest y contexto. Las huellas
técnicas del registro se ajustaron para las fuentes modificadas. Las
fichas candidatas conservan su estado documental y los bindings vigentes.
Client compiló con tipado estricto. Vite informa chunks superiores a 500 kB.

La evidencia cubre ejecución local y bases desechables. La aplicación de las
dos migraciones y la adopción en el entorno de uso quedan pendientes.
Las capturas de verificación permanecen fuera de Git en `output/`.

## Arranque del entorno local para uso

Por solicitud del usuario se inició Docker Desktop y los servicios existentes
`nodia_postgres` y `nodia_redis`. Se confirmó la base local configurada
`nodia_db`, PostgreSQL 16.15, con 43 migraciones y tres usuarios.
Productos y Facturas tenían cero filas.

Se creó un pg_dump custom y se verificó su catálogo. Se cifró con DPAPI
CurrentUser de Windows y se comprobó la recuperación exacta de sus bytes.
El archivo y su catálogo están en
`ops/lab/artifacts/product-rules-local-20261129/`.

Se aplicaron las 41 migraciones pendientes y el ledger quedó en 84.
Las últimas son `AllowZeroStockProductSales1794050000000` y
`LinkProductPriceUpdateRules1794060000000`. Los conteos de Usuarios,
Productos y Facturas se conservaron.

Se iniciaron el API compilado en 3000, Client en 5174, el worker de NodiaAI
y el adaptador Python privado en 127.0.0.1:8000. HTTP verificó API y
`/business` con 200 y Productos anónimo con 401. El adaptador devuelve
health 200 y Agentic readiness 503 con `agentic_session_required`.
Esto requiere autenticar Gemini desde el flujo de configuración. La
extracción real queda pendiente de esa sesión. El acceso de prueba es
[Negocios local](http://localhost:5174/business).


## Integración con development y reparación de Git

Se respaldó y retiró una referencia interna de checkpoint de 41 bytes nulos.
`git fetch origin development` y `git fsck --connectivity-only --no-dangling`
terminaron correctamente. Los documentos pendientes quedaron guardados en
`9921d36bf`. La integración incorpora `development` en `9ed5153ec` y conserva
las reglas de precios, la confirmación de retiro OCR y las ventas con stock
cero junto con pagos combinados y los campos nuevos del editor OCR.

La sección propia de Plan94 pasa a §51 y la decisión de reglas de precios a
ADR124 para conservar los identificadores existentes en development. Las
fichas candidatas incorporan ambas ampliaciones sin nueva aprobación ni
publicación de capacidades.

### Orden de migraciones en la base local

Development incorporó migraciones distintas con los timestamps 179405 y
179406. Se creó y verificó otro respaldo cifrado, registrado en
`development-merge-catalog.json` dentro del paquete local anterior. Con API y
worker detenidos se verificaron las dos identidades exactas al final del
ledger, cero productos y cero logs. Se ejecutaron sus dos métodos `down`
reales, con las protecciones contra pérdida de datos activas. El ledger
volvió de 84 a 82, sin editarlo manualmente ni marcar migraciones como
aplicadas sin ejecutarlas. Los tres usuarios y las facturas se conservaron.
Las migraciones nuevas de la rama se ordenan después de las de development.


### Cierre de la integración

Se aplicaron 11 migraciones reales en orden y el ledger terminó en 93.
Las últimas son `AllowZeroStockProductSales1794160000000` y
`LinkProductPriceUpdateRules1794170000000`. Las migraciones previas de
`development` conservan sus bytes. Los tres usuarios, cero productos y cero
facturas se preservaron. El respaldo cifrado sigue disponible localmente.

Pasaron 434 pruebas de Client en 38 archivos y 352 de Server en 30 archivos.
Los builds de producción, tipado, lint focalizado y compilador de conocimiento
pasaron. PostgreSQL 16 desechable verificó 42 comprobaciones POS, 9 de
precios/OCR y 12 de Caja/Factura. La expectativa histórica de stock desactivado
en un alta OCR se actualizó al nuevo valor inicial activo. La regresión usa
el contrato vigente. El editor conserva el destino inactivo visible y bloquea
su uso antes de guardar.

La integración no ejecutó inferencia OCR ni acredita disponibilidad de un
proveedor. API, Client, worker y adaptador privado se reiniciaron con el código
integrado. La prueba HTTP de arranque se realiza en localhost. La aceptación
visual y los detalles de uso quedan para la revisión del usuario.

HTTP final verificó `/api/v1` de la API con 200, `/business` de Client
con 200, Productos anónimo por proxy con 401 y `/health` del adaptador
con 200. La API mantiene su prefijo `/api/v1`.

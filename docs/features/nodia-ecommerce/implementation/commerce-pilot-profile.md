# EC-F0-06 · Operación comercial de prueba

**EC-F0-06-lab-1 · 2026-12-12.** Perfil sintético para F1.2 y F1.3.
Extiende los [perfiles editoriales](storefront-pilot-profile.md) con una
muestra de seis SKU, un origen por tienda y pedidos de invitado en Chile.
El alcance se limita al [laboratorio](../../../evidence/ecommerce-f0-06-commerce-profile-20261212.md).
`acceptsNewOrders=false` en ambas tiendas. La referencia de Nodia,
su demo y la prueba privada del dueño conservan el bloqueo de compras.

## Valores y responsables

La [muestra versionada](../../../../ops/lab/ecommerce/profile.fixture.json)
fija valores exclusivos de ensayo. Las claves cortas identifican ejemplos.
En integración, resolver negocio, tienda y variantes con sus IDs efectivos,
y registrar revisión, ambiente, fecha, responsable y referencia privada de
cada fuente. Un campo pendiente impide usar la operación que depende de él.
Los importes, horarios, tarifas y roles siguientes son supuestos del laboratorio.

| Confirmación pendiente | Almacén Naranjo · A | Casa Bruma · B | Quién confirma y con qué |
| --- | --- | --- | --- |
| Vendedor | A, `a.ecommerce.test`, `soporte@naranjo.invalid` | B, `b.ecommerce.test`, `soporte@bruma.invalid` | Dueño de cada negocio con registro de Market, identidad legal, RUT, domicilio, representante, teléfono, correo, marca y autorización del dominio. Nodia acredita DNS/TLS y su rol frente al consumidor. |
| Catálogo y saldo | `lab-naranjo`, bodega A-01 en CL/R1/C1 | `lab-bruma`, bodega B-01 en CL/R1/C1 | Catálogo contrasta etiqueta, medidas, precio y vigencia de oferta. Inventario acredita ubicación, conteo, ajustes, pedidos abiertos y corte en Product. |
| Entrega y retorno | Despacho propio o retiro A-01 | Despacho manual sin retiro | Logística valida domicilio, cobertura, calendario, capacidad, tarifa, responsable de transporte y dirección de devolución. Soporte recibe incidencias. |
| Pago y liquidación | Cuenta simulada A | Cuenta simulada B | Tesorería comprueba titular, contrato del PSP, modalidades, estados, reversa, abono, comisiones y reporte de la cuenta en su ambiente. |
| Emisión | Siempre boleta en venta B2C | Voucher equivalente sujeto a prueba en B2C | Contabilidad verifica modelo vigente en Mi SII, emisor, clases, documentos, entrega y Registro de Compras y Ventas (RCV). |
| Contrato, datos y avisos | Revisión A/1 | Revisión B/1 | El vendedor valida términos y postventa. Responsable de datos valida bases y conservación. Operación acredita remitente y buzones. |

Ambas usan `es-CL`, CLP sin decimales y `America/Santiago`. El RUT, la razón
social, la dirección legal y las credenciales reales permanecen sin asignar.
El comercio identifica las personas y suplentes de cada función. Aplicar
autoridad por acción y tienda, con actor y motivo para ajustes o reenvíos.
Los roles del ensayo no conceden acceso en Market.

## Surtido, stock y transferencia

| SKU | Unidad comercial | Saldo inicial en unidades | Precio base CLP | Condición de prueba |
| --- | --- | ---: | ---: | --- |
| pan-500g | Envase de 500 g | 5 | 2290 | Despacho C1 o retiro |
| leche-500ml | Envase de 500 mL | 0 | 890 | Agotado |
| leche-1l | Envase de 1 L | 8 | 1490 | Oferta de 1290 para las cotizaciones A |
| bandeja | Pieza de 30 × 20 cm | 1 | 24990 | Última unidad |
| cojin-arena | Funda Arena | 3 | 14990 | Devolución de una de tres |
| cojin-oliva | Funda Oliva | 4 | 16990 | Variante de control |

Las seis usan `unit`. Cada envase compromete 1000 milésimas de Product.
La cantidad declarada en el envase sirve para comparar precios. No usarla
como peso de transporte. En la muestra, pan equivale a $4580/kg y leche
a $1780/L o $1490/L según presentación, $1290/L con oferta de 1 L.
Antes de publicar precios reales, acreditar aplicación, excepciones y
unidad reglamentaria por vendedor y producto. Si corresponde, comprobar
la presentación junto al precio en lista, ficha y demás superficies,
incluidos móvil y cambio de oferta.
[Precio por unidad de medida](../integrations-and-chile.md#consumo-privacidad-y-comunicaciones).

Si el origen es Shopify, el responsable de datos autoriza el export por
cuenta, período y recurso. Usar CSV UTF-8 `shopify_products_v1` con
[archivo A](../../../../ops/lab/ecommerce/lab-naranjo.csv) y
[archivo B](../../../../ops/lab/ecommerce/lab-bruma.csv) como ejemplos.
Guardar hash, conteos, moneda y mapa cuenta/handle/clave de variante,
SKU y destino. Archivo de correcciones con cuenta, hash original, grupo,
línea, campo, error, corrección y hash nuevo. Revisar cambios de opción sin
ID estable antes de asociar variantes. Comprobar fotos y licencias aparte.

Acordar un único escritor por canal durante el corte. Conciliar saldos
13 y 8 de muestra por SKU y ubicación con conteo y movimientos entre
export y apertura. Las columnas de ubicación del CSV no abren stock.
Mantener dominio previo hasta validar deltas, medios, redirects y decisión
de reversión. El vendedor de origen conserva pedidos, pagos, derechos y
devoluciones anteriores hasta un traspaso explícito. No reproducir efectos
al importar históricos. [Protocolo de corte y reversión](../integrations-and-chile.md#protocolo-del-corte).

## Entrega y reloj

[EC-F1-10](../../../evidence/ecommerce-f1-10-cart-quotes-20261212.md) reprodujo las tres cotizaciones
del perfil a través de la API de Server. Los datos de prueba se cargan
en el laboratorio, sin valores comerciales por defecto en el runtime.

País CL, región y comunas ficticias. Coincidencia exacta de los tres códigos
y elegibilidad de todas las líneas. Rechazar solapamiento al publicar reglas.
Un destino desconocido, tarifa ausente o producto restringido deja el
despacho sin opción válida. Mostrar por separado los retiros disponibles.

| Tienda | Método | Precio bruto CLP | Plazo de prueba |
| --- | --- | ---: | --- |
| A | R1/C1 | 1990 | 1 a 2 días hábiles |
| A | R1/C2 | 2990 | 2 a 3 días hábiles, excluye pan |
| A | Retiro A-01 | 0 | Desde el día hábil siguiente, con aviso y código |
| B | R1/C1 | 2990 | 2 a 4 días hábiles |
| B | Retiro | Sin tarifa | Punto deshabilitado |

Calendario cerrado de prueba con días hábiles 11 y 14 a 18 de diciembre
de 2026. Día cero es la fecha de proceso. Antes de las 12:00 locales
cuenta el día hábil actual. Desde las 12:00 se pasa al siguiente hábil.
Franja de despacho 09:00–18:00, retiro 10:00–17:00, fin excluido.
Conservar fecha civil, zona, días, horario y revisión. Calcular en zona
local y persistir instantes UTC. Cotizar por cinco minutos como hipótesis
de laboratorio. Al confirmar, revisar stock, precios, política, plazo y
vencimiento. Una promesa distinta exige aceptación nueva antes de cobrar.
El calendario real, feriados, cierres y plazos dependen de Logística.

Registrar preparación tras pago verificado y asignación de stock. Logística
comprueba amparo del traslado, transportista y seguimiento o aviso de retiro.
Registrar entrega y prueba mínima. Si falla, abrir incidencia, avisar al
comprador y acordar reintento o retorno. No dar por entregado un pedido
por la sola salida de bodega. [EC-F1-14 y 15](purchase-payments-fulfillment.md#ec-f1-14--órdenes-despacho-retiro-y-cancelación).

## Importe, emisión y cierre

En el ensayo, producto y flete están afectos a IVA incluido al
19 %. Los descuentos reducen el bruto antes de extraer IVA. Usar enteros,
redondear al peso más cercano por línea y flete separado. Para cada línea
distribuir los pesos restantes de IVA entre las primeras unidades por ordinal
y obtener neto por diferencia. Conservar esa asignación para ajustes.
La tasa cero explícita sirve como control. Una clase ausente impide cotizar.
Confirmar con el emisor nivel de cálculo, tratamiento del flete y exenciones.
[Regla de prueba en EC-F1-10](purchase-payments-fulfillment.md#ec-f1-10--carrito-y-cotización-reproducible).

| Venta o incidencia | Resolución esperada por responsable |
| --- | --- |
| A, venta a consumidor | Contabilidad acredita boleta del emisor del comercio, folio, fecha, desglose y entrega. Conservar por separado comprobante del pago. Si la boleta precede al despacho, verificar guía sin venta referida a la boleta. |
| B, pago electrónico | Contabilidad verifica modelo vigente y comprobante efectivo del operador, emisor, fecha, referencia, total, representación y entrega. Si falta evidencia, dejar en revisión y consultar al operador. Evitar duplicar la venta emitiendo a ciegas. |
| Operación que requiere factura | Determinar procedencia y datos de receptor antes de pagar. Derivar al circuito autorizado del vendedor hasta calificar factura, entrega y eventual nota. El ensayo de invitado sólo cubre B2C. |
| Anulación o devolución | Tesorería verifica resultado y saldo del PSP. Contabilidad vincula ajuste al original y reembolso, verifica anulación de voucher o nota de crédito aplicable, plazo y RCV. Si falta respuesta del emisor, observar por referencia antes de repetir. |
| Cierre | Tesorería compara diariamente pedidos, movimientos PSP, liquidación y abono bancario por tienda, conexión, entorno, moneda y referencia. Clasificar diferencia o dato faltante con responsable. Contabilidad coteja documentos y ajustes con RCV antes de declarar. Ningún abono aislado confirma una orden. |

F1-17 empieza con registro del circuito existente. Acreditar por comercio
fecha de emisión exigible, folio o referencia externa, entrega al comprador,
excepciones y correcciones con una muestra autorizada de cada recorrido.
[Fuentes SII y límites](../integrations-and-chile.md#iva-boleta-factura-y-notas-de-crédito) ·
[Webpay Plus de integración](../../../evidence/ecommerce-f0-05-payment-qualification-20261212.md).

## Condiciones sintéticas de aceptación y postventa

**Texto de prueba A/1 y B/1.** La compra de ensayo incluye los productos,
descuentos, impuestos, entrega y total que figuran en el resumen. Puedes
corregirlos antes de aceptar. El pago se realiza en la página del proveedor.
Te enviaremos por correo la confirmación del contrato y una copia que puedes
guardar. Si el pago queda en revisión, te avisaremos por separado.
Puedes solicitar ayuda, retracto, garantía o devolución desde el canal de
compra o por el contacto de la tienda. Para productos cubiertos puedes
retractarte dentro de diez días desde la recepción, o noventa si omitimos
enviar la confirmación escrita. Si el producto falla, puedes solicitar
reparación gratuita, cambio o devolución según la garantía legal aplicable.
La devolución voluntaria de prueba admite una funda sin uso dentro de
siete días de la entrega. Conservas tus derechos legales.

Antes de aceptar, mostrar vendedor y contacto, disponibilidad, condiciones
guardables, total y plazos. Registrar aceptación expresa, hora UTC, revisión,
texto íntegro, resumen congelado y huella por pedido. En el ensayo el
contrato se confirma al comprobar pago y asignación, con envío inmediato de
la copia legible. El comercio valida ese hito y las cláusulas antes del uso
real. Si falta confirmación, escalar a soporte y evaluar plazo ampliado.
Distinguir aceptación del transporte, entrega, rebote e incertidumbre.

Soporte clasifica retracto, garantía y política voluntaria por separado.
Registrar recepción, causal, solicitud, opción y fecha de resolución.
En retracto procedente gestionar restitución sin retenciones cuanto antes y
antes de 45 días desde el aviso. Validar perecibilidad y toda exclusión por
SKU antes de ofrecerla. Para la devolución voluntaria parcial B, soporte
autoriza el retorno al origen, bodega inspecciona y decide reintegro o
cuarentena. Tesorería reembolsa la unidad de muestra. El flete permanece
en ese caso concreto. Contabilidad verifica el ajuste. Ningún paso confirma
los otros. [Consumo y excepciones](../integrations-and-chile.md#consumo-privacidad-y-comunicaciones).

## Datos y avisos

El vendedor identifica al responsable del tratamiento y documenta los
encargos a Nodia y terceros, propósito, base legal o autorización cuando
corresponda, transferencias, seguridad, incidentes y calendario de eliminación.
La tabla delimita el laboratorio. Los plazos reales requieren una decisión
por finalidad, fuente legal y proveedor antes de usar datos personales.

| Finalidad | Mínimo, acceso y destino propuesto | Retención en prueba |
| --- | --- | --- |
| Carrito y cotización | Sesión opaca, variantes, cantidades y destino mínimo. Server y comprador de esa sesión. Pedir calle y número sólo para despacho. | Cotización 5 min. Descartar datos efímeros al terminar el ensayo. |
| Cobro | Orden, intento, monto y referencia de sesión al PSP. Tesorería ve referencias permitidas. Tarjeta sólo en página del proveedor. | Sin tokens ni pagos externos. Sólo resultados agregados. |
| Entrega y soporte | Nombre, canal de contacto, dirección o punto y código según método. Sólo logística asignada y soporte autorizado. | Sin domicilios personales. Descartar al cierre. |
| Contrato y avisos | Correo y copia por pedido al transporte autorizado. Soporte ve destinatario enmascarado, estado y causal. | Mensajes en memoria. Conservar sólo resultados y textos sintéticos. |
| Fiscal y conciliación | Emisor, obligación, documento, importes y referencias para Contabilidad. Datos del receptor sólo si proceden. | Sin RUT, documentos válidos ni reportes bancarios. |
| Derechos, auditoría y copias | Evidencia de verificación, decisión y recursos por titular y tienda. Responsable de datos. Logs y colas con referencias mínimas. | Sin titulares, exportaciones personales ni backups de cliente. |

Remitente `pedidos@<tienda>.invalid`, respuesta a soporte, retorno
`rebotes@<tienda>.invalid`, destinatario `qa@<tienda>.invalid`.
Sin marketing ni envío externo. Acreditar dominio, SPF, DKIM, DMARC,
buzones, rebote, supresión y reenvío autorizado en F1-17.

Recibir solicitudes en el contacto del vendedor, verificar al titular y
ámbito, registrar acceso, modificación, cancelación o bloqueo y pronunciarse
con trazabilidad. Escalar el mismo día a la persona responsable. Propagar
correcciones y cancelaciones a destinatarios cuando proceda. Restringir por
fundamento y plazo lo que deba conservarse. Reaplicar restricciones tras
restaurar copias y revocar exportaciones. [Privacidad F1-22](shared-runtime.md#privacidad-retención-y-salida-de-f1-17-a-f1-22).

## Traspaso

El [cierre comercial EC-F0-07](f0-commerce-handoff.md) reúne las decisiones de inventario, pasarela y perfil.
EC-F1-09 puede integrar reservas en laboratorio. F1-10 y 11 consumen saldos,
reglas, importes y revisiones. F1-12 conserva el alcance del sandbox.
F1-13 a 18 y F1-22 usan estos escenarios al cumplir sus dependencias.
La [calificación de salida](verification-and-rollout.md) requiere
las confirmaciones anteriores y evidencia real autorizada. El perfil no
habilita cobros, despacho, correo ni emisión.

# EC-F0-06 · Preparación comercial de laboratorio · 2026-12-12

**Resultado.** [Perfil EC-F0-06-lab-1](../features/nodia-ecommerce/implementation/commerce-pilot-profile.md)
preparado para dos tiendas sintéticas. Compras deshabilitadas y corte
estable en pausa. El comercio real, su modelo fiscal y sus operaciones
siguen sin acreditar. [Alcance](../features/nodia-ecommerce/implementation/feasibility.md#ec-f0-06--preparar-perfil-y-operación-del-comercio) ·
[Casos de QA](../QA/nodiaEcommerce.md#perfil-comercial--ec-f0-06).

## Entorno y repetición

Worktree `nodia-ecommerce-impl/Nodia`, rama
`codex/nodia-ecommerce-f0-implementation`, HEAD y base común
`4b7c4d7ca`, `origin/development` local `fb3cc1016`.
Se conservaron los cambios de trabajo. Windows, Node 24.20.0,
Python 3.13.1. TypeScript compiló Server en un directorio temporal.
Coincidieron por SHA-256 los 31 JS de primer nivel comprobados en
`product` y `ecommerce/catalog-transfer` con el compilado local.
Pruebas de contrato y datos, sin sesión de cliente ni QA funcional de
checkout. No se desplegó ni se conectó un comercio.

Con dependencias y builds locales de Server y Ecommerce, desde la raíz:

```sh
node --test ops/lab/ecommerce/profile.test.mjs nodia-ecommerce/runtime/reference-pages.test.mjs nodia-ecommerce/runtime/render.test.mjs nodia-ecommerce/runtime/market-pages-snapshot.test.mjs
```

Pasaron 8 comprobaciones de [perfil](../../ops/lab/ecommerce/profile.test.mjs)
y 17 regresiones de vitrina, render y Pages. Incluyen rechazo de carrito y
checkout y de la exportación estable si se habilita compra durante el proceso.
El parser y el selector de precio son de Server. Los cálculos de entrega,
impuestos, reintegro y conciliación son controles de consistencia de los
[datos esperados](../../ops/lab/ecommerce/profile.fixture.json). No ejecutan
pedidos, reposiciones, documentos ni PSP.

## ECO-PER-01 · Dos orígenes

[CSV A](../../ops/lab/ecommerce/lab-naranjo.csv) y
[CSV B](../../ops/lab/ecommerce/lab-bruma.csv) pasaron por
[`parseCatalogTransfer`](../../nodia-server/src/ecommerce/catalog-transfer/transfer-format.ts)
en formato `shopify_products_v1`. Cada archivo aportó cuatro filas de datos,
dos fichas, tres variantes y una referencia de imagen. Los saldos globales
de muestra sumaron 13 y 8 unidades. Se conservó cero en leche de 500 mL.
El parser avisó que ignora cantidades por ubicación. La comprobación
adicional en bloques de siete bytes reprodujo los grupos y precios.
Restar una unidad en el archivo cambió sólo el saldo esperado de
`leche-1l` o `cojin-oliva`, sin alterar la clave.

| Cuenta | Fila y error inyectado | Corrección y repetición | SHA-256 del CSV corregido |
| --- | --- | --- | --- |
| lab-naranjo | 4, leche, `sku_code`, `DUPLICATE_SKU` | `leche-1l`, cero errores | `b4ae7399b0f9e4c37fdfa470749784be47a5703f964dcd31719f84993f02d69e` |
| lab-bruma | 4, cojin, `sku_code`, `DUPLICATE_SKU` | `cojin-oliva`, cero errores | `3f8b818b86a57aeab56230199999951a44aa4155fa124601765c45d3aa7dc1af` |

El grupo simple quedó intacto. Cambiar una opción conservó la identidad
con `Variant ID` en A y cambió la clave derivada en B. Requerir revisión de
vínculo al importar opciones renombradas sin ID. Sin acceso a Shopify,
descarga de imágenes ni escrituras en inventario.
[Aplicación selectiva ensayada en EC-F1-06](ecommerce-f1-06-catalog-transfer-20261210.md).

## ECO-PER-02 y 03 · Entrega y dinero

Confirmación simulada el viernes 11 a las 11:59:59 de Santiago.
Valores CLP con [precio de Product](../../nodia-server/src/product/product-catalog.ts).
A usa un pan y tres leches de 1 L en oferta. B usa tres fundas Arena.

| Pedido | Diciembre de 2026 | Base | Descuento | Flete | Neto | IVA | Total |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A despacho C1 | 14 a 15 | 6760 | 600 | 1990 | 6848 | 1302 | 8150 |
| A retiro A-01 | 14 | 6760 | 600 | 0 | 5176 | 984 | 6160 |
| B despacho C1 | 15 a 17 | 44970 | 0 | 2990 | 40303 | 7657 | 47960 |

A las 12:00 el despacho A pasó a 15–16. Se rechazaron país o región
ajenos, pan en C2, agotado, SKU de otra tienda, punto ajeno, tarifa
ausente o vacía y zonas solapadas. Leche de 1 L sola admite C2 a 2990.
Sin precio de oferta, Product devolvió `null`. Se distinguieron tasa
cero y tasa desconocida.

En A con despacho, sumar IVA redondeado por componente da
366 + 618 + 318 = 1302. Redondear sobre 8150 da 1301. El responsable
fiscal debe confirmar el nivel y los ajustes antes de usar dinero real.
En B, el IVA de la línea se repartió 2394, 2393 y 2393. Para una
devolución voluntaria tras entrega, la primera unidad devuelve 14990
(12596 netos). Quedan 32970, incluidos 2990 de flete. Las otras dos
unidades agotan exactamente la línea. Una comisión sintética de 400
cuadra con abono de 32570. Comisión cero produjo diferencia y ausente
dejó la comparación sin verificar. No extrapolar la comisión al PSP.

## ECO-PER-04 · Contrato, emisión y límites

Para cada resumen se armó en memoria un mensaje MIME con Python
`email`, texto de condiciones, contacto, revisión, líneas, método,
fechas y totales en adjunto UTF-8. Se cambió la revisión de trabajo y se
releyó el mensaje. Los tres adjuntos conservaron el SHA-256 de su copia
aceptada y fueron distintos entre sí. Remitente, respuesta, destinatario
y retorno se comprobaron contra el dominio `.invalid` respectivo. Sin
SMTP ni buzón. Quedan por probar entrega, rebote y reenvío reales.

Revisión documental de [comprobantes, entrega, derechos y datos](../features/nodia-ecommerce/integrations-and-chile.md#contrastes-para-el-perfil-comercial-del-2026-12-12).
Pendientes por comercio la acreditación del vendedor y responsables,
dominio, reglas por SKU y precio por medida, contrato, cobertura,
calendario, cuenta y liquidación, RCV, emisión y ajustes, remitente,
tratamientos y conservación. No se emitieron DTE ni se tramitaron
derechos personales. Las pruebas integradas EC-QA-10 y EC-QA-16 a 19
y 23 corresponden a [F1](../features/nodia-ecommerce/implementation/verification-and-rollout.md).

Sin servicios persistentes, base, cuentas ni secretos creados. Los
temporales de repetición están ignorados en `.tmp/ec-f0-06/`.
La revisión automática bloqueó retirar la compilación temporal
`check-build` (12 681 508 bytes). Las pruebas mantenidas usan los builds
normales y los archivos de muestra del repositorio. Sigue el cierre comercial EC-F0-07.

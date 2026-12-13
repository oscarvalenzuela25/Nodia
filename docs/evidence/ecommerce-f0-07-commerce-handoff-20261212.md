# EC-F0-07 · Control del traspaso comercial · 2026-12-12

**Alcance.** Rama `codex/nodia-ecommerce-f0-implementation`. HEAD
y base común `4b7c4d7cab915d16bb900e3a3f5164199554567a`,
`origin/development` local `fb3cc1016`. Se conservaron los cambios
locales. Windows, Node 24.20.0 y PostgreSQL 16.15 en Docker Desktop.
No hubo cambios de runtime, migraciones aplicadas al producto ni
despliegues. [Decisiones y condiciones](../features/nodia-ecommerce/implementation/f0-commerce-handoff.md).

## Ensayos repetidos

| Caso | Resultado y límite |
| --- | --- |
| ECO-CIE-01 · Inventario | Pasaron los 14 casos del [candidato F0-04](ecommerce-f0-04-shared-inventory-20261212.md#candidato-de-reserva). La sentencia que esperó por Product vio 0 y la posterior 1000 milésimas retenidas. Con 30 muestras sin contención, diez sentencias y p95 de 6,891 ms. Con 12 esperas inducidas, p95 total de 28,573 ms. Esquema reducido, sin cargas productivas. |
| ECO-CIE-02 · Pago simulado | Pasaron los 22 casos del [simulador F0-05](ecommerce-f0-05-payment-qualification-20261212.md#transporte-e-inventario-en-laboratorio), incluidos alta incierta, pérdida de confirmación, discrepancias, pago tardío con y sin stock y reembolso parcial incierto. Se cerraron los 22 servidores HTTP locales. Sin repetir pagos en el sandbox externo. |
| ECO-CIE-03 · Integridad propuesta | Un tercer PostgreSQL sin red ejecutó tablas temporales dentro de una transacción revertida. Aceptó reserva inicial y tardía para un intento y dos decisiones físicas de una misma línea. Rechazó pedido distinto del asociado al intento, otra tienda, segunda reasignación, ubicación ajena a la cabecera, SKU ajeno a la variante y repetición de una decisión con otro efecto. |
| ECO-CIE-04 · Perfil y exposición | Pasaron las 8 pruebas del [perfil F0-06](ecommerce-f0-06-commerce-profile-20261212.md) y 17 de render, referencia y exportación Pages. La compra permanece cerrada. Son pruebas locales del artefacto. |

Para reproducir, en bases descartables separadas ejecutar las
[pruebas de inventario, transporte y perfil](../QA/nodiaEcommerce.md#cierre-comercial--ec-f0-07).
Se usaron copias de los arneses locales de F0-04 y F0-05 para separar
los recibos anteriores. Los puertos de DB sólo escucharon en loopback.
Las recetas de F0 registran esquemas de prueba y observaciones. Ningún
proceso del producto depende de esos arneses temporales.

Para el contraste de claves, usar UUID de negocio, tienda, pedido,
intento y ubicación. Insertar dos pedidos del mismo ámbito, un intento
para el primero y una FK de reserva a la clave del intento con el pedido
incluido. Probar unicidad por intento y propósito. En la línea incluir
ubicación en la FK a cabecera y usar la [clave de cinco columnas de variante](../../nodia-server/src/migrations/1794340000000-CreateEcommercePublicCatalog.ts#L53).
Para una misma solicitud de devolución, insertar dos decisiones distintas
y exigir unicidad por tienda y decisión al reponer. Comprobar por separado
los rechazos de FK y unicidad en subtransacciones. El ensayo cubre
cardinalidad. F1-09, 11 y 15 deben probar migraciones, cantidades,
permisos y concurrencia con los escritores de aplicación.

## Evidencia reutilizada y pendientes

Se revisaron los recibos anteriores de [ámbito](ecommerce-f0-02-scope-and-domains-20261208.md),
[HTML](ecommerce-f0-03-render-and-vps-20261208.md),
[escritores nativos](ecommerce-f0-04-shared-inventory-20261212.md#rutas-vigentes-con-una-reserva-sintética),
[Webpay](ecommerce-f0-05-payment-qualification-20261212.md),
[correo de prueba](ecommerce-f0-06-commerce-profile-20261212.md)
y [Pages preview](ecommerce-f1-21e-reference-pages-preview-20261212.md).
No se repitieron esos recorridos externos o funcionales. El
[bootstrap de Server](../../nodia-server/src/ecommerce/use-case/read-storefront-bootstrap.use-case.ts#L36)
mantiene `acceptsNewOrders=false`. La lectura de stock vendible,
`inventory:read` y la apertura voluntaria del PSP son contratos por implementar.
La revisión técnica no aprueba los ADR ni acredita al comercio real.

## Limpieza

Los tres contenedores PostgreSQL de la repetición usaron eliminación
automática. Se verificaron el cierre de los bancos etiquetados, la
ausencia de redes y volúmenes nominales del laboratorio y los puertos
43500, 43512, 43602, 43615 y 43616 libres. El simulador comprobó también
el retiro de su volumen anónimo. Sin cuentas, hosts, sesiones de usuario,
seeds en bases compartidas ni credenciales persistidas por este cierre.

Se retiraron las copias de ejecución, salidas crudas del ensayo comercial
y la compilación temporal de F0-06 que había quedado pendiente. Los
recibos saneados y guiones de reproducción permanecen fuera de Git.
La muestra versionada de `ops/lab/ecommerce` forma parte del QA.
El preview de referencia se conserva según su alcance anterior.

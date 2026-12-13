# Market de referencia para pruebas con Server

Ronda del 2026-12-13 en America/Santiago. El usuario eligió crear el
Market de prueba con Server para un solo `super_admin` y ofrecer Market
demo para los demás accesos de Ecommerce de esta instalación. Se usó
`codex/nodia-ecommerce-f0-implementation` sobre `54b1bbf06`, con los
cambios locales del modo de referencia. [Contrato de la instalación](../features/nodia-ecommerce/implementation/reference-template-and-demo.md#market-para-pruebas-con-server).

## Negocio y catálogo

El seed oficial creó **Comercio de referencia Ecommerce** en un
PostgreSQL 16 dedicado. El propietario fue una cuenta `super_admin`
de prueba. Nest emitió las sesiones usando la verificación Google
simulada del laboratorio. El negocio y la selección se conservaron al
reiniciar el API con `ECOMMERCE_REFERENCE_MARKET_ONLY=true`. Core y la
referencia usaron el volumen local
`template_nodia_ec_reference_pilot_43640-data`.

La primera lectura mostró Ecommerce inactivo. Activar desde Server creó
la selección y dejó el visor en mantenimiento. Se cargaron por endpoints
de Market siete fichas y ocho SKUs sintéticos, cuatro categorías, Marca,
Presentación y la colección **Para la once** con cuatro fichas elegibles.
La publicación quedó disponible en el visor privado en la revisión
`2:1:14`. La tienda quedó en `draft` y su dominio canónico fue `null`.
Las colecciones y los atributos se administran en Market. El visor
privado de referencia proyecta las fichas de la tienda.

## Configuración y pruebas

Server comprueba la referencia, el dueño efectivo y el rol activo en
las lecturas y mutaciones de Market Ecommerce. El detalle de Negocios
marca el acceso de demo y Client abre el Market demo explícito al elegir
Ecommerce en esos negocios. Las instalaciones en modo ordinario usan
el contrato por ámbito ya existente.

Pasaron el build de Server, TypeScript, lint y las pruebas de Server
sobre el campo de acceso. Pasaron las dos integraciones de referencia
sobre PostgreSQL. En modo de referencia, la consulta de resumen, el
detalle de tienda ordinaria y un cambio de nombre devolvieron `404`
para su dueño y para otro administrador. La escritura rechazada
conservó el nombre original. En modo ordinario, la tienda ajena a la
referencia siguió el contrato de cuenta. Pasaron lint, el build de
Market y 20 pruebas focalizadas de Client.

### Comprobación en navegador y cierre

En Edge 159, el dueño abrió la pestaña real de Market y **Ajustes →
Ver tienda de prueba**. La vista cargó las siete fichas de la revisión
`2:1:14`. El iframe recibió la proyección y conservó la sesión y
las llamadas de Server en Market. Cerrar sesión devolvió `204`,
retiró el visor y revocó el token previo, que devolvió `401`.

El segundo `super_admin` recibió `ecommerce_access: "demo"`. Tanto
la pestaña **Ecommerce demo** como el enlace directo de cuenta
`?section=ecommerce` abrieron `/demo/market`. Se observaron cero
peticiones a Ecommerce y cero escrituras de negocio durante esos
recorridos. El resumen real le devolvió `404` y el visor privado
`403`. Una cuenta ordinaria también recibió `403` en Ajustes y en
el visor. Un visitante publicó una muestra local en IndexedDB
con cero solicitudes al API. En el visor de referencia, carrito y
checkout devolvieron `404`, incluido POST de checkout.

Los navegadores y sesiones de QA se cerraron y se retiraron las
dos cuentas temporales. La instancia solicitada quedó activa en
loopback. PostgreSQL conservó un negocio de referencia, una tienda,
ocho SKUs, siete fichas y cuatro categorías, con cero dominios,
pedidos y sesiones activas. Market usa `43641`, el visor
`43642` y el API `43640`. El volumen conserva la tienda para las
siguientes rondas. Los recibos locales y el arranque reproducible
quedaron en `.tmp/ec-reference-pilot-20261213/`. Las capturas
están fuera de Git en `output/playwright/ec-reference-pilot/`.

En el dominio estable, Inicio devolvió `200` y su SHA-256 coincidió
con el observado tras el PR #218. Carrito y checkout devolvieron
`404` y las tres rutas conservaron `noindex`. Las compras siguen
deshabilitadas y el corte estable en pausa.

## Preparación del PR a development

Se preparó la integración sobre `54b1bbf06`, base de `development`.
Ajustes usa el resolvedor de rutas de Client con base relativa y base
vacía. CI valida el origen exacto del visor y lo liga al artefacto.
Pasaron 22 pruebas de Client y su chequeo de tipos, 9 pruebas de Server,
la integración de referencia en PostgreSQL, 37 pruebas de empaquetado
y Pages en Linux, y la revisión de workflows con Actionlint.
El resultado de GitHub Actions queda pendiente del PR.

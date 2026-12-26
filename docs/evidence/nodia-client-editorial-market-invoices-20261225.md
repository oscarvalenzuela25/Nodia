# Plan 125 · Facturas de Market

25 de diciembre de 2026. Client local en
`codex/plan-125-client-editorial` sobre `4465f1bf3`.
Referencia Portafolio `989c8a7` y base de Proveedores y Contactos
`2a851350b109003f005ebd5e`, índice SHA-256
`755e31e6e16309ace1ac878843a0cd089535644accdf84da4d5fa6b5385caa76`.
Entrada desde Negocios → Market → Facturas, ruta
`/business/:id?section=invoices`, y desde Resumen y Caja.
En demo se usaron los negocios locales de IndexedDB.
[Plan 125 §5.1](../mvp/125-nodia-client-editorial-ui.md#51-negocios).

## Composición y correcciones

- Títulos en Barlow Semi Condensed, cuerpo en IBM Plex Sans y
  reglas finas. Folio, proveedor y actividad comparten la zona
  de identidad. Fecha e importe usan cifras tabulares. La
  tabla conserva un carril horizontal con las acciones a mano.
  En móvil, las tarjetas conservan el mismo menú y el acceso
  directo al visor cuando existe un adjunto.
- Los filtros vuelven a la página 1 al aplicar, limpiar o
  quitar un criterio. Reabrir los filtros recupera la vista
  aplicada. Un despliegue accesible explica que cantidad y
  monto corresponden a la página visible. Un 403 retira
  filas y acciones cacheadas. Una respuesta fuera del negocio
  muestra un error de lectura.
- La confirmación disponible cierra con Escape. Menú y capas
  recuperan el disparador vigente al cruzar el breakpoint.
  Si el registro sale del filtro, o una lectura recuperada
  retira la alerta, el foco pasa al título de Facturas.
- Editor manual en Facturas y desde Caja. Identificación,
  fecha, importe, categoría y adjunto usan etiquetas
  persistentes y acciones visibles. El selector de archivos
  entra en la secuencia de teclado. Un reemplazo inválido
  conserva el último archivo válido y el borrador. Quitar
  el archivo devuelve el foco al selector.
- El visor editorial conserva las acciones de archivo y
  permite abrir, descargar o recuperar la lectura según el
  ámbito. El visor de Resumen mantiene su retorno de foco.
  La vista de demo resuelve el adjunto desde IndexedDB.

## QA funcional

Edge 159 en Windows, móvil emulado y escritorio. Comparación
a 390 y 1440 px en ES/EN y claro/oscuro. Barrido a 320, 390,
599, 600, 768, 899, 900, 1199, 1200 y 1440 px y prueba de foco
con colores forzados. El laboratorio con sesión usó un
`super_admin` sintético, dos negocios, Server `4465f1bf3`,
PostgreSQL y Redis aislados.

| Caso | Comprobación |
| --- | --- |
| NEG-09 · Factura y egreso | El importe, fecha y folio editados por la entrada de Caja se asociaron al mismo egreso. Retirar la categoría lo ocultó incluso con el filtro Todos. Restaurar la categoría desde Facturas recuperó el mismo identificador. El adjunto sobrevivió a la edición. |
| NEG-DEMO-07 · Factura local | Alta con PNG y categoría, cambio de folio, importe y fecha desde Caja, y retiro/restauración. El PNG se conserva en el registro local. El único egreso conserva su identidad. |
| NEG-EDITORIAL-07 · Filtros y teclado | Se probó quitar Activo desde una página posterior, cancelar un borrador de filtros, abrir la ayuda del total con Enter y cruzar 599/600 px. Escape cierra la confirmación disponible y retorna al disparador vigente. |
| NEG-EDITORIAL-07 · Lecturas | Se repitió el rechazo 403 al volver desde Productos con Facturas en caché. Se retiraron la fila y sus acciones. Reintentar con una lectura válida enfocó el título. |
| NEG-EDITORIAL-07 · Borrador y recibo | Un candidato inválido conservó el adjunto seleccionado. Un 422 conservó los campos y el archivo. Con HTTP 202 y recibo `processing`, el aviso de recuperación recibió el foco y el folio permaneció en el borrador. Escape dejó la operación pendiente disponible para verificar. |
| NEG-EDITORIAL-07 · Visor | Se comprobó nuevo acceso al archivo tras 503 y renovación de la firma tras un fallo de imagen. Con sesión se verificaron el PDF mediante su marco y respuesta HTTP y la imagen mediante su carga. El PDF local se cargó en el marco y la imagen local se decodificó y se pudo descargar. Con una capa abierta se cruzaron los dos tamaños y se recuperó el disparador vigente. |
| NEG-EDITORIAL-07 · Actividad y ámbito | Baja y reactivación con Activo e Inactivo retiraron la fila de la vista y devolvieron el foco a Facturas. El estado del egreso siguió independiente. Se cotejó la búsqueda en dos negocios. En demo, el mismo registro se abrió por Negocios y por la ruta explícita de Market, con cero lecturas o escrituras remotas. |

El almacenamiento de objetos del laboratorio usó un adaptador
local con PNG y PDF sintéticos. HTTP, autoridad y persistencia
de facturas y Caja pasaron por Server. Las pruebas de fallo
usaron transporte controlado. El QA móvil fue emulado. Quedan
fuera del registro un teléfono físico y un lector de pantalla.
En PDF se verificaron bytes, MIME, marco nativo y acciones de
archivo. Las capturas automatizadas no confirmaron el pintado
interno de las páginas.

El laboratorio usó el ON `88d137298a3014395d4f0ab7`.
La auditoría de la factura manual confirmó un solo egreso activo
de CLP 6.600, el mismo UUID tras el retiro y la restauración,
los recibos del negocio correcto y los mismos SHA de los
originales PNG y PDF. La salida de sesión devolvió 204 y
quedaron cero sesiones y subidas pendientes. Se retiraron
cuatro archivos, el gateway, API, PostgreSQL y Redis del laboratorio.

En una secuencia rápida se observó un selector sin opciones, que
recuperó las categorías al buscar. Dos aperturas nuevas a 390 y
1440 px obtuvieron HTTP 200 con las opciones presentes desde la
primera captura. Otro aviso transitorio de contexto se recuperó
al reintentar con HTTP 200. No se atribuyó una causa a esos avisos.

## Artefactos

- ON de laboratorio `88d137298a3014395d4f0ab7`, índice SHA-256
  `6d73b166365e4cade810841d96937b92af5bf16ba9480e5a188863216fd05d2d`.
- ON de rendimiento `9b8a649d30c8f9c74b564b80`, índice SHA-256
  `526b8c7f7973c9de91305ec9dd96937b92af5bf16ba9480e5a188863216fd05d2d`.
  Reserva el espacio del resumen de importes durante la lectura.
- ON de cierre `c57b2acdbb2ce043a9eeef72`, índice SHA-256
  `3dd6a43a1b279b110608cbecf717acd75283bd85c5109b93e34504a9b9c45131`.
  Separa la configuración de filtros para cumplir el límite de React Refresh.
- OFF de cierre `ceb6372da0f1e71574168a76`, índice SHA-256
  `84fb09e4b8026e35dd502c035b699b86fda43af8485103a822f84707437f7da2`.
- En OFF el visitante pasó a Login sin leer Facturas. Con
  sesión, OFF abrió Facturas con la composición editorial.
  La reversión en el mismo origen conservó sesión, enlace,
  paleta alternativa y modo. Los controles de barra superior
  y el portal de Ecommerce coincidieron con la base.

## Rendimiento

Medianas de tres pasadas alternadas por perfil, con el mismo
catálogo sintético por modo. Se midieron arranque con contexto
nuevo, recarga y pulsación de Enter hasta que el pie del editor
estuvo disponible por dos cuadros. En sesión, la intercepción
de Playwright desactiva la caché HTTP. En demo se conservó
la caché de recarga y los registros de IndexedDB. Tiempos en ms
y transferencia en bytes.

| Perfil | Build | FCP / LCP / TBT / CLS | FCP / LCP en recarga | Abrir editor | Bytes / solicitudes | Fuentes / bytes |
| --- | --- | --- | --- | --- | --- | --- |
| Sesión 390 | Base | 240 / 832 / 49 / 0 | 120 / 576 | 72,8 | 3.453.994 / 118 | 5 / 113.048 |
| Sesión 390 | Candidato | 236 / 824 / 31 / 0 | 120 / 548 | 81,8 | 3.446.502 / 117 | 4 / 98.444 |
| Sesión 1440 | Base | 232 / 864 / 11 / 0,026 | 116 / 608 | 76,5 | 3.460.354 / 119 | 6 / 119.408 |
| Sesión 1440 | Candidato | 224 / 804 / 0 / 0,001 | 108 / 564 | 78,8 | 3.467.466 / 119 | 6 / 119.408 |
| Demo 390 | Base | 384 / 856 / 0 / 0 | 100 / 724 | 88,4 | 2.888.624 / 89 | 5 / 113.048 |
| Demo 390 | Candidato | 392 / 848 / 0 / 0 | 92 / 716 | 88,5 | 2.894.876 / 87 | 5 / 113.048 |
| Demo 1440 | Base | 392 / 564 / 12 / 0,015 | 124 / 424 | 96,4 | 2.894.984 / 90 | 6 / 119.408 |
| Demo 1440 | Candidato | 360 / 548 / 5 / 0,001 | 120 / 424 | 95,7 | 2.901.236 / 88 | 6 / 119.408 |

En el ON de laboratorio, el resumen se montaba al recibir datos y
desplazaba las filas 68 px a 390 px con sesión. Al reservar su
espacio, dos repeticiones del ON de cierre no registraron el salto.
Las medianas cumplen los límites de laboratorio de FCP, LCP,
TBT y CLS del Plan 37. Se observaron cero solicitudes de
terceros. Esta pasada no mide INP de campo ni puntúa Lighthouse.

## Validación técnica

Node 24.22.2 e instalación limpia con `npm ci --install-links`.
Pasaron 117 pruebas focalizadas de Client en 14 archivos y 196
de Server en 14 suites sobre facturas y Caja. El compilador de
conocimiento aceptó 48 documentos y 50 fragmentos.

La suite completa de Client pasó 4.200 pruebas en 552 archivos.
Tras separar la configuración del módulo JSX, pasaron los builds
ON/OFF, TypeScript y ESLint. La prueba del selector de archivo
se ajustó para esperar que el lector asíncrono valide la firma.
La repetición final pasó las 42 pruebas de Facturas en tres archivos.

Capturas en `output/playwright/plan125-invoices/`. Los registros
de navegador, editor, visor y laboratorio están en
`.tmp/plan125-invoices*`.

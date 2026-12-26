# Plan 125 · Proveedores y Contactos de Market

25 de diciembre de 2026. Client en
`codex/plan-125-client-editorial` sobre `4465f1bf3`. Base
del corte Ficha privada `c499db33224442f83b5bf874`. Índice
SHA-256 `901ab342876063ac87ea043ec9e8dc280e1e2ffb2d5105217d70843d40e8aae0`.
Referencia Portafolio `989c8a7`. Entrada desde Negocios → Market →
Proveedores o por `/business/:id?section=providers`. En demo se usa
el ID local del negocio.
[Plan 125 §5.1](../mvp/125-nodia-client-editorial-ui.md#51-negocios).

## Composición y correcciones

- Barlow Semi Condensed en títulos e IBM Plex Sans en el cuerpo.
  Reglas finas separan catálogo, filtros y resultados. La identidad
  lleva el estado. El impuesto y los datos comparables usan cifras
  tabulares. La tabla desplaza sus datos en un carril propio y deja
  a la vista el menú de fila. Las tarjetas mantienen nombre, estado,
  impuesto, mapeos y acceso directo a Contactos.
- Las instrucciones de mapeo se pueden abrir por teclado desde
  la tabla. Contactos muestra canales y horario por día, con
  etiquetas persistentes en su editor. La hora por confirmar y
  un intervalo son estados distintos. Sólo la demo guarda una
  fecha de próxima visita como dato local.
- Tabla y tarjetas usan un menú de proveedor con el mismo destino
  de retorno. Escape cierra la confirmación disponible. Al entrar
  en Contactos o recuperar una lectura se enfoca su título. Volver
  mantiene la búsqueda, el filtro, la página y el disparador, o va
  al título del catálogo si la fila salió del resultado.
- El alta de proveedor bloquea los cierres durante una escritura.
  Los rechazos conservan el borrador. En la revisión CSV, el estado
  de cada fila se reconoce por su texto. El carril es enfocable.
  Al corregir una fila que cambia de orden, el foco sigue su identidad.

## QA en navegador

Edge 159.0.4402.78 en Windows. Móvil emulado y escritorio en
ES/EN y claro/oscuro. Se revisaron 320, 390, 599, 600, 768,
899, 900, 1199, 1200 y 1440 px. Se ejercitaron teclado, toque,
colores forzados, movimiento reducido y el pie del modal con
altura de 450 px. El entorno real usó un `super_admin`
sintético con Server `4465f1bf3`, PostgreSQL y Redis aislados.
Los casos causados por fallos de cuota, pérdida de respuesta
y rechazos programados se comprobaron en entornos controlados.

| Caso | Resultado observado |
| --- | --- |
| NEG-28 · Búsqueda y alcance | Desde la página 2, un ID completo y un nombre que lo contiene devolvieron sendos proveedores. Un prefijo parcial sólo encontró el nombre. La búsqueda reinició a página 1, el filtro Inactivo encontró su registro y dos negocios mantuvieron sus resultados separados. |
| NEG-10 · Proveedor, contacto y visita | El build exacto abrió el proveedor mapeado del laboratorio. Un POST creó su contacto con el lunes pendiente. Un PUT cambió el horario a 09:15–10:45 y subió la versión de 1 a 2. Tras recargar se leyó el mismo intervalo. Se cotejaron los enlaces de correo y WhatsApp y la elegibilidad comercial del selector OCR. |
| NEG-EDITORIAL-06 · Teclado y catálogo | La confirmación de actividad respondió a Escape en tabla y tarjetas. El menú se cerró al sustituir su disparador en ambos sentidos de 599/600 px y devolvió el foco al control vigente. Las instrucciones de mapeo respondieron a Enter y el documento conservó su ancho. |
| NEG-EDITORIAL-06 · Contactos | Con la primera lectura en 503 y una segunda lectura válida se enfocó el título. Volver recuperó el botón Contactos del proveedor y el término de búsqueda. El rechazo de un intervalo enfoca el campo al abrir el horario. |
| NEG-EDITORIAL-06 · Lecturas y reintento del módulo | Con la carga inicial demorada no se permitió iniciar ediciones. A 390 y 1440 px un 403 retiró filas y acciones hasta recibir una respuesta válida. Un HTTP 200 malformado de Contactos produjo error local y reintento. Cambiar de proveedor durante una lectura lenta evitó mostrar datos tardíos del anterior. Bloquear el archivo dinámico una vez produjo sólo una nueva descarga y un GET de contactos al reintentar, sin recarga de documento. |
| NEG-DEMO-06 · IndexedDB | En dos negocios se comprobó alta, búsqueda por UUID completo y rechazo del UUID parcial. Un fallo de cuota conservó el borrador. El reintento guardó una única fila con fecha local y hora por confirmar. Recargar y cambiar de negocio conservó el ámbito. Se verificó cambiar la hora pendiente por 09:00–13:00. Cero llamadas de proveedores y contactos a la API. |
| NEG-EDITORIAL-06 · CSV | Un POST retenido impidió cerrar el alta. El 422 conservó nombre y mapeos para reintentar. En CSV, el teclado alcanzó selección de archivo, carril de revisión y corrección. La fila mantuvo el foco al reordenarse. Un 409 conservó el borrador y el reintento envió el mismo cuerpo en el transporte controlado. |
| NEG-EDITORIAL-06 · CSV con Server | El POST real del ON exacto guardó un proveedor con impuesto 0 y su contacto. La vista envió el ID de ese proveedor y la exportación completa omitió el filtro. Ambas descargas incluyeron el contacto propio y respetaron el ámbito del negocio. Un lote con ID del otro negocio devolvió 404 y conservó la revisión. |

Los recorridos cubren la configuración comercial que habilita el
selector de OCR. No ejecutaron inferencia ni enviaron WhatsApp,
correo o avisos de visita. Se verificaron los controles de canal
y el bloqueo de acciones externas en demo. En el muestreo de
Contactos, el texto alcanzó al menos 19,8:1 y la acción Agregar,
6,29:1. El QA móvil fue emulado. Quedan fuera del registro el
teléfono físico y el lector de pantalla.

## Artefactos y alcance

- ON `2a851350b109003f005ebd5e`, índice SHA-256
  `755e31e6e16309ace1ac878843a0cd089535644accdf84da4d5fa6b5385caa76`.
- OFF `ed4e059995c33b2ceb748d24`, índice SHA-256
  `96f851d81c7f47eac265c5d69db60a91d25a3fe57286a773187c70599729d734`.
- El visitante abrió el mismo proveedor local por Negocios y por
  `/demo/market/demo-…`. En OFF, una visita anónima a la ruta
  de Negocios abrió Login sin leer proveedores. Con sesión se
  comprobó que OFF también muestra el catálogo y sus acciones.
- La vuelta al build base en el mismo origen conservó sesión,
  URL, paleta alternativa y modo. Los cuatro controles de la
  barra superior y el portal de configuración de Ecommerce
  coincidieron con la base. El alta y la edición de proveedor
  con sesión, incluido CSV, pasaron cuatro perfiles exactos.

## Validación técnica

Node 24.22.2 e instalación limpia con `npm ci --install-links`.
Los builds ON/OFF usaron el mismo lockfile. TypeScript, ESLint
y `git diff --check` pasaron. Server pasó 119 pruebas
focalizadas en 16 suites de proveedor y contacto. El compilador
de conocimiento admitió 48 documentos y 50 fragmentos.

La pasada global inicial de Client obtuvo 4.192 de 4.193 pruebas.
La espera del título de Contactos agotó los 5 s durante la
transformación en frío del módulo en jsdom, con los workers en
paralelo. Pasó al aislar la prueba. La prueba corregida controla
la resolución del import y comprueba que la lectura empieza sólo
después de abrir el proveedor elegido. Esa corrección se limita
al entorno de prueba. El navegador exacto verificó la descarga
real del módulo y su recuperación por separado. Pasaron las
95 pruebas focalizadas de Client en 11 archivos después del
ajuste, con TypeScript y lint focal. El resultado global
corresponde a la pasada anterior al ajuste.

La auditoría final confirmó el intervalo persistido en revisión 2,
el impuesto 0 de la importación y cero filas del lote cruzado.
Salida de sesión HTTP 204, cero sesiones y colaboradores activos
de prueba, y retiro del navegador, gateway, API, base y caché del
laboratorio. Se cerraron las sesiones y orígenes locales de QA.

## Rendimiento

Medianas de tres pasadas alternadas por perfil en builds de
producción, con el mismo catálogo sintético por modo. Se midió
arranque con contexto nuevo, recarga y pulsación de Enter en
Contactos hasta dos cuadros después de aparecer Volver. La
sesión usa transporte interceptado, que desactiva la caché HTTP
de Playwright. La demo usa IndexedDB y conserva caché HTTP
en la recarga. Las medidas de tiempo están en ms y la
transferencia en bytes.

| Perfil | Build | FCP / LCP / TBT / CLS | FCP / LCP en recarga | Abrir Contactos | Bytes / solicitudes | Fuentes / bytes |
| --- | --- | --- | --- | --- | --- | --- |
| Sesión 390 | Base | 244 / 836 / 50 / 0,009 | 108 / 556 | 53,4 | 3.443.643 / 117 | 5 / 113.048 |
| Sesión 390 | Candidato | 244 / 888 / 57 / 0,009 | 116 / 580 | 66,3 | 3.435.436 / 116 | 4 / 98.444 |
| Sesión 1440 | Base | 240 / 844 / 16 / 0,013 | 104 / 568 | 58,3 | 3.450.003 / 118 | 6 / 119.408 |
| Sesión 1440 | Candidato | 232 / 884 / 11 / 0,001 | 108 / 592 | 62,0 | 3.456.400 / 118 | 6 / 119.408 |
| Demo 390 | Base | 392 / 544 / 0 / 0 | 100 / 724 | 68,4 | 2.829.235 / 85 | 5 / 113.048 |
| Demo 390 | Candidato | 436 / 556 / 0 / 0 | 96 / 404 | 67,3 | 2.833.699 / 82 | 5 / 113.048 |
| Demo 1440 | Base | 392 / 572 / 5 / 0,014 | 128 / 436 | 67,9 | 2.835.595 / 86 | 6 / 119.408 |
| Demo 1440 | Candidato | 380 / 560 / 0 / 0,001 | 116 / 432 | 71,7 | 2.825.559 / 82 | 5 / 104.908 |

Se registraron cero solicitudes de terceros. En escritorio, el
CLS bajó de 0,013 a 0,001 con sesión y de 0,014 a 0,001 en demo.
El LCP subió 52 ms en el perfil móvil con sesión. Las medianas
cumplen los límites de FCP, LCP, TBT y CLS de laboratorio del
Plan 37. Esta pasada no mide INP de campo ni puntúa Lighthouse.

Evidencia local en `output/playwright/plan125-market/` y
`output/playwright/plan125-market-contacts/`. Los registros
se conservan en `.tmp/plan125-market*`.

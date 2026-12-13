# Nodia CV ES/EN y publicación — QA local del 2026-12-10

Rama `codex/nodia-cv-multilingual`, base `93ae44da8` de
`origin/development`. Candidato local con Nest, su worker, PostgreSQL 16,
Redis y Vite. Las pruebas de interfaz usaron el navegador integrado de
GPT a 1270 px y 390 px, una cuenta sintética `super_admin` y el
perfil ficticio full stack Elena Rojas. La lectura por enlace se
comprobó en el origen de visitante, separado de la sesión registrada.

## Resultados por caso

| Caso | Resultado en laboratorio |
| --- | --- |
| CV-17 · Perfiles | Navegador de GPT comprobó la copia inicial, edición inglesa independiente y guardado registrado. Retiró Inglés en el perfil registrado y Español en demo. La integración de perfiles verificó revisiones y las identidades de filas al promover el idioma restante. |
| CV-12 · CV general | Se guardó un CV con las variantes ES y EN verificadas en un solo registro. Demo preparó ambos PDF y, al quedar sólo inglés, lo usó sin selector de idioma ni despacho IA. |
| CV-18 · Oferta | El primer intento bilingüe encontró una consulta de recuperación mientras se admitía la otra variante. Se ordenaron las admisiones y se repitió la matriz. Cada modelo controlado guardó una oferta bilingüe y otra monolingüe. |
| CV-19 · Publicación | Confirmación de publicación para CV general y oferta. El visitante leyó el CV general por enlace, alternó idioma y tema, eligió Editorial y obtuvo PDF, Markdown y texto. El archivo PDF tenía cabecera válida. Markdown y texto contenían el cargo en inglés. A 390 px el ancho del documento coincidió con el ancho de la ventana. Retirar y republicar conservó la ruta. La integración HTTP comprobó la lectura pública de la oferta, la huella PDF y la baja anónima. |
| CV-20 · Duplicado, edición y sincronización | El duplicado produjo otro CV con los dos idiomas. Editar Markdown inglés actualizó el CV general público en la misma ruta. Al retirar Inglés, la sincronización mostró el contenido español y ocultó el conmutador. Volver a añadirlo restauró esa variante. Demo guardó Markdown y sincronizó en IndexedDB, con IA inhabilitada y publicación ausente. |
| CV-21 · Editar oferta guardada | Se aplicó una propuesta a Español y se mantuvo el enlace y la variante inglesa. Con la segunda selección se generó una propuesta en Inglés y se confirmó **Conservar original**. |

## Matriz de IA controlada

Ambas selecciones usaron el proveedor sintético del laboratorio, modo
`api_key` y esfuerzo aplicado `medium`. La única salida al proveedor
se sustituyó por una respuesta determinista. Server ejecutó admisión,
worker, validación, ledger y cierre.

| Modelo descubierto | Oferta bilingüe | Oferta monolingüe | Edición de oferta guardada |
| --- | --- | --- | --- |
| `cv-qa-fixture-first` | ES y EN en un CV | EN | ES, aplicada |
| `cv-qa-fixture-second` | ES y EN en un CV | ES | EN, original conservado |

El ledger registró nueve intercambios controlados con estado terminal
`completed`, cierre local y acuse. El contador incluye el primer
borrador español de la reproducción inicial. Al cierre el slot estaba
libre. La calificación con conexiones reales y Agentic queda pendiente
para un entorno con dichos transportes configurados.

## Verificaciones y capturas

- Client y Server compilaron. Pasaron 126 pruebas focalizadas de Client,
  245 de Server, ESLint de los archivos modificados y la validación del
  paquete de conocimiento. La integración HTTP aplicó 108 migraciones
  en PostgreSQL aislado y comprobó guardado bilingüe, PDF verificado,
  concurrencia por revisión, duplicado idempotente, reemplazo de oferta,
  descarga anónima y rollback protegido.
- Las tres propuestas y los flujos privados están en los prototipos
  `propuestas.html` y `flujos-privados.html`, bajo
  `output/nodia-cv-multilingual/` del worktree. Los archivos
  `qa-gpt-publico-{desktop,movil}-{es,en}.jpg` muestran el candidato
  con datos del laboratorio. Se guardaron además el tema oscuro,
  la confirmación de publicación, el perfil, la propuesta con IA y la
  sincronización en demo.
- Se cerró la sesión y se comprobó que **Restablecer demo** retiró
  los perfiles de prueba y ambos CV locales. Las bases y procesos
  aislados del laboratorio se retiraron después del registro.

[Plan113 §33](../mvp/113-nodia-cv-implementation-plan.md#33-idiomas-edición-y-enlace-público--2026-12-10) ·
[Suite de QA](../QA/nodiaCV.md).

## Ajuste de lectura del CV público

CV-19.1 se ejecutó como visitante en el navegador de GPT con una
respuesta controlada del endpoint público. Cambiar el fondo conservó
fuentes y escala. Las cinco variantes tipográficas cambiaron la familia
del encabezado o del cuerpo y conservaron el fondo y el orden del CV.
El cuerpo pasó de 16 px a 24 px al aumentar a 150 % y bajó a 14,4 px al
reducir a 90 %. El control correspondiente se deshabilitó en cada límite.

A 320, 390, 600, 899, 900 y 1440 px, el ancho del contenido coincidió
con el ancho visible disponible al 150 %. El contraste del texto
principal sobre la hoja estuvo entre 13,50:1 y 14,81:1 en los seis
pares de fondo y modo. Al recargar se conservaron Bruma, modo
oscuro y tamaño al 120 %. Se descargó un PDF de prueba con su cabecera
válida. Las capturas `qa-gpt-apariencia-*.jpg` y los mockups
`controles-*.png` están en el directorio de artefactos del worktree.

En la revisión de la barra del CV público, se comprobó en el navegador
de GPT que las flechas de Fondo, Tipografía y Descargar quedan a 11 px
del borde derecho en escritorio. A 320 px se leyó Contemporánea en
español y modo claro, y Contemporary en inglés y modo oscuro. Los
selectores respondieron al teclado. La barra refluyó a 899 y 900 px,
y Escape cerró el menú de descargas. La prueba usó un CV ficticio
bilingüe y el visor quedó abierto en español.

Pasaron 127 pruebas de Nodia CV, lint, compilación y la validación de
conocimiento. La primera corrida completa de Client tuvo 3931 pruebas
aprobadas y 12 fallos de rutas en NodiaAI, Finanzas personales y Arriendos.
El candidato inicial registraba la ruta pública antes de la entrada raíz
que consultan esas pruebas. La entrada raíz vuelve a ocupar la primera
posición y el CV público se registra como otra ruta independiente.
Pasaron las 142 pruebas de Nodia CV y las tres suites de rutas afectadas
tras el ajuste. El navegador de GPT abrió el CV público como visitante.

## Integración sobre development — 2026-12-13

El corte de integración partió de `afdd4d9e3` y trasladó los cambios del
PR #207. Conservó el progreso de las dos ramas. La migración de CV
`1794550000000` quedó después de las 130 migraciones de la base. El
validador aceptó el historial existente con una migración pendiente.
La instalación limpia y el avance de Market Lists pasaron 47 comprobaciones
en PostgreSQL 16 desechable.

Pasaron los builds y lint de Client y Server, la validación del paquete
de conocimiento, 262 pruebas de Client de CV y rutas y 252 pruebas de
Server de CV y autorización HTTP. El ensayo comercial de Ecommerce
restauró dos tiendas sintéticas desde el prefijo histórico del
candidato y pasó el avance de 113 a 131 migraciones.
Las integraciones de perfiles, generación API key, generación Agentic y
PDF/versiones ejecutaron el código compilado contra PostgreSQL aislado.
Los transportes de IA usaron fixtures. La matriz con conexiones reales
mantiene el alcance registrado en cada ronda.

- **CV-18.1.** La prueba de generación simuló un timeout español, un
  404 temporal y la recuperación del recibo tardío. La siguiente admisión
  envió inglés con su propia clave. El marcador histórico sin huella
  conserva la opción de consulta.
- **CV-19.2.** La integración recibió 404 en el documento, el PDF
  archivado y la plantilla alternativa al retirar el acceso al titular.
  Restaurar el acceso recuperó el mismo enlace. La composición de Nest
  registró instancias distintas de render para el carril privado y público.
  Una prueba de Client aceptó el Markdown generado extenso.
- **CV-20.1.** Las pruebas enfocadas del editor conservaron el borrador
  cuando se retiró el idioma. Guardar quedó bloqueado hasta cargar la
  revisión vigente.
- **CV-20.2.** Las pruebas de PDF y versiones cotejaron ambas huellas y
  recibieron 409 al repetir un guardado tras editar la variante secundaria
  o cambiar el conjunto de idiomas.

Los contenedores PostgreSQL y sus bases de prueba se retiraron al terminar.

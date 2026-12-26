# Plan 125 · OCR desde Productos

25 de diciembre de 2026. Client en `codex/plan-125-client-editorial`
sobre `4465f1bf3`. Referencia Portafolio `989c8a7`. Base de
Facturas `c57b2acdbb2ce043a9eeef72`, índice SHA-256
`3dd6a43a1b279b110608cbecf717acd75283bd85c5109b93e34504a9b9c45131`.
Entrada con sesión en `/business/:id?section=products`, menú
**Gestionar productos**. Demo en `/business/demo-…?section=products`
y `/demo/market/demo-…?section=products`.
[Plan 125 §5.1](../mvp/125-nodia-client-editorial-ui.md#51-negocios).

## Interfaz y continuidad

- Documento, configuración de IA y revisión tienen encabezados y
  divisiones. El archivo conserva su ubicación cuando aparece la
  selección de IA. Su disparador nativo acepta teclado y arrastre.
  La falta de disponibilidad aparece junto a las acciones. El nombre
  completo de una conexión truncada sigue disponible en su descripción.
- La actividad distingue el progreso, la respuesta y la preparación
  de la revisión. Cancelar la espera enfoca la actividad y comprueba
  disponibilidad sin iniciar otra ejecución. El archivo y la selección
  siguen presentes.
- Las filas conservan el orden de revisión, la corrección directa y
  los datos históricos. Las cifras se alinean y la tabla desplaza
  sus columnas en un carril propio. **Guardar** y **Acciones** se
  mantienen en una columna fija. El teclado desplaza la celda enfocada
  hasta el área visible. El diálogo de guardado identifica el producto
  y su efecto. Si la acción revisada desaparece, el foco vuelve al
  control de la fila que sigue disponible.
- La lista de borradores, la revisión de alias, precio, división y
  coincidencias usan el tema de la superficie. Ayuda y conflictos
  pueden abrirse con puntero, toque o teclado. El aviso de códigos
  lleva a la fila. En demo, Productos ofrece Login junto al catálogo
  local.

## Referencia Codex

En Codex CLI `0.173.0`, `codex resume --help` confirma que el selector
de sesiones permite retomar un hilo previo. El patrón de selección de
modelo y esfuerzo se cotejó con el cierre de Proveedores de IA. Nodia
conserva conexión, modo, modelo descubierto y esfuerzo como datos separados
del documento y de la revisión. Para reabrir una revisión se elige
**Cargar borrador** y para actualizar una copia nombrada se usa
**Actualizar borrador**. La carga recupera el original y las filas
persistidas sin una inferencia. Una nueva inferencia requiere
**Analizar factura** con la selección vigente.
[Plan 122](../mvp/122-invoice-ocr-manual-drafts-plan.md#2-punto-de-partida-y-referencia-codex)
· [Cierre editorial de Proveedores de IA](nodia-client-editorial-ai-providers-20261225.md).

## Disponibilidad de IA

La prueba visual y de transporte controlado usó una conexión
sintética `201`, modo `agentic`, modelos `qa-model-first-use`
y `qa-model-discovered` con esfuerzo `medium` elegido en ambas
intenciones. Se cotejaron la reserva, los campos multipart, el ID
de observación y el alcance del proveedor comercial `101`.
La primera ejecución controlada permitió cancelar y la segunda
devolvió tres filas sintéticas. Se ejecutó una comprobación GET
adicional durante la cancelación y se conservaron el archivo y la selección.

NEG-12 y NEG-14 vivos quedan pendientes. El laboratorio aislado, con una
cuenta sintética, obtuvo HTTP 200 y `[]` en
`GET /api/v1/invoices/verify-ia-providers`. La matriz requiere una
conexión autorizada y elegible para cada combinación. Los resultados
controlados acreditan la interfaz y el transporte de la selección.

## QA funcional

Windows y Edge, móvil emulado y escritorio. En el setup se revisaron
320, 390, 599, 600, 768, 899, 900, 1199, 1200 y 1440 px, en ES/claro y
EN/oscuro. En las capas se cruzaron idioma y tema en perfiles de
320, 390 y 1440 px. Se probó el foco con colores forzados. Se usaron
dos negocios y una cuenta `super_admin` sintética en el laboratorio
de Server `4465f1bf3`, con PostgreSQL 16 y Redis aislados.

| Caso | Resultado |
| --- | --- |
| NEG-EDITORIAL-08 · Archivo y selección | Enter y Espacio abrieron el selector de archivo. Soltar un JPEG conservó nombre e imagen. La selección permaneció accesible al truncar su texto. En los diez anchos, el botón de análisis midió 44 px de alto y la raíz conservó su ancho. Comprobar disponibilidad emitió lecturas. Salir devolvió el foco al título de Productos. |
| NEG-EDITORIAL-08 · Demo | Las dos rutas locales mostraron el acceso a Login junto al alta manual. El enlace de 44 px funcionó con Enter y Volver recuperó Productos. Los recorridos no montaron el importador y registraron cero peticiones a la API. Con demo OFF, el visitante pasó a Login y el catálogo editorial siguió disponible con sesión. |
| NEG-13 · Fila y confirmación | En la comparación horizontal, Guardar y el menú quedaron accesibles desde 320 px. Escape conservó la fila y restauró el foco. Un 422 controlado conservó tres filas y su confirmación. Un 202 controlado recuperó el recibo con la misma clave y retiró sólo el producto confirmado. En Server, el vínculo actualizó el alias y la unidad de un producto con saldo explícito 7. SQL confirmó una sola revisión nueva, los precios y el código conservados y cero Facturas o movimientos de Caja. |
| NEG-27 · Conflictos | Los pares 11/27 y 13/30 se introdujeron con el editor. El aviso presentó primero la acción principal y luego los detalles. Ir a la fila 27 movió el foco por debajo del aviso. Resolverla conservó el segundo conflicto y corregir la fila 30 retiró el aviso. |
| NEG-29 · Recuperación en la misma pestaña | Tras perder la respuesta del POST que guardó una fila, se recargó la misma pestaña. **Retomar borrador** consultó por GET la misma clave y conservó el PDF y el alias local de la fila pendiente. El comando confirmado se aplicó una vez. Esta pasada cubrió la recarga de la misma pestaña. |
| NEG-32 · Borrador de Server | Se cotejó el PDF de 604 B por SHA-256, se actualizó de v1 a v2 y guardar una fila dejó v3. Un comando autenticado con v2 obtuvo 409. La apertura nueva en móvil recuperó la fila restante. Su guardado devolvió 201 y borrador y archivo pasaron a 404. Se verificaron además guardar con nombre, buscar, cancelar un borrado y eliminar, con lectura 404 desde otro negocio. |
| NEG-EDITORIAL-08 · Capas | Se verificaron búsqueda y reintento de borradores, límites del nombre, confirmación de eliminación, alias, precio, división, vínculo y regreso a la fila. La ayuda de Venta respondió al toque y a teclado. La comparación presentó CLP en ambos idiomas. La navegación por teclado mantuvo visibles once objetivos en la tabla a 320 y 1440 px. |

La persistencia pasó por Server con datos sintéticos. La prueba de pérdida
de respuesta descartó la entrega al navegador después del commit. El 409
del candidato se verificó por HTTP autenticado. La segunda pestaña perdió
la vista cuando las revalidaciones de Negocio y Facturas recibieron 429
durante la ráfaga controlada. Registrar el intento y repetir tras la ventana
permitió abrir v3 y completar la fila restante. La comparación de capas y
el 422/202 de interfaz se probaron con transporte controlado. Quedan fuera
del recibo un teléfono físico, teclado virtual y lector de pantalla real.

Pasaron 22 comprobaciones en la integración compilada de Server
contra PostgreSQL. El logout real devolvió 204 y se verificaron cero
sesiones activas. Se retiraron los avances, archivos, productos y
recibos sintéticos al desmontar el laboratorio efímero.

## Artefactos y verificación

- ON del laboratorio autenticado `0941ba2b44050d05989aa408`, índice SHA-256
  `07ebfd42df15d54552983f94dc5329d62d8e2d036009cf5eae3690fb4ffc2dcf`.
- ON final `6f4dc9c5d805dcff97c509a1`, índice SHA-256
  `ea626c40a58760f937ef830c5bb1e90babd896f994a2f4d8ca1a11049f00442d`.
- OFF final `ec1913225c25300815173636`, índice SHA-256
  `1f902bcb3375583bc6c98baa32e108bd78150880f4f91a7cf6d15caa86b60dd0`.
- El último ajuste corrigió la cadena «1 productos pendientes». El
  navegador confirmó «1 producto pendiente» a 390 px y «1 pending
  product» a 1440 px. El JavaScript de Detalle de Negocio coincidió entre
  los dos builds ON tras normalizar los nombres de assets con hash.
  Se repitieron en el ON final el acceso demo, el setup, la cancelación,
  la revisión, las capas y los conflictos.
- El ensayo de reversión en el mismo origen conservó sesión, destino,
  paleta alternativa y modo. La barra superior y el portal de Ecommerce
  coincidieron con la base en las dimensiones y estilos medidos.
- Capturas exactas en `output/playwright/plan125-ocr/`,
  `output/playwright/plan125-ocr-revision/`,
  `output/playwright/plan125-ocr-layers/` y
  `output/playwright/plan125-ocr-lab/`. Trazas de navegador y laboratorio
  en `.tmp/plan125-ocr*`.
- Node `24.22.2`, instalación con `npm ci --install-links`, tipos,
  ESLint y ambos builds correctos. Pasaron 4.204 pruebas de Client en
  552 archivos. La comprobación de conocimiento compiló
  118 fuentes, 48 documentos y 50 fragmentos. Pasó la regresión focal del
  contador y las 22 comprobaciones de la integración aislada de Server.

## Rendimiento

Medianas de tres pasadas alternadas por perfil sobre el ON del laboratorio,
con contexto nuevo y recarga. Se midió Enter hasta la apertura del importador con sesión o
del editor manual en demo. Se esperaron dos cuadros para registrar
la apertura. Los tiempos se expresan en ms. Las solicitudes intervenidas
en sesión limitan la evaluación de la caché HTTP. En demo se conservó
la caché de recarga con IndexedDB.

| Perfil | Build | FCP / LCP / TBT / CLS | FCP / LCP en recarga | Abrir | Bytes / solicitudes | Fuentes / bytes |
| --- | --- | --- | --- | --- | --- | --- |
| Sesión 390 | Base | 240 / 856 / 47 / 0 | 112 / 548 | 55,4 | 3.444.460 / 116 | 4 / 98.444 |
| Sesión 390 | Candidato | 228 / 784 / 41 / 0 | 108 / 548 | 44,4 | 3.445.493 / 116 | 4 / 98.444 |
| Sesión 1440 | Base | 240 / 980 / 23 / 0,030 | 120 / 652 | 50,2 | 3.465.424 / 118 | 6 / 119.408 |
| Sesión 1440 | Candidato | 228 / 944 / 20 / 0,030 | 120 / 640 | 45,5 | 3.466.457 / 118 | 6 / 119.408 |
| Demo 390 | Base | 404 / 536 / 0 / 0 | 116 / 412 | 108,2 | 2.857.914 / 85 | 5 / 113.048 |
| Demo 390 | Candidato | 392 / 540 / 0 / 0 | 108 / 420 | 95,8 | 2.858.576 / 85 | 5 / 113.048 |
| Demo 1440 | Base | 376 / 560 / 0 / 0,001 | 104 / 416 | 126,3 | 2.849.774 / 85 | 5 / 104.908 |
| Demo 1440 | Candidato | 360 / 560 / 0 / 0,001 | 112 / 416 | 137,6 | 2.850.436 / 85 | 5 / 104.908 |

Se registraron cero solicitudes externas. El catálogo inicial añadió
1.033 bytes con sesión y 662 en demo. FCP, LCP, TBT y CLS quedaron
dentro de los umbrales de laboratorio. La apertura del alta manual
en demo de escritorio aumentó 11,3 ms en la mediana. La comparación
no incluye inferencia real ni INP de campo.

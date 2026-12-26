# Plan 125 · Arriendos

25 de diciembre de 2026. Rama `codex/plan-125-client-editorial` sobre
`4465f1bf3`. Referencia visual Casos de estudio de Portafolio `989c8a7`.
Línea base Client `8a05a2bcbf3a1ac80123799f`, cierre de Finanzas.
[Plan 125 §5.3](../mvp/125-nodia-client-editorial-ui.md#53-reservas) ·
[Contratos](../mvp/28-rental-reservations-contracts.md) ·
[Suite ARR](../QA/Arriendos.md).

## Aplicación editorial

- `/reservations` aplica el tema editorial al contenido y sus portales.
  La cabecera usa un título condensado, el selector de alojamiento y
  las acciones del contexto. En móvil se mantiene el selector de casa
  antes del de sección. Los anchos de cabecera siguen su contenedor.
- Agenda, Mes y Semana comparten la ventana que el usuario está consultando.
  Al cambiar de alojamiento, se conserva la ventana y se limpia la reserva
  seleccionada. Bloqueos devuelve el foco al control que abrió el panel.
- En Reservas, las filas y tarjetas conservan identidad y acciones.
  El asistente deja visible el paso. La ficha pone fechas, estado y saldo
  en el primer bloque. Revisar entrada coloca el foco en Cancelar al
  habilitarse y Escape vuelve a la misma ficha.
- Preparación agrupa la reserva anterior y la entrante en el registro,
  y distingue el plan de su ejecución. En Caja se separan los importes
  del período de los pendientes de toda la casa. Pagar o anular
  muestra el movimiento y su importe. Historial ordena la lectura por
  fecha y muestra los cambios como pares de campo y valor.
- Configuración conserva los grupos de casa, valores iniciales, políticas
  y actividad. En Colaboradores la demo ofrece el acceso con sesión.

## Hallazgos comprobados

- En la base, cambiar entre dos alojamientos tras avanzar de diciembre
  a enero volvía a diciembre. La vista se iniciaba con «hoy» en cada
  montaje del alojamiento. La página ahora conserva fecha y modo por
  encima de ese montaje. Volver desde Bloqueos recupera el origen real.
  `baseline-context.log` y `continuity-dev.log`.
- Al pasar de la ficha al diálogo de entrada, la lectura de preparación
  dejaba Cancelar inhabilitado durante la transición inicial. El foco
  quedaba en `BODY`. Al habilitarse el control, el diálogo entrega el
  foco seguro si el usuario sigue fuera del diálogo o en su contenedor.
  Escape cierra la capa. Regresión roja y verde en
  `confirm-focus-red.log` y `confirm-focus-green.log`.
- La vista previa de Agenda recupera la misma reserva con Escape. El menú
  de la tabla cierra al cruzar a las tarjetas y conserva el foco de su fila.
  Un aviso de éxito sin acciones se mantiene visible y deja pulsables
  los controles de la ficha móvil.
- Un GET retenido dejaba eventos de diciembre bajo el encabezado de
  enero en la lista móvil. Calendar espera datos del criterio nuevo y
  conserva los datos durante otra lectura del mismo criterio. El control
  focal pasó en Client y el candidato exacto mostró sólo las entradas
  de la nueva ventana al resolver. `held-window-r2.log`.

## Entorno y matriz

Edge en Windows. Tacto y tamaños móviles emulados. Perfiles de visitante
efímeros con IndexedDB. El laboratorio con sesión usó una cuenta
sintética `super_admin`, Server `4465f1bf3`, PostgreSQL y Redis desechables,
HTTPS local en 4445 y verificación de identidad Google simulada. QA visual
en `output/playwright/plan125-rental*` y registros en `.tmp/plan125-rental*`.

| Artefacto | Versión PWA | SHA-256 de `index.html` |
| --- | --- | --- |
| Base de Finanzas | `8a05a2bcbf3a1ac80123799f` | `25ce2f045052f7eb6c3a2eb087bba5b63e941b12c825c203d5e6e0747586eb30` |
| Primera iteración | `d3e940e53fb5ef6928e0eece` | `1572a96d5df59dd7fb2c9cd76c290be3953c3ff2363d091d8c1ad4edb9a6da54` |
| Candidato final con demo | `4a85538b9a22c70dd7735b0a` | `a6336fd658c79295b7c113e1d858640f866cf50ca054d8fcb61c3f8c045d5596` |
| Candidato final sin demo | `292634ad75ee795cfc32737e` | `945b34b1f539dfde8295bd28cefd85a4f7911c905b0fc02b6ff21230f6bc6905` |

Los diez anchos entre 320 y 1440 px mantuvieron el ancho del documento.
Se probó contraste forzado y foco a 720×450, cambio de idioma, preset
alternativo y modo. La barra superior y la acción y el portal de Ecommerce
coincidieron con la base. La reversión conservó alojamiento, enlace y
preferencias en el mismo origen. El visitante con demo deshabilitada fue
a Login sin lecturas de Arriendos. `scope-r2.log`.

## Guías de interacción

| Guía | Aplicación comprobada |
| --- | --- |
| `responsive-table` · “Add a `tabindex="0"` attribute to the container” | Tabla y cuadrícula con scroll local enfocable. Acciones operables por teclado y retorno entre fila y tarjeta. |
| `size-aware-styling` · “Use the `@container` rule to apply styles when the container reaches a certain size” | Cabecera, contexto de Agenda y campos de intervalo se adaptan al ancho útil. La disposición apilada se mantiene en espacios estrechos. |
| `dialog` · “DO put `autofocus` on the safe action” | Al resolverse la lectura de Preparación, Cancelar recupera el foco cuando el usuario sigue fuera de los controles. Escape vuelve a la ficha. |

| Caso | Resultado en el candidato final en demo |
| --- | --- |
| ARR-DEMO-01 | 390 oscuro y 1440 claro. Entrada desde Inicio, alojamiento, política y cotización de dos noches. El abono de CLP 40.000 habilita confirmar. Reserva de CLP 200.000 y saldo CLP 160.000. Cancelar al 50 % deja CLP 20.000 por devolver, y el reintegro de CLP 12.000 deja CLP 8.000 pendientes. La Caja queda en CLP 28.000 y baja a CLP 18.000 tras pagar un gasto de CLP 10.000. La recarga conserva la casa y sus registros. Cero API de producto. `demo-r2.log`. |
| ARR-DEMO-02 | 390 oscuro y 1440 claro. Dos pestañas intentan confirmar la misma ventana. Se confirma una reserva y queda una cotización. Un tercer borrador cruza un bloqueo y Confirmar queda inhabilitado. En 390, salida 11:00 y entrada 15:00 del mismo día requieren recambio y permiten el intervalo civil sin cruce. Cero API de producto. `demo-conflicts-r2.log` y `demo-adjacency-r2.log`. |
| ARR-EDITORIAL-01 | Continuidad de enero al cambiar de casa y retorno de foco de Bloqueos en 390/1440. Escape recupera la reserva en 390/600/1440. El intento de entrada usa Cancelar tras leer preparación. A 320×650 con área de teclado emulada de 220 px, el paso, Notas y el pie quedan disponibles. Tabla a 600 px con desplazamiento de 161 px y acciones fijas. `continuity-r2.log`, `agenda-exact-r2.log`, `agenda-exact-r2-desktop.log`, `candidate-r2-desktop.log` y `geometry-r2.log`. |

### Recorridos autenticados en la línea base

| Caso | Resultado |
| --- | --- |
| ARR-01 · Alojamiento | Entrada desde Inicio con Refugio Lenga y Bruma. Cambiar a Lenga cerró la previa de Bruma y consultó el ID de Lenga. La recarga conservó el alojamiento de destino. |
| ARR-02/03 · Agenda, borrador y abono | El abono de CLP 40.000 deja CLP 160.000 por cobrar y Confirmar cambia el estado. Mes, Semana y Agenda muestran las noches 27 y 28, con salida el 29. La ficha de 390 px conserva el contexto y el importe. |
| ARR-04 · Ocupación | Confirmación muestra el conflicto con una reserva y después con un bloqueo. La acción queda inhabilitada. Server vuelve a rechazar ambos intentos con HTTP 409 y `rental:availability_conflict` al usar condiciones y abono válidos en el laboratorio. |
| ARR-06 · Devolución | Preview de CLP 20.000, cancelación y devolución registrada de CLP 12.000. Quedan CLP 8.000 por devolver y la reserva cancelada sale de la ocupación. |
| ARR-07 · Caja neta | En Bruma, CLP 200.000 brutos y comisión de CLP 6.000 producen liquidación por CLP 194.000. El gasto pendiente de CLP 10.000 se informa por separado. Tras pagarlo, Caja muestra CLP 184.000. |
| ARR-08 · Operación recuperable | El registro de cobro llegó a Server con HTTP 201 y se cortó la respuesta. La consulta de la misma intención recuperó el recibo con HTTP 200. La auditoría SQL mostró una operación y un pago. |

En ARR-08, un rechazo HTTP 400 controlado conservó huésped, monto y
cotización dentro del asistente. La corrección posterior guardó el borrador.

En ARR-05 con el primer candidato, la UI guardó el plan para las 14:00,
registró disponibilidad de ropa, aprobó el recambio y confirmó la reserva.
Se bloqueó el inicio antes de hora y sin limpieza efectiva. Con reloj de
dominio aislado, Server registró preparación a las 14:20 y entrada a las
15:15. La salida temprana devolvió HTTP 409 y el cierre procedió en su
ventana. La ficha móvil mostró En estadía y Completada en cada paso.
Las dos escrituras de cambio de estado con reloj controlado se ejecutaron
por API con la misma sesión y se cotejaron en la ficha.

En R1, Escape recuperó el mismo registro tras cerrar la vista previa en
390 y 1440. En el candidato final se retuvo un GET de noviembre al pasar
desde diciembre. La reserva anterior se ocultó durante la espera en ambos
anchos y el GET del nuevo período resolvió con HTTP 200. Se validó también
el artefacto sin demo con la misma sesión y el mismo gateway. Bruma abrió
en 390 px con documento de 390 px y neto de CLP 184.000. `window-r2.log`.

La prueba técnica versionada `test/rental.integration.mjs` se detuvo con
`relation "actions" does not exist` al instalar el laboratorio. Una copia
desechable instaló la autoridad antes del seed y añadió `sort_order` al
fixture mínimo. Pasaron sus 14 bloques de comprobaciones, 282 respuestas
HTTP y 44 operaciones Swagger. El arnés versionado conserva ese fallo de
preparación. Separado del QA de navegador con datos de Server.

El laboratorio cerró la sesión con HTTP 204 y verificó cero sesiones
activas. Se cerraron el perfil y los puertos 4445/4446, se eliminaron
PostgreSQL, Redis y sus dos volúmenes efímeros, y se restauró el estado
inicial de Docker Desktop. `plan125-rental-lab/receipt.md` y su log de limpieza.

### Pruebas de Client

Node `24.22.2`, instalación con `npm ci --install-links --prefer-offline`,
TypeScript, ESLint y builds de producción con y sin demo. La suite completa
pasó **4.234 pruebas en 554 archivos** en la primera iteración. En el
candidato final pasaron **271 pruebas en 56 archivos** entre Arriendos,
su ruta y confirmaciones. La validación local del corpus funcional AI-06
pasó con 48 documentos y 50 fragmentos. `client-tests.log`,
`focal-r2.log`, `lint-r2.log`, `build-r2-on.log` y `build-r2-off.log`.

## Rendimiento

Medianas de tres pasadas alternadas por artefacto y perfil en el mismo
equipo. Sesión con transporte simulado y respuestas del fixture de
arriendos. Demo medida tras crear una casa por la UI y limpiar la caché de
assets. Inicio en Agenda y cambio de Mes a Semana por Enter, medido hasta
dos cuadros después de que Semana queda operable. Caché HTTP normal en
la navegación cálida, service worker deshabilitado. Tiempos en ms.

| Perfil | FCP frío | LCP frío | TBT frío | CLS frío | FCP/LCP cálidos | Cambio de vista |
| --- | --- | --- | --- | --- | --- | --- |
| Sesión 390 oscuro | 248 → 244 | 752 → 764 | 18 → 6 | 0,025 → 0,000 | 84/440 → 72/452 | 42,9 → 37,1 |
| Sesión 1440 claro | 220 → 236 | 736 → 712 | 0 → 13 | 0,057 → 0,052 | 72/460 → 76/440 | 59,1 → 52,6 |
| Demo 390 oscuro | 176 → 192 | 480 → 488 | 0 → 0 | 0,000 → 0,000 | 100/412 → 104/404 | 38,6 → 37,1 |
| Demo 1440 claro | 156 → 140 | 496 → 440 | 0 → 4 | 0,057 → 0,044 | 116/428 → 96/400 | 62,4 → 53,4 |

| Perfil | Bytes propios fríos | Solicitudes totales | Archivos y bytes de fuentes |
| --- | --- | --- | --- |
| Sesión 390 | 3.341.825 → 3.398.353 | 66 → 67 | 3/43.752 → 4/98.444 |
| Sesión 1440 | 3.348.185 → 3.419.317 | 67 → 69 | 4/50.112 → 6/119.408 |
| Demo 390 | 3.366.056 → 3.437.188 | 60 → 62 | 3/43.752 → 5/113.048 |
| Demo 1440 | 3.372.416 → 3.443.548 | 61 → 63 | 4/50.112 → 6/119.408 |

Las medianas de FCP, LCP, TBT y CLS cumplen las metas de laboratorio del
Plan 37. Las fuentes explican la mayor parte de los 56.528–71.132 bytes
propios adicionales en frío. En cálido se mantuvieron 12.896 bytes con
sesión y 7.043 en demo. Cero recursos de terceros. La espera de entrada
mediana del candidato estuvo entre 0,4 y 2,4 ms. `perf-final.log`.

**Cierre local** · Plan 125 §5.3 completado. El siguiente loop es
[NodiaAI](../mvp/125-nodia-client-editorial-ui.md#54-nodiaai).

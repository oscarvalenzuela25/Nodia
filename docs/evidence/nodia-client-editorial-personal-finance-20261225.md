# Plan 125 · Finanzas personales

25 de diciembre de 2026. Rama `codex/plan-125-client-editorial` sobre
`4465f1bf3`. Se comparó con Casos de estudio de Portafolio `989c8a7`
y la base de Ventas `6468cb701ebf6e935581c9d7`.
[Plan 125 §5.2](../mvp/125-nodia-client-editorial-ui.md#52-finanzas-personales) ·
[Contratos de Finanzas](../mvp/22-personal-finance-contracts.md) ·
[QA](../QA/Finanzas.md).

## Aplicación editorial

- El título y los indicadores usan Barlow Semi Condensed, reglas finas
  y cifras tabulares. En 390 px, el propietario autorizado queda bajo
  el título y el selector de sección precede a General. En escritorio,
  propietario y título comparten la cabecera.
- General separa los importes del período y los saldos por cobrar y
  pagar según su alcance. Diferencia cero, carga y error. Al cambiar
  de criterio, reserva el espacio de las cifras mientras espera el
  agregado nuevo. Reintentar devuelve el foco al encabezado «Movimientos
  filtrados». Ver todos los movimientos traslada filtros y etiquetas,
  abre página 1 y enfoca el panel.
- Movimientos y Préstamos y deudas llevan el importe o saldo junto a
  la identidad. Registrar pago queda junto a su saldo. La tabla lleva
  el desplazamiento a su región local. Tarjetas, paginación y menús
  conservan sus destinos al reconfigurar el ancho.
- Los editores priorizan identidad, monto, estado y asociaciones.
  La actividad tiene su propio control. El sobrepago confirmado por
  Server se señala en Monto y conserva el borrador. Las confirmaciones
  usan Cancelar como foco inicial y admiten Escape en reposo. En móvil,
  el aviso de un borrado rechazado se presenta encima del pie del diálogo.
  [CLIENT-UI-23](../../ERRORES.md#client-ui-23--finanzas-mostraba-el-total-anterior-y-perdía-el-foco-en-reintentos).

## Entorno y evidencia

La entrada fue `/finances-personal`, con `?tab=…` para enlaces directos.
QA con Edge `159.0.4402.78` en Windows y perfiles aislados. El navegador emuló tamaño
móvil, tacto, contraste forzado y movimiento reducido. Las capturas están
en `output/playwright/plan125-fin/` y en sus carpetas hermanas `-lab`,
`-records` y `-editors`. Las reproducciones, guiones, resultados y huellas
están en `.tmp/plan125-fin*`. Los datos y cuentas son sintéticos.

La sesión de laboratorio usó una cuenta activa `super_admin`, ingreso
por el flujo del Client y verificación Google simulada. Server local
`4465f1bf3c8d4691aff69f9179c6f9a301845daa`, PostgreSQL y Redis aislados,
HTTPS local en 4435. El segundo propietario se seleccionó desde la
misma cuenta. Los errores controlados se inyectaron por solicitud.
Para verificar el acceso desde Inicio se aplicó dos veces el seed canónico
de Finanzas en el laboratorio. La segunda ejecución conservó el grupo,
el módulo y la URL. La huella del libro de movimientos permaneció igual.
La misma cuenta abrió Finanzas desde las tarjetas de Inicio en 390 y 1440.
`nav-final.log` y `seed-navigation.log`.
La demo usó los flujos normales con IndexedDB en perfiles de visitante.

| Artefacto | Versión PWA | SHA-256 de `index.html` |
| --- | --- | --- |
| Base de Ventas | `6468cb701ebf6e935581c9d7` | `e65ab39d094d877481e2b49253ca8f1e985c7bcea845724acc6ec2ea949932ab` |
| Primer candidato con demo | `ba1445ecafe971d3f23cf012` | `117963ddaa14f872a4ac873c6f053e84a29fbfae349eb7b569151b02506c245d` |
| Segunda iteración con demo | `097f309b2a8a9931fbbfbed8` | `dbe0b45b3866f6b52341a0e9efadebf8ea6887e28a0162c14dd52ef1424eafd9` |
| Candidato final con demo | `8a05a2bcbf3a1ac80123799f` | `25ce2f045052f7eb6c3a2eb087bba5b63e941b12c825c203d5e6e0747586eb30` |
| Candidato final sin demo | `5e1d59d2aab1dc00c8beda56` | `c4a5b38a47cdb7c58ef12989a472545c2633c2cf7e0466d55bd9efafc2d3d529` |

La reversión de artefacto en el mismo origen conservó preferencias y la
URL. Se midieron 320, 390, 599, 600, 768, 899, 900, 1199, 1200 y 1440 px
sin desbordar el documento. Se comprobó el foco con contraste forzado a
720×450. Idioma, tema alternativo y modo se probaron desde la barra
superior. Su geometría y estilo coincidieron con la base, al igual que
la acción y el portal de Ecommerce y el lector de Punto de venta.
Con demo deshabilitada, el visitante fue a Login sin leer Finanzas y
la sesión conservó la vista editorial y su agregado.
Un ingreso pendiente de CLP 1.820 creado en la demo mantuvo monto, estado,
URL y tema al abrirlo desde la base y volver al candidato. Desde Inicio se
accedió a Finanzas por toque a 390 y por teclado a 1440, con recorrido de
vuelta y enlace directo a Préstamos y deudas. El contraste de las etiquetas
del resumen fue 13,08:1 en oscuro y 11,91:1 en claro, sobre los fondos
muestreados. El árbol de accesibilidad mostró sección, vacío y controles
en ambos perfiles. `home-r2-r3.txt`, `scope-r3-result.txt` y
`rollback-demo-r3-r3-result.txt`.

## Guías de interacción aplicadas

| Guía local | Adaptación y comprobación |
| --- | --- |
| `responsive-table` · “Add a `tabindex="0"` attribute to the container” | Región de tabla MUI con nombre y foco propio. A 600 px, el documento conserva su ancho y la columna de acciones sigue visible al desplazar la tabla. |
| `dialog` · “DO put `autofocus` on the safe action” | El diálogo de borrado enfoca Cancelar. Escape cancela y devuelve el foco al lanzador disponible. |
| `accessible-error-announcement` · “DO list the error message in the field's `aria-describedby`” | El 409 de bajo saldo marca Monto como inválido y asocia su mensaje. El campo conserva el borrador y se limpia la indicación al cambiar el valor. |

## QA con sesión

Los casos de producto se ejecutaron en `ba1445ecafe971d3f23cf012`.
Las correcciones de carga y del toast se verificaron después en
`097f309b2a8a9931fbbfbed8`. El ajuste final del encabezado a 320×650
se verificó en `8a05a2bcbf3a1ac80123799f`. Se cotejaron las huellas
por HTTPS con la misma sesión y el mismo conjunto de registros de Server.

| Caso | Resultado |
| --- | --- |
| FIN-01/02 | 390 oscuro y 1440 claro. Ámbito propio y segundo propietario. El segundo mostró sólo su movimiento de CLP 44.000 y volver restauró el conjunto propio. Período civil de Santiago, 27 registros en 3 páginas, 1 pendiente y 24 anulados. CLP 10.000 de ingreso, 3.000 de egreso y 7.000 de neto. Los criterios y los nombres de los dos grupos llegaron a Movimientos con foco en su panel. `aggregate-exact.log`. |
| FIN-03 | Alta de categoría y asociación a dos grupos en 1440. Cotejo de IDs por GET. El ingreso de CLP 1.000 aparece en ambos grupos y suma una vez al global. En el fixture de 27 registros, cada grupo muestra CLP 7.000 y el neto global permanece en CLP 7.000. `catalog-exact.log` y `aggregate-exact.log`. |
| FIN-04/07 | 390 oscuro. El GET 503 se distingue del conjunto vacío. Enter en Reintentar recupera cifras y foco del H2. Alta CLP 1.820 pendiente. PUT 422 conserva el borrador CLP 1.920. El PUT posterior llegó a Server, se cortó la respuesta y se revisó con GET. La recarga confirma Recibido por CLP 1.920 con una escritura aplicada. `movement-exact.log`. |
| FIN-05/06 | Préstamo en 1440 y deuda en 390. Origen en la dirección correspondiente, CLP 10.000 de principal y abono confirmado de CLP 3.000. Archivar el abono y recargar conserva CLP 7.000. Sobrepago 409 y DELETE protegido del origen y de la obligación. Una obligación de prueba sin abonos se borró con HTTP 204 y su origen desapareció de Movimientos. `catalog-exact.log`, `obligation-exact.log`, `loan-readback-exact.log` y `delete-toast-final.log`. |
| FIN-EDITORIAL-01 | El 409 de borrado se mostró en el diálogo y en Sileo. En 390 el toast quedó arriba, Cancelar recibió el clic con el toast visible, el foco volvió a la fila y la deuda conservó CLP 7.000 tras recargar. Con agregado retenido, «Últimos movimientos» conservó la posición antes, durante y después en 390 y 1440. La primera iteración desplazaba 654 y 290 px, respectivamente. `delete-toast-first-build.log`, `delete-toast-final.log`, `activity-first-build.log` y `activity-final.log`. |
| FIN-EDITORIAL-01 en 320×650 | DELETE de origen protegido devuelve 409. El aviso ocupa y12–124. Cerrar y el título comienzan en y145 e y151. Cancelar recibe clic mientras el aviso sigue visible, devuelve el foco a la fila y la recarga conserva CLP 7.000. `delete-toast-short-r3.log` y captura `confirmacion-409-toast-320-8a05a2bcbf3a1ac80123799f.png`. |

## Demo y pruebas de interacción

| Caso | Resultado en el candidato |
| --- | --- |
| FIN-DEMO-01 | 390 oscuro ES y 1440 claro EN. Altas desde la aplicación y un conjunto de tres movimientos. Los grupos solapados conservan CLP 10.000 de ingreso, 3.000 de egreso y 7.000 netos. El movimiento pendiente queda fuera de los importes. Pasar a Movimientos conserva grupos por nombre y foco del panel. Préstamo y deuda de CLP 10.000 quedan en 7.000 tras abonar 3.000 cada uno y archivar el abono de la deuda. El sobrepago conserva Monto. |
| FIN-DEMO-02 | En ambos perfiles, dos pestañas prepararon CLP 6.000 cada una sobre CLP 7.000 pendientes. Se aplicó un pago. Tras recargar quedaron CLP 1.000 en la deuda y CLP 7.000 en el préstamo. Un aborto forzado de la transacción IndexedDB conservó el borrador, el saldo anterior y el libro. Cero solicitudes API del producto. |
| Listados | Seis perfiles de 320 a 1440, con claro, oscuro y cruce 600→599. Paginación, retirada de chip, GET 503→200, Escape y retorno a la acción equivalente. Tabla con scroll local, acción de 44×44 px visible en ambos extremos y pago junto a saldo. |
| Editores | Cuatro perfiles demo y cuatro de sesión con transporte simulado. Cancelar enfoca el destino seguro y Escape devuelve el foco. Opción de categoría larga en dos líneas, selección por teclado y chip visible. El 409 marca Monto. La revisión de un POST interrumpido devuelve el foco al formulario con un solo envío. |
| Confirmación de borrado | Candidato final con un 409 sintético en 320 claro y oscuro, 390 oscuro y 1440 claro. A 320, el título quedó por debajo del aviso y estable al expirar. El cuerpo ofreció 98 px de scroll con el motivo completo. A 390, Tab y Enter activaron Cancelar con el toast visible, volvieron a la acción de fila y hubo un solo DELETE. Escritorio mantuvo la posición habitual del toast. `confirm-toast-r3.log`. |

Registros de navegador `demo-final-r3.txt`, `candidate-final-r3.txt`,
`loading-final-r3.txt`, `plan125-fin-records/final-r2.log`,
`plan125-fin-editors/finalDemoR2.log` y `plan125-fin-editors/finalSessionR2.log`
bajo `.tmp/`.

## Pruebas de Client

Node `24.22.2` como en CI. `npm ci --install-links --prefer-offline`,
TypeScript, lint y build de producción con demo habilitada y deshabilitada.
La suite completa pasó con 4.228 pruebas en 554 archivos en la segunda
iteración. El candidato final pasó 225 pruebas en 26 archivos de Finanzas,
su ruta, campos compartidos, confirmaciones y feedback HTTP. El cambio final
se limitó al espacio y orden visual de la confirmación rechazada en móvil.
`client-r2-tests.log`, `client-r3-focused.log`, `client-r3-lint.log`,
`build-r3-on.log` y `build-r3-off.log`.

## Prueba de persistencia de Server

La suite versionada `test/finance.integration.mjs` se detuvo al preparar
el entorno con `relation "actions" does not exist`. En una copia desechable
se instaló la autoridad antes del seed y se incluyó `sort_order` en el
fixture mínimo de navegación. Pasaron sus 17 controles originales con
`FIXTURE_UPDATE=0`. Cubrieron precisión, paginación, fecha civil, grupos,
permisos, pagos concurrentes, origen y atomicidad. El arnés versionado de
Server conserva ese fallo de preparación. Se registró por separado del
QA de navegador con Server real en el laboratorio.
`server-integration.log` y `server-integration-fixture-current.log`.

La sesión de laboratorio se cerró con HTTP 204, se eliminaron sus bases
y volúmenes desechables y Docker volvió a su estado inicial detenido.
`plan125-fin-lab/cleanup.log`.

## Rendimiento

Medición local con el mismo navegador y equipo. Tres pasadas alternadas
por build, ancho y tipo de sesión. Se compararon entrada fría en un perfil
nuevo, navegación cálida con caché HTTP y activación por teclado de
«Ver todos los movimientos». La sesión medida usó respuestas controladas
en un proxy local, con los assets de producción sin cambios y el service
worker deshabilitado. La demo medida usó IndexedDB. Los tiempos son de
laboratorio. El control de teclado registra desde Enter hasta dos cuadros
después de enfocar Movimientos.

Medianas de base a candidato final. FCP, LCP, TBT e interacción en ms.

| Perfil | FCP frío | LCP frío | TBT frío | CLS frío | FCP y LCP cálidos | Enter hasta foco y presentación |
| --- | --- | --- | --- | --- | --- | --- |
| Sesión 390 oscuro | 240 → 232 | 788 → 796 | 20 → 27 | 0,319 → 0,000 | 64/460 → 76/488 | 30,4 → 34,8 |
| Sesión 1440 claro | 220 → 216 | 744 → 712 | 0 → 0 | 0,241 → 0,038 | 64/460 → 72/440 | 33,6 → 32,4 |
| Demo 390 oscuro | 396 → 396 | 584 → 584 | 0 → 0 | 0,417 → 0,000 | 84/432 → 80/416 | 29,6 → 32,3 |
| Demo 1440 claro | 368 → 368 | 620 → 600 | 18 → 25 | 0,245 → 0,019 | 104/436 → 100/408 | 33,4 → 34,0 |

| Perfil | Bytes propios fríos | Solicitudes totales | Archivos y bytes de fuentes |
| --- | --- | --- | --- |
| Sesión 390 | 2.598.318 → 2.664.188 | 60 → 61 | 3/43.752 → 4/98.444 |
| Sesión 1440 | 2.604.678 → 2.685.152 | 61 → 63 | 4/50.112 → 6/119.408 |
| Demo 390 | 2.606.540 → 2.687.014 | 51 → 53 | 3/43.752 → 5/113.048 |
| Demo 1440 | 2.612.900 → 2.693.374 | 52 → 54 | 4/50.112 → 6/119.408 |

El resumen pasó de un CLS de 0,241–0,417 a 0,000–0,038. Las medianas
de FCP, LCP, TBT y CLS cumplen las metas de laboratorio del Plan 37.
La tipografía editorial explica la mayor parte de los 65.870–80.474 bytes
adicionales en frío. Con caché cálida se mantuvieron 11.404 bytes propios
con sesión y 7.043 en demo. Cero recursos de terceros observados. En el
candidato la espera mediana de entrada fue de 0,5–0,8 ms y el tiempo hasta
el foco fue de 24,7–29,3 ms desde el evento. Muestras en `perf-r3.txt`.

**Cierre local** · Plan 125 §5.2 completado. El siguiente loop es
[Arriendos](../mvp/125-nodia-client-editorial-ui.md#53-reservas).

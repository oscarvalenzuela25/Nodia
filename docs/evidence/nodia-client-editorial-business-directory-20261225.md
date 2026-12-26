# Plan 125 · Listado de Negocios

Entrega local del 2026-12-25 sobre `4465f1bf3` en
`codex/plan-125-client-editorial`. Referencia de Portafolio `989c8a7` y
base C6 `085608d7c79fccaf0a7b0466`.

## Alcance y correcciones

- `/business` comparte título, búsqueda, actividad, retícula y paginación
  entre demo y sesión. Las tarjetas muestran nombres completos, estado
  con texto, proveedores y cifras tabulares según los datos de cada
  variante. El alta, la búsqueda y los disparadores de menú alcanzan
  44 px. En móvil el alta ocupa el ancho disponible. La retícula usa el
  espacio real del contenido, incluido el cambio de ancho del menú lateral.
- El catálogo autenticado conserva consulta, paginado y perspectiva del
  servidor. La edición desde el listado escribe nombre y descripción.
  Activar y desactivar se ejecutan con confirmación sobre el negocio exacto.
  La simulación de 409 retuvo la capa y el destino de foco. La consulta
  fallida se distingue del catálogo vacío y admite reintento.
- La variante demo modifica IndexedDB con revisión y confirma cambios de
  actividad. El reintento conserva el borrador si falla el almacenamiento
  y vuelve al título cuando desaparece el botón de relectura. Los aliases
  y el detalle abren su interfaz vigente, incluidos Market y Ecommerce.
- Los editores bloquean el cierre durante el envío y mantienen los datos
  al fallar. Al salir, el foco vuelve al disparador o al título cuando la
  tarjeta sale de la vista filtrada. La confirmación enfoca Cancelar al
  abrir y admite Escape cuando queda libre.
- El alta de colaborador consulta el negocio al abrir. El laboratorio
  reprodujo el fallo anterior con el contrato real. La lista incluye un
  recuento y el detalle aporta la colección. Con una persona ya asignada,
  el candidato inicial la volvió a ofrecer sin pedir detalle. La corrección
  exige la colección vigente, excluye esos usuarios y ofrece reintento
  ante un fallo de catálogo o membresía.

Las guías locales `size-aware-styling`, `menu`, `dialog` y
`accessible-error-announcement` orientaron la retícula por ancho disponible,
el menú con teclas y retorno, el bloqueo MUI durante la escritura y los
errores de lectura anunciados. Se usaron las capas compartidas.
[Prevención](../../ERRORES.md#client-ui-02--el-alta-ofrecía-colaboradores-ya-asignados).

## QA del compilado

| Candidato | Versión PWA | SHA-256 de `index.html` |
| --- | --- | --- |
| Demo ON | `6c2b6a9fefe3ece2c49a63b9` | `04d81303848b6064daac71ba1cb6c845181e01e9bd70f8ea9882bb60f623324e` |
| Demo OFF | `a5d6cded9d5675fefc05c87a` | `1b99bef8a7263359240b7a0a33d64828bfb3a58d4378db8a679f2e4643200fb1` |

En Edge Chromium se compararon ocho perfiles autenticados, cruzando 390
y 1440 px, ES/EN y claro/oscuro. Se revisaron nombres largos, estado
legible, cifras, área táctil, navegación por teclado y foco. Las capturas
están en `output/playwright/plan125-business/`. Se compararon además 320,
390, 599, 600, 768, 899, 900, 1199, 1200 y 1440 px.

| Recorrido | Resultado |
| --- | --- |
| Filtros y páginas | Activo al iniciar, página 2 en el catálogo con más de diez filas, página 1 al cambiar un criterio. Inactivo emite `false` y Todos omite el predicado. Limpiar recupera Activo. Se verificaron el selector del rol habilitado y la ausencia del menú de propietario en filas ajenas. |
| Acciones de actividad | Escape devuelve el foco desde el menú. Durante el PUT retenido no se cierra la confirmación. Un 409 devuelve el foco al control de confirmación y permite reintentar. Tras la baja, el título recibe foco al desaparecer la tarjeta de Activo. Ambos intentos apuntaron al negocio elegido. |
| Barra y reversión | 390 y 1440 px conservan geometría y estilos computados de idioma, paleta, modo y cuenta. La confirmación cabe y retiene el foco a 720 × 450 px con colores forzados. La reversión en el mismo origen restituye la tipografía base y conserva ruta, consulta, fragmento y modo. |

Recibos de esta matriz en `.tmp/plan125-business/{qa-final,scope-final}.log`.

### NEG-EDITORIAL-01 · Sesión

Edge Chromium 159 en Windows, una cuenta `super_admin` sintética y dos
negocios focales con propietarios distintos. Se usaron diez filas
auxiliares para cruzar el límite de diez. Server `4465f1bf3`, PostgreSQL
y Redis se aislaron tras HTTPS. Se simuló la identidad de Google.

- La API confirmó 19 casos. La vista propia excluyó al negocio ajeno,
  Todos mostró 11 activos en páginas de 10 + 1 y el catálogo completo
  contó 12. El filtro inactivo mostró una fila. Enter abrió el UUID de
  la tarjeta elegida y Atrás recuperó el listado.
- Alta 201, edición 200 tras un 409 controlado con el borrador conservado
  y cero PUT al cancelar. Dos confirmaciones cambiaron y restauraron
  la actividad del mismo UUID. El editor de listado preserva el estado de
  actividad al editar los demás campos.
- La asignación devolvió 200 para la persona, acción y negocio
  seleccionados. Al reabrir, un GET 200 traía la colección y se excluyó
  a la persona vigente. Un 503 controlado bloqueó Guardar, y un GET 200
  desde Reintentar devolvió foco al selector. Cero PUT en la recuperación
  y reapertura. El contrato de Server sigue siendo de asignación o
  actualización. El ensayo acredita la lectura de apertura y exclusión,
  y deja fuera una garantía atómica de sólo alta entre sesiones.
- Cuatro perfiles de editores validaron pie, borde, radios, Tab/Shift+Tab,
  X, Escape, bloqueo ante petición retenida, 409 y retorno de foco. En dos
  perfiles comparados, el editor de Detalle coincidió con la base en
  geometría, tipografía y switch de actividad.

Recibos en `.tmp/plan125-business-lab/receipt.md` y
`.tmp/plan125-business-editors/receipt.md`. Capturas en
`output/playwright/plan125-business-{lab,editors}/`.

### NEG-DEMO-09 · IndexedDB

Cuatro perfiles con móvil emulado a 390 px y escritorio a 1440, ES/EN y
claro/oscuro. En diez anchos de 320 a 1440 px el documento quedó
contenido. Pasaron dos altas, edición, apertura por toque y Enter,
regreso desde ambos negocios, recarga, paginado de 12 filas y filtros.
Se verificaron cancelación, baja y reactivación con confirmación,
conflicto de revisión entre dos pestañas, cuota con borrador conservado
y reintento. El restablecimiento local actualizó la otra pestaña.

Cero solicitudes a la API y cero excepciones de página en el recorrido
demo. El reintento de lectura devolvió el foco al título en 390 y 1440 px.
`/demo/market` y Detalle conservaron el tema base en la comparación. El
visitante de Demo OFF llegó a Login con cero lecturas privadas de Negocios.
Recibo en `.tmp/plan125-business-demo/receipt.md` y capturas en
`output/playwright/plan125-business-demo/`.

## Rendimiento local

Medianas de tres pasadas secuenciales por ancho, variante y build,
con perfiles limpios y servidor estático sin compresión. En demo se sembró
el mismo negocio por la interfaz y se restauró su IndexedDB en un contexto
limpio para la primera lectura. Se midió también la apertura de Nuevo
Negocio por teclado y la recarga. Cada celda muestra C6 / candidato.

| Perfil | FCP ms | LCP ms | TBT ms | CLS | Abrir alta ms | Recarga ms | Bytes | Peticiones · fuentes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sesión 390 px | 220 / 228 | 700 / 716 | 24 / 32 | 0 / 0 | 49,2 / 43,4 | 946 / 930 | 2 508 641 / 2 568 691 | 60 · 3 / 62 · 4 |
| Sesión 1440 px | 224 / 216 | 752 / 724 | 63 / 14 | 0 / 0 | 43,6 / 43,7 | 923 / 926 | 2 515 001 / 2 589 655 | 61 · 4 / 64 · 6 |
| Demo 390 px | 372 / 376 | 512 / 516 | 19 / 21 | 0 / 0 | 42,9 / 47,3 | 394 / 422 | 2 528 627 / 2 614 963 | 49 · 3 / 56 · 5 |
| Demo 1440 px | 352 / 348 | 552 / 556 | 30 / 35 | 0 / 0 | 42,8 / 48,6 | 420 / 404 | 2 534 987 / 2 606 823 | 50 · 4 / 56 · 5 |

Las cuatro métricas cumplen los umbrales locales de §6.2. El candidato
transfirió entre 60 050 y 86 336 bytes adicionales según perfil.
De ese incremento, entre 54 692 y 69 296 bytes corresponden a las fuentes
editoriales observadas en Resource Timing. Hubo cero solicitudes a terceros
en la medición. Lighthouse e INP de campo quedan fuera de este ensayo.
Datos crudos en `.tmp/plan125-business/perf-final.log`.

## Pruebas técnicas y limpieza

- Node 24.22.2. `npm ci --install-links --prefer-offline` instaló 500
  paquetes. Pasaron TypeScript, los builds ON/OFF y el lint del proyecto
  con `--ignore-pattern '.tmp/**'` para excluir laboratorios locales.
  Los artefactos incluyen las licencias de Barlow Semi Condensed e IBM
  Plex Sans. Vite mantuvo el aviso de chunks mayores de 500 kB.
- Pasaron 18 pruebas focales de los listados, nueve de editores y 26
  de Server. La comprobación del corpus validó 118 fuentes y 48
  documentos, con el ID de publicación vigente
  `35e3ad57a9c974b24edc7a6949fed360894b392fe19144fc286c21251e0ab1e2`.
- La suite completa de Client pasó 4 167 de 4 167 pruebas en 547
  archivos con `npm test -- --maxWorkers 8`. Duró 329,74 s.
  Recibo en `.tmp/plan125-business/vitest.log`.
- Se retiró la asignación del fixture y se cerraron las sesiones. El
  laboratorio confirmó cero asignaciones y sesiones activas antes de
  eliminar sus contenedores. Docker volvió a detenido. Se cerraron los
  navegadores de QA y las vistas previas propias.

Quedan pendientes teléfono físico y lector de pantalla instalado. El
siguiente loop es [Detalle y Resumen de Negocio, §5.1](../mvp/125-nodia-client-editorial-ui.md#51-negocios).

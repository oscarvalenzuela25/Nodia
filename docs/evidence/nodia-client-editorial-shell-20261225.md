# Nodia Client · Marco, navegación e ingreso I07–I15

Verificación local del 25 de diciembre de 2026. La rama
`codex/plan-125-client-editorial` parte de `origin/development` en
`4465f1bf3`. La referencia visual es Casos de estudio de Portafolio en
`989c8a7`. La base de comparación I01–I06 es `f027586aeab910b8f004ed4b`.
Los artefactos probados son ON `f3d720cc06db98092ede74c1` y OFF
`4215133e659aa5b4021771de`.

## Hallazgos en la base

- En `f027586aeab910b8f004ed4b`, un cajón abierto a 390 px deja
  `document.activeElement` en `BODY` al cruzar a 1200 px. Al volver a
  móvil reaparece el cajón. `BaseLayout` conserva `mobileOpen` mientras
  Sidenav cambia de variante, y el botón que abrió la capa queda oculto.
- Ante una lectura HTTP 503 en Inicio, **Reintentar conexión** recupera
  el contexto y retira el aviso. El foco acaba en `BODY` porque se retira
  el botón que inició la recuperación. Resultados en
  `.tmp/plan125-shell-baseline.log`.
- El reintento de sesión tras un HTTP 503 de `/auth/me` y **Más tarde**
  en el aviso de actualización dejan el foco en `BODY` al retirar sus
  controles. Reproducción con un worker real local en
  `.tmp/plan125-shell-recovery-baseline-final.log`.
- Con **Nodia CV** seleccionado y sin pulsar Guardar, **Actualizar
  ahora** recarga la pestaña y devuelve el selector a **Nodia Teacher**.
  El observador de borradores sólo registra eventos de campos nativos;
  el selector de acceso rápido cierra su capa tras la selección y deja
  el borrador en estado React. Reproducción con dos versiones locales en
  `.tmp/plan125-shell-pwa-draft-baseline.log`.
- El menú de cuenta en escritorio alcanzaba 1279 px con una identidad
  larga. Carecía de límite de ancho propio y de quiebre de palabras. Al
  salir, el reinicio local de las cachés podía remontar la barra y mostrar
  Ingresar antes de concluir el POST de cierre. El estado transitorio
  sobrevive al remonte. El menú conserva la identidad completa a 352 px
  en escritorio y 288 px en el perfil de 320 px.
- La lista de accesos contenía botones como hijos directos de `ul` y
  todos los radios eran paradas de Tab. Un editor abierto podía persistir
  al cambiar de ruta con Atrás. A 320 px en inglés, el aviso de fallo de
  chunk se superponía 10,81 px con Inicio. El candidato usa foco itinerante,
  descarta el editor al cambiar de contexto y deja 15 px libres bajo el aviso.
- Al fallar GIS, Reintentar dejaba el foco en `BODY` y Volver a inicio
  cambiaba 34 px de posición al recuperar el SDK. En 320 × 300 px el
  título quedaba bajo la pareja pública fija. Se reservan espacio del SDK
  y cabecera, y el foco vuelve al grupo de acceso. Se eliminó el código 404
  duplicado y se corrigieron las tildes de recuperación en español.
- El primer pase de la suite completa detectó dos fallos en
  `DemoRoute.test.tsx`. La redirección de `/news` era correcta en ON y OFF,
  pero la aserción todavía buscaba el nodo de texto exacto `404` retirado
  del diseño. La prueba ahora exige el encabezado accesible de 404.

## Alcance activo y recorrido

Inicio usa el tema editorial en su contenido, Sidenav, barra y editor de
accesos móviles, loader y avisos. Login y las páginas de recuperación usan
una columna editorial común. La barra superior y la pareja pública de
idioma/modo siguen bajo el tema raíz. Las páginas de Configuraciones y
Productos conservan el perfil vigente, incluidos los portales de Ecommerce.
El acabado usa Barlow Semi Condensed para jerarquía, IBM Plex Sans para
lectura, separadores y bordes rectos como Portafolio. La navegación conserva
su retícula, las acciones táctiles y las escalas de estado.

Edge Chromium `159.0.4402.78` en Windows, preset Nodia.
Ventanas de 320, 390, 599, 600, 768, 899, 900, 1199, 1200 y 1440 px.
Entrada pública a 320 × 300 px. Reflujo a 720 px CSS (1440 píxeles
físicos emulados) con colores forzados y contorno visible de 2 px en el
cierre del cajón. Se cruzaron ES/EN y claro/oscuro en superficies
representativas. Teclado y toque de navegador, con teclado virtual simulado
mediante una reducción de 255 px de `visualViewport`.

| Fila | Resultado de QA local |
| --- | --- |
| I07 · BaseLayout | Una columna `main` y un loader interior al retrasar el chunk de Inicio. La barra superior sigue visible. Avisos alineados con el gutter a 320/600/1440 px (16/24/32 px). En escritorio el título queda a 32 px del borde de `PageContent` expandido y compacto. |
| I08 · Sidenav | Carril 64 px, expandido 272 y compacto 88. Inicio, DB y Portafolio primero. Foco con tooltip en modo compacto. Explorar grupos conserva URL. `/users`, alias con consulta y fragmento, Atrás/Adelante. Teacher y Portafolio abren otra pestaña. El destino externo de Portafolio se verificó con navegación interceptada. CTA de Ecommerce demo con radio, tipografía y medidas iguales a la base. |
| I09 · Cajón | Nombre accesible, estado expandido, cierre de 44 px, divisores de 1 px y scroll independiente. Tab y Shift+Tab quedan en la capa, Escape devuelve el foco y la navegación en la misma pestaña cierra el cajón. A 1200 px el foco pasa al botón de compactación. El cajón sigue cerrado al volver a móvil. |
| I10 · Barra superior y cuenta | Estilos y geometría de idioma, paleta y modo, menús, muestras y retorno de foco coincidieron con la base en 16 combinaciones. Teclado, persistencia y propagación Client ↔ DB verificados con builds locales en orígenes HTTPS interceptados. Idioma independiente por producto. En cuenta, identidad larga, Notificaciones, recarga, GET inicial de salud autorizado, estado Agentic desconocido y un POST de cierre. |
| I11 · Accesos móviles | Inicio fijo, cuatro posiciones y estados actual, disponible, bloqueado y vacío. Revocar un permiso conserva la referencia y bloquea el acceso. Cambiar de cuenta preserva preferencias por identidad. Reserva inferior 172→16→172 px al simular el teclado. Dock ausente a 600/1440 px y demo sin tráfico de producto. |
| I12 · Editor | Posición y cierre identificados, búsqueda, radios, ocupadas inhabilitadas y acciones Quitar y Guardar. Tab, flechas y Home/End. Vacío y `QuotaExceededError` retienen borrador y foco. El chunk se solicita por intención. Fallo y reintento completan dos solicitudes en el mismo documento. Cambiar ruta, tamaño o cuenta descarta la apertura anterior. |
| I13 · Login | GIS simulado, altura fija y foco recuperable al fallar el script. Cambio ES→EN durante intercambio mantiene Google y Volver inactivos, con un POST y un SDK por idioma. Con Server local, `/users` devuelve GET 200 tras el retorno autorizado. `/login` con sesión vuelve a `/`. Logout real 204. En OFF sin client ID, el guard va a Login, que muestra el aviso y emite cero solicitudes GIS. |
| I14 · Entrada pública y límites | Login, Mantenimiento y 404 comparten eje. La pareja pública conserva tamaño y posición con tolerancia menor a 1 px. Ruta desconocida y `/404` muestran un solo código. Se inyectaron fallos en el chunk de Login y bajo el límite de aplicación. Recuperación con Tab, Shift+Tab y Enter, mensaje genérico y tema activo en la variante autónoma. |
| I15 · Avisos y copia offline | Sesión y autorización con HTTP 503 controlado, reintento fallido y recuperado, desconexión y regreso. Foco vuelve al reintento cuando sigue disponible y a `PageContent` al recuperar. Worker real local en dos pestañas del mismo origen. Borrador intacto, abrir versión en pestaña nueva, aplazar con foco recuperado, aplicar en otra pestaña y reintentar offline conservando consulta y fragmento. Una copia sintética guardada con el almacén de Teacher abrió desde el fallback sin red ni llamadas API. |

Se usó una cuenta `super_admin` activa en Nodia Server local `4465f1bf3`,
con Postgres y Redis desechables. Se interceptó el SDK de Google para el
fixture. Los permisos, errores, cuentas alternas y el estado de IA se
ejercitaron con fixtures en contextos distintos. Se verificaron roles, nombres
y estados en el árbol de accesibilidad del navegador. Queda fuera la
validación en móvil físico, lector de pantalla, Google externo e inferencia.
Tras el logout, Postgres confirmó cero sesiones vigentes. Se eliminaron los
procesos y almacenes de ese laboratorio.

## Evidencia reproducible

- Geometría, estilos de barra y loader en `.tmp/plan125-shell-layout-qa.log`.
  Persistencia y cruce Client ↔ DB en `.tmp/plan125-shell-preferences.log`.
  Reflujo, colores forzados y salida a Ecommerce en `.tmp/plan125-shell-reflow.log`.
- Navegación y cuenta en `.tmp/plan125-shell-navigation/qa-final.txt`.
  Dock, teclado y reintento de chunk en
  `.tmp/plan125-shell-mobile/candidate-final-release.log` y `chunk-exact-release.log`.
- Server, entrada pública y recuperación en `.tmp/plan125-shell-public/receipt.md`.
  Avisos, worker y lector en `.tmp/plan125-shell-recovery-qa.log`,
  `.tmp/plan125-shell-pwa-qa.log` y `.tmp/plan125-shell-study-copy.log`.
- Capturas de base y candidato en `output/playwright/plan125-shell/`,
  `output/playwright/plan125-shell-navigation/`,
  `output/playwright/plan125-shell-mobile/` y
  `output/playwright/plan125-shell-public/`.

## Rendimiento local

Tres pasadas en frío por build y perfil, en demo, sin extensiones,
limitación de red o CPU, ni service worker. Tiempo de bloqueo (TBT)
medido entre FCP y disponibilidad del acceso rápido y sus fuentes.
El retorno cálido completa la ida a una vista previa y la vuelta por
historial. Transferencia total del navegador, con cero solicitudes externas.

| Ancho | FCP, ms | LCP, ms | TBT, ms | CLS | Retorno, ms | Bytes | Solicitudes | Fuentes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 390 px | 364 → 392 | 512 → 536 | 16 → 34 | <0,001 en ambos | 47,5 → 61,6 | 2.382.008 → 2.371.785 | 23 → 21 | 5 → 4 |
| 1440 px | 368 → 416 | 588 → 596 | 37 → 58 | <0,001 en ambos | 67,9 → 70,8 | 2.373.868 → 2.378.145 | 23 → 22 | 5 → 5 |

Las medianas de FCP, LCP, TBT y CLS se mantienen dentro de los límites
del Plan 37 en loopback. Se conserva el resultado bruto en
`.tmp/plan125-shell-perf.log`. Son medidas locales del navegador.

La primera apertura del selector inmediatamente tras arrancar en
escritorio pasó de 25,1 a 66,7 ms. Una repetición en frío dio 21 a
58 ms. Tres comparaciones alternando el orden aislaron el aumento entre
el evento y el fotograma con la lista, con menos de 1 ms de espera
antes del manejador. La reapertura pasó de 7,3 a 7,7 ms. Tras dejar
estabilizar el primer render durante 350 ms, la primera apertura pasó de
43,5 a 46,4 ms bajo carga de pruebas. Se conserva el coste de primer
render como observación local. Registros en
`.tmp/plan125-shell-perf-repeat.log`, `plan125-shell-perf-popup.log` y
`plan125-shell-perf-popup-settled.log`.

## Artefactos

| Perfil | SHA-256 de `index.html` |
| --- | --- |
| ON | `c0651c1ce637eed16aab75b75939454d1f416e0712be7079ba3a7e3dbb83bb4e` |
| OFF | `ff0cda1cd5929665888f038e83660e26898494cbc524833dcd6b81d010c0c1fd` |

La compilación con Node `24.22.2`, versión de CI, reprodujo los
identificadores PWA y los SHA-256 del HTML y del worker de ambos artefactos.
Pasaron `npm ci --install-links --prefer-offline`, tipos y ESLint de Client
con `--ignore-pattern '.tmp/**'` para excluir fixtures locales previos.
El control focal con Node de CI pasó 207 pruebas de 20 archivos,
incluidos los dos casos de redirección de Noticias. La suite completa
con Node de CI pasó 4.114 pruebas de 545 archivos en 258,88 s.
Registro en `.tmp/plan125-shell-tests-final.log`. La comprobación del
corpus de conocimiento procesó 118 fuentes y 48 documentos.

## Continuidad

Sigue C0–C1 de Configuraciones, patrón de catálogo, Usuarios y sus editores.
Ecommerce permanece aplazado. [Checklist del Plan 125](../mvp/125-nodia-client-editorial-ui.md#63-registro-y-checklist).

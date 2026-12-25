# Errores y prevención en Nodia

Registrar cada fallo antes de corregirlo. Incluir el mensaje exacto o
el resultado observable, ramas o versión, causa verificada y alcance.
Anotar después la corrección, la prueba que demuestra el resultado y
la regla que evita repetirlo. Enlazar recibos o ejecuciones concretas.
Usar datos sintéticos y omitir credenciales, sesiones y datos de clientes.

## DB-UI-01 · La etiqueta del campo se cruza con el anillo de foco

- **Detectado en QA local del 2026-12-24, base `3b7092682`.** Al enfocar
  «Buscar diagramas», el trazo exterior pasa por el texto de la etiqueta.
  Al salir del campo vacío, la etiqueta sigue montada y pierde énfasis.
- **Causa verificada.** `EditorialTextField` mantiene la etiqueta flotante
  y la muesca de MUI. El anillo exterior de 2 px ignora esa muesca y
  cruza la etiqueta transparente. Sin foco, el color vuelve al texto
  secundario de MUI.
- **Corrección.** Dibujar el foco con el borde de 2 px de la propia
  muesca y usar el color de texto principal en la etiqueta en reposo.
- **Prevención.** Comprobar que un campo vacío conserva la etiqueta y
  que el borde distingue foco y reposo. La prueba de `editorialTheme`
  recorre ambos estados y el QA visual los coteja en claro y oscuro.
  [QA de DB](docs/QA/nodiaDB.md#regresión-editorial).

## REL-012 · La prueba de LinkedIn asumía un prefijo de API fijo

- **Detectado el 2026-12-18.** La CI de producción V1 en `3f55e6d7f`
  esperaba `/api/v1/nodia-cv/profiles/…/linkedin-content` en el mock de
  Axios. Recibió `/nodia-cv/profiles/…/linkedin-content` y no activó el CD.
  [Integración fallida](https://github.com/oscarvalenzuela25/Nodia/actions/runs/50233027141/job/154927865463).
- **Causa verificada.** `apiPath` deja una ruta relativa al prefijo
  cuando `VITE_API_URL` ya termina en `/api/v1`. La prueba fijó la forma
  que corresponde a una base sin prefijo. El conflicto afecta la
  aserción del mock, con el mismo destino HTTP en ambas configuraciones.
- **Corrección.** La prueba de recuperación de guardado cubre ambas
  formas de URL base y comprueba el `PUT` y la lectura posterior con la
  misma sesión. La corrida focalizada de V1 reprodujo primero el fallo
  con una base prefijada y luego pasó las 13 pruebas.
- **Prevención.** Los tests de transporte deben comprobar ambas formas
  cuando fijan el prefijo o derivar la ruta de la configuración del
  test cuando su propósito es comprobar otra garantía. Antes de
  promover Client, reproducir la forma de la configuración pública que
  afecte al flujo, con valores sintéticos y sin credenciales.

## REL-013 · La siguiente entrega ya estaba integrada cuando falló la anterior

- **Detectado el 2026-12-18.** La V2 estaba en `development` tras el
  [PR #256](https://github.com/oscarvalenzuela25/Nodia/pull/256)
  cuando la CI de producción detuvo la V1. Una nueva promoción desde
  ese estado habría incluido V2 en la primera entrega.
- **Corrección.** Revertir la integración V2 en `development` y corregir
  sólo la prueba del corte V1. Conservar la rama de V2 y su evidencia
  para la promoción posterior.
  [PR #258](https://github.com/oscarvalenzuela25/Nodia/pull/258).
- **Regla preventiva.** En entregas separadas, la CI puede validar la
  siguiente rama en paralelo. Integrar la siguiente a `development`
  después del recibo de publicación y el smoke del corte anterior.

## REL-014 · La salida de LinkedIn aceptada incluía marcadores internos

- **Detectado el 2026-12-18.** Acerca de EN de Luna quedó `ready` con
  marcadores como `[fact-1]` en el texto para copiar. La prueba ES
  devolvió `generation_invalid_output`; el recibo confirmó el cierre
  y la causa concreta del rechazo quedó indeterminada.
- **Causa verificada de los marcadores.** El contrato pedía IDs de
  evidencia, pero el flujo aceptaba esos identificadores dentro de
  `value`. La validación del objeto no comprobaba el texto para copiar.
- **Corrección y prevención.** Fijar el idioma y la forma del objeto
  en el prompt. Reservar los IDs internos para sus metadatos y comprobar
  el texto que recibe el usuario en su idioma, además del estado del
  recibo y su cierre. Verificar la limpieza con un caso que incluya los
  marcadores observados.
  [QA real de la corrección](docs/evidence/nodia-cv-linkedin-v2-real-20261218.md#qa-real-de-la-corrección).

## REL-015 · Codex no inicializó SQLite con el disco raíz del laboratorio lleno

- **Detectado el 2026-12-18.** Codex devolvió `SQLITE_FULL` antes de
  admitir una generación. El perfil ya estaba en el volumen de QA
  y `/tmp` y `/var/tmp` seguían en el disco raíz sin bloques
  disponibles.
- **Corrección verificada.** Los servicios de QA usaron directorios
  temporales del volumen aislado y confirmaron la sesión y la
  elegibilidad del modelo. El ensayo de entrega también comprobó las
  dependencias del worker contra el lock al reutilizar la VM histórica.
- **Regla preventiva.** Verificar el espacio del perfil y de los
  directorios temporales visibles al proceso. Verificar las
  dependencias del candidato antes de iniciar sus servicios en un
  laboratorio reutilizado. Conservar el aislamiento de credenciales
  y retirar los recursos de la ronda.
  [Reanudación de OpenAI Agentic](docs/evidence/nodia-cv-linkedin-v2-real-20261218.md#reanudación-de-openai-agentic).

## REL-001 · Historiales divergentes al promover a producción

- **Detectado el 2026-12-13.** `development` en `5deecdaa4` y
  `master` en `b81eddaf2`. La simulación `git merge-tree --write-tree`
  devolvió código `1` y 188 archivos en conflicto.
- **Causa confirmada.** Las ramas tenían 81 y 132 commits exclusivos,
  respectivamente. Su ancestro común era `4ff848bfb`. La línea de
  producción había recibido promociones directas con historial propio.
- **Corrección.** Reconciliar el `master` exacto en una rama desde
  `development`, validar los contratos de ambos lados e integrar por
  PR a `development`. Añadir a CI la validación de origen para los
  PR dirigidos a `master`. La prueba de la condición aceptó
  `development` del repositorio y rechazó una rama de trabajo y un fork.
- **Regla preventiva.** Simular el merge antes de abrir la promoción.
  Resolver divergencias en `development` y conservar el historial con
  un merge commit. La CI debe acreditar la revisión que se va a fusionar.

## REL-002 · Configuración de npm dentro de un artefacto publicable

- **Diagnóstico previo.** `development` seguía versionando
  `nodia-client/.npmrc` y `nodia-db/.npmrc` para instalar preferencias
  compartidas. El control del archivo de fuentes rechaza esos archivos
  con `source_credentials_file_denied`. El commit `8158e6eca` corrigió
  el caso en la línea de producción.
- **Corrección.** Usar `npm ci --install-links` en los consumidores
  y conservar la prueba que busca archivos `.npmrc` versionados.
- **Regla preventiva.** Pasar las opciones públicas del instalador como
  argumentos. Verificar el árbol de fuentes y el paquete sellado en CI.

## REL-003 · Inventario de systemd al reconciliar verificadores

- **Diagnóstico previo.** El verificador de `development` incorporó
  el pin exacto de Ecommerce. El de `master` ya validaba las extensiones
  de Nodia CV instaladas. Elegir íntegro cualquiera de los dos lados
  deja fuera una extensión registrada. El rechazo observado para
  Ecommerce fue `installed_service_changed_or_overridden`.
  [Primer intento de CI](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49037381778/attempts/1).
- **Corrección.** Conservar ambos contratos de inventario, sus huellas y
  las pruebas sobre permisos, bytes e identidad del servicio.
- **Regla preventiva.** Probar las extensiones por separado y juntas al
  modificar la admisión del VPS. El operador histórico tiene huellas
  propias. Una reconciliación de código conserva la evidencia de la
  intervención original. La suite Linux verificó 277 casos, incluido
  el inventario con Ecommerce y Nodia CV simultáneamente.

## REL-004 · Promoción con un runtime de Gemini sin acreditación

- **Diagnóstico previo.** El árbol Git de `nodia-gemini-microservice`
  de la promoción es `2997d06be8c116be445daa831875e5c8728fd5cc`.
  En `master` y en el origen de la adopción productiva de Nodia CV es
  `39aee4bccd178dbf1403460763eec5a1b2024ab8`.
- **Causa confirmada.** `development` integra el candidato de chat por
  SDK. CD exige que la atestación de Gemini corresponda al árbol
  exacto y que su prueba SDK corresponda a la imagen activa. Un árbol
  distinto produce `unmanaged_runtime_change_requires_coordinated_rollout`.
  Ejecutar localmente el selector de CD sobre la reconciliación
  `7c17446e2` con la atestación del último CD exitoso reprodujo ese
  rechazo. Con `master` como control, el selector aceptó la línea
  base. [Último CD confirmado](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49056748640).
  El [Plan 119](docs/mvp/119-gemini-agentic-tool-calling-plan.md#4-entregas-y-primer-pendiente)
  conserva la calificación y adopción pendientes.
- **Resolución pendiente.** Acreditar el runtime exacto y su
  compatibilidad en el flujo coordinado, o acordar una promoción que
  preserve el árbol ya acreditado. CI de aplicación por sí sola
  no autoriza esa adopción.
- **Regla preventiva.** Antes de fusionar una promoción, comparar sus
  árboles de runtime con los recibos de producción. Exigir la
  atestación exacta para todo runtime que cambia.

## REL-005 · Pruebas de Server sin políticas generadas

- **Detectado antes de corregir.** En un worktree limpio, Vitest
  devolvió `Cannot find module '../nodia-ai-runtime/config/runtime-policy.json'`
  y `ENOENT` para `nodia-ai-tools/config/common-schema.json`.
- **Causa y solución.** Las pruebas se ejecutaron antes de generar los
  assets que consume Server. Usar el build normal o `npm run prepare:chat`
  para preparar el entorno de esas pruebas. Tras el build aprobaron 834
  pruebas unitarias en el ensayo focalizado, con una omitida.
- **Regla preventiva.** Ejecutar la preparación en worktrees limpios
  antes de correr suites que lean esos assets. Mantener los archivos
  generados fuera de Git.

## REL-006 · Plazo agotado en OCR conversacional de Gemini

- **Diagnóstico.** El flujo de facturas mostró `nodia_ai:outcome_unknown`
  en dos etapas distintas. En planificación, el plazo venció después
  de consultar proveedores y antes de registrar la solicitud de
  extracción. En PDF, el planificador llegó a cerrar con ACK y la
  extracción venció después de que el proveedor abriera la respuesta
  HTTP 200 y enviara datos parciales. Un control sin streaming hacia
  el proveedor agotó el mismo plazo antes de recibir cabeceras.
- **Corrección verificada.** El [PR #226](https://github.com/oscarvalenzuela25/Nodia/pull/226)
  resuelve en Server el nombre explícito dentro del negocio y fija la
  identidad para la extracción. El ensayo real completó la planificación
  y el OCR de PNG en Carbon, Agentic y Medio. La extracción de PDF
  sigue pendiente. [Recibos de laboratorio](docs/evidence/gemini-runtime-pr225-validation-20261213.md).
- **Regla preventiva.** Registrar por separado los permisos, los
  terminales y los ACK de planificación y extracción. Validar cada
  formato original con un borrador y valores cotejados. Después de
  un timeout posterior al despacho, conciliar el intento y conservar
  el resultado remoto desconocido sin reenviar.

## REL-007 · Notificación de React Query después de finalizar la prueba

- **Diagnóstico previo.** La CI del PR #227 reportó
  `ReferenceError: window is not defined` en
  `AgenticLoginModal.test.tsx`. Las 4.001 pruebas de Client
  pasaron. Vitest rechazó la ejecución por una excepción no capturada
  en el temporizador de `notifyManager` que llamó a React sin DOM.
  [Log del primer intento](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49160630699/job/151228645404).
- **Corrección.** La suite usa un `QueryClient` por caso y limita
  sus notificaciones a microtareas mientras está montada. Desmonta
  la interfaz, cancela las lecturas, limpia sus cachés y restaura el
  planificador. Los dos cambios de estado controlados por la prueba
  esperan a React mediante `act`.
- **Regla preventiva.** Cerrar consultas, suscripciones y cachés de
  prueba dentro del ciclo de vida del DOM. Mantener activada la
  detección de excepciones no capturadas.

## REL-008 · Renovación del recibo SDK de Gemini

- **Diagnóstico previo.** El recibo CV del árbol `39aee4bc` quedó
  desactualizado tras reiniciar el mismo contenedor. El verificador
  devolvió `gemini_cv_attestation_generation_changed`. La imagen,
  la época OAuth, el ID del contenedor y las cuatro huellas de
  material coincidían con el recibo. El comando de primera instalación
  rechazaba reutilizar un perfil, helper o recibo existente.
- **Corrección.** El operador incorpora `renew-cv` para comprobar el
  recibo previo por SHA-256 y renovar la imagen con el perfil existente.
  La validación del candidato ocurre antes de restaurar el tráfico.
  Si falla el cambio y ambas identidades siguen verificables, se
  conserva el candidato y se acredita la generación restaurada.
- **Regla preventiva.** Antes de promover un árbol Gemini, cotejar
  sus recibos con la generación actual. Una renovación exige volver
  a observar esa generación y preservar el perfil y la evidencia
  previa. Validar el estado otra vez con el bloqueo de despliegue
  antes de cambiar la imagen.

## REL-009 · CORS del portal de autenticación

- **Detectado el 2026-12-14.** Con el release `3174db6ad`, el API
  respondió 204 al preflight de login y refresh desde
  `https://nodia-tools.cv` sin `Access-Control-Allow-Origin`. Las mismas
  peticiones desde `https://nodia-1ge.pages.dev` recibieron el encabezado.
- **Causa confirmada.** El API activo sólo reconocía el origen de Pages
  entre los dos portales. El despliegue de la aplicación conserva la
  configuración del VPS. El origen del editor DB queda fuera de auth.
- **Corrección preparada.** El aprovisionamiento acepta una lista de
  orígenes HTTPS exactos y conserva los defaults históricos con un solo
  origen. Siete pruebas de configuración y tres del verificador externo
  pasaron localmente. CI ejecuta ambas suites. Queda pendiente aplicar
  el valor en el VPS y verificar la sesión desde el portal.
- **Regla preventiva.** Antes de cerrar el alta de un portal, probar
  preflight y refresh anónimo con CORS exacto para cada origen de
  autenticación. Comprobar también el rechazo de un origen externo.
  [Procedimiento](ops/production/README.md#origen-del-login-del-portal).

## REL-010 · Nodia DB quedó rezagado después de una CI verde

- **Detectado el 2026-12-14.** La CI del commit `3174db6ad` produjo el
  artefacto de Nodia DB. El dominio público seguía en `b81eddaf2`. La
  publicación manual de [49407269637](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49407269637)
  llevó el marcador público a `3174db6ad`.
- **Causa confirmada.** El flujo de DB sólo se disparaba automáticamente
  en desarrollo. Además, el filtro de CI comparaba el push anterior.
  Si una nueva revisión sin cambios de DB reemplazaba al candidato
  pendiente, el candidato anterior quedaba obsoleto.
- **Corrección.** Un disparador independiente valida la CI exitosa de
  master y envía sólo el candidato vigente a Pages. CI compara los
  cambios con el marcador público para recuperar candidatos rezagados.
  Las pruebas cubren el push posterior de documentación, los candidatos
  obsoletos y el dominio canónico con un marcador atrasado. El smoke
  HTTPS cotejó 53 archivos del build público `3174db6ad`.
- **Regla preventiva.** Comparar con lo publicado antes de omitir un
  candidato de producción. Acreditar la entrega en el dominio público
  con los bytes del artefacto exacto.
  [Procedimiento](ops/ci/nodia-db/README.md#operación).

## REL-011 · El laboratorio de inventario no podía iniciar Facturas

- **Detectado el 2026-12-16.** [CI del PR #251](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49955760942/job/153978946194)
  falló en `business-ecommerce-inventory.integration.mjs` para `d79230057`
  con `UnknownDependenciesException` al resolver `InvoiceOcrDraftsUseCase`
  en el índice 4 del constructor de `SaveCashInvoiceUseCase`.
- **Causa confirmada.** El laboratorio registra el caso de uso compilado sin
  importar `InvoiceModule`. Su lista explícita de proveedores no incluía la
  dependencia introducida por los borradores manuales.
- **Corrección verificada.** El laboratorio registra el proveedor real de
  borradores. Pasó la integración de inventario contra PostgreSQL 16 aislado,
  incluida la confirmación OCR histórica y sus garantías de stock.
- **Regla preventiva.** Al cambiar la dependencia de un caso de uso, buscar
  dónde se registra de forma explícita y ejecutar el arranque de esos
  laboratorios con las clases compiladas.

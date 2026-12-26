# Nodia Client · Proveedores de IA C5

Base C0–C4 `ee65a0c74827fd7446600627` sobre `4465f1bf3`. Se mantiene el
patrón editorial de Portafolio `989c8a7` aplicado en Ajustes de Client.

## Referencia Codex

Codex CLI local `0.173.0` expone `--model <MODEL>`. Sus esquemas de
app-server separan `model/list`, cuyo modelo incluye ID, nombre y esfuerzos
compatibles, de `turn/start`, que admite `model` y `effort` explícitos.
La consulta de referencia generó localmente los esquemas y leyó la ayuda.
No abrió sesión ni ejecutó una tarea. Evidencia en `.tmp/plan125-c5-reference/`.

Nodia permite elegir primero desde un catálogo compatible y conserva el
ID exacto. Añade el contexto de conexión, canal y propósito, incluidos
principal y OCR. La configuración de catálogo, una sesión observada,
una credencial guardada y una inferencia acreditada son estados distintos.

## Hallazgos en la base

- En 390 y 1440 px, «Abrir conexión 902» abrió «Instancia Operaciones»
  (901) en una fixture con dos conexiones OpenAI. `AlertBanner` enviaba
  la familia y la página buscaba la primera coincidencia por `key`.
  Ver `.tmp/plan125-c5-baseline.log`. En el detalle se comprobó también
  que un aviso de la instancia 902 aparecía al abrir la 901.
- En 320, 390, 600 y 1440 px el encabezado de base usa DM Sans y la
  acción principal conserva radio de 16 px. El marco interior desplaza
  su inicio respecto del gutter editorial. Capturas de base en
  `output/playwright/plan125-c5/`.
- La tarjeta convertía un conteo de claves ausente en cero mediante
  `apiKeysCount ?? 0`, aunque el contrato distingue desconocido y cero.
- El formulario usa el estado de lectura del catálogo para bloquear
  Cancelar, Escape y el cierre. Esa espera todavía no ha escrito datos.
- En detalle, el botón de sincronización deshabilitado carecía de una
  relación accesible con el motivo. Una preferencia OCR ausente del
  catálogo podía convertirse en `null` al guardar. Evidencia en
  `.tmp/plan125-c5-models/`.
- En el flujo de claves, un 409 sintético que reflejó el valor enviado
  podía reproducirlo en el toast. El ensayo sólo registró si apareció.
  La tabla tampoco ofrecía un punto de tabulación para su scroll, y la
  confirmación no enfocaba Cancelar. Ver `.tmp/plan125-c5-keys/`.
- El panel Codex ocultaba una ventana que tenía uso desconocido y
  conservaba el cero conocido. En Gemini, el enlace oficial medía menos
  de 44 px de alto a 390 px. Ver `.tmp/plan125-c5-agentic/`.

Durante la integración, ESLint detectó `react-hooks/refs` en el formulario
de conexión. El callback que bloquea el doble envío se entregaba a
`handleSubmit` al renderizar. La composición de RHF se invoca desde el
evento de envío. Se conservaron las guardas de cierre y doble escritura.

En la captura inglesa de escritorio, un registro sin modelo mostraba
«Sin asignar» porque faltaba `status_not_configured` en ambos idiomas.
El aviso «No key selected» tomaba el naranja de advertencia sobre fondo
claro. Se añadió la traducción y se usó texto secundario del preset para
el aviso, que conserva su significado explícito.

Se reprodujo también la pérdida de foco al terminar una reconsulta de
modelos vacía o salir después de guardar, y al cancelar exitosamente la
sesión Codex. Gemini podía mover el foco del campo protegido al diálogo
durante el sondeo. Se devuelve el foco sólo si continúa en el flujo y
se respeta otro control que el usuario haya elegido. Registros en
`.tmp/plan125-c5-models/` y `.tmp/plan125-c5-agentic/`.

## Contratos y herramientas del laboratorio

- Server compilado `4465f1bf3`. AI-28 pasó 32 comprobaciones HTTP con
  PostgreSQL desechable, incluidas actividad, reasignación de la conexión
  predeterminada, último activo, reactivación y escrituras concurrentes.
  Las operaciones administrativas ejercidas dejaron intacto el contador
  de inferencias. `.tmp/plan125-c5-server-configuration.log`.
- La prueba de credenciales pasó cifrado, rollback por duplicado, selección
  exclusiva concurrente, baja y recuperación de la clave activa única.
  La carga de todas las entidades de la suite original chocó con la FK de
  `product_images` al sincronizar el esquema. Se repitieron sus mismas
  comprobaciones en un checkout temporal con el esquema reducido a tablas
  de IA y sus dependencias de autorización. Producción y la suite
  versionada conservan sus configuraciones. Evidencia en
  `.tmp/plan125-c5-server-keys.log` y `.tmp/plan125-c5-server-keys-scoped.log`.
- Al iniciar el primer `npm ci`, `rmdir` devolvió `ENOTEMPTY` sobre
  `.vitest-cache` con una ejecución focal aún abierta. Tras cerrar los
  procesos de prueba se repitió la instalación con el mismo lockfile.

El laboratorio no dispone de conexiones reales de QA con credenciales y
presupuesto para inferencia. PROV-06, PROV-07 y PROV-09 reales quedan
pendientes por selección. Las sesiones, los catálogos y los rechazos de
Client se ejercen mediante fixtures. La matriz distingue la configuración
guardada, la elección explícita y los escenarios de ejecución pendientes.

## Artefactos y QA del compilado

| Build | Versión PWA | SHA-256 de `index.html` |
| --- | --- | --- |
| Demo ON | `2799844d6b3383aaf8f3f28e` | `700b29f4f7a7796d34e221f6f843c6fceb44ded568e5c7ad942122c55acc0931` |
| Demo OFF | `f3389afd9bd7a75140288b4a` | `6adccf2ab336c2da6e7f89f770e8c2967113f1a244bfbe1c5f5f237ff9738dc4` |

Windows y Edge Chromium `159.0.4402.78` a 320, 390, 599, 600, 768, 899,
900, 1199, 1200 y 1440 px, con móvil emulado, preset Nodia, ES y EN y
modo claro y oscuro. Sesiones y proveedores sintéticos en el navegador.

| Caso | Resultado | Evidencia local |
| --- | --- | --- |
| General y conexiones | Diez anchos sin desborde del documento. Título en Barlow Semi Condensed, acciones de 44 px y radio 0. Dos conexiones de la misma familia conservan IDs. El aviso 902 abre la instancia 902. El rechazo retiene valores y Cancelar devuelve el foco. Cero real y recuento desconocido se muestran por separado. Pasaron desactivación, reasignación, ausencia de candidata, reactivación y recarga. | `.tmp/plan125-c5-overview-final.log`, `output/playwright/plan125-c5/` |
| Credenciales | Cuatro perfiles. Alta, selección, baja y reintentos con dos instancias. Las filas y borradores conservan identidad y foco al cruzar el breakpoint. Tras recargar se ven etiqueta, máscara y estado. Las capturas y la bitácora omiten los secretos. | `.tmp/plan125-c5-keys/exact.log`, `output/playwright/plan125-c5-keys/` |
| Sesiones Agentic | Codex distingue 0, cuota desconocida, restricción, ocupado y runtime ausente. Un fallo de consulta admite reintento y la confirmación vuelve al disparador. Gemini conserva código protegido y foco durante sondeo, fallo y reintento. La desconexión incierta se reconcilió por GET tras un solo POST. | `.tmp/plan125-c5-agentic/receipt.md`, `output/playwright/plan125-c5-agentic/` |
| Detalle y modelos | 390 oscuro y 1440 claro. Tabs y motivo de sincronización accesibles. Estados inicial, inválido, vacío y error mantienen una salida con teclado. Filtros/selección separan principal, OCR y esfuerzo. Se resuelve la selección histórica ausente explícitamente. El rechazo conserva borrador, la confirmación vuelve a Sincronizar y la reapertura conserva la selección de esa instancia. | `.tmp/plan125-c5-models/`, `output/playwright/plan125-c5-models/` |
| Mismo modelo en el selector de producto | El catálogo Gemini del fixture agrupó Medium y High y guardó `new-qa-family-medium` con `medium` únicamente en Agentic de la 901. En NodiaAI, el selector cargó el modelo configurado y permitió elegir `c5-synthetic-new` y `medium` por primera vez en la 902/Agentic. Cada perfil guardó una sola selección explícita, la conservó tras recargar y registró cero despachos. | `.tmp/plan125-c5-models/qa-agentic-final.log`, `.tmp/plan125-c5-consumer-final.log` |
| Alcance y visitante | La barra superior conserva estilos y geometría. Volver al build C4 preserva modo, URL, consulta y fragmento. Un ID inexistente conserva su ruta y ofrece Volver. Con colores forzados, el selector cabe en 720 × 450 px y Escape devuelve el foco. Demo ON conserva consulta y fragmento del alias. OFF abre Login. Cero lecturas privadas como visitante. | `.tmp/plan125-c5-scope-final.log` |

El teléfono físico y el lector de pantalla instalado quedan pendientes.
La comprobación local incluyó teclado, toque emulado y árbol de accesibilidad.

## Casos y selección efectiva

| Caso | Selección y alcance observado |
| --- | --- |
| PROV-DEMO-01 | Visitante en el alias y la ruta canónica. El acceso continúa por Login y hay cero lecturas privadas. |
| PROV-01 y PROV-05 | Instancias sintéticas 901, 902 y 903 de la vista General. Actividad, preferencia y estado observado mantienen identidad. Se distinguieron cero, ausencia y desconocido con el indicador superior protegido. |
| PROV-02 y PROV-08 | Fixture 901/API key con `single-synthetic-model` recién descubierto. Fixture 901/Gemini Agentic con `new-qa-family-medium` y `medium`. NodiaAI leyó y guardó una vez `902/agentic/c5-synthetic-new/medium`. Las preferencias históricas ausentes exigieron resolución y los controles sólo habilitaron esfuerzos observados. |
| PROV-03 | Dos instancias del navegador, con credenciales ficticias. Alta, máscara, selección, error, reintento y revocación. La prueba transaccional aislada verificó el almacenamiento cifrado y la selección exclusiva. |
| PROV-04 | Codex y Gemini Agentic con transportes simulados. Estados y recuperación de cancelación y desconexión. El código protegido queda fuera de la evidencia. |
| PROV-06, PROV-07 y PROV-09 | Pendientes en entorno con conexión autenticada y presupuesto de QA por modelo, modo y propósito. La prueba de NodiaAI hizo cero despachos. |

Las guías locales `tabs`, `responsive-table` y `accessible-error-announcement`
se aplicaron a nombres accesibles de pestañas y paneles, scroll con teclado y
errores de credencial asociados al campo después de enviar.

## Rendimiento

Medianas de tres pasadas secuenciales por build y ancho, con perfil limpio,
fixtures equivalentes y servidor estático sin compresión. Se midieron carga
fría, apertura de Añadir por teclado y recarga cálida. Cada celda muestra
base C4 / candidato. Cero peticiones a terceros.

| Ancho | FCP ms | LCP ms | TBT ms | CLS | Abrir editor ms | Recarga ms | Bytes | Peticiones · fuentes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 390 px | 212 / 220 | 644 / 648 | 14 / 15 | 0 / 0,016 | 55,3 / 56,9 | 944 / 929 | 2 562 385 / 2 642 793 | 46 · 3 / 49 · 5 |
| 1440 px | 216 / 224 | 676 / 744 | 14 / 14 | 0 / 0 | 55,8 / 58,6 | 925 / 939 | 2 568 745 / 2 649 153 | 47 · 4 / 50 · 6 |

El candidato cumple los umbrales locales de FCP, LCP, TBT y CLS. Transfirió
80 408 bytes adicionales por perfil, incluidos 69 296 bytes de fuentes.
Las medidas se limitan al laboratorio, sin puntuación Lighthouse ni INP de
campo. Datos crudos en `.tmp/plan125-c5-perf-final.log`.

## Pruebas técnicas y cierre

- `npm ci --install-links --prefer-offline` instaló 500 paquetes. Con Node
  24.22.2 pasaron TypeScript, el lint completo y los dos builds. Vite
  mantuvo el aviso preexistente de chunks superiores a 500 kB.
- La suite general pasó 4 156 de 4 157 pruebas en 545 de 546 archivos. El
  caso «Contactos de Envases Modernos» agotó la espera de 5 s en
  `ProvidersTab.test.tsx`, igual que en C4. Al repetir esa suite en
  aislamiento pasaron 16 de 16 con el mismo código y timeout.
  `.tmp/plan125-c5-vitest.log` y `.tmp/plan125-c5-providers-recheck.log`.
- Las pruebas dirigidas acreditaron 12 casos de claves, 30 de sesiones,
  71 de detalle y modelos y 22 de selección en NodiaAI. El corpus validó
  118 fuentes y 48 documentos. ID calculado del corpus con la documentación
  actual `35e3ad57a9c974b24edc7a6949fed360894b392fe19144fc286c21251e0ab1e2`.
- Se cerraron las sesiones Playwright y se retiraron las bases y servidores
  de prueba. Docker Desktop volvió a su estado detenido.

C5 editorial queda verificado en local. La matriz de inferencia real queda
pendiente de conexiones y presupuesto de QA por selección. Sigue C6,
Notificaciones.

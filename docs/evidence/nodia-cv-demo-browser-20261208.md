# Nodia CV en demo — QA del 2026-12-08

Rama `codex/nodia-cv-demo` desde `development` `7d3be2501`.
Build de producción de Client con `VITE_DEMO_MODE=true`, Node
24.22.2 y versión PWA `014afc28cf0ae2ff30b92c5f`. La prueba usó el
navegador integrado de ChatGPT en un origen descartable de loopback,
sin sesión y con un perfil sintético.
[Plan de Nodia CV](../mvp/113-nodia-cv-implementation-plan.md#31-cv-general-en-modo-demo--2026-12-08) ·
[Casos de QA](../QA/nodiaCV.md#casos).

| Alcance | Observación |
| --- | --- |
| Perfil y biblioteca | El listado inició vacío. Se creó un perfil sintético con resumen y una experiencia. El selector lo recuperó tras recargar. |
| Preparación y visor | Se preparó el CV general en Profesional y español. El visor mostró la página A4 y el texto extraído incluyó nombre, correo de prueba, resumen, empresa, cargo y responsabilidad. |
| Persistencia exacta | Se descargó el PDF revisado, se guardó la versión 1, se recargó el sitio y se descargó la versión reabierta desde CV guardados. Ambas descargas pesaron 25.641 bytes y su SHA-256 fue `d15d06971b5677f7701ba02a1601d52448b12e66f096818e38549e97570b3393`. |
| Historial independiente | Después de cambiar el resumen del perfil, la versión guardada conservó el texto original. |
| Bloqueo de IA | Tab enfocó **CV para oferta** y mostró el tooltip **Inicia sesión para generar un CV con IA**. Enter conservó **CV general** seleccionado. El enlace independiente abrió `/login`. |
| Acceso móvil | En un viewport de 390 × 844, el selector de sección y el aviso de IA siguieron accesibles por teclado. Anchos de contenido y cliente iguales, 380 px. |
| Red | Se registraron seis eventos de recurso durante una generación y un guardado, con traza completa y cero solicitudes a `/api/v1` o a proveedores de IA. |

Pasaron 116 pruebas del ámbito de CV, rutas demo y restablecimiento
en 24 archivos. Las pruebas de PDF leyeron bytes reales de las cinco
plantillas y las de persistencia comprobaron integridad, reintentos,
revisión y reset. Pasaron ESLint dirigido y el build de producción.
En el navegador se ejecutó el recorrido de visitante y la salida a
Login. Las regresiones de sesión existente se ejercitaron en la
suite local.

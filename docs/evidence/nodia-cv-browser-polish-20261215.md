# QA de ajustes de Nodia CV — 2026-12-15

El worktree `codex/nodia-cv-browser-polish` parte de
`origin/development` en `da0051dc6`. La ronda usa Client del worktree,
Server compilado desde esa base, PostgreSQL 16.15 aislado con 131 migraciones
y una cuenta sintética `super_admin`. El inicio de sesión de laboratorio
usa una sesión emitida para esa cuenta y validada por el Server. Edge
Chromium 159.0.4402.55 abrió el Client en `http://127.0.0.1:61550` y demo en
`http://127.0.0.1:61551`. La lectura pública se ejecutó con un contexto
anónimo. Las vistas se comprobaron a 1573 × 909, 390 × 844 y 320 × 800 px.

La ronda cubre los cambios solicitados y los recorridos relacionados de
[Core](../QA/Core.md) y [Nodia CV](../QA/nodiaCV.md). Los casos de generación
o edición con IA quedan fuera de este alcance. Se preparó un CV general
bilingüe de dos páginas desde el perfil sintético.

| Comentario | Comprobación | Captura |
| --- | --- | --- |
| 01 | Seis filas con iconos. Se verificaron los destinos de correo, teléfono, LinkedIn, GitHub y portafolio. | `01-contactos-con-iconos.png` |
| 02 | El selector de tipografía abre por teclado, ofrece cinco opciones y aplica Contemporánea. | `02-selector-tipografia.png` |
| 03 | Bruma aparece con preferencias nuevas. El selector contiene 44 opciones y filtra por nombre. Salvia y modo claro se recuperan al recargar. Contemporánea a 320 px y al 110 % conserva el ancho del documento. Se descargó su PDF y se comprobó el tipo de archivo. | `03-bruma-y-catalogo-de-fondos.png`, `03b-cv-publico-movil-320.png` |
| 04 | La barra superior contiene los controles de lectura y el nombre del perfil encabeza el documento. | `04-barra-sin-titulo.png` |
| 05 | Desde el menú lateral, Teacher abre la ruta canónica en otra pestaña y la página original conserva su URL. Se verificó por teclado con sesión y en el menú móvil de demo. | `05-teacher-enlace.png`, `05b-teacher-nueva-pestana.png`, `05c-teacher-menu-movil-demo.png` |
| 06 | Agregar Inglés queda separado de la pestaña existente. | `06-boton-agregar-espaciado.png` |
| 07 | Hay una X por pestaña con dos idiomas. La confirmación enfoca Cancelar. Cancelar preserva el borrador. Confirmar y guardar retira Español, preserva Inglés y oculta la X restante. | `07-confirmar-retirar-idioma.png`, `07b-x-en-ambas-pestanas.png` |
| 08 | El panel inglés muestra sus etiquetas y secciones en inglés. Al alternar, cada variante conserva su texto. | `08-editor-en-ingles.png` |
| 09 | En ES y EN, los proyectos nuevos empiezan en progreso. El inicio ocupa el ancho. Terminado muestra el fin y volver a En progreso lo retira. | `09-es-en-progreso.png`, `09-es-terminado.png`, `09-en-en-progreso.png`, `09-en-terminado.png` |
| 10 | El contenedor del PDF queda centrado en el diálogo. | `10-visor-pdf-centrado.png` |
| 11 | Un solo paginador alineado a la derecha. Se recorrieron ambas páginas. | `11-paginador-derecha-pagina-2.png` |
| 12 | Se comprobó la X de cabecera y el cierre con Escape. El pie contiene las acciones del CV. | `12-visor-sin-cerrar-en-pie.png` |
| 13 | Un fallo controlado conserva la confirmación. El reintento cierra el visor y deja la copia privada bilingüe en primera fila, con foco en el encabezado del listado. | `13-copia-en-listado.png` |
| 14 | Los tres controles se distinguen por iconos, color y jerarquía. Abrir enlace, sincronizar, despublicar y republicar pasaron. El visor conserva el ancho a 390 px. | `14-acciones-de-publicacion-y-perfil.png`, `14b-visor-y-acciones-movil-390.png` |

En demo se creó un perfil bilingüe, se generó y guardó su CV general y se
duplicó desde la vista previa. El flujo volvió al listado con la copia en
primer lugar y registró cero solicitudes a la API de Nodia CV.

La suite general de Client pasó 4.006 pruebas en 533 archivos. Sobre el
candidato final se repitieron 170 pruebas en 33 archivos de Nodia CV,
Sidenav, el selector y el diálogo de confirmación. También pasaron
TypeScript, ESLint, los builds de Client y Server y la validación de fichas.

La sesión se revocó y la base sintética se eliminó. Los servicios de la
ronda se detuvieron y los contextos de navegador de QA se cerraron.

Las capturas y su galería están en `output/playwright/nodia-cv-20261215/`
del worktree. El registro usa el texto del comentario 05 para identificar
Teacher como destino. La captura original de ese comentario marca Nodia DB.

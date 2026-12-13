# Navegación y apariencia de Nodia DB · 2026-12-12

## Alcance verificado

Candidato local sobre `7362d328d` de development. Se construyeron Client
con demo activa y Nodia DB. Chrome 158 en Windows usó perfiles temporales.
El navegador abrió los dos hosts canónicos en HTTPS con respuestas de
los builds locales. Sólo las solicitudes de API del portal se dirigieron
al Server compilado de laboratorio con PostgreSQL y Redis desechables.
El inicio de sesión usó una cuenta `super_admin` sintética y una respuesta
simulada de Google. Después del login, la API real del laboratorio
respondió 200 en `/api/v1/authorization/context`.

## Resultados

| Caso | Resultado |
| --- | --- |
| CORE-02 y CORE-06, demo y sesión | Nodia DB aparece debajo de Inicio. Los tooltips respondieron a hover y Escape. La prueba de Client verificó el orden de foco y el nombre accesible. Chrome abrió el enlace a DB y mostró el acceso en el drawer a 390 px. |
| P11, marca y tema | Desde Nodia CV se eligió Catppuccin claro y se abrió DB mediante el icono. Ambos títulos cargaron Karmatic Arcade a 34 px con el mismo degradado y el mismo valor de `primary.main`. Se cambió a oscuro en DB y el portal lo recuperó al regresar. |
| P11, entrada directa y preferencia anterior | Una selección anterior de Graphite claro en Client se compartió al abrir el portal. Un acceso directo a DB mostró el mismo modo y preset. `?theme=dark` cambió sólo la vista abierta. Al quitar el parámetro volvió el modo guardado. |
| P11, idioma y espacio | El menú muestra español e inglés en el orden de Client. El idioma cambió y persistió tras recargar. Una selección anterior de árabe se resolvió a español en el perfil de prueba. El encabezado no produjo desbordes a 320, 390, 599, 600, 900 y 1440 px. |
| P03 y P11, preservación | Se guardó y reabrió un diagrama sintético después de cambiar el modo. Otro diagrama conservó la misma ruta y su borrador inválido de DBML al cambiar idioma y modo. |
| Retiro de Noticias | Se comprobaron las rutas 404 y el acceso rápido de demo anterior, tal como registra el [Plan 105](../mvp/105-on-demand-tech-news.md#20-retiro-de-noticias--2026-12-12). |

## Cobertura técnica

- El build, lint y tipado de Client y DB pasaron. El editor pasó sus
  194 pruebas y la comprobación del candidato. El build de Server y
  las 36 pruebas de política HTTP pasaron. La suite amplia de Server
  registró 7.074 aprobadas, una omitida y un timeout del compilador
  de herramientas de NodiaAI. Al repetir ese archivo con un worker,
  pasaron sus 101 casos.
- Firefox 162 y WebKit de Playwright en Windows repitieron el recorrido
  demo desde CV a DB, el cambio y la restauración de paleta, modo e
  idioma, y las seis anchuras de pantalla. La prueba WebKit usa el
  motor de laboratorio.
- Las pruebas de DB cubren cookies inválidas, valores duplicados,
  precedencia histórica, cambios de un campo con una pestaña anterior
  y relectura al volver. La revisión y el modo temporal de URL conservan
  su cobertura de regresión.
- La fuente se empaquetó como WOFF2 desde la tipografía que ya usaba
  Client. Se comprobaron 656 asignaciones de caracteres, métricas y
  autoría. El empaquetador de Pages selló el sitio y su fuente con hash.
- Los recorridos de apariencia aíslan los workers para que los dos
  orígenes de prueba se resuelvan a archivos locales. El build de DB
  verificó los 14 módulos diferidos registrados para trabajo sin red.
  Las pruebas de los despliegues actuales están en el
  [comparativo funcional](nodia-db-parity-live-20261212.md).

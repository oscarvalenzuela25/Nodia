# QA de contacto público — 2026-12-15

La ronda [CV-23](../QA/nodiaCV.md) se ejecutó en el worktree
`codex/nodia-cv-browser-polish`, base `da0051dc6`. Usó Edge Chromium, el
Client local, Nest y PostgreSQL aislado, con una cuenta sintética
`super_admin` y un contexto anónimo para el enlace. Se revisó el editor
a 1573 y 390 px y el CV público a 1573 y 320 px.

| Comentarios | Resultado | Capturas |
| --- | --- | --- |
| 1 y 2 | La barra de escritorio queda en una fila. Fondo y Tipografía conservan los nombres accesibles y muestran el valor elegido. | `01-02-barra-compacta.png` |
| 3 | La copia de correo y teléfono conserva el valor mostrado. La variante española de la prueba muestra WhatsApp Web y la inglesa conserva sólo la acción de copia. Al desmarcar y sincronizar, el icono desaparece. Una publicación anterior sin opt-in conserva su teléfono. | `03-copiar-y-whatsapp.png`, `09-contacto-en-movil-320.png` |
| 4 a 6 | LinkedIn, GitHub y portafolio abren otra pestaña hacia el destino guardado. Se interceptó la navegación saliente para verificar los destinos sin contactar servicios externos con los datos sintéticos. | `04-linkedin-nueva-pestana.png`, `05-github-nueva-pestana.png`, `06-portafolio-nueva-pestana.png` |
| 7 | El margen inferior de Agregar Inglés es de 12 px. | `07-espacio-agregar-idioma.png` |
| 8 | Un número nuevo empieza en +56. Al cambiar el país, el número se guarda con su prefijo y lo recupera al reabrir. El checkbox se guarda por variante y requiere un número internacional válido. Los controles se alinean en escritorio y se apilan en móvil. | `08-prefijo-y-whatsapp-editor.png`, `08b-editor-contacto-en-movil.png` |

Pasaron 151 pruebas focalizadas de Client y 223 pruebas de Nodia CV en
Server. La integración HTTP y PDF verificó publicación, sincronización y
edición de Markdown cuando el teléfono visible ya no coincide con el número
habilitado. La prueba sin IA usó PostgreSQL con 131 migraciones.

El perfil y el CV temporales del recorrido Chromium se retiraron y se cerró
su sesión. El entorno local y sus registros de revisión permanecen disponibles.
La galería y las capturas están en `output/playwright/nodia-cv-contacto-20261215/`.

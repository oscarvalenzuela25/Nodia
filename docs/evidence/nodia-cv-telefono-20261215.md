# QA del campo Teléfono de Nodia CV — 2026-12-15

El caso [CV-23.1](../QA/nodiaCV.md) se ejecutó en Edge Chromium sobre
`codex/nodia-cv-browser-polish`, con Client y Server locales y una cuenta
sintética. Se revisó el editor a 1573 y 320 px.

| Comprobación | Resultado observado | Captura |
| --- | --- | --- |
| Campo nuevo | Un borde contiene la bandera, el prefijo +56 y el número editable. La casilla dice **WhatsApp en CV** y aparece desmarcada. | `01-campo-integrado-chile.png` |
| Selector | El teclado abre la lista. Al buscar +33, la flecha baja a Francia y Enter selecciona la opción. Las filas tienen bandera, prefijo y país. | `02-menu-prefijos-con-banderas.png` |
| Edición | La selección de Francia muestra +33 junto al número nacional. El foco puede volver al número sin perder su valor. | `03-campo-integrado-francia.png` |
| Error | Andorra conserva lo escrito y el campo anuncia que el número no es válido para ese prefijo. Volver a Francia permite guardar. | `04-error-de-prefijo.png` |
| Móvil | El campo conserva la fila integrada a 320 px. El selector alcanza 44 px de alto y el diálogo mantiene su ancho. | `05-campo-integrado-movil.png` |

El perfil se reabrió con el teléfono internacional y con WhatsApp activo
para la variante probada. Se retiró el perfil temporal y se cerró la sesión
de QA. El entorno de revisión permanece activo.

Pasaron 54 pruebas focalizadas, incluidas las del campo en Reservas y el
selector de Contactos. También pasaron TypeScript, ESLint y el build de Client.
El componente usa archivos locales del catálogo
[country-flag-icons](https://github.com/catamphetamine/country-flag-icons).

La galería y las cinco capturas están en
`output/playwright/nodia-cv-telefono-20261215/`.

## Chile y enlace de Market

La revisión siguiente verificó que Chile (+56) queda seleccionado con el
teléfono vacío y aparece primero al abrir el selector. Un teléfono de Francia
guardado mantuvo +33 al reabrir, con Chile todavía en la primera fila.

El CV público y los contactos de proveedores usan el mismo generador
`wa.me`. En Edge, el icono abrió otra pestaña con el destino internacional
de la versión de prueba. La solicitud saliente se interceptó en el navegador.
El CV y el perfil sintéticos de esta ronda se eliminaron después de verificar.
Pasaron 22 pruebas focalizadas de Client, TypeScript y el build.

Las capturas `02-menu-prefijos-con-banderas.png` y `06-enlace-whatsapp.png`
están en `output/playwright/nodia-cv-chile-whatsapp-20261215/`.

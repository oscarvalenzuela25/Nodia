# QA de nombres y plantillas en Nodia CV — 2026-12-09

Rama `codex/nodia-cv-saved-versions` desde `development` `63e7a92ef`.
Playwright con Microsoft Edge abrió `/nodia-cv` en loopback con el
build final de Client `1d7d2afee18e0a0fd7e611f9`. El laboratorio autenticado
usó una sesión sintética `super_admin` y el módulo CV de Nest con
PostgreSQL 16. El recorrido demo usó un perfil aislado del navegador.
Las capturas están en `output/playwright/nodia-cv-saved-versions/`.

| Caso | Resultado observado |
| --- | --- |
| CV-15 · Guardado | El modal propuso «Versión 1 · CV general». Se editó y se confirmó con Enter. Un segundo guardado con el mismo nombre en otras mayúsculas devolvió 409. El build final conservó el valor y asoció el mensaje al campo por `aria-describedby`. |
| CV-15 · Lápiz | Se abrió con el nombre actual. El intento de usar el nombre del otro CV devolvió 409. Tras corregirlo, el PATCH devolvió 200, el foco regresó al lápiz y el nombre reapareció tras recargar. |
| CV-16 · Cinco plantillas | Desde una versión se abrieron Profesional, Clásica, Compacta, Editorial y Contemporánea y se descargó cada PDF. PDF.js leyó dos páginas por archivo. Los cinco conservaron los 30 logros de experiencia y las 20 contribuciones de ambos proyectos. Proyectos encabezó la página 2 en cada archivo. |
| CV-16 · PDF original | Tras cambiar de plantilla y recargar, la descarga Profesional coincidió con la anterior por SHA-256 `ee8f9d39bd93eec357a4a689dee8b1e1c245af008d2e55d7630c494b5058fa74`. |
| CV-DEMO-05 · Biblioteca local | Se creó el perfil de prueba, se guardó con nombre editable y se renombró desde el lápiz. Se descargaron Profesional y Compacta. El nombre y la vista previa reaparecieron al recargar. El viewport emulado de 390 × 844 registró ancho de documento y de cliente iguales a 390 px. Hubo cero solicitudes a la API o a proveedores de IA. |

Pasaron el build de Client con su comprobación TypeScript y 128 pruebas
dirigidas en 24 archivos. La prueba inicial en Edge detectó que el
stream de PDFKit para navegador carece de `destroy`. Se corrigió el
cierre y se repitieron generación, guardado y descarga en demo.
Pasaron el build de Server, las pruebas de composición y render y la
integración Nest y PostgreSQL 16 con 101 migraciones. La integración
cubrió unicidad por titular, concurrencia, reapertura idempotente,
bytes archivados y presentaciones desde el snapshot.

[Plan113 §32](../mvp/113-nodia-cv-implementation-plan.md#32-nombres-y-plantillas-en-cv-guardados--2026-12-09) ·
[Suite de Nodia CV](../QA/nodiaCV.md#casos).

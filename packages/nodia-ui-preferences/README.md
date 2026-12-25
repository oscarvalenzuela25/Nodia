# Preferencias visuales compartidas por Nodia

Este paquete interno distribuye a Nodia Client y Nodia DB el catálogo de
presets, la fábrica MUI, los selectores y el estilo de marca de los
productos. La tipografía compartida conserva Karmatic Arcade de Vic
Fieger (2004), en WOFF2 a partir del recurso de Nodia Client.

Antes de añadir o cambiar componentes, tokens u overrides MUI, aplicar el
[StyleDesign del paquete](StyleDesign.md) y la
[guía editorial común](../../StyleDesign.md).

El portal HTTPS y Nodia DB comparten el ID de la paleta y el modo con
una cookie de `nodia-tools.cv`. Cada aplicación conserva su
almacenamiento local y su selector de español e inglés. Los entornos
locales y las previews usan sus propias preferencias. La cookie
contiene únicamente los dos valores de apariencia.

Los consumidores instalan el paquete desde el monorepo con su lockfile. npm
empaqueta la dependencia local con `install-links=true` y la resuelve
contra los peers del consumidor. Después de cambiar el paquete, volver a
instalar con `npm ci --install-links` en cada aplicación antes de verificar
su build. Usar el mismo flag con `npm install` al cambiar dependencias.
El empaquetado de master rechaza cualquier `.npmrc` en las fuentes.

La [procedencia de los presets](../../nodia-client/src/themes/README.md)
y su [atribución](src/themes/tweakcn.txt) se conservan en el repositorio.

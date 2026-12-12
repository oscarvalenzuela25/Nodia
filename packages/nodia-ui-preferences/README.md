# Preferencias visuales compartidas por Nodia

Este paquete interno distribuye a Nodia Client y Nodia DB el catálogo de
presets, la fábrica MUI y los selectores. Cada aplicación conserva sus
traducciones, almacenamiento y composición. En el subdominio de Nodia DB
la preferencia persiste en ese origen.

Los consumidores instalan el paquete desde el monorepo con su lockfile. npm
empaqueta la dependencia local con `install-links=true` y la resuelve
contra los peers del consumidor. Después de cambiar el paquete, volver a
instalar con `npm ci --install-links` en cada aplicación antes de verificar
su build. Usar el mismo flag con `npm install` al cambiar dependencias.
El empaquetado de master rechaza cualquier `.npmrc` en las fuentes.

La [procedencia de los presets](../../nodia-client/src/themes/README.md)
y su [atribución](src/themes/tweakcn.txt) se conservan en el repositorio.

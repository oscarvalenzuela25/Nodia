# ADR-131 — Aplicación autónoma para el editor Nodia DB

> Estado: propuesto.
> Fecha: 2026-12-11.

## Contexto

Nodia DB debe conservar el editor ER público de persistencia local y
publicarse en db.nodia-tools.cv. Nodia Client aporta el sistema de
apariencia y el stack. IndexedDB, localStorage y los permisos de
carpeta pertenecen al origen del navegador. El repositorio ya produce
artefactos por aplicación y tiene un carril de preview para estáticos de
Ecommerce. [Plan 120](../../mvp/120-nodia-db-migration-plan.md).

## Opciones consideradas

- **Una ruta dentro del build de Client.** Reusa providers de forma
  directa. Introduce dependencias del shell, sesión y release del
  portal en una aplicación que funciona localmente y con otro origen.
- **Segundo target Vite dentro de Client.** Separa artefactos y rutas
  con poco movimiento inicial. Mantiene acoplados el lockfile, los
  límites de imports y los controles de CI de dos productos.
- **Paquete Nodia DB y preferencias compartidas.** Aísla build, rutas y
  release. Exige calificar empaquetado, peers, dos consumidores y la
  regresión de preferencias de Client.
- **Workers Static Assets o Pages Direct Upload.** Workers es la
  recomendación actual de Cloudflare para estáticos nuevos, con
  versiones y configuración propias. Pages recibe estáticos mediante
  el contrato de entrega que Nodia ya usa y admite CNAME para un
  subdominio con DNS externo. [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/) ·
  [Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/).

## Decisión propuesta

Crear nodia-db/ como SPA React, TypeScript, Vite y MUI/Emotion, con
instalación, router, artefacto y CI propios. Compartir fábrica de tema,
catálogo, controles y contrato de preferencias sin depender del shell
de Client. Mantener los datos y preferencias de cada origen en su
almacenamiento. El formato portable y la reconexión de carpeta son
el contrato de traslado.

Publicar el artefacto comprobado por GitHub Actions en un proyecto
Pages Direct Upload separado, con preview desde development y
promoción desde master. El subdominio se asocia al proyecto tras los
humos de aceptación. Si se acredita un flujo remoto del legado,
conservar su contrato con una autoridad de servidor explícita.

## Consecuencias

- Cada aplicación puede desplegarse de forma independiente. Un
  cambio en las preferencias compartidas valida ambos consumidores.
- El traslado requiere una copia portable e importación desde el
  origen previo. Los handles se vuelven a solicitar con un gesto.
- CI conserva el manifiesto, el digest y los recibos por SHA. El
  rollback de Pages se complementa con reversión de DNS y una
  exportación inversa ensayada para los datos de usuario.
- Verificar cuenta, zona, nombre del proyecto, contratos externos
  y compatibilidad de datos antes de la promoción.

## Referencias

- [Plan de migración](../../mvp/120-nodia-db-migration-plan.md).
- [CI/CD de Nodia](../../../ops/ci/README.md).
- [Temas personales](../../mvp/108-user-theme-presets.md).
- [Aislamiento por origen](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy).

# Nodia DB — CI y ensayo de Cloudflare Pages (DB-06)

2026-12-12, America/Santiago. [Plan 120](../mvp/120-nodia-db-migration-plan.md#db-06--encender-ci-y-ensayar-cloudflare) ·
[Operación](../../ops/ci/nodia-db/README.md) · [QA](../QA/nodiaDB.md).

## Infraestructura comprobada

La cuenta de Pages tiene la zona nodia-tools.cv activa. El proyecto
`nodia-db` está asociado al repositorio legado Nodia-DB y a main.
Se conserva intacto. Se creó `nodia-db-editor` como Direct Upload
sin origen Git y con rama de producción master. El destino público
db.nodia-tools.cv se reserva para DB-07. La consulta pública de A, AAAA,
CNAME y CAA de ese subdominio devolvió NXDOMAIN. La zona raíz no
devolvió CAA. La sesión de Wrangler recibió 403 al consultar registros
DNS privados. Confirmarlos antes de asociar el subdominio.

Se crearon los ambientes nodia-db-preview y nodia-db-production con
políticas de rama específicas para development y master, respectivamente,
y variables de cuenta y proyecto. En esta comprobación ambos carecían de
CLOUDFLARE_API_TOKEN. La sesión local permitió operar Pages y recibió 403
al consultar permisos para gestionar tokens. Probar el CD automático
después de provisionar los secretos independientes. No se cambió la
protección global de las ramas ni se almacenó la sesión personal en CI.

## QA-CD

- Selección en Linux con Node 24.22.2. Pasaron 34 pruebas de selección y
  agregado. Un diff real detectó 44 renombres de preferencias con
  puntuación R098. El detector acepta los tres dígitos emitidos por Git.
  Los cambios compartidos seleccionan Client y DB, los de sólo DB eligen
  DB y la documentación ordinaria mantiene el agregado sin publicar.
- Las pruebas de entrega cubren origen no confiable, intento y SHA,
  candidato alterado, ZIP inválido, ausencia de credenciales, cambio de
  versión concurrente, respuesta perdida, marcadores ambiguos y fallo de
  integridad en HTTPS. Se verificó la sintaxis con actionlint.
- En Wrangler 4.170.0 local, Chrome 158 a 1440 × 900 con ES oscuro
  completó la importación DBML, corrección SQL, edición, guardado,
  historial, respaldo ZIP, seis exportaciones y tres formatos de datos
  sin red. Un segundo service worker de laboratorio permaneció en espera
  mientras había una pestaña activa y se activó al volver. Se conservaron
  tres tablas y una relación. Los registros locales se mantienen en
  output/playwright/db06-smoke/ fuera de Git.

## Ensayo real de reversión

Proyecto aislado `nodia-db-rollback-lab`, sin dominio personalizado.
Se usó la compilación local de `ba1457e4c0f6230f5f98d16fb92d7754987e2f40`
con dos marcadores sintéticos de laboratorio (1/1 y 2/1). Ambos paquetes
tenían 58 archivos. Los identificadores de laboratorio no corresponden a
runs de Actions. El cambio de marcador permite distinguir los bytes.

| Paso | Deployment de Pages | SHA-256 del árbol |
| --- | --- | --- |
| A | `7eb9c989-8aa8-4380-866f-70c6b31ff6c2` | `9f9c4f600ef0d843cdf88e845ed4711e7bc599b08f50b4e52cb50318cda32934` |
| B | `e62fd007-0c69-4086-b6ea-d6795b099836` | `07e79a1c0b96a66e9293af468954c9e0d92ac22f499668108ddbb78cc0a6b89d` |
| Rollback de B a A | `7eb9c989-8aa8-4380-866f-70c6b31ff6c2` | Coincidió con A en ambos orígenes |

La primera consulta de A observó una respuesta HTTP inesperada durante la
propagación. La conciliación recuperó el mismo ID desde el historial
sin repetir el envío. Para cada estado final se contrastaron el ID
productivo activo y el marcador. Se verificaron 51 archivos distintos
y 52 respuestas por origen en la URL inmutable y el host estable, con
TLS, rutas directas, 404 real, MIME, CSP, caché y 2.614.506 bytes únicos.
El [contrato de rollback de Pages](https://developers.cloudflare.com/pages/configuration/rollbacks/)
requiere una versión productiva retenida. El ensayo no modificó el
editor anterior, el dominio público ni producción de Nodia.

## Comprobación de integración

La evidencia de integración se obtiene de la ejecución de Nodia CI
del SHA fusionado en development y del recibo del mismo artefacto en
[Nodia DB Pages](https://github.com/oscarvalenzuela25/Nodia/actions/workflows/nodia-db-pages.yml).
Registrar el run, intento, ZIP, digest y URL inmutable al terminar.
Esta comprobación es independiente de los dos marcadores sintéticos.

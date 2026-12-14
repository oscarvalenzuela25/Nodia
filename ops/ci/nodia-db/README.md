# Entrega de Nodia DB en Cloudflare Pages

[Plan 120](../../../docs/mvp/120-nodia-db-migration-plan.md) ·
[CI](../../../.github/workflows/ci.yml) ·
[Nodia DB Pages](../../../.github/workflows/nodia-db-pages.yml) ·
[Disparador de producción](../../../.github/workflows/nodia-db-dispatch.yml) ·
[Ensayo DB-06](../../../docs/evidence/nodia-db-pages-20261212.md).

## Destinos y permisos

El proyecto de Direct Upload es `nodia-db-editor`, rama productiva
`master`. El proyecto `nodia-db` pertenece al editor anterior y usa
integración Git. El laboratorio de rollback no es un destino de Actions.
Mantener el origen público anterior durante el piloto de datos.

| Ambiente de GitHub | Única rama autorizada | Acción |
| --- | --- | --- |
| nodia-db-preview | development | Preview automática tras CI de push y manual con un candidato de esa rama |
| nodia-db-production | master | Publicación automática tras CI exitosa de push con candidato. Publicación manual, conciliación y rollback disponibles. |

En cada ambiente configurar las variables `CLOUDFLARE_ACCOUNT_ID`,
`NODIA_DB_PAGES_PROJECT=nodia-db-editor` y el secreto independiente
`CLOUDFLARE_API_TOKEN` con Account / Cloudflare Pages / Edit en la cuenta
de destino. No guardar tokens personales de Wrangler en GitHub.
Las políticas de rama de los ambientes limitan el acceso al secreto.
El disparador de DB envía el artefacto verificado por `workflow_dispatch`
a `master`. GitHub evalúa el evento de CI en la rama predeterminada.
El disparador usa el token de Actions. Pages sólo recibe credenciales en
el ambiente de entrega.
La cuenta usada para DNS es independiente de estos permisos.

## Operación

1. Un PR valida el editor. Un push pertinente produce
   `nodia-db-<sha>-<run_id>-<attempt>`. En master, CI comprueba también
   si quedan cambios desde el SHA del marcador público. Un marcador
   ilegible o fuera del historial provoca un build. El disparador
   omite candidatos superados y ejecuciones que omitieron el job DB.
   Un job seleccionado sin su artefacto exacto genera un fallo.
   Para preparar un candidato manual, lanzar Nodia CI sobre la rama
   actual y confirmar SHA, resultado e intento.
2. Para una publicación manual, abrir **Nodia DB Pages**, elegir la
   misma rama, indicar `ci_run_id` y `ci_run_attempt` exactos y seleccionar
   `publish`. No introducir URLs ni hashes a mano. La verificación usa
   el run, el HEAD del repositorio y el digest de Actions. Antes del POST
   se registra la intención con versión anterior y marcador. El job
   separado verifica por HTTPS la URL inmutable y, en producción,
   el host estable de Pages y `https://db.nodia-tools.cv`.
3. Si el resultado es incierto, elegir `reconcile` con el mismo run
   e intento. Sólo se consulta el historial y se comparan los bytes.
   Revisar el proyecto y el recibo antes de cualquier nuevo envío.
   No reejecutar una escritura por pérdida de respuesta. Un candidato
   anterior de master sólo puede verificarse o restaurarse.
4. Para mantener un rollback mientras se corrige la regresión, pausar
   el despacho automático con la variable de repositorio
   `NODIA_DB_AUTO_PUBLISH=false` y comprobar si hay una publicación
   enviada que aún requiera verificar o conciliar. Localizar un recibo
   verificado de producción y su artefacto vigente. Seleccionar `rollback` en master
   con el run e intento de esa versión, `target_id` del deployment a recuperar
   y `current_id` del deployment activo observado. El flujo verifica que
   el destino se conserva, pertenece al proyecto, fue exitoso y coincide
   con el marcador y los bytes. Una promoción intermedia invalida el
   intento. El recibo verifica también el dominio público. Quitar la
   pausa al promover el arreglo. En la primera entrega, sin versión
   anterior, aplica §6.2 del plan.
5. Conservar los recibos de intención y verificación (90 días) y los
   candidatos (30 días). Antes de que venza el último sano, archivar el
   ZIP verificado y sus hashes con el recibo de release. El rollback de
   Actions necesita un artefacto vigente, un deployment retenido y las
   políticas estáticas del checkout de confianza. Un ZIP archivado exige
   verificación operativa independiente si caducó el original en Actions.
   La reversión de la app no revierte los documentos en IndexedDB.

## Validación local

Desde la raíz, con Node 24, npm y Python 3, ejecutar
`node --test ops/ci/nodia-db/*.test.mjs`. Seguir §6.1 para compilar.
En desarrollo, usar Wrangler del lockfile compartido de
`ops/ci/ecommerce-pages-tools` con `npm ci --ignore-scripts`.
Verificar el build con `npm --prefix nodia-db run test:build`. El comando
inspecciona los mismos archivos estáticos que acepta el empaquetador,
también en CI de PR. Los builds con recorrido guiado incluyen
`licenses/driver-js.txt`. Los candidatos anteriores sin el recorrido
conservan la compatibilidad para conciliación y rollback.
Para un ensayo sin secretos, generar en un directorio nuevo de laboratorio
el paquete sintético con el comando del job nodia_db. Servir `site/`
con `wrangler pages dev`. El ZIP de CI sólo se extrae tras verificar su
digest y tamaño. El archivo manifest.json permanece fuera de site/.

El smoke verifica el marcador, la SPA y sus rutas, JS, CSS y fuentes,
la ruta del service worker, el 404 de assets, MIME, políticas de caché y
noindex en preview. Consultar [Pages Direct Upload](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/)
y [rollback de producción](https://developers.cloudflare.com/pages/configuration/rollbacks/).

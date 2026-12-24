# Preparación del release del 24 de diciembre de 2026

El artefacto Linux del release activo en Truobox es
`backend-7cee127485e7-efa1f102051d`. SSH restringido reportó API y worker
activos y el receptor disponible. El artefacto oficial de Server del
[CI 50573019330](https://github.com/oscarvalenzuela25/Nodia/actions/runs/50573019330)
coincidió con la fuente y el árbol de paquete observados en la VPS. El
[candidato 4174fbdca8ec](https://github.com/oscarvalenzuela25/Nodia/actions/runs/51503700071)
pasó CI en development.

## Migración de modelos y recuperación

La prueba instaló las 136 migraciones del artefacto activo en PostgreSQL
16.15 y sembró seis configuraciones sintéticas. La migración compilada
`1794610000000` de development fue idéntica a la que publicó CI, con SHA-256
`f3e61a8ed5461a00e0c9701c16c89324bdbfea3d8ec31f46aac9a41cc4e87f95`.

Se aplicó una sola migración. Las preferencias Agentic retiradas tomaron
sus reemplazos y se conservaron las configuraciones de API key y el
esfuerzo explícito, incluso vacío. El reintento fue inerte. La invocación
de `down` falló como exige el contrato y preservó el estado migrado. La
restauración del `pg_dump` previo en otra base recuperó las seis filas y
las 136 entradas originales, con huella idéntica. Se eliminaron ambos
entornos de prueba. El ensayo no empleó datos de producción.

También pasó el ensayo de arranque del par de paquetes Linux. El
artefacto activo era `backend-7cee127485e7-efa1f102051d` y el candidato
local era `backend-4174fbdca8ec-ad1b41255255`. Se instaló el esquema
limpio con 137 migraciones y 101 entidades. El upgrade conservó los
registros representativos y deshizo una falla inducida de commit.
Arrancaron API y worker, y la API respondió 200. El release anterior
volvió a arrancar y leyó y escribió en el esquema migrado. El ledger
permaneció íntegro tras regresar al candidato.

El ensayo local aceptó únicamente su candidato marcado como no
publicable en la copia del harness desechable. El verificador de CI
y los gates de publicación conservaron sus reglas originales.


El rollback de código arranca el release anterior sobre el esquema
migrado. Para recuperar las preferencias previas, el operador necesita
el respaldo protegido que el actualizador genera con los escritores
detenidos. Conciliar las escrituras posteriores antes de restaurar.
[Operación y rollback](../../ops/production/README.md#rollback-y-mantenimiento).

## Gemini

El catálogo autenticado del CLI activo en Truobox incluía
`gemini-helium-medium`. La observación del SDK de CV aceptó la misma
selección con esfuerzo `medium`. Son observaciones de compatibilidad.
La inferencia previa se ejecutó en el piloto aislado de Nodia.
[QA de Helium](gemini-helium-agentic-20261224.md).

El recibo del SDK de CV estaba desactualizado por cambios de PID y hora
de arranque del mismo contenedor. La imagen, el material del SDK y la
época del perfil coincidían con el registro anterior. El helper y el
receptor instalados coincidían con el bundle revisado.

El árbol Gemini `c11e83419649c37aa488e337c98d0e24bb9053d6` pasó 722 pruebas
Linux, `pip check`, verificación del SDK y smoke HTTP con perfiles
desechables y red deshabilitada. El operador de renovación conserva el
perfil y vuelve a acreditar la imagen y el SDK en la VPS.
[Renovación de Gemini CV](../../ops/production/ai-runtime/README.md#renovar-una-instalación-de-gemini-cv-ya-operativa).

Se ejecutó `renew-cv` en la ventana autorizada con
`gemini-helium-medium` y `medium`. El operador conservó el contenedor
anterior y el perfil activo. SSH restringido confirmó API y worker
activos en el mismo release de Server, además de `gemini_runtime` y
`gemini_cv_sdk` para la misma imagen de producción
`sha256:9cddb59bca24f502c5bbc80544ece31886e8972c9d95b9a211fcaf8375506582`.


Una segunda observación sobre la imagen nueva confirmó Helium Medio en
el catálogo autenticado del CLI y en el SDK de CV.

[PR de promoción](https://github.com/oscarvalenzuela25/Nodia/pull/296).

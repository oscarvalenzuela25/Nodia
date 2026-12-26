# Evidencia de QA

## Regla de retención

Conservar un recibo final por entrega o un resultado consolidado por ronda
de QA. El registro debe identificar el caso, el commit o release, el entorno,
el resultado y sus límites. En IA, incluir la selección efectiva y distinguir
la inferencia real de los controles con fixtures. Si el resultado cabe en el
ticket o en la suite de QA, registrarlo allí.

Versionar un archivo independiente en esta carpeta sólo cuando cumpla al
menos una condición:

1. Un build, una prueba reutilizable, CI, un empaquetador o un contrato de
   publicación consume su ruta o sus bytes.
2. Acredita una publicación, aprobación, migración, reversión o recuperación
   y contiene datos verificables que el recibo final todavía necesita.
3. Acredita un caso de QA vigente o un incidente pendiente y aporta un
   resultado que no está consolidado en el ticket, la suite o el plan.

Antes de retirar un archivo, revisar enlaces desde planes y suites,
consumidores de código y configuración, y dependencias por ruta o hash.
Usar el [verificador de enlaces](scripts/nodia-ai-ai35-doc-links.py) antes y
después de una limpieza.
Retirar duplicados, salidas regenerables y registros de intentos superados
cuando el resultado consolidado conserve lo necesario y ningún consumidor
activo dependa de ellos. Las rutas de procedencia en un recibo histórico
se consultan en la revisión Git que conserva sus archivos originales.

Generar capturas, logs, JSON de diagnóstico y salidas de cada intento en
`output/` o `.tmp/`. Ambos directorios están ignorados. Mantener los
registros versionados sanitizados y conservar intactos los bytes de las
evidencias firmadas y los originales catalogados.

## Archivo histórico

El [árbol anterior al recorte](https://github.com/oscarvalenzuela25/Nodia/tree/c037cebf6d6995493de21da20ad36f90f706addd/docs/evidence)
permite recuperar las rutas citadas por los recibos históricos y verificar
sus bytes. El [registro de mantenimiento](../../ops/maintenance/README.md)
describe el alcance del recorte.

Las247capturas históricas retiradas (16486902bytes) conservan sus originales y
SHA256 en el [catálogo de archivo](validation-images-archive-20261116.md).
Los enlaces permanentes permiten consultar los bytes históricos sin volver a
versionarlos; no se reescribe el historial Git ni se modifican JSON firmados.

| Carpeta | Evidencia | Contexto |
| --- | --- | --- |
| [mobile-navigation](mobile-navigation/) | `responsive-evidence.json` con medidas de layout; capturas en el catálogo | [Plan móvil, verificación local](../mvp/35-mobile-cards-shortcuts-plan.md) |
| [Archivo de capturas](validation-images-archive-20261116.json) | Incluye `ai-provider-health/loading-dark-es.png` y las demás capturas históricas | [Registro de progreso](../mvp/00-progress.md) |

Estas verificaciones utilizaron fixtures aislados. Las capturas y medidas no acreditan autenticación, inferencia ni disponibilidad de servicios reales.

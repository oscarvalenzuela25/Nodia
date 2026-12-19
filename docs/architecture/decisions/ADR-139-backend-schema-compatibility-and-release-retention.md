# ADR-139 — Compatibilidad entre releases, esquema y retención del backend

> Estado propuesto, pendiente de aprobación.
> Fecha 2026-12-19.

## Contexto

La API y el worker se ejecutan en el VPS. PostgreSQL persiste en un servicio
aparte. El CD ya vincula el paquete al commit, al árbol compilado y a los
archivos de migración. Valida el historial contra el ledger antes y después
de migrar. El cambio de release en el VPS conserva los efectos de las
migraciones y las escrituras ya confirmadas en PostgreSQL.
[Validación del historial](../../../ops/production/update-backend-action.mjs#L94).

El inventario del 19 de diciembre midió 54,22 GiB de releases instalados
y 29,04 GiB de intentos. Los ZIP archivados ocupan otros 15,81 GiB en el
mismo filesystem. Los lectores existentes dependen de la ruta local del ZIP
original y de los registros históricos. La custodia en R2 ya se verificó
para un lote histórico de 25 ZIP.
[Política y custodia actuales](../../mvp/99-production-deployment-and-cicd-plan.md#política-permanente-de-retención-de-despliegues).

Una lectura posterior al PR #271 contó 79 directorios instalados y
54,96 GiB asignados. El activo y el anterior inmediato sumaban 1,47 GiB.
Sus manifiestos tienen el mismo árbol compilado y el mismo inventario de
migraciones. El resto requiere clasificación por referencias antes de
calcular cuánto se puede retirar.

## Opciones consideradas

- Emparejar el rollback de código con una reversión de migraciones o un
  restore de PostgreSQL. Esto puede descartar escrituras posteriores o
  dejar datos que el código antiguo interpreta mal. La recuperación de
  datos necesita una decisión propia y una prueba de restauración.
- Mantener un entorno de base independiente por release. Exige sincronizar
  escrituras, cambiar el destino de conexión y verificar la consistencia
  entre bases. Añade operación permanente al piloto.
- Mantener un ledger compartido, migrar con compatibilidad temporal y
  comprobar la vuelta a un binario exacto. Permite un rollback de código
  que conserva las escrituras confirmadas y limita las copias locales.

## Decisión propuesta

El alcance cubre la rotación de releases instalados, el recibo de
compatibilidad con PostgreSQL y la retirada de copias secundarias de
intentos cerrados. Los ZIP originales conservan las rutas, el índice,
la custodia y la política de retención vigentes. Se consultan en modo
lectura para verificar identidad y reconstrucción.

Mantener un único ledger de PostgreSQL y asociar cada entrega con los hashes
del inventario de migraciones y del ledger observado antes y después.
Reutilizar el manifiesto, la validación del historial y el registro del intento.
La acreditación de compatibilidad liga dos releases exactos al esquema de
destino y a las pruebas de lectura y escritura ejecutadas sobre ese esquema.
El ledger acredita la secuencia aplicada. Las pruebas funcionales acreditan
que el código puede operar con ella.

### Recibo por release

Generar el recibo desde el despliegue y conservar una copia por operación.
Registrar el release, su commit y huella de árbol, el release anterior
acreditado, las migraciones que realmente se aplicaron, las huellas del
ledger antes y después y la referencia a las pruebas de compatibilidad.
Vincular el recibo del respaldo previo cuando se haya requerido. Actualizar
un único puntero al recibo activo al cerrar la operación. La especificación
describe el formato y sus reglas. La elegibilidad del rollback se verifica
contra la base de datos observada al ejecutar la recuperación.

### Migración y rollback

Usar expansión, adaptación y contracción. Primero se añade el esquema
compatible. Después se migra o rellena el dato, se cambia su uso y se
comprueba que las dos versiones pueden leer y escribir los datos que la otra
deja. La eliminación se hace en una entrega posterior cuyo rollback elegido
ya puede funcionar con el esquema reducido. Para datos voluminosos, ensayar
el relleno por lotes reanudables fuera de la transacción de cambio de esquema.
[Migraciones compatibles en GitLab](https://docs.gitlab.com/development/database/avoiding_downtime_in_migrations/).

El rollback de código tendrá una operación propia, vinculada al recibo del
artefacto original y a la acreditación exacta del esquema vivo. Debe usar los
controles de concurrencia, pausa, drenaje y verificación de procesos de la
entrega. Cambia API y worker al release acreditado con ejecución de migraciones
deshabilitada y comprueba el ledger antes y después. Cuando el candidato
compatible no está disponible, la ruta normal de recuperación es una corrección
hacia adelante. Un restore de PostgreSQL se ensaya en una instancia aparte
y exige una decisión explícita sobre las escrituras posteriores al punto recuperado.
[Recuperación a un punto en el tiempo en PostgreSQL](https://www.postgresql.org/docs/16/continuous-archiving.html).

### Rotación local

Como estado estable, conservar en el VPS el activo y un rollback de un paso
acreditado. Mantener temporalmente el candidato durante la entrega y cualquier
árbol o artefacto exigido por una operación abierta, incierta o recuperación.
Los releases retirados conservan sus originales y recibos de identidad bajo
la política vigente. Se mantienen dos anteriores hasta aprobar y verificar
el cambio de política para los árboles instalados.

Si B es el activo y A su rollback, instalar C manteniendo ambos disponibles.
Tras confirmar la salud de C, el cierre durable de la operación y la
compatibilidad de B con el esquema resultante, B pasa a ser el rollback.
A se retira sólo si su original se puede recuperar y ya no tiene referencias
protegidas. Si el despliegue o la migración quedan en estado incierto, se
suspende la rotación y se conserva lo que exige la conciliación.

### Intentos de despliegue

Conservar el estado, los recibos, los manifiestos, las huellas y los
diagnósticos necesarios para explicar el resultado y evitar reaplicar una
operación. En el [fallo previo a migrar](ADR-099-pre-migration-deployment-reconciliation.md),
los gates validaron el ACK y el manifiesto guardados en el intento antes
de permitir otra entrega. En el [intento 8014c78f](ADR-107-post-migration-deployment-reconciliation.md),
se usó el diagnóstico para identificar un fallo posterior a cuatro
migraciones. La recuperación confirmó el ledger y activó el candidato
compatible con el esquema observado. Antes de retirar ZIP y TAR secundarios
de intentos cerrados, comprobar la ausencia de referencias activas y
verificar que el original permite reconstruirlos con los mismos bytes.

## Consecuencias

- Los cambios incompatibles requieren más de una entrega o una recuperación
  específica aprobada. La compatibilidad se gana con pruebas y disciplina en
  las migraciones.
- La vuelta de un paso utiliza un release instalado y acreditado. La
  recuperación histórica requiere verificar y extraer el ZIP exacto, reservar
  espacio de trabajo y acreditar su compatibilidad con el esquema vivo.
- El CD ordinario conserva sus requisitos de artefacto oficial vigente. La
  limpieza comprueba que el índice local y los recibos de despliegue sigan
  siendo legibles.
- Implementar por etapas con el
  [plan de ejecución y criterios de aceptación](../../mvp/99-production-deployment-and-cicd-plan.md#ops-05--plan-para-rollback-compatible-y-retención-acotada).

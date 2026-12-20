# ADR-140 — Cuota activa para la recepción de ZIP del backend

> Estado propuesto.
> Fecha 2026-12-20.

## Contexto

El perfil `preserve_originals` conserva los ZIP de cada entrega en su
ruta original. La primera promoción de OPS-05 ocupó el décimo cupo al
sumar su ZIP a los anteriores, aunque el VPS tenía espacio físico para
otra entrega. El recuento mezclaba las recepciones en curso con el
almacenamiento de originales. Los lectores de recuperación dependen de
las rutas y recibos históricos.
[Plan OPS-05](../../mvp/99-production-deployment-and-cicd-plan.md#ops-05--cuota-de-recepción-activa--2026-12-20).

## Opciones consideradas

- Aumentar el máximo de ZIP en `incoming`. Da margen inmediato, con un
  nuevo bloqueo cuando se acumulen más entregas.
- Trasladar ZIP antiguos a otro directorio o a custodia externa. Requiere
  adaptar lectores y verificar la recuperación antes de cambiar las rutas.
- Cobrar cuota por las recepciones pendientes. Permite conservar cada
  original en su sitio y usar el espacio físico para medir el crecimiento
  del almacenamiento.

## Decisión

Conservar el perfil `preserve_originals` y su contrato v2. Aplicar diez
cupos y 2,5 GiB a las reservas activas. La reserva de cada intención v2
comprende el tamaño completo hasta la escritura durable del recibo. Si
el nombre final ya existe y falta ese recibo, `upload-finish` coteja su
identidad y puede completar la recepción desde ese punto. Los parciales
huérfanos ocupan un cupo y sus bytes presentes hasta conciliar el estado.

El ZIP v2 con recibo y el ZIP final anterior a v2 quedan en sus rutas
canónicas. El receptor anterior verificaba tamaño y SHA-256 y sincronizaba
el archivo antes de darle el nombre final. Esta clasificación sirve para
el recuento de capacidad. La continuación v2, el envío de una entrega y
la recuperación mantienen sus comprobaciones de identidad y procedencia.

La admisión toma el espacio físico disponible y suma la carga nueva,
los bytes reservados que todavía falten por escribir y un margen de
2 GiB. Se mantienen las barreras de conciliación y la comprobación del
índice de archivo. Los originales conservados siguen ocupando disco.

## Consecuencias

La finalización devuelve un cupo al conjunto de recepciones disponibles.
El cliente actual entiende el mismo contrato de capacidades y consume
los contadores activos. Los antiguos ZIP, sus rutas y sus recibos se
conservan. El crecimiento físico requiere seguimiento y la custodia
externa conserva su propio procedimiento de verificación y adopción.

## Referencias

- [Runbook de recepción y adopción](../../../ops/production/README.md#recepción-activa-sin-mover-zip-originales).
- [Continuación durable de cargas](ADR-104-durable-upload-continuation-and-incoming-retention.md).
- [Recibo de compatibilidad y custodia de originales](ADR-139-backend-schema-compatibility-and-release-retention.md).

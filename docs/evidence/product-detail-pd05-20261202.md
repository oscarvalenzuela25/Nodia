# PD-05 · Edición de ficha y galería

Verificación local del 2026-12-02 en `codex/product-detail-cms`. Se
ejecutaron el router y los componentes de Client en Edge con la cuenta
sintética `super_admin` del fixture de Negocios. La persistencia se
verificó por HTTP en Nest compilado con PostgreSQL 16.15 desechable y
almacenamiento sintético para los archivos normalizados.

## Guardado y compatibilidad

| Comprobación | Resultado observado |
| --- | --- |
| Autoridad de ficha, carga y recibo | El propietario y `super_admin` autorizado pudieron operar. Se rechazaron colaborador, falta de sesión y un par cruzado de negocio y producto. Consultar el recibo de otro actor dio estado sin confirmar. Una reserva nueva no pudo terminarse como carga de portada legacy. |
| Límite, orden y auditoría | La ficha leyó galerías con 0, 9 y 10 imágenes. Se rechazaron la undécima, los IDs repetidos y una reserva de otro actor. Campos y orden se confirmaron juntos con un historial para la revisión. Un comando sin cambios efectivos conservó las revisiones y el historial. Un guardado sólo editorial conservó la versión comercial. |
| Concurrencia y recibo | Dos comandos distintos sobre una misma versión dieron un 200 y un 409. Consultar o reenviar el comando ganador devolvió el mismo recibo. Una misma clave con otro contenido se rechazó. Un fallo forzado al insertar el recibo revirtió campos y galería. |
| Medios | Un PNG inválido se rechazó antes de guardar el objeto. Al perderse la respuesta de la carga original, consultar la reserva confirmó el único objeto cargado. El worker limpió la reserva sin adjuntar cuya limpieza estaba programada y conservó los diez archivos vigentes. |
| Portada del catálogo y POS | La migración asignó la posición 1 a la portada histórica y mantuvo el estado de archivos retirados e intentos pendientes. El lector singular devolvió sólo la portada. Reemplazarla conservó las secundarias. Retirarla promovió la siguiente y repetir la misma eliminación no retiró esa nueva portada. |

## Edición y vista previa

- Se editaron campos y se añadió un lote que excedía el límite. Client
  conservó diez imágenes, informó el archivo excedente y permitió hacer
  portada. Escape devolvió el foco tras cancelar el retiro. Confirmar retiró
  sólo la foto del borrador y conservó el nombre editado.
- Vista previa, edición, retiro y confirmación de salida emitieron cero
  mutaciones antes de Guardar. Volver a editar y Seguir editando conservaron
  el borrador. Se comprobó el evento de protección de recarga y se ejecutó
  también la salida confirmada. Al reabrir desde el catálogo se vio la
  galería y el nombre guardados.
- Ante una respuesta perdida se recuperó el recibo sin reenviar la
  mutación. Ante un conflicto, el borrador se conservó y se guardó después
  de comparar y aplicar explícitamente los cambios a la versión actual.
- El editor y la vista previa se comprobaron a 1440, 390 y 320 px en español,
  con el tema claro en escritorio y oscuro en móvil. A 768 px se verificó
  la vista previa en inglés con tema oscuro y la galería vacía.

Pasaron 421 pruebas focalizadas de Client, 406 de Server, 18
comprobaciones HTTP de Facturas/Caja/ficha privada y 48 de Productos/POS.
Compilaron Client y Server. Se cerraron Edge y Vite de QA, se retiraron las
bases y cuentas de prueba y se detuvo PostgreSQL. El alcance de la
verificación es local. El corte coordinado y la aceptación por entorno
pertenecen a PD-06.

[Integración HTTP](../../nodia-server/test/business-product-detail-save.integration.mjs) ·
[Suite NEG-24](../QA/Negocios.md) ·
[Plan PD-05](../features/businesses/06-product-detail-publishing-plan.md).

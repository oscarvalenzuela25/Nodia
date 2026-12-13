# ADR-136 — Pedido de invitado y preparación de pago

> Estado: propuesto para laboratorio
> Fecha: 2026-12-12

## Contexto

El catálogo usa `ecommerce_outbox` para comunicar revisiones públicas por tienda.
Cada cambio participa en el contrato de invalidación del renderer. Una solicitud
de sesión de pago es privada y debe sobrevivir a la pérdida de la respuesta
HTTP. No hay prueba de idempotencia del alta remota.

## Opciones consideradas

- Preparar la sesión PSP dentro de la transacción mantiene bloqueados los SKU
  durante la llamada y deja un efecto externo si el commit falla.
- Ampliar el registro del catálogo mezcla sus revisiones y su retención con
  una tarea de cobro que tiene otra autoridad y otra política de reenvío.
- Guardar la tarea privada en PostgreSQL junto con el pedido añade tablas
  y un consumidor. Permite separar admisión, preparación, entrega y observación.

## Decisión

Ensayar la tercera opción. Cada combinación de sesión estable y clave de
intención conserva un recibo con los identificadores originales. Una clave
reutilizada con otro comando normalizado devuelve conflicto. La autorización
precede a la lectura del recibo. La numeración por tienda y las relaciones
entre cotización, carrito, intento y reserva se resuelven durante el commit.

El contacto y el domicilio pasan a un sobre AES-256-GCM ligado al negocio,
la tienda y el pedido. La transición de aceptación elimina el domicilio
efímero de la cotización. El resumen y la huella permanecen inmutables.
El ensayo usa material aleatorio por conexión sintética con derivaciones
HMAC separadas para cliente y lanzamiento. El acceso de consulta por enlace
depende del pedido y se canjea en el host canónico vigente de esa tienda.
La rotación de secreto conserva la sesión lógica y descarta las cotizaciones
abiertas que dependían del secreto anterior.

Una tarea de preparación por intento usa un lease y registra cada generación.
Sólo se reclama de nuevo si consta que no hubo envío. Un envío de resultado
desconocido pasa a conciliación. El lanzamiento registra su entrega antes
de devolver HTML. Una repetición redirige a observar. Liberar inventario
por tiempo no autoriza otro pago si el anterior puede cobrar.

## Consecuencias

La tabla de numeración serializa brevemente las confirmaciones por tienda.
El ensayo no prueba rendimiento productivo. Los datos admitidos impiden
deshacer la migración. La pausa operativa conserva el historial.
Antes de producción se requieren custodia independiente y rotación del
material de pedidos, políticas de retención y eliminación, autorización
del comercio y verificación remota. EC-F1-12 debe registrar el envío antes
de salir a la red y conciliar los resultados inciertos. El generador local
sólo usa un destino reservado `.invalid`.

## Referencias

- [Primer carril de pagos](ADR-134-ecommerce-first-payment-lane.md).
- [Custodia de la cotización](ADR-135-ecommerce-guest-quote-custody.md).
- [Evidencia de EC-F1-11](../../evidence/ecommerce-f1-11-guest-attempts-20261212.md).

# ADR-135 — Sesión invitada y custodia de la dirección al cotizar

> Estado: propuesto
> Fecha: 2026-12-12

## Contexto

EC-F1-10 permite simular entregas sin abrir pedidos. Ante una respuesta
perdida el visitante debe recuperar el resumen y el importe originales.
EC-F1-11 necesitará el domicilio al aceptar ese resumen. Una dirección
sin pedido tiene una vida más corta que los registros del negocio.
Las tiendas A y B pueden compartir infraestructura y atender al mismo
navegador. Una referencia de carrito o cotización no acredita identidad.

## Opciones consideradas

### A. Pedir la dirección de nuevo al confirmar

Evita almacenarla durante la cotización. Duplica la entrada o traslada la
persistencia al navegador. Requiere cambiar el comando de confirmación
y verificar que la segunda dirección sea la misma que se cotizó.

### B. Cifrar con una clave de larga duración de Server

Permite recuperación en segundo plano y facilita la operación entre
dispositivos. También permite a procesos sin la sesión acceder al
domicilio. Requiere un esquema de claves, rotación y acceso de soporte
para datos que todavía no tienen un pedido asociado.

### C. Vincular el cifrado efímero al secreto de invitado

Exige presentar la cookie original para recuperar el domicilio. Si se
pierde la sesión, hay que volver a cotizar. El backend puede descartar
cotizaciones abiertas vencidas sin material de descifrado.

## Decisión

Ensayar C en el laboratorio. El renderer transmite la cookie host-only,
el origen y el token CSRF bajo su canal autorizado. Server verifica la
sesión con el hash del secreto. Separa los usos de CSRF, digest de
intención y cifrado mediante derivaciones distintas con HMAC-SHA-256.
El domicilio se cifra con AES-256-GCM, nonce aleatorio y la huella del
resumen como dato asociado. El resumen compromete los valores de entrada
de la dirección mediante HMAC. El recibo conserva referencia y digest.
Se excluyen calle, número y complemento de la proyección y la auditoría.

## Consecuencias

- Las intenciones se recuperan por sesión, tienda y operación. Una clave
  reutilizada con una dirección diferente devuelve conflicto. El material
  del navegador y los cuerpos privados deben quedar fuera de logs y cachés.
- Una fuga del secreto junto con los datos cifrados compromete el domicilio
  de esa sesión. El cifrado no sustituye el control de acceso ni la
  protección de los extremos del canal.
- EC-F1-11 debe abrir la dirección en la sesión autorizada, verificar la
  huella y persistir la instantánea del pedido bajo su propia política de
  protección y retención antes de aceptar. El despacho posterior no puede
  depender de una cookie de corta duración. Acordar el retiro del cifrado
  efímero de cotizaciones consumidas al incorporar ese vínculo.
- Se ensayó el contrato HTTP de Server con sesiones sintéticas. La
  integración de navegador y renderer queda para F1-13. Esta propuesta
  no habilita compras reales.

En el [ensayo EC-F1-11](ADR-136-ecommerce-guest-order-and-payment-outbox.md)
la aceptación retira la dirección efímera al guardar el sobre independiente
del pedido. La política de retención comercial sigue pendiente.

## Referencias

- [Ámbito e inventario](ADR-128-ecommerce-store-scope-and-inventory.md).
- [Contrato de carrito y confirmación](../../features/nodia-ecommerce/implementation/purchase-payments-fulfillment.md).
- [Resultados del laboratorio](../../evidence/ecommerce-f1-10-cart-quotes-20261212.md).

# QA de Notificaciones

Usar [la cuenta de la ronda](README.md#ejecución). Para pruebas de entrega,
preparar un origen HTTPS habilitado, una instalación de prueba y un negocio,
proveedor y contacto sintéticos. Aislar la instalación y el horario de los
recordatorios operativos. Registrar zona, navegador y plataforma. Los casos
son manuales y el recordatorio se programa de forma determinista.

## Casos

| Caso | Preparación y pasos | Resultado y evidencia |
| --- | --- | --- |
| NOT-DEMO-01 Notificaciones sin sesión | Con demo activa y un perfil limpio, abrir `/notifications`, recargar y recorrer el shell. Permitir al navegador registrar el service worker público para actualizar la app. | La vista ofrece Login. El perfil mantiene el permiso Push inicial y carece de suscripción. Cero peticiones de notificaciones y recordatorios. Las lecturas de actualización PWA se limitan a archivos públicos. [DEMO-06](../mvp/117-browser-demo-mode-plan.md#6-qa-y-criterios-de-aceptación). |
| NOT-01 Estado del dispositivo | Entrar por Cuenta → Notificaciones con el permiso sin conceder. Activar por teclado, repetir la acción mientras está en curso, aceptar el permiso y recargar. Con la misma cuenta en otro perfil, denegar el permiso. | El estado tiene su propia línea en ES y EN. Hay una sola alta inicial y el foco vuelve a una acción válida. La activación persiste al recargar. Denegar muestra la causa, deja la instalación sin suscripción activa y permite volver a comprobar. Registrar estados y código de la operación, omitiendo el endpoint y las claves Push. |
| NOT-02 Preferencia y programación | En el negocio sintético, activar la preferencia de visitas. Crear una visita con hora conocida y dejar la alarma vacía. Ajustar luego una hora manual anterior a la visita y repetir con una visita cuyo horario esté por confirmar. | La alarma automática usa 30 minutos antes de la visita conocida y 09:00 cuando está por confirmar. La hora manual válida se usa el día de la visita en `America/Santiago`. Registrar fecha, hora esperada y `send_at` observado. |
| NOT-03 Entrega y apertura | Programar la próxima ocurrencia aislada, cerrar la pestaña y esperar la notificación real. Abrirla desde el dispositivo probado y volver a consultar el registro de entrega. | Se recibe el recordatorio de la ocurrencia, y al pulsarlo se abre el negocio previsto para la sesión válida. La ocurrencia registra un solo resultado por suscripción. Registrar la hora, la plataforma, el destino y el recibo sanitizado. |
| NOT-04 Baja y revocación | Desactivar desde Notificaciones y recargar. En un perfil separado, retirar el permiso y volver a la página. En una instalación con baja pendiente, corregir la conexión y usar Reintentar baja por teclado. | La aplicación refleja la baja o el permiso retirado. Durante la operación conserva el estado visible y bloquea las acciones. Al terminar, recupera el foco si la persona sigue en el flujo. La instalación no recibe el siguiente aviso de control. La preferencia del negocio se consulta por separado. Registrar ambos estados y limpiar sólo la instalación de QA. |
| NOT-05 Lectura, retorno y alcance | Forzar un fallo de lectura y recuperar con Reintentar. Abrir Negocios desde Notificaciones y regresar. Repetir con el acceso a Negocios denegado en el contexto y cambiar la sesión durante una lectura suspendida. | La sección anuncia estado, espera y error. El teclado vuelve al botón habilitado o al encabezado al desaparecer la acción. El enlace aparece para la sesión autorizada. La navegación conserva la suscripción. Una lectura anterior no publica su resultado bajo la nueva sesión. |

[Plan PWA y contrato de Web Push](../mvp/103-pwa-progressive-implementation-plan.md#6-pwa-004--notificaciones-push) ·
[Contactos de proveedores](../mvp/31-provider-contacts-proposal.md).

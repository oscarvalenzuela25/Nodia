# QA de Finanzas

Ejecutar con una sola cuenta `super_admin`. Entrar por `/finances-personal`
y comprobar el propietario seleccionado en el encabezado. La vista inicial
usa el ámbito propio. En producción, consultar sólo el ámbito solicitado.
La suite cubre las pantallas nativas. Las consultas con IA se prueban desde
[NodiaAI](nodiaAI.md).

Usar un entorno aislado para crear, editar o eliminar datos, simular errores
y contrastar dos propietarios sintéticos con la misma sesión administrativa.
Los casos `FIN-DEMO` usan un perfil de navegador de laboratorio sin sesión.

## Preparación

- Preparar dos propietarios sintéticos con nombres de registros y categorías
  distinguibles. Autenticarse únicamente como `super_admin`.
- Para verificar totales, preparar en un mismo período dos movimientos
  confirmados, ingreso CLP 10.000 y gasto CLP 3.000, y un ingreso pendiente
  de CLP 2.000. Mantener otros movimientos fuera del período o del conjunto
  de filtros usado para esa comprobación.
- Preparar una categoría que pertenezca a dos grupos activos y movimientos
  suficientes para comprobar el total con más de una página. Usar un fixture
  separado para obligaciones y eliminación.

## Casos

| Caso | Tipo | Preparación y pasos | Resultado y evidencia |
| --- | --- | --- | --- |
| FIN-01 · Propietario activo y navegación | Lectura | Abrir General, Movimientos y Préstamos y deudas. En laboratorio, seleccionar un propietario sintético distinto, cargar sus movimientos y regresar al ámbito propio. | El propietario corresponde al encabezado y al conjunto leído. Cambiar de ámbito no recicla los movimientos anteriores. Cotejar el identificador de propietario, los filtros y el alcance observado. |
| FIN-02 · Totales y filtros trasladados | Lectura | Aplicar el rango civil que contenga los tres movimientos del fixture. Cotejar las tarjetas de General y activar Ver todos los movimientos. Repetir con un filtro por categoría y limpiar. | El ingreso confirmado aporta CLP 10.000, el gasto CLP 3.000 y el neto CLP 7.000. El pendiente se cuenta aparte. Movimientos recibe los filtros aplicados y limpiar vuelve a Activo. El total cubre todas las páginas. |
| FIN-03 · Categorías y grupos | Aislado | Crear una categoría y asociarla a dos grupos. Al crear un registro, digitar un nombre con mayúsculas y espacios. Editar luego su nombre. Registrar un movimiento de CLP 1.000 en la categoría. Filtrar por ambos grupos y abrir los desgloses. | El identificador se propone al escribir en minúsculas y con guiones. Cambiar el nombre de un registro guardado conserva su identificador. El total global contabiliza el movimiento una vez aunque aparezca en más de un grupo. Verificar los IDs, el conteo y el importe global. |
| FIN-04 · Movimiento manual y rechazo | Aislado | Crear un movimiento pendiente. Editar un importe entero válido y pasarlo a recibido si es ingreso o pagado si es gasto. Intentar guardar con un fallo controlado y recargar tras la resolución. | El dinero afecta el agregado cuando queda confirmado. Ante rechazo se muestran el error y el borrador. La recarga confirma el último estado guardado. Si se pierde la respuesta, comprobar la escritura mediante lectura antes de intentar otra. |
| FIN-05 · Préstamo y deuda | Aislado | Crear un préstamo y una deuda de CLP 10.000 cada uno en el fixture. Registrar un pago de CLP 3.000 para cada obligación en la dirección correspondiente. Archivar un pago y consultar el saldo. Abrir Ver historial de movimientos desde las acciones de cada obligación. Intentar exceder lo adeudado. | Cada obligación nace con un solo movimiento inicial. El préstamo desembolsa y luego recibe. La deuda recibe y luego paga. Cada saldo queda en CLP 7.000 incluso si el pago confirmado se archiva. En el menú, el historial aparece antes de Activar o Desactivar. Abre Movimientos, enfoca el panel y limita la lista a la obligación seleccionada, incluido su pago archivado. El sobrepago se rechaza y los importes persisten al recargar. |
| FIN-06 · Eliminación protegida | Aislado | En una obligación de prueba con pagos, intentar eliminar su movimiento inicial y después la obligación. En otra obligación con sólo su movimiento inicial, eliminar la obligación desde su confirmación. | La primera conserva toda su historia. La segunda elimina exactamente su obligación y el origen asociado. Verificar por recarga y revisar los totales correspondientes. |
| FIN-07 · Estado vacío y error de lectura | Aislado | Consultar un filtro sin coincidencias y, en otra navegación, provocar un fallo de lectura controlado. Reintentar la carga y comprobar el formulario con un rechazo de guardado. | El conjunto vacío y el error son distinguibles. El error no se presenta como totales cero. El reintento restaura los datos cuando vuelve el servicio y el rechazo de guardado conserva el borrador. |
| FIN-EDITORIAL-01 · Vistas y capas | Aislado y demo | Repetir FIN-01 a 07 y ambas demos. Retener el agregado al aplicar Inactivo y medir la posición de Últimos movimientos. Reintentar un GET con teclado, pasar de General a Movimientos con dos grupos aplicados y cruzar 599/600 con las acciones de una fila abiertas. Probar un sobrepago, Escape y un borrado rechazado. En móvil, pulsar Cancelar con el toast de borrado aún visible. | General reserva espacio durante la carga y muestra sólo cifras de su consulta. Reintento, cambio de sección y cierre recuperan el foco disponible. Se conservan los nombres de filtros y el saldo con pagos archivados. Monto expone el rechazo. El toast deja Cancelar disponible. Cotejar ambos modos. [Recibo del Plan 125](../evidence/nodia-client-editorial-personal-finance-20261225.md). |
| FIN-DEMO-01 · Movimientos y deudas en IndexedDB | Manual | Con la demo activa y sin sesión, crear una categoría y un ingreso confirmado. Crear una deuda de CLP 10.000 y registrar un pago de CLP 3.000. Intentar exceder el saldo desde la ficha. Comparar General y Movimientos con los mismos filtros, recargar y volver a abrir desde otra pestaña. | La deuda conserva CLP 7.000 de saldo y sus movimientos inicial y de pago. El sobrepago conserva el formulario y los datos anteriores. La vista de visitante consulta el período y los grupos de su almacenamiento local. Registrar cero solicitudes a la API. |
| FIN-DEMO-02 · Concurrencia de pagos | Aislado | Abrir el mismo saldo disponible en dos pestañas del perfil visitante. Registrar un pago válido en cada una cuya suma supere lo pendiente. | Se aplica un pago y la otra operación se rechaza. El saldo y el libro reflejan exactamente el pago confirmado. Un fallo de almacenamiento conserva el saldo, los movimientos y el formulario. |

## Fuentes

- Agregados, estados, pagos y eliminación. [Contratos de Finanzas](../mvp/22-personal-finance-contracts.md).
- Ruta, navegación y formularios. [Plan Client de Finanzas](../mvp/24-personal-finance-client-plan.md).
- Propietario explícito y permisos vigentes. [Autoridad transversal](../mvp/54-nodia-ai-ai08-transversal-authority.md).

# Plan de corrección del QA de producción · 28 de noviembre de 2026

**Implementación autorizada el 29 de noviembre de 2026.** El alcance parte del [registro de incidencias y cobertura](../evidence/qa-produccion-productos-20261128.md).

| Orden | Cambio | Criterio de aceptación |
| --- | --- | --- |
| 1 · Alta | **Diagnosticar y resolver la conciliación de Codex** (INC-01). Revisar el segundo turno, su operación externa, lease y prueba de cierre. Correlacionar el estado ocupado observado en CV y comprobar si el turno incierto ocupó el cupo de la cuenta cuando ingresaron los otros canarios. Corregir el origen conservando la barrera contra reenvíos y la liberación por evidencia. | El primer marcador y su segundo turno completan con la misma selección e historial, o conservan el estado incierto con una ruta de conciliación trazable. Una consulta de estado conserva el identificador y el contador. CV lee la elegibilidad vigente del mismo recurso según su contrato. |
| 2 · Alta | **Diagnosticar la cola y los errores terminales de NodiaAI** (INC-02). Correlacionar admisión, claim del Worker, expiración, cupo, número de despachos y resultado por adaptador. Comprobar qué canario expiró antes de llegar a un proveedor. Si la cola tiene la misma causa que INC-01, cubrir ambas regresiones con el mismo arreglo. Conservar el motivo accionable al reabrir un fallo. | GPT-6.1 Terra API key y Gemini 4 Carbon Agentic, ambos en Medio, alcanzan el marcador con una intención por canario. Un fallo conocido muestra motivo y referencia. El turno bloqueado por otro intento se distingue de un rechazo del proveedor. |
| 3 · Media | **Unificar los mensajes de salud de Codex** (INC-03). Preservar el estado desconocido del snapshot frío y seleccionar la observación más reciente por conexión. Mostrar de forma independiente la autenticación de sesión, la salud del adaptador y la inferencia verificada, con sus horas si se conocen. | Carga fría, sesión activa, sesión requerida y servicio caído se distinguen. La tarjeta y la barra muestran el mismo diagnóstico para la misma señal. Consultar salud o sesión no genera inferencias ni modifica la conexión. |
| 4 · Media | **Aclarar y verificar Web Push de producción** (INC-04). Confirmar si la configuración deshabilitada responde a una decisión operativa. Si corresponde habilitar el servicio, validar configuración pública y privada en sus canales con verificación de API, Worker y origen HTTPS. Si la desactivación es prevista, explicar ese estado en la interfaz y dejar definido el criterio de activación. | La interfaz distingue servicio deshabilitado, fallo de lectura, permiso denegado y navegador incompatible. Si se aprueba la activación, comprobar alta, una entrega y baja en instalación de prueba según NOT-01 a NOT-04. |
| 5 · Baja | **Actualizar la ayuda del proveedor OCR** (INC-05). Mostrar la instrucción cuando falta proveedor. Si existe proveedor seleccionado y la carga queda bloqueada por otra condición real, informar esa condición en el lugar correspondiente. | Abrir, seleccionar y limpiar el selector muestra un texto coherente con cada estado y con la disponibilidad de carga. Comprobar español e inglés, y que el foco y el archivo conservan el comportamiento del importador. |
| 6 · QA | **Poner al día la matriz de recorridos**. Enlazar compactación, artefactos y confirmación del OCR conversacional con sus casos de producto. Actualizar el catastro para imagen por API key y edición de CV. Diferenciar OpenAI sin esfuerzo para imagen de biblioteca de Gemini con elegibilidad exacta, conforme al contrato vigente de Teacher. | La matriz distingue configuración, disponibilidad, inferencia y resultado por caso, modelo, modo, esfuerzo y formato. Mantiene la evidencia de laboratorio y la productiva según la suite. |

## Secuencia de verificación

1. Preservar los intentos existentes con su identidad y estado. Leer los recibos y logs operativos sanitizados antes de cambiar Worker, conexión o credenciales. Los casos con resultado desconocido se concilian con el intento original.
2. Reproducir cada causa en un entorno aislado con fixtures de cola, selección, VAPID u OCR según corresponda. Ejecutar las pruebas atómicas pertinentes y verificar la regresión en la entrada normal de cada producto.
3. Tras una corrección aprobada y desplegada, repetir primero los tres canarios de Medio ya identificados. Cotejar texto, continuidad, estado, presupuesto y cierre cuando se exponga. Ampliar al resto del catálogo y a herramientas y modalidades según la [matriz](README.md#matriz-de-ia), con presupuesto de ronda y un envío por intención.
4. Repetir el QA de Web Push con una instalación sintética autorizada y el OCR completo con factura y catálogo de laboratorio. Usar las suites de Teacher y CV con sus propios fixtures para validar generación, edición y guardado.
5. Actualizar las incidencias con selección, entorno, evidencia y resultado. Resolver qué chats de QA ya están terminales y archivar los propios que queden fuera de la conciliación.

El [Plan 91](../mvp/91-ai-provider-onboarding-verification.md) aplica si el arreglo modifica un adaptador o un contrato de proveedor. El [catastro](../mvp/114-ai-model-usage-inventory.md) identifica los propósitos que necesitan una prueba independiente.

## Implementación local · 29 de noviembre de 2026

- La CLI de conciliación reutiliza el enrutador del Worker. Resuelve Codex, Gemini y API key desde el descriptor exacto y mantiene la comprobación de un token vigente de operador. El empaquetado productivo incorpora el comando.
- La admisión distingue el caso en que otro trabajo incierto consume la capacidad de la cuenta. Rechaza el turno antes de persistirlo y conserva el borrador. La cola de trabajos ya admitidos conserva su plazo y su ciclo de recuperación.
- NodiaAI muestra el motivo público y la referencia de un fallo al reabrir el chat. Un vencimiento con cero despachos se identifica como anterior al primer envío al proveedor.
- La cabecera y la ficha de Codex usan la observación de sesión de la misma conexión. El snapshot frío conserva un estado desconocido y se separa de una sesión efectivamente requerida o un runtime indisponible.
- Notificaciones distingue la desactivación informada por Server de un error o una respuesta incompleta. El mensaje de ayuda del OCR sigue el proveedor comercial y la disponibilidad real de carga.
- La matriz añade los recorridos de NodiaAI para compactación, artefactos y confirmación de OCR conversacional. Actualiza el catastro de edición de CV, PDF e imágenes por modo y propósito.

La conciliación administrativa del turno productivo se ejecutó con el recibo nativo y el acuse quedó confirmado. Los demás cambios de código documentados aquí se verifican en la rama de QA.

La verificación de reposo del backend bloquea la actualización mientras haya trabajos inciertos, acuses de conciliación pendientes o slots ocupados. La operación administrativa puede ejecutar la CLI corregida con los módulos compilados de la release instalada, en un proceso aislado. [Condiciones de actualización](../../ops/production/update-backend-action.mjs#L80).

## Verificación local · 29 de noviembre de 2026

- Cliente: 203 pruebas de los recorridos modificados. La página de NodiaAI confirma que el conflicto de conciliación conserva el borrador, muestra un solo aviso y no reenvía. Compilación, comprobación de tipos y lint completados.
- Servidor: 76 pruebas de admisión, salud, reconciliación y adaptador Codex, más tres de la CLI contra el código compilado. Compilación, lint y validación del registro de conocimiento completados.
- PostgreSQL 16 aislado: se verificó el conteo con turnos inciertos de la misma cuenta en chats expirados, de otra cuenta y de trabajos de conciliación. Se preservó el conteo de la cola existente.
- Se verificó que el filtro HTTP conserva el código de conciliación y el identificador de la solicitud en la respuesta 409.
- En producción se comprobó el cierre local de Codex y se liberó el cupo retenido por ese intento. Tras la publicación, Terra y Carbon devolvieron el marcador y Codex completó el turno inicial y el de continuidad. Los cuatro turnos quedaron terminales con un despacho cada uno. Web Push requiere configuración y una prueba de entrega. [Retest en producción](../evidence/qa-produccion-productos-20261128.md#retest-en-producción--29-de-noviembre-de-2026).

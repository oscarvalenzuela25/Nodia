# Features de Nodia

| Feature con tickets | Entrada |
| --- | --- |
| Negocios · OCR de Productos | [Piloto de QA](businesses/ocr-productos/README.md) |
| Nodia DB · Intercambio con agentes | [Plan y tickets](nodia-db/intercambio-con-agentes/README.md) |

## Crear un plan

Cuando el usuario pida un plan para construir o cambiar una feature, crea o
actualiza `docs/features/<producto>/<feature>/`.

1. Escribe en `README.md` el problema, el resultado, el alcance, las
   dependencias y los enlaces al plan, las decisiones o la suite de QA que
   correspondan. Enumera los tickets en el orden previsto.
2. Añade un `AGENTS.md` corto con las reglas propias de la feature. Enlaza
   las instrucciones de producto y proyecto que ya existan.
3. Divide el trabajo en tareas verificables. Crea un Markdown por tarea en
   `tickets/` con la [plantilla](../templates/ticket.md). Incluye contexto,
   propuesta de solución por proyecto, criterios de éxito y casos de QA.
   Aplica el [detalle mínimo](../guides/documentacion-y-tickets.md#detalle-mínimo-para-tomar-un-ticket)
   para que otro agente pueda encontrar el flujo, aplicar las reglas de
   cada proyecto e implementar y verificar el ticket.
4. Registra o actualiza la iniciativa y su primer pendiente real en el
   [TODO del MVP](../mvp/TODO.md). El estado de cada tarjeta se actualiza en
   su archivo.

Una solicitud de plan se entrega con el enlace al alcance, los tickets y el
primer paso ejecutable. Empieza la implementación cuando el usuario la pida.

## Terminar un ticket y seguir

1. Completa la implementación autorizada, comprueba los criterios y registra
   el resultado del QA. Si requiere revisión, deja el ticket en `review`
   hasta que el revisor lo acepte.
2. Lee `next_ticket`. Si es `null`, cierra el encargo con el resultado.
3. Si hay un siguiente ticket habilitado y el usuario ya pidió continuar
   la secuencia, tómalo y repite el flujo. Frases como «sigue con los
   siguientes» o «avanza hasta terminar la feature» autorizan ese relevo.
4. Si el usuario encargó el ticket actual y no indicó que se siga, consulta
   una vez en el chat al terminar la implementación y su QA. Identifica
   el siguiente ticket y espera la respuesta antes de tomarlo.
5. Si faltan dependencias, revisión, autorización de entorno o una prueba
   obligatoria, registra el bloqueo y deja pendiente el siguiente ticket.
   Conserva los límites ya autorizados al continuar una secuencia.

[Convenciones de tickets y estados](../guides/documentacion-y-tickets.md)

---
schema_version: 1
id: NOD-001
title: Preparar QA controlado de OCR en Productos
status: ready
projects: [nodia-client]
depends_on: []
next_ticket: NOD-002
assignee: null
blocked_reason: null
---

# Preparar QA controlado de OCR en Productos

## Resultado esperado

Queda una base reproducible para retomar el QA de OCR y un primer relevo
verificable entre GPT y Orca.

## Descripción

Identificar la revisión local. Ejecutar las suites del importador y de los
borradores de Client. Anotar qué cubre el resultado y preparar el entorno
y los datos sintéticos que harán falta para la aceptación.

## Alcance

Comprobaciones locales del importador con fixtures. Incluye selección del
modelo en el importador, validación de filas y lectura de borradores.

## Criterios de éxito

- [ ] Las dos suites se ejecutan y pasan. El ticket registra el comando,
  la revisión y el número de pruebas por suite.
- [ ] Quedan identificados los casos de la
  [suite Negocios](../../../../QA/Negocios.md#casos) que requieren el entorno
  con migraciones o conexiones elegibles, con sus condiciones de arranque.
- [ ] El revisor puede reproducir las comprobaciones a partir del ticket.

## Plan de QA

1. Desde la raíz, con las dependencias de Client instaladas, ejecutar:

   ```sh
   npm --prefix nodia-client test -- ProductInvoiceImport.test.tsx invoiceDrafts.test.tsx
   ```

2. Cotejar que se ejecutaron las dos suites y registrar el resultado de
   la selección exacta y la lectura del original con la versión del
   borrador. Aplicar [REL-007](../../../../../ERRORES.md#rel-007--notificación-de-react-query-después-de-finalizar-la-prueba)
   si se modifica una prueba de consultas durante un trabajo autorizado.
3. Comparar el alcance con el
   [recibo anterior](../../../../evidence/nodia-client-editorial-market-product-ocr-20261225.md)
   y anotar los casos que faltan para aceptación o ejecución real.

## Evidencia y relevo

Pendiente de ejecución. Registrar resultados y revisión para Orca. Al
cerrar el ticket, aplicar el flujo de continuación a `next_ticket`.

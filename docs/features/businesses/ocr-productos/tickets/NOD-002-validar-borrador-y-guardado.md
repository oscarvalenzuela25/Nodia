---
schema_version: 1
id: NOD-002
title: Validar borrador y guardado por fila
status: backlog
projects: [nodia-client, nodia-server]
depends_on: [NOD-001]
next_ticket: NOD-003
assignee: null
blocked_reason: null
---

# Validar borrador y guardado por fila

## Resultado esperado

La revisión de Productos recupera el borrador correcto, permite guardar
una fila a la vez y conserva las ediciones pendientes y la integridad del
catálogo.

## Descripción

Recorrer la entrada habitual del importador con una factura sintética.
Guardar, recuperar y corregir un borrador. Confirmar una fila y cotejar los
cambios con el catálogo, la versión persistida y el recibo del comando.

## Alcance

Aceptación de los casos NEG-13, NEG-29, NEG-32, NEG-33 y NEG-34 del
[Plan 122](../../../../mvp/122-invoice-ocr-manual-drafts-plan.md#casos-de-aceptación)
y la [suite Negocios](../../../../QA/Negocios.md#casos).

## Criterios de éxito

- [ ] NEG-13 acredita la confirmación por fila, la conservación de datos
  al cancelar o fallar y el registro por separado desde Facturas.
- [ ] NEG-29 y NEG-32 acreditan recuperación local y de Server, aislamiento,
  conflicto por versión y consulta del recibo tras perder una respuesta.
- [ ] NEG-33 y NEG-34 acreditan el editor de fila, los montos enteros y
  el aviso de códigos duplicados en escritorio y móvil.
- [ ] Se registra el resultado por caso, el release y la limpieza de los
  datos de prueba.

## Plan de QA

1. Confirmar release, entorno de aceptación y migraciones aplicadas.
   Usar datos sintéticos y una cuenta activa `super_admin` según la
   [guía de QA](../../../../QA/README.md#ejecución).
2. Ejecutar NEG-13, NEG-29 y NEG-32 desde Productos, con controles de
   rechazo, pérdida de respuesta y concurrencia. Comparar el original,
   las filas y las versiones. Verificar el recibo antes de cualquier
   reintento permitido. Las variantes de aislamiento entre cuentas se
   cubren en las pruebas aisladas de autorización.
3. Ejecutar NEG-33 y NEG-34 con teclado y en los perfiles móvil y escritorio
   de la suite. Registrar el resultado por caso, cotejar Facturas y Caja,
   y limpiar los recursos de la ronda.

## Evidencia y relevo

Pendiente de ejecución. Registrar entorno, resultados y bloqueos de la
ronda. Al cerrar el ticket, aplicar el flujo de continuación a `next_ticket`.

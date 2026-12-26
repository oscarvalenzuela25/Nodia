---
schema_version: 1
id: NOD-003
title: Validar extracción y cancelación con IA real
status: backlog
projects: [nodia-client, nodia-server, nodia-gemini-microservice]
depends_on: [NOD-002]
next_ticket: null
assignee: null
blocked_reason: null
---

# Validar extracción y cancelación con IA real

## Resultado esperado

Quedan acreditados el resultado cotejado y el cierre del OCR por selección
efectiva y formato original, con las combinaciones bloqueadas o incompatibles
identificadas.

## Descripción

Construir la matriz de NEG-12 y NEG-14 con las conexiones elegibles del
entorno autorizado. Ejecutar con los originales sintéticos de la suite,
cotejar las filas obtenidas y observar el cierre del intento al cancelar.

## Alcance

Inferencia real y cancelación desde el importador de Productos. Incluye
los modos compatibles por proveedor y los formatos admitidos por cada
selección.

## Criterios de éxito

- [ ] NEG-12 coteja PDF, PNG, JPEG y WebP por separado cuando la selección
  los admite. Registra el MIME original, la entrada efectiva, el resultado
  y el cierre por etapa.
- [ ] NEG-14 acredita el cierre local y, cuando existe, el acuse del
  transporte. La comprobación de disponibilidad conserva el original y
  la selección y genera cero inferencias adicionales.
- [ ] La matriz identifica proveedor, conexión, modo, modelo y razonamiento
  **Medio** efectivamente ejecutados. Las combinaciones bloqueadas o
  incompatibles incluyen motivo.

## Plan de QA

1. Confirmar release, entorno autorizado, datos sintéticos y una cuenta
   activa `super_admin`. Aplicar la
   [matriz de IA](../../../../QA/README.md#matriz-de-ia) y seleccionar
   explícitamente **Medio**. Incluir los modelos compatibles de primer uso
   sin exigir un recibo previo.
2. Ejecutar NEG-12 por formato aplicable y cotejar las filas. Registrar
   selección y recibos de cada etapa. Aplicar
   [REL-006](../../../../../ERRORES.md#rel-006--plazo-agotado-en-ocr-conversacional-de-gemini)
   cuando el transporte separe planificación y extracción.
3. Ejecutar NEG-14 con el PDF de prueba. Tras cancelar, comprobar el cierre
   disponible y la conservación del estado. Si el resultado remoto es
   incierto, conservar el identificador y conciliarlo sin reenviar.

## Evidencia y relevo

Pendiente de ejecución. Registrar la matriz, el cotejo, los recibos
sanitizados y la limpieza. Aplicar el flujo de cierre según `next_ticket`.

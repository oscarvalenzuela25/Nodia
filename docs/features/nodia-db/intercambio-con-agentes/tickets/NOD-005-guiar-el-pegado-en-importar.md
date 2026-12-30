---
schema_version: 1
id: NOD-005
title: "Guiar el pegado de esquemas de un agente desde Importar esquema"
status: done
projects: [nodia-db]
depends_on: [NOD-004]
next_ticket: NOD-006
assignee: null
blocked_reason: null
---

# Guiar el pegado de esquemas de un agente desde Importar esquema

## Resultado esperado

La persona encuentra el formato, copia instrucciones y revisa la propuesta
en el modal desde la misma entrada habitual de importación.

## Descripción

Agregar **Pegar desde un agente** con DBML y Texto preseleccionados dentro de
`ImportDialog`. Reutilizar el campo de pegado, el trabajo diferido y los flujos
de aplicar, crear, cancelar o reintentar. Ofrecer instrucciones copiables en
ES y EN con la muestra calificada en NOD-004. Ante un fallo del portapapeles,
mostrar el texto seleccionable en el mismo modal.
[Interacción](../README.md#primer-corte).

## Alcance

Portada y editor mediante el modal de importación compartido. El modo guiado
usa los mismos límites, errores, confirmaciones y destinos que el importador.
La apertura inicial conserva la entrada habitual por archivo.

## Criterios de éxito

- [x] Tras elegir la acción, DBML y Texto están seleccionados y el teclado
  queda en el campo. La copia de instrucciones es accesible en ES y EN.
- [x] El contenido ya introducido sigue disponible. Cambiar la fuente o el
  destino invalida la revisión y exige revisar de nuevo antes de aplicar.
- [x] Al revisar se ven el esquema y su efecto sin guardar. Cancelar vuelve al
  disparador. Reemplazar un esquema activo solicita la confirmación habitual.
- [x] La entrada original continúa funcionando por archivo y texto. El parser
  permanece fuera del paquete de entrada y los controles caben a 320 px.

## Plan de QA

- **Entorno y datos.** Build aislado, fixture válido e inválido de NOD-004,
  ES/EN, tema claro/oscuro, 320 y 1440 px.
- **Pasos y casos.** Extender la prueba focalizada de `ImportDialog`. Ejecutar
  P09 y la [regresión de modales](../../../../QA/nodiaDB.md#regresión-de-modales-y-editor)
  con teclado, fallo de portapapeles, otro destino y contenido obsoleto.
  Ejecutar `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`
  y `npm run test:build` desde `nodia-db`.
- **Resultado esperado.** La revisión corresponde al texto actual, los
  errores conservan el borrador y el guardado deja un único efecto confirmado.
- **Evidencia y limpieza.** Registrar pruebas, build y regresiones ejecutadas.
  Retirar los documentos y carpetas de laboratorio.

## Evidencia y relevo

Verificado el 2026-12-29 en el candidato local sobre `0d06c929a`. La selección
de formato y fuente de NOD-004 pasó de dos acciones a una. El foco quedó en
el campo de pegado. Edge a 320 px en ES oscuro y 1.440 px en EN claro mostró
los controles dentro del modal y copió la solicitud editada. Ante un rechazo
de la API del portapapeles, el texto siguió editable y se pudo seleccionar y
copiar con el teclado. Escape desde portada restituyó el foco al disparador.

La apertura normal siguió en JSON y Archivo. Un `.dbml` elegido desde el
control de archivo seleccionó DBML y pasó la revisión. La prueba del modal
comprobó un destino obsoleto con el texto intacto. El build dejó el parser en
`parse.worker`. Pasaron 288 pruebas, tipos, lint, build y `test:build`.
Los perfiles temporales se descartaron y se tomó NOD-006.

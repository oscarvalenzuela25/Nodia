# QA de Nodia CV con Gemini Agentic — 2026-12-02

La ronda usó el navegador interno sobre `/nodia-cv` en producción, con
Client y Server en `b3d58341c86ecbf69698a32a0e9bce70b45fecf5`. Se usó una
sesión autenticada, una oferta sintética y, para condiciones de tamaño
representativas, el perfil autorizado por su titular. El registro guarda
identidades técnicas y resultados agregados. [Despliegue](https://github.com/oscarvalenzuela25/Nodia/actions/runs/46959410927).

Los tres modelos de la conexión Gemini `1` se eligieron desde el selector
normal del CV para oferta y se confirmó su esfuerzo `medium` en los
recibos HTTP. Como en Codex, la selección explícita permite iniciar la
operación. Nodia añade la revisión de requisitos, el borrador y la
verificación del PDF.

## Generación, edición y PDF en producción

| Selección exacta | Generación y requisitos | Edición | PDF preparado |
| --- | --- | --- | --- |
| `gemini-4-hydrogen-medium` | `1a3088da-874a-48df-a966-9c1930fa5cf4` listo con cinco requisitos en un perfil de laboratorio | `d5f59b8c-d4a7-4014-973b-a49705b8e6d4` listo y aplicado | Profesional, una página |
| `gemini-4-carbon-medium` | `cd1c73af-5305-4d94-aa56-d4fb9a0cc0d8` listo con once requisitos. AWS apareció como brecha | `d082dabb-4fb4-480f-8067-f14503ce261c` listo en 213 segundos observados. **Conservar original** dejó disponible su PDF | Profesional, tres páginas |
| `gemini-4-neon-medium` | `fa75ea0a-fc04-485c-a717-d7ce2da4c925` listo con once requisitos. AWS apareció como brecha | `5124ffed-69f4-44a7-9e63-826127064731` listo en 76 segundos observados y aplicado | Profesional, dos páginas antes y después de la edición |

Las seis solicitudes Agentic llegaron a `ready` con la selección exacta.
El resultado de Carbon documenta una edición lenta que completó dentro
de la ventana de ejecución de CV Agentic.

## Controles aislados

- La integración de Server con PostgreSQL comprobó por separado las tres
  selecciones en Medio con transporte simulado. Pasaron la admisión y la
  edición, el acuse y el cierre, la recuperación tras reinicio, la
  revocación y la conservación de incertidumbre sin repetir el despacho.
  [Suite Agentic](../../nodia-server/test/nodia-cv-agentic-generations.integration.mjs).
- Pasaron 58 pruebas focales de Server y 659 del microservicio Gemini. La
  suite del microservicio registró 15 omisiones de plataforma. El recorrido
  de perfiles y el de PDF con PostgreSQL aislado comprobaron guardado,
  reapertura, descarga y limpieza con datos sintéticos.
- En producción se observó la transición terminal y el resultado desde
  Nodia CV. La prueba de acuse interno corresponde al entorno controlado.

## Aviso de actualización

El aviso de PWA centró el icono con el texto a 320, 599, 600, 663 y 1280 px
en el navegador interno. Se verificaron los controles de 44 px, el orden
por teclado y el aviso de error en inglés con tema claro. Pasaron 45
pruebas de PWA y layout, tipos, build de Client y lint de los archivos afectados.

## Limpieza

Los recorridos de producción descartaron los borradores en la interfaz y
dejaron cero versiones nuevas de QA en **CV guardados**. Server conserva
los borradores temporales privados hasta su vencimiento de 24 horas y
purga su contenido por el proceso ordinario. Se eliminaron las bases de
prueba aisladas y se detuvieron sus clústeres.

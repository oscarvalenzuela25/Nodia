# ADR-138 — Contenido de LinkedIn asociado al perfil de Nodia CV

> Estado: propuesto
>
> Fecha: 2026-12-17

## Contexto

La persona prepara textos de LinkedIn en español e inglés desde su perfil de Nodia CV. Cuenta y demo requieren edición manual con persistencia propia. La cuenta también podrá pedir una sugerencia por campo mediante los transportes de CV. Las ediciones del perfil y del contenido de LinkedIn tienen ciclos de guardado diferentes.

## Opciones consideradas

- Incorporar ambos idiomas al JSON del perfil. Aprovecha un único documento, pero cada edición de LinkedIn incrementaría la revisión del perfil, afectaría la concurrencia con Perfiles y ampliaría las proyecciones de CV.
- Asociar un recurso con revisión propia al perfil. Permite escribir y revisar LinkedIn de forma independiente. Requiere definir su ciclo de vida y proteger la lectura de la revisión fuente en el guardado.
- Usar un CV guardado como origen y destino. Aprovecha su historial, pero el contenido quedaría subordinado a una versión PDF y a reglas de publicación ajenas al flujo solicitado.

## Decisión propuesta

Usar un agregado privado por perfil con una o dos variantes, revisión propia y la última revisión del perfil que se revisó por idioma. Cada variante contiene Titular, Acerca de y el enlace opcional de Acerca de. En Server se asocia por FK con eliminación en cascada. En demo se guarda como registro lógico del store `cvProfiles`, con eliminación y revisión verificadas en la misma transacción del perfil. Las copias arrancan con un agregado vacío.

Mantener el mismo alcance de lectura explícita de Perfiles para `super_admin` activo. Los guardados, las ejecuciones IA y los recibos quedan en el ámbito del titular. En V2, el propósito y los artefactos nuevos reutilizan el ownership, ledger y worker de CV. La salida se entrega como propuesta temporal y editable. El idioma se fija desde la variante activa. El uso del perfil y el prompt editorial se eligen antes de despachar. Client ensambla el enlace de Acerca de con los datos autorizados por el usuario. Guardar el contenido sigue siendo una acción del titular.

V3 traduce el borrador de la pestaña activa con una sola inferencia. Comparte
cola, presupuesto, transporte y custodia con V2. La versión de prompt y las
rutas de observación distinguen sus recibos. El destino se aplica al borrador
si la sesión, la huella del formulario y las revisiones siguen vigentes.
La inferencia recibe la etiqueta del enlace dentro del texto a traducir.
Server conserva la URL original como metadato de la intención.

## Consecuencias

- La referencia a una revisión permite señalar cambios en el perfil que requieren revisión humana. La señal tiene granularidad de perfil y puede incluir cambios que no afectan los textos.
- El contenido de Nodia se copia de forma manual. Nodia carece de observación del estado remoto de LinkedIn.
- La migración es aditiva. Una reversión deshabilita las entradas nuevas y conserva los datos guardados. En V2 se deja conciliar la custodia activa antes de retirar el worker compatible. Probar migración histórica, restore y expiración del nuevo artefacto.
- Para revertir V3, detener admisiones y dejar conciliar al worker
  compatible. Conservar la restricción ampliada mientras haya recibos V3.

## Referencias

- [Plan123](../../mvp/123-nodia-cv-linkedin-content-plan.md) · [Plan113, contrato de Perfiles](../../mvp/113-nodia-cv-implementation-plan.md#contrato-de-perfiles-cv-01).
- [Autoridad de módulo y datos](../../mvp/89-module-access-and-user-data-scope.md) · [ADR119, ledger de CV](ADR-119-nodia-cv-owned-generation-and-verified-pdf.md) · [ADR125, demo](ADR-125-local-browser-demo-mode.md).

# ADR-123 — Mazos independientes e importación de Sets de Teacher

> Estado: propuesto
> Fecha: 2026-11-28

## Contexto

La persona puede crear un mazo sin conocer su organización definitiva.
También necesita guardar de una vez el material de 30 mazos, con hasta
20 tarjetas por mazo. Cada lote confirmado debe aparecer completo o
revertirse si falla una escritura. General recibe las tarjetas que se
crean sin mazo.

## Opciones consideradas

### Subidas parciales preparadas en Server

Permiten retomar la transferencia de un fragmento, a cambio de introducir
almacenamiento temporal, vencimiento, limpieza y un protocolo de
confirmación que distinga fragmentos preparados de contenido guardado.

### Una solicitud acotada con escrituras SQL por mazo

Permite revisar y confirmar un solo JSON. El tamaño máximo cabe en
el transporte de producción. La transacción de PostgreSQL puede usar
el recibo existente para confirmar un reintento después de perder la
respuesta.

## Decisión

La pertenencia de un mazo vuelve a ser opcional. Una referencia presente
debe corresponder al mismo propietario. La migración conserva las
asociaciones históricas y mantiene la baja transaccional descrita en
el [ADR-122](ADR-122-teacher-required-flashcard-sets.md).

El POST nativo de importación grande usa un tipo de contenido propio
y limita la lectura autenticada a 16 MiB. Resuelve el Set por su nombre
normalizado, inserta los mazos juntos y guarda las tarjetas por mazo
dentro de la misma transacción que registra el recibo. La clave de
solicitud y el contenido normalizado identifican el reintento.

## Consecuencias

- Un conflicto de nombre o un error en cualquier mazo revierte el lote.
- Los consumidores anteriores pueden recuperar el recibo por su ruta
  original. La importación por mazo del catálogo publicado conserva
  su esquema y alcance.
- Si se pierde la respuesta, Client puede reenviar el mismo lote con
  su clave. No se requiere almacenar borradores parciales en Server.

## Referencias

- [Plan112 · Biblioteca e importación de Sets grandes](../../mvp/112-teacher-flashcards-plan.md#biblioteca-e-importación-de-sets-grandes--2026-11-28).

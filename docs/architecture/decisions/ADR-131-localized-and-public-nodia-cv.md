# ADR-131 — Idiomas y enlace público de Nodia CV

> Estado: propuesto
>
> Fecha: 2026-12-10

## Contexto

Una persona puede mantener el mismo perfil en español e inglés y
compartir un CV bajo una sola dirección. El historial conserva como
evidencia el PDF verificado de la revisión guardada. La edición manual,
la generación asistida y la sincronización del perfil necesitan un destino
estable y control de concurrencia.

## Opciones consideradas

- Guardar un CV por idioma. Simplifica cada artefacto, pero divide su
  identidad, su enlace y las operaciones de la biblioteca.
- Publicar una vista directa del perfil. Refleja cada edición de inmediato,
  pero omite el consentimiento sobre la revisión que se comparte y no
  representa un CV adaptado a una oferta.
- Guardar una identidad de CV con variantes localizadas verificadas.
  Permite publicar una revisión elegida y reemplazar su contenido de
  forma explícita.

## Decisión

El perfil conserva sus campos actuales como idioma principal y una segunda
localización opcional. El contenido histórico sin etiqueta se presenta
en español. Al eliminar el idioma principal, la otra variante ocupa
ese lugar con las mismas identidades de fila.

El CV conserva un ID, nombre, número, plantilla y, al publicarse, un UUID
independiente de su ID privado. Una segunda variante guarda su propio
documento, PDF, huella y análisis. Se verifican ambos borradores de origen
antes de guardar un registro bilingüe. La edición y sincronización
actualizan el contenido mediante revisión esperada; la sincronización
explícita reemplaza las variantes del CV general con las del perfil
vigente. Duplicar crea un registro privado independiente. Al repetir un
guardado se comprueban las huellas de los PDF de cada idioma. Si una
edición posterior cambió alguna huella o el conjunto de idiomas, el
guardado devuelve un conflicto de revisión.

La URL `/cv/:token` usa una proyección anónima separada. El lector público
recibe el documento del idioma seleccionado y su contenido exportable;
la oferta, el ledger, los IDs de origen y el análisis privado permanecen
en sus rutas autenticadas. El endpoint se sirve sin caché persistente y
despublicar retira la lectura y la descarga. La autoridad vigente del
titular también condiciona el acceso al enlace. Mientras la cuenta o su
acceso a Nodia CV estén inactivos, la lectura y la descarga devuelven 404.
Al restablecer la autoridad, la publicación vigente vuelve a estar
disponible en la misma dirección. Un render para otra plantilla vuelve a
comprobar la revisión publicada y la autoridad antes de entregar el PDF.
Ese render dispone de capacidad propia en el proceso de Server. El cliente
presenta HTML semántico. El JSON público también admite agentes que sólo
leen HTTP.

## Consecuencias

- Un cambio sincronizado puede eliminar el idioma que pedía el visitante.
  La página abre la variante vigente y oculta el control de idioma al
  quedar una sola.
- Cada idioma de una oferta usa su propia admisión y recibo bajo la
  selección explícita. Guardar ambos requiere dos artefactos verificados.
- El modo demo conserva un modelo equivalente en IndexedDB para edición,
  copia y sincronización de CV general.
- Revertir la migración exige preservar antes los datos de las variantes
  y las direcciones públicas. La migración interrumpe un rollback que
  descartaría esos datos.

## Referencias

- [Plan de Nodia CV](../../mvp/113-nodia-cv-implementation-plan.md)
- [Revisión verificada de PDF](ADR-119-nodia-cv-owned-generation-and-verified-pdf.md)
- [QA de Nodia CV](../../QA/nodiaCV.md)

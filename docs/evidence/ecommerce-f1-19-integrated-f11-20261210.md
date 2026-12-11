# EC-F1-19 — Integración de F1.1

Ronda del 2026-12-10. La base funcional es `64ad12903` de
`codex/nodia-ecommerce-f0-implementation`, sobre `93ae44da8` de
`development`. El alcance es F1.1 con Almacén Naranjo y Casa
Bruma, PostgreSQL descartable y una sola build de vitrina para ambos
hosts. Los datos y sesiones son sintéticos.
[Casos de F1.1](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-19--integración-y-qa-por-alcance) ·
[Suite](../QA/nodiaEcommerce.md#repetir-el-cierre-integrado--ec-f1-19).

## Carril de CI

La CI conserva las cinco integraciones de tienda, borrador,
administración, dominio y proyección básica. La suite de Server
agrega catálogo público y transferencia cuando cambia un contrato de
Ecommerce. Usa el artefacto compilado de la vitrina del mismo SHA y
run en las dos integraciones cruzadas de publicación y caché.

Un cambio exclusivo de la vitrina valida esos cruces en el job de
Ecommerce con la compilación de Server que necesitan sus fixtures.
El clasificador contempla el módulo Ecommerce y sus contratos
compartidos de Productos, imágenes, ámbito y almacenamiento.
La validación local usó actionlint 1.7.12, sintaxis Bash y 28
pruebas de clasificación, gate y selección de CD. Una prueba
quedó omitida en Windows.
[Workflow CI](../../.github/workflows/ci.yml) ·
[Suite cruzada](../../ops/ci/run-ecommerce-storefront-checks.sh).

La primera ejecución del PR se detuvo al resolver la referencia
de `upload-artifact`. Se corrigió el SHA para usar el commit
oficial de v7.0.2.
[Primer intento de CI](https://github.com/oscarvalenzuela25/Nodia/actions/runs/48702201916/job/149704636563).

## Pruebas locales

Builds y verificaciones con Node.js 24.22.2. Los hashes identifican
los puntos de entrada compilados de la ronda.

| Componente | Resultado | SHA-256 |
| --- | --- | --- |
| Server | Compilación, lint y 86 pruebas focalizadas. | `7ba4062fcb34b66f23db4b4653a07e993dbac07f59878bdf38f834d0d6261572` |
| Client | Tipado, lint, build y 60 pruebas focalizadas. | `d0c6fca06c54ad19fff40835cb3f4d3ba8a0c52c941b5f0887c7183de468e219` |
| Vitrina | Tipado, lint, build, 33 pruebas unitarias y nueve del runtime compilado. | `c9190dd700286cdfa77c7b96a4efc06eb31ee601027b75c910f82b760e71993f` |

El SHA de Server corresponde a `dist/main.js`, el de Client a
`dist/index.html` y el de vitrina a `build/server/index.js`.

Pasaron las nueve integraciones de Ecommerce desde `nodia-server`.
También pasó la regresión de Negocios de 49 comprobaciones sobre
POS, publicación comercial, recibos y escrituras concurrentes de
productos. Los fixtures usaron Nest compilado y PostgreSQL 16.

| Casos | Comprobación |
| --- | --- |
| EC-QA-02 y 03 · Dominio y autoridad | Verificación DNS/TLS en laboratorio, alias y canónico, revocación y acceso a borradores y recibos por negocio y tienda. |
| EC-QA-04 y 05 · Fichas y medios | Fichas simples y variantes ligadas al SKU vigente, oferta de cero, galerías privadas, publicación por revisión, medios públicos por host y retiro. |
| EC-QA-06 · Transferencia | Shopify actual y anterior, ensayo por grupo, reintento con la misma clave, selección parcial, revocación y reimportación con SKUs de la otra tienda. |
| EC-QA-07 · Descubrimiento | HTML inicial, catálogo, categorías, paginación, búsqueda con `noindex`, canónico, sitemap e invalidación de fichas y secciones. La prueba usa documentos calientes y un acuse demorado para comprobar el retiro. |

## Recorrido integrado en Edge

Se usó Edge 158.0.4370.61, Client compilado en el puerto 5319,
vitrina compilada en 5320 y Server en 65307 con PostgreSQL 16.15 y
migración `1794360000000`. Los hosts de la ronda resolvieron al mismo
runtime por HTTP de laboratorio, con canonical HTTPS y `noindex`.
Visitante y operador usaron contextos distintos y la cuenta de Market
tuvo rol `super_admin`.

| Casos | Resultado |
| --- | --- |
| EC-QA-01 y 08 · Market | Antes de activar Ecommerce hubo cero consultas de esa pestaña. Activar estaba deshabilitado mientras faltaba publicar contenido. Se confirmó la publicación de Naranjo y Bruma y cada negocio conservó su hostname canónico. |
| EC-QA-04, 07 y 20 · Comprador | Los dos hosts cargaron nueve módulos coincidentes. Naranjo se comprobó a 1440 y 768 px y Bruma a 390 px. Volver de una ficha recuperó la búsqueda y su foco. Las variantes de muestra mostraron $890 y $16.990. Arroz conservó su precio de cero. Se observó la portada prioritaria y el estado de imagen ausente. |
| EC-QA-02, 05 y 07 · Cambios públicos | El slug `pan` devolvió dos fichas propias en caché caliente. Al editar título y slug en Market, el borrador quedó privado hasta confirmar. Tras publicar, el slug nuevo devolvió `200` y el anterior `308`. Retirar desde Market devolvió `200` y dejó el documento y su derivado en `404`, quitó el slug del sitemap y conservó Bruma en `200` con hit. Bruma rechazó el medio de Naranjo y el runtime devolvió `404` para el host ajeno. |
| EC-QA-01 y 07 · Restauración | Bruma restauró contenido como revisión 3. El visitante comprobó el cambio con JavaScript desactivado. Naranjo conservó su publicación. |
| EC-QA-06 · Alta comercial y vínculo | El archivo Shopify preparó una revisión `202`. Productos creó dos SKUs con `201`. Market confirmó uno de los dos borradores válidos con `202`. Los CSV se exportaron por separado y Bruma mostró la revisión de transferencia a 390 px sin desborde. |

Capturas locales en `output/playwright/` con prefijo
`ecommerce-f1-19-`. Se conservaron la vista previa y la ficha
pendiente en Market, Inicio de Naranjo, ficha móvil de Bruma y la
transferencia de ambas tiendas.

Pausar la API de prueba cambió los inicios de ambos dominios de
`200` con hit a `503`, con `noindex` y `Retry-After: 5`. Al
reanudarla los dos recuperaron `200` con hit.

En el panel se observaron errores de miniaturas del almacenamiento
sintético y del SDK de Google en el login. Las imágenes públicas
comprobadas se decodificaron. El cierre de sesión devolvió `204` y
se retiraron navegador, puertos, contenedores, redes y credenciales
temporales de la ronda.

## Límite de la ronda

La entrega de F1.1 se integra en `development`. El proyecto
`nodia-ecommerce-pilot.pages.dev` conserva su captura sintética
mientras EC-F1-20 prepara la publicación conectada. La adopción
del catálogo real corresponde a EC-F1-21.

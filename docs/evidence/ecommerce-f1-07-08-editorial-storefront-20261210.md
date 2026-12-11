# EC-F1-07 y EC-F1-08 — Administración editorial y vitrina

Ronda local del 2026-12-10 sobre la base `e56d77fd5` de
`codex/nodia-ecommerce-f0-implementation`. Se usaron dos negocios
sintéticos, PostgreSQL 16, Server compilado, Nodia Client servido por
Vite y el mismo build de vitrina para los dos dominios. El laboratorio
resolvió ambos hosts y sirvió derivados con almacenamiento de prueba.
[Suite de QA](../QA/nodiaEcommerce.md#administración-editorial-y-vitrina--ec-f1-07-y-ec-f1-08) ·
[Controles de Market](../features/nodia-ecommerce/implementation/client-and-storefront.md#ec-f1-07--administración-de-tienda-y-catálogo) ·
[Contrato de contenido](../features/nodia-ecommerce/implementation/shared-runtime.md).

## Resultados

| Caso | Resultado observado |
| --- | --- |
| ECO-23 · Entrada y activación | Market hizo cero consultas de Ecommerce antes de seleccionar el tab. El enlace de Contenido abrió la tienda correcta. La activación permaneció deshabilitada antes de publicar. Tras confirmar contenido y activar desde Inicio, cada negocio mostró su propio enlace canónico. |
| ECO-24 · Borrador y vista previa | Pasar de Contenido a Configuración y volver conservó el color editado de Naranjo. Ambas tiendas guardaron una portada y la vista previa cargó sus bytes privados, su navegación y productos de su catálogo. Se comprobó Contacto en móvil para Naranjo y Nosotros para Bruma. La integración rechazó el medio y la revisión ajenos y verificó que el borrador quedaba fuera de la entrega pública. |
| ECO-25 · Publicación y restauración | Market publicó las revisiones 1 y 2 de ambas tiendas. Restaurar la revisión 1 de Bruma desde su historial creó la revisión 3 y devolvió su portada al estado anterior. Naranjo conservó su imagen. La integración recuperó el mismo recibo al repetir la intención y conservó el puntero previo ante un fallo del recibo. También rechazó una revisión de edición obsoleta. |
| ECO-26 · Identidad y catálogo | En Naranjo, el teclado abrió Bebidas. La búsqueda de leche conservó la categoría. Seleccionar 500 mL mostró $890. Volver recuperó la URL y el foco de la ficha. Una ficha sin foto conservó título y navegación. En Bruma, Textiles abrió Funda de cojín y Oliva mostró $16.990. Se comprobó el layout a 1440, 768 y 390 px. Ambos hosts cargaron nueve módulos coincidentes. |
| ECO-27 · SEO y caché | Con JavaScript deshabilitado y 390 px, el HTML inicial respondió desde ambos hosts con canonical HTTPS y `noindex` de laboratorio. La búsqueda conserva `noindex` y la variante enlaza a la ficha canónica. Las portadas devolvieron dimensiones y prioridad de carga. La integración calentó Inicio y Preguntas frecuentes, comprobó el retiro de la sección de la ruta y el sitemap y su recuperación al restaurar. Renombrar una categoría de Naranjo actualizó Inicio y mantuvo el hit de Bruma. El cambio de canónico conservó la redirección del alias. |

Las imágenes de marca se eligen entre los derivados listos de las
galerías publicadas de la misma tienda. El contenido inicial se puede
publicar con texto y colores. Las fichas mantienen sus precios y
variantes en Productos y su publicación en Publicaciones.

## Verificación repetible

- **Server.** Node.js 24.22.2. Compilación, lint y 7084 pruebas exitosas
  con una omitida en 420 archivos. Se usaron seis workers y
  `--testTimeout=15000`. La migración aditiva
  `1794350000000` pasó el ensayo de backfill de contenido histórico,
  claves de ámbito, activación, restauración y rollback. El rollback
  rechazó descartar historial creado con el contrato nuevo.
- **Integración.** Construir Server y vitrina. Desde `nodia-server`,
  ejecutar `node test/business-ecommerce-content-and-storefront.integration.mjs`.
  También pasaron `business-ecommerce-store-admin.integration.mjs`
  y `business-ecommerce-storefront-cache.integration.mjs`.
- **Vitrina.** Tipado, lint, build, 33 pruebas unitarias y nueve del
  runtime compilado. SHA-256 de `build/server/index.js`
  `c9190dd700286cdfa77c7b96a4efc06eb31ee601027b75c910f82b760e71993f`.
- **Client.** Build, lint y 42 pruebas enfocadas en once archivos de
  Ecommerce de Market. El recorrido usó una cuenta sintética
  `super_admin` y los dos negocios desde sus rutas normales. También
  se abrió el historial de Bruma con la UI en inglés.

Capturas locales en `output/playwright/` con el modal de Market
(`ecommerce-f1-07-market-preview.png`), Inicio de Almacén Naranjo
(`ecommerce-f1-08-naranjo-inicio.png`) y la ficha de Casa Bruma en
móvil (`ecommerce-f1-08-bruma-ficha-movil.png`).

Se cerró sesión desde Market con HTTP 204. Se retiraron el navegador,
los procesos de Client y vitrina, tres contenedores y la red de
laboratorio. Se comprobó que los puertos de la ronda quedaron libres.

La ronda cubre el origen y los dominios sintéticos. La verificación de
DNS/TLS público, el CDN y el tráfico comercial corresponde al piloto.
EC-F1-06 queda pendiente con el alta repetible y la importación/exportación.

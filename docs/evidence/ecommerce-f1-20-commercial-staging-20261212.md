# EC-F1-20 · Paquete, staging y migración comercial

12 de diciembre de 2026, America/Santiago. Rama
`codex/nodia-ecommerce-f0-implementation`.
[Plan de entrega](../features/nodia-ecommerce/implementation/verification-and-rollout.md#ec-f1-20--paquete-staging-y-migración) ·
[QA del candidato](../QA/nodiaEcommerce.md#ec-f1-20--staging-comercial).

Pasaron el empaquetado, la adopción del SSR en staging aislado, el
recorrido comercial simulado y el ensayo de avance y recuperación
de PostgreSQL. La aceptación remota requiere el recibo de CI del
candidato publicado en GitHub. Compras reales deshabilitadas y corte estable
en pausa. La calificación con cuentas de Fintoc autorizadas queda
para el final.

## Paquete SSR

El paquete comercial sella el build de React Router, los módulos
del runtime, el manifiesto y el lockfile de la vitrina. El verificador
comprueba el SHA, run e intento en CI, el runtime Node, la revisión
de configuración y contratos, y el inventario de archivos con hashes.
Stage instala las dependencias bloqueadas en su directorio y vuelve
a comprobar los archivos sellados tras correr el recorrido.

| Prueba local | Resultado |
| --- | --- |
| Fuente | Base `4b7c4d7cab915d16bb900e3a3f5164199554567a` con cambios locales. Recibo identificado como `worktree`. |
| Herramientas | Node 24.22.2, Chrome 158.0.8127.109 y PostgreSQL 16.15. |
| Paquete | 45 archivos. El manifiesto y el árbol conservaron sus hashes después de instalar 140 paquetes y ejecutar el navegador. |
| Manifiesto SHA-256 | `399f3fc66185aaba19c8b0d30bf8da68736be36518fdb67fed76fa7a7101e210` |
| Árbol SHA-256 | `d8686ac168fa1f4864f0c6f506044022a645d39566259edcd7a1491b3fb19546` |
| Entrada SSR SHA-256 | `91fa4f29e3e87c9ce9c386917762778ef175b95fb2f12da4922a74a57e1eaf5d` |
| Verificador | Pasaron 244 pruebas de scripts de CI, con 12 omitidas por las condiciones del host. El verificador incorporó cinco casos. Cubrieron determinismo, artefacto ausente, contenido alterado, intento o SHA incompatible, paquete local en la vía de CI, dependencias instaladas y divergencia de contrato o runtime. |

CI publica Server, Market y el SSR como artefactos de un solo
intento. El job `ecommerce-commercial` exige sus IDs, verifica los
digests al descargar, ensaya las migraciones y adopta el SSR con
los mismos bytes. El recibo de staging se guarda como
`ecommerce-commercial-staging-<sha>-<run>-<intento>`.
El preview estático de catálogo conserva su flujo de publicación.

## Adopción en staging aislado

Una misma compilación sirvió Naranjo y Bruma. El proceso Node
`runtime/start.mjs` verificó el canónico por host, un fallo de
caché seguido de un acierto y recuperación de la caché después
de reiniciar el mismo runtime. El checkout de ese origen respondió 404
y su intento de escritura respondió 405.

Los dos dominios `.example.test` del adaptador sintético verificaron
el certificado por host con TLS 1.3 y entregaron los mismos bytes
de assets que el paquete. Playwright comprobó checkout pausado
`409`, preflight `404` sin CORS, escritura desde un origen cruzado
`403`, host ajeno `400`, CSRF ausente `403` y cuerpo excesivo
`413`. Compras habilitadas en memoria sólo durante el escenario
sintético. Naranjo completó un despacho y un retiro con tarjeta,
y Bruma un despacho por transferencia. Pasaron recuperación
del acuse, entrega, retiro, devolución, reembolso parcial y
cancelación con reembolso total. Los informes por tienda cerraron
en CLP 8.150 capturados y 1.290 reembolsados para Naranjo, y
CLP 17.980 capturados y reembolsados para Bruma. Las compras quedaron
cerradas en ambos hosts. Se eliminaron los recursos temporales.

## Migración y recuperación

El ensayo usó el paquete publicado
`backend-b81eddaf22cc-7b7cfb897787`, verificado por SHA-256
del ZIP y su recibo de CD. El binario anterior usó su propio lockfile
en un entorno aislado. Las 113 migraciones previas coincidieron
byte a byte entre los dos paquetes. Se aplicaron 17 migraciones
aditivas hasta 130. La operación se ensayó con los escritores
anteriores en pausa. El módulo Nest anterior comprobó el mismo SKU
público y el rechazo del borrador privado antes y después del avance.
[CI de Server](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49055393392) ·
[CD de la base](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49056748640).

PostgreSQL 16 restauró un respaldo sintético de 817.898 B en
una segunda base. SHA-256
`d06cb97f82587fbb05a3515049704a0cd581022dd6bc5a2a5eec24b2846b8459`.
Un fallo diferido al confirmar revirtió el lote completo. La
aplicación posterior terminó en 962 ms de laboratorio y la
repetición encontró cero migraciones pendientes. El candidato
conservó índices, catálogo, pausa comercial y aislamiento por
tienda. Una venta POS de 1,25 kg conservó su recibo idempotente y
la apertura de inventario compartido se registró una sola vez.
Pasaron además 49 comprobaciones de POS, 11 de OCR con extracción
sintética y la restauración de un intento abierto de EC-F1-19.

Para el ensayo reproducible en CI se usa el prefijo F1.1 de los
artefactos compilados del candidato. El ensayo adicional de
laboratorio usa el `dist` verificado del Server publicado y su
lockfile propio. La comprobación con el binario anterior cubrió
lecturas de catálogo. La migración mantiene en pausa sus escritores
antes de adoptar Server y worker del candidato.

## Reproducción

Con los builds de EC-F1-19 y Node 24.22.2, ejecutar desde la raíz.

```sh
node ops/ci/ecommerce-commercial-artifact.mjs pack-lab .tmp/ec-f1-20-commercial/candidate-lab
node ops/ci/ecommerce-commercial-artifact.mjs verify-lab .tmp/ec-f1-20-commercial/candidate-lab
npm ci --prefix .tmp/ec-f1-20-commercial/candidate-lab/app --omit=dev --ignore-scripts --no-audit --no-fund
EC20_STOREFRONT_DIR="$PWD/.tmp/ec-f1-20-commercial/candidate-lab/app" node ops/lab/ecommerce/commercial-candidate.browser.mjs
node ops/ci/ecommerce-commercial-artifact.mjs verify-lab .tmp/ec-f1-20-commercial/candidate-lab --installed
node nodia-server/test/business-ecommerce-release-migration.integration.mjs
```

Los recibos y capturas están fuera de Git en
`output/playwright/ec-f1-20/`. Los logs de trabajo se guardan
en `.tmp/ec-f1-20-commercial/`.

## Puerta de continuidad

La ejecución local aporta evidencia de staging sintético. El
candidato publicado es `a8ccf6a9bb3689fdb96b08dc4e25e985e4418244`.
GitHub generó el paquete SSR en el run `49058362787`, intento 1.
El ZIP del artefacto `16653160076` coincidió con el SHA-256 oficial
`fcbda98e43d807137cafa9d15a49bd9ee2268122aedc5fb889422e287eefd2f8`.
El verificador leyó los 45 archivos sellados y la identidad exacta.
[Paquete SSR de GitHub](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49058362787/artifacts/16653160076).

Server terminó en `failure` en la comprobación de instalación
limpia. La aserción de `database-setup.integration.mjs:162`
comparaba el catálogo inicial con cinco módulos. La migración
`1794390000000` registra también `ecommerce_settings` en Ajustes.
La colisión de tabla que figura antes en el log fue inducida por
el fixture de reversión de Market Lists. El fallo que detiene el
job es el desajuste del catálogo esperado.
[Log de Server](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49058362787/job/150904200391).

El 13 de diciembre, hora de Santiago, el run cerró en `failure`.
Client, la vitrina y los controles de cambios terminaron con éxito.
El job comercial de staging quedó `skipped` por su dependencia
de Server. En ese intento EC-F1-20 quedó abierto y EC-F1-21 en espera.
El ajuste identificado fue actualizar la prueba de instalación limpia
para registrar el módulo y comprobar sus permisos. La puesta en
servicio del dominio estable y las compras reales permanecen en pausa.
[Nodia CI](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49058362787).

### Corrección de la instalación limpia, 2026-12-13

El catálogo esperado incluye `ecommerce_settings` bajo
`general_settings`. El bootstrap conserva sus cuatro asignaciones
de Core. Node 24.22.2 y PostgreSQL 16 desechable confirmaron las
47 comprobaciones de la prueba completa, incluyendo Market Lists,
preservación de datos anteriores, reversión y concurrencia.
La selección de CI incluye ahora la instalación limpia como entrada
del control comercial. Así, un cambio de esta prueba vuelve a comprobar
los tres builds y la adopción del paquete en staging.

### Cierre del staging comercial en CI, 2026-12-13

La CI del commit `6efe978e1fb1d5e53ba74455485079ecfc639dc0`
terminó en `success`. El run `49062638993`, intento 1,
aprobó la instalación limpia, la migración desde F1.1 y el
ensayo del paquete SSR en staging aislado. El recibo verificado
corresponde a ese commit y a tres pedidos sintéticos en dos tiendas.
Usó Node 24.22.2, PostgreSQL 16.16 y Chromium 151.0.7922.34.
Las dos vitrinas bloquearon el checkout fuera del ensayo.
El ZIP del recibo coincide con el SHA-256 de GitHub
`f4c5c3f6ee5b0b3c0d3734ee8e5b536bf71636fc111ae3e8a16f16df4f31e77d`.
[CI](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49062638993) ·
[Paquete SSR](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49062638993/artifacts/16654532068) ·
[Recibo de staging](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49062638993/artifacts/16654759561).

EC-F1-20 comercial queda verificado. Sigue la preactivación
de EC-F1-21. Las compras reales y el corte estable siguen en pausa.

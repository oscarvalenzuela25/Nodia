# Entregas de contenido de LinkedIn · Nodia CV

Ronda del 2026-12-18. La línea base productiva era
`f25e2ca52403a8bbdde2533b422609cd2825783a`, con el mismo árbol de
aplicación que `development` en `3674c7320`. Los árboles de Gemini y del
host nativo de Codex conservaron sus huellas. V1 entrega edición manual en
cuenta y demo. V2 incorpora generación sólo en cuenta.
[CD de la línea base](https://github.com/oscarvalenzuela25/Nodia/actions/runs/49975474040) ·
[Plan123](../mvp/123-nodia-cv-linkedin-content-plan.md).

## Validación de candidatos

| Entrega | Server | Client |
| --- | --- | --- |
| V1 | Build y `knowledge:check`, lint sin errores, 76 pruebas focalizadas e integraciones de perfiles y PDF en PostgreSQL 16. El paquete contiene sólo la migración LinkedIn `1794580000000`. | TypeScript, lint focalizado, build con demo activa y 170 pruebas de CV y demo. El paquete carece del módulo de generación de LinkedIn. |
| V2 | Build y `knowledge:check`, lint sin errores, 334 pruebas focalizadas e integraciones de perfiles y Agentic en PostgreSQL 16. El ensayo Agentic usó fixtures sin inferencia. | TypeScript, lint, build con demo activa y 177 pruebas de CV y demo. Se mantuvo la edición manual de V1 en demo. |

Server emitió siete advertencias de lint preexistentes en ambos builds.
La matriz de inferencia real de V2 conserva 40 de 40 combinaciones
aprobadas en Medio en su entorno de QA.
[QA V1](nodia-cv-linkedin-v1-local-20261217.md) ·
[QA V2 real](nodia-cv-linkedin-v2-real-20261218.md).

## Respaldo y ensayo de migraciones en laboratorio

Se restauró una copia histórica cifrada de `nodia_lab` en PostgreSQL 16.15.
Se cotejaron 102 tablas, 4.693 filas, 37 secuencias y el historial de 49
migraciones. Para ensayar los candidatos de entrega se preparó otra base
con el prefijo exacto de 133 migraciones. Se cifró y restauró un respaldo
antes de cada salto y se cotejó el contenido y el historial.

| Entrega | Aplicación comprobada | SHA-256 del respaldo cifrado | SHA-256 del recibo de restauración y migración |
| --- | --- | --- | --- |
| V1 | 133 → 134. Sólo `CreateNodiaCvLinkedInContents1794580000000`. Cero pendientes. | `2869641b041eec21454c9612f5f46c98a55756d6139cb0716f9deee18078808f` | `19ff8da402bf6774c3a750b5b4483f1f47e8fdbe5c160eedec4925ba3c908c4e` |
| V2 | 134 → 135. Sólo `AddNodiaCvLinkedInGenerations1794590000000`. Cero pendientes. | `3a1298af39f68f544a3783b7da0c9c3e4a2ad57ff4d870a7438bceffb0480a0d` | `71bc31f00cdd5696c0a646ac7c822f4dc03ffcf59044ee7d60753ad5ca6d1a52` |

V2 conservó la revisión 7, el contenido ES/EN y la fecha de actualización
del registro de LinkedIn creado con V1. En ambos saltos la API respondió
HTTP 200, el worker inició y PostgreSQL y Redis respondieron. Se
comprobaron cero operaciones de IA y se retiraron los servicios, bases y
respaldos temporales del ensayo. Los recibos de laboratorio identifican
las restauraciones efectuadas allí.

- SHA-256 del registro ES/EN conservado
  `3a065010fbfafdb1aedfca676a4c1014130797ef8146fed9aec14ff9e084c866`.
- Recibos de salud V1 y V2
  `88f4040f595b7031cb152cf2ff35bbaba6cd8a4bc60ec96b6bd180aa20d2490d` y
  `687fa66757f9db0b1e947c729a5f17af2286636b91f7f143c76f09ecff7c8c7d`.
- Recibo de limpieza
  `251108d6a75ae2b7f0979743faac17c10f844c7d489d96d9baf647ac7135043e`.

## Corrección del control de producción

El primer commit de V1 en `master`, `3f55e6d7f`, quedó bloqueado en
Client. El test fijaba `/api/v1` en la ruta recibida por Axios aunque la
URL base de producción ya incluía ese prefijo. Se reprodujo ese
resultado bajo una base prefijada y se verificó el test corregido con
ambas configuraciones. Production CD registró cero ejecuciones para ese
commit. [Primera CI de producción](https://github.com/oscarvalenzuela25/Nodia/actions/runs/50233027141) ·
[Corrección V1](https://github.com/oscarvalenzuela25/Nodia/pull/258).

Se recuperó el corte V1 en `development` mediante un revert de la
integración V2, que aún no había llegado a producción. El código de
aplicación y la migración de V1 conservaron los mismos bytes. La prueba
de V2 que usaba el prefijo fijo se ajustó al construir la ruta esperada.

Después del ajuste pasaron las suites completas de Client con demo
habilitada y una URL de prueba que terminaba en `/api/v1`. V1 pasó
4.078 pruebas en 538 archivos y V2 pasó 4.085 en 539 archivos.
[Reglas de prevención](../../ERRORES.md#rel-012--la-prueba-de-linkedin-asumía-un-prefijo-de-api-fijo).

## Punto de reanudación

V1 corregida entró a `master` como `f4710c7639481b7652ee1aea3aef6de6448c6e8b`.
Al pausar, su CI seguía en curso y GitHub todavía no registraba un CD
para ese SHA. La automatización del repositorio puede iniciar el CD
cuando esa CI termine bien. Los monitores locales quedaron detenidos.
[Promoción V1](https://github.com/oscarvalenzuela25/Nodia/pull/259) ·
[CI de producción V1](https://github.com/oscarvalenzuela25/Nodia/actions/runs/50239755252).

V2 quedó en el PR borrador `#260` con la CI de integración aprobada.
Primero verificar el recibo de entrega y el smoke público de V1.
Después integrar V2 y promoverla por separado. El respaldo y los
ensayos de laboratorio de ambas migraciones ya se completaron.
[PR V2](https://github.com/oscarvalenzuela25/Nodia/pull/260) ·
[CI de integración V2](https://github.com/oscarvalenzuela25/Nodia/actions/runs/50237132782).

## Publicación V1

La promoción `#259` publicó el commit
`f4710c7639481b7652ee1aea3aef6de6448c6e8b`. El paso de Server
terminó a las `06:50:33 UTC` del 18 de diciembre. El siguiente
paso publicó Client en Pages y verificó 13 recursos de la PWA.
El recibo de entrega confirmó ambos componentes completos. El
actualizador validó el respaldo fresco antes de migrar y
comprobó API, worker e historial de migraciones después del arranque.
[Promoción](https://github.com/oscarvalenzuela25/Nodia/pull/259) ·
[CI de master](https://github.com/oscarvalenzuela25/Nodia/actions/runs/50239755252) ·
[CD](https://github.com/oscarvalenzuela25/Nodia/actions/runs/50242207271) ·
[Controles del actualizador](../../ops/production/backend_update.py).

- Server `backend-f4710c763948-f2cadedbafd3`, operación
  `a24dc6443aa60f13d78d043108f1a70a`.
- Client `client-f4710c763948-d17d7dce5095`, despliegue Pages
  `7d52ef32-f7c7-4206-aacc-d255a7f9a934`, PWA pública
  `9fcb11abdf18b7ffab969d32`.
- Recibo `delivery-receipt-50242207271-1`, SHA-256
  `3c65ca20a4d47dce89575370cb24b7d9082a64254777d767ecf7361b354c0a87`.

El smoke externo del 18 de diciembre verificó HTTP 200 en la API,
401 para sesión anónima y contenido manual sin sesión y 404 para
la ruta de generación que introduce V2. En Pages el editor de
LinkedIn de la demo guardó y reabrió el borrador tras recargar.
El perfil sintético se eliminó, IndexedDB recuperó su estado
original y se registraron cero llamadas de producto y cero
errores de JavaScript. La demo de V1 mostró el editor manual.
SHA-256 del informe de navegador
`73c2dbb5aafa3fde11e62b2c29edcdd4feb070999043f421e78e20835bcc34ab`.

## Publicación V2

La promoción `#261` integró V2 después de verificar V1 y publicó
el commit `ebffd1d08f0fe8334edb9c908455610f6b83fce3`. El paso de
Server terminó a las `22:06:57 UTC` del 18 de diciembre después
de validar el respaldo y la migración. El siguiente paso publicó
Client en Pages y verificó 13 recursos. Ambos componentes quedaron
completos en el recibo.
[Promoción](https://github.com/oscarvalenzuela25/Nodia/pull/261) ·
[CI de master](https://github.com/oscarvalenzuela25/Nodia/actions/runs/50394374693) ·
[CD](https://github.com/oscarvalenzuela25/Nodia/actions/runs/50397049865).

- Server `backend-ebffd1d08f0f-4a9c8a94b49d`, operación
  `b13f06647df0473f2ac13631083903b7`.
- Client `client-ebffd1d08f0f-03bb4388952f`, despliegue Pages
  `0198e657-55b0-496a-a2c2-04b08488e353`, PWA pública
  `41f1ecae8885cf4a6c774918`.
- Recibo `delivery-receipt-50397049865-1`, SHA-256
  `e10e4072b6666641993f674df09d76e4d0cbd04f8eba210aa1d336948c48b707`.

La API pública devolvió 200. Las rutas de sesión, edición manual
y generación devolvieron 401 al consultarlas sin sesión.
En Pages, la demo guardó el borrador de LinkedIn y lo reabrió
tras recargar. El módulo de generación se sirvió como JavaScript
y la demo conservó la edición manual. El perfil sintético se
eliminó e IndexedDB recuperó su estado original. Se registraron
cero llamadas de producto y cero errores de JavaScript.
SHA-256 del informe de navegador
`0ab887be6fd6d6312c9c857498f3ba4543a3c66a8371ea51059c79d037619e74`.

El smoke de producción verificó demo y guardas HTTP. Las pruebas
funcionales autenticadas y las 40 inferencias reales en Medio
corresponden al laboratorio.

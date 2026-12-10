# EC-F0-08 — Pestaña Ecommerce en Market

Ensayo local del 2026-12-10 en `codex/nodia-ecommerce-f0-implementation`.
La base comparada es `f03009846`, que incorpora `origin/development`
`4ff848bfb`. Client y Server se construyeron con Node 24.22.2.
PostgreSQL 16.15 y Redis 7.4.11 se ejecutaron en Docker Desktop, con
red, usuario PostgreSQL y datos sintéticos de laboratorio. La build de
Client incluyó modo demo y sirvió la API por el mismo origen de loopback.

[Contrato](../features/nodia-ecommerce/implementation/market-f0.md#ec-f0-08--entrada-y-carga-exclusiva-por-activación) ·
[Casos QA](../QA/Negocios.md#ecommerce-en-market).

## Server y PostgreSQL

- El arnés HTTP compilado ejecutó 23 GET con JWT de laboratorio. Comprobó
  respuesta vacía, tiendas de dos negocios y el acceso de dueño y
  `super_admin`. Verificó el rechazo de colaboradores y actores ajenos,
  UUID y parámetros inválidos, y la revocación de rol, módulo y sesión.
  El resultado privado y el 404 de ámbito llevan `Cache-Control: private, no-store`.
- La migración `CreateEcommerceStores1794260000000` conserva las filas de
  Negocios. PostgreSQL rechaza filas duplicadas por negocio o con FK inválida.
  La reversión se rechaza con tiendas guardadas. El ciclo de revertir sin
  filas y reaplicar pasó con los datos de Negocios intactos.
- La instalación completa aplicó 102 migraciones. API base y Swagger
  respondieron 200. La regresión existente de Core y Market Lists pasó
  47 comprobaciones. El nuevo caso quedó en el job Server de CI.

[Integración HTTP y migración](../../nodia-server/test/business-ecommerce-store.integration.mjs) ·
[Workflow](../../.github/workflows/ci.yml).

## Grafo y presupuesto

| JS | Base gzip | Candidato gzip | Diferencia |
| --- | ---: | ---: | ---: |
| Imports estáticos desde la entrada de Client | 581 002 B | 581 445 B | +443 B |
| Unión estática de entrada, listado y detalle de Negocios | 941 238 B | 943 196 B | +1 958 B |
| Chunk diferido de Ecommerce | — | 1 794 B | +1 794 B al abrir |

Medición reproducible del manifiesto Vite con gzip nivel 9 por archivo,
sumando cada JS una vez. El chunk `EcommerceTab-Cet1wk7K.js` pesa
3 616 B sin compresión. Está en `dynamicImports` del detalle y en la lista
PWA de caché bajo demanda. Queda fuera de los imports estáticos medidos,
el HTML de entrada y el precache de la PWA y del lector offline.

Build base `375bd4f7202dced256b4f182`. Candidato
`83921be7c87b703536261372`. La medición corresponde al tamaño del grafo local,
con las mismas versiones de dependencias.


## Navegador

Edge 158.0.4370.61, Playwright CLI 0.1.25. Una cuenta sintética
`super_admin` en el navegador. Almacén Naranjo es el negocio propio con
tienda. Casa Bruma pertenece a otro actor y empieza sin tienda.

| Caso | Resultado observado |
| --- | --- |
| NEG-EC-01 | Cero descargas del chunk y cero GET de tienda desde Negocios, Overview, Productos, su ficha, Proveedores, Facturas y Listas. Pasar el puntero y mover el foco a Ecommerce tampoco inició carga. Recargar Listas con la PWA activa dejó el chunk fuera de Cache Storage. |
| NEG-EC-02 | Enter sobre Ecommerce descargó el chunk y ejecutó un GET. Volver por el historial reutilizó la lectura fresca del mismo negocio. El enlace directo con UUID en mayúsculas consultó su ID canónico. El panel mantuvo selección y ancho a 320, 390 y 1440 px. El selector móvil abrió Ecommerce en Casa Bruma y mostró el estado vacío. |
| NEG-EC-03 | Un 404 de transporte en el chunk y un 503 en el GET se recuperaron con sus botones de reintento y dos intentos por recurso. El 503 mostró el mensaje de error de prueba. Se conservó el documento. El GET real de Almacén Naranjo terminó en `net::ERR_ABORTED` en el navegador al salir del panel y la respuesta tardía quedó fuera de Casa Bruma. |
| NEG-EC-04 | Cerrar sesión devolvió 204. El enlace privado mostró el bloqueo de sesión con cero solicitudes de Ecommerce. Un negocio creado en el demo conservó Productos y omitió Ecommerce al navegar y al pedir el enlace directo. La matriz HTTP cubrió los demás roles. |

El primer recorrido automatizado alcanzó el límite de ráfaga de la API
y recibió 429 en Listas y Ecommerce. La ronda final espació los pasos
para respetar el límite por defecto. Los fallos 404/503 se inyectaron
en el navegador del laboratorio. Los demás GET de tienda fueron reales.

## Comprobaciones de repositorio

- Client compiló tipos y assets. ESLint pasó. Las pruebas focales de
  detalle, ámbito de sesión y transporte aprobaron 16 casos. La suite
  completa aprobó 3 917 pruebas en 501 archivos.
- Server compiló y Oxlint pasó con dos avisos previos. Pasaron 30 pruebas
  de política HTTP y 6 950 unitarias en 408 archivos, con una omitida.
  Una prueba de IA agotó su tiempo en la primera ronda global. Pasó
  aislada y en la repetición global con dos workers.
- Actionlint verificó el workflow. El compilador de conocimiento
  validó las fichas candidatas de Ecommerce como borradores.

La cuenta cerró sesión y el navegador de prueba se cerró. Se retiraron
los contenedores, la red y el archivo de sesión sintética del laboratorio.

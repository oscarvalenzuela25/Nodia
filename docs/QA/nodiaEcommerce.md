# QA de Nodia Ecommerce

[QA por producto](README.md) · [Plan de verificación](../features/nodia-ecommerce/implementation/verification-and-rollout.md) ·
[Perfiles sintéticos](../features/nodia-ecommerce/implementation/storefront-pilot-profile.md).

## Vitrina base · EC-F1-01

Usar PostgreSQL y Nodia Server descartables. Preparar Almacén Naranjo y
Casa Bruma desde los contratos de alta y borrador de Market. Sembrar las
revisiones publicadas del perfil con el
[procedimiento de laboratorio](../evidence/ecommerce-f1-01-two-stores-20261210.md#repetición-y-límite-de-la-evidencia).
Usar puertos de loopback y resolución local de `*.ecommerce.test`.
Compilar una sola vez el paquete de vitrina. Abrir sus rutas de comprador
como visitante y usar una cuenta sintética `super_admin` para el panel.
Registrar versiones, huella del build, resultados y limpieza.

| Caso | Pasos | Resultado esperado |
| --- | --- | --- |
| ECO-01 · Tiendas en un build | Abrir ambos hosts, seguir Productos y volver a Inicio. Alternar los hosts. Revisar móvil y escritorio. | Cada tienda usa su marca, colores y contenido. Las páginas iniciales traen `200`, con el mismo conjunto de assets versionados en ambos hosts. |
| ECO-02 · Rutas y HTML | Leer el HTML inicial y abrir `/paginas/nosotros` en ambos hosts. Abrir un dominio y una ruta desconocidos. | Canonical HTTPS por host y ruta. Los dominios de laboratorio llevan `noindex`. Nosotros abre en Casa Bruma. En Almacén Naranjo queda fuera de la navegación y devuelve `404`. Dominio y ruta desconocidos devuelven `404`. |
| ECO-03 · Aislamiento | Guardar títulos diferentes en los borradores privados. Abrir el panel mediante Market y desde el enlace directo. Como visitante abrir las vitrinas y enviar cabeceras de forwarding que indiquen la otra tienda. Consultar bootstrap con clave ausente e incorrecta. | El panel autorizado ve su borrador. La vitrina contiene sólo la revisión publicada de su host, sin borradores, credenciales ni contenido cruzado. Server rechaza las claves ausente e incorrecta con `403`. |
| ECO-04 · Dependencia y render de archivos | Pausar la API del laboratorio y recargar ambas vitrinas. Restaurar y descargar el HTML inicial con el mismo build por cada host. Servir los archivos generados con Nginx. | El render devuelve `503` con `noindex` y se recupera a `200`. El HTML estático conserva la marca y canonical del host y se sirve con Server fuera de línea. |

El flujo privado conserva los [casos de Market](Negocios.md#ecommerce-en-market).
Productos presenta la introducción del catálogo. Las pruebas de fichas,
variantes, publicación editorial, dominio comercial y compra corresponden
a sus tickets.

# ADR-125 — Demo sin sesión con persistencia en el navegador

> Estado: propuesto.
> Fecha: 2026-11-30.

## Contexto

Nodia quiere ofrecer una visita funcional, con cambios guardados en el navegador
y acceso visual a los destinos que requieren sesión. Actualmente el shell
reconoce `anonymous` y las rutas protegidas validan sesión y módulo. El lector
offline de Teacher usa IndexedDB para copias vinculadas a una cuenta y sesión.
La demo necesita su propio ciclo de vida y reglas de acceso.

## Opciones consideradas

### A. Datos y operaciones locales en el Client actual

Reutiliza rutas, diseño y componentes de la app. Permite trabajo local y evita
operar cuentas o datos de negocio en el servidor para una visita. Exige
implementar y probar los efectos de cada operación local y mantener sus reglas
observables junto a las del producto autenticado.

### B. Sesiones invitadas con un entorno remoto independiente

Facilita compartir reglas transaccionales con el backend. Introduce servicio,
retención, límites, aislamiento entre invitados y tráfico remoto para cada
operación. Cambia el requisito de persistencia local del visitante.

### C. Sitio público independiente con pantallas de presentación

Reduce el acoplamiento inicial y separa orígenes. Duplica navegación y diseño, y
añade una transición entre destinos. La edición persistente exigiría desarrollar
una capa local también en ese sitio.

## Decisión

Proponer A para las rutas canónicas del [Plan117](../../mvp/117-browser-demo-mode-plan.md).
El contexto `anonymous` selecciona un repositorio dedicado de IndexedDB para
operaciones admitidas o una previsualización para las bloqueadas. La matriz vive
en Client y distingue sección, operación y destino. Ausencia de política o de
implementación local comprobada deja la operación bloqueada. Los destinos y sus
aliases siguen [ADR092](ADR-092-stable-module-navigation-routes.md).

La rama autenticada conserva los guards, la autoridad de Server y sus
transportes. El cliente de demo carece de identidad operativa, credenciales y
permisos. Cada contexto monta solo sus propios proveedores de datos, separa
cachés y descarta resultados tardíos al cambiar de contexto. El fondo de una
vista bloqueada usa presentación y ejemplos sintéticos. Los servicios privados
de IA, Noticias, administración, Push y storage requieren su vía autenticada.

Usar base local versionada, inicialización idempotente y transacciones por
agregado con sus efectos dependientes. El restablecimiento afecta solo a esa
base. La prueba usa las rutas habituales, dos pestañas, servidor aislado para
regresiones y observación de red para comprobar ausencia de tráfico de producto
desde la demo. [IndexedDB, W3C](https://www.w3.org/TR/IndexedDB-3/).

## Consecuencias

- El visitante explora las mismas rutas. Sus cambios persisten en el perfil del
  navegador según la política de almacenamiento y quedan fuera de la cuenta.
- La base dedicada y los scopes evitan cruces accidentales entre modos. El
  aislamiento de datos privados y del lector offline depende también de sus
  controles de sesión y de mantener su contexto fuera de la demo.
- Las reglas transaccionales de POS, Caja, finanzas y reservas requieren
  comprobación explícita en su implementación local. Mantener semántica de
  negocio equivalente es una responsabilidad por dominio.
- El rollout de Client es reversible. Conservar los datos locales cuando se
  desactive el modo y manejar esquemas de una release más nueva sin borrarlos.
- [DEMO-02](../../mvp/117-browser-demo-mode-plan.md#9-candidato-demo-02--2026-11-30)
  verifica el acceso rápido como primer dato local. El restablecimiento
  limpia únicamente IndexedDB de la demo y confirma la semilla en la misma
  transacción.

## Referencias

- [Plan117 y matriz de alcance](../../mvp/117-browser-demo-mode-plan.md).
- [Autenticación](../../mvp/14-authentication.md) y [autoridad89](../../mvp/89-module-access-and-user-data-scope.md).
- [Noticias105 §19](../../mvp/105-on-demand-tech-news.md#19-noticias-con-sesión-y-ajuste-de-inicio--2026-11-19).
- [Plan103 de PWA](../../mvp/103-pwa-progressive-implementation-plan.md) y [ADR114 de copias privadas](ADR-114-teacher-offline-study-copies.md).

# ADR-132 — Audiencias de la vitrina de referencia de Ecommerce

> Estado propuesto.
> Fecha 2026-12-12.

## Contexto

EC-F1-21 esperaba publicar un catálogo real en el dominio estable de Pages.
La revisión pide usar el mismo proyecto como plantilla comercial y dedicar
`ecommerce.nodia-tools.cv` a una demo pública y a la prueba del
`super_admin`. Market demo guarda sus datos en IndexedDB de Client.
El origen HTTPS de Server detrás de Pages admite las lecturas de storefront
con la credencial de renderer. La sesión del administrador necesita su
validación habitual en Server.
[Alcance revisado](../../features/nodia-ecommerce/implementation/reference-template-and-demo.md) ·
[Origen de Pages comprobado](../../evidence/ecommerce-f1-21-custom-domain-preview-20261211.md#origen-https-de-producción-después-de-reautenticar).

## Opciones consideradas

| Opción | Ventaja | Consecuencia |
| --- | --- | --- |
| A · Un catálogo público común en Pages | Conserva el corte ya ensayado y la caché de HTML pública. | El catálogo no refleja el Market local de cada visitante. Una proyección privada en el bundle público sería accesible sin sesión. |
| B · Vitrina común con fuentes por contexto | Mantiene un build de referencia. La demo toma la proyección del navegador y la prueba productiva conserva la autoridad de Server. | La conexión de demo y la entrada privada necesitan pruebas de origen, autorización y caché. |
| C · Guardar la demo de cada visitante en Server | Permite resolver su proyección desde el subdominio con sesión remota. | Añade persistencia, retención, escrituras, aislamiento y carga al VPS. Cambia la garantía vigente de datos locales. |

## Decisión propuesta

Adoptar B en el host de referencia. La URL de entrada ofrece la demo y
Settings abre una ruta privada de prueba. La autorización de esa ruta y
sus datos se comprueba en Server con sesión vigente, rol `super_admin`
activo e identidad coincidente con el dueño del negocio semilla. La
variante privada se sirve con
`private, no-store` y queda fuera de archivos y sitemaps públicos.
Usar el mismo renderer y contratos de presentación con fuentes explícitas.
El build de referencia no puede confiar en un rol aportado por el navegador
ni compartir la credencial interna del renderer con él.

Para Market demo, mantener IndexedDB en Client y conectar la proyección
visible en una vista embebida con canal validado por ambos orígenes.
La entrada directa sin canal permanece en mantenimiento y permite abrir
Market demo.

En la instalación dedicada a pruebas de referencia, el modo optativo
`ECOMMERCE_REFERENCE_MARKET_ONLY=true` reserva Market → Ecommerce en
Server al `super_admin` activo que es dueño del negocio semilla. El
detalle de los demás negocios señala el acceso a demo de Ecommerce.
Elegir esa pestaña o abrir su enlace directo conduce al Market demo
explícito, con el catálogo de prueba de ese navegador. Server aplica
la misma regla a las lecturas y mutaciones de Market. El modo ordinario
sigue disponible para instalaciones comerciales.

Para el candidato D se eligió la lectura autenticada desde Settings.
Server comprueba la sesión, el rol activo y el propietario persistido
en cada lectura de catálogo o medio. Settings transfiere la proyección
por el canal validado al iframe de `/preview`. El canal distingue ese
destino de `/demo` y `/demo/scenario`. El iframe recibe campos visibles
y archivos de imagen acotados. La credencial de sesión se usa en Client
para consultar Server.
[Política de mismo origen](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy) ·
[Mensajería entre ventanas](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage) ·
[Gestión de sesión de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

La selección única se aplica por espacio local de demo y por host o
instalación de referencia. Mantener separado el ámbito de negocio y tienda
del [ADR-128](ADR-128-ecommerce-store-scope-and-inventory.md). La protección
del negocio semilla es una identidad persistida del sistema. El seed crea
el negocio con selección vacía y `store: null`. La primera activación se
confirma desde Market y crea un borrador `unpublished`. Publicar habilita
la proyección privada del backend mientras la tienda sigue en borrador
comercial. La revisión combina selección, publicación editorial y catálogo.
Al cambiar la revisión, Settings retira los datos y medios anteriores.
Si se interrumpe la comprobación de autoridad, el visor vence y vuelve a
mantenimiento. Los fallos forzados se guardan por actor y sólo se aplican
en `/demo/scenario`. Su catálogo se lee de la publicación local del perfil.
Las compras permanecen deshabilitadas en el proyecto de referencia.

## Consecuencias

- La documentación de F1.1 distingue el preview técnico superado, el
  corte público previo en pausa y la revisión de referencia pendiente.
- El acceso de una cuenta ordinaria a las operaciones de Market demo
  exige una entrada explícita separada del contrato de rutas de cuenta.
- Un cliente comercial usa su propio dominio, revisiones públicas,
  configuración de vitrina y credenciales. Puede compartir Nodia Server
  bajo el ámbito de su negocio y tienda. Define su indexación y habilitación de
  compra tras calificar el contrato comercial.
- La prueba de adopción debe comprobar el host y el origen autorizados,
  cambios de sesión, selección concurrente, invalidación de resultados y
  ausencia de datos privados en el build de Pages.
- El candidato E separa el paquete de referencia del catálogo comercial
  de Pages. El Worker del alias de preview sirve los tres documentos
  de visor con sus cabeceras. La URL inmutable permite cotejar el
  manifiesto público del paquete. Se compila con el origen de Client
  y la Function carece de credenciales o conectividad con Server.
  [Operación de Pages](../../../ops/ci/README.md#vitrinas-de-referencia-en-pages-preview).

## Referencias

- [Modo demo de Client](ADR-125-local-browser-demo-mode.md).
- [Ámbito de tienda e inventario](ADR-128-ecommerce-store-scope-and-inventory.md).
- [Corte de EC-F1-21](../../features/nodia-ecommerce/implementation/verification-and-rollout.md#preparación-del-corte-estable-del-catálogo).

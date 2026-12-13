# EC-F1-21B — seed protegido y activación en Market

Ronda del 2026-12-12 en America/Santiago. Candidato de la rama
`codex/nodia-ecommerce-f0-implementation` sobre `4b7c4d7ca`.
Server y Client se compilaron en Node 24.22.2. El laboratorio visual
usó PostgreSQL 16.15 y Redis descartables, un solo `super_admin`
activo y Edge 158.0.4370.61 en loopback.

## Instalación y protección

- La instalación desde cero aplicó `1794380000000` e inicializó Core.
  El CLI compilado devolvió `created` y `verified` para el mismo
  **Comercio de referencia Ecommerce**. La selección nació nula,
  versión `1`, con cero tiendas y productos.
- La integración de Server comprobó actualización desde el esquema
  anterior con una tienda histórica intacta. Dos seeds concurrentes
  acreditaron un solo negocio. Un propietario distinto o con el rol
  revocado recibió el rechazo correspondiente.
- PostgreSQL rechazó el borrado del negocio antes y después del alta
  de tienda, el vínculo de una tienda ajena y la reversión de la
  migración con el registro protegido. En el navegador, intentar
  desactivar el negocio desde Negocios devolvió `409`. Client
  mostró el mensaje traducido y conservó abierto el diálogo.
- Server aplicó el permiso exacto del dueño de referencia. La integración
  comprobó rechazo de otro administrador y rechazo de registro de
  dominio y transición pública para el negocio semilla.

## Market

| Paso | Resultado comprobado |
| --- | --- |
| Negocios → Market → Productos | Carga habitual. Cero solicitudes al chunk de Ecommerce y a `GET /ecommerce/stores` antes de seleccionar la pestaña, incluso al pasar el puntero. |
| Abrir Ecommerce | Server devuelve `store: null` y la referencia inactiva. Client muestra **Ecommerce desactivado**, **Compras deshabilitadas** y **Activar Ecommerce**. |
| Completar el alta | El formulario exige los datos de tienda. Con `es-CL`, `CLP` y `America/Santiago`, el POST devuelve `201`. La primera selección queda activa en versión `2` con tienda en `draft`, sin publicación ni canónico público. |
| Repetir el seed con la tienda activa | El CLI devuelve `verified` y conserva el mismo negocio, el puntero activo, la versión `2` y una sola tienda en borrador. |
| Desactivar y reactivar | Ambos PUT devuelven `200`. La referencia queda inactiva en la versión `3` y activa en la `4`. El ID de tienda y el hash del borrador conservan los valores iniciales. |
| Abrir en móvil | A 390 px se conservaron el estado, el control de activación y el aviso de compras. El ancho del documento fue igual al viewport. |

La prueba de integración ejercitó la carrera del POST y del PUT,
el rechazo de versión obsoleta y la repetición del mismo intento.
La auditoría registró una sola transición por versión. Durante el QA
se resolvió la colisión de traducción entre el estado de publicación
de una ficha y el de la vitrina. El build final mostró el mensaje
propio de la vitrina.

## Cierre

Compilaron Server y Client. Pasaron la integración de EC-F1-21B y
la regresión del esquema histórico EC-F0-09, junto con las pruebas
focalizadas de autorización, Ecommerce y Client. El bootstrap público
del laboratorio rechazó exponer el negocio de referencia. El dominio
estable conservó la captura sintética y dio `404` en carrito y
checkout. El workflow de Nodia CI incluye la nueva prueba de Server.

La sesión de QA se cerró con `204` y el token anterior recibió
`401`. Quedaron cero procesos en los puertos de prueba, contenedores,
redes, volúmenes y archivos de credenciales de la ronda. Las capturas
quedaron en `output/playwright/ec-f1-21b/`.
El siguiente corte implementa Market demo y su conexión al visor.
[Contrato de activación](../features/nodia-ecommerce/implementation/reference-template-and-demo.md#contrato-de-activación-de-referencia) ·
[Prueba de integración](../../nodia-server/test/business-ecommerce-reference.integration.mjs).

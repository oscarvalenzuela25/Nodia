# Errores y prevención en Nodia

Registrar cada fallo antes de corregirlo. Incluir el mensaje exacto o
el resultado observable, ramas o versión, causa verificada y alcance.
Anotar después la corrección, la prueba que demuestra el resultado y
la regla que evita repetirlo. Enlazar recibos o ejecuciones concretas.
Usar datos sintéticos y omitir credenciales, sesiones y datos de clientes.

## REL-001 · Historiales divergentes al promover a producción

- **Detectado el 2026-12-13.** `development` en `5deecdaa4` y
  `master` en `b81eddaf2`. La simulación `git merge-tree --write-tree`
  devolvió código `1` y 188 archivos en conflicto.
- **Causa confirmada.** Las ramas tenían 81 y 132 commits exclusivos,
  respectivamente. Su ancestro común era `4ff848bfb`. La línea de
  producción había recibido promociones directas con historial propio.
- **Corrección prevista.** Reconciliar el `master` exacto en una rama
  desde `development` y validar los contratos de ambos lados. Integrar
  esa rama por PR a `development`. Promover mediante un segundo PR de
  `development` a `master`.
- **Regla preventiva.** Simular el merge antes de abrir la promoción.
  Resolver divergencias en `development` y conservar el historial con
  un merge commit. La CI debe acreditar la revisión que se va a fusionar.

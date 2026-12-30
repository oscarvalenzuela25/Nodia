# Intercambio de esquemas con agentes

- Leer el [alcance](README.md), las [reglas de Nodia DB](../../../../nodia-db/AGENTS.md)
  y la [decisión propuesta](../../../architecture/decisions/ADR-141-nodia-db-agent-schema-handoff.md).
- Usar artefactos sintéticos en Codex y la entrada normal de la SPA en un perfil
  aislado. Registrar el artefacto, el destino, la revisión y el resultado real.
- La aplicación valida y revisa localmente. Mantener las reglas del importador,
  historial, permisos de carpeta y guardado. La persona confirma el efecto.
- Si cambian los formatos, las operaciones o el acceso, actualizar el alcance,
  la [suite](../../../QA/nodiaDB.md) y la [ficha candidata](../../../nodia-ai/knowledge/nodia-db/features/agent-schema-handoff.md).

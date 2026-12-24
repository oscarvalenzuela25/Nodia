import LinkOutlined from "@mui/icons-material/LinkOutlined";
import { Button, MenuItem, Stack } from "@mui/material";
import { useTranslation } from "react-i18next";
import EditorialSelectField from "../../../../components/EditorialSelectField";
import type { DiagramDocument, DiagramRelationship } from "../../../library/domain/document";
import { getDialect } from "../../domain/dialects";
import { cardinalities } from "../../domain/relationships";
import InlineValue from "./InlineValue";
import { EntityDetails, RelationPair, RelationPairs } from "./styles";
import type { StructureActions } from "./types";

interface RelationshipStructureProps {
  document: DiagramDocument;
  relation: DiagramRelationship;
  actions: StructureActions;
}

export default function RelationshipStructure({ document, relation, actions }: RelationshipStructureProps) {
  const { t } = useTranslation("editor");
  const entity = { kind: "relationship", id: relation.id } as const;
  const { readOnly, open, commit, locate, remove } = actions;
  const { updateActions, actions: deleteActions } = getDialect(document.database);
  const fromTable = document.content.tables.find((table) => table.id === relation.startTableId);
  const toTable = document.content.tables.find((table) => table.id === relation.endTableId);
  function update(changes: Partial<Pick<DiagramRelationship, "name" | "cardinality" | "deleteConstraint" | "updateConstraint">>) {
    return commit({ type: "relationship.save", relationship: { ...relation, ...changes } });
  }

  return (
    <EntityDetails>
      <InlineValue name={t("name")} label={t("name")} value={relation.name} readOnly={readOnly}
        commit={(name) => update({ name })} />
      <RelationPairs>
        {relation.fields.map((pair) => {
          const from = fromTable?.fields.find(({ id }) => id === pair.startFieldId);
          const to = toTable?.fields.find(({ id }) => id === pair.endFieldId);
          return (
            <RelationPair key={JSON.stringify([pair.startFieldId, pair.endFieldId])}>
              <bdi>{[fromTable?.name, from?.name].filter(Boolean).join(".") || t("select_field")}</bdi>
              <LinkOutlined fontSize="small" aria-hidden />
              <bdi>{[toTable?.name, to?.name].filter(Boolean).join(".") || t("select_field")}</bdi>
            </RelationPair>
          );
        })}
      </RelationPairs>
      <EditorialSelectField fullWidth size="small" disabled={readOnly} label={t("cardinality")} value={relation.cardinality}
        onChange={(event) => update({ cardinality: event.target.value })}>
        {[...new Set([relation.cardinality, ...cardinalities])].map((value) => (
          <MenuItem key={value} value={value}>{t(`cardinalities.${value}`, { defaultValue: value })}</MenuItem>
        ))}
      </EditorialSelectField>
      {([["updateConstraint", "on_update", updateActions], ["deleteConstraint", "on_delete", deleteActions]] as const)
        .map(([key, label, choices]) => (
          <EditorialSelectField fullWidth size="small" disabled={readOnly} label={t(label)} key={key} value={relation[key]}
            onChange={(event) => update({ [key]: event.target.value })}>
            {[...new Set([relation[key], ...choices])].map((value) => (
              <MenuItem key={value} value={value}>{t(`reference_actions.${value}`, { defaultValue: value })}</MenuItem>
            ))}
          </EditorialSelectField>
        ))}
      <Stack direction="row" spacing={0.25} useFlexGap sx={{ flexWrap: "wrap" }}>
        <Button size="small" onClick={() => locate(entity)}>{t("structure.locate")}</Button>
        <Button size="small" disabled={readOnly}
          onClick={(event) => open({ kind: "relationship", id: relation.id }, event.currentTarget)}>{t("relationship_edit")}</Button>
        <Button size="small" disabled={readOnly} onClick={() => commit({ type: "relationship.flip", id: relation.id })}>{t("flip")}</Button>
        <Button size="small" color="error" disabled={readOnly} onClick={(event) => remove(entity, event.currentTarget)}>{t("remove")}</Button>
      </Stack>
    </EntityDetails>
  );
}

import { IconButton, Stack, Tooltip } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import { useTranslation } from "react-i18next";
import type { CvContentLanguage } from "../../infrastructure/profileSchema";
import CvLanguageTabs from "../CvLanguageTabs";
import { linkedInLanguages } from "./draft";

type Props = {
  id: string;
  languages: CvContentLanguage[];
  active: CvContentLanguage;
  disabled: boolean;
  onSelect: (language: CvContentLanguage) => void;
  onAdd: (language: CvContentLanguage) => void;
  onRemove: (language: CvContentLanguage) => void;
};

export default function CvLinkedInLanguageTabs({ id, languages, active, disabled, onSelect, onAdd, onRemove }: Props) {
  const { t } = useTranslation("nodiaCv");
  const missing = linkedInLanguages.find(language => !languages.includes(language));
  const addLabel = missing && t("profile_add_language", { language: t(`document_language.${missing}`) });

  return (
    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", width: missing ? "fit-content" : "min(100%, 16rem)", minWidth: 0 }}>
      <CvLanguageTabs languages={languages} active={active} disabled={disabled}
        tabId={language => `${id}-tab-${language}`} panelId={() => `${id}-panel`}
        onSelect={onSelect} onRemove={onRemove} />
      {missing && (
        <Tooltip title={addLabel}>
          <span>
            <IconButton type="button" aria-label={addLabel} onClick={() => onAdd(missing)} disabled={disabled}
              sx={{ width: 44, height: 44, color: "text.secondary" }}>
              <AddOutlined fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      )}
    </Stack>
  );
}

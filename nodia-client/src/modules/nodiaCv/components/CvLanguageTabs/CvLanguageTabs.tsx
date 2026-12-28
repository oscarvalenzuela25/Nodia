import { Tab, Tooltip } from "@mui/material";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import { useTranslation } from "react-i18next";
import type { CvContentLanguage } from "../../infrastructure/profileLocales";
import { LanguageTabList, LanguageTabsFrame, RemoveLanguage, RemoveLanguageRow } from "./styles";

type Props = {
  languages: readonly CvContentLanguage[];
  active: CvContentLanguage;
  disabled: boolean;
  tabId: (language: CvContentLanguage) => string;
  panelId: (language: CvContentLanguage) => string;
  onSelect: (language: CvContentLanguage) => void;
  onRemove: (language: CvContentLanguage) => void;
};

export default function CvLanguageTabs({ languages, active, disabled, tabId, panelId, onSelect, onRemove }: Props) {
  const { t } = useTranslation("nodiaCv");
  const removable = languages.length > 1;

  return (
    <LanguageTabsFrame data-removable={removable}>
      <LanguageTabList value={active} selectionFollowsFocus aria-label={t("profile_language_tabs")}
        onChange={(_, language: CvContentLanguage) => onSelect(language)}>
        {languages.map(language => <Tab key={language} value={language} id={tabId(language)} type="button"
          aria-controls={panelId(language)} disabled={disabled} label={t(`document_language.${language}`)} />)}
      </LanguageTabList>
      {removable && (
        <RemoveLanguageRow>
          {languages.map(language => {
            const label = t("profile_remove_language", { language: t(`document_language.${language}`) });
            return (
              <Tooltip key={language} title={label}>
                <RemoveLanguage type="button" aria-label={label} disabled={disabled} onClick={() => onRemove(language)}>
                  <CloseOutlined />
                </RemoveLanguage>
              </Tooltip>
            );
          })}
        </RemoveLanguageRow>
      )}
    </LanguageTabsFrame>
  );
}

import { useState } from "react";
import { IconButton, Menu, MenuItem, Stack, Tab, Tabs, Tooltip } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import MoreHorizOutlined from "@mui/icons-material/MoreHorizOutlined";
import { alpha } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import type { CvContentLanguage } from "../../infrastructure/profileSchema";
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
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const missing = linkedInLanguages.find(language => !languages.includes(language));
  const manageLabel = t("linkedin.manage_languages");
  const menuOpen = Boolean(anchor) && !disabled;
  const choose = (action: () => void) => {
    setAnchor(null);
    action();
  };

  return <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", minWidth: 0 }}>
    <Tabs value={active} selectionFollowsFocus aria-label={t("profile_language_tabs")}
      onChange={(_, language: CvContentLanguage) => onSelect(language)}
      sx={theme => ({
        minHeight: 44, minWidth: 0,
        ...(!theme.editorial && {
          p: 0.375, border: 1, borderColor: "divider", borderRadius: 2,
          bgcolor: alpha(theme.palette.text.primary, 0.024),
          "& .MuiTabs-indicator": { display: "none" },
        }),
        "& .MuiTab-root": {
          minHeight: 44, minWidth: 0, py: 0.5, px: 1.5, borderRadius: theme.editorial ? 0 : 1.5,
          textTransform: "none", fontWeight: 650,
        },
        "& .MuiTab-root.Mui-selected": {
          color: theme.palette.text.primary,
          ...(!theme.editorial && { bgcolor: alpha(theme.palette.primary.main, 0.14) }),
        },
        "& .MuiTab-root.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
      })}>
      {languages.map(language => <Tab key={language} value={language} disabled={disabled}
        id={`${id}-tab-${language}`} aria-controls={`${id}-panel`}
        label={t(`document_language.${language}`)} type="button" />)}
    </Tabs>
    <Tooltip title={manageLabel}>
      <span>
        <IconButton type="button" id={`${id}-language-menu-button`} aria-label={manageLabel} aria-haspopup="menu"
          aria-controls={menuOpen ? `${id}-language-menu` : undefined} aria-expanded={menuOpen}
          onClick={event => setAnchor(event.currentTarget)} disabled={disabled}
          sx={{ width: 44, height: 44, color: "text.secondary" }}>
          <MoreHorizOutlined fontSize="small" />
        </IconButton>
      </span>
    </Tooltip>
    <Menu anchorEl={anchor} open={menuOpen} onClose={() => setAnchor(null)}
      slotProps={{ list: { id: `${id}-language-menu`, "aria-labelledby": `${id}-language-menu-button` } }}>
      {missing ? <MenuItem onClick={() => choose(() => onAdd(missing))} sx={{ gap: 1, minHeight: 44 }}>
        <AddOutlined fontSize="small" />
        {t("profile_add_language", { language: t(`document_language.${missing}`) })}
      </MenuItem> : languages.map(language => (
        <MenuItem key={language} onClick={() => choose(() => onRemove(language))} sx={{ gap: 1, minHeight: 44 }}>
          <CloseOutlined fontSize="small" />
          {t("profile_remove_language", { language: t(`document_language.${language}`) })}
        </MenuItem>
      ))}
    </Menu>
  </Stack>;
}

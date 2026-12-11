import { useId, useState } from "react";
import DarkModeOutlined from "@mui/icons-material/DarkModeOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import FileDownloadOutlined from "@mui/icons-material/FileDownloadOutlined";
import KeyboardArrowDownOutlined from "@mui/icons-material/KeyboardArrowDownOutlined";
import LightModeOutlined from "@mui/icons-material/LightModeOutlined";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { useTranslation } from "react-i18next";
import { cvPdfTemplateSchema } from "../../infrastructure/generationSchema";
import type { CvPdfTemplate } from "../../infrastructure/pdfVersions";
import type { PublicCvFormat, PublicCvLanguage } from "../../infrastructure/publicCv";
import { CvBar, CvBarInner } from "./styles";

type Props = {
  language: PublicCvLanguage;
  languageSwitch?: () => void;
  dark: boolean;
  toggleTheme: () => void;
  template?: CvPdfTemplate;
  busy: boolean;
  changeTemplate: (template: CvPdfTemplate) => void;
  download: (format: PublicCvFormat) => void;
};

const downloadFormats = ["pdf", "md", "txt"] as const;

export default function PublicCvTopbar({
  language, languageSwitch, dark, toggleTheme, template, busy, changeTemplate, download,
}: Props) {
  const { t } = useTranslation("publicCv", { lng: language });
  const [menuAnchor, setMenuAnchor] = useState<HTMLButtonElement | null>(null);
  const menuId = useId();

  const chooseFormat = (format: PublicCvFormat) => {
    setMenuAnchor(null);
    download(format);
  };

  return (
    <CvBar>
      <CvBarInner>
        <div className="CvPublic-brand">
          <span className="CvPublic-mark"><DescriptionOutlined aria-hidden="true" /></span>
          <span>{t("name")}</span>
        </div>
        {languageSwitch && (
          <button type="button" className="CvPublic-action CvPublic-language" role="switch"
            aria-label={t("language")} aria-checked={language === "en"} onClick={languageSwitch} disabled={busy}>
            <span data-active={language === "es" || undefined}>ES</span>
            <span data-active={language === "en" || undefined}>EN</span>
          </button>
        )}
        <button type="button" className="CvPublic-action CvPublic-theme" role="switch"
          aria-label={t("theme")} aria-checked={dark} onClick={toggleTheme}>
          {dark ? <DarkModeOutlined aria-hidden="true" /> : <LightModeOutlined aria-hidden="true" />}
        </button>
        {template && (
          <>
            <select className="CvPublic-template" value={template} aria-label={t("template")}
              onChange={(event) => changeTemplate(cvPdfTemplateSchema.parse(event.currentTarget.value))} disabled={busy}>
              {cvPdfTemplateSchema.options.map(option => (
                <option key={option} value={option}>{t(`nodiaCv:pdf_templates.${option}`)}</option>
              ))}
            </select>
            <button type="button" className="CvPublic-action CvPublic-download" aria-haspopup="menu"
              aria-controls={menuAnchor ? menuId : undefined} aria-expanded={Boolean(menuAnchor)}
              onClick={(event) => setMenuAnchor(event.currentTarget)} disabled={busy}>
              <FileDownloadOutlined aria-hidden="true" />{t("download")}<KeyboardArrowDownOutlined aria-hidden="true" />
            </button>
            <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}
              container={menuAnchor?.closest<HTMLElement>("[data-public-cv]")}
              anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
              transformOrigin={{ horizontal: "right", vertical: "top" }}
              slotProps={{ paper: { className: "CvPublic-downloadPanel" }, list: { id: menuId, "aria-label": t("formats") } }}>
              {downloadFormats.map(format => (
                <MenuItem key={format} onClick={() => chooseFormat(format)} disabled={busy}>{t(format)}</MenuItem>
              ))}
            </Menu>
          </>
        )}
      </CvBarInner>
    </CvBar>
  );
}

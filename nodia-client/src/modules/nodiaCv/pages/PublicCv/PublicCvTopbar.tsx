import { useId, useState } from "react";
import DarkModeOutlined from "@mui/icons-material/DarkModeOutlined";
import FileDownloadOutlined from "@mui/icons-material/FileDownloadOutlined";
import KeyboardArrowDownOutlined from "@mui/icons-material/KeyboardArrowDownOutlined";
import LightModeOutlined from "@mui/icons-material/LightModeOutlined";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { useTranslation } from "react-i18next";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";
import { cvPdfTemplateSchema } from "../../infrastructure/generationSchema";
import type { CvPdfTemplate } from "../../infrastructure/pdfVersions";
import type { PublicCvFormat, PublicCvLanguage } from "../../infrastructure/publicCv";
import { publicCvBackgrounds, publicCvBackgroundStyle, publicCvTextSize } from "./appearance";
import { CvBar, CvBarInner } from "./styles";

type Props = {
  language: PublicCvLanguage;
  languageSwitch?: () => void;
  dark: boolean;
  toggleTheme: () => void;
  background: string;
  changeBackground: (background: string) => void;
  textSize: number;
  changeTextSize: (textSize: number) => void;
  template?: CvPdfTemplate;
  busy: boolean;
  changeTemplate: (template: CvPdfTemplate) => void;
  download: (format: PublicCvFormat) => void;
  popoverContainer?: () => HTMLElement | null;
};

const downloadFormats = ["pdf", "md", "txt"] as const;

export default function PublicCvTopbar({
  language, languageSwitch, dark, toggleTheme, background, changeBackground, textSize, changeTextSize,
  template, busy, changeTemplate, download, popoverContainer,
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
      <CvBarInner data-controls={template ? "" : undefined}>
        <div className="CvPublic-switches">
          {languageSwitch && (
            <button type="button" className="CvPublic-action CvPublic-language" role="switch"
              aria-label={t("language")} aria-checked={language === "en"} aria-disabled={busy || undefined}
              onClick={() => { if (!busy) languageSwitch(); }}>
              <span data-active={language === "es" || undefined}>ES</span>
              <span data-active={language === "en" || undefined}>EN</span>
            </button>
          )}
          <button type="button" className="CvPublic-action CvPublic-theme" role="switch"
            aria-label={t("theme")} aria-checked={dark} onClick={toggleTheme}>
            {dark ? <DarkModeOutlined aria-hidden="true" /> : <LightModeOutlined aria-hidden="true" />}
          </button>
        </div>
        {template && (
          <>
            <div className="CvPublic-preset CvPublic-background">
              <SelectSingleInput
                language={language}
                label={t("background")}
                hideLabel
                value={background}
                clearable={false}
                searchPlaceholder={t("search_backgrounds")}
                popoverContainer={popoverContainer}
                options={publicCvBackgrounds.map(({ id, name, readerId }) => {
                  const colors = publicCvBackgroundStyle(id, dark);
                  return {
                    value: id,
                    label: readerId ? t(`backgrounds.${readerId}`) : name,
                    startAdornment: <span aria-hidden="true" className="CvPublic-swatch" style={colors} />,
                  };
                })}
                onChange={(value) => { if (value) changeBackground(value); }}
              />
            </div>
            <div className="CvPublic-preset CvPublic-template">
              <SelectSingleInput
                language={language}
                label={t("template")}
                hideLabel
                value={template}
                clearable={false}
                searchable={false}
                disabled={busy}
                popoverContainer={popoverContainer}
                options={cvPdfTemplateSchema.options.map(option => ({
                  value: option,
                  label: t(`nodiaCv:pdf_templates.${option}`),
                }))}
                onChange={(value) => { if (value) changeTemplate(cvPdfTemplateSchema.parse(value)); }}
              />
            </div>
            <div className="CvPublic-textSize" role="group" aria-label={t("text_size")}>
              <button type="button" className="CvPublic-action" aria-label={t("decrease_text_size")}
                disabled={textSize <= publicCvTextSize.min}
                onClick={() => changeTextSize(textSize - publicCvTextSize.step)}><span aria-hidden="true">A−</span></button>
              <output>{textSize}%</output>
              <button type="button" className="CvPublic-action" aria-label={t("increase_text_size")}
                disabled={textSize >= publicCvTextSize.max}
                onClick={() => changeTextSize(textSize + publicCvTextSize.step)}><span aria-hidden="true">A+</span></button>
            </div>
            <button type="button" className="CvPublic-action CvPublic-download" aria-haspopup="menu"
              aria-controls={menuAnchor ? menuId : undefined} aria-expanded={Boolean(menuAnchor)}
              aria-disabled={busy || undefined}
              onClick={(event) => { if (!busy) setMenuAnchor(event.currentTarget); }}>
              <FileDownloadOutlined aria-hidden="true" /><span>{t("download")}</span><KeyboardArrowDownOutlined aria-hidden="true" />
            </button>
            <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}
              container={popoverContainer}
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

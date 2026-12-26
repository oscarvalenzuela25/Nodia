import type { FC, ChangeEvent } from "react";
import { useState, useId } from "react";
import { useTranslation } from "react-i18next";
import { Collapse, IconButton, Tooltip, Typography, Box, useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import TranslateOutlinedIcon from "@mui/icons-material/TranslateOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import type { TranslationInputProps, LanguageOption } from "./types";
import {
  RootContainer,
  LabelTypography,
  RequiredStar,
  TranslationsBox,
  TranslationsHeader,
  HeaderTitleContainer,
  HeaderTitle,
  HeaderSubtitle,
  LanguagesGrid,
  LanguageFieldContainer,
  LanguageLabel,
  LanguageBadge,
  StyledTextField,
} from "./styles";

const DEFAULT_LANGUAGES: LanguageOption[] = [
  { code: "es", label: "Español" },
  { code: "en", label: "English" },
];

const TranslationInput: FC<TranslationInputProps> = ({
  id,
  name = "key",
  label,
  value = "",
  onChangeKey,
  placeholder,
  translations,
  onChangeTranslations,
  languages = DEFAULT_LANGUAGES,
  required = false,
  disabled = false,
  keyReadOnly = false,
  error = false,
  helperText,
  keyHelperText,
  fullWidth = true,
  autoFocus = false,
  sectionTitle,
  sectionSubtitle,
  defaultExpanded,
  translationsOnly = false,
  multiline = false,
}) => {
  const { t } = useTranslation(["roles", "core"]);
  const theme = useTheme();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const translationsId = `${inputId}-translations`;

  // By default, expand if there is a value or explicit defaultExpanded
  const [isManuallyExpanded, setIsManuallyExpanded] = useState<boolean | null>(
    defaultExpanded ?? null,
  );

  const isExpanded = translationsOnly || (
    isManuallyExpanded ??
    (value.trim().length > 0 || Object.values(translations).some((v) => v?.trim()?.length > 0))
  );

  const handleKeyChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (!disabled && !keyReadOnly) onChangeKey?.(e.target.value);
  };

  const handleTranslationChange = (code: string, text: string) => {
    onChangeTranslations({
      ...translations,
      [code]: text,
    });
  };

  const toggleExpand = () => {
    setIsManuallyExpanded((prev) => (prev !== null ? !prev : !isExpanded));
  };

  const resolvedSectionTitle =
    sectionTitle ?? (translationsOnly && label ? label : undefined) ??
    t("roles:form.translations_title", "Traducciones del Nombre");
  const resolvedSectionSubtitle =
    sectionSubtitle ??
    t(
      "roles:form.translations_subtitle",
      "Define cómo se mostrará el nombre en cada idioma.",
    );
  const disclosureLabel = label
    ? t("core:translation_disclosure_for", { field: label })
    : t("core:translation_disclosure");
  const tooltipLabel = isExpanded ? t("core:hide_translations") : t("core:show_translations");

  return (
    <RootContainer fullWidth={fullWidth}>
      {!translationsOnly && label && (
        <LabelTypography htmlFor={inputId}>
          {label}
          {required && <RequiredStar aria-hidden={theme.editorial || undefined}>*</RequiredStar>}
        </LabelTypography>
      )}

      {!translationsOnly && <StyledTextField
        id={inputId}
        name={name}
        value={value}
        onChange={handleKeyChange}
        placeholder={
          placeholder ?? t("roles:form.key_placeholder", "ej: super_admin")
        }
        disabled={disabled}
        error={error}
        helperText={helperText ?? keyHelperText}
        fullWidth
        autoFocus={autoFocus}
        variant="outlined"
        slotProps={{
          htmlInput: { "aria-required": theme.editorial && required ? true : undefined },
          input: {
            readOnly: keyReadOnly,
            sx: { fontFamily: value ? "monospace" : "inherit" },
            endAdornment: (
              <Tooltip
                title={theme.editorial
                  ? tooltipLabel
                  : isExpanded
                    ? t("core:collapse", "Ocultar traducciones")
                    : t("core:expand", "Ver traducciones")
                }
                arrow
              >
                <span>
                  <IconButton
                    disabled={disabled}
                    size="small"
                    onClick={toggleExpand}
                    aria-label={theme.editorial ? disclosureLabel : "toggle translations"}
                    aria-expanded={isExpanded}
                    aria-controls={isExpanded ? translationsId : undefined}
                    sx={(theme) => ({
                      ...(theme.editorial && { width: 44, height: 44 }),
                      color: isExpanded
                        ? theme.palette.primary.main
                        : theme.palette.text.secondary,
                      transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
                      transition: theme.editorial && reducedMotion ? "none" : theme.transitions.create("transform", {
                        duration: theme.transitions.duration.shorter,
                      }),
                    })}
                  >
                    <ExpandMoreIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            ),
          },
        }}
      />}

      <Collapse id={translationsId} in={isExpanded} timeout={theme.editorial && reducedMotion ? 0 : "auto"} unmountOnExit>
        <TranslationsBox
          role={translationsOnly ? "group" : undefined}
          aria-label={translationsOnly ? resolvedSectionTitle : undefined}
        >
          <TranslationsHeader>
            <HeaderTitleContainer>
              <TranslateOutlinedIcon
                fontSize="small"
                sx={{ color: "primary.main", fontSize: "1.1rem" }}
              />
              <Box>
                <HeaderTitle>{resolvedSectionTitle}</HeaderTitle>
                <HeaderSubtitle>{resolvedSectionSubtitle}</HeaderSubtitle>
              </Box>
            </HeaderTitleContainer>
          </TranslationsHeader>

          <LanguagesGrid>
            {languages.map((lang) => {
              const langCode = lang.code;
              const fieldId = `${inputId}-lang-${langCode}`;
              const langVal = translations[langCode] ?? "";
              const fieldPlaceholder =
                langCode === "es"
                  ? t(
                      "roles:form.name_es_placeholder",
                      "ej: Administrador Principal",
                    )
                  : t(
                      "roles:form.name_en_placeholder",
                      "ej: Super Administrator",
                    );

              return (
                <LanguageFieldContainer key={langCode}>
                  <LanguageLabel htmlFor={fieldId}>
                    <LanguageBadge langCode={langCode} aria-hidden={theme.editorial || undefined}>
                      {langCode}
                    </LanguageBadge>
                    <Typography
                      component="span"
                      variant="caption"
                      sx={{ fontWeight: 600 }}
                    >
                      {lang.label}
                    </Typography>
                  </LanguageLabel>
                  <StyledTextField
                    id={fieldId}
                    name={translationsOnly ? `${name}_${langCode}` : `translation_${langCode}`}
                    value={langVal}
                    onChange={(e) =>
                      handleTranslationChange(langCode, e.target.value)
                    }
                    placeholder={translationsOnly ? undefined : fieldPlaceholder}
                    multiline={multiline}
                    minRows={multiline ? 2 : undefined}
                    slotProps={{
                      htmlInput: {
                        "aria-label": translationsOnly ? `${resolvedSectionTitle} (${lang.label})` : undefined,
                      },
                    }}
                    disabled={disabled}
                    fullWidth
                    variant="outlined"
                    size="small"
                  />
                </LanguageFieldContainer>
              );
            })}
          </LanguagesGrid>
        </TranslationsBox>
      </Collapse>
    </RootContainer>
  );
};

export default TranslationInput;

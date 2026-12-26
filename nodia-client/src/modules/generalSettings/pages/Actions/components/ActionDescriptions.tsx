import { Box, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import TextInput from "../../../../../components/inputs/TextInput";

type Props = {
  id: string;
  values: Record<string, string>;
  onChange: (values: Record<string, string>) => void;
  disabled: boolean;
};

export default function ActionDescriptions({
  id,
  values,
  onChange,
  disabled,
}: Props) {
  const { t } = useTranslation("actions");
  return (
    <Box
      component="section"
      aria-labelledby={id + "-title"}
      sx={{ borderBlockStart: "1px solid", borderColor: "divider", pt: 1.5 }}
    >
      <Typography
        component="h3"
        variant="subtitle2"
        id={id + "-title"}
        sx={{ mb: 1.5 }}
      >
        {t("form.description_translations_title")}
      </Typography>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 14rem), 1fr))",
          gap: 1.5,
        }}
      >
        {["es", "en"].map((language) => (
          <TextInput
            key={language}
            id={id + "-" + language}
            name={"description_" + language}
            label={t("form.description_" + language)}
            placeholder={t("form.description_" + language + "_placeholder")}
            value={values[language] ?? ""}
            onChange={(event) =>
              onChange({ ...values, [language]: event.target.value })
            }
            disabled={disabled}
            fullWidth
            multiline
            rows={2}
          />
        ))}
      </Box>
    </Box>
  );
}

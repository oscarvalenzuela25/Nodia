import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { Box, Stack, Tab, Tabs, Typography } from "@mui/material";
import ChecklistOutlined from "@mui/icons-material/ChecklistOutlined";
import LayersOutlined from "@mui/icons-material/LayersOutlined";
import { useTranslation } from "react-i18next";
import { cvWorkspaceHeading, cvWorkspaceSection } from "../CvGeneration/styles";
import { CvRequirementsList } from "./CvRequirements";

type Props = ComponentProps<typeof CvRequirementsList> & {
  technologies: ReactNode;
  onChangeTab: () => void;
};

export default function CvOfferAnalysis({ technologies, onChangeTab, ...requirements }: Props) {
  const { t } = useTranslation("nodiaCv");
  const id = useId();
  const [tab, setTab] = useState<"requirements" | "technologies">("requirements");

  return (
    <Stack component="section" spacing={1.5} aria-labelledby={id + "-title"} sx={cvWorkspaceSection}>
      <Box>
        <Typography component="h2" id={id + "-title"} variant="h6" sx={cvWorkspaceHeading}>
          {t("generation_requirements")}
        </Typography>
        {tab === "requirements" && Boolean(requirements.analysis?.requirements.length) && (
          <Typography variant="body2" color="text.secondary">{t("analysis_requirements_hint")}</Typography>
        )}
      </Box>
      <Tabs value={tab} onChange={(_, value: typeof tab) => { setTab(value); onChangeTab(); }}
        aria-label={t("analysis_navigation")} selectionFollowsFocus variant="fullWidth"
        sx={{
          borderBottom: 1, borderColor: "divider",
          "& .MuiTab-root": { minHeight: 44, minWidth: 0, px: 0.5, overflowWrap: "anywhere", textTransform: "none" },
        }}>
        <Tab value="requirements" icon={<ChecklistOutlined fontSize="small" />} iconPosition="start"
          label={t("analysis_requirements")} id={id + "-requirements-tab"} aria-controls={id + "-requirements-panel"} />
        <Tab value="technologies" icon={<LayersOutlined fontSize="small" />} iconPosition="start"
          label={t("analysis_technologies")} id={id + "-technologies-tab"} aria-controls={id + "-technologies-panel"} />
      </Tabs>
      <Box role="tabpanel" id={id + "-requirements-panel"} aria-labelledby={id + "-requirements-tab"} hidden={tab !== "requirements"}>
        <CvRequirementsList {...requirements} />
      </Box>
      <Box role="tabpanel" id={id + "-technologies-panel"} aria-labelledby={id + "-technologies-tab"} hidden={tab !== "technologies"}>
        {technologies}
      </Box>
    </Stack>
  );
}

import { Button, TableContainer, Typography } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import { clientEditorialTypography } from "../../../../../../../../theme/editorialTypography";
import BusinessWorkflow from "../../../../../../components/BusinessWorkflow";

export const ImportWorkflow = styled(BusinessWorkflow)(({ theme }) => ({
  ...(theme.editorial && {
    ...clientEditorialTypography,
    fontFamily: "var(--nodia-editorial-body)",
  }),
}));

export const ImportHeading = styled(Typography)(({ theme }) => ({
  ...(theme.editorial && { fontFamily: "var(--nodia-editorial-display)" }),
  fontSize: "clamp(1.75rem, 1.35rem + 1.25vw, 2.5rem)",
  lineHeight: 1.1,
  fontWeight: 600,
  overflowWrap: "anywhere",
}));

export const ProviderFilePicker = styled(Button)(({ theme }) => ({
  alignItems: "flex-start",
  justifyContent: "flex-start",
  gap: theme.spacing(1.5),
  paddingBlock: theme.spacing(2),
  textAlign: "start",
  borderStyle: "dashed",
  minWidth: 0,
  minHeight: 56,
  whiteSpace: "normal",
  overflowWrap: "anywhere",
}));

export const ProviderImportScroll = styled(TableContainer)(({ theme }) => {
  const ink = theme.palette.mode === "dark" ? theme.palette.common.white : theme.palette.common.black;
  const thumb = alpha(ink, 0.2);
  return {
    maxHeight: 600,
    overflow: "auto",
    scrollbarWidth: "thin",
    scrollbarColor: `${thumb} transparent`,
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
    "&::-webkit-scrollbar-thumb": { border: 0, borderRadius: 9999, background: thumb },
    "&::-webkit-scrollbar-thumb:hover": { background: alpha(ink, 0.35) },
    "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
  };
});

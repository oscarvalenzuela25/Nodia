import { styled } from "@mui/material/styles";
import { MenuWithHelp } from "../../../../../../../../../components/MenuItemWithHelp";

export const ActionsMenu = styled(MenuWithHelp)(({ theme }) => ({
  "& .MuiPaper-root": {
    minWidth: 200,
    maxWidth: "calc(100vw - 32px)",
    ...(!theme.editorial && {
      borderRadius: theme.spacing(2),
      border: `1px solid ${theme.palette.divider}`,
      boxShadow: theme.shadows[3],
    }),
  },
  "& .MuiList-root": { display: "flex", flexDirection: "column", gap: theme.spacing(0.5), padding: theme.spacing(1) },
  "& .MuiMenuItem-root": {
    borderRadius: theme.editorial ? undefined : theme.shape.borderRadius,
    minHeight: 44,
    whiteSpace: "normal",
  },
}));

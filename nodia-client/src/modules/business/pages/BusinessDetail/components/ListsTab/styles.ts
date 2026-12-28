import { IconButton, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import { compactTableColors } from "@nodia/ui-preferences/theme";
import { CatalogTableScroll } from "../../../../../generalSettings/catalogStyles";

export const TouchIconButton = styled(IconButton)({
  width: 44,
  height: 44,
  flexShrink: 0,
});

export const ListMobileCard = styled("li")(({ theme }) => ({
  listStyle: "none",
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  display: "grid",
  gap: theme.spacing(1),
  paddingBlock: theme.spacing(1.5),
  minWidth: 0,
  overflowWrap: "anywhere",
}));

export const ListName = styled(Typography)({
  "&&": { fontFamily: "var(--nodia-editorial-display)" },
  fontSize: "1.25rem",
  lineHeight: 1.16,
  fontWeight: 600,
  overflowWrap: "anywhere",
}) as typeof Typography;

export const ListTableScroll = styled(CatalogTableScroll)(({ theme }) => ({
  "& .MuiTableCell-root": { verticalAlign: "middle" },
  "& .MuiTableCell-alignRight": { fontVariantNumeric: "tabular-nums" },
  "& .MuiTableCell-root[data-list-actions]": {
    position: "sticky",
    insetInlineEnd: 0,
    zIndex: 1,
    backgroundColor: compactTableColors(theme).surface,
    borderInlineStart: `1px solid ${theme.palette.divider}`,
    paddingInline: theme.spacing(1),
    "&.MuiTableCell-head": { backgroundColor: compactTableColors(theme).header },
  },
  scrollPaddingInlineEnd: 204,
}));

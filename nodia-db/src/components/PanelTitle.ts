import { styled } from "@mui/material/styles";
import { editorialTypographyScope } from "@nodia/ui-preferences/theme";

export default styled("h2")(({ theme }) => ({
  margin: 0,
  minInlineSize: 0,
  fontFamily: editorialTypographyScope["--nodia-editorial-display"],
  fontSize: theme.typography.pxToRem(24),
  fontWeight: 600,
  lineHeight: 1.1,
  overflowWrap: "anywhere",
}));

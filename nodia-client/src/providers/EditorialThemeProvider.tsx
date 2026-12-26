import { useMemo, type PropsWithChildren } from "react";
import { ThemeProvider, useTheme } from "@mui/material/styles";
import { createNodiaTheme } from "@nodia/ui-preferences/theme";
import useThemeStore from "../store/configStore";
import "../theme/editorialFonts.css";

declare module "@mui/material/styles" {
  interface Theme {
    editorial?: boolean;
  }
}

export default function EditorialThemeProvider({ children, enabled = true }: PropsWithChildren<{ enabled?: boolean }>) {
  const outerTheme = useTheme();
  const direction = outerTheme.direction;
  const themeId = useThemeStore((state) => state.themeId);
  const mode = useThemeStore((state) => state.themeType);
  const theme = useMemo(() => {
    if (!enabled || outerTheme.editorial) return outerTheme;
    const editorialTheme = createNodiaTheme(themeId, mode, direction, { editorial: true, compactTables: true });
    editorialTheme.editorial = true;
    return editorialTheme;
  }, [enabled, outerTheme, themeId, mode, direction]);

  // React context also reaches the MUI layers portaled to body.
  return (
    <ThemeProvider theme={theme}>
      {children}
    </ThemeProvider>
  );
}

import { createTheme } from "@mui/material/styles";

// Keep mobile CSS and matchMedia in sync at jsdom's 1024px viewport.
export const mobileTestTheme = createTheme({
  breakpoints: { values: { xs: 0, sm: 1100, md: 1200, lg: 1536, xl: 1920 } },
});

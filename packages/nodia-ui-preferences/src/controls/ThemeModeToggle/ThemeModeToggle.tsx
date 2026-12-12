import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import type { ThemeType } from "../../theme";
import { SwapLabel, HiddenInput } from "./styles";

export type ThemeModeToggleProps = {
  themeType: ThemeType;
  onToggle: () => void;
  label: string;
};

export default function ThemeModeToggle({ themeType, onToggle, label }: ThemeModeToggleProps) {
  const isLightMode = themeType === "light";

  return (
    <SwapLabel>
      <HiddenInput type="checkbox" aria-label={label} onChange={onToggle} checked={isLightMode} />
      <LightModeOutlinedIcon
        aria-hidden="true"
        sx={{
          color: "text.primary",
          fontSize: "2rem",
          display: isLightMode ? "block" : "none",
        }}
      />
      <DarkModeOutlinedIcon
        aria-hidden="true"
        sx={{
          color: "text.primary",
          fontSize: "2rem",
          display: isLightMode ? "none" : "block",
        }}
      />
    </SwapLabel>
  );
}

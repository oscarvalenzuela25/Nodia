import CheckOutlinedIcon from "@mui/icons-material/CheckOutlined";
import SwapVertOutlinedIcon from "@mui/icons-material/SwapVertOutlined";
import { useTranslation } from "react-i18next";
import { ModeButton, ModeHelp } from "./styles";

const instructionsId = "modules-order-instructions";

type Props = {
  isOrdering: boolean;
  disabled: boolean;
  onToggle: () => void;
};

export default function OrderModeControls({
  isOrdering,
  disabled,
  onToggle,
}: Props) {
  const { t } = useTranslation("modules");
  return (
    <ModeButton
      variant="contained"
      disabled={disabled}
      onClick={onToggle}
      startIcon={isOrdering ? <CheckOutlinedIcon /> : <SwapVertOutlinedIcon />}
      aria-describedby={isOrdering ? instructionsId : undefined}
    >
      {t(isOrdering ? "ordering.finish" : "ordering.start")}
    </ModeButton>
  );
}

export function OrderInstructions({ active }: { active: boolean }) {
  const { t } = useTranslation("modules");
  if (!active) return null;

  return (
    <ModeHelp id={instructionsId}>
      <p>{t("ordering.help")}</p>
      <p>{t("ordering.drag_hint")}</p>
    </ModeHelp>
  );
}

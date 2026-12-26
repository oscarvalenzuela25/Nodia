import DragIndicatorOutlinedIcon from "@mui/icons-material/DragIndicatorOutlined";
import { useTranslation } from "react-i18next";
import { getOrderHandleId } from "./identity";
import { HandleButton } from "./styles";
import type { DragHandleBindings, DragOrderItem } from "./types";

type Props = {
  item: DragOrderItem;
  disabled: boolean;
  dragging?: boolean;
  bindings: DragHandleBindings;
};

export default function DragOrderHandle({
  item,
  disabled,
  dragging,
  bindings,
}: Props) {
  const { t } = useTranslation("modules");
  return (
    <HandleButton
      {...bindings}
      disabled={disabled}
      id={getOrderHandleId(item.kind, item.id)}
      data-order-handle=""
      data-dragging={dragging || undefined}
      aria-label={t("ordering.drag_handle", { name: item.label })}
      aria-description={t("ordering.drag_hint")}
    >
      <DragIndicatorOutlinedIcon aria-hidden />
    </HandleButton>
  );
}

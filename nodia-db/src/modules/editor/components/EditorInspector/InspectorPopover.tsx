import { EditorialPopover } from "../../../../components/EditorialOverlay";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import { useTheme } from "@mui/material/styles";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import ActionIconButton from "../../../../components/ActionIconButton";
import ActionTooltip from "../../../../components/ActionTooltip";
import PanelTitle from "../../../../components/PanelTitle";
import { EditorPopoverHeader, inspectorPopoverStyles } from "./styles";

export default function InspectorPopover({ id, anchor, title, close, children }: {
  id: string;
  anchor: HTMLButtonElement | null;
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation("editor");
  const titleId = useId();
  const { direction } = useTheme();
  return (
    <EditorialPopover anchorEl={anchor} open={Boolean(anchor)} onClose={close}
      anchorOrigin={{ vertical: "top", horizontal: direction === "rtl" ? "left" : "right" }}
      transformOrigin={{ vertical: "top", horizontal: direction === "rtl" ? "right" : "left" }}
      slotProps={{ paper: { id, role: "dialog", "aria-modal": true, "aria-labelledby": titleId, sx: inspectorPopoverStyles } }}>
      <EditorPopoverHeader>
        <PanelTitle as="h3" id={titleId} sx={{ fontSize: "1.25rem" }}>{title}</PanelTitle>
        <ActionTooltip title={t("close")}>
          <ActionIconButton type="button" aria-label={t("close")} onClick={close} size="small">
            <CloseOutlined aria-hidden fontSize="small" />
          </ActionIconButton>
        </ActionTooltip>
      </EditorPopoverHeader>
      {children}
    </EditorialPopover>
  );
}

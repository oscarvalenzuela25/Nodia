import ActionTooltip from "../ActionTooltip";
import ActionIconButton from "../ActionIconButton";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import { Typography } from "@mui/material";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useId, type FormEventHandler, type ReactNode, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { observeOverlayViewport } from "../observeOverlayViewport";
import { DialogBody, DialogFooter, DialogHeader, DialogHeading, DialogMark, DialogShell, DialogText, FormLayout } from "./styles";

interface WorkspaceDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  descriptionPlacement?: "header" | "body";
  icon?: ReactNode;
  width?: "small" | "medium" | "large";
  placement?: "start";
  busy?: boolean;
  children?: ReactNode;
  actions?: ReactNode;
  feedback?: ReactNode;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  initialFocusRef?: RefObject<HTMLElement | null>;
}

const widths = { small: "xs", medium: "sm", large: "md" } as const;

function followDialogViewport(body: HTMLDivElement | null) {
  const container = body?.closest<HTMLElement>(".MuiDialog-container");
  if (body && container) return observeOverlayViewport(container, () => body);
}

export default function WorkspaceDialog({
  open,
  onClose,
  title,
  description,
  descriptionPlacement = "header",
  icon,
  width = "medium",
  placement,
  busy = false,
  children,
  actions,
  feedback,
  onSubmit,
  initialFocusRef,
}: WorkspaceDialogProps) {
  const { t } = useTranslation("workspace");
  const titleId = useId();
  const descriptionId = useId();
  const details = description && (
    <Typography id={descriptionId} variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
      {description}
    </Typography>
  );
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const contents = (
    <>
      <DialogHeader>
        {icon && <DialogMark aria-hidden>{icon}</DialogMark>}
        <DialogText>
          <DialogHeading id={titleId}>{title}</DialogHeading>
          {descriptionPlacement === "header" && details}
        </DialogText>
        <ActionTooltip title={t("close_dialog")}>
          <ActionIconButton type="button" onClick={onClose} disabled={busy} aria-label={t("close_dialog")} sx={{ flexShrink: 0 }}>
            <CloseOutlined fontSize="small" />
          </ActionIconButton>
        </ActionTooltip>
      </DialogHeader>
      <DialogBody ref={open ? followDialogViewport : undefined}>
        {descriptionPlacement === "body" && details}
        {children}
      </DialogBody>
      {(actions || feedback) && <DialogFooter>{feedback}{actions}</DialogFooter>}
    </>
  );

  return (
    <DialogShell
      className="nodia-library-dialog"
      open={open}
      onClose={() => { if (!busy) onClose(); }}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      transitionDuration={reducedMotion ? 0 : undefined}
      slotProps={{
        container: placement === "start" ? { sx: { alignItems: "flex-start" } } : undefined,
        paper: { "aria-busy": busy || undefined },
        transition: {
          onEntered: () => {
            const target = initialFocusRef?.current;
            const active = target?.ownerDocument.activeElement;
            if (target && active?.getAttribute("role") === "dialog" && active.contains(target)) {
              target.focus({ preventScroll: true });
            }
          },
        },
      }}
      fullWidth
      maxWidth={widths[width]}
    >
      {onSubmit ? (
        <FormLayout noValidate onSubmit={(event) => {
          if (busy) event.preventDefault();
          else onSubmit(event);
        }}>{contents}</FormLayout>
      ) : contents}
    </DialogShell>
  );
}

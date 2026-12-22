import ActionTooltip from "../ActionTooltip";
import ActionIconButton from "../ActionIconButton";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import { Box, DialogTitle, Typography } from "@mui/material";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useId, type FormEventHandler, type ReactNode, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { DialogBody, DialogFooter, DialogHeader, DialogMark, DialogShell, FormLayout } from "./styles";

interface WorkspaceDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  icon?: ReactNode;
  width?: "small" | "medium" | "large";
  busy?: boolean;
  children: ReactNode;
  actions?: ReactNode;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  initialFocusRef?: RefObject<HTMLElement | null>;
}

const widths = { small: "xs", medium: "sm", large: "md" } as const;

export default function WorkspaceDialog({
  open,
  onClose,
  title,
  description,
  icon,
  width = "medium",
  busy = false,
  children,
  actions,
  onSubmit,
  initialFocusRef,
}: WorkspaceDialogProps) {
  const { t } = useTranslation("workspace");
  const titleId = useId();
  const descriptionId = useId();
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const contents = (
    <>
      <DialogHeader>
        {icon && <DialogMark aria-hidden>{icon}</DialogMark>}
        <Box sx={{ minWidth: 0 }}>
          <DialogTitle id={titleId} sx={{ p: 0 }}>{title}</DialogTitle>
          {description && <Typography id={descriptionId} variant="body2" color="text.secondary">{description}</Typography>}
        </Box>
        <ActionTooltip title={t("close_dialog")}>
          <ActionIconButton type="button" onClick={onClose} disabled={busy} aria-label={t("close_dialog")} sx={{ marginInlineStart: "auto" }}>
            <CloseOutlined fontSize="small" />
          </ActionIconButton>
        </ActionTooltip>
      </DialogHeader>
      <DialogBody>{children}</DialogBody>
      {actions && <DialogFooter>{actions}</DialogFooter>}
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
      slotProps={{ transition: {
        onEntered: () => {
          const target = initialFocusRef?.current;
          const active = target?.ownerDocument.activeElement;
          if (target && active?.getAttribute("role") === "dialog" && active.contains(target)) {
            target.focus({ preventScroll: true });
          }
        },
      } }}
      fullWidth
      maxWidth={widths[width]}
    >
      {onSubmit ? <FormLayout noValidate onSubmit={onSubmit}>{contents}</FormLayout> : contents}
    </DialogShell>
  );
}

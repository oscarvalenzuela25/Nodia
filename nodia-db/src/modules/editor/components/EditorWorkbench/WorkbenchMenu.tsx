import { EditorialMenu } from "../../../../components/EditorialOverlay";
import ActionTooltip from "../../../../components/ActionTooltip";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import Box from "@mui/material/Box";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import type { ComponentProps, ReactElement } from "react";
import { CommandItem, CommandShortcut } from "./styles";

export type WorkbenchCommandId =
  | "relationship" | "view" | "note" | "area" | "enum" | "type" | "save" | "save-as" | "download"
  | "details" | "import" | "export" | "seeds" | "engine" | "detect" | "arrange" | "options"
  | "catalog" | "issues" | "timeline" | "tour" | "duplicate" | "copy" | "cut" | "paste" | "remove" | "fullscreen";

export type WorkbenchCommand = {
  id: WorkbenchCommandId;
  label: string;
  icon: ReactElement;
  disabled?: boolean;
  description?: string;
  shortcut?: { label: string; keys: string };
  divider?: boolean;
};

export function CommandTooltip({ description, children, placement = "top" }: {
  description: string;
  children: ComponentProps<typeof ActionTooltip>["children"];
  placement?: "top" | "bottom";
}) {
  return (
    <ActionTooltip describeChild disableInteractive placement={placement} title={
      <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
        <InfoOutlined aria-hidden sx={{ fontSize: 16 }} />
        <span>{description}</span>
      </Box>
    }>
      {children}
    </ActionTooltip>
  );
}

export function WorkbenchMenu({ id, anchor, commands, reducedMotion, close, onCommand }: {
  id: string;
  anchor?: HTMLElement;
  commands: WorkbenchCommand[];
  reducedMotion: boolean;
  close(): void;
  onCommand(command: WorkbenchCommandId): void;
}) {
  return (
    <EditorialMenu anchorEl={anchor} open={Boolean(anchor)} onClose={close}
      anchorOrigin={{ vertical: "top", horizontal: "left" }}
      transformOrigin={{ vertical: "bottom", horizontal: "left" }}
      transitionDuration={reducedMotion ? 0 : undefined}
      slotProps={{
        list: { id, "aria-labelledby": anchor?.id },
        paper: { sx: { minInlineSize: "min(16rem, calc(100vw - 32px))" } },
      }}>
      {commands.map(({ id: command, label, icon, disabled, description, shortcut, divider }) => {
        const descriptionId = `${id}-${command}-description`;
        return (
          <CommandItem key={command} disabled={disabled} divider={divider} aria-label={label}
            data-destructive={command === "remove" ? "" : undefined}
            aria-describedby={description ? descriptionId : undefined} aria-keyshortcuts={shortcut?.keys}
            onClick={() => { close(); onCommand(command); }}>
            <ListItemIcon aria-hidden>{icon}</ListItemIcon>
            <ListItemText primary={label} secondary={description} slotProps={{ secondary: { id: descriptionId } }} />
            {shortcut && <CommandShortcut aria-hidden>{shortcut.label}</CommandShortcut>}
          </CommandItem>
        );
      })}
    </EditorialMenu>
  );
}

import { ListItemIcon, ListItemText, Menu, MenuItem } from "@mui/material";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import CheckCircleOutlineOutlinedIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import { useTranslation } from "react-i18next";
import { actionMenuId } from "../actionDomIds";
import type { ActionScope } from "../types";

type ActionMenuProps<T> = {
  scope: ActionScope;
  anchor: HTMLButtonElement | null;
  row: T | null;
  active: boolean;
  busy: boolean;
  isMobile: boolean;
  onClose: () => void;
  onEdit: (row: T) => void;
  onToggle: (row: T) => void;
  onDelete: (row: T) => void;
};

export default function ActionMenu<T>({
  scope,
  anchor,
  row,
  active,
  busy,
  isMobile,
  onClose,
  onEdit,
  onToggle,
  onDelete,
}: ActionMenuProps<T>) {
  const { t } = useTranslation("actions");
  return (
    <Menu
      id={actionMenuId(scope)}
      anchorEl={anchor}
      open={Boolean(anchor && row && !isMobile)}
      onClose={onClose}
      transformOrigin={{ horizontal: "right", vertical: "top" }}
      anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
      slotProps={{
        list: { "aria-labelledby": anchor?.id },
        paper: { sx: { minWidth: 160 } },
      }}
    >
      <MenuItem disabled={busy} onClick={() => row && onEdit(row)}>
        <ListItemIcon>
          <EditOutlinedIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText primary={t("actions:actions_menu.update")} />
      </MenuItem>
      <MenuItem disabled={busy} divider onClick={() => row && onToggle(row)}>
        <ListItemIcon>
          {active ? (
            <BlockOutlinedIcon fontSize="small" />
          ) : (
            <CheckCircleOutlineOutlinedIcon fontSize="small" />
          )}
        </ListItemIcon>
        <ListItemText
          primary={t(active ? "actions:deactivate" : "actions:activate")}
        />
      </MenuItem>
      <MenuItem
        disabled={busy}
        onClick={() => row && onDelete(row)}
        sx={{ color: "error.main" }}
      >
        <ListItemIcon sx={{ color: "inherit" }}>
          <DeleteOutlinedIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText primary={t("actions:delete")} />
      </MenuItem>
    </Menu>
  );
}

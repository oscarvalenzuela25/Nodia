import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import { TableActions, TableSearch, TableToolsRow, ToolbarRoot } from "./styles";

type TableToolbarProps = {
  className?: string;
  title?: ReactNode;
  filter?: ReactNode;
  selectedFilters?: ReactNode;
  search?: ReactNode;
  actions?: ReactNode;
};

export function TableToolbar({ className, title, filter, selectedFilters, search, actions }: TableToolbarProps) {
  return (
    <ToolbarRoot className={className}>
      {title}
      {filter && <Box sx={{ minWidth: 0 }}>{filter}</Box>}
      {selectedFilters}
      {(search || actions) && (
        <TableToolsRow>
          {search && <TableSearch>{search}</TableSearch>}
          {actions && <TableActions>{actions}</TableActions>}
        </TableToolsRow>
      )}
    </ToolbarRoot>
  );
}

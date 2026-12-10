import { Tab, Tabs } from "@mui/material";
import { useTranslation } from "react-i18next";

import type { StoreView } from "./types";

export function StoreViews({ id, selected, views, onSelect, disabled = false }: {
  id: string;
  selected: StoreView;
  views: readonly StoreView[];
  onSelect: (view: StoreView) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation("business");
  return (
    <Tabs value={selected} onChange={(_event, view: StoreView) => onSelect(view)}
      variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile
      aria-label={t("business:ecommerce.store")}
      sx={{ borderBottom: 1, borderColor: "divider", "& .MuiTab-root": { minHeight: 44 } }}>
      {views.map(view => (
        <Tab key={view} value={view} label={t(`business:ecommerce.${view}`)} disabled={disabled}
          id={id + "-" + view} aria-controls={id + "-" + view + "-panel"} />
      ))}
    </Tabs>
  );
}

import { Tab, Tabs, useMediaQuery, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";

import SelectSingleInput from "../../../../../../components/inputs/SelectSingleInput";
import type { StoreView } from "./types";

export function StoreViews({ id, selected, views, onSelect, disabled = false }: {
  id: string;
  selected: StoreView;
  views: readonly StoreView[];
  onSelect: (view: StoreView) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation("business");
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));
  if (mobile && views.length > 5) {
    return (
      <SelectSingleInput id={id + "-view"} label={t("business:ecommerce.operations_choose_view")} clearable={false}
        searchable={false} disabled={disabled} value={selected} options={views.map(view => ({
          value: view, label: t(`business:ecommerce.${view}`),
        }))} onChange={value => {
          const view = views.find(candidate => candidate === value);
          if (view) onSelect(view);
        }} />
    );
  }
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

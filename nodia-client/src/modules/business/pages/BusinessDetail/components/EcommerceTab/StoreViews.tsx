import { Tab, Tabs } from "@mui/material";
import { useTranslation } from "react-i18next";

export type StoreView = "content" | "categories";

export function StoreViews({ id, selected, onSelect, disabled = false }: {
  id: string;
  selected: StoreView;
  onSelect: (view: StoreView) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation("business");
  return (
    <Tabs
      value={selected}
      onChange={(_event, view: StoreView) => onSelect(view)}
      variant="fullWidth"
      aria-label={t("business:ecommerce.store")}
      sx={{ borderBottom: 1, borderColor: "divider" }}
    >
      <Tab value="content" label={t("business:ecommerce.content")} disabled={disabled}
        id={id + "-content"} aria-controls={id + "-content-panel"} />
      <Tab value="categories" label={t("business:ecommerce.categories")} disabled={disabled}
        id={id + "-categories"} aria-controls={id + "-categories-panel"} />
    </Tabs>
  );
}

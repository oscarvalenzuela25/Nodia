import { List, ListItem, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

const knownReasons = new Set([
  "SKU_INACTIVE", "SKU_NOT_MARKED_FOR_PUBLICATION", "INVALID_OFFER_PRICE",
  "INVALID_REGULAR_PRICE", "UNQUALIFIED_CURRENCY", "NO_ACTIVE_VARIANTS",
]);

export function CatalogReasons({ codes }: { codes: readonly string[] }) {
  const { t } = useTranslation("business");
  if (!codes.length) return null;
  const messages = new Set(codes.map(code => t(knownReasons.has(code)
    ? `business:ecommerce.catalog_reasons.${code}`
    : "business:ecommerce.catalog_reasons.unknown")));
  return (
    <List dense disablePadding sx={{ pl: 2, listStyleType: "disc" }}>
      {[...messages].map(message => (
        <ListItem key={message} disablePadding sx={{ display: "list-item" }}>
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{message}</Typography>
        </ListItem>
      ))}
    </List>
  );
}

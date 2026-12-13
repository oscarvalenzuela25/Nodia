import { Box, Typography } from "@mui/material";
import type { ReactNode } from "react";

export function OrderFacts({ fields }: { fields: readonly (readonly [string, ReactNode])[] }) {
  return (
    <Box component="dl" sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2,minmax(0,1fr))" },
      rowGap: 1, columnGap: 2, m: 0, overflowWrap: "anywhere" }}>
      {fields.filter(([, value]) => value !== null && value !== undefined && value !== "").map(([label, value]) => (
        <Box key={label}>
          <Typography component="dt" variant="caption" color="text.secondary">{label}</Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0 }}>{value}</Typography>
        </Box>
      ))}
    </Box>
  );
}

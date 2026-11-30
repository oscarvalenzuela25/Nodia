import { Stack, styled } from "@mui/material";

export const PriceRuleActions = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
  width: "100%",
  justifyContent: "flex-end",
  flexDirection: "row",
  flexWrap: "wrap",
  [theme.breakpoints.down("sm")]: { flexDirection: "column-reverse" },
}));

export const actionSize = { minHeight: 44, width: { xs: "100%", sm: "auto" } } as const;

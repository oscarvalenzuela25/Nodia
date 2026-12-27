import type { FC } from "react";
import { Box, Card, Skeleton } from "@mui/material";
import { styled } from "@mui/material/styles";
import { contentPanel } from "../../../theme/contentPanel";

const HeaderPanel = styled(Card)(({ theme }) => ({
  ...contentPanel(theme),
  display: "grid",
  gap: theme.spacing(0.75),
  padding: theme.spacing(2),
  [theme.breakpoints.up("sm")]: {
    padding: theme.spacing(2, 3),
  },
}));

export const HeaderCardSkeleton: FC = () => (
  <HeaderPanel data-testid="header-card-skeleton" aria-hidden>
    <Box sx={{ display: "flex", alignItems: "baseline", gap: 1, minWidth: 0 }}>
      <Skeleton variant="text" width="min(65%, 260px)" height={40} animation="wave" />
      <Skeleton variant="rectangular" width={54} height={16} animation="wave" />
    </Box>
    <Skeleton variant="text" width="min(84%, 360px)" height={22} animation="wave" />
  </HeaderPanel>
);

export default HeaderCardSkeleton;

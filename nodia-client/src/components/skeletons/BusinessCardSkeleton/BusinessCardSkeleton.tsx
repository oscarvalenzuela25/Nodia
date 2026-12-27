import type { FC } from "react";
import { Box, Card, Skeleton } from "@mui/material";
import { styled } from "@mui/material/styles";
import { contentPanel } from "../../../theme/contentPanel";

const SkeletonCard = styled(Card)(({ theme }) => ({
  ...contentPanel(theme),
  position: "relative",
  display: "flex",
  flexDirection: "column",
  justifyContent: "space-between",
  padding: theme.spacing(2),
  minHeight: 180,
}));

export const BusinessCardSkeleton: FC = () => {
  return (
    <SkeletonCard data-testid="business-card-skeleton" aria-hidden>
      {/* Status and name */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          mb: 1.5,
          gap: 1,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, flex: 1 }}>
          <Skeleton
            variant="circular"
            width={10}
            height={10}
            animation="wave"
          />
          <Skeleton variant="text" width="60%" height={28} animation="wave" />
        </Box>
      </Box>

      {/* Description Line */}
      <Box sx={{ mb: 2 }}>
        <Skeleton variant="text" width="85%" height={20} animation="wave" />
      </Box>

      {/* Chips */}
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2.5 }}>
        <Skeleton
          variant="rounded"
          width={80}
          height={24}
          sx={{ borderRadius: 2 }}
          animation="wave"
        />
        <Skeleton
          variant="rounded"
          width={95}
          height={24}
          sx={{ borderRadius: 2 }}
          animation="wave"
        />
        <Skeleton
          variant="rounded"
          width={70}
          height={24}
          sx={{ borderRadius: 2 }}
          animation="wave"
        />
      </Box>

      {/* Footer */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          pt: 1.5,
          borderTop: (theme) => `1px solid ${theme.palette.divider}`,
          mt: "auto",
        }}
      >
        <Skeleton variant="text" width={100} height={18} animation="wave" />
      </Box>
    </SkeletonCard>
  );
};

export const CardsGridSkeleton: FC<{ count?: number }> = ({ count = 6 }) => {
  return (
    <Box
      data-testid="cards-grid-skeleton"
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "repeat(1, 1fr)",
          sm: "repeat(2, 1fr)",
          md: "repeat(3, 1fr)",
        },
        gap: 3,
      }}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <BusinessCardSkeleton key={`card-skeleton-${idx}`} />
      ))}
    </Box>
  );
};

export default BusinessCardSkeleton;

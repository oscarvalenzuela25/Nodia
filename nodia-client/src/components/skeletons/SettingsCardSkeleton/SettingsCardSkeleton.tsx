import type { FC } from "react";
import { Grid, Skeleton } from "@mui/material";
import { styled } from "@mui/material/styles";
import { contentPanel } from "../../../theme/contentPanel";

const StyledSettingsSkeleton = styled("div")(({ theme }) => ({
  ...contentPanel(theme),
  padding: theme.spacing(1.5),
  display: "grid",
  gridTemplateColumns: "24px minmax(0, 1fr)",
  alignContent: "start",
  gap: theme.spacing(1.5),
  height: "100%",
  minHeight: 64,
  [theme.breakpoints.up("sm")]: { minHeight: 84 },
}));

export const SettingsCardSkeleton: FC = () => {
  return (
    <StyledSettingsSkeleton data-testid="settings-card-skeleton" aria-hidden>
      <Skeleton
        variant="rectangular"
        width={23}
        height={23}
        animation="wave"
      />
      <div>
        <Skeleton variant="text" width="65%" height={22} animation="wave" />
        <Skeleton variant="text" width="90%" height={20} animation="wave" />
      </div>
    </StyledSettingsSkeleton>
  );
};

export const SettingsCardsGridSkeleton: FC<{ count?: number }> = ({ count = 8 }) => {
  return (
    <Grid container rowSpacing={{ xs: 0, sm: 1 }} columnSpacing={2} data-testid="settings-cards-grid-skeleton">
      {Array.from({ length: count }).map((_, idx) => (
        <Grid size={{ xs: 12, sm: 6, md: 3 }} key={`settings-skel-${idx}`}>
          <SettingsCardSkeleton />
        </Grid>
      ))}
    </Grid>
  );
};

export default SettingsCardSkeleton;

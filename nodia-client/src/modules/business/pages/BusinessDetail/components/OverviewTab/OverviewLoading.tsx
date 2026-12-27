import { Skeleton } from "@mui/material";
import { Indicator, OverviewCard, OverviewHeader, OverviewHeading } from "./styles";

export function IndicatorSkeleton() {
  return (
    <Indicator aria-hidden="true" data-testid="kpi-card-skeleton">
      <OverviewHeader>
        <OverviewHeading as="div" sx={{ flex: 1 }}>
          <Skeleton width="65%" />
        </OverviewHeading>
      </OverviewHeader>
      <Skeleton width="42%" height={40} />
      <Skeleton width="55%" height={20} />
    </Indicator>
  );
}

export function KeyProvidersSkeleton() {
  return (
    <OverviewCard aria-hidden="true">
      <Skeleton width="42%" height={28} />
      <Skeleton width="75%" height={20} />
      <Skeleton width="60%" height={24} />
    </OverviewCard>
  );
}

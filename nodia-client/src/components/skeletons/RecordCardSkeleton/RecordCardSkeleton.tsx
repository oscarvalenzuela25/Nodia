import { Box, Skeleton } from "@mui/material";
import { CardRoot, FieldGrid } from "../../MobileRecordCard/styles";

type Props = {
  rows?: number;
  twoColumnsOnDesktop?: boolean;
};

export default function RecordCardSkeleton({
  rows = 3,
  twoColumnsOnDesktop = false,
}: Props) {
  return (
    <Box
      aria-hidden="true"
      data-testid="record-card-skeleton"
      sx={{
        display: "grid",
        gap: 2,
        minWidth: 0,
        gridTemplateColumns: {
          xs: "minmax(0, 1fr)",
          md: twoColumnsOnDesktop ? "repeat(2, minmax(0, 1fr))" : undefined,
        },
      }}
    >
      {Array.from({ length: rows }, (_, index) => (
        <Box key={index} sx={{ minWidth: 0 }}>
          <CardRoot>
            <Skeleton animation={false} variant="text" width="54%" height={24} />
            <Skeleton animation={false} variant="text" width="23%" height={18} />
            <FieldGrid as="div">
              {[0, 1, 2, 3].map((field) => (
                <Box key={field} sx={{ minWidth: 0 }}>
                  <Skeleton animation={false} variant="text" width="48%" height={16} />
                  <Skeleton animation={false} variant="text" width="68%" height={20} />
                </Box>
              ))}
            </FieldGrid>
          </CardRoot>
        </Box>
      ))}
    </Box>
  );
}

import { Box } from "@mui/material";
import { RecordCardSkeleton, TableSkeleton } from "../../components/skeletons";

type Props = {
  mobile: boolean;
  columns: number;
  minTableWidth?: number;
};

export default function CatalogLoading({ mobile, columns, minTableWidth }: Props) {
  if (mobile) return <RecordCardSkeleton />;

  return (
    <Box aria-hidden="true">
      <TableSkeleton
        columns={columns}
        rows={4}
        paperSx={{ "& .MuiTable-root": { minWidth: minTableWidth } }}
      />
    </Box>
  );
}

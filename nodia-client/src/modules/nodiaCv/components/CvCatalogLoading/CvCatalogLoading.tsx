import { useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Skeleton } from "boneyard-js/react";
import { RecordCardSkeleton, TableSkeleton } from "../../../../components/skeletons";
import { profileColumns, versionColumns } from "./styles";

export default function CvCatalogLoading({ list }: { list: "profiles" | "versions" }) {
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down("sm"));
  const columns = list === "profiles" ? profileColumns : versionColumns;

  return (
    <Skeleton loading fallback={
      <div aria-hidden="true">
        {mobile ? <RecordCardSkeleton /> : <TableSkeleton columns={columns} rows={3} />}
      </div>
    }>{null}</Skeleton>
  );
}

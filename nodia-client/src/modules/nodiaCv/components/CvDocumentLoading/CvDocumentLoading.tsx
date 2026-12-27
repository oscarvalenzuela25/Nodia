import { Skeleton as MuiSkeleton } from "@mui/material";
import { Skeleton } from "boneyard-js/react";
import { DocumentPlaceholder } from "./styles";

export default function CvDocumentLoading({ minHeight, framed = false }: { minHeight: number; framed?: boolean }) {
  return <Skeleton loading fallback={
    <DocumentPlaceholder aria-hidden="true" framed={framed} sx={{ minHeight }}>
      <MuiSkeleton variant="text" width="48%" height={30} />
      <MuiSkeleton variant="text" width="82%" height={22} />
      <MuiSkeleton variant="text" width="74%" height={22} />
      <MuiSkeleton variant="text" width="59%" height={22} />
    </DocumentPlaceholder>
  }>{null}</Skeleton>;
}

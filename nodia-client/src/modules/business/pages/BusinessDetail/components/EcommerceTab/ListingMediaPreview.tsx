import { Box, Stack } from "@mui/material";
import { useEffect, useRef } from "react";
import type { MediaItem } from "./editorialSchemas";
import type { ListingScope } from "./infrastructure/editorialServices";
import { useListingPreview } from "./infrastructure/useEditorialServices";
import { isEcommerceAccessError } from "./infrastructure/services";
import { StoreReadFeedback } from "./StoreReadFeedback";

export function ListingMediaPreview({ scope, item }: { scope: ListingScope; item: MediaItem }) {
  const image = useListingPreview(scope, item.mediaId);
  const allowed = !isEcommerceAccessError(image.error);
  const source = allowed ? image.data : undefined;
  const element = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const node = element.current;
    if (!node || !source) return;
    const url = URL.createObjectURL(source);
    node.src = url;
    return () => {
      node.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [source]);

  return (
    <Stack spacing={1} aria-busy={image.isFetching}>
      <StoreReadFeedback error={image.error} loading={image.isLoading} fetching={image.isFetching} retry={image.refetch} />
      {source && <Box component="img" ref={element}
        width={item.width} height={item.height} alt={item.altText}
        sx={{ display: "block", width: "100%", height: "auto", maxHeight: 420, objectFit: "contain", borderRadius: 1 }} />}
    </Stack>
  );
}

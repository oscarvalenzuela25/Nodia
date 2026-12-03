import { useState } from "react";
import type { DetailCover } from "./services";

export function useProductCover(cover: Pick<DetailCover, "id" | "url"> | undefined, onRefresh: () => Promise<boolean>) {
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const imageKey = cover ? `${cover.id}:${cover.url}:${attempt}` : "";

  return {
    imageKey,
    failed: Boolean(cover && imageKey === failedKey),
    onImageError: () => setFailedKey(imageKey),
    onRetry: async () => {
      if (await onRefresh()) setAttempt((previous) => previous + 1);
    },
  };
}

export type ProductCoverState = ReturnType<typeof useProductCover>;

import { useCallback } from "react";

export function useProductPhotoRef(photo?: Blob) {
  return useCallback((image: HTMLImageElement | null) => {
    if (!image || !photo) return;
    const url = URL.createObjectURL(photo);
    image.src = url;
    return () => {
      if (image.getAttribute("src") === url) image.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [photo]);
}

import { useEffect, useRef, useState } from "react";
import type { GalleryImage } from "../ProductGallery";
import { classifyGalleryFiles, draftImageKey, moveDraftImage, type DraftImage } from "./productDetailDraft";

export function useProductGalleryDraft(initial: readonly GalleryImage[], latest: readonly GalleryImage[]) {
  const [draft, setDraft] = useState<DraftImage[]>(() => initial.map(({ id }) => ({ id })));
  const [selection, setSelection] = useState<string | null>(null);
  const [rejections, setRejections] = useState<ReturnType<typeof classifyGalleryFiles>["rejected"]>([]);
  const objectUrls = useRef(new Map<string, string>());

  useEffect(() => {
    const urls = objectUrls.current;
    return () => {
      urls.forEach(url => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const selected = draft.find(image => draftImageKey(image) === selection) ?? draft[0];
  const selectedId = selected ? draftImageKey(selected) : null;
  const index = draft.findIndex(image => draftImageKey(image) === selectedId);
  const savedPictures = new Map([...initial, ...latest].map(image => [image.id, image]));
  const images = draft.flatMap<GalleryImage>(image => {
    if (!("id" in image)) return [{ id: image.localId, name: image.file.name, url: image.url }];
    const saved = savedPictures.get(image.id);
    return saved ? [saved] : [];
  });

  const add = (files: readonly File[]) => {
    const { accepted, rejected } = classifyGalleryFiles(files, draft.length);
    setRejections(rejected);
    const entries = accepted.map(file => {
      const localId = crypto.randomUUID();
      const url = URL.createObjectURL(file);
      objectUrls.current.set(localId, url);
      return { localId, file, url };
    });
    if (entries.length) {
      setDraft([...draft, ...entries]);
      setSelection(entries[0].localId);
    }
  };

  const move = (position: number) => setDraft(moveDraftImage(draft, index, position));

  const remove = (id: string) => {
    const removed = draft.findIndex(image => draftImageKey(image) === id);
    if (removed < 0) return;
    const next = draft.filter(image => draftImageKey(image) !== id);
    const nextSelected = next[Math.min(removed, next.length - 1)];
    setDraft(next);
    setSelection(nextSelected ? draftImageKey(nextSelected) : null);
    setRejections([]);
    const url = objectUrls.current.get(id);
    if (url) {
      URL.revokeObjectURL(url);
      objectUrls.current.delete(id);
    }
  };

  return { draft, setDraft, images, selectedId, setSelection, index, add, move, remove, rejections };
}

import { useEffect, useRef, useState } from "react";
import { findProfileAction } from "../../components/ProfilesList/profileActions";

type ProfileFocus = "title" | "create" | { id: string; action: "edit" | "copy" | "delete" };

export function useProfileFocusRestore(waiting: boolean) {
  const listRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const createRef = useRef<HTMLButtonElement>(null);
  const [target, returnTo] = useState<ProfileFocus>();

  useEffect(() => {
    if (!target || waiting) return;
    const frame = requestAnimationFrame(() => {
      const trigger = target === "title" ? null
        : target === "create" ? createRef.current : findProfileAction(listRef.current, target.id, target.action);
      (trigger && !trigger.disabled ? trigger : titleRef.current)?.focus();
      returnTo(undefined);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, waiting]);

  return { listRef, titleRef, createRef, returnTo };
}

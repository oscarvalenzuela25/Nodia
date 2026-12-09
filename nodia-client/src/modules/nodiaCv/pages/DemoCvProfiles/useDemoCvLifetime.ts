import { useEffect, useRef } from "react";
import useAuthStore from "../../../../store/authStore";

export default function useDemoCvLifetime() {
  const lifetime = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    const unsubscribe = useAuthStore.subscribe(state => {
      if (state.sessionStatus !== "anonymous") controller.abort();
    });
    return () => {
      controller.abort();
      lifetime.current = null;
      unsubscribe();
    };
  }, []);

  return lifetime;
}

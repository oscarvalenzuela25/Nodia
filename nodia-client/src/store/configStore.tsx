import { type StateCreator, create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { flushSync } from "react-dom";
import { readSharedAppearance, writeSharedAppearance, type Appearance } from "@nodia/ui-preferences/appearance";
import { isThemePresetId } from "@nodia/ui-preferences/presets";
import type { ThemeType } from "../types/global";
import { DEFAULT_THEME_ID, resolveThemePreset } from "../themes";

interface ConfigState {
  themeType: ThemeType;
  themeId: string;

  handleChangeThemeId: (themeId: string) => void;
  handleChangeThemeType: (theme: ThemeType) => void;
  handleToggleThemeType: () => void;
}

const applyThemeWithTransition = (updateFn: () => void) => {
  if (
    typeof document === "undefined" ||
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
    !("startViewTransition" in document) ||
    typeof document.startViewTransition !== "function"
  ) {
    updateFn();
    return;
  }

  document.startViewTransition(() => {
    flushSync(() => {
      updateFn();
    });
  });
};

const configStore: StateCreator<ConfigState> = (set, get) => {
  function saveAppearance(change: Partial<Appearance>) {
    const { themeId, themeType } = get();
    const previous = { themeId, themeType };
    const next = { ...previous, ...readSharedAppearance(), ...change };
    try {
      set(next);
    } catch (error) {
      // Persist writes after updating memory. Restore the visible choice even
      // when storage still rejects the rollback write, then let the UI retry.
      try {
        set(previous);
      } catch {
        // The in-memory rollback has already completed.
      }
      throw error;
    }
    writeSharedAppearance(next);
  }

  return {
    themeType: "dark",
    themeId: DEFAULT_THEME_ID,
    handleChangeThemeId: (themeId) => {
      if (!isThemePresetId(themeId) || get().themeId === themeId) return;
      saveAppearance({ themeId });
    },
    handleChangeThemeType: (themeType) => {
      applyThemeWithTransition(() => saveAppearance({ themeType }));
    },
    handleToggleThemeType: () => {
      const themeType = get().themeType === "light" ? "dark" : "light";
      applyThemeWithTransition(() => saveAppearance({ themeType }));
    },
  };
};

const useThemeStore = create<ConfigState>()(
  persist(configStore, {
    name: "configStore",
    storage: createJSONStorage(() => ({
      getItem: (name) => {
        try {
          return localStorage.getItem(name);
        } catch {
          return null;
        }
      },
      setItem: (name, value) => localStorage.setItem(name, value),
      removeItem: (name) => localStorage.removeItem(name),
    })),
    partialize: ({ themeType, themeId }) => ({ themeType, themeId }),
    merge: (persisted, current) => {
      const shared = readSharedAppearance();
      if (shared) return { ...current, ...shared };

      const saved = persisted && typeof persisted === "object"
        ? persisted as Record<string, unknown>
        : {};
      const appearance: Appearance = {
        themeType: saved.themeType === "light" ? "light" : "dark",
        themeId: resolveThemePreset(saved.themeId).id,
      };
      if (saved.themeType === "light" || saved.themeType === "dark" || isThemePresetId(saved.themeId)) {
        writeSharedAppearance(appearance);
      }
      return { ...current, ...appearance };
    },
  })
);

export function restoreSharedAppearance(appearance: Appearance) {
  const { themeId, themeType } = useThemeStore.getState();
  if (appearance.themeId === themeId && appearance.themeType === themeType) return;
  try {
    useThemeStore.setState(appearance);
  } catch {
    // Zustand already applied the preference in memory when local storage is blocked.
  }
}

export default useThemeStore;

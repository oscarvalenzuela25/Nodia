import { create } from "zustand";
import { DEFAULT_THEME_ID, isThemePresetId, normalizeThemeType, resolveThemePreset } from "@nodia/ui-preferences/presets";
import { readSharedAppearance, writeSharedAppearance, type Appearance } from "@nodia/ui-preferences/appearance";
import type { ThemeType } from "@nodia/ui-preferences/theme";

export const appearanceStorageKey = "configStore";

const defaultAppearance: Appearance = { themeId: DEFAULT_THEME_ID, themeType: "dark" };

function storedObject(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  const value: unknown = JSON.parse(raw);
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function readAppearance(): Appearance {
  const shared = readSharedAppearance();
  if (shared) return shared;

  try {
    const storage = window.localStorage;
    const config = storedObject(storage.getItem(appearanceStorageKey));
    const preferences = config?.state;
    if (preferences && typeof preferences === "object") {
      const { themeId, themeType } = preferences as Record<string, unknown>;
      return { themeId: resolveThemePreset(themeId).id, themeType: normalizeThemeType(themeType) };
    }
    const legacy = storedObject(storage.getItem("settings"));
    return { ...defaultAppearance, themeType: normalizeThemeType(legacy?.mode) };
  } catch {
    return defaultAppearance;
  }
}

export function readModeOverride(search: string): ThemeType | undefined {
  const mode = new URLSearchParams(search).get("theme");
  return mode === "light" || mode === "dark" ? mode : undefined;
}

interface AppearanceState extends Appearance {
  changeTheme: (id: string) => boolean;
  changeMode: (mode: ThemeType) => boolean;
}

export const useAppearance = create<AppearanceState>((set, get) => {
  function save(change: Partial<Appearance>) {
    const { themeId, themeType } = get();
    const appearance = { themeId, themeType, ...readSharedAppearance(), ...change };
    if (appearance.themeId === themeId && appearance.themeType === themeType) {
      return false;
    }
    window.localStorage.setItem(appearanceStorageKey, JSON.stringify({ state: appearance, version: 0 }));
    writeSharedAppearance(appearance);
    set(appearance);
    return true;
  }

  return {
    ...readAppearance(),
    changeTheme(themeId) {
      if (!isThemePresetId(themeId)) return false;
      return save({ themeId });
    },
    changeMode(themeType) {
      return save({ themeType });
    },
  };
});

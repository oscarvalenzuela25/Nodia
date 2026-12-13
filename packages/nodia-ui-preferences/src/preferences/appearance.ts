import { isThemePresetId } from "../themes";
import type { ThemeType } from "../themes/mode";

export interface Appearance {
  themeId: string;
  themeType: ThemeType;
}

const domain = "nodia-tools.cv";
const domainHosts = new Set([domain, `www.${domain}`, `db.${domain}`]);
const cookieName = "__Secure-nodia-appearance";
const maxAge = 365 * 24 * 60 * 60;

function isSharedHost() {
  return typeof window !== "undefined" && window.location.protocol === "https:"
    && domainHosts.has(window.location.hostname);
}

export function readSharedAppearance(): Appearance | undefined {
  if (!isSharedHost()) return undefined;

  try {
    const [value, ...duplicates] = document.cookie.split(";")
      .map((cookie) => cookie.trim())
      .filter((cookie) => cookie.startsWith(`${cookieName}=`))
      .map((cookie) => cookie.slice(cookieName.length + 1));
    if (!value || duplicates.length) return undefined;

    const [themeId, themeType, ...rest] = value.split(":");
    if (!rest.length && isThemePresetId(themeId) && (themeType === "light" || themeType === "dark")) {
      return { themeId, themeType };
    }
  } catch {
    // Cookies can be disabled independently of local storage.
  }
  return undefined;
}

export function writeSharedAppearance({ themeId, themeType }: Appearance) {
  if (!isSharedHost() || !isThemePresetId(themeId) || (themeType !== "light" && themeType !== "dark")) return;

  try {
    document.cookie = `${cookieName}=${themeId}:${themeType}; Domain=${domain}; Path=/; Secure; SameSite=Lax; Max-Age=${maxAge}`;
  } catch {
    // Each site retains its local preference if the browser blocks cookies.
  }
}

export function observeSharedAppearance(onAppearance: (appearance: Appearance) => void) {
  if (!isSharedHost()) return;

  function refresh() {
    const appearance = readSharedAppearance();
    if (appearance) onAppearance(appearance);
  }

  refresh();
  window.addEventListener("pageshow", refresh);
  window.addEventListener("focus", refresh);
  return () => {
    window.removeEventListener("pageshow", refresh);
    window.removeEventListener("focus", refresh);
  };
}

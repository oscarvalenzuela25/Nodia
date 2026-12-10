import type { StorefrontSnapshot } from "./contract";

export const storefrontPaths = {
  home: "/",
  products: "/productos",
  about: "/paginas/nosotros",
} as const;

export type StorefrontPageKey = keyof typeof storefrontPaths;

export function storefrontPage(pathname: string): StorefrontPageKey | undefined {
  const path = pathname.replace(/\/$/, "") || "/";
  return (Object.keys(storefrontPaths) as StorefrontPageKey[]).find(
    (page) => storefrontPaths[page] === path,
  );
}

export interface StorefrontView {
  host: string;
  revision: string;
  displayName: string;
  locale: string;
  theme: StorefrontSnapshot["theme"];
  page: StorefrontPageKey;
  section: NonNullable<StorefrontSnapshot["content"][StorefrontPageKey]>;
  showAbout: boolean;
}

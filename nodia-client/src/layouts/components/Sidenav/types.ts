import type { ReactNode } from "react";

export type SidenavItem = {
  id: string;
  nameKey?: string;
  name?: string;
  path?: string;
  href?: string;
  openInNewTab?: true;
  requiresSession?: true;
  icon?: ReactNode;
  subModules?: Omit<SidenavItem, "subModules">[];
};

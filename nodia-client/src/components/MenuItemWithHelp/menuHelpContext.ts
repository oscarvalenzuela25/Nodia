import { createContext } from "react";
import type { Dispatch, SetStateAction } from "react";

export type ActiveMenuHelp = { id: string; menu: HTMLElement | null };

export const MenuHelpContext = createContext<{
  activeHelp: ActiveMenuHelp | null;
  setActiveHelp: Dispatch<SetStateAction<ActiveMenuHelp | null>>;
} | null>(null);

import { useState } from "react";
import Fade from "@mui/material/Fade";
import Menu from "@mui/material/Menu";
import type { MenuProps } from "@mui/material/Menu";
import { MenuHelpContext } from "./menuHelpContext";
import type { ActiveMenuHelp } from "./menuHelpContext";

export default function MenuWithHelp({ children, onClose, slots, ...menu }: MenuProps) {
  const [activeHelp, setActiveHelp] = useState<ActiveMenuHelp | null>(null);

  // A fade keeps the menu bounds steady while the tooltip is positioned.
  return (
    <Menu
      {...menu}
      slots={{ transition: Fade, ...slots }}
      onClose={(event, reason) => {
        setActiveHelp(null);
        onClose?.(event, reason);
      }}
    >
      <MenuHelpContext.Provider value={{ activeHelp, setActiveHelp }}>
        {children}
      </MenuHelpContext.Provider>
    </Menu>
  );
}

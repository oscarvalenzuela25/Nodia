import { useId, useRef, useState } from "react";
import { Button, Menu, MenuItem, Tooltip } from "@mui/material";
import TranslateOutlinedIcon from "@mui/icons-material/TranslateOutlined";
import { Wrapper } from "./styles";

export type LanguageOption = {
  id: string;
  label: string;
  shortLabel?: string;
};

export type LanguageSelectorProps = {
  language: string;
  options: readonly LanguageOption[];
  triggerLabel: string;
  menuLabel: string;
  onChangeLanguage: (id: string) => void | boolean | Promise<void | boolean>;
};

export default function LanguageSelector({
  language,
  options,
  triggerLabel,
  menuLabel,
  onChangeLanguage,
}: LanguageSelectorProps) {
  const [menu, setMenu] = useState<{ anchor: HTMLElement } | null>(null);
  const [isPending, setIsPending] = useState(false);
  const pending = useRef(false);
  const menuId = useId();
  const normalizedLanguage = language.toLowerCase();
  const selected =
    options.find(({ id }) => normalizedLanguage === id.toLowerCase()) ??
    options.find(({ id }) => normalizedLanguage.startsWith(`${id.toLowerCase()}-`));
  const shortLabel = selected?.shortLabel ?? language.slice(0, 2).toUpperCase();

  const changeLanguage = async (id: string) => {
    if (!menu || pending.current) return;

    pending.current = true;
    try {
      const result = onChangeLanguage(id);
      const isDeferred = typeof result === "object";
      if (isDeferred) setIsPending(true);

      const accepted = isDeferred ? await result : result;
      if (accepted !== false) {
        setMenu((current) => current === menu ? null : current);
      }
    } catch {
      // The consumer reports persistence errors. Keep the selection available for retry.
    } finally {
      pending.current = false;
      setIsPending(false);
    }
  };

  return (
    <Wrapper>
      <Tooltip title={menuLabel}>
        <Button
          onClick={(event) => setMenu({ anchor: event.currentTarget })}
          aria-label={triggerLabel}
          aria-controls={menu ? menuId : undefined}
          aria-haspopup="menu"
          aria-expanded={Boolean(menu)}
          startIcon={<TranslateOutlinedIcon sx={{ fontSize: "1.75rem", color: "text.primary" }} />}
          sx={{
            color: "text.primary",
            textTransform: "uppercase",
            fontWeight: "bold",
            minWidth: 0,
            minHeight: { xs: 44, sm: 0 },
            borderRadius: 1,
            "@media (pointer: coarse)": { minHeight: 44 },
            px: 1,
          }}
        >
          {shortLabel}
        </Button>
      </Tooltip>
      <Menu
        anchorEl={menu?.anchor}
        open={Boolean(menu)}
        onClose={() => setMenu(null)}
        slotProps={{
          paper: { sx: { borderRadius: "12px" } },
          list: { id: menuId, "aria-label": menuLabel, "aria-busy": isPending || undefined },
        }}
      >
        {options.map(({ id, label }) => (
          <MenuItem
            key={id}
            onClick={() => { void changeLanguage(id); }}
            selected={selected?.id === id}
            aria-current={selected?.id === id || undefined}
            aria-disabled={isPending || undefined}
            sx={{ borderRadius: 1 }}
          >
            {label}
          </MenuItem>
        ))}
      </Menu>
    </Wrapper>
  );
}

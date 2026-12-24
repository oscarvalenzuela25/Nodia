import { useTheme } from "@mui/material/styles";
import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import EditorialColorSwatch from "../../../../components/EditorialColorSwatch";
import { nativeColor } from "../../domain/diagramColor";

export default function TableColorPicker({ color, disabled, commit }: {
  color: string;
  disabled: boolean;
  commit: (color: string) => boolean;
}) {
  const { t } = useTranslation("editor");
  const { palette } = useTheme();
  const swatch = nativeColor(color) ?? nativeColor(palette.primary.main) ?? "#000000";
  const inputRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    if (inputRef.current) inputRef.current.value = swatch;
  }, [swatch, color, disabled]);

  const commitSelection = useEffectEvent((input: HTMLInputElement) => {
    const next = nativeColor(input.value);
    if (next === swatch) return;
    if (disabled || !next || !commit(next)) input.value = swatch;
  });

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const accept = () => commitSelection(input);
    // Let the native swatch preview selections and commit once the picker closes.
    input.addEventListener("change", accept);
    return () => input.removeEventListener("change", accept);
  }, []);

  return <EditorialColorSwatch ref={inputRef} type="color" name="tableColor" defaultValue={swatch} disabled={disabled}
    aria-label={t("choose_color")} title={t("choose_color")} />;
}

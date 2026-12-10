import ArrowDownwardOutlined from "@mui/icons-material/ArrowDownwardOutlined";
import ArrowUpwardOutlined from "@mui/icons-material/ArrowUpwardOutlined";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import { Box, Button, IconButton, Stack, Typography } from "@mui/material";
import { useFieldArray } from "react-hook-form";
import type { Control } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { EcommerceField } from "./EcommerceField";
import type { ListingForm } from "./listingSchemas";
import { CardActions, SectionPanel } from "./styles";

export function ListingOptionFields({ control, disabled }: { control: Control<ListingForm>; disabled: boolean }) {
  const { t } = useTranslation("business");
  const options = useFieldArray({ control, name: "options" });
  return (
    <Stack spacing={1.5}>
      <Typography component="h4" variant="subtitle1" sx={{ fontWeight: 600 }}>{t("business:ecommerce.listing_options")}</Typography>
      {!options.fields.length && <Typography variant="body2" color="text.secondary">
        {t("business:ecommerce.listing_simple_help")}
      </Typography>}
      {options.fields.map((option, index) => (
        <OptionFields key={option.id + ":" + index} index={index} control={control} disabled={disabled}
          canMoveDown={index < options.fields.length - 1}
          move={to => options.move(index, to)} remove={() => options.remove(index)} />
      ))}
      <CardActions><Button type="button" variant="outlined" disabled={disabled || options.fields.length >= 3}
        onClick={() => options.append({
          ref: crypto.randomUUID(), name: "", values: [{ ref: crypto.randomUUID(), label: "" }],
        }, { shouldFocus: false })}>
        {t("business:ecommerce.listing_add_option")}
      </Button></CardActions>
    </Stack>
  );
}

function OptionFields({ index, control, disabled, canMoveDown, move, remove }: {
  index: number;
  control: Control<ListingForm>;
  disabled: boolean;
  canMoveDown: boolean;
  move: (to: number) => void;
  remove: () => void;
}) {
  const { t } = useTranslation("business");
  const values = useFieldArray({ control, name: `options.${index}.values` });
  const optionLabel = t("business:ecommerce.listing_option_number", { position: index + 1 });
  return (
    <SectionPanel variant="outlined" role="group" aria-label={optionLabel}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
        <Typography component="h5" variant="subtitle2" sx={{ flexGrow: 1 }}>{optionLabel}</Typography>
        <OrderActions label={optionLabel} disabled={disabled} canMoveUp={index > 0} canMoveDown={canMoveDown}
          up={() => move(index - 1)} down={() => move(index + 1)} remove={remove} />
      </Stack>
      <EcommerceField control={control} name={`options.${index}.name`} label={t("business:ecommerce.listing_option_name")}
        disabled={disabled} required />
      {values.fields.map((value, valueIndex) => {
        const label = t("business:ecommerce.listing_value_number", { position: valueIndex + 1 });
        return (
          <Stack key={value.id} direction={{ xs: "column", sm: "row" }} spacing={0.5} useFlexGap
            sx={{ alignItems: { sm: "center" }, flexWrap: "wrap" }}>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <EcommerceField control={control} name={`options.${index}.values.${valueIndex}.label`}
                label={label} disabled={disabled} required />
            </Box>
            <OrderActions label={label} disabled={disabled} canMoveUp={valueIndex > 0}
              canMoveDown={valueIndex < values.fields.length - 1} canRemove={values.fields.length > 1}
              up={() => values.move(valueIndex, valueIndex - 1)} down={() => values.move(valueIndex, valueIndex + 1)}
              remove={() => values.remove(valueIndex)} />
          </Stack>
        );
      })}
      <CardActions><Button type="button" variant="outlined" disabled={disabled || values.fields.length >= 100}
        onClick={() => values.append({ ref: crypto.randomUUID(), label: "" }, { shouldFocus: false })}>
        {t("business:ecommerce.listing_add_option_value")}
      </Button></CardActions>
    </SectionPanel>
  );
}

export function OrderActions({ label, disabled, canMoveUp, canMoveDown, canRemove = true, up, down, remove }: {
  label: string;
  disabled: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  canRemove?: boolean;
  up: () => void;
  down: () => void;
  remove: () => void;
}) {
  const { t } = useTranslation("business");
  const target = { width: 44, height: 44 };
  return (
    <Stack direction="row">
      <IconButton type="button" disabled={disabled || !canMoveUp} onClick={up}
        aria-label={t("business:ecommerce.listing_move_up", { label })} sx={target}>
        <ArrowUpwardOutlined fontSize="small" />
      </IconButton>
      <IconButton type="button" disabled={disabled || !canMoveDown} onClick={down}
        aria-label={t("business:ecommerce.listing_move_down", { label })} sx={target}>
        <ArrowDownwardOutlined fontSize="small" />
      </IconButton>
      <IconButton type="button" disabled={disabled || !canRemove} onClick={remove}
        aria-label={t("business:ecommerce.listing_remove", { label })} sx={target}>
        <CloseOutlined fontSize="small" />
      </IconButton>
    </Stack>
  );
}

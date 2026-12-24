import TextField, { type OutlinedTextFieldProps } from "@mui/material/TextField";
import { alpha, styled } from "@mui/material/styles";
import { mergeSlotProps } from "@mui/material/utils";

const Field = styled(TextField)(({ theme }) => ({
  minInlineSize: 0,
  "--field-inset": `var(--field-compact-inset, ${theme.spacing(1.5)})`,
  "& .MuiOutlinedInput-root": {
    minBlockSize: "var(--field-min-height, 44px)",
    borderRadius: "0.15rem",
    backgroundColor: theme.palette.background.paper,
    "& .MuiOutlinedInput-notchedOutline": {
      borderColor: alpha(theme.palette.text.primary, 0.43),
      paddingInline: "calc(var(--field-inset) - 5px)",
    },
    "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: theme.palette.text.primary },
    "&.Mui-focused": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
    "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderWidth: 1, borderColor: theme.palette.primary.main },
    "&.Mui-error .MuiOutlinedInput-notchedOutline": { borderColor: "var(--field-error)" },
    "&.Mui-disabled .MuiOutlinedInput-notchedOutline": { borderColor: theme.palette.divider },
    "&.MuiInputBase-readOnly": { backgroundColor: theme.palette.action.hover },
  },
  "& .MuiOutlinedInput-input": { paddingInline: "var(--field-inset)" },
  "& .MuiSelect-select.MuiOutlinedInput-input": {
    paddingInlineEnd: "calc(var(--field-inset) + 24px)",
    whiteSpace: "normal",
    overflowWrap: "anywhere",
  },
  "& .MuiSelect-icon": {
    fontSize: "1.25rem",
    insetInlineEnd: "calc(var(--field-inset) - 2px)",
    top: "calc(50% - 10px)",
  },
  "& .MuiOutlinedInput-root.MuiInputBase-adornedStart, & .MuiOutlinedInput-root.MuiInputBase-multiline": {
    paddingInlineStart: "var(--field-inset)",
    "& .MuiOutlinedInput-input": { paddingInlineStart: 0 },
  },
  "& .MuiOutlinedInput-root.MuiInputBase-adornedEnd, & .MuiOutlinedInput-root.MuiInputBase-multiline": {
    paddingInlineEnd: "var(--field-inset)",
    "& .MuiOutlinedInput-input": { paddingInlineEnd: 0 },
  },
  "& .MuiInputAdornment-positionStart": { marginInlineEnd: theme.spacing(1) },
  "& .MuiInputAdornment-positionEnd": { marginInlineStart: theme.spacing(1) },
  "& .MuiInputLabel-outlined.MuiInputLabel-shrink": { left: "calc(var(--field-inset) - 14px)" },
  "& .MuiFormHelperText-root": { marginInline: "var(--field-inset)", lineHeight: 1.4, overflowWrap: "anywhere" },
  "--field-error": theme.palette.mode === "dark" ? theme.palette.error.light : theme.palette.error.dark,
  "& .MuiInputLabel-root.Mui-error, & .MuiFormHelperText-root.Mui-error": { color: "var(--field-error)" },
  "@media (prefers-reduced-motion: reduce)": { "& .MuiInputLabel-root": { transition: "none" } },
}));

export default function EditorialTextField({ slotProps, ...props }: Omit<OutlinedTextFieldProps, "variant">) {
  return (
    <Field variant="outlined" {...props} slotProps={{
      ...slotProps,
      inputLabel: mergeSlotProps(slotProps?.inputLabel, { shrink: true }),
    }} />
  );
}

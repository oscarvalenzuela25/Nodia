import type { ReactNode } from "react";

export type SelectSingleOption = {
  value: string;
  label: string;
  category?: string;
};

export type SelectSingleInputProps = {
  id?: string;
  label?: string;
  labelAdornment?: ReactNode;
  controlAdornment?: ReactNode;
  options: (SelectSingleOption | string)[];
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  autoFocusSearch?: boolean;
  disabled?: boolean;
  onSearchChange?: (value: string) => void;
  onLoadMore?: () => void;
  hasMore?: boolean;
  loadingOptions?: boolean;
  searchWhileLoading?: boolean;
  emptyOptionsContent?: ReactNode;
  required?: boolean;
  error?: boolean;
  helperText?: string;
  fullWidth?: boolean;
  clearable?: boolean;
  fullSizeClear?: boolean;
  "data-testid"?: string;
  dataTestId?: string;
};

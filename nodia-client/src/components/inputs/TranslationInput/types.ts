export type LanguageOption = {
  code: string;
  label: string;
  flag?: string;
};

type TranslationInputBaseProps = {
  id?: string;
  name?: string;
  label?: string;
  placeholder?: string;
  translations: Record<string, string>;
  onChangeTranslations: (translations: Record<string, string>) => void;
  languages?: LanguageOption[];
  required?: boolean;
  disabled?: boolean;
  keyReadOnly?: boolean;
  error?: boolean;
  helperText?: string;
  keyHelperText?: string;
  fullWidth?: boolean;
  autoFocus?: boolean;
  sectionTitle?: string;
  sectionSubtitle?: string;
  defaultExpanded?: boolean;
  multiline?: boolean;
};

export type TranslationInputProps = TranslationInputBaseProps & (
  | { translationsOnly?: false; value: string; onChangeKey: (keyValue: string) => void }
  | { translationsOnly: true; value?: never; onChangeKey?: never }
);

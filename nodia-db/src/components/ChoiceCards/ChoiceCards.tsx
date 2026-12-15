import { useId, type ReactNode } from "react";
import CheckCircleOutlined from "@mui/icons-material/CheckCircleOutlined";
import RadioButtonUncheckedOutlined from "@mui/icons-material/RadioButtonUncheckedOutlined";
import { Card, CardGrid, CardIcon, CardLabel, CheckedIcon, Fieldset, Legend, RadioInput } from "./styles";

interface Choice<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  description?: string;
  disabled?: boolean;
}

interface ChoiceCardsProps<T extends string> {
  name: string;
  legend: string;
  value: T;
  options: readonly Choice<T>[];
  onChange: (value: T) => void;
  onBlur?: () => void;
  disabled?: boolean;
  layout?: "tiles" | "rows";
}

export default function ChoiceCards<T extends string>({
  name, legend, value, options, onChange, onBlur, disabled, layout = "tiles",
}: ChoiceCardsProps<T>) {
  const id = useId();
  return (
    <Fieldset disabled={disabled}>
      <Legend>{legend}</Legend>
      <CardGrid data-layout={layout}>
        {options.map((option) => {
          const key = id + "-" + option.value;
          const selected = option.value === value;
          return (
            <Card key={option.value} htmlFor={key} data-selected={selected} data-disabled={disabled || option.disabled}>
              <RadioInput id={key} type="radio" name={name} value={option.value} checked={selected}
                disabled={option.disabled} aria-labelledby={key + "-label"}
                aria-describedby={option.description ? key + "-description" : undefined}
                onBlur={onBlur} onChange={() => onChange(option.value)} />
              {option.icon && <CardIcon aria-hidden>{option.icon}</CardIcon>}
              <CardLabel>
                <span id={key + "-label"}>{option.label}</span>
                {option.description && <span className="choice-description" id={key + "-description"}>{option.description}</span>}
              </CardLabel>
              <CheckedIcon aria-hidden>{selected ? <CheckCircleOutlined /> : <RadioButtonUncheckedOutlined />}</CheckedIcon>
            </Card>
          );
        })}
      </CardGrid>
    </Fieldset>
  );
}

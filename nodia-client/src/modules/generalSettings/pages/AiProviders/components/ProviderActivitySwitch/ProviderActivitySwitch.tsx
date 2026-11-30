import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import { notifyHttpError } from "../../../../../../config/httpFeedback";
import { StatusLabel, StyledSwitch, SwitchWrapper } from "./styles";

interface Props {
  providerName: string;
  active: boolean;
  disabled: boolean;
  onChange: (active: boolean) => Promise<unknown>;
}

const ProviderActivitySwitch = ({ providerName, active, disabled, onChange }: Props) => {
  const { t } = useTranslation("ai_providers");
  const saving = useRef(false);

  const changeActivity = async (nextActive: boolean) => {
    if (disabled || saving.current || nextActive === active) return;
    saving.current = true;
    try {
      await onChange(nextActive);
      sileo.success({ title: t(nextActive ? "activity.enabled" : "activity.disabled") });
    } catch (error) {
      notifyHttpError(error);
    } finally {
      saving.current = false;
    }
  };

  return (
    <SwitchWrapper
      control={
        <StyledSwitch
          size="small"
          color="success"
          checked={active}
          disabled={disabled}
          onChange={(_event, checked) => void changeActivity(checked)}
          slotProps={{ input: { "aria-label": t("activity.label", { name: providerName }) } }}
        />
      }
      label={<StatusLabel aria-hidden="true">{t(active ? "activity.active" : "activity.inactive")}</StatusLabel>}
      labelPlacement="start"
      onClick={(event) => event.stopPropagation()}
    />
  );
};

export default ProviderActivitySwitch;

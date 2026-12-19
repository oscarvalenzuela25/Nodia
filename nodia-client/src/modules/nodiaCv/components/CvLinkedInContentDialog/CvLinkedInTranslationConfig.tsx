import { useState } from "react";
import { Alert, Button, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../components/BaseModal";
import { getHttpErrorMessage } from "../../../../config/httpFeedback";
import type { NodiaAiSelection } from "../../../nodiaAi/infrastructure/types";
import { sameCvSelection } from "../../infrastructure/generationSchema";
import { useCvCatalog, useCvEligibility } from "../../infrastructure/generations";
import type { CvContentLanguage } from "../../infrastructure/profileSchema";
import CvModelSelector from "../CvModelSelector";

type Props = {
  initial: NodiaAiSelection | null;
  language: CvContentLanguage;
  replace: boolean;
  disabled: boolean;
  onClose: () => void;
  onStart: (selection: NodiaAiSelection) => void;
};

const action = { minHeight: 44, width: { xs: "100%", sm: "auto" } } as const;

export default function CvLinkedInTranslationConfig({ initial, language, replace, disabled, onClose, onStart }: Props) {
  const { t } = useTranslation("nodiaCv");
  const [selection, setSelection] = useState(initial);
  const [candidate, setCandidate] = useState<NodiaAiSelection | null>(null);
  const [dirty, setDirty] = useState(false);
  const catalog = useCvCatalog(true);
  const eligibility = useCvEligibility(dirty ? candidate : selection, true);
  const connections = catalog.data?.pages.flatMap(page => page.items) ?? [];
  const activeConnection = connections.some(connection => connection.connection_id === selection?.connection_id && connection.is_active);
  const ready = selection && !disabled && !dirty && activeConnection && !catalog.isFetching && !catalog.isError
    && !eligibility.isFetching && !eligibility.isError && eligibility.data?.eligible
    && sameCvSelection(selection, eligibility.data.selection);
  return <BaseModal open size="md" title={t("linkedin_translation.configure")} onClose={onClose}
    actions={<>
      <Button type="button" variant="outlined" onClick={onClose} sx={action}>{t("core:cancel")}</Button>
      <Button type="button" variant="contained" disabled={!ready} sx={action}
        onClick={() => { if (ready) onStart(selection); }}>
        {t(replace ? "linkedin_translation.replace" : "linkedin_translation.start")}
      </Button>
    </>}>
    <Stack spacing={2}>
      <Typography>{t("linkedin_translation.configuration_hint")}</Typography>
      {replace && <Alert severity="warning">
        <Typography component="strong" sx={{ fontWeight: 650 }}>
          {t("linkedin_translation.replace_title", { language: t(`document_language.${language}`) })}
        </Typography>
        <Typography variant="body2">{t("linkedin_translation.replace_message")}</Typography>
      </Alert>}
      <CvModelSelector connections={connections} selection={selection}
        onSelectionChange={setCandidate} onDirtyChange={setDirty} onApply={setSelection}
        eligibility={eligibility.data ?? null} eligibilityBusy={eligibility.isFetching}
        eligibilityError={eligibility.error ? getHttpErrorMessage(eligibility.error) : null}
        onRetryEligibility={() => { void eligibility.refetch(); }}
        isLoading={catalog.isLoading} isFetching={catalog.isFetching} isSaving={false} readOnly={false}
        error={catalog.error ? getHttpErrorMessage(catalog.error) : null}
        onRetry={() => { void catalog.refetch(); }} hasMore={catalog.hasNextPage}
        onLoadMore={() => { if (!catalog.isFetching) void catalog.fetchNextPage(); }} />
    </Stack>
  </BaseModal>;
}

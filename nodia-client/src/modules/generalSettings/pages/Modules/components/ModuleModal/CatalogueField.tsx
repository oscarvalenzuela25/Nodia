import { Alert, Box, Button } from "@mui/material";
import { visuallyHidden } from "@mui/utils";
import { useEffect, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import SelectSingleInput from "../../../../../../components/inputs/SelectSingleInput";
import type { SelectSingleInputProps } from "../../../../../../components/inputs/SelectSingleInput/types";
import { restoreEditorFocus } from "./useEditorSubmission";

interface CatalogueFieldProps extends SelectSingleInputProps {
  catalogue: {
    isError: boolean;
    isLoading: boolean;
    refetch: () => Promise<unknown>;
  };
  messages: { loading: string; error: string; retry: string };
}

export default function CatalogueField({ catalogue, messages, helperText, disabled, ...props }: CatalogueFieldProps) {
  const { t } = useTranslation("core");
  const fieldId = useId();
  const retryButton = useRef<HTMLButtonElement>(null);
  const retryDocument = useRef<Document | null>(null);
  const { isError, isLoading, refetch } = catalogue;

  useEffect(() => {
    const document = retryDocument.current;
    if (!document || isLoading || disabled) return;
    retryDocument.current = null;
    restoreEditorFocus(isError ? retryButton.current : document.getElementById(fieldId));
  }, [disabled, fieldId, isError, isLoading]);

  return (
    <Box sx={{ display: "grid", gap: 1, minWidth: 0 }}>
      <SelectSingleInput
        {...props}
        id={fieldId}
        disabled={disabled || isError || isLoading}
        helperText={isLoading ? messages.loading : helperText}
        loadingOptions={isLoading}
      />
      <Box component="span" role="status" sx={visuallyHidden}>{isLoading ? messages.loading : ""}</Box>
      {isError && (
        <Alert severity="error" sx={{ "& .MuiAlert-message": { minWidth: 0 } }}>
          <div>{messages.error}</div>
          <Button
            ref={retryButton}
            size="small"
            aria-label={messages.retry}
            disabled={disabled || isLoading}
            onClick={(event) => {
              const document = event.currentTarget.ownerDocument;
              if (document.activeElement === event.currentTarget) retryDocument.current = document;
              void refetch();
            }}
            sx={{ minHeight: 44 }}
          >
            {t("core:retry")}
          </Button>
        </Alert>
      )}
    </Box>
  );
}

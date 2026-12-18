import { LinearProgress } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../components/BaseModal";
import QueryErrorAlert from "../../../../components/QueryErrorAlert";
import type { CvLinkedInContentDialogProps } from "./CvLinkedInContentDialog";

export default function CvLinkedInContentEntry({ profile, demo, onClose }: CvLinkedInContentDialogProps) {
  const { t } = useTranslation("nodiaCv");
  const code = useQuery({
    queryKey: ["nodia-cv-linkedin-editor-code"],
    queryFn: async ({ signal }) => {
      const editor = await import("./index");
      signal.throwIfAborted();
      return editor;
    },
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    networkMode: "always",
  });
  if (code.data) {
    const Editor = code.data.default;
    return <Editor profile={profile} demo={demo} onClose={onClose} />;
  }
  return <BaseModal open title={t("linkedin.title")} subtitle={profile.profile_name} onClose={onClose}>
    {code.isError
      ? <QueryErrorAlert isError isFetching={code.isFetching} onRetry={code.refetch} retryVariant="outlined" />
      : <LinearProgress aria-label={t("linkedin.loading")} />}
  </BaseModal>;
}

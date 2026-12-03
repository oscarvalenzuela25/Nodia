import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { sileo } from "sileo";
import { getServerErrorCode } from "../../../../../config/axiosInstance";
import { notifyHttpError } from "../../../../../config/httpFeedback";
import {
  productDetailRecoveryKey,
  readProductDetailRecovery,
  writeProductDetailRecovery,
} from "../../../../../config/productDetailRecoveryStorage";
import useAuthStore, { hasValidatedSession } from "../../../../../store/authStore";
import i18n from "../../../../../translate";
import { businessKeys, productKeys, productLogKeys } from "../../../infrastructure/queryKeys";
import {
  definitiveDetailFailure,
  DetailImageNotReady,
  stageDetailGallery,
  type DetailImageEntry,
  type DetailUploadAttempts,
} from "./detailGalleryUploads";
import {
  detailCommandSchema,
  isProductDetailUnavailable,
  putProductDetail,
  recoverProductDetail,
  type ProductDetailChanges,
  type ProductDetailCommand,
} from "./services";
import { productDetailKey, type ProductDetailScope } from "./useServices";

export type ProductDetailSaveInput = {
  expected_version: number;
  expected_publication_version?: number;
  changes: ProductDetailChanges;
  imageEntries?: readonly DetailImageEntry[];
};

type Issue = "conflict" | "uncertain" | "denied" | "error" | null;
type Action = { kind: "save"; input: ProductDetailSaveInput } | { kind: "recover" } | { kind: "retry" };
class DetailScopeExpired extends Error {}
class DetailCommitUnconfirmed extends Error {}

function isVersionConflict(error: unknown) {
  if (!isAxiosError(error) || error.response?.status !== 409) return false;
  const key = getServerErrorCode(error) ?? error.response.data?.message;
  return key === "product:version_conflict" || key === "product:price_update_target_conflict";
}

export function useProductDetailSave(scope: ProductDetailScope) {
  const { actorId, sessionVersion, businessId, productId } = scope;
  const journalKey = productDetailRecoveryKey(actorId, businessId, productId);
  const client = useQueryClient();
  const [initialJournal] = useState(() => detailCommandSchema.safeParse(readProductDetailRecovery(journalKey)).data);
  const commandRef = useRef<ProductDetailCommand | undefined>(initialJournal);
  const attempts = useRef<DetailUploadAttempts>(new Map());
  const [pendingRecovery, setPendingRecovery] = useState(Boolean(initialJournal));
  const [issue, setIssue] = useState<Issue>(initialJournal ? "uncertain" : null);
  const locked = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const isCurrent = () => {
    const auth = useAuthStore.getState();
    return mounted.current && hasValidatedSession(auth) &&
      auth.user?.id === actorId && auth.sessionVersion === sessionVersion;
  };
  const ensureCurrent = () => {
    if (!isCurrent()) throw new DetailScopeExpired();
  };
  const setJournal = (command?: ProductDetailCommand) => {
    commandRef.current = command;
    writeProductDetailRecovery(journalKey, command ?? null);
    setPendingRecovery(Boolean(command));
  };

  const mutation = useMutation({
    gcTime: 0,
    networkMode: "always",
    retry: false,
    meta: { errorNotification: "handled-locally" },
    mutationFn: async (action: Action) => {
      ensureCurrent();
      if (action.kind === "save") {
        if (commandRef.current) throw new DetailCommitUnconfirmed();
        const { imageEntries, expected_version, expected_publication_version, changes } = action.input;
        const image_ids = imageEntries && await stageDetailGallery(
          businessId, productId, expected_version, imageEntries, attempts.current, ensureCurrent,
        );
        ensureCurrent();
        const command = detailCommandSchema.parse({
          request_key: crypto.randomUUID(),
          expected_version,
          expected_publication_version,
          changes,
          image_ids,
        });
        setJournal(command);
        await putProductDetail(businessId, productId, command);
        return;
      }
      const command = commandRef.current;
      if (!command) throw new DetailScopeExpired();
      if (action.kind === "retry") {
        await putProductDetail(businessId, productId, command);
        return;
      }
      const receipt = await recoverProductDetail(businessId, productId, command.request_key);
      if (receipt.status === "unconfirmed") throw new DetailCommitUnconfirmed();
    },
    onSuccess: async () => {
      if (!isCurrent()) return;
      setJournal();
      attempts.current.clear();
      setIssue(null);
      await Promise.all([
        client.invalidateQueries({ queryKey: productKeys.all }),
        client.invalidateQueries({ queryKey: businessKeys.all }),
        client.invalidateQueries({ queryKey: productLogKeys.all }),
      ]);
      if (isCurrent()) sileo.success({ title: i18n.t("business:product_updated_success") });
    },
    onError: async (error) => {
      if (!isCurrent() || error instanceof DetailScopeExpired) return;
      if (isProductDetailUnavailable(error)) {
        setJournal();
        attempts.current.clear();
        setIssue("denied");
        const key = productDetailKey(scope);
        await client.cancelQueries({ queryKey: key, exact: true });
        if (isCurrent()) client.setQueryData(key, { kind: "unavailable" });
        return;
      }
      if (commandRef.current && !definitiveDetailFailure(error)) {
        setIssue("uncertain");
        sileo.error({ title: i18n.t("product:detail.save_unconfirmed") });
        return;
      }
      setJournal();
      setIssue(isVersionConflict(error) ? "conflict" : "error");
      if (error instanceof DetailImageNotReady) {
        sileo.error({ title: i18n.t("product:detail.gallery_not_ready") });
      } else {
        notifyHttpError(error);
      }
    },
  });

  async function execute(action: Action) {
    if (locked.current) throw new DetailScopeExpired();
    locked.current = true;
    try {
      await mutation.mutateAsync(action);
      ensureCurrent();
    } finally {
      locked.current = false;
      mutation.reset();
    }
  }

  return {
    save: (input: ProductDetailSaveInput) => execute({ kind: "save", input }),
    recover: () => execute({ kind: "recover" }),
    retryPendingCommit: () => execute({ kind: "retry" }),
    resetIssue: () => { if (!commandRef.current) setIssue(null); },
    discardDraft: () => {
      attempts.current.clear();
      if (!commandRef.current) setIssue(null);
    },
    isPending: mutation.isPending,
    issue,
    pendingRecovery,
  };
}

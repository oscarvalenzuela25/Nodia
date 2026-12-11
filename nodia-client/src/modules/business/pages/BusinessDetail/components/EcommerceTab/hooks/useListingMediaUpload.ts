import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isCancel } from "axios";
import { useLayoutEffect, useRef, useState } from "react";
import { sileo } from "sileo";
import { getHttpErrorMessage, notifyHttpError } from "../../../../../../../config/httpFeedback";
import i18n from "../../../../../../../translate";
import { maxImageBytes, mediaMime } from "../editorialSchemas";
import type { MediaSource, MediaUpload } from "../editorialSchemas";
import { getMediaUpload, reserveMediaCommand, uploadListingFile } from "../infrastructure/editorialServices";
import type { ListingScope } from "../infrastructure/editorialServices";
import { isEcommerceAccessError } from "../infrastructure/services";
import { editorialKeys, useMediaUploadStatus } from "../infrastructure/useEditorialServices";
import { assertEcommerceSession, ecommerceKeys, ownsEcommerceSession, useActiveEcommerce } from "../infrastructure/useServices";
import { useEcommerceWrite } from "./useEcommerceWrite";

type Transfer = { uploadId: string; file: File; recover: boolean };

export function useListingMediaUpload(scope: ListingScope, version: string, disabled: boolean, watching: boolean) {
  const client = useQueryClient();
  const active = useActiveEcommerce(scope);
  const mounted = useRef(false);
  const locked = useRef(false);
  const waitingFile = useRef<File | undefined>(undefined);
  const [retry, setRetry] = useState<Transfer>();
  const [watchId, setWatchId] = useState("");
  const [failure, setFailure] = useState<unknown>();
  const [fileError, setFileError] = useState<string>();
  const reservation = useEcommerceWrite<MediaUpload>(scope, "business:ecommerce.media_reserved");
  const status = useMediaUploadStatus(scope, watchId, watching);
  const transfer = useMutation({
    retry: false,
    mutationFn: async ({ uploadId, file, recover }: Transfer) => {
      assertEcommerceSession(scope);
      if (recover) {
        const current = await getMediaUpload(scope, uploadId);
        if (current.state !== "pending" || !mounted.current) return current;
        assertEcommerceSession(scope);
      }
      return uploadListingFile(scope, uploadId, file);
    },
  });

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const blocked = disabled || !active || reservation.disabled || isEcommerceAccessError(failure);

  const observe = async (upload: MediaUpload) => {
    const queryKey = editorialKeys.upload(scope, upload.uploadId);
    await client.cancelQueries({ queryKey, exact: true });
    if (!mounted.current || !ownsEcommerceSession(scope)) return;
    client.setQueryData(queryKey, upload);
    setWatchId(upload.uploadId);
    void client.invalidateQueries({ queryKey: editorialKeys.media(scope), exact: true });
  };

  const send = async (intent: Transfer) => {
    setFailure(undefined);
    try {
      const upload = await transfer.mutateAsync(intent);
      if (!mounted.current || !ownsEcommerceSession(scope)) return;
      setRetry(undefined);
      await observe(upload);
      if (mounted.current && ownsEcommerceSession(scope) && (upload.state === "uploaded" || upload.state === "ready")) {
        sileo.success({ title: i18n.t("business:ecommerce.media_received") });
      }
    } catch (error) {
      if (!mounted.current || !ownsEcommerceSession(scope) || isCancel(error)) return;
      setRetry({ ...intent, recover: true });
      setFailure(error);
      setWatchId(intent.uploadId);
      if (isEcommerceAccessError(error)) {
        void client.invalidateQueries({ queryKey: ecommerceKeys.detail(scope), exact: true });
      }
      notifyHttpError(error);
    }
  };

  const run = async <T>(execute: () => Promise<T>) => {
    if (blocked || locked.current) return;
    locked.current = true;
    try {
      return await execute();
    } finally {
      locked.current = false;
    }
  };

  const create = async (source: MediaSource, file?: File) => {
    waitingFile.current = file;
    setFailure(undefined);
    const result = await reservation.save(reserveMediaCommand(scope, version, source));
    if (!result) return;
    waitingFile.current = undefined;
    if (file && result.state === "pending") {
      await send({ uploadId: result.uploadId, file, recover: false });
    } else {
      await observe(result);
    }
    return result;
  };

  const file = (value: File, uploadId?: string) => run(async () => {
    const mime = mediaMime.safeParse(value.type);
    if (!mime.success || value.size < 1 || value.size > maxImageBytes) {
      setFileError(i18n.t("business:ecommerce.media_invalid"));
      return;
    }
    setFileError(undefined);
    if (uploadId) await send({ uploadId, file: value, recover: true });
    else await create({ kind: "upload", mimeType: mime.data, byteSize: value.size }, value);
  });

  const retryUpload = () => run(async () => {
    if (reservation.uncertain) {
      const result = await reservation.retry();
      if (!result) return;
      const file = waitingFile.current;
      waitingFile.current = undefined;
      if (file && result.state === "pending") {
        await send({ uploadId: result.uploadId, file, recover: true });
      } else {
        await observe(result);
      }
      return result;
    } else if (retry) {
      await send(retry);
    }
  });

  return {
    file,
    productImage: (imageId: string) => run(() => create({ kind: "productImage", imageId })),
    retry: retryUpload,
    canRetry: reservation.uncertain || Boolean(retry),
    uncertain: reservation.uncertain,
    pending: reservation.pending || transfer.isPending,
    disabled: blocked,
    message: failure ? getHttpErrorMessage(failure) : reservation.message ?? fileError,
    status,
    watchId,
    watch: (id: string) => {
      if (id === watchId) void status.refetch();
      else setWatchId(id);
    },
  };
}

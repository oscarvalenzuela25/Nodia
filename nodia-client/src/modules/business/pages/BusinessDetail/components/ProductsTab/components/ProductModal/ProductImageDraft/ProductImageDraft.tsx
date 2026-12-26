import { useEffect, useId, useRef, useState } from "react";
import { Alert, Box, Button, ButtonBase, Tooltip, Typography, useTheme } from "@mui/material";
import AddPhotoAlternateOutlinedIcon from "@mui/icons-material/AddPhotoAlternateOutlined";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import { Skeleton } from "boneyard-js/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import { mainInstance } from "../../../../../../../../../config/api";
import { apiPath } from "../../../../../../../../../config/apiPath";
import { notifyHttpError } from "../../../../../../../../../config/httpFeedback";
import { canUseDemoMarketData } from "../../../../../../../../../demo/demoQuerySync";
import { prepareDemoProductImage, readProductImageDimensions, type DemoProductImage } from "../../../../../../../infrastructure/demoProductImage";
import type { ProductImageChange } from "../hooks/useDeferredProductSave";
import { ImageArea, ImagePicker, RemoveImageButton } from "./styles";

type ImageMetadata = { url: string };
export type ProductPhotoDraft = ProductImageChange & { prepared?: DemoProductImage };
interface Props {
  businessId: string;
  productId?: string;
  value: ProductPhotoDraft;
  onChange: (value: ProductPhotoDraft) => void;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
  variant?: "form" | "viewer";
  readLocal?: (businessId: string, productId: string, signal: AbortSignal) => Promise<Blob | null>;
  readOnly?: boolean;
}

export default function ProductImageDraft({ businessId, productId, value, onChange, disabled = false, onBusyChange, variant = "form", readLocal, readOnly = false }: Props) {
  const { t } = useTranslation("business");
  const editorial = Boolean(useTheme().editorial);
  const staticMedia = readOnly || (editorial && variant === "viewer");
  const input = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const previewImage = useRef<HTMLImageElement>(null);
  const [failedSource, setFailedSource] = useState<string | Blob | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [invalidSelection, setInvalidSelection] = useState(false);
  const selection = useRef<File | null>(null);
  useEffect(() => () => { selection.current = null; }, []);
  const url = apiPath(`/businesses/${encodeURIComponent(businessId)}/products/${encodeURIComponent(productId ?? "")}/image`);
  const image = useQuery({
    queryKey: readLocal ? ["demo", "product-image", businessId, productId] : ["product-image", businessId, productId, url],
    enabled: Boolean(productId) && (!readOnly || value.kind === "keep") && (!readLocal || canUseDemoMarketData()), retry: false,
    queryFn: async ({ signal }) => readLocal ? readLocal(businessId, productId!, signal) :
      (await mainInstance.get<ImageMetadata | null>(url)).data,
    ...(readLocal && { networkMode: "always" as const, meta: { errorNotification: "handled-locally" } }),
  });
  useEffect(() => {
    if (!image.error) return;
    if (readLocal) sileo.error({ title: t("pos.image_error") });
    else notifyHttpError(image.error);
  }, [image.error, readLocal, t]);
  useEffect(() => { onBusyChange?.(image.isFetching || preparing); }, [image.isFetching, onBusyChange, preparing]);
  const file = value.kind === "replace" ? value.prepared?.blob ?? value.file : null;
  const stored = value.kind === "keep" ? image.data : null;
  const source = file ?? (stored instanceof Blob ? stored : stored?.url);
  const hasImage = Boolean(source);
  const showImage = hasImage && source !== failedSource;
  useEffect(() => {
    if (!(source instanceof Blob) || !showImage || !previewImage.current) return;
    const objectUrl = URL.createObjectURL(source);
    previewImage.current.src = objectUrl;
    return () => URL.revokeObjectURL(objectUrl);
  }, [source, showImage]);
  const busy = disabled || image.isFetching || preparing;

  const selectFile = async (file: File) => {
    setInvalidSelection(false);
    if (!readLocal && !editorial) {
      setFailedSource(null);
      onChange({ kind: "replace", file });
      return;
    }
    selection.current = file;
    setPreparing(true);
    try {
      let prepared: DemoProductImage | undefined;
      if (readLocal) prepared = await prepareDemoProductImage(file);
      else {
        await readProductImageDimensions(file);
        const bitmap = await createImageBitmap(file);
        bitmap.close();
      }
      if (selection.current !== file || (readLocal && !canUseDemoMarketData())) return;
      setFailedSource(null);
      onChange({ kind: "replace", file, prepared });
    } catch {
      if (selection.current !== file || (readLocal && !canUseDemoMarketData())) return;
      setInvalidSelection(true);
      sileo.error({ title: t("product:image_invalid") });
    } finally {
      if (selection.current === file) {
        selection.current = null;
        setPreparing(false);
      }
    }
  };

  const media = showImage
    ? <img ref={previewImage} src={typeof source === "string" ? source : undefined} alt={t("pos.product_image")} onError={() => setFailedSource(source ?? null)} />
    : <Box sx={{ display: "grid", justifyItems: "center", gap: 1, minWidth: 0, px: 2, textAlign: "center", overflowWrap: "anywhere" }}>
        <AddPhotoAlternateOutlinedIcon sx={{ fontSize: 36 }} />
        <Typography>{t(staticMedia ? "pos.no_image" : "pos.image_choose")}</Typography>
      </Box>;
  return <Box sx={{ display: "grid", gap: 1, minWidth: 0 }}>
    {!readOnly && (!editorial || variant !== "viewer") && <Typography variant="body2" sx={{ fontWeight: 600 }}>{t("pos.product_image")}</Typography>}
    <ImageArea>
      {!readOnly && <input id={inputId} ref={input} type="file" hidden accept="image/jpeg,image/png,image/webp"
        aria-label={t("pos.image_choose")} disabled={busy}
        onChange={(event) => {
          const selected = event.target.files?.[0];
          if (selected) void selectFile(selected);
          event.target.value = "";
        }} />}
      <Skeleton loading={image.isLoading && value.kind === "keep"}>
        <ImagePicker previewVariant={variant} readOnlyPreview={staticMedia}>
          {staticMedia ? media : <ButtonBase component="label" htmlFor={busy ? undefined : inputId} disabled={busy}
            aria-label={t(hasImage ? "pos.image_change" : "pos.image_choose")}
            sx={{ width: "100%", height: "100%", display: "grid", placeItems: "center", borderRadius: "inherit" }}>
            {media}
          </ButtonBase>}
        </ImagePicker>
      </Skeleton>
      {!readOnly && hasImage && <Tooltip title={t("pos.image_remove")}><Box component="span" sx={{ position: "absolute", top: 1, right: 1, display: "block" }}><RemoveImageButton aria-label={t("pos.image_remove")} disabled={busy}
        onClick={() => { setInvalidSelection(false); onChange({ kind: productId ? "remove" : "keep" }); }}><CloseOutlinedIcon fontSize="small" /></RemoveImageButton></Box></Tooltip>}
    </ImageArea>
    {!readOnly && variant === "viewer" && <Button disabled={busy} variant="outlined" sx={{ minHeight: { xs: 44, sm: editorial ? 44 : "auto" }, whiteSpace: "normal", justifySelf: { xs: "stretch", sm: editorial ? "start" : "stretch" } }} onClick={() => input.current?.click()}>{t(hasImage ? "pos.image_change" : "pos.image_choose")}</Button>}
    {(!readOnly || value.kind === "remove") && <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{t(value.kind === "remove" ? "pos.image_remove_on_save" : variant === "viewer" ? "pos.image_viewer_save_help" : "pos.image_save_help")}</Typography>}
    {invalidSelection && <Alert severity="error">{t("product:image_invalid")}</Alert>}
    {(image.isError || Boolean(source && source === failedSource)) && <Alert severity="error" action={<Button disabled={busy} onClick={() => { setFailedSource(null); if (productId && !file) void image.refetch(); }}>{t("pos.retry")}</Button>}>{t("pos.image_error")}</Alert>}
  </Box>;
}

import { Box, Button, Stack, Typography } from "@mui/material";
import { getContrastRatio } from "@mui/material/styles";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CardActions } from "./styles";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { imageIdFromPath } from "./contentSchemas";
import type { BrandImage, PreviewProduct, StorePreview } from "./contentSchemas";
import { useBrandImage } from "./infrastructure/useContentServices";
import { isEcommerceAccessError } from "./infrastructure/services";
import { useActiveEcommerce } from "./infrastructure/useServices";
import type { StoreScope } from "./types";

export function BrandImagePreview({ scope, item, compact = false }: { scope: StoreScope; item: BrandImage; compact?: boolean }) {
  const id = imageIdFromPath(item.path);
  if (!id) return null;
  return <PrivateBrandImage key={id} scope={scope} id={id} item={item} compact={compact} />;
}

function PrivateBrandImage({ scope, id, item, compact }: {
  scope: StoreScope; id: string; item: BrandImage; compact: boolean;
}) {
  const active = useActiveEcommerce(scope);
  const image = useBrandImage(scope, id);
  const source = active && !isEcommerceAccessError(image.error) ? image.data : undefined;
  const element = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const node = element.current;
    if (!source || !node) return;
    const url = URL.createObjectURL(source);
    node.src = url;
    return () => {
      node.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [source]);

  return (
    <Stack spacing={1} aria-busy={image.isFetching}>
      <StoreReadFeedback error={image.error} loading={image.isLoading} fetching={image.isFetching} retry={image.refetch} />
      {source && <Box component="img" ref={element} width={item.width} height={item.height}
        alt={item.altText} sx={{ display: "block", maxWidth: "100%", maxHeight: compact ? 56 : 320, height: "auto", objectFit: "contain", borderRadius: 1 }} />}
    </Stack>
  );
}

export function ContentPreviewPanel({ scope, projection, catalog }: {
  scope: StoreScope; projection: StorePreview; catalog: PreviewProduct[];
}) {
  const { t } = useTranslation("business");
  const [compact, setCompact] = useState(false);
  const [selected, setSelected] = useState<keyof StorePreview["content"]>("home");
  const { theme, displayName, content } = projection;
  const sections = (["home", "products", "about", "contact", "faq"] as const).filter(key => Boolean(content[key]));
  const page = sections.includes(selected) ? selected : "home";
  const section = content[page];
  const ink = getContrastRatio(theme.background, "#25221e") >= 4.5 ? "#25221e"
    : getContrastRatio(theme.background, "#ffffff") >= 4.5 ? "#ffffff" : "#000000";
  const accentInk = getContrastRatio(theme.accent, "#ffffff") >= 4.5 ? "#ffffff" : "#000000";
  const price = new Intl.NumberFormat(projection.locale, { style: "currency", currency: "CLP" });
  return (
    <Stack spacing={2}>
      <CardActions role="group" aria-label={t("business:ecommerce.preview_width")}>
        <Button type="button" variant={compact ? "outlined" : "contained"} aria-pressed={!compact} onClick={() => setCompact(false)}>
          {t("business:ecommerce.preview_desktop")}
        </Button>
        <Button type="button" variant={compact ? "contained" : "outlined"} aria-pressed={compact} onClick={() => setCompact(true)}>
          {t("business:ecommerce.preview_mobile")}
        </Button>
      </CardActions>
      <Box sx={{ mx: "auto", width: "100%", maxWidth: compact ? 390 : "100%", overflowWrap: "anywhere", border: 1,
        borderColor: "divider", borderRadius: 2, bgcolor: theme.background, color: ink, minWidth: 0, p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", minWidth: 0 }}>
            {theme.logo && <BrandImagePreview scope={scope} item={theme.logo} compact />}
            <Typography component="p" variant="h6" sx={{ fontWeight: 700 }}>{displayName}</Typography>
          </Stack>
          <Box component="nav" aria-label={t("business:ecommerce.preview_navigation")}>
            <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
              {sections.map(key => (
                <Button key={key} type="button" variant={page === key ? "contained" : "outlined"} aria-current={page === key ? "page" : undefined}
                  onClick={() => setSelected(key)} sx={{ color: page === key ? accentInk : ink, borderColor: ink,
                    ...(page === key && { bgcolor: theme.accent, "&:hover": { bgcolor: theme.accent } }) }}>
                  {t(`business:ecommerce.sections.${key}`)}
                </Button>
              ))}
            </Stack>
          </Box>
          {section && <Typography component="h3" variant="h5">{section.title}</Typography>}
          {section && "text" in section && section.text && <Typography sx={{ whiteSpace: "pre-wrap" }}>{section.text}</Typography>}
          {page === "home" && content.home.hero && <BrandImagePreview scope={scope} item={content.home.hero} />}
          {page === "products" && (
            catalog.length ? <Stack component="ul" spacing={1} sx={{ m: 0, pl: 2 }}>
              {catalog.map(product => <Box key={product.id} component="li">
                <Typography component="span">{product.title}</Typography>
                {product.priceFrom && <Typography component="p" variant="body2">
                  {price.format(BigInt(product.priceFrom.amountMinor))}
                </Typography>}
              </Box>)}
            </Stack> : <Typography>{t("business:ecommerce.preview_catalog_empty")}</Typography>
          )}
          {page === "contact" && content.contact && (
            <Stack component="address" spacing={0.5} sx={{ fontStyle: "normal", whiteSpace: "pre-wrap" }}>
              {(["email", "phone", "address", "hours"] as const).map(key => {
                const value = content.contact?.[key];
                return value && <Typography key={key}>{value}</Typography>;
              })}
            </Stack>
          )}
          {page === "faq" && content.faq && <Stack component="dl" spacing={1} sx={{ m: 0 }}>
            {content.faq.items.map(({ question, answer }, index) => (
              <Box key={index}>
                <Typography component="dt" sx={{ fontWeight: 600 }}>{question}</Typography>
                <Typography component="dd" sx={{ m: 0, whiteSpace: "pre-wrap" }}>{answer}</Typography>
              </Box>
            ))}
          </Stack>}
        </Stack>
      </Box>
    </Stack>
  );
}

import NavigateBeforeOutlined from "@mui/icons-material/NavigateBeforeOutlined";
import NavigateNextOutlined from "@mui/icons-material/NavigateNextOutlined";
import { IconButton, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { navigationTouchTarget, pageNavigation } from "./styles";

type Props = {
  label: string;
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
};

export default function CvPageNavigation({ label, page, pageCount, onPageChange, disabled = false }: Props) {
  const { t } = useTranslation("nodiaCv");
  return (
    <Stack component="nav" aria-label={label} direction="row" useFlexGap sx={pageNavigation}>
      <Typography variant="body2" role="status" sx={{ fontVariantNumeric: "tabular-nums" }}>
        {t("page_count", { page, pages: pageCount })}
      </Typography>
      {pageCount > 1 && (
        <Stack direction="row">
          <IconButton sx={navigationTouchTarget} aria-label={t("previous_page")} disabled={disabled || page <= 1}
            onClick={() => onPageChange(page - 1)}>
            <NavigateBeforeOutlined />
          </IconButton>
          <IconButton sx={navigationTouchTarget} aria-label={t("next_page")} disabled={disabled || page >= pageCount}
            onClick={() => onPageChange(page + 1)}>
            <NavigateNextOutlined />
          </IconButton>
        </Stack>
      )}
    </Stack>
  );
}

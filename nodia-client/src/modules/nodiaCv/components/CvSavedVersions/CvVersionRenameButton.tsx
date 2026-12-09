import { IconButton, Tooltip } from "@mui/material";
import EditOutlined from "@mui/icons-material/EditOutlined";
import { useTranslation } from "react-i18next";

type Props = { label: string; disabled: boolean; onClick: () => void };

export default function CvVersionRenameButton({ label, disabled, onClick }: Props) {
  const { t } = useTranslation("nodiaCv");

  return (
    <Tooltip title={t("version_rename")}><span>
      <IconButton data-cv-rename sx={{ minWidth: 44, minHeight: 44 }} disabled={disabled}
        aria-label={t("version_rename_named", { version: label })} onClick={onClick}>
        <EditOutlined fontSize="small" />
      </IconButton>
    </span></Tooltip>
  );
}

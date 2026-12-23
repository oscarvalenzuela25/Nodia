import ConstructionOutlined from "@mui/icons-material/ConstructionOutlined";
import ErrorOutlineOutlined from "@mui/icons-material/ErrorOutlineOutlined";
import WrongLocationOutlined from "@mui/icons-material/WrongLocationOutlined";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { StatusActions, StatusCard, StatusFrame, StatusHeading, StatusIcon } from "./styles";

const statuses = {
  maintenance: {
    Icon: ConstructionOutlined,
    title: "maintenance_title",
  },
  notFound: {
    Icon: WrongLocationOutlined,
    title: "not_found_title",
    description: "not_found_description",
  },
  error: {
    Icon: ErrorOutlineOutlined,
    title: "route_error_title",
  },
} as const;

type SystemPageProps = { kind: keyof typeof statuses };

export default function SystemPage({ kind }: SystemPageProps) {
  const { t } = useTranslation("workspace");
  const status = statuses[kind];
  const { Icon, title } = status;

  return (
    <StatusFrame>
      <StatusCard>
        <StatusIcon aria-hidden><Icon /></StatusIcon>
        <StatusHeading as="h1">{t(title)}</StatusHeading>
        {"description" in status && <Typography color="text.secondary">{t(status.description)}</Typography>}
        <StatusActions>
          <Button component={Link} to="/" variant="contained">{t("back_to_workspace")}</Button>
        </StatusActions>
      </StatusCard>
    </StatusFrame>
  );
}

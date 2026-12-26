import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import OpenInNewOutlined from "@mui/icons-material/OpenInNewOutlined";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import type { ReactNode } from "react";
import { Box, IconButton, Stack, Table, TableBody, TableCell, TableHead, TableRow, Tooltip, Typography, useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import MobileRecordCard from "../../../../components/MobileRecordCard";
import { cvVersionLanguages, type CvVersionSummary } from "../../infrastructure/pdfVersions";
import { cvTableFrame } from "../CvPageNavigation/styles";
import CvVersionRenameButton from "./CvVersionRenameButton";
import { versionRecordCard, VersionTableScroll, versionTouchTarget } from "./styles";
import { cvPublishedVersionPath, cvVersionLabel, versionOpenId } from "./versionPresentation";

type Props<Version extends CvVersionSummary> = {
  versions: Version[];
  busy: boolean;
  showPublic?: boolean;
  pagination?: ReactNode;
  onOpen: (version: Version) => void;
  onRename: (version: Version) => void;
  onDelete: (version: Version) => void;
};

const wrap = { overflowWrap: "anywhere" };

export default function CvVersionRecordList<Version extends CvVersionSummary>({
  versions, busy, showPublic, pagination, onOpen, onRename, onDelete,
}: Props<Version>) {
  const { t, i18n } = useTranslation("nodiaCv");
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down("sm"));
  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium" });
  const list = new Intl.ListFormat(i18n.resolvedLanguage);
  const rows = versions.map(version => ({
    version,
    label: cvVersionLabel(version, t),
    publicPath: showPublic ? cvPublishedVersionPath(version) : undefined,
    language: list.format(cvVersionLanguages(version).map(language => t(`document_language.${language}`))),
    template: t(`pdf_templates.${version.template}`),
    created: date.format(new Date(version.created_at)),
  }));
  const records = !rows.length ? null : mobile ? (
    <Stack component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
      {rows.map(({ version, label, publicPath, language, template, created }) => (
        <Box component="li" key={version.id} data-cv-version={version.id}>
          <MobileRecordCard title={label} accessibleTitle={label} disabled={busy} sx={versionRecordCard}
            subtitle={version.vacancy_company ?? undefined}
            leadingAction={<CvVersionRenameButton label={label} disabled={busy} onClick={() => onRename(version)} />}
            fields={[
              { key: "profile", label: t("fields.profile_name"), value: version.profile_name, fullWidth: true },
              { key: "template", label: t("pdf_template"), value: template },
              { key: "language", label: t("generation_language"), value: language },
              { key: "created", label: t("version_created"), value: created, fullWidth: true },
            ]}
            primaryActionId={versionOpenId(version.id)}
            primaryAction={{ key: "open", label: t("version_open"), icon: <VisibilityOutlined />, onClick: () => onOpen(version) }}
            actions={[
              ...(publicPath ? [{ key: "open-public", label: t("version_actions.open_public"), icon: <OpenInNewOutlined />,
                link: { to: publicPath, target: "_blank", rel: "noopener noreferrer" } }] : []),
              { key: "delete", label: t("version_delete"), color: "error", icon: <DeleteOutlined />, onClick: () => onDelete(version) },
            ]} />
        </Box>
      ))}
    </Stack>
  ) : (
    <VersionTableScroll tabIndex={0} role="region" aria-label={t("versions_table_scroll")}>
      <Table aria-label={t("versions_title")}>
        <TableHead><TableRow>
          <TableCell scope="col">{t("version_column")}</TableCell>
          <TableCell scope="col">{t("fields.profile_name")}</TableCell>
          <TableCell scope="col">{t("pdf_template")}</TableCell>
          <TableCell scope="col">{t("version_created")}</TableCell>
          <TableCell scope="col" align="right">{t("actions")}</TableCell>
        </TableRow></TableHead>
        <TableBody>
          {rows.map(({ version, label, publicPath, language, template, created }) => (
            <TableRow hover key={version.id} data-cv-version={version.id}>
              <TableCell component="th" scope="row" sx={wrap}>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>{label}</Typography>
                {version.vacancy_company && <Typography variant="caption" color="text.secondary">{version.vacancy_company}</Typography>}
              </TableCell>
              <TableCell sx={wrap}>{version.profile_name}</TableCell>
              <TableCell sx={wrap}>
                <Typography variant="body2">{template}</Typography>
                <Typography variant="caption" color="text.secondary">{language}</Typography>
              </TableCell>
              <TableCell sx={{ whiteSpace: "nowrap" }}>{created}</TableCell>
              <TableCell align="right">
                <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
                  <Tooltip title={t("version_open")}><span>
                    <IconButton id={versionOpenId(version.id)} sx={versionTouchTarget} disabled={busy} onClick={() => onOpen(version)}
                      aria-label={t("version_open_named", { version: label })}>
                      <VisibilityOutlined fontSize="small" />
                    </IconButton>
                  </span></Tooltip>
                  {publicPath && (
                    <Tooltip title={t("version_actions.open_public")}><span>
                      <IconButton sx={versionTouchTarget} disabled={busy}
                        {...(busy ? {} : { href: publicPath, target: "_blank", rel: "noopener noreferrer" })}
                        aria-label={t("version_actions.open_public_named", { version: label })}>
                        <OpenInNewOutlined fontSize="small" />
                      </IconButton>
                    </span></Tooltip>
                  )}
                  <CvVersionRenameButton label={label} disabled={busy} onClick={() => onRename(version)} />
                  <Tooltip title={t("version_delete")}><span>
                    <IconButton color="error" sx={versionTouchTarget} disabled={busy} onClick={() => onDelete(version)}
                      aria-label={t("version_delete_named", { version: label })}>
                      <DeleteOutlined fontSize="small" />
                    </IconButton>
                  </span></Tooltip>
                </Stack>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </VersionTableScroll>
  );
  if (!records && !pagination) return null;
  return (
    <Stack spacing={mobile ? 2 : 0} sx={mobile || !records ? { minWidth: 0 } : cvTableFrame}>
      {records}
      {pagination}
    </Stack>
  );
}

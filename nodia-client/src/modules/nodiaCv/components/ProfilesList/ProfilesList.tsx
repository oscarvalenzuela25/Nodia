import { useId, useState, type Ref } from "react";
import { Box, IconButton, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography } from "@mui/material";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import LinkedIn from "@mui/icons-material/LinkedIn";
import NavigateBeforeOutlined from "@mui/icons-material/NavigateBeforeOutlined";
import NavigateNextOutlined from "@mui/icons-material/NavigateNextOutlined";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import MobileRecordCard from "../../../../components/MobileRecordCard";
import useAuthStore from "../../../../store/authStore";
import CvLinkedInContentEntry from "../CvLinkedInContentDialog/CvLinkedInContentEntry";
import type { ProfileSummary } from "../../infrastructure/profileSchema";
import { findProfileAction, profileActionId, type ProfileAction } from "./profileActions";

type Props = {
  data: ProfileSummary[];
  page: number;
  pages: number;
  disabled: boolean;
  demo?: boolean;
  ref?: Ref<HTMLDivElement>;
  onChangePage: (page: number) => void;
  onEdit: (profile: ProfileSummary) => void;
  onCopy: (profile: ProfileSummary) => void;
  onDelete: (profile: ProfileSummary) => void;
};

const target = { width: 44, height: 44 };
const textSx = { overflowWrap: "anywhere" };

export default function ProfilesList({ data, page, pages, disabled, demo = false, ref, onChangePage, onEdit, onCopy, onDelete }: Props) {
  const { t } = useTranslation("nodiaCv");
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down("sm"));
  const id = useId();
  const sessionVersion = useAuthStore(state => state.sessionVersion);
  const [linkedin, setLinkedin] = useState<{ profile: ProfileSummary; session: number }>();
  const actionId = (profile: ProfileSummary, action: ProfileAction | "menu") => profileActionId(id, profile.id, action);
  const openLinkedin = (profile: ProfileSummary) => setLinkedin({ profile, session: sessionVersion });
  const closeLinkedin = () => {
    if (!linkedin || linkedin.session !== useAuthStore.getState().sessionVersion) return;
    setLinkedin(undefined);
    requestAnimationFrame(() => {
      const list = document.getElementById(id) as HTMLDivElement | null;
      const trigger = findProfileAction(list, linkedin.profile.id, "linkedin");
      (trigger && !trigger.disabled ? trigger : list)?.focus();
    });
  };
  return (
    <Stack ref={ref} id={id} tabIndex={-1} spacing={1.5} sx={{ minWidth: 0 }}>
      {narrow ? (
        <Stack component="ul" spacing={1.5} sx={{ m: 0, p: 0, listStyle: "none" }}>
          {data.map(profile => (
            <Box component="li" key={profile.id} sx={{ minWidth: 0 }}>
              <MobileRecordCard title={profile.profile_name} disabled={disabled}
                actionsTriggerId={actionId(profile, "menu")} primaryActionId={actionId(profile, "edit")}
                sx={theme => ({
                  ...(theme.editorial && { "& h3": { fontFamily: "var(--nodia-editorial-display)", fontSize: "1.125rem" } }),
                })}
                fields={[
                  { key: "person", label: t("fields.full_name"), value: profile.full_name, fullWidth: true },
                  ...(profile.professional_title ? [{ key: "position", label: t("fields.professional_title"), value: profile.professional_title, fullWidth: true }] : []),
                ]}
                primaryAction={{ key: "edit", label: t("edit_profile"), icon: <EditOutlined />, onClick: () => onEdit(profile) }}
                actions={[
                  { key: "copy", label: t("duplicate_profile"), icon: <ContentCopyOutlined />, onClick: () => onCopy(profile) },
                  { key: "linkedin", label: t("linkedin.title"), icon: <LinkedIn />, onClick: () => openLinkedin(profile) },
                  { key: "delete", label: t("delete_profile"), color: "error", icon: <DeleteOutlined />, onClick: () => onDelete(profile) },
                ]} />
            </Box>
          ))}
        </Stack>
      ) : (
        <TableContainer component={Paper} variant="outlined" sx={theme => ({
          maxWidth: "100%",
          ...(theme.editorial && {
            borderWidth: "1px 0 0", borderRadius: 0, bgcolor: "transparent",
            "& .MuiTableHead-root, & .MuiTableHead-root .MuiTableCell-head": {
              bgcolor: "background.default", color: "text.primary", borderColor: "divider", fontWeight: 600,
            },
          }),
        })}>
          <Table aria-label={t("profiles_title")}>
            <TableHead>
              <TableRow>
                <TableCell>{t("fields.profile_name")}</TableCell>
                <TableCell>{t("fields.full_name")}</TableCell>
                <TableCell>{t("fields.professional_title")}</TableCell>
                <TableCell align="right" sx={{ width: 212 }}>{t("actions")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.map(profile => (
                <TableRow hover key={profile.id}>
                  <TableCell component="th" scope="row" sx={textSx}>
                    <Typography variant="body2" sx={theme => ({
                      fontWeight: 700,
                      ...(theme.editorial && { fontFamily: "var(--nodia-editorial-display)", fontWeight: 600, fontSize: "1.125rem" }),
                    })}>{profile.profile_name}</Typography>
                  </TableCell>
                  <TableCell sx={textSx}>{profile.full_name}</TableCell>
                  <TableCell sx={textSx}>{profile.professional_title || t("unassigned")}</TableCell>
                  <TableCell align="right">
                    <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
                      <Tooltip title={t("edit_profile")}><span>
                        <IconButton id={actionId(profile, "edit")} sx={target} aria-label={t("edit_named", { name: profile.profile_name, interpolation: { escapeValue: false } })}
                          onClick={() => onEdit(profile)} disabled={disabled}><EditOutlined fontSize="small" /></IconButton>
                      </span></Tooltip>
                      <Tooltip title={t("duplicate_profile")}><span>
                        <IconButton id={actionId(profile, "copy")} sx={target} aria-label={t("copy_named", { name: profile.profile_name, interpolation: { escapeValue: false } })}
                          onClick={() => onCopy(profile)} disabled={disabled}><ContentCopyOutlined fontSize="small" /></IconButton>
                      </span></Tooltip>
                      <Tooltip title={t("linkedin.title")}><span>
                        <IconButton id={actionId(profile, "linkedin")} sx={target}
                          aria-label={t("linkedin.named", { name: profile.profile_name, interpolation: { escapeValue: false } })}
                          onClick={() => openLinkedin(profile)} disabled={disabled}><LinkedIn fontSize="small" /></IconButton>
                      </span></Tooltip>
                      <Tooltip title={t("delete_profile")}><span>
                        <IconButton id={actionId(profile, "delete")} sx={target} color="error" aria-label={t("delete_named", { name: profile.profile_name, interpolation: { escapeValue: false } })}
                          onClick={() => onDelete(profile)} disabled={disabled}><DeleteOutlined fontSize="small" /></IconButton>
                      </span></Tooltip>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {linkedin?.session === sessionVersion && <CvLinkedInContentEntry key={linkedin.profile.id}
        profile={linkedin.profile} demo={demo} onClose={closeLinkedin} />}
      {pages > 1 && (
        <Stack component="nav" aria-label={t("pagination")} direction="row" sx={{ alignItems: "center", justifyContent: "flex-end", gap: 1 }}>
          <Typography variant="body2" color="text.secondary" aria-live="polite">{t("page_count", { page, pages })}</Typography>
          <IconButton sx={target} aria-label={t("previous_page")} disabled={disabled || page <= 1} onClick={() => onChangePage(page - 1)}>
            <NavigateBeforeOutlined />
          </IconButton>
          <IconButton sx={target} aria-label={t("next_page")} disabled={disabled || page >= pages} onClick={() => onChangePage(page + 1)}>
            <NavigateNextOutlined />
          </IconButton>
        </Stack>
      )}
    </Stack>
  );
}

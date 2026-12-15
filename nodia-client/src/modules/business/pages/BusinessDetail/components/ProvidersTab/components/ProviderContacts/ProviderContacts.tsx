import BusinessPagination from "../../../../../../components/BusinessPagination";
import { useMediaQuery, useTheme } from "@mui/material";
import MobileRecordCard from "../../../../../../../../components/MobileRecordCard";
import { useRef, useState } from "react";
import type { MouseEvent } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
} from "@mui/material";
import ArrowBackOutlinedIcon from "@mui/icons-material/ArrowBackOutlined";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import MailOutlinedIcon from "@mui/icons-material/MailOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import { Skeleton } from "boneyard-js/react";
import { sileo } from "sileo";
import InputSearch from "../../../../../../../../components/inputs/InputSearch";
import ConfirmDialog from "../../../../../../../../components/ConfirmDialog";
import { whatsAppClickToChatUrl } from "../../../../../../../../utils/whatsApp";
import { demoSupplierErrorKey } from "../../../../../../infrastructure/demoSuppliers";
import { useContactMutations, useContacts } from "./infrastructure/useServices";
import {
  CONTACT_DAYS,
  type ContactValues,
  type ProviderContactRow,
} from "./types";
import ContactModal from "../ContactModal";
import { ContactPanel, ContactTableContainer, ContactToolbar } from "./styles";

export type ProviderContactsProps = { providerId: string; providerName: string; onBack: () => void; demoBusinessId?: string };
export default function ProviderContacts({
  providerId,
  providerName,
  onBack,
  demoBusinessId,
}: ProviderContactsProps) {
  const { t, i18n } = useTranslation(["provider_contacts", "core"]);
  const demo = Boolean(demoBusinessId);
  const visitDateFormatter = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium", timeZone: "UTC" });
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(25);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<ProviderContactRow | null | undefined>(
    undefined,
  );
  const [toggling, setToggling] = useState<ProviderContactRow | null>(null);
  const [actionMenuAnchorEl, setActionMenuAnchorEl] =
    useState<null | HTMLElement>(null);
  const [menuContact, setMenuContact] = useState<ProviderContactRow | null>(null);

  const handleOpenActionMenu = (
    e: MouseEvent<HTMLElement>,
    contact: ProviderContactRow,
  ) => {
    e.stopPropagation();
    setActionMenuAnchorEl(e.currentTarget);
    setMenuContact(contact);
  };

  const handleCloseActionMenu = () => {
    setActionMenuAnchorEl(null);
    setMenuContact(null);
  };
  const saving = useRef(false);
  const query = useContacts(providerId, { page: page + 1, limit, search }, demoBusinessId);
  const mutations = useContactMutations(providerId, demoBusinessId);
  const busy =
    query.isLoading ||
    query.isFetching ||
    mutations.create.isPending ||
    mutations.update.isPending ||
    mutations.toggle.isPending;
  async function save(values: ContactValues, requestKey: string, visitDate?: string | null) {
    if (saving.current) return;
    saving.current = true;
    try {
      if (editing)
        await mutations.update.mutateAsync({
          id: editing.id,
          payload: { ...values, version: editing.version, ...(demo ? { visit_date: visitDate } : {}) },
        });
      else
        await mutations.create.mutateAsync({
          ...values,
          request_key: requestKey,
          ...(demo ? { visit_date: visitDate } : {}),
        });
    } finally {
      saving.current = false;
    }
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      sileo.success({ title: t("provider_contacts:copied") });
    } catch {
      sileo.error({ title: t("provider_contacts:copy_error") });
    }
  }
  async function toggle() {
    if (!toggling || busy) return;
    try {
      await mutations.toggle.mutateAsync({
        id: toggling.id,
        version: toggling.version,
        active: !toggling.is_active,
      });
      setToggling(null);
    } catch {
      /* Mutation owns the HTTP feedback; keep the dialog and selection. */
    }
  }
  function linkButton(label: string, href: string, icon: ReactNode) {
    return (
      <Tooltip title={label}>
        <span>
          <IconButton
            component="a"
            href={busy ? undefined : href}
            target="_blank"
            rel="noopener noreferrer"
            size="small"
            disabled={busy}
            aria-label={label}
          >
            {icon}
          </IconButton>
        </span>
      </Tooltip>
    );
  }
  const renderName = (contact: ProviderContactRow) => (
    <>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {contact.name}
      </Typography>
      {contact.description && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{
            display: "block",
            maxWidth: 220,
            overflowWrap: "anywhere",
          }}
        >
          {contact.description}
        </Typography>
      )}
    </>
  );
  const renderPhones = (contact: ProviderContactRow) => (
    <>
      {contact.phone.length ? (
        contact.phone.map((phone) => (
          <Box
            key={phone.number}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.5,
              whiteSpace: "nowrap",
            }}
          >
            <Typography variant="body2">{phone.number}</Typography>
            <IconButton
              size="small"
              disabled={busy}
              aria-label={t("provider_contacts:copy_phone", {
                number: phone.number,
              })}
              onClick={() => void copy(phone.number)}
            >
              <ContentCopyOutlinedIcon fontSize="small" />
            </IconButton>
            {!demo && linkButton(
              t("provider_contacts:whatsapp", {
                number: phone.number,
              }),
              whatsAppClickToChatUrl(phone.number),
              <WhatsAppIcon fontSize="small" sx={{ color: "success.main" }} />,
            )}
          </Box>
        ))
      ) : (
        <Typography variant="body2" color="text.secondary">
          {t("provider_contacts:no_phone")}
        </Typography>
      )}
    </>
  );
  const renderEmail = (contact: ProviderContactRow) => (
    <>
      {contact.email ? (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.5,
          }}
        >
          <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
            {contact.email}
          </Typography>
          <IconButton
            size="small"
            disabled={busy}
            aria-label={t("provider_contacts:copy_email")}
            onClick={() => void copy(contact.email!)}
          >
            <ContentCopyOutlinedIcon fontSize="small" />
          </IconButton>
          {!demo && linkButton(
            t("provider_contacts:send_email"),
            `mailto:${encodeURIComponent(contact.email)}`,
            <MailOutlinedIcon fontSize="small" />,
          )}
        </Box>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {t("provider_contacts:no_email")}
        </Typography>
      )}
    </>
  );
  const renderSchedule = (contact: ProviderContactRow) => (
    <>
      {contact.visit_date && <Typography variant="caption" sx={{ display: "block", fontWeight: 600 }}>
        {t("provider_contacts:demo_visit_date_value", { date: visitDateFormatter.format(new Date(contact.visit_date)) })}
      </Typography>}
      {CONTACT_DAYS.some((day) => contact.schedule[day]?.length) ? (
        CONTACT_DAYS.flatMap((day) =>
          (contact.schedule[day] ?? []).map((range) => (
            <Box key={`${day}-${range.from}`} sx={{ mb: 0.5 }}>
              <Typography variant="caption" sx={{ fontWeight: 600 }}>
                {range.from === null
                  ? t("provider_contacts:day_pending", {
                      day: t(`provider_contacts:days.${day}`),
                    })
                  : t("provider_contacts:day_range", {
                      day: t(`provider_contacts:days.${day}`),
                      from: range.from,
                      to: range.to,
                    })}
              </Typography>
              {range.description && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block" }}
                >
                  {range.description}
                </Typography>
              )}
            </Box>
          )),
        )
      ) : (
        <Typography variant="body2" color="text.secondary">
          {t("provider_contacts:no_schedule")}
        </Typography>
      )}
    </>
  );
  const renderStatus = (contact: ProviderContactRow) => (
    <>
      <Chip
        size="small"
        label={t(
          contact.is_active
            ? "provider_contacts:active"
            : "provider_contacts:inactive",
        )}
        color={contact.is_active ? "success" : "default"}
        variant="outlined"
      />
    </>
  );
  const contacts = query.data?.data ?? [];
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <ContactToolbar>
        <Button
          startIcon={<ArrowBackOutlinedIcon />}
          onClick={onBack}
          disabled={busy}
        >
          {t("provider_contacts:back")}
        </Button>
        <Button
          variant="contained"
          startIcon={<AddOutlinedIcon />}
          onClick={() => setEditing(null)}
          disabled={busy}
        >
          {t("provider_contacts:new")}
        </Button>
      </ContactToolbar>
      <Box>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>
          {t("provider_contacts:title", { name: providerName })}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {t("provider_contacts:subtitle")}
        </Typography>
      </Box>
      <Box sx={{ width: { xs: "100%", sm: 320 }, maxWidth: "100%" }}>
        <InputSearch
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(0);
          }}
          disabled={busy}
          placeholder={t("provider_contacts:search")}
        />
      </Box>
      {query.isError && (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              disabled={busy}
              onClick={() => void query.refetch()}
            >
              {t("core:retry")}
            </Button>
          }
        >
          {t(demo ? demoSupplierErrorKey(query.error) ?? "provider_contacts:load_error" : "provider_contacts:load_error")}
        </Alert>
      )}
      <ContactPanel elevation={0}>
        {(query.isFetching ||
          mutations.create.isPending ||
          mutations.update.isPending ||
          mutations.toggle.isPending) &&
          !query.isLoading && <LinearProgress sx={{ height: 2 }} />}
        {mobile ? (
          <Skeleton loading={query.isLoading}>
            <Box sx={{ display: "grid", gap: 2 }}>
              {query.isLoading ? (
                <Typography>{t("provider_contacts:loading")}</Typography>
              ) : (
                contacts.map((contact) => (
                  <MobileRecordCard
                    key={contact.id}
                    title={contact.name}
                    disabled={busy}
                    status={renderStatus(contact)}
                    fields={[
                      {
                        key: "name",
                        label: t("provider_contacts:name"),
                        value: renderName(contact),
                      },
                      {
                        key: "phones",
                        label: t("provider_contacts:phones"),
                        value: renderPhones(contact),
                      },
                      {
                        key: "email",
                        label: t("provider_contacts:email"),
                        value: renderEmail(contact),
                      },
                      {
                        key: "schedule",
                        label: t("provider_contacts:schedule"),
                        value: renderSchedule(contact),
                      },
                    ]}
                    actions={[
                      {
                        key: "edit",
                        label: t("provider_contacts:edit"),
                        icon: <EditOutlinedIcon />,
                        onClick: () => setEditing(contact),
                      },
                      {
                        key: "toggle",
                        label: t(
                          contact.is_active
                            ? "provider_contacts:deactivate"
                            : "provider_contacts:activate",
                        ),
                        icon: contact.is_active ? (
                          <BlockOutlinedIcon color="error" />
                        ) : (
                          <CheckCircleOutlinedIcon color="success" />
                        ),
                        onClick: () => setToggling(contact),
                      },
                    ]}
                  />
                ))
              )}
            </Box>
          </Skeleton>
        ) : (
          <ContactTableContainer>
            <Table sx={{ minWidth: 650 }}>
              <TableHead>
                <TableRow>
                  {["name", "phones", "email", "schedule", "status"].map(
                    (key) => (
                      <TableCell key={key}>
                        {t(`provider_contacts:${key}`)}
                      </TableCell>
                    ),
                  )}
                  <TableCell align="right">{t("core:actions")}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {query.isLoading
                  ? [0, 1, 2].map((row) => (
                      <TableRow key={row}>
                        {[0, 1, 2, 3, 4, 5].map((col) => (
                          <TableCell key={col}>
                            <Skeleton loading>
                              <Typography>
                                {t("provider_contacts:loading")}
                              </Typography>
                            </Skeleton>
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  : contacts.map((contact) => (
                      <TableRow key={contact.id} hover>
                        <TableCell sx={{ minWidth: 160 }}>
                          {renderName(contact)}
                        </TableCell>
                        <TableCell>{renderPhones(contact)}</TableCell>
                        <TableCell sx={{ minWidth: 220 }}>
                          {renderEmail(contact)}
                        </TableCell>
                        <TableCell sx={{ minWidth: 180 }}>
                          {renderSchedule(contact)}
                        </TableCell>
                        <TableCell>{renderStatus(contact)}</TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          <IconButton
                            size="small"
                            disabled={busy}
                            onClick={(e) => handleOpenActionMenu(e, contact)}
                            data-testid={`contact-actions-btn-${contact.id}`}
                            aria-label={t("core:actions", "Acciones")}
                          >
                            <MoreVertIcon fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
              </TableBody>
            </Table>
          </ContactTableContainer>
        )}
        {!query.isLoading && !query.isError && !contacts.length && (
          <Box sx={{ p: 2, textAlign: "center" }}>
            <Typography variant="subtitle2">
              {t(
                search
                  ? "provider_contacts:no_results"
                  : "provider_contacts:empty_title",
              )}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t(
                search
                  ? "provider_contacts:search_help"
                  : "provider_contacts:empty_description",
              )}
            </Typography>
            {!search && (
              <Button
                sx={{ mt: 2, width: { xs: "100%", sm: "auto" } }}
                disabled={busy}
                onClick={() => setEditing(null)}
                startIcon={<AddOutlinedIcon />}
              >
                {t("provider_contacts:new")}
              </Button>
            )}
          </Box>
        )}
        <BusinessPagination
          component="div"
          count={query.data?.meta.total_items ?? 0}
          page={page}
          rowsPerPage={limit}
          rowsPerPageOptions={[25, 50, 100]}
          disabled={busy}
          onPageChange={(_, value) => setPage(value)}
          onRowsPerPageChange={(e) => {
            setLimit(Number(e.target.value));
            setPage(0);
          }}
          labelRowsPerPage={t("core:pagination.rows_per_page")}
          getItemAriaLabel={(type) => t(`provider_contacts:page_${type}`)}
          labelDisplayedRows={({ from, to, count }) =>
            t("provider_contacts:pagination", { from, to, count })
          }
        />
      </ContactPanel>
      {editing !== undefined && (
        <ContactModal
          key={editing?.id ?? "new"}
          providerName={providerName}
          contact={editing ?? undefined}
          busy={busy}
          demo={demo}
          onSave={save}
          onClose={() => setEditing(undefined)}
        />
      )}
      <ConfirmDialog
        open={!!toggling}
        onClose={() => {
          if (!busy) setToggling(null);
        }}
        onCancel={() => setToggling(null)}
        onConfirm={toggle}
        title={t(
          toggling?.is_active
            ? "provider_contacts:deactivate"
            : "provider_contacts:activate",
        )}
        message={t("provider_contacts:confirm_status", {
          name: toggling?.name,
        })}
        isLoading={mutations.toggle.isPending}
      />

      {/* 3-Dots Action Menu */}
      <Menu
        anchorEl={actionMenuAnchorEl}
        open={Boolean(actionMenuAnchorEl)}
        onClose={handleCloseActionMenu}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        slotProps={{
          paper: {
            sx: (theme) => ({
              borderRadius: 2,
              minWidth: 160,
              boxShadow: theme.shadows[3],
              border: `1px solid ${theme.palette.divider}`,
            }),
          },
          list: {
            sx: {
              display: "flex",
              flexDirection: "column",
              gap: "4px",
              p: 1,
            },
          },
        }}
      >
        <MenuItem
          onClick={() => {
            if (menuContact) setEditing(menuContact);
            handleCloseActionMenu();
          }}
          sx={{ borderRadius: 1 }}
          data-testid="menu-item-edit-contact"
        >
          <ListItemIcon>
            <EditOutlinedIcon fontSize="small" color="primary" />
          </ListItemIcon>
          <ListItemText primary={t("provider_contacts:edit")} />
        </MenuItem>

        {menuContact && (
          <MenuItem
            onClick={() => {
              setToggling(menuContact);
              handleCloseActionMenu();
            }}
            sx={{ borderRadius: 1 }}
            data-testid="menu-item-toggle-contact"
          >
            <ListItemIcon>
              {menuContact.is_active ? (
                <BlockOutlinedIcon fontSize="small" color="error" />
              ) : (
                <CheckCircleOutlinedIcon fontSize="small" color="success" />
              )}
            </ListItemIcon>
            <ListItemText
              primary={t(
                menuContact.is_active
                  ? "provider_contacts:deactivate"
                  : "provider_contacts:activate",
              )}
            />
          </MenuItem>
        )}
      </Menu>
    </Box>
  );
}

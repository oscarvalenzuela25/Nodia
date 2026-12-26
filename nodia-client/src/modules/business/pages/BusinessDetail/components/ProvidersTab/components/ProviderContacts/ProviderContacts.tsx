import BusinessPagination from "../../../../../../components/BusinessPagination";
import { useMediaQuery, useTheme } from "@mui/material";
import MobileRecordCard from "../../../../../../../../components/MobileRecordCard";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { MouseEvent } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Box,
  Button,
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
import { isAxiosError } from "axios";
import { sileo } from "sileo";
import InputSearch from "../../../../../../../../components/inputs/InputSearch";
import ConfirmDialog from "../../../../../../../../components/ConfirmDialog";
import { whatsAppClickToChatUrl } from "../../../../../../../../utils/whatsApp";
import { demoSupplierErrorKey } from "../../../../../../infrastructure/demoSuppliers";
import { StatusDot } from "../../../../styles";
import { useContactMutations, useContacts } from "./infrastructure/useServices";
import {
  CONTACT_DAYS,
  type ContactValues,
  type ProviderContactRow,
} from "./types";
import ContactModal from "../ContactModal";
import {
  ContactActionButton,
  ContactChannel,
  ContactHeading,
  ContactPanel,
  ContactSchedule,
  ContactTableContainer,
  ContactToolbar,
  ContactWorkspace,
} from "./styles";

export type ProviderContactsProps = { providerId: string; providerName: string; onBack: () => void; demoBusinessId?: string };
export default function ProviderContacts({
  providerId,
  providerName,
  onBack,
  demoBusinessId,
}: ProviderContactsProps) {
  const { t, i18n } = useTranslation(["provider_contacts", "core", "layout"]);
  const demo = Boolean(demoBusinessId);
  const visitDateFormatter = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium", timeZone: "UTC" });
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));
  const viewId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const lastLocalError = useRef(0);
  const restoreTo = useRef<string | null>(null);
  const activityTransition = useRef(false);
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
  const mutating =
    mutations.create.isPending ||
    mutations.update.isPending ||
    mutations.toggle.isPending;
  const busy = query.isFetching || mutating;
  const status = isAxiosError(query.error) ? query.error.response?.status : undefined;
  const denied = status === 401 || status === 403 || status === 404;
  const controlsDisabled = busy || denied;
  const readError = demo ? demoSupplierErrorKey(query.error) ?? "provider_contacts:load_error" : "provider_contacts:load_error";
  const actionId = (contactId: string) => `${viewId}-action-${contactId}`;
  const openEditor = (contact: ProviderContactRow | null, trigger = actionId(contact?.id ?? "new")) => {
    restoreTo.current = trigger;
    setEditing(contact);
  };
  const openActivity = (contact: ProviderContactRow) => {
    restoreTo.current = actionId(contact.id);
    activityTransition.current = true;
    setToggling(contact);
  };

  useEffect(() => {
    heading.current?.focus();
  }, [providerId]);

  useEffect(() => {
    if (!demo || !query.isError || lastLocalError.current === query.errorUpdatedAt) return;
    lastLocalError.current = query.errorUpdatedAt;
    sileo.error({ title: t("core:server_error_toast"), description: t(readError) });
  }, [demo, query.errorUpdatedAt, query.isError, readError, t]);

  const restoreContactFocus = useCallback(() => {
    const doc = heading.current?.ownerDocument;
    if (!doc || busy || !restoreTo.current) return;
    const trigger = doc.getElementById(restoreTo.current);
    const target = trigger && !trigger.matches(":disabled") ? trigger : heading.current;
    const focused = doc.activeElement;
    if (focused === doc.body || focused === trigger) {
      target?.focus({ preventScroll: target !== heading.current });
    }
    restoreTo.current = null;
  }, [busy]);

  useEffect(() => {
    if (editing !== undefined || toggling || activityTransition.current) return;
    const frame = requestAnimationFrame(restoreContactFocus);
    return () => cancelAnimationFrame(frame);
  }, [editing, restoreContactFocus, toggling]);

  async function retryContacts(origin: HTMLButtonElement) {
    const result = await query.refetch();
    requestAnimationFrame(() => {
      const doc = heading.current?.ownerDocument;
      if (doc && (doc.activeElement === doc.body || doc.activeElement === origin)) {
        const target = result.isError ? retry.current : heading.current;
        target?.focus();
      }
    });
  }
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
            href={controlsDisabled ? undefined : href}
            target="_blank"
            rel="noopener noreferrer"
            size="small"
            disabled={controlsDisabled}
            aria-label={label}
            sx={{ width: 44, height: 44 }}
          >
            {icon}
          </IconButton>
        </span>
      </Tooltip>
    );
  }
  const renderName = (contact: ProviderContactRow) => (
    <>
      <Typography component="span" variant="body2" sx={{ display: "block", fontWeight: 600, overflowWrap: "anywhere" }}>
        {contact.name}
      </Typography>
      {contact.description && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{
            display: "block",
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
          <ContactChannel key={phone.number}>
            <Typography variant="body2" sx={{ fontVariantNumeric: "tabular-nums" }}>{phone.number}</Typography>
            <ContactActionButton
              size="small"
              disabled={controlsDisabled}
              aria-label={t("provider_contacts:copy_phone", {
                number: phone.number,
              })}
              onClick={() => void copy(phone.number)}
            >
              <ContentCopyOutlinedIcon fontSize="small" />
            </ContactActionButton>
            {!demo && linkButton(
              t("provider_contacts:whatsapp", {
                number: phone.number,
              }),
              whatsAppClickToChatUrl(phone.number),
              <WhatsAppIcon fontSize="small" sx={{ color: "success.main" }} />,
            )}
          </ContactChannel>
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
        <ContactChannel>
          <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
            {contact.email}
          </Typography>
          <ContactActionButton
            size="small"
            disabled={controlsDisabled}
            aria-label={t("provider_contacts:copy_email")}
            onClick={() => void copy(contact.email!)}
          >
            <ContentCopyOutlinedIcon fontSize="small" />
          </ContactActionButton>
          {!demo && linkButton(
            t("provider_contacts:send_email"),
            `mailto:${encodeURIComponent(contact.email)}`,
            <MailOutlinedIcon fontSize="small" />,
          )}
        </ContactChannel>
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
        <ContactSchedule>
          {CONTACT_DAYS.map((day) => {
            const range = contact.schedule[day]?.[0];
            return range && (
              <div key={day}>
                <Typography component="dt" variant="caption" sx={{ fontWeight: 600 }}>
                  {t(`provider_contacts:days.${day}`)}
                </Typography>
                <Typography component="dd" variant="caption">
                  {range.from === null
                    ? t("provider_contacts:time_pending")
                    : `${range.from}–${range.to}`}
                </Typography>
                {range.description && (
                  <Typography component="dd" variant="caption" color="text.secondary">
                    {range.description}
                  </Typography>
                )}
              </div>
            );
          })}
        </ContactSchedule>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {t("provider_contacts:no_schedule")}
        </Typography>
      )}
    </>
  );
  const renderStatus = (contact: ProviderContactRow) => (
    <Typography component="span" variant="caption" sx={{ display: "inline-flex", gap: 0.75, alignItems: "center", color: "text.secondary" }}>
      <StatusDot active={contact.is_active} aria-hidden="true" />
      {t(contact.is_active ? "provider_contacts:active" : "provider_contacts:inactive")}
    </Typography>
  );
  const contacts = denied ? [] : query.data?.data ?? [];
  return (
    <ContactWorkspace aria-labelledby={viewId}>
      <Button
        startIcon={<ArrowBackOutlinedIcon />}
        onClick={onBack}
        disabled={mutating}
        sx={{ justifySelf: "start", minHeight: 44 }}
      >
        {t("provider_contacts:back")}
      </Button>
      <ContactToolbar>
        <ContactHeading id={viewId} ref={heading} tabIndex={-1}>
          {t("provider_contacts:title", { name: providerName })}
        </ContactHeading>
        <Button
          id={actionId("new")}
          variant="contained"
          startIcon={<AddOutlinedIcon />}
          onClick={() => openEditor(null)}
          disabled={controlsDisabled}
        >
          {t("provider_contacts:new")}
        </Button>
      </ContactToolbar>
      <Box sx={{ width: { xs: "100%", sm: 320 }, maxWidth: "100%" }}>
        <InputSearch
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(0);
          }}
          disabled={controlsDisabled}
          placeholder={t("provider_contacts:search")}
        />
      </Box>
      {query.isError && (
        <Alert
          severity="error"
          action={
            <Button
              ref={retry}
              color="inherit"
              disabled={busy}
              onClick={event => void retryContacts(event.currentTarget)}
            >
              {t("core:retry")}
            </Button>
          }
        >
          {t(readError)}
        </Alert>
      )}
      <ContactPanel>
        {busy && !query.isLoading && <LinearProgress aria-label={t("provider_contacts:loading")} sx={{ height: 2 }} />}
        {mobile ? (
          <Skeleton loading={query.isLoading}>
            <Box sx={{ display: "grid" }}>
              {query.isLoading ? (
                <Typography>{t("provider_contacts:loading")}</Typography>
              ) : (
                contacts.map((contact) => (
                  <MobileRecordCard
                    key={contact.id}
                    title={contact.name}
                    subtitle={contact.description ?? undefined}
                    disabled={controlsDisabled}
                    status={renderStatus(contact)}
                    actionsTriggerId={actionId(contact.id)}
                    fields={[
                      {
                        key: "phones",
                        label: t("provider_contacts:phones"),
                        value: renderPhones(contact),
                        fullWidth: true,
                      },
                      {
                        key: "email",
                        label: t("provider_contacts:email"),
                        value: renderEmail(contact),
                        fullWidth: true,
                      },
                      {
                        key: "schedule",
                        label: t("provider_contacts:schedule"),
                        value: renderSchedule(contact),
                        fullWidth: true,
                      },
                    ]}
                    actions={[
                      {
                        key: "edit",
                        label: t("provider_contacts:edit"),
                        icon: <EditOutlinedIcon />,
                        onClick: () => openEditor(contact),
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
                        onClick: () => openActivity(contact),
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
                  {["name", "phones", "email", "schedule"].map(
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
                        {[0, 1, 2, 3, 4].map((col) => (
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
                        <TableCell component="th" scope="row" sx={{ minWidth: 160 }}>
                          {renderName(contact)}
                          {renderStatus(contact)}
                        </TableCell>
                        <TableCell>{renderPhones(contact)}</TableCell>
                        <TableCell sx={{ minWidth: 220 }}>
                          {renderEmail(contact)}
                        </TableCell>
                        <TableCell sx={{ minWidth: 180 }}>
                          {renderSchedule(contact)}
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          <ContactActionButton
                            size="small"
                            disabled={controlsDisabled}
                            id={actionId(contact.id)}
                            aria-haspopup="menu"
                            aria-expanded={menuContact?.id === contact.id && actionMenuAnchorEl !== null}
                            aria-controls={menuContact?.id === contact.id && actionMenuAnchorEl !== null ? `${viewId}-menu` : undefined}
                            onClick={(e) => handleOpenActionMenu(e, contact)}
                            data-testid={`contact-actions-btn-${contact.id}`}
                            aria-label={t("layout:mobile_cards.actions", { name: contact.name })}
                          >
                            <MoreVertIcon fontSize="small" />
                          </ContactActionButton>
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
              <Button id={actionId("empty")} disabled={controlsDisabled}
                sx={{ mt: 2, minHeight: 44, width: { xs: "100%", sm: "auto" } }}
                onClick={() => openEditor(null, actionId("empty"))} startIcon={<AddOutlinedIcon />}>
                {t("provider_contacts:new")}
              </Button>
            )}
          </Box>
        )}
        <BusinessPagination
          component="div"
          count={denied ? 0 : query.data?.meta.total_items ?? 0}
          page={denied ? 0 : page}
          rowsPerPage={limit}
          rowsPerPageOptions={[25, 50, 100]}
          disabled={controlsDisabled}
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
          busy={controlsDisabled}
          demo={demo}
          onSave={save}
          onClose={() => setEditing(undefined)}
        />
      )}
      <ConfirmDialog
        open={!!toggling}
        onClose={() => {
          if (!mutating) setToggling(null);
        }}
        closeOnEscape
        autoFocusCancel
        onExited={() => {
          activityTransition.current = false;
          restoreContactFocus();
        }}
        confirmDisabled={controlsDisabled}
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

      <Menu
        anchorEl={actionMenuAnchorEl}
        open={!mobile && Boolean(actionMenuAnchorEl?.isConnected)}
        onClose={handleCloseActionMenu}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        slotProps={{
          paper: {
            sx: (theme) => ({
              minWidth: 160,
              border: `1px solid ${theme.palette.divider}`,
            }),
          },
          list: {
            id: `${viewId}-menu`,
            "aria-labelledby": menuContact ? actionId(menuContact.id) : undefined,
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
            if (menuContact && !controlsDisabled) openEditor(menuContact);
            handleCloseActionMenu();
          }}
          disabled={controlsDisabled}
          sx={{ minHeight: 44 }}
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
              if (!controlsDisabled) openActivity(menuContact);
              handleCloseActionMenu();
            }}
            disabled={controlsDisabled}
            sx={{ minHeight: 44 }}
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
    </ContactWorkspace>
  );
}

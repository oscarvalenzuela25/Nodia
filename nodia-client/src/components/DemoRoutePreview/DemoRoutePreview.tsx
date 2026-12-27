import { Suspense, useId, useState, type ReactNode } from "react";
import { Button, Stack, Tab, Typography } from "@mui/material";
import AutoAwesomeOutlined from "@mui/icons-material/AutoAwesomeOutlined";
import AutoStoriesOutlined from "@mui/icons-material/AutoStoriesOutlined";
import ForumOutlined from "@mui/icons-material/ForumOutlined";
import LockOutlined from "@mui/icons-material/LockOutlined";
import LoginOutlined from "@mui/icons-material/LoginOutlined";
import SendOutlined from "@mui/icons-material/SendOutlined";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { DemoDestination } from "../../routes/demoPolicy";
import { lazyWithRetry } from "../../routes/lazyRoute";
import RouteLoader from "../RouteLoader";
import EditorialThemeProvider from "../../providers/EditorialThemeProvider";
import {
  AccessCard, Backdrop, ChatCanvas, ChatComposerFrame, ChatHistoryFrame, ChatWorkspace,
  DocumentFrame, NoticeMark, PlainStage,
  PreviewHeading, PreviewPage, PreviewStage, PreviewSurface, StudyTabs,
} from "./styles";

type LoginState = { demoReturnPath: string };
type Notice = "section_locked" | "function_locked" | "local_pending";

const teacherTabs = [
  { id: "plans", label: "teacher:my_plans" },
  { id: "calendar", label: "teacher:calendar.heading" },
  { id: "flashcards", label: "teacher:flashcards.heading" },
] as const;
type TeacherTab = typeof teacherTabs[number]["id"];

const StudyCalendar = lazyWithRetry(() => import("../../modules/teacher/components/StudyCalendar"));
const Flashcards = lazyWithRetry(() => import("../../modules/teacher/components/Flashcards"));

function ChatBackdrop() {
  const { t } = useTranslation();
  return (
    <ChatWorkspace>
      <ChatHistoryFrame>
        <ForumOutlined fontSize="small" />
        <Typography variant="subtitle2">{t("nodiaAi:conversations")}</Typography>
      </ChatHistoryFrame>
      <ChatCanvas>
        <Stack sx={{ alignItems: "center", gap: 1, my: "auto", p: 2 }}>
          <AutoAwesomeOutlined color="primary" />
          <Typography variant="h6">{t("nodiaAi:workspace.ready_title")}</Typography>
        </Stack>
        <ChatComposerFrame>
          <Typography variant="body2" color="text.secondary">{t("nodiaAi:message")}</Typography>
          <SendOutlined fontSize="small" />
        </ChatComposerFrame>
      </ChatCanvas>
    </ChatWorkspace>
  );
}

function PreviewNotice({ notice, loginState, children }: {
  notice: Notice;
  loginState: LoginState;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const accessNotice = (
    <AccessCard>
      <NoticeMark>
        {notice === "local_pending" ? <AutoStoriesOutlined /> : <LockOutlined />}
      </NoticeMark>
      <Typography component="h2" variant="h6">{t(`core:demo_preview.${notice}`)}</Typography>
      <Button component={Link} to="/login" state={loginState} variant="contained" startIcon={<LoginOutlined />}>
        {t("auth:login_title")}
      </Button>
    </AccessCard>
  );

  return children ? (
    <PreviewStage>
      <Backdrop inert aria-hidden="true">{children}</Backdrop>
      {accessNotice}
    </PreviewStage>
  ) : (
    <PlainStage>{accessNotice}</PlainStage>
  );
}

function TeacherPreview({ loginState }: { loginState: LoginState }) {
  const { t } = useTranslation();
  const id = useId();
  const [selected, setSelected] = useState<TeacherTab>("plans");
  const [visited, setVisited] = useState<TeacherTab[]>([]);

  function selectTab(tab: TeacherTab) {
    setSelected(tab);
    setVisited(previous => previous.includes(tab) ? previous : [...previous, tab]);
  }

  return (
    <>
      <StudyTabs value={selected} selectionFollowsFocus onChange={(_event, tab: TeacherTab) => selectTab(tab)}
        variant="fullWidth" aria-label={t("modules:routes.nodia_teacher")}>
        {teacherTabs.map(({ id: tab, label }) => (
          <Tab key={tab} value={tab} id={`${id}-${tab}-tab`} aria-controls={`${id}-${tab}`} label={t(label)} type="button" />
        ))}
      </StudyTabs>
      {teacherTabs.map(({ id: tab }) => {
        const active = selected === tab;
        const Panel = tab === "calendar" ? StudyCalendar : Flashcards;
        return (
          <div key={tab} id={`${id}-${tab}`} role="tabpanel" aria-labelledby={`${id}-${tab}-tab`} hidden={!active}>
            {tab === "plans" ? (
              <PreviewNotice notice="function_locked" loginState={loginState}>
                <PreviewSurface>
                  <Typography variant="h6">{t("teacher:my_plans")}</Typography>
                  <DocumentFrame><AutoStoriesOutlined color="primary" /></DocumentFrame>
                </PreviewSurface>
              </PreviewNotice>
            ) : visited.includes(tab) && (
              <Suspense fallback={<RouteLoader variant={tab === "calendar" ? "section" : "page"} />}>
                <Panel active={active} demo />
              </Suspense>
            )}
          </div>
        );
      })}
    </>
  );
}

export default function DemoRoutePreview({ destination, loginState }: {
  destination: DemoDestination;
  loginState: LoginState;
}) {
  const { t } = useTranslation();
  const heading = useId();
  const { preview, labelKey, localPreview } = destination;
  const backdrop = preview === "chat" ? <ChatBackdrop /> : undefined;

  return (
    <EditorialThemeProvider enabled={preview === "chat" || preview === "teacher"}>
      <PreviewPage aria-labelledby={heading} data-demo-chat={preview === "chat" || undefined} data-demo-teacher={preview === "teacher" || undefined}>
        <PreviewHeading id={heading} tabIndex={-1}>{t(labelKey)}</PreviewHeading>
        {preview === "teacher" ? (
          <TeacherPreview loginState={loginState} />
        ) : (
          <PreviewNotice notice={localPreview ? "local_pending" : "section_locked"} loginState={loginState}>
            {backdrop}
          </PreviewNotice>
        )}
      </PreviewPage>
    </EditorialThemeProvider>
  );
}

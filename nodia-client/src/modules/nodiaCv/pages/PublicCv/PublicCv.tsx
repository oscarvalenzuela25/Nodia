import { useEffect, useRef, useState } from "react";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import { useMutation } from "@tanstack/react-query";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import { useParams, useSearchParams } from "react-router";
import { sileo } from "sileo";
import { cvPdfErrorMessage } from "../../infrastructure/pdfFeedback";
import type { CvPdfTemplate } from "../../infrastructure/pdfVersions";
import {
  defaultPublicCvLanguage, downloadPublicCv, isPublicCvUnavailable, savePublicCvFile,
  usePublicCv, type PublicCvFormat, type PublicCvLanguage,
} from "../../infrastructure/publicCv";
import { publicCvBackgroundStyle, readPublicCvBackground, readPublicCvTextSize } from "./appearance";
import PublicCvDocument from "./PublicCvDocument";
import PublicCvTopbar from "./PublicCvTopbar";
import { CvFrame, CvMain, CvSheet, CvSkip, CvStatus } from "./styles";

const themeKey = "nodia.publicCv.colorMode";
const backgroundKey = "nodia.publicCv.background";
const textSizeKey = "nodia.publicCv.textSize";
const languageParam = "default-language";

function readPreference(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function savePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Browsers may block persistence. The current view retains its preference.
  }
}

function Loading({ language }: { language: PublicCvLanguage }) {
  const { t } = useTranslation("publicCv", { lng: language });
  return (
    <CvSheet aria-busy="true">
      <CvStatus role="status">
        <DescriptionOutlined aria-hidden="true" />
        <h1>{t("loading")}</h1>
        <span className="CvPublic-progress" aria-hidden="true" />
      </CvStatus>
      <Skeleton loading>
        <div aria-hidden="true" style={{ height: "3.5rem", padding: "0.5rem 0" }}>
          <div style={{ maxWidth: "32rem", minHeight: "1rem" }} />
          <div style={{ maxWidth: "23rem", minHeight: "1rem", marginTop: "0.75rem" }} />
        </div>
      </Skeleton>
    </CvSheet>
  );
}

function PublicCvView({ token }: { token: string }) {
  const [params, setParams] = useSearchParams();
  const preferred = defaultPublicCvLanguage(params.get(languageParam));
  const [selectedTemplate, setTemplate] = useState<CvPdfTemplate>();
  const [dark, setDark] = useState(() => readPreference(themeKey) !== "light");
  const [background, setBackground] = useState(() => readPublicCvBackground(readPreference(backgroundKey)));
  const [textSize, setTextSize] = useState(() => readPublicCvTextSize(readPreference(textSizeKey)));
  const frameRef = useRef<HTMLDivElement>(null);
  const downloadLock = useRef(false);
  const query = usePublicCv(token, preferred);
  const cv = query.data;
  const language = cv?.language ?? preferred ?? "es";
  const template = selectedTemplate ?? cv?.template;
  const { t } = useTranslation("publicCv", { lng: language });
  const unavailable = isPublicCvUnavailable(query.error);
  useEffect(() => {
    if (!query.error) return;
    sileo.error({ title: t(unavailable ? "unavailable" : "load_error"),
      description: unavailable ? t("unavailable_description") : cvPdfErrorMessage(query.error) });
  }, [query.error, t, unavailable]);
  const documentTitle = cv && !unavailable ? cv.document.blocks[0]?.text : undefined;

  useEffect(() => {
    const root = document.documentElement;
    const previousLanguage = root.lang;
    const previousScheme = root.style.colorScheme;
    root.lang = language;
    root.style.colorScheme = dark ? "dark" : "light";
    return () => {
      root.lang = previousLanguage;
      root.style.colorScheme = previousScheme;
    };
  }, [dark, language]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    savePreference(themeKey, next ? "dark" : "light");
  };

  const changeBackground = (next: string) => {
    setBackground(next);
    savePreference(backgroundKey, next);
  };

  const changeTextSize = (next: number) => {
    setTextSize(next);
    savePreference(textSizeKey, String(next));
  };

  const changeLanguage = () => {
    const next = new URLSearchParams(params);
    next.set(languageParam, language === "es" ? "en" : "es");
    setParams(next, { replace: true });
  };

  const transfer = useMutation({
    mutationFn: (format: PublicCvFormat) => {
      if (!template || !documentTitle) throw new Error("A public CV is required");
      return downloadPublicCv(token, language, template, format, documentTitle);
    },
    onSuccess: (file) => {
      savePublicCvFile(file);
      sileo.success({ title: t("downloaded") });
    },
    onError: (error) => {
      sileo.error({ title: t("download_error"), description: isPublicCvUnavailable(error)
        ? t("unavailable_description") : cvPdfErrorMessage(error) });
      if (isPublicCvUnavailable(error)) void query.refetch();
    },
    onSettled: () => { downloadLock.current = false; },
  });

  const download = (format: PublicCvFormat) => {
    if (query.isFetching || downloadLock.current) return;
    downloadLock.current = true;
    transfer.mutate(format);
  };

  const frameStyle = { ...publicCvBackgroundStyle(background, dark), "--cv-text-scale": textSize / 100 };
  return (
    <CvFrame ref={frameRef} data-public-cv lang={language} data-mode={dark ? "dark" : "light"} data-background={background}
      style={frameStyle}>
      <title>{documentTitle ? `${documentTitle} · ${t("name")}` : t("name")}</title>
      <meta name="robots" content="noindex" />
      <meta name="referrer" content="no-referrer" />
      <CvSkip href="#public-cv-content">{t("skip")}</CvSkip>
      <PublicCvTopbar language={language} dark={dark} toggleTheme={toggleTheme}
        languageSwitch={cv && !unavailable && cv.available_languages.length === 2 ? changeLanguage : undefined}
        template={unavailable ? undefined : template} changeTemplate={setTemplate}
        background={background} changeBackground={changeBackground}
        textSize={textSize} changeTextSize={changeTextSize}
        busy={query.isFetching || transfer.isPending} download={download}
        popoverContainer={() => frameRef.current} />
      <CvMain id="public-cv-content" tabIndex={-1}>
        {query.isPending && <Loading language={language} />}
        {cv && !unavailable && template && <PublicCvDocument cv={cv} template={template} />}
        {query.isError && (!cv || unavailable) && (
          <CvSheet>
            <CvStatus role="status">
              <DescriptionOutlined aria-hidden="true" />
              <h1>{t(unavailable ? "unavailable" : "load_error")}</h1>
              <p>{t(unavailable ? "unavailable_description" : "load_error_description")}</p>
              {!unavailable && (
                <button type="button" disabled={query.isFetching} onClick={() => void query.refetch()}>{t("retry")}</button>
              )}
            </CvStatus>
          </CvSheet>
        )}
      </CvMain>
    </CvFrame>
  );
}

export default function PublicCv() {
  const { token = "" } = useParams();
  return <PublicCvView key={token} token={token} />;
}

import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import EmailOutlined from "@mui/icons-material/EmailOutlined";
import GitHub from "@mui/icons-material/GitHub";
import LanguageOutlined from "@mui/icons-material/LanguageOutlined";
import LinkedIn from "@mui/icons-material/LinkedIn";
import PhoneOutlined from "@mui/icons-material/PhoneOutlined";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import WhatsApp from "@mui/icons-material/WhatsApp";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import { whatsAppClickToChatUrl } from "../../../../utils/whatsApp";
import type { CvPdfTemplate } from "../../infrastructure/pdfVersions";
import { publicCvHref, publicCvPresentation, type PublicCvBlock, type PublicCvContent, type PublicCvLanguage } from "../../infrastructure/publicCv";
import { CvSheet } from "./styles";

type Props = { cv: PublicCvContent; template: CvPdfTemplate };

function CvBlockText({ block }: { block: PublicCvBlock }) {
  const href = publicCvHref(block.url);
  return href ? <a href={href} rel="noreferrer">{block.text}</a> : block.text;
}

function CvContactActions({ text, kind, language, whatsappPhone }: {
  text: string;
  kind: "email" | "phone";
  language: PublicCvLanguage;
  whatsappPhone?: string;
}) {
  const { t } = useTranslation("publicCv", { lng: language });
  const copyLabel = t(kind === "email" ? "copy_email" : "copy_phone");
  const digits = text.replace(/\D/g, "");
  const whatsappHref = whatsappPhone === `+${digits}` ? whatsAppClickToChatUrl(whatsappPhone) : undefined;
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      sileo.success({ title: t("contact_copied") });
    } catch {
      sileo.error({ title: t("contact_copy_error") });
    }
  }

  return (
    <div className="CvPublic-contactActions">
      <button type="button" aria-label={copyLabel} title={copyLabel} onClick={() => void copy()}>
        <ContentCopyOutlined aria-hidden="true" />
      </button>
      {whatsappHref && (
        <a href={whatsappHref} target="_blank" rel="noopener noreferrer" aria-label={t("open_whatsapp")} title={t("open_whatsapp")}>
          <WhatsApp aria-hidden="true" />
        </a>
      )}
    </div>
  );
}

function CvContactRow({ text, href, Icon, actions, external }: {
  text: string;
  href?: string;
  Icon: typeof PlaceOutlined;
  actions?: ReactNode;
  external?: boolean;
}) {
  const icon = <Icon aria-hidden="true" />;
  return (
    <li className="CvPublic-contactItem">
      {href
        ? <a href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}
            className="CvPublic-contactRow">{icon}<span>{text}</span></a>
        : <span className="CvPublic-contactRow">{icon}<span>{text}</span></span>}
      {actions}
    </li>
  );
}

function CvContact({ block, language, whatsappPhone }: {
  block: PublicCvBlock;
  language: PublicCvLanguage;
  whatsappPhone?: string;
}) {
  if (block.url) {
    const href = publicCvHref(block.url);
    if (!href) return <CvContactRow text={block.text} Icon={LanguageOutlined} />;
    const host = new URL(href).hostname.replace(/^www\./, "");
    const site = host === "linkedin.com"
      ? { label: "LinkedIn", Icon: LinkedIn }
      : host === "github.com" ? { label: "GitHub", Icon: GitHub } : { label: host, Icon: LanguageOutlined };
    return <CvContactRow text={publicCvHref(block.text) === href ? site.label : block.text} href={href} Icon={site.Icon} external />;
  }

  return block.text.split(" · ").map((text, index) => {
    if (/^[^\s@?]+@[^\s@?]+\.[^\s@?]+$/.test(text)) {
      return <CvContactRow key={index} text={text} href={`mailto:${text}`} Icon={EmailOutlined}
        actions={<CvContactActions text={text} kind="email" language={language} />} />;
    }
    if (/^\+?[\d\s().-]{7,}$/.test(text) && text.replace(/\D/g, "").length >= 7) {
      return <CvContactRow key={index} text={text} href={`tel:${text.replace(/[^\d+]/g, "")}`} Icon={PhoneOutlined}
        actions={<CvContactActions text={text} kind="phone" language={language} whatsappPhone={whatsappPhone} />} />;
    }
    return <CvContactRow key={index} text={text} Icon={PlaceOutlined} />;
  });
}

function CvEntry({ blocks }: { blocks: PublicCvBlock[] }) {
  const heading = blocks[0]?.kind === "group" ? blocks[0] : undefined;
  const date = heading && blocks[1]?.trailingDate ? blocks[1] : undefined;
  const lines = blocks.slice(date ? 2 : heading ? 1 : 0);
  const groups: PublicCvBlock[][] = [];
  for (const line of lines) {
    const previous = groups.at(-1);
    if (line.bullet && previous?.[0]?.bullet) previous.push(line);
    else groups.push([line]);
  }
  return (
    <div className="CvPublic-entry">
      {heading && (
        <div className="CvPublic-entryHead">
          <h3><CvBlockText block={heading} /></h3>
          {date && <p className="CvPublic-date">{date.text}</p>}
        </div>
      )}
      {groups.map(([line, ...rest], index) => line.bullet ? (
        <ul key={index} className="CvPublic-bullets">
          {[line, ...rest].map((block, bullet) => <li key={bullet}><CvBlockText block={block} /></li>)}
        </ul>
      ) : line.kind === "group" ? (
        <h3 key={index}><CvBlockText block={line} /></h3>
      ) : (
        <p key={index}><CvBlockText block={line} /></p>
      ))}
    </div>
  );
}

export default function PublicCvDocument({ cv, template }: Props) {
  const { t } = useTranslation("nodiaCv", { lng: cv.language });
  const { title, subtitle, contact, sections } = publicCvPresentation(cv.document.blocks);
  const skillsHeading = t("document_technical_skills").toLocaleLowerCase(cv.language);
  return (
    <CvSheet lang={cv.language} data-template={template} aria-labelledby="public-cv-name">
      <header className="CvPublic-masthead">
        <div>
          <h1 id="public-cv-name">{title}</h1>
          {subtitle.map((line, index) => <p key={index} className="CvPublic-subtitle"><CvBlockText block={line} /></p>)}
        </div>
        {contact.length > 0 && (
          <address>
            <ul role="list" aria-label={t("sections.contact")}>
              {contact.map((block, index) => <CvContact key={index} block={block} language={cv.language}
                whatsappPhone={cv.whatsapp_phone} />)}
            </ul>
          </address>
        )}
      </header>
      {sections.map(({ heading, entries }, index) => {
        const id = `public-cv-section-${index}`;
        const skills = entries.length === 1 && entries[0].length === 1 && entries[0][0].kind === "body"
          && !entries[0][0].url && heading?.toLocaleLowerCase(cv.language) === skillsHeading
          ? entries[0][0].text.split(", ").filter(Boolean)
          : undefined;
        return (
          <section className="CvPublic-section" key={index} aria-labelledby={heading ? id : undefined}
            data-unlabelled={heading ? undefined : true}>
            {heading && <h2 id={id}>{heading}</h2>}
            {skills ? (
              <ul className="CvPublic-skills">
                {skills.map((skill, item) => <li key={item}>{skill}</li>)}
              </ul>
            ) : (
              <div>{entries.map((blocks, item) => <CvEntry key={item} blocks={blocks} />)}</div>
            )}
          </section>
        );
      })}
    </CvSheet>
  );
}

import { useTranslation } from "react-i18next";
import type { CvPdfTemplate } from "../../infrastructure/pdfVersions";
import { publicCvHref, publicCvPresentation, type PublicCvBlock, type PublicCvContent } from "../../infrastructure/publicCv";
import { CvSheet } from "./styles";

type Props = { cv: PublicCvContent; template: CvPdfTemplate };

function CvBlockText({ block }: { block: PublicCvBlock }) {
  const href = publicCvHref(block.url);
  return href ? <a href={href} rel="noreferrer">{block.text}</a> : block.text;
}

function CvContact({ block }: { block: PublicCvBlock }) {
  if (block.url) return <div><CvBlockText block={block} /></div>;
  return block.text.split(" · ").map((text, index) => {
    if (/^[^\s@?]+@[^\s@?]+\.[^\s@?]+$/.test(text)) return <a key={index} href={`mailto:${text}`}>{text}</a>;
    if (/^\+?[\d\s().-]{7,}$/.test(text) && text.replace(/\D/g, "").length >= 7) {
      return <a key={index} href={`tel:${text.replace(/[^\d+]/g, "")}`}>{text}</a>;
    }
    return <p key={index}>{text}</p>;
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
        {contact.length > 0 && <address>{contact.map((block, index) => <CvContact key={index} block={block} />)}</address>}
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
